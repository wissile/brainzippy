import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { getSkill, getWorld } from "../../src/content";
import { checkRegistry, registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { UNLOCK_COUNT } from "../../src/daily/memory";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { createRng } from "../../src/engine/rng";
import { buildRound, generateBand } from "../../src/engine/round";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { threeJars, threeJarsTutorial } from "../../src/games/three-jars/definition";
import {
  BAND, DIME_JAR_LEVEL, EQUAL_PLAN, FORMS, GAME_OF, HALF_SETUPS, INTRO, MIXED, MIXED_LEVEL, NEW_VARIETY, ONE_KIND, PLAN_SETUPS, QUARTER_LEVEL, RACES, SKILL, SPARE, START_GOALS, TJ_LEVELS, TJ_MAX_LEVEL, UNEQUAL_LEVEL,
  candidatesAt, coinOf, coinOfId, countMiss, formOf, formsOfLevel, generateThreeJars, goalKindOf, isLeast, oneKindCoins, outcomeOf, roundPlan, saverOf,
  splitOf, toyOfOption, tripOf, valueCoins, valueOfId, varietyOf, type Form,
} from "../../src/games/three-jars/generator";
import {
  EXPLAIN, alongStepsFor, cueFor, explainFor, firstWrongMatch, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor, raceMiss, rightCount, splitMiss, valueLine, whoSays,
} from "../../src/games/three-jars/logic";
import {
  COIN, COINS, THINGS, TOY_IDS, TRIPS, TRIP_IDS, binOf, centsLine, chartUnit, chartWeeks, coinList, coinPx, count, fmt, jarFromParams, kinds, race, raceTop, runningTotals, savedAfter, split, unitsFor, value, weeksTo, words,
  type Coin,
} from "../../src/games/three-jars/model";
import { fitGrid, stillInPlay } from "../../src/games/three-jars/shared";
import voice from "../../src/games/three-jars/voice.json";
import { outroLine } from "../../src/games/three-jars/story";

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= TJ_MAX_LEVEL; level++) all.push(...generateBand(threeJars, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const find = (f: Form, pick: (e: Exercise) => boolean = () => true) => byForm(f).find(pick)!;
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const lines = voice.lines as Record<string, { text: string; vary?: Record<string, (string | number)[]>; speaker?: string }>;
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;
const jarOfEx = (ex: Exercise) => jarFromParams(ex.params);
const num = (ex: Exercise) => { if (ex.answer.kind !== "number") throw new Error(`${ex.id}: number`); return ex.answer; };
const ch = (ex: Exercise) => { if (ex.answer.kind !== "choice") throw new Error(`${ex.id}: choice`); return ex.answer; };
const mt = (ex: Exercise) => { if (ex.answer.kind !== "match") throw new Error(`${ex.id}: match`); return ex.answer; };
const choices = (ex: Exercise): number[] => (ex.answer.kind === "number" ? [...(ex.answer.choices ?? [])] : []);

function playRound(level: number, seed: number, attempts: (k: number) => number) {
  const round = buildRound(threeJars, { level, seed });
  let p = initialProgression(threeJars.progression, level + 1);
  const items: Exercise[] = [];
  for (let k = 0; k < BAND; k++) {
    const ex = selectNextExercise(round, p, threeJars.progression)!;
    items.push(ex);
    const a = attempts(k);
    p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: a, firstTry: a === 1, hintsShown: 0 }, threeJars.progression);
  }
  return { items, round };
}
const PATTERNS: [string, (k: number) => number][] = [["first-try", () => 1], ["second-try", () => 2], ["struggling", () => 3], ["mixed", (k) => [1, 1, 2, 1, 3, 1, 1, 2][k]!], ["late", (k) => (k < 4 ? 1 : 3)]];
const SIM_SEEDS = Array.from({ length: 60 }, (_, i) => i * 31 + 1);

/** A wrong value for any answer kind (for the reducer walk). */
function wrongValues(ex: Exercise): AnswerValue[] {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct).map((o) => o.id);
  if (a.kind === "number") return a.choices ? a.choices.filter((c) => c !== a.value) : [a.value + coinOf(ex) * 1, Math.max(1, a.value - coinOf(ex))].filter((v) => v !== a.value);
  if (a.kind === "match") {
    const ids = a.items.map((i) => i.id);
    const other = (id: string) => a.targets.find((t) => t.id !== a.pairs[id])!.id;
    return [0, 1].map((k) => ({ ...a.pairs, [ids[k]!]: other(ids[k]!) }));
  }
  return [];
}

