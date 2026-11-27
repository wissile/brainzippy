import { useEffect, useRef, useState } from "react";
import type { BoardProps } from "../../game/boards";
import { FoggyGoggles } from "./art";
import { focusSel, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Splash Lab boards: the answer button for one-pick items (with every hint state in its
 * class and its accessible name), the "surprise" goggles shown while a wrong guess is tested, and the keyboard rescue
 * after a miss (focus moves off a greyed-out answer onto one that can still be pressed).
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
  /** Extra words for the accessible name once this option has been tested (e.g. "tested: it sank"). */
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
      className={`sl-pick ${className} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
      style={style}
      data-testid={testid}
      data-value={id}
      aria-disabled={!canAct || out}
      tabIndex={out ? -1 : 0}
      aria-label={`${label}${tested ? `, ${tested}` : ""}${state}`}
      onClick={() => canAct && !out && act({ type: "SUBMIT", value: id })}
      {...attrs}
    >
      {children}
    </button>
  );
}

/** Dabble's goggles fog up while a surprising result is shown ("a surprise is data!"). Only during the test. */
export function Surprise({ st }: { st: BoardProps["st"] }) {
  const { wrong } = useCommon(st);
  return wrong ? <span className="sl-surprise" aria-hidden="true" data-testid="surprise"><FoggyGoggles /></span> : null;
}

/**
 * After a miss, keyboard focus never stays on an answer that has just been greyed out: it moves to the first answer
 * that can still be pressed (or to a fallback selector). Mouse/touch users are unaffected (focus only moves if it was
 * inside the board).
 */
export function useMissFocus(st: BoardProps["st"], ...fallback: string[]) {
  const root = useRef<HTMLDivElement>(null);
  useAfterMiss(st, () => {
    window.setTimeout(() => {
      const a = document.activeElement as HTMLElement | null;
      const inside = !!a && (a === document.body || !!root.current?.contains(a) || !!a.closest(".tray"));
      if (!inside) return;
      if (a && a !== document.body && a.getAttribute("aria-disabled") !== "true" && a.isConnected) return;
      focusSel(root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not([aria-disabled="true"])', ...fallback);
    }, 0);
  });
  return root;
}

/** Every answer submitted so far for this exercise, in order, without repeats (what has been tested). */
export function useTestedPicks(st: BoardProps["st"]): string[] {
  const [picked, setPicked] = useState<string[]>([]);
  const seq = st.feedback?.seq;
  useEffect(() => {
    const v = st.lastAnswer;
    if (typeof v === "string") setPicked((p) => (p.includes(v) ? p : [...p, v]));
  }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps
  return picked;
}
