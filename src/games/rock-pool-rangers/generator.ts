import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, hashSeed, type Rng } from "../../engine/rng";

/**
 * Ripple's Rock Pool Rangers — procedural exercises. PURE: same (level, rng, index) → same exercise.
 * Five inner games on one rocky shore at low tide, plus the Ranger's Promise finale. Each exercise names its form in
 * `params.mode` (and `variety`, so the round picker tells forms apart). Index 0–6 of a band rotate through the
 * level's forms (the newest first); index 7 is the Ranger's Promise (`closer`). Rationale: docs/worlds/rock-pool-rangers.md.
 *
 *   Lv  new ideas (≤ 3)                                        forms (the band's 7 slots, in order)
 *   0   tutorial; Field Guide Sort: shell or no shell;          shell1 shell shell1 shell shell1 shell shell1 · promise 3 cards
 *       the Ranger's Promise
 *   1   Is It a Fish?: fins, gills, a tail; sea stars and       fish1 shell1 shell fish1 shell shell1 shell
 *       jellyfish are not fish
 *   2   Tide Clock: at low tide animals hide or close up        hide fish1 shell hide shell1 fish1 shell
 *       to stay wet
 *   3   Pool Count: count kinds, not animals; legs / arms /     kinds legs hide fish1 shell kinds legs · shell 4 cards
 *       neither
 *   4   Who Eats Whom: what does it eat? (food → eater);         eats fishes kinds legs hide shell fish1 · promise 4 cards
 *       find every fish
 *   5   food chains with arrows (3); the tide comes back,       chain tide wet eats fishes kinds legs · kinds 3–4, legs 4 cards
 *       about twice a day (simplified); match three animals
 *       to their own ways of staying wet
 *   6   two pools: more animals is not more kinds               compare chain tide legs fishes eats kinds · promise 5, fishes 6
 *   7   4-link chains; "the same number of kinds" can be right  chain compare fishes tide legs kinds wet · kinds 3–5
 *
 * Pacing (M5): the forms a level introduces share the `variety` key "new", so the round picker (R5: least-used kind
 * first) serves one of them first and then forms the child already knows. After an in-round step-up the band's own
 * new forms are therefore served last, and a first-try round meets at most one form from a level above its start
 * (unit-tested). Dabble still explains every form the first time it appears (helper.explainKey = the form).
 * No repeats (L5): items of one form in one band take different animals (a shuffle of the band's shared seed), and the
 * level picks from a part of the bank its neighbours don't use, so a round's bands don't repeat each other either.
 * No answer is ever timed. The tide line on the board is a progress bar (it moves only when an item is solved).
 */
export const RP_AGES = [5, 8] as const;
export const SKILL = {
  pool: "nature.ocean.pool",
  needs: "nature.habitat.needs",
  tides: "nature.ocean.tides",
  kinds: "nature.diversity.habitats",
  /** Who Eats Whom (eats, chain): the ages 5–8 intro skill; the main agent makes it a prerequisite of nature.web.chain. */
  foodEater: "nature.web.food-eater",
  care: "nature.conserve.care",
} as const;

export type Form =
  | "shell1" | "shell" | "legs"
  | "fish1" | "fishes"
  | "hide" | "tide" | "wet"
  | "kinds" | "compare"
  | "eats" | "chain"
  | "promise";
/** Order matters (params.mode is the index): new forms are appended. */
export const FORMS: readonly Form[] = ["shell1", "shell", "legs", "fish1", "fishes", "hide", "tide", "kinds", "compare", "eats", "chain", "promise", "wet"];
export type Game = "guide-sort" | "is-it-a-fish" | "tide-clock" | "pool-count" | "who-eats-whom" | "rangers-promise";
export const GAME_OF: Record<Form, Game> = {
  shell1: "guide-sort", shell: "guide-sort", legs: "guide-sort",
  fish1: "is-it-a-fish", fishes: "is-it-a-fish",
  hide: "tide-clock", tide: "tide-clock", wet: "tide-clock",
  kinds: "pool-count", compare: "pool-count",
  eats: "who-eats-whom", chain: "who-eats-whom",
  promise: "rangers-promise",
};
export const GAME_TITLE: Record<Game, string> = {
  "guide-sort": "Field Guide Sort", "is-it-a-fish": "Is It a Fish?", "tide-clock": "Tide Clock", "pool-count": "Pool Count", "who-eats-whom": "Who Eats Whom", "rangers-promise": "Ranger's Promise",
};

// ---------------------------------------------------------------- the shore's living things (data; art.tsx draws them)

/**
 * Rock-pool life of a temperate (north Atlantic) rocky shore. `shell`: null = left out of the shell sort (a crab's or
 * prawn's hard skin and a hermit crab's borrowed shell would make "shell / no shell" ambiguous). `limbs`: null = left out
 * of the legs sort (anemone and jellyfish tentacles are neither legs nor arms). Crab legs are never counted.
 */
