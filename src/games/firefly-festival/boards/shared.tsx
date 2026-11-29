import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../../../app/AppContext";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { IconCheck, IconPlay } from "../../../ui/icons";
import { BeatDot } from "../art";
import { BEAT_SHORT, type Beat, type Dance } from "../logic";

/**
 * Shared pieces for the festival boards: state helpers, the run animation (programs perform before they are
 * checked), pointer drag with tap and keyboard alternatives, focus helpers, the action button and pattern strips.
 */
export function useCommon(st: BoardProps["st"]) {
  const { reducedMotion } = useApp();
  const canAct = st.phase === "answering";
  const celebrate = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const wrong = st.phase === "feedback" && st.feedback?.correct === false;
  const locked = st.model !== null; // worked model showing: only the glowing control is live
  return { reducedMotion, canAct, celebrate, wrong, locked };
}

/** After a wrong answer: run `fn(parts)` once when the board is back in "answering". */
export function useAfterMiss(st: BoardProps["st"], fn: (parts: Readonly<Record<string, boolean>>) => void) {
  const seen = useRef("");
  useEffect(() => {
    const fb = st.feedback;
    const key = `${st.exercise.id}:${fb?.seq ?? 0}`;
    if (st.phase !== "answering" || !fb || fb.correct || seen.current === key) return;
    seen.current = key;
    fn(st.check?.parts ?? {});
  }, [st.phase, st.feedback?.seq, st.exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Focus the first element matching any selector (in order). */
export function focusSel(root: HTMLElement | null, ...sels: string[]): boolean {
  for (const sel of sels) {
    const el = (root?.querySelector(sel) ?? null) as HTMLElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      return true;
    }
  }
  return false;
}
export const isKeyboard = () => typeof document !== "undefined" && document.documentElement.classList.contains("ff-kbd");
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) document.documentElement.classList.add("ff-kbd");
  }, true);
  window.addEventListener("pointerdown", () => document.documentElement.classList.remove("ff-kbd"), true);
}

/**
 * After a miss, keyboard users land on a sensible live control (the glowing model control, else Run/Check, else the
 * first live answer) — never on a greyed-out one or a digit key that Enter would press.
 */
export function useMissFocus(st: BoardProps["st"], root: React.RefObject<HTMLElement | null>, ...sels: string[]) {
  useAfterMiss(st, () => {
    window.setTimeout(() => {
      if (!isKeyboard()) return;
      const a = document.activeElement as HTMLElement | null;
      const stale = !a || a === document.body || !a.isConnected || a.getAttribute("aria-disabled") === "true" || a.classList.contains("is-out") || a.dataset.testid === "key";
      if (stale || st.model !== null) focusSel(root.current, ".is-model:not([aria-disabled='true'])", ...sels);
    }, 40);
  });
}

/**
 * Play `total` steps of a run (one every `ms`; reduced motion: all at once), then call `done`. The board shows step i
 * as it happens (a beat, a cue, a fruit), so a program always performs before it is checked.
 */
export function useRun(reducedMotion: boolean) {
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearInterval(timer.current), []);
  const start = (total: number, ms: number, done: () => void, onStep?: (i: number) => void) => {
    window.clearInterval(timer.current);
    setRunning(true);
    if (reducedMotion || total <= 0) {
      setStep(total - 1);
      timer.current = window.setTimeout(() => {
        setRunning(false);
        done();
      }, 120);
      return;
    }
    let i = -1;
    setStep(-1);
    timer.current = window.setInterval(() => {
      i += 1;
      if (i < total) {
        setStep(i);
        onStep?.(i);
        return;
      }
      window.clearInterval(timer.current);
      setRunning(false);
      done();
    }, ms);
  };
  const reset = () => {
    window.clearInterval(timer.current);
    setRunning(false);
    setStep(-1);
  };
  return { step, running, start, reset };
}

// ---------------------------------------------------------------- drag (tap and keyboard alternatives in each board)

export interface Drag { id: string; x: number; y: number; sx: number; sy: number; active: boolean }
const dropAt = (x: number, y: number): string | null =>
  (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-ff-drop]")?.dataset.ffDrop ?? null;

