import type { BoardProps } from "../../game/boards";
import { ParadeBoat, RainCloud } from "./art";
import { BOAT_NAME, boatOf, paradeForm, type Hull, type Roof } from "./generator";
import { Pick, Surprise, useMissFocus, useTestedPicks } from "./parts";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * Parade Check (finale) — boats wait on the bank for the Puddle Parade. Level 0–2: which boat floats (wood or stone)?
 * From level 3, under a rain cloud: which boat floats AND keeps Bobbo dry (hull: wood / stone × roof: plastic / paper)?
 * The picked boat is launched on the parade stream: a stone boat sinks, a paper roof goes soggy, the right boat sails.
 */
const resultOf = (hull: Hull, roof: Roof, check: boolean): string =>
  hull === "stone" && roof === "paper" ? "it sinks, and the paper roof gets soggy" : hull === "stone" ? "it sinks" : check && roof === "paper" ? "it floats, but the paper roof gets soggy" : check ? "it floats and Bobbo stays dry" : "it floats";

export function ParadeBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("parade needs a choice answer");
  const { options } = ex.answer;
  const check = paradeForm(ex) === "check";
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const picked = useTestedPicks(st);
  const last = picked.at(-1);
  const bt = last ? boatOf(options.find((o) => o.id === last)?.art) : null;
  const [bankRef, bank] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bank.w - 12, bank.h - 12, 180, 10);
  return (
    <div ref={root} className={`sl-board mode-parade ${check ? "is-check" : ""} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="parade" data-form={paradeForm(ex)}>
      <div className="sl-scene sl-stream" role="img" aria-label={bt ? `The ${BOAT_NAME(bt.hull, bt.roof).toLowerCase()} on the parade stream: ${resultOf(bt.hull, bt.roof, check)}.` : `The parade stream${check ? ", under a rain cloud" : ""}, waiting for a boat.`}>
        {check && <span className="sl-raincloud is-stream" aria-hidden="true"><RainCloud raining={!!bt} /></span>}
        <span className="sl-stream-water" aria-hidden="true" />
        {bt && (
          <span key={last} className="sl-launched" aria-hidden="true" data-testid="launched" data-hull={bt.hull} data-roof={bt.roof}>
            {/* a stone raft sinks to rest on the stream bed, fully in view; a wooden one rides the water line */}
            <span className={`sl-launched-y ${bt.hull === "stone" ? "is-sinking" : "is-floating"}`}>
              <ParadeBoat hull={bt.hull} roof={bt.roof} soggy={check && bt.roof === "paper"} sunk={bt.hull === "stone"} />
            </span>
          </span>
        )}
        <Surprise st={st} />
      </div>
      <div className="sl-bench" ref={bankRef} data-sl-idle="">
        <div className="sl-grid" role="group" aria-label={check ? "Boats: which floats and keeps Bobbo dry?" : "Boats: which one floats?"} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const b = boatOf(o.art);
            const tried = picked.includes(o.id);
            return (
              <Pick key={o.id} st={st} act={act} id={o.id} className="sl-item sl-boatbtn" style={{ width: grid.cell, height: grid.cell }} label={`${BOAT_NAME(b.hull, b.roof)}. Launch it`} tested={tried ? `tested: ${resultOf(b.hull, b.roof, check)}` : undefined}>
                <ParadeBoat hull={b.hull} roof={b.roof} />
              </Pick>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{bt ? `Launch! The ${BOAT_NAME(bt.hull, bt.roof).toLowerCase()}: ${resultOf(bt.hull, bt.roof, check)}.` : ""}</p>
    </div>
  );
}
