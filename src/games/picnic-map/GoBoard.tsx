import type { BoardProps } from "../../game/boards";
import { GoerArt, RegionArt } from "./art";
import { GOER_NAME, PLACE_NAME, goerOf, placeOf, type Place } from "./generator";
import { Pick, cap, useMissFocus } from "./parts";
import { useCommon } from "./shared";

/**
 * Land, Water, Sky · go: one park picture made of three parts (the sky above; the pond and the land below). The
 * traveller waits in its bubble; tap the part of the park where it goes and it travels there (it slides in and stays in
 * that part of the picture). The parts are the answer buttons: real buttons, each ≥ 64 px, with their names; their order
 * in the Tab order follows the item's shuffled options, while where each is drawn stays the same (sky on top), so the
 * picture always looks like one park.
 */
const where = (p: Place) => (p === "sky" ? "in the sky" : p === "water" ? "on the water" : "on the land");

export function GoBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("go needs a choice answer");
  const { options, correct } = ex.answer;
  const g = goerOf(ex);
  const name = GOER_NAME[g];
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const arrived = celebrate ? placeOf(options.find((o) => o.id === correct)?.art) : null;
  return (
    <div ref={root} className={`pm-board mode-go ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode="go">
      <div className="pm-scene pm-goer-box" role="img" aria-label={arrived ? `The ${name} went ${where(arrived)}.` : `${cap(/^[aeiou]/.test(name) ? "an" : "a")} ${name}, ready to go.`} data-pm-idle="">
        {!arrived && <span className="pm-goer" data-testid="subject"><GoerArt g={g} /></span>}
      </div>
      <div className="pm-park" role="group" aria-label={`The park: where does the ${name} go?`}>
        {options.map((o) => {
          const p = placeOf(o.art);
          return (
            <Pick key={o.id} st={st} act={act} id={o.id} className={`pm-region is-${p}`} label={`${cap(PLACE_NAME[p])}. Send the ${name} ${where(p)}`}>
              <RegionArt place={p} />
              {arrived === p && <span className="pm-goer-arrived" data-testid="arrived" data-place={p}><GoerArt g={g} /></span>}
            </Pick>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{arrived ? `Yes! The ${name} goes ${where(arrived)}.` : ""}</p>
    </div>
  );
}
