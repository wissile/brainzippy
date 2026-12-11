import { useEffect, useRef, useState } from "react";
import { Bobbo } from "../../characters/Bobbo";
import type { MascotState } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { WornClothes } from "./art";
import type { Clothes } from "./generator";
import { focusSoon, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Picnic Map boards: the answer button for one-pick items (every hint state in its
 * class and its accessible name) and the keyboard rescue after a miss (focus moves off a greyed-out answer onto one that
 * can still be pressed).
 */
export interface PickProps {
  st: BoardProps["st"];
  act: BoardProps["act"];
  id: string | number;
  label: string;
  className?: string;
  children: React.ReactNode;
  testid?: string;
  attrs?: Record<string, string>;
  style?: React.CSSProperties;
  /** May the modelled answer glow now? (The roll call waits until the worked count has finished.) Default true. */
  modelOn?: boolean;
}

export function Pick({ st, act, id, label, className = "", children, testid = "choice", attrs = {}, style, modelOn = true }: PickProps) {
  const { canAct, celebrate } = useCommon(st);
  const out = st.eliminated.includes(id);
  const isRight = celebrate && st.lastAnswer === id;
  const isWrong = st.phase === "feedback" && st.feedback?.correct === false && st.lastAnswer === id;
  const isModel = modelOn && st.model === id;
  const state = isModel ? ". This one glows: press it" : out ? ". Tried already" : isRight ? ". Yes!" : "";
  return (
    <button
      type="button"
      className={`pm-pick ${className} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
      style={style}
      data-testid={testid}
      data-value={String(id)}
      aria-disabled={!canAct || out}
      tabIndex={out ? -1 : 0}
      aria-label={`${label}${state}`}
      onClick={() => canAct && !out && act({ type: "SUBMIT", value: id })}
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

/** Every answer submitted so far for this exercise, in order, without repeats. */
export function useTestedPicks(st: BoardProps["st"]): (string | number)[] {
  const [picked, setPicked] = useState<(string | number)[]>([]);
  const seq = st.feedback?.seq;
  useEffect(() => {
    const v = st.lastAnswer;
    if (typeof v === "string" || typeof v === "number") setPicked((p) => (p.includes(v) ? p : [...p, v]));
  }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps
  return picked;
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Bobbo in the weather, wearing what has been chosen. The clothes are drawn in Bobbo's own box (art.tsx WornClothes);
 * Bobbo's own idle bob is switched off here (CSS) so the clothes never slide off him; the whole of him hops instead
 * when he is happy, and shivers or droops (by state) while he still needs something.
 */
export function DressedBobbo({ wearing, state }: { wearing: readonly Clothes[]; state: MascotState }) {
  return (
    <span className={`pm-dressed is-${state}`} aria-hidden="true" data-testid="dressed-bobbo" data-wearing={wearing.join(" ")}>
      <Bobbo state={state} size="100%" />
      <WornClothes items={wearing} />
    </span>
  );
}
