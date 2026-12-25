import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import {
  MODES, type Mode, SHELF, THINGS, bestPack, fmt, itemName, saleOutcome, saveFirst, simpleInterest, sumOf, thingName, toDollars, unitGap, walkMonth,
} from "./logic";

/**
 * Budge's Month Planner — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/month-planner.md. Spec: docs/curriculum/money.md §J3.
 *
 * A round is one month at the Seaside Hut: 7 items from the inner games unlocked so far, then the Month-End Review (an
 * engine `closer`, R5a), so it always ends the round. One new idea per level (the level table marks it); no mode fills
 * more than 4 of the 7 slots at level 0, 3 after.
 *
 *   Lv  new idea                                         Month-End Review
 *   0   tutorial: hours × rate (chips, then the card)     enough? (closer only)
 *   1   take-home pay after deductions                   enough?
 *   2   a plan can't spend more than the pay             fix one envelope (closer only)
 *   3   savings first                                    + the leftover row
 *   4   unit price (2 sizes)                             fix
 *   5   a sale that isn't better                         fix
 *   6   the emergency fund                               + a surprise
 *   7   opportunity cost (3 sizes on the shelf as practice) + a surprise
 *   8   simple interest                                  + a surprise
 *   9   insured banks and credit unions                  + where the leftover goes
 *
 * Every amount is integer cents (game numbers); typed answers are whole dollars, submitted as dollars.
 */
export const MP_AGES = [9, 12] as const;
export const SKILL = {
  wages: "money.earn.wages",
  budget: "money.budget.plan",
  compare: "money.spend.compare",
  interest: "money.save.simple-interest",
  banks: "money.save.banks",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  hours: SKILL.wages, gross: SKILL.wages, takehome: SKILL.wages, enough: SKILL.wages,
  fits: SKILL.budget, left: SKILL.budget, fund: SKILL.budget, short: SKILL.budget, oppcost: SKILL.budget, fix: SKILL.budget, leftover: SKILL.budget, surprise: SKILL.budget,
  unit: SKILL.compare, sale: SKILL.compare,
  interest: SKILL.interest, total: SKILL.interest, payer: SKILL.interest,
  bank: SKILL.banks, where: SKILL.banks,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  hours: "Work out gross pay from equal rows of hourly pay: hours worked times the hourly rate",
  gross: "Work out gross pay as hours worked times the hourly rate",
  takehome: "Work out take-home pay as gross pay minus deductions",
  fits: "Choose the budget plan whose envelopes add up to no more than the pay",
  left: "Pay savings first, then work out what is left for the last envelope",
  unit: "Compare packs by the price for one item to find the better value",
  sale: "Decide whether a sale price is really a better deal than the regular price for one item",
  fund: "Use the emergency fund, not money planned for other jobs, for a surprise cost",
  short: "Work out how much more a surprise cost needs than the emergency fund holds",
  oppcost: "Name the opportunity cost of a choice: the next-best thing given up",
  interest: "Compute simple interest as the money times the rate times the years",
  total: "Compute the total after simple interest: the money saved plus the interest",
  payer: "Explain that a bank pays interest to savers",
  bank: "Explain that deposits in insured banks and credit unions are protected up to a limit",
  enough: "Compare a month's pay with the month's planned costs",
  fix: "Choose a change to the spending that makes a monthly plan last until payday, keeping savings saved",
  leftover: "Explain that money left over at the end of a month is still the saver's",
  surprise: "Use the emergency fund so a surprise cost doesn't break the monthly plan",
  where: "Choose a safe place for leftover money that is protected and earns interest",
};

export type Slot =
  | { mode: "fits" | "fix"; save: boolean }
  | { mode: "unit"; n: 2 | 3 }
  | { mode: "interest"; ten: boolean }
  | { mode: Exclude<Mode, "fits" | "fix" | "unit" | "interest"> };

/** The one new idea per level (unit-tested: every slot practises only ideas already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["gross", "enough"],
  ["takehome"],
  ["fits"],
  ["savefirst", "leftover"],
  ["unit"],
  ["sale"],
  ["emergency"],
  ["oppcost"],
  ["interest"],
  ["banks"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "fits": return s.save ? ["fits", "savefirst"] : ["fits"];
    // the fix finale applies level 2's idea (a plan can't spend more than the pay) across the calendar
    case "fix": return s.save ? ["fits", "savefirst"] : ["fits"];
    case "left": return ["savefirst"];
    case "unit": return ["unit"]; // 3 sizes is harder practice of the same idea (from level 7)
    case "hours": return ["gross"];
    case "fund": case "short": case "surprise": return ["emergency"];
    case "interest": case "total": case "payer": return ["interest"];
    case "bank": case "where": return ["banks"];
    default: return [s.mode];
  }
}

const S = <M extends Slot["mode"]>(mode: M, extra: object = {}) => ({ mode, ...extra }) as Slot;
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Payday: hours times the pay for one hour; is the pay enough for the month?", slots: [S("hours"), S("gross"), S("hours"), S("gross"), S("hours"), S("gross"), S("hours"), S("enough")] },
  { label: "Take-home pay: deductions come out of the pay", slots: [S("takehome"), S("gross"), S("takehome"), S("enough"), S("takehome"), S("gross"), S("enough"), S("enough")] },
  { label: "Envelope Planner opens: a plan can't spend more than the pay", slots: [S("fits", { save: false }), S("takehome"), S("fits", { save: false }), S("gross"), S("takehome"), S("fits", { save: false }), S("takehome"), S("fix", { save: false })] },
  { label: "Savings first: the Save envelope gets $1 of every $10; leftover money is still Budge's", slots: [S("left"), S("fits", { save: true }), S("left"), S("takehome"), S("fits", { save: true }), S("left"), S("takehome"), S("leftover")] },
  { label: "Best Buy opens: the price for one (2 sizes)", slots: [S("unit", { n: 2 }), S("left"), S("unit", { n: 2 }), S("left"), S("unit", { n: 2 }), S("left"), S("leftover"), S("fix", { save: true })] },
  { label: "A sale that isn't a better deal", slots: [S("sale"), S("unit", { n: 2 }), S("left"), S("sale"), S("unit", { n: 2 }), S("sale"), S("left"), S("fix", { save: true })] },
  { label: "Storm Surprise: the emergency fund", slots: [S("fund"), S("short"), S("sale"), S("left"), S("fund"), S("short"), S("sale"), S("surprise")] },
  { label: "Opportunity cost: what Budge gives up (3 sizes on the shelf)", slots: [S("oppcost"), S("unit", { n: 3 }), S("left"), S("oppcost"), S("unit", { n: 3 }), S("left"), S("oppcost"), S("surprise")] },
  { label: "Seed Bank opens: simple interest", slots: [S("interest", { ten: true }), S("total"), S("payer"), S("interest", { ten: false }), S("left"), S("sale"), S("fund"), S("surprise")] },
  { label: "Insured banks and credit unions", slots: [S("bank"), S("interest", { ten: false }), S("takehome"), S("bank"), S("left"), S("unit", { n: 3 }), S("short"), S("where")] },
];
export const MP_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

// ---------------------------------------------------------------- pools dealt without repeats in a round

/**
 * Every slot draws from a pool (`poolKey`). A round deals one shuffle of each pool (seeded by `band.round`, the same in
 * every band), and each slot's ordinal among that pool's slots in the whole level table picks from it, so no two slots
 * of a round (in any band the round can reach) share a wage, plan, shelf, calendar or interest setup (unit-tested).
 */
