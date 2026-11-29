"""Compose BrainZippy's original background music loops (fully synthesized, owned outright).

Originality and licence: every sound here is computed from scratch with numpy (sine/additive synthesis, filtered
noise, a generated reverb). No samples, loops, presets or recordings are used, and every melody is generated from
the seeded rules below (random walks on a scale, snapped to the track's own chord progression); none is taken or
adapted from an existing song, game or product. The output is BrainZippy's own work (docs/DECISIONS.md D-050).

Two generations of tracks:
  * `island` (legacy, milestone 2): the Monster Island adventure theme (onboarding, end of day), from `compose()`.
  * The island family (D-050): one theme per journey island plus `ocean` for the island map, from `compose_theme()`.
    They share a tempo range (74-112 bpm), the same warm pad, bass and reverb, one master filter and one loudness
    target, so they sound like one game; each has its own key and mode, melody, rhythm feel and signature timbre.
    Journeys with several worlds get an A and a B variant (same instruments, different key, tune and groove) so
    neighbouring worlds on a path don't play the same loop. Track ids are mapped in src/audio/islandMusic.ts.

Each track is a seamless loop (16 bars; 32 bars for the waltz): notes that run past the end wrap to the start,
the reverb is a circular convolution and every slow wave/LFO completes whole cycles per loop, so there is no click
or gap. Output: public/audio/music/<track>.mp3 (mono 32 kHz, 64 kbps), loudness-matched to the legacy tracks
(-22.7 LUFS integrated, measured with ffmpeg ebur128). Requires numpy + ffmpeg.

Run:    python3 scripts/gen_music.py                 # render every track
        python3 scripts/gen_music.py ocean words-a   # render only these
        python3 scripts/gen_music.py --verify        # analyse the rendered files (key, tempo, LUFS, peak, loop seam)
"""

from __future__ import annotations

import os
import re
import subprocess
import tempfile
import wave

import numpy as np

SR = 32000
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "audio", "music")


def midi(n: float) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def env(n: int, a: float, d: float, sustain: float = 0.0, release: float = 0.05) -> np.ndarray:
    t = np.arange(n) / SR
    att = np.clip(t / max(a, 1e-4), 0, 1)
    dec = sustain + (1 - sustain) * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4))
    rel = np.clip((n / SR - t) / max(release, 1e-4), 0, 1)
    return att * dec * rel


def marimba(f: float, dur: float) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.35) + 0.2 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / 0.05)
    return s * env(n, 0.003, 10)


def celesta(f: float, dur: float) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.3) + 0.12 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t / 0.1)
    return s * env(n, 0.004, 0.6)


def pluck(f: float, dur: float, bright: float = 0.5) -> np.ndarray:
    """Karplus-Strong plucked string."""
    n = int(SR * dur)
    period = max(2, int(SR / f))
    rng = np.random.default_rng(int(f * 10))
    buf = rng.uniform(-1, 1, period)
    out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % period]
        buf[i % period] = 0.5 * (buf[i % period] + buf[(i + 1) % period]) * (0.994 + 0.004 * bright)
    return out * env(n, 0.002, 10, release=0.08)


def pad(freqs: list[float], dur: float, warmth: float = 0.6) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (-0.004, 0.0, 0.004):
            ph = 2 * np.pi * f * (1 + det) * t
            s += np.sin(ph) + warmth * 0.3 * np.sin(2 * ph) + warmth * 0.1 * np.sin(3 * ph)
    s /= len(freqs) * 3
    return s * env(n, min(0.6, dur / 3), 10, sustain=1.0, release=min(0.6, dur / 3))


def bass(f: float, dur: float) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    s = np.tanh(1.6 * np.sin(2 * np.pi * f * t)) * 0.8 + 0.2 * np.sin(4 * np.pi * f * t)
    return s * env(n, 0.01, 0.4, sustain=0.35, release=0.05)


def kick(dur: float = 0.25) -> np.ndarray:
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = 120 * np.exp(-t * 18) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09)


def shaker(dur: float = 0.06, seed: int = 0) -> np.ndarray:
    n = int(SR * dur)
    noise = np.random.default_rng(seed).standard_normal(n)
    hp = noise - np.convolve(noise, np.ones(6) / 6, mode="same")
    return hp * env(n, 0.002, 0.02)


def place(buf: np.ndarray, sig: np.ndarray, at_s: float, gain: float) -> None:
    i = int(at_s * SR) % len(buf)
    j = i + len(sig)
    if j <= len(buf):
        buf[i:j] += gain * sig
    else:  # wrap around: keeps the loop seamless
        k = len(buf) - i
        buf[i:] += gain * sig[:k]
        buf[: j - len(buf)] += gain * sig[k:]


def reverb_wrap(sig: np.ndarray, seconds: float, mix: float) -> np.ndarray:
    n = int(SR * seconds)
    rng = np.random.default_rng(3)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * seconds / 5))
    ir = np.convolve(ir, np.ones(16) / 16, mode="same")
    ir /= np.sum(np.abs(ir))
    # circular convolution = reverb tail wraps into the loop start
    wet = np.real(np.fft.ifft(np.fft.fft(sig) * np.fft.fft(ir, len(sig))))
    wet *= np.max(np.abs(sig)) / (np.max(np.abs(wet)) + 1e-9)
    return sig + mix * wet


def write(name: str, sig: np.ndarray, peak_db: float = -9.0) -> None:
    sig = sig - np.mean(sig)
    sig = sig / (np.max(np.abs(sig)) + 1e-9) * 10 ** (peak_db / 20)
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        dest = os.path.join(OUT, f"{name}.mp3")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-codec:a", "libmp3lame", "-b:a", "64k", dest], check=True)
        os.unlink(tmp.name)
    print(f"  {name}.mp3  {len(sig) / SR:.1f}s")


