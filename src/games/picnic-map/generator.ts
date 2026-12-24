import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Yonder's Picnic Map — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * A gust of wind blew Bobbo's picnic things all over Puddle Park (a fictional park). Yonder helps from the ground and
 * Zephy flies overhead: from up high she sees the tops of things. Five inner games and the Picnic Map finale; every
 * exercise names its kind in `params.mode`. Index 0–6 of a band rotate through the level's kinds (the newest first);
 * index 7 is the finale (`closer`). Levels unlock the games one by one and add at most three new ideas each.
 * Rationale and the full level table: docs/worlds/picnic-map.md.
 *
 *   Lv  new ideas                                   Where's the Basket?       Bird's-Eye     Picture Path   Land/Water/Sky     Weather       Finale (map)
 *   0   tutorial; put 2 (on, under); which 2         put 2 · which 2          —              —              —                  —             2 things + 1 spare, ground view first
 *   1   Bird's-Eye (one thing); next to (3 spots)    put 3 · which 3          view 3         —              —                  —             2 + 1, ground view first
 *   2   Land, Water, Sky (one thing)                 put 3 · which 3          view 3         —              go 3               —             2 + 1, ground view first
 *   3   Picture Path (2 stops); behind / in front    put 3 · which (+ depth)  view 3         path 2         go 3               —             3 + 1, sky view first
 *   4   Weather Wardrobe (one); Bird's-Eye match     which                    views 2 + 1    path 2         go 3               dress 3       3 + 1
 *   5   wardrobe (tap all); sort 4; path 3 stops     which                    view 3         path 3         go · sort 4        dress · ward  3 + 1
 *   6   every place (duck, penguin, frog); a stop    which                    views 2 + 1    path 3 + 1     sort · places      + wind        3 + 1
 *       off the path; cold and windy
 *   7   Bird's-Eye match of 3                        put 3                    views 3 + 1    path 3 + 1     sort · places      dress · ward  3 + 1
 *   ("+ 1": one spare target nobody in the item belongs to, so the last match is never solved by elimination;
 *   path "+ 1": one landmark on the map that the footprints don't pass.)
 *
 * A round never asks the same question twice: each level draws from its own third of each question bank (bandPlan).
 * Nothing is timed. Positions never use left or right: landmarks and position words only (on, under, next to, behind,
 * in front of). Accuracy notes (docs/worlds/picnic-map.md): "where it goes" means where it travels (a simplification:
 * planes also roll along runways); multi-place animals (duck, penguin, frog) are asked as "tap every place", never as a
 * single pick; weather clothes come from one table where nothing is both right and wrong for a weather.
 */
export const PM_AGES = [3, 5] as const;
export const SKILL = {
  position: "geo.map.position",
  view: "geo.map.view",
  route: "geo.map.route",
  landWater: "geo.world.land-water",
  weather: "geo.place.weather",
} as const;

export type Mode = "put" | "which" | "view" | "views" | "path" | "go" | "sort" | "places" | "dress" | "wardrobe" | "map";
export const MODES: readonly Mode[] = ["put", "which", "view", "views", "path", "go", "sort", "places", "dress", "wardrobe", "map"];
export type InnerGame = "basket" | "birds-eye" | "picture-path" | "land-water-sky" | "weather-wardrobe" | "picnic-map";
export const GAME_OF: Record<Mode, InnerGame> = {
  put: "basket",
  which: "basket",
  view: "birds-eye",
  views: "birds-eye",
  path: "picture-path",
  go: "land-water-sky",
  sort: "land-water-sky",
  places: "land-water-sky",
  dress: "weather-wardrobe",
  wardrobe: "weather-wardrobe",
  map: "picnic-map",
};
export const GAME_TITLE: Record<InnerGame, string> = {
  basket: "Where's the Basket?",
  "birds-eye": "Bird's-Eye Match",
  "picture-path": "Picture Path",
  "land-water-sky": "Land, Water, Sky",
  "weather-wardrobe": "Weather Wardrobe",
  "picnic-map": "Picnic Map",
};

// ---------------------------------------------------------------- Where's the Basket? (authored tables)

export type Pos = "on" | "under" | "next" | "behind" | "front";
export const POS_IDS: readonly Pos[] = ["on", "under", "next", "behind", "front"];
export const POS_WORD: Record<Pos, string> = { on: "on", under: "under", next: "next to", behind: "behind", front: "in front of" };
/** Things you can stand something on or put something under (side view, flat top) and things you can hide behind. */
export type Spot = "table" | "bench" | "tree" | "bush";
export const SPOT_IDS: readonly Spot[] = ["table", "bench", "tree", "bush"];
export const SPOT_NAME: Record<Spot, string> = { table: "table", bench: "bench", tree: "tree", bush: "bush" };
/**
 * Which position words each spot is asked with. "Under the tree" is never asked (under the branches is also next to the
 * trunk), nor "on the bush"; behind and in front of only with the tree and the bush, where one thing can hide another.
 */
export const SPOT_POS: Record<Spot, readonly Pos[]> = { table: ["on", "under", "next"], bench: ["on", "under", "next"], tree: ["behind", "front", "next"], bush: ["behind", "front", "next"] };
export const FLAT_SPOTS: readonly Spot[] = ["table", "bench"];
export const DEPTH_SPOTS: readonly Spot[] = ["tree", "bush"];
export type PosThing = "basket" | "ball" | "teddy";
export const POS_THINGS: readonly PosThing[] = ["basket", "ball", "teddy"];

// ---------------------------------------------------------------- Bird's-Eye Match and the maps

/** Park landmarks drawn twice: from the ground (side view, Yonder's view) and from up high (top view, Zephy's view). */
export type Landmark = "tree" | "pond" | "slide" | "table" | "sandpit" | "bridge";
export const LANDMARKS: readonly Landmark[] = ["tree", "pond", "slide", "table", "sandpit", "bridge"];
export const LM_NAME: Record<Landmark, string> = { tree: "tree", pond: "pond", slide: "slide", table: "picnic table", sandpit: "sandbox", bridge: "bridge" };
/**
 * Pairs never shown together: from up high the picnic table and the bridge are both brown planks, so a parent could
 * argue either way at a glance. Unit-tested on every Bird's-Eye item and every map.
 */
export const CONFUSABLE: readonly (readonly [Landmark, Landmark])[] = [["table", "bridge"]];
const clash = (a: Landmark, b: Landmark) => CONFUSABLE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const fits = (set: readonly Landmark[], lm: Landmark) => set.every((s) => s !== lm && !clash(s, lm));
/** Landmarks on the Picnic Map (the bridge needs a stream, so it stays on the paths). */
export const MAP_LANDMARKS: readonly Landmark[] = ["tree", "pond", "slide", "sandpit", "table"];
export type MapThing = "ball" | "kite" | "teddy" | "cup";
export const MAP_THINGS: readonly MapThing[] = ["ball", "kite", "teddy", "cup"];
export type View = "ground" | "sky";

/**
 * Picture Path maps (Zephy's view of one corner of the park). Coordinates in % of the map. Each layout has a start
 * (Bobbo), three stops along the footprints, the end (the lost thing) and one place off the path for a landmark the
 * footprints don't pass. The path is drawn through the stops in order. Mirrored layouts are fine: the game never says
 * left or right.
 */
export interface PathLayout {
  start: [number, number];
  stops: readonly [number, number][];
  end: [number, number];
  off: [number, number];
}
export const PATH_LAYOUTS: readonly PathLayout[] = [
  { start: [12, 82], stops: [[30, 52], [58, 72], [74, 40]], end: [88, 14], off: [24, 18] },
  { start: [12, 18], stops: [[34, 34], [26, 70], [60, 64]], end: [88, 84], off: [70, 20] },
  { start: [50, 88], stops: [[24, 64], [44, 36], [74, 52]], end: [84, 14], off: [80, 82] },
  { start: [10, 50], stops: [[32, 22], [56, 46], [40, 78]], end: [86, 74], off: [78, 22] },
];
export type PathThing = "kite" | "ball" | "teddy" | "cup";
export const PATH_THINGS: readonly PathThing[] = ["kite", "ball", "teddy", "cup"];

// ---------------------------------------------------------------- Land, Water, Sky

export type Place = "land" | "water" | "sky";
export const PLACES: readonly Place[] = ["land", "water", "sky"];
export const PLACE_NAME: Record<Place, string> = { land: "land", water: "water", sky: "sky" };
export type Goer = "car" | "bus" | "train" | "bike" | "boat" | "sailboat" | "plane" | "balloon" | "kite" | "fish" | "duck" | "penguin" | "frog";
export const GOERS: readonly Goer[] = ["car", "bus", "train", "bike", "boat", "sailboat", "plane", "balloon", "kite", "fish", "duck", "penguin", "frog"];
export const GOER_NAME: Record<Goer, string> = {
  car: "car", bus: "bus", train: "train", bike: "bike", boat: "boat", sailboat: "sailboat", plane: "plane", balloon: "hot-air balloon",
  kite: "kite", fish: "fish", duck: "duck", penguin: "penguin", frog: "frog",
};
/**
 * Where each one travels (authored). One-place things only in the single question and the sort; the animals that go
 * to several places only in "tap every place" (a duck walks, swims and flies; a penguin has wings but can't fly; a frog
 * hops and swims). Simplification, labelled in the docs: a plane also rolls along a runway, a balloon lands in a field.
 */
export const GOES: Record<Goer, readonly Place[]> = {
  car: ["land"], bus: ["land"], train: ["land"], bike: ["land"],
  boat: ["water"], sailboat: ["water"],
  plane: ["sky"], balloon: ["sky"], kite: ["sky"],
  fish: ["water"],
  duck: ["land", "water", "sky"], penguin: ["land", "water"], frog: ["land", "water"],
};
export const ONE_PLACE: readonly Goer[] = ["car", "bus", "train", "bike", "boat", "sailboat", "plane", "balloon", "kite", "fish"];
/** "Tap every place": the three multi-place animals, plus a fish and a car so the answer isn't always "more than one". */
export const PLACES_GOERS: readonly Goer[] = ["duck", "penguin", "frog", "fish", "car"];
export const WINGED: readonly Goer[] = ["duck", "penguin"];

// ---------------------------------------------------------------- Weather Wardrobe

export type Weather = "sun" | "rain" | "snow" | "wind";
export const WEATHERS: readonly Weather[] = ["sun", "rain", "snow", "wind"];
export const WEATHER_NAME: Record<Weather, string> = { sun: "hot and sunny", rain: "rainy", snow: "snowy", wind: "cold and windy" };
export type Clothes = "sunhat" | "sunglasses" | "raincoat" | "umbrella" | "wellies" | "woollyhat" | "mittens" | "scarf" | "snowboots" | "jacket" | "sandals" | "shorts";
export const CLOTHES: readonly Clothes[] = ["sunhat", "sunglasses", "raincoat", "umbrella", "wellies", "woollyhat", "mittens", "scarf", "snowboots", "jacket", "sandals", "shorts"];
export const CLOTHES_NAME: Record<Clothes, string> = {
  sunhat: "a sun hat", sunglasses: "sunglasses", raincoat: "a raincoat", umbrella: "an umbrella", wellies: "rain boots", woollyhat: "a winter hat",
  mittens: "mittens", scarf: "a scarf", snowboots: "snow boots", jacket: "a zip-up jacket", sandals: "sandals", shorts: "shorts",
};
/**
 * What helps in each weather, and what clearly doesn't. Anything in neither list is never shown with that weather
 * (a jacket in the rain, sunglasses in the snow, an umbrella in the wind): only unarguable choices. Unit-tested: no
 * item is both right and wrong for one weather.
 */
export const WEAR: Record<Weather, { right: readonly Clothes[]; wrong: readonly Clothes[] }> = {
  sun: { right: ["sunhat", "sunglasses"], wrong: ["mittens", "woollyhat", "scarf", "snowboots"] },
  rain: { right: ["raincoat", "umbrella", "wellies"], wrong: ["sunglasses", "sandals", "shorts"] },
  snow: { right: ["woollyhat", "mittens", "scarf", "snowboots"], wrong: ["sandals", "sunhat", "shorts"] },
  wind: { right: ["jacket", "scarf"], wrong: ["sandals", "shorts", "sunhat"] },
};

// ---------------------------------------------------------------- picnic blanket (progress)

export type PicnicThing = "basket" | "apple" | "sandwich" | "cup" | "ball" | "kite" | "teddy" | "cake";
export const BLANKET_THINGS: readonly PicnicThing[] = ["basket", "apple", "sandwich", "cup", "ball", "kite", "teddy", "cake"];
export const PICNIC_NAME: Record<PicnicThing, string> = { basket: "basket", apple: "apple", sandwich: "sandwich", cup: "cup", ball: "ball", kite: "kite", teddy: "teddy", cake: "cake" };

// ---------------------------------------------------------------- level table

interface Level {
  kinds: readonly Mode[];
  put: { n: 2 | 3 };
  which: { n: 2 | 3; depth: boolean };
  views: { n: 2 | 3 };
  path: { stops: 2 | 3; off: boolean };
  weathers: readonly Weather[];
  map: { n: 2 | 3; start: View };
}
const W3: readonly Weather[] = ["sun", "rain", "snow"];
const BASE = { put: { n: 3 }, which: { n: 3, depth: true }, views: { n: 2 }, path: { stops: 3, off: false }, weathers: W3, map: { n: 3, start: "sky" } } as const;
export const PM_LEVELS: readonly Level[] = [
  // level 0: the tutorial (put the basket on the table: two spots), then one more put before the first picture pick
  { ...BASE, kinds: ["put", "which", "which"], put: { n: 2 }, which: { n: 2, depth: false }, map: { n: 2, start: "ground" } },
  { ...BASE, kinds: ["view", "put", "which", "put"], which: { n: 3, depth: false }, map: { n: 2, start: "ground" } },
  // the map still starts from the ground at level 2, where a fast level-0 round can end (two step-ups)
  { ...BASE, kinds: ["go", "view", "which", "put"], which: { n: 3, depth: false }, map: { n: 2, start: "ground" } },
  { ...BASE, kinds: ["path", "which", "go", "view", "put"], path: { stops: 2, off: false } },
  { ...BASE, kinds: ["dress", "views", "path", "go", "which"], path: { stops: 2, off: false } },
  { ...BASE, kinds: ["wardrobe", "sort", "path", "dress", "view", "which", "go"] },
  { ...BASE, kinds: ["places", "path", "views", "wardrobe", "which", "sort", "dress"], path: { stops: 3, off: true }, weathers: WEATHERS },
  { ...BASE, kinds: ["views", "places", "path", "wardrobe", "put", "sort", "dress"], views: { n: 3 }, path: { stops: 3, off: true }, weathers: WEATHERS },
];
export const PM_MAX_LEVEL = PM_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Picnic Map. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(PM_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng, mode: Mode) => ({ ages: PM_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), variety: mode });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const an = (s: string) => (/^[aeiou]/.test(s) ? "an" : "a");

