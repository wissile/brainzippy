import type { Exercise } from "../../engine/types";

/**
 * Budge's Orchard of Choices — pure logic shared by the generator, hints, boards and tests (no React).
 * ALL money is integer cents. Interest is computed exactly; where a long table needs rounding, it is round half up to
 * the cent each year (or month), the rule each item states on screen, and the solver uses the same rule.
 * Inner games and their modes (each item's mode is `params.m`, an index into MODES):
 *   leaves  Growing Leaves   interest · year · compare · early · earlyMore           (money.save.compound)
 *   bike    Pay-Later Bike   cost · month · plans · plansMore · grows · record        (money.credit.borrow, .record)
 *   mix     Orchard Mix      bumpy · future · frost · why                             (money.invest.risk-return)
 *   club    Umbrella Club    premium · wasted · claim                                 (money.risk.insurance)
 *   offer   Too-Good Offer   flags · act                                              (money.risk.scams)
 *   plan    Ten-Year Plan    plan (the finale, an engine closer)
 */
export const MODES = [
  "interest", "year", "compare", "early", "earlyMore",
  "cost", "month", "plans", "plansMore", "grows", "record",
  "bumpy", "future", "frost", "why",
  "premium", "wasted", "claim",
  "flags", "act",
  "plan",
] as const;
export type Mode = (typeof MODES)[number];
export type Game = "leaves" | "bike" | "mix" | "club" | "offer" | "plan";
export const GAME_OF: Record<Mode, Game> = {
  interest: "leaves", year: "leaves", compare: "leaves", early: "leaves", earlyMore: "leaves",
  cost: "bike", month: "bike", plans: "bike", plansMore: "bike", grows: "bike", record: "bike",
  bumpy: "mix", future: "mix", frost: "mix", why: "mix",
  premium: "club", wasted: "club", claim: "club",
  flags: "offer", act: "offer",
  plan: "plan",
};
export const GAME_TITLE: Record<Game, string> = {
  leaves: "Growing Leaves", bike: "Pay-Later Bike", mix: "Orchard Mix", club: "Umbrella Club", offer: "Too-Good Offer", plan: "Ten-Year Plan",
};
export const p = (ex: Pick<Exercise, "params">, k: string, d = 0) => ex.params?.[k] ?? d;
export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[p(ex, "m")] ?? "interest";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[modeOf(ex)];

// ---------------------------------------------------------------- money (integer cents)

const assertInt = (n: number, what: string) => {
  if (!Number.isSafeInteger(n)) throw new Error(`${what} must be a whole number of cents: ${n}`);
};
/** Round half up of the non-negative fraction num / den (both whole numbers), e.g. cents × rate. */
export function roundHalfUp(num: number, den: number): number {
  assertInt(num, "numerator");
  assertInt(den, "denominator");
  if (num < 0 || den <= 0) throw new Error(`roundHalfUp(${num}, ${den}): only non-negative amounts`);
  return Math.floor((2 * num + den) / (2 * den));
}
/** "$1,102.50", "$3.00", "45¢" (the journey's rule: up to $1 as ¢, from $1 as $x.yy); "$0" for nothing. */
export function fmt(cents: number): string {
  assertInt(cents, "amount");
  if (cents < 0) return `−${fmt(-cents)}`;
  if (cents === 0) return "$0";
  if (cents < 100) return `${cents}¢`;
  const d = Math.floor(cents / 100), c = cents % 100;
  return `$${d.toLocaleString("en-US")}.${String(c).padStart(2, "0")}`;
}
/** Always dollars and cents ("$0.25"), for the keypad display and worked steps that line up with typed answers. */
export function fmtD(cents: number): string {
  assertInt(cents, "amount");
  if (cents < 0) return `−${fmtD(-cents)}`;
  const d = Math.floor(cents / 100), c = cents % 100;
  return `$${d.toLocaleString("en-US")}.${String(c).padStart(2, "0")}`;
}
/** Whole dollars with no cents ("$400"), for prices and amounts the generator keeps whole. */
export function fmtW(cents: number): string {
  if (cents % 100 !== 0) return fmt(cents);
  return `$${(cents / 100).toLocaleString("en-US")}`;
}
/** Words for screen readers: "463 dollars and 5 cents". */
export function moneyWords(cents: number): string {
  const d = Math.floor(cents / 100), c = cents % 100;
  if (d === 0) return `${c} cent${c === 1 ? "" : "s"}`;
  return `${d.toLocaleString("en-US")} dollar${d === 1 ? "" : "s"}${c ? ` and ${c} cent${c === 1 ? "" : "s"}` : ""}`;
}
/** A typed keypad entry ("463.05", "463.5", "12", "12.") → cents; NaN when it isn't a money amount. */
export function entryCents(s: string): number {
  if (!/^\d{1,6}(\.\d{0,2})?$/.test(s)) return NaN;
  const [d, c = ""] = s.split(".");
  return Number(d) * 100 + Number((c + "00").slice(0, 2));
}
/** Cents → the dollars value an answer holds (the analytics dimension stays ≤ 4 digits and 2 decimals). */
export const dollars = (cents: number) => cents / 100;
/** Dollars (an answer or a typed value) → cents, exact for any value with at most 2 decimals. */
export const toCents = (d: number) => Math.round(d * 100);