def compose(name: str, bpm: float, key: int, chords: list[list[int]], lead, scale: list[int], seed: int,
            lead_rate: int = 2, perc: str = "light", pad_gain: float = 0.35, swing: float = 0.0, reverb: float = 0.3) -> None:
    beat = 60 / bpm
    bars = 16
    total = bars * 4 * beat
    buf = np.zeros(int(SR * total))
    rng = np.random.default_rng(seed)
    # melody motif: 2-bar pattern of scale degrees, varied on repeats
    motif = [int(x) for x in rng.choice(len(scale), size=8 * lead_rate // 2 * 2)]
    for bar in range(bars):
        chord = chords[bar % len(chords)]
        t0 = bar * 4 * beat
        root = key + chord[0]
        # pad + bass
        place(buf, pad([midi(key + 12 + c) for c in chord], 4 * beat), t0, pad_gain)
        for b in range(4):
            if b in (0, 2) or (perc == "groove" and b == 3):
                place(buf, bass(midi(root - 12 if b != 3 else root - 5), beat * 0.95), t0 + b * beat, 0.5)
        # percussion
        for step in range(8):
            ts = t0 + step * beat / 2 + (swing * beat / 2 if step % 2 else 0)
            if perc in ("light", "groove"):
                place(buf, shaker(seed=bar * 8 + step), ts, 0.10 if step % 2 else 0.06)
            if perc == "groove" and step in (0, 4):
                place(buf, kick(), ts, 0.35)
            if perc == "soft" and step == 0:
                place(buf, kick(), ts, 0.18)
        # lead: rests on some steps so it breathes; phrase answers itself every 4 bars
        steps = 4 * lead_rate
        for s in range(steps):
            if (bar % 4 == 3 and s >= steps // 2) or rng.random() < 0.28:
                continue
            idx = motif[(s + (bar % 2) * steps) % len(motif)]
            if bar % 8 >= 4:
                idx = (idx + 2) % len(scale)
            note = key + 24 + scale[idx]
            # keep the lead in the chord on strong beats
            if s % lead_rate == 0:
                note = key + 24 + min(chord, key=lambda c: abs((c % 12) - (scale[idx] % 12)))
            ts = t0 + s * (4 * beat / steps) + (swing * beat / 2 if s % 2 else 0)
            place(buf, lead(midi(note), beat * 1.2), ts, 0.33)
    write(name, reverb_wrap(buf, 1.8, reverb))




# ================================================================== island family (D-050)

TARGET_LUFS = -22.7  # median integrated loudness of the legacy loops (island/meadow/sky/cave/kitchen/parade)
MAX_PEAK_DB = -6.0  # true peak ceiling (house rule is -3 dBFS; music sits well under voice)
CEIL_HZ = 4800.0  # no synthesized partial above this, and the master filter rolls off from 4.5 kHz: soft highs
NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
MODES = {
    "ionian": [0, 2, 4, 5, 7, 9, 11],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
    "lydian": [0, 2, 4, 6, 7, 9, 11],
    "mixolydian": [0, 2, 4, 5, 7, 9, 10],
}


def _t(n: int) -> np.ndarray:
    return np.arange(n) / SR


def _n(dur: float) -> int:
    return max(16, int(SR * dur))


def _smooth_noise(n: int, seed: int, width: int = 6) -> np.ndarray:
    x = np.random.default_rng(seed).standard_normal(n)
    return np.convolve(x, np.ones(width) / width, mode="same")


# ---- pitched instruments: f (Hz), dur (s) -> mono signal. `ring` = how long a struck/plucked note may sound.

def i_pluck(f: float, dur: float, bright: float = 0.5) -> np.ndarray:
    """Harp / nylon-string pluck: additive partials (exactly in tune), upper partials die first."""
    n = _n(dur)
    t = _t(n)
    s = np.zeros(n)
    for k in range(1, 18):
        if f * k >= CEIL_HZ:
            break
        a = abs(np.sin(np.pi * k * 0.23)) / k ** (1.7 - 0.7 * bright)
        s += a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1 + 0.8 * (k - 1)) / 1.1)
    return s * env(n, 0.002, 10, release=0.06)


def i_flute(f: float, dur: float) -> np.ndarray:
    """Breathy flute: soft harmonics, delayed vibrato, a little filtered breath."""
    n = _n(dur)
    t = _t(n)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.22) / 0.3, 0, 1)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    s = np.sin(ph) + 0.2 * np.sin(2 * ph) + 0.06 * np.sin(3 * ph)
    s += 0.05 * _smooth_noise(n, int(f), 10) * np.exp(-t / 0.25)
    return s * env(n, 0.06, 10, sustain=1.0, release=min(0.12, dur / 3))


def i_clarinet(f: float, dur: float) -> np.ndarray:
    """Woody reed: odd harmonics, gentle attack."""
    n = _n(dur)
    t = _t(n)
    vib = 1 + 0.003 * np.sin(2 * np.pi * 4.8 * t) * np.clip((t - 0.3) / 0.3, 0, 1)
    ph = 2 * np.pi * f * np.cumsum(vib) / SR
    s = np.zeros(n)
    for k, a in ((1, 1.0), (3, 0.35), (5, 0.16), (7, 0.07), (2, 0.06)):
        if f * k < CEIL_HZ:
            s += a * np.sin(k * ph)
    return s * env(n, 0.035, 10, sustain=1.0, release=min(0.1, dur / 3))


def i_marimba(f: float, dur: float) -> np.ndarray:
    return marimba(f, max(dur, 1.0))


def i_celesta(f: float, dur: float) -> np.ndarray:
    return celesta(f, max(dur, 1.2))


def i_vibes(f: float, dur: float) -> np.ndarray:
    """Vibraphone: long fundamental, short 4th partial, slow motor tremolo."""
    n = _n(max(dur, 1.4))
    t = _t(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t / 1.3)
    if 4 * f < CEIL_HZ:
        s += 0.25 * np.sin(2 * np.pi * 4 * f * t) * np.exp(-t / 0.2)
    s *= 1 - 0.22 * (0.5 + 0.5 * np.sin(2 * np.pi * 5.4 * t))
    return s * env(n, 0.004, 10, release=0.1)


def i_epiano(f: float, dur: float) -> np.ndarray:
    """Soft electric piano (two-operator FM; the brightness fades as the note rings)."""
    n = _n(max(dur, 1.2))
    t = _t(n)
    index = 1.1 * np.exp(-t / 0.22) + 0.12
    s = np.sin(2 * np.pi * f * t + index * np.sin(2 * np.pi * f * t)) * np.exp(-t / 1.1)
    s *= 1 + 0.06 * np.sin(2 * np.pi * 3.0 * t)
    return s * env(n, 0.003, 10, release=0.1)


def i_glock(f: float, dur: float) -> np.ndarray:
    """Glockenspiel-like bar (inharmonic partials), kept short and quiet."""
    n = _n(max(dur, 0.9))
    t = _t(n)
    s = np.zeros(n)
    for r, a, d in ((1.0, 1.0, 0.8), (2.76, 0.25, 0.15), (5.4, 0.08, 0.05)):
        if f * r < CEIL_HZ:
            s += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d)
    return s * env(n, 0.002, 10, release=0.05)


