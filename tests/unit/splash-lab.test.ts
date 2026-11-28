import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import { shouldExplain } from "../../src/game/explainRule";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { Answer, AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { labTutorial, splashLab } from "../../src/games/splash-lab/definition";
import {
  BAND, TUTORIAL_THING, bandPlan, GAME_OF, HAT_NAME, MELT_STEPS, PUSHES, SL_LEVELS, SL_MAX_LEVEL, THINGS, THING_IDS, WATERPROOF, boatOf, flagAt, flagPushes, generateSplashLab,
  guessThing, hatOf, meltOf, modeOf, paradeForm, reachOf, spotQ, sunQ, thingOf, type InnerGame, type Mode, type Push,
} from "../../src/games/splash-lab/generator";
import {
  THING_HINT, alongStepsFor, diagnoseFlag, diagnoseHat, diagnoseMelt, diagnoseParade, explainFor, floatMiss, hintFor, idleFor, innerGameKey, missedThing, praiseFor,
} from "../../src/games/splash-lab/logic";
import pack from "../../src/content/packs/splash-lab";

type SetA = Extract<Answer, { kind: "set" }>;
type ChoiceA = Extract<Answer, { kind: "choice" }>;
const setOf = (e: Exercise) => e.answer as SetA;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= SL_MAX_LEVEL; level++) all.push(...generateBand(splashLab, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const atLevel = (m: Mode, l: number) => byMode(m).filter((e) => levelOf(e) === l);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const correctIndex = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer.options.findIndex((o) => o.id === (ex.answer as { correct: string }).correct) : -1);
const gamesAt = (l: number) => new Set(SL_LEVELS[l]!.kinds.map((m) => GAME_OF[m]));

describe("Splash Lab: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (will the wooden block float?) that lints", () => {
    expect(SL_LEVELS).toHaveLength(8);
    expect(splashLab.progression.maxLevel).toBe(7);
    expect(splashLab.progression.roundLength).toBe(BAND);
    expect(splashLab.progression.stepUpAfter).toBe(3);
    expect(splashLab.exercises.filter((e) => e.tutorial)).toEqual([labTutorial]);
    expect(labTutorial.difficulty).toBe(1);
    expect(lintExercise(labTutorial)).toEqual([]);
    expect(modeOf(labTutorial)).toBe("guess");
    expect(guessThing(labTutorial)).toBe("block");
    expect(labTutorial.answer).toMatchObject({ kind: "choice", correct: "float" });
    expect(pack.worlds![0]!.maxLevel).toBe(SL_MAX_LEVEL);
  });

  it("level 0 is Sink or Float only; each level unlocks at most one new inner game, the new kind first; all four by level 3", () => {
    expect([...gamesAt(0)]).toEqual(["sink-float"]);
    for (let l = 1; l <= SL_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[SL_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
    }
    for (let l = 3; l <= SL_MAX_LEVEL; l++) expect(gamesAt(l).size, `level ${l}`).toBe(4);
  });

  it("each level adds at most three new ideas (new item kinds, question forms, option counts, traps), counted from the generated items", () => {
    const ideas = (l: number): Set<string> => {
      const s = new Set<string>();
      for (const ex of all.filter((e) => levelOf(e) === l)) {
        const m = modeOf(ex);
        s.add(innerGameKey(ex));
        const a = ex.answer;
        if (a.kind === "choice" || a.kind === "set") s.add(`${m}:${a.options.length}`);
        if (a.kind === "match") s.add(`${m}:${a.items.length}`);
        if (m === "guess" || m === "spot" || m === "tubs") {
          const things = a.kind === "choice" && m === "spot" ? a.options.map((o) => thingOf(o.art)) : a.kind === "match" ? a.items.map((o) => thingOf(o.art)) : [guessThing(ex)];
          if (things.some((t) => THINGS[t].size === "big")) s.add("big things");
        }
        if ((m === "hat" || m === "hats") && (a.kind === "choice" || a.kind === "set") && a.options.some((o) => hatOf(o.art) === "sparkly")) s.add("shiny trap");
      }
      return s;
    };
    let before = new Set<string>();
    for (let l = 0; l <= SL_MAX_LEVEL; l++) {
      const now = ideas(l);
      // a new kind brings its own option count: that is one idea, not two
      const freshKinds = [...now].filter((k) => !k.includes(":") && !before.has(k));
      const fresh = [...now].filter((k) => !before.has(k) && !(k.includes(":") && freshKinds.some((f) => f.startsWith(k.split(":")[0]!))));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(3);
      before = new Set([...before, ...now]);
    }
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 3–5 and difficulty = level + 1`, () => {
    const problems: string[] = [];
    const skills = new Set(pack.skills!.map((s) => s.id));
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!splashLab.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      const m = modeOf(ex);
      if (m !== "parade" && !SL_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (m === "parade") || !!ex.closer !== (m === "parade")) problems.push(`${ex.id}: closer placement`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= SL_MAX_LEVEL; level++) for (const ex of buildRound(splashLab, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= SL_MAX_LEVEL; level++) {
      expect(buildRound(splashLab, { level, seed: 9 })).toEqual(buildRound(splashLab, { level, seed: 9 }));
      expect(buildRound(splashLab, { level, seed: 9 }).exercises).not.toEqual(buildRound(splashLab, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) {
        expect(generateSplashLab(level, createRng(42), i)).toEqual(generateSplashLab(level, createRng(42), i));
        expect(generateSplashLab(level, createRng(42), i, { seed: 5 })).toEqual(generateSplashLab(level, createRng(42), i, { seed: 5 }));
      }
    }
    expect(generateSplashLab(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generateSplashLab(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("no thing is the subject twice in a band (guessed thing or spot target), and level 0 never re-tests the tutorial's block", () => {
    for (const seed of SEEDS) for (let level = 0; level <= SL_MAX_LEVEL; level++) {
      const band = generateBand(splashLab, level, seed, BAND);
      const subjects = band.flatMap((ex) => {
        if (modeOf(ex) === "guess") return [guessThing(ex)];
        if (modeOf(ex) === "spot" && ex.answer.kind === "choice") return [thingOf(choiceOf(ex).options.find((o) => o.id === choiceOf(ex).correct)!.art)];
        return [];
      });
      expect(new Set(subjects).size, `L${level} s${seed}: ${subjects.join(",")}`).toBe(subjects.length);
      if (level === 0) expect(subjects, `L0 s${seed}`).not.toContain(TUTORIAL_THING);
    }
    // the plan never had to reuse a thing (its pools are big enough for every level's guess + spot count)
    for (let level = 0; level <= SL_MAX_LEVEL; level++) {
      const used = bandPlan(level, 12345).used;
      expect(new Set(used).size).toBe(used.length);
    }
  });

  it("a played round mixes item kinds (≤ 4 of one kind), ends with the finale, and step-ups bring at most two new inner games, each explained", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= SL_MAX_LEVEL; level++) {
      for (const firstTry of [true, false]) {
        const round = buildRound(splashLab, { level, seed });
        let p = initialProgression(splashLab.progression, level + 1);
        const played: Exercise[] = [];
        for (let k = 0; k < BAND; k++) {
          const ex = selectNextExercise(round, p, splashLab.progression)!;
          // every kind is explained by Gloop the first time it appears in the round
          if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
          played.push(ex);
          p = { ...p, played: [...p.played, ex.id] };
          p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: firstTry ? 0 : 1 }, splashLab.progression);
        }
        const modes = played.map(modeOf);
        const tag = `L${level} s${seed}: ${modes.join(",")}`;
        expect(modes.at(-1), tag).toBe("parade");
        expect(modes.slice(0, -1), tag).not.toContain("parade");
        const counts = new Map<Mode, number>();
        for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
        expect(Math.max(...counts.values()), tag).toBeLessThanOrEqual(4);
        expect(new Set(modes.slice(0, -1)).size, tag).toBeGreaterThanOrEqual(2);
        const newGames = new Set(played.map((e) => GAME_OF[modeOf(e)]).filter((g: InnerGame) => g !== "parade-check" && !gamesAt(level).has(g)));
        expect(newGames.size, tag).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("Splash Lab: content is right and unambiguous at every level", () => {
  it("Sink or Float: only solid things; floaters and sinkers are the classic clear-cut ones; big floaters and small sinkers exist", () => {
    expect(THING_IDS.filter((t) => THINGS[t].floats).sort()).toEqual(["apple", "block", "cork", "leaf", "log", "stick", "woodspoon"]);
    expect(THING_IDS.filter((t) => !THINGS[t].floats).sort()).toEqual(["key", "marble", "pebble", "rock", "spoon"]);
    expect(THING_IDS.some((t) => THINGS[t].floats && THINGS[t].size === "big")).toBe(true);
    expect(THING_IDS.filter((t) => !THINGS[t].floats && THINGS[t].size === "small").length).toBeGreaterThanOrEqual(3);
    // no hollow toys (rubber duck, ball, bottle) and nothing that floats only by surface tension (paper clip, coin)
    // no feather either: it floats on trapped air and oils, and feeds "light things float"
    for (const banned of ["duck", "ball", "bottle", "clip", "coin", "boat", "feather"]) expect(THING_IDS).not.toContain(banned);
    // the same shape in two materials: the clearest "made of" contrast
    expect(THINGS.woodspoon.floats && !THINGS.spoon.floats).toBe(true);
  });

  it("guess: the answer is what the thing does; about half float and half sink at every level", () => {
    for (let l = 0; l <= SL_MAX_LEVEL; l++) {
      const items = atLevel("guess", l);
      if (!items.length) continue;
      for (const ex of items) {
        expect(ex.answer).toMatchObject({ kind: "choice", correct: THINGS[guessThing(ex)].floats ? "float" : "sink" });
        expect(ex.objectKind).toBe(guessThing(ex));
        expect(SL_LEVELS[l]!.things).toContain(guessThing(ex));
      }
      const floats = items.filter((e) => (e.answer as { correct: string }).correct === "float").length / items.length;
      expect(floats, `level ${l}`).toBeGreaterThan(0.3);
      expect(floats, `level ${l}`).toBeLessThan(0.7);
    }
    expect(atLevel("guess", 0).concat(atLevel("guess", 1)).some((e) => THINGS[guessThing(e)].size === "big")).toBe(false);
    expect(byMode("guess").some((e) => guessThing(e) === "log")).toBe(true);
  });

  it("spot: exactly one option does what is asked; the reversed question ('which sinks?') only from level 4; 3 options from level 5", () => {
    for (const ex of byMode("spot")) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      const q = spotQ(ex);
      const matches = ex.answer.options.filter((o) => THINGS[thingOf(o.art)].floats === (q === "float"));
      expect(matches.map((o) => o.id), ex.id).toEqual([ex.answer.correct]);
      expect(ex.answer.options).toHaveLength(SL_LEVELS[levelOf(ex)]!.spot.n);
      if (q === "sink") expect(levelOf(ex)).toBeGreaterThanOrEqual(4);
      const name = THINGS[thingOf(ex.answer.options.find((o) => o.id === (ex.answer as { correct: string }).correct)!.art)].name;
      expect(ex.objective.toLowerCase()).not.toContain(name.split(" ").at(-1)!); // the objective never names the answer
    }
    expect(byMode("spot").some((e) => spotQ(e) === "sink")).toBe(true);
  });

  it("tubs: every thing has exactly the tub that matches what it does; both tubs get something; 3 things, then 4 from level 6", () => {
    for (const ex of byMode("tubs")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const { pairs, items } = ex.answer;
      for (const it of items) expect(pairs[it.id]).toBe(THINGS[thingOf(it.art)].floats ? "float" : "sink");
      expect(new Set(Object.values(pairs)).size).toBe(2);
      expect(new Set(items.map((i) => thingOf(i.art))).size).toBe(items.length);
      expect(items).toHaveLength(levelOf(ex) >= 6 ? 4 : 3);
      expect(levelOf(ex)).toBeGreaterThanOrEqual(4);
    }
  });

  it("race: the boat with the hard push is the answer; flag: the right push sends the boat exactly to the flag, the others short or past", () => {
    for (const ex of byMode("race")) expect((ex.answer as { correct: string }).correct).toBe((ex.params!.hard ?? 0) === 0 ? "a" : "b");
    for (const ex of byMode("flag")) {
      const n = ex.params!.n!;
      const pushes = flagPushes(ex);
      expect(pushes).toHaveLength(SL_LEVELS[levelOf(ex)]!.flag.n);
      const right = (ex.answer as { correct: Push }).correct;
      expect(reachOf(right, n)).toBe(flagAt(ex));
      for (const p of pushes) if (p !== right) expect(Math.abs(reachOf(p, n) - flagAt(ex))).toBeGreaterThan(0.15);
      // stronger push, farther
      for (let i = 1; i < pushes.length; i++) expect(reachOf(pushes[i]!, n)).toBeGreaterThan(reachOf(pushes[i - 1]!, n));
    }
  });

  it("hat: exactly one hat keeps rain out (plastic or rubber); hats: the answer is every waterproof hat, never all four; shiny trap only at level 7", () => {
    expect(Object.entries(WATERPROOF).filter(([, v]) => v).map(([k]) => k).sort()).toEqual(["plastic", "rubber"]);
    for (const ex of byMode("hat")) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      const dry = ex.answer.options.filter((o) => WATERPROOF[hatOf(o.art)]);
      expect(dry.map((o) => o.id)).toEqual([ex.answer.correct]);
      expect(ex.answer.options).toHaveLength(SL_LEVELS[levelOf(ex)]!.hat.n);
      expect(ex.answer.options.some((o) => hatOf(o.art) === "sparkly")).toBe(levelOf(ex) === 7);
      expect(ex.objective.toLowerCase()).not.toMatch(/plastic|rubber/);
    }
    for (const ex of byMode("hats")) {
      if (ex.answer.kind !== "set") throw new Error("set");
      expect(ex.answer.options).toHaveLength(4);
      expect([...ex.answer.correct].sort()).toEqual(ex.answer.options.filter((o) => WATERPROOF[hatOf(o.art)]).map((o) => o.id).sort());
      expect(ex.answer.correct.length).toBeGreaterThanOrEqual(1);
      expect(ex.answer.correct.length).toBeLessThanOrEqual(2);
      if (levelOf(ex) === 7) expect(ex.answer.options.some((o) => hatOf(o.art) === "sparkly")).toBe(true);
    }
    expect(new Set(byMode("hats").map((e) => setOf(e).correct.length))).toEqual(new Set([1, 2]));
  });

  it("sun: melts first → the sunny one, stays frozen longer → the shady one (only from level 6); melt: frozen → drip → puddle, never already in order", () => {
    for (const ex of byMode("sun")) {
      const q = sunQ(ex);
      expect((ex.answer as { correct: string }).correct).toBe(q === "first" ? "sun" : "shade");
      if (q === "longer") expect(levelOf(ex)).toBeGreaterThanOrEqual(6);
    }
    expect(byMode("sun").some((e) => sunQ(e) === "longer")).toBe(true);
    for (const ex of byMode("melt")) {
      if (ex.answer.kind !== "sequence") throw new Error("sequence");
      const { order, pieces } = ex.answer;
      expect(order.map((id) => meltOf(pieces.find((p) => p.id === id)!.art))).toEqual([...MELT_STEPS]);
      expect(pieces.map((p) => p.id)).not.toEqual(order);
    }
  });

  it("parade: one boat floats (wood) and, in the two-part check, has a plastic roof; float form levels 0–2, 3 boats 3–6, 4 boats at 7", () => {
    for (const ex of byMode("parade")) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      const form = paradeForm(ex);
      const good = ex.answer.options.filter((o) => { const b = boatOf(o.art); return b.hull === "wood" && (form === "float" || b.roof === "plastic"); });
      expect(good.map((o) => o.id)).toEqual([ex.answer.correct]);
      const l = levelOf(ex);
      expect(form).toBe(l <= 2 ? "float" : "check");
      expect(ex.answer.options).toHaveLength(l <= 2 ? 2 : l === 7 ? 4 : 3);
    }
  });

  it("answer position is never fixed: the right answer turns up in every slot for every kind", () => {
    const slots = (m: Mode, slot: (e: Exercise) => number) => new Set(byMode(m).map(slot));
    expect(slots("guess", correctIndex)).toEqual(new Set([0, 1]));
    expect(slots("race", correctIndex)).toEqual(new Set([0, 1]));
    expect(slots("sun", correctIndex)).toEqual(new Set([0, 1]));
    expect(slots("flag", (e) => e.params!.n === 3 ? correctIndex(e) : -1)).toEqual(new Set([-1, 0, 1, 2]));
    expect(slots("flag", (e) => e.params!.n === 2 ? correctIndex(e) : -1)).toEqual(new Set([-1, 0, 1]));
    for (const m of ["spot", "hat", "parade"] as const) {
      for (const n of [2, 3, 4]) {
        const items = byMode(m).filter((e) => e.answer.kind === "choice" && e.answer.options.length === n);
        if (items.length) expect(new Set(items.map(correctIndex)), `${m} with ${n}`).toEqual(new Set(Array.from({ length: n }, (_, i) => i)));
      }
    }
    const hatsSlots = new Set(byMode("hats").flatMap((e) => setOf(e).correct.map((c) => setOf(e).options.findIndex((o) => o.id === c))));
    expect(hatsSlots).toEqual(new Set([0, 1, 2, 3]));
  });

  it("descriptions give the givens without the answer; no option label or art key gives the answer away", () => {
    for (const ex of all) {
      const d = ex.a11yDescription.toLowerCase();
      if (modeOf(ex) === "guess") expect(d).toContain("will it float on top, or sink");
      if (modeOf(ex) === "race") expect(d).toMatch(/hard push/);
      expect(d).not.toMatch(/the answer|correct/);
      if (ex.answer.kind === "choice") for (const o of ex.answer.options) expect(`${o.text ?? ""}`.toLowerCase()).not.toMatch(/dry|right|floats and/);
    }
  });
});

describe("Splash Lab: diagnosed hints, explanations and praise (text checked)", () => {
  const guess = (t: string) => byMode("guess").find((e) => guessThing(e) === t)!;
  it("Sink or Float misconceptions: 'big things sink' (log), 'small things float' (key, pebble, marble), otherwise what it is made of", () => {
    expect(floatMiss("log")).toBe("bigFloats");
    for (const t of ["key", "pebble", "marble"] as const) expect(floatMiss(t)).toBe("smallSinks");
    for (const t of ["spoon", "rock", "block", "apple", "cork"] as const) expect(floatMiss(t)).toBe("made");
    expect(text(hintFor(missWith(guess("log"), "sink")))).toMatch(/^Big things can float too!/);
    expect(text(hintFor(missWith(guess("key"), "float")))).toMatch(/^Small things can sink too! A metal key sinks/);
    expect(text(hintFor(missWith(guess("spoon"), "float")))).toMatch(/A metal spoon sinks/);
    expect(text(hintFor(missWith(guess("woodspoon"), "sink")))).toMatch(/A wooden spoon floats/);
    // never "light things float", and no rule for every shape ("metal sinks"): each line names its own thing
    for (const t of THING_IDS) {
      const line = text(THING_HINT[t]);
      expect(line.toLowerCase(), t).not.toMatch(/\blight\b|heavy|^metal sinks|\. metal sinks|\. stone sinks|\. glass sinks/);
      expect(line, t).not.toMatch(/MISSING/);
    }
  });

  it("spot and tubs: the hint is about the thing the child got wrong", () => {
    const spotSink = byMode("spot").find((e) => spotQ(e) === "sink" && e.answer.kind === "choice" && e.answer.options.some((o) => thingOf(o.art) === "log"))!;
    if (spotSink.answer.kind !== "choice") throw new Error("choice");
    const logOpt = spotSink.answer.options.find((o) => thingOf(o.art) === "log")!;
    expect(missedThing(spotSink, logOpt.id)).toBe("log");
    expect(text(hintFor(missWith(spotSink, logOpt.id)))).toMatch(/Big things can float too/);
    const tubs = byMode("tubs")[0]!;
    if (tubs.answer.kind !== "match") throw new Error("match");
    const [first, ...rest] = tubs.answer.items;
    const value = Object.fromEntries([[first!.id, tubs.answer.pairs[first!.id] === "float" ? "sink" : "float"], ...rest.map((it) => [it.id, (tubs.answer as { pairs: Record<string, string> }).pairs[it.id]!])]);
    expect(hintFor(missWith(tubs, value))).toBe(THING_HINT[thingOf(first!.art)]);
  });

  it("Push the Boat: soft push → 'goes a little way'; flag: too soft / too hard, and the push the hint asks for is still available", () => {
    const race = byMode("race")[0]!;
    const wrong = (race.answer as { correct: string }).correct === "a" ? "b" : "a";
    expect(text(hintFor(missWith(race, wrong)))).toMatch(/soft push goes a little way/);
    for (const ex of byMode("flag").slice(0, 200)) {
      const right = (ex.answer as { correct: Push }).correct;
      for (const p of flagPushes(ex)) {
        if (p === right) continue;
        const miss = diagnoseFlag(ex, p);
        expect(miss).toBe(PUSHES.indexOf(p) < PUSHES.indexOf(right) ? "soft" : "hard");
        const s = missWith(ex, p);
        expect(text(hintFor(s))).toMatch(miss === "soft" ? /Try a harder push/ : /Try a softer push/);
        // the push the hint points to exists and is not greyed out
        const avail = flagPushes(ex).filter((q) => !s.eliminated.includes(q));
        expect(avail.some((q) => (miss === "soft" ? PUSHES.indexOf(q) > PUSHES.indexOf(p) : PUSHES.indexOf(q) < PUSHES.indexOf(p)))).toBe(true);
      }
    }
  });

  it("Rain Hat Shop: the soaking material decides the hint (paper, wool, straw gaps, shiny trap); a missed dry hat → 'one more'", () => {
    for (const ex of byMode("hat").slice(0, 300)) {
      if (ex.answer.kind !== "choice") throw new Error("choice");
      for (const o of ex.answer.options) {
        if (o.id === ex.answer.correct) continue;
        const m = hatOf(o.art);
        expect(diagnoseHat(ex, o.id)).toBe(m);
      }
    }
    expect(text("sl.hint.hat.straw")).toMatch(/gaps/);
    expect(text("sl.hint.hat.sparkly")).toMatch(/^Shiny doesn't mean waterproof/);
    const two = byMode("hats").find((e) => setOf(e).correct.length === 2)!;
    if (two.answer.kind !== "set") throw new Error("set");
    expect(diagnoseHat(two, [two.answer.correct[0]!])).toBe("more");
    expect(text(hintFor(missWith(two, [two.answer.correct[0]!])))).toMatch(/One more hat/);
    const soak = two.answer.options.find((o) => !WATERPROOF[hatOf(o.art)])!;
    // every dry hat already picked, plus a soaker: after the miss only Ready is left to press (not "find a hat")
    expect(hintFor(missWith(two, [...two.answer.correct, soak.id]))).toBe(`sl.hint.hats.ready-${hatOf(soak.art)}`);
    expect(text(hintFor(missWith(two, [...two.answer.correct, soak.id])))).toMatch(/so it's out\. Now press Ready!$/);
    // one dry hat and a soaker: one more dry hat to find
    expect(text(hintFor(missWith(two, [two.answer.correct[0]!, soak.id])))).toBe("That hat got soggy. One more hat keeps the rain out!");
    // only soakers: find a hat rain runs off
    expect(hintFor(missWith(two, [soak.id]))).toBe(`sl.hint.hat.${hatOf(soak.art)}`);
    expect(text(hintFor(missWith(two, [soak.id])))).not.toMatch(/press Ready/);
    // and for every tap-all item the line fits the state: "press Ready" only when every dry hat is chosen
    for (const ex of byMode("hats").slice(0, 200)) {
      const a = setOf(ex);
      const soaker = a.options.find((o) => !a.correct.includes(o.id))!.id;
      for (const picked of [[...a.correct, soaker], [soaker], [a.correct[0]!, soaker]]) {
        const all = a.correct.every((c) => picked.includes(c));
        const line = text(hintFor(missWith(ex, picked)));
        expect(/press Ready/.test(line), `${ex.id} ${picked.join(",")}: ${line}`).toBe(all);
      }
    }
  });

  it("Sunny Ice Pops: the question decides the hint (warm sun / cool shade); melt order: backwards, middle swapped, wrong start", () => {
    const first = byMode("sun").find((e) => sunQ(e) === "first")!;
    const longer = byMode("sun").find((e) => sunQ(e) === "longer")!;
    expect(text(hintFor(missWith(first, "shade")))).toMatch(/warm sun/);
    expect(text(hintFor(missWith(longer, "sun")))).toMatch(/shade/);
    const melt = byMode("melt")[0]!;
    if (melt.answer.kind !== "sequence") throw new Error("sequence");
    const id = (s: string) => melt.answer.kind === "sequence" ? melt.answer.pieces.find((p) => meltOf(p.art) === s)!.id : "";
    expect(diagnoseMelt(melt, [id("puddle"), id("drip"), id("frozen")])).toBe("reverse");
    expect(diagnoseMelt(melt, [id("frozen"), id("puddle"), id("drip")])).toBe("middle");
    expect(diagnoseMelt(melt, [id("drip"), id("frozen"), id("puddle")])).toBe("start");
    expect(text(hintFor(missWith(melt, [id("puddle"), id("drip"), id("frozen")])))).toMatch(/start frozen/);
  });

  it("Parade Check: stone → sinks; paper roof → soggy; both; the float form only talks about floating", () => {
    const check = byMode("parade").find((e) => paradeForm(e) === "check" && e.answer.kind === "choice" && e.answer.options.length === 4)!;
    if (check.answer.kind !== "choice") throw new Error("choice");
    const by = (hull: string, roof: string) => choiceOf(check).options.find((o) => { const b = boatOf(o.art); return b.hull === hull && b.roof === roof; })!.id;
    expect(diagnoseParade(check, by("stone", "plastic"))).toBe("sinks");
    expect(diagnoseParade(check, by("wood", "paper"))).toBe("soggy");
    expect(diagnoseParade(check, by("stone", "paper"))).toBe("both");
    expect(text(hintFor(missWith(check, by("wood", "paper"))))).toMatch(/floats, but a paper roof/);
    const float = byMode("parade").find((e) => paradeForm(e) === "float")!;
    const wrong = choiceOf(float).options.find((o) => o.id !== choiceOf(float).correct)!.id;
    expect(text(hintFor(missWith(float, wrong)))).not.toMatch(/roof|dry/);
  });

  it("every hint line belongs to one inner game only (no hint written for one game is reused by another)", () => {
    const owner = new Map<string, InnerGame>();
    for (const ex of all) {
      const a = ex.answer;
      const wrongs: AnswerValue[] =
        a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct).map((o) => o.id)
        : a.kind === "set" ? [[a.correct[0]!], a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id)]
        : a.kind === "sequence" ? [[...a.order].reverse()]
        : a.kind === "match" ? [Object.fromEntries(a.items.map((it) => [it.id, a.pairs[it.id] === "float" ? "sink" : "float"]))]
        : [];
      for (const w of wrongs) {
        const line = hintFor(missWith(ex, w));
        expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
        const g = GAME_OF[modeOf(ex)];
        if (owner.has(line)) expect(owner.get(line), line).toBe(g);
        owner.set(line, g);
      }
    }
    expect(owner.size).toBeGreaterThan(25);
  });

  it("explanations, idle lines and praise exist for every item; praise is about process, never ability or speed", () => {
    for (const ex of [labTutorial, ...all.slice(0, 2000)]) {
      for (const id of [explainFor(ex), ...praiseFor(ex), idleFor(ex) ?? "sl.idle"]) expect(VOICE_LINES[id], `${ex.id}: ${id}`).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("sl.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy/);
    // icon-only tools get a spoken cue: Undo (melt) is named in the explanation and the idle line
    expect(text("sl.help.meltUndo")).toMatch(/curly arrow takes one back/);
    expect(text("sl.help.meltUndo")).toMatch(/Changed your mind\?/); // a "when", not an order: Undo is disabled at the start
  });

  it("worked examples: tubs post each thing, tap-all lights each dry hat, melt fills each space; one-pick kinds just glow", () => {
    for (const ex of all.slice(0, 1500)) {
      const a = ex.answer;
      const n = alongStepsFor(ex);
      if (modeOf(ex) === "tubs" && a.kind === "match") expect(n).toBe(a.items.length);
      else if (modeOf(ex) === "hats" && a.kind === "set") expect(n).toBe(a.correct.length);
      else if (modeOf(ex) === "melt") expect(n).toBe(3);
      else expect(n).toBe(0);
    }
  });
});

describe("Splash Lab: the hint ladder through the real reducer", () => {
  it("one-pick: miss 1 greys the wrong pick, miss 2 (3+ options) models the answer; nothing blocks a typical wrong answer", () => {
    const hat = byMode("hat").find((e) => e.answer.kind === "choice" && e.answer.options.length === 3)!;
    if (hat.answer.kind !== "choice") throw new Error("choice");
    const [w1, w2] = hat.answer.options.filter((o) => o.id !== (hat.answer as { correct: string }).correct);
    let s = submit(initExercise(hat), w1!.id);
    expect(s.hintStage).toBe(1);
    expect(s.eliminated).toEqual([w1!.id]);
    s = submit(s, w2!.id);
    expect(s.hintStage).toBe(2);
    expect(s.model).toBe(hat.answer.correct);
    s = submit(s, hat.answer.correct);
    expect(s.phase).toBe("solved");
  });

  it("tubs: a wrong sort is submittable and marks each thing; melt and hats reach the modelled answer on miss 2", () => {
    const tubs = byMode("tubs")[0]!;
    if (tubs.answer.kind !== "match") throw new Error("match");
    const allFloat = Object.fromEntries(tubs.answer.items.map((it) => [it.id, "float"]));
    const s = submit(initExercise(tubs), allFloat);
    expect(s.attempts).toBe(1);
    for (const it of tubs.answer.items) expect(s.check!.parts![it.id]).toBe(tubs.answer.pairs[it.id] === "float");
    const melt = byMode("melt")[0]!;
    if (melt.answer.kind !== "sequence") throw new Error("sequence");
    const rev = [...melt.answer.order].reverse();
    let m = submit(initExercise(melt), rev);
    m = submit(m, rev);
    expect(m.model).toEqual(melt.answer.order);
    expect(validateAnswer(melt.answer, melt.answer.order).correct).toBe(true);
    const hats = byMode("hats")[0]!;
    if (hats.answer.kind !== "set") throw new Error("set");
    const wrongHat = hats.answer.options.find((o) => !WATERPROOF[hatOf(o.art)])!.id;
    let h = submit(initExercise(hats), [wrongHat]);
    expect(h.eliminated).toContain(wrongHat);
    const w2 = hats.answer.options.find((o) => !WATERPROOF[hatOf(o.art)] && !h.eliminated.includes(o.id))!.id;
    h = submit(h, [w2]);
    expect(h.hintStage).toBe(2);
    expect(h.model).toEqual(hats.answer.correct);
  });
});

describe("Splash Lab: voice, captions and registry", () => {
  const voice = JSON.parse(readFileSync("src/games/splash-lab/voice.json", "utf8")) as { lines: Record<string, { text: string; vary?: Record<string, string[]> }> };
  it("every prompt is a line whose caption matches the on-screen text exactly; every vary value is covered", () => {
    for (const ex of [labTutorial, ...all]) {
      const p = ex.prompt!;
      expect(VOICE_LINES[p.line], p.line).toBeDefined();
      expect(renderLine(p.line, { ...p.vars }), ex.id).toBe(p.text);
      for (const [k, v] of Object.entries(p.vars ?? {})) expect(VOICE_LINES[p.line]!.vary?.[k], `${p.line} ${k}`).toContain(v);
    }
    expect(voice.lines["sl.prompt.guess"]!.vary!.thing!.sort()).toEqual(THING_IDS.filter((t) => t !== "spoon" && t !== "woodspoon").sort());
    expect(voice.lines["sl.prompt.guess.spoon"]!.vary!.mat).toEqual(["metal", "wooden"]);
  });

  it("lines are short (≤ 14 words), all prefixed sl., and the shared engine ids map to world lines", () => {
    for (const [id, line] of Object.entries(voice.lines)) {
      expect(id.startsWith("sl."), id).toBe(true);
      expect(line.text.split(/\s+/).length, id).toBeLessThanOrEqual(14);
    }
    for (const id of ["sl.hint.show", "sl.hint.yourTurn", "sl.retry", "sl.check", "sl.ready", "sl.back"]) expect(voice.lines[id]).toBeDefined();
  });

  it("the pack registers the world with its four skills under the sci library, no prerequisites, and a water-safety note for grown-ups", () => {
    const w = pack.worlds![0]!;
    expect(w.id).toBe("splash-lab");
    expect(w.subject).toBe("sci");
    expect(w.ages).toEqual([3, 5]);
    expect([...w.skills].sort()).toEqual([...splashLab.skillIds].sort());
    expect(w.characters[0]).toBe("dabble");
    for (const s of pack.skills!) {
      expect(s.prerequisites).toEqual([]);
      expect(s.id.startsWith("sci.")).toBe(true);
    }
    expect(w.parentDescription).toMatch(/grown-up right there/);
    expect(w.parentDescription).not.toMatch(/proven|guarantee/i);
    expect(HAT_NAME.sparkly).toMatch(/shiny/);
  });
});
