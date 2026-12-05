import { describe, expect, it } from "vitest";
import { VOICE_LINES } from "../../src/audio/voiceLines";
import { checkRegistry, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { Answer, AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { riverTutorial, riverbankHomes } from "../../src/games/riverbank-homes/definition";
import {
  ALSO_HOME, ANIMAL_NAME, AWAKE, BABIES_WORD, BAND, CHANGERS, EATS, GAME_OF, GROWN_OF, HOME_OF, KIND_LABEL, KIND_OPTIONS, KIND_PROMPT, LOOKS_LIKE, PLANT_NEEDS, RH_LEVELS, RH_MAX_LEVEL, SCENES, TUTORIAL_ANIMAL,
  animalOf, awakeQ, babyOf, familyOf, foodOf, generateRiverbankHomes, homeOf, isChanger, modeOf, needOf, sceneOf, subjectAnimal,
  type Animal, type Eater, type HomeAnimal, type InnerGame, type Mode, type Waker,
} from "../../src/games/riverbank-homes/generator";
import {
  alongSayFor, alongStepsFor, diagnoseGrown, diagnosePlant, diagnoseRoll, explainFor, hintFor, idleFor, innerGameKey, missedHomeAnimal, missedWaker, numberLine, praiseFor,
} from "../../src/games/riverbank-homes/logic";
import pack from "../../src/content/packs/riverbank-homes";

type ChoiceA = Extract<Answer, { kind: "choice" }>;
type MatchA = Extract<Answer, { kind: "match" }>;
type SetA = Extract<Answer, { kind: "set" }>;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const matchOf = (e: Exercise) => e.answer as MatchA;
const setOf = (e: Exercise) => e.answer as SetA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= RH_MAX_LEVEL; level++) all.push(...generateBand(riverbankHomes, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const correctIndex = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer.options.findIndex((o) => o.id === (ex.answer as ChoiceA).correct) : -1);
const gamesAt = (l: number) => new Set(RH_LEVELS[l]!.kinds.map((m) => GAME_OF[m]));
const rightArt = (e: Exercise) => choiceOf(e).options.find((o) => o.id === choiceOf(e).correct)!.art;
/** A typical wrong answer for any item (the first wrong option, every animal in a wrong place, ...). */
function wrongsFor(ex: Exercise): AnswerValue[] {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id)).map((o) => o.id);
  if (a.kind === "set") return [[a.correct[0]!], a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id), [...a.correct, a.options.find((o) => !a.correct.includes(o.id))!.id]];
  if (a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    return [Object.fromEntries(a.items.map((it) => [it.id, ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!]))];
  }
  if (a.kind === "number") return (a.choices ?? []).filter((c) => c !== a.value);
  return [];
}

