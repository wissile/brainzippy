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
import { rewildValley, rvTutorial } from "../../src/games/rewild-valley/definition";
import { BAND, IDEAS, LEVELS, MODE_SKILL, OBJECTIVE, RV_MAX_LEVEL, generateRewildValley, ideaOf } from "../../src/games/rewild-valley/generator";
import { HINT_KEYS, diagnose, explainFor, explainKey, hintFor, ideasOfItem, methodFor, modelSteps, planWhy, praiseFor, rippleOf } from "../../src/games/rewild-valley/hints";
import {
  ALWAYS_BAD, DIRECT_SPECIES, FLOW_CARDS, GAME_OF, HEAT_CASES, type Mode, ORGS, ORG_IDS, type OrgId, RIPPLE_CASES, decadeMean, decayText, directOf, eatersOf, flowCard, fmtNum, foodsOf, gameOf,
  heatText, isDead, isHardBad, meanMistakes, modeOf, normalText, org, passOn, passingPlans, pathsBetween, planCost, planRules, planSpec, predict, riseMistakes, tenthMistakes, webDistance, yearSeries,
} from "../../src/games/rewild-valley/logic";
import { rvBetween, rvIntro, rvOutro } from "../../src/games/rewild-valley/story";
import { type PlanInput, dayWorlds, planDay } from "../../src/daily/planner";
import { emptyDailyLog, type DailyPlanStop } from "../../src/engine/progressSchema";
import { registry } from "../../src/content/registry";
import { allPaths, toPathDef } from "../../src/paths/registry";
import { planWithPath } from "../../src/paths/plan";
import { startWorldIndex } from "../../src/engine/pathProgress";
import voice from "../../src/games/rewild-valley/voice.json";