describe("Three Jars: registry, skills and day one", () => {
  it("is registered in the money library, ages 5–8, host Budge (helper Rumble, with Puff and Bobbo), with its skills and the tj prefix", () => {
    const w = getWorld("three-jars")!;
    expect(w.subject).toBe("money");
    expect([...w.ages]).toEqual([5, 8]);
    expect(w.characters).toEqual(["budge", "rumble", "puff", "bobbo"]);
    expect(w.maxLevel).toBe(TJ_MAX_LEVEL);
    expect([...w.skills].sort()).toEqual([...threeJars.skillIds].sort());
    for (const s of threeJars.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["three-jars"]).toBe("tj");
    for (const ex of all) expect(ex.id.startsWith("tj-")).toBe(true);
    expect(checkRegistry(registry)).toEqual([]);
    expect([...registry.libraries.find((l) => l.id === "money")!.ages]).toEqual([3, 14]);
  });

  it("J5: declares value, count, afford, jars and goal (ages 5–8) with J5's prerequisites; reuses needs-wants", async () => {
    const pack = (await import("../../src/content/packs/three-jars/index")).default;
    const own: Record<string, string[]> = {
      "money.coins.value": ["money.coins.identify"], "money.coins.count": ["money.coins.value"], "money.spend.afford": ["money.coins.exchange"],
      "money.save.jars": ["money.coins.value"], "money.save.goal": ["money.save.wait"],
    };
    for (const [id, pre] of Object.entries(own)) {
      const s = pack.skills!.find((x) => x.id === id)!;
      expect([...s.ages], id).toEqual([5, 8]);
      expect([...s.prerequisites], id).toEqual(pre);
    }
    expect(getSkill("money.save.jars")!.topic).toBe("money.save");
    expect(getSkill("money.spend.afford")!.topic).toBe("money.spend");
    expect(getSkill("money.coins.value")!.topic).toBe("money.coins");
    // the outside prerequisites end at 6, so the 6–8 band assumes them by age (J5)
    for (const q of ["money.coins.identify", "money.coins.exchange", "money.save.wait"]) expect(getSkill(q)!.ages[1], q).toBeLessThanOrEqual(6);
    expect([...getSkill("money.spend.needs-wants")!.ages]).toEqual([4, 9]);
    // Lemonade Stand's skills are untouched
    expect([...getSkill("money.coins.pay")!.ages]).toEqual([7, 8]);
    expect(getSkill("money.coins.pay")!.prerequisites).toEqual(["math.add.within-20"]);
    const used = new Set(all.map((e) => e.skillId));
    for (const s of threeJars.skillIds) expect(used.has(s), s).toBe(true);
  });

  it("day one: a new 6–8 child can open the world; a 3–5 child gets it after Pretend Shop's skills", () => {
    const plan = (band: [number, number], skills: PlanInput["log"]["skills"] = {}): string[] =>
      dayWorlds({ day: "2026-12-25", limit: 8, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: { ...emptyDailyLog(), skills } }).open;
    const q = { q: UNLOCK_COUNT, lq: 0, b: 0, fails: 0 };
    expect(plan([6, 8])).toContain("three-jars");
    expect(plan([3, 5], { "money.coins.identify": q, "money.coins.exchange": q, "money.save.wait": q })).toContain("three-jars");
  });
});

