import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Budge's Pretend Shop — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * Budge opens a pretend toy shop on Market Square for the Crew. Every toy has a dot tag, and everyone pays with play
 * pennies, one for each dot. Six inner games; every exercise names its kind in `params.mode`. Index 0–6 of a band rotate
 * through the level's kinds (the newest first); index 7 is Closing Time, the finale (`closer`).
 * Spec: docs/curriculum/money.md §J1. Rationale, the level table and the review flags: docs/worlds/pretend-shop.md.
 *
 *   Lv  new idea                          Penny Pay       Coin Sort               What Can We Buy?  Saving Jar  Picnic Packing  Closing Time
 *   0   tutorial: one penny per dot       pay 1–3 · purse 2–4 —                       —                 —           —               5 in a row
 *   1   coins look different              pay 1–5 · purse sort penny / quarter    —                 —           —               3–5 in a row
 *   2   enough pennies to buy             pay 1–5         sort                    k 2–5             —           —               3–7 in a row
 *   3   saving fills a jar                pay 1–5         sort                    k 2–5             m 3–5       —               3–7 in a row
 *   4   coin names                        pay 1–5         name penny / quarter    k 2–5             m 3–6       —               3–7 in a row
 *   5   what we need                      pay 1–5         sort · name             k 2–5             m 3–6       need            5–10 in two rows
 *   6   nickel and dime (four kinds)      pay 1–5         sort 4 · name 4         k 2–5             m 3–6       need            5–10 in two rows
 *   7   review, every form at its hardest pay 1–8         sort 4 · name 4         k 2–5             m 3–6       need · pack     5–10 scattered
 *
 * Money rules (§J0): pennies only for paying, counting and buying (nickels, dimes and quarters appear only in Coin Sort,
 * to be told apart and named; their values wait for Three Jars). Prices are dot tags with a numeral and no symbol.
 * Nothing is timed. A round never asks the same question twice, and the toy a child pays for or buys, the jar, the
 * situation and the coin asked never repeat in a played round (bandPlan; unit-tested with three play patterns).
 */
export const PS_AGES = [3, 5] as const;
export const SKILL = {
  exchange: "money.coins.exchange",
  identify: "money.coins.identify",
  wait: "money.save.wait",
  needs: "money.spend.needs-wants",
} as const;

export type Mode = "pay" | "purse" | "sort" | "name" | "buy" | "jar" | "need" | "pack" | "count";
export const MODES: readonly Mode[] = ["pay", "purse", "sort", "name", "buy", "jar", "need", "pack", "count"];
export type InnerGame = "penny-pay" | "coin-sort" | "what-can-we-buy" | "saving-jar" | "picnic-packing" | "closing-time";
export const GAME_OF: Record<Mode, InnerGame> = {
  pay: "penny-pay",
  purse: "penny-pay",
  sort: "coin-sort",
  name: "coin-sort",
  buy: "what-can-we-buy",
  jar: "saving-jar",
  need: "picnic-packing",
  pack: "picnic-packing",
  count: "closing-time",
};
export const GAME_TITLE: Record<InnerGame, string> = {
  "penny-pay": "Penny Pay",
  "coin-sort": "Coin Sort",
  "what-can-we-buy": "What Can We Buy?",
  "saving-jar": "Saving Jar",
  "picnic-packing": "What Do We Need?",
  "closing-time": "Closing Time",
};

// ---------------------------------------------------------------- toys (16, original, no brands; a toy's size is never linked to its price)

export type Toy = "ball" | "kite" | "teddy" | "drum" | "boat" | "crayons" | "blocks" | "puzzle" | "car" | "yoyo" | "wand" | "book" | "rope" | "train" | "xylophone" | "top";
export const TOYS: readonly Toy[] = ["ball", "kite", "teddy", "drum", "boat", "crayons", "blocks", "puzzle", "car", "yoyo", "wand", "book", "rope", "train", "xylophone", "top"];
export const TOY_NAME: Record<Toy, string> = {
  ball: "ball", kite: "kite", teddy: "teddy bear", drum: "drum", boat: "toy boat", crayons: "crayons", blocks: "blocks", puzzle: "puzzle",
  car: "toy car", yoyo: "yo-yo", wand: "bubble wand", book: "picture book", rope: "jump rope", train: "toy train", xylophone: "xylophone", top: "spinning top",
};
/** The tutorial toy (level 0's authored item): never paid for or bought again at levels 0–2. */
export const TUTORIAL_TOY: Toy = "ball";

// ---------------------------------------------------------------- the Crew as customers

export type Friend = "bobbo" | "zuzu" | "gloop" | "hoot" | "rumble";
export const FRIENDS: readonly Friend[] = ["bobbo", "zuzu", "gloop", "hoot", "rumble"];
export const FRIEND_NAME: Record<Friend, string> = { bobbo: "Bobbo", zuzu: "Zuzu", gloop: "Gloop", hoot: "Hoot", rumble: "Rumble" };

// ---------------------------------------------------------------- house coins (emblem face only in this world)

