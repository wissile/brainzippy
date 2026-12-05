import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  ACTIONS, CREATURES, EATS, HIDERS, SAME, animalOf, chainOf, eaterOf, formOf, hiderOf, parseHide, tideQOf,
  type CreatureId, type Form, type Living,
} from "./generator";

/**
 * What Dabble (the helper, with her magnifier) and Ripple say, chosen per form, plus the diagnosis of typical wrong
 * answers. Pure: no React, no audio.
 *  - innerGameKey: Dabble explains each form the first time it appears in a round (GameRunner helper.explainKey)
 *  - explainFor:   what to look for, before the first item of a form
 *  - hintFor:      the idea after a first miss, chosen from the wrong answer (named misconceptions below)
 *  - praiseFor:    process praise for what the child just did
 *  - alongSteps:   how many steps the worked model takes on the board after a second miss
 */

const asString = (v: AnswerValue | null): string => (typeof v === "string" ? v : "");
const asList = (v: AnswerValue | null): string[] => (Array.isArray(v) ? v.map(String) : []);
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});
const optionArt = (ex: Exercise, id: string): string | undefined => {
  const a = ex.answer;
  const list = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? a.items : a.kind === "sequence" ? a.pieces : [];
  return list.find((o) => o.id === id)?.art;
};

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Sorting (match): the first card in a wrong box (or, if none, the first card left out). */
export function firstWrongItem(ex: Exercise, value: AnswerValue | null): string | undefined {
  const a = ex.answer;
  if (a.kind !== "match") return undefined;
  const got = asMap(value);
  return (a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items.find((it) => got[it.id] === undefined))?.id;
}

/**
 * Shell or no shell (pick one, or the sort):
 *  has     — a shelled animal called "no shell"
 *  star / brittle — "a hard animal has a shell"
 *  anemone — a soft animal (no shell to hide in)
 *  fish    — a fish (scales and fins, not a shell)
 */
export type ShellMiss = "has" | "star" | "brittle" | "anemone" | "fish";
export function diagnoseShell(ex: Exercise, value: AnswerValue | null): ShellMiss {
  const id = ex.answer.kind === "match" ? (firstWrongItem(ex, value) ?? "") : asString(value);
  const c = animalOf(optionArt(ex, id)) as CreatureId;
  const info = CREATURES[c];
  if (!info || info.shell) return "has";
  if (c === "star" || c === "brittle" || c === "anemone") return c;
  return "fish";
}

/** Legs / arms / neither: the true page of the first card in a wrong page decides the hint. */
export type LegsMiss = "legs" | "arms" | "none";
export function diagnoseLegs(ex: Exercise, value: AnswerValue | null): LegsMiss {
  const a = ex.answer;
  if (a.kind !== "match") return "legs";
  const id = firstWrongItem(ex, value) ?? a.items[0]!.id;
  return (a.pairs[id] as LegsMiss) ?? "legs";
}

/** Is it a fish?: the animal picked that is not a fish (sea star, jellyfish, crab, anemone, prawn); set: "missed" a fish. */
export type FishMiss = "star" | "jelly" | "crab" | "anemone" | "prawn" | "missed";
export function diagnoseFish(ex: Exercise, value: AnswerValue | null): FishMiss {
  const picks = ex.answer.kind === "set" ? asList(value) : [asString(value)];
  for (const id of picks) {
    const c = animalOf(optionArt(ex, id)) as CreatureId;
    if (CREATURES[c] && !CREATURES[c].fish) return (["star", "jelly", "crab", "anemone", "prawn"].includes(c) ? c : "crab") as FishMiss;
  }
  return "missed";
}

/**
 * Tide Clock "stay wet": the hot rock ("sun"), wide open in the sun ("open", for animals that close up; "lift" for the
 * limpet, which lifts its shell), or the dry sand.
 */
export type HideMiss = "sun" | "open" | "lift" | "sand";
export function diagnoseHide(ex: Exercise, picked: string): HideMiss {
  const { place } = parseHide(optionArt(ex, picked));
  if (place === "sand") return "sand";
  if (hiderOf(ex) === "limpet") return "lift";
  return HIDERS[hiderOf(ex)] === "close" ? "open" : "sun";
}