describe("Three Jars: levels, generator and determinism", () => {
  it("17 levels (maxLevel 16), one authored tutorial at difficulty 1 (a penny: 1¢, 5¢, 10¢) that lints", () => {
    expect(threeJars.progression).toEqual({ roundLength: 8, maxLevel: 16, stepUpAfter: 3, stepDownAtAttempts: 3 });
    expect(threeJars.exercises).toEqual([threeJarsTutorial]);
    expect(threeJarsTutorial.tutorial).toBe(true);
    expect(threeJarsTutorial.difficulty).toBe(1);
    expect(lintExercise(threeJarsTutorial)).toEqual([]);
    expect(formOf(threeJarsTutorial)).toBe("value");
    expect(coinOf(threeJarsTutorial)).toBe(1);
    expect(ch(threeJarsTutorial).correct).toBe("v1");
  });

  it("the level table: one new idea per level (content review M2), every slot 7 is the Goal Chart, level 0 is penny, nickel and penny goals only", () => {
    expect(TJ_LEVELS).toHaveLength(17);
    for (let l = 0; l <= TJ_MAX_LEVEL; l++) expect(candidatesAt(l, 7)).toEqual(["goal"]);
    expect(formsOfLevel(0).sort()).toEqual(["goal", "value"]);
    expect(INTRO).toEqual({ value: 0, goal: 0, most: 1, same: 2, buy: 3, sort: 5, halves: 6, plan: 7, match: 8, mixed: 11, enough: 12, more: 13 });
    // each level brings exactly one new thing: a new form, or one of these (quarter 8, dimes in jars 9, 10¢ a week 4,
    // $1 a week 10, unequal plans 14, head start 15, two savers 16)
    const extra: Record<number, string> = { 4: "dimes a week", 9: "dime jars", 10: "dollars a week", 14: "unequal plans", 15: "head start", 16: "two savers" };
    for (let l = 1; l <= TJ_MAX_LEVEL; l++) {
      const newForms = formsOfLevel(l).filter((f) => INTRO[f] === l);
      expect(newForms.length + (extra[l] ? 1 : 0), `level ${l}: ${newForms.join(",")} ${extra[l] ?? ""}`).toBe(1);
    }
    for (const ex of all.filter((e) => levelOf(e) === 0)) {
      if (formOf(ex) === "value") expect([1, 5]).toContain(coinOf(ex));
      if (formOf(ex) === "goal") { expect(goalKindOf(ex)).toBe("coins"); expect(ex.params!.num).toBe(1); }
    }
    for (const ex of all) {
      const lv = levelOf(ex);
      const j = jarOfEx(ex);
      if (lv < QUARTER_LEVEL) {
        expect(j[25], ex.id).toBe(0);
        if (formOf(ex) === "value" || formOf(ex) === "most") expect(JSON.stringify(ex.answer), ex.id).not.toMatch(/c25|v25/);
        expect(formOf(ex)).not.toBe("match");
      }
      if (lv < MIXED_LEVEL) { expect(formOf(ex)).not.toBe("mixed"); expect(kinds(j).length, ex.id).toBeLessThanOrEqual(1); }
      if (lv < DIME_JAR_LEVEL) expect(j[10], ex.id).toBe(0);
      if (formOf(ex) === "halves" || formOf(ex) === "plan") if (lv < DIME_JAR_LEVEL) expect(splitOf(ex).coin).not.toBe(10);
      if (formOf(ex) === "goal" && goalKindOf(ex) === "coins") expect(coinOf(ex), ex.id).toBe(1);
      if (formOf(ex) === "most") expect(isLeast(ex)).toBe(false);
    }
  });

  it(`every generated exercise (10 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 5–8, difficulty = level + 1, an unlocked form, a variety key`, () => {
    for (const ex of all) {
      expect(lintExercise(ex), ex.id).toEqual([]);
      expect(getSkill(ex.skillId), ex.skillId).toBeDefined();
      expect([...ex.ages]).toEqual([5, 8]);
      expect(ex.difficulty).toBe(levelOf(ex) + 1);
      expect(candidatesAt(levelOf(ex), Number(/n(\d+)$/.exec(ex.id)![1]))).toContain(formOf(ex));
      expect(ex.variety).toBe(varietyOf(formOf(ex), levelOf(ex)));
      expect(ex.a11yDescription.length).toBeGreaterThan(20);
      expect(GAME_OF[formOf(ex)]).toBeDefined();
    }
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; the round plan is the same for every band", () => {
    for (const seed of [1, 99, 123456]) for (const level of [0, 4, 9]) expect(buildRound(threeJars, { level, seed })).toEqual(buildRound(threeJars, { level, seed }));
    const a = generateThreeJars(5, createRng(7), 3, { seed: 11, round: 42 });
    const b = generateThreeJars(5, createRng(7), 3, { seed: 11, round: 42 });
    expect(a).toEqual(b);
    expect(roundPlan(42)).toBe(roundPlan(42));
    expect(generateThreeJars(99, createRng(1), 0).id).toContain("-l16n0");
  });

  it("a played round (every pattern) never repeats a form more than four times and always ends with the Goal Chart", () => {
    for (let level = 0; level <= TJ_MAX_LEVEL; level++) for (const seed of SIM_SEEDS.slice(0, 30)) for (const [name, pat] of PATTERNS) {
      const { items } = playRound(level, seed, pat);
      const forms = items.map(formOf);
      expect(items.at(-1)!.closer, `L${level} s${seed} ${name}`).toBe(true);
      expect(forms.at(-1)).toBe("goal");
      expect(items.slice(0, -1).some((e) => e.closer)).toBe(false);
      const counts = new Map<Form, number>();
      for (const f of forms) counts.set(f, (counts.get(f) ?? 0) + 1);
      expect(Math.max(...counts.values()), `L${level} s${seed} ${name}: ${forms.join(",")}`).toBeLessThanOrEqual(4);
    }
  }, 60_000);

  it("no repeats in a round: never the same item, jar, toy, trip, split or goal twice (every pattern)", () => {
    const problems: string[] = [];
    for (let level = 0; level <= TJ_MAX_LEVEL; level++) for (const seed of SIM_SEEDS) for (const [name, pat] of PATTERNS) {
      const { items } = playRound(level, seed, pat);
      const tag = `L${level} s${seed} ${name}`;
      const dup = (what: string, keys: string[]) => { if (new Set(keys).size !== keys.length) problems.push(`${tag}: ${what}`); };
      // Coin Detective value and most draw from 2–4 coins: the same coin may come back (in other positions), never the same card order
      dup("items", items.map((e) => JSON.stringify([e.answer, e.params])));
      dup("jars", items.filter((e) => ["same", "mixed", "buy", "enough", "more"].includes(formOf(e))).map((e) => JSON.stringify(jarOfEx(e))));
      dup("toys", items.flatMap((e) => (formOf(e) === "buy" ? ch(e).options.map((o) => toyOfOption(o).toy) : formOf(e) === "enough" || formOf(e) === "more" ? [TOY_IDS[e.params!.toy!]!] : [])));
      dup("trips", items.filter((e) => formOf(e) === "sort").map(tripOf));
      dup("splits", items.filter((e) => formOf(e) === "halves" || formOf(e) === "plan").map((e) => JSON.stringify(e.params)));
      dup("goals", items.filter((e) => formOf(e) === "goal").map((e) => JSON.stringify({ ...e.params, coin: 0 })));
    }
    expect(problems.slice(0, 20)).toEqual([]);
  }, 180_000);

  it("pools are big enough: 27 one-kind jars, ≥ 30 mixed jars per band, 18 toys, 6 trips, ≥ 12 splits per jar form, goals per band", () => {
    expect(ONE_KIND).toHaveLength(27);
    expect(MIXED.filter((j) => j[25] === 0).length).toBeGreaterThanOrEqual(30);
    expect(MIXED.filter((j) => j[25] > 0).length).toBeGreaterThanOrEqual(30);
    expect(TOY_IDS).toHaveLength(18);
    expect(TRIP_IDS).toHaveLength(6);
    expect(HALF_SETUPS.length * 2).toBeGreaterThanOrEqual(12);
    expect(PLAN_SETUPS.length * 3).toBeGreaterThanOrEqual(12);
    expect(START_GOALS.length).toBeGreaterThanOrEqual(15);
    expect(RACES.length).toBeGreaterThanOrEqual(15);
    for (const id of TOY_IDS) expect(id).not.toBe("kite");
  });

  it("stepUpAfter 3: a first-try round explains each form the first time it appears, and still climbs to level + 3", () => {
    for (let level = 0; level <= TJ_MAX_LEVEL; level++) for (const seed of [1, 2, 3]) {
      const { items, round } = playRound(level, seed, () => 1);
      for (const [k, ex] of items.entries()) {
        const first = !items.slice(0, k).some((e) => innerGameKey(e) === innerGameKey(ex));
        expect(shouldExplain(ex, items.slice(0, k + 1).map((e) => e.id), round.exercises, k, innerGameKey)).toBe(k === 0 || first);
      }
      expect(Math.max(...items.map((e) => e.difficulty))).toBe(Math.min(TJ_MAX_LEVEL + 1, level + 3));
    }
  });
});

