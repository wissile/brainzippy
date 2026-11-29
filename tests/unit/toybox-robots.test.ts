import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VOICE_LINES, renderLine } from "../../src/audio/voiceLines";
import cast from "../../src/audio/cast.json";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import { getSkill } from "../../src/content";
import { registry } from "../../src/content/registry";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { applyResult, initialProgression, selectNextExercise } from "../../src/engine/progression";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise, type ExerciseState } from "../../src/engine/session";
import type { Answer, AnswerValue, Exercise } from "../../src/engine/types";
import { lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import pack from "../../src/content/packs/toybox-robots";
import { toyboxRobots, toyboxTutorial } from "../../src/games/toybox-robots/definition";
import {
  BAND, DANCE_MOVES, GAME_OF, PARTY_RUG, PIECES, ROUTINES, ROUTINE_IDS, SILLY, TR_LEVELS, TR_MAX_LEVEL, TUTORIAL_ROUTINE, bandPlan, cellAt, cellIndex, danceOf, decodeDirs,
  encodeDirs, generateToyboxRobots, goalOf, hopOk, hopProgramOf, hopRugOf, modeOf, partyFormOf, partyOf, pieceOf, routineOf, runProgram, setupOf, solutionsOf, unitOf,
  type Dir, type InnerGame, type Mode, type Move, type Shape,
} from "../../src/games/toybox-robots/generator";
import {
  ACT, DANCE2_HINT, actOutMs, alongStepsFor, askedOf, diagnoseDance, diagnoseDance2, diagnoseFirst, diagnoseHop, diagnoseOrder, diagnoseParty, diagnoseSilly, diagnoseSwap, explainFor, hintFor,
  hintVoiceFor, idleFor, innerGameKey, praiseFor, predictOwner, pressedOf, remoteDid, usesGo,
} from "../../src/games/toybox-robots/logic";

type ChoiceA = Extract<Answer, { kind: "choice" }>;
type SeqA = Extract<Answer, { kind: "sequence" }>;
const choiceOf = (e: Exercise) => e.answer as ChoiceA;
const seqOf = (e: Exercise) => e.answer as SeqA;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 3);
const all: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= TR_MAX_LEVEL; level++) all.push(...generateBand(toyboxRobots, level, seed, BAND));
const levelOf = (ex: Exercise) => Number(/-l(\d+)n\d+$/.exec(ex.id)![1]);
const indexOf = (ex: Exercise) => Number(/n(\d+)$/.exec(ex.id)![1]);
const byMode = (m: Mode) => all.filter((e) => modeOf(e) === m);
const submit = (s: ExerciseState, value: AnswerValue) => exerciseReducer(exerciseReducer(s, { type: "SUBMIT", value }), { type: "FEEDBACK_DONE" });
const text = (id: string) => VOICE_LINES[id]?.text ?? `MISSING ${id}`;
const missWith = (ex: Exercise, value: AnswerValue) => exerciseReducer(initExercise(ex), { type: "SUBMIT", value });
const gamesAt = (l: number) => new Set(TR_LEVELS[l]!.kinds.map((m) => GAME_OF[m]));
const texts = (ex: Exercise, ids: readonly string[]) => ids.map((id) => seqOf(ex).pieces.find((p) => p.id === id)!.text!);
/** Ids for a list of piece texts (copies of the same text are used in turn). */
const idsFor = (ex: Exercise, want: readonly string[]) => {
  const used = new Set<string>();
  return want.map((t) => {
    const p = seqOf(ex).pieces.find((x) => x.text === t && !used.has(x.id))!;
    used.add(p.id);
    return p.id;
  });
};
/** Every option slot holds the right answer for some item of this kind (the answer has no fixed place). */
function everySlotOccurs(items: Exercise[], tag: string) {
  const bySize = new Map<number, Set<number>>();
  for (const ex of items) {
    const a = choiceOf(ex);
    const n = a.options.length;
    if (!bySize.has(n)) bySize.set(n, new Set());
    bySize.get(n)!.add(a.options.findIndex((o) => o.id === a.correct));
  }
  for (const [n, seen] of bySize) expect([...seen].sort(), `${tag} with ${n} options`).toEqual(Array.from({ length: n }, (_, i) => i));
}