const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 11);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= RV_MAX_LEVEL; level++) ALL.push(...generateBand(rewildValley, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const KEYPAD: Mode[] = ["tenth", "mean", "rise"];
const CHOICE: Mode[] = ["arrow", "decay", "first", "second", "heat", "missing", "normal", "cold"];
const MATCH: Mode[] = ["roles", "feeds", "sortcf", "wvc"];

describe("registry and definition", () => {
  it("is registered in the nature library, ages 11–14, host Ripple, with Dabble and Brix, its skills and the rv prefix", () => {
    const w = getWorld("rewild-valley")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("nature");
    expect([...w.ages]).toEqual([11, 14]);
    expect(w.characters[0]).toBe("ripple");
    expect(w.characters).toEqual(expect.arrayContaining(["dabble", "brix"]));
    expect(w.maxLevel).toBe(RV_MAX_LEVEL);
    expect(getLibrary("nature")).toBeDefined();
    for (const s of rewildValley.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["rewild-valley"]).toBe("rv");
  });
  it("prerequisites point only at taught skills: inside this world, or Reef Rescue's food chains (assumed by age at 12)", () => {
    const taught = new Set(registry.worlds.flatMap((w) => w.skills));
    for (const s of rewildValley.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(getSkill(q), q).toBeDefined();
        expect(taught.has(q), `${q} is taught by some world`).toBe(true);
        if (!rewildValley.skillIds.includes(q)) {
          expect(q).toBe("nature.web.chain");
          expect(getSkill(q)!.ages[1]).toBeLessThanOrEqual(12);
        }
      }
    expect(getSkill("nature.ecosystem.cycles")!.prerequisites).toEqual(["nature.web.decomposers"]);
    expect(getSkill("nature.conserve.solutions")!.prerequisites).toEqual(["nature.web.change"]);
    expect(getSkill("nature.climate.weather-vs-climate")!.prerequisites).toEqual([]);
  });
  it("a new 13- or 14-year-old's daily plan and Nature path offer Rewild Valley on day one", () => {
    for (const day of ["2026-12-03", "2026-12-04"]) {
      const input: PlanInput = { day, limit: 6, band: [12, 14], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open).toContain("rewild-valley");
      const stored = planDay(input).map((x): DailyPlanStop => ({ w: x.world, k: x.kind, ...(x.options ? { o: x.options } : {}) }));
      const withPath = planWithPath(stored, { world: "rewild-valley", warm: null }, true);
      expect(withPath.some((x) => x.w === "rewild-valley" && x.k !== "pick")).toBe(true);
    }
    const nat = allPaths().find((p) => p.id === "nature")!;
    expect(nat).toBeDefined();
    const def = toPathDef(nat);
    for (const age of [13, 14]) expect(def.worlds[startWorldIndex(def, age)]!.id).toBe("rewild-valley");
  });
  it("the Nature path is live once every age band has a world (integration, D-055)", () => {
    expect(getLibrary("nature")!.path?.live).toBe(true);
  });
  it("has 6–10 levels and exactly one tutorial (difficulty 1: oak, vole, fungus)", () => {
    expect(RV_MAX_LEVEL + 1).toBeGreaterThanOrEqual(6);
    expect(RV_MAX_LEVEL + 1).toBeLessThanOrEqual(10);
    expect(rewildValley.exercises.filter((e) => e.tutorial)).toEqual([rvTutorial]);
    expect(rvTutorial.difficulty).toBe(1);
    expect(rvTutorial.answer).toMatchObject({ kind: "match", pairs: { oak: "producer", vole: "consumer", fungus: "decomposer" } });
    expect(lintExercise(rvTutorial)).toEqual([]);
  });
});

describe("level table: inner games, variety, new ideas and pacing", () => {
  it("every level has 8 slots and closes with the Valley Planner", () => {
    for (const l of LEVELS) {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("plan");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "plan")).toBe(false);
    }
  });
  it("level 0 is one inner game; ≤ 4 of a mode at level 0 and ≤ 3 after; ≥ 2 games from level 1 and ≥ 3 from level 3", () => {
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["web"]));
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
  it("inner games unlock one per level: web (+ planner) → ripple → loops → climate", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("web"), first("plan"), first("ripple"), first("loops"), first("climate")]).toEqual([0, 0, 1, 2, 3]);
  });
  it("the items' own idea tags match the level table (explainKey sees the same ideas)", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= RV_MAX_LEVEL; level++)
        generateBand(rewildValley, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("an all-first-try round meets at most two inner games beyond its level's games, and reaches level + 3 (or the top)", () => {
    const cfg = rewildValley.progression;
    expect(cfg.stepUpAfter).toBe(3);
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= RV_MAX_LEVEL; level++) {
        const round = buildRound(rewildValley, { level, seed });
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
        expect(top, `seed ${seed} L${level}`).toBe(Math.min(RV_MAX_LEVEL + 1, level + 3));
      }
  });
  it("a round mixes item types: at most 4 of one kind, and from level 1 at least two inner games before the finale", () => {
    const cfg = rewildValley.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= RV_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(rewildValley, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const kinds = new Map<string, number>();
          const games = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            kinds.set(modeOf(ex), (kinds.get(modeOf(ex)) ?? 0) + 1);
            if (!ex.closer) games.add(gameOf(ex));
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
          for (const [k, c] of kinds) expect(c, `seed ${seed} L${level} a${attempts} ${k}`).toBeLessThanOrEqual(4);
          if (level >= 1 && attempts === 1) expect(games.size, `seed ${seed} L${level}`).toBeGreaterThanOrEqual(2);
          if (level >= 3 && attempts === 1) expect(games.size, `seed ${seed} L${level}`).toBeGreaterThanOrEqual(3);
        }
  });
  it("Dabble explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = rewildValley.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= RV_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(rewildValley, { level, seed });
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
  it("every item lints, has the declared skill for its mode, the right difficulty, an rv- id and its game as the variety key", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= RV_MAX_LEVEL; level++)
        for (const ex of generateBand(rewildValley, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill for mode`);
          if (!rewildValley.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: skill`);
          if (!/^rv-[a-z0-9]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
          if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= RV_MAX_LEVEL; level++) {
      expect(buildRound(rewildValley, { level, seed: 5 })).toEqual(buildRound(rewildValley, { level, seed: 5 }));
      expect(buildRound(rewildValley, { level, seed: 5 }).exercises).not.toEqual(buildRound(rewildValley, { level, seed: 6 }).exercises);
    }
    expect(generateRewildValley(4, createRng(9), 2)).toEqual(generateRewildValley(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it (accepted alternatives too)", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
      if (ex.answer.kind === "match" && ex.answer.accept) {
        const alt = { ...ex.answer.pairs };
        for (const [i, ts] of Object.entries(ex.answer.accept)) alt[i] = ts[0]!;
        expect(validateAnswer(ex.answer, alt).correct, ex.id).toBe(true);
      }
    }
  });
  it("only the finale is a closer, once per band; at every level and pace it ends the round", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= RV_MAX_LEVEL; level++) expect(generateBand(rewildValley, level, seed, BAND).filter((e) => e.closer).map(modeOf)).toEqual(["plan"]);
    const cfg = rewildValley.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= RV_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(rewildValley, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, cfg);
          }
          expect(modeOf(seq.at(-1)!), `seed ${seed} L${level} a${attempts}`).toBe("plan");
          expect(seq.slice(0, -1).some((e) => modeOf(e) === "plan")).toBe(false);
        }
  });
  it("level 0 starts with the tutorial", () => {
    const round = buildRound(rewildValley, { level: 0, seed: 3 });
    expect(round.exercises[0]!.id).toBe("rv-tutorial-roles");
  });
  it("answer position: the right option appears in every position of every choice mode; bins and cards are shuffled", () => {
    for (const mode of CHOICE) {
      const pos = new Set<number>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; pos.add(a.options.findIndex((o) => o.id === a.correct)); }
      const n = ofMode(mode)[0]!.answer.kind === "choice" ? (ofMode(mode)[0]!.answer as unknown as { options: unknown[] }).options.length : 0;
      expect(pos.size, mode).toBe(n);
    }
    for (const mode of MATCH) {
      const first = new Set<string>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "match") first.add(ex.answer.targets[0]!.id);
      expect(first.size, mode).toBeGreaterThan(1);
    }
    const planPos = new Set<number>();
    for (const ex of ofMode("plan")) if (ex.answer.kind === "set") planPos.add(ex.answer.options.findIndex((o) => o.id === "water-good"));
    expect(planPos.size).toBeGreaterThanOrEqual(6);
  });
});

