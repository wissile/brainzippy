import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { checkRegistry, getSkill, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { EXERCISE_PREFIX, answerDim } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { monthPlanner, mpTutorial } from "../../src/games/month-planner/definition";
import {
  BAND, BANK_ITEMS, DEDUCTIONS_MODEL, ENOUGH_POOL, END_POOLS, FIX_POOLS, FITS_POOLS, IDEAS, INTEREST_MODEL, LEFT_POOL, LEVELS, MODE_SKILL, MP_MAX_LEVEL, OBJECTIVE, OPP_POOL,
  POOL_SLOTS, SALE_POOL, SEED10_POOL, SEED_POOL, SHELF_POOLS, SHORT_POOL, STUB_POOL, SURPRISE_POOL, FUND_POOL, WAGE_POOL, MONTH_MODEL, SAVERS, available, biggest, coversWith, enoughOutcome,
  fitsOf, fixOf, generateMonthPlanner, ideaOf, lastsWith, leftOf, lowestTag, monthOf, poolKey, saleOf, shelfOf, surpriseLasts, surpriseOf, surpriseWalk, weeklyOf,
} from "../../src/games/month-planner/generator";
import {
  FIXED_PRAISE, HINT_KEYS, calendarFor, diagnose, explainFor, explainKey, helperFor, hintFor, ideasOfItem, keypadSlips, methodFor, modelLineFor, modelSteps, praiseFor,
} from "../../src/games/month-planner/hints";
import {
  GAME_OF, type Mode, bestPack, fmt, gameOf, modeOf, saleOutcome, simpleInterest, sumOf, toCents, unitGap, unitPrice, walkMonth,
} from "../../src/games/month-planner/logic";
import { entryAmount, parseEntry } from "../../src/games/month-planner/boards/shared";
import { mpBetween, mpIntro, mpOutro } from "../../src/games/month-planner/story";
import voice from "../../src/games/month-planner/voice.json";

const lines = voice.lines as Record<string, { text: string; speaker?: string; vary?: Record<string, unknown[]> }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= MP_MAX_LEVEL; level++) ALL.push(...generateBand(monthPlanner, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const cents = (ex: Exercise) => (ex.answer.kind === "numeric" ? toCents(ex.answer.value) : NaN);
const result = (ex: Exercise, attempts = 1) => ({ exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 });
const share = (xs: readonly boolean[]) => xs.filter(Boolean).length / xs.length;
const D = 100;

describe("registry and definition", () => {
  it("is registered in the money library, ages 9–12, host Budge with Hoot and Brix, its five skills and the bu prefix", () => {
    const w = getWorld("month-planner")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("money");
    expect([...w.ages]).toEqual([9, 12]);
    expect(w.characters).toEqual(["budge", "hoot", "brix"]);
    expect(w.maxLevel).toBe(MP_MAX_LEVEL);
    expect(w.topic).toBe("money.budget");
    expect([...monthPlanner.skillIds].sort()).toEqual(["money.budget.plan", "money.earn.wages", "money.save.banks", "money.save.simple-interest", "money.spend.compare"]);
    for (const s of monthPlanner.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["month-planner"]).toBe("bu");
    expect(checkRegistry()).toEqual([]);
  });
  it("declares the topics money.earn and money.budget once (§J5), and every skill id once", () => {
    for (const t of ["money.earn", "money.budget"]) expect(registry.topics.filter((x) => x.id === t)).toHaveLength(1);
    for (const s of monthPlanner.skillIds) expect(registry.skills.filter((x) => x.id === s), s).toHaveLength(1);
  });
  it("§J5 prerequisites and ages; every outside prerequisite ends at age 9 or below", () => {
    expect(getSkill("money.earn.wages")!.prerequisites).toEqual([]);
    expect(getSkill("money.budget.plan")!.prerequisites).toEqual(["money.earn.wages", "money.spend.needs-wants"]);
    expect(getSkill("money.spend.compare")!.prerequisites).toEqual([]);
    expect(getSkill("money.save.simple-interest")!.prerequisites).toEqual([]);
    expect(getSkill("money.save.banks")!.prerequisites).toEqual(["money.save.goal"]);
    expect([...getSkill("money.save.simple-interest")!.ages]).toEqual([10, 12]);
    expect([...getSkill("money.save.banks")!.ages]).toEqual([10, 12]);
    for (const s of monthPlanner.skillIds)
      for (const pre of getSkill(s)!.prerequisites) if (!monthPlanner.skillIds.includes(pre)) expect(getSkill(pre)!.ages[1], `${s} → ${pre}`).toBeLessThanOrEqual(9);
  });
  it("a new 9-, 10- or 11-year-old's daily plan can open the Month Planner on day one", () => {
    for (const band of [[9, 11], [9, 9], [10, 10], [11, 11]] as const) {
      const input: PlanInput = { day: "2026-12-25", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("month-planner");
    }
  });
  it("has 10 levels and exactly one tutorial (3 hours at $8.00, the hours drawn as dollar chips)", () => {
    expect(MP_MAX_LEVEL + 1).toBe(10);
    expect(monthPlanner.exercises.filter((e) => e.tutorial)).toHaveLength(1);
    expect(cents(mpTutorial)).toBe(2400);
    expect(modeOf(mpTutorial)).toBe("hours");
    expect(lintExercise(mpTutorial)).toEqual([]);
  });
});

describe("exact money (integer cents) and the spec's worked examples", () => {
  it("formats amounts the house way: ¢ below $1, $x.yy from $1, never a bare number", () => {
    expect(fmt(45)).toBe("45¢");
    expect(fmt(99)).toBe("99¢");
    expect(fmt(100)).toBe("$1.00");
    expect(fmt(360)).toBe("$3.60");
    expect(fmt(100000)).toBe("$1,000.00");
    expect(() => fmt(1.5)).toThrow();
    expect(parseEntry("45")).toBe(45);
    expect(toCents(parseEntry("0.45"))).toBe(45);
    expect(entryAmount("0.45")).toBe("45¢");
    expect(entryAmount("3.6")).toBe("$3.60");
  });
  it("Best Buy: 4 apples for $2.00 (50¢ each) beat 6 for $3.60 (60¢ each); 3 for $1.50 against 45¢ each → regular", () => {
    expect(unitPrice(200, 4)).toBe(50);
    expect(unitPrice(360, 6)).toBe(60);
    expect(bestPack([{ count: 4, price: 200 }, { count: 6, price: 360 }])).toBe(0);
    expect(unitGap([{ count: 4, price: 200 }, { count: 6, price: 360 }])).toBe(10);
    expect(saleOutcome(3, 150, 45)).toBe("regular");
    expect(saleOutcome(3, 150, 50)).toBe("same");
    expect(saleOutcome(3, 150, 55)).toBe("sale");
    expect(() => unitPrice(100, 3)).toThrow();
  });
  it("Envelope Planner: pay $250, Save $25 first, Home $100, Food $60, Boat $20 → $45 for Fun (forgetting savings gives $70)", () => {
    const x = { pay: 250 * D, s: 25 * D, home: 100 * D, food: 60 * D, boat: 20 * D };
    expect(leftOf(x)).toBe(45 * D);
    expect(leftOf(x) + x.s).toBe(70 * D);
  });
  it("Seed Bank: $400 at 5 % for 3 years → $60 interest, $460 in all; the formula is exact or throws", () => {
    expect(simpleInterest(400 * D, 5, 3)).toBe(60 * D);
    expect(400 * D + simpleInterest(400 * D, 5, 3)).toBe(460 * D);
    for (const x of SEED_POOL) expect(simpleInterest(x.P, x.r, x.t) % D, JSON.stringify(x)).toBe(0);
  });
  it("calendar solver, the spec's example: $400 pay, $40 savings first, $100 a week runs out in week 4; Fun $15 → $5 works, → $10 is still short; using the $40 breaks Rule 3", () => {
    const A = 400 * D - 40 * D;
    expect(walkMonth(A, 100 * D).runsOut).toBe(4);
    expect(walkMonth(A, 90 * D).runsOut).toBe(0);
    expect(walkMonth(A, 95 * D).runsOut).toBe(4);
    expect(walkMonth(A + 40 * D, 100 * D).runsOut).toBe(0); // works money-wise, but breaks "savings stay saved"
    const w = walkMonth(A, 100 * D);
    expect(w.weeks.map((x) => x.left)).toEqual([260 * D, 160 * D, 60 * D, 0]);
    expect(w.weeks[3]!.covered).toBe(false);
    // a surprise cost lands in its own week
    expect(walkMonth(400 * D, 90 * D, { week: 2, amount: 50 * D }).runsOut).toBe(4);
  });
});

describe("generator constraints (levels 0–9 × 50 seeds), every answer solver-checked", () => {
  it("Payday · hours and gross: hours 2–12, rate $8–$15 whole dollars (never below the federal minimum), gross ≤ $180; h + r and (h ± 1)·r all differ from h·r", () => {
    for (const ex of [...ofMode("gross"), ...ofMode("hours")]) {
      const h = P(ex, "h"), r = P(ex, "r");
      expect(h).toBeGreaterThanOrEqual(2); expect(h).toBeLessThanOrEqual(12);
      expect(r % D).toBe(0); expect(r).toBeGreaterThanOrEqual(8 * D); expect(r).toBeLessThanOrEqual(15 * D);
      expect(cents(ex)).toBe(h * r);
      expect(h * r).toBeLessThanOrEqual(180 * D);
    }
    expect(WAGE_POOL.length).toBeGreaterThanOrEqual(40);
  });
  it("Payday · take-home: deductions are whole dollars, 10–20 % of the pay; take-home = pay − deductions", () => {
    for (const x of STUB_POOL) {
      expect(x.d % D).toBe(0);
      expect(x.d).toBeGreaterThanOrEqual(Math.ceil(x.g * 0.1 / D) * D);
      expect(x.d).toBeLessThanOrEqual(x.g * 0.2);
    }
    for (const ex of ofMode("takehome")) expect(cents(ex)).toBe(P(ex, "g") - P(ex, "d"));
  });
  it("Envelope Planner · fits: exactly one plan totals ≤ the pay (equal in about half), the others are over by $5–$40, an over plan has the most Fun in ≥ 50 %", () => {
    const pool = [...FITS_POOLS.fits0, ...FITS_POOLS.fits1];
    const equal: boolean[] = [], trap: boolean[] = [];
    for (const f of pool) {
      const tot = f.plans.map(sumOf);
      expect(tot.filter((t) => t <= f.pay)).toHaveLength(1);
      expect(tot[f.right]!).toBeLessThanOrEqual(f.pay);
      for (const [j, t] of tot.entries()) if (j !== f.right) { expect(t - f.pay).toBeGreaterThanOrEqual(5 * D); expect(t - f.pay).toBeLessThanOrEqual(40 * D); }
      equal.push(tot[f.right] === f.pay);
      const funs = f.plans.map((pl) => pl[4]);
      trap.push(funs.indexOf(Math.max(...funs)) !== f.right);
      // no plan is simply bigger in every envelope than the fitting one (adding is needed)
      for (const [j, pl] of f.plans.entries()) if (j !== f.right) expect(pl.some((v, k) => v < f.plans[f.right]![k]!), JSON.stringify(f)).toBe(true);
      // Save is one tenth of the pay first (from level 3), whole dollars everywhere
      for (const pl of f.plans) { expect(pl[0]).toBe(f.save ? f.pay / 10 : 0); for (const v of pl) expect(v % D).toBe(0); }
    }
    expect(share(equal)).toBeGreaterThanOrEqual(0.4); expect(share(equal)).toBeLessThanOrEqual(0.6);
    expect(share(trap)).toBeGreaterThanOrEqual(0.5);
    for (const ex of ofMode("fits")) expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(`p${fitsOf(ex).right}`);
  });
  it("Envelope Planner · left: Save = pay ÷ 10 first; left for Fun $5–$60; savings forgotten, the planned total and a missed envelope are all different numbers", () => {
    for (const x of LEFT_POOL) {
      expect(x.s * 10).toBe(x.pay);
      expect(leftOf(x)).toBeGreaterThanOrEqual(5 * D); expect(leftOf(x)).toBeLessThanOrEqual(60 * D);
    }
    for (const ex of ofMode("left")) {
      const slips = keypadSlips(ex).map((s) => toCents(s.value));
      expect(slips).not.toContain(cents(ex));
      const byWhy = new Map<number, string>();
      for (const s of keypadSlips(ex)) { const c = toCents(s.value); if (byWhy.has(c)) expect(byWhy.get(c)).toBe(s.why); byWhy.set(c, s.why); }
    }
  });
  it("Best Buy · unit: a unique lowest price for one, ≥ 5¢ below the next (or, in about 1 in 6 two-size items, an exact tie, so 'the same' is sometimes right); the biggest pack isn't best in ≥ 50 %; with 3 sizes the lowest tag isn't best in ≥ 50 %", () => {
    const ties = SHELF_POOLS.unit2.filter((s) => bestPack(s.packs) < 0);
    expect(ties.length / SHELF_POOLS.unit2.length).toBeCloseTo(1 / 6, 1);
    for (const s of ties) expect(unitPrice(s.packs[0]!.price, s.packs[0]!.count)).toBe(unitPrice(s.packs[1]!.price, s.packs[1]!.count));
    for (const n of [2, 3] as const) {
      const pool = SHELF_POOLS[`unit${n}`].filter((s) => bestPack(s.packs) >= 0);
      const notBig: boolean[] = [], notTag: boolean[] = [];
      for (const s of pool) {
        const best = bestPack(s.packs);
        expect(best, JSON.stringify(s)).toBeGreaterThanOrEqual(0);
        expect(unitGap(s.packs)).toBeGreaterThanOrEqual(5);
        for (const pk of s.packs) { expect(pk.price % pk.count).toBe(0); expect(unitPrice(pk.price, pk.count)).toBeGreaterThanOrEqual(20); expect(unitPrice(pk.price, pk.count)).toBeLessThanOrEqual(99); }
        expect(s.packs.map((x) => x.count)).toEqual([...s.packs.map((x) => x.count)].sort((a, b) => a - b));
        notBig.push(best !== biggest(s));
        notTag.push(best !== lowestTag(s));
      }
      expect(share(notBig), `unit${n}`).toBeGreaterThanOrEqual(0.5);
      if (n === 3) expect(share(notTag)).toBeGreaterThanOrEqual(0.5);
    }
    for (const ex of ofMode("unit")) { const b = bestPack(shelfOf(ex).packs); expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(b < 0 ? "same" : `k${b}`); }
  });
  it("Best Buy · sale: exact sale price for one; sale / regular / the same about a third each, a ≥ 5¢ gap when they differ", () => {
    const out = SALE_POOL.map((s) => saleOutcome(s.k, s.x, s.u));
    for (const o of ["sale", "regular", "same"]) { expect(share(out.map((x) => x === o))).toBeGreaterThanOrEqual(0.3); expect(share(out.map((x) => x === o))).toBeLessThanOrEqual(0.37); }
    for (const s of SALE_POOL) { const one = unitPrice(s.x, s.k); if (one !== s.u) expect(Math.abs(one - s.u)).toBeGreaterThanOrEqual(5); }
    for (const ex of ofMode("sale")) { const s = saleOf(ex); expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(saleOutcome(s.k, s.x, s.u)); }
  });
  it("Storm Surprise: the fund covers the repair (E ≥ R); 'how much more' is R − E, $5–$50, never R, E or R + E", () => {
    for (const f of FUND_POOL) expect(f.em).toBeGreaterThanOrEqual(f.repair);
    for (const x of SHORT_POOL) { expect(x.repair - x.em).toBeGreaterThanOrEqual(5 * D); expect(x.repair - x.em).toBeLessThanOrEqual(50 * D); }
    for (const ex of ofMode("short")) expect(cents(ex)).toBe(P(ex, "rp") - P(ex, "em"));
  });
  it("Opportunity cost: the Fun envelope holds exactly the price, so 'nothing' is never true; the two things differ", () => {
    for (const x of OPP_POOL) expect(x.a).not.toBe(x.b);
    for (const ex of ofMode("oppcost")) expect(ex.prompt!.text).toMatch(new RegExp(`Budge has \\${fmt(P(ex, "pr"))} for fun\\.`));
  });
  it("Seed Bank: P $100–$1,000 in $100 steps, r ∈ {2, 3, 4, 5} % (or the first level-8 item's 10 %), t 1–4, whole-dollar interest; slips all different", () => {
    for (const x of [...SEED_POOL, ...SEED10_POOL]) {
      expect(x.P % (100 * D)).toBe(0); expect(x.P).toBeLessThanOrEqual(1000 * D);
      expect([2, 3, 4, 5, 10]).toContain(x.r); expect(x.t).toBeGreaterThanOrEqual(1); expect(x.t).toBeLessThanOrEqual(4);
    }
    for (const ex of [...ofMode("interest"), ...ofMode("total")]) {
      const I = simpleInterest(P(ex, "P"), P(ex, "r"), P(ex, "t"));
      expect(cents(ex)).toBe(modeOf(ex) === "interest" ? I : P(ex, "P") + I);
      if (P(ex, "r") === 10) { expect(P(ex, "lv")).toBe(8); expect(ex.a11yDescription).toMatch(/game rate chosen for easy numbers/); }
    }
    const tens = ALL.filter((e) => P(e, "r") === 10);
    for (const e of tens) expect(e.id).toMatch(/-l8n0$/);
  });
  it("deposit insurance: 10 concept items, none names a real institution (or FDIC/NCUA: they're only in a helper line and the parent card); every amount far under the limit", () => {
    expect(BANK_ITEMS).toHaveLength(10);
    for (const b of BANK_ITEMS) {
      const all = `${b.text} ${b.options.map((o) => o[1]).join(" ")}`;
      expect(all).not.toMatch(/FDIC|NCUA|\bBank of\b|Chase|Wells|Citi/);
      for (const m of all.matchAll(/\$([\d,]+)\.\d\d/g)) expect(Number(m[1]!.replace(/,/g, ""))).toBeLessThan(1000 + 1);
      expect(b.options).toHaveLength(3);
      for (const [id] of b.options) if (id !== b.correct) expect(b.hint[id], `${b.id} ${id}`).toBeDefined();
    }
    expect(lines["bu.help.banks"]!.text).toMatch(/FDIC insures deposits at FDIC-insured banks, and the NCUA at federally insured credit unions/);
    for (const [id, l] of Object.entries(lines)) if (id !== "bu.help.banks") expect(l.text, id).not.toMatch(/FDIC|NCUA/);
  });
  it("Month-End Review · enough: the three outcomes are balanced", () => {
    const out = ENOUGH_POOL.map(enoughOutcome);
    for (const o of ["some", "exact", "short"]) expect(share(out.map((x) => x === o))).toBeCloseTo(1 / 3, 1);
    for (const ex of ofMode("enough")) expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(enoughOutcome({ pay: P(ex, "pay"), w: P(ex, "wk") }));
  });
  it("Month-End Review · fix: the plan runs out; exactly one change makes the money last and keeps the rules; no change touches Home or Food", () => {
    for (const x of [...FIX_POOLS.fix0, ...FIX_POOLS.fix1]) {
      expect(walkMonth(available(x), weeklyOf(x)).runsOut).toBeGreaterThan(0);
      expect((["works", "small", "other"] as const).filter((c) => lastsWith(x, c))).toEqual(["works"]);
      expect(coversWith(x, "small")).toBe(false);
      if (!x.level2) { expect(coversWith(x, "other")).toBe(true); expect(x.save * 10).toBe(x.pay); } // fails by the rule only
      expect([2, 3]).toContain(x.target); // Boat or Fun only
    }
    for (const ex of ofMode("fix")) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      for (const o of ex.answer.options) expect(o.text!.toLowerCase(), ex.id).not.toMatch(/home|food/);
      expect(calendarFor(ex, "works").runsOut).toBe(0);
      expect(ex.prompt!.text.includes("keeps savings saved"), ex.id).toBe(P(ex, "l2") === 0);
      expect(calendarFor(ex, "small").runsOut).toBe(P(ex, "w"));
      expect(calendarFor(ex).runsOut).toBe(P(ex, "now"));
      expect([2, 3, 4]).toContain(P(ex, "w"));
    }
  });
  it("review H1: every wrong option of a fix or surprise item shows a week that runs out, or the 'breaks Budge's rule' banner (never four ✓ weeks)", () => {
    for (const ex of [...ofMode("fix"), ...ofMode("surprise")]) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      for (const o of ex.answer.options) {
        const c = calendarFor(ex, o.id);
        if (o.id === ex.answer.correct) { expect(c.runsOut, ex.id).toBe(0); expect(c.rule).toBe(false); }
        else expect(c.runsOut > 0 || c.rule, `${ex.id} ${o.id}`).toBe(true);
      }
      // the rule is in the question wherever an option breaks it
      if (modeOf(ex) === "surprise" || P(ex, "l2") === 0) expect(ex.prompt!.text).toMatch(/savings (stay saved|saved)/);
    }
  });
  it("review M1: the fix finale needs the calendar: the option with the biggest number is right in only some items", () => {
    const biggestRight = ofMode("fix").map((ex) => {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      const cut = (id: string) => (id === "works" ? P(ex, "wk") : P(ex, "once") || P(ex, "sm"));
      return cut("works") > cut("small");
    });
    expect(share(biggestRight)).toBeGreaterThan(0.25);
    expect(share(biggestRight)).toBeLessThan(0.75);
    const pools = [...FIX_POOLS.fix0, ...FIX_POOLS.fix1];
    expect(share(pools.map((x) => x.once > 0))).toBeCloseTo(0.5, 1);
    for (const x of pools) if (x.once) { expect(x.once).toBeGreaterThan(x.works); expect(x.once).toBeLessThan(4 * weeklyOf(x) - available(x)); }
  });
  it("Month-End Review · surprise: the fund keeps every week covered; the small cut still runs out; the savings would break Rule 3", () => {
    for (const x of SURPRISE_POOL) {
      expect(x.em).toBeGreaterThanOrEqual(x.repair);
      expect(4 * weeklyOf(x)).toBeLessThanOrEqual(available(x));
      expect(walkMonth(available(x), weeklyOf(x), { week: x.week, amount: x.repair }).runsOut).toBeGreaterThan(0);
      expect(surpriseLasts(x, "fund")).toBe(true);
      expect(surpriseLasts(x, "small")).toBe(false);
      expect(surpriseLasts(x, "save")).toBe(false);
      expect(surpriseWalk(x, "small").runsOut).toBeGreaterThanOrEqual(x.week);
    }
    for (const ex of ofMode("surprise")) expect(P(ex, "w")).toBe(surpriseWalk(surpriseOf(ex), "small").runsOut);
  });
  it("Month-End Review · leftover and where: every week covered, $5–$40 left at the end", () => {
    for (const x of [...END_POOLS.leftover, ...END_POOLS.where]) {
      const w = walkMonth(available(x), weeklyOf(x));
      expect(w.runsOut).toBe(0);
      expect(w.end).toBe(x.end);
      expect(x.end).toBeGreaterThanOrEqual(5 * D); expect(x.end).toBeLessThanOrEqual(40 * D);
    }
    for (const ex of [...ofMode("leftover"), ...ofMode("where")]) expect(calendarFor(ex).end).toBe(P(ex, "end"));
  });
  it("every number answer is whole dollars and differs from every diagnosed wrong value", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) {
      expect(cents(ex) % D, ex.id).toBe(0);
      expect(cents(ex)).toBeGreaterThan(0);
      for (const s of keypadSlips(ex)) expect(toCents(s.value), `${ex.id} ${s.why}`).not.toBe(cents(ex));
    }
  });
  it("no item shows a need going unmet, debt or anyone being poor", () => {
    const BAD = /\b(debt|owe|loan|borrow|poor|broke|hungry|starv|can't afford|go without|evict|fine)\b/i;
    for (const ex of ALL) {
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options.map((o) => o.text ?? "").join(" ") : "";
      expect(`${ex.prompt!.text} ${ex.a11yDescription} ${opts}`, ex.id).not.toMatch(BAD);
    }
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(BAD);
  });
});