// ---------------------------------------------------------------- art keys (data only; art.tsx draws them)

/** Position picture: spot + where the thing is. */
export const posArt = (spot: Spot, pos: Pos, thing: PosThing) => `s~${spot}~${pos}~${thing}`;
export const lmArt = (lm: Landmark, view: View | "card" = "card") => `l~${lm}~${view}`;
export const goArt = (g: Goer) => `g~${g}`;
export const placeArt = (p: Place) => `p~${p}`;
export const clothesArt = (c: Clothes) => `c~${c}`;
export const thingArt = (t: PicnicThing) => `t~${t}`;
const part = (art: string | undefined, i: number) => (art ?? "").split("~")[i] ?? "";
export const posOf = (art: string | undefined): { spot: Spot; pos: Pos; thing: PosThing } => ({
  spot: SPOT_IDS.includes(part(art, 1) as Spot) ? (part(art, 1) as Spot) : "table",
  pos: POS_IDS.includes(part(art, 2) as Pos) ? (part(art, 2) as Pos) : "on",
  thing: POS_THINGS.includes(part(art, 3) as PosThing) ? (part(art, 3) as PosThing) : "basket",
});
export const lmOf = (art: string | undefined): Landmark => (LANDMARKS.includes(part(art, 1) as Landmark) ? (part(art, 1) as Landmark) : "tree");
export const viewOfArt = (art: string | undefined): View | "card" => (part(art, 2) === "ground" ? "ground" : part(art, 2) === "sky" ? "sky" : "card");
export const goOf = (art: string | undefined): Goer => (GOERS.includes(part(art, 1) as Goer) ? (part(art, 1) as Goer) : "car");
export const placeOf = (art: string | undefined): Place => (PLACES.includes(part(art, 1) as Place) ? (part(art, 1) as Place) : "land");
export const clothesOf = (art: string | undefined): Clothes => (CLOTHES.includes(part(art, 1) as Clothes) ? (part(art, 1) as Clothes) : "sunhat");
export const thingOf = (art: string | undefined): PicnicThing => (BLANKET_THINGS.includes(part(art, 1) as PicnicThing) ? (part(art, 1) as PicnicThing) : "basket");

