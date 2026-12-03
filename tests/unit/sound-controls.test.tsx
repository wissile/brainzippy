import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProvider } from "../../src/app/AppContext";
import { musicAudible, pressMusic, pressSound } from "../../src/app/soundPrefs";
import { AudioEngine, audio } from "../../src/audio/AudioEngine";
import { renderLine, voiceKey } from "../../src/audio/voiceLines";
import { clearState, loadState, saveState } from "../../src/services/storage";
import { AudioButtons, MUSIC_WHILE_MUTED } from "../../src/ui/controls";

/** D-054: Music (music only) and Sound (everything) are two independent switches, on every child screen. */

describe("sound preference rules", () => {
  it("Music flips music only; voice/SFX follow Sound", () => {
    expect(pressMusic({ muted: false, musicOn: true })).toEqual({ muted: false, musicOn: false });
    expect(pressMusic({ muted: false, musicOn: false })).toEqual({ muted: false, musicOn: true });
  });
  it("Music while everything is muted turns sound back on with music on", () => {
    expect(pressMusic({ muted: true, musicOn: false })).toEqual({ muted: false, musicOn: true });
    expect(pressMusic({ muted: true, musicOn: true })).toEqual({ muted: false, musicOn: true });
  });
  it("Sound toggles all sound and keeps the saved music preference", () => {
    expect(pressSound({ muted: false, musicOn: false })).toEqual({ muted: true, musicOn: false });
    expect(pressSound({ muted: true, musicOn: false })).toEqual({ muted: false, musicOn: false });
    expect(pressSound({ muted: true, musicOn: true })).toEqual({ muted: false, musicOn: true });
  });
  it("music shows off when music is off or everything is muted", () => {
    expect(musicAudible({ muted: false, musicOn: true })).toBe(true);
    expect(musicAudible({ muted: false, musicOn: false })).toBe(false);
    expect(musicAudible({ muted: true, musicOn: true })).toBe(false);
  });
});

/* ---------- AudioEngine with a fake Web Audio context ---------- */
interface FakeSource {
  tag: string;
  started: boolean;
  stop: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
  loop: boolean;
}
let sources: FakeSource[] = [];
const enc = new TextEncoder();
const dec = new TextDecoder();
const param = () => ({ value: 0, linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn() });

class FakeContext {
  state = "running";
  currentTime = 0;
  destination = {};
  resume() {
    return Promise.resolve();
  }
  close() {
    return Promise.resolve();
  }
  decodeAudioData(b: ArrayBuffer) {
    return Promise.resolve({ tag: dec.decode(b) } as unknown as AudioBuffer);
  }
  createGain() {
    return { gain: param(), connect: () => this.destination };
  }
  createBufferSource() {
    const s: FakeSource & { buffer: { tag: string } | null; playbackRate: { value: number }; connect: (g: unknown) => unknown; start: () => void } = {
      tag: "",
      started: false,
      buffer: null,
      loop: false,
      playbackRate: { value: 1 },
      onended: null,
      stop: vi.fn(),
      connect: (g) => g,
      start: () => {
        s.started = true;
        s.tag = s.buffer?.tag ?? "";
        sources.push(s);
      },
    };
    return s;
  }
}

const LINE = "onb.story.1";
/** A prompt with a pre-rendered variant (the CI leak was voice/prompt.choose-count__kind-cookie.mp3). */
const PROMPT = "prompt.choose-count";
const PROMPT_VARS = { kind: "cookie" };
const PROMPT_KEY = voiceKey(PROMPT, PROMPT_VARS);
const audioRes = (url: string) => new Response(enc.encode(url), { status: 200, headers: { "content-type": "audio/mpeg" } });
function fakeFetch(input: RequestInfo | URL) {
  const url = String(input);
  if (url.endsWith("/audio/voice/manifest.json"))
    return Promise.resolve(new Response(JSON.stringify({ clips: { [LINE]: "story1.mp3", [PROMPT_KEY]: "prompt-cookie.mp3", "number.2": "n2.mp3" } }), { status: 200 }));
  return Promise.resolve(audioRes(url));
}
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const started = (part: string) => sources.filter((s) => s.tag.includes(part));