export type Coin = "penny" | "nickel" | "dime" | "quarter";
export const COINS: readonly Coin[] = ["penny", "nickel", "dime", "quarter"];
/** US Mint diameters in mm (M12): dime < penny < nickel < quarter. Coins are drawn at these relative sizes. */
export const COIN_MM: Record<Coin, number> = { dime: 17.91, penny: 19.05, nickel: 21.21, quarter: 24.26 };
/** Diameter relative to the dime (the smallest, drawn at ≥ 64 px for under-7s): penny ≈ 68, nickel ≈ 76, quarter ≈ 87 px. */
export const coinScale = (c: Coin) => COIN_MM[c] / COIN_MM.dime;
/** Physical properties (M12), not designs: the penny is copper, the others silver; penny and nickel plain edges, dime and quarter reeded. */
export const COIN_LOOK: Record<Coin, { color: "copper" | "silver"; edge: "smooth" | "ridged"; size: string }> = {
  penny: { color: "copper", edge: "smooth", size: "small" },
  nickel: { color: "silver", edge: "smooth", size: "middle-sized" },
  dime: { color: "silver", edge: "ridged", size: "tiny" },
  quarter: { color: "silver", edge: "ridged", size: "big" },
};
/** Original Market Square emblems (no numeral, no portrait, building, eagle, shield, torch, flag or other US Mint motif). */
export const COIN_EMBLEM: Record<Coin, "acorn" | "shell" | "star" | "sun"> = { penny: "acorn", nickel: "shell", dime: "star", quarter: "sun" };
/** How a coin looks, in words (labels describe the look, never the name, so the label doesn't give the answer). */
export const lookWords = (c: Coin) => {
  const l = COIN_LOOK[c];
  return `${l.size}, ${l.color === "copper" ? "copper brown" : "silver"}, ${l.edge} edge`;
};
/** A till place, in words: "a place for big silver coins with a ridged edge". */
export const slotWords = (c: Coin) => {
  const l = COIN_LOOK[c];
  return `a place for ${l.size} ${l.color === "copper" ? "copper brown" : "silver"} coins with a ${l.edge} edge`;
};
/** The coin a child most often mixes up with this one (always an option when this coin is asked; §J1.4). */
export const CONFUSABLE: Record<Coin, Coin> = { penny: "dime", quarter: "nickel", nickel: "quarter", dime: "penny" };

// ---------------------------------------------------------------- Picnic Packing: situations, needs and fun extras

export type Thing =
  | "raincoat" | "warmhat" | "waterbottle" | "apple" | "sunhat" | "boots" | "soap" | "toothbrush" | "bandage" | "flashlight" | "pillow" | "towel"
  | "balloon" | "car" | "stickers" | "wand" | "partyhat" | "kite" | "drum" | "crown" | "glitterjar" | "boat" | "top" | "teddy";
export const NEEDS: readonly Thing[] = ["raincoat", "warmhat", "waterbottle", "apple", "sunhat", "boots", "soap", "toothbrush", "bandage", "flashlight", "pillow", "towel"];
/** Fun extras (12): drawn as cheerfully as the needs; no line ever calls them bad. */
export const EXTRAS: readonly Thing[] = ["balloon", "car", "stickers", "wand", "partyhat", "kite", "drum", "crown", "glitterjar", "boat", "top", "teddy"];
export const THINGS: readonly Thing[] = [...NEEDS, ...EXTRAS];
export const THING_NAME: Record<Thing, string> = {
  raincoat: "raincoat", warmhat: "warm hat", waterbottle: "water bottle", apple: "apple", sunhat: "sun hat", boots: "rain boots", soap: "soap",
  toothbrush: "toothbrush", bandage: "bandage", flashlight: "flashlight", pillow: "pillow", towel: "towel",
  balloon: "balloon", car: "toy car", stickers: "stickers", wand: "bubble wand", partyhat: "party hat", kite: "kite", drum: "drum", crown: "toy crown",
  glitterjar: "glitter jar", boat: "toy boat", top: "spinning top", teddy: "teddy bear",
};

/** "a raincoat", "an apple", "some stickers", "rain boots". */
export const withArticle = (t: Thing) => (t === "stickers" ? "some stickers" : t === "boots" ? "rain boots" : `${/^[aeiou]/.test(THING_NAME[t]) ? "an" : "a"} ${THING_NAME[t]}`);

export type Situation = "rain" | "cold" | "thirsty" | "hungry" | "sunny" | "muddy" | "clean" | "teeth" | "knee" | "dark" | "sleepy" | "wet";
export const SITUATIONS: readonly Situation[] = ["rain", "cold", "thirsty", "hungry", "sunny", "muddy", "clean", "teeth", "knee", "dark", "sleepy", "wet"];
/**
 * Each situation has exactly one need on offer. Fun extras come from the shared pool, minus an excluded list of extras that
 * could also meet the need, so no item has two defensible answers (§J1.3; unit-tested: every situation keeps ≥ 9 extras).
 * `say` is the situation as the prompt says it; `job` the job the need does (used in hints, model lines and praise).
 */
