import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import {
  ACT_ITEMS, type ConceptItem, FLAG_PHRASES, FUTURE_ITEMS, NEUTRAL_PHRASES, PLAN_OFFERS, RECORD_ITEMS, STORIES, type Story, WASTED_ITEMS, WHY_ITEMS, seasonsOf,
} from "./data";
import {
  APRS, KINDS, KIND_NAME, type Kind, MODES, type Mode, type Plots, borrowCost, claimPays, dollars, fmt, fmtW, gap, growExact, growRounded, monthInterestExact,
  premiumExact, signed, simpleExact, sum, walk, type Walk,
} from "./logic";

/**
 * Budge's Orchard of Choices — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/orchard-of-choices.md. Spec: docs/curriculum/money.md §J4.
 *
 * A round is one planning session: 7 items from the inner games unlocked so far, then the Ten-Year Plan (an engine
 * `closer`, R5a), so it always ends the round. One new idea per level (unit-tested against IDEAS); at most 4 items of a
 * mode at level 0 and 3 after. Every number is integer cents and solver-checked; typed answers are dollars and cents
 * (the answer value is in dollars, so a wrong typed answer reaches analytics as ≤ 4 digits and 2 decimals).
 *
 *   Lv  new idea                                        Ten-Year Plan rows
 *   0   interest earns interest (year 1, then year 2)   savings
 *   1   starting early                                  savings
 *   2   borrowing costs money                           + bike
 *   3   one month's interest from the APR               + bike
 *   4   a small payment takes longer and costs more     + bike
 *   5   a credit record                                 + bike
 *   6   steady vs bumpy; the past is no promise         + mix
 *   7   spreading out                                   + mix
 *   8   sharing a risk: the premium                     + storm
 *   9   the deductible and the claim                    + storm
 *   10  red flags; tell a trusted adult                 + offer
 *   11  review: every form at its hardest               all five rows
 */
export const OC_AGES = [12, 14] as const;
export const SKILL = {
  compound: "money.save.compound",
  borrow: "money.credit.borrow",
  record: "money.credit.record",
  risk: "money.invest.risk-return",
  insure: "money.risk.insurance",
  scams: "money.risk.scams",
} as const;
export const MODE_SKILL: Record<Exclude<Mode, "plan">, string> = {
  interest: SKILL.compound, year: SKILL.compound, compare: SKILL.compound, early: SKILL.compound, earlyMore: SKILL.compound,
  cost: SKILL.borrow, month: SKILL.borrow, plans: SKILL.borrow, plansMore: SKILL.borrow, grows: SKILL.borrow, record: SKILL.record,
  bumpy: SKILL.risk, future: SKILL.risk, frost: SKILL.risk, why: SKILL.risk,
  premium: SKILL.insure, wasted: SKILL.insure, claim: SKILL.insure,
  flags: SKILL.scams, act: SKILL.scams,
};
/** The finale practises the skill of its newest row. */
export const PLAN_SKILL = [SKILL.compound, SKILL.borrow, SKILL.risk, SKILL.insure, SKILL.scams] as const;
export const skillOf = (mode: Mode, rows = 1) => (mode === "plan" ? PLAN_SKILL[rows - 1]! : MODE_SKILL[mode]);
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  interest: "Work out one year's interest on the balance at the start of that year",
  year: "Work out a balance after compound interest, year by year",
  compare: "Compare compound growth with simple interest over the same years",
  early: "Explain why money that starts growing earlier ends with more at the same rate",
  earlyMore: "Find how much more an early saver has from a year-by-year compound table",
  cost: "Work out the total cost of borrowing from the payments and the amount borrowed",
  month: "Work out one month's interest from an APR in a simplified monthly model",
  plans: "Compare payment plans and see that a smaller payment takes longer and costs more",
  plansMore: "Find how much more interest a slower payment plan pays",
  grows: "Explain that a balance grows when the payment is smaller than the month's interest",
  record: "Explain what a credit record shows and what a credit score predicts",
  bumpy: "Compare steady and bumpy growth by their ups and downs and by their totals",
  future: "Explain that past results do not promise future results",
  frost: "Show that a mix of kinds drops less than one kind when that kind has a bad season",
  why: "Explain why spreading money out lowers risk but cannot remove it",
  premium: "Work out an insurance premium as a shared yearly cost in a simplified pool",
  wasted: "Explain that a premium buys protection even in a year with no claim",
  claim: "Work out what an insurance claim pays after the deductible",
  flags: "Spot the red flags of a too-good-to-be-true money offer",
  act: "Choose to stop, not reply or pay, and tell a trusted adult about a too-good offer",
  plan: "Bring compound growth, borrowing, risk, insurance and offers together in a ten-year plan, one rule per row",
};

export type Slot =
  | { mode: "interest" | "year"; t: 1 | 2 | 3 }
  | { mode: "bumpy"; v: 0 | 1 | 2 }
  | { mode: "claim"; under: boolean }
  | { mode: "plan"; rows: 1 | 2 | 3 | 4 | 5 }
  | { mode: "compare" | "early" | "earlyMore" | "cost" | "month" | "plans" | "plansMore" | "grows" | "record" | "future" | "frost" | "why" | "premium" | "wasted" | "flags" | "act" };

/** One new idea per level (unit-tested: every level's idea is used, and slots only practise ideas already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["compound"], ["early"], ["borrow"], ["apr"], ["minimum"], ["record"], ["risk"], ["spread"], ["premium"], ["claim"], ["flags"], ["hardest"],
];
const ROW_IDEA = ["compound", "borrow", "risk", "premium", "flags"] as const;
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "interest": case "year": case "compare": return ["compound"];
    case "early": case "earlyMore": return ["early"];
    case "cost": return ["borrow"];
    case "month": return ["apr"];
    case "plans": case "plansMore": return ["minimum"];
    case "grows": return ["hardest"];
    case "record": return ["record"];
    case "bumpy": case "future": return ["risk"];
    case "frost": case "why": return ["spread"];
    case "premium": case "wasted": return ["premium"];
    case "claim": return s.under ? ["hardest"] : ["claim"];
    case "flags": case "act": return ["flags"];
    case "plan": return ROW_IDEA.slice(0, s.rows) as string[];
  }
}

const S = (mode: Slot["mode"], extra: object = {}) => ({ mode, ...extra }) as Slot;
export interface LevelSpec { label: string; slots: readonly Slot[] }
/** Items 0–6 rotate through the level's forms, newest first; item 7 is the Ten-Year Plan. */
export const LEVELS: readonly LevelSpec[] = [
  { label: "Growing Leaves: one year's interest, then interest earns interest in year 2", slots: [S("interest", { t: 1 }), S("year", { t: 1 }), S("interest", { t: 2 }), S("year", { t: 2 }), S("interest", { t: 2 }), S("year", { t: 2 }), S("year", { t: 2 }), S("plan", { rows: 1 })] },
  { label: "Starting early: the same deposit five years sooner ends with more", slots: [S("early"), S("earlyMore"), S("compare"), S("early"), S("earlyMore"), S("compare"), S("year", { t: 3 }), S("plan", { rows: 1 })] },
  { label: "Pay-Later Bike opens: borrowing costs money", slots: [S("cost"), S("compare"), S("cost"), S("early"), S("cost"), S("earlyMore"), S("year", { t: 3 }), S("plan", { rows: 2 })] },
  { label: "One month's interest from the APR (the APR divided by 12)", slots: [S("month"), S("cost"), S("month"), S("earlyMore"), S("month"), S("early"), S("cost"), S("plan", { rows: 2 })] },
  { label: "A small payment takes longer and costs more", slots: [S("plans"), S("month"), S("plansMore"), S("year", { t: 3 }), S("plans"), S("month"), S("year", { t: 2 }), S("plan", { rows: 2 })] },
  { label: "A credit record: paying back on time", slots: [S("record"), S("plans"), S("record"), S("compare"), S("record"), S("plansMore"), S("compare"), S("plan", { rows: 2 })] },
  { label: "Orchard Mix opens: steady and bumpy trees, and the past is no promise", slots: [S("bumpy", { v: 0 }), S("future"), S("bumpy", { v: 1 }), S("plans"), S("bumpy", { v: 2 }), S("early"), S("earlyMore"), S("plan", { rows: 3 })] },
  { label: "Spreading out: a mix drops less when one kind has a frost", slots: [S("frost"), S("why"), S("frost"), S("bumpy", { v: 2 }), S("frost"), S("record"), S("year", { t: 3 }), S("plan", { rows: 3 })] },
  { label: "Umbrella Club opens: sharing a risk, the premium", slots: [S("premium"), S("wasted"), S("premium"), S("frost"), S("premium"), S("plans"), S("compare"), S("plan", { rows: 4 })] },
  { label: "The deductible and the claim", slots: [S("claim", { under: false }), S("premium"), S("claim", { under: false }), S("bumpy", { v: 1 }), S("claim", { under: false }), S("month"), S("earlyMore"), S("plan", { rows: 4 })] },
  { label: "Too-Good Offer opens: red flags, and tell a trusted adult", slots: [S("flags"), S("act"), S("flags"), S("claim", { under: false }), S("frost"), S("cost"), S("year", { t: 3 }), S("plan", { rows: 5 })] },
  { label: "Review: every form at its hardest, with all five rows of the plan", slots: [S("grows"), S("claim", { under: true }), S("flags"), S("grows"), S("plansMore"), S("frost"), S("compare"), S("plan", { rows: 5 })] },
];
export const OC_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

