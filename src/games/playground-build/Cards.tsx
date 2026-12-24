import { useRef } from "react";
import type { AnswerOption } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { fitGrid, useCommon, useMissFocus, useSize } from "./shared";

/**
 * A grid of big cards for a pick-one (choice) or tap-every (set) test. Cards are as large as the zone allows (aspect =
 * width ÷ height), never under 64 px (under-7s). States: greyed out after a miss (`is-out`, leaves the Tab order), the
 * wrong pick nudges (`is-wrong`), the right one shines (`is-right`), the worked model glows (`is-model`), and a tested
 * card shows its result as a ✓ or ✗ glyph with a word. Each state is in the card's accessible name.
 */
export interface CardSpec {
  options: readonly AnswerOption[];
  render: (o: AnswerOption, shown: boolean) => React.ReactNode;
  describe: (o: AnswerOption) => string;
  /** A tested card's result: ok / no and the words (shown after a miss on it, or once solved / modelled). */
  result?: (o: AnswerOption) => { ok: boolean; word: string } | null;
  label: string;
  aspect?: number;
  maxH?: number;
  /** Words under the picture (default: the option's text). */
  showText?: boolean;
  /** "row": picture left, words right (word cards). */
  shape?: "column" | "row";
  tutorialId?: string;
  /** Cards accept a dragged token (seesaw): `data-pg-drop` = the option id. */
  drop?: boolean;
  hot?: string | null;
  /** Keep the cards in one row (e.g. left · level · right), as large as the row allows. */
  oneRow?: boolean;
  /** Set (tap every): which options are selected, and the toggle. */
  selected?: readonly string[];
  onToggle?: (id: string) => void;
}

export function ChoiceCards({ st, act, spec }: Pick<BoardProps, "st" | "act"> & { spec: CardSpec }) {
  const { options, render, describe, result, label, aspect = 1, maxH = 220, showText = true, shape = "column", tutorialId, drop, hot, selected, onToggle, oneRow } = spec;
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = oneRow ? rowGrid(options.length, zone.w - 8, zone.h - 8, aspect, 10, maxH) : fitGrid(options.length, zone.w - 8, zone.h - 8, aspect, 10, maxH);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const isSet = !!onToggle;
  const modelIds = Array.isArray(st.model) ? (st.model as string[]) : typeof st.model === "string" ? [st.model] : [];
  return (
    <div ref={root} className="pg-cards-wrap">
      <div className="pg-cards" ref={zoneRef} data-pg-idle="">
        <div className="pg-cards-grid" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const out = st.eliminated.includes(o.id);
            const picked = isSet ? !!selected?.includes(o.id) : false;
            const isRight = celebrate && (isSet ? picked : st.lastAnswer === o.id);
            const isWrong = st.phase === "feedback" && !st.feedback?.correct && (isSet ? picked : st.lastAnswer === o.id);
            const isModel = modelIds.includes(o.id) && !celebrate;
            const shown = out || celebrate || locked || (st.phase === "feedback" && st.lastAnswer === o.id);
            const res = shown && result ? result(o) : null;
            const live = canAct && !out && (!locked || (isModel && !isSet));
            const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`pg-card shape-${shape} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${picked ? "is-picked" : ""} ${hot === o.id ? "hot" : ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="choice"
                data-value={o.id}
                {...(drop ? { "data-pg-drop": o.id } : {})}
                {...(tutorialId === o.id ? { "data-pg-tutorial": "" } : {})}
                {...(isSet ? { "aria-pressed": picked } : {})}
                aria-disabled={!live}
                tabIndex={out ? -1 : 0}
                aria-label={`${describe(o)}${res ? `: ${res.word}` : ""}${state}`}
                onClick={() => {
                  if (!live) return;
                  if (isSet) onToggle!(o.id);
                  else act({ type: "SUBMIT", value: o.id });
                }}
              >
                <span className="pg-card-pic">{render(o, shown)}</span>
                {showText && o.text && <span className="pg-card-text" aria-hidden="true">{o.text}</span>}
                {res && <span className={`pg-mark ${res.ok ? "ok" : "no"}`} aria-hidden="true"><b>{res.ok ? "✓" : "✗"}</b>{shape === "row" ? null : <> {res.word}</>}</span>}
                {isSet && <span className={`pg-tick ${picked ? "on" : ""}`} aria-hidden="true">{picked ? "✓" : ""}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** One row of n cards of aspect `aspect` (width ÷ height), never under 64 px on the short side. Pure. */
export function rowGrid(n: number, w: number, h: number, aspect: number, gap = 10, maxH = 220, min = 64): { cols: number; cw: number; ch: number } {
  let ch = Math.floor(Math.min(maxH, h, (w - gap * (n - 1)) / n / aspect));
  let cw = Math.floor(ch * aspect);
  if (ch < min) { ch = min; cw = Math.max(cw, Math.ceil(min * aspect)); }
  if (cw < min) { cw = min; ch = Math.max(ch, Math.ceil(min / aspect)); }
  return { cols: n, cw, ch };
}
