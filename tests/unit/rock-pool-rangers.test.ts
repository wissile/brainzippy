import { describe, expect, it } from "vitest";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { VOICE_LINES, renderLine, voiceKey } from "../../src/audio/voiceLines";
import { getSkill, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { createRng } from "../../src/engine/rng";
import { buildRound, generateBand } from "../../src/engine/round";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { rangersTutorial, rockPoolRangers } from "../../src/games/rock-pool-rangers/definition";
import {
  ACTIONS, ACTION_PAIRS, ACT_PAGE, BAND, CHAINS, CREATURES, EATS, FISH, GAME_OF, GUIDE_FACTS, GUIDE_IDS, HIDERS, INTRO, LOOKALIKE, NEW_VARIETY, POOL_KINDS, RP_LEVELS, RP_MAX_LEVEL, SAME, SAFETY_PAIRS, SKILL, TIDE_OPTIONS,
  WAY_ANIMAL, WAY_OF, WET_TRIPLES, animalOf, chainOf, eaterOf, formOf, generateRockPoolRangers, hideWord, hiderOf, kindsArt, nameOf, pageOf, parseHide, parsePool, tideQOf, varietyOf,
  type Form, type Game,
} from "../../src/games/rock-pool-rangers/generator";
import {
  EXPLAIN, alongSayFor, alongStepsFor, diagnoseChain, diagnoseCompare, diagnoseFish, diagnoseHide, diagnoseKinds, diagnoseLegs, diagnosePromise, diagnoseShell, diagnoseWet,
  explainFor, firstWrongLink, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor,
} from "../../src/games/rock-pool-rangers/logic";
import { STORY_BETWEEN, factAfter, fitGrid, type GuideState } from "../../src/games/rock-pool-rangers/shared";
import { chipSize } from "../../src/games/rock-pool-rangers/Sort";
import voice from "../../src/games/rock-pool-rangers/voice.json";

const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= RP_MAX_LEVEL; level++) all.push(...generateBand(rockPoolRangers, level, seed, BAND));
const findForm = (f: Form, pick: (e: Exercise) => boolean = () => true) => byForm(f).find(pick)!;
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byForm = (f: Form) => all.filter((e) => formOf(e) === f);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `(missing ${id})`;
const choiceOf = (ex: Exercise) => { if (ex.answer.kind !== "choice") throw new Error(`${ex.id}: choice`); return ex.answer; };
const matchOf = (ex: Exercise) => { if (ex.answer.kind !== "match") throw new Error(`${ex.id}: match`); return ex.answer; };
const gamesAt = (l: number) => new Set(RP_LEVELS[l]!.forms.map((f) => GAME_OF[f]));
const artOf = (ex: Exercise, id: string) => {
  const a = ex.answer;
  const list = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? a.items : a.kind === "sequence" ? a.pieces : [];
  return list.find((o) => o.id === id)?.art;
};
const lines = voice.lines as Record<string, { text: string; vary?: Record<string, string[]>; speaker?: string }>;

