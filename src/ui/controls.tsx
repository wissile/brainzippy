import { useId } from "react";
import { audio } from "../audio/AudioEngine";
import { useApp } from "../app/AppContext";
import { musicAudible } from "../app/soundPrefs";
import { IconBack, IconHome, IconMusic, IconSound } from "./icons";

/**
 * All sound off/on (voice, sound effects and music). Captions keep showing when it is off (D-054).
 * Fixed name "All sound" + aria-pressed (a toggle button's name must not flip with its state).
 */
export function SoundButton() {
  const { muted, toggleMute } = useApp();
  return (
    <button
      type="button"
      className={`icon-btn sound-btn ${muted ? "audio-off" : ""}`}
      aria-label="All sound"
      aria-pressed={!muted}
      data-testid="sound-toggle"
      onClick={(e) => {
        e.stopPropagation(); // inside a story, a tap on the screen also means "next"
        toggleMute();
        if (muted) window.setTimeout(() => audio.play("tap"), 30);
      }}
    >
      <IconSound on={!muted} />
    </button>
  );
}

/**
 * Music only: voice, captions and sound effects keep playing. Shown even while everything is muted (it then reads
 * "off"), and pressing it then turns sound back on with music on, so it is never a dead button (D-054).
 * Fixed name "Music" + aria-pressed; while muted, its description says that pressing it turns sound back on.
 */
export function MusicButton() {
  const { musicOn, toggleMusic, muted } = useApp();
  const on = musicAudible({ muted, musicOn });
  const hintId = useId();
  return (
    <>
      <button
        type="button"
        className={`icon-btn music-btn ${on ? "" : "audio-off"}`}
        aria-label="Music"
        aria-pressed={on}
        aria-describedby={muted ? hintId : undefined}
        data-testid="music-toggle"
        onClick={(e) => {
          e.stopPropagation();
          toggleMusic();
          if (muted) window.setTimeout(() => audio.play("tap"), 30);
        }}
      >
        <IconMusic on={on} />
      </button>
      {muted && <span id={hintId} className="sr-only" data-testid="music-toggle-hint">{MUSIC_WHILE_MUTED}</span>}
    </>
  );
}
export const MUSIC_WHILE_MUTED = "All sound is off. Pressing Music turns sound back on, with music.";

/** Music + sound toggles, grouped for top bars: on every child-facing screen, in the top-right corner (D-054). */
export function AudioButtons({ className = "" }: { className?: string }) {
  return (
    <span className={`audio-btns ${className}`} role="group" aria-label="Sound">
      <MusicButton />
      <SoundButton />
    </span>
  );
}

export function NavButton({ to, kind = "home", label }: { to: string; kind?: "home" | "back"; label: string }) {
  const { navigate } = useApp();
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      data-testid={`nav-${kind}`}
      onClick={() => {
        audio.play("tap");
        navigate(to);
      }}
    >
      {kind === "home" ? <IconHome /> : <IconBack />}
    </button>
  );
}

/** Speech bubble that mirrors the current spoken line (always visible: the caption IS the no-audio alternative). */
export function SpeechBubble({ text, className = "", tail = "left" }: { text: string; className?: string; tail?: "left" | "down" | "right" }) {
  if (!text) return null;
  return (
    <div className={`speech-bubble tail-${tail} ${className}`} data-testid="speech-bubble">
      {text}
    </div>
  );
}