export const SITUATION: Record<Situation, { need: Thing; excluded: readonly Thing[]; say: string; job: string; scene: string }> = {
  rain: { need: "raincoat", excluded: ["partyhat", "crown"], say: "It's raining at the picnic", job: "stay dry", scene: "It's raining at the picnic. Bobbo stands under the rain clouds." },
  cold: { need: "warmhat", excluded: ["partyhat", "crown"], say: "It's a cold day", job: "stay warm", scene: "It's a cold, frosty day, with snowflakes falling around Bobbo." },
  thirsty: { need: "waterbottle", excluded: ["glitterjar"], say: "Bobbo is thirsty", job: "drink", scene: "Bobbo is thirsty after playing. His cup is empty." },
  hungry: { need: "apple", excluded: [], say: "Bobbo is hungry", job: "eat", scene: "Bobbo is hungry. His tummy rumbles and his plate is empty." },
  sunny: { need: "sunhat", excluded: ["partyhat", "crown"], say: "The sun is very bright", job: "keep the sun out of our eyes", scene: "The sun is very bright over Bobbo." },
  muddy: { need: "boots", excluded: [], say: "The path is muddy", job: "keep our feet dry", scene: "The path is wet and muddy. Bobbo stands at the edge of a big muddy puddle." },
  clean: { need: "soap", excluded: ["wand"], say: "Bobbo's paws are muddy", job: "get them clean", scene: "Bobbo's paws are muddy. He stands at the sink to wash them." },
  teeth: { need: "toothbrush", excluded: [], say: "It's bedtime", job: "brush our teeth", scene: "It's bedtime, with the moon in the window. Bobbo stands at the sink, ready to brush his teeth." },
  knee: { need: "bandage", excluded: ["stickers"], say: "Bobbo scraped his knee", job: "cover it", scene: "Bobbo scraped his knee. A grown-up's hand is there to help." },
  dark: { need: "flashlight", excluded: ["glitterjar"], say: "It's dark in the tent", job: "see", scene: "It's dark in the tent at night. The moon and stars are out." },
  sleepy: { need: "pillow", excluded: ["teddy"], say: "Bobbo is sleepy", job: "sleep", scene: "Bobbo is sleepy. He yawns beside his bed." },
  wet: { need: "towel", excluded: [], say: "Bobbo washed his paws", job: "dry them", scene: "Bobbo washed his paws. They are dripping wet at the sink." },
};
/** Extras allowed with a situation (the pool minus its excluded list, minus the need itself). */
export const extrasFor = (s: Situation): Thing[] => EXTRAS.filter((t) => !SITUATION[s].excluded.includes(t) && t !== SITUATION[s].need);
/** Picnic Packing · pack: one situation (1 need + 3 extras), or the shared rain-and-mud scene (2 needs + 2 extras). */
export type PackScene = Situation | "rainmud";
export const PACK_SCENES: readonly PackScene[] = [...SITUATIONS, "rainmud"];
export const packNeeds = (p: PackScene): Thing[] => (p === "rainmud" ? ["raincoat", "boots"] : [SITUATION[p].need]);
export const packExtras = (p: PackScene): Thing[] => (p === "rainmud" ? EXTRAS.filter((t) => extrasFor("rain").includes(t) && extrasFor("muddy").includes(t)) : extrasFor(p));
export const PACK_SAY: Record<PackScene, string> = { ...Object.fromEntries(SITUATIONS.map((s) => [s, SITUATION[s].say])), rainmud: "It's raining, and the path is muddy" } as Record<PackScene, string>;
export type Bag = "need" | "extra";
export const BAGS: readonly Bag[] = ["need", "extra"];
export const BAG_NAME: Record<Bag, string> = { need: "Need it", extra: "Fun extra" };

// ---------------------------------------------------------------- Saving Jar setups (m spaces, f already full; the answer m − f is 1–4)

export interface JarSetup { m: number; f: number }
export const JAR_SETUPS: readonly JarSetup[] = [3, 4, 5, 6].flatMap((m) => Array.from({ length: m - 1 }, (_, i) => ({ m, f: i + 1 })).filter((s) => s.m - s.f <= 4));
/** The three cards: the empty spaces (right), the full spaces (counted the full ones) and every space; if two coincide, (m − f) ± 1. */
export function jarChoices(s: JarSetup): number[] {
  const right = s.m - s.f;
  const set = new Set([right, s.f, s.m]);
  for (const d of [1, -1, 2]) if (set.size < 3 && right + d >= 1 && !set.has(right + d)) set.add(right + d);
  return [...set].sort((a, b) => a - b);
}

// ---------------------------------------------------------------- level table

export type CountLayout = "row" | "rows" | "scatter";
export const COUNT_LAYOUTS: readonly CountLayout[] = ["row", "rows", "scatter"];
interface Level {
  kinds: readonly Mode[];
  payMax: number;
  /** Coin Sort · sort: how many kinds of coin (penny and quarter, or all four) and how many coins. */
  sort: { kinds: 2 | 4; n: number };
  /** Coin Sort · name: the coins that may be asked (the third option may be any coin). */
  name: { kinds: 2 | 4 };
  jarMax: 5 | 6;
  count: { min: number; max: number; layout: CountLayout };
}
const BASE = { payMax: 5, sort: { kinds: 2, n: 4 }, name: { kinds: 2 }, jarMax: 6, count: { min: 5, max: 7, layout: "row" } } as const;
export const PS_LEVELS: readonly Level[] = [
  // level 0: the tutorial (a ball with 2 dots), then Penny Pay and counting a friend's pennies only
  { ...BASE, kinds: ["purse", "pay", "pay"], payMax: 3, count: { min: 5, max: 5, layout: "row" } },
  { ...BASE, kinds: ["sort", "pay", "purse"], count: { min: 5, max: 5, layout: "row" } },
  { ...BASE, kinds: ["buy", "pay", "sort"] },
  { ...BASE, kinds: ["jar", "buy", "pay", "sort"], sort: { kinds: 2, n: 5 }, jarMax: 5 },
  { ...BASE, kinds: ["name", "jar", "buy", "pay"], sort: { kinds: 2, n: 5 } },
  { ...BASE, kinds: ["need", "name", "sort", "jar", "buy", "pay"], sort: { kinds: 2, n: 5 }, count: { min: 5, max: 10, layout: "rows" } },
  { ...BASE, kinds: ["sort", "name", "need", "jar", "buy", "pay"], sort: { kinds: 4, n: 5 }, name: { kinds: 4 }, count: { min: 5, max: 10, layout: "rows" } },
  { ...BASE, kinds: ["pack", "sort", "name", "pay", "buy", "jar", "need"], payMax: 8, sort: { kinds: 4, n: 6 }, name: { kinds: 4 }, count: { min: 5, max: 10, layout: "scatter" } },
];
export const PS_MAX_LEVEL = PS_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is Closing Time. */
export const BAND = 8;
/** The purse holds n + 3 pennies, at most 10. */
export const purseSize = (n: number) => Math.min(10, n + 3);