// ---------------------------------------------------------------- band plan (no subject twice in a round)

/**
 * The band's subjects, decided up front from `band.seed`, so one round never asks the same question twice: the k-th
 * item of a kind takes the k-th subject of that kind's shuffled pool. Level 0 leaves out the tutorial's question
 * (the basket on the table). Pure and cached per (level, band seed).
 */
interface BandPlan {
  put: { thing: PosThing; spot: Spot; pos: Pos }[];
  which: { thing: PosThing; spot: Spot; pos: Pos }[];
  view: Landmark[];
  go: Goer[];
  places: Goer[];
  dress: Weather[];
  wardrobe: Weather[];
  path: PathThing[];
}
const planCache = new Map<string, BandPlan>();
const TUTORIAL_Q = { thing: "basket" as PosThing, spot: "table" as Spot, pos: "on" as Pos };
const sameQ = (a: { thing: string; spot: string; pos: string }, b: { thing: string; spot: string; pos: string }) => a.thing === b.thing && a.spot === b.spot && a.pos === b.pos;
export function bandPlan(level: number, bandSeed: number): BandPlan {
  const key = `${level}:${bandSeed}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const p = PM_LEVELS[level]!;
  const rng = createRng(bandSeed ^ 0x51c3);
  const putPos: readonly Pos[] = p.put.n === 2 ? ["on", "under"] : ["on", "under", "next"];
  const whichPos: readonly Pos[] = p.which.n === 2 ? ["on", "under"] : ["on", "under", "next"];
  const qs = (spots: readonly Spot[], poss: (s: Spot) => readonly Pos[]) =>
    rng.shuffle(spots.flatMap((spot) => poss(spot).flatMap((pos) => POS_THINGS.map((thing) => ({ thing, spot, pos })))));
  // targets cycle through the position words so a round asks different words, not "on" three times
  const byPos = (list: { thing: PosThing; spot: Spot; pos: Pos }[], order: readonly Pos[]) => {
    const out: typeof list = [];
    const left = [...list];
    for (let k = 0; left.length; k++) {
      const want = order[k % order.length]!;
      const i = left.findIndex((q) => q.pos === want);
      out.push(...left.splice(i >= 0 ? i : 0, 1));
    }
    return out;
  };
  // A round mixes items from up to three neighbouring levels (step-ups, step-downs). Each level takes its questions
  // from its own third of the question bank (classOf), so two neighbouring levels never ask the same question: no
  // round shows the same item twice. put and which use different thirds at one level too.
  const putQs = qs(FLAT_SPOTS, () => putPos).filter((q) => posClass(q) === level % 3 && (level !== 0 || !sameQ(q, TUTORIAL_Q)));
  const put = byPos(putQs, rng.shuffle([...putPos]));
  // from level 3 the first which-item of a round is a behind / in front of one (the new idea is met in the round)
  const flatWhich = qs(FLAT_SPOTS, () => whichPos).filter((q) => posClass(q) === (level + 1) % 3);
  const depthWhich = qs(DEPTH_SPOTS, (s) => SPOT_POS[s]).filter((q) => posClass(q) === (level + 1) % 3);
  const depthOrdered = byPos(depthWhich, rng.shuffle(["behind", "front", "next"] as Pos[]));
  // the first flat item asks a different word from the first depth item (a round with two which-items asks two words)
  const flatOrder = rng.shuffle([...whichPos]);
  while (p.which.depth && flatOrder[0] === depthOrdered[0]!.pos) flatOrder.push(flatOrder.shift()!);
  const which = p.which.depth ? interleave(depthOrdered, byPos(flatWhich, flatOrder)) : byPos(flatWhich, flatOrder);
  const plan: BandPlan = {
    put,
    which,
    view: rng.shuffle(LANDMARKS.filter((_, i) => i % 3 === level % 3)),
    go: rng.shuffle(ONE_PLACE.filter((_, i) => i % 3 === level % 3)),
    // the first "every place" item is always a winged animal (the misconception the inner game is about); levels 6 and
    // 7 start with different ones
    places: [WINGED[level % 2]!, ...rng.shuffle(PLACES_GOERS.filter((g) => !WINGED.includes(g))), WINGED[(level + 1) % 2]!],
    dress: level >= 6 ? ["wind" as Weather, ...rng.shuffle([...W3])] : rng.shuffle([...p.weathers]),
    wardrobe: rng.shuffle([...p.weathers]),
    path: rng.shuffle([...PATH_THINGS]),
  };
  if (planCache.size > 500) planCache.clear();
  planCache.set(key, plan);
  return plan;
}
/** Which third of the position-question bank a question belongs to (see bandPlan). */
export const posClass = (q: { thing: PosThing; spot: Spot; pos: Pos }) => (POS_THINGS.indexOf(q.thing) + SPOT_IDS.indexOf(q.spot) + POS_IDS.indexOf(q.pos)) % 3;
function interleave<T>(a: readonly T[], b: readonly T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (i < a.length) out.push(a[i]!);
    if (i < b.length) out.push(b[i]!);
  }
  return out;
}
/** How many items of this index's kind came before it in the band (the rotation is index-based). */
const occurrence = (level: number, index: number) => {
  const kinds = PM_LEVELS[level]!.kinds;
  const i = index % BAND;
  const mode = kinds[i % kinds.length];
  let k = 0;
  for (let j = 0; j < i; j++) if (kinds[j % kinds.length] === mode) k++;
  return k;
};
const nth = <T,>(list: readonly T[], k: number, rng: Rng): T => list[k % list.length] ?? rng.pick(list);

// ---------------------------------------------------------------- Where's the Basket? · put (tap the spot)

export function putExercise(level: number, rng: Rng, index: number, spec: Level["put"], band?: GeneratorBand, forced?: { thing: PosThing; spot: Spot; pos: Pos }): Gen {
  const q = forced ?? (band ? nth(bandPlan(level, band.seed).put, occurrence(level, index), rng) : { thing: rng.pick(POS_THINGS), spot: rng.pick(FLAT_SPOTS), pos: rng.pick(spec.n === 2 ? (["on", "under"] as Pos[]) : (["on", "under", "next"] as Pos[])) });
  // the spots are drawn where they are (on top, underneath, beside); their order in the Tab order is shuffled
  const poss = rng.shuffle(spec.n === 2 ? (["on", "under"] as Pos[]) : (["on", "under", "next"] as Pos[]));
  const options: AnswerOption[] = poss.map((pos) => ({ id: pos, art: posArt(q.spot, pos, q.thing) }));
  const spotName = SPOT_NAME[q.spot];
  return {
    ...base(rng, "put"),
    id: forced ? "pm-put-tutorial" : `pm-put-${q.thing}-${q.pos}-${q.spot}-${spec.n}-l${level}n${index}`,
    skillId: SKILL.position,
    objective: "Put a thing where a position word says: on, under or next to",
    answer: { kind: "choice", correct: q.pos, options },
    objectKind: q.thing,
    params: { mode: MODES.indexOf("put"), spot: SPOT_IDS.indexOf(q.spot), pos: POS_IDS.indexOf(q.pos), th: POS_THINGS.indexOf(q.thing), n: spec.n },
    prompt: { line: `pm.prompt.put.${q.pos}`, vars: { thing: q.thing, spot: spotName }, text: `Put the ${q.thing} ${POS_WORD[q.pos]} the ${spotName}!` },
    a11yDescription: `Bobbo's ${q.thing} blew away. The ${spotName} has ${spec.n} spots: ${poss.map((p) => `${POS_WORD[p]} it`).join(", ")}. Choose the spot to put the ${q.thing} ${POS_WORD[q.pos]} the ${spotName}.`,
  };
}

