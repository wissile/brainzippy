import { useRef } from "react";
import type { AnswerOption } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { fitGrid, useCommon, useMissFocus, useSize } from "./shared";

/**
 * A grid of big picture cards for a pick-one (choice) test. Cards are as large as the zone allows (aspect = width ÷
 * height), never under 64 px. States: greyed out after a miss (`is-out`), the wrong pick nudges (`is-wrong`), the right
 * one shines (`is-right`), and the worked model glows (`is-model`). Each state is in the card's accessible name.
 */
export function ChoiceCards({
  st, act, options, render, describe, label, aspect = 1, showText = true, maxH = 220, className = "", tutorialId,
}: Pick<BoardProps, "st" | "act"> & {
  options: readonly AnswerOption[];
  render: (o: AnswerOption, tested: boolean) => React.ReactNode;
  describe: (o: AnswerOption) => string;
  label: string;
  aspect?: number;
  showText?: boolean;
  maxH?: number;
  className?: string;
  /** Tutorial: the option the pointing hand rests on. */
  tutorialId?: string;
}) {
  const { canAct, celebrate, tested } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = fitGrid(options.length, zone.w - 8, zone.h - 8, aspect, 12, maxH);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  return (
    <div ref={root} className={`rp-cards-wrap ${className}`}>
      <div className="rp-cards" ref={zoneRef} data-rp-idle="">
        <div className="rp-cards-grid" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const out = st.eliminated.includes(o.id);
            const isRight = celebrate && st.lastAnswer === o.id;
            const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === o.id;
            const isModel = st.model === o.id;
            const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`rp-card ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="choice"
                data-value={o.id}
                {...(tutorialId === o.id ? { "data-rp-tutorial": "" } : {})}
                aria-disabled={!canAct || out}
                tabIndex={out ? -1 : 0}
                aria-label={`${describe(o)}${state}`}
                onClick={() => canAct && !out && act({ type: "SUBMIT", value: o.id })}
              >
                <span className="rp-card-pic">{render(o, tested)}</span>
                {showText && o.text && <span className="rp-card-text" aria-hidden="true">{o.text}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