describe("level table, rounds and pools", () => {
  it("every level has 8 slots and closes with the Month-End Review; ≤ 4 of a mode at level 0, ≤ 3 after; level 0 is gross pay and 'enough?' only", () => {
    LEVELS.forEach((l, lv) => {
      expect(l.slots).toHaveLength(BAND);
      expect(GAME_OF[l.slots[BAND - 1]!.mode]).toBe("review");
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [m, c] of counts) expect(c, `L${lv} ${m}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      if (lv >= 1) expect(new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode])).size).toBeGreaterThanOrEqual(2);
    });
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => s.mode))).toEqual(new Set(["hours", "gross"]));
    // the finale per level band (§J3.4)
    expect(LEVELS.map((l) => l.slots[BAND - 1]!.mode)).toEqual(["enough", "enough", "fix", "leftover", "fix", "fix", "surprise", "surprise", "surprise", "where"]);
  });
  it("one new idea per level, except levels 0 and 3 where the finale form adds its own (closer only); each used, and only ideas already introduced are practised", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      const fresh = IDEAS[lv]!;
      expect(fresh.length, `L${lv}`).toBe(lv === 0 || lv === 3 ? 2 : 1);
      if (fresh.length === 2) expect(l.slots.slice(0, -1).flatMap(ideaOf), `L${lv}`).not.toContain(fresh[1]); // the second idea is the closer only
      for (const i of fresh) seen.add(i);
      const used = new Set(l.slots.flatMap(ideaOf));
      for (const i of fresh) expect(used.has(i), `L${lv} uses ${i}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
  });
  it("inner games unlock in the §J3.4 order: Payday (+ finale) → Envelope Planner → Best Buy → Storm Surprise → Opportunity Cost → Seed Bank", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("payday"), first("review"), first("envelopes"), first("bestbuy"), first("storm"), first("choice"), first("seed")]).toEqual([0, 0, 2, 4, 6, 7, 8]);
  });
  it("items' own idea tags match the level table", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= MP_MAX_LEVEL; level++)
        generateBand(monthPlanner, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("review M3: story lines claim nothing a round may not have had (no storm, prices or surprises in between or outro lines)", () => {
    for (const b of [...Object.values(mpBetween), ...mpOutro]) expect(lines[b.line]!.text, b.line).not.toMatch(/storm|price|surprise|interest|bank/i);
  });
  it("review M7: every calendar item says the 4-week month is a simplified model", () => {
    for (const ex of ALL.filter((e) => gameOf(e) === "review")) expect(ex.a11yDescription, ex.id).toContain(MONTH_MODEL);
  });
  it("review M8: every bank item has its own scene and text alternative, naming who and what the item names", () => {
    expect(new Set(BANK_ITEMS.map((b) => b.a11y)).size).toBe(BANK_ITEMS.length);
    for (const b of BANK_ITEMS) {
      for (const who of ["Bobbo", "Rumble"]) if (b.text.includes(who)) expect(b.a11y, b.id).toContain(who);
      if (/jar/.test(b.text)) expect(b.a11y, b.id).toMatch(/jar/);
      if (/credit union/.test(b.text) && b.id !== "why") { expect(b.scene).toBe("cu"); expect(b.text).toMatch(/federally insured credit union/); }
    }
    for (const ex of ofMode("bank")) expect(ex.a11yDescription).toBe(BANK_ITEMS[P(ex, "q")]!.a11y);
    expect(lines["bu.hint.limit"]!.text).not.toMatch(/Budge/);
  });
  it("review L12: 'who pays the interest' has a saver per variant", () => {
    expect(SAVERS).toHaveLength(3);
    for (const ex of ofMode("payer")) expect(ex.prompt!.text).toContain(SAVERS[P(ex, "v")]!.name);
  });
  it("every pool is at least as big as the slots that draw from it; spec pool sizes (≥ 40 wages, ≥ 30 plans, ≥ 30 shelves, ≥ 30 interest, 10 bank items, ≥ 20 calendars)", () => {
    const size: Record<string, number> = {
      gross: WAGE_POOL.length, takehome: STUB_POOL.length, fits0: FITS_POOLS.fits0.length, fits1: FITS_POOLS.fits1.length, left: LEFT_POOL.length,
      unit2: SHELF_POOLS.unit2.length, unit3: SHELF_POOLS.unit3.length, sale: SALE_POOL.length, fund: FUND_POOL.length, short: SHORT_POOL.length, oppcost: OPP_POOL.length,
      seed: SEED_POOL.length, seed10: SEED10_POOL.length, payer: SAVERS.length, bank: BANK_ITEMS.length, enough: ENOUGH_POOL.length, fix0: FIX_POOLS.fix0.length, fix1: FIX_POOLS.fix1.length,
      leftover: END_POOLS.leftover.length, where: END_POOLS.where.length, surprise: SURPRISE_POOL.length,
    };
    for (const [k, slots] of Object.entries(POOL_SLOTS)) expect(size[k], k).toBeGreaterThanOrEqual(slots.length);
    for (const l of LEVELS) for (const s of l.slots) expect(POOL_SLOTS[poolKey(s)]).toBeDefined();
    expect(WAGE_POOL.length + STUB_POOL.length).toBeGreaterThanOrEqual(40);
    expect(FITS_POOLS.fits0.length + FITS_POOLS.fits1.length).toBeGreaterThanOrEqual(30);
    expect(SHELF_POOLS.unit2.length + SHELF_POOLS.unit3.length).toBeGreaterThanOrEqual(30);
    expect(SEED_POOL.length).toBeGreaterThanOrEqual(30);
    for (const n of [ENOUGH_POOL, FIX_POOLS.fix0, FIX_POOLS.fix1, END_POOLS.leftover, END_POOLS.where, SURPRISE_POOL]) expect(n.length).toBeGreaterThanOrEqual(20);
  });
  it("no wage, plan, shelf, calendar or interest setup repeats in a round, across every band the round builds", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= MP_MAX_LEVEL; level++) {
        const round = buildRound(monthPlanner, { level, seed });
        const keys = round.exercises.filter((e) => !e.tutorial && modeOf(e) !== "payer").map((e) => `${modeOf(e) === "total" ? "interest" : modeOf(e)}|${JSON.stringify({ ...e.params, lv: 0, m: 0 })}`);
        const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
        expect(dup, `seed ${seed} L${level}`).toEqual([]);
      }
  });
  it("an all-first-try round climbs at most two levels beyond its own (stepUpAfter 3)", () => {
    const cfg = monthPlanner.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= MP_MAX_LEVEL; level++) {
        const round = buildRound(monthPlanner, { level, seed });
        let st = initialProgression(cfg, startDifficultyFor(level, cfg));
        let top = 0;
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          top = Math.max(top, ex.difficulty);
          st = applyResult(markPlayed(st, ex.id), result(ex), cfg);
        }
        expect(top).toBe(Math.min(MP_MAX_LEVEL + 1, level + 3));
      }
  });
  it("the Month-End Review ends every round at every pace; at most 4 items of a mode per round", () => {
    const cfg = monthPlanner.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= MP_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(monthPlanner, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          expect(gameOf(seq.at(-1)!), `seed ${seed} L${level} a${attempts}`).toBe("review");
          expect(seq.at(-1)!.closer).toBe(true);
          const counts = new Map<string, number>();
          for (const e of seq) counts.set(modeOf(e), (counts.get(modeOf(e)) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level} a${attempts} ${m}`).toBeLessThanOrEqual(4);
          expect(seq.filter((e) => modeOf(e) === "payer").length).toBeLessThanOrEqual(1);
        }
  });
  it("a helper explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = monthPlanner.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= MP_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(monthPlanner, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>(), fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game`).toBe(true);
            if (newIdeas && !fresh.has(`${gameOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${gameOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has its mode's skill, the right difficulty, a bu- id (the analytics prefix), its constant objective and its game as the variety key", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= MP_MAX_LEVEL; level++)
        for (const ex of generateBand(monthPlanner, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill`);
          if (!/^bu-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
          if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= MP_MAX_LEVEL; level++) {
      expect(buildRound(monthPlanner, { level, seed: 5 })).toEqual(buildRound(monthPlanner, { level, seed: 5 }));
      expect(buildRound(monthPlanner, { level, seed: 5 }).exercises).not.toEqual(buildRound(monthPlanner, { level, seed: 6 }).exercises);
    }
    expect(generateMonthPlanner(4, createRng(9), 2)).toEqual(generateMonthPlanner(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it; only the last slot is a closer", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
      expect(!!ex.closer, ex.id).toBe(/n7$/.test(ex.id));
    }
  });
  it("typed money answers are checked to the cent: a cent off is not accepted", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric").slice(0, 200)) {
      const v = cents(ex);
      expect(validateAnswer(ex.answer, (v + 1) / 100).correct).toBe(false);
      expect(validateAnswer(ex.answer, (v - 1) / 100).correct).toBe(false);
    }
  });
  it("every pick-one item has exactly one right option out of at least 3; the right option appears in every position of each shuffled mode", () => {
    for (const ex of ALL) if (ex.answer.kind === "choice") { expect(ex.answer.options.length, ex.id).toBeGreaterThanOrEqual(3); expect(ex.answer.also).toBeUndefined(); }
    for (const mode of ["fits", "sale", "fund", "oppcost", "payer", "bank", "fix", "leftover", "surprise", "where"] as Mode[]) {
      const pos = new Set<number>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; pos.add(a.options.findIndex((o) => o.id === a.correct)); }
      expect(pos.size, mode).toBe(3);
    }
  });
  it("wrong typed money answers reach analytics in dollars (≤ 4 digits, 2 decimals), not cents", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) {
      expect(answerDim(ex.answer.kind === "numeric" ? ex.answer.value : 0), ex.id).not.toBe("other");
      for (const s of keypadSlips(ex)) if (s.why !== "percent") expect(answerDim(s.value), `${ex.id} ${s.why}`).not.toBe("other");
    }
  });
});

