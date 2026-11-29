import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { MoveArt, Robot, ShapeIcon, type Pose } from "./art";
import { setupOf, type Move, type Shape } from "./generator";
import { askedOf, pressedOf } from "./logic";
import { Pick, useMissFocus, useSteps } from "./parts";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * Remote Control — Toggle's remote has three picture buttons (star, heart, circle). A chart shows what each one makes
 * the robot do (button → arrow → move). Inputs and outputs: the same button makes the same move, every time.
 *  remote:  which button makes the robot spin? Tap it on the remote, and the robot does exactly that button's move
 *           (a wrong button is a funny wrong move, which stays while Puff's hint plays). After a miss the chart row of
 *           the wanted move lights up.
 *  predict: Bobbo is about to press a button. What will the robot do? Tap a move. The right move makes Bobbo press and
 *           the robot do it; after a miss the chart row of Bobbo's button lights up (the robot waits).
 * The remote and the chart list the buttons in different orders, so matching by position never works.
 */
const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

function Chart({ chart, map, lit }: { chart: Shape[]; map: Record<Shape, Move>; lit: Shape | null }) {
  return (
    <div className="tr-chart" role="img" aria-label={`Toggle's chart: ${chart.map((s) => `the ${s} button makes the robot ${map[s]}`).join("; ")}.`} data-testid="chart">
      {chart.map((s) => (
        <span key={s} className={`tr-chart-row ${lit === s ? "is-lit" : ""}`} data-testid="chart-row" data-value={s} data-lit={lit === s}>
          <span className="tr-chart-btn"><ShapeIcon shape={s} /></span>
          <svg className="tr-chart-arrow" viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12 H30 M22 4 L32 12 L22 20" fill="none" stroke="#2B2140" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="tr-chart-move"><MoveArt move={map[s]} /></span>
        </span>
      ))}
    </div>
  );
}

export function RemoteBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("remote needs a choice answer");
  const s = setupOf(ex);
  const asked = askedOf(ex);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const root = useMissFocus(st);
  const tried = typeof st.lastAnswer === "string" ? (st.lastAnswer as Shape) : null;
  const did = tried ? s.map[tried] : null;
  const steps = useSteps(celebrate, 2, 900, reducedMotion, ex.id);
  const pose: Pose = celebrate ? (steps >= 2 ? "happy" : asked) : did ?? "idle";
  const want = (Object.keys(s.map) as Shape[]).find((k) => s.map[k] === asked) ?? "star";
  const lit = st.hintStage >= 1 ? want : null;
  const [padRef, pad] = useSize<HTMLDivElement>();
  const grid = gridFor(3, pad.w - 28, pad.h - 28, 130, 12);
  return (
    <div ref={root} className={`tr-board mode-remote ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="remote">
      <div className="tr-scene tr-remote-scene" data-tr-scene="">
        <span className="tr-robot-col">
          {/* the move asked for, as a picture (pre-readers match it to the chart, not the word) */}
          <span className="tr-think" role="img" aria-label={`The robot wants to ${asked}`} data-testid="think" data-value={asked}><MoveArt move={asked} /></span>
          <span className="tr-robot-solo" data-testid="robot" data-pose={pose} aria-hidden="true"><Robot pose={pose} /></span>
        </span>
        <Chart chart={s.chart} map={s.map} lit={lit} />
      </div>
      <div className="tr-remote" ref={padRef} data-tr-idle="">
        <div className="tr-grid" role="group" aria-label={`The remote. Which button makes the robot ${asked}?`} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {s.remote.map((sh) => (
            <Pick key={sh} st={st} act={act} id={sh} className="tr-item tr-rbtn" label={`The ${sh} button. Press it`} tested={tried === sh && wrong ? `it made the robot ${s.map[sh]}` : undefined} style={{ width: grid.cell, height: grid.cell }}>
              <ShapeIcon shape={sh} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{did ? `Beep! The robot does a ${did}.` : ""}</p>
    </div>
  );
}

export function PredictBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("predict needs a choice answer");
  const { options } = ex.answer;
  const s = setupOf(ex);
  const pressed = pressedOf(ex);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const root = useMissFocus(st);
  const steps = useSteps(celebrate, 2, 900, reducedMotion, ex.id);
  const pose: Pose = celebrate ? (steps >= 2 ? "happy" : s.map[pressed]) : wrong ? "think" : "idle";
  const lit = st.hintStage >= 1 ? pressed : null;
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 12, bench.h - 12, 140, 10);
  return (
    <div ref={root} className={`tr-board mode-predict ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="predict">
      <div className="tr-scene tr-remote-scene" data-tr-scene="">
        <span className="tr-robot-solo" data-testid="robot" data-pose={pose} aria-hidden="true"><Robot pose={pose} /></span>
        <Chart chart={s.chart} map={s.map} lit={lit} />
        <span className="tr-press" role="img" aria-label={`Bobbo's paw is on the ${pressed} button`} data-testid="pressed" data-value={pressed}>
          <span className="tr-press-bobbo" aria-hidden="true"><Bobbo state={celebrate ? "celebrating" : "thinking"} size="100%" /></span>
          <span className={`tr-press-btn ${celebrate ? "is-down" : ""}`} aria-hidden="true"><ShapeIcon shape={pressed} /></span>
        </span>
      </div>
      <div className="tr-bench" ref={benchRef} data-tr-idle="">
        <div className="tr-grid" role="group" aria-label={`Bobbo presses the ${pressed} button. What will the robot do?`} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => (
            <Pick key={o.id} st={st} act={act} id={o.id} className="tr-item tr-movebtn" label={`${cap(o.id)}. Choose it`} style={{ width: grid.cell, height: grid.cell }}>
              <MoveArt move={o.id as Move} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? `Bobbo presses the ${pressed} button. The robot does a ${s.map[pressed]}!` : ""}</p>
    </div>
  );
}