export interface Creature { name: string; shell: boolean | null; limbs: "legs" | "arms" | "none" | null; fish: boolean; fact: string }
export const CREATURES = {
  periwinkle: { name: "periwinkle", shell: true, limbs: "none", fish: false, fact: "A periwinkle scrapes up tiny seaweed with its rough tongue." },
  limpet: { name: "limpet", shell: true, limbs: "none", fish: false, fact: "A limpet grazes on the rock, then goes back to its very own spot." },
  mussel: { name: "mussel", shell: true, limbs: "none", fish: false, fact: "A mussel sieves tiny food from the water." },
  whelk: { name: "dog whelk", shell: true, limbs: "none", fish: false, fact: "A dog whelk is a hunter. It eats mussels." },
  anemone: { name: "sea anemone", shell: false, limbs: null, fish: false, fact: "A sea anemone is an animal. It catches food with its tentacles." },
  star: { name: "sea star", shell: false, limbs: "arms", fish: false, fact: "A sea star can grow a new arm if it loses one." },
  brittle: { name: "brittle star", shell: false, limbs: "arms", fish: false, fact: "A brittle star wriggles its long, thin arms to move." },
  crab: { name: "shore crab", shell: null, limbs: "legs", fish: false, fact: "A shore crab often walks sideways and hides under rocks." },
  hermit: { name: "hermit crab", shell: null, limbs: "legs", fish: false, fact: "A hermit crab moves into a bigger empty shell as it grows." },
  prawn: { name: "prawn", shell: null, limbs: "legs", fish: false, fact: "A rock pool prawn is almost see-through, so it is hard to spot." },
  blenny: { name: "blenny", shell: false, limbs: "none", fish: true, fact: "A blenny is a little fish that hides in cracks in the rock." },
  goby: { name: "goby", shell: false, limbs: "none", fish: true, fact: "A goby is a fish that can rest on the bottom of the pool." },
  jelly: { name: "jellyfish", shell: false, limbs: null, fish: false, fact: "A jellyfish is not a fish. Never touch one: it can sting!" },
} as const satisfies Record<string, Creature>;
export type CreatureId = keyof typeof CREATURES;
export const CREATURE_IDS = Object.keys(CREATURES) as CreatureId[];
/** Food-chain links that are not animals in the pool. */
export const FOODS = {
  seaweed: { name: "seaweed", fact: "Seaweed uses sunlight to make its food." },
  plankton: { name: "plankton", fact: "Plankton are tiny living things that drift in the sea." },
  gull: { name: "gull", fact: "A gull is a seabird. It eats crabs and other shore food." },
} as const;
export type FoodId = keyof typeof FOODS;
export type Living = CreatureId | FoodId;
export const nameOf = (id: string): string => (CREATURES as Record<string, Creature>)[id]?.name ?? (FOODS as Record<string, { name: string }>)[id]?.name ?? id;
/** "a periwinkle", but "seaweed", "plankton". */
export const aName = (id: string): string => (id === "seaweed" || id === "plankton" ? nameOf(id) : `a ${nameOf(id)}`);
const where = (f: (c: Creature) => boolean) => CREATURE_IDS.filter((k) => f(CREATURES[k]));
export const SHELLED = where((c) => c.shell === true);
export const UNSHELLED = where((c) => c.shell === false && c.name !== "jellyfish");
export const LEGGED = where((c) => c.limbs === "legs");
export const ARMED = where((c) => c.limbs === "arms");
export const LIMBLESS = where((c) => c.limbs === "none");
export const FISH = where((c) => c.fish);
/** Not fish, for "Is it a fish?": sea stars and jellyfish (the named misconceptions) plus crab, anemone, prawn. */
export const NOT_FISH: readonly CreatureId[] = ["star", "jelly", "crab", "anemone", "prawn"];
export const FISH_TRAPS: readonly CreatureId[] = ["star", "jelly"];

/** Field guide pages: every creature, the tide, and the food-chain links. One fact each. */
export const GUIDE_FACTS: Record<string, string> = {
  ...Object.fromEntries(CREATURE_IDS.map((k) => [k, CREATURES[k].fact])),
  ...Object.fromEntries((Object.keys(FOODS) as FoodId[]).map((k) => [k, FOODS[k].fact])),
  // not "about twice a day": that is the answer to a Tide Clock question, and facts are read aloud
  tide: "The Moon's pull helps make the tide go out and come back in.",
};
export const GUIDE_IDS = Object.keys(GUIDE_FACTS);

// ---------------------------------------------------------------- Tide Clock data

/** How each animal stays wet while the tide is out (the right answer). In the pick-one form the wrong answers are "sun" and "sand". */
export type Stay = "weed" | "pool" | "close";
export const HIDERS: Record<string, Stay> = { crab: "weed", blenny: "pool", anemone: "close", limpet: "close", periwinkle: "close", mussel: "close" };
export const HIDER_IDS = Object.keys(HIDERS) as CreatureId[];
export type HidePlace = Stay | "sun" | "sand";
/** How each picture is named, per animal (labels say what the picture shows; spoken for pre-readers). */
export function hideWord(animal: string, place: HidePlace): string {
  if (place === "weed") return "Under wet seaweed";
  if (place === "pool") return "In a shady pool";
  if (place === "sand") return "Up on the dry sand";
  if (place === "sun") return animal === "limpet" ? "Lifts its shell in the sun" : HIDERS[animal] === "close" ? "Wide open in the sun" : "On a hot, dry rock";
  return CLOSE_WORD[animal] ?? "Pulls in its tentacles";
}
const CLOSE_WORD: Record<string, string> = { anemone: "Pulls in its tentacles", limpet: "Clamps down tight", periwinkle: "Shuts its little door", mussel: "Shuts its shell" };
/** The spoken label of a Tide Clock picture (pre-readers hear it when they pick or when Ripple reads the labels). */
export function hideSay(animal: string, place: HidePlace): string {
  if (place === "close") return `rp.say.hide.close.${animal}`;
  if (place === "sun" && animal === "limpet") return "rp.say.hide.lift";
  if (place === "sun" && HIDERS[animal] === "close") return "rp.say.hide.open";
  return `rp.say.hide.${place}`;
}
export type TideQ = "next" | "often" | "cover";
export const TIDE_QS: readonly TideQ[] = ["next", "often", "cover"];
export const TIDE_OPTIONS: Record<TideQ, readonly [string, string, string]> = {
  // [right, wrong, wrong]
  next: ["back", "away", "dry"],
  often: ["twice", "year", "never"],
  cover: ["covered", "stay", "gone"],
};
export const TIDE_WORD: Record<string, string> = {
  back: "Comes back in", away: "Stays away for ever", dry: "Dries up",
  twice: "About twice a day", year: "Once a year", never: "Never",
  covered: "The sea covers them", stay: "They stay dry", gone: "They wash away for ever",
};

/**
 * Tide Clock "match" (wet): three animals, three ways of staying wet; each way belongs to one animal only. Triples
 * never hold two animals whose ways a child could swap: the shore crab and the blenny (a crab can sit in a pool, a
 * blenny under seaweed), the mussel and the periwinkle (both "shut" a shell), the mussel and the limpet (a limpet's
 * shell clamps down). Levels 5 and 7 use different triples, so one round never deals the same three twice.
 */
export type WayId = "weed" | "pool" | "clamp" | "door" | "shut" | "tentacles";
export const WAY_OF: Record<string, WayId> = { crab: "weed", blenny: "pool", limpet: "clamp", periwinkle: "door", mussel: "shut", anemone: "tentacles" };
export const WAY_ANIMAL: Record<WayId, CreatureId> = { weed: "crab", pool: "blenny", clamp: "limpet", door: "periwinkle", shut: "mussel", tentacles: "anemone" };
export const WET_TRIPLES: Record<5 | 7, readonly (readonly [CreatureId, CreatureId, CreatureId])[]> = {
  5: [["crab", "anemone", "limpet"], ["blenny", "anemone", "mussel"], ["crab", "limpet", "periwinkle"], ["blenny", "anemone", "periwinkle"]],
  7: [["blenny", "limpet", "periwinkle"], ["crab", "anemone", "mussel"], ["crab", "anemone", "periwinkle"], ["blenny", "anemone", "limpet"], ["anemone", "limpet", "periwinkle"]],
};

// ---------------------------------------------------------------- Pool Count data

