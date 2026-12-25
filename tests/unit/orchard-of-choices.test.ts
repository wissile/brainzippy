import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { getSkill, getWorld } from "../../src/content";
import { checkRegistry, registry } from "../../src/content/registry";
import { EXERCISE_PREFIX, answerDim } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { ocTutorial, orchardOfChoices } from "../../src/games/orchard-of-choices/definition";
import { ACT_ITEMS, FLAG_PHRASES, FUTURE_ITEMS, NEUTRAL_PHRASES, PLAN_OFFERS, RECORD_ITEMS, STORIES, WASTED_ITEMS, WHY_ITEMS } from "../../src/games/orchard-of-choices/data";
import {
  BAND, BIKE_POOL, CARD_POOL, CLAIM_POOL, CLAIM_UNDER_POOL, COMPARE_POOL, COST_POOL, EARLY_POOL, FROST_POOL, GROWS_POOL, GROWTH_POOL, IDEAS, LEVELS, MIXES, MIX_POOL, MIX_STORIES, MODE_SKILL,
  MONTH_POOL, OBJECTIVE, OC_MAX_LEVEL, PLANS_POOL, POOL_SLOTS, PREMIUM_POOL, ROWS, ROW_OPTS, SAVE_POOL, SIMPLIFIED, STORM_POOL, bikeAnswer, bikeValues, bumpyAnswer, earlyTable, frostDecides, frostDrop,
  futureFits, generateOrchard, growsAnswer, ideaOf, impliedApr, mixMiss, mixPasses, mixStats, plansWalks, poolKey, rightMix, rowAnswer, rowOptionText, rowsOf, saveValues, skillOf, stormOk, storyAt, worstOf, type Row,
} from "../../src/games/orchard-of-choices/generator";
import { FIXED_PRAISE, HINT_KEYS, diagnose, explainFor, explainKey, hintFor, ideasOfItem, keypadSlips, methodFor, modelLineFor, modelSteps, planMiss, praiseFor } from "../../src/games/orchard-of-choices/hints";
import {
  GAME_OF, KINDS, type Mode, claimPays, entryCents, fmt, fmtD, gameOf, gap, growExact, growRounded, modeOf, monthInterestExact, premiumExact, roundHalfUp, simpleExact, storePath, sum, toCents, walk,
} from "../../src/games/orchard-of-choices/logic";
import { ocBetween, ocIntro, ocOutro } from "../../src/games/orchard-of-choices/story";
import voice from "../../src/games/orchard-of-choices/voice.json";