export function poolKey(s: Slot): string {
  switch (s.mode) {
    case "fits": return s.save ? "fits1" : "fits0";
    case "fix": return s.save ? "fix1" : "fix0";
    case "unit": return `unit${s.n}`;
    case "interest": return s.ten ? "seed10" : "seed";
    case "total": return "seed";
    case "hours": return "gross";
    default: return s.mode;
  }
}
export const POOL_SLOTS: Record<string, string[]> = {};
LEVELS.forEach((l, lv) => l.slots.forEach((s, i) => (POOL_SLOTS[poolKey(s)] ??= []).push(`${lv}:${i}`)));
interface Ctx { lv: number; index: number; band?: GeneratorBand }
function dealt(rng: Rng, ctx: Ctx, key: string, n: number): number {
  const k = (POOL_SLOTS[key] ?? []).indexOf(`${ctx.lv}:${ctx.index % BAND}`);
  if (ctx.band?.round === undefined || k < 0) return rng.int(0, n - 1);
  return createRng(hashSeed(ctx.band.round, "mp", key)).shuffle(Array.from({ length: n }, (_, i) => i))[k % n]!;
}
/** A fixed pool built once from a fixed seed: `make(r, i)` proposes a candidate (or null); duplicates (by `key`) are skipped. */
function buildPool<T>(name: string, size: number, make: (r: Rng, i: number) => T | null, key: (t: T) => string): T[] {
  const r = createRng(hashSeed("mp-pool", name));
  const out: T[] = [];
  const seen = new Set<string>();
  for (let guard = 0; out.length < size && guard < 400_000; guard++) {
    const t = make(r, out.length);
    if (!t) continue;
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  if (out.length < size) throw new Error(`pool ${name}: only ${out.length} of ${size}`);
  return out;
}

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: MP_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode],
  objectKind: GAME_KIND[mode], variety: GAME_KIND[mode],
});
const GAME_KIND: Record<Mode, string> = {
  hours: "payday", gross: "payday", takehome: "payday", fits: "envelopes", left: "envelopes", unit: "bestbuy", sale: "bestbuy", fund: "storm", short: "storm", oppcost: "choice",
  interest: "seed", total: "seed", payer: "seed", bank: "seed", enough: "review", fix: "review", leftover: "review", surprise: "review", where: "review",
};
/** A typed money answer: dollars (whole here), checked to the cent. */
const money = (cents: number) => ({ kind: "numeric" as const, value: toDollars(cents), tolerance: 0.004, unit: "dollars" });
/** Labels (unit-tested: every item carries its own). */
export const GAME_NUMBERS = "Game numbers. Real prices, pay and interest rates vary.";
export const DEDUCTIONS_MODEL = "Simplified model: taxes and other deductions are one amount here. Real deductions depend on many rules.";
export const INTEREST_MODEL = "Simplified model: simple interest, paid once a year.";
export const TEN_PERCENT = "10% is a game rate chosen for easy numbers; real rates vary.";
const D = 100; // one dollar in cents

// ------------------------------------------------------------------------------------------------ Payday

export interface Wage { h: number; r: number }
/** Typical wrong gross values: adding instead of multiplying, and one hour too few or too many. */
export function grossSlips(w: Wage): { value: number; why: string }[] {
  return [
    { value: w.h + w.r, why: "add" },
    { value: (w.h - 1) * w.r, why: "hour" },
    { value: (w.h + 1) * w.r, why: "hour" },
  ];
}
const distinctFrom = (answer: number, slips: readonly { value: number; why: string }[]) =>
  slips.every((x) => x.value !== answer && x.value > 0) && slips.every((x, i) => slips.every((y, j) => j <= i || x.value !== y.value || x.why === y.why));
/** Hours 2–12, rate $8–$15 (whole dollars, game numbers, none below the US federal minimum of $7.25), gross ≤ $180. The tutorial's pair (3 h × $8) is kept out. */
export const WAGE_POOL: Wage[] = buildPool<Wage>("wage", 48, (r) => {
  const w = { h: r.int(2, 12), r: r.int(8, 15) * D };
  if (w.h * w.r > 180 * D || (w.h === 3 && w.r === 8 * D)) return null;
  if (!distinctFrom(w.h * w.r, grossSlips({ h: w.h, r: w.r / D }).map((s) => ({ ...s, value: s.value * D })))) return null;
  return w;
}, (w) => `${w.h}x${w.r}`);
const grossA11y = (w: Wage) =>
  `Budge's time card from the Seaside Hut: ${w.h} hours worked, ${fmt(w.r)} for each hour. Game numbers. Type how much she earned in dollars, then press Done.`;
function grossItem(rng: Rng, mode: "gross" | "hours", id: string, seed: number, ctx: Ctx): Item {
  const w = WAGE_POOL[dealt(rng, ctx, "gross", WAGE_POOL.length)]!;
  return {
    ...base(seed, mode, id),
    answer: money(w.h * w.r),
    params: { m: m(mode), h: w.h, r: w.r },
    prompt: mode === "hours"
      ? { line: "bu.prompt.hours", text: `Budge worked ${w.h} hours at ${fmt(w.r)} an hour. Each row is one hour's pay. How much did she earn?` }
      : { line: "bu.prompt.gross", text: `Budge worked ${w.h} hours at ${fmt(w.r)} an hour. How much did she earn?` },
    a11yDescription: grossA11y(w),
  };
}

