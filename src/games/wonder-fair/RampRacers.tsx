import { useRef } from "react";
import type { BoardProps } from "../../game/boards";
import { LaneArt, wagonFill } from "./art";
import { LOADS, formOf, laneRanks, laneWord, type Form } from "./generator";
import { rollDistance } from "./logic";
import { fitGrid, useCommon, useMissFocus, useSize } from "./shared";

/**
 * Ramp Racers — two or three lanes; each lane is a big button showing its set-up (push arrow, ramp height, sandbags).
 * Tap the lane you predict. The test runs after a right answer, and as the worked model after a second miss: every
 * wagon rolls to where it stops and leaves a dashed trail, so the distances can be compared.
 * First miss: the wrong lane greys out and Rumble says the idea; second miss: the test runs and the right lane glows.
 */
type RampForm = "push" | "ramp" | "mass" | "needs";
const describeLane = (form: Form, rank: number) =>
  form === "push" ? `${["a soft", "a medium", "a hard"][rank]} push, short to long push arrow`
  : form === "ramp" ? `a ${["low", "middle-height", "high"][rank]} ramp`
  : LOADS[rank] === 0 ? "an empty wagon" : `a wagon with ${LOADS[rank] === 1 ? "one sandbag" : "three sandbags"}`;

export function RampBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Ramp Racers needs a choice answer");
  const form = formOf(ex) as RampForm;
  const { options, correct } = ex.answer;
  const ranks = laneRanks(ex);
  const colour = wagonFill(ex.params?.col ?? 0);
  const { reducedMotion, canAct, celebrate, tested } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = fitGrid(options.length, zone.w - 8, zone.h - 8, 3.1, 10, 170);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const farthest = options[ranks.indexOf(form === "mass" ? 0 : 2)]?.id;
  return (
    <div ref={root} className={`wf-board mode-ramp ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode={form} data-tested={tested}>
      <div className="wf-lanes" ref={zoneRef} data-wf-idle="">
        <div className="wf-lanes-grid" role="group" aria-label="Ramp Racers lanes" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const out = st.eliminated.includes(o.id);
            const isRight = celebrate && st.lastAnswer === o.id;
            const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === o.id;
            const isModel = st.model === o.id;
            const rank = ranks[i] ?? 0;
            const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`wf-card wf-lane ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 80}ms` }}
                data-testid="choice"
                data-value={o.id}
                {...(ex.tutorial && o.id === correct ? { "data-wf-tutorial": "" } : {})}
                aria-disabled={!canAct || out}
                tabIndex={out ? -1 : 0}
                aria-label={`${laneWord(o.id)}: ${describeLane(form, rank)}${state}`}
                onClick={() => canAct && !out && act({ type: "SUBMIT", value: o.id })}
              >
                <span className="wf-lane-tag" aria-hidden="true">{i + 1}</span>
                <LaneArt form={form} rank={rank} colour={colour} rolled={tested} dist={rollDistance(form, rank)} reveal={tested} />
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">
        {tested
          ? form === "needs"
            ? "Test: both wagons reached the flag. The heaviest wagon needed the biggest push."
            : `Test: the ${form === "ramp" ? "car" : "wagon"} in ${laneWord(farthest ?? "a")} rolled farthest.`
          : ""}
      </p>
    </div>
  );
}
