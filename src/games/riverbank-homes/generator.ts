import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Ripple's Riverbank Homes — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * A big rain mixed up the riverbank; Ripple floats downstream on her raft helping each animal family get home.
 * Five inner games along one temperate riverbank, plus the Family Roll Call finale. Every exercise names its kind in
 * `params.mode`. Index 0–6 of a band rotate through the level's kinds (the newest first); index 7 is the finale
 * (`closer`). Levels unlock the games one by one and add at most three new ideas each. Rationale and the full level
 * table: docs/worlds/riverbank-homes.md.
 *
 *   Lv  new ideas                                  Home Sweet Home        Grown-Up            Snack Time        Day or Night          Gentle Explorer   Finale
 *   0   tutorial, home (2 homes), homes (2)        home 2 · homes 2       —                   —                 —                     —                 roll 2–3
 *   1   Who's My Grown-Up (look-alikes); 3 homes   home 3 · homes 2       grown 3             —                 —                     —                 roll 2–4
 *   2   Snack Time; homes with 3                   home 3 · homes 3       grown 3             snack 3           —                     —                 roll 2–4
 *   3   Day or Night (who's awake at night?);      home 3 · homes 3       + tadpole,          snack 3           awake (night) 3       —                 roll 3–5
 *       babies that change (tadpole, caterpillar)                         caterpillar
 *   4   Gentle Explorer; what plants need          homes 3                grown 3             snack · plant 3   awake (night) 3       kind 3            roll 3–5
 *   5   sort by sun / moon; babies → grown-ups     homes 3                families 2 + 1      snack · plant 3   awake · sort 3        kind 3            roll 3–6
 *   6   a spare home; sort 4; who's awake by day   homes 3 + 1 spare      grown · families    snack             awake (both) · sort 4 kind 3            roll 4–6
 *   7   families 3; plant with 4 things; roll to 7 homes 3 + 1 spare      families 3 + 1      snack · plant 4   awake · sort 4        kind 3            roll 4–7
 *   (families n + 1: one spare grown-up with no baby, the changer's look-alike trap; "+ 1 spare": a fourth home nobody
 *   in the item lives in. Both stop the last match being solved by elimination.)
 *
 * Nothing is timed. Accuracy (docs/worlds/riverbank-homes.md): one temperate riverbank; "this owl" (some owls hunt by
 * day); the fox is an omnivore shown with berries and beetles, and no prey is ever shown; no hurt or dead animals;
 * look, don't take (eggs stay in the nest). Animals whose other homes are also plausible never meet those homes in one
 * item (a duck also lives on a pond, a frog also hides under a log, honeybees also live in hollow trees; see ALSO_HOME).
 */
export const RH_AGES = [3, 5] as const;
export const SKILL = {
  homes: "nature.habitat.homes",
  young: "nature.life.young",
  needs: "nature.habitat.needs",
  daynight: "nature.diversity.daynight",
  care: "nature.conserve.care",
  count: "math.count.cardinality",
} as const;

export type Mode = "home" | "homes" | "grown" | "families" | "snack" | "plant" | "awake" | "sort" | "kind" | "roll";
export const MODES: readonly Mode[] = ["home", "homes", "grown", "families", "snack", "plant", "awake", "sort", "kind", "roll"];
export type InnerGame = "home-sweet-home" | "grown-up" | "snack-time" | "day-night" | "gentle-explorer" | "roll-call";
export const GAME_OF: Record<Mode, InnerGame> = {
  home: "home-sweet-home",
  homes: "home-sweet-home",
  grown: "grown-up",
  families: "grown-up",
  snack: "snack-time",
  plant: "snack-time",
  awake: "day-night",
  sort: "day-night",
  kind: "gentle-explorer",
  roll: "roll-call",
};

// ---------------------------------------------------------------- the riverbank (authored fact tables)

export type Animal =
  | "duck" | "duckling" | "frog" | "tadpole" | "rabbit" | "bunny" | "bee" | "owl" | "owlet" | "bat" | "fox" | "cub"
  | "beetle" | "butterfly" | "caterpillar" | "dragonfly" | "trout" | "hedgehog" | "kingfisher";
export const ANIMAL_IDS: readonly Animal[] = ["duck", "duckling", "frog", "tadpole", "rabbit", "bunny", "bee", "owl", "owlet", "bat", "fox", "cub", "beetle", "butterfly", "caterpillar", "dragonfly", "trout", "hedgehog", "kingfisher"];
/**
 * Spoken / accessible names. The grown owl is a barn owl; behaviour lines always say "this owl" (some owls hunt by day).
 * The bee is always a honeybee: honeybees live in a hive, but many wild bees nest in the ground or in old wood.
 */
export const ANIMAL_NAME: Record<Animal, string> = {
  duck: "duck", duckling: "duckling", frog: "frog", tadpole: "tadpole", rabbit: "rabbit", bunny: "baby rabbit", bee: "honeybee",
  owl: "barn owl", owlet: "owlet", bat: "bat", fox: "fox", cub: "fox cub", beetle: "beetle", butterfly: "butterfly",
  caterpillar: "caterpillar", dragonfly: "dragonfly", trout: "trout", hedgehog: "hedgehog", kingfisher: "kingfisher",
};

export type Home = "nest" | "burrow" | "pond" | "hive" | "treehole" | "log";
export const HOME_IDS: readonly Home[] = ["nest", "burrow", "pond", "hive", "treehole", "log"];
export const HOME_NAME: Record<Home, string> = { nest: "nest on the ground by the water", burrow: "burrow under the ground", pond: "pond", hive: "wooden hive box", treehole: "hole high in a tree", log: "old log" };
export type HomeAnimal = "duck" | "rabbit" | "frog" | "bee" | "owl" | "beetle";
export const HOME_ANIMALS: readonly HomeAnimal[] = ["duck", "rabbit", "frog", "bee", "owl", "beetle"];
/** Where each animal lives (the answer) — a duck's nest on the ground by the water, a rabbit's burrow, a frog's pond, a honeybee hive, this owl's tree hole, a beetle's log. */
export const HOME_OF: Record<HomeAnimal, Home> = { duck: "nest", rabbit: "burrow", frog: "pond", bee: "hive", owl: "treehole", beetle: "log" };
/**
 * Homes never shown beside an animal, because a grown-up could fairly argue for them: ducks swim and rest on ponds, and
 * wood ducks nest in tree holes; frogs shelter under logs; wild honeybee colonies also live in hollow trees, and the
 * picture of a bee could be one of the many wild bees that nest in the ground or in old wood; a hive is never shown
 * beside this owl (both are "homes made for living together high and dry" to a 4-year-old). Unit-tested: no item
 * offers one. The beetle's clue says "under a log or a stone" rather than "something to hide under", so a burrow
 * shown beside it doesn't fit the clue.
 */
export const ALSO_HOME: Record<HomeAnimal, readonly Home[]> = { duck: ["pond", "treehole"], rabbit: [], frog: ["log"], bee: ["treehole", "burrow", "log"], owl: ["hive"], beetle: [] };
/** Familiar animals for level 0 (the bee's hive and this owl's tree hole come at level 1). */
const HOME_EASY: readonly HomeAnimal[] = ["duck", "rabbit", "frog", "bee"];
/** The tutorial's animal: kept out of level 0's band so the first round never asks about it twice. */
export const TUTORIAL_ANIMAL: HomeAnimal = "frog";

export type Baby = "duckling" | "owlet" | "cub" | "bunny" | "tadpole" | "caterpillar";
export const BABIES: readonly Baby[] = ["duckling", "owlet", "cub", "bunny", "tadpole", "caterpillar"];
export const GROWN_OF: Record<Baby, Animal> = { duckling: "duck", owlet: "owl", cub: "fox", bunny: "rabbit", tadpole: "frog", caterpillar: "butterfly" };
/** Babies that look very different from their grown-ups ("all babies look like small grown-ups" is the misconception). */
export const CHANGERS: readonly Baby[] = ["tadpole", "caterpillar"];
const LOOKALIKES: readonly Baby[] = ["duckling", "owlet", "cub", "bunny"];
/** Grown-ups a baby could be mistaken for: a tadpole looks like a little fish; a caterpillar is a crawly bug like a beetle. */
export const LOOKS_LIKE: Partial<Record<Baby, Animal>> = { tadpole: "trout", caterpillar: "beetle" };
const GROWNUPS: readonly Animal[] = ["duck", "owl", "fox", "rabbit", "frog", "butterfly"];

export type Food = "grass" | "flower" | "fly" | "moth" | "beetle" | "berries" | "leaf";
export const FOOD_IDS: readonly Food[] = ["grass", "flower", "fly", "moth", "beetle", "berries", "leaf"];
export const FOOD_NAME: Record<Food, string> = { grass: "green grass", flower: "a flower", fly: "a fly", moth: "a moth", beetle: "a beetle", berries: "blackberries", leaf: "a leaf" };
export type Eater = "rabbit" | "bee" | "frog" | "bat" | "fox" | "caterpillar" | "butterfly";
export const EATERS: readonly Eater[] = ["rabbit", "bee", "frog", "bat", "fox", "caterpillar", "butterfly"];
/**
 * What each animal eats (authored; checked against common field guides). The fox is an omnivore: berries AND beetles
 * are both right, but one item never shows both (one right answer per item). Wrong foods are things this animal does
 * not eat: no insects for the rabbit or caterpillar, no plants for the frog or this (insect-eating) bat, nothing the
 * fox might also eat. No prey animals are shown anywhere (owls are left out of Snack Time).
 */
export const EATS: Record<Eater, { right: readonly Food[]; wrong: readonly Food[] }> = {
  rabbit: { right: ["grass"], wrong: ["fly", "beetle", "moth"] },
  bee: { right: ["flower"], wrong: ["grass", "beetle", "leaf", "fly"] },
  frog: { right: ["fly"], wrong: ["grass", "berries", "leaf", "flower"] },
  bat: { right: ["moth"], wrong: ["grass", "leaf"] },
  fox: { right: ["berries", "beetle"], wrong: ["flower", "leaf"] },
  caterpillar: { right: ["leaf"], wrong: ["fly", "moth", "beetle"] },
  butterfly: { right: ["flower"], wrong: ["grass", "fly", "beetle", "leaf"] },
};
const EATERS_EASY: readonly Eater[] = ["rabbit", "bee", "frog", "fox", "caterpillar"];

export type Need = "sun" | "water" | "cookie" | "ball";
export const NEED_IDS: readonly Need[] = ["sun", "water", "cookie", "ball"];
export const NEED_NAME: Record<Need, string> = { sun: "sunshine", water: "water", cookie: "a cookie", ball: "a ball" };
/** What a flower needs to grow, in this game: sunshine and water (a labelled simplification: plants also need air and soil). */
export const PLANT_NEEDS: readonly Need[] = ["sun", "water"];

export type Time = "day" | "night";
export type Waker = "bee" | "butterfly" | "dragonfly" | "kingfisher" | "owl" | "bat" | "hedgehog";
export const WAKERS: readonly Waker[] = ["bee", "butterfly", "dragonfly", "kingfisher", "owl", "bat", "hedgehog"];
/**
 * Awake in the sunshine or at night. Only clear-cut animals: no ducks, foxes, frogs or moths (many are active day and
 * night). The kingfisher hunts by sight in daylight; the (European) hedgehog sleeps by day and forages at night.
 */
export const AWAKE: Record<Waker, Time> = { bee: "day", butterfly: "day", dragonfly: "day", kingfisher: "day", owl: "night", bat: "night", hedgehog: "night" };
export const TIME_TARGETS: readonly AnswerOption[] = [
  { id: "day", text: "Awake in the day", art: "t~day" },
  { id: "night", text: "Awake at night", art: "t~night" },
];

export type Scene = "eggs" | "log" | "tadpoles" | "bee" | "litter";
export const SCENES: readonly Scene[] = ["eggs", "log", "tadpoles", "bee", "litter"];
/** Gentle Explorer: one kind choice and two that are not, per scene. Each option has its own spoken label (rh.kind.<scene>.<id>). */
export const KIND_OPTIONS: Record<Scene, { right: string; wrong: readonly [string, string] }> = {
  eggs: { right: "look", wrong: ["take", "touch"] },
  log: { right: "back", wrong: ["leave", "take"] },
  tadpoles: { right: "watch", wrong: ["jar", "splash"] },
  bee: { right: "watch", wrong: ["catch", "pick"] },
  litter: { right: "bin", wrong: ["river", "grass"] },
};
export const KIND_LABEL: Record<Scene, Record<string, string>> = {
  eggs: { look: "Look from far away", take: "Take an egg home", touch: "Touch the eggs" },
  log: { back: "Put the log back gently", leave: "Leave the beetles' home open", take: "Take the beetles home" },
  tadpoles: { watch: "Watch them swim", jar: "Take them home in a jar", splash: "Throw stones in the pond" },
  bee: { watch: "Watch from a step away", catch: "Try to catch the bee", pick: "Pick all the flowers" },
  litter: { bin: "Put it in the bin", river: "Throw it in the river", grass: "Leave it on the grass" },
};

export type Family = "duck" | "rabbit" | "fox" | "owl";
export const FAMILIES: readonly Family[] = ["duck", "rabbit", "fox", "owl"];
export const BABY_OF: Record<Family, Baby> = { duck: "duckling", rabbit: "bunny", fox: "cub", owl: "owlet" };
export const BABIES_WORD: Record<Family, string> = { duck: "ducklings", rabbit: "baby rabbits", fox: "fox cubs", owl: "owlets" };
/** Where each family is called home to: the nest, the burrow, the fox's den in the bank, this owl's tree hole. */
export const FAMILY_HOME: Record<Family, string> = { duck: "nest by the water", rabbit: "burrow", fox: "den in the riverbank", owl: "hole high in a tree" };

// ---------------------------------------------------------------- level table

interface Level {
  kinds: readonly Mode[];
  home: { n: 2 | 3; pool: readonly HomeAnimal[] };
  /** n animals; `spare`: one more home than animals (a home nobody here lives in), so the last animal can't be placed by elimination. */
  homes: { n: 2 | 3; spare: boolean };
  grown: { changers: boolean };
  families: { n: 2 | 3 };
  plant: { n: 3 | 4 };
  awake: { day: boolean };
  sort: { n: 3 | 4 };
  roll: { min: number; max: number };
}
const HOME3 = { n: 3, pool: HOME_ANIMALS } as const;
const BASE = { home: HOME3, homes: { n: 3, spare: false }, grown: { changers: true }, families: { n: 2 }, plant: { n: 3 }, awake: { day: false }, sort: { n: 3 } } as const;
export const RH_LEVELS: readonly Level[] = [
  // level 0: after the tutorial (one animal, two homes), one more single animal before the first match; the doubled
  // "homes" keeps each home animal once per band (three level-0 animals once the tutorial's frog is left out)
  { ...BASE, kinds: ["home", "homes", "homes"], home: { n: 2, pool: HOME_EASY }, homes: { n: 2, spare: false }, grown: { changers: false }, roll: { min: 2, max: 3 } },
  { ...BASE, kinds: ["grown", "home", "homes"], homes: { n: 2, spare: false }, grown: { changers: false }, roll: { min: 2, max: 4 } },
  { ...BASE, kinds: ["snack", "grown", "homes", "home"], grown: { changers: false }, roll: { min: 2, max: 4 } },
  { ...BASE, kinds: ["awake", "snack", "grown", "homes", "home"], roll: { min: 3, max: 5 } },
  { ...BASE, kinds: ["kind", "plant", "awake", "snack", "grown", "homes"], roll: { min: 3, max: 5 } },
  { ...BASE, kinds: ["sort", "families", "kind", "snack", "plant", "awake", "homes"], roll: { min: 3, max: 6 } },
  { ...BASE, kinds: ["homes", "sort", "awake", "kind", "grown", "snack", "families"], homes: { n: 3, spare: true }, sort: { n: 4 }, awake: { day: true }, roll: { min: 4, max: 6 } },
  { ...BASE, kinds: ["families", "plant", "kind", "sort", "homes", "snack", "awake"], homes: { n: 3, spare: true }, sort: { n: 4 }, awake: { day: true }, families: { n: 3 }, plant: { n: 4 }, roll: { min: 4, max: 7 } },
];
export const RH_MAX_LEVEL = RH_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Family Roll Call. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(RH_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng, mode: Mode) => ({ ages: RH_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), variety: mode });
const an = (s: string) => (/^[aeiou]/.test(s) ? "an" : "a");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- art keys (data only; art.tsx draws them)