describe("Three Jars: the solver proves exactly one right answer for every item", () => {
  it("every pick-one has 3 options (distinct, positive amounts), and the right one lands in every position", () => {
    const pos = new Map<Form, Set<number>>();
    for (const ex of all) {
      const a = ex.answer;
      if (a.kind === "choice") {
        expect(a.options.length, ex.id).toBe(3);
        expect(new Set(a.options.map((o) => o.id)).size).toBe(3);
        const s = pos.get(formOf(ex)) ?? new Set();
        s.add(a.options.findIndex((o) => o.id === a.correct));
        pos.set(formOf(ex), s);
      }
      if (a.kind === "number" && a.choices) {
        expect(a.choices.length, ex.id).toBe(3);
        expect(new Set(a.choices).size, ex.id).toBe(3);
        for (const c of a.choices) expect(c > 0 && c <= 100, `${ex.id} ${c}`).toBe(true);
        const s = pos.get(formOf(ex)) ?? new Set();
        s.add(a.choices.indexOf(a.value));
        pos.set(formOf(ex), s);
      }
    }
    for (const [f, s] of pos) expect(s.size, f).toBe(3);
  });

  it("Coin Detective · value: the card is the coin's value; 1¢, 5¢, 10¢ before level 8; 5¢ is always offered with the dime", () => {
    for (const ex of byForm("value")) {
      const a = ch(ex);
      expect(valueOfId(a.correct)).toBe(coinOf(ex));
      const vals = a.options.map((o) => valueOfId(o.id));
      expect(vals.filter((v) => v === coinOf(ex))).toHaveLength(1);
      if (levelOf(ex) < QUARTER_LEVEL) expect([...vals].sort((x, y) => x - y)).toEqual([1, 5, 10]);
      if (coinOf(ex) === 10) expect(vals).toContain(5);
      for (const v of vals) expect(COINS).toContain(v);
      expect(valueCoins(levelOf(ex))).toContain(coinOf(ex));
    }
    expect(new Set(byForm("value").map(coinOf))).toEqual(new Set([1, 5, 10, 25]));
  });

  it("Coin Detective · most: three different coins and one right; the dime is right with a bigger coin worth less; the quarter only from level 14, with a dime", () => {
    for (const ex of byForm("most")) {
      const a = ch(ex);
      const cs = a.options.map((o) => coinOfId(o.id));
      expect(new Set(cs).size).toBe(3);
      const right = coinOfId(a.correct);
      expect(right).toBe(Math.max(...cs));
      if (right === 10) expect(cs.some((c) => c < 10 && COIN[c].mm > COIN[10].mm)).toBe(true);
      if (right === 25) { expect(levelOf(ex)).toBeGreaterThanOrEqual(UNEQUAL_LEVEL); expect(cs).toContain(10); }
    }
  });

  it("Coin Detective · match: four coins, five value cards, and the spare 50¢ card matches no coin", () => {
    for (const ex of byForm("match")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(a.items).toHaveLength(4);
      expect(a.targets.map((t) => valueOfId(t.id))).toEqual([1, 5, 10, 25, SPARE]);
      for (const it of a.items) expect(valueOfId(a.pairs[it.id]!)).toBe(coinOfId(it.id));
      expect(Object.values(a.pairs)).not.toContain(`v${SPARE}`);
    }
  });

  it("Count the Jar: the answer is the sum in cents; each distractor is a diagnosed mistake (coins, one step, a slip)", () => {
    for (const ex of [...byForm("same"), ...byForm("mixed")]) {
      const j = jarOfEx(ex);
      const a = num(ex);
      expect(a.value).toBe(value(j));
      expect(value(j)).toBe(coinList(j).reduce((s, c) => s + c, 0));
      expect(runningTotals(j).at(-1)).toBe(value(j));
      if (formOf(ex) === "same") { expect(kinds(j)).toHaveLength(1); expect(count(j)).toBeGreaterThanOrEqual(2); expect(count(j)).toBeLessThanOrEqual(10); }
      else { expect(kinds(j).length).toBeGreaterThanOrEqual(2); expect(value(j)).toBeLessThanOrEqual(levelOf(ex) >= 9 ? 100 : 99); }
      for (const c of choices(ex)) if (c !== a.value) expect(countMiss(j, c).kind, `${ex.id} ${c}`).not.toBe("other");
      if (formOf(ex) === "same" && j[1] === 0) expect(choices(ex)).toContain(count(j));
    }
    // the "every coin by the biggest step" distractor appears in mixed items
    expect(byForm("mixed").some((ex) => choices(ex).some((c) => countMiss(jarOfEx(ex), c).kind === "oneStep"))).toBe(true);
  });

  it("Toy Fair · buy: exactly one tag ≤ the jar, the others above it and different; ≥ 1/3 of tags are exactly the jar; 5¢ steps without pennies", () => {
    let exact = 0;
    for (const ex of byForm("buy")) {
      const T = value(jarOfEx(ex));
      const opts = ch(ex).options;
      const prices = opts.map((o) => toyOfOption(o).price);
      expect(prices.filter((p) => p <= T), ex.id).toHaveLength(1);
      expect(new Set(prices).size).toBe(3);
      expect(toyOfOption(opts.find((o) => o.id === ch(ex).correct)).price).toBeLessThanOrEqual(T);
      if (prices.includes(T)) exact++;
      if (jarOfEx(ex)[1] === 0) for (const p of prices) expect(p % 5, ex.id).toBe(0);
      for (const p of prices) expect(p >= 1 && p <= 100).toBe(true);
      expect(T, ex.id).toBeGreaterThanOrEqual(5);
      expect(new Set(opts.map((o) => toyOfOption(o).toy)).size).toBe(3);
    }
    expect(exact / byForm("buy").length).toBeGreaterThanOrEqual(1 / 3 - 0.02);
  });

  it("Toy Fair · enough and how much more: the outcome is the comparison; outcomes balanced; more = price − jar (1–20¢), with the price and the jar as distractors", () => {
    const tally = { some: 0, exact: 0, short: 0 };
    for (const ex of byForm("enough")) {
      const T = value(jarOfEx(ex));
      const p = ex.params!.price!;
      expect(p).toBeGreaterThan(0);
      const o = outcomeOf(T, p);
      expect(ch(ex).correct).toBe(o);
      tally[o]++;
    }
    const n = byForm("enough").length;
    for (const k of Object.keys(tally) as (keyof typeof tally)[]) expect(tally[k] / n, k).toBeGreaterThan(0.25);
    for (const ex of byForm("more")) {
      const T = value(jarOfEx(ex));
      const p = ex.params!.price!;
      const a = num(ex);
      expect(a.value).toBe(p - T);
      expect(a.value >= 1 && a.value <= 20).toBe(true);
      expect([...choices(ex)].sort((x, y) => x - y)).toEqual([a.value, p, T].sort((x, y) => x - y));
    }
  });

  it("Camping Trip: 2 needs and 2 fun extras from one trip's row; never an excluded thing; every thing has one bin", () => {
    for (const ex of byForm("sort")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      const trip = tripOf(ex);
      expect(a.items).toHaveLength(4);
      expect(Object.values(a.pairs).filter((b) => b === "need")).toHaveLength(2);
      for (const it of a.items) {
        expect(binOf(trip, it.id as never)).toBe(a.pairs[it.id]);
        expect(TRIPS[trip].excluded).not.toContain(it.id);
        expect(THINGS[it.id as never]).toBeDefined();
      }
    }
    // no thing is a need on one trip and offered as a fun extra on the same trip
    for (const t of TRIP_IDS) for (const x of TRIPS[t].needs) expect(TRIPS[t].extras).not.toContain(x);
  });

  it("Split the Jars: T is a whole number of parts of whole coins; the asked jar's cents are its part; 1 : 1 : 1 from level 7 (Share asked), unequal from 14; the equal split is never right in 2:1:1 or 3:1:1", () => {
    let save = 0;
    let unequal = 0;
    let shareEqual = 0;
    for (const ex of [...byForm("halves"), ...byForm("plan")]) {
      const s = splitOf(ex);
      const parts = s.plan.save + s.plan.spend + s.plan.share;
      expect(s.n % parts).toBe(0);
      expect(s.n).toBeLessThanOrEqual(10);
      expect(split(s.plan, s.coin, s.n)).toEqual(s.parts);
      expect(num(ex).value).toBe(s.parts[s.ask]);
      expect(s.parts.save + s.parts.spend + s.parts.share).toBe(s.n * s.coin);
      expect(validateAnswer(ex.answer, s.parts[s.ask]).correct).toBe(true);
      if (formOf(ex) === "halves") { expect(s.plan).toEqual({ save: 1, spend: 1, share: 0 }); expect(s.n % 2).toBe(0); expect(s.ask).not.toBe("share"); continue; }
      expect(s.plan.share).toBe(1);
      const equal = s.plan.save === 1;
      expect(equal, ex.id).toBe(levelOf(ex) < UNEQUAL_LEVEL);
      if (equal && s.ask === "share") shareEqual++;
      if (!equal) {
        unequal++;
        if (s.ask === "save") save++;
        expect(s.n % 3 !== 0 || (s.n / 3) * s.coin !== s.parts[s.ask]).toBe(true);
      }
    }
    expect(save / unequal).toBeGreaterThanOrEqual(0.4);
    expect(shareEqual).toBeGreaterThan(0);
    expect(PLAN_SETUPS.some((p) => p.plan === EQUAL_PLAN)).toBe(true);
  });

  it("Goal Chart: whole weeks (2–10) from the rate, goal and head start; head-start items offer G ÷ R; two-saver races have one result", () => {
    const outcomes = new Set<string>();
    for (const ex of byForm("goal")) {
      const gk = goalKindOf(ex);
      if (gk === "race") {
        const a = saverOf(ex, "a");
        const b = saverOf(ex, "b");
        expect(a.goal).toBe(b.goal);
        expect(ch(ex).correct).toBe(race(a, b));
        outcomes.add(race(a, b));
        for (const s of [a, b]) expect(Number.isInteger(weeksTo(s)) && weeksTo(s) >= 2 && weeksTo(s) <= 8).toBe(true);
        continue;
      }
      const s = saverOf(ex);
      const w = weeksTo(s);
      expect(Number.isInteger(w), ex.id).toBe(true);
      expect(w >= 2 && w <= 10, ex.id).toBe(true);
      expect(num(ex).value).toBe(w);
      if (gk === "start") expect(choices(ex)).toContain(s.goal / s.rate);
      else expect([...choices(ex)].sort((x, y) => x - y)).toEqual([w - 1, w, w + 1]);
      const lv = levelOf(ex);
      expect(gk).toBe(lv <= 3 ? "coins" : lv <= 9 ? "dimes" : lv <= 14 ? "dollars" : gk);
      if (gk === "dimes") expect(s.goal).toBeLessThanOrEqual(60);
    }
    expect(outcomes).toEqual(new Set(["bobbo", "rumble", "same"]));
  });

  it("H2: every chart draws one coin, dime or $1 note per unit, true for every week; both race charts share one scale; no race is decided by one saver having both the bigger head start and the bigger weekly amount", () => {
    for (const r of RACES) {
      expect((r.a.start - r.b.start) * (r.a.rate - r.b.rate)).toBeLessThan(0);
      const weeks = Math.min(10, Math.max(weeksTo(r.a), weeksTo(r.b)) + 1);
      const top = raceTop(r.a, r.b, weeks);
      expect(top).toBeGreaterThanOrEqual(Math.max(savedAfter(r.a, weeks), savedAfter(r.b, weeks)));
      for (const s of [r.a, r.b]) for (let w = 0; w <= weeks; w++) {
        const n = unitsFor(savedAfter(s, w), chartUnit(s.rate));
        expect(Number.isInteger(n), `${JSON.stringify(s)} w${w}`).toBe(true);
        expect(n * 100).toBe(savedAfter(s, w));
      }
    }
    for (const ex of byForm("goal")) {
      const gk = goalKindOf(ex);
      if (gk === "race") continue;
      const s = saverOf(ex);
      const unit = gk === "coins" ? 1 : chartUnit(s.rate);
      for (let w = 0; w <= chartWeeks(weeksTo(s)); w++) {
        const n = unitsFor(savedAfter(s, w), unit);
        expect(Number.isInteger(n)).toBe(true);
        if (gk === "dollars" || gk === "start") expect(n * 100).toBe(savedAfter(s, w));
        if (gk === "dimes") expect(n * 10).toBe(savedAfter(s, w));
      }
    }
  });

  it("money helpers: ¢ under $1, $x.yy from $1; words; the counting voice covers 1–100", () => {
    expect(fmt(7)).toBe("7¢");
    expect(fmt(100)).toBe("$1.00");
    expect(fmt(350)).toBe("$3.50");
    expect(words(1)).toBe("1 cent");
    expect(words(45)).toBe("45 cents");
    expect(words(300)).toBe("3 dollars");
    for (let c = 1; c <= 100; c++) {
      const l = centsLine(c)!;
      expect(VOICE_LINES[l.line], `${c}`).toBeDefined();
      for (const [k, v] of Object.entries(l.vars)) expect(lines[l.line]!.vary![k]).toContain(v);
    }
  });

  it("house coins keep the real relative sizes: dime < penny < nickel < quarter; the dime at 64 px makes the others ≈ 68, 76, 87", () => {
    expect(coinPx(10)).toBe(64);
    expect(coinPx(1)).toBe(68);
    expect(coinPx(5)).toBe(76);
    expect(coinPx(25)).toBe(87);
    expect(COIN[1].metal).toBe("copper");
    for (const c of [5, 10, 25] as Coin[]) expect(COIN[c].metal).toBe("silver");
    expect([COIN[1].edge, COIN[5].edge, COIN[10].edge, COIN[25].edge]).toEqual(["smooth", "smooth", "ridged", "ridged"]);
    expect(new Set(COINS.map((c) => COIN[c].emblem))).toEqual(new Set(["acorn", "shell", "star", "sun"]));
  });
});