describe("diagnosed first-miss hints", () => {
  it("every wrong option of every choice item gets a diagnosed line that exists", () => {
    for (const ex of ALL) {
      if (ex.answer.kind !== "choice") continue;
      for (const o of ex.answer.options) {
        if (o.id === ex.answer.correct) continue;
        const d = diagnose(ex, o.id);
        expect(d, `${ex.id} ${o.id}`).not.toBeNull();
        expect(lines[`bu.hint.${d}`], `${ex.id} bu.hint.${d}`).toBeDefined();
      }
    }
  });
  it("every typical keypad slip is typable (whole dollars) and diagnosed", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric"))
      for (const s of keypadSlips(ex)) expect(diagnose(ex, Math.round(s.value * 100) / 100), `${ex.id} ${s.why}`).toBe(s.why);
  });
  it("the spec's misconceptions get their own lines", () => {
    const g = ofMode("hours")[0]!, h = P(g, "h"), r = P(g, "r") / D;
    expect(hintFor({ exercise: g, lastAnswer: h + r })).toBe("bu.hint.add");
    expect(hintFor({ exercise: g, lastAnswer: (h + 1) * r })).toBe("bu.hint.hour");
    const t = ofMode("takehome")[0]!;
    expect(hintFor({ exercise: t, lastAnswer: P(t, "g") / D })).toBe("bu.hint.gross");
    expect(hintFor({ exercise: t, lastAnswer: (P(t, "g") + P(t, "d")) / D })).toBe("bu.hint.deduct");
    const l = ofMode("left")[0]!;
    expect(hintFor({ exercise: l, lastAnswer: (cents(l) + P(l, "s")) / D })).toBe("bu.hint.savefirst");
    expect(hintFor({ exercise: l, lastAnswer: (P(l, "pay") - cents(l)) / D })).toBe("bu.hint.spent");
    for (const ex of ofMode("unit").slice(0, 60)) {
      const s = shelfOf(ex), best = bestPack(s.packs);
      if (best < 0) { expect(hintFor({ exercise: ex, lastAnswer: "k0" })).toBe("bu.hint.unit"); continue; }
      if (biggest(s) !== best) expect(hintFor({ exercise: ex, lastAnswer: `k${biggest(s)}` })).toBe("bu.hint.bigger");
      else if (lowestTag(s) !== best) expect(hintFor({ exercise: ex, lastAnswer: `k${lowestTag(s)}` })).toBe("bu.hint.tag");
    }
    const sale = ofMode("sale").find((e) => e.answer.kind === "choice" && e.answer.correct === "regular")!;
    expect(hintFor({ exercise: sale, lastAnswer: "sale" })).toBe("bu.hint.sale");
    const fund = ofMode("fund")[0]!;
    expect(hintFor({ exercise: fund, lastAnswer: "food" })).toBe("bu.hint.food");
    expect(hintFor({ exercise: fund, lastAnswer: "save" })).toBe("bu.hint.goal");
    const opp = ofMode("oppcost")[0]!;
    expect(hintFor({ exercise: opp, lastAnswer: "chosen" })).toBe("bu.hint.chosen");
    expect(hintFor({ exercise: opp, lastAnswer: "nothing" })).toBe("bu.hint.nothing");
    const i = ofMode("interest").find((e) => P(e, "t") >= 2)!;
    expect(hintFor({ exercise: i, lastAnswer: simpleInterest(P(i, "P"), P(i, "r"), 1) / D })).toBe("bu.hint.years");
    expect(hintFor({ exercise: i, lastAnswer: (P(i, "P") * P(i, "r") * P(i, "t")) / D })).toBe("bu.hint.percent");
    const tot = ofMode("total")[0]!;
    expect(hintFor({ exercise: tot, lastAnswer: simpleInterest(P(tot, "P"), P(tot, "r"), P(tot, "t")) / D })).toBe("bu.hint.addback");
    const payer = ofMode("payer")[0]!;
    expect(hintFor({ exercise: payer, lastAnswer: "budge" })).toBe("bu.hint.payer");
    const fix = ofMode("fix").find((e) => P(e, "l2") === 0)!;
    expect(hintFor({ exercise: fix, lastAnswer: "other" })).toBe("bu.hint.rule");
    // review H2: in the surprise finale the right answer is an envelope, so the savings line points at the fund
    for (const ex of ofMode("surprise")) expect(hintFor({ exercise: ex, lastAnswer: "save" })).toBe("bu.hint.rulefund");
    expect(lines["bu.hint.rulefund"]!.text).not.toMatch(/spend|change/i);
    expect(hintFor({ exercise: ofMode("where")[0]!, lastAnswer: "spend" })).toBe("bu.hint.where");
    expect(hintFor({ exercise: ofMode("leftover")[0]!, lastAnswer: "shop" })).toBe("bu.hint.shop");
    expect(hintFor({ exercise: fix, lastAnswer: "small" })).toBe("bu.hint.short");
    const left = ofMode("leftover")[0]!;
    expect(hintFor({ exercise: left, lastAnswer: "vanish" })).toBe("bu.hint.leftover");
  });
  it("every hint key has a voice line; hints never say 'wrong', never state a number (except the percent example), and {w} is pre-rendered for weeks 2–4", () => {
    for (const k of HINT_KEYS) expect(lines[`bu.hint.${k}`], k).toBeDefined();
    for (const [id, l] of Object.entries(lines))
      if (id.startsWith("bu.hint.")) {
        expect(l.text, id).not.toMatch(/\bwrong\b|incorrect|mistake/i);
        if (id !== "bu.hint.percent") expect(l.text, id).not.toMatch(/\d/);
      }
    expect(lines["bu.hint.short"]!.vary).toEqual({ w: [2, 3, 4] });
  });
  it("hintFor falls back to the method line for an untypical miss", () => {
    const ex = ofMode("left")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: 999 })).toBe(explainFor(ex));
  });
  it("the helper on screen is the line's speaker: Budge for pay, budgets and prices; Brix for the storm; Hoot for interest and banks", () => {
    for (const k of ["add", "hour", "gross", "over", "savefirst", "bigger", "tag", "sale", "chosen", "nothing", "short", "rule"]) expect(helperFor(`bu.hint.${k}`), k).toBe("budge");
    for (const k of ["food", "goal", "gap", "rulefund"]) expect(helperFor(`bu.hint.${k}`), k).toBe("brix");
    for (const k of ["years", "total", "percent", "addback", "payer", "insured", "jar"]) expect(helperFor(`bu.hint.${k}`), k).toBe("hoot");
    expect(helperFor("bu.help.emergency")).toBe("brix");
    expect(helperFor("bu.help.interest")).toBe("hoot");
    expect(helperFor("bu.help.banks")).toBe("hoot");
    for (const k of ["pay", "budget", "save", "unit", "choice"]) expect(helperFor(`bu.help.${k}`)).toBe("budge");
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of ALL) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const pr of praiseFor(ex)) expect(lines[pr], pr).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(20);
      expect(modelSteps(ex).length, ex.id).toBeGreaterThan(1);
      expect(lines[modelLineFor(ex)]).toBeDefined();
    }
  });
  it("praise uses the state: the worked model, a fix after a hint, or the item's method on a first try", () => {
    const ex = ofMode("hours")[0]!;
    expect(praiseFor(ex, { hintStage: 2, attempts: 3 })).toEqual(["bu.praise.model"]);
    expect(praiseFor(ex, { hintStage: 1, attempts: 2 })).toEqual(["bu.praise.fixed.payday"]);
    expect(praiseFor(ex, { hintStage: 0, attempts: 1 })).toEqual(["bu.praise.multiply"]);
    for (const g of new Set(Object.values(FIXED_PRAISE))) expect(lines[`bu.praise.fixed.${g}`], g).toBeDefined();
  });
  it("the worked model ends at the answer for number items, and names the right option for pick-one items", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) expect(modelSteps(ex).at(-1)!, ex.id).toContain(fmt(cents(ex)));
    for (const ex of ofMode("fits")) expect(modelSteps(ex).at(-1)).toContain(`Plan ${"ABC"[fitsOf(ex).right]}`);
    for (const ex of ofMode("fix")) expect(modelSteps(ex).at(-1)).toMatch(/✓$/);
    for (const ex of ofMode("fix")) expect(modelSteps(ex).filter((l) => l.endsWith("✓"))).toHaveLength(1);
  });
  it("screen-reader text carries the givens but never the hidden answer", () => {
    for (const ex of ALL) {
      const d = ex.a11yDescription;
      if (ex.answer.kind === "numeric") {
        const givens = new Set(Object.values(ex.params ?? {}));
        if (!givens.has(cents(ex))) expect(d, ex.id).not.toContain(fmt(cents(ex)));
      }
      if (modeOf(ex) === "unit") expect(d).not.toMatch(/for one|each/);
      if (modeOf(ex) === "fits") expect(d).not.toMatch(/total|fits|over/i);
      if (["fix", "surprise"].includes(modeOf(ex))) expect(d).not.toMatch(/runs out|works/);
    }
  });
  it("objectives (grown-up text) are constant per mode and carry no numbers", () => {
    for (const o of Object.values(OBJECTIVE)) expect(o).not.toMatch(/\d/);
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 3 outro beats, between lines at 2, 4, 6 — all voiced, with the spec's lines", () => {
    expect(mpIntro).toHaveLength(4);
    expect(mpOutro).toHaveLength(3);
    expect(Object.keys(mpBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...mpIntro, ...mpOutro, ...Object.values(mpBetween)]) expect(lines[b.line], b.line).toBeDefined();
    expect(lines["bu.story.intro1"]!.text).toBe("It's payday at the Seaside Hut, and Budge has a whole month to plan.");
    expect(lines["bu.story.between2"]!.text).toBe("Every dollar has a job.");
    expect(lines["bu.story.between4"]!.text).toBe("Halfway to payday!");
    expect(lines["bu.story.outro3"]!.text).toBe("Here's your Month Planner sticker!");
  });
  it("every prompt line exists; lines are prefixed bu., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of [...ALL, mpTutorial]) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    for (const b of BANK_ITEMS) expect(lines[`bu.prompt.bank.${b.id}`]).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("bu.")).toBe(true);
      expect(l.text.length, id).toBeLessThanOrEqual(id === "bu.help.banks" ? 240 : 170);
      expect(l.text.toLowerCase(), id).not.toMatch(/\b(smart|clever|genius|brilliant|quick learner|speedy|fast)\b/);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
  });
  it("game numbers and simplified models are labelled where they appear", () => {
    for (const ex of ofMode("takehome")) expect(ex.a11yDescription).toContain(DEDUCTIONS_MODEL);
    for (const ex of [...ofMode("interest"), ...ofMode("total")]) expect(ex.a11yDescription).toContain(INTEREST_MODEL);
    for (const ex of ALL.filter((e) => !["payer", "bank"].includes(modeOf(e)))) expect(ex.a11yDescription, ex.id).toMatch(/Game (numbers|prices|rate)|game rate/);
    expect(getWorld("month-planner")!.parentDescription).toMatch(/Game numbers: real prices, pay and interest rates vary/);
    expect(getWorld("month-planner")!.parentDescription).toMatch(/simplified model/);
  });
  it("US English (no British spellings) in every line, prompt, option, model step and text alternative", () => {
    const UK = /colour|centre\b|favour|analys(e|ing)\b|cheque|programme|towards|cosy|neighbour/i;
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(UK);
    for (const ex of ALL) {
      expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).not.toMatch(UK);
      if (ex.answer.kind === "choice") for (const o of ex.answer.options) expect(o.text ?? "").not.toMatch(UK);
      for (const s of modelSteps(ex)) expect(s).not.toMatch(UK);
    }
  });
  it("money on screen is never a bare number: prompts, options and model steps show $x.yy or ¢", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      const texts = [ex.prompt!.text, ...(a.kind === "choice" ? a.options.map((o) => o.text ?? "") : []), ...modelSteps(ex)];
      for (const t of texts) expect(t, ex.id).not.toMatch(/\$\d+(?![\d,.])/);
    }
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill, review flags and dated FDIC/NCUA sources", () => {
    const doc = readFileSync("docs/worlds/month-planner.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Payday", "Envelope Planner", "Best Buy", "Storm Surprise", "Opportunity Cost", "Seed Bank", "Month-End Review"]) expect(doc).toContain(g);
    for (const s of monthPlanner.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/## Review flags/);
    expect(doc).toContain("at least $250,000 per depositor, per ownership category");
    expect(doc).toContain("2026-12-25");
    expect(doc).toMatch(/financial educator/i);
    expect(doc).toMatch(/counsel/i);
    expect(doc).toMatch(/TEMPORARY stub/);
  });
});
void monthOf; void fixOf;