export const animalArt = (a: Animal) => `a~${a}`;
export const homeArt = (h: Home) => `h~${h}`;
export const foodArt = (f: Food) => `f~${f}`;
export const needArt = (n: Need) => `n~${n}`;
export const kindArt = (s: Scene, id: string) => `k~${s}~${id}`;
const part = (art: string | undefined, i: number) => (art ?? "").split("~")[i] ?? "";
export const animalOf = (art: string | undefined): Animal => (ANIMAL_IDS.includes(part(art, 1) as Animal) ? (part(art, 1) as Animal) : "duck");
export const homeOf = (art: string | undefined): Home => (HOME_IDS.includes(part(art, 1) as Home) ? (part(art, 1) as Home) : "nest");
export const foodOf = (art: string | undefined): Food => (FOOD_IDS.includes(part(art, 1) as Food) ? (part(art, 1) as Food) : "grass");
export const needOf = (art: string | undefined): Need => (NEED_IDS.includes(part(art, 1) as Need) ? (part(art, 1) as Need) : "cookie");
export const kindOf = (art: string | undefined): { scene: Scene; id: string } => ({ scene: SCENES.includes(part(art, 1) as Scene) ? (part(art, 1) as Scene) : "eggs", id: part(art, 2) });

// ---------------------------------------------------------------- band plan (no subject twice in a round)

