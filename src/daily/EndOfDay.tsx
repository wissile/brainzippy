import { track } from "../analytics/track";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ParentGate } from "../account/ui";
import { useSpeakWhenReady } from "./useSpeakWhenReady";
import { useApp } from "../app/AppContext";
import { audio } from "../audio/AudioEngine";
import { VOICE_LINES, renderLine } from "../audio/voiceLines";
import { DEFAULT_MONSTER, Monster } from "../characters/Monster";
import { getSkill } from "../content/registry";
import { Zzz } from "../game/scenes";
import { loadState } from "../services/storage";
import { AudioButtons, NavButton, SpeechBubble } from "../ui/controls";
import { Critter, hostOf } from "./critters";
import { dailyStatus, keepPlaying, keepPlayingNeedsGrownUp, tomorrowPreview, worldsPlayed } from "./store";
import "./daily.css";

/** Kid-language recap line for a world: its own `daily.recap.<world>` line, or a friendly generic one. */
export const recapLine = (worldId: string): string => (VOICE_LINES[`daily.recap.${worldId}`] ? `daily.recap.${worldId}` : "daily.recap.other");

/** Moon now, sun tomorrow: a gentle picture of "sleep, then come back" instead of a countdown clock. */
function MoonAndSun() {
  return (
    <svg className="eod-sky-arc" viewBox="0 0 320 130" role="img" aria-label="The moon is out now. The sun comes back tomorrow." data-testid="moon-sun">
      <path d="M44 104 Q160 -14 276 104" fill="none" stroke="#FFF3C4" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 14" opacity="0.8" />
      <g className="eod-moon">
        <circle cx="44" cy="92" r="30" fill="#FFF6D0" />
        <circle cx="58" cy="82" r="27" fill="#2E2470" />
        <circle cx="30" cy="96" r="3.5" fill="#E9DDA8" />
      </g>
      <g className="eod-sun">
        <clipPath id="eod-horizon"><rect x="200" y="0" width="120" height="112" /></clipPath>
        <g clipPath="url(#eod-horizon)">
          <g stroke="#FFD43B" strokeWidth="5" strokeLinecap="round">
            {[-60, -30, 0, 30, 60].map((a) => (
              <line key={a} x1="276" y1="112" x2={276 + Math.sin((a * Math.PI) / 180) * 58} y2={112 - Math.cos((a * Math.PI) / 180) * 58} />
            ))}
          </g>
          <circle cx="276" cy="112" r="34" fill="#FFE066" stroke="#2B2140" strokeWidth="4" />
        </g>
        <line x1="222" y1="112" x2="320" y2="112" stroke="#FFF3C4" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      </g>
      {[[120, 30], [200, 22], [160, 62], [98, 70]].map(([x, y]) => (
        <path key={x} d={`M${x} ${y! - 6} L${x! + 2} ${y! - 2} L${x! + 6} ${y} L${x! + 2} ${y! + 2} L${x} ${y! + 6} L${x! - 2} ${y! + 2} L${x! - 6} ${y} L${x! - 2} ${y! - 2} Z`} fill="#FFE27A" />
      ))}
    </svg>
  );
}

/** Night sky with twinkling stars and dark hills (the moon lives in the moon-and-sun picture). */
function NightBackground() {
  return (
    <svg className="bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="eod-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B1440" /><stop offset="0.6" stopColor="#2E2470" /><stop offset="1" stopColor="#4B3A8F" /></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#eod-night)" />
      <g fill="#fff">{Array.from({ length: 44 }, (_, i) => <circle key={i} className="twinkle" cx={(i * 397) % 1600} cy={(i * 211) % 520} r={1.5 + (i % 3)} style={{ animationDelay: `${(i % 7) * 0.4}s` }} />)}</g>
      <path d="M0 640 Q260 560 520 610 T1060 590 T1600 610 L1600 900 L0 900 Z" fill="#2F5E4A" />
      <path d="M0 730 Q400 680 800 712 T1600 700 L1600 900 L0 900 Z" fill="#24503D" />
    </svg>
  );
}

/** A gold star with a "go" arrow: the picture on the "Keep playing" button (not a sun: the sun means "tomorrow" here). */
function StarGo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="eod-keep-pic">
      <path d="M24 3.5 L30 16.4 L44.2 18 L33.6 27.6 L36.6 41.6 L24 34.4 L11.4 41.6 L14.4 27.6 L3.8 18 L18 16.4 Z" fill="#FFD43B" stroke="#2B2140" strokeWidth="3" strokeLinejoin="round" />
      <path d="M20.5 19.5 L30 25 L20.5 30.5 Z" fill="#2B2140" stroke="#2B2140" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** A grown-up allows more play (the parent turned "let my child keep playing" off). Modal; the app behind is inert. */