describe("Riverbank Homes: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (where does the frog live?) that lints", () => {
    expect(RH_LEVELS).toHaveLength(8);
    expect(riverbankHomes.progression).toMatchObject({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3 });
    expect(riverbankHomes.exercises.filter((e) => e.tutorial)).toEqual([riverTutorial]);
    expect(riverTutorial.difficulty).toBe(1);
    expect(lintExercise(riverTutorial)).toEqual([]);
    expect(modeOf(riverTutorial)).toBe("home");
    expect(subjectAnimal(riverTutorial)).toBe(TUTORIAL_ANIMAL);
    expect(choiceOf(riverTutorial).options.map((o) => homeOf(o.art))).toEqual(["burrow", "pond"]);
    expect(homeOf(rightArt(riverTutorial))).toBe("pond");
    expect(pack.worlds![0]!.maxLevel).toBe(RH_MAX_LEVEL);
  });

  it("level 0 is Home Sweet Home only; each level unlocks at most one new inner game, the new kind first; all five by level 4", () => {
    expect([...gamesAt(0)]).toEqual(["home-sweet-home"]);
    for (let l = 1; l <= RH_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[RH_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
    }
    for (let l = 4; l <= RH_MAX_LEVEL; l++) expect(gamesAt(l).size, `level ${l}`).toBe(5);
  });

  it("each level adds at most three new ideas (new kinds, question forms, option / item counts), counted from the generated items", () => {
    const ideas = (l: number): Set<string> => {
      const s = new Set<string>();
      for (const ex of all.filter((e) => levelOf(e) === l && modeOf(e) !== "roll")) {
        const m = modeOf(ex);
        s.add(innerGameKey(ex));
        const a = ex.answer;
        if (a.kind === "choice" || a.kind === "set") s.add(`${m}:${a.options.length}`);
        if (a.kind === "match") s.add(`${m}:${a.items.length}`);
      }
      return s;
    };
    let before = new Set<string>();
    for (let l = 0; l <= RH_MAX_LEVEL; l++) {
      const now = ideas(l);
      const freshKinds = [...now].filter((k) => !k.includes(":") && !before.has(k));
      // a new kind brings its own option count: one idea, not two
      const fresh = [...now].filter((k) => !before.has(k) && !(k.includes(":") && freshKinds.some((f) => f.split("-")[0] === k.split(":")[0])));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(3);
      before = new Set([...before, ...now]);
    }
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill and the rh- prefix, ages 3–5, difficulty = level + 1`, () => {
    const problems: string[] = [];
    const skills = new Set(registry.skills.map((s) => s.id));
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!riverbankHomes.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (!ex.id.startsWith(`${EXERCISE_PREFIX["riverbank-homes"]}-`)) problems.push(`${ex.id}: prefix`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      const m = modeOf(ex);
      if (m !== "roll" && !RH_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (m === "roll") || !!ex.closer !== (m === "roll")) problems.push(`${ex.id}: closer placement`);
      if (ex.variety !== m) problems.push(`${ex.id}: variety`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= RH_MAX_LEVEL; level++) for (const ex of buildRound(riverbankHomes, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= RH_MAX_LEVEL; level++) {
      expect(buildRound(riverbankHomes, { level, seed: 9 })).toEqual(buildRound(riverbankHomes, { level, seed: 9 }));
      expect(buildRound(riverbankHomes, { level, seed: 9 }).exercises).not.toEqual(buildRound(riverbankHomes, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) {
        expect(generateRiverbankHomes(level, createRng(42), i)).toEqual(generateRiverbankHomes(level, createRng(42), i));
        expect(generateRiverbankHomes(level, createRng(42), i, { seed: 5 })).toEqual(generateRiverbankHomes(level, createRng(42), i, { seed: 5 }));
      }
    }
    expect(generateRiverbankHomes(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generateRiverbankHomes(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("no subject twice in a band within one kind (animal, baby, eater, scene), and level 0 never re-asks the tutorial's frog", () => {
    for (const seed of SEEDS) for (let level = 0; level <= RH_MAX_LEVEL; level++) {
      const band = generateBand(riverbankHomes, level, seed, BAND);
      for (const m of ["home", "grown", "snack", "kind"] as Mode[]) {
        const subj = band.filter((e) => modeOf(e) === m).map((e) => (m === "grown" ? babyOf(e) : m === "kind" ? sceneOf(e) : subjectAnimal(e)));
        expect(new Set(subj).size, `L${level} s${seed} ${m}: ${subj.join(",")}`).toBe(subj.length);
      }
      const awake = band.filter((e) => modeOf(e) === "awake").map((e) => `${awakeQ(e)}:${animalOf(rightArt(e))}`);
      expect(new Set(awake).size, `L${level} s${seed} awake`).toBe(awake.length);
      if (level === 0) expect(band.filter((e) => modeOf(e) === "home").map(subjectAnimal), `L0 s${seed}`).not.toContain(TUTORIAL_ANIMAL);
    }
  });

  it("level 0 plays the tutorial, then one more single animal, then the first match; level-0 matches never bring back the tutorial's frog", () => {
    for (const seed of SEEDS) {
      const round = buildRound(riverbankHomes, { level: 0, seed });
      let p = initialProgression(riverbankHomes.progression, 1);
      const played: Exercise[] = [];
      for (let k = 0; k < 3; k++) {
        const ex = selectNextExercise(round, p, riverbankHomes.progression)!;
        played.push(ex);
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, riverbankHomes.progression);
      }
      expect(played.map((e) => (e.tutorial ? "TUT" : modeOf(e))), `seed ${seed}`).toEqual(["TUT", "home", "homes"]);
      for (const ex of generateBand(riverbankHomes, 0, seed, BAND).filter((e) => modeOf(e) === "homes")) expect(matchOf(ex).items.map((it) => animalOf(it.art)), ex.id).not.toContain(TUTORIAL_ANIMAL);
    }
  });

  it("a played round mixes kinds (≤ 4 of one kind), ends with the roll call, and step-ups bring at most two new inner games, each explained", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= RH_MAX_LEVEL; level++) {
      for (const firstTry of [true, false]) {
        const round = buildRound(riverbankHomes, { level, seed });
        let p = initialProgression(riverbankHomes.progression, level + 1);
        const played: Exercise[] = [];
        for (let k = 0; k < BAND; k++) {
          const ex = selectNextExercise(round, p, riverbankHomes.progression)!;
          if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
          played.push(ex);
          p = { ...p, played: [...p.played, ex.id] };
          p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: firstTry ? 0 : 1 }, riverbankHomes.progression);
        }
        const modes = played.map(modeOf);
        const tag = `L${level} s${seed}: ${modes.join(",")}`;
        expect(modes.at(-1), tag).toBe("roll");
        expect(modes.slice(0, -1), tag).not.toContain("roll");
        const counts = new Map<Mode, number>();
        for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
        expect(Math.max(...counts.values()), tag).toBeLessThanOrEqual(4);
        expect(new Set(modes.slice(0, -1)).size, tag).toBeGreaterThanOrEqual(2);
        const newGames = new Set(played.map((e) => GAME_OF[modeOf(e)]).filter((g: InnerGame) => g !== "roll-call" && !gamesAt(level).has(g)));
        expect(newGames.size, tag).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("Riverbank Homes: facts are right and every item has exactly one right answer", () => {
  it("homes: the right home is the animal's; no other plausible home is ever offered beside it (duck/pond+tree hole, frog/log, honeybee/tree hole+burrow+log, owl/hive)", () => {
    expect(HOME_OF).toEqual({ duck: "nest", rabbit: "burrow", frog: "pond", bee: "hive", owl: "treehole", beetle: "log" });
    expect(ANIMAL_NAME.bee).toBe("honeybee");
    expect([...ALSO_HOME.bee].sort()).toEqual(["burrow", "log", "treehole"]);
    expect([...ALSO_HOME.duck].sort()).toEqual(["pond", "treehole"]);
    expect(ALSO_HOME.owl).toContain("hive");
    for (const ex of byMode("home")) {
      const a = subjectAnimal(ex) as HomeAnimal;
      const homes = choiceOf(ex).options.map((o) => homeOf(o.art));
      expect(homeOf(rightArt(ex))).toBe(HOME_OF[a]);
      expect(homes.filter((h) => h === HOME_OF[a])).toHaveLength(1);
      for (const h of ALSO_HOME[a]) expect(homes, ex.id).not.toContain(h);
      expect(homes).toHaveLength(levelOf(ex) === 0 ? 2 : 3);
      if (levelOf(ex) === 0) expect(["duck", "rabbit", "frog", "bee"]).toContain(a);
      expect(ex.objective.toLowerCase()).not.toContain(HOME_OF[a]);
    }
    for (const ex of byMode("homes")) {
      const m = matchOf(ex);
      const animals = m.items.map((it) => animalOf(it.art) as HomeAnimal);
      const targets = m.targets.map((t) => homeOf(t.art));
      for (const it of m.items) expect(m.pairs[it.id]).toBe(HOME_OF[animalOf(it.art) as HomeAnimal]);
      for (const a of animals) for (const h of ALSO_HOME[a]) expect(targets, ex.id).not.toContain(h);
      expect(new Set(animals).size).toBe(animals.length);
      expect(new Set(targets).size).toBe(targets.length);
      expect(m.items).toHaveLength(RH_LEVELS[levelOf(ex)]!.homes.n);
      // levels 6–7: one spare home nobody in the item lives in, so the last animal can't be placed by elimination
      expect(m.targets, ex.id).toHaveLength(levelOf(ex) >= 6 ? 4 : m.items.length);
    }
    // the owl item never shows the hive; the honeybee never sees a burrow or a log
    for (const ex of byMode("home").filter((e) => subjectAnimal(e) === "owl")) expect(choiceOf(ex).options.map((o) => homeOf(o.art)), ex.id).not.toContain("hive");
    for (const ex of byMode("home").filter((e) => subjectAnimal(e) === "bee")) for (const h of ["burrow", "log", "treehole"]) expect(choiceOf(ex).options.map((o) => homeOf(o.art)), ex.id).not.toContain(h);
  });

  it("grown-ups: the right grown-up is the baby's; tadpoles meet the trout and caterpillars the beetle (the look-alike trap); changers only from level 3", () => {
    for (const ex of byMode("grown")) {
      const b = babyOf(ex);
      const opts = choiceOf(ex).options.map((o) => animalOf(o.art));
      expect(animalOf(rightArt(ex))).toBe(GROWN_OF[b]);
      expect(new Set(opts).size).toBe(3);
      if (b === "tadpole") expect(opts).toContain("trout");
      if (b === "caterpillar") expect(opts).toContain("beetle");
      if (CHANGERS.includes(b)) expect(levelOf(ex)).toBeGreaterThanOrEqual(3);
      expect(isChanger(ex)).toBe(CHANGERS.includes(b));
    }
    // the level that brings the changers meets one in every round
    for (const seed of SEEDS) expect(generateBand(riverbankHomes, 3, seed, BAND).some((e) => modeOf(e) === "grown" && isChanger(e)), `seed ${seed}`).toBe(true);
    for (const ex of byMode("families")) {
      const m = matchOf(ex);
      for (const it of m.items) expect(m.pairs[it.id]).toBe(GROWN_OF[animalOf(it.art) as keyof typeof GROWN_OF]);
      expect(m.items.some((it) => CHANGERS.includes(animalOf(it.art) as (typeof CHANGERS)[number]))).toBe(true);
      expect(new Set(Object.values(m.pairs)).size).toBe(m.items.length);
      expect(m.items).toHaveLength(levelOf(ex) === 7 ? 3 : 2);
      // one spare grown-up with no baby: the changer's look-alike trap (not solvable by elimination)
      expect(m.targets, ex.id).toHaveLength(m.items.length + 1);
      const spare = m.targets.filter((t) => !Object.values(m.pairs).includes(t.id));
      expect(spare, ex.id).toHaveLength(1);
      const changers = m.items.map((it) => animalOf(it.art) as (typeof CHANGERS)[number]).filter((b) => CHANGERS.includes(b));
      expect(changers.map((b) => LOOKS_LIKE[b])).toContain(animalOf(spare[0]!.art));
    }
  });

  it("snack: one right food per item from the fact table; the fox (an omnivore) gets berries or a beetle, never both at once; no prey animals anywhere", () => {
    for (const ex of byMode("snack")) {
      const e = subjectAnimal(ex) as Eater;
      const foods = choiceOf(ex).options.map((o) => foodOf(o.art));
      const right = foods.filter((f) => EATS[e].right.includes(f));
      expect(right, ex.id).toHaveLength(1);
      expect(foodOf(rightArt(ex))).toBe(right[0]);
      for (const f of foods) expect([...EATS[e].right, ...EATS[e].wrong]).toContain(f);
    }
    const foxRight = new Set(byMode("snack").filter((e) => subjectAnimal(e) === "fox").map((e) => foodOf(rightArt(e))));
    expect(foxRight).toEqual(new Set(["berries", "beetle"]));
    // the owl (which hunts small animals) never appears in Snack Time; no food is an animal other than insects
    expect(Object.keys(EATS)).not.toContain("owl");
    expect(byMode("snack").some((e) => subjectAnimal(e) === "owl")).toBe(false);
  });

  it("plant: sunshine and water are the answer; a cookie always, a ball at level 7", () => {
    expect([...PLANT_NEEDS]).toEqual(["sun", "water"]);
    for (const ex of byMode("plant")) {
      const s = setOf(ex);
      expect(s.correct.map((id) => needOf(s.options.find((o) => o.id === id)!.art)).sort()).toEqual(["sun", "water"]);
      expect(s.options).toHaveLength(levelOf(ex) === 7 ? 4 : 3);
      expect(s.options.some((o) => needOf(o.art) === "cookie")).toBe(true);
    }
  });

  it("day or night: exactly one option matches the question; only clear-cut animals; the day question only from level 6", () => {
    expect(AWAKE).toEqual({ bee: "day", butterfly: "day", dragonfly: "day", kingfisher: "day", owl: "night", bat: "night", hedgehog: "night" });
    for (const ex of byMode("awake")) {
      const q = awakeQ(ex);
      const match = choiceOf(ex).options.filter((o) => AWAKE[animalOf(o.art) as Waker] === q);
      expect(match.map((o) => o.id)).toEqual([choiceOf(ex).correct]);
      if (q === "day") expect(levelOf(ex)).toBeGreaterThanOrEqual(6);
    }
    expect(byMode("awake").some((e) => awakeQ(e) === "day")).toBe(true);
    for (const ex of byMode("sort")) {
      const m = matchOf(ex);
      for (const it of m.items) expect(m.pairs[it.id]).toBe(AWAKE[animalOf(it.art) as Waker]);
      expect(new Set(Object.values(m.pairs)).size).toBe(2);
      expect(m.items).toHaveLength(levelOf(ex) >= 6 ? 4 : 3);
    }
    // three night animals: a sort of four no longer always shows both this owl and the bat; the new animals turn up
    const sort4 = byMode("sort").filter((e) => matchOf(e).items.length === 4).map((e) => matchOf(e).items.map((it) => animalOf(it.art)));
    expect(sort4.some((xs) => !(xs.includes("owl") && xs.includes("bat")))).toBe(true);
    const seen = new Set([...byMode("sort"), ...byMode("awake")].flatMap((e) => (e.answer.kind === "match" ? e.answer.items : choiceOf(e).options).map((o) => animalOf(o.art))));
    for (const w of ["hedgehog", "kingfisher"]) expect(seen, w).toContain(w);
  });

  it("gentle explorer: one kind idea and two others per scene, each with its own spoken label; eggs stay in the nest", () => {
    for (const ex of byMode("kind")) {
      const s = sceneOf(ex);
      const a = choiceOf(ex);
      expect(a.correct).toBe(KIND_OPTIONS[s].right);
      expect(a.options.map((o) => o.id).sort()).toEqual([KIND_OPTIONS[s].right, ...KIND_OPTIONS[s].wrong].sort());
      for (const o of a.options) {
        expect(VOICE_LINES[o.say!], o.say).toBeDefined();
        expect(text(o.say!).replace(/\.$/, "")).toBe(KIND_LABEL[s][o.id]);
      }
      expect(text(ex.prompt!.line)).toBe(KIND_PROMPT[s]);
    }
    expect(KIND_OPTIONS.eggs.right).toBe("look");
    expect(KIND_OPTIONS.eggs.wrong).toContain("take");
  });

  it("roll call: n babies, three numbers in counting order around n, n in every slot across items; ranges grow with the level", () => {
    const slots = new Set<number>();
    for (const ex of byMode("roll")) {
      if (ex.answer.kind !== "number") throw new Error("number");
      const { value, choices } = ex.answer;
      const r = RH_LEVELS[levelOf(ex)]!.roll;
      expect(value).toBeGreaterThanOrEqual(r.min);
      expect(value).toBeLessThanOrEqual(r.max);
      expect(choices).toHaveLength(3);
      expect(choices![1]! - choices![0]!).toBe(1);
      expect(choices![2]! - choices![1]!).toBe(1);
      expect(choices![0]).toBeGreaterThanOrEqual(1);
      slots.add(choices!.indexOf(value));
      expect(ex.objective).not.toMatch(/\d/);
      expect(ex.prompt!.vars!.babies).toBe(BABIES_WORD[familyOf(ex)]);
    }
    expect(slots).toEqual(new Set([0, 1, 2]));
  });

  it("answer position is never fixed: the right answer turns up in every slot for every one-pick kind", () => {
    for (const m of ["home", "grown", "snack", "awake", "kind"] as Mode[]) {
      for (const n of [2, 3]) {
        const items = byMode(m).filter((e) => choiceOf(e).options.length === n);
        if (items.length) expect(new Set(items.map(correctIndex)), `${m} with ${n}`).toEqual(new Set(Array.from({ length: n }, (_, i) => i)));
      }
    }
    const plantSlots = new Set(byMode("plant").flatMap((e) => setOf(e).correct.map((c) => setOf(e).options.findIndex((o) => o.id === c))));
    expect(plantSlots).toEqual(new Set([0, 1, 2, 3]));
  });

  it("descriptions give the givens without the answer; option ids and text never give the answer away; behaviour lines say 'this owl'", () => {
    for (const ex of all) {
      const d = ex.a11yDescription.toLowerCase();
      expect(d).not.toMatch(/the answer|correct|right one/);
      if (ex.answer.kind === "choice" && modeOf(ex) !== "kind") for (const o of ex.answer.options) expect(o.id).toMatch(/^[a-z]\d$/);
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) {
      if (!id.startsWith("rh.")) continue;
      if (/\bowl\b/i.test(line.text) && /sleep|night|day|hunt|fly|flies|rests/i.test(line.text)) expect(line.text, id).toMatch(/[Tt]his owl/);
      expect(line.text, id).not.toMatch(/\b(dead|die|kill|hurt|eat the mouse|mice|prey)\b/i);
    }
  });
});

describe("Riverbank Homes: diagnosed hints, explanations and praise (text checked)", () => {
  it("homes: the clue is about the animal whose home went wrong and names the need its home meets", () => {
    for (const ex of byMode("home").slice(0, 300)) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toBe(`rh.hint.home.${subjectAnimal(ex)}`);
    const ex = byMode("homes").find((e) => matchOf(e).items.length === 3)!;
    const m = matchOf(ex);
    const [first, ...rest] = m.items;
    const other = m.targets.find((t) => t.id !== m.pairs[first!.id])!.id;
    const value = Object.fromEntries([[first!.id, other], ...rest.map((it) => [it.id, m.pairs[it.id]!])]);
    expect(missedHomeAnimal(ex, value)).toBe(animalOf(first!.art));
    expect(hintFor(missWith(ex, value))).toBe(`rh.hint.home.${animalOf(first!.art)}`);
    expect(text("rh.hint.home.frog")).toMatch(/water to keep its skin wet/);
    expect(text("rh.hint.home.rabbit")).toMatch(/under the ground/);
    expect(text("rh.hint.home.owl")).toMatch(/^This owl/);
    // clues end with a question or a "look for", not the answer word alone
    for (const a of Object.keys(HOME_OF)) expect(text(`rh.hint.home.${a}`), a).toMatch(/[?!]$/);
  });

  it("grown-ups: picking the trout for a tadpole names 'looks like a fish'; look-alikes point at shared body parts", () => {
    expect(diagnoseGrown("tadpole", "trout")).toBe("tadpole-fish");
    expect(diagnoseGrown("tadpole", "duck")).toBe("tadpole");
    expect(diagnoseGrown("caterpillar", "beetle")).toBe("caterpillar-bug");
    const tad = byMode("grown").find((e) => babyOf(e) === "tadpole")!;
    const trout = choiceOf(tad).options.find((o) => animalOf(o.art) === "trout")!.id;
    expect(text(hintFor(missWith(tad, trout)))).toMatch(/^A tadpole looks like a little fish, but it isn't one!/);
    const duckling = byMode("grown").find((e) => babyOf(e) === "duckling")!;
    expect(text(hintFor(missWith(duckling, wrongsFor(duckling)[0]!)))).toMatch(/flat beak and webbed feet/);
    const fam = byMode("families")[0]!;
    const fm = matchOf(fam);
    const value = Object.fromEntries(fm.items.map((it, i) => [it.id, fm.targets[(fm.targets.findIndex((t) => t.id === fm.pairs[it.id]) + 1) % fm.targets.length]!.id]));
    expect(hintFor(missWith(fam, value))).toMatch(new RegExp(`^rh\\.hint\\.grown\\.${animalOf(fm.items[0]!.art)}`));
  });

  it("snack: the clue is per animal and never names a food the screen doesn't show as a choice of the right kind", () => {
    for (const ex of byMode("snack").slice(0, 300)) {
      const e = subjectAnimal(ex) as Eater;
      for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toBe(`rh.hint.snack.${e}`);
    }
    expect(text("rh.hint.snack.fox")).toMatch(/berries and beetles/);
    expect(text("rh.hint.snack.frog")).toMatch(/sticky tongue/);
    expect(text("rh.hint.snack.bat")).toMatch(/^This bat/);
  });

  it("plant: the line fits what is left to do (press Ready only when sunshine and water are both chosen)", () => {
    for (const ex of byMode("plant").slice(0, 200)) {
      const s = setOf(ex);
      const junk = s.options.filter((o) => !s.correct.includes(o.id));
      for (const j of junk) {
        const kind = needOf(j.art) as "cookie" | "ball";
        expect(diagnosePlant(ex, [...s.correct, j.id])).toBe(`ready-${kind}`);
        expect(text(hintFor(missWith(ex, [...s.correct, j.id])))).toMatch(/Now press the green button!$/);
        expect(diagnosePlant(ex, [j.id])).toBe(kind);
        expect(text(hintFor(missWith(ex, [s.correct[0]!, j.id])))).not.toMatch(/press the green button/);
      }
      expect(diagnosePlant(ex, [s.correct[0]!])).toBe("more");
      expect(text(hintFor(missWith(ex, [s.correct[0]!])))).toMatch(/^One more!/);
    }
  });

  it("day or night: the animal picked (or put on the wrong side) decides the clue; this owl and bats are awake at night", () => {
    for (const ex of byMode("awake").slice(0, 300)) for (const w of wrongsFor(ex)) {
      const picked = animalOf(choiceOf(ex).options.find((o) => o.id === w)!.art) as Waker;
      expect(missedWaker(ex, w)).toBe(picked);
      expect(hintFor(missWith(ex, w))).toBe(`rh.hint.awake.${picked}`);
    }
    expect(text("rh.hint.awake.owl")).toMatch(/^This owl sleeps in the day/);
    expect(text("rh.hint.awake.bat")).toMatch(/sleep in the day/);
    expect(text("rh.hint.awake.bee")).toMatch(/sunshine/);
  });

  it("gentle explorer: each tempting idea has its own line ('eggs stay in the nest', 'we watch, but we don't take')", () => {
    for (const s of SCENES) for (const w of KIND_OPTIONS[s].wrong) {
      const ex = byMode("kind").find((e) => sceneOf(e) === s)!;
      expect(hintFor(missWith(ex, w))).toBe(`rh.hint.kind.${s}.${w}`);
      expect(VOICE_LINES[`rh.hint.kind.${s}.${w}`]).toBeDefined();
    }
    expect(text("rh.hint.kind.eggs.take")).toMatch(/Eggs stay in the nest\.$/);
    expect(text("rh.hint.kind.tadpoles.jar")).toMatch(/we don't take/);
  });

  it("roll call: too many → count again (each tapped baby hops and shows its number); too few → tap every baby until each shows a number", () => {
    const ex = byMode("roll").find((e) => e.answer.kind === "number" && e.answer.choices![0]! < e.answer.value && e.answer.choices![2]! > e.answer.value)!;
    if (ex.answer.kind !== "number") throw new Error("number");
    expect(diagnoseRoll(ex, ex.answer.value + 1)).toBe("tooMany");
    expect(diagnoseRoll(ex, ex.answer.value - 1)).toBe("tooFew");
    // the board never lets a baby be counted twice, so the hints describe what it does show (a hop and a number)
    expect(text(hintFor(missWith(ex, ex.answer.value + 1)))).toMatch(/too many.*hops and shows its number/);
    expect(text(hintFor(missWith(ex, ex.answer.value - 1)))).toMatch(/more babies.*each one shows a number/);
    for (const k of ["tooMany", "tooFew"]) expect(text(`rh.hint.roll.${k}`)).not.toMatch(/twice|just once|missed one/);
  });

  it("every hint line belongs to one inner game only (no hint written for one game is reused by another)", () => {
    const owner = new Map<string, InnerGame>();
    for (const ex of all) {
      for (const w of wrongsFor(ex)) {
        const line = hintFor(missWith(ex, w));
        expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
        const g = GAME_OF[modeOf(ex)];
        if (owner.has(line)) expect(owner.get(line), line).toBe(g);
        owner.set(line, g);
      }
    }
    expect(owner.size).toBeGreaterThan(40);
  });

  it("explanations, idle lines and praise exist for every item; praise is about process, never ability or speed", () => {
    for (const ex of [riverTutorial, ...all.slice(0, 3000)]) {
      for (const id of [explainFor(ex), ...praiseFor(ex), idleFor(ex) ?? "rh.idle", ex.prompt!.line]) expect(VOICE_LINES[id], `${ex.id}: ${id}`).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("rh.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy/);
  });

  it("prompt variants cover every value the generator uses (so every prompt has a clip once rendered)", () => {
    for (const ex of all) {
      const vary = VOICE_LINES[ex.prompt!.line]!.vary;
      if (!vary) continue;
      for (const [k, values] of Object.entries(vary)) expect(values, `${ex.id} ${k}`).toContain(ex.prompt!.vars![k]);
    }
    const nVary = VOICE_LINES["rh.hint.rollTap"]!.vary!.n!;
    for (const ex of byMode("roll")) expect(nVary).toContain(ex.params!.n);
    for (const a of Object.keys(ANIMAL_NAME) as Animal[]) expect(ANIMAL_NAME[a].length).toBeGreaterThan(2);
  });

  it("worked examples: match kinds place each animal, plant lights each need, roll counts each baby aloud; one-pick kinds just glow", () => {
    for (const ex of all.slice(0, 2000)) {
      const a = ex.answer;
      const n = alongStepsFor(ex);
      const m = modeOf(ex);
      if (a.kind === "match") expect(n).toBe(a.items.length);
      else if (m === "plant") expect(n).toBe(2);
      else if (m === "roll" && a.kind === "number") expect(n).toBe(a.value);
      else expect(n).toBe(0);
      // the runner says no numbers itself: the roll board says each one as a captioned catalogue line
      expect(alongSayFor(ex, 0)).toBeNull();
    }
  });
});

describe("Riverbank Homes: words match the screen and praise only what the child did", () => {
  it("praise: after the worked model it praises following the model; kind and roll praise only what every child did", () => {
    for (const ex of all.slice(0, 1500)) {
      expect(praiseFor(ex, { hintStage: 2 })).toEqual(["rh.praise.model"]);
      expect(praiseFor(ex, { hintStage: 0 })).not.toContain("rh.praise.model");
    }
    expect(text("rh.praise.kind")).toBe("You chose the gentle way!");
    expect(text("rh.praise.roll")).toBe("You found how many!");
    expect(praiseFor(byMode("roll")[0]!)).toEqual(["rh.praise.roll"]);
    expect(text("rh.praise.model")).not.toMatch(/smart|clever|fast|quick/i);
  });

  it("hints name only what is drawn, and every 'press' names the green button (the Ready label isn't read by pre-readers)", () => {
    for (const [id, line] of Object.entries(VOICE_LINES)) {
      if (!id.startsWith("rh.")) continue;
      expect(line.text, id).not.toMatch(/press Ready/i);
    }
    expect(text("rh.hint.kind.eggs.touch")).not.toMatch(/duck/); // no duck is drawn in the eggs scene
    expect(text("rh.kind.log.leave")).toBe("Leave the beetles' home open.");
    expect(KIND_LABEL.log.leave).toBe("Leave the beetles' home open");
    // the day question explains the rule even when it comes first in a round
    expect(text("rh.help.awake.day")).toMatch(/sun means day/i);
  });

  it("grown-up hints fit only the right grown-up: the tadpole croaks by the pond; the owlet has soft feathers", () => {
    for (const k of ["tadpole", "tadpole-fish"]) expect(text(`rh.hint.grown.${k}`), k).toMatch(/hops and croaks by the pond/);
    expect(text("rh.hint.grown.owlet")).toMatch(/round face, big eyes and soft feathers/);
    expect(text("rh.hint.home.beetle")).toMatch(/under a log or a stone/);
    expect(text("rh.hint.home.bee")).toMatch(/^Honeybees/);
  });

  it("roll call numbers are catalogue lines (so they are captioned)", () => {
    for (let n = 1; n <= 7; n++) expect(VOICE_LINES[numberLine(n)], numberLine(n)).toBeDefined();
  });
});

describe("Riverbank Homes: the hint ladder through the real reducer", () => {
  it("one-pick: miss 1 greys the wrong pick, miss 2 (3 options) models the answer; nothing blocks a typical wrong answer", () => {
    const ex = byMode("grown")[0]!;
    const [w1, w2] = wrongsFor(ex) as string[];
    let s = submit(initExercise(ex), w1!);
    expect(s.hintStage).toBe(1);
    expect(s.eliminated).toEqual([w1]);
    s = submit(s, w2!);
    expect(s.hintStage).toBe(2);
    expect(s.model).toBe(choiceOf(ex).correct);
    s = submit(s, choiceOf(ex).correct);
    expect(s.phase).toBe("solved");
  });

  it("match, set and number answers: a wrong answer is submittable and marks parts; miss 2 reaches the model", () => {
    for (const m of ["homes", "families", "sort", "plant", "roll"] as Mode[]) {
      const ex = byMode(m)[0]!;
      const w = wrongsFor(ex)[0]!;
      let s = submit(initExercise(ex), w);
      expect(s.attempts, m).toBe(1);
      expect(s.hintStage, m).toBe(1);
      s = submit(s, wrongsFor(ex)[1] ?? w);
      expect(s.model, m).not.toBeNull();
      expect(validateAnswer(ex.answer, s.model!).correct, m).toBe(true);
    }
  });
});

describe("Riverbank Homes: registry, pack and daily plan", () => {
  it("the pack declares the new topics and skills; every world skill is registered; no prerequisite outside the world", () => {
    const w = getWorld("riverbank-homes")!;
    expect(w).toBeDefined();
    expect([...w.skills].sort()).toEqual([...riverbankHomes.skillIds].sort());
    for (const id of w.skills) {
      const s = registry.skills.find((x) => x.id === id);
      expect(s, id).toBeDefined();
      for (const p of s!.prerequisites) expect(w.skills, `${id} needs ${p}`).toContain(p);
    }
    expect(pack.skills!.map((s) => s.id).sort()).toEqual(["nature.conserve.care", "nature.diversity.daynight", "nature.habitat.homes", "nature.life.young"]);
    expect(w.characters).toEqual(["ripple", "hoot", "rumble"]);
    expect(w.parentDescription).not.toMatch(/proven|guarantee/i);
  });

  it("a brand-new child aged 3–5 can be planned into this world on day one (it is never locked)", () => {
    for (const band of [[3, 5], [4, 6]] as const) {
      const input: PlanInput = { day: "2026-12-03", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("riverbank-homes");
    }
  });

  it("checkRegistry only reports the expected library-age gap (nature is 5–14 until the main agent widens it to 3–14)", () => {
    const problems = checkRegistry().filter((p) => p.includes("riverbank-homes") || p.includes("nature."));
    for (const p of problems) expect(p).toMatch(/world riverbank-homes: ages 3–5 must sit inside library nature ages 5–14/);
  });
});