def _bl_saw(f: float, t: np.ndarray, roll: float, cutoff: float = 3600.0, amp_t: np.ndarray | None = None) -> np.ndarray:
    """Band-limited sawtooth with an exponential roll-off (`roll` = harmonic number where it falls to 1/e)."""
    s = np.zeros(len(t))
    for k in range(1, 40):
        if f * k >= cutoff:
            break
        a = (1 / k) * (np.exp(-(k - 1) / amp_t) if amp_t is not None else np.exp(-(k - 1) / roll))
        s += a * np.sin(2 * np.pi * f * k * t)
    return s


def i_reed(f: float, dur: float) -> np.ndarray:
    """Accordion musette: two reeds a few cents apart (the gentle beating is the accordion sound)."""
    n = _n(dur)
    t = _t(n)
    s = _bl_saw(f * 2 ** (-4 / 1200), t, 5.0) + 0.8 * _bl_saw(f * 2 ** (5 / 1200), t, 5.0)
    return s * 0.6 * env(n, 0.025, 10, sustain=1.0, release=min(0.08, dur / 3))


def i_brass(f: float, dur: float, dark: bool = False) -> np.ndarray:
    """Soft brass: the tone opens up on the attack and mellows as the note sustains."""
    n = _n(dur)
    t = _t(n)
    bright = (1.6 if dark else 2.4) + (2.0 if dark else 3.5) * np.exp(-t / 0.12) * np.clip(t / 0.03, 0, 1)
    s = _bl_saw(f, t, 3.0, cutoff=3200.0, amp_t=bright)
    return s * env(n, 0.06 if dark else 0.03, 10, sustain=1.0, release=min(0.1, dur / 3))


def i_horn(f: float, dur: float) -> np.ndarray:
    return i_brass(f, dur, dark=True)


def i_square(f: float, dur: float) -> np.ndarray:
    """Chiptune-style square, softened (odd harmonics rolled off early, no edge above 3.5 kHz)."""
    n = _n(dur)
    t = _t(n)
    s = np.zeros(n)
    for k in range(1, 30, 2):
        if f * k >= 3500:
            break
        s += np.sin(2 * np.pi * f * k * t) / k * np.exp(-(k - 1) / 8)
    return s * env(n, 0.004, 0.18, sustain=0.55, release=min(0.05, dur / 3))


def i_triangle(f: float, dur: float) -> np.ndarray:
    n = _n(dur)
    t = _t(n)
    s = np.zeros(n)
    for i, k in enumerate(range(1, 12, 2)):
        if f * k < CEIL_HZ:
            s += (-1) ** i * np.sin(2 * np.pi * f * k * t) / k**2
    return s * env(n, 0.004, 0.3, sustain=0.6, release=min(0.05, dur / 3))


def i_bubble(f: float, dur: float = 0.14) -> np.ndarray:
    """A bubble 'bloop': a sine that glides upward and pops."""
    n = _n(0.14)
    t = _t(n)
    fr = f * (1 + 0.7 * (1 - np.exp(-t / 0.03)))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(n, 0.004, 0.035, release=0.02)


def i_drop(f: float, dur: float = 0.1) -> np.ndarray:
    """A water droplet: very quick upward chirp."""
    n = _n(0.1)
    t = _t(n)
    fr = f * (1 + 1.2 * (1 - np.exp(-t / 0.012)))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * env(n, 0.002, 0.022, release=0.02)


# ---- bass voices

def b_round(f: float, dur: float) -> np.ndarray:
    return bass(f, dur)


def b_pluck(f: float, dur: float) -> np.ndarray:
    n = _n(dur)
    return i_pluck(f, dur, 0.15) * 0.9 + 0.5 * np.sin(2 * np.pi * f * _t(n)) * env(n, 0.005, 0.5, release=0.05)


def b_synth(f: float, dur: float) -> np.ndarray:
    n = _n(dur)
    t = _t(n)
    s = np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.07)
    return s * env(n, 0.004, 0.25, sustain=0.5, release=0.04)


def b_tuba(f: float, dur: float) -> np.ndarray:
    return i_brass(f, dur, dark=True) * 1.3


def b_tri(f: float, dur: float) -> np.ndarray:
    return i_triangle(f, dur) * 1.2


# ---- percussion (all soft, short, nothing above the master ceiling matters much)

def p_kick(seed: int) -> np.ndarray:
    return kick(0.22)


def p_shaker(seed: int) -> np.ndarray:
    return shaker(0.06, seed)


def p_wood(seed: int) -> np.ndarray:
    n = _n(0.12)
    t = _t(n)
    return (np.sin(2 * np.pi * 820 * t) * np.exp(-t / 0.03) + 0.4 * np.sin(2 * np.pi * 1210 * t) * np.exp(-t / 0.018)) * env(n, 0.001, 10)


def p_rim(seed: int) -> np.ndarray:
    n = _n(0.08)
    t = _t(n)
    return (0.7 * np.sin(2 * np.pi * 1350 * t) + 0.5 * _smooth_noise(n, seed, 3)) * np.exp(-t / 0.014)


def p_brush(seed: int) -> np.ndarray:
    n = _n(0.2)
    x = np.random.default_rng(seed).standard_normal(n)
    band = np.convolve(x, np.ones(3) / 3, mode="same") - np.convolve(x, np.ones(18) / 18, mode="same")
    return band * env(n, 0.006, 0.08)


def p_tick(seed: int) -> np.ndarray:
    n = _n(0.05)
    return _smooth_noise(n, seed, 4) * np.exp(-_t(n) / 0.012)


def p_clank(seed: int) -> np.ndarray:
    """A small metal 'tink' (inharmonic modes, short): the building-site clank, soft."""
    n = _n(0.35)
    t = _t(n)
    f = 610 + 40 * (seed % 3)
    s = np.zeros(n)
    for r, a, d in ((1.0, 1.0, 0.22), (2.32, 0.5, 0.1), (4.25, 0.25, 0.05), (6.63, 0.12, 0.03)):
        if f * r < CEIL_HZ:
            s += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d)
    return s * env(n, 0.001, 10)


def p_knock(seed: int) -> np.ndarray:
    """A hollow wooden knock (hammer on a plank)."""
    n = _n(0.15)
    t = _t(n)
    f = 200 + 25 * (seed % 2)
    return (np.sin(2 * np.pi * f * np.cumsum(1 + 0.3 * np.exp(-t / 0.01)) / SR) * np.exp(-t / 0.05) + 0.3 * _smooth_noise(n, seed, 5) * np.exp(-t / 0.006))


PERC = {"kick": p_kick, "shaker": p_shaker, "wood": p_wood, "rim": p_rim, "brush": p_brush, "tick": p_tick, "clank": p_clank, "knock": p_knock}


# ---- loop-length beds (periodic by construction: circular filtering, whole-cycle swells)