const clampLevel = (level: number) => Math.max(0, Math.min(PS_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng, mode: Mode) => ({ ages: PS_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), variety: mode });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------------------------------------------------------------- art keys (data only; art.tsx draws them)

export const toyArt = (t: Toy, price: number) => `t~${t}~${price}`;
export const coinArt = (c: Coin) => `c~${c}`;
export const thingArt = (t: Thing) => `h~${t}`;
export const bagArt = (b: Bag) => `b~${b}`;
const part = (art: string | undefined, i: number) => (art ?? "").split("~")[i] ?? "";
export const toyOf = (art: string | undefined): Toy => (TOYS.includes(part(art, 1) as Toy) ? (part(art, 1) as Toy) : "ball");
export const priceOf = (art: string | undefined): number => Number(part(art, 2)) || 1;
export const coinOf = (art: string | undefined): Coin => (COINS.includes(part(art, 1) as Coin) ? (part(art, 1) as Coin) : "penny");
export const thingOf = (art: string | undefined): Thing => (THINGS.includes(part(art, 1) as Thing) ? (part(art, 1) as Thing) : "apple");
export const bagOf = (art: string | undefined): Bag => (part(art, 1) === "extra" ? "extra" : "need");
export const artKind = (art: string | undefined) => part(art, 0);

// ---------------------------------------------------------------- band plan (no subject twice in a played round)

/**
 * The band's subjects, decided up front. Every pool is shuffled once per round (`band.round`), and level L starts at
 * its own offset in it, so the levels a round steps through draw different subjects; within a band the k-th item of a
 * kind takes the k-th subject. The toy a child pays for or buys ("answer toys") and the shop's other toys on the shelf
 * are all different within a band. Pure and cached per (level, band seed, round seed).
 */