describe("ecology: every answer comes from the authored fact table", () => {
  it("roles: fungi and soil bacteria are decomposers (earthworms, detritivores, are never sorted or given arrows); plants producers; animals consumers", () => {
    expect(ORGS.map((o) => o.id)).not.toContain("earthworm");
    expect(ORGS.filter((o) => o.role === "decomposer").map((o) => o.id).sort()).toEqual(["bacteria", "fungus"]);
    for (const o of ORGS) {
      if (["fungus", "bacteria"].includes(o.id)) expect(o.role).toBe("decomposer");
      if (["oak", "grass", "algae", "bramble"].includes(o.id)) expect(o.role).toBe("producer");
    }
    for (const ex of [...ofMode("roles"), ...ofMode("feeds")]) {
      if (ex.answer.kind !== "match") throw new Error("match");
      expect(ex.answer.items.map((i) => i.id), ex.id).not.toContain("earthworm");
    }
    // the decay answer credits fungi and bacteria and says worms (detritivores) help; the grammar fits each scene
    for (const sc of [0, 1, 2]) expect(decayText(sc).decompose).toMatch(/^Fungi and bacteria break down .+, worms \(detritivores\) help/);
    expect(decayText(1).vanish).toBe("Over time the branch just disappears");
    expect(decayText(1).sun).toMatch(/^The branch turns into/);
    expect(decayText(0).vanish).toBe("Over time the leaves just disappear");
    for (const ex of ofMode("roles")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      for (const [i, t] of Object.entries(ex.answer.pairs)) expect(org(i)!.role).toBe(t);
      expect(new Set(Object.values(ex.answer.pairs)).size, ex.id).toBe(3);
    }
  });
  it("energy arrows: each eater's accepted sources are exactly its foods among the sources (any dead matter for a decomposer); the reversal trap is there", () => {
    let both = 0;
    for (const ex of ofMode("feeds")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        const dec = org(it.id)!.role === "decomposer";
        const valid = a.targets.filter((t) => org(it.id)!.eats.includes(t.id.slice(2) as OrgId) || (dec && isDead(t.id.slice(2)))).map((t) => t.id).sort();
        if (dec && P(ex, "n") === 3) {
          // H1: both dead-matter sources are on the board and both are right; every living source is a diagnosed trap
          expect(valid, ex.id).toEqual(["f-leaves", "f-log"]);
          both++;
          for (const t of a.targets.filter((t) => !isDead(t.id.slice(2)))) {
            expect(diagnose(ex, { ...a.pairs, [it.id]: t.id }), `${ex.id} ${t.id}`).toBe("feeds.decomposer");
            expect(lines["rv.hint.feeds.decomposer"]!.text).toMatch(/dead matter/);
          }
        }
        expect([a.pairs[it.id], ...(a.accept?.[it.id] ?? [])].sort(), `${ex.id} ${it.id}`).toEqual(valid);
        expect(valid.length).toBeGreaterThanOrEqual(1);
      }
      // a source that eats one of the eaters (drawing that arrow means drawing it backwards)
      expect(a.targets.some((t) => a.items.some((it) => org(t.id.slice(2))?.eats.includes(it.id as OrgId))), ex.id).toBe(true);
      if (P(ex, "n") >= 3) expect(a.items.some((it) => org(it.id)!.role === "decomposer"), ex.id).toBe(true);
    }
    expect(both).toBeGreaterThan(100);
  });
  it("heat: only animals that keep warm (endotherms); no trout (an ectotherm) is told it keeps warm", () => {
    expect(HEAT_CASES.map((c) => c.eater)).toEqual(["vole", "bluetit", "kestrel"]);
    for (const ex of ofMode("heat")) {
      const right = ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id === "heat")!.text! : "";
      expect(right).toMatch(/keeps warm/);
      expect(ex.prompt!.text).not.toMatch(/trout/i);
    }
    expect(heatText(2).stored).toMatch(/kestrel/);
  });
  it("oak: Ripple Effects asks about the oak leaves (leaf damage), never the number of oak trees", () => {
    const oakItems = [...ofMode("first"), ...ofMode("second")].filter((e) => rippleOf(e).t === "oak");
    expect(oakItems.length).toBeGreaterThan(5);
    for (const ex of oakItems) {
      expect(ex.prompt!.text, ex.id).toMatch(/oak leaves/);
      for (const s of modelSteps(ex)) expect(s, ex.id).not.toMatch(/oak trees/i);
    }
    expect(org("oak")!.plural).toBe("oak leaves");
  });
  it("arrows point from food to eater in the fact table", () => {
    for (const ex of ofMode("arrow")) {
      const right = ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id === "right")!.text! : "";
      const [food, eater] = right.split(" → ");
      expect(org(ORGS.find((o) => o.name === eater)!.id)!.eats.map((f) => (f === "leaves" ? "Dead leaves" : f === "log" ? "Fallen log" : org(f)!.name))).toContain(food);
    }
  });
  it("ripple effects: the shortest path to each asked species is unique, one link for `first`, two for `second`", () => {
    for (const c of RIPPLE_CASES) {
      for (const t of c.first) {
        expect(webDistance(c.changed, t), `${c.id} ${t}`).toBe(1);
        expect(pathsBetween(c.changed, t).filter((p) => p.length === 2)).toHaveLength(1);
      }
      for (const t of c.second) {
        expect(webDistance(c.changed, t), `${c.id} ${t}`).toBe(2);
        expect(pathsBetween(c.changed, t).filter((p) => p.length === 3), `${c.id} ${t}`).toHaveLength(1);
      }
    }
  });
  it("ripple effects: a returning predator → fewer prey → more of the prey's food; more prey → more predators", () => {
    expect(predict("kestrel", 1, "vole")).toBe("down");
    expect(predict("kestrel", 1, "grass")).toBe("up");
    expect(predict("kestrel", -1, "vole")).toBe("up");
    expect(predict("kestrel", -1, "grass")).toBe("down");
    expect(predict("vole", 1, "kestrel")).toBe("up");
    expect(predict("vole", 1, "grass")).toBe("down");
    expect(predict("trout", 1, "heron")).toBe("up");
    expect(predict("mayfly", 1, "heron")).toBe("up");
    expect(predict("heron", 1, "mayfly")).toBe("up");
    for (const ex of [...ofMode("first"), ...ofMode("second")]) {
      const r = rippleOf(ex);
      expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(predict(r.changed, r.dir, r.t));
      expect(webDistance(r.changed, r.t)).toBe(modeOf(ex) === "first" ? 1 : 2);
    }
  });
  it("direct links: the right set is every food and predator; the other options are more than two links away", () => {
    for (const x of DIRECT_SPECIES) expect(foodsOf(x).length && eatersOf(x).length, x).toBeTruthy();
    for (const ex of ofMode("direct")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const x = ORG_IDS[P(ex, "x")]!;
      expect([...a.correct].sort()).toEqual(directOf(x).sort());
      for (const o of a.options) if (!a.correct.includes(o.id)) expect(webDistance(x, o.id as OrgId), `${ex.id} ${o.id}`).toBeGreaterThan(2);
      expect(a.options).toHaveLength(5);
    }
  });
  it("about a tenth passes on: whole kJ, one or two steps", () => {
    for (const ex of ofMode("tenth")) {
      expect(num(ex)).toBe(P(ex, "e") / 10 ** P(ex, "steps"));
      expect(Number.isInteger(num(ex))).toBe(true);
      expect(passOn(P(ex, "e"), P(ex, "steps"))).toBe(num(ex));
    }
  });
});