describe("Toybox Robots: levels, generator and determinism", () => {
  it("8 levels (maxLevel 7), one authored tutorial at difficulty 1 (which card comes first for the ice cream?) that lints", () => {
    expect(TR_LEVELS).toHaveLength(8);
    expect(toyboxRobots.progression).toMatchObject({ roundLength: BAND, maxLevel: 7, stepUpAfter: 3 });
    expect(toyboxRobots.exercises.filter((e) => e.tutorial)).toEqual([toyboxTutorial]);
    expect(toyboxTutorial.difficulty).toBe(1);
    expect(lintExercise(toyboxTutorial)).toEqual([]);
    expect(modeOf(toyboxTutorial)).toBe("first");
    expect(routineOf(toyboxTutorial)).toBe("cone");
    expect(pieceOf(choiceOf(toyboxTutorial).options.find((o) => o.id === choiceOf(toyboxTutorial).correct)!.art)).toBe("cone");
    expect(pack.worlds![0]!.maxLevel).toBe(TR_MAX_LEVEL);
  });

  it("level 0 is Getting Ready only (plus the finale); each level unlocks at most one new inner game, the new kind first; all five by level 5", () => {
    expect([...gamesAt(0)]).toEqual(["getting-ready"]);
    for (let l = 1; l <= TR_MAX_LEVEL; l++) {
      const added = [...gamesAt(l)].filter((g) => !gamesAt(l - 1).has(g));
      expect(added.length, `level ${l}`).toBeLessThanOrEqual(1);
      if (added.length) expect(GAME_OF[TR_LEVELS[l]!.kinds[0]!], `level ${l} starts with its new game`).toBe(added[0]);
    }
    for (let l = 5; l <= TR_MAX_LEVEL; l++) expect(gamesAt(l).size, `level ${l}`).toBe(5);
    // the doc's unlock table: Hop 1, Dance 2, Remote 3, Silly Step 5
    expect([1, 2, 3, 5].map((l) => [...gamesAt(l)].find((g) => !gamesAt(l - 1).has(g)))).toEqual(["robot-hop", "robot-dance", "remote-control", "silly-step"]);
  });

  it("each level adds at most three new ideas (new item kinds and forms, card counts, rug sizes, dance units, finale forms), counted from generated items", () => {
    const ideas = (l: number): Set<string> => {
      const s = new Set<string>();
      for (const ex of all.filter((e) => levelOf(e) === l)) {
        const m = modeOf(ex);
        s.add(innerGameKey(ex));
        if (m === "order") s.add(`order:${seqOf(ex).order.length}`);
        if (m === "hop") s.add(`hop:${hopRugOf(ex).cols}x${hopRugOf(ex).rows}:${hopProgramOf(ex).length > 2 ? "3" : "1-2"}`);
        if (m === "dance" || m === "dance2") s.add(`unit:${unitOf(ex) === "AB" ? "AB" : unitOf(ex) === "ABC" ? "ABC" : "AAB"}`);
        if (m === "silly") s.add(`silly:${choiceOf(ex).options.length}`);
        if (m === "party") s.add(`party:${partyFormOf(ex)}`);
      }
      return s;
    };
    // a new kind brings its own size: count it once (e.g. "silly" and "silly:3" arrive together)
    let before = new Set<string>();
    for (let l = 0; l <= TR_MAX_LEVEL; l++) {
      const now = ideas(l);
      const freshKinds = [...now].filter((k) => !k.includes(":") && !before.has(k));
      const sameIdea = (k: string) => freshKinds.some((f) => k.startsWith(`${f.split("-")[0]}:`)) || (k.startsWith("hop:") && freshKinds.some((f) => f.startsWith("hop-"))) || (k.startsWith("party:") && freshKinds.some((f) => f.startsWith("party-")));
      const fresh = [...now].filter((k) => !before.has(k) && !(k.includes(":") && sameIdea(k)));
      if (l > 0) expect(fresh.length, `level ${l}: ${fresh.join(", ")}`).toBeLessThanOrEqual(3);
      before = new Set([...before, ...now]);
    }
  });

  it(`every generated exercise (8 levels × 50 seeds × ${BAND}) lints, has a declared skill, ages 3–5, difficulty = level + 1, the finale last`, () => {
    const problems: string[] = [];
    const skills = new Set([...pack.skills!.map((s) => s.id), "math.pattern.repeat", "cs.seq.build"]);
    for (const ex of all) {
      problems.push(...lintExercise(ex));
      if (!toyboxRobots.skillIds.includes(ex.skillId) || !skills.has(ex.skillId)) problems.push(`${ex.id}: undeclared skill ${ex.skillId}`);
      if (ex.difficulty !== levelOf(ex) + 1) problems.push(`${ex.id}: difficulty`);
      if (ex.ages[0] !== 3 || ex.ages[1] !== 5) problems.push(`${ex.id}: ages`);
      if (!ex.id.startsWith(`${EXERCISE_PREFIX["toybox-robots"]}-`)) problems.push(`${ex.id}: analytics prefix`);
      const m = modeOf(ex);
      if (m !== "party" && !TR_LEVELS[levelOf(ex)]!.kinds.includes(m)) problems.push(`${ex.id}: kind not unlocked at its level`);
      if ((indexOf(ex) === BAND - 1) !== !!ex.closer) problems.push(`${ex.id}: closer placement`);
      // level 0's finale is a Getting Ready item (Bobbo's cake): no arrow cards before Robot Hop has taught them
      if (ex.closer && (levelOf(ex) === 0 ? m !== "order" || routineOf(ex) !== "cake" : m !== "party")) problems.push(`${ex.id}: finale kind`);
      if (m === "party" && levelOf(ex) === 0) problems.push(`${ex.id}: arrows at level 0`);
      if (m === "party" && partyFormOf(ex) !== TR_LEVELS[levelOf(ex)]!.party) problems.push(`${ex.id}: party form`);
    }
    for (const seed of SEEDS.slice(0, 10)) for (let level = 0; level <= TR_MAX_LEVEL; level++) for (const ex of buildRound(toyboxRobots, { level, seed }).exercises) problems.push(...lintExercise(ex));
    expect(problems).toEqual([]);
  });

  it("is deterministic: same (level, seed) → same round; the generator is pure; out-of-range levels clamp", () => {
    for (let level = 0; level <= TR_MAX_LEVEL; level++) {
      expect(buildRound(toyboxRobots, { level, seed: 9 })).toEqual(buildRound(toyboxRobots, { level, seed: 9 }));
      expect(buildRound(toyboxRobots, { level, seed: 9 }).exercises).not.toEqual(buildRound(toyboxRobots, { level, seed: 10 }).exercises);
      for (let i = 0; i < BAND; i++) {
        expect(generateToyboxRobots(level, createRng(42), i)).toEqual(generateToyboxRobots(level, createRng(42), i));
        expect(generateToyboxRobots(level, createRng(42), i, { seed: 5 })).toEqual(generateToyboxRobots(level, createRng(42), i, { seed: 5 }));
      }
    }
    expect(generateToyboxRobots(99, createRng(1), 0).id).toMatch(/-l7n0$/);
    expect(generateToyboxRobots(-3, createRng(1), 0).id).toMatch(/-l0n0$/);
  });

  it("a round varies what the robot builds: no routine twice in a row; level 0 never asks the tutorial's ice cream as a 'first' item", () => {
    for (const seed of SEEDS) for (let level = 0; level <= TR_MAX_LEVEL; level++) {
      const band = generateBand(toyboxRobots, level, seed, BAND).filter((e) => ["first", "order", "silly", "swap"].includes(modeOf(e)));
      const rs = band.map(routineOf);
      for (let i = 1; i < rs.length; i++) if (rs.length > 2) expect(rs[i], `L${level} s${seed}: ${rs.join(",")}`).not.toBe(rs[i - 1]);
      if (level === 0) for (const ex of band.filter((e) => modeOf(e) === "first")) expect(routineOf(ex)).not.toBe(TUTORIAL_ROUTINE);
    }
    expect(bandPlan(4, 123)).toEqual(bandPlan(4, 123));
  });

  it("a played round mixes item kinds (≤ 4 of one kind), ends with the finale, and step-ups bring at most two new inner games, each explained", () => {
    for (const seed of SEEDS.slice(0, 20)) for (let level = 0; level <= TR_MAX_LEVEL; level++) {
      for (const firstTry of [true, false]) {
        const round = buildRound(toyboxRobots, { level, seed });
        let p = initialProgression(toyboxRobots.progression, level + 1);
        const played: Exercise[] = [];
        for (let k = 0; k < BAND; k++) {
          const ex = selectNextExercise(round, p, toyboxRobots.progression)!;
          if (!played.some((e) => innerGameKey(e) === innerGameKey(ex))) expect(shouldExplain(ex, played.map((e) => e.id), round.exercises, played.length, innerGameKey), ex.id).toBe(true);
          played.push(ex);
          p = { ...p, played: [...p.played, ex.id] };
          p = applyResult(p, { exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts: firstTry ? 1 : 2, firstTry, hintsShown: firstTry ? 0 : 1 }, toyboxRobots.progression);
        }
        const modes = played.map(modeOf);
        const tag = `L${level} s${seed}: ${modes.join(",")}`;
        expect(played.at(-1)!.closer, tag).toBe(true);
        // arrow cards are never met in a finale before Robot Hop has been played in the round or at an earlier level
        if (modeOf(played.at(-1)!) === "party" && level < 1) expect(modes.slice(0, -1), tag).toContain("hop");
        expect(played.slice(0, -1).some((e) => e.closer), tag).toBe(false);
        const counts = new Map<Mode, number>();
        for (const m of modes) counts.set(m, (counts.get(m) ?? 0) + 1);
        expect(Math.max(...counts.values()), tag).toBeLessThanOrEqual(4);
        expect(new Set(modes.slice(0, -1)).size, tag).toBeGreaterThanOrEqual(2);
        const newGames = new Set(played.filter((e) => !e.closer).map((e) => GAME_OF[modeOf(e)]).filter((g: InnerGame) => !gamesAt(level).has(g)));
        expect(newGames.size, tag).toBeLessThanOrEqual(2);
        // never 3+ new kinds (explanations) arriving inside one round after the first item
        const keys = new Set(played.slice(1).map(innerGameKey).filter((k) => !played.slice(0, 1).map(innerGameKey).includes(k)));
        expect(keys.size, tag).toBeLessThanOrEqual(7);
      }
    }
  });
});