export interface Stub { g: number; d: number }
export function takehomeSlips(s: Stub): { value: number; why: string }[] {
  return [
    { value: s.g, why: "gross" },
    { value: s.g + s.d, why: "deduct" },
    { value: s.d, why: "donly" },
  ];
}
/** Gross $40–$180 from a wage pair; deductions D whole dollars, about 10–20 % of gross. */
export const STUB_POOL: Stub[] = buildPool<Stub>("stub", 44, (r) => {
  const h = r.int(4, 12), rate = r.int(8, 15);
  const g = h * rate;
  if (g < 40 || g > 180) return null;
  const lo = Math.ceil(g * 0.1), hi = Math.floor(g * 0.2);
  if (hi < lo) return null;
  const d = r.int(lo, hi);
  const s = { g: g * D, d: d * D };
  if (!distinctFrom(s.g - s.d, takehomeSlips(s))) return null;
  return s;
}, (s) => `${s.g}-${s.d}`);
function takehomeItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const s = STUB_POOL[dealt(rng, ctx, "takehome", STUB_POOL.length)]!;
  return {
    ...base(seed, "takehome", id),
    answer: money(s.g - s.d),
    params: { m: m("takehome"), g: s.g, d: s.d },
    prompt: { line: "bu.prompt.takehome", text: `Her pay is ${fmt(s.g)}. ${fmt(s.d)} comes out for taxes and other deductions. What does she take home?` },
    a11yDescription: `Budge's pay slip: gross pay (before deductions) ${fmt(s.g)}; taxes and other deductions ${fmt(s.d)}; take-home pay not filled in. ${DEDUCTIONS_MODEL} Game numbers. Type the take-home pay in dollars, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Envelope Planner

/** Envelope rows of a plan: Save (0 when the level has no Save rule yet), Home, Food, Boat, Fun. */
export type Plan = [number, number, number, number, number];
export interface Fits { pay: number; save: boolean; plans: [Plan, Plan, Plan]; right: number }
/** A whole number of $5 steps between lo and hi (both in cents). */
const step5 = (r: Rng, lo: number, hi: number) => r.int(Math.ceil(lo / (5 * D)), Math.floor(hi / (5 * D))) * 5 * D;
/**
 * Three plans for one pay: exactly one totals ≤ the pay (equal to it in about half the items); each other plan is over
 * by $5–$40, raising one envelope and lowering another (so no plan is simply bigger everywhere, and adding is needed).
 * In most items an over plan has the most Fun, so the "nicest" plan is a trap.
 */
function makeFits(r: Rng, save: boolean, i: number): Fits | null {
  const pay = r.int(15, 40) * 10 * D;
  const sv = save ? saveFirst(pay) : 0;
  const home = step5(r, pay * 0.3, pay * 0.42), food = step5(r, pay * 0.15, pay * 0.24);
  const slack = i % 2 === 0 ? 0 : r.int(1, 6) * 5 * D;
  const rest = pay - sv - home - food - slack; // boat + fun
  if (rest < 20 * D) return null;
  const boat = step5(r, 5 * D, Math.min(30 * D, rest - 10 * D));
  const fun = rest - boat;
  if (fun < 10 * D || fun % D !== 0) return null;
  const ok: Plan = [sv, home, food, boat, fun];
  // over plans: one envelope up by (over + down), another down by `down`. Where Fun sits among the plans varies by item
  // (i % 5): 0–2 one over plan has the most Fun and the other the least (the fitting plan is in the middle); 3 both over
  // plans have more Fun; 4 both have less. So an over plan has the most Fun in 80 % of items, and no "most / least Fun"
  // shortcut finds the fitting plan.
  const kind = i % 5;
  const over = (upFun: boolean): Plan | null => {
    const by = r.int(1, 8) * 5 * D, down = r.int(1, 3) * 5 * D;
    const upIx = upFun ? 4 : r.pick([2, 3]);
    const downIx = upFun ? r.pick([2, 3]) : 4;
    const pl = [...ok] as Plan;
    pl[upIx] = pl[upIx]! + by + down;
    pl[downIx] = pl[downIx]! - down;
    return pl[downIx]! >= 5 * D ? pl : null;
  };
  const a = over(kind !== 4), b = over(kind === 3);
  if (!a || !b) return null;
  const plans = [ok, a, b];
  const tot = plans.map(sumOf);
  if (tot[1] === tot[2] || plans[1]!.join() === plans[2]!.join()) return null;
  if (!(tot[0]! <= pay && tot[1]! > pay && tot[2]! > pay && tot[1]! - pay <= 40 * D && tot[2]! - pay <= 40 * D)) return null;
  const funs = plans.map((x) => x[4]);
  if (new Set(funs).size !== 3) return null;
  const order = r.shuffle([0, 1, 2]);
  return { pay, save, plans: order.map((k) => plans[k]!) as [Plan, Plan, Plan], right: order.indexOf(0) };
}
export const FITS_POOLS: Record<"fits0" | "fits1", Fits[]> = {
  fits0: buildPool<Fits>("fits0", 30, (r, i) => makeFits(r, false, i), (f) => JSON.stringify([f.pay, f.plans])),
  fits1: buildPool<Fits>("fits1", 30, (r, i) => makeFits(r, true, i), (f) => JSON.stringify([f.pay, f.plans])),
};
export function fitsParams(f: Fits): Record<string, number> {
  const out: Record<string, number> = { pay: f.pay, sv: f.save ? 1 : 0, c: f.right };
  f.plans.forEach((pl, j) => pl.forEach((v, k) => (out[`e${j}${k}`] = v)));
  return out;
}
export function fitsOf(ex: Pick<Exercise, "params">): Fits {
  const P = (k: string) => ex.params?.[k] ?? 0;
  const plans = [0, 1, 2].map((j) => [0, 1, 2, 3, 4].map((k) => P(`e${j}${k}`)) as Plan) as [Plan, Plan, Plan];
  return { pay: P("pay"), save: P("sv") === 1, plans, right: P("c") };
}
export const PLAN_NAME = ["Plan A", "Plan B", "Plan C"] as const;
const planA11y = (f: Fits) =>
  `Budge's pay: ${fmt(f.pay)}. Three plans as envelope tables. ${f.plans.map((pl, j) => `${PLAN_NAME[j]}: ${f.save ? `Save ${fmt(pl[0])}, ` : ""}Home ${fmt(pl[1])}, Food ${fmt(pl[2])}, Boat ${fmt(pl[3])}, Fun ${fmt(pl[4])}`).join(". ")}. Game numbers.`;
function fitsItem(rng: Rng, save: boolean, id: string, seed: number, ctx: Ctx): Item {
  const key = save ? "fits1" : "fits0";
  const f = FITS_POOLS[key][dealt(rng, ctx, key, FITS_POOLS[key].length)]!;
  return {
    ...base(seed, "fits", id),
    answer: { kind: "choice", correct: `p${f.right}`, options: PLAN_NAME.map((n, j) => opt(`p${j}`, n)) },
    params: { m: m("fits"), ...fitsParams(f) },
    prompt: { line: "bu.prompt.fits", text: `Budge's pay is ${fmt(f.pay)}. Which plan fits her pay?` },
    a11yDescription: planA11y(f),
  };
}

export interface Left { pay: number; s: number; home: number; food: number; boat: number }
export const leftOf = (x: Left) => x.pay - x.s - x.home - x.food - x.boat;
/** Typical wrong "left for Fun" values: savings forgotten, the planned total, one envelope missed. */
export function leftSlips(x: Left): { value: number; why: string }[] {
  const l = leftOf(x);
  return [
    { value: l + x.s, why: "savefirst" },
    { value: x.s + x.home + x.food + x.boat, why: "spent" },
    { value: l + x.home, why: "missed" },
    { value: l + x.food, why: "missed" },
    { value: l + x.boat, why: "missed" },
  ];
}
/** Pay $150–$400 (a multiple of $10), Save one tenth first; Home, Food, Boat whole dollars; left for Fun $5–$60. */
export const LEFT_POOL: Left[] = buildPool<Left>("left", 36, (r) => {
  const pay = r.int(15, 40) * 10 * D;
  const s = saveFirst(pay);
  const x = { pay, s, home: r.int(Math.ceil(pay * 0.3 / D), Math.floor(pay * 0.42 / D)) * D, food: r.int(Math.ceil(pay * 0.15 / D), Math.floor(pay * 0.25 / D)) * D, boat: r.int(5, 30) * D };
  const l = leftOf(x);
  if (l < 5 * D || l > 60 * D) return null;
  const sl = leftSlips(x);
  if (!distinctFrom(l, sl)) return null;
  return x;
}, (x) => `${x.pay}-${x.home}-${x.food}-${x.boat}`);
function leftItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = LEFT_POOL[dealt(rng, ctx, "left", LEFT_POOL.length)]!;
  return {
    ...base(seed, "left", id),
    answer: money(leftOf(x)),
    params: { m: m("left"), pay: x.pay, s: x.s, home: x.home, food: x.food, boat: x.boat },
    prompt: { line: "bu.prompt.left", text: `Pay ${fmt(x.pay)}. Savings first: ${fmt(x.s)}. Then Home, Food and Boat. How much is left for Fun?` },
    a11yDescription: `Budge's envelopes for the month. Pay ${fmt(x.pay)}. Save (first, one tenth of the pay) ${fmt(x.s)}; Home ${fmt(x.home)}; Food ${fmt(x.food)}; Boat ${fmt(x.boat)}; Fun not filled in. Game numbers. Type what is left for Fun in dollars, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Best Buy

export interface Pack { count: number; price: number }
export interface Shelf { item: number; packs: Pack[] }
export const COUNTS = [2, 3, 4, 5, 6, 8, 10, 12] as const;
/**
 * 2 or 3 sizes of one countable item, sorted by count. A unique lowest price for one, ≥ 5¢ below the next; distinct
 * tags. The best pack is spread evenly across the sizes (pool order), so the biggest pack is the best value in at most
 * half the items, and with 3 sizes the lowest tag is often not the best value.
 */
function makeShelf(r: Rng, n: 2 | 3, i: number): Shelf | null {
  const counts = r.shuffle([...COUNTS]).slice(0, n).sort((a, b) => a - b);
  const units = counts.map(() => r.int(20, 99));
  // 2 sizes: every sixth item is an exact tie, so "They cost the same for one" is sometimes right
  if (n === 2 && i % 6 === 5) {
    const tie = counts.map((c) => ({ count: c, price: c * units[0]! }));
    return { item: r.int(0, SHELF.length - 1), packs: tie };
  }
  const packs = counts.map((c, k) => ({ count: c, price: c * units[k]! }));
  const best = bestPack(packs);
  if (best !== i % n || unitGap(packs) < 5) return null;
  if (new Set(packs.map((x) => x.price)).size !== n) return null;
  return { item: r.int(0, SHELF.length - 1), packs };
}
export const SHELF_POOLS: Record<"unit2" | "unit3", Shelf[]> = {
  unit2: buildPool<Shelf>("unit2", 30, (r, i) => makeShelf(r, 2, i), (s) => JSON.stringify(s)),
  unit3: buildPool<Shelf>("unit3", 30, (r, i) => makeShelf(r, 3, i), (s) => JSON.stringify(s)),
};
export const packText = (s: Pick<Shelf, "item">, pk: Pack) => `${pk.count} ${itemName(s.item, pk.count)} for ${fmt(pk.price)}`;
export function shelfOf(ex: Pick<Exercise, "params">): Shelf {
  const P = (k: string) => ex.params?.[k] ?? 0;
  const n = P("n");
  return { item: P("it"), packs: Array.from({ length: n }, (_, k) => ({ count: P(`c${k}`), price: P(`p${k}`) })) };
}
/** Index of the pack with the lowest tag, and of the biggest pack. */
export const lowestTag = (s: Shelf) => s.packs.reduce((b, x, k) => (x.price < s.packs[b]!.price ? k : b), 0);
export const biggest = (s: Shelf) => s.packs.length - 1;
function unitItem(rng: Rng, n: 2 | 3, id: string, seed: number, ctx: Ctx): Item {
  const key = `unit${n}` as const;
  const s = SHELF_POOLS[key][dealt(rng, ctx, key, SHELF_POOLS[key].length)]!;
  const best = bestPack(s.packs);
  const opts = s.packs.map((pk, k) => opt(`k${k}`, packText(s, pk)));
  if (n === 2) opts.push(opt("same", "They cost the same for one"));
  const params: Record<string, number> = { m: m("unit"), n, it: s.item };
  s.packs.forEach((pk, k) => { params[`c${k}`] = pk.count; params[`p${k}`] = pk.price; });
  return {
    ...base(seed, "unit", id),
    answer: { kind: "choice", correct: best < 0 ? "same" : `k${best}`, options: opts },
    params,
    prompt: { line: n === 2 ? "bu.prompt.unit" : "bu.prompt.unit3", text: n === 2 ? `Which pack is the better value (the lowest price for one ${SHELF[s.item]!.one}), or do they cost the same for one?` : `Which pack is the better value (the lowest price for one ${SHELF[s.item]!.one})?` },
    a11yDescription: `The market shelf: ${s.packs.map((pk) => packText(s, pk)).join("; ")}. Game prices.`,
  };
}

export interface Sale { item: number; k: number; x: number; u: number }
/** "Sale! k for X" against "u each" (X ÷ k whole cents): the sale is better, the regular price is better, or they're the same, about a third each. */
export const SALE_POOL: Sale[] = buildPool<Sale>("sale", 36, (r, i) => {
  const want = (["sale", "regular", "same"] as const)[i % 3]!;
  const k = r.int(2, 6), u = r.int(30, 99);
  const d = r.int(5, 20);
  const s = want === "same" ? u : want === "sale" ? u - d : u + d;
  if (s < 15 || s > 99) return null;
  const x = { item: r.int(0, SHELF.length - 1), k, x: k * s, u };
  return saleOutcome(x.k, x.x, x.u) === want ? x : null;
}, (s) => `${s.item}-${s.k}-${s.x}-${s.u}`);
export function saleOf(ex: Pick<Exercise, "params">): Sale {
  const P = (k: string) => ex.params?.[k] ?? 0;
  return { item: P("it"), k: P("k"), x: P("x"), u: P("u") };
}
function saleItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const s = SALE_POOL[dealt(rng, ctx, "sale", SALE_POOL.length)]!;
  const many = itemName(s.item, 2), one = itemName(s.item, 1);
  return {
    ...base(seed, "sale", id),
    answer: { kind: "choice", correct: saleOutcome(s.k, s.x, s.u), options: rng.shuffle([opt("sale", `The sale: ${s.k} for ${fmt(s.x)}`), opt("regular", `The regular price: ${fmt(s.u)} each`), opt("same", "They cost the same for one")]) },
    params: { m: m("sale"), it: s.item, k: s.k, x: s.x, u: s.u },
    prompt: { line: "bu.prompt.sale", text: `Sale! ${s.k} ${many} for ${fmt(s.x)}. Regular price: ${fmt(s.u)} for one ${one}. Which is the better deal?` },
    a11yDescription: `Two signs on the shelf: "Sale! ${s.k} ${many} for ${fmt(s.x)}" and "Regular price: ${fmt(s.u)} each". Game prices.`,
  };
}

// ------------------------------------------------------------------------------------------------ Storm Surprise

export interface Fund { repair: number; em: number; food: number; save: number }
/** The emergency fund covers the repair (E ≥ R); Food and Save hold money planned for other jobs. */
export const FUND_POOL: Fund[] = buildPool<Fund>("fund", 30, (r) => {
  const repair = r.int(4, 16) * 5 * D, em = repair + r.int(0, 6) * 5 * D;
  const food = r.int(8, 16) * 5 * D, save = r.int(2, 8) * 5 * D;
  return em <= 100 * D ? { repair, em, food, save } : null;
}, (f) => `${f.repair}-${f.em}-${f.food}-${f.save}`);
function fundItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const f = FUND_POOL[dealt(rng, ctx, "fund", FUND_POOL.length)]!;
  return {
    ...base(seed, "fund", id),
    answer: { kind: "choice", correct: "emergency", options: rng.shuffle([opt("emergency", `Emergency: ${fmt(f.em)}`), opt("food", `Food: ${fmt(f.food)}`), opt("save", `Save: ${fmt(f.save)}`)]) },
    params: { m: m("fund"), rp: f.repair, em: f.em, fo: f.food, sv: f.save },
    prompt: { line: "bu.prompt.fund", text: `The storm cracked the hut's window. The repair costs ${fmt(f.repair)}. Which envelope should pay for it?` },
    a11yDescription: `The window repair bill: ${fmt(f.repair)}. Three envelopes: Emergency ${fmt(f.em)}, kept for surprises; Food ${fmt(f.food)}, for food this month; Save ${fmt(f.save)}, for the telescope fund. Game numbers.`,
  };
}
export interface Short { repair: number; em: number }
export function shortSlips(x: Short): { value: number; why: string }[] {
  return [{ value: x.repair, why: "gap" }, { value: x.em, why: "gap" }, { value: x.repair + x.em, why: "gap" }];
}
/** E < R; the gap R − E is $5–$50. */
export const SHORT_POOL: Short[] = buildPool<Short>("short", 30, (r) => {
  const em = r.int(4, 12) * 5 * D, gap = r.int(1, 10) * 5 * D;
  const x = { repair: em + gap, em };
  return distinctFrom(gap, shortSlips(x)) ? x : null;
}, (x) => `${x.repair}-${x.em}`);
function shortItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = SHORT_POOL[dealt(rng, ctx, "short", SHORT_POOL.length)]!;
  return {
    ...base(seed, "short", id),
    answer: money(x.repair - x.em),
    params: { m: m("short"), rp: x.repair, em: x.em },
    prompt: { line: "bu.prompt.short", text: `The window repair costs ${fmt(x.repair)}. The emergency fund has ${fmt(x.em)}. How much more is needed?` },
    a11yDescription: `The window repair bill: ${fmt(x.repair)}. The Emergency envelope holds ${fmt(x.em)}. Game numbers. Type how much more the repair needs in dollars, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Opportunity cost

export interface Opp { a: number; b: number; price: number }
/** Two things at the same price P, and exactly P in the Fun envelope: choosing one gives up the other. */
export const OPP_POOL: Opp[] = buildPool<Opp>("oppcost", 30, (r) => {
  const a = r.int(0, THINGS.length - 1), b = r.int(0, THINGS.length - 1);
  return a === b ? null : { a, b, price: r.int(6, 20) * D };
}, (x) => `${Math.min(x.a, x.b)}-${Math.max(x.a, x.b)}`);
function oppItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = OPP_POOL[dealt(rng, ctx, "oppcost", OPP_POOL.length)]!;
  const A = thingName(x.a), B = thingName(x.b);
  return {
    ...base(seed, "oppcost", id),
    answer: { kind: "choice", correct: "other", options: rng.shuffle([opt("other", `The ${B}`), opt("chosen", `The ${A}`), opt("nothing", "Nothing: choosing is free")]) },
    params: { m: m("oppcost"), a: x.a, b: x.b, pr: x.price },
    prompt: { line: "bu.prompt.choice", text: `Budge has ${fmt(x.price)} for fun. The ${A} and the ${B} each cost ${fmt(x.price)}. She chooses the ${A}. What is the opportunity cost?` },
    a11yDescription: `Budge's Fun envelope holds ${fmt(x.price)}. Two price tags: the ${A}, ${fmt(x.price)}; the ${B}, ${fmt(x.price)}. Budge chooses the ${A}. Game prices.`,
  };
}