describe("climate: example records", () => {
  it("each decade of the example record averages exactly its stated value, and stays near it", () => {
    for (const ex of [...ofMode("mean"), ...ofMode("cold"), ...ofMode("rise")]) {
      const d = [P(ex, "d1"), P(ex, "d2"), P(ex, "d3")];
      const xs = yearSeries(d[0]!, d[1]!, d[2]!, P(ex, "ns"));
      expect(xs).toHaveLength(30);
      for (let k = 0; k < 3; k++) {
        expect(decadeMean(xs, k), ex.id).toBeCloseTo(d[k]!, 9);
        for (const v of xs.slice(k * 10, k * 10 + 10)) expect(Math.abs(v - d[k]!), ex.id).toBeLessThanOrEqual(6);
      }
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(75);
      expect(Math.max(...xs)).toBeLessThanOrEqual(115);
      expect(d[0]! < d[1]! && d[1]! < d[2]!, `${ex.id}: a warming record`).toBe(true);
    }
  });
  it("the 30-year average is the mean of three equal decades, to one decimal, and isn't the middle decade", () => {
    for (const ex of ofMode("mean")) {
      const s = P(ex, "d1") + P(ex, "d2") + P(ex, "d3");
      expect(num(ex)).toBeCloseTo(s / 30, 9);
      expect(Math.round(num(ex) * 10)).toBeCloseTo(num(ex) * 10, 9);
      expect(num(ex)).not.toBeCloseTo(P(ex, "d2") / 10, 5);
    }
    for (const ex of ofMode("rise")) expect(num(ex)).toBeCloseTo((P(ex, "d3") - P(ex, "d1")) / 10, 9);
  });
  it("labels: every climate item says example data; one-day items carry both directions (a cold day and a hot day)", () => {
    for (const ex of [...ofMode("mean"), ...ofMode("cold"), ...ofMode("rise"), ...ofMode("wvc"), ...ofMode("normal")]) expect(ex.a11yDescription, ex.id).toMatch(/example data/i);
    expect(new Set(ofMode("cold").map((e) => P(e, "hot")))).toEqual(new Set([0, 1]));
    expect(lines["rv.help.normal"]!.text).toMatch(/thirty-year/);
  });
});