/** Animals that live in the counting pools (each is easy to tell apart by its shape and colour). */
export const POOL_KINDS: readonly CreatureId[] = ["periwinkle", "limpet", "anemone", "star", "crab", "blenny", "prawn", "whelk"];
/** Periwinkles and dog whelks are both spiral sea snails: never in one pool, so "kinds" are easy to tell apart (L8). */
export const LOOKALIKE: Readonly<Record<string, string>> = { periwinkle: "whelk", whelk: "periwinkle" };
/** Take kinds in order from `from`, skipping one whose look-alike is already in. */
function pickKinds(from: readonly CreatureId[], n: number, also: readonly CreatureId[] = []): CreatureId[] {
  const out: CreatureId[] = [];
  for (const k of from) {
    if (out.length >= n) break;
    if (out.includes(k) || also.includes(k) || [...out, ...also].some((x) => LOOKALIKE[x] === k)) continue;
    out.push(k);
  }
  return out;
}

// ---------------------------------------------------------------- Who Eats Whom data

/**
 * Food chains on the rocky shore, food first: each arrow points from the food to the eater (energy goes from the food
 * to the eater). Facts: periwinkles graze seaweed; shore crabs eat periwinkles and dog whelks; gulls eat shore crabs;
 * mussels sieve plankton; dog whelks and sea stars eat mussels.
 */
export const CHAINS: Record<string, readonly Living[]> = {
  weed3: ["seaweed", "periwinkle", "crab"],
  whelk3: ["plankton", "mussel", "whelk"],
  star3: ["plankton", "mussel", "star"],
  weed4: ["seaweed", "periwinkle", "crab", "gull"],
  whelk4: ["plankton", "mussel", "whelk", "crab"],
};
export const CHAIN_IDS = Object.keys(CHAINS);
/**
 * "What does the X eat?" — [food, wrong, wrong] and what each wrong answer is: "eater" = something that eats X (the
 * reversed-arrow mistake), "plant" = seaweed for a hunter, "other" = a pool animal that is not its food.
 */
export const EATS: Record<string, { food: Living; wrong: readonly [Living, Living]; kind: readonly ["eater" | "plant" | "other", "eater" | "plant" | "other"] }> = {
  periwinkle: { food: "seaweed", wrong: ["crab", "star"], kind: ["eater", "other"] },
  mussel: { food: "plankton", wrong: ["star", "whelk"], kind: ["eater", "eater"] },
  whelk: { food: "mussel", wrong: ["crab", "seaweed"], kind: ["eater", "plant"] },
};
export const EATERS = Object.keys(EATS) as CreatureId[];

// ---------------------------------------------------------------- Ranger's Promise data

/**
 * Shore actions, a "do" or a "don't" for a Rock Pool Ranger. Grouped in opposite pairs; one card per pair, so a set never
 * holds a card and its opposite. Each set has a safety card (grown-up, slippery rocks).
 */
export interface Action { text: string; ok: boolean; safety: boolean }
export const ACTIONS: Record<string, Action> = {
  grownup: { text: "Explore with a grown-up", ok: true, safety: true },
  alone: { text: "Explore the rocks on your own", ok: false, safety: true },
  walk: { text: "Walk slowly on slippery rocks", ok: true, safety: true },
  run: { text: "Run on the wet rocks", ok: false, safety: true },
  jellylook: { text: "Look at a jellyfish without touching", ok: true, safety: true },
  jellypoke: { text: "Poke a jellyfish", ok: false, safety: true },
  rockback: { text: "Put rocks back the way you found them", ok: true, safety: false },
  flip: { text: "Leave a rock upside down", ok: false, safety: false },
  shellsleave: { text: "Leave empty shells for hermit crabs", ok: true, safety: false },
  shellstake: { text: "Take all the empty shells home", ok: false, safety: false },
  lookback: { text: "Look closely, then put animals back", ok: true, safety: false },
  bucket: { text: "Take a crab home in a bucket", ok: false, safety: false },
  litter: { text: "Take your litter home", ok: true, safety: false },
  pull: { text: "Pull an anemone off its rock", ok: false, safety: false },
  limpet: { text: "Pull a limpet off its rock", ok: false, safety: false },
};
/** Groups of cards that never share a set (opposites, or two cards about one rule); one card per group per item. */
export const ACTION_PAIRS: readonly (readonly string[])[] = [["grownup", "alone"], ["walk", "run"], ["jellylook", "jellypoke"], ["rockback", "flip"], ["shellsleave", "shellstake"], ["lookback", "bucket"], ["litter", "pull", "limpet"]];
export const SAFETY_PAIRS = ACTION_PAIRS.slice(0, 3);
/** The field-guide page a promise draws: the animal one of its cards is about (a jellyfish card first). */
export const ACT_PAGE: Readonly<Record<string, string>> = { jellylook: "jelly", jellypoke: "jelly", rockback: "crab", flip: "crab", shellsleave: "hermit", shellstake: "hermit", lookback: "crab", bucket: "crab", pull: "anemone", limpet: "limpet" };
export const CARE_PAIRS = ACTION_PAIRS.slice(3);

// ---------------------------------------------------------------- levels

interface Level {
  /** The band's seven regular slots, in order (index 7 is the Ranger's Promise). */
  forms: readonly Form[];
  shell: 3 | 4;
  legs: 3 | 4;
  fishes: 5 | 6;
  /** Pool Count "how many kinds?": kinds range and the most animals in the pool. */
  kinds: { min: number; max: number; animals: number };
  /** Two pools: can "the same number of kinds" be the right answer? */
  same: boolean;
  /** Food chains: 3 links, or 4 at level 7. */
  chain4: boolean;
  promise: 3 | 4 | 5;
}
const BASE: Omit<Level, "forms"> = { shell: 3, legs: 3, fishes: 5, kinds: { min: 2, max: 3, animals: 6 }, same: false, chain4: false, promise: 3 };
export const RP_LEVELS: readonly Level[] = [
  { ...BASE, forms: ["shell1", "shell", "shell1", "shell", "shell1", "shell", "shell1"] },
  { ...BASE, forms: ["fish1", "shell1", "shell", "fish1", "shell", "shell1", "shell"] },
  { ...BASE, forms: ["hide", "fish1", "shell", "hide", "shell1", "fish1", "shell"] },
  { ...BASE, forms: ["kinds", "legs", "hide", "fish1", "shell", "kinds", "legs"], shell: 4 },
  { ...BASE, forms: ["eats", "fishes", "kinds", "legs", "hide", "shell", "fish1"], shell: 4, promise: 4 },
  { ...BASE, forms: ["chain", "tide", "wet", "eats", "fishes", "kinds", "legs"], shell: 4, legs: 4, kinds: { min: 3, max: 4, animals: 7 }, promise: 4 },
  { ...BASE, forms: ["compare", "chain", "tide", "legs", "fishes", "eats", "kinds"], shell: 4, legs: 4, fishes: 6, kinds: { min: 3, max: 4, animals: 7 }, promise: 5 },
  { ...BASE, forms: ["chain", "compare", "fishes", "tide", "legs", "kinds", "wet"], shell: 4, legs: 4, fishes: 6, kinds: { min: 3, max: 5, animals: 8 }, same: true, chain4: true, promise: 5 },
];
export const RP_MAX_LEVEL = RP_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Ranger's Promise finale. */
export const BAND = 8;
/** The level that introduces each form (the promise is in every band). */
export const INTRO: Record<Form, number> = Object.fromEntries(FORMS.map((f) => [f, f === "promise" ? 0 : RP_LEVELS.findIndex((l) => l.forms.includes(f))])) as Record<Form, number>;
/** The R5 variety key: a level's own new forms share "new" (served one at a time, see the header); the rest are their form. */
export const NEW_VARIETY = "new";
export const varietyOf = (f: Form, level: number): string => (f !== "promise" && INTRO[f] === level ? NEW_VARIETY : f);

