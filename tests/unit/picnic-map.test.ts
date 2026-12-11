import { describe, expect, it } from "vitest";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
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
import { picnicMap, picnicTutorial } from "../../src/games/picnic-map/definition";
import {
  BAND, CONFUSABLE, DEPTH_SPOTS, FLAT_SPOTS, GAME_OF, GOES, LANDMARKS, LM_NAME, MAP_LANDMARKS, MAP_SPOTS, ONE_PLACE, PATH_LAYOUTS, PLACES_GOERS, PM_LEVELS, PM_MAX_LEVEL,
  POS_WORD, SPOT_NAME, SPOT_POS, WEAR, WEATHERS, WINGED,
  clothesOf, generatePicnicMap, goOf, goerOf, isDepth, lmOf, mapQuad, modeOf, pathPlan, pathThingOf, placeOf, posOf, posThingOf, spotOf, startViewOf, subjectLandmark, targetPos, viewOfArt, weatherOf,
  type Clothes, type Goer, type InnerGame, type Landmark, type Mode, type Pos,
} from "../../src/games/picnic-map/generator";
import {
  alongSayFor, alongStepsFor, clueVars, dressMiss, explainFor, hintFor, idleFor, innerGameKey, pathMiss, placesMiss, positionMiss, praiseFor, usesReady, viewMiss,
} from "../../src/games/picnic-map/logic";
import pack from "../../src/content/packs/picnic-map";

type ChoiceA = Extract<Answer, { kind: "choice" }>;
type MatchA = Extract<Answer, { kind: "match" }>;
type SetA = Extract<Answer, { kind: "set" }>;
type SeqA = Extract<Answer, { kind: "sequence" }>;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const matchOf = (e: Exercise) => e.answer as MatchA;
const setOf = (e: Exercise) => e.answer as SetA;
const seqOf = (e: Exercise) => e.answer as SeqA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= PM_MAX_LEVEL; level++) all.push(...generateBand(picnicMap, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const correctIndex = (ex: Exercise) => choiceOf(ex).options.findIndex((o) => o.id === choiceOf(ex).correct);
const gamesAt = (l: number) => new Set(PM_LEVELS[l]!.kinds.map((m) => GAME_OF[m]));
const rightArt = (e: Exercise) => choiceOf(e).options.find((o) => o.id === choiceOf(e).correct)!.art;
/** Typical wrong answers for any item. */
function wrongsFor(ex: Exercise): AnswerValue[] {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id)).map((o) => o.id);
  if (a.kind === "set") {
    const wrong = a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id);
    const out: AnswerValue[] = [];
    if (a.correct.length > 1) out.push([a.correct[0]!]);
    if (wrong.length) out.push(wrong, [...a.correct, wrong[0]!]);
    return out;
  }
  if (a.kind === "match") {
    const ts = a.targets.map((t) => t.id);
    return [Object.fromEntries(a.items.map((it) => [it.id, ts[(ts.indexOf(a.pairs[it.id]!) + 1) % ts.length]!]))];
  }
  if (a.kind === "sequence") {
    const out: AnswerValue[] = [[...a.order].reverse()];
    const stray = a.pieces.find((p) => !a.order.includes(p.id));
    if (stray) out.push([stray.id, ...a.order.slice(1)]);
    return out;
  }
  return [];
}

