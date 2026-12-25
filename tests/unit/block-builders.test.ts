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
import { blockBuilders, blockTutorial } from "../../src/games/block-builders/definition";
import {
  BAND, BIGTOP, BL_LEVELS, BL_MAX_LEVEL, CARD_WORD, FIXES, GAME_OF, JOB_TABLE, L0_BIGTOP, L0_ROUND, L0_STAYS, NARROW, NOT_ROLL, PIECE, PLANK_TALL, PROBLEMS, PROBLEM_TABLE,
  ROLLERS, ROUND, SLIDERS, SPHERES, STACK3, STACK4, STAYS, TUTORIAL_TOWER,
  cardOf, classifyTower, contactRatios, pieceArea, fixOf, generateBlockBuilders, isRoller, jobOf, materialOf, modeOf, optionArt, pieceOf, problemOf, rollQ, stackOrders,
  thingOf, towerHeight, towerOf, towerTest, trainRowsOf, wheelOf,
  type InnerGame, type Mode, type Piece,
} from "../../src/games/block-builders/generator";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, praiseFor, testResult, trainPartResult, usesReady } from "../../src/games/block-builders/logic";
import pack from "../../src/content/packs/block-builders";
import { nameLineOf } from "../../src/games/block-builders/PickBoard";
import { JOB_BOX, TABLE_S, TABLE_Y, THING_TOP, fitMaterial, materialBox, testBlockY } from "../../src/games/block-builders/art";