/**
 * The band's subjects, decided up front from `band.seed`, so one round never asks about the same animal (or scene)
 * twice in one kind: the k-th item of a kind takes the k-th subject of that kind's shuffled pool. Level 0 leaves out
 * the tutorial's frog. Pure and cached per (level, band seed).
 */
interface BandPlan { home: HomeAnimal[]; grown: Baby[]; snack: Eater[]; awake: Waker[]; kind: Scene[] }
const planCache = new Map<string, BandPlan>();
export function bandPlan(level: number, bandSeed: number): BandPlan {
  const key = `${level}:${bandSeed}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const p = RH_LEVELS[level]!;
  const rng = createRng(bandSeed ^ 0x2b7e);
  const homePool = level === 0 ? p.home.pool.filter((a) => a !== TUTORIAL_ANIMAL) : p.home.pool;
  // the level that brings the changers puts one first, so the new idea is met in the round
  const firstChanger = rng.pick(CHANGERS);
  const grown = p.grown.changers ? [firstChanger, ...rng.shuffle(BABIES.filter((b) => b !== firstChanger))] : rng.shuffle([...LOOKALIKES]);
  const plan: BandPlan = {
    home: rng.shuffle([...homePool]),
    grown,
    snack: rng.shuffle([...(level <= 2 ? EATERS_EASY : EATERS)]),
    awake: rng.shuffle([...WAKERS]),
    kind: rng.shuffle([...SCENES]),
  };
  if (planCache.size > 500) planCache.clear();
  planCache.set(key, plan);
  return plan;
}
/** How many items of this index's kind came before it in the band (the rotation is index-based). */
const occurrence = (level: number, index: number) => Math.floor((index % BAND) / RH_LEVELS[level]!.kinds.length);
const nth = <T,>(list: readonly T[], k: number, rng: Rng): T => list[k % list.length] ?? rng.pick(list);

// ---------------------------------------------------------------- Home Sweet Home: home (one animal, which home?)

export function homeExercise(level: number, rng: Rng, index: number, spec: Level["home"], band?: GeneratorBand, forced?: HomeAnimal): Gen {
  const animal = forced ?? (band ? nth(bandPlan(level, band.seed).home, occurrence(level, index), rng) : rng.pick(spec.pool));
  const right = HOME_OF[animal];
  const others = rng.shuffle(HOME_IDS.filter((h) => h !== right && !ALSO_HOME[animal].includes(h))).slice(0, spec.n - 1);
  // the tutorial is authored: the frog with the burrow and the pond
  const homes = forced ? (["burrow", "pond"] as Home[]) : rng.shuffle([right, ...others]);
  const options: AnswerOption[] = homes.map((h, i) => ({ id: `h${i + 1}`, art: homeArt(h) }));
  const correct = options[homes.indexOf(right)]!.id;
  const who = ANIMAL_NAME[animal];
  return {
    ...base(rng, "home"),
    id: forced ? "rh-home-tutorial" : `rh-home-${animal}-${spec.n}-l${level}n${index}`,
    skillId: SKILL.homes,
    objective: "Match an animal to the home that keeps it safe and meets its needs",
    answer: { kind: "choice", correct, options },
    objectKind: animal,
    params: { mode: MODES.indexOf("home"), an: ANIMAL_IDS.indexOf(animal), n: spec.n },
    prompt: { line: "rh.prompt.home", vars: { who }, text: `Where does the ${who} live?` },
    a11yDescription: `${cap(an(who))} ${who} got lost in the big rain. ${spec.n} homes on the riverbank: ${homes.map((h) => `the ${HOME_NAME[h]}`).join(", ")}. Choose the home where the ${who} lives.`,
  };
}

// ---------------------------------------------------------------- Home Sweet Home: homes (2–3 animals into their homes, + a spare home at levels 6–7)

/** Homes that may be shown beside these animals: not one of their other plausible homes. */
const fairHomes = (animals: readonly HomeAnimal[]) => HOME_IDS.filter((h) => animals.every((a) => !ALSO_HOME[a].includes(h)));
/**
 * Pick n home animals so that no animal's other plausible home is among the homes shown (and, with `spare`, there is
 * one more fair home to add). The pairs that can never meet (duck–frog, duck–owl, frog–beetle, honeybee with the rabbit,
 * owl or beetle) leave no fair set of four, so the hardest level shows three animals and four homes instead.
 */
export function homeSet(rng: Rng, n: number, pool: readonly HomeAnimal[] = HOME_ANIMALS, spare = false): HomeAnimal[] {
  for (let tries = 0; tries < 80; tries++) {
    const pick = rng.shuffle([...pool]).slice(0, n);
    const homes = pick.map((a) => HOME_OF[a]);
    const fair = fairHomes(pick);
    if (homes.every((h) => fair.includes(h)) && (!spare || fair.length > homes.length)) return pick;
  }
  return (["rabbit", "owl", "beetle"] as HomeAnimal[]).slice(0, n);
}
export function homesExercise(level: number, rng: Rng, index: number, spec: Level["homes"]): Gen {
  // level 0 leaves out the tutorial's frog, so the first round never asks about it twice
  const pool = level === 0 ? HOME_EASY.filter((a) => a !== TUTORIAL_ANIMAL) : HOME_ANIMALS;
  const animals = homeSet(rng, spec.n, pool, spec.spare);
  const used = animals.map((a) => HOME_OF[a]);
  const extra = spec.spare ? [rng.pick(fairHomes(animals).filter((h) => !used.includes(h)))] : [];
  const homes = rng.shuffle([...used, ...extra]);
  const items: AnswerOption[] = animals.map((a, i) => ({ id: `a${i + 1}`, art: animalArt(a) }));
  const targets: AnswerOption[] = homes.map((h) => ({ id: h, art: homeArt(h) }));
  const pairs = Object.fromEntries(animals.map((a, i) => [`a${i + 1}`, HOME_OF[a]]));
  return {
    ...base(rng, "homes"),
    id: `rh-homes-${spec.n}${spec.spare ? "s" : ""}-l${level}n${index}`,
    skillId: SKILL.homes,
    objective: "Bring each animal to the home that meets its needs",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "homes",
    params: { mode: MODES.indexOf("homes"), n: spec.n, spare: spec.spare ? 1 : 0 },
    prompt: { line: "rh.prompt.homes", text: "Help each animal get home!" },
    a11yDescription: `${spec.n} lost animals: ${animals.map((a) => `the ${ANIMAL_NAME[a]}`).join(", ")}. ${homes.length} homes: ${homes.map((h) => `the ${HOME_NAME[h]}`).join(", ")}. Put each animal in its home, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Who's My Grown-Up?: grown (one baby, which grown-up?)

export function grownExercise(level: number, rng: Rng, index: number, spec: Level["grown"], band?: GeneratorBand): Gen {
  const pool = spec.changers ? BABIES : LOOKALIKES;
  const baby = band ? nth(bandPlan(level, band.seed).grown, occurrence(level, index), rng) : rng.pick(pool);
  const right = GROWN_OF[baby];
  const look = LOOKS_LIKE[baby];
  const others = [...(look ? [look] : []), ...rng.shuffle(GROWNUPS.filter((g) => g !== right && g !== look))].slice(0, 2);
  const grownups = rng.shuffle([right, ...others]);
  const options: AnswerOption[] = grownups.map((g, i) => ({ id: `g${i + 1}`, art: animalArt(g) }));
  const correct = options[grownups.indexOf(right)]!.id;
  const babyName = ANIMAL_NAME[baby];
  return {
    ...base(rng, "grown"),
    id: `rh-grown-${baby}-l${level}n${index}`,
    skillId: SKILL.young,
    objective: CHANGERS.includes(baby) ? "Match a baby animal that changes as it grows to its grown-up" : "Match a baby animal to the grown-up it will become",
    answer: { kind: "choice", correct, options },
    objectKind: baby,
    params: { mode: MODES.indexOf("grown"), b: BABIES.indexOf(baby), ch: CHANGERS.includes(baby) ? 1 : 0 },
    prompt: { line: "rh.prompt.grown", vars: { baby: babyName }, text: `Who will this ${babyName} grow up to be?` },
    a11yDescription: `A ${babyName} is looking for its family. Three grown-up animals: ${grownups.map((g) => `${an(ANIMAL_NAME[g])} ${ANIMAL_NAME[g]}`).join(", ")}. Choose the grown-up this ${babyName} will become.`,
  };
}

// ---------------------------------------------------------------- Who's My Grown-Up?: families (babies → grown-ups)

export function familiesExercise(level: number, rng: Rng, index: number, spec: Level["families"]): Gen {
  // at least one baby that changes as it grows; the others are look-alikes (each grown-up once)
  // plus one spare grown-up with no baby: the changer's look-alike trap (trout for a tadpole, beetle for a caterpillar),
  // so the last baby can't be placed by elimination and the "it looks like a fish" idea can still be chosen
  const changer = rng.pick(CHANGERS);
  const babies = rng.shuffle([changer, ...rng.shuffle([...LOOKALIKES]).slice(0, spec.n - 1)]);
  const grownups = rng.shuffle([...babies.map((b) => GROWN_OF[b]), LOOKS_LIKE[changer]!]);
  const items: AnswerOption[] = babies.map((b, i) => ({ id: `b${i + 1}`, art: animalArt(b) }));
  const targets: AnswerOption[] = grownups.map((g) => ({ id: g, art: animalArt(g) }));
  const pairs = Object.fromEntries(babies.map((b, i) => [`b${i + 1}`, GROWN_OF[b]]));
  return {
    ...base(rng, "families"),
    id: `rh-families-${spec.n}-l${level}n${index}`,
    skillId: SKILL.young,
    objective: "Match baby animals, including ones that change as they grow, to their grown-ups",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "families",
    params: { mode: MODES.indexOf("families"), n: spec.n },
    prompt: { line: "rh.prompt.families", text: "Help each baby find its grown-up!" },
    a11yDescription: `${spec.n} babies: ${babies.map((b) => `${an(ANIMAL_NAME[b])} ${ANIMAL_NAME[b]}`).join(", ")}. ${grownups.length} grown-ups waiting: ${grownups.map((g) => `${an(ANIMAL_NAME[g])} ${ANIMAL_NAME[g]}`).join(", ")}. Bring each baby to its grown-up, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Snack Time: snack (what does it eat?)

export function snackExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const eater = band ? nth(bandPlan(level, band.seed).snack, occurrence(level, index), rng) : rng.pick(EATERS);
  const e = EATS[eater];
  const right = rng.pick(e.right);
  const foods = rng.shuffle([right, ...rng.shuffle([...e.wrong]).slice(0, 2)]);
  const options: AnswerOption[] = foods.map((f, i) => ({ id: `f${i + 1}`, art: foodArt(f) }));
  const correct = options[foods.indexOf(right)]!.id;
  const who = ANIMAL_NAME[eater];
  return {
    ...base(rng, "snack"),
    id: `rh-snack-${eater}-${right}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Choose the food an animal needs to eat",
    answer: { kind: "choice", correct, options },
    objectKind: eater,
    params: { mode: MODES.indexOf("snack"), an: ANIMAL_IDS.indexOf(eater) },
    prompt: { line: "rh.prompt.snack", vars: { who }, text: `What does the ${who} eat?` },
    a11yDescription: `The ${who} is hungry after the big rain. Three snacks: ${foods.map((f) => FOOD_NAME[f]).join(", ")}. Choose what the ${who} eats.`,
  };
}

// ---------------------------------------------------------------- Snack Time: plant (tap everything a flower needs)

export function plantExercise(level: number, rng: Rng, index: number, spec: Level["plant"]): Gen {
  const needs = rng.shuffle(spec.n === 4 ? [...NEED_IDS] : ["sun", "water", "cookie"] as Need[]);
  const options: AnswerOption[] = needs.map((n, i) => ({ id: `n${i + 1}`, art: needArt(n) }));
  const correct = options.filter((o) => PLANT_NEEDS.includes(needOf(o.art))).map((o) => o.id);
  return {
    ...base(rng, "plant"),
    id: `rh-plant-${spec.n}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Choose the things a plant needs to grow",
    answer: { kind: "set", correct, options },
    objectKind: "flower",
    params: { mode: MODES.indexOf("plant"), n: spec.n },
    prompt: { line: "rh.prompt.plant", text: "What does a flower need to grow?" },
    a11yDescription: `A little flower droops on the riverbank. ${spec.n} things: ${needs.map((n) => NEED_NAME[n]).join(", ")}. Choose every thing the flower needs to grow, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Day or Night: awake (who is awake at night / by day?)

export function awakeExercise(level: number, rng: Rng, index: number, spec: Level["awake"], band?: GeneratorBand): Gen {
  // the day question only from level 6, alternating with the night question from a random start
  const q: Time = spec.day && (index + rng.int(0, 1)) % 2 === 1 ? "day" : "night";
  const order = band ? bandPlan(level, band.seed).awake : rng.shuffle([...WAKERS]);
  const matching = order.filter((w) => AWAKE[w] === q);
  const target = nth(matching, occurrence(level, index), rng);
  const others = rng.shuffle(WAKERS.filter((w) => AWAKE[w] !== q)).slice(0, 2);
  const picks = rng.shuffle([target, ...others]);
  const options: AnswerOption[] = picks.map((w, i) => ({ id: `w${i + 1}`, art: animalArt(w) }));
  const correct = options[picks.indexOf(target)]!.id;
  return {
    ...base(rng, "awake"),
    id: `rh-awake-${q}-${target}-l${level}n${index}`,
    skillId: SKILL.daynight,
    objective: q === "night" ? "Tell which animal is awake at night and which are awake in the day" : "Tell which animal is awake in the day and which are awake at night",
    answer: { kind: "choice", correct, options },
    objectKind: q === "night" ? "moon" : "sun",
    params: { mode: MODES.indexOf("awake"), q: q === "night" ? 0 : 1 },
    prompt: q === "night" ? { line: "rh.prompt.awake.night", text: "Who is awake at night?" } : { line: "rh.prompt.awake.day", text: "Who is awake in the sunshine?" },
    a11yDescription: `${q === "night" ? "The moon is up over the river." : "The sun is shining on the river."} Three animals: ${picks.map((w) => `${an(ANIMAL_NAME[w])} ${ANIMAL_NAME[w]}`).join(", ")}. Choose the one that is awake ${q === "night" ? "at night" : "in the day"}.`,
  };
}

// ---------------------------------------------------------------- Day or Night: sort (by the sun or by the moon)

export function sortExercise(level: number, rng: Rng, index: number, spec: Level["sort"]): Gen {
  const day = WAKERS.filter((w) => AWAKE[w] === "day");
  const night = WAKERS.filter((w) => AWAKE[w] === "night");
  const nNight = spec.n === 3 ? rng.int(1, 2) : 2;
  const chosen = rng.shuffle([...rng.shuffle(night).slice(0, nNight), ...rng.shuffle(day).slice(0, spec.n - nNight)]);
  const items: AnswerOption[] = chosen.map((w, i) => ({ id: `w${i + 1}`, art: animalArt(w) }));
  const pairs = Object.fromEntries(chosen.map((w, i) => [`w${i + 1}`, AWAKE[w]]));
  return {
    ...base(rng, "sort"),
    id: `rh-sort-${spec.n}-l${level}n${index}`,
    skillId: SKILL.daynight,
    objective: "Sort animals by whether they are awake in the day or at night",
    answer: { kind: "match", pairs, items, targets: [...TIME_TARGETS] },
    objectKind: "daynight",
    params: { mode: MODES.indexOf("sort"), n: spec.n },
    prompt: { line: "rh.prompt.sort", text: "Who is awake in the day, and who is awake at night?" },
    a11yDescription: `${spec.n} animals: ${chosen.map((w) => `${an(ANIMAL_NAME[w])} ${ANIMAL_NAME[w]}`).join(", ")}. Two places: the sunny day side and the moonlit night side. Put each animal where it is awake, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Gentle Explorer: kind (tap a picture to hear it, then Ready)

export function kindExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const scene = band ? nth(bandPlan(level, band.seed).kind, occurrence(level, index), rng) : rng.pick(SCENES);
  const k = KIND_OPTIONS[scene];
  const ids = rng.shuffle([k.right, ...k.wrong]);
  const options: AnswerOption[] = ids.map((id) => ({ id, art: kindArt(scene, id), text: KIND_LABEL[scene][id], say: `rh.kind.${scene}.${id}` }));
  return {
    ...base(rng, "kind"),
    id: `rh-kind-${scene}-${ids.indexOf(k.right)}-l${level}n${index}`,
    skillId: SKILL.care,
    objective: "Choose the gentle way to explore nature: look, don't take, and put things back",
    answer: { kind: "choice", correct: k.right, options },
    objectKind: scene,
    params: { mode: MODES.indexOf("kind"), s: SCENES.indexOf(scene) },
    prompt: { line: `rh.prompt.kind.${scene}`, text: KIND_PROMPT[scene] },
    a11yDescription: `${KIND_PROMPT[scene]} Three pictures: ${ids.map((id) => KIND_LABEL[scene][id]!.toLowerCase()).join("; ")}. Tap a picture to hear it, then press Ready.`,
  };
}
export const KIND_PROMPT: Record<Scene, string> = {
  eggs: "We found eggs in a nest! What's the kind thing to do?",
  log: "We lifted a log to peek at the beetles. What now?",
  tadpoles: "Look, tadpoles in the pond! What's the kind thing to do?",
  bee: "A honeybee is visiting the flowers. What's the kind thing to do?",
  litter: "Ripple has a snack wrapper. Where should it go?",
};

// ---------------------------------------------------------------- Family Roll Call (finale): count the babies home

export function rollExercise(level: number, rng: Rng, index: number, spec: Level["roll"]): Gen {
  const family = rng.pick(FAMILIES);
  const n = rng.int(spec.min, spec.max);
  // three numbers in a row that include n; where n sits among them varies (the buttons keep counting order)
  const start = Math.max(1, n - rng.int(0, 2));
  const choices = [start, start + 1, start + 2];
  const babies = BABIES_WORD[family];
  return {
    ...base(rng, "roll"),
    id: `rh-roll-${family}-${n}-${start}-l${level}n${index}`,
    skillId: SKILL.count,
    objective: "Count a group by touching each one once and say how many: the last number counted",
    answer: { kind: "number", value: n, choices },
    objectKind: family,
    closer: true,
    params: { mode: MODES.indexOf("roll"), fam: FAMILIES.indexOf(family), n },
    prompt: { line: "rh.prompt.roll", vars: { babies }, text: `Roll call! How many ${babies} are home?` },
    a11yDescription: `Family roll call at the ${FAMILY_HOME[family]}. The grown-up ${ANIMAL_NAME[family]} waits with ${n === 1 ? "a baby" : "the babies"}. Tap each baby to count, then choose how many: ${choices.join(", ")}.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generateRiverbankHomes: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const p = RH_LEVELS[level]!;
  if (index % BAND === BAND - 1) return rollExercise(level, rng, index, p.roll);
  const mode = p.kinds[(index % BAND) % p.kinds.length]!;
  switch (mode) {
    case "home":
      return homeExercise(level, rng, index, p.home, band);
    case "homes":
      return homesExercise(level, rng, index, p.homes);
    case "grown":
      return grownExercise(level, rng, index, p.grown, band);
    case "families":
      return familiesExercise(level, rng, index, p.families);
    case "snack":
      return snackExercise(level, rng, index, band);
    case "plant":
      return plantExercise(level, rng, index, p.plant);
    case "awake":
      return awakeExercise(level, rng, index, p.awake, band);
    case "sort":
      return sortExercise(level, rng, index, p.sort);
    case "kind":
      return kindExercise(level, rng, index, band);
    case "roll":
      return rollExercise(level, rng, index, p.roll);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "home";
export const subjectAnimal = (ex: Pick<Exercise, "params">): Animal => ANIMAL_IDS[ex.params?.an ?? 0] ?? "duck";
export const babyOf = (ex: Pick<Exercise, "params">): Baby => BABIES[ex.params?.b ?? 0] ?? "duckling";
export const awakeQ = (ex: Pick<Exercise, "params">): Time => ((ex.params?.q ?? 0) === 1 ? "day" : "night");
export const sceneOf = (ex: Pick<Exercise, "params">): Scene => SCENES[ex.params?.s ?? 0] ?? "eggs";
export const familyOf = (ex: Pick<Exercise, "params">): Family => FAMILIES[ex.params?.fam ?? 0] ?? "duck";
export const isChanger = (ex: Pick<Exercise, "params">): boolean => (ex.params?.ch ?? 0) === 1;
