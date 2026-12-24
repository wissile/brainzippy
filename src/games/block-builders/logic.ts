import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  JOB_TABLE, PROBLEM_TABLE, classifyTower, towerTest, fixOf, cardOf, isBigArt, isRoller, jobOf, materialOf, modeOf, optionArt, pieceOf, rollQ, rowOfId,
  thingOf, towerOf, trainRowsOf, wheelOf,
  type Fix, type Material, type Piece, type Problem, type Row, type Thing, type TowerKind,
} from "./generator";

/**
 * What Gloop (the helper) and Brix say, per inner game, and the diagnosis of typical wrong answers. Pure: no React, no
 * audio. Every hint line belongs to one inner game and fits what is on the board at that moment: it is about the
 * option the child chose and never describes a wrong option that is still there (hint lines carry no variables: the
 * runner passes only numbers to helper lines).
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a clue after the first miss, chosen from the wrong answer (named misconceptions in the world doc)
 *  - praiseFor:  process praise for what the child actually did (a modelled-answer line after the worked model)
 */
const asList = (v: AnswerValue | null): string[] => (Array.isArray(v) ? (v as string[]) : []);
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Why the tower picked (pick, train tower or cargo) falls: big on top, a round bottom, or a thin bottom under a tall stack. */
export function towerMiss(art: string | undefined): Exclude<TowerKind, "stays"> {
  const k = classifyTower(towerOf(art));
  return k === "bigtop" || k === "narrow" || k === "round" ? k : "bigtop";
}
/** Bottom / steady: the bottom chosen is round (ball, lying can) or thin (the small block). */
export function bottomMiss(ex: Exercise, value: AnswerValue | null): "round" | "narrow" {
  const p = typeof value === "string" ? pieceOf(optionArt(ex, value)) : "S";
  return p === "B" || p === "CL" ? "round" : "narrow";
}
/** Stack: the bottom block is wrong ("start with the biggest"), or the bottom is right and a later one is out of order. */
export function stackMiss(ex: Exercise, value: AnswerValue | null): "order" | "next" {
  const a = ex.answer;
  if (a.kind !== "sequence") return "order";
  const got = asList(value);
  return got[0] === a.order[0] ? "next" : "order";
}
/** Roll or Stack (rolls, stacks, slide): the thing chosen. */
export function pickedThing(ex: Exercise, value: AnswerValue | null): Thing {
  return typeof value === "string" ? thingOf(optionArt(ex, value)) : "cube";
}
/**
 * Sort: the first thing in the wrong bin. A can in the wrong bin is "a thing always does the same" (lying it rolls,
 * standing it stacks); otherwise a flat thing with the rollers, or a round thing with the stackers.
 */
export function sortMiss(ex: Exercise, value: AnswerValue | null): "can" | "flat" | "round" {
  const a = ex.answer;
  if (a.kind !== "match") return "flat";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  const t = thingOf(wrong.art);
  if (t === "canLying" || t === "canStanding") return "can";
  return isRoller(t) ? "round" : "flat";
}
/** Right Stuff · job: the material chosen (and whether it was the big pillow of level 7). */
export function jobMiss(ex: Exercise, value: AnswerValue | null): { m: Material; big: boolean } {
  const art = typeof value === "string" ? optionArt(ex, value) : undefined;
  return { m: materialOf(art), big: isBigArt(art) };
}
/**
 * Right Stuff · every (like a tap-every-one form, the line fits what is left after the miss: right picks stay chosen,
 * the wrong one is greyed out):
 *  ready — both right ones chosen, plus a wrong one: that one is out now, so press the green button
 *  wrong — a material that doesn't do the job (its own line)
 *  more  — only right ones, but not both
 */
