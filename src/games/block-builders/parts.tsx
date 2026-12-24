import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { IconCheck } from "../../ui/icons";
import { useMediaQuery } from "../../game/useMediaQuery";
import type { BoardProps } from "../../game/boards";
import { focusSoon, readyStore, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Block Builders boards: the answer button for one-pick items (every hint state in its
 * class and its accessible name), the keyboard rescue after a miss (focus moves off a greyed-out answer onto one that
 * can still be pressed), and the ✓ / ✗ result badge (a glyph and a word, never colour alone).
 */
export interface PickProps {
  st: BoardProps["st"];
  act: BoardProps["act"];
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
  testid?: string;
  attrs?: Record<string, string>;
  style?: React.CSSProperties;
  /** Override the submit (e.g. the two-step Fix-It item checks the first step on the board). */
  onPick?: () => void;
  /** Extra "out" state (e.g. an option greyed out by the board itself). */
  out?: boolean;
  /** The modelled answer glows on this option. Default: st.model === id. */
  model?: boolean;
  /** Press and hold (or a long touch) says this option's name without choosing it: pre-readers hear the card words. */
  onHold?: () => void;
  /** The card read-out is saying this option's name now: it gets a ring. */
  reading?: boolean;
}

/** A press held for HOLD_MS says the name instead of choosing (the click that ends the hold is swallowed). One press at a time. */
export const HOLD_MS = 500;
let holdTimer: number | null = null;
let heldBy: string | null = null;
const clearHold = () => {
  if (holdTimer !== null) window.clearTimeout(holdTimer);
  holdTimer = null;
};
export function holdHandlers(id: string, onHold?: () => void) {
  if (!onHold) return {};
  return {
    onPointerDown: () => {
      heldBy = null;
      clearHold();
      holdTimer = window.setTimeout(() => {
        holdTimer = null;
        heldBy = id;
        onHold();
      }, HOLD_MS);
    },
    onPointerUp: clearHold,
    onPointerLeave: clearHold,
    onPointerCancel: clearHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
/** True (once) when this click ends a hold on `id`: the press said the name, so it doesn't choose. */
export function swallowHold(id: string): boolean {
  const h = heldBy === id;
  heldBy = null;
  return h;
}

/**
 * The word cards read aloud for pre-readers: once the prompt (and any first-time explanation) has been said and the
 * board has been quiet for a moment, Brix says each card's word while it gets a ring. Again after each miss, for the
 * cards still in play. Never over other speech, never once the child has chosen, never with the model showing.
 */
export function useReadOut(st: BoardProps["st"], ids: readonly string[], lineOf: (id: string) => string | null, speaking: boolean, say?: BoardProps["say"], enabled = true) {
  const [reading, setReading] = useState<string | null>(null);
  const doneFor = useRef(-1);
  const heard = useRef(false);
  const live = useRef(true);
  const ok = enabled && !!say && st.phase === "answering" && st.model === null;
  const cur = useRef({ ok, attempts: st.attempts, eliminated: st.eliminated });
  cur.current = { ok, attempts: st.attempts, eliminated: st.eliminated };
  useEffect(() => () => void (live.current = false), []);
  useEffect(() => {
    if (speaking) heard.current = true;
    if (!ok || speaking || !heard.current || doneFor.current === st.attempts) return;
    const t = window.setTimeout(() => {
      const at = st.attempts;
      doneFor.current = at;
      heard.current = false;
      void (async () => {
        for (const id of ids) {
          const c = cur.current;
          if (!live.current || !c.ok || c.attempts !== at) break;
          const line = lineOf(id);
          if (!line || c.eliminated.includes(id)) continue;
          setReading(id);
          await say!(line);
        }
        if (live.current) setReading(null);
      })();
    }, 800);
    return () => window.clearTimeout(t);
  }, [ok, speaking, st.attempts]); // eslint-disable-line react-hooks/exhaustive-deps
  return ok ? reading : null;
}

export function Pick({ st, act, id, label, className = "", children, testid = "choice", attrs = {}, style, onPick, out: outProp, model, onHold, reading }: PickProps) {
  const { canAct, celebrate } = useCommon(st);
  const out = outProp ?? st.eliminated.includes(id);
  const isRight = celebrate && (st.lastAnswer === id || (Array.isArray(st.lastAnswer) && st.lastAnswer.includes(id)));
  const isWrong = st.phase === "feedback" && st.feedback?.correct === false && (st.lastAnswer === id || (Array.isArray(st.lastAnswer) && st.lastAnswer.includes(id) && st.check?.parts && Object.values(st.check.parts).includes(false)));
  const isModel = model ?? st.model === id;
  const state = isModel ? ". This one glows: press it" : out ? ". Tried already" : isRight ? ". Yes!" : "";
  return (
    <button
      type="button"
      className={`bl-pick ${className} ${reading ? "is-reading" : ""} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
      style={style}
      data-testid={testid}
      data-value={id}
      aria-disabled={!canAct || out}
      tabIndex={out ? -1 : 0}
      aria-label={`${label}${state}`}
      {...holdHandlers(id, onHold)}
      onClick={() => {
        if (swallowHold(id) || !canAct || out) return;
        if (onPick) onPick();
        else act({ type: "SUBMIT", value: id });
      }}
      {...attrs}
    >
      {children}
    </button>
  );
}

/**
 * After a miss, keyboard focus never stays on an answer that has just been greyed out: it moves to the glowing model,
 * else the first answer that can still be pressed (or a fallback). Mouse/touch users are unaffected.
 */
export function useMissFocus(st: BoardProps["st"], ...fallback: string[]) {
  const root = useRef<HTMLDivElement>(null);
  useAfterMiss(st, () => focusSoon(() => root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)', ...fallback));
  return root;
}

/** The answer tested last (the result shown in the scene stays until the next test). */
export function useLastTested(st: BoardProps["st"]): string | null {
  const [last, setLast] = useState<string | null>(null);
  const seq = st.feedback?.seq;
  useEffect(() => {
    const v = st.lastAnswer;
    if (typeof v === "string") setLast(v);
  }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setLast(null), [st.exercise.id]);
  return last;
}

/** The result of a test: a ✓ or ✗ in a badge and a word (never colour alone). */
export function ResultBadge({ ok, word, testid = "result" }: { ok: boolean; word: string; testid?: string }) {
  return (
    <span className={`bl-result ${ok ? "is-ok" : "is-bad"}`} data-testid={testid} data-ok={ok ? "true" : "false"} aria-hidden="true">
      <span className="bl-result-glyph">{ok ? "✓" : "✗"}</span>
      <span className="bl-result-word">{word}</span>
    </span>
  );
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The green Ready button (what it submits comes from the board, through the ready store). */
export function ReadyButton({ st, act }: Pick<BoardProps, "st" | "act">) {
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && st.phase === "answering" && enabled;
  return (
    <button
      type="button"
      className={`done-btn bl-ready ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
      data-testid="done"
      aria-label={glow ? "Ready! Test it. This button glows: press it" : "Ready! Test it"}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
    >
      <IconCheck />
      <span className="bl-ready-word">Ready!</span>
    </button>
  );
}


/**
 * Where a train car's Ready sits. In portrait the tray shares the bottom band with the mascot, so Ready there costs the
 * rows no height; in landscape the tray is a row of its own under the board, so Ready moves onto the board beside the
 * rows and the empty tray gives its height to them (three rows of 64 px parts fit a phone on its side).
 */
export const TRAIN_READY_IN_TRAY = "(orientation: portrait)";
export const useTrainReadyInTray = () => useMediaQuery(TRAIN_READY_IN_TRAY);