def bed(n: int, kind: str, swells: int, seed: int) -> np.ndarray:
    lo, hi = {"waves": (70.0, 700.0), "wind": (250.0, 1500.0)}[kind]
    spec = np.fft.rfft(np.random.default_rng(seed).standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    shape = (fr / lo) ** 2 / (1 + (fr / lo) ** 2) / (1 + (fr / hi) ** 4)
    x = np.fft.irfft(spec * shape, n)
    x /= np.max(np.abs(x)) + 1e-9
    ph = 2 * np.pi * swells * np.arange(n) / n
    swell = (0.5 - 0.5 * np.cos(ph)) ** 1.6 if kind == "waves" else 0.55 + 0.45 * np.sin(ph + 1.0)
    return x * (0.2 + 0.8 * swell)


def master(sig: np.ndarray) -> np.ndarray:
    """One master filter for the family: high-pass 45 Hz, gentle low-pass from 4.5 kHz. Circular, so seamless."""
    n = len(sig)
    fr = np.fft.rfftfreq(n, 1 / SR)
    hp = (fr / 45) ** 2 / (1 + (fr / 45) ** 2)
    lp = 1 / np.sqrt(1 + (fr / 4500) ** 6)
    return np.fft.irfft(np.fft.rfft(sig) * hp * lp, n)


# ---- composition helpers

def durations(pattern: str, hold: str = "-") -> list[tuple[int, int, str]]:
    """'x-x.' -> [(0, 2, 'x'), (2, 1, 'x')]: (step, length in steps, symbol) for every onset."""
    out = []
    for i, c in enumerate(pattern):
        if c in (hold, "."):
            continue
        j = i + 1
        while j < len(pattern) and pattern[j] == hold:
            j += 1
        out.append((i, j - i, c))
    return out


def deg_semi(scale: list[int], d: int) -> int:
    return scale[d % len(scale)] + 12 * (d // len(scale))


def chord_semis(scale: list[int], root_deg: int) -> list[int]:
    """Triad on a scale degree, as semitones from the tonic: [root, third, fifth, root+12, third+12]."""
    r, th, fi = (deg_semi(scale, root_deg + i) for i in (0, 2, 4))
    return [r, th, fi, r + 12, th + 12]


def snap(d: int, pcs: set[int], scale: list[int], lo: int, hi: int, prefer: int) -> int:
    cands = [x for x in range(lo, hi + 1) if deg_semi(scale, x) % 12 in pcs]
    return min(cands, key=lambda x: (abs(x - d), 0 if (x - d) * prefer >= 0 else 1)) if cands else d


def gen_degrees(rng, onsets, chord_at, scale, spb, grid, strong, start, lo, hi) -> list[int]:
    """Melody as a gently directed random walk on the scale; strong beats land on chord tones."""
    degs: list[int] = []
    d, direction = start, int(rng.choice([-1, 1]))
    for st, _ln, _c in onsets:
        if degs:
            r = rng.random()
            step = 0 if r < 0.12 else direction if r < 0.72 else 2 * direction if r < 0.88 else -direction
            d += step
            if d >= hi:
                d, direction = hi, -1
            if d <= lo:
                d, direction = lo, 1
            if rng.random() < 0.22:
                direction = -direction
        pos = st % spb
        if pos % grid == 0 and (pos // grid) in strong:
            d = snap(d, chord_at(st // spb), scale, lo, hi, direction)
        degs.append(d)
    return degs


def compose_theme(name: str, th: dict) -> np.ndarray:
    scale = MODES[th["mode"]]
    key, bpm, beats, grid = th["key"], th["bpm"], th.get("beats", 4), th.get("grid", 2)
    bars = th.get("bars", 16)
    spb = beats * grid
    step = 60 / bpm / grid
    n = int(round(SR * bars * spb * step))
    rng = np.random.default_rng(th["seed"])
    swing = th.get("swing", 0.0)
    lead_buf, acc_buf, bass_buf, perc_buf, fx_buf = (np.zeros(n) for _ in range(5))

    def at(st: int) -> float:  # step index -> seconds (odd steps of a 2-grid can swing)
        return st * step + (swing * step if grid == 2 and st % 2 else 0.0)

    prog = th["chords"]
    chord_of_bar = lambda b: chord_semis(scale, prog[b % len(prog)])  # noqa: E731
    pcs_of_bar = lambda b: {c % 12 for c in chord_of_bar(b)}  # noqa: E731
    strong = th.get("strong", [0, 2] if beats == 4 else [0])

    # ---- melody: phrases A A' B A'' (each a quarter of the loop)
    plen = bars // 4
    lo, hi = th.get("range", (-2, 8))
    lead_root = key + th.get("lead_oct", 12)
    cycle = lambda pats, k: "".join(pats[i % len(pats)] for i in range(k))  # noqa: E731
    rhythm_a, rhythm_b = cycle(th["rhythm"], plen), cycle(th.get("rhythm_b", th["rhythm"]), plen)
    on_a, on_b = durations(rhythm_a), durations(rhythm_b)
    notes: list[tuple[int, int, int]] = []  # (absolute step, length, degree)
    for p in range(4):
        base = p * plen
        chord_at = lambda b, base=base: pcs_of_bar(base + b)  # noqa: E731
        ons = on_b if p == 2 else on_a
        if p == 0:
            degs_a = gen_degrees(rng, on_a, chord_at, scale, spb, grid, strong, th.get("start", 4), lo, hi)
            degs = degs_a
        elif p == 1:  # answer: same opening, new last bar
            fresh = gen_degrees(rng, on_a, chord_at, scale, spb, grid, strong, degs_a[0], lo, hi)
            cut = (plen - 1) * spb
            degs = [degs_a[i] if st < cut else fresh[i] for i, (st, _l, _c) in enumerate(on_a)]
        elif p == 2:  # contrast: the B rhythm, starting higher
            degs = gen_degrees(rng, on_b, chord_at, scale, spb, grid, strong, min(hi - 1, th.get("start", 4) + 2), lo, hi)
        else:  # return, ending on a long chord tone that leads back to the top of the loop
            degs = list(degs_a)
        for i, (st, ln, _c) in enumerate(ons):
            d = degs[i]
            pos = st % spb
            if p in (1, 3) and pos % grid == 0 and (pos // grid) in strong:
                d = snap(d, chord_at(st // spb), scale, lo, hi, 1)
            if p == 3 and i == len(ons) - 1:
                d = snap(d, chord_at(st // spb), scale, lo, hi, -1)
            notes.append((base * spb + st, ln, d))
    legato = th.get("legato", 0.9)
    lead_fn, lead_gain = th["lead"], th.get("lead_gain", 0.3)
    dbl = th.get("double")  # (instrument, gain, octave)
    for st, ln, d in notes:
        f = midi(lead_root + deg_semi(scale, d))
        vel = 1.0 if st % spb == 0 else 0.8 + 0.12 * rng.random()
        place(lead_buf, lead_fn(f, ln * step * legato), at(st), lead_gain * vel)
        if dbl:
            place(lead_buf, dbl[0](f * 2 ** (dbl[2] / 12), ln * step * legato), at(st), dbl[1] * vel)

    # ---- pad, arpeggio / comping, bass
    for b in range(bars):
        ch = chord_of_bar(b)
        t0 = b * spb * step
        place(acc_buf, pad([midi(key + c) for c in ch[:3]], spb * step), t0, th.get("pad_gain", 0.28))
        if "arp" in th:
            fn, pat, oct_, g = th["arp"]
            for st, ln, c in durations(pat[b % len(pat)] if isinstance(pat, list) else pat):
                place(acc_buf, fn(midi(key + oct_ + ch[int(c)]), max(ln, 2) * step), t0 + at(st), g * (0.85 + 0.15 * rng.random()))
        if "comp" in th:
            fn, pat, oct_, g = th["comp"]
            for st, _ln, _c in durations(pat[b % len(pat)] if isinstance(pat, list) else pat):
                for c in ch[:3]:
                    place(acc_buf, fn(midi(key + oct_ + c), step * 1.1), t0 + at(st), g / 2)
        fn, pat, g = th["bass"]
        nxt = chord_of_bar(b + 1)[0]
        for st, ln, c in durations(pat[b % len(pat)] if isinstance(pat, list) else pat):
            semi = {"R": ch[0], "5": ch[2], "3": ch[1], "O": ch[0] + 12, "L": ch[2] - 12, "A": nxt - 1}[c]
            place(bass_buf, fn(midi(key - 24 + semi if key - 24 + semi >= 28 else key - 12 + semi), ln * step * 0.92), t0 + at(st), g)
        # percussion: patterns per bar; the last bar of each phrase may use a fill
        for voice, spec in th.get("perc", {}).items():
            pat, g = spec[0], spec[1]
            fill = spec[2] if len(spec) > 2 else None
            p_str = fill if (fill and b % plen == plen - 1) else (pat[b % len(pat)] if isinstance(pat, list) else pat)
            for st, _ln, c in durations(p_str, hold="~"):
                place(perc_buf, PERC[voice](b * 64 + st), t0 + at(st), g * (0.55 if c == "o" else 1.0) * (0.9 + 0.1 * rng.random()))
        # signature sparkles (bubbles, droplets): pitched on the chord, high but under ~1.3 kHz
        if "sparkle" in th:
            fn, pats, g = th["sparkle"]
            for st, _ln, _c in durations(pats[b % len(pats)]):
                semi = ch[int(rng.integers(0, 5))]
                f = midi(key + 24 + semi)
                while f > 1300:
                    f /= 2
                place(fx_buf, fn(f), t0 + at(st), g * (0.7 + 0.3 * rng.random()))

    mix = lead_buf + acc_buf + bass_buf + perc_buf + fx_buf
    if "bed" in th:
        kind, swells, g = th["bed"]
        mix = mix + g * bed(n, kind, swells, th["seed"]) * np.max(np.abs(mix))
    return master(reverb_wrap(mix, 1.8, th.get("reverb", 0.32)))


# ---- loudness-matched writer

def ebur(path: str, loops: int = 1) -> dict:
    """Integrated loudness, loudness range, true peak and short-term max/min (over `loops` passes) via ffmpeg."""
    cmd = ["ffmpeg", "-nostats", "-hide_banner", "-v", "verbose"] + (["-stream_loop", str(loops - 1)] if loops > 1 else []) + [
        "-i", path, "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"]
    txt = subprocess.run(cmd, capture_output=True, text=True).stderr
    head, summary = txt.rsplit("Summary:", 1)
    s_vals = [(float(a), float(b)) for a, b in re.findall(r"t:\s*([\d.]+).*?S:\s*(-?[\d.]+)", head)]
    s_vals = [s for tt, s in s_vals if tt >= 3.0]
    peak = re.search(r"Peak:\s+(-?[\d.]+|-inf)", summary)
    return {
        "I": float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary).group(1)),
        "LRA": float(re.search(r"LRA:\s+(-?[\d.]+) LU", summary).group(1)),
        "peak": float(peak.group(1)) if peak and peak.group(1) != "-inf" else -99.0,
        "Smax": max(s_vals) if s_vals else float("nan"),
        "Smin": min(s_vals) if s_vals else float("nan"),
    }


def _encode(sig: np.ndarray, dest: str) -> None:
    pcm = (np.clip(sig, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
    try:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-codec:a", "libmp3lame", "-b:a", "64k", "-ar", str(SR), "-ac", "1", dest], check=True)
    finally:
        os.unlink(tmp.name)


def write_matched(name: str, sig: np.ndarray) -> None:
    """Encode at the family loudness: start at -12 dBFS peak, measure, correct the gain (up to 3 passes)."""
    os.makedirs(OUT, exist_ok=True)
    dest = os.path.join(OUT, f"{name}.mp3")
    sig = sig - np.mean(sig)
    sig = sig / (np.max(np.abs(sig)) + 1e-9) * 10 ** (-12 / 20)
    for _ in range(3):
        _encode(sig, dest)
        m = ebur(dest)
        delta = TARGET_LUFS - m["I"]
        if abs(delta) <= 0.15:
            break
        sig = sig * 10 ** (delta / 20)
    m = ebur(dest)
    if m["peak"] > MAX_PEAK_DB:
        raise SystemExit(f"{name}: true peak {m['peak']} dBFS above {MAX_PEAK_DB} at {m['I']} LUFS; lower the busiest voice")
    print(f"  {name}.mp3  {len(sig) / SR:.1f}s  {m['I']:.1f} LUFS  peak {m['peak']:.1f} dBFS  {os.path.getsize(dest) // 1024} KB")


# ---- the themes. Grid strings: one char per step ('x' note, 'o' soft hit, '-' hold, '.' rest);
#      bass symbols: R root, 3 third, 5 fifth, O octave, L fifth below, A approach (a semitone under the next root).

THEMES: dict[str, dict] = {
    # Ocean (island map): a slow 6/8 sway, flute over harp ripples and a wash of waves.
    "ocean": dict(journey="map", key=62, mode="ionian", bpm=58, beats=2, grid=3, seed=101, lead=i_flute, lead_gain=0.27,
                  chords=[0, 3, 5, 4, 0, 3, 1, 4], strong=[0, 1], range=(-3, 5),
                  rhythm=["x--x-x", "x-----", "x--x-x", "x--x--"], rhythm_b=["x-xx--", "x--x--", "x-xx-x", "x-----"],
                  arp=(i_pluck, "012321", 0, 0.15), bass=(b_round, "R--5--", 0.42), pad_gain=0.3,
                  perc={"shaker": ("...o..", 0.05)}, bed=("waves", 8, 0.07), reverb=0.4),
    # Word Woods (English): woodland fingerpicking and a clarinet-like woodwind tune.
    "word-woods-a": dict(journey="english", key=55, mode="ionian", bpm=96, seed=201, lead=i_clarinet, lead_gain=0.27,
                         chords=[0, 5, 3, 4, 0, 5, 1, 4], range=(-2, 8),
                         rhythm=["x.x.x-x.", "x---..x.", "x.xxx.x.", "x-----.."], rhythm_b=["xx.x-.x.", "x-x-x...", "xx.x-.xx", "x-------"],
                         arp=(i_pluck, "02123212", 0, 0.15), bass=(b_pluck, "R...5...", 0.42), pad_gain=0.24,
                         perc={"wood": ("..x...x.", 0.09), "shaker": ("oxoxoxox", 0.045)}, reverb=0.3),
    "word-woods-b": dict(journey="english", key=52, mode="dorian", bpm=92, seed=202, lead=lambda f, d: i_pluck(f, max(d, 1.0), 0.7), lead_gain=0.34,
                         double=(i_flute, 0.1, 0), chords=[0, 3, 0, 6, 2, 3, 4, 6], range=(-2, 8), swing=0.15,
                         rhythm=["x.xx.x..", "x-..x.x.", "x.xx.xx.", "x---...."], rhythm_b=["..x.x.xx", "x-x-....", "..x.x.xx", "x---x..."],
                         bass=(b_pluck, "R..R5...", 0.42), pad_gain=0.3,
                         perc={"rim": ("....x...", 0.06), "shaker": ("x.o.x.o.", 0.045)}, reverb=0.3),
    # Sky School (Pilot): airy lydian, celesta and flute floating over wind.
    "sky-school-a": dict(journey="pilot", key=54, mode="lydian", bpm=86, seed=301, lead=i_celesta, lead_gain=0.3,
                         chords=[0, 1, 5, 4, 0, 1, 2, 4], range=(-2, 7),
                         rhythm=["x---x-x-", "x-------", "x---x-x-", "x---x---"], rhythm_b=["x-x-x---", "x-----x-", "x-x-x---", "x-------"],
                         arp=(i_pluck, "02320232", 0, 0.1), bass=(b_round, "R-------", 0.38), pad_gain=0.38,
                         perc={"kick": ("x.......", 0.13), "shaker": ("..o...o.", 0.04)}, bed=("wind", 4, 0.06), reverb=0.45),
    "sky-school-b": dict(journey="pilot", key=56, mode="ionian", bpm=90, grid=4, seed=302, lead=i_flute, lead_gain=0.27,
                         chords=[0, 2, 3, 0, 5, 3, 1, 4], range=(-2, 7),
                         rhythm=["x---x---x-x-x---", "x---------------", "x---x-x-x---x---", "x-----------...."],
                         rhythm_b=["x-x-x-------x---", "x---x---x-------", "x-x-x-------x-x-", "x---------------"],
                         arp=(i_celesta, "0.1.2.3.2.1.0.1.", 0, 0.06), bass=(b_round, "R-------5-------", 0.38), pad_gain=0.34,
                         perc={"kick": ("x...............", 0.13), "shaker": ("....o.......o...", 0.04)}, bed=("wind", 8, 0.05), reverb=0.42),
    # Number Hill (Maths): bouncy marimba, octave-hopping bass.
    "number-hill-a": dict(journey="math", key=60, mode="ionian", bpm=108, seed=401, lead=i_marimba, lead_gain=0.34, swing=0.12,
                          chords=[0, 3, 4, 0, 0, 5, 1, 4], range=(-3, 6),
                          rhythm=["x..x..x.", "x.x.x...", "x..x..x.", "x.x.x-.."], rhythm_b=["x.xx.xx.", "x...x...", "x.xx.xx.", "x-x-x..."],
                          comp=(i_marimba, ".x.x.x.x", -12, 0.1), bass=(b_synth, "R.O.R.O.", 0.36), pad_gain=0.2,
                          perc={"kick": ("x...x...", 0.2), "shaker": ("oxoxoxox", 0.045), "wood": ("........", 0.08, "......xx")}, reverb=0.28),
    "number-hill-b": dict(journey="math", key=57, mode="ionian", bpm=104, seed=402, lead=i_marimba, lead_gain=0.32,
                          double=(i_glock, 0.07, 12), chords=[0, 4, 5, 3, 0, 4, 3, 4], range=(-3, 5),
                          rhythm=["x.x.xx..", "x.x.x...", "x.x.xx..", "x-.x.x.."], rhythm_b=["..xx.x.x", "x---....", "..xx.x.x", "x-x-x-.."],
                          comp=(i_marimba, "..x...x.", -12, 0.1), bass=(b_synth, "R..5R.5.", 0.38), pad_gain=0.22,
                          perc={"kick": ("x...x...", 0.18), "wood": ("..x...x.", 0.07), "shaker": ("oooooooo", 0.04)}, reverb=0.28),
    # Fizz Lab (Science): vibraphone, bubbles popping on the off-beats.
    "fizz-lab-a": dict(journey="sci", key=58, mode="ionian", bpm=100, seed=501, lead=i_vibes, lead_gain=0.32,
                       chords=[0, 3, 0, 4, 5, 3, 1, 4], range=(-2, 7),
                       rhythm=["x.x.x.x.", "x--..x.x", "x.x.x.x.", "x---...."], rhythm_b=["xx.xx...", "x.x.x...", "xx.xx.x.", "x---...."],
                       sparkle=(i_bubble, ["...x..x.", "..x....x", ".x...x..", "...x...x"], 0.08), bass=(b_synth, "R..R..5.", 0.38), pad_gain=0.26,
                       perc={"kick": ("x.....x.", 0.15), "tick": ("..x...x.", 0.04)}, reverb=0.34),
    "fizz-lab-b": dict(journey="sci", key=51, mode="lydian", bpm=104, seed=502, lead=i_celesta, lead_gain=0.3,
                       chords=[0, 1, 0, 1, 5, 4, 1, 4], range=(-1, 8),
                       rhythm=["x.xx.x.x", "x---....", "x.xx.x.x", "x-x-...."], rhythm_b=["..x.xx.x", "x-x-x...", "..x.xx.x", "x-------"],
                       sparkle=(i_bubble, ["..x.x..x", ".x..x.x.", "x...x..x", "..xx...x"], 0.08), bass=(b_synth, "R..5..R.", 0.38), pad_gain=0.26,
                       comp=(i_vibes, "x.......", -12, 0.08), perc={"kick": ("x...x...", 0.14), "tick": (".x.x.x.x", 0.03)}, reverb=0.34),
    # Code Garden (Coding): playful chiptune-ish arps, soft square and triangle voices.
    "code-garden-a": dict(journey="cs", key=52, mode="ionian", bpm=112, grid=4, seed=601, lead=i_square, lead_gain=0.22,
                          chords=[0, 3, 4, 5, 3, 4, 0, 4], range=(-2, 7),
                          rhythm=["x-x-x---x-x-x---", "x-x-x-x-x-------", "x-x-x---x-x-x---", "x-------x---x---"],
                          rhythm_b=["x---x-x---x-x---", "x-x-x-x-x---x---", "x---x-x---x-x---", "x-------........"],
                          arp=(i_triangle, "0121012101210121", 0, 0.08), bass=(b_tri, "R.......R...5...", 0.4), pad_gain=0.2,
                          perc={"kick": ("x.......x.......", 0.17), "tick": ("..x...x...x...x.", 0.05)}, reverb=0.26),
    "code-garden-b": dict(journey="cs", key=59, mode="dorian", bpm=110, grid=4, seed=602, lead=i_triangle, lead_gain=0.34,
                          chords=[0, 3, 0, 3, 6, 3, 2, 4], range=(-3, 5),
                          rhythm=["x-x---x-x-x-x---", "x---x---x-x-----", "x-x---x-x-x-x---", "x-----------x-x-"],
                          rhythm_b=["x---x-x-x---x---", "x-x-x---x-------", "x---x-x-x---x---", "x---------------"],
                          arp=(i_square, "0.2.1.2.0.2.1.2.", -12, 0.07), bass=(b_tri, "R...R.R.5...R...", 0.4), pad_gain=0.22,
                          perc={"kick": ("x.......x.......", 0.17), "tick": ("x.x.x.x.x.x.x.x.", 0.03)}, reverb=0.26),
    # Wild Shore (Nature): electric-piano ripples, droplets and waves.
    "wild-shore": dict(journey="nature", key=61, mode="ionian", bpm=88, seed=701, lead=i_epiano, lead_gain=0.32, lead_oct=0,
                       chords=[0, 3, 5, 2, 0, 3, 1, 4], range=(0, 9),
                       rhythm=["x--x--x-", "x-------", "x--x--x-", "x---x---"], rhythm_b=["..x-x-x-", "x---x---", "..x-x-x-", "x-------"],
                       arp=(i_epiano, "0.1.2.3.", -12, 0.08), sparkle=(i_drop, ["...x....", "......x.", ".....x..", "..x....."], 0.05),
                       bass=(b_round, "R---5---", 0.38), pad_gain=0.28,
                       perc={"kick": ("x.......", 0.12), "shaker": ("o.o.o.o.", 0.035)}, bed=("waves", 8, 0.07), reverb=0.4),
    # Postcard Port (Geography): an accordion travel waltz, oom-pah-pah.
    "postcard-port": dict(journey="geo", key=53, mode="ionian", bpm=138, beats=3, bars=32, seed=801, lead=i_reed, lead_gain=0.22,
                          chords=[0, 0, 4, 4, 4, 4, 0, 0, 3, 3, 0, 5, 1, 1, 4, 4], range=(-2, 7), strong=[0],
                          rhythm=["x-x-x-", "x---x-", "x-x-x-", "x-----", "x-x-x-", "x---x-", "x-xxx-", "x-----"],
                          rhythm_b=["x-----", "x-x-x-", "x---x-", "x-x-x-", "x-----", "x-x-x-", "x-xxx-", "x---.."],
                          comp=(i_reed, "..x.x.", 0, 0.09), bass=(b_pluck, ["R-....", "5-...."], 0.42), pad_gain=0.16,
                          perc={"shaker": ("..o.o.", 0.04)}, reverb=0.3),
    # Market Square (Money): cheerful street band, soft brass, tuba and brushes.
    "market-square": dict(journey="money", key=55, mode="mixolydian", bpm=112, seed=901, lead=i_brass, lead_gain=0.22, swing=0.1,
                          double=(i_glock, 0.06, 12), chords=[0, 6, 3, 0, 3, 0, 6, 4], range=(-2, 6),
                          rhythm=["x.xxx.x.", "x-x-x...", "x.xxx.x.", "x-x-x---"], rhythm_b=["xx.xx.x.", "x---x...", "xx.xx.x.", "x-x-x-.."],
                          comp=(i_pluck, "..x...x.", 0, 0.1), bass=(b_tuba, "R...5...", 0.36), pad_gain=0.18,
                          perc={"kick": ("x...x...", 0.18), "brush": ("..x...x.", 0.1), "shaker": ("oooooooo", 0.035)}, reverb=0.28),
    # Calm Cove (Feelings): slow and soft, harp and celesta over waves, no drums.
    "calm-cove": dict(journey="sel", key=60, mode="lydian", bpm=74, seed=1001, lead=i_celesta, lead_gain=0.26,
                      chords=[0, 4, 1, 0, 5, 2, 1, 4], range=(-2, 6),
                      rhythm=["x---x---", "x-------", "x---x-x-", "x-------"], rhythm_b=["x-x-x---", "x-------", "x-x-x---", "x-------"],
                      arp=(i_pluck, "01232123", -12, 0.11), bass=(b_round, "R-------", 0.3), pad_gain=0.38,
                      bed=("waves", 4, 0.06), reverb=0.5),
    # Build Yard (Engineering): syncopated marimba over hammer knocks and soft clanks.
    "build-yard": dict(journey="engr", key=50, mode="dorian", bpm=104, grid=4, seed=1101, lead=i_marimba, lead_gain=0.32,
                       chords=[0, 3, 0, 6, 2, 3, 6, 4], range=(-2, 7),
                       rhythm=["x--x--x---x-x---", "x--x--x-x-------", "x--x--x---x-x---", "x---x---x-------"],
                       rhythm_b=["x-x---x-x---x---", "x--x--x---------", "x-x---x-x---x-x-", "x---x-----------"],
                       bass=(b_pluck, "R-R-..R-5-..R-..", 0.32), pad_gain=0.22,
                       perc={"kick": ("x.......x.......", 0.18), "clank": ("....x.......x...", 0.08), "knock": ("..x...x...x..x..", 0.08),
                             "tick": ("x.x.x.x.x.x.x.x.", 0.03)}, reverb=0.26),
    # Safety Lookout (Digital safety): steady and confident, warm horn over a pulse.
    "safety-lookout": dict(journey="cyber", key=57, mode="mixolydian", bpm=100, seed=1201, lead=i_horn, lead_gain=0.26, legato=0.95,
                           chords=[0, 3, 6, 3, 0, 3, 4, 4], range=(-4, 4),
                           rhythm=["x-x-x-x-", "x---x---", "x-x-x-x-", "x-------"], rhythm_b=["x---x-x-", "x-x-x---", "x---x-x-", "x---x---"],
                           comp=(i_pluck, "x.x.x.x.", 0, 0.09), bass=(b_round, "RRRRRRRR", 0.32), pad_gain=0.24,
                           perc={"kick": ("x...x...", 0.18), "rim": ("..x...x.", 0.06), "shaker": ("o.o.o.o.", 0.03)}, reverb=0.3),
}


# ---- analysis ("listen-check by numbers")

def decode(path: str) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def in_scale(x: np.ndarray, key: int, mode: str) -> float:
    """Share of chroma energy (70-700 Hz, mostly fundamentals) on the track's own 7 scale tones. A plain major/minor
    key finder misreads modal tracks as their parent scale, so this checks the notes actually played instead."""
    frame = 8192
    chroma = np.zeros(12)
    win = np.hanning(frame)
    fr = np.fft.rfftfreq(frame, 1 / SR)
    ok = (fr > 70) & (fr < 700)
    pcs = ((np.round(12 * np.log2(fr[ok] / 440.0)) + 9) % 12).astype(int)
    for i in range(0, len(x) - frame, frame // 2):
        np.add.at(chroma, pcs, np.abs(np.fft.rfft(x[i:i + frame] * win))[ok] ** 2)
    scale = {(key + s) % 12 for s in MODES[mode]}
    return float(sum(chroma[list(scale)]) / chroma.sum())


def estimate_tempo(x: np.ndarray, lo: float = 60, hi: float = 150) -> float:
    """Tempo from the autocorrelation of a spectral-flux onset envelope (may report a half/double for 6/8)."""
    hop, frame = 256, 1024
    frames = np.lib.stride_tricks.sliding_window_view(x, frame)[::hop] * np.hanning(frame)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    flux = np.maximum(np.diff(mag, axis=0), 0).sum(axis=1)
    flux -= flux.mean()
    ac = np.correlate(flux, flux, mode="full")[len(flux) - 1:]
    lags = np.arange(len(ac)) * hop / SR
    ok = (lags > 60 / hi) & (lags < 60 / lo)
    return 60 / lags[ok][np.argmax(ac[ok])]


def seam(x: np.ndarray, bar_s: float) -> tuple[float, float, float]:
    """Loop seam check on the decoded file, played as a loop.
    jump: |last sample - first sample| / the track's 99.9th-percentile sample step (<= 1 = no click).
    seam_db: RMS change across the loop point (last 50 ms -> first 50 ms); bar_db: the largest RMS change across any
    interior bar line. Every bar starts with a downbeat, so the loop point is seamless when seam_db <= bar_db + 1."""
    steps = np.abs(np.diff(x))
    jump = abs(x[0] - x[-1]) / (np.percentile(steps, 99.9) + 1e-12)
    w = int(0.05 * SR)
    rms = lambda y: np.sqrt(np.mean(y**2)) + 1e-12  # noqa: E731
    seam_db = 20 * np.log10(rms(x[:w]) / rms(x[-w:]))
    bounds = [int(round(k * bar_s * SR)) for k in range(1, int(round(len(x) / SR / bar_s)))]
    bar_db = max(20 * np.log10(rms(x[i:i + w]) / rms(x[i - w:i])) for i in bounds)
    return jump, seam_db, bar_db


def verify(names: list[str]) -> None:
    print(f"{'track':16} {'key':16} {'inkey':>5} {'bpm':>4} {'est':>4} {'sec':>5} {'LUFS':>6} {'peak':>6} {'LRA':>4} {'Smax':>6} {'KB':>4} {'jump':>5} {'seam':>5} {'bar':>5} {'len':>4}")
    for name in names:
        path = os.path.join(OUT, f"{name}.mp3")
        th = THEMES[name]
        x = decode(path)
        m = ebur(path)
        mloop = ebur(path, loops=2)  # short-term max over the seam
        beats, grid, bars = th.get("beats", 4), th.get("grid", 2), th.get("bars", 16)
        expect = int(round(SR * bars * beats * 60 / th["bpm"]))
        jump, seam_db, bar_db = seam(x, beats * 60 / th["bpm"])
        meter = {4: "4/4", 3: "3/4", 2: "6/8"}[beats]
        design = f"{NOTE_NAMES[th['key'] % 12]} {th['mode'][:3]} {meter}"
        tempo = estimate_tempo(x)
        ok = jump <= 1 and seam_db <= bar_db + 1 and abs(len(x) - expect) < SR // 100 and abs(m["I"] - TARGET_LUFS) <= 1 and m["peak"] <= MAX_PEAK_DB
        print(f"{name:16} {design:16} {100 * in_scale(x, th['key'], th['mode']):4.0f}% {th['bpm']:>4} {tempo:4.0f} {len(x) / SR:5.1f} {m['I']:6.1f} {m['peak']:6.1f} {m['LRA']:4.1f} "
              f"{mloop['Smax']:6.1f} {os.path.getsize(path) // 1024:>4} {jump:5.2f} {seam_db:5.1f} {bar_db:5.1f} {len(x) - expect:+4d} {'ok' if ok else 'CHECK'}")


def main() -> None:
    import sys
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if "--verify" in sys.argv:
        verify(args or list(THEMES))
        return
    only = set(args)  # e.g. `python3 scripts/gen_music.py ocean` renders just that track
    print("Composing music ->", os.path.abspath(OUT))
    if not only or "island" in only:
        # Monster Island (legacy theme, onboarding + end of day): bright, bouncy adventure theme
        MAJ_PENT = [0, 2, 4, 7, 9, 12, 14, 16]
        I, V, vi, IV = [0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]
        compose("island", 112, 60, [I, V, vi, IV], marimba, MAJ_PENT, 11, lead_rate=2, perc="groove")
    # The legacy world loops meadow, sky, cave, kitchen and parade were retired by D-050 (one theme per island).
    for name, th in THEMES.items():
        if not only or name in only:
            write_matched(name, compose_theme(name, th))


if __name__ == "__main__":
    main()
