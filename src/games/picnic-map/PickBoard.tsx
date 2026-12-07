import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { ClothesArt, GoerArt, LandmarkArt, OptionArt, PlaceArt, PosScene, ThingArt, ViewIcon, WeatherScene } from "./art";
import {
  CLOTHES_NAME, GOER_NAME, GOES, LM_NAME, PLACE_NAME, POS_WORD, SPOT_NAME, WEATHER_NAME,
  clothesOf, goerOf, lmOf, modeOf, placeOf, posOf, posThingOf, spotOf, subjectLandmark, targetPos, viewOfArt, weatherOf,
} from "./generator";
import { Pick, cap, useMissFocus } from "./parts";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * One-pick inner games: a scene on one side (on top in tall boxes) and 2–3 picture answers.
 *  which: the spot and the thing Bobbo is looking for → which picture shows it there? (Where's the Basket?)
 *  view:  a landmark from the ground (Yonder's view) → how does it look from up high? (Bird's-Eye Match)
 *  go:    a traveller → land, water or sky? (Land, Water, Sky)
 *  dress: Bobbo in the weather → what does he need? (Weather Wardrobe)
 * A right pick shows in the scene (the thing in its place, the landmark flipped to Zephy's view, the traveller in its
 * place, Bobbo with what he needs).
 */
const optionName = (art: string | undefined): string => {
  const k = (art ?? "").split("~")[0];
  if (k === "s") {
    const p = posOf(art);
    return `the ${p.thing} ${POS_WORD[p.pos]} the ${SPOT_NAME[p.spot]}`;
  }
  if (k === "l") return `the ${LM_NAME[lmOf(art)]} seen ${viewOfArt(art) === "sky" ? "from up high" : "from the ground"}`;
  if (k === "p") return PLACE_NAME[placeOf(art)];
  if (k === "c") return CLOTHES_NAME[clothesOf(art)];
  return "";
};

export function PickBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("pick needs a choice answer");
  const { options, correct } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 190, 12);
  const won = celebrate ? options.find((o) => o.id === correct) : undefined;
  const modelShown = st.model !== null && st.phase === "answering";

  let scene: React.ReactNode;
  let sceneLabel: string;
  let groupLabel: string;
  if (mode === "which") {
    const spot = spotOf(ex);
    const thing = posThingOf(ex);
    const pos = targetPos(ex);
    scene = (
      <>
        <span className="pm-subject" aria-hidden="true"><PosScene spot={spot} pos={won ? pos : null} thing={thing} /></span>
        {!won && <span className="pm-lookfor" aria-hidden="true" data-testid="lookfor"><ThingArt thing={thing} /></span>}
      </>
    );
    sceneLabel = won ? `The ${thing} is ${POS_WORD[pos]} the ${SPOT_NAME[spot]}.` : `The ${SPOT_NAME[spot]}. Bobbo is looking for his ${thing}.`;
    groupLabel = `Pictures: where is the ${thing}?`;
  } else if (mode === "view") {
    const lm = subjectLandmark(ex);
    // the worked model and a right answer flip the landmark to Zephy's view, so the change from side to top is shown
    const flipped = !!won || modelShown;
    scene = (
      <>
        <span className={`pm-subject pm-flip ${flipped ? "is-sky" : "is-ground"}`} aria-hidden="true" data-testid="subject" data-view={flipped ? "sky" : "ground"}>
          <LandmarkArt lm={lm} view={flipped ? "sky" : "ground"} />
        </span>
        <span className={`pm-viewbadge is-${flipped ? "sky" : "ground"}`} aria-hidden="true"><ViewIcon view={flipped ? "sky" : "ground"} /></span>
      </>
    );
    sceneLabel = flipped ? `The ${LM_NAME[lm]}, seen from up high, as Zephy sees it.` : `The ${LM_NAME[lm]}, seen from the ground, as Yonder sees it.`;
    groupLabel = `Pictures: how does the ${LM_NAME[lm]} look from up high?`;
  } else if (mode === "go") {
    const g = goerOf(ex);
    scene = (
      <>
        {won && <span className="pm-subject pm-place-bg" aria-hidden="true"><PlaceArt place={GOES[g][0]!} /></span>}
        <span className={`pm-subject ${won ? "is-placed" : ""}`} aria-hidden="true" data-testid="subject"><GoerArt g={g} /></span>
      </>
    );
    const p = GOES[g][0]!;
    sceneLabel = won ? `The ${GOER_NAME[g]} goes ${p === "sky" ? "in the sky" : `on ${p}`}.` : `A ${GOER_NAME[g]}.`;
    groupLabel = `Places: where does the ${GOER_NAME[g]} go?`;
  } else {
    const w = weatherOf(ex);
    scene = (
      <>
        <span className="pm-weather-bg" aria-hidden="true"><WeatherScene weather={w} /></span>
        <span className="pm-weather-bobbo" aria-hidden="true"><Bobbo state={won ? "celebrating" : "thinking"} size="100%" /></span>
        {won && <span className="pm-weather-item" aria-hidden="true" data-testid="paired"><ClothesArt c={clothesOf(won.art)} /></span>}
      </>
    );
    sceneLabel = `The weather in the park is ${WEATHER_NAME[w]}.${won ? ` Bobbo has ${CLOTHES_NAME[clothesOf(won.art)]}.` : ""}`;
    groupLabel = "Things Bobbo could wear or take";
  }

  return (
    <div ref={root} className={`pm-board mode-pick mode-${mode} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode={mode}>
      <div className={`pm-scene ${mode === "dress" ? "pm-weatherbox" : ""}`} role="img" aria-label={sceneLabel} data-pm-idle="">
        {scene}
      </div>
      <div className="pm-bench" ref={benchRef}>
        <div className="pm-grid" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o, i) => (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className={`pm-item ${mode === "which" ? "is-scene" : ""}`}
              style={{ width: grid.cell, height: grid.cell }}
              label={`${mode === "which" ? `Picture ${i + 1}: ` : ""}${cap(optionName(o.art))}. Choose it`}
            >
              <OptionArt art={o.art} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{won ? `Yes! ${cap(optionName(won.art))}.` : ""}</p>
    </div>
  );
}