describe("Three Jars: hints, praise and words", () => {
  it("diagnosis: each wrong answer gets a line about that mistake, and the line exists", () => {
    const seen = new Set<string>();
    for (const ex of all) for (const v of wrongValues(ex)) {
      const line = hintFor({ exercise: ex, lastAnswer: v });
      expect(VOICE_LINES[line], `${ex.id}: ${line}`).toBeDefined();
      seen.add(line);
    }
    // the misconceptions of J2.5 are all reachable
    for (const id of ["tj.hint.size", "tj.hint.coins", "tj.hint.mixed", "tj.hint.afford", "tj.hint.compare", "tj.hint.short", "tj.hint.price", "tj.hint.jar", "tj.hint.fun", "tj.hint.need", "tj.hint.weeks", "tj.hint.start", "tj.hint.is.1.silver", "tj.hint.is.5.copper", "tj.hint.is.10.copper", "tj.hint.is.5.ridged", "tj.hint.is.10.smooth", "tj.hint.skip.5", "tj.hint.skip.10"]) expect(seen.has(id), id).toBe(true);
    // a nickel picked as "worth the most" over a dime is the size trap
    expect(hintFor({ exercise: find("value", (e) => coinOf(e) === 10), lastAnswer: "v5" })).toBe("tj.hint.is.5.ridged");
    expect(hintFor({ exercise: find("most", (e) => !isLeast(e) && ch(e).correct === "c10"), lastAnswer: "c5" })).toBe("tj.hint.size");
    // counting the coins instead of their value
    const nick = find("same", (e) => jarOfEx(e)[5] > 0);
    expect(hintFor({ exercise: nick, lastAnswer: count(jarOfEx(nick)) })).toBe("tj.hint.coins");
    // the whole price, or the jar, as "how much more"
    const more = find("more");
    expect(hintFor({ exercise: more, lastAnswer: more.params!.price! })).toBe("tj.hint.price");
    expect(hintFor({ exercise: more, lastAnswer: value(jarOfEx(more)) })).toBe("tj.hint.jar");
  });

  it("H3: all the coins in the asked jar gets that jar's own line (Save, Spend or Share)", () => {
    for (const jar of ["save", "spend", "share"] as const) {
      const ex = find("plan", (e) => splitOf(e).ask === jar) ?? find("halves", (e) => splitOf(e).ask === jar);
      expect(ex, jar).toBeDefined();
      const s = splitOf(ex);
      const line = hintFor({ exercise: ex, lastAnswer: s.n * s.coin });
      expect(line).toBe(`tj.hint.all.${jar}`);
      expect(VOICE_LINES[line], line).toBeDefined();
    }
    expect(text("tj.hint.all.spend")).not.toMatch(/never spending/);
    expect(text("tj.hint.all.save")).toMatch(/never spending/);
  });

  it("H4: a coin named as another coin's value: the cue is the one feature that differs between the two coins, and no line points at a lone coin's size alone", () => {
    for (const shown of COINS) for (const said of COINS) {
      if (shown === said) continue;
      const cue = cueFor(shown, said);
      const differs = { copper: COIN[shown].metal !== COIN[said].metal, silver: COIN[shown].metal !== COIN[said].metal, ridged: COIN[shown].edge !== COIN[said].edge, smooth: COIN[shown].edge !== COIN[said].edge, star: COIN[shown].emblem !== COIN[said].emblem, sun: COIN[shown].emblem !== COIN[said].emblem }[cue];
      expect(differs, `${shown} said ${said}: ${cue}`).toBe(true);
      // the cue describes the coin SHOWN ("This coin is copper / has ridges / has a star")
      if (cue === "copper" || cue === "silver") expect(COIN[shown].metal).toBe(cue);
      if (cue === "ridged" || cue === "smooth") expect(COIN[shown].edge).toBe(cue);
      if (cue === "star" || cue === "sun") expect(COIN[shown].emblem).toBe(cue);
      const line = valueLine(shown, said);
      expect(VOICE_LINES[line], line).toBeDefined();
      expect(text(line)).toMatch(/This coin/);
    }
    // the review's example: a penny named as 5¢ is about colour, never the (shared) smooth edge
    expect(valueLine(1, 5)).toBe("tj.hint.is.5.copper");
    for (const id of Object.keys(lines).filter((k) => k.startsWith("tj.hint.is."))) expect(text(id), id).not.toMatch(/Look at this coin's size/);
  });

  it("L3: two-saver misses are diagnosed (head start, weekly amount, the same week)", () => {
    const tie = find("goal", (e) => goalKindOf(e) === "race" && ch(e).correct === "same");
    expect(raceMiss(tie, "bobbo")).toBe("race.same");
    const win = find("goal", (e) => goalKindOf(e) === "race" && ch(e).correct !== "same");
    const loser = ch(win).correct === "bobbo" ? "rumble" : "bobbo";
    expect(["race.start", "race.rate"]).toContain(raceMiss(win, loser));
    expect(raceMiss(win, "same")).toBe("race");
  });

  it("L8: the 'every coin by one step' count is diagnosed as that, even when it equals value + one dime (1 dime + 2 nickels: 30)", () => {
    const j = { 1: 0, 5: 2, 10: 1, 25: 0 } as const;
    expect(value(j)).toBe(20);
    expect(countMiss(j, 30)).toEqual({ kind: "oneStep" });
    expect(countMiss(j, 3)).toEqual({ kind: "coins" });
    expect(countMiss(j, 15)).toEqual({ kind: "slip", coin: 5 });
  });

  it("Split the Jars diagnosis: all of it (never spending), one part for Save (equal split), Save's part for Spend (which jar), else too few / too many", () => {
    const plan = find("plan", (e) => splitOf(e).ask === "save" && splitOf(e).plan.save > 1);
    const s = splitOf(plan);
    expect(splitMiss(plan, s.n * s.coin)).toBe("all.save");
    expect(splitMiss(plan, s.parts.save / s.plan.save)).toBe("equal");
    const sp = find("plan", (e) => splitOf(e).ask === "spend" && splitOf(e).plan.save > 1);
    expect(splitMiss(sp, splitOf(sp).parts.save)).toBe("which.save");
    const half = find("halves");
    const h = splitOf(half);
    expect(hintFor({ exercise: half, lastAnswer: h.parts[h.ask] - h.coin })).toBe("tj.hint.half.few");
    expect(hintFor({ exercise: half, lastAnswer: h.parts[h.ask] + h.coin })).toBe("tj.hint.half.many");
    expect(hintFor({ exercise: half, lastAnswer: h.n * h.coin })).toBe(`tj.hint.all.${h.ask}`);
  });

  it("match and sort: the first misplaced coin names its card's value; a fun extra in Need and a need in Fun get their own lines; the state line counts the right ones", () => {
    const m = find("match");
    const a = mt(m);
    const dime = "c10";
    const wrong = { ...a.pairs, [dime]: "v5", c5: "v10" };
    expect(firstWrongMatch(m, wrong)).toEqual({ coin: a.items.find((i) => i.id === dime || i.id === "c5")!.id === dime ? 10 : 5, card: a.items.find((i) => i.id === dime || i.id === "c5")!.id === dime ? 5 : 10 });
    expect(hintFor({ exercise: m, lastAnswer: wrong })).toMatch(/^tj\.hint\.is\.(5\.ridged|10\.smooth)$/);
    expect(hintFor({ exercise: m, lastAnswer: { ...a.pairs, c25: "v50" } })).toBe("tj.hint.is.50");
    const s = find("sort");
    const sa = mt(s);
    const fun = sa.items.find((i) => sa.pairs[i.id] === "fun")!.id;
    const need = sa.items.find((i) => sa.pairs[i.id] === "need")!.id;
    expect(hintFor({ exercise: s, lastAnswer: { ...sa.pairs, [fun]: "need" } })).toBe("tj.hint.fun");
    expect(hintFor({ exercise: s, lastAnswer: { ...sa.pairs, [need]: "fun" } })).toBe("tj.hint.need");
    expect(rightCount(s, { ...sa.pairs, [need]: "fun" })).toBe(3);
  });

  it("no hint says 'wrong', shames a want, or fits the answer it is about; fun extras are always called fine", () => {
    for (const [id, l] of Object.entries(lines)) {
      expect(l.text.toLowerCase(), id).not.toMatch(/\bwrong\b|\bbad\b|silly|waste|greedy|naughty|poor\b/);
    }
    expect(text("tj.hint.fun")).toMatch(/fine/);
    expect(text("tj.help.need")).toMatch(/great/);
  });

  it("first miss → hintStage 1 with a diagnosed line; second miss → modelled answer; the model is submittable (every form)", () => {
    for (const f of FORMS) {
      const ex = find(f);
      expect(ex, f).toBeDefined();
      const wrong = wrongValues(ex);
      let s = initExercise(ex);
      s = submit(s, wrong[0]!);
      expect(s.hintStage, f).toBe(1);
      expect(VOICE_LINES[hintFor({ exercise: ex, lastAnswer: wrong[0]! })], f).toBeDefined();
      s = submit(s, wrong[1] ?? wrong[0]!);
      expect(s.hintStage, f).toBe(2);
      expect(s.model, f).not.toBeNull();
      s = submit(s, s.model!);
      expect(s.phase, f).toBe("solved");
      expect(alongStepsFor(ex), f).toBeGreaterThan(0);
      expect(VOICE_LINES[modelTapFor(ex)], `${f}: ${modelTapFor(ex)}`).toBeDefined();
    }
  });

  it("each form is explained the first time it appears, by the character whose idea it is (Puff coins, Budge buying and needs, Rumble jars and goals)", () => {
    for (const ex of all) if (formOf(ex) !== "goal") expect(explainFor(ex)).toBe(formOf(ex) === "value" && ex.difficulty === 1 ? "tj.help.value.start" : EXPLAIN[formOf(ex)]);
    // the tutorial level names only the penny and the nickel (M2)
    expect(text("tj.help.value.start")).not.toMatch(/dime|quarter/);
    for (const id of new Set(all.map(explainFor))) {
      expect(lines[id], id).toBeDefined();
      expect(lines[id]!.speaker, id).toBe(whoSays(id));
    }
    for (const id of Object.keys(lines).filter((k) => k.startsWith("tj.hint.") && k !== "tj.hint.show" && k !== "tj.hint.sort.right")) expect(lines[id]!.speaker, id).toBe(whoSays(id));
    expect(whoSays("tj.help.size")).toBe("puff");
    expect(whoSays("tj.hint.afford")).toBe("budge");
    expect(whoSays("tj.hint.never")).toBe("rumble");
    // explanations never give an item's answer away
    expect(text("tj.help.afford")).not.toMatch(/\d/);
  });

  it("praise names the process (the coin, the step, the plan), never ability or speed; after a miss it praises using the hint", () => {
    for (const ex of all.slice(0, 800)) {
      expect(praiseFor(ex, { attempts: 2 })).toEqual(["tj.praise.again"]);
      for (const id of praiseFor(ex, { attempts: 1 })) expect(VOICE_LINES[id], id).toBeDefined();
    }
    expect(praiseFor(find("same", (e) => jarOfEx(e)[5] > 0))).toEqual(["tj.praise.skip.5"]);
    expect(praiseFor(find("mixed"))).toEqual(["tj.praise.worthmost"]);
    for (const [id, l] of Object.entries(lines)) if (id.startsWith("tj.praise")) expect(l.text.toLowerCase(), id).not.toMatch(/smart|genius|clever|brilliant|fast|quick|so good/);
    expect(text("tj.praise.again")).toMatch(/hint/i);
  });

  it("every line the world can say exists, its variables are pre-rendered, the prompt pill says what the voice says, lines are short and have known speakers", () => {
    const ids = new Set<string>(["tj.ready", "tj.back", "tj.idle", "tj.check", "tj.hint.show", "tj.praise.again", "tj.cent", "tj.cents", "tj.dollar", "tj.say.week1", "tj.say.weeks", "tj.hint.sort.right"]);
    for (const ex of [threeJarsTutorial, ...all]) {
      const vars = { ...ex.prompt?.vars, kind: ex.objectKind };
      ids.add(ex.prompt!.line);
      expect(VOICE_LINES[ex.prompt!.line], ex.prompt!.line).toBeDefined();
      for (const [k, vals] of Object.entries(VOICE_LINES[ex.prompt!.line]!.vary ?? {})) expect(vals, `${ex.id} ${k}`).toContain((vars as Record<string, unknown>)[k]);
      expect(renderLine(ex.prompt!.line, vars), ex.id).toBe(ex.prompt!.text);
      ids.add(explainFor(ex));
      ids.add(modelTapFor(ex));
      for (const p of praiseFor(ex)) ids.add(p);
      const idle = idleFor(ex);
      if (idle) ids.add(idle);
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) if (o.say) { ids.add(o.say); expect(VOICE_LINES[o.say], o.say).toBeDefined(); }
      for (const c of choices(ex)) { const l = centsLine(c); if (formOf(ex) !== "goal") expect(l, `${ex.id} ${c}`).not.toBeNull(); }
      if (formOf(ex) === "goal") for (const w of choices(ex)) expect(w === 1 || (lines["tj.say.weeks"]!.vary!.w as number[]).includes(w), `${ex.id} ${w}`).toBe(true);
    }
    for (const id of ids) expect(VOICE_LINES[id], id).toBeDefined();
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("tj."), id).toBe(true);
      expect(ids.has(id) || /^tj\.(hint|story|say|model)\./.test(id), `${id} is never said`).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(19);
      if (l.speaker) expect(["budge", "rumble", "puff", "bobbo"], id).toContain(l.speaker);
      expect(l.text, id).not.toMatch(/[✓✗]/);
    }
    for (const t of TRIP_IDS) expect(lines[`tj.prompt.trip.${t}`], t).toBeDefined();
    for (const id of TOY_IDS) expect(lines[`tj.say.toy.${id}`], id).toBeDefined();
    for (const id of Object.keys(THINGS)) expect(lines[`tj.say.thing.${id}`], id).toBeDefined();
  });

  it("M5: the outro says 'followed the plan for every jar' only after a round that split coins", () => {
    expect(outroLine(["value", "goal"])).toBe("tj.story.outro2b");
    expect(outroLine(["halves", "goal"])).toBe("tj.story.outro2");
    expect(VOICE_LINES["tj.story.outro2b"]).toBeDefined();
  });

  it("M4, M8: every need passes 'could the trip work without it?' (arguable things excluded) and the words are US English", () => {
    expect(TRIPS.picnic.needs).not.toContain("blanket");
    expect(TRIPS.hike.needs).not.toContain("map");
    expect(TRIPS.school.needs).not.toContain("lunchbox");
    for (const t of TRIP_IDS) expect(TRIPS[t].needs.length).toBeGreaterThanOrEqual(2);
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(/spade|pocket money|market stall|Biggest coins|biggest coins first/i);
  });

  it("game numbers are labelled as game numbers, the coins are said to be our own drawings, and no real money is involved", () => {
    const d = getWorld("three-jars")!.parentDescription;
    expect(d).toMatch(/Game numbers/);
    expect(d).toMatch(/our own pictures/);
    expect(d).toMatch(/No real money/);
  });

  it("layout helper: grids never go below 64 px on the short side", () => {
    for (const [n, w, h, asp] of [[3, 600, 80, 2.1], [3, 300, 500, 2.4], [4, 120, 70, 1], [10, 300, 160, 1]] as const) {
      const g = fitGrid(n, w, h, asp);
      expect(Math.min(g.cw, g.ch), `${n} ${w}×${h}`).toBeGreaterThanOrEqual(64);
    }
  });

  it("Hear it again re-reads the cards still in play: all before a miss, not the greyed-out one, only the glowing one with the model", () => {
    const items = [{ id: "a", line: "tj.a" }, { id: "b", line: "tj.b" }, { line: "tj.c" }];
    expect(stillInPlay(items, [], null).map((l) => l.line)).toEqual(["tj.a", "tj.b", "tj.c"]);
    expect(stillInPlay(items, ["b"], null).map((l) => l.line)).toEqual(["tj.a", "tj.c"]);
    expect(stillInPlay(items, ["b"], "a").map((l) => l.line)).toEqual(["tj.a", "tj.c"]);
  });

  it("the new-form variety key paces each level (the level's new forms share 'new')", () => {
    for (let l = 0; l <= TJ_MAX_LEVEL; l++) for (const f of formsOfLevel(l)) expect(varietyOf(f, l)).toBe(INTRO[f] === l ? NEW_VARIETY : f);
    expect(SKILL.goal).toBe("money.save.goal");
  });
});