type ChoiceA = Extract<Answer, { kind: "choice" }>;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= BL_MAX_LEVEL; level++) all.push(...generateBand(blockBuilders, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const gamesAt = (l: number) => new Set(BL_LEVELS[l]!.kinds.map((m) => GAME_OF[m]));
const P = (s: string) => s.split(".") as Piece[];
const ids = (a: Answer) => (a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? a.items : []).map((o) => o.id);
/** Typical wrong answers for any item (every wrong option; a set with a wrong one or with one right only; a bad sort; a wrong order). */
function wrongsFor(ex: Exercise): AnswerValue[] {
  const a = ex.answer;
  if (a.kind === "choice") return a.options.filter((o) => o.id !== a.correct).map((o) => o.id);
  if (a.kind === "set") {
    // the train car: each wrong part in its row (the other rows right); the tap-every-one form: one right only, a wrong one, all right plus a wrong one
    if (modeOf(ex) === "train") return a.options.filter((o) => !a.correct.includes(o.id)).map((o) => a.correct.map((c) => (c.split("-")[0] === o.id.split("-")[0] ? o.id : c)));
    const wrong = a.options.filter((o) => !a.correct.includes(o.id)).map((o) => o.id);
    return [[a.correct[0]!], [wrong[0]!], [a.correct[0]!, wrong[1]!], [...a.correct, wrong[0]!]];
  }
  if (a.kind === "match") return [Object.fromEntries(a.items.map((it) => [it.id, a.pairs[it.id] === "rollers" ? "stackers" : "rollers"]))];
  if (a.kind === "sequence") {
    if (modeOf(ex) === "both") {
      const cards = a.pieces.filter((p) => p.id.startsWith("c") && p.id !== a.order[0]).map((p) => [p.id]);
      const fixes = a.pieces.filter((p) => p.id.startsWith("x") && p.id !== a.order[1]).map((p) => [a.order[0]!, p.id]);
      return [...cards, ...fixes];
    }
    return [[...a.order].reverse(), [a.order[0]!, ...[...a.order.slice(1)].reverse()]].filter((o) => o.join() !== a.order.join());
  }
  return [];
}

describe("Block Builders: the Wobble Board solver", () => {
  it("the spec's worked check: cubes 3, 2, 1 biggest-first give 0.60, 0.77, 1.0 and stay; every other order falls (ratios 0.14–0.34)", () => {
    const r = contactRatios(P("L.M.S"));
    expect(r.map((x) => Math.round(x * 100) / 100)).toEqual([0.6, 0.77, 1]);
    expect(towerTest(P("L.M.S")).stays).toBe(true);
    const others = ["L.S.M", "M.L.S", "M.S.L", "S.L.M", "S.M.L"].map((s) => towerTest(P(s)));
    for (const t of others) {
      expect(t.stays).toBe(false);
      expect(t.worst).toBeGreaterThanOrEqual(0.13);
      expect(t.worst).toBeLessThanOrEqual(0.35);
    }
  });

  it("nothing round at the bottom or under another piece; a standing can alone is at the edge (0.5 is not > 0.5)", () => {
    expect(towerTest(P("B.S")).why).toBe("round");
    expect(towerTest(P("CL.F")).why).toBe("round");
    expect(towerTest(P("L.B.S")).why).toBe("round");
    expect(towerTest(["CS"]).stays).toBe(false);
    expect(classifyTower(P("L.CS"))).toBeNull(); // the can on top sits exactly at the edge: never shown
  });

  it("every pool tower has exactly one reason; shown towers stay with every contact ≥ 0.6 or fall at a contact ≤ 0.4 (never at the edge)", () => {
    for (const s of STAYS) {
      expect(classifyTower(P(s)), s).toBe("stays");
      expect(Math.min(...contactRatios(P(s))), s).toBeGreaterThanOrEqual(0.6 - 1e-9);
    }
    for (const [pool, kind] of [[BIGTOP, "bigtop"], [NARROW, "narrow"], [ROUND, "round"]] as const) {
      // a ball or a log at the bottom: only four towers fall for that reason alone (the same tower with a box there stays)
      expect(pool.length, kind).toBeGreaterThanOrEqual(kind === "round" ? 4 : 5);
      for (const s of pool) {
        expect(classifyTower(P(s)), s).toBe(kind);
        expect(towerTest(P(s)).stays, s).toBe(false);
        if (kind !== "round") expect(Math.min(...contactRatios(P(s))), s).toBeLessThanOrEqual(0.4 + 1e-9);
      }
    }
    // a round tower falls only because it is round: the same tower with a box in its place would stay
    for (const s of ROUND) expect(Math.min(...contactRatios(P(s))), s).toBeGreaterThanOrEqual(0.6 - 1e-9);
    expect(STAYS.length + BIGTOP.length + NARROW.length + ROUND.length).toBeGreaterThanOrEqual(30);
    for (const s of [...L0_STAYS, ...PLANK_TALL]) expect(classifyTower(P(s)), s).toBe("stays");
    expect(L0_BIGTOP.map((s) => classifyTower(P(s)))).toEqual(L0_BIGTOP.map(() => "bigtop"));
    expect(L0_ROUND.map((s) => classifyTower(P(s)))).toEqual(L0_ROUND.map(() => "round"));
  });

  it("stack sets: the solver tries every order and only the biggest (and widest) first stays; margins ≥ 0.54 and ≤ 0.46", () => {
    for (const s of [...STACK3, ...STACK4]) {
      const t = P(s);
      const r = stackOrders(t);
      expect(r.passing.map((o) => o.join(".")), s).toEqual([s]);
      expect(r.passWorst, s).toBeGreaterThanOrEqual(0.54);
      expect(r.worstOther, s).toBeLessThanOrEqual(0.46);
      // biggest first: both width and area never grow going up, and no two blocks are the same size
      for (let i = 1; i < t.length; i++) {
        expect(PIECE[t[i]!].w, s).toBeLessThan(PIECE[t[i - 1]!].w);
        expect(PIECE[t[i]!].w * PIECE[t[i]!].h, s).toBeLessThan(PIECE[t[i - 1]!].w * PIECE[t[i - 1]!].h);
      }
    }
  });
});

describe("Block Builders: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7); one authored tutorial at difficulty 1 (big-first, big on top, a ball at the bottom) that lints", () => {
    expect(BL_LEVELS).toHaveLength(8);
    expect(blockBuilders.progression).toMatchObject({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3, stepDownAtAttempts: 3 });
    expect(blockBuilders.exercises.filter((e) => e.tutorial)).toEqual([blockTutorial]);
    expect(blockTutorial.difficulty).toBe(1);
    expect(lintExercise(blockTutorial)).toEqual([]);
    expect(modeOf(blockTutorial)).toBe("pick");
    const towers = choiceOf(blockTutorial).options.map((o) => towerOf(o.art).join("."));
    expect(towers.sort()).toEqual([TUTORIAL_TOWER, "B.S", "M.L"].sort());
    expect(towerOf(optionArt(blockTutorial, choiceOf(blockTutorial).correct)).join(".")).toBe(TUTORIAL_TOWER);
    expect(pack.worlds![0]!.maxLevel).toBe(BL_MAX_LEVEL);
  });

  it("level 0 is Tower Stack only; each level unlocks at most one new inner game, the new kind first; all four by level 3", () => {
    expect([...gamesAt(0)]).toEqual(["tower-stack"]);
    for (let l = 1; l <= BL_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[BL_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
    }
    expect(gamesAt(3).size).toBe(4);
  });

  it("each level adds at most three new ideas (kinds, question forms, option / item / row counts), counted from the generated items", () => {
    const ideas = (l: number): Set<string> => {
      const s = new Set<string>();
      for (const ex of all.filter((e) => levelOf(e) === l)) {
        const k = innerGameKey(ex);
        s.add(k);
        const a = ex.answer;
        const n = a.kind === "choice" || a.kind === "set" ? a.options.length : a.kind === "sequence" ? a.pieces.length : a.kind === "match" ? a.items.length : 0;
        if (modeOf(ex) === "train") s.add(`train:${trainRowsOf(ex).join("+")}`);
        else s.add(`${k}:${n}`);
        if (modeOf(ex) === "bottom") s.add(`bottom:${(ex.params?.easy ?? 0) === 1 ? "round-only" : "thin"}`);
      }
      return s;
    };
    let before = new Set<string>();
    for (let l = 0; l <= BL_MAX_LEVEL; l++) {
      const now = ideas(l);
      const freshKinds = [...now].filter((k) => !k.includes(":") && !before.has(k));
      // a new kind brings its own option count: one idea, not two
      const fresh = [...now].filter((k) => !before.has(k) && !(k.includes(":") && freshKinds.includes(k.split(":")[0]!)));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(3);
      before = new Set([...before, ...now]);
    }
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill and the bl- prefix, ages 3–5, difficulty = level + 1`, () => {
    const problems: string[] = [];
    const skills = new Set(registry.skills.map((s) => s.id));
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!blockBuilders.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (!ex.id.startsWith(`${EXERCISE_PREFIX["block-builders"]}-`)) problems.push(`${ex.id}: prefix`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      const m = modeOf(ex);
      if (m !== "train" && !BL_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== (m === "train") || !!ex.closer !== (m === "train")) problems.push(`${ex.id}: closer placement`);
      if (ex.variety !== m) problems.push(`${ex.id}: variety`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= BL_MAX_LEVEL; level++) for (const ex of buildRound(blockBuilders, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= BL_MAX_LEVEL; level++) {
      expect(buildRound(blockBuilders, { level, seed: 9 })).toEqual(buildRound(blockBuilders, { level, seed: 9 }));
      expect(buildRound(blockBuilders, { level, seed: 9 }).exercises).not.toEqual(buildRound(blockBuilders, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) {
        expect(generateBlockBuilders(level, createRng(42), i)).toEqual(generateBlockBuilders(level, createRng(42), i));
        expect(generateBlockBuilders(level, createRng(42), i, { seed: 5, round: 6 })).toEqual(generateBlockBuilders(level, createRng(42), i, { seed: 5, round: 6 }));
      }
    }
    expect(generateBlockBuilders(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generateBlockBuilders(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("level 0 plays the tutorial, then one more tower pick, then the first bottom; level 0 never re-asks the tutorial's tower", () => {
    for (const seed of SEEDS) {
      const round = buildRound(blockBuilders, { level: 0, seed });
      let p = initialProgression(blockBuilders.progression, 1);
      const played: Exercise[] = [];
      for (let k = 0; k < 3; k++) {
        const ex = selectNextExercise(round, p, blockBuilders.progression)!;
        played.push(ex);
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: 1, firstTry: true, hintsShown: 0 }, blockBuilders.progression);
      }
      expect(played.map((e) => (e.tutorial ? "TUT" : modeOf(e))), `seed ${seed}`).toEqual(["TUT", "pick", "bottom"]);
      for (const ex of generateBand(blockBuilders, 0, seed, BAND).filter((e) => modeOf(e) === "pick")) {
        expect(towerOf(optionArt(ex, choiceOf(ex).correct)).join("."), ex.id).not.toBe(TUTORIAL_TOWER);
      }
    }
  });

  it("a played round mixes kinds (≤ 4 of one kind), ends with Train Day, and step-ups bring at most two new inner games, each explained", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= BL_MAX_LEVEL; level++) {
      for (const firstTry of [true, false]) {
        const round = buildRound(blockBuilders, { level, seed });
        let p = initialProgression(blockBuilders.progression, level + 1);
        const played: Exercise[] = [];
        for (let k = 0; k < BAND; k++) {
          const ex = selectNextExercise(round, p, blockBuilders.progression)!;
          if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
          played.push(ex);
          p = { ...p, played: [...p.played, ex.id] };
          p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: firstTry ? 0 : 1 }, blockBuilders.progression);
        }
        const modes = played.map(modeOf);
        const tag = `L${level} s${seed}: ${modes.join(",")}`;
        expect(modes.at(-1), tag).toBe("train");
        expect(modes.slice(0, -1), tag).not.toContain("train");
        const counts = new Map<Mode, number>();
        for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
        expect(Math.max(...counts.values()), tag).toBeLessThanOrEqual(4);
        expect(new Set(modes.slice(0, -1)).size, tag).toBeGreaterThanOrEqual(2);
        const newGames = new Set(played.map((e) => GAME_OF[modeOf(e)]).filter((g: InnerGame) => g !== "train-day" && !gamesAt(level).has(g)));
        expect(newGames.size, tag).toBeLessThanOrEqual(2);
      }
    }
  });

  it("no subject twice in a band (the right tower, thing, job + right material, problem), nor in a played round across the levels it steps through", () => {
    const subject = (ex: Exercise): string | null => {
      const a = ex.answer;
      const m = modeOf(ex);
      if (m === "pick") return `tower:${towerOf(optionArt(ex, (a as ChoiceA).correct)).join(".")}`;
      if (m === "rolls" || m === "slide") return `${m}:${rollQ(ex)}:${thingOf(optionArt(ex, (a as ChoiceA).correct))}`;
      if (m === "job") return `job:${jobOf(ex)}:${materialOf(optionArt(ex, (a as ChoiceA).correct))}`;
      if (m === "every") return `every:${jobOf(ex)}`;
      if (m === "problem" || m === "fix" || m === "both") return `problem:${problemOf(ex)}`;
      return null;
    };
    for (const seed of SEEDS) for (let level = 0; level <= BL_MAX_LEVEL; level++) {
      const subj = generateBand(blockBuilders, level, seed, BAND).map(subject).filter((s): s is string => !!s);
      expect(new Set(subj).size, `L${level} s${seed}: ${subj.join(",")}`).toBe(subj.length);
    }
    for (const seed of SEEDS) for (let level = 0; level <= BL_MAX_LEVEL; level++) for (const pattern of [1, 2, 3]) {
      const round = buildRound(blockBuilders, { level, seed });
      let p = initialProgression(blockBuilders.progression, level + 1);
      const played: Exercise[] = [];
      for (let k = 0; k < BAND; k++) {
        const ex = selectNextExercise(round, p, blockBuilders.progression)!;
        played.push(ex);
        const attempts = pattern === 1 ? 1 : pattern === 2 ? 2 : k % 2 ? 1 : 3;
        p = { ...p, played: [...p.played, ex.id] };
        p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 }, blockBuilders.progression);
      }
      const subj = played.map(subject).filter((s): s is string => !!s);
      expect(new Set(subj).size, `L${level} s${seed} p${pattern}: ${subj.join(",")}`).toBe(subj.length);
    }
  });
});

describe("Block Builders: every item has exactly one right answer (solver and fact tables)", () => {
  it("tower picks: exactly one tower stays, each wrong tower falls for one reason; 3 towers (4 at level 6+, where the tallest stays, on a plank)", () => {
    let tallestLow = 0;
    let notTallestLow = 0;
    for (const ex of [blockTutorial, ...byMode("pick")]) {
      const a = choiceOf(ex);
      const lv = ex.tutorial ? 0 : levelOf(ex);
      const towers = a.options.map((o) => towerOf(o.art));
      expect(a.options.length, ex.id).toBe(lv >= 6 ? 4 : 3);
      const stays = a.options.filter((o) => towerTest(towerOf(o.art)).stays).map((o) => o.id);
      expect(stays, ex.id).toEqual([a.correct]);
      const kinds = a.options.filter((o) => o.id !== a.correct).map((o) => classifyTower(towerOf(o.art)));
      expect(new Set(kinds).size, ex.id).toBe(kinds.length);
      for (const k of kinds) expect(["bigtop", "narrow", "round"], ex.id).toContain(k);
      const right = towerOf(optionArt(ex, a.correct));
      const tallest = towers.every((t) => t.join(".") === right.join(".") || towerHeight(t) < towerHeight(right));
      if (lv >= 6) {
        expect(tallest, ex.id).toBe(true);
        expect(right[0], ex.id).toBe("P");
      } else if (tallest) tallestLow++;
      else notTallestLow++;
      if (lv === 0) {
        expect([...L0_STAYS]).toContain(right.join("."));
        for (const o of a.options.filter((x) => x.id !== a.correct)) expect([...L0_BIGTOP, ...L0_ROUND], ex.id).toContain(towerOf(o.art).join("."));
      }
    }
    // below level 6 height never decides: the tower that stays is sometimes the tallest, sometimes not
    expect(tallestLow).toBeGreaterThan(50);
    expect(notTallestLow).toBeGreaterThan(50);
  });

  it("bottom and steady: exactly one bottom keeps the stack up; level 0 offers the big block with two round bottoms", () => {
    for (const ex of [...byMode("bottom"), ...byMode("steady")]) {
      const a = choiceOf(ex);
      const given = towerOf(ex.objectKind);
      const pass = a.options.filter((o) => towerTest([pieceOf(o.art), ...given]).stays).map((o) => o.id);
      expect(pass, ex.id).toEqual([a.correct]);
      expect(Math.min(...contactRatios([pieceOf(optionArt(ex, a.correct)), ...given])), ex.id).toBeGreaterThanOrEqual(0.6 - 1e-9);
      const bases = a.options.map((o) => pieceOf(o.art));
      if (modeOf(ex) === "steady") expect([...bases].sort(), ex.id).toEqual(["B", "P", "S"]);
      else if (levelOf(ex) === 0) expect([...bases].filter((b) => b !== "L" && b !== "W").sort(), ex.id).toEqual(["B", "CL"]);
      else expect(bases, ex.id).toContain("S");
      // a thin bottom clearly fails (never at the edge)
      if (bases.includes("S")) expect(Math.min(...contactRatios(["S", ...given])), ex.id).toBeLessThanOrEqual(0.4 + 1e-9);
      if (modeOf(ex) === "steady") expect(towerTest(["S", ...given]).stays, ex.id).toBe(false);
    }
  });

  it("stack: 3 blocks at levels 2–4, 4 from level 5; exactly one passing order (by the solver), which is the answer", () => {
    for (const ex of byMode("stack")) {
      if (ex.answer.kind !== "sequence") throw new Error("sequence");
      const a = ex.answer;
      expect(a.order.length, ex.id).toBe(levelOf(ex) >= 5 ? 4 : 3);
      const set = a.pieces.map((p) => pieceOf(p.art));
      const r = stackOrders(set);
      expect(r.passing.length, ex.id).toBe(1);
      expect(a.order.map((id) => pieceOf(optionArt(ex, id))), ex.id).toEqual(r.passing[0]);
      // the bench order is never already the answer for every item
    }
    const benchIsAnswer = byMode("stack").filter((e) => e.answer.kind === "sequence" && e.answer.pieces.map((p) => p.id).join() === e.answer.order.join()).length;
    expect(benchIsAnswer).toBeLessThan(byMode("stack").length / 3);
  });

  it("roll or stack: one roller (or one stacker) per item; the standing can is never a 'won't roll'; stack and slide traps are round all over", () => {
    for (const ex of byMode("rolls")) {
      const a = choiceOf(ex);
      const things = a.options.map((o) => thingOf(o.art));
      const right = thingOf(optionArt(ex, a.correct));
      const others = things.filter((t) => t !== right);
      if (rollQ(ex) === "rolls") {
        expect(isRoller(right), ex.id).toBe(true);
        for (const t of others) expect(NOT_ROLL, ex.id).toContain(t);
      } else {
        expect(isRoller(right), ex.id).toBe(false);
        for (const t of others) expect(SPHERES, ex.id).toContain(t);
      }
    }
    expect(byMode("rolls").filter((e) => levelOf(e) <= 2).some((e) => rollQ(e) === "stacks")).toBe(false);
    expect(byMode("rolls").filter((e) => levelOf(e) === 3).every((e) => rollQ(e) === "stacks")).toBe(true);
    expect(new Set(byMode("rolls").filter((e) => levelOf(e) >= 4).map(rollQ)).size).toBe(2);
    for (const ex of byMode("slide")) {
      const a = choiceOf(ex);
      expect(SLIDERS, ex.id).toContain(thingOf(optionArt(ex, a.correct)));
      for (const o of a.options.filter((x) => x.id !== a.correct)) expect(SPHERES, ex.id).toContain(thingOf(o.art));
    }
    for (const ex of byMode("sort")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const a = ex.answer;
      for (const it of a.items) expect(a.pairs[it.id], ex.id).toBe(isRoller(thingOf(it.art)) ? "rollers" : "stackers");
      const ts = a.items.map((it) => thingOf(it.art));
      expect(new Set(Object.values(a.pairs)).size, ex.id).toBe(2);
      if (levelOf(ex) === 7) expect(ts, ex.id).toEqual(expect.arrayContaining(["canLying", "canStanding"]));
      else expect(ts.filter((t) => t === "canLying" || t === "canStanding"), ex.id).toEqual([]);
      expect(ts.length, ex.id).toBe(levelOf(ex) === 7 ? 5 : 4);
    }
    expect(ROLLERS.length + 8).toBe(16);
  });

  it("right stuff: one material that works and two that don't (from the job's row); tap-every-one has exactly the two that work", () => {
    for (const ex of byMode("job")) {
      const a = choiceOf(ex);
      const row = JOB_TABLE[jobOf(ex)];
      expect(row.works, ex.id).toContain(materialOf(optionArt(ex, a.correct)));
      for (const o of a.options.filter((x) => x.id !== a.correct)) expect(row.not, ex.id).toContain(materialOf(o.art));
      const jobsAt = BL_LEVELS[levelOf(ex)]!.jobs;
      expect(jobsAt, ex.id).toContain(jobOf(ex));
    }
    expect(byMode("job").some((e) => (e.params?.big ?? 0) === 1 && levelOf(e) === 7)).toBe(true);
    for (const ex of byMode("every")) {
      if (ex.answer.kind !== "set") throw new Error("set");
      const row = JOB_TABLE[jobOf(ex)];
      expect(ex.answer.options.length, ex.id).toBe(4);
      expect(ex.answer.correct.map((id) => materialOf(optionArt(ex, id))).sort(), ex.id).toEqual([...row.works].sort());
    }
    // no material is right and wrong for the same job
    for (const [job, row] of Object.entries(JOB_TABLE)) for (const m of row.works) expect(row.not as readonly string[], `${job} ${m}`).not.toContain(m);
  });

  it("fix-it: the scene's card plus cards not drawn in it (never a 'could also fit' card); the fix plus builds for other problems (never a 'partly works' build)", () => {
    for (const ex of [...byMode("problem"), ...byMode("fix"), ...byMode("both")]) {
      const p = problemOf(ex);
      const t = PROBLEM_TABLE[p];
      const a = ex.answer;
      const opts = a.kind === "choice" ? a.options : a.kind === "sequence" ? a.pieces : [];
      const cards = opts.filter((o) => (o.art ?? "").startsWith("c~")).map((o) => cardOf(o.art));
      const fixes = opts.filter((o) => (o.art ?? "").startsWith("x~")).map((o) => fixOf(o.art));
      if (cards.length) {
        expect(cards.filter((c) => c === p), ex.id).toHaveLength(1);
        for (const c of cards.filter((c) => c !== p)) {
          expect(t.noCard, ex.id).not.toContain(c);
          expect(PROBLEM_TABLE[c].noCard, ex.id).not.toContain(p);
        }
        expect(cards.length, ex.id).toBe(3);
      }
      if (fixes.length) {
        expect(fixes.filter((f) => f === t.fix), ex.id).toHaveLength(1);
        for (const f of fixes.filter((f) => f !== t.fix)) expect(t.noFix, ex.id).not.toContain(f);
        expect(fixes.length, ex.id).toBe(3);
      }
      if (a.kind === "sequence") expect(a.order.map((id) => optionArt(ex, id)), ex.id).toEqual([`c~${p}`, `x~${t.fix}`]);
      if (a.kind === "choice") expect(optionArt(ex, a.correct), ex.id).toBe(modeOf(ex) === "problem" ? `c~${p}` : `x~${t.fix}`);
    }
    // every problem has one fix of its own, and no two problems share a fix
    expect(new Set(PROBLEMS.map((p) => PROBLEM_TABLE[p].fix)).size).toBe(FIXES.length);
  });

  it("train day: levels 0–2 a lookout tower; wheels at 3; + roof at 4; + load at 6 (a row lags its game by a level); one right part per row", () => {
    for (const ex of byMode("train")) {
      const rows = trainRowsOf(ex);
      const l = levelOf(ex);
      expect(rows, ex.id).toEqual(l <= 2 ? ["tower"] : l === 3 ? ["wheels"] : l <= 5 ? ["wheels", "roof"] : ["wheels", "roof", "cargo"]);
      const a = ex.answer;
      const right = a.kind === "choice" ? [a.correct] : a.kind === "set" ? a.correct : [];
      const opts = a.kind === "choice" || a.kind === "set" ? a.options : [];
      for (const row of rows) {
        const inRow = opts.filter((o) => o.id.startsWith(`${row}-`));
        expect(inRow.length, `${ex.id} ${row}`).toBe(3);
        const ok = inRow.filter((o) => trainPartResult(ex, o.id).ok).map((o) => o.id);
        expect(ok, `${ex.id} ${row}`).toHaveLength(1);
        expect(right, `${ex.id} ${row}`).toContain(ok[0]);
        if (row === "wheels") expect(inRow.map((o) => wheelOf(o.art)).sort()).toEqual(["round", "square", "triangle"]);
      }
      expect(a.kind, ex.id).toBe(rows.length === 1 ? "choice" : "set");
    }
  });

  it("the test shown on the board agrees with the answer key for every option (the solver and the tables, never a second rule)", () => {
    for (const ex of [blockTutorial, ...all]) {
      const a = ex.answer;
      if (a.kind !== "choice" || modeOf(ex) === "train") continue;
      for (const o of a.options) expect(testResult(ex, o.id).ok, `${ex.id} ${o.id}`).toBe(o.id === a.correct);
    }
  });

  it("answer position is never fixed: the right answer turns up in every slot for every one-pick kind", () => {
    for (const m of ["pick", "bottom", "steady", "rolls", "slide", "job", "problem", "fix"] as Mode[]) {
      const items = byMode(m).filter((e) => e.answer.kind === "choice" && e.answer.options.length === 3);
      const slots = new Set(items.map((e) => choiceOf(e).options.findIndex((o) => o.id === choiceOf(e).correct)));
      expect(slots.size, m).toBe(3);
    }
  });

  it("descriptions give the givens without the answer; option ids never give it away; nothing asks where the child lives", () => {
    for (const ex of all.slice(0, 4000)) {
      expect(ex.a11yDescription.length, ex.id).toBeGreaterThan(30);
      expect(ex.a11yDescription, ex.id).not.toMatch(/\b(correct|right answer|stays up\b.*:)/i);
      for (const id of ids(ex.answer)) expect(id, ex.id).toMatch(/^([a-z]\d|[a-z]+-\d)$/);
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("bl.")) expect(line.text, id).not.toMatch(/where (do )?you live|your address|your name/i);
  });
});

describe("Block Builders: diagnosed hints, explanations and praise (text checked)", () => {
  it("tower picks: the line names why the tower picked falls, and ends with the rule that fits only the tower that stays", () => {
    for (const ex of byMode("pick").slice(0, 400)) {
      for (const w of wrongsFor(ex) as string[]) {
        const kind = classifyTower(towerOf(optionArt(ex, w)));
        expect(hintFor(missWith(ex, w)), ex.id).toBe(`bl.hint.${(ex.params?.n ?? 3) === 4 ? "plank." : ""}${kind}`);
      }
    }
    expect(text("bl.hint.bigtop")).toMatch(/Big on top tips over/);
    expect(text("bl.hint.round")).toMatch(/Round things roll away/);
    expect(text("bl.hint.narrow")).toMatch(/thin bottom wobbles/);
    for (const k of ["bigtop", "round", "narrow"]) {
      expect(text(`bl.hint.${k}`)).toMatch(/wide at the bottom and small on top\.$/);
      expect(text(`bl.hint.plank.${k}`)).toMatch(/Find the tower on the long, flat plank\.$/);
    }
  });

  it("the tower rule fits the tower that stays and no tower that falls: wide at the bottom, never wider or heavier going up (level 6+: the long plank)", () => {
    // "wide at the bottom and small on top", as a child judges it: the bottom isn't round and isn't thin, and no
    // piece above is wider or bigger (area, so heavier) than the one under it
    const rule = (t: readonly Piece[]) => !PIECE[t[0]!].round && PIECE[t[0]!].w >= 2 && t.every((p, i) => i === 0 || (PIECE[p].w <= PIECE[t[i - 1]!].w && pieceArea(p) <= pieceArea(t[i - 1]!)));
    for (const s of [...STAYS, ...L0_STAYS]) expect(rule(P(s)), s).toBe(true);
    for (const s of [...BIGTOP, ...NARROW, ...ROUND, ...L0_BIGTOP, ...L0_ROUND]) expect(rule(P(s)), s).toBe(false);
    // no plank at the bottom below level 6 (that is level 6's new idea); at level 6+ only the tower that stays has one
    for (const s of [...STAYS, ...L0_STAYS]) expect(P(s)[0], s).not.toBe("P");
    for (const s of PLANK_TALL) expect(P(s)[0], s).toBe("P");
    for (const s of [...BIGTOP, ...NARROW, ...ROUND]) expect(P(s)[0], s).not.toBe("P");
    // big on top really is big on top: some piece is wider than the bottom (so "wide at the bottom" never fits it)
    for (const s of [...BIGTOP, ...L0_BIGTOP]) expect(P(s).slice(1).some((p) => PIECE[p].w > PIECE[P(s)[0]!].w), s).toBe(true);
  });

  it("praise names the bottom of the tower that stays, and is true of it", () => {
    for (const ex of byMode("pick").filter((e) => (e.params?.n ?? 3) === 3)) {
      const bottom = towerOf(optionArt(ex, choiceOf(ex).correct))[0]!;
      const line = praiseFor(ex)[0]!;
      expect(line, ex.id).toBe(`bl.praise.pick.${bottom}`);
      expect(VOICE_LINES[line], line).toBeDefined();
    }
  });

  it("bottom / steady: a round bottom or the thin block each get their own line; stack: 'start with the biggest' or 'now the next biggest'", () => {
    for (const ex of [...byMode("bottom"), ...byMode("steady")].slice(0, 300)) {
      for (const w of wrongsFor(ex) as string[]) {
        const p = pieceOf(optionArt(ex, w));
        expect(hintFor(missWith(ex, w)), ex.id).toBe(p === "B" || p === "CL" ? "bl.hint.bottom.round" : "bl.hint.bottom.narrow");
      }
    }
    const ex = byMode("stack")[0]!;
    if (ex.answer.kind !== "sequence") throw new Error("sequence");
    const o = ex.answer.order;
    expect(hintFor(missWith(ex, [...o].reverse()))).toBe("bl.hint.order");
    expect(hintFor(missWith(ex, [o[0]!, ...o.slice(1).reverse()]))).toBe("bl.hint.order.next");
    expect(text("bl.hint.order.next")).toBe("Good start! Now find the next biggest block.");
  });

  it("roll or stack: rolls / stacks / slide / sort each have their own lines; the can in the wrong bin gets the can line", () => {
    for (const ex of byMode("rolls").slice(0, 200)) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w)), ex.id).toBe(rollQ(ex) === "stacks" ? "bl.hint.roundstack" : "bl.hint.flat");
    for (const ex of byMode("slide").slice(0, 100)) for (const w of wrongsFor(ex)) expect(hintFor(missWith(ex, w))).toBe("bl.hint.slide");
    const sort5 = byMode("sort").find((e) => levelOf(e) === 7)!;
    if (sort5.answer.kind !== "match") throw new Error("match");
    const can = sort5.answer.items.find((it) => thingOf(it.art) === "canLying")!;
    const val = Object.fromEntries(sort5.answer.items.map((it) => [it.id, it.id === can.id ? "stackers" : sort5.answer.kind === "match" ? sort5.answer.pairs[it.id]! : ""]));
    expect(hintFor(missWith(sort5, val))).toBe("bl.hint.sort.can");
    const sort4 = byMode("sort").find((e) => levelOf(e) === 5)!;
    if (sort4.answer.kind !== "match") throw new Error("match");
    const flat = sort4.answer.items.find((it) => !isRoller(thingOf(it.art)))!;
    const v2 = { ...sort4.answer.pairs, [flat.id]: "rollers" };
    expect(hintFor(missWith(sort4, v2))).toBe("bl.hint.sort.flat");
  });

  it("right stuff: each wrong material has a line about why it doesn't do that job; tap-every-one fits what is left (ready / one more)", () => {
    for (const ex of byMode("job").slice(0, 400)) {
      for (const w of wrongsFor(ex) as string[]) {
        const line = hintFor(missWith(ex, w));
        const m = materialOf(optionArt(ex, w));
        expect(VOICE_LINES[line], `${ex.id} ${line}`).toBeDefined();
        if ((ex.params?.big ?? 0) === 1 && m === "pillow") expect(line).toBe("bl.hint.big");
        else if (m !== "noodle" || jobOf(ex) !== "rope") expect(text(line).toLowerCase(), `${ex.id} ${line}`).toContain(m === "woodblock" || m === "tray" || m === "brick" ? "hard" : m === "paperstrip" ? "paper" : m);
      }
    }
    const ev = byMode("every")[0]!;
    if (ev.answer.kind !== "set") throw new Error("set");
    const wrong = ev.answer.options.find((o) => !(ev.answer as Extract<Answer, { kind: "set" }>).correct.includes(o.id))!.id;
    expect(hintFor(missWith(ev, [...ev.answer.correct, wrong]))).toBe("bl.hint.every.ready");
    expect(hintFor(missWith(ev, [ev.answer.correct[0]!]))).toBe(`bl.hint.every.more.${jobOf(ev)}`);
    expect(text("bl.hint.every.ready")).toMatch(/green button/);
  });

  it("fix-it: a wrong card gets that card's line, a wrong build that build's line; in 'both' a step-1 miss is a card line", () => {
    for (const ex of [...byMode("problem"), ...byMode("fix"), ...byMode("both")].slice(0, 400)) {
      for (const w of wrongsFor(ex)) {
        const line = hintFor(missWith(ex, w));
        const art = optionArt(ex, Array.isArray(w) ? (w as string[]).at(-1)! : (w as string));
        expect(line, ex.id).toBe((art ?? "").startsWith("c~") ? `bl.hint.card.${cardOf(art)}` : `bl.hint.fix.${fixOf(art)}`);
      }
    }
    for (const p of PROBLEMS) expect(text(`bl.hint.card.${p}`)).toMatch(/Look again!$/);
    for (const f of FIXES) expect(text(`bl.hint.fix.${f}`)).toMatch(/Is that the problem here\?$/);
  });

  it("train day: the first wrong row decides the line (square or pointy wheels, a soggy roof, a load that tips)", () => {
    for (const ex of byMode("train").slice(0, 200)) {
      for (const w of wrongsFor(ex)) {
        const line = hintFor(missWith(ex, w));
        expect(line, ex.id).toMatch(/^bl\.hint\.train\.(tower|wheels|roof|cargo)\./);
        expect(VOICE_LINES[line], `${ex.id} ${line}`).toBeDefined();
      }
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
    expect(owner.size).toBeGreaterThan(50);
  });

  it("explanations, idle lines and praise exist for every item; praise is about process, never ability or speed", () => {
    for (const ex of [blockTutorial, ...all.slice(0, 3000)]) {
      for (const id of [explainFor(ex), ...praiseFor(ex), idleFor(ex) ?? "bl.idle", ex.prompt!.line]) expect(VOICE_LINES[id], `${ex.id}: ${id}`).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("bl.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy/);
  });

  it("prompt variants cover every value the generator uses (so every prompt has a clip once rendered)", () => {
    for (const ex of all) {
      const vary = VOICE_LINES[ex.prompt!.line]!.vary;
      if (!vary) continue;
      for (const [k, values] of Object.entries(vary)) expect(values, `${ex.id} ${k}`).toContain(ex.prompt!.vars![k]);
    }
  });

  it("praise: after the worked model it praises following the model; otherwise one line per kind about what the child did", () => {
    for (const ex of all.slice(0, 1500)) {
      expect(praiseFor(ex, { hintStage: 2 })).toEqual(["bl.praise.model"]);
      expect(praiseFor(ex, { hintStage: 0 })).not.toContain("bl.praise.model");
    }
    const plank = byMode("bottom").find((e) => pieceOf(optionArt(e, choiceOf(e).correct)) === "P");
    if (plank) expect(praiseFor(plank)).toEqual(["bl.praise.bottom.plank"]);
    expect(text("bl.praise.stack")).toMatch(/biggest block at the bottom/);
    for (const ex of byMode("problem").slice(0, 50)) expect(praiseFor(ex), ex.id).toEqual([`bl.praise.problem.${problemOf(ex)}`]);
    for (const ex of [...byMode("fix"), ...byMode("both")].slice(0, 80)) expect(praiseFor(ex), ex.id).toEqual([`bl.praise.fix.${PROBLEM_TABLE[problemOf(ex)].fix}`]);
  });

  it("every spoken 'press' names the green button; helper lines are Gloop's and prompts are Brix's", () => {
    for (const [id, line] of Object.entries(VOICE_LINES)) {
      if (!id.startsWith("bl.")) continue;
      expect(line.text, id).not.toMatch(/press Ready/i);
      if (/^bl\.(help|hint\.(bigtop|round|narrow|bottom|order|flat|roundstack|slide|can|sort|soak|soft|hard|stiff|snap|tear|floppy|big|every|card|fix|train)|retry)/.test(id)) expect(line.speaker, id).toBe("gloop");
      if (id.startsWith("bl.prompt.")) expect(line.speaker, id).toBe("brix");
    }
  });

  it("worked examples: stack places each block, sort carries each thing, sets light each right one; one-pick kinds just glow", () => {
    for (const ex of all.slice(0, 2000)) {
      const a = ex.answer;
      const n = alongStepsFor(ex);
      if (a.kind === "match") expect(n).toBe(a.items.length);
      else if (a.kind === "set") expect(n).toBe(a.correct.length);
      else if (a.kind === "sequence") expect(n).toBe(a.order.length);
      else expect(n).toBe(0);
      expect(alongSayFor(ex, 0)).toBeNull();
      expect(usesReady(ex)).toBe(a.kind === "set" || a.kind === "match" || modeOf(ex) === "stack");
    }
  });
});

describe("Block Builders: pictures agree with what is said", () => {
  it("safety: no line models climbing to reach something (\"too high\" is a toy and a play-house porch)", () => {
    const bl = Object.entries(VOICE_LINES).filter(([k]) => k.startsWith("bl."));
    expect(bl.filter(([, l]) => /\b(shelf|shelves|reach|climb|cupboard|counter)\b/i.test(l.text)).map(([k]) => k)).toEqual([]);
    expect(PROBLEM_TABLE.high.scene).toMatch(/toy bunny/);
    expect(VOICE_LINES["bl.praise.fix.steps"]!.text).toMatch(/toy bunny/);
  });
  it("every named answer (card, build, thing, material, bottom block) has a spoken name line; towers have none (QA M2)", () => {
    const missing = new Set<string>();
    let named = 0;
    for (let level = 0; level < BL_LEVELS.length; level++)
      for (let seed = 1; seed <= 12; seed++)
        for (const e of buildRound(blockBuilders, { level, seed }).exercises) {
          const a = e.answer;
          const arts = a.kind === "choice" || a.kind === "set" ? a.options.map((o) => o.art) : a.kind === "sequence" ? a.pieces.map((p) => p.art) : [];
          for (const art of arts) {
            const line = nameLineOf(art);
            if ((art ?? "").startsWith("t~")) expect(line).toBeNull();
            if (!line) continue;
            named++;
            if (!VOICE_LINES[line]) missing.add(line);
          }
        }
    expect([...missing]).toEqual([]);
    expect(named).toBeGreaterThan(100);
    for (const [k, w] of Object.entries(CARD_WORD)) expect(VOICE_LINES[`bl.name.card.${k}`]?.text).toBe(`${w}.`);
  });
  it("the test block lands exactly on the top of every stackable thing (never floating, never inside it)", () => {
    for (const t of ["cube", "flatbox", "book", "brick", "plank", "canStanding", "block", "tissuebox"] as const) {
      const thingTop = TABLE_Y + (THING_TOP[t] - 86) * TABLE_S;
      expect(testBlockY(t) + 20, t).toBeCloseTo(thingTop, 6);
    }
  });

  it("every material sits in its job's place: stretched to fill it, or standing on its bottom edge inside it", () => {
    const apply = (tr: string, x: number, y: number) => {
      const [tx, ty, sx, sy] = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+) ([-\d.]+)\)/.exec(tr)!.slice(1).map(Number) as [number, number, number, number];
      return [tx + x * sx, ty + y * sy];
    };
    for (const [job, { box, mode }] of Object.entries(JOB_BOX)) {
      const mats = [...JOB_TABLE[job as keyof typeof JOB_TABLE].works, ...JOB_TABLE[job as keyof typeof JOB_TABLE].not];
      for (const m of mats) for (const big of m === "pillow" ? [false, true] : [false]) {
        const [bx0, by0, bx1, by1] = materialBox(m, big);
        const tr = fitMaterial(m, big, box, mode);
        const [x0, y0] = apply(tr, bx0, by0);
        const [x1, y1] = apply(tr, bx1, by1);
        expect(y1, `${job} ${m}: bottom on the surface`).toBeCloseTo(box[3], 1);
        expect(x0, `${job} ${m}`).toBeGreaterThanOrEqual(box[0] - 0.1);
        expect(x1, `${job} ${m}`).toBeLessThanOrEqual(box[2] + 0.1);
        expect(y0, `${job} ${m}`).toBeGreaterThanOrEqual(box[1] - 0.1);
        if (mode === "stretch") {
          expect(x0, `${job} ${m}: spans the place`).toBeCloseTo(box[0], 1);
          expect(x1, `${job} ${m}: spans the place`).toBeCloseTo(box[2], 1);
        }
      }
    }
  });

  it("each level brings at most one new kind of interaction (one pick, a stack, rows with Ready, a sort, tap every one, two steps)", () => {
    const interactionOf = (ex: Exercise) => {
      const m = modeOf(ex);
      if (m === "stack") return "sequence";
      if (m === "sort") return "match";
      if (m === "every") return "tap-every";
      if (m === "both") return "two-step";
      if (m === "train" && ex.answer.kind === "set") return "rows";
      return "one-pick";
    };
    let before = new Set<string>();
    for (let l = 0; l <= BL_MAX_LEVEL; l++) {
      const now = new Set(all.filter((e) => levelOf(e) === l).map(interactionOf));
      const fresh = [...now].filter((k) => !before.has(k));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(1);
      before = new Set([...before, ...now]);
    }
  });
});

describe("Block Builders: the hint ladder through the real reducer", () => {
  it("one-pick: miss 1 greys the wrong pick, miss 2 models the answer", () => {
    const ex = byMode("job")[0]!;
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

  it("stack, sort, every, both and a train car: a wrong answer is submittable and marks parts; miss 2 reaches a model that validates", () => {
    for (const ex of [byMode("stack")[0]!, byMode("sort")[0]!, byMode("every")[0]!, byMode("both")[0]!, byMode("train").find((e) => e.answer.kind === "set")!]) {
      const ws = wrongsFor(ex);
      let s = submit(initExercise(ex), ws[0]!);
      expect(s.attempts, ex.id).toBe(1);
      expect(s.hintStage, ex.id).toBe(1);
      s = submit(s, ws[1] ?? ws[0]!);
      expect(s.model, ex.id).not.toBeNull();
      expect(validateAnswer(ex.answer, s.model!).correct, ex.id).toBe(true);
    }
  });

  it("both: a step-1 miss submits only the card (so it is hinted before step 2); the right card then a wrong build keeps step 1", () => {
    const ex = byMode("both")[0]!;
    if (ex.answer.kind !== "sequence") throw new Error("sequence");
    const seq = ex.answer;
    const wrongCard = seq.pieces.find((p) => p.id.startsWith("c") && p.id !== seq.order[0])!.id;
    const s1 = submit(initExercise(ex), [wrongCard]);
    expect(s1.eliminated).toEqual([wrongCard]);
    const wrongFix = seq.pieces.find((p) => p.id.startsWith("x") && p.id !== seq.order[1])!.id;
    const s2 = submit(initExercise(ex), [seq.order[0]!, wrongFix]);
    expect(s2.check?.parts).toEqual({ "0": true, "1": false });
  });
});

describe("Block Builders: registry, pack and daily plan", () => {
  it("the pack declares engr.machine and three new skills; sci.matter.properties is referenced, not redeclared; no prerequisites", () => {
    const w = getWorld("block-builders")!;
    expect(w).toBeDefined();
    expect([...w.skills].sort()).toEqual([...blockBuilders.skillIds].sort());
    for (const id of w.skills) {
      const s = registry.skills.find((x) => x.id === id);
      expect(s, id).toBeDefined();
      expect(s!.prerequisites, id).toEqual([]);
    }
    expect(pack.skills!.map((s) => s.id).sort()).toEqual(["engr.design.problem", "engr.machine.roll-slide", "engr.struct.stable"]);
    expect(pack.topics!.map((t) => t.id)).toEqual(["engr.machine"]);
    expect(registry.skills.filter((s) => s.id === "sci.matter.properties")).toHaveLength(1);
    expect(pack.skills!.find((s) => s.id === "engr.machine.roll-slide")!.ages).toEqual([3, 6]);
    expect(pack.skills!.find((s) => s.id === "engr.design.problem")!.ages).toEqual([3, 8]);
    expect(w.characters).toEqual(["brix", "gloop", "bobbo", "puff", "hoot", "rumble", "zuzu"]);
    expect(w.parentDescription).not.toMatch(/proven|guarantee/i);
    expect(w.voice).toBe("src/games/block-builders/voice.json");
  });

  it("a brand-new child aged 3–5 (or 4–6) can be planned into this world on day one (it is never locked)", () => {
    for (const band of [[3, 5], [4, 6]] as const) {
      const input: PlanInput = { day: "2026-12-18", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("block-builders");
    }
  });

  it("checkRegistry only reports the expected library-age gap (engr is 7–14 until the main agent widens it to 3–14)", () => {
    const problems = checkRegistry().filter((p) => p.includes("block-builders") || p.includes("engr."));
    for (const p of problems) expect(p).toMatch(/world block-builders: ages 3–5 must sit inside library engr ages 7–14/);
  });
});