// ---------------------------------------------------------------- pools dealt without repeats in a round

/**
 * Every slot draws from a pool (`poolKey`). A round deals one shuffle of each pool (seeded by `band.round`, the same in
 * every band), and each slot's ordinal among that pool's slots in the whole level table picks from it, so no two slots
 * of a round (in any band the round can reach) share a fund, loan, story, club, card or board (unit-tested).
 */
export function poolKey(s: Slot): string {
  switch (s.mode) {
    case "interest": case "year": return "growth";
    case "early": case "earlyMore": return "early";
    case "plans": case "plansMore": return "plans";
    case "bumpy": case "future": return "stories";
    case "claim": return s.under ? "claimUnder" : "claim";
    case "plan": return `plan${s.rows}`;
    default: return s.mode;
  }
}
export const POOL_SLOTS: Record<string, string[]> = {};
LEVELS.forEach((l, lv) => l.slots.forEach((s, i) => (POOL_SLOTS[poolKey(s)] ??= []).push(`${lv}:${i}`)));
interface Ctx { lv: number; index: number; band?: GeneratorBand }
function dealt(rng: Rng, ctx: Ctx, key: string, n: number, shuffleKey = key): number {
  const k = (POOL_SLOTS[key] ?? []).indexOf(`${ctx.lv}:${ctx.index % BAND}`);
  if (ctx.band?.round === undefined || k < 0) return rng.int(0, n - 1);
  return createRng(hashSeed(ctx.band.round, "oc", shuffleKey)).shuffle(Array.from({ length: n }, (_, i) => i))[k % n]!;
}
/** A fixed pool built once from a fixed seed: `make` proposes a candidate (or null); duplicates (by `key`) are skipped. */
function buildPool<T>(name: string, size: number, make: (r: Rng) => T | null, key: (t: T) => string): T[] {
  const r = createRng(hashSeed("oc-pool", name));
  const out: T[] = [];
  const seen = new Set<string>();
  for (let guard = 0; out.length < size && guard < 400_000; guard++) {
    const t = make(r);
    if (!t) continue;
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  if (out.length < size) throw new Error(`pool ${name}: only ${out.length} of ${size}`);
  return out;
}
const spread = <T,>(name: string, xs: readonly T[]) => createRng(hashSeed("oc-pool", name)).shuffle(xs);

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const base = (seed: number, mode: Mode, id: string, rows = 1) => ({
  id, seed, ages: OC_AGES, interaction: "choose" as const, skillId: skillOf(mode, rows), objective: OBJECTIVE[mode],
  objectKind: GAME_KIND[mode], variety: GAME_KIND[mode],
});
const GAME_KIND: Record<Mode, string> = {
  interest: "leaves", year: "leaves", compare: "leaves", early: "leaves", earlyMore: "leaves",
  cost: "bike", month: "bike", plans: "bike", plansMore: "bike", grows: "bike", record: "bike",
  bumpy: "mix", future: "mix", frost: "mix", why: "mix",
  premium: "club", wasted: "club", claim: "club",
  flags: "offer", act: "offer", plan: "plan",
};
/** Typed money answers: the value is dollars (cents ÷ 100); ±0.4¢ accepts exactly the right cent. */
const money = (cents: number) => ({ kind: "numeric" as const, value: dollars(cents), tolerance: 0.004, unit: "$" });
/** Every model carries this label (spec J4.3); each game adds its own simplification. */
export const SIMPLIFIED = "Simplified model. Real accounts, loans, investments and insurance have more terms, fees and rules.";
export const GAME_RATE = "Game numbers.";
const TYPE = "Type the amount in dollars and cents, then press Done.";

// ------------------------------------------------------------------------------------------------ Growing Leaves

/** A fund and a game rate whose yearly balances are exact to the cent for 3 years (the exactness filter, J4.3a). */
export interface Fund { P: number; r: number }
const FUND_DOLLARS: Record<number, readonly number[]> = {
  10: [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 1000, 1200, 1500],
  5: [80, 160, 240, 320, 400, 480, 560, 640, 720, 800, 880, 960, 1040, 1120, 1200, 1600],
  4: [625, 1250, 1875, 2500],
  2: [1250, 2500, 3750, 5000],
};
export const GROWTH_POOL: Fund[] = spread("growth", Object.entries(FUND_DOLLARS).flatMap(([r, ds]) => ds.map((d) => ({ P: d * 100, r: Number(r) }))).filter((f) => growExact(f.P, f.r, 3) !== null));
export interface Cmp extends Fund { t: 2 | 3 }
/** Compare items: compound − simple ≥ $1 (J4.4), at year 2 or 3. */
export const COMPARE_POOL: Cmp[] = spread("compare", GROWTH_POOL.flatMap((f) => ([2, 3] as const).map((t) => ({ ...f, t }))).filter((c) => growExact(c.P, c.r, c.t)![c.t]! - simpleExact(c.P, c.r, c.t)! >= 100));
/** Typical wrong balances for a year item (diagnosed in this order; each differs from the answer by ≥ 1¢, unit-tested). */
export function yearSlips(P: number, r: number, t: number): { value: number; why: string }[] {
  const B = growExact(P, r, t)!;
  const I = (y: number) => B[y]! - B[y - 1]!;
  const out: { value: number; why: string }[] = [];
  if (t >= 2) out.push({ value: simpleExact(P, r, t)!, why: "same" });
  if (t >= 3) out.push({ value: B[t - 1]! + (P * r) / 100, why: "base" }, { value: B[t - 1]! + I(t - 1), why: "again" });
  out.push({ value: I(t), why: "balance" });
  return out.filter((s) => s.value !== B[t]);
}
export function interestSlips(P: number, r: number, t: number): { value: number; why: string }[] {
  const B = growExact(P, r, t)!;
  const out: { value: number; why: string }[] = [];
  if (t >= 2) out.push({ value: (P * r) / 100, why: "base" });
  out.push({ value: B[t]!, why: "notBalance" });
  return out.filter((s) => s.value !== B[t]! - B[t - 1]!);
}
export function compareSlips(c: Cmp): { value: number; why: string }[] {
  const B = growExact(c.P, c.r, c.t)![c.t]!, Sv = simpleExact(c.P, c.r, c.t)!;
  return [{ value: B - c.P, why: "diff" }, { value: Sv - c.P, why: "diff" }].filter((s) => s.value !== B - Sv);
}
export const fundText = (f: Fund) => `${fmtW(f.P)} at ${f.r}% a year, compounded once a year`;
function yearRowsA11y(f: Fund, upTo: number): string {
  const B = growExact(f.P, f.r, upTo)!;
  return Array.from({ length: upTo }, (_, i) => `Year ${i + 1}: starts ${fmt(B[i]!)}, interest ${fmt(B[i + 1]! - B[i]!)}, ends ${fmt(B[i + 1]!)}`).join(". ");
}
function interestItem(rng: Rng, s: { t: 1 | 2 | 3 }, id: string, seed: number, ctx: Ctx): Item {
  const f = GROWTH_POOL[dealt(rng, ctx, "growth", GROWTH_POOL.length)]!;
  const B = growExact(f.P, f.r, s.t)!;
  const ans = B[s.t]! - B[s.t - 1]!;
  return {
    ...base(seed, "interest", id),
    answer: money(ans),
    params: { m: m("interest"), P: f.P, r: f.r, t: s.t },
    prompt: { line: s.t === 1 ? "oc.prompt.interest1" : "oc.prompt.interest", text: `Budge's fund: ${fundText(f)}. What is the interest in year ${s.t}?` },
    a11yDescription: `Growing Leaves year table. ${GAME_RATE} Budge's orchard fund starts with ${fmtW(f.P)} and earns ${f.r}% a year, added once a year. ${s.t > 1 ? `${yearRowsA11y(f, s.t - 1)}. ` : ""}Year ${s.t} starts with ${fmt(B[s.t - 1]!)}. ${TYPE}`,
  };
}
function yearItem(rng: Rng, s: { t: 1 | 2 | 3 }, id: string, seed: number, ctx: Ctx): Item {
  const f = GROWTH_POOL[dealt(rng, ctx, "growth", GROWTH_POOL.length)]!;
  const B = growExact(f.P, f.r, s.t)!;
  return {
    ...base(seed, "year", id),
    answer: money(B[s.t]!),
    params: { m: m("year"), P: f.P, r: f.r, t: s.t },
    prompt: { line: "oc.prompt.year", text: `Budge's fund: ${fundText(f)}. What is the balance at the end of year ${s.t}?` },
    a11yDescription: `Growing Leaves year table. ${GAME_RATE} Budge's orchard fund starts with ${fmtW(f.P)} and earns ${f.r}% a year, added once a year. ${s.t > 1 ? `${yearRowsA11y(f, s.t - 1)}. ` : ""}Year ${s.t} starts with ${fmt(B[s.t - 1]!)}. ${TYPE}`,
  };
}
function compareItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const c = COMPARE_POOL[dealt(rng, ctx, "compare", COMPARE_POOL.length)]!;
  const B = growExact(c.P, c.r, c.t)!;
  const simple = (y: number) => simpleExact(c.P, c.r, y)!;
  const rows = Array.from({ length: c.t - 1 }, (_, i) => `Year ${i + 1}: simple ${fmt(simple(i + 1))}, compound ${fmt(B[i + 1]!)}`).join(". ");
  return {
    ...base(seed, "compare", id),
    answer: money(B[c.t]! - simple(c.t)),
    params: { m: m("compare"), P: c.P, r: c.r, t: c.t },
    prompt: { line: "oc.prompt.compare", text: `${fmtW(c.P)} at ${c.r}% a year. How much more does compound interest earn than simple interest by the end of year ${c.t}?` },
    a11yDescription: `Two year tables side by side. ${GAME_RATE} Both start with ${fmtW(c.P)} at ${c.r}% a year. Simple interest is paid on the starting amount only; compound interest is added once a year and then earns interest too. ${rows}. Year ${c.t} is blank in both. ${TYPE}`,
  };
}