// ---------------------------------------------------------------- Where's the Basket? · which (pick the picture)

export function whichExercise(level: number, rng: Rng, index: number, spec: Level["which"], band?: GeneratorBand): Gen {
  const q = band ? nth(bandPlan(level, band.seed).which, occurrence(level, index), rng) : { thing: rng.pick(POS_THINGS), spot: rng.pick(FLAT_SPOTS), pos: "on" as Pos };
  const depth = DEPTH_SPOTS.includes(q.spot);
  const all = depth ? SPOT_POS[q.spot] : spec.n === 2 ? (["on", "under"] as Pos[]) : SPOT_POS[q.spot];
  const poss = rng.shuffle([...all]);
  const options: AnswerOption[] = poss.map((pos, i) => ({ id: `w${i + 1}`, art: posArt(q.spot, pos, q.thing) }));
  const correct = options[poss.indexOf(q.pos)]!.id;
  const spotName = SPOT_NAME[q.spot];
  return {
    ...base(rng, "which"),
    id: `pm-which-${q.thing}-${q.pos}-${q.spot}-${all.length}-l${level}n${index}`,
    skillId: SKILL.position,
    objective: depth ? "Find the picture that shows a position word: behind, in front of or next to" : "Find the picture that shows a position word: on, under or next to",
    answer: { kind: "choice", correct, options },
    objectKind: q.thing,
    params: { mode: MODES.indexOf("which"), spot: SPOT_IDS.indexOf(q.spot), pos: POS_IDS.indexOf(q.pos), th: POS_THINGS.indexOf(q.thing), n: all.length, d: depth ? 1 : 0 },
    prompt: { line: `pm.prompt.which.${q.pos}`, vars: { thing: q.thing, spot: spotName }, text: `Find the ${q.thing} ${POS_WORD[q.pos]} the ${spotName}!` },
    a11yDescription: `${all.length} pictures of the ${spotName} and Bobbo's ${q.thing}: ${poss.map((p, i) => `picture ${i + 1}, the ${q.thing} ${POS_WORD[p]} the ${spotName}`).join("; ")}. Choose the picture with the ${q.thing} ${POS_WORD[q.pos]} the ${spotName}.`,
  };
}