describe("Picnic Map: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (put the basket on the table) that lints", () => {
    expect(PM_LEVELS).toHaveLength(8);
    expect(picnicMap.progression).toMatchObject({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3 });
    expect(picnicMap.exercises.filter((e) => e.tutorial)).toEqual([picnicTutorial]);
    expect(picnicTutorial.difficulty).toBe(1);
    expect(lintExercise(picnicTutorial)).toEqual([]);
    expect(modeOf(picnicTutorial)).toBe("put");
    expect(choiceOf(picnicTutorial).options.map((o) => o.id).sort()).toEqual(["on", "under"]);
    expect(choiceOf(picnicTutorial).correct).toBe("on");
    expect([spotOf(picnicTutorial), posThingOf(picnicTutorial)]).toEqual(["table", "basket"]);
    expect(picnicTutorial.prompt!.text).toBe("Put the basket on the table!");
    expect(pack.worlds![0]!.maxLevel).toBe(PM_MAX_LEVEL);
  });

  it("level 0 is Where's the Basket? only; each level unlocks at most one new inner game, the new kind first; all five by level 4", () => {
    expect([...gamesAt(0)]).toEqual(["basket"]);
    for (let l = 1; l <= PM_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[PM_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
    }
    for (let l = 4; l <= PM_MAX_LEVEL; l++) expect(gamesAt(l).size, `level ${l}`).toBe(5);
  });

  it("each level adds at most three new ideas (kinds, behind / in front, option and item counts, a stop off the path, the wind), counted from the generated items", () => {
    const ideas = (l: number): Set<string> => {
      const s = new Set<string>();
      for (const ex of all.filter((e) => levelOf(e) === l && modeOf(e) !== "map")) {
        const m = modeOf(ex);
        s.add(innerGameKey(ex));
        const a = ex.answer;
        if (a.kind === "choice" || a.kind === "set") s.add(`${m}:${a.options.length}`);
        if (a.kind === "match") s.add(`${m}:${a.items.length}`);
        if (a.kind === "sequence") s.add(`${m}:${a.pieces.length}`);
        if ((m === "dress" || m === "wardrobe") && weatherOf(ex) === "wind") s.add("wind");
      }
      return s;
    };
    let before = new Set<string>();
    for (let l = 0; l <= PM_MAX_LEVEL; l++) {
      const now = ideas(l);
      const freshKinds = [...now].filter((k) => !k.includes(":") && !before.has(k));
      // a new kind brings its own option count: one idea, not two
      const fresh = [...now].filter((k) => !before.has(k) && !(k.includes(":") && freshKinds.some((f) => f.split("-")[0] === k.split(":")[0])));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(3);
      before = new Set([...before, ...now]);
    }
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill and the pm- prefix, ages 3–5, difficulty = level + 1`, () => {
    const problems: string[] = [];
    const skills = new Set(registry.skills.map((s) => s.id));
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!picnicMap.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (!ex.id.startsWith(`${EXERCISE_PREFIX["picnic-map"]}-`)) problems.push(`${ex.id}: prefix`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      const m = modeOf(ex);
      if (m !== "map" && !PM_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (m === "map") || !!ex.closer !== (m === "map")) problems.push(`${ex.id}: closer placement`);
      if (ex.variety !== m) problems.push(`${ex.id}: variety`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= PM_MAX_LEVEL; level++) for (const ex of buildRound(picnicMap, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= PM_MAX_LEVEL; level++) {
      expect(buildRound(picnicMap, { level, seed: 9 })).toEqual(buildRound(picnicMap, { level, seed: 9 }));
      expect(buildRound(picnicMap, { level, seed: 9 }).exercises).not.toEqual(buildRound(picnicMap, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) {
        expect(generatePicnicMap(level, createRng(42), i)).toEqual(generatePicnicMap(level, createRng(42), i));
        expect(generatePicnicMap(level, createRng(42), i, { seed: 5 })).toEqual(generatePicnicMap(level, createRng(42), i, { seed: 5 }));
      }
    }
    expect(generatePicnicMap(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generatePicnicMap(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("no question twice in a band within one kind, and level 0 never re-asks the tutorial (the basket on the table)", () => {
    const keyOf = (e: Exercise): string => {
      const m = modeOf(e);
      if (m === "put" || m === "which") return `${posThingOf(e)}:${spotOf(e)}:${targetPos(e)}`;
      if (m === "view") return subjectLandmark(e);
      if (m === "go" || m === "places") return goerOf(e);
      if (m === "dress" || m === "wardrobe") return weatherOf(e);
      if (m === "path") return pathThingOf(e);
      return e.id;
    };
    for (const seed of SEEDS) for (let level = 0; level <= PM_MAX_LEVEL; level++) {
      const band = generateBand(picnicMap, level, seed, BAND);
      for (const m of ["put", "which", "view", "go", "places", "dress", "wardrobe", "path"] as Mode[]) {
        const keys = band.filter((e) => modeOf(e) === m).map(keyOf);
        expect(new Set(keys).size, `L${level} s${seed} ${m}: ${keys.join(",")}`).toBe(keys.length);
      }
      // a band's put / which items ask different position words before repeating one
      for (const m of ["put", "which"] as Mode[]) {
        const words = band.filter((e) => modeOf(e) === m).map(targetPos);
        const distinct = new Set(words).size;
        const avail = m === "put" ? PM_LEVELS[level]!.put.n : PM_LEVELS[level]!.which.n;
        expect(distinct, `L${level} s${seed} ${m}: ${words.join(",")}`).toBeGreaterThanOrEqual(Math.min(words.length, avail === 2 ? 2 : 2));
      }
      if (level === 0) for (const e of band.filter((x) => modeOf(x) === "put")) expect(keyOf(e), `L0 s${seed}`).not.toBe("basket:table:on");
    }
  });

  it("a played round never asks the same question twice, even across the levels a round steps through", () => {
    const keyOf = (e: Exercise): string | null => {
      const m = modeOf(e);
      if (m === "put" || m === "which") return `${m}:${posThingOf(e)}:${spotOf(e)}:${targetPos(e)}`;
      if (m === "view") return `view:${subjectLandmark(e)}`;
      if (m === "go" || m === "places") return `${m}:${goerOf(e)}`;
      return null;
    };
    for (const seed of SEEDS) for (let level = 0; level <= PM_MAX_LEVEL; level++) for (const pattern of ["first", "miss", "mixed"]) {
      const round = buildRound(picnicMap, { level, seed });
      let p = initialProgression(picnicMap.progression, level + 1);
      const keys: string[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, picnicMap.progression)!;
        const key = ex.tutorial ? "put:basket:table:on" : keyOf(ex);
        if (key) keys.push(key);
        const firstTry = pattern === "first" || (pattern === "mixed" && k % 3 !== 2);
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 3, firstTry, hintsShown: firstTry ? 0 : 2 }, picnicMap.progression);
      }
      expect(new Set(keys).size, `L${level} s${seed} ${pattern}: ${keys.join(" | ")}`).toBe(keys.length);
    }
  });

  it("level 0 plays the tutorial, then one more put, then the first picture pick", () => {
    for (const seed of SEEDS) {
      const round = buildRound(picnicMap, { level: 0, seed });
      let p = initialProgression(picnicMap.progression, 1);
      const played: Exercise[] = [];
      for (let k = 0; k < 3; k++) {
        const ex = selectNextExercise(round, p, picnicMap.progression)!;
        played.push(ex);
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, picnicMap.progression);
      }
      expect(played.map((e) => (e.tutorial ? "TUT" : modeOf(e))), `seed ${seed}`).toEqual(["TUT", "put", "which"]);
      // level 0 items have two choices only: on and under
      for (const e of played) expect(choiceOf(e).options, e.id).toHaveLength(2);
    }
  });

  it("a played round mixes kinds (≤ 4 of one kind), ends with the Picnic Map, and step-ups bring at most two new inner games, each explained", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= PM_MAX_LEVEL; level++) {
      for (const firstTry of [true, false]) {
        const round = buildRound(picnicMap, { level, seed });
        let p = initialProgression(picnicMap.progression, level + 1);
        const played: Exercise[] = [];
        for (let k = 0; k < BAND; k++) {
          const ex = selectNextExercise(round, p, picnicMap.progression)!;
          if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
          played.push(ex);
          p = { ...p, played: [...p.played, ex.id] };
          p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: firstTry ? 0 : 1 }, picnicMap.progression);
        }
        const modes = played.map(modeOf);
        const tag = `L${level} s${seed}: ${modes.join(",")}`;
        expect(modes.at(-1), tag).toBe("map");
        expect(modes.slice(0, -1), tag).not.toContain("map");
        const counts = new Map<Mode, number>();
        for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
        expect(Math.max(...counts.values()), tag).toBeLessThanOrEqual(4);
        expect(new Set(modes.slice(0, -1)).size, tag).toBeGreaterThanOrEqual(2);
        const newGames = new Set(played.map((e) => GAME_OF[modeOf(e)]).filter((g: InnerGame) => g !== "picnic-map" && !gamesAt(level).has(g)));
        expect(newGames.size, tag).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe("Picnic Map: facts are right and every item has exactly one right answer", () => {
  it("put / which: one picture or spot per position word; flat spots ask on, under, next to; the tree and bush ask behind, in front of, next to", () => {
    expect(SPOT_POS.table).toEqual(["on", "under", "next"]);
    expect(SPOT_POS.tree).toEqual(["behind", "front", "next"]);
    for (const ex of byMode("put")) {
      const a = choiceOf(ex);
      expect(FLAT_SPOTS).toContain(spotOf(ex));
      expect(a.correct).toBe(targetPos(ex));
      expect(a.options.map((o) => o.id).sort()).toEqual([...(levelOf(ex) === 0 ? ["on", "under"] : ["next", "on", "under"])].sort());
      for (const o of a.options) expect(posOf(o.art)).toEqual({ spot: spotOf(ex), pos: o.id, thing: posThingOf(ex) });
    }
    for (const ex of byMode("which")) {
      const a = choiceOf(ex);
      const poss = a.options.map((o) => posOf(o.art).pos);
      expect(new Set(poss).size, ex.id).toBe(poss.length);
      expect(posOf(rightArt(ex)).pos).toBe(targetPos(ex));
      for (const o of a.options) expect(SPOT_POS[posOf(o.art).spot]).toContain(posOf(o.art).pos);
      expect(isDepth(ex)).toBe(DEPTH_SPOTS.includes(spotOf(ex)));
      if (isDepth(ex)) expect(levelOf(ex)).toBeGreaterThanOrEqual(3);
      expect(a.options).toHaveLength(levelOf(ex) === 0 ? 2 : 3);
      expect(ex.objective.toLowerCase()).not.toContain(` ${POS_WORD[targetPos(ex)]} the`);
    }
    // the level that brings behind / in front of meets it in every round
    for (const seed of SEEDS) expect(generateBand(picnicMap, 3, seed, BAND).some((e) => modeOf(e) === "which" && isDepth(e)), `seed ${seed}`).toBe(true);
  });

  it("bird's-eye (one): the right top view, another landmark's top view (never a confusable one) and the subject's own side view (the trap)", () => {
    expect(CONFUSABLE).toContainEqual(["table", "bridge"]);
    for (const ex of byMode("view")) {
      const a = choiceOf(ex);
      const pics = a.options.map((o) => ({ lm: lmOf(o.art), v: viewOfArt(o.art) }));
      const lm = subjectLandmark(ex);
      expect(pics.filter((p) => p.lm === lm && p.v === "sky")).toHaveLength(1);
      expect(pics.filter((p) => p.lm === lm && p.v === "ground")).toHaveLength(1);
      const other = pics.find((p) => p.lm !== lm)!;
      expect(other.v).toBe("sky");
      expect(CONFUSABLE.some(([x, y]) => (x === lm && y === other.lm) || (y === lm && x === other.lm)), ex.id).toBe(false);
      expect(lmOf(rightArt(ex))).toBe(lm);
      expect(viewOfArt(rightArt(ex))).toBe("sky");
    }
  });

  it("bird's-eye (match): side views → top views with one spare top view; no confusable pair; 2 items, 3 at level 7", () => {
    for (const ex of byMode("views")) {
      const m = matchOf(ex);
      expect(m.items).toHaveLength(levelOf(ex) === 7 ? 3 : 2);
      expect(m.targets, ex.id).toHaveLength(m.items.length + 1);
      const tl = m.targets.map((t) => lmOf(t.art));
      for (const it of m.items) {
        expect(viewOfArt(it.art)).toBe("ground");
        expect(m.pairs[it.id]).toBe(lmOf(it.art));
      }
      for (const t of m.targets) expect(viewOfArt(t.art)).toBe("sky");
      for (const [x, y] of CONFUSABLE) expect(tl.includes(x) && tl.includes(y), ex.id).toBe(false);
      expect(new Set(tl).size).toBe(tl.length);
    }
  });

  it("picture path: the order is the stops along the footprints; a stop off the path only from level 6, never in the order; 2 stops at 3–4, 3 from 5", () => {
    for (const ex of byMode("path")) {
      const s = seqOf(ex);
      const plan = pathPlan(ex);
      const l = levelOf(ex);
      expect(s.order).toHaveLength(l <= 4 ? 2 : 3);
      expect(s.order.map((id) => lmOf(s.pieces.find((p) => p.id === id)!.art))).toEqual(plan.stops.map((x) => x.lm));
      expect(s.pieces).toHaveLength(s.order.length + (l >= 6 ? 1 : 0));
      if (plan.off) {
        expect(l).toBeGreaterThanOrEqual(6);
        expect(plan.stops.map((x) => x.lm)).not.toContain(plan.off.lm);
      }
      const lms = s.pieces.map((p) => lmOf(p.art));
      expect(new Set(lms).size).toBe(lms.length);
      for (const [x, y] of CONFUSABLE) expect(lms.includes(x) && lms.includes(y), ex.id).toBe(false);
      // the route goes start → stops in order → end
      expect(plan.route[0]).toEqual(plan.layout.start);
      expect(plan.route.at(-1)).toEqual(plan.layout.end);
      expect(plan.route.slice(1, -1)).toEqual(plan.stops.map((x) => x.at));
      expect(PATH_LAYOUTS).toContain(plan.layout);
    }
    // the shown cards are not always in the answer's order
    expect(byMode("path").some((e) => seqOf(e).pieces[0]!.id !== seqOf(e).order[0])).toBe(true);
    expect(byMode("path").some((e) => seqOf(e).pieces[0]!.id === seqOf(e).order[0])).toBe(true);
  });

  it("land, water, sky: single questions and the sort use one-place things only; 'every place' asks the duck, penguin, frog (and a fish, a car)", () => {
    expect(GOES.duck).toEqual(["land", "water", "sky"]);
    expect(GOES.penguin).toEqual(["land", "water"]);
    expect(GOES.frog).toEqual(["land", "water"]);
    for (const g of ONE_PLACE) expect(GOES[g], g).toHaveLength(1);
    for (const ex of byMode("go")) {
      const g = goerOf(ex);
      expect(ONE_PLACE).toContain(g);
      expect(placeOf(rightArt(ex))).toBe(GOES[g][0]);
      expect(choiceOf(ex).options.map((o) => placeOf(o.art)).sort()).toEqual(["land", "sky", "water"]);
    }
    for (const ex of byMode("sort")) {
      const m = matchOf(ex);
      expect(m.items).toHaveLength(4);
      for (const it of m.items) {
        expect(ONE_PLACE).toContain(goOf(it.art));
        expect(m.pairs[it.id]).toBe(GOES[goOf(it.art)][0]);
      }
      for (const p of ["land", "water", "sky"]) expect(Object.values(m.pairs).filter((x) => x === p).length).toBeLessThanOrEqual(2);
      expect(new Set(Object.values(m.pairs)).size).toBeGreaterThanOrEqual(2);
    }
    for (const ex of byMode("places")) {
      const g = goerOf(ex);
      const s = setOf(ex);
      expect(PLACES_GOERS).toContain(g);
      expect(s.correct.map((id) => placeOf(s.options.find((o) => o.id === id)!.art)).sort()).toEqual([...GOES[g]].sort());
    }
    // the first "every place" item of a band is a winged animal (the misconception)
    for (const seed of SEEDS) for (const level of [6, 7]) {
      const first = generateBand(picnicMap, level, seed, BAND).find((e) => modeOf(e) === "places");
      if (first) expect(WINGED, `L${level} s${seed}`).toContain(goerOf(first));
    }
  });

  it("weather wardrobe: rights and wrongs come from one table where nothing is both; wind only from level 6; tap-every-one has 2 right and 2 wrong", () => {
    for (const w of WEATHERS) for (const c of WEAR[w].right) expect(WEAR[w].wrong, `${w}/${c}`).not.toContain(c);
    for (const ex of byMode("dress")) {
      const w = weatherOf(ex);
      const cs = choiceOf(ex).options.map((o) => clothesOf(o.art));
      expect(cs.filter((c) => WEAR[w].right.includes(c))).toHaveLength(1);
      expect(cs.filter((c) => WEAR[w].wrong.includes(c))).toHaveLength(2);
      expect(WEAR[w].right).toContain(clothesOf(rightArt(ex)));
      if (w === "wind") expect(levelOf(ex)).toBeGreaterThanOrEqual(6);
    }
    for (const ex of byMode("wardrobe")) {
      const w = weatherOf(ex);
      const s = setOf(ex);
      expect(s.options).toHaveLength(4);
      expect(s.correct).toHaveLength(2);
      for (const o of s.options) expect([...WEAR[w].right, ...WEAR[w].wrong]).toContain(clothesOf(o.art));
      for (const id of s.correct) expect(WEAR[w].right).toContain(clothesOf(s.options.find((o) => o.id === id)!.art));
      if (w === "wind") expect(levelOf(ex)).toBeGreaterThanOrEqual(6);
    }
    expect(byMode("dress").some((e) => weatherOf(e) === "wind")).toBe(true);
    // level 6 meets the wind in every round
    for (const seed of SEEDS) expect(generateBand(picnicMap, 6, seed, BAND).some((e) => modeOf(e) === "dress" && weatherOf(e) === "wind"), `seed ${seed}`).toBe(true);
  });

  it("picnic map: n things, n + 1 places (one spare, never last in the Tab order every time), park places only, each in its own quarter; ground view first at levels 0–1", () => {
    let spareLast = 0;
    for (const ex of byMode("map")) {
      const m = matchOf(ex);
      const l = levelOf(ex);
      expect(m.items).toHaveLength(l <= 2 ? 2 : 3);
      expect(m.targets).toHaveLength(m.items.length + 1);
      const lms = m.targets.map((t) => lmOf(t.art));
      for (const lm of lms) expect(MAP_LANDMARKS).toContain(lm);
      for (const [x, y] of CONFUSABLE) expect(lms.includes(x) && lms.includes(y)).toBe(false);
      expect(new Set(Object.values(m.pairs)).size).toBe(m.items.length);
      const spare = m.targets.filter((t) => !Object.values(m.pairs).includes(t.id));
      expect(spare).toHaveLength(1);
      if (m.targets.at(-1)!.id === spare[0]!.id) spareLast++;
      const quads = lms.map((lm) => mapQuad(ex, lm));
      expect(new Set(quads).size).toBe(quads.length);
      for (const q of quads) expect(MAP_SPOTS[q]).toBeDefined();
      expect(startViewOf(ex)).toBe(l <= 2 ? "ground" : "sky");
      for (const it of m.items) {
        const v = clueVars(ex, it.id)!;
        expect(renderLine("pm.clue", v)).toBe(`The ${v.thing} goes next to the ${v.lm}.`);
        expect(VOICE_LINES["pm.clue"]!.vary!.thing).toContain(v.thing);
        expect(VOICE_LINES["pm.clue"]!.vary!.lm).toContain(v.lm);
      }
    }
    expect(spareLast).toBeLessThan(byMode("map").length * 0.6);
  });

  it("answer position is never fixed: the right answer turns up in every slot for every one-pick kind", () => {
    for (const m of ["put", "which", "view", "go", "dress"] as Mode[]) {
      for (const n of [2, 3]) {
        const items = byMode(m).filter((e) => choiceOf(e).options.length === n);
        if (items.length) expect(new Set(items.map(correctIndex)), `${m} with ${n}`).toEqual(new Set(Array.from({ length: n }, (_, i) => i)));
      }
    }
    for (const m of ["places", "wardrobe"] as Mode[]) {
      const slots = new Set(byMode(m).flatMap((e) => setOf(e).correct.map((c) => setOf(e).options.findIndex((o) => o.id === c))));
      expect(slots.size, m).toBe(m === "places" ? 3 : 4);
    }
  });

  it("no left or right words anywhere; the park is fictional and nothing asks where the child lives; descriptions don't give the answer away", () => {
    for (const [id, line] of Object.entries(VOICE_LINES)) {
      if (!id.startsWith("pm.")) continue;
      expect(line.text, id).not.toMatch(/\b(left|right)\b/i);
      expect(line.text, id).not.toMatch(/where (do )?you live|your (home|house|street|town|address)/i);
    }
    for (const ex of all) {
      const d = ex.a11yDescription.toLowerCase();
      expect(d, ex.id).not.toMatch(/the answer|correct|right one|\bleft\b|\bright\b/);
      expect(ex.prompt!.text, ex.id).not.toMatch(/\b(left|right)\b/i);
      if (ex.answer.kind === "choice" && modeOf(ex) !== "put") for (const o of ex.answer.options) expect(o.id).toMatch(/^[a-z]\d$/);
    }
    expect(pack.worlds![0]!.parentDescription).toMatch(/made-up park/);
    expect(pack.worlds![0]!.parentDescription).toMatch(/never asks where your child lives/);
  });
});

describe("Picnic Map: diagnosed hints, explanations and praise (text checked)", () => {
  it("position: the line names what was picked and the target word; behind ↔ in front of names the viewpoint idea", () => {
    for (const ex of [...byMode("put"), ...byMode("which")].slice(0, 600)) {
      for (const w of wrongsFor(ex)) {
        const line = hintFor(missWith(ex, w));
        const target = targetPos(ex);
        const picked = modeOf(ex) === "put" ? (w as Pos) : posOf(choiceOf(ex).options.find((o) => o.id === w)!.art).pos;
        expect(line).toBe(`pm.hint.${modeOf(ex)}.${target}.${picked}`);
        const t = text(line);
        expect(t, line).toMatch(new RegExp(`${POS_WORD[target]} (means|depends on where you stand)`, "i"));
        expect(t.split(/\s+/).length, `${line} is short for a 3-year-old`).toBeLessThanOrEqual(18);
      }
    }
    expect(text("pm.hint.which.behind.front")).toMatch(/depends on where you stand/);
    expect(text("pm.hint.which.front.behind")).toMatch(/depends on where you stand/);
    // a "next to" hint for the tree / bush rules out both the hiding and the hidden picture
    expect(text("pm.hint.which.next.behind")).toMatch(/not hiding it, and not hidden/);
    // flat "next to" rules out on top and underneath
    expect(text("pm.hint.which.next.on")).toMatch(/not on top, and not underneath/);
    expect(positionMiss(byMode("which").find((e) => targetPos(e) === "behind")!, null)).toBe("behind.front");
  });

  it("bird's-eye: picking the side view again gets the 'that's from the ground' line; another top view gets the subject's top described; both describe only the subject", () => {
    for (const ex of byMode("view").slice(0, 300)) {
      const lm = subjectLandmark(ex);
      for (const w of wrongsFor(ex)) {
        const o = choiceOf(ex).options.find((x) => x.id === w)!;
        const side = viewOfArt(o.art) === "ground";
        expect(viewMiss(ex, w)).toEqual({ lm, side });
        expect(hintFor(missWith(ex, w))).toBe(side ? `pm.hint.view.side.${lm}` : `pm.hint.view.${lm}`);
      }
    }
    for (const lm of LANDMARKS) {
      for (const id of [`pm.hint.view.${lm}`, `pm.hint.view.side.${lm}`]) {
        expect(text(id), id).toMatch(/From up high/i);
        for (const other of LANDMARKS) if (other !== lm) expect(text(id), `${id} names ${other}`).not.toMatch(new RegExp(`\\b${LM_NAME[other]}\\b`));
      }
      expect(text(`pm.hint.view.side.${lm}`)).toMatch(/from the ground/);
    }
    const views = byMode("views")[0]!;
    const vm = matchOf(views);
    const value = Object.fromEntries(vm.items.map((it) => [it.id, vm.targets.find((t) => t.id !== vm.pairs[it.id])!.id]));
    expect(hintFor(missWith(views, value))).toBe(`pm.hint.view.${lmOf(vm.items[0]!.art)}`);
  });

  it("picture path: a stop off the footprints names it; the order turned round says 'we start at Bobbo'; otherwise follow step by step", () => {
    for (const ex of byMode("path").slice(0, 400)) {
      const s = seqOf(ex);
      expect(pathMiss(ex, [...s.order].reverse())).toEqual(s.order.length === 2 || s.order.length === 3 ? { kind: "back" } : { kind: "order" });
      expect(hintFor(missWith(ex, [...s.order].reverse()))).toBe("pm.hint.path.back");
      const stray = s.pieces.find((p) => !s.order.includes(p.id));
      if (stray) {
        expect(hintFor(missWith(ex, [stray.id, ...s.order.slice(1)]))).toBe(`pm.hint.path.off.${lmOf(stray.art)}`);
        expect(text(`pm.hint.path.off.${lmOf(stray.art)}`)).toContain(LM_NAME[lmOf(stray.art)]);
      }
      if (s.order.length === 3) expect(hintFor(missWith(ex, [s.order[1]!, s.order[0]!, s.order[2]!]))).toBe("pm.hint.path.order");
    }
    expect(text("pm.hint.path.back")).toMatch(/start at Bobbo/);
  });

  it("land, water, sky: one clue per thing; 'every place' fits what is left (a penguin in the sky; a duck in the sky only; all right plus one more)", () => {
    for (const ex of [...byMode("go"), ...byMode("sort")].slice(0, 600)) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toMatch(/^pm\.hint\.go\./);
    for (const g of ONE_PLACE) expect(VOICE_LINES[`pm.hint.go.${g}`], g).toBeDefined();
    for (const ex of byMode("places").slice(0, 300)) {
      const s = setOf(ex);
      const sky = s.options.find((o) => placeOf(o.art) === "sky")!.id;
      const g = goerOf(ex);
      if (g === "penguin" || g === "frog") {
        expect(placesMiss(ex, [sky])).toBe("wrong");
        expect(placesMiss(ex, [...s.correct, sky])).toBe("ready");
        expect(placesMiss(ex, [s.correct[0]!])).toBe("more");
      }
      if (g === "duck") expect(placesMiss(ex, [sky])).toBe("more");
      for (const w of wrongsFor(ex)) {
        const line = hintFor(missWith(ex, w));
        expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
      }
    }
    expect(text("pm.hint.places.penguin.wrong")).toMatch(/has wings, but it can't fly/);
    // a duck's line names what is still missing, never what was already picked
    const duck = byMode("places").find((e) => goerOf(e) === "duck")!;
    const ds = setOf(duck);
    const idOf = (pl: string) => ds.options.find((o) => placeOf(o.art) === pl)!.id;
    const ask: Record<string, RegExp> = { land: /waddle/, water: /swim/, sky: /fly/ };
    for (const picked of [["sky"], ["water"], ["land"], ["sky", "water"], ["sky", "land"], ["water", "land"]]) {
      const line = hintFor(missWith(duck, picked.map(idOf)));
      const missing = ["land", "water", "sky"].filter((x) => !picked.includes(x));
      expect(line).toBe(`pm.hint.places.duck.more.${missing.join("-")}`);
      for (const m of missing) expect(text(line).split(".").slice(1).join("."), `${line} asks about ${m}`).toMatch(ask[m]!);
    }
    for (const k of ["penguin.ready", "frog.ready", "fish.ready", "car.ready"]) expect(text(`pm.hint.places.${k}`)).toMatch(/Now press the green button!$/);
  });

  it("weather wardrobe: the wrong thing picked names why it doesn't fit and asks for the weather's need; ready / more for the tap-every-one form", () => {
    for (const ex of byMode("dress").slice(0, 400)) for (const w of wrongsFor(ex)) {
      const m = dressMiss(ex, w);
      expect(m.kind).toBe("item");
      const line = hintFor(missWith(ex, w));
      expect(line).toMatch(new RegExp(`^pm\\.hint\\.dress\\.${weatherOf(ex)}\\.`));
      expect(VOICE_LINES[line], line).toBeDefined();
    }
    for (const w of WEATHERS) for (const c of WEAR[w].wrong) expect(VOICE_LINES[`pm.hint.dress.${w}.${c}`], `${w}.${c}`).toBeDefined();
    for (const ex of byMode("wardrobe").slice(0, 300)) {
      const s = setOf(ex);
      const junk = s.options.filter((o) => !s.correct.includes(o.id));
      expect(hintFor(missWith(ex, [...s.correct, junk[0]!.id]))).toBe("pm.hint.wardrobe.ready");
      expect(hintFor(missWith(ex, [s.correct[0]!]))).toBe(`pm.hint.wardrobe.more.${weatherOf(ex)}`);
      expect(hintFor(missWith(ex, [junk[0]!.id]))).toBe(`pm.hint.dress.${weatherOf(ex)}.${clothesOf(junk[0]!.art)}`);
    }
    expect(text("pm.hint.wardrobe.ready")).toMatch(/Press the green button!$/);
  });

  it("picnic map: the clue is about the place the misplaced thing belongs next to, and describes only that place", () => {
    for (const ex of byMode("map").slice(0, 200)) {
      const m = matchOf(ex);
      const [first, ...rest] = m.items;
      const other = m.targets.find((t) => t.id !== m.pairs[first!.id])!.id;
      const value = Object.fromEntries([[first!.id, other], ...rest.map((it) => [it.id, m.pairs[it.id]!])]);
      expect(hintFor(missWith(ex, value))).toBe(`pm.hint.map.${m.pairs[first!.id]}`);
    }
    for (const lm of MAP_LANDMARKS) {
      const t = text(`pm.hint.map.${lm}`);
      expect(t).toMatch(/hear its clue again/);
      for (const other of MAP_LANDMARKS) if (other !== lm) expect(t, `${lm} names ${other}`).not.toMatch(new RegExp(`\\b${LM_NAME[other]}\\b`));
    }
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
    expect(owner.size).toBeGreaterThan(60);
  });

  it("explanations, idle lines and praise exist for every kind; praise never names ability or speed", () => {
    for (const ex of all) {
      expect(VOICE_LINES[explainFor(ex)], explainFor(ex)).toBeDefined();
      const idle = idleFor(ex);
      if (idle) expect(VOICE_LINES[idle], idle).toBeDefined();
      for (const p of praiseFor(ex)) expect(VOICE_LINES[p], p).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("pm.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy/);
    expect(innerGameKey(byMode("which").find(isDepth)!)).toBe("which-depth");
    // level 0 (two pictures: on and under) is explained without "next to"; three flat pictures get their own explanation
    const w2 = byMode("which").find((e) => choiceOf(e).options.length === 2)!;
    expect(explainFor(w2)).toBe("pm.help.which.onunder");
    expect(text(explainFor(w2))).not.toMatch(/next to/);
    expect(innerGameKey(byMode("which").find((e) => !isDepth(e) && choiceOf(e).options.length === 3)!)).toBe("which-next");
    expect(text("pm.help.which")).toMatch(/next to/);
    expect(explainFor(byMode("which").find(isDepth)!)).toBe("pm.help.which-depth");
    for (const id of ["pm.view.sky", "pm.view.ground", "pm.check", "pm.hint.show", "pm.hint.yourTurn", "pm.hint.readyTap", "pm.retry"]) expect(VOICE_LINES[id], id).toBeDefined();
  });

  it("prompt variants cover every value the generator uses (so every prompt has a clip once rendered); prompts say what the screen shows", () => {
    for (const ex of all) {
      const line = VOICE_LINES[ex.prompt!.line];
      expect(line, ex.prompt!.line).toBeDefined();
      expect(renderLine(ex.prompt!.line, ex.prompt!.vars ?? {}), ex.id).toBe(ex.prompt!.text);
      const vary = line!.vary;
      if (!vary) continue;
      for (const [k, values] of Object.entries(vary)) expect(values, `${ex.id} ${k}`).toContain(ex.prompt!.vars![k]);
    }
    for (const s of ["table", "bench", "tree", "bush"] as const) expect(SPOT_NAME[s].length).toBeGreaterThan(2);
  });

  it("worked examples: match kinds carry each thing, sets light each right one, the path fills each step; one-pick kinds just glow", () => {
    for (const ex of all.slice(0, 2000)) {
      const a = ex.answer;
      const n = alongStepsFor(ex);
      if (a.kind === "match") expect(n).toBe(a.items.length);
      else if (a.kind === "set") expect(n).toBe(a.correct.length);
      else if (a.kind === "sequence") expect(n).toBe(a.order.length);
      else expect(n).toBe(0);
      expect(alongSayFor(ex, 0)).toBeNull();
      expect(usesReady(ex)).toBe(a.kind !== "choice");
    }
  });
});

describe("Picnic Map: words match the screen and praise only what the child did", () => {
  it("praise: after the worked model it praises following the model; otherwise one line per kind", () => {
    for (const ex of all.slice(0, 1500)) {
      expect(praiseFor(ex, { hintStage: 2 })).toEqual(["pm.praise.model"]);
      expect(praiseFor(ex, { hintStage: 0 })).not.toContain("pm.praise.model");
      expect(praiseFor(ex, { hintStage: 1 })).not.toContain("pm.praise.model");
    }
    expect(text("pm.praise.model")).toBe("You watched Zephy show you, then you did it yourself!");
    // map hints name only what both views draw (no "shiny"; the pond has lily pads in both views)
    expect(text("pm.hint.map.slide")).not.toMatch(/shiny/);
    expect(text("pm.hint.map.pond")).toMatch(/lily pads/);
    // US English throughout
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("pm.")) expect(line.text, id).not.toMatch(/sandpit|cosy|woolly|colour|favourite/i);
    expect(praiseFor(byMode("map")[0]!)).toEqual(["pm.praise.map"]);
  });

  it("every spoken 'press' names the green button (the Ready label isn't read by pre-readers)", () => {
    for (const [id, line] of Object.entries(VOICE_LINES)) {
      if (!id.startsWith("pm.")) continue;
      expect(line.text, id).not.toMatch(/press Ready/i);
    }
    expect(text("pm.help.map")).toMatch(/switch/);
  });
});

describe("Picnic Map: the hint ladder through the real reducer", () => {
  it("one-pick: miss 1 greys the wrong pick, miss 2 (3 options) models the answer", () => {
    const ex = byMode("view")[0]!;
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

  it("match, set and sequence answers: a wrong answer is submittable and marks parts; miss 2 reaches the model", () => {
    for (const m of ["views", "sort", "places", "wardrobe", "path", "map"] as Mode[]) {
      const ex = byMode(m).find((e) => wrongsFor(e).length > 0)!;
      const w = wrongsFor(ex)[0]!;
      let s = submit(initExercise(ex), w);
      expect(s.attempts, m).toBe(1);
      expect(s.hintStage, m).toBe(1);
      s = submit(s, wrongsFor(ex)[1] ?? w);
      expect(s.model, m).not.toBeNull();
      expect(validateAnswer(ex.answer, s.model!).correct, m).toBe(true);
    }
    // a path card off the footprints is greyed out after the first miss
    const ex = byMode("path").find((e) => seqOf(e).pieces.length > seqOf(e).order.length)!;
    const stray = seqOf(ex).pieces.find((p) => !seqOf(ex).order.includes(p.id))!.id;
    const s = submit(initExercise(ex), [stray, ...seqOf(ex).order.slice(1)]);
    expect(s.eliminated).toContain(stray);
  });
});

describe("Picnic Map: registry, pack and daily plan", () => {
  it("the pack declares the geo.place topic and five new skills; every world skill is registered; no prerequisites", () => {
    const w = getWorld("picnic-map")!;
    expect(w).toBeDefined();
    expect([...w.skills].sort()).toEqual([...picnicMap.skillIds].sort());
    for (const id of w.skills) {
      const s = registry.skills.find((x) => x.id === id);
      expect(s, id).toBeDefined();
      expect(s!.prerequisites, id).toEqual([]);
    }
    expect(pack.skills!.map((s) => s.id).sort()).toEqual(["geo.map.position", "geo.map.route", "geo.map.view", "geo.place.weather", "geo.world.land-water"]);
    expect(pack.topics!.map((t) => t.id)).toEqual(["geo.place"]);
    expect(w.characters).toEqual(["yonder", "zephy", "bobbo"]);
    expect(w.subject).toBe("geo");
    expect(w.parentDescription).not.toMatch(/proven|guarantee/i);
  });

  it("a brand-new child aged 3–5 can be planned into this world on day one (it is never locked)", () => {
    for (const band of [[3, 5], [4, 6]] as const) {
      const input: PlanInput = { day: "2026-12-07", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("picnic-map");
    }
  });

  it("checkRegistry only reports the expected library-age gap (geo is 5–14 until the main agent widens it to 3–14)", () => {
    const problems = checkRegistry().filter((p) => p.includes("picnic-map") || p.includes("geo."));
    for (const p of problems) expect(p).toMatch(/world picnic-map: ages 3–5 must sit inside library geo ages 5–14/);
  });

  it("the goers' and clothes' names and the landmark names used in lines are all drawn (art keys resolve)", () => {
    const goers = new Set(all.flatMap((e) => (e.answer.kind === "match" && modeOf(e) === "sort" ? e.answer.items.map((i) => goOf(i.art)) : modeOf(e) === "go" || modeOf(e) === "places" ? [goerOf(e)] : [])));
    for (const g of goers) expect(ONE_PLACE.includes(g as Goer) || PLACES_GOERS.includes(g as Goer)).toBe(true);
    const clothes = new Set(all.flatMap((e) => (modeOf(e) === "dress" || modeOf(e) === "wardrobe" ? (e.answer as ChoiceA | SetA).options.map((o) => clothesOf(o.art)) : [])));
    expect(clothes.size).toBeGreaterThanOrEqual(10);
    for (const c of clothes) expect(typeof (c as Clothes)).toBe("string");
    const lms = new Set(all.flatMap((e) => (modeOf(e) === "view" ? [subjectLandmark(e)] : [])));
    expect(lms).toEqual(new Set<Landmark>(LANDMARKS));
  });
});