describe("Valley Planner: exactly one plan passes", () => {
  it("brute force over every subset: the only passing plan is the answer; ≤ 8 options; budget leaves no room for any extra option", () => {
    for (const ex of ofMode("plan")) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const spec = planSpec(ex);
      const passing = passingPlans(spec);
      expect(passing, ex.id).toHaveLength(1);
      expect([...passing[0]!].sort()).toEqual([...a.correct].sort());
      expect(a.options.length).toBeLessThanOrEqual(8);
      expect(planCost(spec, a.correct)).toBeLessThanOrEqual(spec.budget);
      const others = a.options.filter((o) => !a.correct.includes(o.id));
      for (const o of others) expect(ALWAYS_BAD.has(o.id) || planCost(spec, [...a.correct, o.id]) > spec.budget, `${ex.id} ${o.id}`).toBe(true);
      for (const o of a.correct) expect(o.endsWith("-good")).toBe(true);
    }
  });
  it("needs grow with the level: 3 → 4 (corridor) → 5 (shelter) → 6 (stream); options that need reasoning from level 4; extras at level 7", () => {
    const needs = (lv: number) => new Set(ofMode("plan").filter((e) => P(e, "lv") === lv).map((e) => planSpec(e).needs.length));
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((lv) => [...needs(lv)][0])).toEqual([3, 3, 3, 4, 4, 5, 5, 6]);
    const hardSeen = new Set<string>();
    for (const ex of ofMode("plan")) {
      const opts = planSpec(ex).options;
      expect(opts.some((o) => o.startsWith("extra-")), ex.id).toBe(P(ex, "lv") >= 7);
      expect(opts.some(isHardBad), ex.id).toBe(P(ex, "lv") >= 4);
      for (const o of opts.filter(isHardBad)) hardSeen.add(o);
      // the meadow pair differs only in how it is mown
      if (opts.includes("native-mow")) expect(ex.answer.kind === "set" && ex.answer.options.find((o) => o.id === "native-good")!.text).toMatch(/mown once in late summer/);
    }
    expect([...hardSeen].sort()).toEqual(["corridor-fence", "native-mow", "water-drain"]);
  });
  it("options that need reasoning are diagnosed: road-drain pond, weekly mowing, a fence for a corridor", () => {
    const seen = new Set<string>();
    for (const ex of ofMode("plan").filter((e) => P(e, "lv") >= 4)) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const spec = planSpec(ex);
      if (spec.options.includes("water-drain")) { seen.add("drain"); expect(planWhy(ex, [...a.correct.filter((o) => o !== "water-good"), "water-drain"])).toBe("plan.drain"); expect(planRules(spec, [...a.correct, "water-drain"]).find((r) => r.rule === "water")!.ok).toBe(false); }
      if (spec.options.includes("native-mow")) { seen.add("mow"); expect(planWhy(ex, [...a.correct, "native-mow"])).toBe("plan.mowing"); expect(planRules(spec, [...a.correct, "native-mow"]).find((r) => r.rule === "native")!.ok).toBe(false); }
      if (spec.options.includes("corridor-fence")) { seen.add("fence"); expect(planWhy(ex, [...a.correct.filter((o) => o !== "corridor-good"), "corridor-fence"])).toBe("plan.fence"); }
    }
    expect([...seen].sort()).toEqual(["drain", "fence", "mow"]);
  });
  it("the checklist marks the broken rule for typical mistakes", () => {
    for (const ex of ofMode("plan").slice(0, 60)) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const spec = planSpec(ex);
      expect(planRules(spec, a.correct).every((r) => r.ok)).toBe(true);
      const noWater = a.correct.filter((o) => o !== "water-good");
      expect(planRules(spec, noWater).find((r) => r.rule === "water")!.ok).toBe(false);
      expect(planWhy(ex, noWater)).toMatch(/plan\.(noWater|hilltop)/);
    }
  });
});

