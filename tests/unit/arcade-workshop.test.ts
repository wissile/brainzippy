import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { getLibrary, getSkill, getWorld } from "../../src/content";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { arcadeWorkshop, awTutorial } from "../../src/games/arcade-workshop/definition";
import { AW_MAX_LEVEL, BAND, FIX_OPTIONS, IDEAS, LEVELS, MODE_SKILL, OBJECTIVE, generateArcadeWorkshop, ideaOf, sorterSet } from "../../src/games/arcade-workshop/generator";
import {
  HINT_KEYS, countKindOf, diagnose, examplesOf, explainFor, explainKey, hintFor, ideasOfItem, labelsOf, methodFor, modelSteps, opOf, praiseFor, scriptOf, testsOf, testsShown,
} from "../../src/games/arcade-workshop/hints";
import {
  ALTS, ALT_PATCH, ALT_SCRIPT, BUGS, CHART, blockSpeech, chartXY, parentsOf, program, BUG_PATCH, BUG_SCRIPT, CASES, CONFUSIONS, FIX_TEXT, GAME_OF, GOOD, LETTERS, type Mode, OPS, REWRITE_TEXT, SCRIPT_IDS, buildScript, caseVals, clearWinner,
  altsOf, bugsOf, countMistakes, countTotal, d2, evalOp, evsOf, failing, fixedScript, gameOf, gridId, modeOf, nearest, openSet, passes, runTrace, sameSet, traceMistakes, trueShelf, unpack,
} from "../../src/games/arcade-workshop/logic";
import { awBetween, awIntro, awOutro } from "../../src/games/arcade-workshop/story";
import { type PlanInput, dayWorlds, planDay } from "../../src/daily/planner";
import { emptyDailyLog, type DailyPlanStop } from "../../src/engine/progressSchema";
import { registry } from "../../src/content/registry";
import { allPaths, toPathDef } from "../../src/paths/registry";
import { planWithPath } from "../../src/paths/plan";
import { startWorldIndex } from "../../src/engine/pathProgress";
import voice from "../../src/games/arcade-workshop/voice.json";

