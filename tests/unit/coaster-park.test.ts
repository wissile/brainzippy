import { readFileSync } from "node:fs";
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
import { coasterPark, cpTutorial } from "../../src/games/coaster-park/definition";
import { BAND, CP_MAX_LEVEL, IDEAS, LEVELS, MODE_SKILL, OBJECTIVE, generateCoasterPark, ideaOf } from "../../src/games/coaster-park/generator";
import { HINT_KEYS, diagnose, explainFor, explainKey, hintFor, ideasOfItem, methodFor, modelSteps, praiseFor, usedAlso } from "../../src/games/coaster-park/hints";
import {
  CHANGES, DIAL_MASS, DIAL_SPEED, G, GAME_OF, type Mode, accelMistakes, afterLoss, budgetMistakes, clearOutcome, dialId, dropKJ, dropMistakes, energyHeight, fmtNum, gameOf,
  jarMistakes, keFactor, keJ, keMistakes, lossMistakes, modeOf, peKJ, peMistakes, rideClears, scaleMistakes, scaledKE, threshold,
} from "../../src/games/coaster-park/logic";
import { cpBetween, cpIntro, cpOutro } from "../../src/games/coaster-park/story";
import { type PlanInput, dayWorlds, planDay } from "../../src/daily/planner";
import { emptyDailyLog, type DailyPlanStop } from "../../src/engine/progressSchema";
import { registry } from "../../src/content/registry";
import { allPaths, toPathDef } from "../../src/paths/registry";
import { planWithPath } from "../../src/paths/plan";
import { startWorldIndex } from "../../src/engine/pathProgress";
import voice from "../../src/games/coaster-park/voice.json";