/** Early vs late (J4.4): Rumble deposits D in year 0, Bobbo the same D in year 5, at the same rate; 10-year table. */
export interface Early { D: number; r: number }
export const EARLY_POOL: Early[] = spread("early", [200, 300, 400, 500, 600, 800, 1000].flatMap((d) => [2, 4, 5, 10].map((r) => ({ D: d * 100, r }))));
/** Year 0..10 balances, rounded half up to the cent each year (stated on the table): Rumble from year 0, Bobbo from year 5. */
export function earlyTable(e: Early): { rumble: number[]; bobbo: (number | null)[] } {
  const rumble = growRounded(e.D, e.r, 10);
  const late = growRounded(e.D, e.r, 5);
  return { rumble, bobbo: Array.from({ length: 11 }, (_, y) => (y < 5 ? null : late[y - 5]!)) };
}
export const earlyGap = (e: Early) => { const t = earlyTable(e); return t.rumble[10]! - t.bobbo[10]!; };
export function earlyMoreSlips(e: Early): { value: number; why: string }[] {
  const t = earlyTable(e);
  return [{ value: t.rumble[10]!, why: "more" }, { value: t.bobbo[10]!, why: "more" }, { value: 0, why: "early" }];
}
const ROUNDING = "Balances are rounded to the nearest cent each year.";
/** Who starts early: Rumble (sw 0) or Bobbo (sw 1). The early saver's column comes first. */
export const SAVERS = [["Rumble", "Bobbo"], ["Bobbo", "Rumble"]] as const;
function earlyItem(rng: Rng, mode: "early" | "earlyMore", id: string, seed: number, ctx: Ctx): Item {
  const e = EARLY_POOL[dealt(rng, ctx, "early", EARLY_POOL.length)]!;
  const t = earlyTable(e);
  const sw = rng.chance(0.5) ? 1 : 0;
  const [first, late] = SAVERS[sw]!;
  const rows = (upTo: number) => Array.from({ length: upTo + 1 }, (_, y) => `Year ${y}: ${first} ${fmt(t.rumble[y]!)}, ${late} ${t.bobbo[y] === null ? "not started" : fmt(t.bobbo[y]!)}`).join(". ");
  const intro = `A ten-year table. ${GAME_RATE} ${first} puts ${fmtW(e.D)} in at year 0; ${late} puts the same ${fmtW(e.D)} in at year 5. Both earn ${e.r}% a year, added once a year. ${ROUNDING}`;
  if (mode === "early")
    return {
      ...base(seed, "early", id),
      answer: { kind: "choice", correct: sw ? "bobbo" : "rumble", options: rng.shuffle([opt("rumble", "Rumble"), opt("bobbo", "Bobbo"), opt("same", "They'll have the same")]) },
      params: { m: m("early"), D: e.D, r: e.r, sw },
      prompt: { line: "oc.prompt.early", text: `Same deposit, same ${e.r}% rate: ${first} starts at year 0, ${late} at year 5. Who will have more at year 10?` },
      a11yDescription: `${intro} The table is filled in up to year 5. ${rows(5)}. Years 6 to 10 are blank.`,
    };
  return {
    ...base(seed, "earlyMore", id),
    answer: money(earlyGap(e)),
    params: { m: m("earlyMore"), D: e.D, r: e.r, sw },
    prompt: { line: "oc.prompt.howmuch", text: `${first} started at year 0, ${late} at year 5, with ${fmtW(e.D)} each. How much more does ${first} have at year 10?` },
    a11yDescription: `${intro} ${rows(10)}. ${TYPE}`,
  };
}

// ------------------------------------------------------------------------------------------------ Pay-Later Bike

export const LOAN_NOTE = "Simplified: interest is charged once a month on the month's starting balance. Real cards usually use a daily rate.";
export interface Loan { B: number; M: number; n: number }
export const costSlips = (x: Loan) => [{ value: x.n * x.M, why: "paid" }, { value: x.B, why: "free" }, { value: x.M, why: "free" }];
/**
 * The APR (percent a year, monthly compounding) that makes n equal payments of M repay B: the standard annuity rate,
 * found by bisection. Used only to keep the cost items realistic (unit-tested: every item 10–36 % APR).
 */
