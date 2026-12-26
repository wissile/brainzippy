/**
 * Budge's Three Jars — the world's data and its checkers. PURE (no React, no DOM): the generator, the boards, the hints
 * and the unit tests all read these tables, so what is drawn, what is said and what is right agree.
 *
 *  - Money is always integer CENTS. Up to $1 an amount shows as "45¢"; from $1 it shows as "$1.00" (2.MD.8 uses both).
 *  - House coins: the real relative sizes, colour family and edge of US coins (US Mint coin specifications, M12), with
 *    original Market Square emblems on the emblem face (acorn, shell, star, sun) and the value on the value face. They
 *    copy no US Mint design: no portrait, building, eagle, shield, torch or flag, and no numeral on the emblem face.
 *  - Toy Fair toys and Packing Time things: original drawings, no brands or characters. A toy's size is never linked
 *    to its price.
 *  - Every price, rate and goal is a game number.
 * Rationale and sources: docs/worlds/three-jars.md, docs/curriculum/money.md J2 and J6.
 */

// ---------------------------------------------------------------- coins

export type Coin = 1 | 5 | 10 | 25;
export const COINS: readonly Coin[] = [1, 5, 10, 25];
/** Biggest value first (how the jars are stacked from level 7, and how Puff counts). */
export const BIG_FIRST: readonly Coin[] = [25, 10, 5, 1];
export type Emblem = "acorn" | "shell" | "star" | "sun";
export interface CoinInfo {
  name: string;
  plural: string;
  /** US Mint diameter in millimetres (M12): dime 17.91 < penny 19.05 < nickel 21.21 < quarter 24.26. */
  mm: number;
  metal: "copper" | "silver";
  /** Plain (smooth) or reeded (ridged) edge (M12). */
  edge: "smooth" | "ridged";
  emblem: Emblem;
  /** The size word used in labels by look (compared with the other three coins). */
  size: string;
}
export const COIN: Record<Coin, CoinInfo> = {
  1: { name: "penny", plural: "pennies", mm: 19.05, metal: "copper", edge: "smooth", emblem: "acorn", size: "small" },
  5: { name: "nickel", plural: "nickels", mm: 21.21, metal: "silver", edge: "smooth", emblem: "shell", size: "big" },
  10: { name: "dime", plural: "dimes", mm: 17.91, metal: "silver", edge: "ridged", emblem: "star", size: "tiny" },
  25: { name: "quarter", plural: "quarters", mm: 24.26, metal: "silver", edge: "ridged", emblem: "sun", size: "biggest" },
};
/**
 * A coin's drawn diameter in px, true to scale. The dime (the smallest) is `dimePx` (≥ 64 for under-7s), so the penny
 * is ≈ 68, the nickel ≈ 76 and the quarter ≈ 87 px when the dime is 64.
 */
export const coinPx = (c: Coin, dimePx = 64): number => Math.round((dimePx * COIN[c].mm) / COIN[10].mm);
/** How a coin looks, without its name or value (emblem-face labels must not give the answer). */
export const lookWords = (c: Coin): string => `${COIN[c].size}, ${COIN[c].metal}, ${COIN[c].edge} edge, with ${COIN[c].emblem === "acorn" ? "an" : "a"} ${COIN[c].emblem}`;
export const coinWords = (c: Coin): string => `${COIN[c].name}, ${words(c)}`;
export const isCoin = (v: number): v is Coin => v === 1 || v === 5 || v === 10 || v === 25;

// ---------------------------------------------------------------- formatting