// ---------------------------------------------------------------- compound growth (yearly)

/** Rates (percent a year) the world uses: game rates. */
export const RATES = [2, 4, 5, 10] as const;
/** One year of interest on `cents` at r % — exact, or null when it isn't a whole number of cents. */
export function yearInterestExact(cents: number, r: number): number | null {
  const x = cents * r;
  return x % 100 === 0 ? x / 100 : null;
}
/** Balances B0..Bt with yearly compounding, every one exact to the cent (null if any isn't). */
export function growExact(P: number, r: number, t: number): number[] | null {
  const out = [P];
  for (let y = 1; y <= t; y++) {
    const i = yearInterestExact(out[y - 1]!, r);
    if (i === null) return null;
    out.push(out[y - 1]! + i);
  }
  return out;
}
/** Balances B0..By with yearly compounding, rounded half up to the cent each year (long tables state this rule). */
export function growRounded(P: number, r: number, years: number): number[] {
  const out = [P];
  for (let y = 1; y <= years; y++) out.push(out[y - 1]! + roundHalfUp(out[y - 1]! * r, 100));
  return out;
}
/** Simple interest: P + P·r·t (exact cents, or null). */
export function simpleExact(P: number, r: number, t: number): number | null {
  const x = P * r * t;
  return x % 100 === 0 ? P + x / 100 : null;
}

// ---------------------------------------------------------------- borrowing (simplified monthly model)

/** APRs the world uses (game rates) and the monthly rate in tenths of a percent (APR ÷ 12: 1 %, 1.5 %, 2 %). */
export const APRS = [12, 18, 24] as const;
export const monthlyTenths = (apr: number) => (apr * 10) / 12;
/** One month's interest in this model: B × APR ÷ 1200, exact (null if not a whole number of cents). */
export function monthInterestExact(cents: number, apr: number): number | null {
  const x = cents * apr;
  return x % 1200 === 0 ? x / 1200 : null;
}
export interface MonthRow { month: number; start: number; interest: number; pay: number; end: number }
export interface Walk { rows: MonthRow[]; months: number; interest: number; paid: number; grows: boolean }
/**
 * A payment plan, month by month: interest = round half up(B × monthly rate), then B = B + interest − payment; the
 * last payment is whatever remains. If a payment doesn't cover the month's interest, the balance grows (`grows`).
 */
export function walk(B: number, apr: number, pay: number, cap = 120): Walk {
  const tenths = monthlyTenths(apr);
  if (!Number.isInteger(tenths)) throw new Error(`APR ${apr} gives a monthly rate that isn't a whole tenth of a percent`);
  const rows: MonthRow[] = [];
  let bal = B, interest = 0, paid = 0;
  for (let m = 1; bal > 0 && m <= cap; m++) {
    const i = roundHalfUp(bal * tenths, 1000);
    if (pay <= i) return { rows, months: m - 1, interest, paid, grows: true };
    const owed = bal + i;
    const payNow = Math.min(pay, owed);
    rows.push({ month: m, start: bal, interest: i, pay: payNow, end: owed - payNow });
    interest += i;
    paid += payNow;
    bal = owed - payNow;
  }
  if (bal > 0) throw new Error(`walk(${B}, ${apr}, ${pay}): not paid off in ${cap} months`);
  return { rows, months: rows.length, interest, paid, grows: false };
}
/** Cost of borrowing B and paying M a month for n months: n·M − B. */
export const borrowCost = (B: number, M: number, n: number) => n * M - B;

// ---------------------------------------------------------------- insurance (a simplified pool)

/** Each family's premium: k broken shelters a year × repair cost C, shared by n families (whole cents, or null). */
export function premiumExact(k: number, C: number, n: number): number | null {
  const x = k * C;
  return x % n === 0 ? x / n : null;
}
/** What the club pays on a repair R with a deductible D: R − D, or nothing when R ≤ D. */
export const claimPays = (R: number, D: number) => Math.max(0, R - D);

// ---------------------------------------------------------------- orchard seasons (pre-written stories, data.ts)

export const KINDS = ["pear", "apple", "cherry"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAME: Record<Kind, string> = { pear: "Steady Pear", apple: "Middle Apple", cherry: "Bumpy Cherry" };
export const KIND_SHORT: Record<Kind, string> = { pear: "Pear", apple: "Apple", cherry: "Cherry" };
export const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
/** Ups and downs: the best season minus the worst season. */
export const gap = (xs: readonly number[]) => Math.max(...xs) - Math.min(...xs);
/** "+3", "−12", "0" (true minus sign) for baskets per season. */
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
/** A mix of plots (how many of each kind), e.g. [1, 1, 1] = one of each. */
export type Plots = readonly [number, number, number];
/** The orchard store (baskets) season by season for a mix: start, then + each season's change across the plots. */
export function storePath(start: number, plots: Plots, seasons: Readonly<Record<Kind, readonly number[]>>): number[] {
  const out = [start];
  for (let s = 0; s < 10; s++) out.push(out[s]! + KINDS.reduce((t, k, i) => t + plots[i]! * seasons[k][s]!, 0));
  return out;
}
