import type { BoardProps } from "../../game/boards";
import { AnimalArt, Creature, HideArt, PoolArt, TideArt } from "./art";
import { ChoiceCards } from "./Cards";
import { CREATURES, SAME, animalOf, eaterOf, formOf, hideWord, hiderOf, kindsArt, nameOf, parseHide, parsePool, poolWords } from "./generator";
import { useCommon, useReadLabels } from "./shared";

/**
 * Pick-one boards (choice), shown as big picture cards:
 *  shell1 · which animal has a shell?            fish1 · which one is a fish?
 *  hide   · the tide is out: how does it stay wet?   tide · what does the tide do?
 *  eats   · what does it eat? (the hungry animal on the left, the food choices on the right)
 * Tide Clock pictures carry words, so Ripple reads their labels once the prompt and the explanation are over.
 */
export function PickBoard(props: BoardProps) {
  const { st } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Pick needs a choice answer");
  const form = formOf(ex);
  const { reducedMotion, celebrate, tested, canAct } = useCommon(st);
  const options = ex.answer.options;
  const worded = form === "hide" || form === "tide";
  useReadLabels(ex.id, worded ? options.flatMap((o) => (o.say ? [o.say] : [])) : [], !canAct || st.attempts > 0);
  const describe = (o: (typeof options)[number]) => {
    if (form === "hide") {
      const { animal, place } = parseHide(o.art);
      return `${nameOf(animal)}: ${hideWord(animal, place).toLowerCase()}`;
    }
    if (form === "tide") return o.text ?? o.id;
    const c = animalOf(o.art);
    return `${nameOf(c)}${tested && form === "fish1" ? ((CREATURES as Record<string, { fish: boolean }>)[c]?.fish ? ": a fish" : ": not a fish") : ""}`;
  };
  const render = (o: (typeof options)[number]) =>
    form === "hide" ? <HideArt art={o.art} /> : form === "tide" ? <TideArt art={o.art} /> : <AnimalArt art={o.art} />;
  const right = options.find((o) => o.id === (ex.answer.kind === "choice" ? ex.answer.correct : ""));
  const live = !tested ? ""
    : form === "hide" ? `The ${nameOf(hiderOf(ex))} stays wet: ${right?.text?.toLowerCase() ?? ""}.`
    : form === "tide" ? `${right?.text ?? ""}.`
    : form === "eats" ? `The ${nameOf(eaterOf(ex))} eats ${right ? nameOf(animalOf(right.art)) : ""}.`
    : form === "fish1" ? `The ${right ? nameOf(animalOf(right.art)) : ""} is a fish: fins, a tail and gills.`
    : `The ${right ? nameOf(animalOf(right.art)) : ""} has a shell.`;
  const label = { shell1: "Which animal has a shell?", fish1: "Which one is a fish?", hide: "How does it stay wet?", tide: "What does the tide do?", eats: `What does the ${nameOf(eaterOf(ex))} eat?` }[form as "shell1"] ?? "Choose one";
  return (
    <div className={`rp-board mode-pick mode-${form} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode={form} data-tested={tested}>
      {form === "eats" && (
        <div className="rp-scene rp-eater" aria-hidden="true">
          <svg viewBox="0 0 100 100" className="rp-art"><Creature id={eaterOf(ex)} /></svg>
          <span className="rp-eater-q">{tested ? "Yum!" : "?"}</span>
        </div>
      )}
      <ChoiceCards
        {...props}
        options={options}
        label={label}
        describe={describe}
        render={render}
        aspect={worded ? 1.05 : 0.95}
        tutorialId={ex.tutorial && ex.answer.kind === "choice" ? ex.answer.correct : undefined}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{live}</p>
    </div>
  );
}

/** Two pools side by side (or one above the other): which has more kinds? "The same" is answered in the tray. */
export function CompareBoard(props: BoardProps) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Compare needs a choice answer");
  const { reducedMotion, celebrate, tested, locked } = useCommon(st);
  const options = ex.answer.options.filter((o) => o.id !== SAME);
  // the worked model counts the kinds in both pools (all kinds lit once it has run)
  const lit = locked || tested || alongIndex >= 0 ? 9 : -1;
  return (
    <div className={`rp-board mode-compare ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode="compare" data-tested={tested}>
      <ChoiceCards
        {...props}
        options={options}
        label="Which pool has more kinds of animals?"
        describe={(o) => `${o.text}: ${poolWords(o.art)}${tested || locked ? `: ${parsePool(o.art).length} kinds` : ""}`}
        render={(o) => <PoolArt art={o.art} lit={lit} />}
        aspect={1.45}
        maxH={420}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? "Each kind is counted once, however many animals there are." : ""}</p>
    </div>
  );
}

/** One pool: how many kinds? The numbers are in the tray; the worked model lights one of each kind, counting 1, 2, 3 … */
export function KindsBoard({ st, alongIndex }: BoardProps) {
  const ex = st.exercise;
  const { reducedMotion, celebrate, tested, locked } = useCommon(st);
  const art = kindsArt(ex);
  const k = ex.params?.k ?? 0;
  const lit = tested ? k - 1 : alongIndex >= 0 ? Math.min(alongIndex, k - 1) : locked ? k - 1 : -1;
  return (
    <div className={`rp-board mode-kinds ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode="kinds" data-tested={tested}>
      <div className="rp-scene rp-one-pool" data-rp-idle="" role="img" aria-label={`Rock pool: ${poolWords(art)}`}>
        <PoolArt art={art} lit={lit} />
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested || locked ? `${k} kinds: ${poolWords(art)}.` : ""}</p>
    </div>
  );
}

