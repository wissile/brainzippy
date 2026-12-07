import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { POS_XY, PosScene, ThingArt } from "./art";
import { POS_WORD, SPOT_NAME, posThingOf, spotOf, type Pos } from "./generator";
import { Pick, cap, useMissFocus } from "./parts";
import { useCommon, useSize } from "./shared";

/**
 * Where's the Basket? · put: Bobbo holds the thing he found; the spot (a picnic table or a bench, drawn from the side)
 * has two or three dashed places to put it: on top, underneath and, from level 1, beside it. Tap the place the
 * position word says. The places sit where they are drawn (never a left / right word); a right pick puts the thing
 * there. Every place is ≥ 64 px and kept inside the picture.
 */
export function PutBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("put needs a choice answer");
  const { options, correct } = ex.answer;
  const spot = spotOf(ex);
  const thing = posThingOf(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const side = Math.min(stage.w, stage.h);
  const size = Math.max(64, Math.min(120, Math.round(side * 0.3)));
  const placed = celebrate ? (correct as Pos) : null;
  const spotName = SPOT_NAME[spot];
  return (
    <div ref={root} className={`pm-board mode-put ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode="put">
      <div className="pm-scene pm-holding" role="img" aria-label={placed ? `Bobbo's ${thing} is ${POS_WORD[placed]} the ${spotName} now.` : `Bobbo holds his ${thing}.`}>
        <span className="pm-holding-bobbo" aria-hidden="true"><Bobbo state={celebrate ? "celebrating" : "idle"} size="100%" /></span>
        {!placed && <span className="pm-holding-thing" aria-hidden="true" data-testid="held"><ThingArt thing={thing} /></span>}
      </div>
      <div className="pm-scene pm-stage-box" data-pm-idle="">
        <div className="pm-stage" ref={stageRef}>
          <div className="pm-stage-art" style={{ width: side, height: side }} aria-hidden="true">
            <PosScene spot={spot} pos={placed} thing={thing} />
          </div>
          {!placed && (
            <div className="pm-spots" role="group" aria-label={`Places at the ${spotName}`} style={{ width: side, height: side }}>
              {options.map((o) => {
                const at = POS_XY[spot][o.id as Pos]!;
                const left = Math.max(size / 2, Math.min(side - size / 2, (at.x / 100) * side));
                const top = Math.max(size / 2, Math.min(side - size / 2, (at.y / 100) * side));
                return (
                  <Pick
                    key={o.id}
                    st={st}
                    act={act}
                    id={o.id}
                    className="pm-spot"
                    style={{ width: size, height: size, left: left - size / 2, top: top - size / 2 }}
                    label={`${cap(POS_WORD[o.id as Pos])} the ${spotName}. Put the ${thing} here`}
                    attrs={ex.tutorial && o.id === correct ? { "data-pm-tutorial": "" } : {}}
                  >
                    <span className="pm-spot-ring" aria-hidden="true" />
                  </Pick>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{placed ? `Yes! The ${thing} is ${POS_WORD[placed]} the ${spotName}.` : ""}</p>
    </div>
  );
}
