import type { BoardProps } from "../../game/boards";
import { GoalFrame, PieceArt, Robot, StackArt, type Pose } from "./art";
import { PIECES, ROUTINES, goalOf, pieceOf, routineOf, type Piece } from "./generator";
import { ACT, piecesOf } from "./logic";
import { Pick, useMissFocus, useSteps } from "./parts";
import { ProgramBuilder } from "./Program";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * Getting Ready — the robots get Bobbo's party ready by building things from picture cards, bottom first.
 *  first: the finished picture and three cards: which card does the robot do first? The robot puts that piece on the
 *         table (a cherry alone on the table is a funny start); the right one builds the whole picture.
 *  order: put 2–4 cards in the spaces (tap a card; tap a space or the curly arrow to take one back), then Go. The
 *         robot stacks EXACTLY what the cards say, so a wrong order makes a silly stack (a cone on top of the ice
 *         cream), which stays on the table while Puff's hint plays. First miss keeps the right spaces (✓).
 */
export const SLOT_WORDS = ["First", "Next", "Then", "Last"] as const;
export const slotWord = (n: number) => (i: number) => (i === 0 ? "First" : i === n - 1 ? "Last" : n === 4 && i === 2 ? "Then" : "Next");
const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;
export const stackWords = (pieces: readonly Piece[]) => (pieces.length ? `from the bottom up: ${pieces.map((p) => PIECES[p].name).join(", ")}` : "nothing yet");

/** The robot's workbench: the finished picture pinned up, the robot, and what it has built on the table. */
export function Workbench({ goal, built, shown, pose, label, extra }: { goal: readonly Piece[]; built: readonly Piece[]; shown?: number; pose: Pose; label: string; extra?: React.ReactNode }) {
  return (
    <div className="tr-scene tr-workbench" role="img" aria-label={label} data-tr-scene="">
      <span className="tr-goal"><GoalFrame pieces={goal} /></span>
      <span className="tr-bench-area">
        <span className="tr-robot-at" data-testid="robot" data-pose={pose}><Robot pose={pose} /></span>
        <span className="tr-built" data-testid="built" data-pieces={built.slice(0, shown ?? built.length).join(",")}><StackArt pieces={built} shown={shown} /></span>
        <span className="tr-table" aria-hidden="true" />
      </span>
      {extra}
    </div>
  );
}

export function FirstBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("first needs a choice answer");
  const { options, correct } = ex.answer;
  const goal = goalOf(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 12, bench.h - 12, 150, 10);
  const tried = typeof st.lastAnswer === "string" ? pieceOf(options.find((o) => o.id === st.lastAnswer)?.art) : null;
  const built: readonly Piece[] = celebrate ? goal : tried ? [tried] : [];
  const steps = useSteps(celebrate, goal.length, 380, reducedMotion, ex.id);
  const shown = celebrate ? Math.max(1, steps) : built.length;
  const pose: Pose = celebrate ? (steps >= goal.length ? "happy" : "carry") : tried ? "think" : "idle";
  return (
    <div ref={root} className={`tr-board mode-first ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="first">
      <Workbench goal={goal} built={built} shown={shown} pose={pose} label={`The picture: the finished ${ROUTINES[routineOf(ex)].say}, ${stackWords(goal)}. On the robot's table: ${stackWords(built.slice(0, shown))}.`} />
      <div className="tr-bench" ref={benchRef} data-tr-idle="">
        <div className="tr-grid" role="group" aria-label="Which card comes first?" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const p = pieceOf(o.art);
            return (
              <Pick key={o.id} st={st} act={act} id={o.id} className="tr-item" label={`${cap(PIECES[p].name)}. Choose it to go first`} style={{ width: grid.cell, height: grid.cell }} attrs={ex.tutorial && o.id === correct ? { "data-tr-tutorial": "" } : {}}>
                <PieceArt piece={p} />
              </Pick>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tried ? `The robot puts the ${PIECES[tried].name} on the table${celebrate ? ", then builds the rest" : ""}.` : ""}</p>
    </div>
  );
}

export function OrderBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("order needs a sequence answer");
  const { pieces, order } = ex.answer;
  const goal = goalOf(ex);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  // the worked model clears the table (the cards show the right order); otherwise the last try stays on the table
  const ran = st.lastAnswer !== null && (st.model === null || celebrate);
  const built = ran ? piecesOf(ex, st.lastAnswer) : [];
  const running = st.phase === "feedback" && ran;
  const steps = useSteps(running, built.length, ACT.build, reducedMotion, st.feedback?.seq);
  const shown = running ? steps : built.length;
  const done = shown >= built.length;
  const pose: Pose = running && !done ? "carry" : celebrate ? "happy" : ran ? "think" : "idle";
  const pieceOfId = (id: string) => pieceOf(pieces.find((x) => x.id === id)?.art);
  return (
    <div className={`tr-board mode-order ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="order" data-ran={ran}>
      <Workbench goal={goal} built={built} shown={shown} pose={pose} label={`The picture: the finished ${ROUTINES[routineOf(ex)].say}, ${stackWords(goal)}. ${ran ? `The robot built exactly what the cards said, ${stackWords(built.slice(0, shown))}.` : "The robot waits for its cards."}`} />
      <ProgramBuilder
        st={st}
        alongIndex={alongIndex}
        busy={busy}
        slots={order.length}
        kind="cards"
        minToGo={order.length}
        piece={(id) => <PieceArt piece={pieceOfId(id)} />}
        pieceLabel={(id) => cap(PIECES[pieceOfId(id)].name)}
        slotWord={slotWord(order.length)}
        hand={!!ex.tutorial}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{ran && done ? `The robot built ${stackWords(built)}.` : ""}</p>
    </div>
  );
}
