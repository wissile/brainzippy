import type { BoardProps } from "../../game/boards";
import { ArrowArt, FootprintArt, Robot, type Pose } from "./art";
import { arrowWords, cellAt, cellIndex, hopProgramOf, hopRugOf, runProgram, squareWords } from "./generator";
import { ACT } from "./logic";
import { Pick, useMissFocus, useSteps } from "./parts";
import { useCommon, useSize } from "./shared";

/**
 * Robot Hop — the robot stands on a rug; arrow cards say where it goes, one hop per card. Where will it stop? Tap the
 * square. The right square makes the robot hop card by card (the card it is following lights up). A wrong square is
 * greyed and Puff's hint plays; the robot does not run yet, so the second try is still the child's own thinking. The
 * worked model hops the robot along with numbered footprints, then the right square glows.
 * Rugs: a strip of 4 or 5 squares, later 2 rows of 4 (arrows in every direction).
 */
const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

export function HopBoard({ st, act, alongIndex }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("hop needs a choice answer");
  const rug = hopRugOf(ex);
  const start = cellAt(rug, ex.params?.start ?? 0);
  const prog = hopProgramOf(ex);
  const run = runProgram(rug, start, prog);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const root = useMissFocus(st);
  const steps = useSteps(celebrate, prog.length, ACT.hop, reducedMotion, ex.id);
  const modelling = st.model !== null && alongIndex >= 0;
  const at = celebrate ? Math.min(steps, prog.length) : modelling ? Math.min(alongIndex + 1, prog.length) : 0;
  const cell = run.path[at]!;
  const now = celebrate ? (steps >= 1 && steps <= prog.length ? steps - 1 : -1) : modelling ? alongIndex : -1;
  const pose: Pose = celebrate ? (steps >= prog.length ? "happy" : "jump") : wrong ? "think" : "idle";
  const startI = cellIndex(rug, start);
  // squares: as big as the box allows (never under the 64 px tap target), the rug sized to fit them exactly
  const [boxRef, box] = useSize<HTMLDivElement>();
  // compact (short or narrow boxes): thinner borders, no padding (.mode-hop.is-compact in the CSS matches these numbers)
  const compact = box.h < 200 || box.w < 440;
  const gap = compact ? 4 : 6;
  const pad = compact ? 2 : 8;
  const chrome = compact ? 2 * 3 + 2 * 3 : 2 * 4 + 2 * 8 + 2 * 4;
  const tile = Math.max(64, Math.floor(Math.min((box.w - chrome - 2 * pad - gap * (rug.cols - 1)) / rug.cols, (box.h - chrome - 2 * pad - gap * (rug.rows - 1)) / rug.rows, 124)));
  const foot = (i: number) => {
    if (!modelling) return null;
    const k = run.path.slice(1, alongIndex + 2).findIndex((c) => cellIndex(rug, c) === i);
    return k >= 0 ? k + 1 : null;
  };
  return (
    <div ref={root} className={`tr-board mode-hop ${rug.rows > 1 ? "is-grid" : "is-strip"} ${compact ? "is-compact" : ""} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="hop" style={{ "--cols": rug.cols, "--rows": rug.rows, "--cc": Math.min(2, prog.length) } as React.CSSProperties}>
      <div className="tr-cards" role="img" aria-label={`Arrow cards, in order: ${prog.map(arrowWords).join(", then ")}`}>
        {prog.map((d, i) => (
          <span key={i} className={`tr-hopcard ${now === i ? "is-now" : ""} ${now > i || (celebrate && steps > prog.length - 1 && i < prog.length) ? "is-done" : ""}`} data-testid="hop-card" data-value={d}>
            <ArrowArt d={d} />
            <span className="tr-hopcard-n" aria-hidden="true">{i + 1}</span>
          </span>
        ))}
      </div>
      <div className="tr-rugbox" ref={boxRef} data-tr-idle="">
        <div className="tr-rug" role="group" aria-label="Where will the robot stop?" style={{ gridTemplateColumns: `repeat(${rug.cols}, ${tile}px)`, gridTemplateRows: `repeat(${rug.rows}, ${tile}px)`, gap, padding: pad, "--pad": `${pad}px`, "--gap": `${gap}px`, "--tile": `${tile}px` } as React.CSSProperties}>
          {Array.from({ length: rug.rows * rug.cols }, (_, i) => {
            const f = foot(i);
            if (i === startI)
              return (
                <span key={i} className="tr-tile is-start" aria-label={`${cap(squareWords(rug, i))}: where the robot starts`} role="img">
                  <span className="tr-start-mark" aria-hidden="true" />
                </span>
              );
            return (
              <Pick key={i} st={st} act={act} id={`t${i}`} className="tr-tile" label={`${cap(squareWords(rug, i))}. Choose it`}>
                {f !== null && <span className="tr-foot"><FootprintArt n={f} /></span>}
              </Pick>
            );
          })}
          <span className={`tr-hopper ${foot(cellIndex(rug, cell)) !== null ? "is-small" : ""}`} style={{ "--r": cell[0], "--c": cell[1] } as React.CSSProperties} data-testid="robot" data-at={cellIndex(rug, cell)} data-pose={pose} aria-hidden="true">
            <Robot pose={pose} />
          </span>
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate && steps >= prog.length ? `Hop, hop! The robot stops on ${squareWords(rug, cellIndex(rug, run.end))}.` : modelling ? `Watch: the robot hops to ${squareWords(rug, cellIndex(rug, cell))}.` : ""}</p>
    </div>
  );
}