describe("Rock Pool Rangers: registry, skills and day one", () => {
  it("is registered in the nature library, ages 5–8, host Ripple (helper Dabble, cameo Yonder), with its skills and the rp prefix", () => {
    const w = getWorld("rock-pool-rangers")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("nature");
    expect([...w.ages]).toEqual([5, 8]);
    expect(w.characters).toEqual(["ripple", "dabble", "yonder"]);
    expect(w.maxLevel).toBe(RP_MAX_LEVEL);
    expect([...w.skills].sort()).toEqual([...rockPoolRangers.skillIds].sort());
    for (const s of rockPoolRangers.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["rock-pool-rangers"]).toBe("rp");
    for (const ex of all.slice(0, 200)) expect(ex.id.startsWith("rp-")).toBe(true);
  });

  it("prerequisites point only to skills this world teaches, so nothing outside can lock it", () => {
    const outside = new Set<string>();
    for (const s of rockPoolRangers.skillIds)
      for (const q of getSkill(s)!.prerequisites) {
        expect(getSkill(q), q).toBeDefined();
        if (!rockPoolRangers.skillIds.includes(q)) outside.add(q);
      }
    expect([...outside]).toEqual([]);
    expect(getSkill(SKILL.pool)!.prerequisites).toEqual([SKILL.needs]);
    expect(getSkill(SKILL.kinds)!.prerequisites).toEqual([SKILL.needs]);
    // every skill the world lists is really practised by some item
    const used = new Set(all.map((e) => e.skillId));
    for (const s of rockPoolRangers.skillIds) expect(used.has(s), s).toBe(true);
  });

  it("a new 5-, 6-, 7- or 8-year-old's daily plan can open the world (no other world's level needed)", () => {
    for (const band of [[5, 8], [6, 8], [3, 5], [7, 8]] as const) {
      const input: PlanInput = { day: "2026-12-03", limit: 6, band: [band[0], band[1]], worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      if (band[1] >= 5 && band[0] <= 8) expect(dayWorlds(input).open, `${band}`).toContain("rock-pool-rangers");
    }
  });

  it("the world reuses habitat.needs and declares four skills of its own, incl. the 5–8 intro nature.web.food-eater (not web.chain)", async () => {
    const pack = (await import("../../src/content/packs/rock-pool-rangers/index")).default;
    expect(pack.skills!.map((s) => s.id).sort()).toEqual(["nature.diversity.habitats", "nature.ocean.pool", "nature.ocean.tides", "nature.web.food-eater"]); // nature.conserve.care: declared once, in riverbank-homes (D-055)
    const fe = pack.skills!.find((s) => s.id === "nature.web.food-eater")!;
    expect([...fe.ages]).toEqual([5, 8]);
    expect(fe.topic).toBe("nature.web");
    expect(fe.prerequisites).toEqual([]);
    expect(rockPoolRangers.skillIds).not.toContain("nature.web.chain");
    for (const ex of all) if (formOf(ex) === "eats" || formOf(ex) === "chain") expect(ex.skillId, ex.id).toBe(SKILL.foodEater);
    expect(pack.topics!.map((t) => t.id).sort()).toEqual(["nature.ocean"]); // nature.conserve and nature.diversity: declared in riverbank-homes (D-055)
    expect(pack.skills!.find((s) => s.id === "nature.ocean.tides")!.objective).toMatch(/simplified/);
  });
});

describe("Rock Pool Rangers: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (which one has a shell?) that lints", () => {
    expect(RP_LEVELS).toHaveLength(8);
    expect(rockPoolRangers.progression.maxLevel).toBe(7);
    expect(rockPoolRangers.progression.roundLength).toBe(BAND);
    expect(rockPoolRangers.exercises.filter((e) => e.tutorial)).toEqual([rangersTutorial]);
    expect(rangersTutorial.difficulty).toBe(1);
    expect(lintExercise(rangersTutorial)).toEqual([]);
    expect(formOf(rangersTutorial)).toBe("shell1");
  });

  it("the level table is the one the world doc describes (docs = code)", () => {
    expect(RP_LEVELS.map((l) => l.forms.join(" "))).toEqual([
      "shell1 shell shell1 shell shell1 shell shell1",
      "fish1 shell1 shell fish1 shell shell1 shell",
      "hide fish1 shell hide shell1 fish1 shell",
      "kinds legs hide fish1 shell kinds legs",
      "eats fishes kinds legs hide shell fish1",
      "chain tide wet eats fishes kinds legs",
      "compare chain tide legs fishes eats kinds",
      "chain compare fishes tide legs kinds wet",
    ]);
    for (const l of RP_LEVELS) expect(l.forms).toHaveLength(BAND - 1);
    expect(RP_LEVELS.map((l) => l.shell)).toEqual([3, 3, 3, 4, 4, 4, 4, 4]);
    expect(RP_LEVELS.map((l) => l.legs)).toEqual([3, 3, 3, 3, 3, 4, 4, 4]);
    expect(RP_LEVELS.map((l) => l.fishes)).toEqual([5, 5, 5, 5, 5, 5, 6, 6]);
    expect(RP_LEVELS.map((l) => l.promise)).toEqual([3, 3, 3, 3, 4, 4, 5, 5]);
    expect(RP_LEVELS.map((l) => `${l.kinds.min}-${l.kinds.max}/${l.kinds.animals}`)).toEqual(["2-3/6", "2-3/6", "2-3/6", "2-3/6", "2-3/6", "3-4/7", "3-4/7", "3-5/8"]);
    expect(RP_LEVELS.map((l) => l.same)).toEqual([false, false, false, false, false, false, false, true]);
    expect(RP_LEVELS.map((l) => l.chain4)).toEqual([false, false, false, false, false, false, false, true]);
  });

  it("level 0 is one inner game (+ the finale); each level unlocks at most one new inner game (its form first), ≤ 3 new forms; all five by level 4", () => {
    expect([...gamesAt(0)]).toEqual(["guide-sort"]);
    for (let l = 1; l <= RP_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[RP_LEVELS[l]!.forms[0]!], `level ${l} starts with its new game`).toBe(added[0]);
      const newForms = new Set(RP_LEVELS[l]!.forms.filter((f) => !RP_LEVELS.slice(0, l).some((p) => p.forms.includes(f))));
      // ≤ 2 new forms, except level 5 (chains, the tide, and the stay-wet match, a harder form of a level-2 idea)
      expect(newForms.size, `level ${l}`).toBeLessThanOrEqual(l === 5 ? 3 : 2);
      for (const f of newForms) expect(INTRO[f]).toBe(l);
    }
    const seen = new Set<Game>();
    for (let l = 0; l <= 4; l++) for (const g of gamesAt(l)) seen.add(g);
    expect(seen.size).toBe(5);
    const used = new Set(RP_LEVELS.flatMap((l) => l.forms));
    for (const f of ["shell1", "shell", "legs", "fish1", "fishes", "hide", "tide", "wet", "kinds", "compare", "eats", "chain"] as Form[]) expect(used.has(f), f).toBe(true);
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 5–8, difficulty = level + 1, an unlocked form, a variety key`, () => {
    const problems: string[] = [];
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!rockPoolRangers.skillIds.includes(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 5 || ex.ages[1] !== 8) problems.push(`${ex.id}: ages`);
      const f = formOf(ex);
      if (f !== "promise" && !RP_LEVELS[levelOf(ex)]!.forms.includes(f)) problems.push(`${ex.id}: form not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (f === "promise") || !!ex.closer !== (f === "promise")) problems.push(`${ex.id}: closer placement`);
      if (ex.variety !== varietyOf(f, levelOf(ex)) || ex.variety !== (f !== "promise" && INTRO[f] === levelOf(ex) ? NEW_VARIETY : f)) problems.push(`${ex.id}: variety`);
      if (!GUIDE_FACTS[pageOf(ex)]) problems.push(`${ex.id}: no field-guide page`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= RP_MAX_LEVEL; level++) for (const ex of buildRound(rockPoolRangers, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= RP_MAX_LEVEL; level++) {
      expect(buildRound(rockPoolRangers, { level, seed: 9 })).toEqual(buildRound(rockPoolRangers, { level, seed: 9 }));
      expect(buildRound(rockPoolRangers, { level, seed: 9 }).exercises).not.toEqual(buildRound(rockPoolRangers, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) expect(generateRockPoolRangers(level, createRng(42), i)).toEqual(generateRockPoolRangers(level, createRng(42), i));
    }
    expect(generateRockPoolRangers(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generateRockPoolRangers(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("a played round mixes inner games, never repeats one form more than four times, and always ends with the Ranger's Promise", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= RP_MAX_LEVEL; level++) for (const pattern of [[1], [2], [3]] as const) {
      const round = buildRound(rockPoolRangers, { level, seed });
      let p = initialProgression(rockPoolRangers.progression, level + 1);
      const forms: Form[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, rockPoolRangers.progression)!;
        forms.push(formOf(ex));
        const attempts = pattern[0];
        p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: 0 }, rockPoolRangers.progression);
      }
      expect(forms.at(-1), `L${level} s${seed}`).toBe("promise");
      expect(forms.slice(0, -1)).not.toContain("promise");
      const counts = new Map<Form, number>();
      for (const f of forms) counts.set(f, (counts.get(f) ?? 0) + 1);
      expect(Math.max(...counts.values()), `L${level} s${seed}: ${forms.join(",")}`).toBeLessThanOrEqual(4);
      expect(new Set(forms.map((f) => GAME_OF[f])).size).toBeGreaterThanOrEqual(2);
    }
  });

  it("stepUpAfter 3: a first-try round meets at most two new inner games (each explained) and still reaches level + 3", () => {
    expect(rockPoolRangers.progression.stepUpAfter).toBe(3);
    for (let level = 0; level <= RP_MAX_LEVEL; level++) for (const seed of [1, 2, 3]) {
      const round = buildRound(rockPoolRangers, { level, seed });
      let p = initialProgression(rockPoolRangers.progression, level + 1);
      const games = new Set<Game>();
      let top = 0;
      const played: Exercise[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, rockPoolRangers.progression)!;
        games.add(GAME_OF[formOf(ex)]);
        top = Math.max(top, ex.difficulty);
        // the runner explains a form the first time it appears in the round
        const firstOfForm = !played.some((e) => formOf(e) === formOf(ex));
        expect(shouldExplain(ex, [...played.map((e) => e.id), ex.id], round.exercises, k, innerGameKey)).toBe(k === 0 || firstOfForm);
        played.push(ex);
        p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, rockPoolRangers.progression);
      }
      const fresh = [...games].filter((g) => g !== "rangers-promise" && !gamesAt(level).has(g));
      expect(fresh.length, `L${level}`).toBeLessThanOrEqual(2);
      expect(top).toBe(Math.min(RP_MAX_LEVEL + 1, level + 3));
    }
  });
});