function GrownUpDialog({ onPass, onClose }: { onPass: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("input")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("button, input")].filter((el) => !el.hasAttribute("disabled"));
      if (!f.length) return;
      const first = f[0]!, last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    return () => {
      window.removeEventListener("keydown", onKey, true);
      root?.removeAttribute("inert");
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="eod-dialog-backdrop" data-testid="keep-playing-gate" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="eod-dialog" role="dialog" aria-modal="true" aria-labelledby="pa-gate-title" ref={box}>
        <ParentGate onPass={onPass} onCancel={onClose} />
        <p className="eod-gate-note">Your settings ask for a grown-up before more games today. Change this on the Grown-ups page.</p>
      </div>
    </div>,
    document.body,
  );
}

/** The "Keep playing" button shows this long after the monster falls asleep if the voice hasn't reached its cue. */
const OFFER_AFTER_SLEEP_MS = 6000;

/**
 * Set when "Keep playing" leads back to the trail, so the trail can put keyboard focus on its next stop (WCAG 2.4.3)
 * instead of leaving it on <body>. Read once by `takeTrailFocus()`.
 */
let focusTrailOnArrival = false;
export function takeTrailFocus(): boolean {
  const v = focusTrailOnArrival;
  focusTrailOnArrival = false;
  return v;
}

/**
 * "That's today's adventure!" — shown once today's limit is reached (map, and any /play URL). The monster falls asleep;
 * "Keep playing" (D-052) wakes it and starts one more block of K rounds today, then `onContinue` takes the child back
 * to the trail. When a grown-up turned that off, the button opens the parent gate instead.
 */