/** Tide Clock match (wet): the first animal on a way that is not its own decides the hint (its own body clue). */
export function diagnoseWet(ex: Exercise, value: AnswerValue | null): CreatureId {
  const a = ex.answer;
  if (a.kind !== "match") return "crab";
  const id = firstWrongItem(ex, value) ?? a.items[0]!.id;
  return animalOf(a.items.find((it) => it.id === id)?.art) as CreatureId;
}

/** Tide: the wrong picture picked names the misconception (the sea stays away / dries up; once a year / never; pools stay dry / wash away). */
export type TideMiss = "away" | "dry" | "year" | "never" | "stay" | "gone";
export const diagnoseTide = (picked: string): TideMiss => (["away", "dry", "year", "never", "stay", "gone"].includes(picked) ? picked : "away") as TideMiss;

/** Pool Count "how many kinds?": counted every animal ("animals") or another slip ("other"). */
export type KindsMiss = "animals" | "other";
export const diagnoseKinds = (ex: Pick<Exercise, "params">, picked: number): KindsMiss => (picked === (ex.params?.n ?? -1) ? "animals" : "other");

/**
 * Two pools:
 *  more  — picked the pool with more animals but fewer kinds ("more animals means more kinds")
 *  same  — "The same" when one pool has more kinds
 *  equal — a pool when both have the same number of kinds
 */
export type CompareMiss = "more" | "same" | "equal";
export function diagnoseCompare(ex: Exercise, picked: string): CompareMiss {
  if ((ex.params?.same ?? 0) === 1) return "equal";
  return picked === SAME ? "same" : "more";
}

/** "What does it eat?": something that eats it (the reversed arrow), seaweed for a hunter, or an animal that isn't its food. */
export function diagnoseEats(ex: Exercise, picked: string): { eater: CreatureId; picked: string; kind: "eater" | "plant" | "other" } {
  const eater = eaterOf(ex);
  const e = EATS[eater]!;
  const what = animalOf(optionArt(ex, picked));
  const i = e.wrong.indexOf(what);
  return { eater, picked: what, kind: i >= 0 ? e.kind[i]! : "other" };
}

/**
 * Food chain (food → eater):
 *  reverse — eater first (the arrows read as "eats", pointing from the eater to its food)
 *  middle  — the food is first, but a later link is wrong: the hint names the last right card ("who eats the …?")
 *  start   — anything else: start with the food at the bottom of the chain
 */
export type ChainMiss = "reverse" | "middle" | "start";
export function diagnoseChain(order: readonly string[], submitted: readonly string[]): ChainMiss {
  const rev = [...order].reverse();
  if (submitted.length === order.length && submitted.every((id, i) => id === rev[i])) return "reverse";
  if (submitted[0] === order[0]) return "middle";
  return "start";
}
/** The first space (0-based) holding the wrong card, or -1 when every space is right. */
export function firstWrongLink(order: readonly string[], submitted: readonly string[]): number {
  return order.findIndex((id, i) => submitted[i] !== id);
}

/** Ranger's Promise: the first card in the wrong box (its action has its own reason). */
export function diagnosePromise(ex: Exercise, value: AnswerValue | null): string {
  const a = ex.answer;
  if (a.kind !== "match") return "grownup";
  const id = firstWrongItem(ex, value) ?? a.items[0]!.id;
  const act = (a.items.find((it) => it.id === id)?.art ?? "act~grownup").split("~")[1] ?? "grownup";
  return ACTIONS[act] ? act : "grownup";
}

// ---------------------------------------------------------------- helper lines

/** Which form an exercise is: Dabble explains each one the first time it appears in a round (GameRunner explainKey). */
export const innerGameKey = (ex: Exercise): string => formOf(ex);

