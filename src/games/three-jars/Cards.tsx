import { useRef } from "react";
import type { AnswerOption } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { fitGrid, useCommon, useMissFocus, useSize } from "./shared";

/**
 * A grid of big cards for a pick-one (adapted from Playground Build, same project). Cards are as large as the zone
 * allows, never under 64 px (under-7s). States: greyed out after a miss (`is-out`, out of the Tab order), the wrong
 * pick nudges (`is-wrong`), the right one shines (`is-right`), the worked model glows (`is-model`). A tested card shows
 * its result as a ✓ or ✗ chip with a word, IN THE CARD'S FLOW (its own row above the picture), so on a narrow card it
 * can never sit on the picture or the words (QA lesson). Each state is in the card's accessible name.
 */
export interface CardSpec {
  options: readonly AnswerOption[];
  render: (o: AnswerOption, shown: boolean) => React.ReactNode;
  describe: (o: AnswerOption, shown: boolean) => string;
  result?: (o: AnswerOption) => { ok: boolean; word: string } | null;
  label: string;
  aspect?: number;
  maxH?: number;
  showText?: boolean;
  tutorialId?: string;
  describedBy?: string;
  /** Extra class per card (e.g. a coin's size class). */
  cardClass?: (o: AnswerOption) => string;
}

export const LIVE_CARD = '[data-testid="choice"]:not(.is-out):not([aria-disabled="true"])';

export function ChoiceCards({ st, act, spec }: Pick<BoardProps, "st" | "act"> & { spec: CardSpec }) {
  const { options, render, describe, result, label, aspect = 1, maxH = 220, showText = true, tutorialId, describedBy, cardClass } = spec;
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = fitGrid(options.length, zone.w - 8, zone.h - 8, aspect, 10, maxH);
  useMissFocus(st, root, '[data-testid="choice"].is-model', LIVE_CARD);
  return (
    <div ref={root} className="tj-cards-wrap">
      <div className="tj-cards" ref={zoneRef}>
        <div className="tj-cards-grid" role="group" aria-label={label} aria-describedby={describedBy} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const out = st.eliminated.includes(o.id);
            const isRight = celebrate && st.lastAnswer === o.id;
            const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === o.id;
            const isModel = st.model === o.id && !celebrate;
            const shown = out || celebrate || locked || (st.phase === "feedback" && st.lastAnswer === o.id);
            const res = shown && result ? result(o) : null;
            const live = canAct && !out && (!locked || isModel);
            const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`tj-card ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${res ? "has-mark" : ""} ${cardClass?.(o) ?? ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="choice"
                data-value={o.id}
                {...(tutorialId === o.id ? { "data-tj-tutorial": "" } : {})}
                aria-disabled={!live}
                tabIndex={live ? 0 : -1}
                aria-label={`${describe(o, shown)}${res ? `: ${res.word}` : ""}${state}`}
                onClick={() => live && act({ type: "SUBMIT", value: o.id })}
              >
                {res && <span className={`tj-mark ${res.ok ? "ok" : "no"}`} aria-hidden="true"><b>{res.ok ? "✓" : "✗"}</b><span className="tj-mark-w">{res.word}</span></span>}
                <span className="tj-card-pic">{render(o, shown)}</span>
                {showText && o.text && <span className="tj-card-text" aria-hidden="true">{o.text}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
