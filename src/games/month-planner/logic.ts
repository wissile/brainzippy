import type { Exercise } from "../../engine/types";

/**
 * Budge's Month Planner — pure logic shared by the generator, hints, boards and tests (no React). All money is integer
 * cents: amounts, plans, unit prices, calendars and interest. Typed answers are dollars (the board converts with
 * `toCents`), and every check compares cents exactly.
 * Inner games and their modes (each item's mode is `params.m`, an index into MODES):
 *   payday     Payday              hours (the hours drawn as dollar chips) · gross (the time card only) · takehome
 *   envelopes  Envelope Planner    fits · left
 *   bestbuy    Best Buy            unit (2 or 3 sizes) · sale
 *   storm      Storm Surprise      fund · short
 *   choice     Opportunity Cost    oppcost
 *   seed       Seed Bank           interest · total · payer · bank
 *   review     Month-End Review    enough · fix · leftover · surprise · where (the finale, an engine closer)
 */
export const MODES = [
  "hours", "gross", "takehome",
  "fits", "left",
  "unit", "sale",
  "fund", "short",
  "oppcost",
  "interest", "total", "payer", "bank",
  "enough", "fix", "leftover", "surprise", "where",
] as const;
export type Mode = (typeof MODES)[number];
export type Game = "payday" | "envelopes" | "bestbuy" | "storm" | "choice" | "seed" | "review";
export const GAME_OF: Record<Mode, Game> = {
  hours: "payday", gross: "payday", takehome: "payday",
  fits: "envelopes", left: "envelopes",
  unit: "bestbuy", sale: "bestbuy",
  fund: "storm", short: "storm",
  oppcost: "choice",
  interest: "seed", total: "seed", payer: "seed", bank: "seed",
  enough: "review", fix: "review", leftover: "review", surprise: "review", where: "review",
};
export const GAME_TITLE: Record<Game, string> = {
  payday: "Payday", envelopes: "Envelope Planner", bestbuy: "Best Buy", storm: "Storm Surprise", choice: "Opportunity Cost", seed: "Seed Bank", review: "Month-End Review",
};
export const FINALES: readonly Mode[] = ["enough", "fix", "leftover", "surprise", "where"];
export const p = (ex: Pick<Exercise, "params">, k: string, d = 0) => ex.params?.[k] ?? d;
export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[p(ex, "m")] ?? "gross";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[modeOf(ex)];

// ---------------------------------------------------------------- money (integer cents)

const isCents = (c: number) => Number.isInteger(c);
const need = (ok: boolean, why: string) => {
  if (!ok) throw new Error(why);
};
/** Dollars → cents (typed answers): 45 → 4500, 0.45 → 45, 3.6 → 360. */
export const toCents = (dollars: number) => Math.round(dollars * 100);
/** Cents → the dollars value the keypad submits (and analytics reports: ≤ 4 digits before the point, 2 after). */
export const toDollars = (cents: number) => cents / 100;
/**
 * The money rule for every Market Square world: up to $1 an amount shows as ¢ (45¢); from $1 it shows as $x.yy
 * ($2.00, $1,000.00). Never a bare number.
 */
export function fmt(cents: number): string {
  need(isCents(cents), `not whole cents: ${cents}`);
  const neg = cents < 0 ? "−" : "";
  const c = Math.abs(cents);
  if (c < 100) return `${neg}${c}¢`;
  const d = Math.floor(c / 100);
  return `${neg}$${d.toLocaleString("en-US")}.${String(c % 100).padStart(2, "0")}`;
}
/** Every amount on one line of working: the same rule. */
export const sumOf = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);

/** Price for one item of a pack: exact whole cents (the generator only builds packs where it is). */
export function unitPrice(price: number, count: number): number {
  need(isCents(price) && count > 0 && price % count === 0, `unit price ${price}/${count} is not whole cents`);
  return price / count;
}
/** Index of the pack with the lowest price for one, or −1 if the lowest is shared. */
export function bestPack(packs: readonly { count: number; price: number }[]): number {
  const u = packs.map((x) => unitPrice(x.price, x.count));
  const lo = Math.min(...u);
  return u.filter((x) => x === lo).length === 1 ? u.indexOf(lo) : -1;
}
/** The gap between the lowest and the next-lowest price for one (the generator keeps it ≥ 5¢). */
export function unitGap(packs: readonly { count: number; price: number }[]): number {
  const u = packs.map((x) => unitPrice(x.price, x.count)).sort((a, b) => a - b);
  return u[1]! - u[0]!;
}
export type SaleOutcome = "sale" | "regular" | "same";
/** "Sale! k for X" against "u each": which is the better deal for one item? */
export function saleOutcome(k: number, x: number, u: number): SaleOutcome {
  const s = unitPrice(x, k);
  return s < u ? "sale" : s > u ? "regular" : "same";
}