export const EXPLAIN: Record<Form, string> = {
  shell1: "rp.help.shell1", shell: "rp.help.shell", legs: "rp.help.legs",
  fish1: "rp.help.fish1", fishes: "rp.help.fishes",
  hide: "rp.help.hide", tide: "rp.help.tide", wet: "rp.help.wet",
  kinds: "rp.help.kinds", compare: "rp.help.compare",
  eats: "rp.help.eats", chain: "rp.help.chain",
  promise: "rp.help.promise",
};
export const explainFor = (ex: Exercise): string => EXPLAIN[formOf(ex)];

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (formOf(ex)) {
    case "shell1":
    case "shell":
      return `rp.hint.shell.${diagnoseShell(ex, v)}`;
    case "legs":
      return `rp.hint.legs.${diagnoseLegs(ex, v)}`;
    case "fish1":
    case "fishes":
      return `rp.hint.fish.${diagnoseFish(ex, v)}`;
    case "hide":
      return `rp.hint.hide.${diagnoseHide(ex, asString(v))}`;
    case "wet":
      return `rp.hint.wet.${diagnoseWet(ex, v)}`;
    case "tide":
      return `rp.hint.tide.${diagnoseTide(asString(v))}`;
    case "kinds":
      return `rp.hint.kinds.${diagnoseKinds(ex, typeof v === "number" ? v : -1)}`;
    case "compare":
      return `rp.hint.compare.${diagnoseCompare(ex, asString(v))}`;
    case "eats": {
      const d = diagnoseEats(ex, asString(v));
      return d.kind === "eater" ? `rp.hint.eats.${d.eater}.${d.picked}` : `rp.hint.eats.${d.eater}.${d.kind}`;
    }
    case "chain": {
      const a = ex.answer;
      const order = a.kind === "sequence" ? a.order : [];
      const miss = diagnoseChain(order, asList(v));
      if (miss === "start") return `rp.hint.chain.start.${chainOf(ex)[0]}`;
      if (miss === "reverse") return "rp.hint.chain.reverse";
      // the first wrong link: name the card before it ("Good start! Now, who eats the periwinkle?")
      const i = Math.max(1, firstWrongLink(order, asList(v)));
      return `rp.hint.chain.next.${chainOf(ex)[i - 1] as Living}`;
    }
    case "promise":
      return `rp.hint.act.${diagnosePromise(ex, v)}`;
  }
}

/** The worked model's last line: say which control to press (Ready, or the glowing picture / number). */
export function modelTapFor(ex: Exercise): string {
  const k = ex.answer.kind;
  return k === "match" || k === "set" || k === "sequence" ? "rp.hint.yourTurn.ready" : "rp.hint.yourTurn";
}

/** Idle help per form: what to press (pick up then put down; tap in order; tap them all then Ready). */
export function idleFor(ex: Exercise): string | undefined {
  switch (formOf(ex)) {
    case "shell":
    case "legs":
    case "promise":
    case "wet":
      return "rp.idle.sort";
    case "chain":
      return "rp.idle.chain";
    case "fishes":
      return "rp.idle.fishes";
    // Pool Count answers with number buttons (not pictures), and two pools with a pool or "The same"
    case "kinds":
      return "rp.idle.kinds";
    case "compare":
      return "rp.idle.compare";
    default:
      return undefined;
  }
}

/**
 * Process praise, only for what the child did. After a miss (the hint or the worked model led the way) the praise is
 * about using the hint and trying again (GameRunner passes the state).
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "attempts">): string[] {
  if (st && st.attempts > 1) return ["rp.praise.again"];
  const f = formOf(ex);
  switch (f) {
    case "shell1":
    case "shell":
      return ["rp.praise.shell", "rp.praise.sort"];
    case "legs":
      return ["rp.praise.legs", "rp.praise.sort"];
    case "fish1":
    case "fishes":
      return ["rp.praise.fish"];
    default:
      return [`rp.praise.${f}`];
  }
}

/** Steps of the worked model: one per card / piece / fish; one per kind (counted aloud); one beat for a pick-one. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  switch (a.kind) {
    case "sequence":
      return a.order.length;
    case "match":
      return a.items.length;
    case "set":
      return a.correct.length;
    case "number":
      return a.value;
    default:
      return 1;
  }
}
/** Only the kinds are counted aloud (1, 2, 3 …: one of each kind lights up). */
export const alongSayFor = (ex: Exercise, i: number): number | null => (formOf(ex) === "kinds" ? i + 1 : null);

/** Tide-clock live text after the answer (screen readers), and the chain question words, re-exported for boards. */
export { tideQOf };