// ------------------------------------------------------------------------------------------------ Seed Bank

export interface Seed { P: number; r: number; t: number }
/** Typical wrong interest values: one year's only, the total, and P × r × t with the ÷ 100 forgotten. */
export function interestSlips(x: Seed): { value: number; why: string }[] {
  const I = simpleInterest(x.P, x.r, x.t);
  const out = [{ value: x.P + I, why: "total" }, { value: x.P * x.r * x.t, why: "percent" }];
  if (x.t >= 2) out.unshift({ value: simpleInterest(x.P, x.r, 1), why: "years" });
  return out;
}
export function totalSlips(x: Seed): { value: number; why: string }[] {
  const I = simpleInterest(x.P, x.r, x.t);
  const out = [{ value: I, why: "addback" }];
  if (x.t >= 2) out.push({ value: x.P + simpleInterest(x.P, x.r, 1), why: "years" });
  return out;
}
/** P $100–$1,000 in $100 steps, r 2–5 % a year, t 2–4 years: whole-dollar interest. */
export const SEED_POOL: Seed[] = buildPool<Seed>("seed", 40, (r) => {
  const x = { P: r.int(1, 10) * 100 * D, r: r.int(2, 5), t: r.int(2, 4) };
  const I = simpleInterest(x.P, x.r, x.t);
  if (I % D !== 0) return null;
  return distinctFrom(I, interestSlips(x)) && distinctFrom(x.P + I, totalSlips(x)) ? x : null;
}, (x) => `${x.P}-${x.r}-${x.t}`);
/** The first level-8 item: 10 % for one year (a game rate chosen for easy numbers). */
export const SEED10_POOL: Seed[] = Array.from({ length: 10 }, (_, i) => ({ P: (i + 1) * 100 * D, r: 10, t: 1 }));
const yearsText = (t: number) => `${t} year${t === 1 ? "" : "s"}`;
const seedA11y = (x: Seed) =>
  `Hoot's seed bank card: Budge saves ${fmt(x.P)} at ${x.r}% simple interest a year, for ${yearsText(x.t)}. ${INTEREST_MODEL} ${x.r === 10 ? TEN_PERCENT : "Game rate; real rates vary."}`;