describe("diagnosed first-miss hints", () => {
  it("every typical keypad mistake is wrong, typable (≤ 6 digits, ≤ 2 decimals) and gets its own diagnosed line", () => {
    for (const ex of ALL.filter((e) => KEYPAD.includes(modeOf(e)))) {
      const mistakes = modeOf(ex) === "tenth" ? tenthMistakes(P(ex, "e"), P(ex, "steps")) : modeOf(ex) === "mean" ? meanMistakes(P(ex, "d1"), P(ex, "d2"), P(ex, "d3")) : riseMistakes(P(ex, "d1"), P(ex, "d2"), P(ex, "d3"));
      expect(mistakes.length, ex.id).toBeGreaterThan(0);
      for (const m of mistakes) {
        expect(validateAnswer(ex.answer, m.value).correct, `${ex.id} ${m.value}`).toBe(false);
        const [i, d = ""] = String(m.value).split(".");
        expect(i!.length + d.length, `${ex.id} ${m.value}`).toBeLessThanOrEqual(modeOf(ex) === "tenth" ? 6 : 4);
        expect(d.length).toBeLessThanOrEqual(2);
        const line = hintFor({ exercise: ex, lastAnswer: m.value });
        expect(line, `${ex.id} ${m.value}`).toBe(`rv.hint.${modeOf(ex)}.${m.why}`);
        expect(lines[line], line).toBeDefined();
      }
    }
  });
  it("the brief's named misconceptions are diagnosed", () => {
    const tenth = ofMode("tenth").find((e) => P(e, "steps") === 2)!;
    expect(hintFor({ exercise: tenth, lastAnswer: P(tenth, "e") })).toBe("rv.hint.tenth.allPassed"); // energy recycled / all passed on
    const heat = ofMode("heat")[0]!;
    expect(hintFor({ exercise: heat, lastAnswer: "recycled" })).toBe("rv.hint.heat.recycled"); // energy is recycled like matter
    const first = ofMode("first").find((e) => !rippleOf(e).isFood)!;
    expect(hintFor({ exercise: first, lastAnswer: "same" })).toBe("rv.hint.first.samePred"); // only the eaten animal is affected
    const cold = ofMode("cold").find((e) => !P(e, "hot"))!;
    expect(hintFor({ exercise: cold, lastAnswer: "cooling" })).toBe("rv.hint.cold.cooling"); // one cold day disproves warming
    const decay = ofMode("decay")[0]!;
    expect(hintFor({ exercise: decay, lastAnswer: "vanish" })).toBe("rv.hint.decay.vanish"); // dead things just disappear
    const plan = ofMode("plan")[0]!;
    if (plan.answer.kind !== "set") throw new Error("set");
    expect(hintFor({ exercise: plan, lastAnswer: [...plan.answer.correct, "native-bad"] })).toBe("rv.hint.plan.invasive"); // any planting helps
  });
  it("every wrong choice, sort, tick set and plan gets a line for its own game", () => {
    const fam: Record<Mode, string[]> = {
      roles: ["roles"], feeds: ["feeds"], arrow: ["arrow"], decay: ["decay"], first: ["first"], direct: ["direct"], second: ["second"], sortcf: ["sortcf"], heat: ["heat"],
      missing: ["missing"], tenth: ["tenth"], wvc: ["wvc"], normal: ["normal"], mean: ["mean"], cold: ["cold", "hot"], rise: ["rise"], plan: ["plan"],
    };
    const check = (ex: Exercise, value: unknown) => {
      const line = hintFor({ exercise: ex, lastAnswer: value as never });
      expect(lines[line], `${ex.id} ${JSON.stringify(value)} → ${line}`).toBeDefined();
      expect(line.startsWith("rv.hint."), `${ex.id} ${JSON.stringify(value)} undiagnosed`).toBe(true);
      expect(fam[modeOf(ex)].includes(line.split(".")[2]!), `${ex.id}: ${line}`).toBe(true);
    };
    for (const ex of ALL) {
      const a = ex.answer;
      if (a.kind === "choice") {
        for (const o of a.options.filter((o) => o.id !== a.correct)) check(ex, o.id);
      } else if (a.kind === "match") {
        for (const it of a.items) {
          const right = [a.pairs[it.id], ...(a.accept?.[it.id] ?? [])];
          for (const t of a.targets.filter((t) => !right.includes(t.id))) check(ex, { ...a.pairs, [it.id]: t.id });
        }
      } else if (a.kind === "set") {
        for (const o of a.options.filter((o) => !a.correct.includes(o.id))) check(ex, [...a.correct, o.id]);
        for (const c of a.correct) check(ex, a.correct.filter((x) => x !== c));
      }
    }
  });
  it("energy arrows drawn backwards are diagnosed as reversed; roles name the true group", () => {
    let seen = 0;
    for (const ex of ofMode("feeds")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      for (const it of a.items) {
        const back = a.targets.find((t) => org(t.id.slice(2))?.eats.includes(it.id as OrgId));
        if (!back) continue;
        seen++;
        expect(diagnose(ex, { ...a.pairs, [it.id]: back.id })).toBe("feeds.reversed");
      }
    }
    expect(seen).toBeGreaterThan(50);
    const fungus = ofMode("roles").find((e) => e.answer.kind === "match" && "fungus" in e.answer.pairs)!;
    if (fungus.answer.kind !== "match") throw new Error("match");
    expect(diagnose(fungus, { ...fungus.answer.pairs, fungus: "producer" })).toBe("roles.fungusPlant");
  });
  it("direct links: missing the predator or the food, or ticking a far one, each has its line", () => {
    for (const ex of ofMode("direct").slice(0, 40)) {
      const a = ex.answer;
      if (a.kind !== "set") throw new Error("set");
      const x = ORG_IDS[P(ex, "x")]!;
      expect(diagnose(ex, a.correct.filter((c) => !eatersOf(x).includes(c as OrgId)))).toBe("direct.predator");
      expect(diagnose(ex, a.correct.filter((c) => !foodsOf(x).includes(c as OrgId)))).toBe("direct.food");
    }
  });
  it("hint texts name the misconception (unit-tested text, not only ids), and every hint key has a line", () => {
    for (const k of HINT_KEYS) expect(lines[`rv.hint.${k}`], k).toBeDefined();
    const t = (k: string) => lines[`rv.hint.${k}`]!.text.toLowerCase();
    expect(t("roles.fungusPlant")).toContain("aren't plants");
    expect(t("feeds.reversed")).toContain("from the food to the eater");
    expect(t("arrow.both")).toContain("doesn't go round");
    expect(t("decay.vanish")).toContain("don't just disappear");
    expect(t("decay.roots")).toContain("not food");
    expect(t("first.samePred")).toContain("isn't only the eaten animal");
    expect(t("second.same")).toContain("passes along");
    expect(t("direct.predator")).toContain("predators");
    expect(t("sortcf.energyCycles")).toContain("isn't recycled");
    expect(t("heat.recycled")).toContain("energy isn't");
    expect(t("missing.vanish")).toContain("aren't made or destroyed");
    expect(t("tenth.allPassed")).toContain("not all");
    expect(t("tenth.lost")).toContain("leaves as heat");
    expect(t("wvc.weather")).toContain("weather");
    expect(t("normal.short")).toContain("thirty years");
    expect(t("mean.middleDecade")).toContain("add all three");
    expect(t("cold.cooling")).toContain("one cold day is weather");
    expect(t("cold.noCold")).toContain("cold days still happen");
    expect(t("hot.cooling")).toContain("isn't proof");
    expect(t("plan.invasive")).toContain("invasive");
    expect(t("plan.invasive")).toContain("native");
    expect(t("plan.splitPath")).toContain("quiet middle");
    expect(t("plan.roadHedge")).toContain("doesn't join the wood to the meadow");
    expect(t("plan.roadHedge")).not.toContain("links nothing");
    expect(t("roles.producer")).not.toContain("green leaves"); // fits stream algae too, and asks rather than tells
    expect(t("roles.producer")).toContain("which group");
    expect(t("first.sameFood")).toContain("if the number of eaters changes");
    expect(t("tenth.lostTwice")).toContain("took away a tenth");
    expect(t("tenth.twoTenths")).toContain("isn't two tenths");
    expect(t("mean.div30")).toContain("divide their total by three");
    expect(t("sortcf.both")).toContain("eats another");
    expect(t("decay.vanish")).not.toMatch(/fungi, bacteria and worms/);
    // weather/climate cards aren't marked after a miss, so its hints never point at "that" card
    expect(t("wvc.weather")).not.toMatch(/^that/);
    expect(t("wvc.climate")).not.toMatch(/^that/);
    expect(t("plan.hilltop")).toContain("drains away");
    expect(t("plan.roadHedge")).toContain("join two habitats");
    expect(t("plan.tidy")).toContain("dead wood");
    // no hint tells the child to press a control by name that could be disabled
    for (const k of HINT_KEYS) expect(t(k), k).not.toMatch(/press (done|check)|run the check/);
    // hints for one game never borrow another game's words
    for (const k of HINT_KEYS.filter((k) => k.startsWith("plan."))) expect(t(k), k).not.toMatch(/arrow|decade|kj/);
    for (const k of HINT_KEYS.filter((k) => /^(mean|rise|cold|hot|wvc|normal)\./.test(k))) expect(t(k), k).not.toMatch(/arrow|predator|budget/);
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of [...ALL, rvTutorial]) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const l of praiseFor(ex)) expect(lines[l], l).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(10);
      const steps = modelSteps(ex);
      expect(steps.length, ex.id).toBeGreaterThanOrEqual(2);
      expect(steps.length).toBeLessThanOrEqual(5);
      for (const s of steps) expect(s.length, `${ex.id}: ${s}`).toBeLessThanOrEqual(140);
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
      if (a.kind === "numeric") expect(new RegExp(`(^|[^\\d.])${String(a.value).replace(".", "\\.")}([^\\d.]|$)`).test(ex.a11yDescription.replace(/\b(1991|2000|2001|2010|2011|2020)\b/g, "")), `${ex.id}: ${ex.a11yDescription}`).toBe(false);
      if (a.kind === "choice") {
        const right = a.options.find((o) => o.id === a.correct)!.text!;
        expect(ex.a11yDescription.includes(right), ex.id).toBe(false);
      }
    }
    const t = ofMode("tenth")[0]!;
    expect(t.a11yDescription).toContain(`${P(t, "e")} kilojoules`);
    const m = ofMode("mean")[0]!;
    expect(m.a11yDescription).toContain((P(m, "d1") / 10).toFixed(1));
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 4 outro beats (one on climate action), between lines at 2, 4, 6 — all voiced", () => {
    expect(rvIntro).toHaveLength(4);
    expect(rvOutro).toHaveLength(4);
    expect(rvOutro.map((b) => b.line)).toContain("rv.story.outroClimate");
    expect(lines["rv.story.outroClimate"]!.text).toMatch(/store carbon/);
    expect(lines["rv.story.between4"]!.text).not.toEqual(lines["rv.story.outro1"]!.text);
    expect(Object.keys(rvBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...rvIntro, ...rvOutro, ...Object.values(rvBetween)]) expect(lines[b.line], b.line).toBeDefined();
  });
  it("every prompt line exists; lines are prefixed rv., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of [...ALL, rvTutorial]) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("rv."), id).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(24);
      expect(/\b(smart|genius|clever|brilliant|fast|quick|speedy)\b/i.test(l.text), id).toBe(false);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
      expect(l.vary, id).toBeUndefined();
    }
  });
  it("simplifications are labelled: example data, fictional budget, simplified web model, rule-of-thumb tenth", () => {
    for (const ex of ofMode("plan")) expect(ex.prompt!.text, ex.id).toMatch(/fictional/);
    for (const ex of ofMode("tenth")) expect(ex.a11yDescription, ex.id).toMatch(/rule of thumb/);
    for (const ex of ofMode("tenth")) expect(ex.prompt!.text, ex.id).toMatch(/example numbers/);
    for (const ex of [...ofMode("first"), ...ofMode("second")]) expect(ex.prompt!.text, ex.id).toMatch(/food web model/);
    const pd = getWorld("rewild-valley")!.parentDescription;
    expect(pd).toMatch(/fictional/);
    expect(pd).toMatch(/example/);
    expect(pd).toMatch(/simplified/);
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill and a review-flag section", () => {
    const doc = readFileSync("docs/worlds/rewild-valley.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Web Weaver", "Ripple Effects", "Loops & Flows", "Climate Station", "Valley Planner"]) expect(doc).toContain(g);
    for (const s of rewildValley.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/## Review flags/);
    expect(doc).toMatch(/example data/i);
    expect(doc).toMatch(/WMO/);
  });
});