export function impliedApr(B: number, M: number, n: number): number {
  const pv = (i: number) => (i === 0 ? M * n : (M * (1 - (1 + i) ** -n)) / i);
  let lo = 0, hi = 1;
  for (let k = 0; k < 80; k++) { const mid = (lo + hi) / 2; if (pv(mid) > B) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 1200;
}
/** ≥ 30 loans: borrow $100–$600, pay whole dollars for 3–12 months; the implied APR is 10–36 %; slips differ by ≥ $1. */
export const COST_POOL: Loan[] = buildPool<Loan>("cost", 36, (r) => {
  const B = r.int(5, 30) * 2000, n = r.int(3, 12);
  const M = Math.ceil((B * (1 + r.int(2, 18) / 100)) / n / 100) * 100;
  const cost = borrowCost(B, M, n);
  const apr = impliedApr(B, M, n);
  if (cost < 500 || apr < 10 || apr > 36) return null;
  if (costSlips({ B, M, n }).some((s) => Math.abs(s.value - cost) < 100)) return null;
  return { B, M, n };
}, (x) => `${x.B}-${x.M}-${x.n}`);
function costItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = COST_POOL[dealt(rng, ctx, "cost", COST_POOL.length)]!;
  return {
    ...base(seed, "cost", id),
    answer: money(borrowCost(x.B, x.M, x.n)),
    params: { m: m("cost"), B: x.B, M: x.M, n: x.n },
    prompt: { line: "oc.prompt.cost", text: `Budge borrows ${fmtW(x.B)} for a delivery bike and pays ${fmtW(x.M)} a month for ${x.n} months. What does borrowing cost?` },
    a11yDescription: `A pay-later card for the orchard's delivery bike. ${GAME_RATE} Borrowed: ${fmtW(x.B)}. Payments: ${fmtW(x.M)} a month for ${x.n} months. ${TYPE}`,
  };
}
export interface MonthQ { B: number; apr: number }
export const monthSlips = (x: MonthQ) => {
  const i = monthInterestExact(x.B, x.apr)!;
  return [{ value: (x.B * x.apr) / 100, why: "apr" }, { value: x.B + i, why: "notBalance" }];
};
export const MONTH_POOL: MonthQ[] = buildPool<MonthQ>("month", 30, (r) => {
  const B = r.int(10, 90) * 1000, apr = r.pick(APRS);
  const i = monthInterestExact(B, apr);
  if (i === null || i < 100) return null;
  return { B, apr };
}, (x) => `${x.B}-${x.apr}`);
function monthItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = MONTH_POOL[dealt(rng, ctx, "month", MONTH_POOL.length)]!;
  return {
    ...base(seed, "month", id),
    answer: money(monthInterestExact(x.B, x.apr)!),
    params: { m: m("month"), B: x.B, apr: x.apr },
    prompt: { line: "oc.prompt.month", text: `The balance is ${fmtW(x.B)}. The APR is ${x.apr}%. In this model, what is this month's interest?` },
    a11yDescription: `A bike-loan statement. ${GAME_RATE} Balance at the start of the month: ${fmtW(x.B)}. APR (the yearly rate): ${x.apr}%. ${LOAN_NOTE} ${TYPE}`,
  };
}
/** Two payment plans for one balance: the bigger payment always costs less in total (solver); interest gap ≥ $5. */
export interface Plans { B: number; apr: number; fast: number; slow: number }
export const plansWalks = (x: Plans): { fast: Walk; slow: Walk } => ({ fast: walk(x.B, x.apr, x.fast), slow: walk(x.B, x.apr, x.slow) });
export const plansGap = (x: Plans) => { const w = plansWalks(x); return w.slow.interest - w.fast.interest; };
export const plansMoreSlips = (x: Plans) => {
  const w = plansWalks(x);
  return [{ value: w.slow.interest, why: "gap" }, { value: w.fast.interest, why: "gap" }, { value: x.fast - x.slow, why: "gap" }];
};
export const PLANS_POOL: Plans[] = buildPool<Plans>("plans", 32, (r) => {
  const B = r.int(4, 12) * 5000, apr = r.pick(APRS);
  const fast = r.int(5, 15) * 1000, slow = r.int(2, 4) * 1000;
  if (fast < 2 * slow) return null;
  const w = { fast: walk(B, apr, fast), slow: walk(B, apr, slow, 600) };
  if (w.slow.grows || w.slow.months > 40 || w.fast.months < 2) return null;
  const g = w.slow.interest - w.fast.interest;
  if (g < 500 || g > 999_999) return null;
  if (plansMoreSlips({ B, apr, fast, slow }).some((s) => Math.abs(s.value - g) < 100)) return null;
  return { B, apr, fast, slow };
}, (x) => `${x.B}-${x.apr}-${x.fast}-${x.slow}`);
function plansItem(rng: Rng, mode: "plans" | "plansMore", id: string, seed: number, ctx: Ctx): Item {
  const x = PLANS_POOL[dealt(rng, ctx, "plans", PLANS_POOL.length)]!;
  const w = plansWalks(x);
  const aFast = rng.chance(0.5) ? 1 : 0;
  const A = aFast ? { pay: x.fast, w: w.fast } : { pay: x.slow, w: w.slow };
  const Bp = aFast ? { pay: x.slow, w: w.slow } : { pay: x.fast, w: w.fast };
  const desc = `Two payment plans for the same ${fmtW(x.B)} bike loan at ${x.apr}% APR. ${GAME_RATE} ${LOAN_NOTE} The last payment is whatever is left. Plan A: ${fmtW(A.pay)} a month, paid off in ${A.w.months} months, interest ${fmt(A.w.interest)}, total paid ${fmt(A.w.paid)}. Plan B: ${fmtW(Bp.pay)} a month, paid off in ${Bp.w.months} months, interest ${fmt(Bp.w.interest)}, total paid ${fmt(Bp.w.paid)}.`;
  const params = { m: m(mode), B: x.B, apr: x.apr, fast: x.fast, slow: x.slow, aFast };
  if (mode === "plans")
    return {
      ...base(seed, "plans", id),
      answer: { kind: "choice", correct: aFast ? "a" : "b", options: [opt("a", "Plan A"), opt("b", "Plan B"), opt("same", "They cost the same")] },
      params,
      prompt: { line: "oc.prompt.plans", text: `Two ways to pay back ${fmtW(x.B)} at ${x.apr}% APR. Which plan costs less in total?` },
      a11yDescription: desc,
    };
  return {
    ...base(seed, "plansMore", id),
    answer: money(plansGap(x)),
    params,
    prompt: { line: "oc.prompt.plansMore", text: `Same ${fmtW(x.B)} loan, two plans. How much more interest does the slower plan pay?` },
    a11yDescription: `${desc} ${TYPE}`,
  };
}
/** L11: a payment near the month's interest: below it (the balance grows), equal (it stays the same) or just above (paid off slowly). */
export interface Grow { B: number; apr: number; pay: number }
export const growsAnswer = (x: Grow): "grows" | "same" | "slow" => {
  const i = monthInterestExact(x.B, x.apr)!;
  return x.pay < i ? "grows" : x.pay === i ? "same" : "slow";
};
const growRows = (want: "grows" | "same" | "slow", size: number) => buildPool<Grow>(`grows-${want}`, size, (r) => {
  const B = r.int(6, 18) * 5000, apr = r.pick([12, 18, 24] as const);
  const i = monthInterestExact(B, apr);
  if (i === null || i < 450 || i % 100 !== 0) return null;
  // a payment within a few dollars of the month's interest, so the two must be compared
  const pay = want === "same" ? i : want === "grows" ? i - r.int(1, 3) * 100 : i + r.int(1, 3) * 100;
  return { B, apr, pay };
}, (x) => `${x.B}-${x.apr}-${x.pay}`);
export const GROWS_POOL: Grow[] = (() => { const a = growRows("grows", 6), b = growRows("same", 4), c = growRows("slow", 4); return spread("grows", [...a, ...b, ...c]); })();
function growsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = GROWS_POOL[dealt(rng, ctx, "grows", GROWS_POOL.length)]!;
  return {
    ...base(seed, "grows", id),
    answer: { kind: "choice", correct: growsAnswer(x), options: rng.shuffle([opt("grows", "It grows"), opt("slow", "It's paid off slowly"), opt("same", "It stays the same")]) },
    params: { m: m("grows"), B: x.B, apr: x.apr, pay: x.pay },
    prompt: { line: "oc.prompt.grows", text: `Balance ${fmtW(x.B)} at ${x.apr}% APR, and the payment is ${fmtW(x.pay)} a month. What happens to this balance?` },
    a11yDescription: `A bike-loan statement. ${GAME_RATE} Balance: ${fmtW(x.B)}. APR: ${x.apr}%. Payment: ${fmtW(x.pay)} a month. ${LOAN_NOTE}`,
  };
}
function conceptOptions(rng: Rng, it: ConceptItem): AnswerOption[] {
  return rng.shuffle([opt("right", it.right), ...it.wrong.map((w, i) => opt(`w${i}`, w.text))]);
}
function recordItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "record", RECORD_ITEMS.length);
  const it = RECORD_ITEMS[v]!;
  return {
    ...base(seed, "record", id),
    answer: { kind: "choice", correct: "right", options: conceptOptions(rng, it) },
    params: { m: m("record"), v },
    prompt: { line: `oc.prompt.record.${v}`, text: it.q },
    a11yDescription: `Budge's notebook about credit records, for when you're an adult. ${it.q} Choose the best answer.`,
  };
}

// ------------------------------------------------------------------------------------------------ Orchard Mix

export const TREE_NOTE = "Trees stand for kinds of saving and investing. Every season is pre-written: a story, not a forecast.";
export const storyAt = (n: number) => STORIES.find((s) => s.n === n) ?? STORIES[0]!;
const seasonText = (s: Story, k: Kind) => s[k].map(signed).join(", ");
export function storyA11y(s: Story, withTotals: boolean): string {
  return `Story ${s.n}: baskets each plot gained or lost in each of ten seasons (pre-written). ${KINDS.map((k) => `${KIND_NAME[k]}: ${seasonText(s, k)}${withTotals ? `; total ${signed(sum(s[k]))}` : ""}`).join(". ")}.`;
}
/** The tree with the biggest ups and downs (v0) or the highest total (v1); unique in every story (unit-tested). */
export function bumpyAnswer(s: Story, v: 0 | 1): Kind {
  const score = (k: Kind) => (v === 0 ? gap(s[k]) : sum(s[k]));
  return [...KINDS].sort((a, b) => score(b) - score(a))[0]!;
}
/**
 * v0 asks which season was a tree's worst (its answer varies with the story; the tree's worst season is unique, and
 * the options are its worst season, a best season (the first, if two tie) and its second-lowest season).
 */
