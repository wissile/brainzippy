import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../audio/AudioEngine";
import { loadState, saveState } from "../services/storage";
import { type SoundPrefs, pressMusic, pressSound } from "./soundPrefs";

interface AppCtx {
  path: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  /** All sound off (voice, sound effects, music). Captions still show. */
  muted: boolean;
  /** The Sound button: all sound off/on; unmuting restores the saved music preference (D-054). */
  toggleMute: () => void;
  /** The saved music-only preference. Music is heard only when `musicOn && !muted`. */
  musicOn: boolean;
  /** The Music button: music only; while muted it turns sound back on with music on (D-054). */
  toggleMusic: () => void;
  /** Set both switches at once (grown-ups page). */
  setSound: (p: Partial<SoundPrefs>) => void;
  audioReady: boolean;
  /** True once we know whether the browser allows sound without a tap (so a Start button never flashes). */
  audioChecked: boolean;
  unlockAudio: () => void;
  caption: string;
  speaking: boolean;
  reducedMotion: boolean;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [path, setPath] = useState(() => window.location.pathname);
  // one state object so a Music press while muted changes both switches in a single update (D-054)
  const [sound, setSoundState] = useState<SoundPrefs>(() => {
    const st = loadState();
    return { muted: st.muted, musicOn: st.music };
  });
  const { muted, musicOn } = sound;
  const soundRef = useRef(sound);
  // the engine follows the saved settings from the first render (later changes are applied in applySound)
  useEffect(() => {
    audio.setMusicOn(soundRef.current.musicOn);
    audio.setMuted(soundRef.current.muted);
  }, []);
  // A press reaches the engine synchronously, inside the tap's handler: waiting for a React effect left a window (a
  // frame or more under load) in which a voice line could still start after the child pressed Sound (D-054).
  const applySound = useCallback((next: (p: SoundPrefs) => SoundPrefs) => {
    const p = soundRef.current;
    const n = next(p);
    if (n.muted === p.muted && n.musicOn === p.musicOn) return;
    soundRef.current = n;
    saveState({ muted: n.muted, music: n.musicOn });
    // muting: silence first; unmuting: set the music switch first so music resumes once, with the right setting
    if (n.muted && !p.muted) audio.setMuted(true);
    if (n.musicOn !== p.musicOn) audio.setMusicOn(n.musicOn);
    if (!n.muted && p.muted) audio.setMuted(false);
    setSoundState(n);
  }, []);
  const toggleMusic = useCallback(() => applySound(pressMusic), [applySound]);
  const toggleMute = useCallback(() => applySound(pressSound), [applySound]);
  const setSound = useCallback((p: Partial<SoundPrefs>) => applySound((s) => ({ ...s, ...p })), [applySound]);
  const [audioReady, setAudioReady] = useState(false);
  const [audioChecked, setAudioChecked] = useState(false);
  const [caption, setCaption] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onMq = () => setReducedMotion(mq?.matches ?? false);
    mq?.addEventListener?.("change", onMq);
    let linger = 0;
    const off = audio.onSpeech((s, c) => {
      setSpeaking(s);
      window.clearTimeout(linger);
      if (s) setCaption(c);
      else if (!c) setCaption(""); // speech was stopped (skip, leave, interrupt): clear at once
      // keep the caption on screen briefly after speech so slower readers (and muted players) can finish it
      else linger = window.setTimeout(() => setCaption(""), 1800);
    });
    return () => {
      window.removeEventListener("popstate", onPop);
      mq?.removeEventListener?.("change", onMq);
      off();
      window.clearTimeout(linger);
    };
  }, []);

  const unlockAudio = useCallback(() => {
    audio.unlock();
    setAudioReady(true);
  }, []);

  // Arriving from the landing page is a full page load: if the browser still allows sound, skip the extra "Start" tap.
  useEffect(() => {
    let live = true;
    void audio.canAutoUnlock().then((ok) => {
      if (!live) return;
      if (ok) unlockAudio();
      setAudioChecked(true);
    });
    return () => {
      live = false;
    };
  }, [unlockAudio]);

  // Any first tap anywhere unlocks audio (browsers require a user gesture), except on the Music/Sound buttons: a family
  // can choose silence (or music only) on a Start screen before the first sound, and stay there (D-054).
  useEffect(() => {
    if (audioReady) return;
    const once = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".audio-btns")) return;
      unlockAudio();
    };
    window.addEventListener("pointerdown", once);
    window.addEventListener("keydown", once);
    return () => {
      window.removeEventListener("pointerdown", once);
      window.removeEventListener("keydown", once);
    };
  }, [audioReady, unlockAudio]);

  const navigate = useCallback((to: string, opts: { replace?: boolean } = {}) => {
    audio.stopVoice();
    setCaption("");
    if (opts.replace) window.history.replaceState(null, "", to);
    else window.history.pushState(null, "", to);
    setPath(to);
    window.scrollTo(0, 0);
  }, []);

  const value = useMemo(
    () => ({ path, navigate, muted, toggleMute, musicOn, toggleMusic, setSound, audioReady, audioChecked, unlockAudio, caption, speaking, reducedMotion }),
    [path, navigate, muted, toggleMute, musicOn, toggleMusic, setSound, audioReady, audioChecked, unlockAudio, caption, speaking, reducedMotion],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      {/* one live region for every screen: screen-reader users hear each spoken line */}
      <div className="sr-only" aria-live="polite" data-testid="live-caption">{caption}</div>
    </Ctx.Provider>
  );
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}