// ---------------------------------------------------------------- Bird's-Eye Match · view (one thing: how does it look from up high?)

export function viewExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const lm = band ? nth(bandPlan(level, band.seed).view, occurrence(level, index), rng) : rng.pick(LANDMARKS);
  const other = rng.pick(LANDMARKS.filter((l) => fits([lm], l)));
  // three pictures: the right top view, another landmark's top view, and this landmark from the side again (the
  // "a top view looks like a side view" trap)
  const pics = rng.shuffle([{ lm, view: "sky" as View }, { lm: other, view: "sky" as View }, { lm, view: "ground" as View }]);
  const options: AnswerOption[] = pics.map((p, i) => ({ id: `v${i + 1}`, art: lmArt(p.lm, p.view) }));
  const correct = options[pics.findIndex((p) => p.lm === lm && p.view === "sky")]!.id;
  const name = LM_NAME[lm];
  return {
    ...base(rng, "view"),
    id: `pm-view-${lm}-${other}-l${level}n${index}`,
    skillId: SKILL.view,
    objective: "Match a park thing seen from the ground to how it looks from up high (a bird's-eye view)",
    answer: { kind: "choice", correct, options },
    objectKind: lm,
    params: { mode: MODES.indexOf("view"), lm: LANDMARKS.indexOf(lm), o: LANDMARKS.indexOf(other) },
    prompt: { line: "pm.prompt.view", vars: { lm: name }, text: `What does the ${name} look like from up high?` },
    a11yDescription: `Yonder sees the ${name} from the ground. Three pictures: ${pics.map((p) => `the ${LM_NAME[p.lm]} seen ${p.view === "sky" ? "from up high" : "from the ground"}`).join(", ")}. Choose how the ${name} looks from up high.`,
  };
}

// ---------------------------------------------------------------- Bird's-Eye Match · views (side views → top views, + a spare)

