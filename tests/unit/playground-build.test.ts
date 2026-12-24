import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine, voiceKey } from "../../src/audio/voiceLines";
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
import { lintExercise } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { playgroundBuild, playgroundTutorial } from "../../src/games/playground-build/definition";
import {
  BAND, BALANCES, DOWN_CRATES, DOWN_EQUAL, DOWN_RIDERS, FORMS, GAME_OF, INTRO, L7_MACHINE, L7_PLAN, LIFTS, NEW_VARIETY, PG_LEVELS, WEAK_PROJECTS, candidatesAt, formsOfLevel, isHard, partsOf, PG_MAX_LEVEL, PIVOTS, PIVOT_BRICKS, RAMPS, SAME, SKILL,
  SLIDES, TUTORIAL_PROBLEM, balanceKey, balanceOf, balanceTip, boardPlanOf, downLoads, downOf, finaleOf, formOf, generatePlaygroundBuild, liftMargin, liftOf,
  parseFixOpt, parseKey, parsePlan, passes, problemOf, projectOf, rulesOf, testKindsOf, varietyOf, type Form,
} from "../../src/games/playground-build/generator";
import {
  EXPLAIN, alongStepsFor, diagnoseFix, diagnosePick, diagnoseRule, diagnoseTest, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor,
} from "../../src/games/playground-build/logic";
import {
  BRICK_W, FIXES, PLANK_PROJECTS, PROBLEMS, PROBLEM_IDS, PROJECTS, RIDER_W, SLIDE_SETS, broken, clash, handsFor, pivotMargin, pushFor, ruleLine, ruleOf, ruleText, slideTime, tip,
  type Kind, type ProblemId,
} from "../../src/games/playground-build/model";
import { rowGrid } from "../../src/games/playground-build/Cards";
import { fitGrid, stillInPlay } from "../../src/games/playground-build/shared";
import voice from "../../src/games/playground-build/voice.json";

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= PG_MAX_LEVEL; level++) all.push(...generateBand(playgroundBuild, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const find = (f: Form, pick: (e: Exercise) => boolean = () => true) => byForm(f).find(pick)!;
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const choiceOf = (ex: Exercise) => { if (ex.answer.kind !== "choice") throw new Error(`${ex.id}: choice`); return ex.answer; };
const optArt = (ex: Exercise, id: string) => (ex.answer.kind === "choice" || ex.answer.kind === "set" ? ex.answer.options : []).find((o) => o.id === id)?.art;
const lines = voice.lines as Record<string, { text: string; vary?: Record<string, (string | number)[]>; speaker?: string }>;
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;

/** Play a round the way the runner does (R2/R3 step-ups and step-downs, R5 picker, R5a closer). */
function playRound(level: number, seed: number, attempts: (k: number) => number) {
  const round = buildRound(playgroundBuild, { level, seed });
  let p = initialProgression(playgroundBuild.progression, level + 1);
  const items: Exercise[] = [];
  for (let k = 0; k < BAND; k++) {
    const ex = selectNextExercise(round, p, playgroundBuild.progression)!;
    items.push(ex);
    const a = attempts(k);
    p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: a, firstTry: a === 1, hintsShown: 0 }, playgroundBuild.progression);
  }
  return { items, round };
}
const PATTERNS: [string, (k: number) => number][] = [["first-try", () => 1], ["second-try", () => 2], ["struggling", () => 3], ["mixed", (k) => [1, 1, 2, 1, 3, 1, 1, 2][k]!], ["late", (k) => (k < 4 ? 1 : 3)]];
const SIM_SEEDS = Array.from({ length: 80 }, (_, i) => i * 31 + 1);