const lines = voice.lines as Record<string, { text: string; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= OC_MAX_LEVEL; level++) ALL.push(...generateBand(orchardOfChoices, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const result = (ex: Exercise, attempts = 1) => ({ exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 });
const MONEY_MODES: Mode[] = ["interest", "year", "compare", "earlyMore", "cost", "month", "plansMore", "premium", "claim"];

describe("registry and definition", () => {
  it("is registered in the money library, ages 12–14, host Budge with Rumble and Fenn, its six skills and the oc prefix", () => {
    const w = getWorld("orchard-of-choices")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("money");
    expect([...w.ages]).toEqual([12, 14]);
    expect(w.characters).toEqual(["budge", "rumble", "fenn"]);
    expect(w.maxLevel).toBe(OC_MAX_LEVEL);
    expect([...orchardOfChoices.skillIds].sort()).toEqual(["money.credit.borrow", "money.credit.record", "money.invest.risk-return", "money.risk.insurance", "money.risk.scams", "money.save.compound"]);
    for (const s of orchardOfChoices.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["orchard-of-choices"]).toBe("oc");
    expect(checkRegistry()).toEqual([]);
  });
  it("declares the topics money.credit, money.invest and money.risk once (§J5), and every skill id once", () => {
    for (const t of ["money.credit", "money.invest", "money.risk"]) expect(registry.topics.filter((x) => x.id === t)).toHaveLength(1);
    for (const s of orchardOfChoices.skillIds) expect(registry.skills.filter((x) => x.id === s), s).toHaveLength(1);
  });
  it("prerequisites follow §J5, and every outside one ends at age 12 or below", () => {
    expect(getSkill("money.save.compound")!.prerequisites).toEqual(["money.save.simple-interest"]);
    expect(getSkill("money.credit.borrow")!.prerequisites).toEqual(["money.save.simple-interest"]);
    expect(getSkill("money.credit.record")!.prerequisites).toEqual(["money.credit.borrow"]);
    expect(getSkill("money.invest.risk-return")!.prerequisites).toEqual(["money.save.compound"]);
    expect(getSkill("money.risk.insurance")!.prerequisites).toEqual(["money.budget.plan"]);
    expect(getSkill("money.risk.scams")!.prerequisites).toEqual(["cyber.scam.clues"]);
    for (const s of orchardOfChoices.skillIds)
      for (const pre of getSkill(s)!.prerequisites) if (!orchardOfChoices.skillIds.includes(pre)) expect(getSkill(pre)!.ages[1], `${s} → ${pre}`).toBeLessThanOrEqual(12);
  });
  it("a new 12-, 13- or 14-year-old's daily plan can open the orchard on day one", () => {
    for (const band of [[12, 14], [12, 12], [14, 14]] as const) {
      const input: PlanInput = { day: "2026-12-25", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("orchard-of-choices");
    }
  });
  it("has 12 levels and exactly one tutorial (one year of interest on $100 at 10%)", () => {
    expect(OC_MAX_LEVEL + 1).toBe(12);
    expect(orchardOfChoices.exercises.filter((e) => e.tutorial)).toEqual([ocTutorial]);
    expect(ocTutorial.answer).toMatchObject({ kind: "numeric", value: 10 });
    expect(lintExercise(ocTutorial)).toEqual([]);
    expect(buildRound(orchardOfChoices, { level: 0, seed: 3 }).exercises[0]!.id).toBe("oc-tutorial-interest");
  });
});

describe("money math in integer cents (J6 goldens)", () => {
  it("investor.gov: $100 at 5% → $105.00, then $110.25; CFPB: $1,000 at 5% → $1,050.00, then $1,102.50", () => {
    expect(growExact(10_000, 5, 2)).toEqual([10_000, 10_500, 11_025]);
    expect(growExact(100_000, 5, 2)).toEqual([100_000, 105_000, 110_250]);
    expect(fmt(11_025)).toBe("$110.25");
    expect(fmt(110_250)).toBe("$1,102.50");
  });
  it("J4.3a worked check: $400 at 5% → $420.00, $441.00, $463.05; simple gives $460.00, so compounding earns $3.05 more", () => {
    expect(growExact(40_000, 5, 3)).toEqual([40_000, 42_000, 44_100, 46_305]);
    expect(simpleExact(40_000, 5, 3)).toBe(46_000);
    expect(growExact(40_000, 5, 3)![3]! - simpleExact(40_000, 5, 3)!).toBe(305);
  });
  it("the exactness filter: 5% for 3 years needs a multiple of $80, 10% a multiple of $10", () => {
    for (let d = 1; d <= 400; d++) {
      expect(growExact(d * 100, 5, 3) !== null, `$${d} at 5%`).toBe(d % 80 === 0);
      expect(growExact(d * 100, 10, 3) !== null, `$${d} at 10%`).toBe(d % 10 === 0);
    }
    for (const f of GROWTH_POOL) expect(growExact(f.P, f.r, 3), `${f.P} ${f.r}`).not.toBeNull();
  });
  it("long tables round half up to the cent each year: $500 at 4% → $608.33 at year 5 and $740.13 at year 10 ($740.12 if rounded only once, J4.3f)", () => {
    expect(growRounded(50_000, 4, 5)[5]).toBe(60_833);
    expect(growRounded(50_000, 4, 10)[10]).toBe(74_013);
    expect(Math.round(50_000 * 1.04 ** 10)).toBe(74_012);
    expect(roundHalfUp(5, 10)).toBe(1);
    expect(roundHalfUp(4, 10)).toBe(0);
    expect(roundHalfUp(15, 10)).toBe(2);
  });
  it("J4.3b: $200 at 18% APR → 1.5% a month = $3.00 (the APR used monthly would give $36.00)", () => {
    expect(monthInterestExact(20_000, 18)).toBe(300);
    expect((20_000 * 18) / 100).toBe(3_600);
    expect(monthInterestExact(20_100, 18)).toBeNull();
  });
  it("J4.3b worked check: $300 at 1.5% a month paying $50 takes 7 months: $4.50, $3.82, $3.12, $2.42, $1.71, $0.98, $0.25 = $16.80; $316.80 in all", () => {
    const w = walk(30_000, 18, 5_000);
    expect(w.months).toBe(7);
    expect(w.rows.map((r) => r.interest)).toEqual([450, 382, 312, 242, 171, 98, 25]);
    expect(w.interest).toBe(1_680);
    expect(w.paid).toBe(31_680);
    // L11: $5 against $6.00 on $300 at 2% a month: the balance grows
    expect(walk(30_000, 24, 500).grows).toBe(true);
  });
  it("J4.3d: 20 families, 1 shelter a year at $400 → $20 each; a claim pays R − D, or $0 when R ≤ D", () => {
    expect(premiumExact(1, 40_000, 20)).toBe(2_000);
    expect(claimPays(70_000, 25_000)).toBe(45_000);
    expect(claimPays(20_000, 25_000)).toBe(0);
  });
  it("typed money: dollars and cents → cents; the answer value is dollars, so a wrong typed answer is a ≤ 4-digit analytics dimension", () => {
    expect(entryCents("463.05")).toBe(46_305);
    expect(entryCents("463.5")).toBe(46_350);
    expect(entryCents("463.")).toBe(46_300);
    expect(entryCents("12")).toBe(1_200);
    expect(Number.isNaN(entryCents(""))).toBe(true);
    expect(Number.isNaN(entryCents("1.234"))).toBe(true);
    expect(toCents(463.05)).toBe(46_305);
    for (const ex of ALL.filter((e) => MONEY_MODES.includes(modeOf(e)))) {
      expect(answerDim(num(ex) + 1), ex.id).not.toBe("other");
      for (const s of keypadSlips(ex)) if (s.value < 1_000_000) expect(answerDim(s.value / 100), `${ex.id} ${s.why}`).not.toBe("other");
    }
  });
});

describe("pre-written orchard stories (J4.3c)", () => {
  it("≥ 16 stories, ≥ 6 with a frost; Pear dips at most once (by 1) and does in ≥ 3 stories, Apple dips 1–3 times, Cherry loses 2–4 seasons", () => {
    expect(STORIES.length).toBeGreaterThanOrEqual(16);
    expect(STORIES.filter((s) => s.frost !== null).length).toBeGreaterThanOrEqual(6);
    for (const s of STORIES) {
      expect(s.pear.length + s.apple.length + s.cherry.length).toBe(30);
      expect(Math.min(...s.pear), `story ${s.n}`).toBeGreaterThanOrEqual(-1);
      expect(s.pear.filter((v) => v < 0).length, `story ${s.n}`).toBeLessThanOrEqual(1);
      const neg = (x: readonly number[]) => x.filter((v) => v < 0).length;
      expect(neg(s.apple)).toBeGreaterThanOrEqual(1);
      expect(neg(s.apple)).toBeLessThanOrEqual(3);
      expect(neg(s.cherry)).toBeGreaterThanOrEqual(2);
      expect(neg(s.cherry)).toBeLessThanOrEqual(4);
    }
    // "No tree is a sure thing" (oc.help.risk) is true of the data: even Steady Pear has a losing season somewhere
    expect(STORIES.filter((s) => Math.min(...s.pear) < 0).length).toBeGreaterThanOrEqual(3);
    expect(lines["oc.help.risk"]!.text).toMatch(/No tree is a sure thing/);
  });
  it("ups and downs: Pear < Apple < Cherry by ≥ 3; totals all differ by ≥ 3; Cherry ends below Pear in ≥ 4 stories and highest in most", () => {
    for (const s of STORIES) {
      expect(gap(s.apple) - gap(s.pear), `story ${s.n}`).toBeGreaterThanOrEqual(3);
      expect(gap(s.cherry) - gap(s.apple), `story ${s.n}`).toBeGreaterThanOrEqual(3);
      const t = KINDS.map((k) => sum(s[k])).sort((a, b) => a - b);
      expect(t[1]! - t[0]!).toBeGreaterThanOrEqual(3);
      expect(t[2]! - t[1]!).toBeGreaterThanOrEqual(3);
    }
    expect(STORIES.filter((s) => sum(s.cherry) < sum(s.pear)).length).toBeGreaterThanOrEqual(4);
    expect(STORIES.filter((s) => bumpyAnswer(s, 1) === "cherry").length).toBeGreaterThan(STORIES.length / 2);
    expect(new Set(STORIES.map((s) => bumpyAnswer(s, 1)))).toEqual(new Set(["pear", "apple", "cherry"]));
  });
  it("frost stories: the hit kind's frost season is its worst; a mix drops less than three plots of the hit kind by ≥ 5 baskets", () => {
    for (const n of FROST_POOL) {
      const s = storyAt(n), k = s.hit!, f = s.frost!;
      expect(Math.min(...s[k])).toBe(s[k][f]);
      const d = frostDrop(s);
      expect(d.budge - d.rumble, `story ${n}`).toBeGreaterThanOrEqual(5);
    }
    // J4.3c example: Cherry −12, Apple −2, Pear +3 → three Cherry plots drop 36, one of each drops 11
    expect(3 * -12).toBe(-36);
    expect(-12 - 2 + 3).toBe(-11);
  });
  it("the store path adds each season's change across the plots", () => {
    const s = STORIES[0]!;
    expect(storePath(10, [1, 0, 0], s)).toEqual([10, ...s.pear.map((_, i) => 10 + sum(s.pear.slice(0, i + 1)))]);
  });
});

describe("level table, rounds and pools", () => {
  it("every level has 8 slots and closes with the Ten-Year Plan; ≤ 4 of a mode at level 0, ≤ 3 after", () => {
    LEVELS.forEach((l, lv) => {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("plan");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "plan")).toBe(false);
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [m, c] of counts) expect(c, `L${lv} ${m}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      if (lv >= 2) expect(new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode])).size).toBeGreaterThanOrEqual(2);
    });
  });
  it("one new idea per level, used at that level; slots only practise ideas already introduced", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      expect(IDEAS[lv]).toHaveLength(1);
      for (const i of IDEAS[lv]!) seen.add(i);
      const used = new Set(l.slots.flatMap(ideaOf));
      for (const i of IDEAS[lv]!) expect(used.has(i), `L${lv} uses ${i}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
  });
  it("the plan's rows follow J4.4: savings (0–1), + bike (2–5), + mix (6–7), + storm (8–9), + offer (10–11)", () => {
    expect(LEVELS.map((l) => (l.slots[7]!.mode === "plan" ? l.slots[7]!.rows : 0))).toEqual([1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 5]);
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.slice(0, -1).some((s) => GAME_OF[s.mode] === g));
    expect([first("leaves"), first("bike"), first("mix"), first("club"), first("offer")]).toEqual([0, 2, 6, 8, 10]);
  });
  it("items' own idea tags match the level table", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= OC_MAX_LEVEL; level++)
        generateBand(orchardOfChoices, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("pools meet J4.4 and are at least as big as the slots that draw from them", () => {
    const size: Record<string, number> = {
      growth: GROWTH_POOL.length, compare: COMPARE_POOL.length, early: EARLY_POOL.length, cost: COST_POOL.length, month: MONTH_POOL.length, plans: PLANS_POOL.length, grows: GROWS_POOL.length,
      record: RECORD_ITEMS.length, stories: STORIES.length, frost: FROST_POOL.length, why: WHY_ITEMS.length, premium: PREMIUM_POOL.length, wasted: WASTED_ITEMS.length, claim: CLAIM_POOL.length,
      claimUnder: CLAIM_UNDER_POOL.length, flags: CARD_POOL.length, act: ACT_ITEMS.length, plan1: 20, plan2: 20, plan3: 20, plan4: 20, plan5: 20,
    };
    for (const [k, slots] of Object.entries(POOL_SLOTS)) expect(size[k], k).toBeGreaterThanOrEqual(slots.length);
    for (const l of LEVELS) for (const s of l.slots) expect(POOL_SLOTS[poolKey(s)]).toBeDefined();
    expect(GROWTH_POOL.length).toBeGreaterThanOrEqual(40);
    expect(COST_POOL.length).toBeGreaterThanOrEqual(30);
    expect(PLANS_POOL.length).toBeGreaterThanOrEqual(30);
    expect(PREMIUM_POOL.length).toBeGreaterThanOrEqual(20);
    expect(CARD_POOL.length).toBeGreaterThanOrEqual(12);
    expect(FLAG_PHRASES.length).toBeGreaterThanOrEqual(10);
    expect(NEUTRAL_PHRASES.length).toBeGreaterThanOrEqual(10);
    expect(RECORD_ITEMS.length).toBeGreaterThanOrEqual(10);
    // review M9: concept pools big enough that a round never repeats a wording, dealt from real pool keys
    for (const pool of [FUTURE_ITEMS, WHY_ITEMS, WASTED_ITEMS, ACT_ITEMS]) expect(pool.length).toBeGreaterThanOrEqual(6);
    for (const k of ["why", "wasted", "act", "record", "stories"]) expect(POOL_SLOTS[k], k).toBeDefined();
    for (const s of STORIES) expect(FUTURE_ITEMS.some((it) => futureFits(it, s)), `story ${s.n}`).toBe(true);
    for (const pool of [SAVE_POOL, BIKE_POOL, MIX_POOL, STORM_POOL]) expect(pool.length).toBeGreaterThanOrEqual(20);
  });
  it("no repeated pool pick within a round, across every band the round builds", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= OC_MAX_LEVEL; level++) {
        const round = buildRound(orchardOfChoices, { level, seed });
        const keys = round.exercises.filter((e) => !e.tutorial && modeOf(e) !== "plan").map((e) => `${modeOf(e)}|${JSON.stringify({ ...e.params, lv: 0, aFast: 0 })}`);
        expect(keys.filter((k, i) => keys.indexOf(k) !== i), `seed ${seed} L${level}`).toEqual([]);
        // review L10: the bumpy and future items of a round never show the same story
        const stories = round.exercises.filter((e) => modeOf(e) === "bumpy" || modeOf(e) === "future").map((e) => P(e, "s"));
        expect(stories.filter((n, i) => stories.indexOf(n) !== i), `seed ${seed} L${level} stories`).toEqual([]);
      }
  });
  it("the Ten-Year Plan ends every round at every pace; at most 4 items of a mode per round; an all-first-try round reaches level + 3", () => {
    const cfg = orchardOfChoices.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= OC_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(orchardOfChoices, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          expect(modeOf(seq.at(-1)!), `seed ${seed} L${level} a${attempts}`).toBe("plan");
          const counts = new Map<string, number>();
          for (const e of seq) counts.set(modeOf(e), (counts.get(modeOf(e)) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level} a${attempts} ${m}`).toBeLessThanOrEqual(4);
          if (attempts === 1) expect(Math.max(...seq.map((e) => e.difficulty))).toBe(Math.min(OC_MAX_LEVEL + 1, level + 3));
        }
  });
  it("the helper explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = orchardOfChoices.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= OC_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(orchardOfChoices, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>(), fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            const newIdeas = modeOf(ex) === "plan" ? "" : ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
        }
  });
});

describe("generator: determinism, lint and exactly one right answer (12 levels × 50 seeds)", () => {
  it("every item lints, has its mode's skill, the right difficulty, an oc- id, its constant objective and its game as the variety key", () => {
    const problems: string[] = [];
    for (const ex of ALL) {
      problems.push(...lintExercise(ex));
      if (ex.skillId !== skillOf(modeOf(ex), P(ex, "rows") || 1)) problems.push(`${ex.id}: skill`);
      if (modeOf(ex) !== "plan" && ex.skillId !== MODE_SKILL[modeOf(ex) as Exclude<Mode, "plan">]) problems.push(`${ex.id}: mode skill`);
      if (!/^oc-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
      if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
      if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
      if (ex.difficulty !== P(ex, "lv") + 1) problems.push(`${ex.id}: difficulty`);
    }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= OC_MAX_LEVEL; level++) {
      expect(buildRound(orchardOfChoices, { level, seed: 5 })).toEqual(buildRound(orchardOfChoices, { level, seed: 5 }));
      expect(buildRound(orchardOfChoices, { level, seed: 5 }).exercises).not.toEqual(buildRound(orchardOfChoices, { level, seed: 6 }).exercises);
    }
    expect(generateOrchard(4, createRng(9), 2)).toEqual(generateOrchard(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
    }
  });
  it("every pick-one item has at least 3 options; shuffled modes put the right option in every position", () => {
    for (const ex of ALL) if (ex.answer.kind === "choice") expect(ex.answer.options.length, ex.id).toBeGreaterThanOrEqual(3);
    for (const mode of ["early", "grows", "record", "bumpy", "future", "frost", "why", "wasted", "act"] as Mode[]) {
      const pos = new Set<number>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; pos.add(a.options.findIndex((o) => o.id === a.correct)); }
      expect(pos.size, mode).toBe(3);
    }
  });
  it("a solver re-derives every choice answer, and it is the only option that fits", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind !== "choice") continue;
      switch (modeOf(ex)) {
        case "early": {
          const t = earlyTable({ D: P(ex, "D"), r: P(ex, "r") });
          expect(t.rumble[10]! - t.bobbo[10]!, ex.id).toBeGreaterThanOrEqual(1_000);
          expect(a.correct).toBe(P(ex, "sw") ? "bobbo" : "rumble");
          break;
        }
        case "plans": {
          const w = plansWalks({ B: P(ex, "B"), apr: P(ex, "apr"), fast: P(ex, "fast"), slow: P(ex, "slow") });
          expect(w.slow.interest - w.fast.interest, ex.id).toBeGreaterThanOrEqual(500);
          expect(w.slow.paid).toBeGreaterThan(w.fast.paid);
          expect(a.correct).toBe(P(ex, "aFast") ? "a" : "b");
          break;
        }
        case "grows": {
          const i = monthInterestExact(P(ex, "B"), P(ex, "apr"))!, pay = P(ex, "pay");
          expect(a.correct, ex.id).toBe(pay < i ? "grows" : pay === i ? "same" : "slow");
          break;
        }
        case "bumpy": {
          const s = storyAt(P(ex, "s"));
          if (P(ex, "v") === 0) {
            const k = KINDS[P(ex, "k")]!, lo = Math.min(...s[k]);
            expect(s[k].filter((v) => v === lo)).toHaveLength(1);
            expect(a.correct, ex.id).toBe(`s${s[k].indexOf(lo)}`);
            break;
          }
          expect(KINDS.filter((k) => sum(s[k]) === Math.max(...KINDS.map((x) => sum(s[x])))), ex.id).toEqual([a.correct]);
          break;
        }
        case "frost": { const d = frostDrop(storyAt(P(ex, "s"))); expect(d.budge).toBeGreaterThan(d.rumble); expect(a.correct).toBe(P(ex, "sw") ? "rumble" : "budge"); break; }
        default: expect(a.options.filter((o) => o.id === a.correct)).toHaveLength(1);
      }
    }
  });
  it("finale rows: every row has exactly one option that meets its stated rule (solver over the pre-written data)", () => {
    for (const x of SAVE_POOL) {
      const v = saveValues(x);
      expect(v.now - x.G).toBeGreaterThanOrEqual(1_000);
      expect(x.G - v.late).toBeGreaterThanOrEqual(1_000);
      expect(v.jar).toBeLessThan(x.G);
    }
    const bikes = { save: 0, borrow: 0, later: 0 };
    for (const x of BIKE_POOL) {
      const v = bikeValues(x), ans = bikeAnswer(x);
      bikes[ans]++;
      const meets = { save: v.saveMonth <= x.d, borrow: true, later: true };
      const cost = { save: x.X, borrow: v.borrowTotal, later: v.laterTotal };
      const ok = (["save", "borrow", "later"] as const).filter((o) => meets[o]);
      const best = Math.min(...ok.map((o) => cost[o]));
      expect(ok.filter((o) => cost[o] === best)).toEqual([ans]);
      expect(Math.abs(v.borrowTotal - v.laterTotal)).toBeGreaterThanOrEqual(500);
    }
    expect(Object.values(bikes).every((n) => n >= 6), JSON.stringify(bikes)).toBe(true);
    for (const x of MIX_POOL) expect(x.mixes.filter((i) => mixPasses(x, i))).toHaveLength(1);
    for (const x of STORM_POOL) expect((["join", "deluxe", "no"] as const).filter((o) => stormOk(x, o))).toEqual(["join"]);
    for (const ex of ofMode("plan")) {
      expect(ex.closer).toBe(true);
      if (P(ex, "rows") === 1) {
        expect(ex.answer).toMatchObject({ kind: "choice", correct: "save.now" });
        continue;
      }
      if (ex.answer.kind !== "match") throw new Error("match");
      expect(Object.keys(ex.answer.pairs)).toEqual(rowsOf(ex));
      for (const row of rowsOf(ex)) expect(ex.answer.pairs[row]).toBe(`${row}.${rowAnswer(row, ex)}`);
    }
    expect(ROWS).toHaveLength(5);
  });
  it("review H2: the finale's mix rows vary — the middle story, which story decides, and which mix is right", () => {
    expect(new Set(MIX_POOL.map((x) => x.middle)).size).toBeGreaterThanOrEqual(3);
    expect(MIX_POOL.filter(frostDecides).length).toBeGreaterThanOrEqual(MIX_POOL.length / 3);
    expect(MIX_POOL.filter((x) => MIXES[rightMix(x)]!.plots[2]! >= 2).length).toBeGreaterThanOrEqual(6);
    expect(MIX_POOL.filter((x) => MIXES[rightMix(x)]!.plots[2]! === 0).length).toBeGreaterThanOrEqual(1);
    for (const [i] of MIXES.entries()) {
      const shown = MIX_POOL.filter((x) => x.mixes.includes(i));
      if (shown.length < 3) continue;
      const right = shown.filter((x) => rightMix(x) === i).length;
      expect(right, `${MIXES[i]!.name} always right`).toBeLessThan(shown.length);
      expect(right, `${MIXES[i]!.name} never right`).toBeGreaterThan(0);
    }
    const binding = new Set(MIX_POOL.flatMap((x) => x.mixes.map((i) => mixMiss(x, i)).flatMap((mm) => (mm?.rule === "limit" ? [mm.story] : []))));
    expect([...binding].sort()).toEqual([...MIX_STORIES].filter((s) => binding.has(s)).sort());
    expect(binding.has("frost")).toBe(true);
  });
  it("review H1: every mix-row hint and result tells the truth about the row card (mixStats)", () => {
    for (const ex of ofMode("plan").filter((e) => P(e, "rows") >= 3)) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const x = MIX_POOL[P(ex, "mx")]!;
      for (const [j, i] of x.mixes.entries()) {
        if (mixPasses(x, i)) continue;
        const why = planMiss(ex, { ...ex.answer.pairs, mix: `mix.${j}` })!.why;
        const st = mixStats(x, i);
        if (why === "mixgoal") {
          expect(Math.min(...st.worst), `${ex.id} ${MIXES[i]!.name}`).toBeGreaterThanOrEqual(-x.limit);
          expect(st.total).toBeLessThan(x.goal);
        } else {
          const story = why.split(".")[1]!;
          expect(MIX_STORIES).toContain(story);
          expect(st.worst[MIX_STORIES.indexOf(story as (typeof MIX_STORIES)[number])]!, `${ex.id} ${why}`).toBeLessThan(-x.limit);
          expect(lines[`oc.hint.${why}`]!.text).toContain(`the ${story} story`);
        }
      }
    }
    expect(lines["oc.hint.mixgoal"]!.text).toMatch(/within the limit/);
  });
  it("review M7: every cost-of-borrowing item implies a realistic APR (10–36%)", () => {
    for (const x of COST_POOL) {
      const apr = impliedApr(x.B, x.M, x.n);
      expect(apr, JSON.stringify(x)).toBeGreaterThanOrEqual(10);
      expect(apr, JSON.stringify(x)).toBeLessThanOrEqual(36);
    }
    expect(impliedApr(30_000, 2_750, 12)).toBeCloseTo(17.9, 0);
  });
  it("review L7: answers vary — early and frost swap roles; grows has all three outcomes", () => {
    expect(new Set(ofMode("early").map((e) => (e.answer.kind === "choice" ? e.answer.correct : "")))).toEqual(new Set(["rumble", "bobbo"]));
    expect(new Set(ofMode("frost").map((e) => (e.answer.kind === "choice" ? e.answer.correct : "")))).toEqual(new Set(["rumble", "budge"]));
    expect(new Set(GROWS_POOL.map(growsAnswer))).toEqual(new Set(["grows", "same", "slow"]));
    for (const s of STORIES) expect(() => worstOf(s)).not.toThrow();
  });
  it("number answers are whole cents (or whole baskets), ≤ $9,999.99, and never equal a diagnosed wrong value", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) {
      const v = num(ex);
      if (modeOf(ex) === "bumpy") expect(Number.isInteger(v)).toBe(true);
      else {
        expect(Number.isInteger(Math.round(v * 100)) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, ex.id).toBe(true);
        expect(v).toBeLessThan(10_000);
      }
      const unit = modeOf(ex) === "bumpy" ? v : toCents(v);
      for (const s of keypadSlips(ex)) expect(s.value, `${ex.id} ${s.why}`).not.toBe(unit);
      if (ex.answer.kind === "numeric") expect(ex.answer.tolerance).toBeLessThan(0.5);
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
        expect(lines[`oc.hint.${d}`], `${ex.id} oc.hint.${d}`).toBeDefined();
      }
    }
  });
  it("every typical keypad slip, typed as dollars and cents, is diagnosed as itself", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric"))
      for (const s of keypadSlips(ex)) {
        const typed = modeOf(ex) === "bumpy" ? s.value : s.value / 100;
        const d = diagnose(ex, typed);
        if (modeOf(ex) === "claim" && P(ex, "under")) expect(d).toBe("under");
        else expect(keypadSlips(ex).find((x) => x.value === s.value)!.why, `${ex.id} ${s.why}`).toBe(d);
      }
  });
  it("compound slips: the simple value → same; interest on the start again → base; the interest alone → balance", () => {
    const ex = ofMode("year").find((e) => P(e, "t") === 3)!;
    const B = growExact(P(ex, "P"), P(ex, "r"), 3)!;
    expect(hintFor({ exercise: ex, lastAnswer: simpleExact(P(ex, "P"), P(ex, "r"), 3)! / 100 })).toBe("oc.hint.same");
    expect(hintFor({ exercise: ex, lastAnswer: (B[2]! + (P(ex, "P") * P(ex, "r")) / 100) / 100 })).toBe("oc.hint.base");
    expect(hintFor({ exercise: ex, lastAnswer: (B[3]! - B[2]!) / 100 })).toBe("oc.hint.balance");
  });
  it("borrowing slips: n × M → paid; B → free; the APR used monthly → apr; claim = R → deductible; R ≤ D any amount → under", () => {
    const c = ofMode("cost")[0]!;
    expect(hintFor({ exercise: c, lastAnswer: (P(c, "n") * P(c, "M")) / 100 })).toBe("oc.hint.paid");
    expect(hintFor({ exercise: c, lastAnswer: P(c, "B") / 100 })).toBe("oc.hint.free");
    const m = ofMode("month")[0]!;
    expect(hintFor({ exercise: m, lastAnswer: (P(m, "B") * P(m, "apr")) / 10_000 })).toBe("oc.hint.apr");
    const cl = ofMode("claim").find((e) => !P(e, "under"))!;
    expect(hintFor({ exercise: cl, lastAnswer: P(cl, "R") / 100 })).toBe("oc.hint.deductible");
    const un = ofMode("claim").find((e) => P(e, "under"))!;
    expect(hintFor({ exercise: un, lastAnswer: 12 })).toBe("oc.hint.under");
    expect(explainFor(un)).toBe("oc.help.claimUnder");
    expect(lines["oc.hint.under"]!.text).toMatch(/no more than the deductible/);
    const pr = ofMode("premium")[0]!;
    expect(hintFor({ exercise: pr, lastAnswer: P(pr, "C") / 100 })).toBe("oc.hint.share");
  });
  it("flags: a neutral phrase marked → neutral; a missed flag → the hint for that flag's kind (Fenn); all six kinds are named", () => {
    for (const ex of ofMode("flags").slice(0, 30)) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const flagIds = ex.answer.correct, neutral = ex.answer.options.map((o) => o.id).find((id) => !flagIds.includes(id))!;
      expect(flagIds.length).toBeGreaterThanOrEqual(2);
      expect(flagIds.length).toBeLessThanOrEqual(3);
      expect(hintFor({ exercise: ex, lastAnswer: [...flagIds, neutral] })).toBe("oc.hint.neutral");
      const missed = flagIds[0]!, kind = FLAG_PHRASES[CARD_POOL[P(ex, "c")]!.phrases[Number(missed.slice(1))]!.i]!.kind;
      expect(hintFor({ exercise: ex, lastAnswer: flagIds.slice(1) })).toBe(`oc.hint.flags.${kind}`);
    }
    for (const k of ["promise", "rush", "crowd", "stranger", "pay", "secret"]) expect(lines[`oc.hint.flags.${k}`]!.speaker).toBe("fenn");
    for (const k of ["neutral", "reply"]) expect(lines[`oc.hint.${k}`]!.speaker).toBe("fenn");
    for (const id of ["oc.hint.neutral", "oc.help.scam"]) for (const word of [/promise|no risk/, /rush/, /everyone's joining/, /stranger/, /secret/, /strange way to pay/]) expect(lines[id]!.text, `${id} ${word}`).toMatch(word);
    // review M2: no attachment-like "ordinary" phrase, and no sender framing in the prompt
    expect(NEUTRAL_PHRASES.join(" ")).not.toMatch(/picture|photo|file|attach/i);
    for (const ex of ofMode("flags")) expect(ex.prompt!.text).not.toMatch(/doesn't know|stranger/);
  });
  it("finale: the first row that misses its rule gets that row's hint, for every wrong option of every row", () => {
    for (const ex of ofMode("plan").filter((e) => P(e, "rows") > 1).slice(0, 120)) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const right = ex.answer.pairs;
      for (const row of rowsOf(ex))
        for (const o of ROW_OPTS[row as Row]) {
          if (`${row}.${o}` === right[row]) continue;
          const miss = planMiss(ex, { ...right, [row]: `${row}.${o}` })!;
          expect(miss.row).toBe(row);
          expect(lines[`oc.hint.${miss.why}`], `${ex.id} ${row} ${o} → ${miss.why}`).toBeDefined();
          expect(rowOptionText(ex, row as Row, o).length).toBeGreaterThan(3);
        }
      expect(planMiss(ex, right)).toBeNull();
    }
  });
  it("every hint key has a line; no hint says 'wrong', names an amount, or praises or blames the learner", () => {
    for (const k of HINT_KEYS) expect(lines[`oc.hint.${k}`], k).toBeDefined();
    for (const [id, l] of Object.entries(lines))
      if (id.startsWith("oc.hint.")) {
        expect(l.text, id).not.toMatch(/\bwrong\b|\bincorrect\b|\bmistake\b/i);
        expect(l.text, id).not.toMatch(/\$|¢/);
      }
  });
  it("hintFor falls back to the method line for an untypical miss", () => {
    const ex = ofMode("year")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: 9_999 })).toBe(explainFor(ex));
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of ALL) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const pr of praiseFor(ex)) expect(lines[pr], pr).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(20);
      expect(modelSteps(ex).length, ex.id).toBeGreaterThan(0);
      expect(lines[modelLineFor(ex)]).toBeDefined();
    }
  });
  it("praise uses the state: the worked model, a fix after a hint, or the item's process on a first try", () => {
    const ex = ofMode("year").find((e) => P(e, "t") >= 2)!;
    expect(praiseFor(ex, { hintStage: 2, attempts: 3 })).toEqual(["oc.praise.model"]);
    expect(praiseFor(ex, { hintStage: 1, attempts: 2 })).toEqual(["oc.praise.fixed.leaves"]);
    expect(praiseFor(ex, { hintStage: 0, attempts: 1 })).toEqual(["oc.praise.compound"]);
    for (const g of new Set(Object.values(FIXED_PRAISE))) expect(lines[`oc.praise.fixed.${g}`], g).toBeDefined();
  });
  it("the worked model ends at the answer for number items", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) {
      const last = modelSteps(ex).at(-1)!;
      if (modeOf(ex) === "bumpy") expect(last, ex.id).toContain(`= ${num(ex)} baskets`);
      else expect(last, ex.id).toContain(fmtD(toCents(num(ex))));
    }
  });
  it("screen-reader text carries the givens but never the hidden answer", () => {
    for (const ex of ALL) {
      const d = ex.a11yDescription;
      if (ex.answer.kind === "numeric" && modeOf(ex) !== "bumpy" && modeOf(ex) !== "earlyMore") {
        const c = toCents(num(ex));
        if (c > 0) for (const s of [fmt(c), fmtD(c)]) expect(d, `${ex.id} ${s}`).not.toContain(`${s}.`);
        if (c > 0) expect(d, ex.id).not.toMatch(new RegExp(`\\${fmt(c)}(?![0-9,])`));
      }
      if (modeOf(ex) === "bumpy" && P(ex, "v") === 1) expect(d, ex.id).not.toMatch(/total/i);
      if (modeOf(ex) === "bumpy" && P(ex, "v") === 0) expect(d, ex.id).not.toMatch(/worst|lowest|best/i);
      if (modeOf(ex) === "frost") { const fd = frostDrop(storyAt(P(ex, "s"))); expect(d).not.toContain(`${fd.rumble}`); }
      if (modeOf(ex) === "early") expect(d, ex.id).not.toMatch(/Year 10:/);
    }
  });
  it("objectives (grown-up text) are constant per mode and carry no numbers", () => {
    for (const o of Object.values(OBJECTIVE)) expect(o).not.toMatch(/\d/);
  });
});

describe("story, voice, labelling and safety", () => {
  it("4 intro beats, 3 outro beats, between lines at 2, 4, 6 — all voiced, with the spec's lines (J4.2)", () => {
    expect(ocIntro).toHaveLength(4);
    expect(ocOutro).toHaveLength(3);
    expect(Object.keys(ocBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...ocIntro, ...ocOutro, ...Object.values(ocBetween)]) expect(lines[b.line], b.line).toBeDefined();
    expect(lines["oc.story.intro1"]!.text).toBe("Budge is planning the village orchard for the next ten years.");
    // review M4 (deviation from the spec's line): replying to an offer is a wrong answer, so the outro never says "questioned"
    expect(lines["oc.story.outro2"]!.text).toBe("You checked the numbers, spread the risk and told a trusted adult about the offer.");
    expect(lines["oc.story.outro3"]!.text).toBe("Here's your Orchard Planner sticker!");
  });
  it("every prompt line exists; lines are prefixed oc., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of ALL) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("oc.")).toBe(true);
      expect(l.text.length, id).toBeLessThanOrEqual(170);
      expect(l.text.toLowerCase(), id).not.toMatch(/\b(smart|clever|genius|brilliant|quick learner|speedy|fast thinker)\b/);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
    for (const [i, it] of RECORD_ITEMS.entries()) expect(lines[`oc.prompt.record.${i}`]!.text).toBe(it.q);
    for (const [i, it] of ACT_ITEMS.entries()) expect(lines[`oc.prompt.act.${i}`]!.text).toBe(it.q);
  });
  it("simplified models and game numbers are labelled: every board says Simplified model; loans, clubs and trees carry their own note", () => {
    expect(SIMPLIFIED).toMatch(/^Simplified model\./);
    for (const ex of [...ofMode("month"), ...ofMode("plans"), ...ofMode("plansMore"), ...ofMode("grows")]) expect(ex.a11yDescription).toMatch(/Simplified: interest is charged once a month/);
    for (const ex of [...ofMode("premium"), ...ofMode("claim"), ...ofMode("wasted")]) expect(ex.a11yDescription).toMatch(/real premiums also pay for running the insurer/);
    for (const ex of [...ofMode("bumpy"), ...ofMode("future"), ...ofMode("frost"), ...ofMode("why")]) expect(ex.a11yDescription).toMatch(/pre-written/);
    for (const ex of ALL.filter((e) => MONEY_MODES.includes(modeOf(e)) || modeOf(e) === "plan")) expect(ex.a11yDescription, ex.id).toMatch(/Game numbers\./);
    const shared = readFileSync("src/games/orchard-of-choices/boards/shared.tsx", "utf8");
    expect(shared).toContain('data-testid="oc-simplified"');
  });
  it("no real product, ticker, fund, company, bank, app, payment brand or cryptocurrency in any string (deny-list)", () => {
    const DENY = /bitcoin|crypto|ethereum|\bnft\b|\bvisa\b|mastercard|amex|paypal|venmo|zelle|cash ?app|apple pay|google pay|amazon|\betf\b|s&p|nasdaq|dow jones|vanguard|fidelity|schwab|robinhood|wells fargo|\bchase\b|citibank|bank of america|\bfico\b|experian|equifax|transunion|klarna|afterpay|affirm|\bstocks?\b|\bbonds?\b|mutual fund|index fund/i;
    const texts: string[] = [...Object.values(lines).map((l) => l.text), ...FLAG_PHRASES.map((f) => f.text), ...NEUTRAL_PHRASES, ...PLAN_OFFERS];
    for (const it of [...RECORD_ITEMS, ...FUTURE_ITEMS, ...WHY_ITEMS, ...WASTED_ITEMS]) texts.push(it.q, it.right, ...it.wrong.map((w) => w.text));
    for (const it of ACT_ITEMS) texts.push(it.q, it.right, it.reply, it.test);
    for (const m of MIXES) texts.push(m.name);
    for (const ex of ALL) {
      texts.push(ex.prompt!.text, ex.a11yDescription, ...modelSteps(ex), methodFor(ex));
      const a = ex.answer;
      const opts = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) texts.push(o.text ?? "");
    }
    for (const t of texts) expect(t).not.toMatch(DENY);
  });
  it("child safety (J4.3e): offers carry no links, handles or numbers to call, and the only actions taught end in a trusted adult", () => {
    const offers = [...FLAG_PHRASES.map((f) => f.text), ...NEUTRAL_PHRASES, ...PLAN_OFFERS];
    for (const t of offers) {
      expect(t).not.toMatch(/https?:|www\.|\.com|\.net|\.org|@\w|#\w|\d{3,}|call |text me|click|tap here|reply to|link/i);
      expect(t).not.toMatch(/how to|step \d|account number|password|pin\b/i);
    }
    for (const it of ACT_ITEMS) expect(it.right).toMatch(/trusted adult/);
    for (const id of ["oc.help.scam", "oc.hint.reply", "oc.praise.act"]) expect(lines[id]!.text).toMatch(/trusted adult/);
    expect(rowOptionText({ params: { sv: 0, bk: 0, mx: 0, sr: 0, of: 0 } }, "offer", "tell")).toMatch(/trusted adult/);
    const offerBoard = readFileSync("src/games/orchard-of-choices/boards/Offer.tsx", "utf8");
    expect(offerBoard).toContain("Tell a trusted adult.");
    // review M5: the act board's header doesn't give the answer away
    expect(offerBoard).not.toMatch(/sub="Tell a trusted adult"/);
    // the learner never types on an offer: flags are a set of toggles, act is a choice
    for (const ex of [...ofMode("flags"), ...ofMode("act")]) expect(["set", "choice"]).toContain(ex.answer.kind);
  });
  it("US English (no British spellings) in every line, prompt, option and text alternative", () => {
    const UK = /metre|colour|centre\b|favour|analys(e|ing)\b|tyre|towards|programme|cheque|behaviour|neighbour/i;
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(UK);
    for (const ex of ALL) {
      expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).not.toMatch(UK);
      for (const s of modelSteps(ex)) expect(s).not.toMatch(UK);
    }
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill and a review-flag section with dated sources", () => {
    const doc = readFileSync("docs/worlds/orchard-of-choices.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Growing Leaves", "Pay-Later Bike", "Orchard Mix", "Umbrella Club", "Too-Good Offer", "Ten-Year Plan"]) expect(doc).toContain(g);
    for (const s of orchardOfChoices.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/## Review flags/);
    for (const who of ["financial educator", "child-safety specialist", "counsel"]) expect(doc.toLowerCase()).toContain(who);
    expect(doc).toContain("2026-12-25");
    expect(doc).toMatch(/TEMPORARY/);
  });
});