function seedItem(rng: Rng, mode: "interest" | "total", ten: boolean, id: string, seed: number, ctx: Ctx): Item {
  const key = ten ? "seed10" : "seed";
  const pool = ten ? SEED10_POOL : SEED_POOL;
  const x = pool[dealt(rng, ctx, key, pool.length)]!;
  const I = simpleInterest(x.P, x.r, x.t);
  const ask = mode === "interest" ? `How much interest after ${yearsText(x.t)}?` : `How much will she have after ${yearsText(x.t)}?`;
  return {
    ...base(seed, mode, id),
    answer: money(mode === "interest" ? I : x.P + I),
    params: { m: m(mode), P: x.P, r: x.r, t: x.t },
    prompt: { line: mode === "interest" ? "bu.prompt.interest" : "bu.prompt.total", text: `Budge saves ${fmt(x.P)} at ${x.r}% simple interest a year. ${ask}` },
    a11yDescription: `${seedA11y(x)} Type the ${mode === "interest" ? "interest" : "total"} in dollars, then press Done.`,
  };
}
/** "Who pays the interest?" with three savers (so a repeated level isn't the same item every round). */
export const SAVERS = [{ name: "Budge", her: "her" }, { name: "Bobbo", her: "his" }, { name: "Rumble", her: "his" }] as const;
function payerItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "payer", SAVERS.length);
  const sv = SAVERS[v]!;
  return {
    ...base(seed, "payer", id),
    answer: { kind: "choice", correct: "bank", options: rng.shuffle([opt("bank", `The bank pays ${sv.name}`), opt("budge", `${sv.name} pays the bank`), opt("nobody", "Nobody: it just appears")]) },
    params: { m: m("payer"), v },
    prompt: { line: "bu.prompt.payer", text: `${sv.name} keeps ${sv.her} savings in Hoot's seed bank. Who pays the interest on ${sv.name}'s savings?` },
    a11yDescription: `Hoot's seed bank, a little round building with a leaf sign, where ${sv.name} keeps a savings account. Savings there earn interest each year.`,
  };
}

/**
 * Deposit-insurance concept items (Hoot). Every statement follows the FDIC's and the NCUA's own wording (docs/worlds/
 * month-planner.md, sources M1 and M2): insured deposits are protected up to a limit, even if the bank or credit union
 * closes; cash at home isn't deposit insurance's job. Credit unions are called federally insured (some are privately
 * insured, M2). Each item has its own scene and text alternative, so the words match the screen. No real institution is named, and every amount is far under the
 * limit, so the child-facing words are "protected, up to a limit".
 */