/** Pointer drag. A press without movement is a tap (handled by onClick); a click right after a drag is ignored. */
export function useDrag(canAct: boolean, onDrop: (id: string, target: string | null) => void, busy?: () => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const ref = useRef<Drag | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const suppress = useRef(-Infinity);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = ref.current;
      if (!d) return;
      const active = d.active || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 10;
      if (active && !d.active) {
        audio.play("pickup", { gain: 0.5 });
        busy?.();
      }
      const next = { ...d, x: e.clientX, y: e.clientY, active };
      ref.current = next;
      setDrag(next);
      setHot(active ? dropAt(e.clientX, e.clientY) : null);
    };
    const up = (e: PointerEvent) => {
      const d = ref.current;
      if (d?.active) {
        suppress.current = e.timeStamp;
        dropRef.current(d.id, dropAt(e.clientX, e.clientY));
      }
      ref.current = null;
      setDrag(null);
      setHot(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (e: React.PointerEvent, id: string) => {
    if (!canAct || e.button !== 0) return;
    const d = { id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, active: false };
    ref.current = d;
    setDrag(d);
  };
  const ignoreClick = (e: React.MouseEvent) => e.timeStamp - suppress.current < 80;
  return { drag: drag?.active ? drag : null, hot, start, ignoreClick };
}
/** The dragged block under the finger (portalled, so no container or transform can offset it). */
export const Ghost = ({ drag, children }: { drag: Drag | null; children: React.ReactNode }) =>
  drag ? createPortal(<div className="ff-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{children}</div>, document.body) : null;

// ---------------------------------------------------------------- pieces

/** Run / Check: the board's main button (data-testid="done"). Glows in the worked model. */
export function ActionButton({ kind, enabled, glow, right, onPress, idle }: { kind: "run" | "check"; enabled: boolean; glow: boolean; right: boolean; onPress: () => void; idle?: boolean }) {
  return (
    <button
      type="button"
      className={`ff-action ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
      data-testid="done"
      {...(idle ? { "data-ff-idle": "" } : {})}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      aria-label={kind === "run" ? "Run the program" : "Check my answer"}
      onClick={() => enabled && onPress()}
    >
      {kind === "run" ? <IconPlay /> : <IconCheck />}
      <span>{kind === "run" ? "Run" : "Check"}</span>
    </button>
  );
}

/** A row of beats (cue card or the firefly's run). `marks[i]`: false = this beat differs from the cue card. */
export function PatternStrip({ beats, label, marks, upTo, length, testId }: { beats: readonly (Beat | null)[]; label: string; marks?: readonly (boolean | undefined)[]; upTo?: number; length?: number; testId?: string }) {
  const n = Math.max(length ?? 0, beats.length);
  return (
    <div className="ff-strip" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} data-testid={testId}>
      {Array.from({ length: n }, (_, i) => {
        const b = upTo !== undefined && i > upTo ? null : (beats[i] ?? null);
        const bad = marks?.[i] === false;
        return (
          <span key={i} className={`ff-strip-beat ${bad ? "is-bad" : ""} ${upTo === i ? "is-now" : ""}`}>
            <BeatDot b={b} />
          </span>
        );
      })}
    </div>
  );
}
export const beatsLabel = (beats: readonly Beat[]) => (beats.length ? beats.map((b) => BEAT_SHORT[b]).join(", ") : "nothing yet");

/** A read-only repeat block: `repeat n` with its body blocks inside (programs shown in predict / show / fix). */
export function RepeatCard({ d, compact = false }: { d: Dance; compact?: boolean }) {
  const body = d.body.filter((b): b is Beat => b !== null);
  return (
    <span className={`ff-repeat-card ${compact ? "is-compact" : ""}`} aria-hidden="true">
      <span className="ff-repeat-head">repeat <b>{d.count}</b></span>
      <span className="ff-repeat-body">
        {body.map((b, i) => (
          <span key={i} className={`ff-block beat-${b}`}><BeatDot b={b} size={18} />{BEAT_SHORT[b]}</span>
        ))}
      </span>
    </span>
  );
}

/** Option button classes for the hint ladder: wrong pick, greyed out, worked model, right. */
export function optionState(st: BoardProps["st"], id: string, celebrate: boolean) {
  const out = st.eliminated.includes(id);
  const model = st.model === id || (Array.isArray(st.model) && (st.model as readonly string[]).includes(id));
  const wrongPick = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === id;
  const right = celebrate && st.lastAnswer === id;
  return { out, model, wrongPick, right, cls: `${out ? "is-out" : ""} ${model && st.phase === "answering" ? "is-model" : ""} ${wrongPick ? "is-wrong" : ""} ${right ? "is-right" : ""}` };
}