export function worstOf(s: Story): { k: Kind; worst: number; best: number; other: number } {
  const pickK: Kind = s.hit ?? (s.n % 2 ? "apple" : "cherry");
  for (const k of [pickK, "cherry", "apple"] as Kind[]) {
    const xs = s[k];
    const lo = Math.min(...xs), hi = Math.max(...xs);
    if (xs.filter((v) => v === lo).length !== 1) continue;
    const worst = xs.indexOf(lo), best = xs.indexOf(hi);
    // another season: the tree's second-lowest one, so the item is about reading the lowest number
    const other = xs.map((v, i) => ({ v, i })).filter((x) => x.i !== worst && x.i !== best).sort((a, b) => a.v - b.v || a.i - b.i)[0]!.i;
    return { k, worst, best, other };
  }
  throw new Error(`story ${s.n}: no tree with a unique worst and best season`);
}
/** v2 asks one tree's gap (best − worst); the tree is Middle Apple or Bumpy Cherry (Pear's gap is tiny), by story. */
export const gapTree = (s: Story): Kind => (s.n % 2 ? "cherry" : "apple");
/** Typical slips for a gap: the worst season's sign dropped (best − |worst|), or the best season alone. */
export function gapSlips(s: Story, k: Kind): { value: number; why: string }[] {
  const best = Math.max(...s[k]), worst = Math.min(...s[k]);
  const out = [{ value: best - Math.abs(worst), why: "sign" }, { value: best, why: "spread" }, { value: sum(s[k]), why: "spread" }];
  return out.filter((x) => x.value !== gap(s[k]));
}
const STORY_POOL = spread("stories", STORIES.map((s) => s.n));
function bumpyItem(rng: Rng, v: 0 | 1 | 2, id: string, seed: number, ctx: Ctx): Item {
  const s = storyAt(STORY_POOL[dealt(rng, ctx, "stories", STORY_POOL.length)]!);
  if (v === 2) {
    const k = gapTree(s);
    return {
      ...base(seed, "bumpy", id),
      answer: { kind: "numeric", value: gap(s[k]), tolerance: 0.01, unit: "baskets" },
      params: { m: m("bumpy"), s: s.n, v, k: KINDS.indexOf(k) },
      prompt: { line: "oc.prompt.gap", text: `Story ${s.n}: what is ${KIND_NAME[k]}'s gap between its best and worst season, in baskets?` },
      a11yDescription: `Story ${s.n}: baskets each ${KIND_NAME[k]} plot gained or lost in each of ten seasons (pre-written): ${seasonText(s, k)}. ${TREE_NOTE} Type the gap in baskets, then press Done.`,
    };
  }
  if (v === 0) {
    const w = worstOf(s);
    return {
      ...base(seed, "bumpy", id),
      answer: { kind: "choice", correct: `s${w.worst}`, options: rng.shuffle([w.worst, w.best, w.other].map((i) => opt(`s${i}`, `Season ${i + 1}`))) },
      params: { m: m("bumpy"), s: s.n, v, k: KINDS.indexOf(w.k) },
      prompt: { line: "oc.prompt.worst", text: `Story ${s.n}: which season was ${KIND_NAME[w.k]}'s worst?` },
      a11yDescription: `${storyA11y(s, false)} ${TREE_NOTE}`,
    };
  }
  return {
    ...base(seed, "bumpy", id),
    answer: { kind: "choice", correct: bumpyAnswer(s, 1), options: rng.shuffle(KINDS.map((k) => opt(k, KIND_NAME[k]))) },
    params: { m: m("bumpy"), s: s.n, v },
    prompt: { line: "oc.prompt.total", text: `Story ${s.n}: ten seasons in the orchard. Which tree had the highest total in this story?` },
    a11yDescription: `${storyA11y(s, false)} ${TREE_NOTE}`,
  };
}
/** Does a future item's wording fit a story? */
export function futureFits(it: ConceptItem, s: Story): boolean {
  switch (it.fit) {
    case "cherryTop": return bumpyAnswer(s, 1) === "cherry";
    case "appleTop": return bumpyAnswer(s, 1) === "apple";
    case "pearTop": return bumpyAnswer(s, 1) === "pear";
    case "frost": return s.frost !== null;
    case "noFrost": return s.frost === null;
    default: return true;
  }
}
function futureItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  // the story comes from the stories pool (so it never repeats a bumpy item's story); the wording is dealt among those that fit it
  const s = storyAt(STORY_POOL[dealt(rng, ctx, "stories", STORY_POOL.length)]!);
  const fits = FUTURE_ITEMS.map((it, i) => ({ it, i })).filter((x) => futureFits(x.it, s));
  const v = fits[dealt(rng, ctx, "stories", 64, "futureQ") % fits.length]!.i;
  const it = FUTURE_ITEMS[v]!;
  return {
    ...base(seed, "future", id),
    answer: { kind: "choice", correct: "right", options: conceptOptions(rng, it) },
    params: { m: m("future"), s: s.n, v },
    prompt: { line: `oc.prompt.future.${v}`, text: it.q },
    a11yDescription: `${storyA11y(s, true)} ${TREE_NOTE}`,
  };
}
/** Frost stories: Rumble's three plots are all the kind the frost hits; Budge has one of each. */
export const FROST_POOL = spread("frost", STORIES.filter((s) => s.frost !== null).map((s) => s.n));
export function frostDrop(s: Story): { rumble: number; budge: number } {
  const f = s.frost!, k = s.hit!;
  return { rumble: 3 * s[k][f]!, budge: KINDS.reduce((t, x) => t + s[x][f]!, 0) };
}
/** Who planted one kind: Rumble (sw 0) or Budge (sw 1); the other planted one of each. */
export const PLANTERS = [["Rumble", "Budge"], ["Budge", "Rumble"]] as const;
function frostItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const s = storyAt(FROST_POOL[dealt(rng, ctx, "frost", FROST_POOL.length)]!);
  const k = s.hit!, f = s.frost!;
  const sw = rng.chance(0.5) ? 1 : 0;
  const [one, mixer] = PLANTERS[sw]!;
  const id1 = one.toLowerCase(), id2 = mixer.toLowerCase();
  return {
    ...base(seed, "frost", id),
    answer: { kind: "choice", correct: id2, options: rng.shuffle([opt(id1, `${one}: three ${KIND_NAME[k]} plots`), opt(id2, `${mixer}: one plot of each`), opt("same", "They dropped the same")]) },
    params: { m: m("frost"), s: s.n, sw },
    prompt: { line: "oc.prompt.spread", text: `A frost in season ${f + 1}. ${one} planted three ${KIND_NAME[k]} plots; ${mixer} planted one of each. Whose harvest dropped less in the frost season?` },
    a11yDescription: `The frost season of story ${s.n} (pre-written). Change per plot in season ${f + 1}: ${KINDS.map((x) => `${KIND_NAME[x]} ${signed(s[x][f]!)}`).join(", ")}. ${one}'s orchard: three ${KIND_NAME[k]} plots. ${mixer}'s orchard: one Steady Pear, one Middle Apple and one Bumpy Cherry plot. ${TREE_NOTE}`,
  };
}
function whyItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "why", WHY_ITEMS.length);
  const it = WHY_ITEMS[v]!;
  return {
    ...base(seed, "why", id),
    answer: { kind: "choice", correct: "right", options: conceptOptions(rng, it) },
    params: { m: m("why"), v },
    prompt: { line: `oc.prompt.why.${v}`, text: it.q },
    a11yDescription: `Budge's orchard with Steady Pear, Middle Apple and Bumpy Cherry plots side by side. ${it.q} ${TREE_NOTE}`,
  };
}

// ------------------------------------------------------------------------------------------------ Umbrella Club