export interface BandPlan {
  /** The toys paid for (Penny Pay) and bought (the affordable toy), in band order of the items that need one. */
  answerToys: Toy[];
  /** The two dearer toys of each What Can We Buy? item, in order (all different from the answer toys of the band). */
  otherToys: Toy[];
  payN: number[];
  buyK: number[];
  /** Whether the k-th buy item's toy costs exactly k (the rest cost less than k). */
  exact: boolean[];
  friends: Friend[];
  purseN: number[];
  jars: JarSetup[];
  situations: Situation[];
  packs: PackScene[];
  names: Coin[];
  /** Coin Sort · sort: the coin sequences, all different (every kind at least once). */
  sorts: Coin[][];
}
const planCache = new Map<string, BandPlan>();
const rotate = <T,>(list: readonly T[], by: number): T[] => (list.length ? list.map((_, i) => list[(i + by) % list.length]!) : []);
/** Which items of a band (by index) need an answer toy: Penny Pay and What Can We Buy?, in index order. */
const toyItems = (level: number) => Array.from({ length: BAND - 1 }, (_, i) => kindAt(level, i)).filter((m) => m === "pay" || m === "buy").length;
export function bandPlan(level: number, band: GeneratorBand): BandPlan {
  const roundSeed = band.round ?? band.seed;
  const key = `${level}:${band.seed}:${roundSeed}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const lv = PS_LEVELS[level]!;
  const r = createRng((roundSeed ^ 0x9e37) >>> 0);
  const b = createRng((band.seed ^ 0x51c3) >>> 0);
  // answer toys: one round-wide shuffle, five places per level (at most five answer toys a band), so neighbouring levels never share one
  const toys = rotate(r.shuffle([...TOYS]), level * 5);
  const nAnswer = toyItems(level);
  // a round that starts with the tutorial (level 0) can climb to level 2: the tutorial's ball is never paid for or bought there
  const answerPool = level <= 2 ? toys.filter((t) => t !== TUTORIAL_TOY) : toys;
  const answerToys = answerPool.slice(0, nAnswer);
  const otherToys = b.shuffle(TOYS.filter((t) => !answerToys.includes(t)));
  // pay amounts: a shuffled run of 1..max, so no amount appears more than twice in a band (§J1.4)
  const payN = [...b.shuffle(Array.from({ length: lv.payMax }, (_, i) => i + 1)), ...b.shuffle(Array.from({ length: lv.payMax }, (_, i) => i + 1))];
  const buyK = b.shuffle([2, 3, 4, 5]);
  const exactStart = b.int(0, 1);
  r.shuffle([...JAR_SETUPS]); // (kept so the shuffles below stay as they were; the jars come from jarRound)
  const sit = r.shuffle([...SITUATIONS]);
  const friends = r.shuffle([...FRIENDS]);
  // Picnic Packing · pack (level 7 only) takes the rain-and-mud scene or a situation the need items of levels 5–7 never
  // reach (they take places 10, 11, 0, 1 and 2 of the round's situation list: level × 2 + occurrence)
  const packs = r.shuffle<PackScene>(["rainmud", ...sit.slice(3, 10)]);
  const names = r.shuffle<Coin>(lv.name.kinds === 2 ? ["penny", "quarter"] : [...COINS]);
  const plan: BandPlan = {
    answerToys,
    otherToys,
    payN,
    buyK,
    exact: [0, 1, 2].map((k) => (k + exactStart) % 2 === 0),
    friends: rotate(friends, level * 2),
    purseN: b.shuffle([2, 3, 4]),
    jars: jarRound(roundSeed)[level]!,
    situations: rotate(sit, level * 2),
    packs,
    names: rotate(names, level),
    sorts: sortPlan(roundSeed, level),
  };
  if (planCache.size > 500) planCache.clear();
  planCache.set(key, plan);
  return plan;
}
/**
 * The round's jars, level by level: one shuffle per round, and each level takes the next unused setups that fit it (at
 * most 7 jar items in all eight bands, from 13 setups), so no jar repeats anywhere in a round. Cached per round seed.
 */
const jarCache = new Map<number, JarSetup[][]>();
function jarRound(roundSeed: number): JarSetup[][] {
  const hit = jarCache.get(roundSeed);
  if (hit) return hit;
  const list = createRng((roundSeed ^ 0x7a11) >>> 0).shuffle([...JAR_SETUPS]);
  const used = new Set<JarSetup>();
  const out = PS_LEVELS.map((lv, level) => {
    const want = Array.from({ length: BAND - 1 }, (_, i) => kindAt(level, i)).filter((m) => m === "jar").length;
    const mine: JarSetup[] = [];
    for (const s of list) {
      if (mine.length >= want) break;
      if (!used.has(s) && s.m <= lv.jarMax) {
        used.add(s);
        mine.push(s);
      }
    }
    return mine;
  });
  if (jarCache.size > 500) jarCache.clear();
  jarCache.set(roundSeed, out);
  return out;
}
/** Every coin sequence of length n over the kinds with each kind at least once (cached). */
const seqCache = new Map<string, Coin[][]>();
export function sortSequences(kinds: readonly Coin[], n: number): Coin[][] {
  const key = `${kinds.join(",")}:${n}`;
  const hit = seqCache.get(key);
  if (hit) return hit;
  let seqs: Coin[][] = [[]];
  for (let i = 0; i < n; i++) seqs = seqs.flatMap((q) => kinds.map((c) => [...q, c]));
  const out = seqs.filter((q) => kinds.every((c) => q.includes(c)));
  seqCache.set(key, out);
  return out;
}
/**
 * The round's coin sequences for a level: one shuffle per round and coin set (levels with the same kinds and count share
 * it, from their own offset), so no sort repeats in a band or across the levels a round steps through.
 */
function sortPlan(roundSeed: number, level: number): Coin[][] {
  const spec = PS_LEVELS[level]!.sort;
  const kinds: readonly Coin[] = spec.kinds === 2 ? ["penny", "quarter"] : COINS;
  const r = createRng((roundSeed ^ (0x3c6e + spec.kinds * 31 + spec.n)) >>> 0);
  return rotate(r.shuffle(sortSequences(kinds, spec.n)), level * 4);
}
/** The kind of item at a band index (index 7, the last, is always Closing Time). */
export const kindAt = (level: number, index: number): Mode => {
  const i = index % BAND;
  if (i === BAND - 1) return "count";
  const kinds = PS_LEVELS[level]!.kinds;
  return kinds[i % kinds.length]!;
};
/** How many items of this index's kind came before it in the band. */
const occurrence = (level: number, index: number) => {
  const i = index % BAND;
  const mode = kindAt(level, i);
  let k = 0;
  for (let j = 0; j < i; j++) if (kindAt(level, j) === mode) k++;
  return k;
};
/** How many toy-needing items (pay or buy) came before this one in the band. */
const toyOccurrence = (level: number, index: number) => {
  const i = index % BAND;
  let k = 0;
  for (let j = 0; j < i; j++) if (kindAt(level, j) === "pay" || kindAt(level, j) === "buy") k++;
  return k;
};
const planOf = (level: number, rng: Rng, band?: GeneratorBand) => bandPlan(level, band ?? { seed: rng.int(1, 1e9) });
const nth = <T,>(list: readonly T[], k: number, rng: Rng): T => list[k % list.length] ?? rng.pick(list);

// ---------------------------------------------------------------- Penny Pay · pay (tap pennies onto the counter, one per dot; Pay)

export function payExercise(level: number, rng: Rng, index: number, band?: GeneratorBand, forced?: { toy: Toy; n: number }): Gen {
  const plan = planOf(level, rng, band);
  const toy = forced?.toy ?? nth(plan.answerToys, toyOccurrence(level, index), rng);
  const n = forced?.n ?? nth(plan.payN, occurrence(level, index), rng);
  const purse = purseSize(n);
  const dots = plural(n, "dot", "dots");
  const pennies = plural(n, "penny", "pennies");
  return {
    ...base(rng, "pay"),
    id: forced ? "ps-pay-tutorial" : `ps-pay-${toy}-${n}-l${level}n${index}`,
    skillId: SKILL.exchange,
    objective: "Pay for a toy with one play penny for each dot on its price tag",
    answer: { kind: "number", value: n },
    objectKind: "penny",
    poolSize: purse,
    params: { mode: MODES.indexOf("pay"), n, toy: TOYS.indexOf(toy), purse },
    prompt: forced
      ? { line: "ps.prompt.tutorial", text: "This ball has 2 dots. Put 2 pennies on the counter, then tap Pay!" }
      : n === 1
        ? { line: "ps.prompt.pay.one", text: "This toy has 1 dot. Pay 1 penny!" }
        : { line: "ps.prompt.pay", vars: { n }, text: `This toy has ${n} dots. Pay ${n} pennies!` },
    a11yDescription: `A friend brings the ${TOY_NAME[toy]} to the counter. Its price tag has ${dots}, and the counter has a place for a penny next to each dot. The purse holds ${purse} play pennies. Put ${pennies} on the counter, one for each dot, then press Pay.`,
  };
}

// ---------------------------------------------------------------- Penny Pay · purse (levels 0–1: count a friend's 2–4 pennies)

/** The three number cards around n (always 1–10, so every card's dots match its numeral; ascending; which one is right varies). */
export const MAX_CARD = 10;
function countChoices(rng: Rng, n: number): number[] {
  const starts = [n - 2, n - 1, n].filter((s) => s >= 1 && s + 2 <= MAX_CARD);
  const s = rng.pick(starts);
  return [s, s + 1, s + 2];
}
export function purseExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const friend = nth(plan.friends, occurrence(level, index), rng);
  const n = nth(plan.purseN, occurrence(level, index), rng);
  const choices = countChoices(rng, n);
  const name = FRIEND_NAME[friend];
  return {
    ...base(rng, "purse"),
    id: `ps-purse-${friend}-${n}-l${level}n${index}`,
    skillId: SKILL.exchange,
    objective: "Count the play pennies a friend brings to the shop, touching each one once",
    answer: { kind: "number", value: n, choices },
    objectKind: "penny",
    layout: "row",
    params: { mode: MODES.indexOf("purse"), n, friend: FRIENDS.indexOf(friend), layout: 0 },
    prompt: { line: "ps.prompt.purse", vars: { friend: name }, text: `How many pennies are in ${name}'s purse?` },
    a11yDescription: `${name} opens a purse at the shop counter. ${plural(n, "play penny is", "play pennies are")} in a row. Touch each penny once to count it, then choose the number: ${choices.join(", ")}.`,
  };
}