export type BankScene = "bank" | "cu" | "jar" | "jarbank" | "accounts";
export interface BankItem { id: string; text: string; correct: string; options: readonly [string, string][]; hint: Record<string, string>; scene: BankScene; a11y: string }
const SEEDBANK = "Hoot's seed bank, a little round building with a leaf sign: an insured bank in the game.";
export const BANK_ITEMS: readonly BankItem[] = [
  { id: "closes", scene: "bank", a11y: `${SEEDBANK} Budge's savings card there: $300.00.`, text: "Budge has $300.00 saved at an insured bank. If the bank closed, what would happen to her savings?", correct: "protected", options: [["protected", "They're protected by deposit insurance"], ["lose", "She would lose them"], ["half", "She would get back half"]], hint: { lose: "insured", half: "insured" } },
  { id: "notcovered", scene: "jarbank", a11y: `A jar of cash on a shelf at home, $50.00, beside ${SEEDBANK}`, text: "Which of these is NOT protected by deposit insurance?", correct: "jar", options: [["jar", "$50.00 in a jar at home"], ["savings", "$50.00 in a savings account at an insured bank"], ["checking", "$50.00 in a checking account at an insured bank"]], hint: { savings: "jar", checking: "jar" } },
  { id: "creditunion", scene: "cu", a11y: "A credit union building (federally insured, in the game) and Bobbo's savings card there: $200.00.", text: "Bobbo saves $200.00 at a federally insured credit union. Is it protected by deposit insurance?", correct: "yes", options: [["yes", "Yes, up to a limit"], ["banksonly", "No: only banks have deposit insurance"], ["over", "Only the part over $1,000.00"]], hint: { banksonly: "cu", over: "limit" } },
  { id: "limit", scene: "bank", a11y: `${SEEDBANK} Budge's savings card there.`, text: "How much of Budge's savings does deposit insurance protect at an insured bank?", correct: "uptolimit", options: [["uptolimit", "Her deposits, up to a limit"], ["nolimit", "Any amount at all: there's no limit"], ["first10", "Only the first $10.00"]], hint: { nolimit: "limit", first10: "limit" } },
  { id: "interest", scene: "jarbank", a11y: `A jar of cash on a shelf at home, $200.00, beside ${SEEDBANK}`, text: "Budge could keep $200.00 in a jar at home or in a savings account at the seed bank. Which one can earn interest?", correct: "account", options: [["account", "The savings account at the seed bank"], ["jarhome", "The jar at home"], ["both", "Both earn the same"]], hint: { jarhome: "jar", both: "jar" } },
  { id: "stillhers", scene: "bank", a11y: `${SEEDBANK} Budge's deposit slip: $100.00.`, text: "Budge deposits $100.00 at the seed bank. Whose money is it now?", correct: "hers", options: [["hers", "Still Budge's: she can take it out"], ["banks", "The bank's: she can't get it back"], ["gone", "Nobody's: it's spent"]], hint: { banks: "stillhers", gone: "stillhers" } },
  { id: "why", scene: "jarbank", a11y: `A jar of cash on a shelf at home beside ${SEEDBANK}`, text: "Why do many people keep their savings in an insured bank or credit union?", correct: "safe", options: [["safe", "It's protected, up to a limit, and it can earn interest"], ["spend", "So the bank can spend it for them"], ["never", "So it can never be taken out"]], hint: { spend: "stillhers", never: "stillhers" } },
  { id: "twoaccounts", scene: "accounts", a11y: `${SEEDBANK} Two of Budge's account cards there: savings $300.00 and checking $100.00.`, text: "Budge has $300.00 in savings and $100.00 in checking at one insured bank. How much is protected?", correct: "all", options: [["all", "All $400.00"], ["savingsonly", "Only the $300.00 in savings"], ["none", "None of it"]], hint: { savingsonly: "accounts", none: "insured" } },
  { id: "cucloses", scene: "cu", a11y: "A credit union building (federally insured, in the game) and Rumble's savings card there: $150.00.", text: "Rumble saves $150.00 at a federally insured credit union. If it closed, what would happen to his savings?", correct: "protected", options: [["protected", "They're protected by deposit insurance"], ["lose", "He would lose them"], ["half", "He would get back half"]], hint: { lose: "insured", half: "insured" } },
  { id: "lostjar", scene: "jar", a11y: "An empty jar on a shelf at home, where Budge kept $40.00 in cash.", text: "Budge's $40.00 in a jar at home goes missing. Does deposit insurance pay it back?", correct: "no", options: [["no", "No: it protects money deposited in insured banks and credit unions"], ["yes", "Yes, all of it"], ["halfback", "Yes, half of it"]], hint: { yes: "jar", halfback: "jar" } },
];
function bankItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const q = dealt(rng, ctx, "bank", BANK_ITEMS.length);
  const b = BANK_ITEMS[q]!;
  return {
    ...base(seed, "bank", id),
    answer: { kind: "choice", correct: b.correct, options: rng.shuffle(b.options.map(([i, t]) => opt(i, t))) },
    params: { m: m("bank"), q },
    prompt: { line: `bu.prompt.bank.${b.id}`, text: b.text },
    a11yDescription: b.a11y,
  };
}

// ------------------------------------------------------------------------------------------------ Month-End Review (calendar)

/**
 * A month on the calendar strip: pay, the envelopes set aside first (Save, and from level 6 Emergency), and the same
 * spending each week (Home, Food, Boat, Fun). The calendar solver (`walkMonth`) walks the four weeks.
 */
export interface Month { pay: number; save: number; em: number; weekly: [number, number, number, number] }
export const WEEKLY = ["Home", "Food", "Boat", "Fun"] as const;
export const available = (x: Pick<Month, "pay" | "save" | "em">) => x.pay - x.save - x.em;
export const weeklyOf = (x: Pick<Month, "weekly">) => sumOf(x.weekly);
const weekly = (r: Rng, home: [number, number], food: [number, number]): [number, number, number, number] =>
  [step5(r, home[0] * D, home[1] * D), step5(r, food[0] * D, food[1] * D), step5(r, 5 * D, 15 * D), step5(r, 10 * D, 25 * D)];

export type Outcome = "some" | "exact" | "short";
export interface Enough { pay: number; w: number }
/** Levels 0–1: pay against 4 equal weeks of planned costs: enough with some left, exactly enough, or not enough (balanced). */
export const enoughOutcome = (x: Enough): Outcome => (x.pay > 4 * x.w ? "some" : x.pay === 4 * x.w ? "exact" : "short");
export const ENOUGH_POOL: Enough[] = buildPool<Enough>("enough", 30, (r, i) => {
  const want = (["some", "exact", "short"] as const)[i % 3]!;
  const w = r.int(2, 12) * 5 * D, d = r.int(1, 6) * 5 * D;
  const pay = want === "exact" ? 4 * w : want === "some" ? 4 * w + d : 4 * w - d;
  const x = { pay, w };
  return pay >= 30 * D && pay <= 240 * D && enoughOutcome(x) === want ? x : null;
}, (x) => `${x.pay}-${x.w}`);

export interface Fix extends Month { target: 2 | 3; works: number; small: number; once: number; more: number; level2: boolean }
/**
 * Levels 2–5: the plan runs out in week 4. Three changes, exactly one of which works (unit-tested with the calendar
 * walk): cut the Fun (or Boat) money by `works` every week; a change that is too small, which alternates by item between
 * a smaller weekly cut (`small`) and a bigger cut in week 4 only (`once`, more than the weekly cut but less than the
 * shortfall), so the biggest number on an option is right in only about half the items and the weeks have to be walked;
 * and either (level 2) spend more on the other want, or (level 3+) use the Save envelope, which breaks "savings stay
 * saved" (the question names that rule). No change ever touches Home or Food.
 */