export function everyMiss(ex: Exercise, value: AnswerValue | null): { kind: "ready" } | { kind: "more" } | { kind: "wrong"; m: Material } {
  const a = ex.answer;
  if (a.kind !== "set") return { kind: "more" };
  const picked = asList(value);
  const wrong = a.options.find((o) => picked.includes(o.id) && !a.correct.includes(o.id));
  if (!wrong) return { kind: "more" };
  if (a.correct.every((c) => picked.includes(c))) return { kind: "ready" };
  return { kind: "wrong", m: materialOf(wrong.art) };
}
/** Fix-It: a problem card that isn't the scene's, or a build for another problem. In `both`, step 1 or step 2. */
export function fixItMiss(ex: Exercise, value: AnswerValue | null): { step: "card"; card: Problem } | { step: "fix"; fix: Fix } {
  const m = modeOf(ex);
  if (m === "problem") return { step: "card", card: cardOf(typeof value === "string" ? optionArt(ex, value) : undefined) };
  if (m === "fix") return { step: "fix", fix: fixOf(typeof value === "string" ? optionArt(ex, value) : undefined) };
  const got = asList(value);
  const a = ex.answer;
  if (a.kind === "sequence" && got[0] !== a.order[0]) return { step: "card", card: cardOf(optionArt(ex, got[0] ?? "")) };
  return { step: "fix", fix: fixOf(optionArt(ex, got[1] ?? "")) };
}
/** Train Day: the first row (in order) with a wrong part, and what that part was. */
export function trainMiss(ex: Exercise, value: AnswerValue | null): { row: Row; part: string } {
  const a = ex.answer;
  const picked = a.kind === "choice" ? (typeof value === "string" ? [value] : []) : asList(value);
  const right = a.kind === "choice" ? [a.correct] : a.kind === "set" ? a.correct : [];
  for (const row of trainRowsOf(ex)) {
    const id = picked.find((p) => rowOfId(p) === row);
    if (!id || right.includes(id)) continue;
    const art = optionArt(ex, id);
    if (row === "wheels") return { row, part: wheelOf(art) };
    if (row === "roof") return { row, part: materialOf(art) };
    return { row, part: towerMiss(art) };
  }
  return { row: trainRowsOf(ex)[0] ?? "wheels", part: "square" };
}

// ---------------------------------------------------------------- helper lines

/** Which kind of item an exercise is (Gloop explains each kind the first time it appears in a round). "Which one can you stack?" is its own kind. */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "rolls") return rollQ(ex) === "stacks" ? "stacks" : "rolls";
  if (m === "train") return trainRowsOf(ex)[0] === "tower" ? "train-tower" : "train";
  return m;
}
const EXPLAIN: Record<string, string> = {
  pick: "bl.help.tower", bottom: "bl.help.bottom", stack: "bl.help.stack", steady: "bl.help.steady",
  rolls: "bl.help.roll", stacks: "bl.help.stacks", slide: "bl.help.slide", sort: "bl.help.sort",
  job: "bl.help.stuff", every: "bl.help.every", problem: "bl.help.fix", fix: "bl.help.fixit", both: "bl.help.both",
  "train-tower": "bl.help.train.tower", train: "bl.help.train",
};
export const explainFor = (ex: Exercise): string => EXPLAIN[innerGameKey(ex)] ?? "bl.help.test";

const SOAK: readonly Material[] = ["paper", "towel", "cardboard"];
export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "pick":
      // level 6+: the tower that stays stands on the long plank (even with a big block on it); its own lines say so
      return `bl.hint.${(ex.params?.n ?? 3) === 4 ? "plank." : ""}${towerMiss(typeof v === "string" ? optionArt(ex, v) : undefined)}`;
    case "bottom":
    case "steady":
      return `bl.hint.bottom.${bottomMiss(ex, v)}`;
    case "stack":
      return stackMiss(ex, v) === "next" ? "bl.hint.order.next" : "bl.hint.order";
    case "rolls":
      return rollQ(ex) === "stacks" ? "bl.hint.roundstack" : "bl.hint.flat";
    case "slide":
      return "bl.hint.slide";
    case "sort":
      return `bl.hint.sort.${sortMiss(ex, v)}`;
    case "job": {
      const { m, big } = jobMiss(ex, v);
      return big ? "bl.hint.big" : materialLine(jobOf(ex), m);
    }
    case "every": {
      const m = everyMiss(ex, v);
      if (m.kind === "ready") return "bl.hint.every.ready";
      if (m.kind === "more") return `bl.hint.every.more.${jobOf(ex)}`;
      return materialLine(jobOf(ex), m.m);
    }
    case "problem":
    case "fix":
    case "both": {
      const m = fixItMiss(ex, v);
      return m.step === "card" ? `bl.hint.card.${m.card}` : `bl.hint.fix.${m.fix}`;
    }
    case "train": {
      const m = trainMiss(ex, v);
      return `bl.hint.train.${m.row}.${m.part}`;
    }
  }
}
/** The line for a material that doesn't do a job (one per job × material, e.g. paper soaks on a roof, flops as a wall). */
export function materialLine(job: keyof typeof JOB_TABLE, m: Material): string {
  switch (job) {
    case "roof":
      return `bl.hint.soak.${SOAK.includes(m) ? m : "paper"}`;
    case "wall":
      return `bl.hint.soft.${m === "pillow" || m === "pudding" ? m : "paper"}`;
    case "cushion":
      return "bl.hint.hard";
    case "rope":
      return m === "stick" ? "bl.hint.stiff" : m === "noodle" ? "bl.hint.snap" : "bl.hint.tear";
    case "plank":
      return `bl.hint.floppy.${m === "cloth" || m === "noodle" ? m : "paper"}`;
  }
}