async function engine() {
  const e = new AudioEngine();
  e.unlock();
  await e.preload();
  await flush();
  return e;
}

describe("AudioEngine: music switch vs all sound", () => {
  beforeEach(() => {
    sources = [];
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("fetch", vi.fn(fakeFetch));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("music off: no music, but sound effects and the voice still play, with captions", async () => {
    const e = await engine();
    e.setMusicOn(false);
    await e.playMusic("island");
    await flush();
    expect(e.isMusicOn()).toBe(false);
    expect(e.playingMusic()).toBeNull();
    expect(started("/audio/music/")).toHaveLength(0);

    e.play("tap");
    expect(started("/audio/sfx/tap.mp3")).toHaveLength(1);

    const heard: [boolean, string][] = [];
    e.onSpeech((s, c) => heard.push([s, c]));
    const done = e.speak(LINE);
    await flush();
    const voice = started("/audio/voice/story1.mp3");
    expect(voice).toHaveLength(1);
    expect(heard).toContainEqual([true, renderLine(LINE)]);
    voice[0]!.onended?.();
    await done;
  });

  it("muted: voice, sound effects and music are all silent, captions still emitted", async () => {
    const e = await engine();
    await e.playMusic("island");
    await flush();
    expect(e.playingMusic()).toBe("island");
    const music = started("/audio/music/island.mp3")[0]!;

    e.setMuted(true);
    expect(music.stop).toHaveBeenCalled(); // faded out
    expect(e.playingMusic()).toBeNull();
    const before = sources.length;
    e.play("tap");
    e.playCount(3);
    e.sayNumber(2);
    await e.playMusic("ocean");

    vi.useFakeTimers();
    const heard: [boolean, string][] = [];
    e.onSpeech((s, c) => heard.push([s, c]));
    const done = e.speak(LINE);
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(sources.length).toBe(before);
    expect(heard).toContainEqual([true, renderLine(LINE)]);
    expect(heard.at(-1)).toEqual([false, renderLine(LINE)]); // caption kept (AppContext lingers it), not cleared
  });

  it("muting mid-line stops the voice but keeps the caption for the line's normal reading time (QA fix 3)", async () => {
    const e = await engine();
    vi.useFakeTimers();
    const heard: [boolean, string][] = [];
    e.onSpeech((s, c) => heard.push([s, c]));
    let resolved = false;
    const done = e.speak(LINE).then(() => (resolved = true));
    await vi.advanceTimersByTimeAsync(0);
    const voice = started("/audio/voice/story1.mp3");
    expect(voice).toHaveLength(1);
    heard.length = 0;

    e.setMuted(true);
    expect(voice[0]!.stop).toHaveBeenCalled(); // silent at once
    expect(heard).toEqual([]); // no "stopped" event: the caption stays
    const readMs = Math.min(9000, 900 + renderLine(LINE).length * 70);
    await vi.advanceTimersByTimeAsync(readMs - 100);
    expect(resolved).toBe(false);
    expect(heard).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    await done;
    expect(heard).toEqual([[false, renderLine(LINE)]]); // the line ends normally (AppContext lingers the caption)
  });

  it("muting while a clip is still loading keeps it silent", async () => {
    const e = await engine();
    let release: (r: Response) => void = () => undefined;
    (globalThis.fetch as ReturnType<typeof vi.fn>).mockImplementationOnce(() => new Promise<Response>((r) => (release = r)));
    const before = sources.length;
    void e.speak(LINE);
    e.setMuted(true);
    release(audioRes("/audio/voice/story1.mp3"));
    await flush();
    expect(sources.length).toBe(before);
  });

  it("prompt variant: mute while its clip is still being fetched, then the fetch resolves: nothing starts (CI race)", async () => {
    const e = await engine();
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    let release: (r: Response) => void = () => undefined;
    fetchMock.mockImplementation((input: RequestInfo | URL) =>
      String(input).includes("prompt-cookie") ? new Promise<Response>((r) => (release = r)) : fakeFetch(input));
    const heard: [boolean, string][] = [];
    e.onSpeech((sp, c) => heard.push([sp, c]));
    const before = sources.length;
    void e.speak(PROMPT, PROMPT_VARS);
    await flush(); // the fetch is now pending
    e.setMuted(true);
    release(audioRes("/audio/voice/prompt-cookie.mp3"));
    await flush();
    expect(sources.length, "no voice source after mute").toBe(before);
    expect(heard).toContainEqual([true, renderLine(PROMPT, PROMPT_VARS)]); // the caption still showed
  });

  it("prompt variant: mute after the clip decoded but before it starts: nothing starts", async () => {
    const e = await engine();
    let decodeDone: () => void = () => undefined;
    const ctx = (e as unknown as { ctx: FakeContext }).ctx;
    const realDecode = ctx.decodeAudioData.bind(ctx);
    ctx.decodeAudioData = (b: ArrayBuffer) => realDecode(b).then((buf) => new Promise<AudioBuffer>((r) => (decodeDone = () => r(buf))));
    const before = sources.length;
    void e.speak(PROMPT, PROMPT_VARS);
    await flush();
    e.setMuted(true);
    decodeDone();
    await flush();
    expect(sources.length).toBe(before);
  });

  it("number words: muted while a number clip loads stays silent (no speech fallback either)", async () => {
    const e = await engine();
    await flush();
    const before = sources.length;
    e.sayNumber(2); // cached promise from the manifest warm-up
    e.setMuted(true);
    await flush();
    expect(sources.length).toBe(before);
  });

  it("unmuting restores the saved music preference", async () => {
    const e = await engine();
    e.setMusicOn(false);
    await e.playMusic("island");
    e.setMuted(true);
    e.setMuted(false);
    await flush();
    expect(e.playingMusic()).toBeNull(); // music stays off
    e.setMuted(true);
    e.setMusicOn(true); // still muted: nothing yet
    await flush();
    expect(e.playingMusic()).toBeNull();
    e.setMuted(false);
    await flush();
    expect(e.playingMusic()).toBe("island");
  });

  it("a music change mid-speech neither stops nor restarts the voice", async () => {
    const e = await engine();
    await e.playMusic("island");
    await flush();
    const heard: [boolean, string][] = [];
    e.onSpeech((s, c) => heard.push([s, c]));
    let resolved = false;
    const done = e.speak(LINE).then(() => (resolved = true));
    await flush();
    const voice = started("/audio/voice/story1.mp3");
    expect(voice).toHaveLength(1);
    expect(heard.at(-1)).toEqual([true, renderLine(LINE)]);
    heard.length = 0; // from here on: what the music change does

    e.setMusicOn(false);
    await flush();
    expect(e.playingMusic()).toBeNull();
    e.setMusicOn(true);
    await flush();
    expect(e.playingMusic()).toBe("island");
    expect(started("/audio/music/island.mp3")).toHaveLength(2); // faded out, then started again

    expect(voice[0]!.stop).not.toHaveBeenCalled();
    expect(started("/audio/voice/story1.mp3")).toHaveLength(1); // not restarted
    expect(heard).toEqual([]); // no "stopped" event: the caption stays
    expect(resolved).toBe(false);
    voice[0]!.onended?.();
    await done;
    expect(heard.at(-1)).toEqual([false, renderLine(LINE)]);
  });
});

/* ---------- AppContext + the two buttons ---------- */
describe("Music and Sound buttons (AppContext)", () => {
  const ui = () =>
    render(
      <AppProvider>
        <AudioButtons />
      </AppProvider>,
    );
  const music = () => screen.getByTestId("music-toggle");
  const sound = () => screen.getByTestId("sound-toggle");

  beforeEach(() => clearState());
  afterEach(() => {
    cleanup();
    audio.setMuted(false);
    audio.setMusicOn(true);
  });

  it("both show, with fixed names and aria-pressed", () => {
    ui();
    expect(music().getAttribute("aria-pressed")).toBe("true");
    expect(music().getAttribute("aria-label")).toBe("Music");
    expect(music().getAttribute("aria-describedby")).toBeNull();
    expect(sound().getAttribute("aria-pressed")).toBe("true");
    expect(sound().getAttribute("aria-label")).toBe("All sound");
  });

  it("Music turns music off and leaves sound on; saved on the device", () => {
    ui();
    fireEvent.click(music());
    expect(music().getAttribute("aria-pressed")).toBe("false");
    expect(music().getAttribute("aria-label")).toBe("Music");
    expect(sound().getAttribute("aria-pressed")).toBe("true");
    expect(loadState()).toMatchObject({ music: false, muted: false });
    expect(audio.isMusicOn()).toBe(false);
    expect(audio.isMuted()).toBe(false);
  });

  it("Sound mutes everything; Music stays visible and reads off", () => {
    ui();
    fireEvent.click(sound());
    expect(sound().getAttribute("aria-pressed")).toBe("false");
    expect(sound().getAttribute("aria-label")).toBe("All sound");
    expect(music().isConnected).toBe(true);
    expect(music().getAttribute("aria-pressed")).toBe("false");
    expect(music().getAttribute("aria-label")).toBe("Music");
    expect(loadState()).toMatchObject({ muted: true, music: true });
    expect(audio.isMuted()).toBe(true);
    // while muted, Music's description says what pressing it does
    const hint = document.getElementById(music().getAttribute("aria-describedby") ?? "-");
    expect(hint?.textContent).toBe(MUSIC_WHILE_MUTED);
  });

  it("Music while muted turns sound back on with music on", () => {
    saveState({ muted: true, music: false });
    ui();
    expect(music().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(music());
    expect(music().getAttribute("aria-pressed")).toBe("true");
    expect(sound().getAttribute("aria-pressed")).toBe("true");
    expect(loadState()).toMatchObject({ muted: false, music: true });
    expect(audio.isMuted()).toBe(false);
    expect(audio.isMusicOn()).toBe(true);
  });

  it("unmuting keeps music off when the child had turned it off", () => {
    ui();
    fireEvent.click(music()); // music off
    fireEvent.click(sound()); // all off
    fireEvent.click(sound()); // all on
    expect(sound().getAttribute("aria-pressed")).toBe("true");
    expect(music().getAttribute("aria-pressed")).toBe("false");
    expect(loadState()).toMatchObject({ muted: false, music: false });
  });

  it("pressing Sound mid-line keeps the caption on screen", async () => {
    vi.useFakeTimers();
    ui();
    act(() => void audio.speak(LINE));
    expect(screen.getByTestId("live-caption").textContent).toBe(renderLine(LINE));
    fireEvent.click(sound());
    expect(sound().getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByTestId("live-caption").textContent).toBe(renderLine(LINE));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByTestId("live-caption").textContent).toBe(renderLine(LINE));
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(screen.getByTestId("live-caption").textContent).toBe(""); // cleared only after the line + linger
    vi.useRealTimers();
  });

  it("a Sound press mutes the engine inside the tap's handler (no React-effect delay)", () => {
    ui();
    const spy = vi.spyOn(audio, "setMuted");
    sound().dispatchEvent(new MouseEvent("click", { bubbles: true })); // no act(): passive effects have not run yet
    expect(audio.isMuted()).toBe(true);
    expect(spy).toHaveBeenCalledWith(true);
    spy.mockRestore();
  });

  it("captions still show while everything is muted", async () => {
    vi.useFakeTimers();
    saveState({ muted: true });
    ui();
    act(() => void audio.speak(LINE));
    expect(screen.getByTestId("live-caption").textContent).toBe(renderLine(LINE));
    await act(() => vi.advanceTimersByTimeAsync(12_000));
    vi.useRealTimers();
  });
});