const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= AW_MAX_LEVEL; level++) ALL.push(...generateBand(arcadeWorkshop, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const KEYPAD: Mode[] = ["trace", "count"];
const simulate = (level: number, seed: number, attempts: number, each: (ex: Exercise, st: ReturnType<typeof initialProgression>) => void) => {
  const cfg = arcadeWorkshop.progression;
  const round = buildRound(arcadeWorkshop, { level, seed });
  let st = initialProgression(cfg, startDifficultyFor(level, cfg));
  while (!isRoundComplete(st, cfg)) {
    const ex = selectNextExercise(round, st, cfg)!;
    each(ex, st);
    st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
  }
  return round;
};

describe("registry and definition", () => {
  it("is registered in the computer science library, ages 12–14, host Toggle, with its skills and the aw prefix", () => {
    const w = getWorld("arcade-workshop")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("cs");
    expect([...w.ages]).toEqual([12, 14]);
    expect(w.characters).toEqual(["toggle", "hoot", "fenn"]);
    expect(w.maxLevel).toBe(AW_MAX_LEVEL);
    expect(getLibrary("cs")).toBeDefined();
    for (const s of arcadeWorkshop.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["arcade-workshop"]).toBe("aw");
  });
  it("prerequisites chain inside the world only, so nothing outside can lock it for a new 12–14 child", () => {
    for (const s of arcadeWorkshop.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(getSkill(q), q).toBeDefined();
        expect(arcadeWorkshop.skillIds, `${s} → ${q}`).toContain(q);
      }
    expect(getSkill("cs.game.events")!.prerequisites).toEqual([]);
    expect(getSkill("cs.ai.examples")!.prerequisites).toEqual([]);
  });
  it("no cross-world gate: a new 13-year-old's daily plan opens it and the Coding path starts here", () => {
    const input: PlanInput = { day: "2026-11-28", limit: 6, band: [12, 14], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
    expect(dayWorlds(input).open).toContain("arcade-workshop");
    const cs = allPaths().find((p) => p.id === "cs")!;
    const def = toPathDef(cs);
    expect(def.worlds[startWorldIndex(def, 13)]!.id).toBe("arcade-workshop");
    expect(def.worlds[startWorldIndex(def, 14)]!.id).toBe("arcade-workshop");
    const stored = planDay(input).map((x): DailyPlanStop => ({ w: x.world, k: x.kind, ...(x.options ? { o: x.options } : {}) }));
    const withPath = planWithPath(stored, { world: "arcade-workshop", warm: null }, true);
    expect(withPath.some((x) => x.w === "arcade-workshop" && x.k !== "pick")).toBe(true);
  });
  it("has 9 levels and exactly one tutorial (difficulty 1: star, star, star, rock with +1 / −1 → 2)", () => {
    expect(AW_MAX_LEVEL + 1).toBe(9);
    expect(arcadeWorkshop.exercises.filter((e) => e.tutorial)).toEqual([awTutorial]);
    expect(awTutorial.difficulty).toBe(1);
    expect(awTutorial.answer).toMatchObject({ kind: "numeric", value: 2 });
    expect(lintExercise(awTutorial)).toEqual([]);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("every level has 8 slots and closes with Playtest Night", () => {
    for (const l of LEVELS) {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("playtest");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "playtest")).toBe(false);
    }
  });
  it("level 0 is one inner game; ≤ 4 of a mode at level 0 and ≤ 3 after; ≥ 2 games from level 1 and ≥ 3 from level 3", () => {
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["wire"]));
    LEVELS.forEach((l, lv) => {
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [mode, c] of counts) expect(c, `L${lv} ${mode}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      const games = new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode]));
      if (lv >= 1) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(2);
      if (lv >= 3) expect(games.size, `L${lv}`).toBeGreaterThanOrEqual(3);
    });
  });
  it("each level adds at most three new ideas, uses each of them, and only practises ideas already introduced", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      const fresh = IDEAS[lv]!;
      expect(fresh.length, `L${lv}`).toBeLessThanOrEqual(3);
      for (const i of fresh) seen.add(i);
      const used = new Set(l.slots.flatMap(ideaOf));
      for (const i of fresh) expect(used.has(i), `L${lv} uses ${i}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
  });
  it("inner games unlock one per level: wire → loops → doors → python → sorter; every mode appears", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("wire"), first("loops"), first("doors"), first("python"), first("sorter")]).toEqual([0, 1, 2, 3, 4]);
    for (const m of Object.keys(GAME_OF)) expect(ofMode(m as Mode).length, m).toBeGreaterThan(0);
  });
  it("the items' own idea tags match the level table (explainKey sees the same ideas)", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= AW_MAX_LEVEL; level++)
        generateBand(arcadeWorkshop, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("an all-first-try round meets at most two inner games beyond its level's games, and reaches level + 3 (or the top)", () => {
    expect(arcadeWorkshop.progression.stepUpAfter).toBe(3);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= AW_MAX_LEVEL; level++) {
        const own = new Set(LEVELS[level]!.slots.map((s) => GAME_OF[s.mode]));
        const extra = new Set<string>();
        let top = 0;
        simulate(level, seed, 1, (ex) => {
          if (!own.has(gameOf(ex))) extra.add(gameOf(ex));
          top = Math.max(top, ex.difficulty);
        });
        expect(extra.size, `seed ${seed} L${level}`).toBeLessThanOrEqual(2);
        expect(top, `seed ${seed} L${level}`).toBe(Math.min(AW_MAX_LEVEL + 1, level + 3));
      }
  });
  it("Hoot explains every inner game the first time it appears in a round, and every new idea", () => {
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= AW_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const games = new Set<string>();
          const fresh = new Set<string>();
          const round = buildRound(arcadeWorkshop, { level, seed });
          simulate(level, seed, attempts, (ex, st) => {
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game unexplained`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea unexplained`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
          });
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has the declared skill for its mode, the right difficulty and an aw- id", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= AW_MAX_LEVEL; level++)
        for (const ex of generateBand(arcadeWorkshop, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill for mode`);
          if (!arcadeWorkshop.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: skill`);
          if (!/^aw-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= AW_MAX_LEVEL; level++) {
      expect(buildRound(arcadeWorkshop, { level, seed: 5 })).toEqual(buildRound(arcadeWorkshop, { level, seed: 5 }));
      expect(buildRound(arcadeWorkshop, { level, seed: 5 }).exercises).not.toEqual(buildRound(arcadeWorkshop, { level, seed: 6 }).exercises);
    }
    expect(generateArcadeWorkshop(6, createRng(9), 2)).toEqual(generateArcadeWorkshop(6, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of [...ALL, awTutorial]) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
    }
  });
  it("only the finale is a closer, once per band; at every level and pace it ends the round; ≤ 4 of a mode per round", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= AW_MAX_LEVEL; level++) expect(generateBand(arcadeWorkshop, level, seed, BAND).filter((e) => e.closer).map(modeOf)).toEqual(["playtest"]);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= AW_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const modes: string[] = [];
          simulate(level, seed, attempts, (ex) => modes.push(modeOf(ex)));
          expect(modes.at(-1), `seed ${seed} L${level} a${attempts}`).toBe("playtest");
          expect(modes.slice(0, -1).includes("playtest")).toBe(false);
          const counts = new Map<string, number>();
          for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level}: ${m} ×${c}`).toBeLessThanOrEqual(4);
        }
  });
  it("level 0 starts with the tutorial", () => {
    const round = buildRound(arcadeWorkshop, { level: 0, seed: 1 });
    expect(selectNextExercise(round, initialProgression(arcadeWorkshop.progression), arcadeWorkshop.progression)?.id).toBe("aw-tutorial-trace");
  });
  it("answer position: the right option appears in every position of every choice mode (never a fixed slot)", () => {
    const byMode = new Map<string, Set<number>>();
    const sizes = new Map<string, number>();
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind !== "choice") continue;
      const m = modeOf(ex);
      if (!byMode.has(m)) byMode.set(m, new Set());
      byMode.get(m)!.add(a.options.findIndex((o) => o.id === a.correct));
      sizes.set(m, a.options.length);
    }
    expect([...byMode.keys()].sort()).toEqual(["cond", "fix", "grid", "nearest", "playtest", "predict"]);
    for (const [m, set] of byMode) expect(set.size, m).toBe(sizes.get(m));
  });
  it("every choice item has three options (a real second attempt after the first miss)", () => {
    for (const ex of ALL) if (ex.answer.kind === "choice") expect(ex.answer.options.length, ex.id).toBe(3);
  });
});

describe("logic: every answer recomputed independently", () => {
  it("each bug fails exactly its own script's playtest; written-differently forms pass every test", () => {
    expect(failing(GOOD)).toEqual([]);
    for (const b of BUGS) expect(failing(buildScript([b])), b).toEqual([BUG_SCRIPT[b]]);
    for (const a of ALTS) expect(failing({ ...GOOD, ...ALT_PATCH[a] }), a).toEqual([]);
    // the generator only adds a written-differently form to a script without a bug
    for (const b of BUGS) for (const a of ALTS.filter((x) => ALT_SCRIPT[x] !== BUG_SCRIPT[b])) expect(failing(buildScript([b], [a]))).toEqual([BUG_SCRIPT[b]]);
    for (const ex of [...ofMode("rules"), ...ofMode("playtest")]) for (const a of altsOf(P(ex, "alts"))) expect(bugsOf(P(ex, "bugs")).concat(ex.params?.bug !== undefined && modeOf(ex) === "playtest" ? [BUGS[P(ex, "bug")]!] : []).some((b) => BUG_SCRIPT[b] === ALT_SCRIPT[a]), ex.id).toBe(false);
    expect(Object.keys(BUG_PATCH).sort()).toEqual([...BUGS].sort());
  });
  it("Playtest Night: the smallest fix passes every test; the wrong-place fix leaves the failing test failing", () => {
    for (const b of BUGS) {
      expect(failing(fixedScript([b], b)), b).toEqual([]);
      const wrong = { ...buildScript([b]), ...FIX_TEXT[b].wrongPatch };
      expect(passes(wrong, BUG_SCRIPT[b]), `${b} wrong fix`).toBe(false);
    }
    for (const ex of ofMode("playtest")) {
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const bug = BUGS[P(ex, "bug")]!;
      expect(a.options.find((o) => o.id === a.correct)!.text).toBe(FIX_TEXT[bug].fix);
      expect(a.options.map((o) => o.text).sort()).toEqual([FIX_TEXT[bug].fix, FIX_TEXT[bug].wrong, REWRITE_TEXT].sort());
      expect(failing(scriptOf(ex), testsShown(ex))).toEqual([BUG_SCRIPT[bug]]);
    }
  });
  it("rules: the right ticks are exactly the passing playtests, with one bug (4 tests) or two (5 tests)", () => {
    for (const ex of ofMode("rules")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const s = scriptOf(ex);
      expect([...a.correct].sort()).toEqual(testsShown(ex).filter((t) => passes(s, t)).sort());
      expect(testsShown(ex).length - a.correct.length, ex.id).toBe(P(ex, "n") === 5 ? 2 : 1);
    }
  });
  it("score trace: replaying the events by hand gives the answer; the score never goes below 0", () => {
    for (const ex of [...ofMode("trace"), awTutorial]) {
      const evs = evsOf(P(ex, "ev"), P(ex, "n"));
      let s = 0;
      for (const e of evs) {
        s = e === "star" ? s + P(ex, "a") : P(ex, "reset") ? 0 : s - P(ex, "b");
        expect(s).toBeGreaterThanOrEqual(0);
      }
      expect(num(ex), ex.id).toBe(s);
      expect(evs[0]).toBe("star");
      expect(evs.includes("rock")).toBe(true);
    }
  });
  it("level loops: tiles = outer × inner (+ one torch per row; × a third loop); grid options are the three layouts", () => {
    for (const ex of ofMode("count")) {
      const r = P(ex, "r"), c = P(ex, "c"), d = P(ex, "d");
      const k = countKindOf(ex);
      let n = 0;
      for (let i = 0; i < r; i++) {
        for (let j = 0; j < c; j++) for (let l = 0; l < (k === "triple" ? d : 1); l++) n++;
        if (k === "torch") n++;
      }
      expect(num(ex), ex.id).toBe(n);
      expect(countTotal(k, r, c, d)).toBe(n);
      expect(r).not.toBe(c);
    }
    for (const ex of ofMode("grid")) {
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      expect(a.correct).toBe(gridId(P(ex, "r"), P(ex, "c")));
      expect(new Set(a.options.map((o) => o.id)).size).toBe(3);
    }
  });
  it("logic doors: open rows follow the rule; the four conditions have four different truth tables; cond options differ", () => {
    expect(new Set(OPS.map((o) => openSet(o).join())).size).toBe(4);
    for (const ex of ofMode("cases")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      for (const c of CASES) expect(a.pairs[`c-${c}`]).toBe(evalOp(opOf(ex), ...caseVals(c)) ? "open" : "shut");
    }
    for (const ex of ofMode("cond")) {
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const ops = a.options.map((o) => OPS.find((x) => x.toLowerCase() === o.id)!);
      expect(new Set(ops.map((o) => openSet(o).join())).size).toBe(3);
      expect(ops.sort()).toEqual([opOf(ex), ...CONFUSIONS[opOf(ex)]].sort());
    }
  });
  it("the sorter is 1-nearest-neighbour: its answer is the shelf of the closest example (brute force), with a clear winner", () => {
    for (const ex of ofMode("nearest")) {
      const exs = examplesOf(ex), q = unpack(P(ex, "q"));
      const best = [...exs].sort((x, y) => d2(x, q) - d2(y, q))[0]!;
      expect(ex.answer).toMatchObject({ kind: "choice", correct: trueShelf(best) });
      expect(clearWinner(exs, q)).toBe(true);
      expect(exs.some((e) => e.x === q.x && e.y === q.y)).toBe(false);
      // lopsided examples: the sorter is wrong on this prize; balanced: it's right
      expect(nearest(exs, q).shelf === trueShelf(q), ex.id).toBe(!P(ex, "bias"));
    }
  });
  it("the chart is drawn to scale: square cells, and the nearest example in drawn pixels is the answer key's, clearly", () => {
    expect(chartXY({ x: 2, y: 0 }).x - chartXY({ x: 1, y: 0 }).x).toBe(CHART.U);
    expect(chartXY({ x: 0, y: 1 }).y - chartXY({ x: 0, y: 2 }).y).toBe(CHART.U);
    const drawn = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(chartXY(a).x - chartXY(b).x, chartXY(a).y - chartXY(b).y);
    const check = (exs: { x: number; y: number }[], q: { x: number; y: number }, id: string) => {
      const order = exs.map((e, i) => ({ i, d: drawn(e, q) })).sort((a, b) => a.d - b.d);
      const win = order[0]!;
      expect(win.i === nearest(exs, q).i || trueShelf(exs[win.i]!) === nearest(exs, q).shelf, id).toBe(true);
      const other = order.find((o) => trueShelf(exs[o.i]!) !== trueShelf(exs[win.i]!))!;
      expect(other.d / win.d, `${id}: other shelf clearly further on the drawn chart`).toBeGreaterThanOrEqual(1.3);
    };
    for (const ex of ofMode("nearest")) check(examplesOf(ex), unpack(P(ex, "q")), ex.id);
    for (const ex of ofMode("test")) testsOf(ex).forEach((t, i) => check(examplesOf(ex), t, `${ex.id} T${i + 1}`));
    for (const ex of ofMode("fix")) for (const k of ["t0", "t1"]) check(examplesOf(ex), unpack(P(ex, k)), `${ex.id} ${k}`);
  });
  it("lopsided examples really are lopsided (every spiky example big, every round one small), and fail on the test prizes", () => {
    for (const ex of [...ofMode("test"), ...ofMode("fix"), ...ofMode("nearest").filter((e) => P(e, "bias"))]) {
      const exs = examplesOf(ex);
      for (const e of exs) expect(trueShelf(e) === "spiky" ? e.x >= 4 : e.x <= 3, ex.id).toBe(true);
    }
    for (const ex of ofMode("test")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const exs = examplesOf(ex);
      const wrong = testsOf(ex).flatMap((t, i) => (nearest(exs, t).shelf !== trueShelf(t) ? [`t${i + 1}`] : []));
      expect([...a.correct].sort()).toEqual(wrong.sort());
      expect(wrong.length).toBeGreaterThanOrEqual(1);
      expect(wrong.length).toBeLessThanOrEqual(2);
      for (const t of testsOf(ex)) expect(clearWinner(exs, t)).toBe(true);
    }
    for (const ex of ofMode("fix")) {
      const exs = examplesOf(ex);
      for (const k of ["t0", "t1"]) expect(nearest(exs, unpack(P(ex, k))).shelf).not.toBe(trueShelf(unpack(P(ex, k))));
    }
    const s = sorterSet(createRng(3), true, 2, 2);
    expect(s.tricky).toHaveLength(2);
    expect(s.fair).toHaveLength(2);
  });
  it("labels are by points (4+ spiky, ≤ 2 round, never 3), and each set includes a small spiky and a big round prize", () => {
    for (const ex of ofMode("label")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      const qs = labelsOf(ex);
      qs.forEach((q, i) => {
        expect(q.y).not.toBe(3);
        expect(a.pairs[`p${LETTERS[i]!.toLowerCase()}`]).toBe(q.y >= 4 ? "spiky" : "round");
      });
      expect(qs.some((q) => q.x <= 3 && q.y >= 4)).toBe(true);
      expect(qs.some((q) => q.x >= 4 && q.y <= 2)).toBe(true);
    }
  });
});

describe("diagnosed first-miss hints", () => {
  const mistakesOf = (ex: Exercise) =>
    modeOf(ex) === "trace" ? traceMistakes(evsOf(P(ex, "ev"), P(ex, "n")), P(ex, "a"), P(ex, "b"), !!P(ex, "reset")) : countMistakes(countKindOf(ex), P(ex, "r"), P(ex, "c"), P(ex, "d"));
  it("every typical keypad mistake is wrong, typable (≤ 4 digits) and gets its own diagnosed line", () => {
    for (const ex of ALL.filter((e) => KEYPAD.includes(modeOf(e)))) {
      const ms = mistakesOf(ex);
      expect(ms.length, ex.id).toBeGreaterThan(0);
      for (const mk of ms) {
        expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: mk.value }).feedback?.correct, `${ex.id} ${mk.value}`).toBe(false);
        expect(String(mk.value).length).toBeLessThanOrEqual(4);
        const line = hintFor({ exercise: ex, lastAnswer: mk.value });
        expect(line, `${ex.id} ${mk.why}`).toBe(`aw.hint.${modeOf(ex)}.${mk.why}`);
        expect(lines[line], line).toBeDefined();
      }
    }
  });
  it("the named misconceptions are enterable and diagnosed: loops add, = vs ==, indentation, and/or, AI always right, more data", () => {
    // nested loops add instead of multiply
    const cnt = ofMode("count").find((e) => countKindOf(e) === "rc")!;
    expect(hintFor({ exercise: cnt, lastAnswer: P(cnt, "r") + P(cnt, "c") })).toBe("aw.hint.count.add");
    const grid = ofMode("grid")[0]!;
    expect(hintFor({ exercise: grid, lastAnswer: `g-line${P(grid, "r") + P(grid, "c")}` })).toBe("aw.hint.grid.add");
    expect(hintFor({ exercise: grid, lastAnswer: gridId(P(grid, "c"), P(grid, "r")) })).toBe("aw.hint.grid.swap");
    // = vs == and indentation in Parsons: the distractor card is submittable and named
    const pyEq = ofMode("parsons").find((e) => e.answer.kind === "sequence" && e.answer.pieces.some((x) => x.id === "dx" && /if \w+ = /.test(x.text ?? "")))!;
    const swapIn = (ex: Exercise) => {
      if (ex.answer.kind !== "sequence") throw new Error("seq");
      const at = ex.answer.pieces.find((x) => x.id === "dx")!;
      const i = ex.answer.order.findIndex((id) => ex.answer.kind === "sequence" && ex.answer.pieces.find((x) => x.id === id)!.text!.trim().slice(0, 4) === at.text!.trim().slice(0, 4));
      return ex.answer.order.map((id, j) => (j === Math.max(0, i) ? "dx" : id));
    };
    expect(exerciseReducer(initExercise(pyEq), { type: "SUBMIT", value: swapIn(pyEq) }).feedback?.correct).toBe(false);
    expect(hintFor({ exercise: pyEq, lastAnswer: swapIn(pyEq) })).toBe("aw.hint.py.eq");
    const pyIndent = ofMode("parsons").find((e) => P(e, "set") === 1)!;
    expect(hintFor({ exercise: pyIndent, lastAnswer: swapIn(pyIndent) })).toBe("aw.hint.py.indent");
    // and / or
    const andCase = ofMode("cases").find((e) => opOf(e) === "and")!;
    const asOr = Object.fromEntries(CASES.map((c) => [`c-${c}`, evalOp("or", ...caseVals(c)) ? "open" : "shut"]));
    expect(hintFor({ exercise: andCase, lastAnswer: asOr })).toBe("aw.hint.cases.andAsOr");
    const orCase = ofMode("cases").find((e) => opOf(e) === "or")!;
    const asAnd = Object.fromEntries(CASES.map((c) => [`c-${c}`, evalOp("and", ...caseVals(c)) ? "open" : "shut"]));
    expect(hintFor({ exercise: orCase, lastAnswer: asAnd })).toBe("aw.hint.cases.orAsAnd");
    const notCase = ofMode("cases").find((e) => opOf(e) === "andNot")!;
    expect(hintFor({ exercise: notCase, lastAnswer: asAnd })).toBe("aw.hint.cases.notIgnored");
    const predBool = ofMode("predict").find((e) => P(e, "kind") === 3)!;
    if (predBool.answer.kind !== "choice") throw new Error("choice");
    expect(hintFor({ exercise: predBool, lastAnswer: predBool.answer.options.find((o) => o.text === "True\nFalse")!.id })).toBe("aw.hint.pred.andOr");
    // AI always right / knows; more data always fixes bias
    const fix = ofMode("fix").find((e) => P(e, "q") === 1)!;
    expect(hintFor({ exercise: fix, lastAnswer: "more" })).toBe("aw.hint.fix.more");
    expect(hintFor({ exercise: fix, lastAnswer: "keep" })).toBe("aw.hint.fix.keep");
    const why = ofMode("fix").find((e) => P(e, "q") === 0)!;
    expect(hintFor({ exercise: why, lastAnswer: "always" })).toBe("aw.hint.fix.always");
    expect(hintFor({ exercise: why, lastAnswer: "thinks" })).toBe("aw.hint.fix.thinks");
    const near = ofMode("nearest").find((e) => P(e, "bias"))!;
    expect(hintFor({ exercise: near, lastAnswer: trueShelf(unpack(P(near, "q"))) })).toBe("aw.hint.near.knows");
    expect(hintFor({ exercise: near, lastAnswer: "none" })).toBe("aw.hint.near.unseen");
    // anything else falls back to the method explanation
    expect(hintFor({ exercise: cnt, lastAnswer: 999 })).toBe("aw.help.count");
    expect(diagnose(cnt, null)).toBeNull();
  });
  it("every wrong choice, tick set, case set, label set and line order gets a diagnosed line of its own game", () => {
    const fam: Record<Mode, string[]> = {
      trace: ["trace"], rules: ["rules"], count: ["count"], grid: ["grid"], cases: ["cases"], cond: ["cond"], parsons: ["py"], predict: ["pred"],
      label: ["label"], nearest: ["near"], test: ["test"], fix: ["fix"], playtest: ["pt"],
    };
    const check = (ex: Exercise, value: unknown) => {
      const line = hintFor({ exercise: ex, lastAnswer: value as never });
      expect(line.startsWith("aw.hint."), `${ex.id} ${JSON.stringify(value)} undiagnosed → ${line}`).toBe(true);
      expect(lines[line], line).toBeDefined();
      expect(fam[modeOf(ex)]).toContain(line.split(".")[2]);
    };
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice") for (const o of a.options.filter((o) => o.id !== a.correct)) check(ex, o.id);
      else if (a.kind === "match") {
        const it0 = a.items[0]!;
        const wrongT = a.targets.find((t) => t.id !== a.pairs[it0.id])!.id;
        check(ex, { ...a.pairs, [it0.id]: wrongT });
      } else if (a.kind === "set") {
        const wrong = a.options.find((o) => !a.correct.includes(o.id))!;
        check(ex, [...a.correct, wrong.id]);
        if (a.correct.length > 1) check(ex, a.correct.slice(1));
      } else if (a.kind === "sequence") {
        check(ex, [...a.order].reverse());
        check(ex, ["dx", ...a.order.slice(1)]);
      }
    }
  });
  it("rules: ticking a failing test names its bug; unticking a different-but-right form says so", () => {
    for (const ex of ofMode("rules")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const s = scriptOf(ex);
      for (const t of testsShown(ex).filter((t) => !passes(s, t))) {
        const bug = BUGS.find((b) => BUG_SCRIPT[b] === t && P(ex, "bugs") & (1 << BUGS.indexOf(b)))!;
        expect(hintFor({ exercise: ex, lastAnswer: [...a.correct, t] })).toBe(`aw.hint.rules.${bug}`);
      }
    }
  });
  it("sorter wording is accurate for nearest-neighbour: straight-line distance, both features, no confidence, no fixed range", () => {
    expect(lines["aw.hint.near.straight"]!.text).toMatch(/nearest in a straight line/);
    expect(lines["aw.hint.test.wrongToo"]!.text).toMatch(/even a wrong one/);
    for (const [id, l] of Object.entries(lines)) {
      expect(l.text, id).not.toMatch(/count the squares|sound sure|confident/i);
      expect(l.text, id).not.toMatch(/range of three/i);
    }
    expect(lines["aw.hint.pred.rangeN"]!.text).toMatch(/range of n/i);
    expect(lines["aw.help.predictRange"]!.text).toMatch(/range of n/i);
    const why = ofMode("fix").find((e) => P(e, "q") === 0)!;
    const fx = ofMode("fix").find((e) => P(e, "q") === 1)!;
    for (const t of [...FIX_OPTIONS.why.map((o) => o.text), ...modelSteps(why), ...modelSteps(fx)]) expect(t).not.toMatch(/instead of points|not points/i);
    expect(modelSteps(fx)[0]).toMatch(/as well as points/);
    // the hint after picking a wrong range option names n generally, whatever range(n) the item uses
    for (const ex of ofMode("predict").filter((e) => P(e, "kind") === 0)) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      const wrong = ex.answer.options.find((o) => o.text === String((P(ex, "a") + 1) * P(ex, "b")))!;
      expect(hintFor({ exercise: ex, lastAnswer: wrong.id })).toBe("aw.hint.pred.rangeN");
    }
  });
  it("Parsons: the block nesting is spoken (inside …) in the description, and each block knows its parent", () => {
    expect(parentsOf(program("loop", 3, 2))).toEqual([-1, -1, 1, -1]);
    expect(parentsOf(program("nested", 2, 3))).toEqual([-1, 0, 1, 0]);
    expect(blockSpeech(program("ifelse", 0, 0), 4)).toBe('inside else: say "Keep going"');
    expect(blockSpeech(program("if", 5, 5), 2)).toBe('inside if score = 5: say "You win"');
    for (const ex of ofMode("parsons")) expect(ex.a11yDescription, ex.id).toMatch(/inside /);
  });
  it("hint texts name the misconception (text, not only ids), and every hint key has a line", () => {
    for (const k of HINT_KEYS) expect(lines[`aw.hint.${k}`], k).toBeDefined();
    const t = (k: string) => lines[`aw.hint.${k}`]!.text.toLowerCase();
    expect(t("count.add")).toContain("don't add");
    expect(t("pred.add")).toContain("don't add");
    expect(t("cases.andAsOr")).toContain("both sides");
    expect(t("cases.orAsAnd")).toContain("only one side");
    expect(t("pred.andOr")).toContain("swapped and and or");
    expect(t("py.eq")).toContain("two equals signs");
    expect(t("pred.eqAssigns")).toContain("never change");
    expect(t("py.indent")).toContain("indentation isn't decoration");
    expect(t("pred.indentInside")).toContain("indent");
    expect(t("fix.always")).toContain("isn't always right");
    expect(t("fix.more")).toContain("more of the same");
    expect(t("fix.keep")).toContain("doesn't make a sorter fair");
    expect(t("near.knows")).toContain("doesn't know the rule");
    expect(t("near.unseen")).toContain("always gives an answer");
    expect(t("rules.setScore")).toContain("set score to one");
    expect(t("pt.rewrite")).toContain("one block");
    // no hint tells the child to press a control by name that could be disabled
    for (const k of HINT_KEYS) expect(t(k), k).not.toMatch(/press (done|check|run|test)/);
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of [...ALL, awTutorial]) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const l of praiseFor(ex)) expect(lines[l], l).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(10);
      const steps = modelSteps(ex);
      expect(steps.length, ex.id).toBeGreaterThanOrEqual(2);
      expect(steps.length).toBeLessThanOrEqual(5);
    }
  });
  it("praise names the process; after the worked model it praises following the model (praise only for steps taken)", () => {
    expect(praiseFor(ofMode("count")[0]!, { hintStage: 0 })).toEqual(["aw.praise.loops"]);
    expect(praiseFor(ofMode("count")[0]!, { hintStage: 1 })).toEqual(["aw.praise.loops"]);
    expect(praiseFor(ofMode("count")[0]!, { hintStage: 2 })).toEqual(["aw.praise.model"]);
    expect(lines["aw.praise.model"]!.text).toMatch(/followed the worked example/);
  });
  it("the worked model ends at the answer for keypad items, and at the right shelf / fix for the others", () => {
    for (const ex of ALL.filter((e) => KEYPAD.includes(modeOf(e)))) expect(modelSteps(ex).at(-1), ex.id).toMatch(new RegExp(`(^|\\D)${num(ex)}(\\D|$)`));
    for (const ex of ofMode("playtest")) expect(modelSteps(ex).at(-1)!.toLowerCase()).toContain(FIX_TEXT[BUGS[P(ex, "bug")]!].fix.slice(3).toLowerCase());
    for (const ex of ofMode("nearest")) expect(modelSteps(ex)[1]).toContain(ex.answer.kind === "choice" ? ex.answer.correct : "?");
  });
  it("objectives (grown-up text) are constant per mode and carry no numbers", () => {
    for (const mode of Object.keys(OBJECTIVE) as Mode[]) {
      const objs = new Set(ofMode(mode).map((e) => e.objective));
      expect(objs.size, mode).toBe(1);
      expect(/\d/.test([...objs][0]!), mode).toBe(false);
    }
  });
  it("screen-reader text carries the givens but never the hidden answer", () => {
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice" && ["grid", "cond", "fix", "playtest"].includes(modeOf(ex))) {
        const right = a.options.find((o) => o.id === a.correct)!.text!;
        expect(ex.a11yDescription.includes(right), ex.id).toBe(false);
      }
      expect(ex.a11yDescription).not.toMatch(/the answer is|correct answer/i);
    }
    const tr = ofMode("trace")[0]!;
    expect(tr.a11yDescription).toContain(`change score by ${P(tr, "a")}`);
    const cd = ofMode("cond")[0]!;
    expect(cd.a11yDescription).toMatch(/open|shut/);
  });
});

describe("story, voice, accuracy and safety", () => {
  it("4 intro beats, 3 outro beats, between lines at 2, 4, 6 — all voiced", () => {
    expect(awIntro).toHaveLength(4);
    expect(awOutro).toHaveLength(3);
    expect(Object.keys(awBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...awIntro, ...awOutro, ...Object.values(awBetween)]) expect(lines[b.line], b.line).toBeDefined();
  });
  it("every prompt line exists; lines are prefixed aw., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of [...ALL, awTutorial]) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("aw."), id).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(24);
      expect(/\b(smart|genius|clever|brilliant|fast|quick|speedy)\b/i.test(l.text), id).toBe(false);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
  });
  it("the sorter is described as learning patterns from examples, never as thinking or knowing (except in the misconception options)", () => {
    expect(lines["aw.help.nearest"]!.text).toContain("learns patterns from examples");
    expect(getWorld("arcade-workshop")!.parentDescription).toContain("learns patterns from examples");
    expect(getWorld("arcade-workshop")!.parentDescription).toMatch(/no generative AI/);
    expect(getWorld("arcade-workshop")!.parentDescription).toMatch(/fictional/);
    for (const id of Object.keys(lines).filter((k) => /^aw\.(prompt|help|praise|story)/.test(k))) expect(lines[id]!.text, id).not.toMatch(/\b(thinks|knows|understands|smart)\b/i);
    expect(FIX_OPTIONS.why.find((o) => o.id === "thinks")!.text).toMatch(/understands/); // the misconception, offered as a wrong option
    for (const ex of [...ofMode("label"), ...ofMode("nearest"), ...ofMode("test"), ...ofMode("fix")]) expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).not.toMatch(/\b(person|people|girl|boy|child|face)s?\b(?! says| would)/i);
  });
  it("no network and no generative AI in the world's code: nothing fetches, posts or opens sockets", () => {
    const dir = "src/games/arcade-workshop";
    const files = [...readdirSync(dir).map((f) => `${dir}/${f}`), ...readdirSync(`${dir}/boards`).map((f) => `${dir}/boards/${f}`)].filter((f) => /\.(ts|tsx)$/.test(f));
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|navigator\.|import\(\s*["']https?:/);
  });
  it("docs = code: the world doc lists every level's label, every inner game and every skill", () => {
    const doc = readFileSync("docs/worlds/arcade-workshop.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Rule Wiring", "Level Loops", "Logic Doors", "Blocks to Python", "Prize Sorter", "Playtest Night"]) expect(doc).toContain(g);
    for (const s of arcadeWorkshop.skillIds) expect(doc).toContain(s);
    expect(doc).toContain("verify_arcade_python.py");
  });
  it("sanity: the five script ids and the playtest texts line up", () => {
    expect(SCRIPT_IDS).toHaveLength(5);
    expect(sameSet(openSet("and"), ["tt"])).toBe(true);
    expect(runTrace(["star", "rock"], 2, 1, false)).toEqual([2, 1]);
  });
});