const clampLevel = (level: number) => Math.max(0, Math.min(RP_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const mode = (f: Form) => FORMS.indexOf(f);
const guide = (id: string) => GUIDE_IDS.indexOf(id);
const base = (rng: Rng, f: Form, level: number) => ({ ages: RP_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), variety: varietyOf(f, clampLevel(level)) });
/** Third answers shown in the tray ("the same"): a misconception option for a two-way comparison. */
export const SAME = "same";
/** Option ids "o1…" in shown order; the right one is wherever the shuffle put it (never a fixed place). */
const lettered = <T,>(xs: readonly T[], f: (x: T, i: number) => Omit<AnswerOption, "id">): AnswerOption[] => xs.map((x, i) => ({ id: `o${i + 1}`, ...f(x, i) }));

/** Which item of its form this slot is within its band (0 = the first): items of one form take different animals. */
export function occurrence(level: number, index: number): number {
  const fs = RP_LEVELS[clampLevel(level)]!.forms;
  const i = index % BAND;
  if (i >= fs.length) return 0;
  return fs.slice(0, i).filter((f) => f === fs[i]).length;
}
/** A shuffle every item of one band shares (the band seed), so its items can split a bank without repeats. */
function bandOrder<T>(band: GeneratorBand | undefined, level: number, tag: string, xs: readonly T[]): T[] {
  return createRng(hashSeed(band?.seed ?? 0, "rp", level, tag)).shuffle([...xs]);
}
const nth = <T,>(xs: readonly T[], k: number): T => xs[((k % xs.length) + xs.length) % xs.length]!;

// ---------------------------------------------------------------- Field Guide Sort

/** The tutorial's shelled animal (the tutorial is authored from a fixed seed); level 0's own shell items deal it last. */
export const TUTORIAL_SEED = 20261203;

/**
 * The two animals without a shell beside the shelled one, per level (two groups, one animal from each): level 0 a fish
 * and a soft or spiny animal, level 1 two soft or spiny animals, level 2 the two fish. So the levels a round visits
 * never show the same three animals.
 */
const SOFT: readonly CreatureId[] = ["anemone", "star", "brittle"];
const UNSHELLED_BY_LEVEL: Record<number, readonly (readonly CreatureId[])[]> = {
  0: [FISH, SOFT],
  1: [SOFT, SOFT],
  2: [["blenny"], ["goby"]],
};

/** shell1 · three animals, one with a shell → which one has a shell? (also the tutorial) */
export function shell1Exercise(level: number, rng: Rng, index: number, tutorial = false, band?: GeneratorBand): Gen {
  let right: CreatureId;
  if (tutorial) right = rng.pick(SHELLED);
  else {
    // different shelled animals within a band; at level 0 the tutorial's animal comes last
    const tut = shell1Exercise(0, createRng(TUTORIAL_SEED), 0, true).params!.fc!;
    const order = bandOrder(band, level, "shell1", SHELLED).sort((a, b) => (level === 0 ? Number(guide(a) === tut) - Number(guide(b) === tut) : 0));
    right = nth(order, occurrence(level, index));
  }
  const others = tutorial ? rng.shuffle([...UNSHELLED]).slice(0, 2) : level === 1 ? rng.shuffle([...SOFT]).slice(0, 2) : (UNSHELLED_BY_LEVEL[level] ?? UNSHELLED_BY_LEVEL[0]!).map((g) => rng.pick(g));
  const shown = rng.shuffle([right, ...others]);
  const options = lettered(shown, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  return {
    ...base(rng, "shell1", level),
    id: tutorial ? "rp-shell1-tutorial" : `rp-shell1-l${level}n${index}`,
    skillId: SKILL.pool,
    objective: "Sort rock-pool animals by a feature: does it have a shell?",
    answer: { kind: "choice", correct: options[shown.indexOf(right)]!.id, options },
    objectKind: "guide",
    params: { mode: mode("shell1"), fc: guide(right) },
    prompt: { line: "rp.prompt.shell1", text: "Which animal has a shell?" },
    a11yDescription: `Three rock-pool animals: ${shown.map((c) => `a ${nameOf(c)}`).join(", ")}. Choose the one with a shell.`,
    ...(tutorial ? { tutorial: true } : {}),
  };
}

/** shell · 3–4 animal cards → "Shell" or "No shell" pages of the field guide (match, 2 bins). */
export function shellExercise(level: number, rng: Rng, index: number, n: 3 | 4, band?: GeneratorBand): Gen {
  // neighbouring levels deal different mixes (how many shells; whether a fish is among the rest), so one round never
  // deals the same cards twice: 0 one shell + two soft or spiny animals · 1 two shells + one · 2 one shell, a fish and a
  // soft one · 3 two shells, two soft or spiny · 4 two shells, a fish and one more
  const nShell = n === 4 ? 2 : level === 1 ? 2 : level === 0 || level === 2 ? 1 : rng.int(1, 2);
  const withFish = level === 2 || level === 4;
  const k = occurrence(level, index);
  // each item of the band starts further along the band's shuffles, so two sorts in one band differ
  const sh = bandOrder(band, level, "shell-sh", SHELLED);
  const soft = bandOrder(band, level, "shell-un", SOFT);
  const fish = bandOrder(band, level, "shell-fish", FISH);
  const pickFrom = (xs: CreatureId[], start: number, m: number) => Array.from({ length: m }, (_, j) => nth(xs, start + j));
  const rest = withFish ? [nth(fish, k), ...pickFrom(soft, k, n - nShell - 1)] : level === 1 ? [nth([...soft, ...fish], k)] : pickFrom(soft, k, n - nShell);
  const cards = rng.shuffle([...pickFrom(sh, k * 2, nShell), ...rest]);
  const items = lettered(cards, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  const targets: AnswerOption[] = [{ id: "shell", art: "bin~shell", text: "Shell", say: "rp.say.bin.shell" }, { id: "noshell", art: "bin~noshell", text: "No shell", say: "rp.say.bin.noshell" }];
  const pairs = Object.fromEntries(cards.map((c, i) => [`o${i + 1}`, CREATURES[c].shell ? "shell" : "noshell"]));
  return {
    ...base(rng, "shell", level),
    id: `rp-shell-${n}-l${level}n${index}`,
    skillId: SKILL.pool,
    objective: "Sort rock-pool animals by whether they have a shell",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "guide",
    params: { mode: mode("shell"), n, fc: guide(cards[0]!) },
    prompt: { line: "rp.prompt.shell", text: "Sort the animals: shell or no shell?" },
    a11yDescription: `${n} animal cards: ${cards.map(nameOf).join(", ")}. Two pages of the field guide: Shell, and No shell. Put each card on a page, then press Ready.`,
  };
}

/** legs · 3–4 animal cards → "Legs", "Arms" or "No legs or arms" (match, 3 bins). Legs are never counted. */
export function legsExercise(level: number, rng: Rng, index: number, n: 3 | 4, band?: GeneratorBand): Gen {
  const k = occurrence(level, index);
  const groups = [bandOrder(band, level, "legs-l", LEGGED), bandOrder(band, level, "legs-a", ARMED), bandOrder(band, level, "legs-n", LIMBLESS)] as const;
  const picks: CreatureId[] = [nth(groups[0], k), nth(groups[1], k), nth(groups[2], k)];
  if (n === 4) {
    const extra = rng.pick(groups);
    picks.push(rng.pick(extra.filter((c) => !picks.includes(c))));
  }
  const cards = rng.shuffle(picks);
  const items = lettered(cards, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  const targets: AnswerOption[] = [{ id: "legs", art: "bin~legs", text: "Legs", say: "rp.say.bin.legs" }, { id: "arms", art: "bin~arms", text: "Arms", say: "rp.say.bin.arms" }, { id: "none", art: "bin~none", text: "Neither", say: "rp.say.bin.none" }];
  const pairs = Object.fromEntries(cards.map((c, i) => [`o${i + 1}`, CREATURES[c].limbs!]));
  return {
    ...base(rng, "legs", level),
    id: `rp-legs-${n}-l${level}n${index}`,
    skillId: SKILL.pool,
    objective: "Sort rock-pool animals by how their bodies are built: legs, arms, or neither",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "guide",
    params: { mode: mode("legs"), n, fc: guide(cards[0]!) },
    prompt: { line: "rp.prompt.legs", text: "Sort them: legs, arms, or neither?" },
    a11yDescription: `${n} animal cards: ${cards.map(nameOf).join(", ")}. Three pages: Legs, Arms, and Neither (no legs or arms). Put each card on a page, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Is It a Fish?

/**
 * The fish and the named trap (sea star or jellyfish) of a pick-one fish item. Levels 1 and 2 use different pairs, and
 * the items of one band take different pairs, so a round never shows the same pick twice.
 */
const FISH_PAIRS: Record<number, readonly (readonly [CreatureId, CreatureId])[]> = {
  1: [["blenny", "star"], ["goby", "jelly"]],
  2: [["blenny", "jelly"], ["goby", "star"]],
};
const ALL_FISH_PAIRS = [...FISH_PAIRS[1]!, ...FISH_PAIRS[2]!];

/** fish1 · one fish and two animals that are not fish (always a sea star or a jellyfish among them) → which is a fish? */
export function fish1Exercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const [fish, trap] = nth(bandOrder(band, level, "fish1", FISH_PAIRS[level] ?? ALL_FISH_PAIRS), occurrence(level, index));
  // the third animal: levels 1–2 a crab or a prawn (legs), level 3 an anemone or the other trap; with the pairs above,
  // the levels one round visits never show the same three animals
  const others = NOT_FISH.filter((c) => c !== trap);
  const other = rng.pick(level === 3 ? others.filter((c) => c === "anemone" || FISH_TRAPS.includes(c)) : others.filter((c) => c === "crab" || c === "prawn"));
  const shown = rng.shuffle([fish, trap, other]);
  const options = lettered(shown, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  return {
    ...base(rng, "fish1", level),
    id: `rp-fish1-l${level}n${index}`,
    skillId: SKILL.pool,
    objective: "Tell fish from other sea animals by their features (fins, gills, a tail)",
    answer: { kind: "choice", correct: options[shown.indexOf(fish)]!.id, options },
    objectKind: "fish",
    params: { mode: mode("fish1"), fc: guide(fish) },
    prompt: { line: "rp.prompt.fish1", text: "Which one is a fish?" },
    a11yDescription: `Three sea animals: ${shown.map((c) => `a ${nameOf(c)}`).join(", ")}. Choose the one that is a fish.`,
  };
}

/** fishes · 5–6 animals, 1–2 of them fish (a sea star and a jellyfish always among the rest) → tap every fish, then Ready (set). */
export function fishesExercise(level: number, rng: Rng, index: number, n: 5 | 6): Gen {
  const nFish = n === 6 ? 2 : rng.int(1, 2);
  const fish = rng.shuffle([...FISH]).slice(0, nFish);
  const rest = [...FISH_TRAPS, ...rng.shuffle(NOT_FISH.filter((c) => !FISH_TRAPS.includes(c)))].slice(0, n - nFish);
  const shown = rng.shuffle([...fish, ...rest]);
  const options = lettered(shown, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  const correct = options.filter((_, i) => CREATURES[shown[i]!].fish).map((o) => o.id);
  return {
    ...base(rng, "fishes", level),
    id: `rp-fishes-${n}-l${level}n${index}`,
    skillId: SKILL.pool,
    objective: "Find every fish among sea animals by their features",
    answer: { kind: "set", correct, options },
    objectKind: "fish",
    params: { mode: mode("fishes"), n, fc: guide(fish[0]!) },
    prompt: { line: "rp.prompt.fishes", text: "Tap every fish. Then press Ready." },
    a11yDescription: `${n} sea animals in the pool: ${shown.map(nameOf).join(", ")}. Choose every fish, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Tide Clock

/** Stay-wet animals per level (pick-one form, levels 2–4): neighbouring levels never share an animal. */
const HIDE_BY_LEVEL: Record<number, readonly CreatureId[]> = { 2: ["crab", "limpet"], 3: ["blenny", "periwinkle"], 4: ["anemone", "mussel"] };

/** hide · the tide is out → how does this animal stay wet? (choice of 3 pictures: its way, a hot rock, the dry sand) */
export function hideExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const animal = nth(bandOrder(band, level, "hide", HIDE_BY_LEVEL[level] ?? HIDER_IDS), occurrence(level, index));
  const places = rng.shuffle<HidePlace>([HIDERS[animal]!, "sun", "sand"]);
  const options = lettered(places, (p) => ({ art: `hide~${animal}~${p}`, text: hideWord(animal, p), say: hideSay(animal, p) }));
  const closer = HIDERS[animal] === "close";
  return {
    ...base(rng, "hide", level),
    id: `rp-hide-${animal}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Explain how shore animals meet their need for water when the tide goes out",
    answer: { kind: "choice", correct: options[places.indexOf(HIDERS[animal]!)]!.id, options },
    objectKind: "tide",
    params: { mode: mode("hide"), an: HIDER_IDS.indexOf(animal), fc: guide(animal) },
    prompt: closer
      ? { line: "rp.prompt.hide.close", vars: { animal: nameOf(animal) }, text: `The tide is out. How does the ${nameOf(animal)} stay wet?` }
      : { line: "rp.prompt.hide", vars: { animal: nameOf(animal) }, text: `The tide is out. Where can the ${nameOf(animal)} stay wet?` },
    a11yDescription: `The tide is out and the sun is shining. Three pictures of a ${nameOf(animal)}: ${places.map((p) => hideWord(animal, p).toLowerCase()).join("; ")}. Choose how it stays wet.`,
  };
}

/** wet · match three animals to their own ways of staying wet (from level 5): every way is right for one animal only. */
export function wetExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const triples = WET_TRIPLES[level >= 7 ? 7 : 5];
  const animals = rng.shuffle([...nth(bandOrder(band, level, "wet", triples), occurrence(level, index))]);
  const items = lettered(animals, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  const ways = rng.shuffle(animals.map((c) => WAY_OF[c]!));
  const targets: AnswerOption[] = ways.map((w) => ({ id: w, art: `way~${w}`, text: hideWord(WAY_ANIMAL[w], HIDERS[WAY_ANIMAL[w]]!), say: hideSay(WAY_ANIMAL[w], HIDERS[WAY_ANIMAL[w]]!) }));
  const pairs = Object.fromEntries(animals.map((c, i) => [`o${i + 1}`, WAY_OF[c]!]));
  return {
    ...base(rng, "wet", level),
    id: `rp-wet-${animals.join("-")}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Match shore animals to the way each one keeps wet when the tide goes out",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "tide",
    params: { mode: mode("wet"), n: 3, fc: guide(animals[0]!) },
    prompt: { line: "rp.prompt.wet", text: "The tide is out! How does each animal stay wet?" },
    a11yDescription: `Three animal cards: ${animals.map(nameOf).join(", ")}. Three ways to stay wet: ${targets.map((t) => t.text!.toLowerCase()).join("; ")}. Put each animal on its way, then press Ready.`,
  };
}

/** The tide question per level: neighbouring levels ask different questions (5: next, 6: how often, 7: the pools). */
const TIDE_BY_LEVEL: Record<number, TideQ> = { 5: "next", 6: "often", 7: "cover" };

/** tide · what the tide does: comes back in; about twice a day (simplified); covers the pools again. */
export function tideExercise(level: number, rng: Rng, index: number): Gen {
  const q = TIDE_BY_LEVEL[level] ?? TIDE_QS[(index + rng.int(0, 2)) % 3]!;
  const ids = rng.shuffle([...TIDE_OPTIONS[q]]);
  const options: AnswerOption[] = ids.map((id) => ({ id, art: `tide~${id}`, text: TIDE_WORD[id]!, say: `rp.say.tide.${id}` }));
  const prompts: Record<TideQ, string> = {
    next: "The tide is out now. What will the sea do next?",
    often: "How often does the tide come in?",
    cover: "The tide is coming in. What happens to the rock pools?",
  };
  return {
    ...base(rng, "tide", level),
    id: `rp-tide-${q}-l${level}n${index}`,
    skillId: SKILL.tides,
    objective: "Describe the pattern of the tides on a rocky shore",
    answer: { kind: "choice", correct: TIDE_OPTIONS[q][0], options },
    objectKind: "tide",
    params: { mode: mode("tide"), q: TIDE_QS.indexOf(q), fc: guide("tide") },
    prompt: { line: `rp.prompt.tide.${q}`, text: prompts[q] },
    a11yDescription: `${prompts[q]} Three pictures: ${ids.map((id) => TIDE_WORD[id]!.toLowerCase()).join("; ")}.`,
  };
}

// ---------------------------------------------------------------- Pool Count

/** Animals in a pool: `counts[k]` of each kind (in drawing order); positions are spread by the board from the seed. */
export function poolKey(kinds: readonly CreatureId[], counts: readonly number[]): string {
  return `pool~${kinds.map((k, i) => `${k}.${counts[i]}`).join("~")}`;
}
export function parsePool(art: string | undefined): { kind: CreatureId; n: number }[] {
  return (art ?? "").split("~").slice(1).map((s) => {
    const [k = "periwinkle", n = "1"] = s.split(".");
    return { kind: k as CreatureId, n: Number(n) };
  });
}
/** Split `animals` into `k` positive counts (at least one kind repeated when animals > k). */
function split(animals: number, k: number, rng: Rng): number[] {
  const c = Array.from({ length: k }, () => 1);
  for (let left = animals - k; left > 0; left--) c[rng.int(0, k - 1)]! += 1;
  return c;
}
export const poolWords = (art: string | undefined): string =>
  parsePool(art).map(({ kind, n }) => `${n} ${n === 1 ? nameOf(kind) : plural(kind)}`).join(", ");
export const plural = (k: string): string => ({ periwinkle: "periwinkles", limpet: "limpets", anemone: "sea anemones", star: "sea stars", crab: "shore crabs", blenny: "blennies", prawn: "prawns", whelk: "dog whelks" })[k] ?? `${nameOf(k)}s`;

/** Each level's own first kinds for "how many kinds?" (no two levels share one). */
const KINDS_SIGNATURE: Record<number, readonly CreatureId[]> = { 3: ["periwinkle", "star"], 4: ["limpet"], 5: ["crab", "prawn"], 6: ["blenny"], 7: ["anemone", "whelk"] };

/** kinds · one pool, N animals of K kinds → how many different kinds? (number; choices include N, the "counted every animal" slip) */
export function kindsExercise(level: number, rng: Rng, index: number, spec: Level["kinds"], band?: GeneratorBand): Gen {
  const k = rng.int(spec.min, spec.max);
  const animals = rng.int(k + 2, Math.max(k + 2, spec.animals));
  // the pool's first kind is the level's own (levels never share one, and two pools in a band take different ones), so
  // a round never shows the same pool twice; the rest come from the band's shuffle; never a periwinkle with a dog whelk (L8)
  const sig = nth(bandOrder(band, level, "kinds-sig", KINDS_SIGNATURE[level] ?? POOL_KINDS), occurrence(level, index));
  const order = bandOrder(band, level, "kinds", POOL_KINDS.filter((c) => c !== sig));
  const kinds = [sig, ...rng.shuffle(pickKinds(order, k - 1, [sig]))];
  const counts = split(animals, k, rng);
  // four numbers: the kinds, the animals (counted every one), and two neighbours; their order is by size, so the right
  // one lands in every position across items (unit-tested)
  const pool = new Set<number>([k, animals]);
  const near = rng.shuffle([k - 2, k - 1, k + 1, animals - 1, animals + 1, k + 2].filter((x) => x >= 1 && x <= 10 && !pool.has(x)));
  for (const x of near) if (pool.size < 4) pool.add(x);
  const choices = [...pool].sort((a, b) => a - b);
  const art = poolKey(kinds, counts);
  const params: Record<string, number> = { mode: mode("kinds"), k, n: animals, fc: guide(rng.pick(kinds)) };
  kinds.forEach((kind, i) => {
    params[`k${i}`] = POOL_KINDS.indexOf(kind);
    params[`c${i}`] = counts[i]!;
  });
  return {
    ...base(rng, "kinds", level),
    id: `rp-kinds-${k}-${animals}-l${level}n${index}`,
    skillId: SKILL.kinds,
    objective: "Count how many different kinds of animals live in a pool (not how many animals)",
    answer: { kind: "number", value: k, choices },
    objectKind: "pool",
    params,
    prompt: { line: "rp.prompt.kinds", text: "How many different kinds of animals live in this pool?" },
    a11yDescription: `A rock pool with ${animals} animals: ${poolWords(art)}. Choose how many different kinds there are.`,
  };
}
/** The pool picture of a kinds item, rebuilt from its params (k0.., c0..). */
export function kindsArt(ex: Pick<Exercise, "params">): string {
  const k = ex.params?.k ?? 0;
  const kinds = Array.from({ length: k }, (_, i) => POOL_KINDS[ex.params?.[`k${i}`] ?? 0] ?? "periwinkle");
  return poolKey(kinds, Array.from({ length: k }, (_, i) => ex.params?.[`c${i}`] ?? 1));
}

/**
 * compare · two pools → which has more kinds? One pool always has MORE animals but FEWER kinds (the misconception "more
 * animals = more kinds"); from level 7 a third of items have the same number of kinds (then "The same" is right).
 */
export function compareExercise(level: number, rng: Rng, index: number, allowSame: boolean): Gen {
  const same = allowSame && rng.chance(1 / 3);
  const kRich = rng.int(3, 4);
  const kPoor = same ? kRich : rng.int(1, kRich - 1);
  const nRich = rng.int(kRich, kRich + 1);
  const nPoor = rng.int(Math.max(nRich + 2, kPoor + 2), Math.min(9, nRich + 4));
  const kinds = rng.shuffle([...POOL_KINDS]);
  const rich = pickKinds(kinds, kRich);
  const poor = pickKinds(rng.shuffle(kinds.slice(0, 6)), kPoor);
  const richArt = poolKey(rich, split(nRich, kRich, rng));
  const poorArt = poolKey(poor, split(nPoor, kPoor, rng));
  const richFirst = rng.chance(0.5);
  const arts = richFirst ? [richArt, poorArt] : [poorArt, richArt];
  const options: AnswerOption[] = [
    { id: "p1", art: arts[0], text: "Pool 1" },
    { id: "p2", art: arts[1], text: "Pool 2" },
    { id: SAME, text: "The same" },
  ];
  const correct = same ? SAME : richFirst ? "p1" : "p2";
  return {
    ...base(rng, "compare", level),
    id: `rp-compare-${same ? "same" : "more"}-l${level}n${index}`,
    skillId: SKILL.kinds,
    objective: "Compare two habitats by how many different kinds of living things they hold",
    answer: { kind: "choice", correct, options },
    objectKind: "pool",
    params: { mode: mode("compare"), rich: richFirst ? 0 : 1, same: same ? 1 : 0, fc: guide(rich[0]!) },
    prompt: { line: "rp.prompt.compare", text: "Which pool has more kinds of animals, or are they the same?" },
    a11yDescription: `Two rock pools. Pool 1: ${poolWords(arts[0])}. Pool 2: ${poolWords(arts[1])}. Choose the pool with more kinds of animals, or The same.`,
  };
}

// ---------------------------------------------------------------- Who Eats Whom

/** The hungry animal per level (levels 4–6): one each, so a round never asks about the same animal twice. */
const EATS_BY_LEVEL: Record<number, CreatureId> = { 4: "periwinkle", 5: "mussel", 6: "whelk" };

/** eats · "What does the X eat?" — its food, something that eats it (the reversed arrow), and one more. */
export function eatsExercise(level: number, rng: Rng, index: number): Gen {
  const eater = EATS_BY_LEVEL[level] ?? EATERS[(index + rng.int(0, EATERS.length - 1)) % EATERS.length]!;
  const e = EATS[eater]!;
  const shown = rng.shuffle<Living>([e.food, ...e.wrong]);
  const options = lettered(shown, (c) => ({ art: `animal~${c}`, text: nameOf(c), say: `rp.name.${c}` }));
  return {
    ...base(rng, "eats", level),
    id: `rp-eats-${eater}-l${level}n${index}`,
    skillId: SKILL.foodEater,
    objective: "Name what a shore animal eats, with the food first and the eater second",
    answer: { kind: "choice", correct: options[shown.indexOf(e.food)]!.id, options },
    objectKind: `animal-${eater}`,
    params: { mode: mode("eats"), an: EATERS.indexOf(eater), fc: guide(eater) },
    prompt: { line: "rp.prompt.eats", vars: { animal: nameOf(eater) }, text: `What does the ${nameOf(eater)} eat?` },
    a11yDescription: `A ${nameOf(eater)} is hungry. Three pictures: ${shown.map(aName).join(", ")}. Choose what the ${nameOf(eater)} eats.`,
  };
}

/** A permutation that is not already in order (so there is always something to do). */
function scrambled(n: number, rng: Rng): number[] {
  let p = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  for (let guard = 0; p.every((v, i) => v === i) && guard < 8; guard++) p = rng.shuffle(p);
  if (p.every((v, i) => v === i)) p = [...p.slice(1), p[0]!];
  return p;
}

/** chain · build a food chain, food first: arrows between the spaces point from the food to the eater (sequence). */
/** Chains per level: neighbouring levels never build the same chain (level 7's are the 4-link ones). */
const CHAINS_BY_LEVEL: Record<number, readonly string[]> = { 5: ["weed3", "whelk3"], 6: ["star3"], 7: ["weed4", "whelk4"] };

export function chainExercise(level: number, rng: Rng, index: number, allow4: boolean): Gen {
  const four = allow4;
  const id = rng.pick(CHAINS_BY_LEVEL[level] ?? CHAIN_IDS.filter((c) => (four ? c.endsWith("4") : c.endsWith("3"))));
  const links = CHAINS[id]!;
  const perm = scrambled(links.length, rng);
  const pieces: AnswerOption[] = perm.map((rank, i) => ({ id: `c${i + 1}`, art: `animal~${links[rank]}`, text: nameOf(links[rank]!), say: `rp.name.${links[rank]}` }));
  const order = links.map((_, rank) => pieces[perm.indexOf(rank)]!.id);
  return {
    ...base(rng, "chain", level),
    id: `rp-chain-${id}-l${level}n${index}`,
    skillId: SKILL.foodEater,
    objective: `Build a ${links.length}-link rock-pool food chain with arrows from food to eater`,
    answer: { kind: "sequence", order, pieces },
    objectKind: "chain",
    params: { mode: mode("chain"), ch: CHAIN_IDS.indexOf(id), n: links.length, fc: guide(links[links.length - 1]!) },
    prompt: { line: "rp.prompt.chain", text: "Build the food chain. Start with the food!" },
    a11yDescription: `${links.length} cards: ${pieces.map((p) => p.text).join(", ")}. ${links.length} spaces joined by arrows; each arrow points from the food to the eater. Put the cards in order, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Ranger's Promise (finale)

/** promise · 3–5 shore actions → "Do" or "Don't" (match, 2 bins). One safety card every time; one card per opposite pair. */
export function promiseExercise(level: number, rng: Rng, index: number, n: 3 | 4 | 5): Gen {
  const safety = rng.pick(SAFETY_PAIRS);
  const care = rng.shuffle([...CARE_PAIRS]).slice(0, n - 1);
  let picks = [safety, ...care].map((p) => p[rng.int(0, p.length - 1)]!);
  // at least one "do" and one "don't"
  if (picks.every((a) => ACTIONS[a]!.ok) || picks.every((a) => !ACTIONS[a]!.ok)) {
    const flip = rng.int(0, picks.length - 1);
    const group = [safety, ...care][flip]!;
    const want = !ACTIONS[picks[flip]!]!.ok;
    picks = picks.map((a, i) => (i === flip ? group.find((g) => ACTIONS[g]!.ok === want)! : a));
  }
  const cards = rng.shuffle(picks);
  const items = lettered(cards, (a) => ({ art: `act~${a}`, text: ACTIONS[a]!.text, say: `rp.say.act.${a}` }));
  const targets: AnswerOption[] = [{ id: "do", art: "bin~do", text: "Do", say: "rp.say.bin.do" }, { id: "dont", art: "bin~dont", text: "Don't", say: "rp.say.bin.dont" }];
  const pairs = Object.fromEntries(cards.map((a, i) => [`o${i + 1}`, ACTIONS[a]!.ok ? "do" : "dont"]));
  return {
    ...base(rng, "promise", level),
    id: `rp-promise-${n}-l${level}n${index}`,
    skillId: SKILL.care,
    objective: "Choose the kind and safe things to do at a rock pool",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "promise",
    closer: true,
    params: { mode: mode("promise"), n, fc: guide(ACT_PAGE[cards.find((a) => a.startsWith("jelly")) ?? cards.find((a) => ACT_PAGE[a]) ?? ""] ?? "hermit") },
    prompt: { line: "rp.prompt.promise", text: "The Ranger's Promise: is each one a Do or a Don't?" },
    a11yDescription: `${n} cards: ${cards.map((a) => ACTIONS[a]!.text).join("; ")}. Two boxes: Do, and Don't. Put each card in a box, then press Ready.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generateRockPoolRangers: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const p = RP_LEVELS[level]!;
  if (index % BAND === BAND - 1) return promiseExercise(level, rng, index, p.promise);
  const form = p.forms[(index % BAND) % p.forms.length]!;
  switch (form) {
    case "shell1":
      return shell1Exercise(level, rng, index, false, band);
    case "shell":
      return shellExercise(level, rng, index, p.shell, band);
    case "legs":
      return legsExercise(level, rng, index, p.legs, band);
    case "fish1":
      return fish1Exercise(level, rng, index, band);
    case "fishes":
      return fishesExercise(level, rng, index, p.fishes);
    case "hide":
      return hideExercise(level, rng, index, band);
    case "wet":
      return wetExercise(level, rng, index, band);
    case "tide":
      return tideExercise(level, rng, index);
    case "kinds":
      return kindsExercise(level, rng, index, p.kinds, band);
    case "compare":
      return compareExercise(level, rng, index, p.same);
    case "eats":
      return eatsExercise(level, rng, index);
    case "chain":
      return chainExercise(level, rng, index, p.chain4);
    case "promise":
      return promiseExercise(level, rng, index, p.promise);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "shell1";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[formOf(ex)];
/** The field-guide page an item fills when it is solved. */
export const pageOf = (ex: Pick<Exercise, "params">): string => GUIDE_IDS[ex.params?.fc ?? 0] ?? "periwinkle";
export const parseKey = (art: string | undefined): string[] => (art ?? "").split("~");
export const animalOf = (art: string | undefined): Living => (parseKey(art)[1] ?? "periwinkle") as Living;
export const tideQOf = (ex: Pick<Exercise, "params">): TideQ => TIDE_QS[ex.params?.q ?? 0] ?? "next";
export const hiderOf = (ex: Pick<Exercise, "params">): CreatureId => HIDER_IDS[ex.params?.an ?? 0] ?? "crab";
/** The animal on a card or picture (`animal~x`, `hide~x~place`). */
export const wayOf = (art: string | undefined): WayId => (parseKey(art)[1] ?? "weed") as WayId;
export const eaterOf = (ex: Pick<Exercise, "params">): CreatureId => EATERS[ex.params?.an ?? 0] ?? "periwinkle";
export const chainOf = (ex: Pick<Exercise, "params">): readonly Living[] => CHAINS[CHAIN_IDS[ex.params?.ch ?? 0] ?? "weed3"]!;
export function parseHide(art: string | undefined): { animal: CreatureId; place: HidePlace } {
  const [, a = "crab", p = "sun"] = parseKey(art);
  return { animal: a as CreatureId, place: p as HidePlace };
}