export const CLUB_NOTE = "Simplified: real premiums also pay for running the insurer.";
export interface Club { n: number; k: number; C: number }
export const premiumSlips = (x: Club) => [{ value: x.C, why: "share" }, { value: x.C * x.n, why: "divide" }, { value: x.k * x.C, why: "divide" }];
export const PREMIUM_POOL: Club[] = buildPool<Club>("premium", 24, (r) => {
  const n = r.pick([10, 20, 25, 40] as const), k = r.int(1, 3), C = r.int(4, 30) * 5000;
  const pr = premiumExact(k, C, n);
  if (pr === null || pr % 100 !== 0 || pr < 500) return null;
  if (premiumSlips({ n, k, C }).some((s) => Math.abs(s.value - pr) < 100)) return null;
  return { n, k, C };
}, (x) => `${x.n}-${x.k}-${x.C}`);
function premiumItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = PREMIUM_POOL[dealt(rng, ctx, "premium", PREMIUM_POOL.length)]!;
  return {
    ...base(seed, "premium", id),
    answer: money(premiumExact(x.k, x.C, x.n)!),
    params: { m: m("premium"), n: x.n, k: x.k, C: x.C },
    prompt: { line: "oc.prompt.premium", text: `The Umbrella Club has ${x.n} families. Its records show ${x.k} broken shelter${x.k === 1 ? "" : "s"} a year at ${fmtW(x.C)} each. What does each family pay a year?` },
    a11yDescription: `The Umbrella Club's table. ${GAME_RATE} Families in the club: ${x.n}. Broken shelters a year, from the club's records: ${x.k}. Repair cost of one shelter: ${fmtW(x.C)}. The families share the year's repair cost equally. ${CLUB_NOTE} ${TYPE}`,
  };
}
function wastedItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "wasted", WASTED_ITEMS.length);
  const it = WASTED_ITEMS[v]!;
  return {
    ...base(seed, "wasted", id),
    answer: { kind: "choice", correct: "right", options: conceptOptions(rng, it) },
    params: { m: m("wasted"), v },
    prompt: { line: `oc.prompt.wasted.${v}`, text: it.q },
    a11yDescription: `The village shelters after a calm year, every one standing. ${it.q} ${CLUB_NOTE}`,
  };
}
export interface Claim { R: number; D: number }
export const claimSlips = (x: Claim) => [{ value: x.R, why: x.R <= x.D ? "under" : "deductible" }, { value: x.D, why: x.R <= x.D ? "under" : "claim" }, { value: x.R + x.D, why: x.R <= x.D ? "under" : "claim" }];
export const CLAIM_POOL: Claim[] = buildPool<Claim>("claim", 24, (r) => {
  const D = r.pick([10000, 25000, 50000] as const), R = r.int(3, 30) * 5000;
  if (R <= D || R - D < 2500) return null;
  if (claimSlips({ R, D }).some((s) => Math.abs(s.value - (R - D)) < 100)) return null;
  return { R, D };
}, (x) => `${x.R}-${x.D}`);
export const CLAIM_UNDER_POOL: Claim[] = buildPool<Claim>("claimUnder", 8, (r) => {
  const D = r.pick([25000, 50000] as const), R = r.int(2, 9) * 5000;
  return R <= D && R >= 5000 ? { R, D } : null;
}, (x) => `${x.R}-${x.D}`);
function claimItem(rng: Rng, under: boolean, id: string, seed: number, ctx: Ctx): Item {
  const pool = under ? CLAIM_UNDER_POOL : CLAIM_POOL;
  const x = pool[dealt(rng, ctx, under ? "claimUnder" : "claim", pool.length)]!;
  return {
    ...base(seed, "claim", id),
    answer: money(claimPays(x.R, x.D)),
    params: { m: m("claim"), R: x.R, D: x.D, under: under ? 1 : 0 },
    prompt: { line: "oc.prompt.claim", text: `A storm breaks Budge's shelter. Repair: ${fmtW(x.R)}. Deductible: ${fmtW(x.D)}. How much does the club pay?` },
    a11yDescription: `An Umbrella Club claim card. ${GAME_RATE} Repair cost: ${fmtW(x.R)}. Budge's deductible (the part Budge pays first): ${fmtW(x.D)}. ${CLUB_NOTE} ${TYPE}`,
  };
}

// ------------------------------------------------------------------------------------------------ Too-Good Offer

/** An offer card: five phrases (2–3 red flags, the rest neutral), in reading order. */
export interface Card { phrases: readonly { flag: boolean; i: number }[] }
export const CARD_POOL: Card[] = buildPool<Card>("cards", 16, (r) => {
  const nf = r.int(2, 3);
  const fl = r.shuffle(FLAG_PHRASES.map((_, i) => i)).slice(0, nf);
  // no two flags of one kind on a card, so each flag is its own clue
  if (new Set(fl.map((i) => FLAG_PHRASES[i]!.kind)).size < nf) return null;
  const ne = r.shuffle(NEUTRAL_PHRASES.map((_, i) => i)).slice(0, 5 - nf);
  // a greeting, when present, opens the card
  const body = r.shuffle([...fl.map((i) => ({ flag: true, i })), ...ne.filter((i) => i !== 0).map((i) => ({ flag: false, i }))]);
  return { phrases: ne.includes(0) ? [{ flag: false, i: 0 }, ...body] : body };
}, (c) => c.phrases.map((x) => `${x.flag ? "f" : "n"}${x.i}`).sort().join(","));
export const phraseText = (x: { flag: boolean; i: number }) => (x.flag ? FLAG_PHRASES[x.i]!.text : NEUTRAL_PHRASES[x.i]!);
export const cardOf = (ex: Pick<Exercise, "params">): Card => CARD_POOL[ex.params?.c ?? 0]!;
/** The red-flag kind of an option id ("p2") on an item's card. */
export const phraseKind = (ex: Pick<Exercise, "params">, id: string) => { const x = cardOf(ex).phrases[Number(id.slice(1))]!; return x.flag ? FLAG_PHRASES[x.i]!.kind : "ordinary"; };
function flagsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const ci = dealt(rng, ctx, "flags", CARD_POOL.length);
  const c = CARD_POOL[ci]!;
  return {
    ...base(seed, "flags", id),
    answer: {
      kind: "set",
      correct: c.phrases.map((x, j) => (x.flag ? `p${j}` : "")).filter(Boolean),
      options: c.phrases.map((x, j) => opt(`p${j}`, phraseText(x))),
    },
    params: { m: m("flags"), c: ci },
    prompt: { line: "oc.prompt.flags", text: "A message for Budge. Tap every red flag, then press Check." },
    a11yDescription: `A made-up message card with five parts: ${c.phrases.map((x, j) => `part ${j + 1}, “${phraseText(x)}”`).join("; ")}. Mark every part that is a red flag, then press Check.`,
  };
}
function actItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "act", ACT_ITEMS.length);
  const it = ACT_ITEMS[v]!;
  return {
    ...base(seed, "act", id),
    answer: { kind: "choice", correct: "tell", options: rng.shuffle([opt("tell", it.right), opt("proof", it.reply), opt("test", it.test)]) },
    params: { m: m("act"), v },
    prompt: { line: `oc.prompt.act.${v}`, text: it.q },
    a11yDescription: `A made-up message from a stranger, shown on Budge's notice board. ${it.q}`,
  };
}

// ------------------------------------------------------------------------------------------------ Ten-Year Plan (finale)

export const ROWS = ["save", "bike", "mix", "storm", "offer"] as const;
export type Row = (typeof ROWS)[number];
export const ROW_TITLE: Record<Row, string> = { save: "Savings", bike: "Delivery bike", mix: "Tree mix", storm: "Storm club", offer: "Offer" };
export const ROW_OPTS: Record<Row, readonly string[]> = {
  save: ["now", "late", "jar"],
  bike: ["save", "borrow", "later"],
  mix: ["0", "1", "2"],
  storm: ["join", "deluxe", "no"],
  offer: ["tell", "proof", "test"],
};
/** Savings row: start now at r %, start in year 5 at r %, or a jar at 0 %; only "now" reaches the goal (≥ $10 margins). */
export interface SaveRow { F: number; r: number; G: number }
export const saveValues = (x: SaveRow) => ({ now: growRounded(x.F, x.r, 10)[10]!, late: growRounded(x.F, x.r, 5)[5]!, jar: x.F });
export const SAVE_POOL: SaveRow[] = buildPool<SaveRow>("save", 24, (r) => {
  const F = r.int(6, 20) * 5000, rate = r.pick([4, 5, 10] as const);
  const v = saveValues({ F, r: rate, G: 0 });
  const lo = Math.ceil((v.late + 1000) / 1000) * 1000, hi = Math.floor((v.now - 1000) / 1000) * 1000;
  if (hi < lo) return null;
  const G = r.int(lo / 1000, hi / 1000) * 1000;
  return { F, r: rate, G };
}, (x) => `${x.F}-${x.r}-${x.G}`);
/** Bike row: save first (no interest) if it reaches the price by the deadline, else the cheaper way to borrow. */
export interface BikeRow { X: number; d: number; S: number; apr: number; M: number; fee: number }
export const bikeValues = (x: BikeRow) => {
  const w = walk(x.X, x.apr, x.M);
  return { saveMonth: Math.ceil(x.X / x.S), borrowTotal: w.paid, laterTotal: x.X + x.fee, months: w.months };
};
export function bikeAnswer(x: BikeRow): "save" | "borrow" | "later" {
  const v = bikeValues(x);
  if (v.saveMonth <= x.d) return "save";
  return v.borrowTotal < v.laterTotal ? "borrow" : "later";
}
/** 24 bike rows, 8 of each right answer (save first · borrow · pay later), interleaved; totals differ by ≥ $5. */
const bikeRows = (want: "save" | "borrow" | "later") => buildPool<BikeRow>(`bike-${want}`, 8, (r) => {
  const X = r.pick([18000, 24000, 30000, 36000] as const), d = r.int(4, 6);
  const apr = r.pick(APRS), M = r.pick([5000, 6000, 8000] as const);
  const I = walk(X, apr, M).interest;
  // the pay-later fee sits a few dollars either side of the borrowing interest, so the totals must be compared
  const fee = Math.max(500, Math.round((I + r.pick([-1500, -1000, -600, 600, 1000, 1500] as const)) / 100) * 100);
  const ok = want === "save" ? [6000, 8000, 10000, 12000].filter((s) => Math.ceil(X / s) <= d) : [3000, 4000, 5000].filter((s) => Math.ceil(X / s) > d && Math.ceil(X / s) <= 12);
  if (!ok.length) return null;
  const S = r.pick(ok);
  const x = { X, d, S, apr, M, fee };
  const v = bikeValues(x);
  if (Math.abs(v.borrowTotal - v.laterTotal) < 500 || bikeAnswer(x) !== want) return null;
  return x;
}, (x) => JSON.stringify(x));
export const BIKE_POOL: BikeRow[] = (() => {
  const a = bikeRows("save"), b = bikeRows("borrow"), c = bikeRows("later");
  return spread("bike", a.flatMap((x, i) => [x, b[i]!, c[i]!]));
})();
/**
 * Mix row: three mixes of three plots and three pre-written stories (sunny, middle, frost). Rule: the mix's total in the
 * middle story reaches the goal AND in no story does it lose more than the limit in one season. Exactly one mix passes.
 * The pool is dealt with quotas (unit-tested): the frost story decides in ≥ 8 rows, the right mix has two or three
 * Cherry plots in ≥ 6 rows, the middle story varies, and no mix is always right or always wrong. The lesson is matching
 * a mix to the goal and the limit, not "avoid the bumpy tree".
 */