describe("review fixes (science and content review, QA review)", () => {
  it("M2: two-step tenth mistakes and the mean ÷ 30 mistake have their own lines", () => {
    for (const ex of ofMode("tenth").filter((e) => P(e, "steps") === 2)) {
      const e = P(ex, "e");
      expect(diagnose(ex, Math.round(e * 0.81 * 100) / 100), ex.id).toBe("tenth.lostTwice");
      expect(diagnose(ex, e * 0.2), ex.id).toBe("tenth.twoTenths");
      expect(diagnose(ex, e * 0.9), ex.id).toBe("tenth.lost");
    }
    for (const ex of ofMode("mean")) {
      const sum = P(ex, "d1") + P(ex, "d2") + P(ex, "d3");
      expect(diagnose(ex, Math.round(sum / 3) / 100), ex.id).toBe("mean.div30");
      expect(diagnose(ex, Math.round(sum / 30) / 10), ex.id).toBe("mean.div30");
    }
  });
  it("M2: a producer sorted wrongly gets a question that fits any producer (stream algae included)", () => {
    const algae = ofMode("roles").find((e) => e.answer.kind === "match" && "algae" in e.answer.pairs)!;
    if (algae.answer.kind !== "match") throw new Error("match");
    expect(hintFor({ exercise: algae, lastAnswer: { ...algae.answer.pairs, algae: "consumer" } })).toBe("rv.hint.roles.producer");
    expect(lines["rv.hint.roles.producer"]!.text).toBe("Does it make its own food from sunlight? Which group does that?");
  });
  it("M2: praise fits each item (decay, direct links, heat, missing, weather/climate and the normal have their own)", () => {
    const want: Partial<Record<Mode, string>> = { decay: "rv.praise.decay", direct: "rv.praise.direct", heat: "rv.praise.heat", missing: "rv.praise.missing", wvc: "rv.praise.wvc", normal: "rv.praise.normal", cold: "rv.praise.climate", roles: "rv.praise.roles" };
    for (const [mode, line] of Object.entries(want)) for (const ex of ofMode(mode as Mode).slice(0, 5)) expect(praiseFor(ex), ex.id).toEqual([line]);
    // the "long record" praise only where a record is on screen
    expect(lines["rv.praise.climate"]!.text).toMatch(/long record/);
    for (const m of ["wvc", "normal"] as Mode[]) for (const ex of ofMode(m).slice(0, 3)) expect(praiseFor(ex)).not.toContain("rv.praise.climate");
  });
  it("M4: matter/energy has a third bin, both, with one feeding card per item; every misplacement has a fitting line", () => {
    for (const ex of ofMode("sortcf")) {
      const a = ex.answer;
      if (a.kind !== "match") throw new Error("match");
      expect(a.targets.map((t) => t.id).sort(), ex.id).toEqual(["both", "energy", "matter"]);
      expect(Object.values(a.pairs).filter((f) => f === "both"), ex.id).toHaveLength(1);
      expect(new Set(Object.values(a.pairs)).size, ex.id).toBe(3);
      for (const it of a.items) {
        const flow = flowCard(it.id)!.flow;
        for (const t of a.targets.filter((t) => t.id !== flow)) {
          const d = diagnose(ex, { ...a.pairs, [it.id]: t.id });
          expect(d, `${ex.id} ${it.id}→${t.id}`).toBe(flow === "both" ? "sortcf.both" : t.id === "both" ? (flow === "energy" ? "sortcf.energyBoth" : "sortcf.matterBoth") : flow === "energy" ? "sortcf.energyCycles" : "sortcf.matterFlows");
        }
      }
    }
    // matter cards only follow atoms (no feeding), so none reads as "both"; feeding cards say who eats whom
    for (const c of FLOW_CARDS.filter((c) => c.flow === "matter")) expect(c.text, c.id).not.toMatch(/\b(eats?|catches)\b/);
    for (const c of FLOW_CARDS.filter((c) => c.flow === "both")) expect(c.text, c.id).toMatch(/\b(eats|catches)\b/);
    expect(FLOW_CARDS.find((c) => c.id === "e-vole")!.text).toContain("uses energy from its food");
  });
  it("Low: the decomposer's arrow first appears at the level where energy arrows are new (counted as part of that idea)", () => {
    const firstDecomposer = LEVELS.findIndex((l) => l.slots.some((s) => s.mode === "feeds" && s.n >= 3));
    const feedsNew = IDEAS.findIndex((i) => i.includes("feeds"));
    expect(firstDecomposer).toBe(feedsNew);
    expect(lines["rv.help.feeds"]!.text).toMatch(/decomposer's arrow starts at dead matter/);
    for (const i of IDEAS) expect(i.length).toBeLessThanOrEqual(3);
  });
  it("Low: timeline wording, the climate simplification, the carbon loop and credits", () => {
    expect(normalText(2).short).toContain("2018–2020");
    expect(normalText(2).normal).toContain("1991–2020");
    expect(normalText(0).short).toContain("2018–2020");
    for (const ex of ofMode("wvc").slice(0, 5)) expect(ex.answer.kind === "match" && ex.answer.targets.find((t) => t.id === "climate")!.text).toMatch(/averages and usual range/);
    for (const ex of ofMode("plan")) {
      expect(ex.a11yDescription, ex.id).not.toMatch(/\b1 credits\b/);
      if (ex.answer.kind === "set") for (const o of ex.answer.options) if (P(ex, `c:${o.id}`) === 1) expect(ex.a11yDescription).toContain(`${o.text}, 1 credit;`.replace(/;$/, ""));
    }
  });
  it("QA 8: no yearly value of a mean item's record equals its 30-year average (the data table can't leak the answer)", () => {
    for (const ex of ofMode("mean")) {
      const xs = yearSeries(P(ex, "d1"), P(ex, "d2"), P(ex, "d3"), P(ex, "ns"));
      expect(xs.includes((P(ex, "d1") + P(ex, "d2") + P(ex, "d3")) / 3), ex.id).toBe(false);
    }
  });
});