/**
 * Praise only for what the child really did: after the worked model (second miss) the child followed it, so the line
 * says so; otherwise one line per kind, naming the step every child took for that kind (the right bottom piece, the
 * job's property, the train rows built).
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["bl.praise.model"];
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "pick": {
      if ((ex.params?.n ?? 3) === 4) return ["bl.praise.pick.plank"];
      // named from the bottom of the tower that stays (every one is big at the bottom and small on top)
      const bottom = a.kind === "choice" ? towerOf(optionArt(ex, a.correct))[0]! : "L";
      return [`bl.praise.pick.${bottom === "W" || bottom === "M" || bottom === "F" ? bottom : "L"}`];
    }
    case "bottom": {
      const right = a.kind === "choice" ? pieceOf(optionArt(ex, a.correct)) : "L";
      return [right === "P" ? "bl.praise.bottom.plank" : right === "W" ? "bl.praise.bottom.long" : "bl.praise.bottom.big"];
    }
    case "stack":
      return ["bl.praise.stack"];
    case "steady":
      return ["bl.praise.steady"];
    case "rolls":
      return [rollQ(ex) === "stacks" ? "bl.praise.flat" : "bl.praise.round"];
    case "slide":
      return ["bl.praise.slide"];
    case "sort":
      return [(ex.params?.n ?? 4) === 5 ? "bl.praise.sort.can" : "bl.praise.sort"];
    case "job":
    case "every":
      return [`bl.praise.job.${jobOf(ex)}`];
    case "problem":
      return [`bl.praise.problem.${ex.objectKind}`];
    case "fix":
    case "both":
      return [`bl.praise.fix.${PROBLEM_TABLE[ex.objectKind as Problem]?.fix ?? "steps"}`];
    case "train": {
      const rows = trainRowsOf(ex);
      return [`bl.praise.train.${rows.includes("cargo") ? "cargo" : rows.includes("roof") ? "roof" : rows[0] === "tower" ? "tower" : "wheels"}`];
    }
  }
}

/** Idle help, per item kind: what to press. */
export function idleFor(ex: Exercise): string | undefined {
  switch (modeOf(ex)) {
    case "stack":
      return "bl.idle.stack";
    case "sort":
      return "bl.idle.sort";
    case "every":
      return "bl.idle.every";
    case "both":
      return "bl.idle";
    case "train":
      return trainRowsOf(ex).length > 1 ? "bl.idle.train" : "bl.idle";
    default:
      return "bl.idle";
  }
}

/** Ready-answer kinds (built up first, then the green button) vs one direct pick. */
export const usesReady = (ex: Pick<Exercise, "params" | "answer">): boolean => {
  const m = modeOf(ex);
  return m === "stack" || m === "sort" || m === "every" || (m === "train" && ex.answer.kind === "set");
};

/** Steps of the worked example on the board: blocks stacked one by one, things carried one by one, right ones lit one by one. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  if (a.kind === "match") return a.items.length;
  if (a.kind === "set") return a.correct.length;
  if (a.kind === "sequence") return a.order.length;
  return 0;
}
/** The worked examples here are pictures, not numbers: the runner says no count-along numbers. */
export const alongSayFor = (_ex: Exercise, _i: number): number | null => null;