export function EndOfDay({ onContinue }: { onContinue: () => void }) {
  const { caption, reducedMotion } = useApp();
  const st = loadState();
  const monster = st.profile.monster ?? DEFAULT_MONSTER;
  const played = useMemo(() => worldsPlayed(), []);
  const teaser = useMemo(() => tomorrowPreview(), []);
  const canKeep = useMemo(() => dailyStatus().canKeepPlaying, []);
  const needsGrownUp = useMemo(() => keepPlayingNeedsGrownUp(), []);
  const [asleep, setAsleep] = useState(false);
  const [waking, setWaking] = useState(false);
  const wakingRef = useRef(false);
  const [gate, setGate] = useState(false);
  const gateRef = useRef(false); // the gate opened: the scene's voice sequence stops (a ref: the sequence reads it later)
  const keepBtn = useRef<HTMLButtonElement>(null);
  const alive = useRef(true);
  // the button comes after the celebration: when the voice reaches its cue, or a few seconds after the monster sleeps
  const [offer, setOffer] = useState(false);

  // the whole scene is voiced; if audio is still locked (full page load) it replays after the first tap.
  // Pressing "Keep playing" stops the sequence (skip), so the wake-up line is never talked over.
  useSpeakWhenReady(
    () => [
      "daily.end.title", "daily.end.yawn", "daily.end.recap", ...played.slice(0, 3).map((w) => recapLine(w.id)),
      teaser?.isNew ? "daily.teaser.new" : "daily.teaser.more", "daily.end.tomorrow",
      ...(canKeep ? [needsGrownUp ? "daily.end.star.ask" : "daily.end.star"] : []),
    ],
    () => wakingRef.current || gateRef.current,
    450,
    (line) => line.startsWith("daily.end.star") && setOffer(true),
  );
  useEffect(() => {
    if (!asleep || offer) return;
    const t = window.setTimeout(() => setOffer(true), OFFER_AFTER_SLEEP_MS);
    return () => window.clearTimeout(t);
  }, [asleep, offer]);
  useEffect(() => {
    alive.current = true; // (StrictMode runs effects twice in development)
    track("daily", { k1: "limit-reached" });
    track("screen", { k1: "end-of-day" });
    void audio.playMusic("island");
    const t = window.setTimeout(() => setAsleep(true), reducedMotion ? 1200 : 2600);
    return () => {
      alive.current = false;
      window.clearTimeout(t);
      audio.stopVoice();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Wake the monster (stretch + smile; instant with reduced motion), say the line, then start the extra block and go back
   * to the trail. The block starts only at the end, so the scene (which shows while today is locked) stays until then.
   */
  const wake = (grownUp: boolean) => {
    const now = dailyStatus();
    if (wakingRef.current || !now.locked || !now.canKeepPlaying || (needsGrownUp && !grownUp)) return;
    wakingRef.current = true;
    setWaking(true);
    audio.play("star");
    // the line plays while the monster stretches; navigation never waits on audio for more than a moment
    const minMs = reducedMotion ? 700 : 1500;
    void Promise.all([
      Promise.race([audio.speak("daily.more.yay"), new Promise((r) => window.setTimeout(r, 3200))]),
      new Promise((r) => window.setTimeout(r, minMs)),
    ]).then(() => {
      if (!alive.current || !keepPlaying({ grownUp })) return;
      track("daily", { k1: "keep-playing" }); // counted only once the block really started
      focusTrailOnArrival = true;
      onContinue();
    });
  };
  const onKeep = () => {
    if (wakingRef.current) return;
    if (needsGrownUp) {
      gateRef.current = true;
      setGate(true);
      void audio.speak("daily.more.ask");
    } else wake(false);
  };
  const closeGate = () => {
    setGate(false);
    window.setTimeout(() => keepBtn.current?.focus({ preventScroll: true }), 0);
  };
  const monsterState = waking ? "awake" : asleep ? "sleeping" : "yawning";

  return (
    <main className="eod" data-testid="end-of-day">
      <div className="eod-bg" aria-hidden="true"><NightBackground /></div>
      <div className="eod-top">
        <NavButton to="/map" kind="back" label="Back to Monster Island" />
        <span />
        <AudioButtons />
      </div>
      <section className="eod-stage">
        <MoonAndSun />
        <div className={`eod-monster ${waking ? "waking" : asleep ? "asleep" : "yawning"}`} data-testid="eod-monster" data-state={monsterState}>
          <Monster
            config={monster}
            state={waking ? "celebrating" : asleep ? "sleeping" : "greeting"}
            size="100%"
            label={`${st.profile.monsterName || "Your monster"} is ${waking ? "waking up with a big smile" : asleep ? "fast asleep" : "yawning"}`}
          />
          {asleep && !waking && <Zzz x={72} y={8} />}
          <div className="eod-bed" aria-hidden="true" />
        </div>
      </section>
      <section className="eod-panel">
        <h1 className="eod-title">That's today's adventure!</h1>
        {played.length > 0 && (
          <ul className="eod-recap" data-testid="recap" aria-label="What you did today">
            {played.map((w) => (
              <li key={w.id} className="eod-recap-item">
                <span className="eod-critter" aria-hidden="true"><Critter id={hostOf(w)} /></span>
                <span className="eod-recap-text">
                  <b>{renderLine(recapLine(w.id))}</b>
                  <small>For grown-ups: {w.skills.map((s) => getSkill(s)?.title ?? s).join(" · ")}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
        {teaser && (
          <div className="eod-teaser" data-testid="teaser">
            <span className="eod-critter" aria-hidden="true"><Critter id={hostOf(teaser.world)} /></span>
            <span><b>Tomorrow{teaser.isNew ? ": something new!" : ""}</b><small>{teaser.world.title} is waiting for you.</small></span>
          </div>
        )}
        <div className="eod-end">
        <p className="eod-come-back" data-testid="come-back">Come back tomorrow!</p>
        {canKeep && offer && (
          <button
            ref={keepBtn}
            type="button"
            className={`eod-keep ${needsGrownUp ? "ask" : ""}`}
            data-testid="keep-playing"
            data-needs-grown-up={needsGrownUp ? "true" : "false"}
            aria-label={needsGrownUp ? "Keep playing: ask a grown-up first" : "Keep playing: wake up and play a little more"}
            aria-haspopup={needsGrownUp ? "dialog" : undefined}
            aria-disabled={waking || undefined}
            onClick={onKeep}
          >
            <StarGo />
            <span className="eod-keep-text">
              <b>Keep playing</b>
              {needsGrownUp && <small>Ask a grown-up</small>}
            </span>
          </button>
        )}
        </div>
      </section>
      {/* the caption has its own band at the bottom, so it never covers a card */}
      <div className="eod-caption-band">
        <SpeechBubble text={caption} tail="down" className="eod-caption" />
      </div>
      {gate && <GrownUpDialog onClose={closeGate} onPass={() => { setGate(false); wake(true); }} />}
    </main>
  );
}
