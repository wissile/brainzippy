import type { BoardProps } from "../../game/boards";
import { CardArt, FixArt, MaterialArt, PieceArt, ThingArt, TowerPic, fitOf } from "./art";
import {
  CARD_WORD, FIX_NAME, JOB_SHORT, MATERIAL_NAME, PIECE, THING_NAME, cardOf, fixOf, isBigArt, jobOf, materialOf, modeOf, pieceOf, thingOf, towerOf, towerWords, wheelOf,
} from "./generator";
import { testResult } from "./logic";
import { Pick, cap, useLastTested, useMissFocus, useReadOut } from "./parts";
import { TestScene } from "./Scene";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * One-pick inner games: the test scene on one side (on top in tall boxes) and 3–4 picture answers. Choosing one tests
 * it in the scene (the board tips, the thing rolls or slides, the rain falls on the roof...), and its result stays on
 * screen with a ✓ or ✗ and a word. A wrong pick is greyed out with a cross and leaves the Tab order.
 */
export function optionLabel(ex: BoardProps["st"]["exercise"], art: string | undefined, i: number): string {
  const k = (art ?? "").split("~")[0];
  if (k === "t") return `Tower ${i + 1}: ${towerWords(towerOf(art))}. Test this tower`;
  if (k === "p") return `The ${PIECE[pieceOf(art)].name}. Put it at the bottom`;
  if (k === "s") return `The ${THING_NAME[thingOf(art)]}. Try it`;
  if (k === "m") return `${isBigArt(art) ? "The big" : "The"} ${MATERIAL_NAME[materialOf(art)]}. Try it as the ${JOB_SHORT[jobOf(ex)]}`;
  if (k === "c") return `Problem card: ${CARD_WORD[cardOf(art)].toLowerCase()}. Choose it`;
  if (k === "x") return `${cap(FIX_NAME[fixOf(art)])}. Build it`;
  return `Option ${i + 1}`;
}

/** The voice line that names an option (press and hold to hear it). Towers have none: naming one would give away its shape. */
export function nameLineOf(art: string | undefined): string | null {
  const k = (art ?? "").split("~")[0];
  if (k === "p") return `bl.name.piece.${pieceOf(art)}`;
  if (k === "s") return `bl.name.thing.${thingOf(art)}`;
  if (k === "m") return `bl.name.mat.${materialOf(art)}`;
  if (k === "c") return `bl.name.card.${cardOf(art)}`;
  if (k === "x") return `bl.name.fix.${fixOf(art)}`;
  if (k === "w") return `bl.name.wheel.${wheelOf(art)}`;
  return null;
}

/** An option picture (towers and bottoms drawn at the item's shared scale, so sizes compare). */
export function OptionPic({ art, fit }: { art: string | undefined; fit?: { h: number; w: number } }) {
  const k = (art ?? "").split("~")[0];
  if (k === "t") return <TowerPic t={towerOf(art)} fit={fit ?? fitOf([towerOf(art)])} />;
  if (k === "p") return <PieceArt p={pieceOf(art)} u={20} />;
  if (k === "s") return <ThingArt thing={thingOf(art)} />;
  if (k === "m") return <MaterialArt m={materialOf(art)} big={isBigArt(art)} />;
  if (k === "c") return <CardArt p={cardOf(art)} />;
  if (k === "x") return <FixArt f={fixOf(art)} />;
  return <PieceArt p="S" />;
}

export function PickBoard({ st, act, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("pick needs a choice answer");
  const { options, correct } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, celebrate, speaking } = useCommon(st);
  const root = useMissFocus(st);
  const tried = useLastTested(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 190, 12);
  const shown = celebrate ? correct : tried;
  const res = shown ? testResult(ex, shown) : null;
  const card = mode === "problem";
  const artOf = (id: string) => options.find((o) => o.id === id)?.art;
  const reading = useReadOut(st, options.map((o) => o.id), (id) => nameLineOf(artOf(id)), speaking, say, card);
  const fit = fitOf(options.filter((o) => (o.art ?? "").startsWith("t~")).map((o) => towerOf(o.art)).concat([["S"]]));
  const groupLabel =
    mode === "pick" ? "Towers: which one stays up?"
    : mode === "bottom" || mode === "steady" ? "Bottoms: which one keeps it up?"
    : mode === "job" ? `Things to try as the ${JOB_SHORT[jobOf(ex)]}`
    : card ? "Problem cards"
    : mode === "fix" ? "Builds: which one fixes it?"
    : "Things to try";
  return (
    <div ref={root} className={`bl-board mode-pick mode-${mode} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="bl-board" data-mode={mode}>
      <div className="bl-scene" data-bl-idle="">
        <TestScene ex={ex} tried={tried} celebrate={celebrate} />
      </div>
      <div className="bl-bench" ref={benchRef}>
        <div className="bl-grid" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o, i) => (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className={`bl-item ${card ? "is-card" : ""}`}
              style={{ width: grid.cell, height: grid.cell }}
              label={optionLabel(ex, o.art, i)}
              onHold={say && nameLineOf(o.art) ? () => void say(nameLineOf(o.art)!) : undefined}
              reading={reading === o.id}
              attrs={ex.tutorial && o.id === correct ? { "data-bl-tutorial": "" } : {}}
            >
              <span className="bl-item-pic"><OptionPic art={o.art} fit={fit} /></span>
              {card && <span className="bl-card-word">{o.text}</span>}
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{res && shown ? `${optionLabel(ex, options.find((o) => o.id === shown)?.art, options.findIndex((o) => o.id === shown)).split(".")[0]}: ${res.ok ? "yes" : "no"}. ${res.word}` : ""}</p>
    </div>
  );
}