const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= CP_MAX_LEVEL; level++) ALL.push(...generateBand(coasterPark, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const KEYPAD: Mode[] = ["pe", "drop", "ke", "scale", "accel", "budget", "loss", "jar"];

describe("registry and definition", () => {
  it("is registered in the science library, ages 12–14, host Dabble, with its skills and the cp prefix", () => {
    const w = getWorld("coaster-park")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("sci");
    expect([...w.ages]).toEqual([12, 14]);
    expect(w.characters[0]).toBe("dabble");
    expect(w.characters).toContain("brix");
    expect(w.maxLevel).toBe(CP_MAX_LEVEL);
    expect(getLibrary("sci")).toBeDefined();
    for (const s of coasterPark.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["coaster-park"]).toBe("cp");
  });
  it("prerequisites chain inside the world only, so nothing outside can lock it for a new 12–14 child", () => {
    const outside = new Set<string>();
    for (const s of coasterPark.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(getSkill(q), q).toBeDefined();
        if (!coasterPark.skillIds.includes(q)) outside.add(q);
      }
    expect([...outside]).toEqual([]);
    expect(getSkill("sci.energy.kinetic")!.prerequisites).toEqual([]);
    expect(getSkill("sci.energy.potential")!.prerequisites).toEqual(["sci.energy.kinetic"]);
    expect(getSkill("sci.chem.change")!.prerequisites).toEqual(["sci.chem.particles"]);
  });
  it("a new 13-year-old's daily plan and Science path offer Coaster Park (no Rocket Lab level needed)", () => {
    const input: PlanInput = { day: "2026-11-28", limit: 6, band: [12, 14], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
    expect(dayWorlds(input).open).toContain("coaster-park");
    const sci = allPaths().find((p) => p.id === "sci")!;
    const def = toPathDef(sci);
    expect(def.worlds[startWorldIndex(def, 13)]!.id).toBe("coaster-park");
    const stored = planDay(input).map((x): DailyPlanStop => ({ w: x.world, k: x.kind, ...(x.options ? { o: x.options } : {}) }));
    const withPath = planWithPath(stored, { world: "coaster-park", warm: null }, true);
    expect(withPath.some((x) => x.w === "coaster-park" && x.k !== "pick")).toBe(true);
  });
  it("has 6–10 levels and exactly one tutorial (difficulty 1, GPE of 500 kg at 40 m = 200 kJ)", () => {
    expect(CP_MAX_LEVEL + 1).toBeGreaterThanOrEqual(6);
    expect(CP_MAX_LEVEL + 1).toBeLessThanOrEqual(10);
    expect(coasterPark.exercises.filter((e) => e.tutorial)).toEqual([cpTutorial]);
    expect(cpTutorial.difficulty).toBe(1);
    expect(cpTutorial.answer).toMatchObject({ kind: "numeric", value: 200 });
    expect(lintExercise(cpTutorial)).toEqual([]);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("every level has 8 slots and closes with the Opening Sign-off", () => {
    for (const l of LEVELS) {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("order");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "order")).toBe(false);
    }
  });
  it("level 0 is one inner game; ≤ 4 of a mode at level 0 and ≤ 3 after; ≥ 2 games from level 1 and ≥ 3 from level 3", () => {
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["coaster"]));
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
  it("inner games unlock one per level: coaster → dial → bumper → brake → floss", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("coaster"), first("dial"), first("bumper"), first("brake"), first("floss")]).toEqual([0, 1, 2, 3, 4]);
  });
  it("the items' own idea tags match the level table (explainKey sees the same ideas)", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= CP_MAX_LEVEL; level++)
        generateBand(coasterPark, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("an all-first-try round meets at most two inner games beyond its level's games, and reaches level + 3 (or the top)", () => {
    const cfg = coasterPark.progression;
    expect(cfg.stepUpAfter).toBe(3);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= CP_MAX_LEVEL; level++) {
        const round = buildRound(coasterPark, { level, seed });
        const own = new Set(LEVELS[level]!.slots.map((s) => GAME_OF[s.mode]));
        let st = initialProgression(cfg, startDifficultyFor(level, cfg));
        const extra = new Set<string>();
        let top = 0;
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          if (!own.has(gameOf(ex))) extra.add(gameOf(ex));
          top = Math.max(top, ex.difficulty);
          st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, cfg);
        }
        expect(extra.size, `seed ${seed} L${level}`).toBeLessThanOrEqual(2);
        expect(top, `seed ${seed} L${level}`).toBe(Math.min(CP_MAX_LEVEL + 1, level + 3));
      }
  });
  it("Brix explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = coasterPark.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= CP_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(coasterPark, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>();
          const fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const played = [...st.played, ex.id];
            const explains = shouldExplain(ex, played, round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game unexplained`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea unexplained`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has the declared skill for its mode, the right difficulty and a cp- id", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= CP_MAX_LEVEL; level++)
        for (const ex of generateBand(coasterPark, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill for mode`);
          if (!coasterPark.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: skill`);
          if (!/^cp-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= CP_MAX_LEVEL; level++) {
      expect(buildRound(coasterPark, { level, seed: 5 })).toEqual(buildRound(coasterPark, { level, seed: 5 }));
      expect(buildRound(coasterPark, { level, seed: 5 }).exercises).not.toEqual(buildRound(coasterPark, { level, seed: 6 }).exercises);
    }
    expect(generateCoasterPark(4, createRng(9), 2)).toEqual(generateCoasterPark(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it (every `also` dial setting too)", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
      if (ex.answer.kind === "choice") for (const o of ex.answer.also ?? []) expect(validateAnswer(ex.answer, o).correct).toBe(true);
    }
  });
  it("only the finale is a closer, once per band; at every level and pace it ends the round", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= CP_MAX_LEVEL; level++) expect(generateBand(coasterPark, level, seed, BAND).filter((e) => e.closer).map(modeOf)).toEqual(["order"]);
    const cfg = coasterPark.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= CP_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(coasterPark, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const modes: string[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            modes.push(modeOf(ex));
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
          expect(modes.at(-1), `seed ${seed} L${level} a${attempts}`).toBe("order");
          expect(modes.slice(0, -1).includes("order")).toBe(false);
          const counts = new Map<string, number>();
          for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level}: ${m} ×${c}`).toBeLessThanOrEqual(4);
        }
  });
  it("level 0 starts with the tutorial", () => {
    const round = buildRound(coasterPark, { level: 0, seed: 1 });
    expect(selectNextExercise(round, initialProgression(coasterPark.progression), coasterPark.progression)?.id).toBe("cp-tutorial-pe");
  });
  it("answer position: the right option appears in every position of every choice mode (never a fixed slot)", () => {
    const byMode = new Map<string, Set<number>>();
    const sizes = new Map<string, number>();
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind !== "choice" || modeOf(ex) === "dial") continue;
      const m = modeOf(ex);
      if (!byMode.has(m)) byMode.set(m, new Set());
      byMode.get(m)!.add(a.options.findIndex((o) => o.id === a.correct));
      sizes.set(m, a.options.length);
    }
    for (const [m, pos] of byMode) expect([...pos].sort(), m).toEqual(Array.from({ length: sizes.get(m)! }, (_, i) => i));
    // the sign-off's hill cards are shuffled too: the tallest hill isn't always first in the tray
    const firstCard = new Set(ofMode("order").map((e) => (e.answer.kind === "sequence" ? e.answer.pieces[0]!.id : "")));
    expect(firstCard.size).toBeGreaterThan(2);
  });
});

describe("science: every answer recomputed from the picture's numbers", () => {
  it("GPE = m × g × h with g = 10; KE in the dip = GPE lost", () => {
    expect(G).toBe(10);
    for (const ex of ofMode("pe")) expect(num(ex), ex.id).toBe((P(ex, "mass") * 10 * P(ex, "h")) / 1000);
    for (const ex of ofMode("drop")) expect(num(ex), ex.id).toBe((P(ex, "mass") * 10 * (P(ex, "h1") - P(ex, "h2"))) / 1000);
    expect(peKJ(500, 40)).toBe(200);
    expect(dropKJ(400, 50, 10)).toBe(160);
  });
  it("KE = ½ m v²; changes scale by mass × speed²", () => {
    for (const ex of ofMode("ke")) expect(num(ex), ex.id).toBe(0.5 * P(ex, "mass") * P(ex, "v") ** 2);
    for (const ex of ofMode("scale")) expect(num(ex), ex.id).toBe(P(ex, "e0") * P(ex, "mf") * P(ex, "sf") ** 2);
    expect(keJ(80, 5)).toBe(1000);
    expect(scaledKE(2000, 1, 2)).toBe(8000);
    expect(scaledKE(2000, 1, 0.5)).toBe(500);
    for (const ex of ofMode("scale")) expect(Number.isInteger(num(ex)), ex.id).toBe(true);
  });
  it("the dial: right settings make exactly the target; doubling speed is ×4", () => {
    expect(keFactor(1, 2)).toBe(4);
    expect(keFactor(2, 1)).toBe(2);
    for (const ex of ofMode("dial")) {
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const right = [a.correct, ...(a.also ?? [])];
      for (const m of DIAL_MASS) for (const s of DIAL_SPEED) expect(right.includes(dialId(m, s)), ex.id).toBe(keFactor(m, s) === P(ex, "target"));
    }
  });
  it("clearing a crest: energy height = start × (1 − loss); clears only above the crest", () => {
    for (const ex of ofMode("clear")) {
      const e = P(ex, "h1") * (1 - P(ex, "loss") / 100);
      const want = e > P(ex, "h2") ? "clears" : e === P(ex, "h2") ? "just" : "rolls";
      expect(ex.answer.kind === "choice" && ex.answer.correct, ex.id).toBe(want);
      expect(clearOutcome(P(ex, "h1"), P(ex, "h2"), P(ex, "loss"))).toBe(want);
    }
    expect(energyHeight(50, 20)).toBe(40);
    const outs = new Set(ofMode("clear").map((e) => (e.answer.kind === "choice" ? e.answer.correct : "")));
    expect(outs).toEqual(new Set(["clears", "just", "rolls"]));
    // the friction trap occurs: crest below the start but above what friction leaves
    expect(ofMode("clear").some((e) => P(e, "loss") > 0 && P(e, "h2") < P(e, "h1") && clearOutcome(P(e, "h1"), P(e, "h2"), P(e, "loss")) === "rolls")).toBe(true);
  });
  it("the heavier car: always the same height and speed (no friction)", () => {
    for (const ex of ofMode("heavy")) expect(ex.answer.kind === "choice" && ex.answer.correct).toBe("same");
  });
  it("bumper cars: equal pushes; the lighter car changes speed more; a = F ÷ m", () => {
    for (const ex of ofMode("push")) expect(ex.answer.kind === "choice" && ex.answer.correct).toBe("eq");
    for (const ex of ofMode("after")) {
      expect(P(ex, "mr")).not.toBe(P(ex, "mb"));
      expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(P(ex, "mr") < P(ex, "mb") ? "red" : "blue");
    }
    for (const ex of ofMode("accel")) {
      expect(num(ex), ex.id).toBe(P(ex, "f") / P(ex, "mass"));
      expect(Number.isInteger(num(ex))).toBe(true);
    }
  });
  it("energy budgets, friction losses and bar charts conserve the total", () => {
    for (const ex of ofMode("budget")) expect(num(ex) + P(ex, "known")).toBe(P(ex, "total"));
    for (const ex of ofMode("loss")) {
      expect(num(ex)).toBe(afterLoss(P(ex, "e"), P(ex, "loss")));
      expect(Number.isInteger(num(ex)), ex.id).toBe(true);
    }
    for (const ex of ofMode("bars")) {
      const a = ex.answer;
      if (a.kind !== "choice") throw new Error("choice");
      const total = (k: string) => k.split("-").slice(1).map(Number).reduce((s, x) => s + x, 0);
      expect(total(a.correct), ex.id).toBe(P(ex, "e"));
      for (const o of a.options.filter((o) => o.id !== a.correct)) expect(total(o.id), ex.id).not.toBe(P(ex, "e"));
    }
  });
  it("stores: every moment's store is one of the targets, one moment per store", () => {
    for (const ex of ofMode("stores")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(new Set(Object.values(a.pairs)).size).toBe(a.targets.length);
      expect(a.items.length).toBe(P(ex, "n"));
    }
  });
  it("chemistry: chemical changes are the ticked ones; caramelising is chemical, dissolving and colouring physical; mass is conserved", () => {
    expect(CHANGES.find((c) => c.id === "caramel")!.tag).toBe("chemical");
    expect(CHANGES.find((c) => c.id === "dissolve")!.tag).toBe("dissolve");
    expect(CHANGES.find((c) => c.id === "colour")!.tag).toBe("colour");
    for (const ex of ofMode("change")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      for (const o of a.options) expect(a.correct.includes(o.id)).toBe(CHANGES.find((c) => c.id === o.id)!.tag === "chemical");
      expect(a.options.some((o) => !a.correct.includes(o.id))).toBe(true);
    }
    for (const ex of ofMode("jar")) expect(num(ex)).toBe(P(ex, "base") + P(ex, "added"));
    for (const ex of ofMode("gas")) expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(P(ex, "q") ? "same" : "escaped");
  });
  it("the sign-off: exactly one way to fill the crests works (tallest first), and the decoy fits nowhere", () => {
    const perms = <T,>(xs: T[], k: number): T[][] => (k === 0 ? [[]] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)], k - 1).map((r) => [x, ...r])));
    for (const ex of ofMode("order").slice(0, 200)) {
      const a = ex.answer;
      if (a.kind !== "sequence") throw new Error("sequence");
      const h = (id: string) => Number(a.pieces.find((x) => x.id === id)!.text!.replace(/\D/g, ""));
      const working = perms(a.pieces.map((x) => x.id), a.order.length).filter((o) => rideClears(P(ex, "h0"), P(ex, "loss"), o.map(h)));
      expect(working, ex.id).toEqual([[...a.order]]);
      const hs = a.order.map(h);
      expect([...hs].sort((x, y) => y - x)).toEqual(hs);
      if (P(ex, "dec")) expect(P(ex, "dec")).toBeGreaterThanOrEqual(threshold(P(ex, "h0"), P(ex, "loss"), 1));
    }
  });
});

describe("diagnosed first-miss hints", () => {
  const mistakesOf = (ex: Exercise): { value: number; why: string }[] => {
    switch (modeOf(ex)) {
      case "pe": return peMistakes(P(ex, "mass"), P(ex, "h"));
      case "drop": return dropMistakes(P(ex, "mass"), P(ex, "h1"), P(ex, "h2"));
      case "ke": return keMistakes(P(ex, "mass"), P(ex, "v"));
      case "scale": return scaleMistakes(P(ex, "e0"), P(ex, "mf"), P(ex, "sf"));
      case "accel": return accelMistakes(P(ex, "f"), P(ex, "mass"), P(ex, "other"));
      case "budget": return budgetMistakes(P(ex, "total"), P(ex, "known"));
      case "loss": return lossMistakes(P(ex, "e"), P(ex, "loss"));
      case "jar": return jarMistakes(P(ex, "base"), P(ex, "added"), P(ex, "kind"));
      default: return [];
    }
  };
  it("every typical keypad mistake is wrong, typable (≤ 6 digits, ≤ 2 decimals) and gets its own diagnosed line", () => {
    for (const ex of ALL.filter((e) => KEYPAD.includes(modeOf(e)))) {
      const ms = mistakesOf(ex);
      expect(ms.length, ex.id).toBeGreaterThan(0);
      for (const mk of ms) {
        const v = mk.value;
        expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, `${ex.id} ${v}`).toBe(false);
        const [i, d = ""] = String(v).split(".");
        expect(i!.length + d.length, `${ex.id} ${mk.why} ${v}`).toBeLessThanOrEqual(6);
        expect(d.length).toBeLessThanOrEqual(2);
        const line = hintFor({ exercise: ex, lastAnswer: v });
        expect(line.startsWith("cp.hint."), `${ex.id} ${mk.why} ${v} → ${line}`).toBe(true);
        expect(lines[line], line).toBeDefined();
      }
    }
  });
  it("g = 9.8 is accepted as right for GPE and KE in the dip (never a miss); no typical mistake lands on it", () => {
    for (const ex of [...ofMode("pe"), ...ofMode("drop")]) {
      const a = ex.answer;
      if (a.kind !== "numeric") throw new Error("numeric");
      const g98 = modeOf(ex) === "pe" ? Math.round(P(ex, "mass") * 9.8 * P(ex, "h")) / 1000 : Math.round(P(ex, "mass") * 9.8 * (P(ex, "h1") - P(ex, "h2"))) / 1000;
      expect(a.also, ex.id).toEqual([g98]);
      expect(validateAnswer(a, g98).correct, ex.id).toBe(true);
      expect(usedAlso(ex, g98)).toBe(true);
      expect(usedAlso(ex, a.value)).toBe(false);
      expect(String(g98).split(".")[1]?.length ?? 0).toBeLessThanOrEqual(2); // typable on the keypad
      for (const mk of mistakesOf(ex)) expect(Math.abs(mk.value - g98), `${ex.id} ${mk.why}`).toBeGreaterThan(0.01);
    }
    expect(lines["cp.praise.g98"]!.text).toMatch(/9\.8.*round g to 10/);
  });
  it("the sealed bottle shows mass conserved: before = vinegar + soda = after", () => {
    for (const ex of ofMode("jar").filter((e) => P(e, "kind") === 1)) {
      const total = P(ex, "base") + P(ex, "added");
      expect(num(ex)).toBe(total);
      expect(ex.prompt!.text).toContain(`reads ${total} g`);
      expect(ex.a11yDescription).toContain(`reads ${total} grams`);
      expect(modelSteps(ex).at(-1)).toBe(`The reading stays ${total} g.`);
    }
  });
  it("the brief's named mistakes are diagnosed: forgot the ½, squared the mass, forgot g, joules for kJ", () => {
    const ke = ofMode("ke")[0]!;
    const m = P(ke, "mass"), v = P(ke, "v");
    expect(hintFor({ exercise: ke, lastAnswer: m * v * v })).toBe("cp.hint.ke.noHalf");
    expect(hintFor({ exercise: ke, lastAnswer: 0.5 * m * m * v })).toBe("cp.hint.ke.squareMass");
    expect(hintFor({ exercise: ke, lastAnswer: 0.5 * m * v })).toBe("cp.hint.ke.noSquare");
    const pe = ofMode("pe")[0]!;
    const pm = P(pe, "mass"), h = P(pe, "h");
    expect(hintFor({ exercise: pe, lastAnswer: pm * h })).toBe("cp.hint.pe.noG");
    expect(hintFor({ exercise: pe, lastAnswer: pm * 10 * h })).toBe("cp.hint.pe.joules");
    const bud = ofMode("budget")[0]!;
    expect(hintFor({ exercise: bud, lastAnswer: 0 })).toBe("cp.hint.budget.usedUp");
    const jar = ofMode("jar").find((e) => P(e, "kind") === 1)!;
    expect(hintFor({ exercise: jar, lastAnswer: P(jar, "base") })).toBe("cp.hint.jar.gasMass");
    expect(hintFor({ exercise: jar, lastAnswer: P(jar, "base") + P(jar, "added") + 7 })).toBe("cp.hint.jar.heavier");
    // anything else falls back to the method explanation
    expect(hintFor({ exercise: ke, lastAnswer: 999_999 })).toBe("cp.help.ke");
    expect(diagnose(ke, null)).toBeNull();
  });
  it("every wrong choice, dial setting, sort, tick set and hill order gets a line for its own game", () => {
    const fam: Record<string, string[]> = {
      clear: ["clear"], heavy: ["heavy"], dial: ["dial"], push: ["push"], after: ["after"], stores: ["stores"], bars: ["bars"],
      change: ["change"], evidence: ["evid"], particles: ["pt"], gas: ["gas"], order: ["order"],
    };
    const check = (ex: Exercise, value: unknown) => {
      const line = hintFor({ exercise: ex, lastAnswer: value as never });
      expect(lines[line], `${ex.id} ${JSON.stringify(value)} → ${line}`).toBeDefined();
      const f = line.split(".")[2]!;
      expect(fam[modeOf(ex)]!.includes(f) || line === explainFor(ex), `${ex.id}: ${line}`).toBe(true);
      expect(line.startsWith("cp.hint."), `${ex.id} ${JSON.stringify(value)} undiagnosed`).toBe(true);
    };
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice") {
        const right = [a.correct, ...(a.also ?? [])];
        for (const o of a.options.filter((o) => !right.includes(o.id))) check(ex, o.id);
      } else if (a.kind === "match") {
        const it0 = a.items[0]!;
        const wrongT = a.targets.find((t) => t.id !== a.pairs[it0.id])!.id;
        check(ex, { ...a.pairs, [it0.id]: wrongT });
        expect(hintFor({ exercise: ex, lastAnswer: { ...a.pairs, [it0.id]: wrongT } })).toBe(`cp.hint.stores.${a.pairs[it0.id]}`);
      } else if (a.kind === "set") {
        const phys = a.options.find((o) => !a.correct.includes(o.id))!;
        check(ex, [...a.correct, phys.id]);
        check(ex, a.correct.slice(1).length ? a.correct.slice(1) : [phys.id]);
      } else if (a.kind === "sequence") {
        check(ex, [...a.order].reverse());
        if (P(ex, "dec")) {
          check(ex, ["hx", ...a.order.slice(1)]);
          expect(hintFor({ exercise: ex, lastAnswer: ["hx", ...a.order.slice(1)] })).toBe("cp.hint.order.decoy");
        }
      }
    }
  });
  it("hint texts name the misconception (unit-tested text, not only ids), and every hint key has a line", () => {
    for (const k of HINT_KEYS) expect(lines[`cp.hint.${k}`], k).toBeDefined();
    const t = (k: string) => lines[`cp.hint.${k}`]!.text.toLowerCase();
    expect(t("pe.joules")).toContain("thousand");
    expect(t("ke.noHalf")).toContain("half");
    expect(t("ke.squareMass")).toContain("not the mass");
    expect(t("dial.linear")).toContain("four times");
    expect(t("push.bigger")).toContain("equal");
    expect(t("after.same")).toContain("less mass");
    expect(t("accel.otherMass")).toContain("mass of the car you're asked about");
    expect(t("budget.usedUp")).toContain("vanish");
    expect(t("bars.usedUp")).toContain("never used up");
    expect(t("clear.ignoredFriction")).toContain("friction");
    expect(t("clear.higher")).toContain("never climb above");
    // the compare hints ask, they don't tell: no outcome words
    for (const k of ["clear.exactQ", "clear.spareQ"]) expect(t(k), k).not.toMatch(/exactly the crest height|left over|still has some speed/);
    expect(t("evid.caramel.melted")).toContain("set back into sugar");
    expect(t("pe.halfGpe")).toContain("gpe");
    expect(t("change.colour")).toContain("colour");
    expect(t("change.dissolve")).toContain("still there");
    expect(t("jar.gasMass")).toContain("gas has mass");
    expect(t("gas.nomass")).toContain("gas has mass");
    expect(t("pt.bigger")).toContain("never grow");
    expect(t("order.decoy")).toContain("too tall");
    // no hint tells the child to press a control by name that could be disabled
    for (const k of HINT_KEYS) expect(t(k), k).not.toMatch(/press (done|check|test)/);
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of [...ALL, cpTutorial]) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const l of praiseFor(ex)) expect(lines[l], l).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(10);
      const steps = modelSteps(ex);
      expect(steps.length, ex.id).toBeGreaterThanOrEqual(2);
      expect(steps.length).toBeLessThanOrEqual(5);
    }
  });
  it("the worked model ends at the answer for keypad items", () => {
    for (const ex of ALL.filter((e) => KEYPAD.includes(modeOf(e)))) expect(modelSteps(ex).at(-1), ex.id).toContain(fmtNum(num(ex)));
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
      // the sealed bottle's reading is a given that stays the same (conservation of mass): the answer is on screen by design
      if (a.kind === "numeric" && !(modeOf(ex) === "jar" && P(ex, "kind") === 1)) expect(new RegExp(`(^|[^\\d.])${String(a.value).replace(".", "\\.")}([^\\d.]|$)`).test(ex.a11yDescription), `${ex.id}: ${ex.a11yDescription}`).toBe(false);
      if (a.kind === "choice" && modeOf(ex) !== "dial") {
        const right = a.options.find((o) => o.id === a.correct)!.text!;
        expect(ex.a11yDescription.includes(right), ex.id).toBe(false);
      }
    }
    const pe = ofMode("pe")[0]!;
    expect(pe.a11yDescription).toContain(`${P(pe, "mass")} kilograms`);
    expect(pe.a11yDescription).toContain("rounded from 9.8");
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 3 outro beats, between lines at 2, 4, 6 — all voiced", () => {
    expect(cpIntro).toHaveLength(4);
    expect(cpOutro).toHaveLength(3);
    expect(Object.keys(cpBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...cpIntro, ...cpOutro, ...Object.values(cpBetween)]) expect(lines[b.line], b.line).toBeDefined();
  });
  it("every prompt line exists; lines are prefixed cp., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of [...ALL, cpTutorial]) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("cp."), id).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(24);
      // praise and encouragement name the process, never ability or speed (physics hints may say "faster car")
      if (/^cp\.(praise|story|intro|back|retry|model|idle)/.test(id)) expect(/\b(smart|genius|clever|brilliant|fast|quick|speedy)\b/i.test(l.text), id).toBe(false);
      expect(/\b(smart|genius|clever|brilliant)\b/i.test(l.text), id).toBe(false);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
  });
  it("simplifications are labelled: g rounded from 9.8, made-up friction rates; the park is fictional; no heating instructions", () => {
    for (const ex of [...ofMode("pe"), ...ofMode("drop")]) expect(ex.a11yDescription, ex.id).toContain("rounded from 9.8");
    for (const ex of [...ofMode("loss"), ...ofMode("order"), ...ofMode("clear").filter((e) => P(e, "loss"))]) expect(ex.a11yDescription, ex.id).toMatch(/simplified, made-up rate/);
    for (const ex of ALL) expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).not.toMatch(/\b(heat the|heat it|you heat|light the|taste)\b/i);
    expect(getWorld("coaster-park")!.parentDescription).toMatch(/fictional/);
    expect(getWorld("coaster-park")!.parentDescription).toMatch(/rounded to 10 N\/kg/);
  });
  it("docs = code: the world doc lists every level's label and every inner game", () => {
    const doc = readFileSync("docs/worlds/coaster-park.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Energy Coaster", "Mass vs Speed Dial", "Bumper Cars", "Brake Zone", "Candy-Floss Lab", "Opening Sign-off"]) expect(doc).toContain(g);
    for (const s of coasterPark.skillIds) expect(doc).toContain(s);
  });
});

describe("worked-model picture: the rolled-back car stops where the track reaches its energy height", () => {
  it("xAtHeight inverts the track's smooth climb (ends, middle, monotone)", async () => {
    const { xAtHeight } = await import("../../src/games/coaster-park/boards/Coaster");
    expect(xAtHeight(160, 3, 230, 40, 3)).toBeCloseTo(160, 3);
    expect(xAtHeight(160, 3, 230, 40, 40)).toBeCloseTo(230, 3);
    expect(xAtHeight(160, 3, 230, 40, 21.5)).toBeCloseTo(195, 3); // the cubic is symmetric about its middle
    let last = 160;
    for (let h = 5; h <= 39; h += 2) {
      const x = xAtHeight(160, 3, 230, 40, h);
      expect(x).toBeGreaterThan(last);
      last = x;
    }
  });
});