/** "7¢" under a dollar, "$1.00" from a dollar up. */
export function fmt(cents: number): string {
  const c = Math.abs(Math.round(cents));
  if (c < 100) return `${c}¢`;
  return `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
}
/** Screen-reader and caption words: "7 cents", "1 dollar", "3 dollars and 50 cents". */
export function words(cents: number): string {
  const c = Math.abs(Math.round(cents));
  const d = Math.floor(c / 100);
  const r = c % 100;
  const dp = d === 1 ? "1 dollar" : `${d} dollars`;
  const cp = r === 1 ? "1 cent" : `${r} cents`;
  if (d === 0) return cp;
  return r === 0 ? dp : `${dp} and ${cp}`;
}
/** The voice line that says an amount (counting voice): 1 cent, 2–99 cents, one dollar. Null outside 1–100. */
export function centsLine(cents: number): { line: string; vars: Record<string, number> } | null {
  if (cents === 1) return { line: "tj.cent", vars: {} };
  if (cents >= 2 && cents <= 99) return { line: "tj.cents", vars: { c: cents } };
  if (cents === 100) return { line: "tj.dollar", vars: {} };
  return null;
}

// ---------------------------------------------------------------- jars of coins

/** A collection of coins: how many of each kind. */
export type Jar = Readonly<Record<Coin, number>>;
export const EMPTY: Jar = { 1: 0, 5: 0, 10: 0, 25: 0 };
export const jarOf = (part: Partial<Record<Coin, number>>): Jar => ({ ...EMPTY, ...part });
export const value = (j: Jar): number => COINS.reduce((s, c) => s + c * j[c], 0);
export const count = (j: Jar): number => COINS.reduce((s, c) => s + j[c], 0);
export const kinds = (j: Jar): Coin[] => BIG_FIRST.filter((c) => j[c] > 0);
/** The coins one by one, biggest value first (Puff's counting order). */
export const coinList = (j: Jar): Coin[] => BIG_FIRST.flatMap((c) => Array.from({ length: j[c] }, () => c));
/** Running totals while counting biggest first: 4 dimes and a penny → 10, 20, 30, 40, 41. */
export const runningTotals = (j: Jar): number[] => {
  let s = 0;
  return coinList(j).map((c) => (s += c));
};
/** "4 dimes and 2 nickels" (never the total). */
export function jarWords(j: Jar): string {
  const parts = kinds(j).map((c) => `${j[c]} ${j[c] === 1 ? COIN[c].name : COIN[c].plural}`);
  if (parts.length === 0) return "no coins";
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}
export const jarKey = (j: Jar): string => COINS.map((c) => j[c]).join(".");
/** Jar params: j1, j5, j10, j25. */
export const jarParams = (j: Jar, prefix = "j") => Object.fromEntries(COINS.map((c) => [`${prefix}${c}`, j[c]]));
export const jarFromParams = (p: Readonly<Record<string, number>> | undefined, prefix = "j"): Jar => jarOf(Object.fromEntries(COINS.map((c) => [c, p?.[`${prefix}${c}`] ?? 0])));

// ---------------------------------------------------------------- Toy Fair toys

export type ToyId =
  | "guitar" | "comic" | "glow" | "beachball" | "bucket" | "boat" | "duck" | "wand" | "car"
  | "ball" | "partyhat" | "binoculars" | "kazoo" | "yoyo" | "jumprope" | "drum" | "top" | "pinwheel";
/** 18 original toys (no brands, no characters). The big kite is Bobbo's saving goal, so it is never a Toy Fair toy. */
export const TOYS: Record<ToyId, string> = {
  guitar: "toy guitar", comic: "comic book", glow: "glow stickers", beachball: "beach ball", bucket: "pail and shovel",
  boat: "toy boat", duck: "toy duck", wand: "bubble wand", car: "toy car", ball: "ball", partyhat: "party hat",
  binoculars: "toy binoculars", kazoo: "kazoo", yoyo: "yo-yo", jumprope: "jump rope", drum: "toy drum", top: "spinning top", pinwheel: "pinwheel",
};
export const TOY_IDS = Object.keys(TOYS) as ToyId[];

// ---------------------------------------------------------------- Packing Time

export type ThingId =
  | "jacket" | "sleepingbag" | "bottle" | "flashlight" | "sunhat" | "sunscreen" | "raincoat" | "boots" | "backpack"
  | "lunchbox" | "basket" | "blanket" | "shoes" | "map" | "sneakers"
  | "kite" | "guitar" | "comic" | "glow" | "beachball" | "bucket" | "boat" | "duck" | "wand" | "car" | "stickers"
  | "ball" | "partyhat" | "binoculars" | "kazoo";
export const THINGS: Record<ThingId, string> = {
  jacket: "warm jacket", sleepingbag: "sleeping bag", bottle: "water bottle", flashlight: "flashlight", sunhat: "sun hat",
  sunscreen: "sunscreen", raincoat: "raincoat", boots: "boots", backpack: "backpack", lunchbox: "lunch box",
  basket: "food basket", blanket: "picnic blanket", shoes: "walking shoes", map: "map", sneakers: "sneakers",
  kite: "kite", guitar: "toy guitar", comic: "comic book", glow: "glow stickers", beachball: "beach ball",
  bucket: "pail and shovel", boat: "toy boat", duck: "toy duck", wand: "bubble wand", car: "toy car",
  stickers: "sticker sheet", ball: "ball", partyhat: "party hat", binoculars: "toy binoculars", kazoo: "kazoo",
};
export type TripId = "cold" | "beach" | "rain" | "school" | "picnic" | "hike";
export interface Trip {
  /** The trip in a child's words (the prompt: "{Camping on a cold night}! Sort: need, or fun extra?"). */
  phrase: string;
  needs: readonly ThingId[];
  extras: readonly ThingId[];
  /**
   * Things that could be argued either way for this trip (a blanket on a cold night, snacks on a hike). They are never
   * offered with it (J2.3), so no card has two defensible bins.
   */
  excluded: readonly string[];
}
/**
 * The trip table (money.md J2.3, tightened in the content review M4): every need passes the game's own test, "could
 * the trip work without it?", without debate; arguable things (a picnic blanket, a map, a sun hat, a lunch box, which
 * assumes a packed lunch) are excluded, never offered. Fun extras are drawn as cheerfully as needs; no line calls them bad.
 */
export const TRIPS: Record<TripId, Trip> = {
  cold: { phrase: "camping on a cold night", needs: ["jacket", "sleepingbag", "bottle", "flashlight"], extras: ["kite", "guitar", "comic", "glow"], excluded: ["blanket", "snacks"] },
  beach: { phrase: "a day at the beach", needs: ["sunscreen", "bottle"], extras: ["beachball", "bucket", "boat"], excluded: ["sunhat", "snacks", "towel"] },
  rain: { phrase: "a rainy walk", needs: ["raincoat", "boots"], extras: ["duck", "wand"], excluded: ["umbrella hat"] },
  school: { phrase: "a school morning", needs: ["backpack", "sneakers"], extras: ["car", "stickers"], excluded: ["bottle", "lunchbox"] },
  picnic: { phrase: "a picnic in the park", needs: ["basket", "bottle"], extras: ["kite", "ball", "partyhat"], excluded: ["blanket"] },
  hike: { phrase: "a hike up the hill", needs: ["shoes", "bottle"], extras: ["binoculars", "kazoo"], excluded: ["map", "snacks", "hat"] },
};
export const TRIP_IDS = Object.keys(TRIPS) as TripId[];
/** Is a thing a need for this trip? (null: not on the trip's row, never offered). */
export function binOf(trip: TripId, thing: ThingId): "need" | "fun" | null {
  if (TRIPS[trip].needs.includes(thing)) return "need";
  if (TRIPS[trip].extras.includes(thing)) return "fun";
  return null;
}

// ---------------------------------------------------------------- Split the Jars

export type JarName = "save" | "spend" | "share";
export const JARS: readonly JarName[] = ["save", "spend", "share"];
export const JAR_WORD: Record<JarName, string> = { save: "Save", spend: "Spend", share: "Share" };
/** A picture plan: parts per jar (Share always has one part when it is in the plan; halves have no Share jar). */
export interface Plan { save: number; spend: number; share: number }
export const HALVES: Plan = { save: 1, spend: 1, share: 0 };
export const PLANS: readonly Plan[] = [{ save: 2, spend: 1, share: 1 }, { save: 1, spend: 1, share: 1 }, { save: 3, spend: 1, share: 1 }];
/** Three equal parts (1 : 1 : 1) come first (Share appears, and stays equal); the unequal plans come later. */
export const EQUAL_PLAN = 1;
export const UNEQUAL_PLANS: readonly number[] = [0, 2];
export const partsOf = (p: Plan): number => p.save + p.spend + p.share;
export const jarsOf = (p: Plan): JarName[] => JARS.filter((j) => p[j] > 0);
/**
 * The split: T = parts × k coins of one kind. Each part is k coins, so jar j gets plan[j] × k coins (its value in cents
 * is that times the coin). Returns null when T isn't a whole number of parts (never generated).
 */
export function split(plan: Plan, coin: Coin, total: number): Record<JarName, number> | null {
  const parts = partsOf(plan);
  if (total % parts !== 0) return null;
  const k = total / parts;
  return { save: plan.save * k * coin, spend: plan.spend * k * coin, share: plan.share * k * coin };
}
export const planWords = (p: Plan): string => jarsOf(p).map((j) => `${JAR_WORD[j]}: ${p[j]} ${p[j] === 1 ? "part" : "parts"}`).join(", ");

// ---------------------------------------------------------------- Goal Chart

/**
 * A saver: a head start S (cents), a rate R (cents a week) and a goal G (cents). Whole weeks only: (G − S) is a
 * multiple of R, so the answer is w = (G − S) ÷ R.
 */
export interface Saver { start: number; rate: number; goal: number }
export const weeksTo = (s: Saver): number => (s.goal - s.start) / s.rate;
export const savedAfter = (s: Saver, week: number): number => s.start + s.rate * week;
/** The goal chart's columns: weeks 1..N (N leaves a week or two past the goal, so the chart has to be read). */
export const chartWeeks = (w: number): number => Math.min(12, w + 2);
/**
 * The chart's unit: one drawn coin or toy note per unit, so the picture counts true. One coin a week: a coin per coin.
 * 10¢ a week: a dime per 10¢. Dollars (and both race charts): one $1 note per dollar, whatever the weekly amount.
 */
export const chartUnit = (rate: number): number => (rate === 1 ? 1 : rate < 100 ? 10 : 100);
/** The two race charts' shared top: the most either saver has by the last week shown (the same scale for both). */
export const raceTop = (a: Saver, b: Saver, weeks: number): number => Math.max(a.goal, savedAfter(a, weeks), savedAfter(b, weeks));
/** How many coins or notes a column draws for an amount (always whole: every amount is a whole number of units). */
export const unitsFor = (have: number, unit: number): number => have / unit;
/** Who reaches the goal first (two savers): "bobbo", "rumble" or "same" (the same week). */
export function race(a: Saver, b: Saver): "bobbo" | "rumble" | "same" {
  const wa = weeksTo(a);
  const wb = weeksTo(b);
  return wa < wb ? "bobbo" : wb < wa ? "rumble" : "same";
}