describe("Rock Pool Rangers: content is right and unambiguous at every level", () => {
  it("accuracy: 'sea star' (never starfish); anemones are animals; crab legs are never counted; tides 'about twice a day'", () => {
    const everything = JSON.stringify(voice) + JSON.stringify(all.map((e) => [e.prompt, e.a11yDescription, e.objective, e.answer])) + JSON.stringify(GUIDE_FACTS);
    expect(everything.toLowerCase()).not.toContain("starfish");
    expect(GUIDE_FACTS.anemone).toMatch(/is an animal/);
    expect(everything).not.toMatch(/how many legs|count the legs|\b(8|10|eight|ten) legs/i);
    expect(text("rp.say.tide.twice")).toBe("About twice a day.");
    // the tide page's fact is read aloud, so it must not give the "how often" answer away
    expect(GUIDE_FACTS.tide).not.toMatch(/twice|a day/);
    // jellyfish safety (M2): never touch one; a promise pair says so, with a hint
    expect(GUIDE_FACTS.jelly).toBe("A jellyfish is not a fish. Never touch one: it can sting!");
    expect(ACTIONS.jellylook!.ok && !ACTIONS.jellypoke!.ok && ACTIONS.jellylook!.safety && ACTIONS.jellypoke!.safety).toBe(true);
    expect(ACTION_PAIRS).toContainEqual(["jellylook", "jellypoke"]);
    expect(text("rp.hint.act.jellypoke")).toMatch(/never touch a jellyfish/i);
    expect(ACTIONS.limpet!.ok).toBe(false);
    // the limpet lifts its shell (it does not open "wide")
    expect(hideWord("limpet", "sun")).toBe("Lifts its shell in the sun");
    // safety and care: grown-up, slippery rocks, rocks back, empty shells are hermit crab homes, food → eater arrows
    expect(ACTIONS.grownup!.ok && ACTIONS.walk!.ok && ACTIONS.rockback!.ok && ACTIONS.shellsleave!.ok).toBe(true);
    expect(ACTIONS.alone!.ok || ACTIONS.run!.ok || ACTIONS.flip!.ok || ACTIONS.shellstake!.ok || ACTIONS.bucket!.ok || ACTIONS.pull!.ok).toBe(false);
    expect(text("rp.hint.act.shellstake")).toMatch(/homes for hermit crabs/);
    expect(text("rp.yonder.home")).toMatch(/homes for hermit crabs/);
    expect(text("rp.story.4")).toMatch(/grown-up/);
    expect(text("rp.help.chain")).toMatch(/from the food to the eater/);
  });

  it("Field Guide Sort: shell / no shell and legs / arms / neither follow the creature table; ambiguous animals are left out", () => {
    for (const ex of [...byForm("shell"), ...byForm("shell1")]) {
      const animals = (ex.answer.kind === "match" ? ex.answer.items : choiceOf(ex).options).map((o) => animalOf(o.art));
      for (const a of animals) expect(CREATURES[a as keyof typeof CREATURES].shell, `${ex.id}: ${a}`).not.toBeNull();
      expect(animals).not.toContain("jelly");
      if (ex.answer.kind === "match") {
        const m = matchOf(ex);
        for (const it of m.items) expect(m.pairs[it.id]).toBe(CREATURES[animalOf(it.art) as keyof typeof CREATURES].shell ? "shell" : "noshell");
        expect(new Set(Object.values(m.pairs)).size, `${ex.id}: both pages used`).toBe(2);
      } else {
        const c = choiceOf(ex);
        expect(c.options.filter((o) => CREATURES[animalOf(o.art) as keyof typeof CREATURES].shell).map((o) => o.id)).toEqual([c.correct]);
      }
    }
    for (const ex of byForm("legs")) {
      const m = matchOf(ex);
      for (const it of m.items) expect(m.pairs[it.id]).toBe(CREATURES[animalOf(it.art) as keyof typeof CREATURES].limbs);
      expect(new Set(Object.values(m.pairs)).size).toBe(3);
      expect(m.items.length).toBe(RP_LEVELS[levelOf(ex)]!.legs);
    }
  });

  it("Is It a Fish?: exactly the fish are right; a sea star or a jellyfish is always among the others", () => {
    for (const ex of byForm("fish1")) {
      const c = choiceOf(ex);
      expect(c.options.filter((o) => CREATURES[animalOf(o.art) as keyof typeof CREATURES].fish).map((o) => o.id)).toEqual([c.correct]);
      expect(c.options.some((o) => ["star", "jelly"].includes(animalOf(o.art)))).toBe(true);
    }
    for (const ex of byForm("fishes")) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const fish = ex.answer.options.filter((o) => FISH.includes(animalOf(o.art) as never)).map((o) => o.id);
      expect([...ex.answer.correct].sort()).toEqual(fish.sort());
      const kinds = ex.answer.options.map((o) => animalOf(o.art));
      expect(kinds).toContain("star");
      expect(kinds).toContain("jelly");
      expect(new Set(kinds).size).toBe(kinds.length);
    }
  });

  it("Tide Clock: each animal's own way to stay wet is right; tides come back, about twice a day, and cover the pools", () => {
    for (const ex of byForm("hide")) {
      const c = choiceOf(ex);
      const right = parseHide(c.options.find((o) => o.id === c.correct)!.art);
      expect(right.animal).toBe(hiderOf(ex));
      expect(right.place).toBe(HIDERS[hiderOf(ex)]);
      expect(c.options.map((o) => parseHide(o.art).place).sort()).toEqual([HIDERS[hiderOf(ex)]!, "sand", "sun"].sort());
      expect(ex.skillId).toBe(SKILL.needs);
    }
    for (const ex of byForm("tide")) {
      const c = choiceOf(ex);
      expect(c.correct).toBe(TIDE_OPTIONS[tideQOf(ex)][0]);
      expect(ex.objective).not.toMatch(/twice/);
    }
    expect(new Set(byForm("tide").map(tideQOf))).toEqual(new Set(["next", "often", "cover"]));
  });

  it("Pool Count: the answer is the number of kinds; the animals' count is offered (the slip) and differs; the right number sits in every position", () => {
    const positions = new Set<number>();
    for (const ex of byForm("kinds")) {
      if (ex.answer.kind !== "number") throw new Error("number");
      const pool = parsePool(kindsArt(ex));
      expect(ex.answer.value).toBe(pool.length);
      expect(new Set(pool.map((p) => p.kind)).size).toBe(pool.length);
      const animals = pool.reduce((s, p) => s + p.n, 0);
      expect(animals).toBe(ex.params!.n);
      expect(animals).toBeGreaterThan(pool.length);
      expect(ex.answer.choices).toContain(animals);
      expect(ex.answer.choices).toHaveLength(4);
      expect(animals).toBeLessThanOrEqual(9);
      for (const p of pool) expect(POOL_KINDS).toContain(p.kind);
      positions.add(ex.answer.choices!.indexOf(ex.answer.value));
    }
    expect(positions).toEqual(new Set([0, 1, 2]));
    for (const ex of byForm("compare")) {
      const c = choiceOf(ex);
      const [p1, p2] = [c.options[0]!, c.options[1]!].map((o) => parsePool(o.art));
      const k = [p1!.length, p2!.length];
      const n = [p1!, p2!].map((p) => p.reduce((s, x) => s + x.n, 0));
      if (c.correct === SAME) {
        expect(k[0]).toBe(k[1]);
        expect(RP_LEVELS[levelOf(ex)]!.same).toBe(true);
      } else {
        const r = c.correct === "p1" ? 0 : 1;
        expect(k[r]!).toBeGreaterThan(k[1 - r]!);
        // the trap: the pool with more kinds always has fewer animals
        expect(n[r]!).toBeLessThan(n[1 - r]!);
      }
      expect(n[0]).not.toBe(n[1]);
    }
    expect(new Set(byForm("compare").map((e) => choiceOf(e).correct))).toEqual(new Set(["p1", "p2", SAME]));
  });

  it("Who Eats Whom: chains run food → eater; 'what does it eat' offers an eater of it (the reversed arrow); pieces start out of order", () => {
    for (const ex of byForm("chain")) {
      if (ex.answer.kind !== "sequence") throw new Error("sequence");
      const seq = ex.answer.order.map((id) => animalOf(artOf(ex, id)));
      expect(seq).toEqual([...chainOf(ex)]);
      expect(["seaweed", "plankton"]).toContain(seq[0]);
      expect(ex.answer.pieces.map((p) => p.id)).not.toEqual(ex.answer.order);
      expect(validateAnswer(ex.answer, ex.answer.order).correct).toBe(true);
      if (seq.length === 4) expect(RP_LEVELS[levelOf(ex)]!.chain4).toBe(true);
    }
    // every eats fact agrees with some chain: food directly before the eater
    const links = new Set(Object.values(CHAINS).flatMap((c) => c.slice(1).map((e, i) => `${c[i]}>${e}`)));
    for (const [eater, e] of Object.entries(EATS)) {
      expect(links.has(`${e.food}>${eater}`), `${eater} eats ${e.food}`).toBe(true);
      e.wrong.forEach((w, i) => { if (e.kind[i] === "eater") expect(links.has(`${eater}>${w}`), `${w} eats ${eater}`).toBe(true); });
    }
    for (const ex of byForm("eats")) {
      const c = choiceOf(ex);
      expect(animalOf(c.options.find((o) => o.id === c.correct)!.art)).toBe(EATS[eaterOf(ex)]!.food);
      expect(ex.objective).not.toMatch(new RegExp(nameOf(EATS[eaterOf(ex)]!.food)));
    }
  });

  it("Ranger's Promise: one card per opposite pair, a safety card every time, at least one Do and one Don't", () => {
    for (const ex of byForm("promise")) {
      const m = matchOf(ex);
      const acts = m.items.map((it) => it.art!.split("~")[1]!);
      expect(acts.length).toBe(RP_LEVELS[levelOf(ex)]!.promise);
      for (const pair of ACTION_PAIRS) expect(acts.filter((a) => pair.includes(a)).length, `${ex.id}: ${pair}`).toBeLessThanOrEqual(1);
      expect(acts.some((a) => SAFETY_PAIRS.flat().includes(a))).toBe(true);
      expect(new Set(Object.values(m.pairs))).toEqual(new Set(["do", "dont"]));
      for (const it of m.items) expect(m.pairs[it.id]).toBe(ACTIONS[it.art!.split("~")[1]!]!.ok ? "do" : "dont");
    }
  });

  it("answer position: the right picture lands in every slot; objectives never contain the answer", () => {
    for (const f of ["shell1", "fish1", "hide", "tide", "eats"] as Form[]) {
      const pos = new Set(byForm(f).map((e) => choiceOf(e).options.findIndex((o) => o.id === choiceOf(e).correct)));
      expect(pos, f).toEqual(new Set([0, 1, 2]));
    }
    for (const ex of all) {
      if (ex.answer.kind === "choice") {
        const right = ex.answer.options.find((o) => o.id === (ex.answer.kind === "choice" ? ex.answer.correct : ""))!;
        if (right.text && right.id !== SAME && right.text.length > 3) expect(ex.objective.toLowerCase(), ex.id).not.toContain(right.text.toLowerCase());
      }
    }
  });
});