/** The problem a Fix-It item is about, and its fix (for boards and tests). */
export const fixFor = (p: Problem): Fix => PROBLEM_TABLE[p].fix;

// ---------------------------------------------------------------- what a test shows (boards draw it; unit-tested against the answer key)

export type TestAnim =
  | "stays" | "falls" | "rolls" | "sits" | "stacks" | "rollsoff" | "slides" | "works" | "soaks" | "squish" | "flops" | "hard"
  | "stiff" | "snaps" | "tears" | "fixed" | "nope" | "yes" | "bump" | "dry";
export interface TestResult { ok: boolean; word: string; anim: TestAnim }
const R = (ok: boolean, word: string, anim: TestAnim): TestResult => ({ ok, word, anim });
/** What happens when a material is tried for a job (the scene shows it; ok exactly when the job table says it works). */
export function materialResult(job: keyof typeof JOB_TABLE, m: Material): TestResult {
  if (JOB_TABLE[job].works.includes(m)) return R(true, "Works!", "works");
  switch (job) {
    case "roof":
      return R(false, m === "cardboard" ? "Soggy!" : "Soaks!", "soaks");
    case "wall":
      return m === "paper" ? R(false, "Flops!", "flops") : R(false, "Squishes!", "squish");
    case "cushion":
      return R(false, "Too hard!", "hard");
    case "rope":
      return m === "stick" ? R(false, "Can't bend!", "stiff") : m === "noodle" ? R(false, "Breaks!", "snaps") : R(false, "Tears!", "tears");
    case "plank":
      return R(false, "Flops!", "flops");
  }
}
/**
 * The test of one option, by the same rules that built the item: the Wobble Board solver for towers and bottoms, the
 * shape table for rollers and stackers, the job table for materials, the problem table for cards and builds.
 */
export function testResult(ex: Exercise, id: string): TestResult {
  const art = optionArt(ex, id);
  switch (modeOf(ex)) {
    case "pick":
      return towerResult(towerOf(art));
    case "bottom":
    case "steady":
      return towerResult([pieceOf(art), ...towerOf(ex.objectKind)]);
    case "rolls": {
      const t = thingOf(art);
      if (rollQ(ex) === "rolls") return isRoller(t) ? R(true, "Rolls!", "rolls") : R(false, "Stays put", "sits");
      return isRoller(t) ? R(false, "Rolls off!", "rollsoff") : R(true, "Stacks!", "stacks");
    }
    case "slide":
      return isRoller(thingOf(art)) ? R(false, "Rolls!", "rolls") : R(true, "Slides!", "slides");
    case "job":
      return materialResult(jobOf(ex), materialOf(art));
    case "problem":
      return cardOf(art) === problemOfEx(ex) ? R(true, "Yes!", "yes") : R(false, "Not this one", "nope");
    case "fix":
      return fixOf(art) === PROBLEM_TABLE[problemOfEx(ex)].fix ? R(true, "Fixed!", "fixed") : R(false, "Not this one", "nope");
    case "train":
      return trainPartResult(ex, id);
    default:
      return R(true, "", "yes");
  }
}
const problemOfEx = (ex: Exercise): Problem => {
  const p = ex.objectKind as Problem;
  return p in PROBLEM_TABLE ? p : "high";
};
export function towerResult(t: readonly Piece[]): TestResult {
  return towerTest(t).stays ? R(true, "Stays up!", "stays") : R(false, "Falls!", "falls");
}
/** A train part on the lap: round wheels roll (square ones bump), a waterproof roof stays dry, a steady load rides. */
export function trainPartResult(ex: Exercise, id: string): TestResult {
  const art = optionArt(ex, id);
  const row = rowOfId(id);
  if (row === "wheels") {
    const w = wheelOf(art);
    return w === "round" ? R(true, "Rolls!", "rolls") : R(false, "Bump, bump!", "bump");
  }
  if (row === "roof") {
    const r = materialResult("roof", materialOf(art));
    return r.ok ? R(true, "Dry!", "dry") : r;
  }
  return towerResult(towerOf(art));
}