/** n landmarks plus one spare, no confusable pair among them. */
export function landmarkSet(rng: Rng, n: number, pool: readonly Landmark[] = LANDMARKS): Landmark[] {
  for (let tries = 0; tries < 60; tries++) {
    const pick: Landmark[] = [];
    for (const l of rng.shuffle([...pool])) if (fits(pick, l)) pick.push(l);
    if (pick.length >= n) return pick.slice(0, n);
  }
  return pool.filter((l) => l !== "bridge").slice(0, n);
}
export function viewsExercise(level: number, rng: Rng, index: number, spec: Level["views"]): Gen {
  const set = landmarkSet(rng, spec.n + 1);
  const items = set.slice(0, spec.n);
  const targetsOrder = rng.shuffle([...set]);
  const itemOpts: AnswerOption[] = items.map((l, i) => ({ id: `i${i + 1}`, art: lmArt(l, "ground") }));
  const targets: AnswerOption[] = targetsOrder.map((l) => ({ id: l, art: lmArt(l, "sky") }));
  const pairs = Object.fromEntries(items.map((l, i) => [`i${i + 1}`, l]));
  return {
    ...base(rng, "views"),
    id: `pm-views-${spec.n}-l${level}n${index}`,
    skillId: SKILL.view,
    objective: "Match park things seen from the ground to how they look from up high",
    answer: { kind: "match", pairs, items: itemOpts, targets },
    objectKind: "views",
    params: { mode: MODES.indexOf("views"), n: spec.n },
    prompt: { line: "pm.prompt.views", text: "Match each one to how it looks from up high!" },
    a11yDescription: `From the ground: ${items.map((l) => `the ${LM_NAME[l]}`).join(", ")}. From up high, ${targetsOrder.length} shapes: ${targetsOrder.map((l) => `the top of the ${LM_NAME[l]}`).join(", ")}. Bring each one to its view from up high, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Picture Path · path (put the landmarks in order)

export function pathExercise(level: number, rng: Rng, index: number, spec: Level["path"], band?: GeneratorBand): Gen {
  const thing = band ? nth(bandPlan(level, band.seed).path, occurrence(level, index), rng) : rng.pick(PATH_THINGS);
  const layout = rng.int(0, PATH_LAYOUTS.length - 1);
  const pool = landmarkSet(rng, spec.stops + 1);
  const stops = pool.slice(0, spec.stops);
  const off = spec.off ? pool[spec.stops]! : null;
  // with two stops, the layout's middle stop is left empty (stops 0 and 2)
  const stopSlots = spec.stops === 2 ? [0, 2] : [0, 1, 2];
  const cards = rng.shuffle([...stops, ...(off ? [off] : [])]);
  const pieces: AnswerOption[] = cards.map((l, i) => ({ id: `c${i + 1}`, art: lmArt(l) }));
  const order = stops.map((l) => pieces[cards.indexOf(l)]!.id);
  return {
    ...base(rng, "path"),
    id: `pm-path-${thing}-${spec.stops}${off ? "o" : ""}-${layout}-l${level}n${index}`,
    skillId: SKILL.route,
    objective: "Follow a route on a picture map and put the places it passes in order",
    answer: { kind: "sequence", order, pieces },
    objectKind: thing,
    params: {
      mode: MODES.indexOf("path"), lay: layout, th: PATH_THINGS.indexOf(thing), n: spec.stops, off: off ? LANDMARKS.indexOf(off) + 1 : 0,
      s0: LANDMARKS.indexOf(stops[0]!), s1: LANDMARKS.indexOf(stops[1]!), s2: stops[2] ? LANDMARKS.indexOf(stops[2]) : -1,
      a: stopSlots[0]!, b: stopSlots[1]!, c: stopSlots[2] ?? -1,
    },
    prompt: { line: "pm.prompt.path", vars: { thing }, text: `Follow the footprints to the ${thing}. What does Bobbo pass, in order?` },
    a11yDescription: `Zephy's map of the park. The footprints start at Bobbo and go past ${stops.map((l) => `the ${LM_NAME[l]}`).join(", then ")}, to the ${thing}.${off ? ` The ${LM_NAME[off]} is on the map too, away from the footprints.` : ""} ${pieces.length} picture cards. Put the places Bobbo passes in order, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Land, Water, Sky · go (one thing → one place)

export function goExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const g = band ? nth(bandPlan(level, band.seed).go, occurrence(level, index), rng) : rng.pick(ONE_PLACE);
  const right = GOES[g][0]!;
  const places = rng.shuffle([...PLACES]);
  const options: AnswerOption[] = places.map((p, i) => ({ id: `p${i + 1}`, art: placeArt(p) }));
  const correct = options[places.indexOf(right)]!.id;
  const name = GOER_NAME[g];
  return {
    ...base(rng, "go"),
    id: `pm-go-${g}-l${level}n${index}`,
    skillId: SKILL.landWater,
    objective: "Tell whether a thing travels on land, on water or in the sky",
    answer: { kind: "choice", correct, options },
    objectKind: g,
    params: { mode: MODES.indexOf("go"), g: GOERS.indexOf(g) },
    prompt: { line: "pm.prompt.go", vars: { thing: name }, text: `Where does the ${name} go: land, water or sky?` },
    a11yDescription: `${cap(an(name))} ${name}. Three places: ${places.map((p) => PLACE_NAME[p]).join(", ")}. Choose where the ${name} goes.`,
  };
}

// ---------------------------------------------------------------- Land, Water, Sky · sort (4 things → land / water / sky)

export function sortExercise(level: number, rng: Rng, index: number): Gen {
  // four one-place things, no more than two per place, at least two places used (an empty place is a spare)
  let chosen: Goer[] = [];
  for (let tries = 0; tries < 40; tries++) {
    chosen = rng.shuffle([...ONE_PLACE]).slice(0, 4);
    const count = (p: Place) => chosen.filter((g) => GOES[g][0] === p).length;
    if (PLACES.every((p) => count(p) <= 2) && PLACES.filter((p) => count(p) > 0).length >= 2) break;
  }
  const items: AnswerOption[] = chosen.map((g, i) => ({ id: `g${i + 1}`, art: goArt(g) }));
  const targets: AnswerOption[] = PLACES.map((p) => ({ id: p, art: placeArt(p) }));
  const pairs = Object.fromEntries(chosen.map((g, i) => [`g${i + 1}`, GOES[g][0]!]));
  return {
    ...base(rng, "sort"),
    id: `pm-sort-4-l${level}n${index}`,
    skillId: SKILL.landWater,
    objective: "Sort things by where they travel: on land, on water or in the sky",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "sort",
    params: { mode: MODES.indexOf("sort"), n: 4 },
    prompt: { line: "pm.prompt.sort", text: "Where does each one go: land, water or sky?" },
    a11yDescription: `Four things: ${chosen.map((g) => `${an(GOER_NAME[g])} ${GOER_NAME[g]}`).join(", ")}. Three places: land, water and sky. Put each one where it goes, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Land, Water, Sky · places (tap every place it can go)

export function placesExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const g = band ? nth(bandPlan(level, band.seed).places, occurrence(level, index), rng) : rng.pick(PLACES_GOERS);
  const places = rng.shuffle([...PLACES]);
  const options: AnswerOption[] = places.map((p, i) => ({ id: `p${i + 1}`, art: placeArt(p) }));
  const correct = options.filter((o) => GOES[g].includes(placeOf(o.art))).map((o) => o.id);
  const name = GOER_NAME[g];
  return {
    ...base(rng, "places"),
    id: `pm-places-${g}-l${level}n${index}`,
    skillId: SKILL.landWater,
    objective: "Choose every place an animal or vehicle can travel: some go to more than one",
    answer: { kind: "set", correct, options },
    objectKind: g,
    params: { mode: MODES.indexOf("places"), g: GOERS.indexOf(g) },
    prompt: { line: "pm.prompt.places", vars: { thing: name }, text: `Where can the ${name} go? Tap every place!` },
    a11yDescription: `${cap(an(name))} ${name}. Three places: ${places.map((p) => PLACE_NAME[p]).join(", ")}. Choose every place the ${name} can go, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Weather Wardrobe · dress (one pick) and wardrobe (tap every one)

export function dressExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const w = band ? nth(bandPlan(level, band.seed).dress, occurrence(level, index), rng) : rng.pick(PM_LEVELS[level]!.weathers);
  const right = rng.pick(WEAR[w].right);
  const items = rng.shuffle([right, ...rng.shuffle([...WEAR[w].wrong]).slice(0, 2)]);
  const options: AnswerOption[] = items.map((c, i) => ({ id: `d${i + 1}`, art: clothesArt(c) }));
  const correct = options[items.indexOf(right)]!.id;
  return {
    ...base(rng, "dress"),
    id: `pm-dress-${w}-${right}-l${level}n${index}`,
    skillId: SKILL.weather,
    objective: "Choose what to wear for the weather",
    answer: { kind: "choice", correct, options },
    objectKind: w,
    params: { mode: MODES.indexOf("dress"), w: WEATHERS.indexOf(w) },
    prompt: { line: `pm.prompt.dress.${w}`, text: DRESS_PROMPT[w] },
    a11yDescription: `The weather in the park is ${WEATHER_NAME[w]}. Three things: ${items.map((c) => CLOTHES_NAME[c]).join(", ")}. Choose the one Bobbo needs.`,
  };
}
export const DRESS_PROMPT: Record<Weather, string> = {
  sun: "It's hot and sunny! What helps Bobbo in the sun?",
  rain: "It's raining! What keeps Bobbo dry?",
  snow: "It's snowing! What keeps Bobbo warm?",
  wind: "It's cold and windy! What keeps Bobbo cozy?",
};
export const WARDROBE_PROMPT: Record<Weather, string> = {
  sun: "Tap everything that helps Bobbo in the hot sun!",
  rain: "Tap everything that keeps Bobbo dry!",
  snow: "Tap everything that keeps Bobbo warm!",
  wind: "Tap everything that keeps Bobbo cozy in the cold wind!",
};
export function wardrobeExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const w = band ? nth(bandPlan(level, band.seed).wardrobe, occurrence(level, index), rng) : rng.pick(PM_LEVELS[level]!.weathers);
  const rights = rng.shuffle([...WEAR[w].right]).slice(0, 2);
  const wrongs = rng.shuffle([...WEAR[w].wrong]).slice(0, 2);
  const items = rng.shuffle([...rights, ...wrongs]);
  const options: AnswerOption[] = items.map((c, i) => ({ id: `d${i + 1}`, art: clothesArt(c) }));
  const correct = options.filter((o) => rights.includes(clothesOf(o.art))).map((o) => o.id);
  return {
    ...base(rng, "wardrobe"),
    id: `pm-wardrobe-${w}-l${level}n${index}`,
    skillId: SKILL.weather,
    objective: "Choose everything that helps in the weather, and nothing that doesn't",
    answer: { kind: "set", correct, options },
    objectKind: w,
    params: { mode: MODES.indexOf("wardrobe"), w: WEATHERS.indexOf(w) },
    prompt: { line: `pm.prompt.wardrobe.${w}`, text: WARDROBE_PROMPT[w] },
    a11yDescription: `The weather in the park is ${WEATHER_NAME[w]}. Four things: ${items.map((c) => CLOTHES_NAME[c]).join(", ")}. Choose every one Bobbo needs, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Picnic Map (finale): place the found things from spoken clues

/** Spot positions on the map (in % of the map): one per quadrant, so 64 px spots never overlap. */
export const MAP_SPOTS: readonly [number, number][] = [[26, 28], [74, 26], [28, 74], [74, 72]];
export function mapExercise(level: number, rng: Rng, index: number, spec: Level["map"]): Gen {
  const lms = landmarkSet(rng, spec.n + 1, MAP_LANDMARKS);
  const things = rng.shuffle([...MAP_THINGS]).slice(0, spec.n);
  const quads = rng.shuffle([0, 1, 2, 3]).slice(0, lms.length);
  const items: AnswerOption[] = things.map((t, i) => ({ id: `t${i + 1}`, art: thingArt(t), say: "pm.clue" }));
  // the spare place is never last in the Tab order (targets shuffled; where each is drawn is shuffled too)
  const targets: AnswerOption[] = rng.shuffle([...lms]).map((l) => ({ id: l, art: lmArt(l) }));
  const pairs = Object.fromEntries(things.map((_t, i) => [`t${i + 1}`, lms[i]!]));
  const clues = things.map((t, i) => `the ${t} goes next to the ${LM_NAME[lms[i]!]}`);
  return {
    ...base(rng, "map"),
    id: `pm-map-${spec.n}-${spec.start}-l${level}n${index}`,
    skillId: SKILL.view,
    objective: "Make a map: find places on a map seen from up high and put things where spoken clues say",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "map",
    closer: true,
    params: {
      mode: MODES.indexOf("map"), n: spec.n, sky: spec.start === "sky" ? 1 : 0,
      ...Object.fromEntries(lms.map((l, i) => [`q${LANDMARKS.indexOf(l)}`, quads[i]!])),
    },
    prompt: { line: "pm.prompt.map", text: "Make the picnic map! Put each thing in its place." },
    a11yDescription: `The park map: ${lms.map((l) => `the ${LM_NAME[l]}`).join(", ")}. ${spec.n} picnic things to place. The clues: ${clues.join("; ")}. Tap a thing to hear its clue, put it next to its place, then press Ready.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generatePicnicMap: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const p = PM_LEVELS[level]!;
  if (index % BAND === BAND - 1) return mapExercise(level, rng, index, p.map);
  const mode = p.kinds[(index % BAND) % p.kinds.length]!;
  switch (mode) {
    case "put":
      return putExercise(level, rng, index, p.put, band);
    case "which":
      return whichExercise(level, rng, index, p.which, band);
    case "view":
      return viewExercise(level, rng, index, band);
    case "views":
      return viewsExercise(level, rng, index, p.views);
    case "path":
      return pathExercise(level, rng, index, p.path, band);
    case "go":
      return goExercise(level, rng, index, band);
    case "sort":
      return sortExercise(level, rng, index);
    case "places":
      return placesExercise(level, rng, index, band);
    case "dress":
      return dressExercise(level, rng, index, band);
    case "wardrobe":
      return wardrobeExercise(level, rng, index, band);
    case "map":
      return mapExercise(level, rng, index, p.map);
  }
};

/** The authored tutorial: put the basket on the table (two spots: on top, underneath). */
export const tutorialPut = (rng: Rng) => putExercise(0, rng, 0, { n: 2 }, undefined, TUTORIAL_Q);

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "put";
export const spotOf = (ex: Pick<Exercise, "params">): Spot => SPOT_IDS[ex.params?.spot ?? 0] ?? "table";
export const targetPos = (ex: Pick<Exercise, "params">): Pos => POS_IDS[ex.params?.pos ?? 0] ?? "on";
export const posThingOf = (ex: Pick<Exercise, "params">): PosThing => POS_THINGS[ex.params?.th ?? 0] ?? "basket";
export const isDepth = (ex: Pick<Exercise, "params">): boolean => (ex.params?.d ?? 0) === 1;
export const subjectLandmark = (ex: Pick<Exercise, "params">): Landmark => LANDMARKS[ex.params?.lm ?? 0] ?? "tree";
export const goerOf = (ex: Pick<Exercise, "params">): Goer => GOERS[ex.params?.g ?? 0] ?? "car";
export const weatherOf = (ex: Pick<Exercise, "params">): Weather => WEATHERS[ex.params?.w ?? 0] ?? "sun";
export const pathThingOf = (ex: Pick<Exercise, "params">): PathThing => PATH_THINGS[ex.params?.th ?? 0] ?? "kite";
export const mapStartsSky = (ex: Pick<Exercise, "params">): boolean => (ex.params?.sky ?? 1) === 1;
/** The starting view of a map item: the Picnic Map starts from the ground at levels 0–1; Picture Path always from up high. */
export const startViewOf = (ex: Pick<Exercise, "params">): View => (modeOf(ex) === "map" && !mapStartsSky(ex) ? "ground" : "sky");
/** The path's stops in order, where each one is drawn, the end and the landmark off the path (if any). */
export function pathPlan(ex: Pick<Exercise, "params">) {
  const p = ex.params ?? {};
  const layout = PATH_LAYOUTS[p.lay ?? 0] ?? PATH_LAYOUTS[0]!;
  const slots = [p.a ?? 0, p.b ?? 2, p.c ?? -1].filter((s) => s >= 0);
  const stops = [p.s0, p.s1, p.s2].filter((s): s is number => s !== undefined && s >= 0).map((s) => LANDMARKS[s]!);
  return {
    layout,
    stops: stops.map((lm, i) => ({ lm, at: layout.stops[slots[i] ?? i]! })),
    off: (p.off ?? 0) > 0 ? { lm: LANDMARKS[(p.off ?? 1) - 1]!, at: layout.off } : null,
    route: [layout.start, ...slots.map((s) => layout.stops[s]!), layout.end] as [number, number][],
  };
}
/** Where each map landmark is drawn (quadrant index into MAP_SPOTS). */
export const mapQuad = (ex: Pick<Exercise, "params">, lm: Landmark): number => ex.params?.[`q${LANDMARKS.indexOf(lm)}`] ?? 0;
