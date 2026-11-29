import type { BoardProps } from "../../game/boards";
import { PieceArt, type Pose } from "./art";
import { PIECES, ROUTINES, goalOf, modeOf, pieceOf, routineOf, type Piece } from "./generator";
import { Workbench, stackWords } from "./GettingReady";
import { Pick, useMissFocus, useSteps } from "./parts";
import { useCommon, useSize } from "./shared";

/**
 * Silly Step — the robot has already run its cards and built exactly what they said, and something is silly (cheese on
 * an ice cream; the candle under the cake). The finished picture is pinned up beside it.
 *  silly: one card does not belong: tap it. It flips to the right card and the robot builds it again, properly.
 *  swap:  two neighbouring cards have swapped places: tap either one. They swap back and the robot builds again.
 * A card that is fine is greyed with Puff's hint (it is needed: it's in the picture / look further along or earlier).
 */
export function SillyBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("silly needs a choice answer");
  const { options } = ex.answer;
  const swap = modeOf(ex) === "swap";
  const goal = goalOf(ex);
  const cards = options.map((o) => pieceOf(o.art));
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const steps = useSteps(celebrate, goal.length, 380, reducedMotion, ex.id);
  const fixed = celebrate;
  const built: readonly Piece[] = fixed ? goal : cards;
  const shown = fixed ? Math.max(1, steps) : built.length;
  const pose: Pose = fixed ? (steps >= goal.length ? "happy" : "carry") : "think";
  const at = ex.params?.at ?? 0;
  const [rowRef, row] = useSize<HTMLDivElement>();
  const n = cards.length;
  const cell = Math.max(64, Math.floor(Math.min((row.w - 16 - 22 * (n - 1)) / n, row.h - 16, 140)));
  // after the fix, the cards show the corrected program
  const cardAt = (i: number): Piece => (!fixed ? cards[i]! : swap && (i === at || i === at + 1) ? cards[i === at ? at + 1 : at]! : !swap && i === at ? goal[at]! : cards[i]!);
  return (
    <div ref={root} className={`tr-board mode-silly ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode={swap ? "swap" : "silly"}>
      <Workbench
        goal={goal}
        built={built}
        shown={shown}
        pose={pose}
        label={`The picture: the finished ${ROUTINES[routineOf(ex)].say}, ${stackWords(goal)}. The robot built exactly what its cards said, ${stackWords(built.slice(0, shown))}.`}
      />
      <div className="tr-strip tr-silly-strip" ref={rowRef} data-tr-idle="">
        <div className="tr-slots" role="group" aria-label={swap ? "The robot's cards. Two have swapped places" : "The robot's cards. One is silly"}>
          {options.map((o, i) => (
            <span key={o.id} className="tr-slot-wrap">
              <Pick st={st} act={act} id={o.id} className={`tr-item tr-progcard ${fixed && ((swap && (i === at || i === at + 1)) || (!swap && i === at)) ? "is-fixed" : ""}`} label={`Card ${i + 1}: ${PIECES[cardAt(i)].name}. ${swap ? "Choose it if it is in the wrong place" : "Choose it if it is silly"}`} style={{ width: cell, height: cell }}>
                <PieceArt piece={cardAt(i)} />
              </Pick>
              {i < n - 1 && <svg className="tr-next-arrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 15 H22 M15 7 L23 15 L15 23" fill="none" stroke="#2B2140" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{fixed ? `Fixed! The robot builds the ${ROUTINES[routineOf(ex)].say} again: ${goal.map((p) => PIECES[p].name).join(", ")}.` : ""}</p>
    </div>
  );
}