describe("Playground Build: registry, skills and day one", () => {
  it("is registered in the engineering library, ages 5–8, host Brix (helper Rumble, cameos Puff and Bobbo), with its skills and the pg prefix", () => {
    const w = getWorld("playground-build")!;
    expect(w.subject).toBe("engr");
    expect([...w.ages]).toEqual([5, 8]);
    expect(w.characters).toEqual(["brix", "rumble", "puff", "bobbo"]);
    expect(w.maxLevel).toBe(PG_MAX_LEVEL);
    expect([...w.skills].sort()).toEqual([...playgroundBuild.skillIds].sort());
    for (const s of playgroundBuild.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["playground-build"]).toBe("pg");
    for (const ex of all.slice(0, 200)) expect(ex.id.startsWith("pg-")).toBe(true);
    expect(checkRegistry(registry)).toEqual([]);
  });

  it("J4: the world declares compare, lever, ramp-pulley and wheel; criteria and iterate (library-engr) are widened and their prerequisites cut", async () => {
    const pack = (await import("../../src/content/packs/playground-build/index")).default;
    const own = ["engr.design.compare", "engr.machine.lever", "engr.machine.ramp-pulley", "engr.machine.wheel"];
    for (const id of own) {
      const s = pack.skills!.find((x) => x.id === id)!;
      expect([...s.ages], id).toEqual([5, 8]);
    }
    expect(getSkill("engr.design.compare")!.prerequisites).toEqual(["engr.design.criteria"]);
    expect(getSkill("engr.machine.wheel")!.prerequisites).toEqual(["engr.machine.roll-slide"]);
    expect(getSkill("engr.machine.lever")!.prerequisites).toEqual([]);
    expect([...getSkill("engr.design.criteria")!.ages]).toEqual([5, 10]);
    expect(getSkill("engr.design.criteria")!.prerequisites).toEqual([]);
    expect([...getSkill("engr.design.iterate")!.ages]).toEqual([5, 12]);
    expect(getSkill("engr.design.iterate")!.prerequisites).toEqual(["engr.design.criteria"]);
    expect([...registry.libraries.find((l) => l.id === "engr")!.ages]).toEqual([3, 14]);
    // the outside prerequisite ends at 6, so the 6–8 band assumes it by age (J4)
    expect(getSkill("engr.machine.roll-slide")!.ages[1]).toBeLessThanOrEqual(6);
    // every skill the world lists is really practised by some item
    const used = new Set(all.map((e) => e.skillId));
    for (const s of playgroundBuild.skillIds) expect(used.has(s), s).toBe(true);
  });

  it("day one: a new 6–8 child can open the world (roll-slide ends at 6, so it is assumed); a 3–5 child needs roll-slide first (Block Builders)", () => {
    const plan = (band: [number, number], skills: PlanInput["log"]["skills"] = {}): string[] =>
      dayWorlds({ day: "2026-12-18", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: { ...emptyDailyLog(), skills } }).open;
    expect(plan([6, 8])).toContain("playground-build");
    expect(plan([3, 5])).not.toContain("playground-build");
    // after Block Builders on the trail: roll-slide practised enough to unlock
    expect(plan([3, 5], { "engr.machine.roll-slide": { q: UNLOCK_COUNT, lq: 0, b: 0, fails: 0 } })).toContain("playground-build");
  });

  it("Budget Bridge still works with the changed skills: its own items still credit criteria and iterate", async () => {
    const { budgetBridge } = await import("../../src/games/budget-bridge/definition");
    expect(budgetBridge.skillIds).toContain("engr.design.criteria");
    expect(budgetBridge.skillIds).toContain("engr.design.iterate");
    for (const s of budgetBridge.skillIds) for (const q of getSkill(s)!.prerequisites) expect(getSkill(q), q).toBeDefined();
  });
});