// ---------------------------------------------------------------- Coin Sort · sort (each coin into its own till slot; Ready)

export function sortExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const spec = PS_LEVELS[level]!.sort;
  const kinds: readonly Coin[] = spec.kinds === 2 ? ["penny", "quarter"] : COINS;
  // every kind at least once (planned per round, no sequence twice); slots take many coins, so the last coin is never free
  const coins = band ? nth(planOf(level, rng, band).sorts, occurrence(level, index), rng) : rng.shuffle([...kinds, ...Array.from({ length: spec.n - kinds.length }, () => rng.pick(kinds))]);
  const items: AnswerOption[] = coins.map((c, i) => ({ id: `c${i + 1}`, art: coinArt(c), say: `ps.look.${c}` }));
  // slots in the till in size order, smallest first (the till is drawn like a real cash tray: one place per coin)
  const slots = [...kinds].sort((a, b) => COIN_MM[a] - COIN_MM[b]);
  const targets: AnswerOption[] = slots.map((c) => ({ id: c, art: coinArt(c) }));
  const pairs = Object.fromEntries(coins.map((c, i) => [`c${i + 1}`, c]));
  return {
    ...base(rng, "sort"),
    id: `ps-sort-${spec.kinds}-${coins.map((c) => c[0]).join("")}-l${level}n${index}`,
    skillId: SKILL.identify,
    objective: spec.kinds === 2 ? "Tell the penny and the quarter apart by color, size and edge, and sort them into the cash register" : "Tell the four US coins apart by color, size and edge, and sort them into the cash register",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "till",
    params: { mode: MODES.indexOf("sort"), kinds: spec.kinds, n: spec.n },
    prompt: { line: "ps.prompt.sort", text: "Put each coin in its own place in the cash register." },
    a11yDescription: `${spec.n} play coins to sort: ${coins.map((c, i) => `coin ${i + 1}, ${lookWords(c)}`).join("; ")}. The cash register has ${slots.length} places, each with the outline of one kind of coin: ${slots.map(slotWords).join("; ")}. Put each coin in its place, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Coin Sort · name ("Which one is the penny?" 3 coins)

export function nameExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const target = nth(plan.names, occurrence(level, index), rng);
  const confusable = CONFUSABLE[target];
  const third = rng.pick(COINS.filter((c) => c !== target && c !== confusable));
  const coins = rng.shuffle([target, confusable, third]);
  const options: AnswerOption[] = coins.map((c, i) => ({ id: `o${i + 1}`, art: coinArt(c), say: `ps.look.${c}` }));
  const correct = options[coins.indexOf(target)]!.id;
  return {
    ...base(rng, "name"),
    id: `ps-name-${target}-${confusable}-${third}-l${level}n${index}`,
    skillId: SKILL.identify,
    objective: "Name a US coin from its color, size and edge: penny, nickel, dime or quarter",
    answer: { kind: "choice", correct, options },
    // a neutral icon (a plain coin outline): the prompt pill must never show the coin being asked for
    objectKind: "coins",
    params: { mode: MODES.indexOf("name"), target: COINS.indexOf(target), kinds: PS_LEVELS[level]!.name.kinds },
    prompt: { line: `ps.prompt.name.${target}`, text: `Which one is the ${target}?` },
    a11yDescription: `Three play coins, drawn at their real sizes compared with each other: ${coins.map((c, i) => `coin ${i + 1}, ${lookWords(c)}`).join("; ")}. Choose the ${target}.`,
  };
}

// ---------------------------------------------------------------- What Can We Buy? (k pennies in a friend's purse; one toy costs ≤ k)

export function buyExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const occ = occurrence(level, index);
  const k = nth(plan.buyK, occ, rng);
  const friend = nth(plan.friends, occ + 1, rng);
  const toy = nth(plan.answerToys, toyOccurrence(level, index), rng);
  const exact = plan.exact[occ % plan.exact.length]!;
  const price = exact ? k : rng.int(Math.max(1, k - 2), k - 1);
  // the two dearer toys cost k + 1 to k + 3, both different
  const dearer = rng.shuffle([k + 1, k + 2, k + 3]).slice(0, 2);
  const others = plan.otherToys.slice(occ * 2, occ * 2 + 2);
  const opts = rng.shuffle([{ toy, price }, { toy: others[0] ?? "kite", price: dearer[0]! }, { toy: others[1] ?? "drum", price: dearer[1]! }]);
  const options: AnswerOption[] = opts.map((o, i) => ({ id: `o${i + 1}`, art: toyArt(o.toy, o.price), say: `ps.name.${o.toy}` }));
  const correct = options[opts.findIndex((o) => o.toy === toy)]!.id;
  const name = FRIEND_NAME[friend];
  return {
    ...base(rng, "buy"),
    id: `ps-buy-${friend}-${k}-${toy}${price}-l${level}n${index}`,
    skillId: SKILL.exchange,
    objective: "Tell which toy there are enough pennies for: a penny for every dot on its tag",
    answer: { kind: "choice", correct, options },
    objectKind: "purse",
    params: { mode: MODES.indexOf("buy"), k, friend: FRIENDS.indexOf(friend), toy: TOYS.indexOf(toy), price },
    prompt: { line: "ps.prompt.buy", vars: { friend: name, k }, text: `${name} has ${k} pennies. Which toy can ${name} buy?` },
    a11yDescription: `${name}'s purse has ${k} play pennies. Three toys with price tags: ${opts.map((o) => `the ${TOY_NAME[o.toy]}, ${plural(o.price, "dot", "dots")}`).join("; ")}. Choose the toy ${name} has enough pennies for.`,
  };
}