/** Simple interest, paid once a year: I = P × r × t ÷ 100 (r in percent a year), exact whole cents. */
export function simpleInterest(P: number, r: number, t: number): number {
  const I = (P * r * t) / 100;
  need(Number.isInteger(I), `interest ${P}×${r}×${t}/100 is not whole cents`);
  return I;
}
/** Interest for each year 1..t (all the same in simple interest). */
export const interestByYear = (P: number, r: number, t: number) => Array.from({ length: t }, () => simpleInterest(P, r, 1));

// ---------------------------------------------------------------- envelopes and the calendar

export const ENVELOPES = ["Save", "Home", "Food", "Boat", "Fun"] as const;
export type Envelope = (typeof ENVELOPES)[number];
/** Every envelope's job, as the board and the hints word it. */
export const ENVELOPE_JOB: Record<Envelope | "Emergency", string> = {
  Save: "the telescope fund",
  Home: "Budge's share for the hut",
  Food: "food this month",
  Boat: "the boat fare to visit friends",
  Fun: "fun extras",
  Emergency: "surprises",
};
/** Rule 1: a plan never spends more than the pay. */
export const fitsPay = (pay: number, envs: readonly number[]) => sumOf(envs) <= pay;
/** Rule 2 (from level 3): the Save envelope gets one tenth of the pay first ("$1 of every $10"). */
export const saveFirst = (pay: number) => {
  need(pay % 1000 === 0, `pay ${pay} is not a multiple of $10`);
  return pay / 10;
};

export interface Week { week: number; start: number; cost: number; spent: number; left: number; covered: boolean }
/**
 * The calendar solver: walk four weeks from the money available (pay minus the envelopes set aside), paying each
 * week's costs. A week is covered when the money at its start pays all of that week's costs; the money "runs out" in
 * the first week that isn't (it pays what it can, then stops). Extra costs (a surprise repair) are added in their week.
 */
export function walkMonth(available: number, weekly: number, extra: { week: number; amount: number } | null = null): { weeks: Week[]; runsOut: number; end: number } {
  need(isCents(available) && isCents(weekly), "walk needs cents");
  const weeks: Week[] = [];
  let bal = available;
  let runsOut = 0;
  for (let w = 1; w <= 4; w++) {
    const cost = weekly + (extra && extra.week === w ? extra.amount : 0);
    const covered = runsOut === 0 && bal >= cost;
    const spent = runsOut === 0 ? Math.min(bal, cost) : 0;
    if (!covered && runsOut === 0) runsOut = w;
    weeks.push({ week: w, start: bal, cost, spent, left: bal - spent, covered });
    bal -= spent;
  }
  return { weeks, runsOut, end: bal };
}
/** A change "works" only if all four weeks are covered and it keeps the savings saved (Rule 3). */
export const lasts = (available: number, weekly: number, extra: { week: number; amount: number } | null = null) => walkMonth(available, weekly, extra).runsOut === 0;

// ---------------------------------------------------------------- things, items and names (no brands)

/** Countable shelf items only (units never need converting). */
export const SHELF = [
  { one: "apple", many: "apples" },
  { one: "pencil", many: "pencils" },
  { one: "bread roll", many: "bread rolls" },
  { one: "juice cup", many: "juice cups" },
  { one: "pear", many: "pears" },
  { one: "notebook", many: "notebooks" },
] as const;
export const itemName = (i: number, n: number) => (n === 1 ? SHELF[i]!.one : SHELF[i]!.many);
/** Fun-envelope things (opportunity cost): ordinary, unbranded, none a need. */
export const THINGS = ["kite", "paint set", "puzzle", "sketchbook", "star chart", "harmonica", "yo-yo", "set of juggling balls", "board game", "book of riddles", "bird feeder", "jump rope"] as const;
export const thingName = (i: number) => THINGS[i] ?? THINGS[0]!;