export const MIXES: readonly { name: string; plots: Plots }[] = [
  { name: "Three Bumpy Cherry plots", plots: [0, 0, 3] },
  { name: "Three Steady Pear plots", plots: [3, 0, 0] },
  { name: "One plot of each kind", plots: [1, 1, 1] },
  { name: "Two Cherry plots and one Pear", plots: [1, 0, 2] },
  { name: "Two Pear plots and one Cherry", plots: [2, 0, 1] },
  { name: "Three Middle Apple plots", plots: [0, 3, 0] },
];
export const MIX_STORIES = ["sunny", "middle", "frost"] as const;
export type MixStory = (typeof MIX_STORIES)[number];
export interface MixRow { sunny: number; middle: number; frost: number; mixes: readonly [number, number, number]; goal: number; limit: number }
const seasonSums = (plots: Plots, n: number) => { const s0 = seasonsOf(storyAt(n)); return s0.pear.map((_, i) => KINDS.reduce((t, k, j) => t + plots[j]! * s0[k][i]!, 0)); };
/** A mix's total in the middle story and its worst single season in each story (sunny, middle, frost). */
export function mixStats(x: Pick<MixRow, "sunny" | "middle" | "frost">, mix: number) {
  const pl = MIXES[mix]!.plots;
  return { total: sum(seasonSums(pl, x.middle)), worst: [x.sunny, x.middle, x.frost].map((n) => Math.min(...seasonSums(pl, n))) as [number, number, number] };
}
/** Why a mix misses the rule: the story where it loses most beyond the limit (checked first), else the goal; null if it passes. */
export function mixMiss(x: MixRow, mix: number): { rule: "limit"; story: MixStory } | { rule: "goal" } | null {
  const st = mixStats(x, mix);
  const over = st.worst.map((w, i) => ({ w, i })).filter((o) => o.w < -x.limit).sort((p0, q0) => p0.w - q0.w);
  if (over.length) return { rule: "limit", story: MIX_STORIES[over[0]!.i]! };
  return st.total < x.goal ? { rule: "goal" } : null;
}
export const mixPasses = (x: MixRow, mix: number) => mixMiss(x, mix) === null;
const mixCandidate = (r: Rng): MixRow | null => {
  const plain = STORIES.filter((s0) => s0.frost === null), frost = STORIES.filter((s0) => s0.frost !== null && s0.hit === "cherry");
  const sunny = r.pick(plain.filter((s0) => bumpyAnswer(s0, 1) === "cherry")).n, middle = r.pick(plain).n, fr = r.pick(frost).n;
  if (sunny === middle) return null;
  const mixes = r.shuffle(MIXES.map((_, i) => i)).slice(0, 3) as [number, number, number];
  const x0 = { sunny, middle, frost: fr };
  const st = mixes.map((i) => mixStats(x0, i));
  const goal = r.int(10, 45) * 5, limit = r.int(1, 9) * 5;
  const row: MixRow = { ...x0, mixes, goal, limit };
  const pass = mixes.map((i) => mixPasses(row, i));
  if (pass.filter(Boolean).length !== 1) return null;
  // each failing mix fails clearly: by ≥ 3 baskets on the rule it breaks
  const clear = st.every((s0, i) => pass[i] || Math.min(...s0.worst) <= -limit - 3 || (Math.min(...s0.worst) >= -limit && s0.total <= goal - 3));
  // the right mix passes with a little room too (≥ 2 baskets on each rule)
  const ok = st.every((s0, i) => !pass[i] || (s0.total >= goal + 2 && Math.min(...s0.worst) >= -limit + 2));
  return clear && ok ? row : null;
};
/** The frost story decides a row when a mix reaches the goal and breaks the limit only in the frost story. */
export const frostDecides = (x: MixRow) => x.mixes.some((i) => { const st = mixStats(x, i), mm = mixMiss(x, i); return st.total >= x.goal && mm?.rule === "limit" && st.worst[0] >= -x.limit && st.worst[1] >= -x.limit; });
export const rightMix = (x: MixRow) => x.mixes.find((i) => mixPasses(x, i))!;
const cherryHeavy = (i: number) => MIXES[i]!.plots[2]! >= 2;
const mixRows = (name: string, size: number, want: (x: MixRow) => boolean) => buildPool<MixRow>(name, size, (r) => { const x = mixCandidate(r); return x && want(x) ? x : null; }, (x) => JSON.stringify(x));
export const MIX_POOL: MixRow[] = (() => {
  const a = mixRows("mix-cherry", 8, (x) => cherryHeavy(rightMix(x)));
  const b = mixRows("mix-frost", 8, (x) => frostDecides(x) && !cherryHeavy(rightMix(x)));
  const c = mixRows("mix-other", 8, (x) => !frostDecides(x) && !cherryHeavy(rightMix(x)));
  return spread("mixrow", a.flatMap((x, i) => [x, b[i]!, c[i]!]));
})();
/** Storm row: one club within the premium budget keeps the fund above the floor; a deluxe club is over budget; no club falls below. */
export interface StormRow { F: number; R: number; L: number; b: number; p: number; D: number; p2: number; D2: number }
export const stormValues = (x: StormRow) => ({ join: x.F - x.p - x.D, deluxe: x.F - x.p2 - x.D2, no: x.F - x.R });
export const stormOk = (x: StormRow, o: "join" | "deluxe" | "no") => {
  const v = stormValues(x)[o];
  return v >= x.L && (o === "join" ? x.p <= x.b : o === "deluxe" ? x.p2 <= x.b : true);
};
export const STORM_POOL: StormRow[] = buildPool<StormRow>("storm", 24, (r) => {
  const F = r.int(16, 30) * 5000, R = r.int(10, 20) * 5000, L = r.int(4, 10) * 5000, b = r.pick([4000, 5000, 6000] as const);
  const p = b - r.pick([0, 1000, 2000] as const), D = r.pick([10000, 15000, 25000] as const);
  const p2 = b + r.pick([2000, 3000, 4000] as const), D2 = r.pick([0, 5000] as const);
  const x = { F, R, L, b, p, D, p2, D2 };
  if (!(stormOk(x, "join") && !stormOk(x, "deluxe") && !stormOk(x, "no"))) return null;
  if (stormValues(x).no > L - 2500) return null;
  return x;
}, (x) => JSON.stringify(x));
export interface Board { rows: number; save: number; bike: number; mix: number; storm: number; offer: number }
export function rowAnswer(row: Row, ex: Pick<Exercise, "params">): string {
  const P = (k: string) => ex.params?.[k] ?? 0;
  switch (row) {
    case "save": return "now";
    case "bike": return bikeAnswer(BIKE_POOL[P("bk")]!);
    case "mix": { const x = MIX_POOL[P("mx")]!; return String(x.mixes.indexOf(rightMix(x))); }
    case "storm": return "join";
    case "offer": return "tell";
  }
}
export const rowsOf = (ex: Pick<Exercise, "params">): Row[] => ROWS.slice(0, ex.params?.rows ?? 1) as Row[];
/** The order each row's options are drawn in (a permutation index per row, params o{row}). */
const PERMS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] as const;
export const rowOrder = (ex: Pick<Exercise, "params">, row: Row) => PERMS[ex.params?.[`o${ROWS.indexOf(row)}`] ?? 0]!.map((i) => ROW_OPTS[row][i]!);
function planItem(rng: Rng, rows: 1 | 2 | 3 | 4 | 5, id: string, seed: number, ctx: Ctx): Item {
  const k = dealt(rng, ctx, `plan${rows}`, 20);
  // each row draws from its own pool with an offset per row count, so the five boards of a level table never share a row
  const pick = (n: number, salt: number) => (k + salt * 5 + rows * 3) % n;
  const params: Record<string, number> = {
    m: m("plan"), rows, sv: pick(SAVE_POOL.length, 0), bk: pick(BIKE_POOL.length, 1), mx: pick(MIX_POOL.length, 2), sr: pick(STORM_POOL.length, 3), of: pick(PLAN_OFFERS.length, 4),
  };
  ROWS.forEach((_, i) => (params[`o${i}`] = rng.int(0, 5)));
  const ex = { params };
  const rs = rowsOf(ex);
  const pairs = Object.fromEntries(rs.map((row) => [row, `${row}.${rowAnswer(row, ex)}`]));
  const targets = rs.flatMap((row) => ROW_OPTS[row].map((o) => opt(`${row}.${o}`, rowOptionText(ex, row, o))));
  return {
    ...base(seed, "plan", id, rows),
    closer: true,
    // one row (levels 0–1) is a plain pick-one; two or more rows are matched row → option and checked together
    answer: rows === 1
      ? { kind: "choice", correct: pairs.save!, options: rowOrder(ex, "save").map((o) => opt(`save.${o}`, rowOptionText(ex, "save", o))) }
      : { kind: "match", pairs, items: rs.map((row) => opt(row, ROW_TITLE[row])), targets },
    params,
    prompt: { line: `oc.prompt.plan.${rows}`, text: rows === 1 ? "The Ten-Year Plan: which savings plan reaches the goal by year 10?" : `The Ten-Year Plan: choose one option in each of the ${rows} rows, then press Check.` },
    a11yDescription: `Budge's Ten-Year Plan board, one row per job. ${GAME_RATE} ${rs.map((row) => `${ROW_TITLE[row]} row: ${rowA11y(ex, row)}`).join(" ")}`,
  };
}
/** Option labels (short; the row card carries the numbers). */
export function rowOptionText(ex: Pick<Exercise, "params">, row: Row, o: string): string {
  const P = (k: string) => ex.params?.[k] ?? 0;
  switch (row) {
    case "save": { const x = SAVE_POOL[P("sv")]!; return o === "now" ? `Start now at ${x.r}%` : o === "late" ? `Start in year 5 at ${x.r}%` : "Keep it in a jar (0%)"; }
    case "bike": return o === "save" ? "Save first, then buy" : o === "borrow" ? "Borrow now and pay monthly" : "Pay later, with a fee";
    case "mix": return MIXES[MIX_POOL[P("mx")]!.mixes[Number(o)]!]!.name;
    case "storm": { const x = STORM_POOL[P("sr")]!; return o === "join" ? `Join: ${fmtW(x.p)} for the year` : o === "deluxe" ? `Deluxe club: ${fmtW(x.p2)} for the year` : "Don't join"; }
    case "offer": return o === "tell" ? "Don't reply. Tell a trusted adult" : o === "proof" ? "Reply to ask for proof" : "Try it with a little money";
  }
}
/** Each row's givens and stated rule, in words (screen readers and the board card share these facts). */
export function rowA11y(ex: Pick<Exercise, "params">, row: Row): string {
  const P = (k: string) => ex.params?.[k] ?? 0;
  switch (row) {
    case "save": {
      const x = SAVE_POOL[P("sv")]!, v = saveValues(x);
      return `Fund ${fmtW(x.F)}, goal ${fmtW(x.G)} by year 10. Year-10 balances (rounded to the cent each year): start now at ${x.r}%, ${fmt(v.now)}; start in year 5 at ${x.r}%, ${fmt(v.late)}; a jar at 0%, ${fmt(v.jar)}. Rule: reach the goal by year 10.`;
    }
    case "bike": {
      const x = BIKE_POOL[P("bk")]!, v = bikeValues(x);
      return `The bike costs ${fmtW(x.X)} and is needed by month ${x.d}. Saving ${fmtW(x.S)} a month reaches the price in month ${v.saveMonth}, with no interest. Borrowing now at ${x.apr}% APR, paying ${fmtW(x.M)} a month, costs ${fmt(v.borrowTotal)} in all. Paying later costs ${fmtW(x.X)} plus a ${fmtW(x.fee)} fee, ${fmt(v.laterTotal)}. Rule: meet the deadline at the lowest total cost.`;
    }
    case "mix": {
      const x = MIX_POOL[P("mx")]!;
      const st = x.mixes.map((i) => ({ i, ...mixStats(x, i) }));
      return `Goal: a total of at least ${x.goal} baskets in the middle story (story ${x.middle}). Limit: never lose more than ${x.limit} baskets in one season, in the sunny (story ${x.sunny}), middle or frost (story ${x.frost}) story. ${st.map((s0) => `${MIXES[s0.i]!.name}: middle-story total ${s0.total}; worst seasons ${s0.worst.map(signed).join(", ")} (sunny, middle, frost)`).join(". ")}. Rule: reach the goal and stay within the limit.`;
    }
    case "storm": {
      const x = STORM_POOL[P("sr")]!;
      return `In the storm story a shelter repair costs ${fmtW(x.R)}. The fund has ${fmtW(x.F)} before the storm and must stay at or above ${fmtW(x.L)}. The plan has ${fmtW(x.b)} for the storm year's premium. Join: ${fmtW(x.p)} for the year, deductible ${fmtW(x.D)}. Deluxe club: ${fmtW(x.p2)} for the year, deductible ${fmtW(x.D2)}. Not joining: Budge pays the whole repair. Rule: after the storm year's premium and the repair, stay at or above the floor, with the premium inside the budget.`;
    }
    case "offer": return `${PLAN_OFFERS[P("of")]!} Rule: keep the plan safe.`;
  }
}

