import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { ArrowArt, CakeArt, FootprintArt, Robot, ToyBlockArt, type Pose } from "./art";
import { DIRS, PARTY_RUG, arrowWords, cellAt, cellIndex, partyFormOf, partyOf, runProgram, squareWords3, type Dir } from "./generator";
import { ACT, dirsOf } from "./logic";
import { Pick, useMissFocus, useSteps } from "./parts";
import { ProgramBuilder } from "./Program";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * Party Run (finale) — the robot carries Bobbo's cake across a 3 × 3 rug. It does exactly what the arrow cards say:
 * one hop per card. A bump into a toy block or the edge of the rug makes it sit down for a moment (the cake stays
 * safe: no crash, no scary sound); too few cards stop it short; too many take it past Bobbo.
 *  form 1 (levels 0–2): one arrow card: tap the arrow that points to Bobbo (four arrows).
 *  form 2 (3–4):        a row of cards to Bobbo two squares away in a line (room for one card more than needed).
 *  form 3–4 (5–7):      around one or two toy blocks: 2 cards, then 3 (exactly one program of that length works).
 */
export function PartyBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const form = partyFormOf(ex);
  const plan = partyOf(ex);
  const start = cellAt(PARTY_RUG, plan.start);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const root = useMissFocus(st, '[data-testid="piece"]:not([aria-disabled="true"])');
  const ran = st.phase === "feedback" && st.lastAnswer !== null;
  const dirs: Dir[] = !ran ? [] : form === 1 ? [st.lastAnswer as Dir] : dirsOf(ex, st.lastAnswer);
  const run = runProgram(PARTY_RUG, start, dirs, plan.blocks);
  const steps = useSteps(ran, dirs.length + 1, ACT.hop, reducedMotion, st.feedback?.seq);
  const modelling = st.model !== null && alongIndex >= 0;
  const solution = runProgram(PARTY_RUG, start, plan.program, plan.blocks);
  const cell = ran ? run.path[Math.min(steps, run.path.length - 1)]! : modelling ? solution.path[Math.min(alongIndex + 1, solution.path.length - 1)]! : start;
  const bumped = ran && run.bump && steps > run.path.length - 1;
  const finished = ran && steps > dirs.length - (run.bump ? dirs.length - run.bump.at : 0);
  const pose: Pose = bumped ? "sit" : ran && !finished ? "carry" : ran ? (celebrate ? "happy" : "think") : "carry";
  // on Bobbo's square the two share it side by side (the robot never hides Bobbo); a success hands the cake over
  const atBobbo = cellIndex(PARTY_RUG, cell) === plan.goal;
  const handedOver = celebrate && atBobbo && finished;
  const foot = (i: number) => {
    if (!modelling) return null;
    const k = solution.path.slice(1, alongIndex + 2).findIndex((c) => cellIndex(PARTY_RUG, c) === i);
    return k >= 0 ? k + 1 : null;
  };
  const [rugRef, rugBox] = useSize<HTMLDivElement>();
  const rugCell = Math.max(30, Math.floor(Math.min(rugBox.w - 8, rugBox.h - 8) / 3));
  const [padRef, pad] = useSize<HTMLDivElement>();
  const grid = gridFor(4, pad.w - 12, pad.h - 12, 120, 10);
  const blocksWords = plan.blocks.length ? ` Toy ${plan.blocks.length === 1 ? "block" : "blocks"} on ${plan.blocks.map(squareWords3).join(" and ")}.` : "";
  const sceneLabel = `The party rug, 3 rows of 3 squares. The robot with the cake is on ${squareWords3(cellIndex(PARTY_RUG, cell))}. Bobbo waits on ${squareWords3(plan.goal)}.${blocksWords}`;
  return (
    <div ref={root} className={`tr-board mode-party form-${form} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="party" data-form={form}>
      <div className="tr-scene tr-partybox" ref={rugRef} data-tr-scene="">
        <div className="tr-party-rug" role="img" aria-label={sceneLabel} style={{ width: rugCell * 3, height: rugCell * 3 }}>
          {Array.from({ length: 9 }, (_, i) => {
            const f = foot(i);
            return (
              <span key={i} className={`tr-ptile ${(Math.floor(i / 3) + (i % 3)) % 2 ? "is-alt" : ""}`} aria-hidden="true">
                {plan.blocks.includes(i) && <span className="tr-pblock" data-testid="toy-block"><ToyBlockArt /></span>}
                {i === plan.goal && <span className={`tr-pbobbo ${atBobbo ? "is-shared" : ""}`} data-testid="bobbo"><Bobbo state={handedOver ? "celebrating" : ran && finished && !atBobbo ? "thinking" : "idle"} size="100%" /></span>}
                {i === plan.goal && handedOver && <span className="tr-gift" data-testid="cake-given" aria-hidden="true"><CakeArt /></span>}
                {f !== null && <span className="tr-foot"><FootprintArt n={f} /></span>}
              </span>
            );
          })}
          <span className={`tr-runner ${bumped ? "is-bumped" : ""} ${atBobbo ? "is-shared" : foot(cellIndex(PARTY_RUG, cell)) !== null ? "is-small" : ""}`} style={{ "--r": cell[0], "--c": cell[1] } as React.CSSProperties} data-testid="robot" data-at={cellIndex(PARTY_RUG, cell)} data-pose={pose} aria-hidden="true">
            <Robot pose={handedOver ? "happy" : pose} holding={pose === "carry" || (pose !== "sit" && !handedOver) ? <svg x="30" y="52" width="60" height="55"><CakeArt /></svg> : undefined} />
          </span>
        </div>
      </div>
      {form === 1 ? (
        <div className="tr-bench tr-pad" ref={padRef} data-tr-idle="">
          <div className="tr-grid" role="group" aria-label="Which arrow card takes the cake to Bobbo?" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
            {DIRS.map((d) => (
              <Pick key={d} st={st} act={act} id={d} className="tr-item tr-arrowbtn" label={`The ${arrowWords(d)}. Choose it`} style={{ width: grid.cell, height: grid.cell }}>
                <ArrowArt d={d} />
              </Pick>
            ))}
          </div>
        </div>
      ) : (
        <ProgramBuilder
          st={st}
          alongIndex={alongIndex}
          busy={busy}
          slots={plan.program.length + 1}
          kind="stamps"
          minToGo={1}
          stampKinds={DIRS}
          piece={(id) => <ArrowArt d={(id[0] ?? "r") as Dir} />}
          pieceLabel={(id) => `The ${arrowWords((id[0] ?? "r") as Dir)}`}
          slotWord={(i) => `Card ${i + 1}`}
          arrows={false}
          className="is-party"
        />
      )}
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{ran && finished ? (celebrate ? "The robot gives Bobbo the cake. Happy birthday!" : run.bump ? `Bonk! The robot sat down at ${run.bump.kind === "block" ? "a toy block" : "the edge of the rug"}.` : `The robot stopped on ${squareWords3(cellIndex(PARTY_RUG, run.end))}.`) : ""}</p>
    </div>
  );
}
