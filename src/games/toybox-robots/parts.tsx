import { useEffect, useRef, useState } from "react";
import type { BoardProps } from "../../game/boards";
import { focusSoon, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Toybox Robots boards: the answer button for one-tap items (every hint state in its
 * class and its accessible name) and the keyboard rescue after a miss (focus moves off a greyed-out answer onto one
 * that can still be pressed).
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
  /** Extra words for the accessible name once this option has been tried (e.g. "tried: the robot spun"). */
  tested?: string;
  style?: React.CSSProperties;
}

export function Pick({ st, act, id, label, className = "", children, testid = "choice", attrs = {}, tested, style }: PickProps) {
  const { canAct, celebrate } = useCommon(st);
  const out = st.eliminated.includes(id);
  const isRight = celebrate && st.lastAnswer === id;
  const isWrong = st.phase === "feedback" && st.feedback?.correct === false && st.lastAnswer === id;
  const isModel = st.model === id;
  const state = isModel ? ". This one glows: press it" : out ? ". Tried already" : "";
  return (
    <button
      type="button"
      className={`tr-pick ${className} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
      style={style}
      data-testid={testid}
      data-value={id}
      aria-disabled={!canAct || out}
      tabIndex={!canAct || out ? -1 : 0}
      aria-label={`${label}${tested ? `, ${tested}` : ""}${state}`}
      onClick={() => canAct && !out && act({ type: "SUBMIT", value: id })}
      {...attrs}
    >
      {children}
    </button>
  );
}

/**
 * After a miss, keyboard focus never stays on an answer that has just been greyed out: it moves to the glowing answer,
 * else the first answer that can still be pressed (or a fallback selector). Mouse/touch users are unaffected.
 */
export function useMissFocus(st: BoardProps["st"], ...fallback: string[]) {
  const root = useRef<HTMLDivElement>(null);
  useAfterMiss(st, () => focusSoon(() => root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)', ...fallback));
  return root;
}

/** The answer submitted most recently while the robot acts it out (null before any try). */
export function useLastTry(st: BoardProps["st"]): string | null {
  const [last, setLast] = useState<string | null>(null);
  const seq = st.feedback?.seq;
  useEffect(() => {
    if (typeof st.lastAnswer === "string") setLast(st.lastAnswer);
  }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps
  return last;
}

/**
 * A step counter for robot animations: counts 0..n while `run` is true (one step per `ms`), jumps to n with reduced
 * motion, and resets to 0 when `run` turns false.
 */
export function useSteps(run: boolean, n: number, ms: number, reduced: boolean, key: unknown): number {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!run) {
      setI(0);
      return;
    }
    if (reduced) {
      setI(n);
      return;
    }
    setI(0);
    let k = 0;
    const id = window.setInterval(() => {
      k += 1;
      setI(k);
      if (k >= n) window.clearInterval(id);
    }, ms);
    return () => window.clearInterval(id);
  }, [run, n, ms, reduced, key]);
  return i;
}