function makeFix(r: Rng, save: boolean, i: number): Fix | null {
  const pay = r.int(save ? 26 : 24, 40) * 10 * D;
  const sv = save ? saveFirst(pay) : 0;
  const wk = weekly(r, [30, 50], [20, 30]);
  const A = pay - sv, W = sumOf(wk);
  const short = 4 * W - A;
  if (short < 10 * D || short > 40 * D) return null;
  const target = r.chance(0.6) ? 3 : 2;
  const works = Math.ceil(short / 4 / (5 * D)) * 5 * D;
  if (wk[target]! < works + 5 * D) return null;
  let small = 0, once = 0;
  if (i % 2 === 0) {
    small = works - 5 * D;
    if (small < 5 * D) return null;
  } else {
    const lo = works / (5 * D) + 1, hi = Math.min(Math.ceil(short / (5 * D)) - 1, wk[target]! / (5 * D));
    if (hi < lo) return null;
    once = r.int(lo, hi) * 5 * D;
  }
  const x: Fix = { pay, save: sv, em: 0, weekly: wk, target, works, small, once, more: 5 * D, level2: !save };
  if (!lastsWith(x, "works") || lastsWith(x, "small") || lastsWith(x, "other") || coversWith(x, "small")) return null;
  return x;
}
export type FixChange = "works" | "small" | "other";
/** Breaks a rule rather than the numbers: level 3+'s "use the savings" (Rule 3: savings stay saved). */
export const breaksRule = (x: Pick<Fix, "level2">, c: FixChange) => c === "other" && !x.level2;
/** The month's weekly spending after a change (level 2's third change spends more on the other want). */
export function weeklyAfter(x: Fix, c: FixChange): number {
  const W = weeklyOf(x);
  if (c === "works") return W - x.works;
  if (c === "small") return W - x.small;
  return x.level2 ? W + x.more : W;
}
/** Money available for the weeks after a change (only "use the savings" would change it). */
export const availableAfter = (x: Fix, c: FixChange) => available(x) + (breaksRule(x, c) ? x.save : 0);
/** The calendar walk with a change (a one-week cut lowers week 4 only). */
export const fixWalk = (x: Fix, c: FixChange) => walkMonth(availableAfter(x, c), weeklyAfter(x, c), c === "small" && x.once ? { week: 4, amount: -x.once } : null);
/** Does the change make the money last (calendar walk) and keep the rules? */
export const lastsWith = (x: Fix, c: FixChange) => fixWalk(x, c).runsOut === 0 && !breaksRule(x, c);
/** Money-wise only (the calendar walk, ignoring Rule 3). */
export const coversWith = (x: Fix, c: FixChange) => fixWalk(x, c).runsOut === 0;
export const FIX_POOLS: Record<"fix0" | "fix1", Fix[]> = {
  fix0: buildPool<Fix>("fix0", 24, (r, i) => makeFix(r, false, i), (x) => JSON.stringify([x.pay, x.weekly, x.target, x.once])),
  fix1: buildPool<Fix>("fix1", 24, (r, i) => makeFix(r, true, i), (x) => JSON.stringify([x.pay, x.weekly, x.target, x.once])),
};

export interface End extends Month { end: number }
/** Levels 3+ leftover and level 9 "where": every week covered, with $5–$40 left at the end of the month. */
const makeEnd = (r: Rng): End | null => {
  const pay = r.int(24, 40) * 10 * D;
  const sv = saveFirst(pay);
  const wk = weekly(r, [30, 50], [20, 30]);
  const end = pay - sv - 4 * sumOf(wk);
  return end >= 5 * D && end <= 40 * D ? { pay, save: sv, em: 0, weekly: wk, end } : null;
};
export const END_POOLS: Record<"leftover" | "where", End[]> = {
  leftover: buildPool<End>("leftover", 24, makeEnd, (x) => JSON.stringify([x.pay, x.weekly])),
  where: buildPool<End>("where", 24, makeEnd, (x) => JSON.stringify([x.pay, x.weekly])),
};

export interface Surprise extends Month { repair: number; week: number; cut: number }
/**
 * Levels 6–8: the plan fits (4 weeks ≤ the money available, with a little slack), then the window repair arrives in
 * week 2–4 and would make the money run out. Paying it from the Emergency envelope (E ≥ R) keeps every week covered;
 * using the Save envelope breaks "savings stay saved"; spending `cut` less on Fun that week is too small.
 */
function makeSurprise(r: Rng): Surprise | null {
  const pay = r.int(28, 40) * 10 * D;
  const sv = saveFirst(pay);
  const em = r.int(4, 12) * 5 * D;
  const wk = weekly(r, [30, 45], [20, 30]);
  const slack = pay - sv - em - 4 * sumOf(wk);
  if (slack < 0 || slack > 15 * D) return null;
  const repair = r.int(Math.ceil((slack + 10 * D) / (5 * D)), em / (5 * D)) * 5 * D;
  const week = r.int(2, 4);
  const cut = 5 * D;
  if (repair > em || repair <= slack + cut || wk[3] < cut) return null;
  const x = { pay, save: sv, em, weekly: wk, repair, week, cut };
  return surpriseLasts(x, "fund") && !surpriseLasts(x, "small") ? x : null;
}
export type SurpriseChange = "fund" | "save" | "small";
/** The month's walk after a choice: the repair paid from the fund (off the calendar), from the savings, or from the weeks' money less a small cut. */
export function surpriseWalk(x: Surprise, c: SurpriseChange) {
  const A = available(x), W = weeklyOf(x);
  if (c === "fund") return walkMonth(A, W);
  if (c === "save") return walkMonth(A + x.save, W, { week: x.week, amount: x.repair });
  return walkMonth(A, W, { week: x.week, amount: x.repair - x.cut });
}
export const surpriseLasts = (x: Surprise, c: SurpriseChange) => surpriseWalk(x, c).runsOut === 0 && c !== "save";
export const SURPRISE_POOL: Surprise[] = buildPool<Surprise>("surprise", 30, makeSurprise, (x) => JSON.stringify([x.pay, x.em, x.weekly, x.repair, x.week]));

/** Rebuild the month on the board from an item's params. */
export function monthOf(ex: Pick<Exercise, "params">): Month {
  const P = (k: string) => ex.params?.[k] ?? 0;
  return { pay: P("pay"), save: P("s"), em: P("em"), weekly: [P("w0"), P("w1"), P("w2"), P("w3")] };
}
export function fixOf(ex: Pick<Exercise, "params">): Fix {
  const P = (k: string) => ex.params?.[k] ?? 0;
  return { ...monthOf(ex), target: P("tg") === 2 ? 2 : 3, works: P("wk"), small: P("sm"), once: P("once"), more: P("mo"), level2: P("l2") === 1 };
}
export function surpriseOf(ex: Pick<Exercise, "params">): Surprise {
  const P = (k: string) => ex.params?.[k] ?? 0;
  return { ...monthOf(ex), repair: P("rp"), week: P("rw"), cut: P("cut") };
}
const monthParams = (x: Month) => ({ pay: x.pay, s: x.save, em: x.em, w0: x.weekly[0], w1: x.weekly[1], w2: x.weekly[2], w3: x.weekly[3] });
export const weeklyText = (x: Pick<Month, "weekly">) => WEEKLY.map((n, i) => `${n} ${fmt(x.weekly[i]!)}`).join(", ");
export const MONTH_MODEL = "Simplified model: a month is shown as 4 weeks with the same spending each week.";
const monthA11y = (x: Month) =>
  `${MONTH_MODEL} Budge's month: pay ${fmt(x.pay)}.${x.save ? ` Save envelope first: ${fmt(x.save)}.` : ""}${x.em ? ` Emergency envelope: ${fmt(x.em)}.` : ""} Each week: ${weeklyText(x)}, ${fmt(weeklyOf(x))} a week for 4 weeks. Game numbers.`;