// ------------------------------------------------------------------------------------------------ entry
function itemFor(rng: Rng, s: Slot, id: string, seed: number, ctx: Ctx): Item {
  switch (s.mode) {
    case "interest": return interestItem(rng, s, id, seed, ctx);
    case "year": return yearItem(rng, s, id, seed, ctx);
    case "compare": return compareItem(rng, id, seed, ctx);
    case "early": case "earlyMore": return earlyItem(rng, s.mode, id, seed, ctx);
    case "cost": return costItem(rng, id, seed, ctx);
    case "month": return monthItem(rng, id, seed, ctx);
    case "plans": case "plansMore": return plansItem(rng, s.mode, id, seed, ctx);
    case "grows": return growsItem(rng, id, seed, ctx);
    case "record": return recordItem(rng, id, seed, ctx);
    case "bumpy": return bumpyItem(rng, s.v, id, seed, ctx);
    case "future": return futureItem(rng, id, seed, ctx);
    case "frost": return frostItem(rng, id, seed, ctx);
    case "why": return whyItem(rng, id, seed, ctx);
    case "premium": return premiumItem(rng, id, seed, ctx);
    case "wasted": return wastedItem(rng, id, seed, ctx);
    case "claim": return claimItem(rng, s.under, id, seed, ctx);
    case "flags": return flagsItem(rng, id, seed, ctx);
    case "act": return actItem(rng, id, seed, ctx);
    case "plan": return planItem(rng, s.rows, id, seed, ctx);
  }
}

/** The guided first exercise (level 0's first step is one year of simple interest, J4.3a): $100 at 10 %. */
export function tutorialItem(): Item {
  const f: Fund = { P: 10000, r: 10 };
  return {
    ...base(7, "interest", "oc-tutorial-interest"),
    tutorial: true,
    answer: money(1000),
    params: { m: m("interest"), P: f.P, r: f.r, t: 1, lv: 0 },
    prompt: { line: "oc.prompt.tutorial", text: "Budge's fund: $100 at 10% a year. What is the interest in year 1? (10% of $100)" },
    a11yDescription: `Growing Leaves year table. ${GAME_RATE} Budge's orchard fund starts with $100 and earns 10% a year, added once a year. Year 1 starts with $100. ${TYPE}`,
  };
}

export const generateOrchard: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(OC_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `oc-${slot.mode.toLowerCase()}-l${lv}n${index}`, seed, { lv, index, band });
  return { ...item, params: { ...item.params, lv } };
};

export { KIND_NAME, gap, sum };