// ---------------------------------------------------------------- Saving Jar (how many more days until the jar is full?)

export function jarExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const s = nth(plan.jars, occurrence(level, index), rng);
  const choices = jarChoices(s);
  const empty = s.m - s.f;
  return {
    ...base(rng, "jar"),
    id: `ps-jar-${s.m}-${s.f}-l${level}n${index}`,
    skillId: SKILL.wait,
    objective: "See that saving one penny each day fills a jar: count the days until it is full",
    answer: { kind: "number", value: empty, choices },
    objectKind: "jar",
    params: { mode: MODES.indexOf("jar"), m: s.m, f: s.f },
    prompt: { line: "ps.prompt.jar", text: "Budge saves one penny each day. How many more days until the jar is full?" },
    a11yDescription: `Budge's saving jar has ${s.m} penny spaces, with a star at the top. ${plural(s.f, "space already has a penny", "spaces already have pennies")}, and ${plural(empty, "space is", "spaces are")} still empty, drawn as dotted circles. Budge saves one penny each day. Choose how many more days until the jar is full: ${choices.join(", ")}.`,
  };
}

// ---------------------------------------------------------------- Picnic Packing · need (what do we need for this situation?)

export function needExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const sit = nth(plan.situations, occurrence(level, index), rng);
  const S = SITUATION[sit];
  const extras = rng.shuffle(extrasFor(sit)).slice(0, 2);
  const things = rng.shuffle([S.need, ...extras]);
  const options: AnswerOption[] = things.map((t, i) => ({ id: `o${i + 1}`, art: thingArt(t), say: `ps.name.${t}` }));
  const correct = options[things.indexOf(S.need)]!.id;
  return {
    ...base(rng, "need"),
    id: `ps-need-${sit}-${extras.join("-")}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Pick what we need for a situation, with fun extras treated as fine",
    answer: { kind: "choice", correct, options },
    objectKind: sit,
    params: { mode: MODES.indexOf("need"), sit: SITUATIONS.indexOf(sit) },
    prompt: { line: `ps.prompt.need.${sit}`, text: NEED_PROMPT[sit] },
    a11yDescription: `${S.scene} Three things: ${things.map(withArticle).join(", ")}. Choose what we need to ${S.job}.`,
  };
}
export const NEED_PROMPT: Record<Situation, string> = Object.fromEntries(SITUATIONS.map((s) => [s, `${SITUATION[s].say}. What do we need to ${SITUATION[s].job}?`])) as Record<Situation, string>;

// ---------------------------------------------------------------- Picnic Packing · pack (level 7: Need it or Fun extra? two bags; Ready)

export function packExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const scene = band ? nth(plan.packs, occurrence(level, index), rng) : rng.pick(PACK_SCENES);
  const needs = packNeeds(scene);
  const extras = rng.shuffle(packExtras(scene)).slice(0, 4 - needs.length);
  const things = rng.shuffle([...needs, ...extras]);
  const items: AnswerOption[] = things.map((t, i) => ({ id: `i${i + 1}`, art: thingArt(t), say: `ps.name.${t}` }));
  const targets: AnswerOption[] = BAGS.map((b) => ({ id: b, art: bagArt(b), say: `ps.name.bag.${b}` }));
  const pairs = Object.fromEntries(things.map((t, i) => [`i${i + 1}`, needs.includes(t) ? "need" : "extra"]));
  return {
    ...base(rng, "pack"),
    id: `ps-pack-${scene}-${extras.join("-")}-l${level}n${index}`,
    skillId: SKILL.needs,
    objective: "Sort things for a situation into what we need and fun extras",
    answer: { kind: "match", pairs, items, targets },
    objectKind: scene,
    params: { mode: MODES.indexOf("pack"), scene: PACK_SCENES.indexOf(scene) },
    prompt: { line: `ps.prompt.pack.${scene}`, text: `${PACK_SAY[scene]}. Need it, or a fun extra? Put each one in a bag.` },
    a11yDescription: `${scene === "rainmud" ? "It's raining at the picnic, and the path is muddy." : SITUATION[scene].scene} Two bags: Need it, a backpack, and Fun extra, a party bag. Four things: ${things.map((t) => THING_NAME[t]).join(", ")}. Put each one in its bag, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Closing Time (finale): count the pennies in the till

export function countExercise(level: number, rng: Rng, index: number): Gen {
  const spec = PS_LEVELS[level]!.count;
  // Closing Time counts from 5, a friend's purse 2–4: no counting item repeats in a round (content review M3)
  const n = rng.int(spec.min, spec.max);
  const choices = countChoices(rng, n);
  const where = spec.layout === "row" ? "in a row" : spec.layout === "rows" ? "in two rows" : "all over the counter";
  return {
    ...base(rng, "count"),
    id: `ps-count-${n}-${spec.layout}-l${level}n${index}`,
    skillId: SKILL.exchange,
    objective: "Count the pennies from the cash register at closing time, touching each one once",
    answer: { kind: "number", value: n, choices },
    objectKind: "penny",
    layout: spec.layout === "row" ? "row" : "scatter",
    closer: true,
    params: { mode: MODES.indexOf("count"), n, layout: COUNT_LAYOUTS.indexOf(spec.layout) },
    prompt: { line: "ps.prompt.count", text: "Closing time! How many pennies are in the cash register?" },
    a11yDescription: `Closing time. Budge tips the cash register's pennies onto the counter: ${plural(n, "play penny", "play pennies")} ${where}. Touch each penny once to count it, then choose the number: ${choices.join(", ")}.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generatePretendShop: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  switch (kindAt(level, index)) {
    case "pay":
      return payExercise(level, rng, index, band);
    case "purse":
      return purseExercise(level, rng, index, band);
    case "sort":
      return sortExercise(level, rng, index, band);
    case "name":
      return nameExercise(level, rng, index, band);
    case "buy":
      return buyExercise(level, rng, index, band);
    case "jar":
      return jarExercise(level, rng, index, band);
    case "need":
      return needExercise(level, rng, index, band);
    case "pack":
      return packExercise(level, rng, index, band);
    case "count":
      return countExercise(level, rng, index);
  }
};

/** The authored tutorial: a ball with 2 dots, pay 2 pennies (the pointing hand shows the first penny). */
export const tutorialPay = (rng: Rng) => payExercise(0, rng, 0, undefined, { toy: TUTORIAL_TOY, n: 2 });

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "pay";
export const nOf = (ex: Pick<Exercise, "params">): number => ex.params?.n ?? 1;
export const toyOfEx = (ex: Pick<Exercise, "params">): Toy => TOYS[ex.params?.toy ?? 0] ?? "ball";
export const friendOf = (ex: Pick<Exercise, "params">): Friend => FRIENDS[ex.params?.friend ?? 0] ?? "bobbo";
export const targetCoin = (ex: Pick<Exercise, "params">): Coin => COINS[ex.params?.target ?? 0] ?? "penny";
export const situationOf = (ex: Pick<Exercise, "params">): Situation => SITUATIONS[ex.params?.sit ?? 0] ?? "rain";
export const packSceneOf = (ex: Pick<Exercise, "params">): PackScene => PACK_SCENES[ex.params?.scene ?? 0] ?? "rain";
export const jarOf = (ex: Pick<Exercise, "params">): JarSetup => ({ m: ex.params?.m ?? 4, f: ex.params?.f ?? 1 });
export const layoutOf = (ex: Pick<Exercise, "params">): CountLayout => COUNT_LAYOUTS[ex.params?.layout ?? 0] ?? "row";
export const sortKindsOf = (ex: Pick<Exercise, "params">): 2 | 4 => (ex.params?.kinds === 4 ? 4 : 2);