describe("Rock Pool Rangers: hints, praise and words", () => {
  const find = findForm;

  it("diagnosis: each typical wrong answer gets its own misconception and the hint text names it", () => {
    // shell: a sea star (hard, no shell), an anemone (soft), a fish, and a shelled animal called "no shell"
    const s1 = find("shell1", (e) => choiceOf(e).options.some((o) => animalOf(o.art) === "star"));
    const star = choiceOf(s1).options.find((o) => animalOf(o.art) === "star")!.id;
    expect(diagnoseShell(s1, star)).toBe("star");
    expect(text(hintFor({ ...initExercise(s1), lastAnswer: star }))).toMatch(/sea star feels hard, but it has no shell/i);
    const sh = find("shell");
    const m = matchOf(sh);
    const flipped = Object.fromEntries(m.items.map((it) => [it.id, m.pairs[it.id] === "shell" ? "noshell" : "shell"]));
    const firstWrong = m.items[0]!;
    const d = diagnoseShell(sh, flipped);
    expect(d).toBe(CREATURES[animalOf(firstWrong.art) as keyof typeof CREATURES].shell ? "has" : ["star", "brittle", "anemone"].includes(animalOf(firstWrong.art)) ? animalOf(firstWrong.art) : "fish");
    // legs: the true page of the first misplaced card
    const lg = find("legs");
    const lm = matchOf(lg);
    const wrongLegs = Object.fromEntries(lm.items.map((it) => [it.id, lm.pairs[it.id] === "legs" ? "arms" : "legs"]));
    expect(diagnoseLegs(lg, wrongLegs)).toBe(lm.pairs[lm.items[0]!.id]);
    expect(text("rp.hint.legs.arms")).toMatch(/sea stars have arms/i);
    // fish: sea star and jellyfish
    const f1 = find("fish1", (e) => choiceOf(e).options.some((o) => animalOf(o.art) === "jelly"));
    const jelly = choiceOf(f1).options.find((o) => animalOf(o.art) === "jelly")!.id;
    expect(diagnoseFish(f1, jelly)).toBe("jelly");
    expect(text(hintFor({ ...initExercise(f1), lastAnswer: jelly }))).toMatch(/jellyfish has no fins/i);
    const fs = find("fishes");
    if (fs.answer.kind !== "set") throw new Error("set");
    expect(diagnoseFish(fs, fs.answer.correct.slice(0, 1))).toBe(fs.answer.correct.length > 1 ? "missed" : "missed");
    // hide: sun / open / sand
    const hc = find("hide", (e) => HIDERS[hiderOf(e)] === "weed");
    const sunId = choiceOf(hc).options.find((o) => parseHide(o.art).place === "sun")!.id;
    expect(diagnoseHide(hc, sunId)).toBe("sun");
    const ho = find("hide", (e) => HIDERS[hiderOf(e)] === "close" && hiderOf(e) !== "limpet");
    const openId = choiceOf(ho).options.find((o) => parseHide(o.art).place === "sun")!.id;
    expect(diagnoseHide(ho, openId)).toBe("open");
    expect(text("rp.hint.hide.open")).toMatch(/keep water in/);
    const hl = find("hide", (e) => hiderOf(e) === "limpet");
    expect(diagnoseHide(hl, choiceOf(hl).options.find((o) => parseHide(o.art).place === "sun")!.id)).toBe("lift");
    expect(text("rp.hint.hide.lift")).toMatch(/shell lifted/);
    // wet (match): the first animal on the wrong way names its own body clue
    const wt = find("wet");
    const wm = matchOf(wt);
    const rotated = Object.fromEntries(wm.items.map((it, i) => [it.id, wm.pairs[wm.items[(i + 1) % wm.items.length]!.id]!]));
    const wd = diagnoseWet(wt, rotated);
    expect(wd).toBe(animalOf(wm.items[0]!.art));
    expect(hintFor({ ...initExercise(wt), lastAnswer: rotated })).toBe(`rp.hint.wet.${wd}`);
    // kinds: counted every animal
    const kd = find("kinds");
    expect(diagnoseKinds(kd, kd.params!.n!)).toBe("animals");
    expect(text("rp.hint.kinds.animals")).toMatch(/counted every animal/i);
    // compare: more animals ≠ more kinds
    const cm = find("compare", (e) => choiceOf(e).correct !== SAME);
    const poorer = choiceOf(cm).correct === "p1" ? "p2" : "p1";
    expect(diagnoseCompare(cm, poorer)).toBe("more");
    expect(diagnoseCompare(cm, SAME)).toBe("same");
    expect(diagnoseCompare(find("compare", (e) => choiceOf(e).correct === SAME), "p1")).toBe("equal");
    expect(text("rp.hint.compare.more")).toMatch(/more animals, but lots are the same kind/);
    // chain: eater first
    expect(diagnoseChain(["a", "b", "c"], ["c", "b", "a"])).toBe("reverse");
    expect(diagnoseChain(["a", "b", "c", "d"], ["a", "c", "b", "d"])).toBe("middle");
    expect(diagnoseChain(["a", "b", "c"], ["a", "c", "b"])).toBe("middle");
    expect(diagnoseChain(["a", "b", "c"], ["b", "a", "c"])).toBe("start");
    expect(text("rp.hint.chain.reverse")).toMatch(/arrow points to the eater/i);
    // L1: the "good start" hint names the card before the FIRST wrong link, not always the first card
    expect(firstWrongLink(["a", "b", "c", "d"], ["a", "b", "d", "c"])).toBe(2);
    const c4 = find("chain", (e) => chainOf(e).length === 4);
    if (c4.answer.kind !== "sequence") throw new Error("sequence");
    const o4 = c4.answer.order;
    expect(hintFor({ ...initExercise(c4), lastAnswer: [o4[0]!, o4[1]!, o4[3]!, o4[2]!] })).toBe(`rp.hint.chain.next.${chainOf(c4)[1]}`);
    expect(hintFor({ ...initExercise(c4), lastAnswer: [o4[0]!, o4[2]!, o4[1]!, o4[3]!] })).toBe(`rp.hint.chain.next.${chainOf(c4)[0]}`);
    expect(text(`rp.hint.chain.next.${chainOf(c4)[1]}`)).toContain(nameOf(chainOf(c4)[1]!));
    // eats: the reversed arrow
    const pe = find("eats", (e) => eaterOf(e) === "periwinkle");
    const crab = choiceOf(pe).options.find((o) => animalOf(o.art) === "crab")!.id;
    expect(hintFor({ ...initExercise(pe), lastAnswer: crab })).toBe("rp.hint.eats.periwinkle.crab");
    expect(text("rp.hint.eats.periwinkle.crab")).toMatch(/crab eats the periwinkle/i);
    // promise: the action's own reason
    const pr = find("promise", (e) => matchOf(e).items.some((it) => it.art === "act~shellstake"));
    const prm = matchOf(pr);
    const wrongP = Object.fromEntries(prm.items.map((it) => [it.id, it.art === "act~shellstake" ? "do" : prm.pairs[it.id]!]));
    expect(diagnosePromise(pr, wrongP)).toBe("shellstake");
  });

  it("every hint a wrong answer can reach exists, fits its inner game, and never names a disabled control", () => {
    const seen = new Set<string>();
    for (const ex of all.filter((_, i) => i % 3 === 0)) {
      const a = ex.answer;
      const wrongs: AnswerValue[] =
        a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id)
        : a.kind === "number" ? (a.choices ?? []).filter((c) => c !== a.value)
        : a.kind === "sequence" ? [[...a.order].reverse(), [a.order[1]!, a.order[0]!, ...a.order.slice(2)], [a.order[0]!, ...a.order.slice(1).reverse()], [...a.order.slice(0, -2), ...a.order.slice(-2).reverse()]]
        : a.kind === "match" ? a.items.map((it) => ({ ...a.pairs, [it.id]: a.targets.find((t) => t.id !== a.pairs[it.id])!.id }))
        : a.kind === "set" ? [...a.options.filter((o) => !a.correct.includes(o.id)).map((o) => [o.id]), a.correct.slice(0, 1)]
        : [];
      for (const w of wrongs) {
        if (validateAnswer(a, w).correct) continue;
        const id = hintFor({ ...initExercise(ex), lastAnswer: w });
        seen.add(id);
        expect(VOICE_LINES[id], `${ex.id}: ${id}`).toBeDefined();
        const prefix: Record<Form, RegExp> = {
          shell1: /^rp\.hint\.shell\./, shell: /^rp\.hint\.shell\./, legs: /^rp\.hint\.legs\./, fish1: /^rp\.hint\.fish\./, fishes: /^rp\.hint\.fish\./,
          hide: /^rp\.hint\.hide\./, wet: /^rp\.hint\.wet\./, tide: /^rp\.hint\.tide\./, kinds: /^rp\.hint\.kinds\./, compare: /^rp\.hint\.compare\./, eats: /^rp\.hint\.eats\./, chain: /^rp\.hint\.chain\./, promise: /^rp\.hint\.act\./,
        };
        expect(id, ex.id).toMatch(prefix[formOf(ex)]);
        // "press Ready" only where Ready exists (fishes)
        if (/Ready/.test(text(id))) expect(formOf(ex)).toBe("fishes");
      }
    }
    // the fish "missed" hint asks to press Ready again only when every pick so far was right (they stay picked)
    for (const ex of byForm("fishes").slice(0, 40)) {
      if (ex.answer.kind !== "set" || ex.answer.correct.length < 2) continue;
      const one = ex.answer.correct.slice(0, 1);
      const s = submit(initExercise(ex), one);
      expect(hintFor({ ...s, phase: "feedback", lastAnswer: one })).toBe("rp.hint.fish.missed");
      expect(Object.entries(s.check?.parts ?? {}).filter(([, v]) => v).map(([k]) => k)).toEqual(one);
    }
    // hint coverage: every diagnosed hint line in voice.json is reachable
    const declared = Object.keys(lines).filter((k) => k.startsWith("rp.hint.") && !k.startsWith("rp.hint.yourTurn") && k !== "rp.hint.show");
    for (const k of declared) expect(seen.has(k), `${k} is never used`).toBe(true);
  });

  it("first miss → hintStage 1 with a diagnosed line; second miss → modelled answer; the model is submittable (every form)", () => {
    for (const f of ["shell1", "shell", "legs", "fish1", "fishes", "hide", "tide", "wet", "kinds", "compare", "eats", "chain", "promise"] as Form[]) {
      const ex = find(f);
      let s = initExercise(ex);
      const a = ex.answer;
      const wrong: AnswerValue[] =
        a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id).slice(0, 2)
        : a.kind === "number" ? (a.choices ?? []).filter((c) => c !== a.value).slice(0, 2)
        : a.kind === "sequence" ? [[...a.order].reverse(), [...a.order].reverse()]
        : a.kind === "match" ? [Object.fromEntries(a.items.map((it) => [it.id, a.targets.find((t) => t.id !== a.pairs[it.id])!.id])), Object.fromEntries(a.items.map((it) => [it.id, a.targets.find((t) => t.id !== a.pairs[it.id])!.id]))]
        : a.kind === "set" ? [a.options.filter((o) => !a.correct.includes(o.id)).slice(0, 1).map((o) => o.id), a.options.filter((o) => !a.correct.includes(o.id)).slice(1, 2).map((o) => o.id)]
        : [];
      s = submit(s, wrong[0]!);
      expect(s.attempts, `${f}: the first wrong answer is counted (never blocked)`).toBe(1);
      expect(s.hintStage).toBe(1);
      expect(VOICE_LINES[hintFor({ ...s, phase: "feedback" })], f).toBeDefined();
      s = submit(s, wrong[1] ?? wrong[0]!);
      expect(s.hintStage, f).toBe(2);
      expect(s.model, f).not.toBeNull();
      s = submit(s, s.model!);
      expect(s.phase, f).toBe("solved");
      expect(alongStepsFor(ex), f).toBeGreaterThan(0);
    }
    // the worked count lights one kind per step and says 1, 2, 3 …
    const kd = find("kinds");
    expect(alongStepsFor(kd)).toBe(kd.params!.k);
    expect(alongSayFor(kd, 0)).toBe(1);
    expect(alongSayFor(find("shell"), 0)).toBeNull();
  });

  it("no pick-one item has only two answers, so a first miss always leaves a real choice", () => {
    for (const ex of all) if (ex.answer.kind === "choice") expect(ex.answer.options.length, ex.id).toBeGreaterThanOrEqual(3);
    for (const ex of all) if (ex.answer.kind === "number") expect(ex.answer.choices!.length, ex.id).toBeGreaterThanOrEqual(4);
  });

  it("each form is explained the first time it appears in a round, with its own line", () => {
    for (const ex of all) expect(explainFor(ex)).toBe(EXPLAIN[formOf(ex)]);
    for (const id of Object.values(EXPLAIN)) expect(lines[id]?.speaker, id).toBe("dabble");
    expect(text("rp.help.tide")).not.toMatch(/twice/); // the explanation never gives the 'how often' answer away
  });

  it("praise is about process, never ability or speed; after a miss it praises using the hint", () => {
    for (const ex of all.slice(0, 400)) {
      expect(praiseFor(ex, { attempts: 2 })).toEqual(["rp.praise.again"]);
      expect(praiseFor(ex, { attempts: 1 })).not.toContain("rp.praise.again");
    }
    expect(text("rp.praise.again")).toMatch(/hint/i);
  });

  it("every line the world can say exists, its variables are pre-rendered, the pill says what the voice says, lines are short and have known speakers", () => {
    const ids = new Set<string>(["rp.praise.again", "rp.ready", "rp.back", "rp.check", "rp.idle", "rp.retry", "rp.hint.show", "rp.hint.yourTurn", "rp.hint.yourTurn.ready", "rp.yonder.home"]);
    for (const ex of [rangersTutorial, ...all]) {
      const vars = { ...ex.prompt?.vars, kind: ex.objectKind };
      ids.add(ex.prompt!.line);
      expect(VOICE_LINES[ex.prompt!.line], ex.prompt!.line).toBeDefined();
      for (const [k, vals] of Object.entries(VOICE_LINES[ex.prompt!.line]!.vary ?? {})) expect(vals, `${ex.id} ${k}`).toContain((vars as Record<string, unknown>)[k]);
      expect(renderLine(ex.prompt!.line, vars), ex.id).toBe(ex.prompt!.text);
      ids.add(explainFor(ex));
      ids.add(modelTapFor(ex));
      for (const p of praiseFor(ex)) {
        ids.add(p);
        expect(voiceKey(p, { ...ex.params })).toBeTruthy();
      }
      const idle = idleFor(ex);
      if (idle) ids.add(idle);
      const a = ex.answer;
      const opts = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : a.kind === "sequence" ? a.pieces : [];
      for (const o of opts) if (o.say) ids.add(o.say);
    }
    for (const id of ids) expect(VOICE_LINES[id], id).toBeDefined();
    const mine = Object.entries(lines);
    for (const [id] of mine) expect(ids.has(id) || id.startsWith("rp.hint.") || id.startsWith("rp.story.") || id.startsWith("rp.name.") || id.startsWith("rp.fact."), `${id} is never said`).toBe(true);
    for (const [id, l] of mine) {
      expect(id.startsWith("rp."), id).toBe(true);
      expect(l.text.split(/\s+/).length, id).toBeLessThanOrEqual(14);
      if (id.startsWith("rp.praise")) expect(l.text.toLowerCase(), id).not.toMatch(/smart|genius|clever|brilliant|fast|quick/);
      if (l.speaker) expect(["ripple", "dabble", "yonder"]).toContain(l.speaker);
    }
    // the guide pages' animal names are spoken when a card is picked
    for (const k of [...Object.keys(CREATURES), "seaweed", "plankton", "gull"]) expect(VOICE_LINES[`rp.name.${k}`], k).toBeDefined();
  });

  it("layout helper: grids never go below 64 px on the short side", () => {
    for (const [n, w, h, asp] of [[4, 600, 80, 1], [3, 300, 500, 3.1], [6, 680, 150, 0.9], [2, 120, 70, 1.9], [5, 594, 77, 1.3]] as const) {
      const g = fitGrid(n, w, h, asp);
      expect(Math.min(g.cw, g.ch), `${n} ${w}×${h}`).toBeGreaterThanOrEqual(64);
    }
  });
});

