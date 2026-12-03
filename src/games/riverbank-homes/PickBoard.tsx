import type { BoardProps } from "../../game/boards";
import { AnimalArt, FoodArt, HomeArt, TimeArt } from "./art";
import { ANIMAL_NAME, FOOD_NAME, HOME_NAME, animalOf, awakeQ, babyOf, foodOf, homeOf, modeOf, subjectAnimal } from "./generator";
import { Pick, cap, useMissFocus, useTestedPicks } from "./parts";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * One-pick inner games: a subject on the left (on top in tall boxes) and 2–3 picture answers.
 *  home:  a lost animal → which home? (Home Sweet Home)       grown: a baby → which grown-up? (Who's My Grown-Up?)
 *  snack: a hungry animal → which food? (Snack Time)           awake: the sun or the moon → who is awake? (Day or Night)
 * A right pick joins the subject in the scene (the animal at home, the baby beside its grown-up, the snack served).
 */
const optionName = (art: string | undefined): string => {
  const k = (art ?? "").split("~")[0];
  if (k === "h") return HOME_NAME[homeOf(art)];
  if (k === "f") return FOOD_NAME[foodOf(art)];
  const a = ANIMAL_NAME[animalOf(art)];
  return `${/^[aeiou]/.test(a) ? "an" : "a"} ${a}`;
};
const OptionPic = ({ art }: { art: string | undefined }) => {
  const k = (art ?? "").split("~")[0];
  if (k === "h") return <HomeArt home={homeOf(art)} />;
  if (k === "f") return <FoodArt food={foodOf(art)} />;
  return <AnimalArt animal={animalOf(art)} />;
};

export function PickBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("pick needs a choice answer");
  const { options, correct } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  useTestedPicks(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 190, 12);
  const won = celebrate ? options.find((o) => o.id === correct) : undefined;
  const subject = mode === "grown" ? babyOf(ex) : subjectAnimal(ex);
  const subjectName = ANIMAL_NAME[subject];
  const q = mode === "awake" ? awakeQ(ex) : null;
  const groupLabel =
    mode === "home" ? `Homes: where does the ${subjectName} live?`
    : mode === "grown" ? `Grown-ups: who will this ${subjectName} grow up to be?`
    : mode === "snack" ? `Snacks: what does the ${subjectName} eat?`
    : `Animals: who is awake ${q === "day" ? "in the sunshine" : "at night"}?`;
  const sceneLabel =
    mode === "awake" ? (q === "day" ? "The sun is shining over the river." : "The moon and stars are out over the river.")
    : mode === "grown" ? `A ${subjectName}, looking for its grown-up.` : `The ${subjectName}.`;
  return (
    <div ref={root} className={`rh-board mode-pick mode-${mode} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rh-board" data-mode={mode}>
      <div className={`rh-scene ${q ? `is-${q}` : ""}`} role="img" aria-label={won ? `${sceneLabel} Yes: ${optionName(won.art)}.` : sceneLabel} data-rh-idle="">
        {q ? (
          <span className="rh-subject is-sky"><TimeArt time={q} /></span>
        ) : (
          <span className={`rh-subject ${won ? "is-paired" : ""}`} data-testid="subject" data-animal={subject}>
            <AnimalArt animal={subject} />
          </span>
        )}
        {won && (
          <span className="rh-paired" aria-hidden="true" data-testid="paired">
            <OptionPic art={won.art} />
          </span>
        )}
      </div>
      <div className="rh-bench" ref={benchRef}>
        <div className="rh-grid" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className="rh-item"
              style={{ width: grid.cell, height: grid.cell }}
              label={`${cap(optionName(o.art))}. Choose it`}
              attrs={ex.tutorial && o.id === correct ? { "data-rh-tutorial": "" } : {}}
            >
              <OptionPic art={o.art} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{won ? `Yes! ${cap(optionName(won.art))}.` : ""}</p>
    </div>
  );
}