describe("Playground Build: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (what's the problem? the wagon at the step) that lints", () => {
    expect(PG_LEVELS).toHaveLength(8);
    expect(playgroundBuild.progression).toEqual({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3, stepDownAtAttempts: 3 });
    expect(playgroundBuild.exercises.filter((e) => e.tutorial)).toEqual([playgroundTutorial]);
    expect(playgroundTutorial.difficulty).toBe(1);
    expect(lintExercise(playgroundTutorial)).toEqual([]);
    expect(formOf(playgroundTutorial)).toBe("problem");
    expect(problemOf(playgroundTutorial)).toBe(TUTORIAL_PROBLEM);
  });

  it("the level table is the one the world doc describes (docs = code)", () => {
    const show = (x: Form | readonly Form[]) => (typeof x === "string" ? x : `[${x.join("|")}]`);
    expect(PG_LEVELS.map((l) => l.forms.map(show).join(" "))).toEqual([
      "problem fixn problem fixn problem fixn problem",
      "down problem fixn down problem down down",
      "rules down problem rules down down rules",
      "pick ramp rules problem pick ramp down",
      "lift pulley pick ramp problem rules lift",
      "test wheels pivot problem pick pulley lift",
      "weak slide rulesSet problem pivot ramp wheels",
      "balance ropes down test problem [lift|pivot|ramp|pulley|slide|wheels] [rulesSet|pick]",
    ]);
    expect(PG_LEVELS.map((l) => [l.trap, l.rules4, l.other, l.tests].join(","))).toEqual([
      "false,false,false,2", "false,false,false,2", "false,false,false,2", "false,false,false,2",
      "true,false,false,2", "true,false,false,2", "true,true,false,2", "true,true,true,3",
    ]);
    expect([0, 1, 2, 7].map(finaleOf)).toEqual(["fixn", "fixn", "fix", "fix"]);
    // ≤ 3 new forms per level; every form is used
    for (let l = 1; l <= PG_MAX_LEVEL; l++) {
      const fresh = new Set(formsOfLevel(l).filter((f) => !Array.from({ length: l }, (_, k) => formsOfLevel(k)).some((fs) => fs.includes(f))));
      // M7: new forms plus new modifiers ≤ 3 (level 4: the fancy trap; level 6: 4-rule lists come with rulesSet;
      // level 7: balance, two ropes, and "the other way round" — reversed and equal answers, as one idea)
      const modifiers = l === 4 ? 1 : 0;
      expect(fresh.size + modifiers, `level ${l}`).toBeLessThanOrEqual(3);
      for (const f of fresh) expect(INTRO[f]).toBe(l);
    }
    for (const f of FORMS) expect(INTRO[f], f).toBeGreaterThanOrEqual(0);
    // level 0 is gentle: one inner game (plus the simple Test Day), never a rule or a seesaw
    expect(new Set(formsOfLevel(0).map((f) => GAME_OF[f]))).toEqual(new Set(["wish-list", "test-day"]));
    // H5: a problem item at every level from the mastery level (3) up, so engr.design.problem can be mastered here
    for (let l = 3; l <= PG_MAX_LEVEL; l++) expect(formsOfLevel(l), `level ${l}`).toContain("problem");
    // L2: every machine idea is still met at level 7 (the turn-taking slot)
    expect([...L7_MACHINE].sort()).toEqual(["lift", "pivot", "pulley", "ramp", "slide", "wheels"]);
    expect([...L7_PLAN].sort()).toEqual(["pick", "rulesSet"]);
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 5–8, difficulty = level + 1, an unlocked form, a variety key`, () => {
    const problems: string[] = [];
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!playgroundBuild.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 5 || ex.ages[1] !== 8) problems.push(`${ex.id}: ages`);
      const f = formOf(ex);
      const finale = indexOf(ex) === BAND - 1;
      if (finale !== !!ex.closer) problems.push(`${ex.id}: closer placement`);
      if (finale ? f !== finaleOf(levelOf(ex)) : !candidatesAt(levelOf(ex), indexOf(ex)).includes(f)) problems.push(`${ex.id}: form not in its slot`);
      if (ex.variety !== varietyOf(f, levelOf(ex)) || ex.variety !== (f !== "fix" && INTRO[f] === levelOf(ex) ? NEW_VARIETY : f)) problems.push(`${ex.id}: variety`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= PG_MAX_LEVEL; level++) for (const ex of buildRound(playgroundBuild, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= PG_MAX_LEVEL; level++) {
      expect(buildRound(playgroundBuild, { level, seed: 9 })).toEqual(buildRound(playgroundBuild, { level, seed: 9 }));
      expect(buildRound(playgroundBuild, { level, seed: 9 }).exercises).not.toEqual(buildRound(playgroundBuild, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) expect(generatePlaygroundBuild(level, createRng(42), i)).toEqual(generatePlaygroundBuild(level, createRng(42), i));
    }
    expect(generatePlaygroundBuild(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generatePlaygroundBuild(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("a played round (first-try, second-try, struggling, mixed) never repeats a form more than four times and always ends with Test Day", () => {
    for (let level = 0; level <= PG_MAX_LEVEL; level++) for (const seed of SIM_SEEDS.slice(0, 30)) for (const [name, pat] of PATTERNS) {
      const { items } = playRound(level, seed, pat);
      const forms = items.map(formOf);
      const last = items.at(-1)!;
      expect(last.closer, `L${level} s${seed} ${name}`).toBe(true);
      expect(forms.at(-1)).toBe(finaleOf(last.difficulty - 1));
      expect(items.slice(0, -1).some((e) => e.closer)).toBe(false);
      const counts = new Map<Form, number>();
      for (const f of forms) counts.set(f, (counts.get(f) ?? 0) + 1);
      expect(Math.max(...counts.values()), `L${level} s${seed} ${name}: ${forms.join(",")}`).toBeLessThanOrEqual(4);
    }
  }, 60_000);

  it("no repeats in a round: never the same item, scene, seesaw setup, ramp set, slide set or pulley picture twice (every pattern)", () => {
    for (let level = 0; level <= PG_MAX_LEVEL; level++) for (const seed of SIM_SEEDS) for (const [name, pat] of PATTERNS) {
      const { items } = playRound(level, seed, pat);
      const tag = `L${level} s${seed} ${name}`;
      const keys = items.map((e) => JSON.stringify([e.answer, e.params]));
      expect(new Set(keys).size, `${tag}: identical items`).toBe(keys.length);
      const scenes = items.filter((e) => formOf(e) === "problem" || formOf(e) === "fixn").map(problemOf);
      expect(new Set(scenes).size, `${tag}: scenes ${scenes}`).toBe(scenes.length);
      for (const f of ["down", "lift", "pivot", "balance", "ramp", "slide", "pulley", "wheels"] as Form[]) {
        const setups = items.filter((e) => formOf(e) === f).map((e) => JSON.stringify({ ...e.params, q: 0 }));
        expect(new Set(setups).size, `${tag}: ${f}`).toBe(setups.length);
      }
    }
  }, 120_000);

  it("pools are big enough: 19 scenes, 19 fixes, 6 projects × 4 rules, ≥ 60 distinct plans, ≥ 18 'down' setups, 18 ramp and slide sets", () => {
    expect(PROBLEM_IDS).toHaveLength(19);
    expect(Object.keys(FIXES)).toHaveLength(19);
    for (const p of PROBLEM_IDS) expect(FIXES[PROBLEMS[p].fix].problem).toBe(p);
    for (const pj of Object.values(PROJECTS)) expect(pj.rules).toHaveLength(4);
    const plans = new Set<string>();
    for (const ex of all) {
      if (formOf(ex) === "pick") for (const o of choiceOf(ex).options) plans.add(o.art!);
      if (["rules", "rulesSet", "weak", "fix"].includes(formOf(ex))) plans.add(JSON.stringify([projectOf(ex), boardPlanOf(ex)]));
    }
    expect(plans.size).toBeGreaterThanOrEqual(60);
    expect(DOWN_RIDERS.length + DOWN_CRATES.length).toBeGreaterThanOrEqual(18);
    expect(DOWN_CRATES.length).toBe(18);
    expect(RAMPS.length).toBe(18);
    expect(SLIDES.length).toBe(18);
  });

  it("the tutorial's scene never comes back in a level-0 round", () => {
    for (const seed of SIM_SEEDS) for (const [, pat] of PATTERNS) {
      const { items } = playRound(0, seed, pat);
      expect(items[0]!.tutorial).toBe(true);
      expect(items.slice(1).filter((e) => (formOf(e) === "problem" || formOf(e) === "fixn") && problemOf(e) === TUTORIAL_PROBLEM)).toEqual([]);
    }
  });

  it("stepUpAfter 3: a first-try round explains each form the first time it appears, and still climbs to level + 3", () => {
    for (let level = 0; level <= PG_MAX_LEVEL; level++) for (const seed of [1, 2, 3]) {
      const { items, round } = playRound(level, seed, () => 1);
      for (const [k, ex] of items.entries()) {
        const firstOfForm = !items.slice(0, k).some((e) => formOf(e) === formOf(ex));
        expect(shouldExplain(ex, items.slice(0, k + 1).map((e) => e.id), round.exercises, k, innerGameKey)).toBe(k === 0 || firstOfForm);
      }
      expect(Math.max(...items.map((e) => e.difficulty))).toBe(Math.min(PG_MAX_LEVEL + 1, level + 3));
    }
  });
});

describe("Playground Build: the solver proves exactly one right answer for every item", () => {
  it("every pick-one has at least 3 options, and the right one lands in every position", () => {
    const pos = new Map<Form, Set<number>>();
    for (const ex of all) if (ex.answer.kind === "choice") {
      const a = ex.answer;
      expect(a.options.length, ex.id).toBeGreaterThanOrEqual(3);
      if (!["lift", "pivot", "balance", "down", "test"].includes(formOf(ex))) {
        if (!pos.has(formOf(ex))) pos.set(formOf(ex), new Set());
        pos.get(formOf(ex))!.add(a.options.findIndex((o) => o.id === a.correct));
      }
    }
    for (const [f, s] of pos) expect(s.size, f).toBe(3);
  });

  it("Wish List · problem: the right card is the scene's problem; the others never clash with it or each other (never drawn, never also right)", () => {
    for (const ex of [playgroundTutorial, ...byForm("problem")]) {
      const p = problemOf(ex);
      const a = choiceOf(ex);
      const shown = a.options.map((o) => parseKey(o.art)[1] as ProblemId);
      expect(shown[a.options.findIndex((o) => o.id === a.correct)]).toBe(p);
      const others = shown.filter((q) => q !== p);
      expect(others).toHaveLength(2);
      for (const q of others) expect(clash(q, p), `${ex.id} ${q}`).toBe(false);
      expect(clash(others[0]!, others[1]!)).toBe(false);
    }
  });

  it("Test Day · named fix: only the named problem's fix solves it; the other fixes belong to problems that don't clash with it", () => {
    for (const ex of byForm("fixn")) {
      const p = problemOf(ex);
      const a = choiceOf(ex);
      const fixes = a.options.map((o) => parseKey(o.art)[1] as keyof typeof FIXES);
      expect(fixes[a.options.findIndex((o) => o.id === a.correct)]).toBe(PROBLEMS[p].fix);
      for (const f of fixes) if (f !== PROBLEMS[p].fix) expect(clash(FIXES[f].problem, p)).toBe(false);
    }
  });

  it("Wish List · rules: the plan breaks exactly one listed rule (levels 2–5), or 1–2 of 4 and never all (levels 6–7); counts are drawn", () => {
    for (const ex of byForm("rules")) {
      const b = broken(projectOf(ex), boardPlanOf(ex), rulesOf(ex));
      expect(rulesOf(ex)).toHaveLength(3);
      expect(b, ex.id).toHaveLength(1);
      expect(parseKey(optArt(ex, choiceOf(ex).correct))[2]).toBe(b[0]);
    }
    for (const ex of byForm("rulesSet")) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const b = broken(projectOf(ex), boardPlanOf(ex), rulesOf(ex));
      expect(rulesOf(ex)).toHaveLength(4);
      expect(b.length, ex.id).toBeGreaterThanOrEqual(1);
      expect(b.length, ex.id).toBeLessThanOrEqual(2);
      expect(ex.answer.correct.map((id) => parseKey(optArt(ex, id))[2]).sort()).toEqual([...b].sort());
    }
  });

  it("Plan Picker · pick: exactly one plan follows every rule; the others break one rule each, different rules; from level 5 the plank-breaker is the fancy plan", () => {
    for (const ex of byForm("pick")) {
      const pj = projectOf(ex);
      const rules = rulesOf(ex);
      const a = choiceOf(ex);
      const res = a.options.map((o) => broken(pj, parsePlan(o.art).a, rules));
      expect(res.filter((r) => r.length === 0), ex.id).toHaveLength(1);
      expect(res[a.options.findIndex((o) => o.id === a.correct)]).toEqual([]);
      const wrong = res.filter((r) => r.length);
      for (const r of wrong) expect(r, ex.id).toHaveLength(1);
      expect(wrong[0]![0]).not.toBe(wrong[1]![0]);
      if (levelOf(ex) >= 4) {
        expect(rules.map((r) => r.kind)).toContain("planks");
        const fancy = a.options.find((o) => parsePlan(o.art).a.fancy === 1)!;
        expect(broken(pj, parsePlan(fancy.art).a, rules)).toEqual(["planks"]);
        // the fancy plan is the biggest: the most seats or swings, the most planks
        for (const o of a.options) expect(parsePlan(fancy.art).a.planks!).toBeGreaterThanOrEqual(parsePlan(o.art).a.planks!);
      } else for (const o of a.options) expect(parsePlan(o.art).a.fancy).toBe(0);
    }
  });

  it("Plan Picker · test and weak point: the marks decide; one build passed every test, the other failed exactly one (or the rows match); one ✗ among three", () => {
    let same = 0;
    for (const ex of byForm("test")) {
      const pj = projectOf(ex);
      const kinds = testKindsOf(ex);
      const n = ex.params!.n!;
      expect(kinds.length).toBe(levelOf(ex) >= 7 ? 3 : 2);
      const a = choiceOf(ex);
      const marks = (id: string) => kinds.map((k) => passes(pj, parsePlan(optArt(ex, id)).a, k, n));
      const A = marks("a"), B = marks("b");
      if (a.correct === SAME) {
        same++;
        expect(levelOf(ex)).toBe(7);
        expect(A).toEqual(B);
      } else {
        const good = a.correct === "a" ? A : B, bad = a.correct === "a" ? B : A;
        expect(good.every(Boolean), ex.id).toBe(true);
        expect(bad.filter((x) => !x), ex.id).toHaveLength(1);
      }
      expect(parsePlan(optArt(ex, "a")).a.paint).not.toBe(parsePlan(optArt(ex, "b")).a.paint);
    }
    expect(same).toBeGreaterThan(0);
    // M5: weak point options are the build's parts; the right one is the part the failed test checks
    for (const ex of byForm("weak")) {
      const pj = projectOf(ex);
      expect(WEAK_PROJECTS).toContain(pj);
      const a = choiceOf(ex);
      const kinds = testKindsOf(ex);
      const parts = a.options.map((o) => parseKey(o.art)[2] as Kind);
      expect(new Set(parts.map((k) => ruleOf(pj, k).part)).size, ex.id).toBe(3);
      expect([...parts].sort()).toEqual([...kinds].sort());
      const failed = kinds.filter((k) => !passes(pj, boardPlanOf(ex), k, ex.params!.n!));
      expect(failed, ex.id).toHaveLength(1);
      expect(parseKey(optArt(ex, a.correct))[2]).toBe(failed[0]);
      for (const o of a.options) expect(o.text).toBe(ruleOf(pj, parseKey(o.art)[2] as Kind).part);
    }
    for (const pj of WEAK_PROJECTS) expect(partsOf(pj).length).toBeGreaterThanOrEqual(3);
  });

  it("Seesaw: the torque solver (weight × distance) gives one right answer, margin ≥ 1 game unit; the pivot answer holds for any plank weight 0–1", () => {
    for (const ex of byForm("down")) {
      const t = tip(downLoads(downOf(ex)));
      expect(choiceOf(ex).correct).toBe(t.side);
      if (t.side !== "level") expect(t.margin).toBeGreaterThanOrEqual(1);
      else expect(levelOf(ex)).toBe(7);
      if (levelOf(ex) <= 2) expect(downOf(ex).who).toBe("riders");
    }
    expect(byForm("down").some((e) => choiceOf(e).correct === "level")).toBe(true);
    for (const s of DOWN_EQUAL) expect(tip(downLoads(s)).side).toBe("level");
    // H4: only the big 3-brick crate at seat 1 (drawn bigger than a rider); the answer follows from distance alone
    expect(LIFTS.every((l) => l.bricks === 3 && l.crateSeat === 1)).toBe(true);
    for (const l of LIFTS) {
      const lifts = [1, 2, 3].filter((s) => liftMargin(l, s) > 0);
      expect(lifts).toEqual([3]);
      for (const s of [1, 2, 3]) expect(Math.abs(liftMargin(l, s))).toBeGreaterThanOrEqual(1);
    }
    for (const ex of byForm("lift")) {
      expect(choiceOf(ex).correct).toBe(isHard(ex) ? "s1" : `s${[1, 2, 3].find((s) => liftMargin(liftOf(ex), s) > 0)}`);
      if (isHard(ex)) expect(levelOf(ex)).toBe(7);
      expect(ex.prompt!.text).toMatch(isHard(ex) ? /hardest/ : /most easily/);
    }
    const C = PIVOT_BRICKS * BRICK_W;
    for (const x of [1, 2, 3]) {
      const at = (P: number) => RIDER_W * (6 - x) + P * (3 - x) - C * x;
      for (const P of [0, 0.25, 0.5, 0.75, 1]) expect(Math.sign(at(P))).toBe(x === 1 ? 1 : -1);
      expect(Math.abs(pivotMargin(RIDER_W, C, x))).toBeGreaterThanOrEqual(1);
    }
    for (const ex of byForm("pivot")) {
      expect(choiceOf(ex).correct).toBe(isHard(ex) ? "x3" : "x1");
      if (isHard(ex)) expect(levelOf(ex)).toBe(7);
    }
    // M6: the answers change: each of lift and pivot has its right answer in two places
    expect(new Set(byForm("lift").map((e) => choiceOf(e).correct)).size).toBe(2);
    expect(new Set(byForm("pivot").map((e) => choiceOf(e).correct)).size).toBe(2);
    expect(PIVOTS).toHaveLength(4);
    for (const b of BALANCES) expect([1, 2, 3].filter((s) => balanceTip(b, s).side === "level")).toHaveLength(1);
    for (const ex of byForm("balance")) expect(balanceTip(balanceOf(ex), Number(choiceOf(ex).correct.slice(1))).side).toBe("level");
  });

  it("Machine Yard: the longest ramp needs the smallest push (8, 6, 4 → 4, 3, 2 hands); the steepest slide is first with or without friction", () => {
    expect([3, 4, 6].map(pushFor)).toEqual([8, 6, 4]);
    expect([3, 4, 6].map(handsFor)).toEqual([4, 3, 2]);
    for (const ex of byForm("ramp")) {
      const a = choiceOf(ex);
      const lens = a.options.map((o) => Number(parseKey(o.art)[1]));
      expect(new Set(lens).size).toBe(3);
      const right = Number(parseKey(optArt(ex, a.correct))[1]);
      expect(right).toBe(ex.params!.q ? Math.min(...lens) : Math.max(...lens));
      if (ex.params!.q) expect(levelOf(ex)).toBeGreaterThanOrEqual(6);
    }
    for (const set of SLIDE_SETS) {
      const s = [...set].sort((a, b) => a - b);
      expect(s[1]! - s[0]!).toBeGreaterThanOrEqual(10);
      expect(s[2]! - s[1]!).toBeGreaterThanOrEqual(10);
      for (const mu of [0, 0.2, 0.35]) expect(slideTime(s[2]!, mu)).toBeLessThan(slideTime(s[1]!, mu));
      for (const mu of [0, 0.2, 0.35]) expect(slideTime(s[1]!, mu)).toBeLessThan(slideTime(s[0]!, mu));
    }
    for (const ex of byForm("slide")) {
      const a = choiceOf(ex);
      const angles = a.options.map((o) => Number(parseKey(o.art)[1]));
      expect(Number(parseKey(optArt(ex, a.correct))[1])).toBe(ex.params!.q ? Math.min(...angles) : Math.max(...angles));
      if (ex.params!.q) expect(levelOf(ex)).toBe(7);
    }
    for (const ex of byForm("pulley")) expect(choiceOf(ex).correct).toBe(ex.params!.q ? "up" : "pull");
    for (const ex of byForm("pulley")) if (ex.params!.q) expect(levelOf(ex)).toBe(7);
    for (const ex of byForm("ropes")) expect(choiceOf(ex).correct).toBe("two");
    for (const ex of byForm("wheels")) {
      expect(choiceOf(ex).correct).toBe("round");
      expect(ex.params!.rl).toBe(levelOf(ex) >= 7 ? 1 : 0);
    }
  });

  it("Test Day (levels 2–7): exactly one fix passes every rule; 'start over' always breaks only the plank limit; the other change leaves the ✗", () => {
    for (const ex of byForm("fix")) {
      const pj = projectOf(ex);
      expect(PLANK_PROJECTS).toContain(pj);
      const rules = rulesOf(ex);
      expect(rules.length).toBe(levelOf(ex) >= 6 ? 4 : 3);
      expect(rules.map((r) => r.kind)).toContain("planks");
      const fail = broken(pj, boardPlanOf(ex), rules);
      expect(fail, ex.id).toHaveLength(1);
      expect(fail[0]).not.toBe("planks");
      const a = choiceOf(ex);
      for (const o of a.options) {
        const f = parseFixOpt(o.art);
        const b = broken(pj, f.a, rules);
        if (f.type === "fix") { expect(b, ex.id).toEqual([]); expect(o.id).toBe(a.correct); }
        if (f.type === "restart") expect(b, ex.id).toEqual(["planks"]);
        if (f.type === "other") { expect(b, ex.id).toEqual(fail); expect(f.kind).not.toBe(fail[0]); }
      }
    }
  });
});

describe("Playground Build: hints, praise and words", () => {
  it("diagnosis: each wrong answer gets a line about that mistake, and the line is true for what the child picked", () => {
    const seen = new Set<string>();
    for (const ex of [playgroundTutorial, ...all]) {
      const a = ex.answer;
      const wrongs = a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id as AnswerValue) : a.kind === "set" ? [a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id).slice(0, 1), a.correct.slice(0, 1)].filter((x) => x.length && !(x.length === a.correct.length && x.every((y) => a.correct.includes(y)))) : [];
      for (const w of wrongs) {
        const h = hintFor({ exercise: ex, lastAnswer: w });
        seen.add(h);
        expect(VOICE_LINES[h], `${ex.id}: ${h}`).toBeDefined();
        const f = formOf(ex);
        if (f === "problem") expect(h).toBe(`pg.hint.card.${problemOf(ex)}`);
        if (f === "rules" || f === "rulesSet") {
          const d = diagnoseRule(ex, w);
          // a "this rule is met" hint only for a rule the plan really follows
          if (d !== "missed") expect(broken(projectOf(ex), boardPlanOf(ex), rulesOf(ex))).not.toContain(d);
        }
        if (f === "pick") {
          const d = diagnosePick(ex, w as string);
          expect(broken(projectOf(ex), parsePlan(optArt(ex, w as string)).a, rulesOf(ex))).toContain(d.kind);
          if (d.fancy) expect(h).toBe("pg.hint.fancy");
        }
        if (f === "test") expect(diagnoseTest(ex, w as string)).toBe(choiceOf(ex).correct === SAME ? "alike" : w === SAME ? "same" : "test");
        if (f === "fix") expect(h).toBe(`pg.hint.${diagnoseFix(ex, w as string)}`);
        if (f === "balance" && h === "pg.hint.balance.far") expect(balanceKey(balanceOf(ex))).toBe("2at1"); // "twice as heavy, half as far" is only said where it is true
      }
    }
    const declared = Object.keys(lines).filter((k) => k.startsWith("pg.hint.") && k !== "pg.hint.show" && k !== "pg.hint.yourTurn");
    for (const k of declared) expect(seen.has(k), `${k} is never used`).toBe(true);
  });

  it("first miss → hintStage 1 with a diagnosed line; second miss → modelled answer; the model is submittable (every form)", () => {
    for (const f of FORMS) {
      const ex = find(f);
      expect(ex, f).toBeDefined();
      let s = initExercise(ex);
      const a = ex.answer;
      const wrong: AnswerValue[] = a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id).slice(0, 2)
        : a.kind === "set" ? [a.options.filter((o) => !a.correct.includes(o.id)).slice(0, 1).map((o) => o.id), a.options.filter((o) => !a.correct.includes(o.id)).slice(1, 2).map((o) => o.id)] : [];
      s = submit(s, wrong[0]!);
      expect(s.attempts, f).toBe(1);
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

  it("each form is explained the first time it appears in a round, by Rumble; no explanation gives an answer away", () => {
    for (const ex of all) expect(explainFor(ex)).toBe(EXPLAIN[formOf(ex)]);
    for (const id of new Set(Object.values(EXPLAIN))) expect(lines[id]?.speaker, id).toBe("rumble");
    expect(text("pg.help.slide")).not.toMatch(/steepest|quick/);
    expect(text("pg.help.ropes")).not.toMatch(/less|half|smaller/);
  });

  it("praise names the process (the scene, the fix, the seat, the rule), never ability or speed; after a miss it praises using the hint", () => {
    for (const ex of all.slice(0, 600)) {
      expect(praiseFor(ex, { attempts: 2 })).toEqual(["pg.praise.again"]);
      const p = praiseFor(ex, { attempts: 1 });
      expect(p).not.toContain("pg.praise.again");
      for (const id of p) expect(VOICE_LINES[id], id).toBeDefined();
    }
    expect(praiseFor(find("problem"))).toEqual([`pg.praise.problem.${problemOf(find("problem"))}`]);
    for (const [id, l] of Object.entries(lines)) if (id.startsWith("pg.praise")) expect(l.text.toLowerCase(), id).not.toMatch(/smart|genius|clever|brilliant|fast|quick learner|so good/);
    expect(text("pg.praise.again")).toMatch(/hint/i);
  });

  it("every line the world can say exists, its variables are pre-rendered, the prompt pill says what the voice says, lines are short and have known speakers", () => {
    const ids = new Set<string>(["pg.ready", "pg.back", "pg.retry", "pg.idle", "pg.check", "pg.hint.show", "pg.hint.yourTurn", "pg.praise.again"]);
    for (const ex of [playgroundTutorial, ...all]) {
      const vars = { ...ex.prompt?.vars, kind: ex.objectKind };
      ids.add(ex.prompt!.line);
      expect(VOICE_LINES[ex.prompt!.line], ex.prompt!.line).toBeDefined();
      for (const [k, vals] of Object.entries(VOICE_LINES[ex.prompt!.line]!.vary ?? {})) expect(vals, `${ex.id} ${k}`).toContain((vars as Record<string, unknown>)[k]);
      expect(renderLine(ex.prompt!.line, vars), ex.id).toBe(ex.prompt!.text);
      ids.add(explainFor(ex));
      ids.add(modelTapFor(ex));
      for (const p of praiseFor(ex)) { ids.add(p); expect(voiceKey(p, { ...ex.params })).toBeTruthy(); }
      const idle = idleFor(ex);
      if (idle) ids.add(idle);
      const a = ex.answer;
      for (const o of a.kind === "choice" || a.kind === "set" ? a.options : []) {
        if (!o.say) continue;
        ids.add(o.say);
        expect(VOICE_LINES[o.say], o.say).toBeDefined();
        // rule cards read their number: it must be one of the pre-rendered variants
        if (o.say.startsWith("pg.rule.")) {
          const [, pj, kind, p] = parseKey(o.art);
          const rl = ruleLine(pj as never, { kind: kind as Kind, p: Number(p) });
          for (const [k, v] of Object.entries(rl.vars)) expect(VOICE_LINES[o.say]!.vary![k], o.say).toContain(v);
          expect(renderLine(o.say, rl.vars)).toBe(`${ruleText(pj as never, { kind: kind as Kind, p: Number(p) })}.`);
        }
      }
    }
    for (const id of ids) expect(VOICE_LINES[id], id).toBeDefined();
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("pg."), id).toBe(true);
      expect(ids.has(id) || /^pg\.(hint|story|rule|say|model)\./.test(id), `${id} is never said`).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(18);
      if (l.speaker) expect(["brix", "rumble"], id).toContain(l.speaker);
      expect(l.text, id).not.toMatch(/[✓✗]/); // spoken text says "check" and "cross", never the glyphs
    }
    // every rule of every project has its line, and each pick/rule hint exists
    for (const [pj, P] of Object.entries(PROJECTS)) for (const r of P.rules) {
      expect(lines[`pg.rule.${pj}.${r.kind}`], `${pj}.${r.kind}`).toBeDefined();
      expect(lines[`pg.hint.rule.${pj}.${r.kind}`], `${pj}.${r.kind}`).toBeDefined();
      expect(lines[`pg.hint.pick.${pj}.${r.kind}`], `${pj}.${r.kind}`).toBeDefined();
      expect(ruleOf(pj as never, r.kind)).toBe(r);
    }
    for (const p of PROBLEM_IDS) for (const k of [`pg.say.card.${p}`, `pg.hint.card.${p}`, `pg.praise.problem.${p}`, ...(p === TUTORIAL_PROBLEM ? [] : [`pg.hint.fixn.${p}`, `pg.prompt.fixn.${p}`, `pg.prompt.testday.${p}`])]) expect(lines[k], k).toBeDefined();
  });

  it("game numbers are labelled as game numbers in the parent description, and the world says so for real playgrounds", () => {
    expect(getWorld("playground-build")!.parentDescription).toMatch(/game numbers/);
    expect(getWorld("playground-build")!.parentDescription).toMatch(/real measurements/);
  });

  it("layout helper: grids never go below 64 px on the short side", () => {
    for (const [n, w, h, asp] of [[3, 600, 80, 2.1], [3, 300, 500, 2.4], [3, 680, 150, 1.25], [4, 120, 70, 2.4], [3, 594, 77, 1.55]] as const) {
      const g = fitGrid(n, w, h, asp);
      expect(Math.min(g.cw, g.ch), `${n} ${w}×${h}`).toBeGreaterThanOrEqual(64);
    }
  });
});

describe("Playground Build: Hear it again re-reads the cards still in play (pre-readers, QA M4)", () => {
  const items = [{ id: "a", line: "pg.a" }, { id: "b", line: "pg.b" }, { id: "c", line: "pg.c" }, { line: "pg.list" }];
  it("before a miss: every card (and the lines that belong to no card)", () => {
    expect(stillInPlay(items, [], null).map((l) => l.line)).toEqual(["pg.a", "pg.b", "pg.c", "pg.list"]);
  });
  it("after a miss: the greyed-out card is left out", () => {
    expect(stillInPlay(items, ["b"], null).map((l) => l.line)).toEqual(["pg.a", "pg.c", "pg.list"]);
  });
  it("with the worked model: only the glowing card (one, or the set picked for the child)", () => {
    expect(stillInPlay(items, ["a", "b"], "c").map((l) => l.line)).toEqual(["pg.c", "pg.list"]);
    expect(stillInPlay(items, [], ["a", "c"]).map((l) => l.line)).toEqual(["pg.a", "pg.c", "pg.list"]);
  });
});

describe("Playground Build: one-row cards grow taller on a phone (Test Day options, QA H1)", () => {
  it("width-bound: the cards keep their width and take the free height, down to minAspect", () => {
    const plain = rowGrid(3, 290, 150, 0.85, 10, 240);
    const tall = rowGrid(3, 290, 150, 0.85, 10, 240, 64, 0.6);
    expect(tall.cw).toBe(plain.cw);
    expect(tall.ch).toBeGreaterThan(plain.ch);
    expect(tall.ch).toBeLessThanOrEqual(150);
    expect(tall.cw / tall.ch).toBeGreaterThanOrEqual(0.6 - 0.01);
  });
  it("height-bound (a wide screen): nothing changes but the cap, and never over the zone or maxH", () => {
    for (const [w, h] of [[900, 200], [600, 300], [1200, 500]] as const) {
      const g = rowGrid(3, w, h, 0.85, 10, 240, 64, 0.6);
      expect(g.ch).toBeLessThanOrEqual(Math.min(h, 240));
      expect(3 * g.cw + 20).toBeLessThanOrEqual(w);
      expect(Math.min(g.cw, g.ch)).toBeGreaterThanOrEqual(64);
    }
  });
});