describe("Rock Pool Rangers: review fixes (pacing, repeats, facts, matching)", () => {
  /** Play a round the way the runner does (R2/R3 step-ups and step-downs, R5 picker, R5a closer). */
  const playRound = (level: number, seed: number, attempts: number) => {
    const round = buildRound(rockPoolRangers, { level, seed });
    let p = initialProgression(rockPoolRangers.progression, level + 1);
    const items: Exercise[] = [];
    for (let k = 0; k < BAND; k++) {
      const ex = selectNextExercise(round, p, rockPoolRangers.progression)!;
      items.push(ex);
      p = applyResult({ ...p, played: [...p.played, ex.id] }, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: 0 }, rockPoolRangers.progression);
    }
    return items;
  };
  const SIM_SEEDS = Array.from({ length: 120 }, (_, i) => i * 31 + 1);

  it("M5: a first-try round meets at most three forms new at its level or above, and at most one from a level above (the step-ups serve forms the child knows)", () => {
    for (let level = 0; level <= RP_MAX_LEVEL; level++) for (const seed of SIM_SEEDS) {
      const forms = new Set(playRound(level, seed, 1).map(formOf).filter((f) => f !== "promise"));
      const fresh = [...forms].filter((f) => INTRO[f] >= level);
      const above = [...forms].filter((f) => INTRO[f] > level);
      expect(fresh.length, `L${level} s${seed}: ${[...forms]}`).toBeLessThanOrEqual(3);
      expect(above.length, `L${level} s${seed}: ${[...forms]}`).toBeLessThanOrEqual(1);
    }
  });

  it("L5: no item twice in a round, and no stay-wet or hungry animal asked about twice (every level, first-try, second-try and struggling rounds)", () => {
    for (let level = 0; level <= RP_MAX_LEVEL; level++) for (const seed of SIM_SEEDS) for (const attempts of [1, 2, 3]) {
      const items = playRound(level, seed, attempts);
      const tag = `L${level} s${seed} a${attempts}`;
      // the item as the child sees it: the answer and its picture (a pool lives in params)
      const keys = items.map((e) => JSON.stringify([e.answer, e.params]));
      expect(new Set(keys).size, `${tag}: identical items`).toBe(keys.length);
      const hides = items.filter((e) => formOf(e) === "hide").map(hiderOf);
      expect(new Set(hides).size, `${tag}: ${hides}`).toBe(hides.length);
      const eats = items.filter((e) => formOf(e) === "eats").map(eaterOf);
      expect(new Set(eats).size, `${tag}: ${eats}`).toBe(eats.length);
      const tides = items.filter((e) => formOf(e) === "tide").map(tideQOf);
      expect(new Set(tides).size, `${tag}: ${tides}`).toBe(tides.length);
    }
  });

  it("L8: a periwinkle and a dog whelk (two spiral sea snails) are never in the same pool", () => {
    const pools = [...byForm("kinds").map((e) => kindsArt(e)), ...byForm("compare").flatMap((e) => choiceOf(e).options.flatMap((o) => (o.art ? [o.art] : [])))];
    expect(pools.length).toBeGreaterThan(100);
    for (const art of pools) {
      const kinds = parsePool(art).map((p) => p.kind);
      expect(kinds.includes("periwinkle") && kinds.includes("whelk"), art).toBe(false);
    }
    expect(LOOKALIKE.periwinkle).toBe("whelk");
  });

  it("M6: from level 5 the stay-wet game is a match of three animals to three ways, each way right for one animal only", () => {
    expect(RP_LEVELS.slice(5).some((l) => l.forms.includes("wet"))).toBe(true);
    expect(RP_LEVELS.slice(0, 5).some((l) => l.forms.includes("wet"))).toBe(false);
    const forbidden = [["crab", "blenny"], ["mussel", "periwinkle"], ["mussel", "limpet"]];
    for (const t of [...WET_TRIPLES[5], ...WET_TRIPLES[7]]) for (const [a, b] of forbidden) expect(t.includes(a as never) && t.includes(b as never), `${t}`).toBe(false);
    expect(WET_TRIPLES[5].map(String).some((t) => WET_TRIPLES[7].map(String).includes(t))).toBe(false);
    for (const ex of byForm("wet")) {
      const m = matchOf(ex);
      expect(m.items).toHaveLength(3);
      expect(m.targets).toHaveLength(3);
      for (const it of m.items) expect(m.pairs[it.id]).toBe(WAY_OF[animalOf(it.art)]);
      expect(new Set(Object.values(m.pairs)).size).toBe(3);
      for (const t of m.targets) expect(m.items.filter((it) => WAY_OF[animalOf(it.art)] === t.id)).toHaveLength(1);
      for (const t of m.targets) expect(t.text).toBe(hideWord(WAY_ANIMAL[t.id as keyof typeof WAY_ANIMAL], HIDERS[WAY_ANIMAL[t.id as keyof typeof WAY_ANIMAL]]!));
      expect(ex.skillId).toBe(SKILL.needs);
      expect(levelOf(ex)).toBeGreaterThanOrEqual(5);
    }
    // the right page lands in every position
    expect(new Set(byForm("wet").flatMap((e) => matchOf(e).targets.map((t, i) => (t.id === matchOf(e).pairs[matchOf(e).items[0]!.id] ? i : -1)).filter((i) => i >= 0)))).toEqual(new Set([0, 1, 2]));
  });

  it("M3: every field-guide fact has its own voice line with the same words; Ripple reads a new page's fact after the praise, not over a story line", () => {
    for (const id of GUIDE_IDS) {
      expect(lines[`rp.fact.${id}`]?.text, id).toBe(GUIDE_FACTS[id]);
      expect(lines[`rp.fact.${id}`]?.speaker).toBe("ripple");
    }
    expect(GUIDE_IDS).toHaveLength(17);
    const g = (over: Partial<GuideState>): GuideState => ({ pages: ["limpet"], last: "limpet", lastEx: "x", lastNew: true, all: ["limpet"], ...over });
    expect(factAfter(1, g({}))).toBe("rp.fact.limpet");
    expect(factAfter(3, g({}))).toBe("rp.fact.limpet");
    for (const n of [2, 4, 6]) expect(factAfter(n, g({})), `${n}: the story line`).toBeNull();
    expect(factAfter(1, g({ lastNew: false })), "a page drawn twice is read once").toBeNull();
    expect(factAfter(BAND, g({})), "the last page is read in the outro").toBeNull();
    expect(STORY_BETWEEN).toEqual({ 2: "rp.story.mid1", 4: "rp.yonder.home", 6: "rp.story.mid3" });
    // L4: the story line no longer claims "two new pages" (a page can repeat)
    expect(text("rp.story.mid1")).not.toMatch(/two new pages/i);
    // the promise draws the page of an animal one of its cards is about
    for (const ex of byForm("promise")) {
      const acts = matchOf(ex).items.map((it) => it.art!.split("~")[1]!);
      expect(GUIDE_FACTS[pageOf(ex)], ex.id).toBeDefined();
      if (acts.some((a) => a.startsWith("jelly"))) expect(pageOf(ex)).toBe("jelly");
      else if (acts.some((a) => ACT_PAGE[a])) expect(acts.map((a) => ACT_PAGE[a])).toContain(pageOf(ex));
    }
  });

  it("L6/L2/L3/L7 wording: praise names the step, the Neither hint covers shellfish, the compare prompt says 'the same', Pool Count has its own idle line", () => {
    expect(text("rp.praise.promise")).toBe("You thought about keeping animals and people safe!");
    expect(text("rp.praise.chain")).toBe("You put the food first!");
    expect(text("rp.hint.act.walk")).toMatch(/helps you not slip/);
    expect(text("rp.hint.legs.none")).toBe("Shellfish like mussels and limpets, and fish, have no legs or arms. Neither!");
    expect(text("rp.prompt.compare")).toBe("Which pool has more kinds of animals, or are they the same?");
    expect(idleFor(findForm("kinds"))).toBe("rp.idle.kinds");
    expect(text("rp.idle.kinds")).not.toMatch(/picture/);
    expect(idleFor(findForm("compare"))).toBe("rp.idle.compare");
  });

  it("placed cards inside a page wrap into rows and use its height (≥ 40 px where the page allows)", () => {
    expect(chipSize(4, 200, 110)).toEqual({ w: 53, h: 53 }); // two rows of two, not one row of 47 px
    expect(chipSize(1, 200, 110).h).toBe(72);
    expect(chipSize(3, 110, 120).h).toBeGreaterThanOrEqual(40);
    expect(chipSize(5, 140, 90, 1.33).h).toBeGreaterThanOrEqual(26);
    expect(chipSize(0, 100, 100)).toEqual({ w: 0, h: 0 });
  });
});