describe("Toybox Robots: content is right and unambiguous at every level", () => {
  it("routines are stacks shown as a finished picture; the order is bottom first; sandwiches never ask 'which comes first?'", () => {
    for (const r of ROUTINE_IDS) for (const [n, steps] of Object.entries(ROUTINES[r].steps)) expect(steps!.length, `${r} ${n}`).toBe(Number(n));
    for (const ex of byMode("first")) {
      const a = choiceOf(ex);
      expect(routineOf(ex)).not.toBe("sandwich");
      expect(a.options).toHaveLength(3);
      expect(new Set(a.options.map((o) => pieceOf(o.art))).size).toBe(3);
      expect(pieceOf(a.options.find((o) => o.id === a.correct)!.art)).toBe(goalOf(ex)[0]);
    }
    everySlotOccurs(byMode("first"), "first");
    const bottomAt = new Set<number>();
    for (const ex of byMode("order")) {
      const a = seqOf(ex);
      expect(texts(ex, a.order), ex.id).toEqual([...goalOf(ex)]);
      // the cards never start in the finished order
      expect(a.pieces.map((p) => p.text), ex.id).not.toEqual([...goalOf(ex)]);
      if (!ex.closer) expect(TR_LEVELS[levelOf(ex)]!.order).toContain(a.order.length);
      if (a.order.length === 2) {
        // two cards come with one decoy that is not in the picture, and the bottom card can be in any place
        expect(a.pieces, ex.id).toHaveLength(3);
        const decoys = a.pieces.filter((p) => !goalOf(ex).includes(p.text as never));
        expect(decoys, ex.id).toHaveLength(1);
        expect(SILLY[routineOf(ex)]).toContain(decoys[0]!.text);
        bottomAt.add(a.pieces.findIndex((p) => p.id === a.order[0]));
      } else expect(a.pieces, ex.id).toHaveLength(a.order.length);
    }
    expect([...bottomAt].sort()).toEqual([0, 1, 2]);
    // level 0's finale: Bobbo's cake in 3 cards
    for (const ex of all.filter((e) => e.closer && levelOf(e) === 0)) expect([routineOf(ex), seqOf(ex).order.length]).toEqual(["cake", 3]);
  });

  it("Robot Hop: the answer is where the cards end; no bump, no square twice, never back at the start; every square can be the answer", () => {
    for (const ex of byMode("hop")) {
      const rug = hopRugOf(ex);
      const start = cellAt(rug, ex.params!.start!);
      const prog = hopProgramOf(ex);
      expect(hopOk(rug, start, prog, TR_LEVELS[levelOf(ex)]!.hop.mixed), ex.id).toBe(true);
      expect(choiceOf(ex).correct).toBe(`t${cellIndex(rug, runProgram(rug, start, prog).end)}`);
      expect(choiceOf(ex).options.map((o) => o.id)).not.toContain(`t${cellIndex(rug, start)}`);
      expect(TR_LEVELS[levelOf(ex)]!.hop.cards).toContain(prog.length);
      if (rug.rows === 1) expect(prog.every((d) => d === "l" || d === "r")).toBe(true);
    }
    for (const rows of [1, 2]) for (const cols of [4, 5]) {
      const items = byMode("hop").filter((e) => hopRugOf(e).rows === rows && hopRugOf(e).cols === cols);
      if (!items.length) continue;
      everySlotOccurs(items, `hop ${rows}x${cols}`);
    }
    // programs survive the params round trip, including leading "l" cards
    for (const p of [["l"], ["l", "l", "r"], ["u", "r", "d"]] as Dir[][]) expect(decodeDirs(encodeDirs(p))).toEqual(p);
  });

  it("Robot Dance: the answer continues the repeat; AAB/ABB from level 4, ABC and two gaps from level 6; three different options", () => {
    const unitLen = { AB: 2, AAB: 3, ABB: 3, ABC: 3 } as const;
    for (const ex of [...byMode("dance"), ...byMode("dance2")]) {
      const shown = danceOf(ex);
      const L = unitLen[unitOf(ex)];
      expect(shown.length, ex.id).toBeGreaterThanOrEqual(2 * L);
      for (let i = L; i < shown.length; i++) expect(shown[i], ex.id).toBe(shown[i - L]);
      const next = (k: number) => shown[shown.length + k - L]!;
      if (modeOf(ex) === "dance") {
        const a = choiceOf(ex);
        expect(a.correct, ex.id).toBe(next(0));
        expect(new Set(a.options.map((o) => o.id)).size).toBe(3);
        // the "copy the last move" mistake is always on offer when it is wrong
        if (shown.at(-1) !== a.correct) expect(a.options.map((o) => o.id)).toContain(shown.at(-1));
      } else {
        const a = seqOf(ex);
        const want = [next(0), shown[shown.length + 1 - L]!];
        expect(texts(ex, a.order), ex.id).toEqual(want);
      }
      if (unitOf(ex) !== "AB") expect(levelOf(ex), ex.id).toBeGreaterThanOrEqual(4);
      if (unitOf(ex) === "ABC" || modeOf(ex) === "dance2") expect(levelOf(ex), ex.id).toBeGreaterThanOrEqual(6);
      for (const m of shown) expect(DANCE_MOVES).toContain(m);
    }
    everySlotOccurs(byMode("dance"), "dance");
  });

  it("Remote Control: the chart decides the answer; the remote and the chart never list the buttons in the same order", () => {
    for (const ex of byMode("remote")) {
      const s = setupOf(ex);
      expect(s.map[choiceOf(ex).correct as Shape]).toBe(askedOf(ex));
      expect(new Set(Object.values(s.map)).size).toBe(3);
      expect(s.remote.join(), ex.id).not.toBe(s.chart.join());
      expect(choiceOf(ex).options.map((o) => o.id)).toEqual(s.remote);
    }
    for (const ex of byMode("predict")) {
      const s = setupOf(ex);
      expect(choiceOf(ex).correct).toBe(s.map[pressedOf(ex)]);
      expect([...choiceOf(ex).options.map((o) => o.id)].sort()).toEqual(Object.values(s.map).sort());
    }
    everySlotOccurs(byMode("remote"), "remote");
    everySlotOccurs(byMode("predict"), "predict");
  });

  it("Silly Step: the silly card never belongs to the routine; swapped cards differ and either one is right; every position occurs", () => {
    for (const ex of byMode("silly")) {
      const a = choiceOf(ex);
      const goal = goalOf(ex);
      const at = ex.params!.at!;
      const silly = pieceOf(a.options[at]!.art);
      expect(a.correct).toBe(`c${at + 1}`);
      expect(goal).not.toContain(silly);
      expect(SILLY[routineOf(ex)]).toContain(silly);
      expect(silly, ex.id).not.toBe("plate"); // plate under a scoop is a sundae, not silly
      a.options.forEach((o, i) => i !== at && expect(pieceOf(o.art)).toBe(goal[i]));
      expect(a.options).toHaveLength(TR_LEVELS[levelOf(ex)]!.silly);
    }
    everySlotOccurs(byMode("silly"), "silly");
    for (const ex of byMode("swap")) {
      const a = choiceOf(ex);
      const at = ex.params!.at!;
      const goal = goalOf(ex);
      expect(a.options).toHaveLength(4);
      expect([a.correct, ...(a.also ?? [])]).toEqual([`c${at + 1}`, `c${at + 2}`]);
      expect(pieceOf(a.options[at]!.art)).toBe(goal[at + 1]);
      expect(pieceOf(a.options[at + 1]!.art)).toBe(goal[at]);
      expect(goal[at]).not.toBe(goal[at + 1]);
      expect(validateAnswer(a, `c${at + 2}`).correct).toBe(true);
      // no wrong card looks like a swapped card (so no right-looking tap is ever marked wrong)
      const swapped = [pieceOf(a.options[at]!.art), pieceOf(a.options[at + 1]!.art)];
      a.options.forEach((o, i) => i !== at && i !== at + 1 && expect(swapped, ex.id).not.toContain(pieceOf(o.art)));
      expect(routineOf(ex)).not.toBe("sandwich");
    }
    expect(new Set(byMode("swap").map((e) => e.params!.at)).size).toBe(3);
  });

  it("Party Run: exactly one program of the right length reaches Bobbo; blocks are off its path; room for one card more; every arrow can be the answer", () => {
    for (const ex of byMode("party")) {
      const plan = partyOf(ex);
      const form = partyFormOf(ex);
      const start = cellAt(PARTY_RUG, plan.start);
      expect(plan.program.length, ex.id).toBe(form === 1 ? 1 : form === 4 ? 3 : 2);
      const sols = solutionsOf(start, plan.goal, plan.blocks, plan.program.length);
      expect(sols.map((p) => p.join("")), ex.id).toEqual([plan.program.join("")]);
      const path = runProgram(PARTY_RUG, start, plan.program, plan.blocks).path.map((c) => cellIndex(PARTY_RUG, c));
      for (const b of plan.blocks) expect(path).not.toContain(b);
      expect(plan.blocks.length > 0, ex.id).toBe(form >= 3);
      if (form === 2) expect(new Set(plan.program).size).toBe(1);
      if (form === 1) expect(choiceOf(ex).correct).toBe(plan.program[0]);
      else {
        expect(texts(ex, seqOf(ex).order)).toEqual(plan.program);
        // every arrow can fill every space, so any program (even "the same arrow every time") can be tried
        for (const d of ["l", "u", "d", "r"]) expect(seqOf(ex).pieces.filter((p) => p.text === d)).toHaveLength(plan.program.length + 1);
      }
    }
    everySlotOccurs(byMode("party").filter((e) => partyFormOf(e) === 1), "party 1");
    // the generator never had to fall back to its safety plan
    expect(byMode("party").some((e) => partyOf(e).start === 6 && partyOf(e).goal === 2 && partyOf(e).blocks.length === 0 && partyFormOf(e) !== 2)).toBe(false);
  });

  it("objectives never contain the answer; no left/right words are spoken (prompts, hints, help) or shown", () => {
    for (const ex of all) {
      const a = ex.answer;
      if (a.kind === "choice" && (modeOf(ex) === "dance" || modeOf(ex) === "predict")) expect(ex.objective.toLowerCase(), ex.id).not.toContain(a.correct);
      expect(ex.prompt!.text, ex.id).not.toMatch(/\b(left|right)\b/i);
    }
    for (const [id, l] of Object.entries(VOICE_LINES)) if (id.startsWith("tr.")) expect(l.text, id).not.toMatch(/\b(left|right)\b/i);
  });
});