export const TARGET_NAME: Record<2 | 3, string> = { 2: "the boat", 3: "fun" };
const otherTarget = (t: 2 | 3): 2 | 3 => (t === 2 ? 3 : 2);
function enoughItem(rng: Rng, id: string, seed: number, ctx: Ctx, closer: boolean): Item {
  const x = ENOUGH_POOL[dealt(rng, ctx, "enough", ENOUGH_POOL.length)]!;
  return {
    ...base(seed, "enough", id),
    ...(closer ? { closer: true } : {}),
    answer: { kind: "choice", correct: enoughOutcome(x), options: [opt("some", "Enough, with some left over"), opt("exact", "Exactly enough"), opt("short", "Not enough: the plan needs a change")] },
    params: { m: m("enough"), pay: x.pay, wk: x.w },
    prompt: { line: "bu.prompt.enough", text: `Budge's pay is ${fmt(x.pay)}. She plans to spend ${fmt(x.w)} each week for 4 weeks. Is her pay enough?` },
    a11yDescription: `${MONTH_MODEL} The calendar strip: 4 weeks, ${fmt(x.w)} planned each week. Budge's pay: ${fmt(x.pay)}. Game numbers.`,
  };
}
export const weekRunsOut = (x: Fix, c: FixChange) => fixWalk(x, c).runsOut;
export const fixOptionText = (x: Fix, c: FixChange) => {
  const t = x.target, cur = x.weekly[t]!;
  if (c === "works") return `Spend ${fmt(cur - x.works)} a week on ${TARGET_NAME[t]}, not ${fmt(cur)}`;
  if (c === "small") return x.once ? `Spend ${fmt(x.once)} less on ${TARGET_NAME[t]} in week 4 only` : `Spend ${fmt(cur - x.small)} a week on ${TARGET_NAME[t]}, not ${fmt(cur)}`;
  const o = otherTarget(t);
  return x.level2 ? `Spend ${fmt(x.weekly[o]! + x.more)} a week on ${TARGET_NAME[o]}, not ${fmt(x.weekly[o]!)}` : `Use the ${fmt(x.save)} in the Save envelope`;
};
function fixItem(rng: Rng, save: boolean, id: string, seed: number, ctx: Ctx, closer: boolean): Item {
  const key = save ? "fix1" : "fix0";
  const x = FIX_POOLS[key][dealt(rng, ctx, key, FIX_POOLS[key].length)]!;
  const now = walkMonth(available(x), weeklyOf(x)).runsOut;
  const rule = save ? " and keeps savings saved" : "";
  return {
    ...base(seed, "fix", id),
    ...(closer ? { closer: true } : {}),
    answer: { kind: "choice", correct: "works", options: rng.shuffle((["works", "small", "other"] as const).map((c) => opt(c, fixOptionText(x, c)))) },
    params: { m: m("fix"), ...monthParams(x), tg: x.target, wk: x.works, sm: x.small, once: x.once, mo: x.more, l2: x.level2 ? 1 : 0, now, w: weekRunsOut(x, "small") },
    prompt: { line: save ? "bu.prompt.fix" : "bu.prompt.fix2", text: `With this plan, the money runs out in week ${now}. Which change makes it last until payday${rule}?` },
    a11yDescription: `${monthA11y(x)} Budge's rules: the plan spends no more than the pay${save ? ", savings come first, and savings stay saved" : ""}.`,
  };
}
function endItem(rng: Rng, mode: "leftover" | "where", id: string, seed: number, ctx: Ctx, closer: boolean): Item {
  const x = END_POOLS[mode][dealt(rng, ctx, mode, END_POOLS[mode].length)]!;
  const options = mode === "leftover"
    ? [opt("keep", "It's still Budge's, to save or use next month"), opt("vanish", "It disappears at the end of the month"), opt("shop", "It goes back to the shop")]
    : [opt("seed", "Into her seed bank savings: protected and earning interest"), opt("jar", "Into a jar under the bed"), opt("spend", "Spend it now, before it disappears")];
  return {
    ...base(seed, mode, id),
    ...(closer ? { closer: true } : {}),
    answer: { kind: "choice", correct: mode === "leftover" ? "keep" : "seed", options: rng.shuffle(options) },
    params: { m: m(mode), ...monthParams(x), end: x.end },
    prompt: mode === "leftover"
      ? { line: "bu.prompt.leftover", text: `Payday again! ${fmt(x.end)} is left over at the end of the month. What happens to it?` }
      : { line: "bu.prompt.where", text: `Payday again! ${fmt(x.end)} is left over. Where will it be protected and earn interest?` },
    a11yDescription: `${monthA11y(x)} Every week is covered.`,
  };
}
function surpriseItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = SURPRISE_POOL[dealt(rng, ctx, "surprise", SURPRISE_POOL.length)]!;
  return {
    ...base(seed, "surprise", id),
    closer: true,
    answer: { kind: "choice", correct: "fund", options: rng.shuffle([opt("fund", `Pay it from the Emergency envelope (${fmt(x.em)})`), opt("save", `Use the ${fmt(x.save)} in the Save envelope`), opt("small", `Spend ${fmt(x.cut)} less on fun in week ${x.week}`)]) },
    params: { m: m("surprise"), ...monthParams(x), rp: x.repair, rw: x.week, cut: x.cut, w: surpriseWalk(x, "small").runsOut },
    prompt: { line: "bu.prompt.surprise", text: `A storm! The window repair costs ${fmt(x.repair)} in week ${x.week}. How should Budge pay, so the money lasts until payday and savings stay saved?` },
    a11yDescription: `${monthA11y(x)} In week ${x.week}, a surprise: the window repair, ${fmt(x.repair)}. Budge's rules: savings come first and stay saved; the Emergency envelope is for surprises.`,
  };
}

// ------------------------------------------------------------------------------------------------ entry

function itemFor(rng: Rng, s: Slot, id: string, seed: number, ctx: Ctx, closer: boolean): Item {
  switch (s.mode) {
    case "gross": case "hours": return grossItem(rng, s.mode, id, seed, ctx);
    case "takehome": return takehomeItem(rng, id, seed, ctx);
    case "fits": return fitsItem(rng, s.save, id, seed, ctx);
    case "left": return leftItem(rng, id, seed, ctx);
    case "unit": return unitItem(rng, s.n, id, seed, ctx);
    case "sale": return saleItem(rng, id, seed, ctx);
    case "fund": return fundItem(rng, id, seed, ctx);
    case "short": return shortItem(rng, id, seed, ctx);
    case "oppcost": return oppItem(rng, id, seed, ctx);
    case "interest": return seedItem(rng, "interest", s.ten, id, seed, ctx);
    case "total": return seedItem(rng, "total", false, id, seed, ctx);
    case "payer": return payerItem(rng, id, seed, ctx);
    case "bank": return bankItem(rng, id, seed, ctx);
    case "enough": return enoughItem(rng, id, seed, ctx, closer);
    case "fix": return fixItem(rng, s.save, id, seed, ctx, closer);
    case "leftover": case "where": return endItem(rng, s.mode, id, seed, ctx, closer);
    case "surprise": return surpriseItem(rng, id, seed, ctx);
  }
}

/** The guided first exercise: 3 hours at $8.00 an hour, with the hours drawn as rows of dollar chips. */
export function tutorialItem(): Item {
  const w: Wage = { h: 3, r: 8 * D };
  return {
    ...base(11, "hours", "bu-tutorial-hours"),
    tutorial: true,
    answer: money(w.h * w.r),
    params: { m: m("hours"), h: w.h, r: w.r, lv: 0 },
    prompt: { line: "bu.prompt.tutorial", text: "Budge worked 3 hours at $8.00 an hour. Each row is one hour's pay. How much did she earn?" },
    a11yDescription: grossA11y(w),
  };
}

export const generateMonthPlanner: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(MP_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `bu-${slot.mode}-l${lv}n${index}`, seed, { lv, index, band }, index % BAND === BAND - 1);
  return { ...item, params: { ...item.params, lv } };
};