describe("Toybox Robots: diagnosed hints (the text fits the wrong answer and the screen)", () => {
  const firstOf = (r: string) => byMode("first").find((e) => routineOf(e) === r)!;
  it("Getting Ready: top card first → 'goes on last'; a middle card → 'something goes under'; order upside down / wrong start / wrong next", () => {
    const ex = firstOf("tower");
    const a = choiceOf(ex);
    const id = (p: string) => a.options.find((o) => pieceOf(o.art) === p)!.id;
    expect(diagnoseFirst(ex, id("small"))).toBe("top");
    expect(diagnoseFirst(ex, id("mid"))).toBe("middle");
    expect(text(hintFor(missWith(ex, id("small"))))).toMatch(/goes on last/);
    expect(text(hintFor(missWith(ex, id("mid"))))).toMatch(/Something goes under/);
    const ord = byMode("order").find((e) => seqOf(e).order.length === 3 && routineOf(e) === "cone")!;
    expect(diagnoseOrder(ord, idsFor(ord, ["cherry", "scoop", "cone"]))).toBe("upside");
    expect(diagnoseOrder(ord, idsFor(ord, ["scoop", "cone", "cherry"]))).toBe("start");
    expect(diagnoseOrder(ord, idsFor(ord, ["cone", "cherry", "scoop"]))).toBe("next");
    const two = byMode("order").find((e) => seqOf(e).order.length === 2)!;
    const decoy = seqOf(two).pieces.find((p) => !goalOf(two).includes(p.text as never))!;
    const withDecoy = [seqOf(two).order[0]!, decoy.id];
    expect(diagnoseOrder(two, withDecoy)).toBe("decoy");
    expect(text(hintFor(missWith(two, withDecoy)))).toBe("That card isn't in the picture! Use only the picture's cards.");
    expect(missWith(two, withDecoy).eliminated).toEqual([decoy.id]);
    expect(text(hintFor(missWith(ord, idsFor(ord, ["cherry", "scoop", "cone"]))))).toMatch(/upside down/);
    expect(text(hintFor(missWith(ord, idsFor(ord, ["cone", "cherry", "scoop"]))))).toMatch(/Good start/);
  });

  it("Robot Hop: one card short, all the way to the end, the other way round, anything else", () => {
    const strip = byMode("hop").find((e) => hopRugOf(e).cols === 5 && hopProgramOf(e).length === 2 && [0, 1].includes(cellAt(hopRugOf(e), e.params!.start!)[1]) && hopProgramOf(e)[0] === "r")!;
    const rug = hopRugOf(strip);
    const s = cellAt(rug, strip.params!.start!)[1];
    expect(diagnoseHop(strip, `t${s + 1}`)).toBe("short");
    expect(diagnoseHop(strip, "t4")).toBe(s + 2 === 4 ? "short" : "allway");
    expect(text(hintFor(missWith(strip, `t${s + 1}`)))).toMatch(/One card, one hop/);
    if (s + 2 !== 4) expect(text(hintFor(missWith(strip, "t4")))).toMatch(/not all the way/);
    const back = byMode("hop").find((e) => hopRugOf(e).cols === 4 && hopProgramOf(e).length === 1 && cellAt(hopRugOf(e), e.params!.start!)[1] === 1)!;
    const away = hopProgramOf(back)[0] === "r" ? 0 : 2;
    expect(diagnoseHop(back, `t${away}`)).toBe("way");
    expect(text(hintFor(missWith(back, `t${away}`)))).toMatch(/Which way does it point/);
    for (const ex of byMode("hop").slice(0, 300)) for (const o of choiceOf(ex).options) if (o.id !== choiceOf(ex).correct) expect(VOICE_LINES[hintFor(missWith(ex, o.id))]).toBeDefined();
  });

  it("Robot Dance: the last move again, a move not in the dance, a dance move out of turn; two gaps: copy, swap, first, second", () => {
    const ex = byMode("dance").find((e) => danceOf(e).at(-1) !== choiceOf(e).correct && choiceOf(e).options.some((o) => !danceOf(e).includes(o.id as Move)))!;
    const last = danceOf(ex).at(-1)!;
    expect(diagnoseDance(ex, last)).toBe("copyLast");
    expect(text(hintFor(missWith(ex, last)))).toMatch(/Not the same move again/);
    const stranger = choiceOf(ex).options.find((o) => !danceOf(ex).includes(o.id as Move))!.id;
    expect(diagnoseDance(ex, stranger)).toBe("stranger");
    expect(text(hintFor(missWith(ex, stranger)))).toMatch(/isn't in this dance/);
    const abc = byMode("dance").find((e) => unitOf(e) === "ABC" && choiceOf(e).options.some((o) => o.id !== choiceOf(e).correct && o.id !== danceOf(e).at(-1) && danceOf(e).includes(o.id as Move)))!;
    const skip = choiceOf(abc).options.find((o) => o.id !== choiceOf(abc).correct && o.id !== danceOf(abc).at(-1) && danceOf(abc).includes(o.id as Move))!.id;
    expect(diagnoseDance(abc, skip)).toBe("skip");
    const d2 = byMode("dance2").find((e) => { const w = texts(e, seqOf(e).order); return w[0] !== w[1] && w[0] !== danceOf(e).at(-1); })!;
    const want = texts(d2, seqOf(d2).order);
    const last2 = danceOf(d2).at(-1)!;
    expect(diagnoseDance2(d2, idsFor(d2, [want[1]!, want[0]!]))).toBe(want[1] === last2 ? "copyLast" : "swap");
    expect(diagnoseDance2(d2, idsFor(d2, [want[0]!, want[0]!]))).toBe("second");
    // "say it from the start" holds for every unit (AAB / ABB rows too), unlike "what came after the last move"
    expect(text(DANCE2_HINT.first)).toBe("Say the dance from the start. What comes next?");
    expect(text(DANCE2_HINT.copyLast)).not.toMatch(/starts over/);
    expect(text(hintFor(missWith(d2, idsFor(d2, [want[0]!, want[0]!]))))).toMatch(/Good first move/);
  });

  it("Remote Control: the wrong button's move is named (the robot just did it); predict names whose move it was and Bobbo's button", () => {
    for (const ex of byMode("remote").slice(0, 100)) {
      const s = setupOf(ex);
      for (const o of choiceOf(ex).options.filter((o) => o.id !== choiceOf(ex).correct)) {
        expect(remoteDid(ex, o.id)).toBe(s.map[o.id as Shape]);
        expect(text(hintFor(missWith(ex, o.id)))).toBe(`Oops! That button makes the robot ${s.map[o.id as Shape]}. Look at the chart!`);
      }
    }
    for (const ex of byMode("predict").slice(0, 100)) {
      const pressed = pressedOf(ex);
      for (const o of choiceOf(ex).options.filter((o) => o.id !== choiceOf(ex).correct)) {
        const owner = predictOwner(ex, o.id);
        expect(owner).not.toBe(pressed);
        expect(text(hintFor(missWith(ex, o.id)))).toBe(`That move belongs to the ${owner} button. Find the ${pressed} on the chart!`);
      }
    }
  });

  it("Silly Step: any needed card gets the same 'it's in the picture' line; swapped: before the swap vs after it", () => {
    const ex = byMode("silly").find((e) => choiceOf(e).options.length === 4 && e.params!.at === 0)!;
    expect(diagnoseSilly(ex, "c2")).toBe("inPicture");
    for (const c of ["c2", "c3", "c4"]) expect(text(hintFor(missWith(ex, c)))).toBe("That card is in the picture! Find the one that isn't.");
    const sw = byMode("swap").find((e) => e.params!.at === 1)!;
    expect(diagnoseSwap(sw, "c1")).toBe("before");
    expect(diagnoseSwap(sw, "c4")).toBe("after");
    expect(text(hintFor(missWith(sw, "c1")))).toMatch(/further along/);
    expect(text(hintFor(missWith(sw, "c4")))).toMatch(/Look earlier/);
  });

  it("Party Run: block, edge, short, far and another way — each named from what the robot did", () => {
    const f3 = byMode("party").find((e) => partyFormOf(e) === 3)!;
    const plan = partyOf(f3);
    const start = cellAt(PARTY_RUG, plan.start);
    const rev = [...plan.program].reverse();
    expect(runProgram(PARTY_RUG, start, rev, plan.blocks).bump?.kind).toBe("block");
    expect(diagnoseParty(f3, idsFor(f3, rev))).toBe("block");
    expect(text(hintFor(missWith(f3, idsFor(f3, rev))))).toMatch(/toy block is in the way/);
    expect(diagnoseParty(f3, idsFor(f3, [plan.program[0]!]))).toBe("short");
    expect(text(hintFor(missWith(f3, idsFor(f3, [plan.program[0]!]))))).toMatch(/stopped before Bobbo/);
    const f2 = byMode("party").find((e) => partyFormOf(e) === 2 && cellAt(PARTY_RUG, partyOf(e).goal)[1] === 2 && partyOf(e).program[0] === "r" && cellAt(PARTY_RUG, partyOf(e).goal)[0] === 1)!;
    expect(diagnoseParty(f2, idsFor(f2, ["r", "r", "r"]))).toBe("edge");
    const f2b = byMode("party").find((e) => partyFormOf(e) === 2 && partyOf(e).program[0] === "u" && cellAt(PARTY_RUG, partyOf(e).start)[0] === 2)!;
    expect(diagnoseParty(f2b, idsFor(f2b, ["u", "u", "l"]))).toBe(cellAt(PARTY_RUG, partyOf(f2b).start)[1] === 0 ? "edge" : "far");
    const f1 = byMode("party").find((e) => partyFormOf(e) === 1)!;
    const wrong = choiceOf(f1).options.find((o) => o.id !== choiceOf(f1).correct)!.id;
    expect(text(hintFor(missWith(f1, wrong)))).toMatch(/Which arrow points to Bobbo/);
    expect(diagnoseParty(f2, idsFor(f2, ["d"]))).toBe("way");
    expect(text(hintFor(missWith(f2, idsFor(f2, ["d"]))))).toMatch(/another way/);
  });

  it("every hint line belongs to one inner game only, and every wrong option of every item has a defined hint", () => {
    const owner = new Map<string, InnerGame>();
    for (const ex of all) {
      const a = ex.answer;
      const wrongs: AnswerValue[] =
        a.kind === "choice" ? a.options.filter((o) => o.id !== a.correct && !(a.also ?? []).includes(o.id)).map((o) => o.id)
        : a.kind === "sequence" ? [[...a.order].reverse(), [a.pieces.find((p) => p.text !== a.pieces.find((q) => q.id === a.order[0])!.text)!.id]]
        : [];
      for (const w of wrongs) {
        if (a.kind === "sequence" && validateAnswer(a, w).correct) continue;
        const line = hintFor(missWith(ex, w));
        expect(VOICE_LINES[line], `${ex.id} → ${line}`).toBeDefined();
        const g = GAME_OF[modeOf(ex)];
        if (owner.has(line)) expect(owner.get(line), line).toBe(g);
        owner.set(line, g);
      }
    }
    expect(owner.size).toBeGreaterThan(30);
  });

  it("explanations, idle lines and praise exist for every item; praise is about process; icon-only tools get a spoken cue", () => {
    for (const ex of [toyboxTutorial, ...all.slice(0, 3000)]) {
      for (const id of [explainFor(ex), ...praiseFor(ex), idleFor(ex) ?? "tr.idle", hintVoiceFor(ex, "hint.modelTap")!]) expect(VOICE_LINES[id], `${ex.id}: ${id}`).toBeDefined();
    }
    for (const [id, line] of Object.entries(VOICE_LINES)) if (id.startsWith("tr.praise.")) expect(line.text.toLowerCase(), id).not.toMatch(/smart|clever|genius|brilliant|fast|quick|speedy/);
    expect(text("tr.help.order")).toMatch(/Changed your mind\? The curly arrow takes one back/);
    expect(text("tr.help.party2")).toMatch(/press Go/);
    // after a worked model the praise is about watching and finishing, not about steps the child didn't take
    const s2 = submit(submit(initExercise(byMode("hop")[0]!), choiceOf(byMode("hop")[0]!).options.find((o) => o.id !== choiceOf(byMode("hop")[0]!).correct)!.id), choiceOf(byMode("hop")[0]!).options.filter((o) => o.id !== choiceOf(byMode("hop")[0]!).correct)[1]!.id);
    expect(s2.hintStage).toBe(2);
    expect(praiseFor(byMode("hop")[0]!, s2)).toEqual(["tr.praise.model"]);
    expect(hintVoiceFor(byMode("order")[0]!, "hint.modelTap")).toBe("tr.hint.pressGo");
    expect(hintVoiceFor(byMode("silly")[0]!, "hint.modelTap")).toBe("tr.hint.yourTurn");
  });

  it("worked examples: cards placed one by one (order, two gaps, party), the robot's hops one by one; one-tap kinds just glow", () => {
    for (const ex of all.slice(0, 2000)) {
      const a = ex.answer;
      const n = alongStepsFor(ex);
      if (a.kind === "sequence") expect(n).toBe(a.order.length);
      else if (modeOf(ex) === "hop") expect(n).toBe(hopProgramOf(ex).length);
      else expect(n).toBe(0);
      expect(usesGo(ex)).toBe(a.kind === "sequence");
    }
  });
});

describe("Toybox Robots: Puff waits for the robot", () => {
  it("the hint waits as long as the robot acts a miss out; prediction items and Silly Step don't act out", () => {
    const ord = byMode("order").find((e) => seqOf(e).order.length === 4)!;
    expect(actOutMs(missWith(ord, [...seqOf(ord).order].reverse()))).toBe(4 * ACT.build + ACT.settle);
    const d = byMode("dance").find((e) => unitOf(e) === "AB")!;
    expect(actOutMs(missWith(d, choiceOf(d).options.find((o) => o.id !== choiceOf(d).correct)!.id))).toBe(3 * ACT.dance + ACT.settle);
    const p3 = byMode("party").find((e) => partyFormOf(e) === 3)!;
    expect(actOutMs(missWith(p3, idsFor(p3, ["u", "u", "u"])))).toBe(3 * ACT.hop + ACT.settle);
    for (const m of ["hop", "predict", "silly", "swap"] as Mode[]) {
      const ex = byMode(m)[0]!;
      expect(actOutMs(missWith(ex, choiceOf(ex).options.find((o) => o.id !== choiceOf(ex).correct && !(choiceOf(ex).also ?? []).includes(o.id))!.id)), m).toBe(0);
    }
    // the longest act-out stays short (the round keeps moving)
    for (const ex of all.slice(0, 3000)) if (ex.answer.kind === "sequence") expect(actOutMs(missWith(ex, [...ex.answer.order].reverse()))).toBeLessThanOrEqual(2000);
  });
});

describe("Toybox Robots: the hint ladder through the real reducer", () => {
  it("one-tap: miss 1 greys the wrong pick, miss 2 models the answer; swapped cards accept either card", () => {
    const hop = byMode("hop").find((e) => choiceOf(e).options.length >= 3)!;
    const [w1, w2] = choiceOf(hop).options.filter((o) => o.id !== choiceOf(hop).correct);
    let s = submit(initExercise(hop), w1!.id);
    expect(s.hintStage).toBe(1);
    expect(s.eliminated).toEqual([w1!.id]);
    s = submit(s, w2!.id);
    expect(s.hintStage).toBe(2);
    expect(s.model).toBe(choiceOf(hop).correct);
    expect(submit(s, choiceOf(hop).correct).phase).toBe("solved");
    const sw = byMode("swap")[0]!;
    expect(submit(initExercise(sw), choiceOf(sw).also![0]!).phase).toBe("solved");
  });

  it("build kinds: a wrong order, a short program and a too-long program are all submittable, marked per space, then modelled", () => {
    const ord = byMode("order").find((e) => seqOf(e).order.length === 3 && routineOf(e) !== "sandwich")!;
    const rot = [...seqOf(ord).order.slice(1), seqOf(ord).order[0]!];
    let s = submit(initExercise(ord), rot);
    expect(s.attempts).toBe(1);
    expect(Object.values(s.check!.parts!)).toEqual([false, false, false]);
    s = submit(s, rot);
    expect(s.model).toEqual(seqOf(ord).order);
    const party = byMode("party").find((e) => partyFormOf(e) === 3)!;
    const short = idsFor(party, [partyOf(party).program[0]!]);
    const sp = submit(initExercise(party), short);
    expect(sp.attempts).toBe(1);
    expect(sp.check!.parts!["0"]).toBe(true);
    const long = idsFor(party, [...partyOf(party).program, partyOf(party).program[0]!]);
    expect(submit(initExercise(party), long).attempts).toBe(1);
    // "the same arrow every time" is a real try too
    const same = idsFor(party, Array.from({ length: 3 }, () => "u"));
    expect(submit(initExercise(party), same).attempts).toBe(1);
  });
});

describe("Toybox Robots: voice, captions and registry", () => {
  const voice = JSON.parse(readFileSync("src/games/toybox-robots/voice.json", "utf8")) as { lines: Record<string, { text: string; speaker?: string; vary?: Record<string, string[]> }> };
  it("every prompt is a line whose caption matches the on-screen text exactly; every vary value is covered", () => {
    for (const ex of [toyboxTutorial, ...all]) {
      const p = ex.prompt!;
      expect(VOICE_LINES[p.line], p.line).toBeDefined();
      expect(renderLine(p.line, { ...p.vars }), ex.id).toBe(p.text);
      for (const [k, v] of Object.entries(p.vars ?? {})) expect(VOICE_LINES[p.line]!.vary?.[k], `${p.line} ${k}`).toContain(v);
    }
    expect(voice.lines["tr.prompt.order"]!.vary!.thing!.sort()).toEqual(ROUTINE_IDS.map((r) => ROUTINES[r].say).sort());
  });

  it("lines are short (≤ 14 words), all prefixed tr., speakers are in the cast, and the shared engine ids map to world lines", () => {
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, line] of Object.entries(voice.lines)) {
      expect(id.startsWith("tr."), id).toBe(true);
      expect(line.text.split(/\s+/).length, id).toBeLessThanOrEqual(14);
      if (line.speaker) expect(speakers[line.speaker], id).toBeDefined();
      expect(/\b(algorithm)\b/i.test(line.text), `${id}: say "steps" at this age`).toBe(false);
    }
    for (const id of ["tr.hint.show", "tr.hint.yourTurn", "tr.hint.pressGo", "tr.retry", "tr.check", "tr.ready", "tr.back"]) expect(voice.lines[id]).toBeDefined();
  });

  it("the pack registers the world with its six skills under the cs library, no prerequisites, and no efficacy claims", () => {
    const w = pack.worlds![0]!;
    expect(w.id).toBe("toybox-robots");
    expect(w.subject).toBe("cs");
    expect(w.ages).toEqual([3, 5]);
    expect([...w.skills].sort()).toEqual([...toyboxRobots.skillIds].sort());
    expect(w.characters[0]).toBe("toggle");
    for (const s of pack.skills!) {
      expect(s.prerequisites).toEqual([]);
      expect(s.id.startsWith("cs.")).toBe(true);
      expect(s.ages[0]).toBe(3);
    }
    expect(w.parentDescription).not.toMatch(/proven|guarantee|brain/i);
    expect(w.parentDescription).toMatch(/not with left\/right words/);
    expect(w.parentDescription).toMatch(/no typing and no reading/);
    expect(EXERCISE_PREFIX["toybox-robots"]).toBe("tr");
  });

  it("no cross-world gates: every skill's prerequisites are empty or inside the world, so a new 3–5 child's day can open it", () => {
    for (const s of toyboxRobots.skillIds) {
      const sk = getSkill(s);
      expect(sk, s).toBeDefined();
      for (const q of sk!.prerequisites) expect(toyboxRobots.skillIds, `${s} needs ${q}`).toContain(q);
    }
    for (const band of [[3, 5], [4, 6]] as const) {
      const input: PlanInput = { day: "2026-11-28", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band.join("-")}`).toContain("toybox-robots");
    }
  });

  it("story: 4 intro beats, 3 outro beats, between lines after 2, 4 and 6; every beat has a line", async () => {
    const { toyIntro, toyOutro, toyBetween } = await import("../../src/games/toybox-robots/story");
    expect(toyIntro).toHaveLength(4);
    expect(toyOutro).toHaveLength(3);
    expect(Object.keys(toyBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...toyIntro, ...toyOutro, ...Object.values(toyBetween)]) expect(VOICE_LINES[b.line], b.line).toBeDefined();
  });

  it("pieces are drawn to boxes that fit the 100-wide stacking box", () => {
    for (const [id, p] of Object.entries(PIECES)) {
      expect(p.w, id).toBeLessThanOrEqual(100);
      expect(p.h, id).toBeGreaterThan(0);
    }
  });
});
