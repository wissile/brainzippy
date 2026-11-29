import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  DELTA, OPPOSITE, PARTY_RUG, PIECES, cellAt, cellIndex, danceOf, goalOf, hopProgramOf, hopRugOf, inRug, modeOf, partyFormOf, partyOf, pieceOf, runProgram,
  setupOf, unitOf, type Cell, type Dir, type Move, type Piece, type Shape,
} from "./generator";

/**
 * What Puff (the helper) and Toggle say, per inner game, and the diagnosis of typical wrong answers. Pure: no React,
 * no audio. Every hint line belongs to one inner game and fits what is on the board at that moment: the robot has
 * just acted the wrong answer out (a silly stack, a wrong move, a hop the wrong way), so hints talk about what the
 * child can see, and never name a control that is switched off at that moment.
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a strategy after the first miss, chosen from the wrong answer (named misconceptions below)
 *  - praiseFor:  process praise for what the child actually did
 */

// ---------------------------------------------------------------- what the robot does with an answer (pure)

/** The pieces a sequence answer stands for (ids → pieces), in the submitted order. */
export function piecesOf(ex: Exercise, value: AnswerValue | null): Piece[] {
  const a = ex.answer;
  if (a.kind !== "sequence" || !Array.isArray(value)) return [];
  return (value as string[]).map((id) => pieceOf(a.pieces.find((p) => p.id === id)?.art));
}
/** Arrow cards of a sequence answer (Party Run), in the submitted order. */
export function dirsOf(ex: Exercise, value: AnswerValue | null): Dir[] {
  const a = ex.answer;
  if (a.kind !== "sequence" || !Array.isArray(value)) return [];
  return (value as string[]).map((id) => (a.pieces.find((p) => p.id === id)?.text ?? "r") as Dir);
}
/** Moves of a sequence answer (Robot Dance, two gaps), in the submitted order. */
export function movesOf(ex: Exercise, value: AnswerValue | null): Move[] {
  const a = ex.answer;
  if (a.kind !== "sequence" || !Array.isArray(value)) return [];
  return (value as string[]).map((id) => (a.pieces.find((p) => p.id === id)?.text ?? "clap") as Move);
}

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Getting Ready, first card: the top piece ("start at the top") or a middle one. */
export type FirstMiss = "top" | "middle";
export function diagnoseFirst(ex: Exercise, picked: string): FirstMiss {
  const a = ex.answer;
  const goal = goalOf(ex);
  const p = a.kind === "choice" ? pieceOf(a.options.find((o) => o.id === picked)?.art) : goal[0]!;
  return p === goal.at(-1) ? "top" : "middle";
}

/**
 * Getting Ready, order:
 *  decoy  — a card that is not in the picture was used (2-card items deal one decoy)
 *  upside — exactly the finished stack upside down (top first): building from the top
 *  start  — the first card is not the bottom piece
 *  next   — the bottom piece first, then something out of place ("any order works")
 */
export type OrderMiss = "decoy" | "upside" | "start" | "next";
export function diagnoseOrder(ex: Exercise, value: AnswerValue | null): OrderMiss {
  const goal = goalOf(ex);
  const got = piecesOf(ex, value);
  if (got.some((p) => !goal.includes(p))) return "decoy";
  if (got.join() === [...goal].reverse().join()) return "upside";
  return got[0] === goal[0] ? "next" : "start";
}

/**
 * Robot Hop, the square picked:
 *  short  — where the robot is one card early (a card skipped, or the start counted as a hop)
 *  allway — the far end of the rug in the last card's direction ("one arrow moves all the way")
 *  way    — where the robot would stop if every arrow pointed the other way
 *  other  — anything else: follow the cards one at a time
 */
export type HopMiss = "short" | "allway" | "way" | "other";
export function diagnoseHop(ex: Exercise, picked: string): HopMiss {
  const rug = hopRugOf(ex);
  const start = cellAt(rug, ex.params?.start ?? 0);
  const prog = hopProgramOf(ex);
  const at = Number(picked.replace(/^t/, ""));
  const run = runProgram(rug, start, prog);
  if (prog.length >= 2 && cellIndex(rug, run.path[prog.length - 1]!) === at) return "short";
  const last = prog.at(-1)!;
  let edge: Cell = run.end;
  for (let guard = 0; guard < 10; guard++) {
    const next: Cell = [edge[0] + DELTA[last][0], edge[1] + DELTA[last][1]];
    if (!inRug(rug, next)) break;
    edge = next;
  }
  if (cellIndex(rug, edge) !== cellIndex(rug, run.end) && cellIndex(rug, edge) === at) return "allway";
  const back = runProgram(rug, start, prog.map((d) => OPPOSITE[d]));
  if (!back.bump && cellIndex(rug, back.end) === at) return "way";
  return "other";
}

/**
 * Robot Dance, next move:
 *  copyLast — the last move again ("copy the last one")
 *  stranger — a move this dance never uses
 *  skip     — one of the dance's moves, but not the next one
 */
export type DanceMiss = "copyLast" | "stranger" | "skip";
export function diagnoseDance(ex: Exercise, picked: string): DanceMiss {
  const shown = danceOf(ex);
  if (picked === shown.at(-1)) return "copyLast";
  return shown.includes(picked as Move) ? "skip" : "stranger";
}
/**
 * Robot Dance, two gaps:
 *  copyLast — the first gap repeats the last move
 *  swap     — the right two moves, the wrong way round
 *  first    — the first gap is wrong (anything else)
 *  second   — the first gap is right, the second is not
 */
export type Dance2Miss = "copyLast" | "swap" | "first" | "second";
export function diagnoseDance2(ex: Exercise, value: AnswerValue | null): Dance2Miss {
  const a = ex.answer;
  const shown = danceOf(ex);
  const want = a.kind === "sequence" ? movesOf(ex, a.order) : [];
  const got = movesOf(ex, value);
  if (got[0] === want[0]) return "second";
  if (got[0] === shown.at(-1)) return "copyLast";
  if (got.length === 2 && want[0] !== want[1] && got[0] === want[1] && got[1] === want[0]) return "swap";
  return "first";
}

/** Remote: the button pressed by mistake decides the hint (the robot just did that button's move). */
export function remoteDid(ex: Exercise, picked: string): Move {
  return setupOf(ex).map[(picked as Shape) in setupOf(ex).map ? (picked as Shape) : "star"];
}
/** "What will it do?": which button the wrongly picked move belongs to. */
export function predictOwner(ex: Exercise, picked: string): Shape {
  const s = setupOf(ex);
  return (Object.keys(s.map) as Shape[]).find((sh) => s.map[sh] === picked) ?? "star";
}
export const pressedOf = (ex: Pick<Exercise, "params">): Shape => (["star", "heart", "circle"] as Shape[])[ex.params?.press ?? 0] ?? "star";
export const askedOf = (ex: Pick<Exercise, "params">): Move => (["spin", "wave", "jump", "clap", "beep"] as Move[])[ex.params?.ask ?? 0] ?? "spin";

/**
 * Silly Step, one silly card: every wrong pick is a card that IS in the picture (the misconception is not comparing
 * the cards with the picture), so there is one hint for all of them.
 */
export type SillyMiss = "inPicture";
export function diagnoseSilly(_ex: Exercise, _picked: string): SillyMiss {
  return "inPicture";
}
/** Silly Step, swapped cards: a card before the swap (that part works), or after it (look earlier). */
export type SwapMiss = "before" | "after";
export function diagnoseSwap(ex: Exercise, picked: string): SwapMiss {
  const at = ex.params?.at ?? 0;
  const i = Number(picked.replace(/^c/, "")) - 1;
  return i < at ? "before" : "after";
}

/**
 * Party Run, the program the robot just ran:
 *  block — it bumped into a toy block (the robot sits down; nothing breaks)
 *  edge  — it reached the edge of the rug
 *  short — it stopped on the way to Bobbo (too few cards)
 *  far   — it went through Bobbo's square and on (too many cards)
 *  way   — anything else: it went another way
 */
export type PartyMiss = "block" | "edge" | "short" | "far" | "way";
export function diagnoseParty(ex: Exercise, value: AnswerValue | null): PartyMiss {
  const plan = partyOf(ex);
  const start = cellAt(PARTY_RUG, plan.start);
  const dirs = typeof value === "string" ? [value as Dir] : dirsOf(ex, value);
  const run = runProgram(PARTY_RUG, start, dirs, plan.blocks);
  if (run.bump) return run.bump.kind;
  const visited = run.path.map((c) => cellIndex(PARTY_RUG, c));
  const right = runProgram(PARTY_RUG, start, plan.program, plan.blocks).path.map((c) => cellIndex(PARTY_RUG, c));
  const endAt = cellIndex(PARTY_RUG, run.end);
  if (dirs.length < plan.program.length && right.includes(endAt) && endAt !== plan.start) return "short";
  if (dirs.length > plan.program.length && visited.includes(plan.goal)) return "far";
  return "way";
}

/** Two gaps: "say it from the start" is right for every unit (AB, AAB, ABB, ABC), unlike "what came after the last move". */
export const DANCE2_HINT: Record<Dance2Miss, string> = {
  copyLast: "tr.hint.dance2.notAgain",
  swap: "tr.hint.dance2.swap",
  first: "tr.hint.dance2.restart",
  second: "tr.hint.dance2.second",
};

// ---------------------------------------------------------------- the robot's act-out (timing shared with the boards)

/** Step lengths of the robot's act-outs (boards animate with these; the skin waits for them before the hint). */
export const ACT = { build: 300, dance: 260, hop: 380, settle: 350 } as const;
/** How many moves a dance act-out replays: the last whole repeat, then the move(s) the child picked. */
export const danceReplay = (ex: Exercise): number => ({ AB: 2, AAB: 3, ABB: 3, ABC: 3 })[unitOf(ex)];
/**
 * How long the robot acts a wrong answer out, so Puff's hint waits until the child has seen it (skin.missDelay).
 * Prediction items (Robot Hop, "what will it do?") and Silly Step do not act a miss out.
 */
export function actOutMs(s: ExerciseState): number {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "order":
      return piecesOf(ex, v).length * ACT.build + ACT.settle;
    case "first":
      return ACT.settle;
    case "dance":
      return (danceReplay(ex) + 1) * ACT.dance + ACT.settle;
    case "dance2":
      return (danceReplay(ex) + 2) * ACT.dance + ACT.settle;
    case "remote":
      return 700;
    case "party":
      return (partyFormOf(ex) === 1 ? 1 : dirsOf(ex, v).length) * ACT.hop + ACT.settle;
    default:
      return 0;
  }
}

// ---------------------------------------------------------------- helper lines

/**
 * Which kind of item an exercise is: Puff explains each kind the first time it appears in a round (GameRunner
 * `helper.explainKey`). New forms inside a game count as their own kind: mixed arrows and the 2-row rug (Robot Hop),
 * and each Party Run form.
 */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "hop") return `hop-${hopForm(ex)}`;
  if (m === "party") return `party-${Math.min(3, partyFormOf(ex))}`;
  return m;
}
export type HopForm = "line" | "mix" | "grid";
export function hopForm(ex: Exercise): HopForm {
  if (hopRugOf(ex).rows > 1) return "grid";
  return new Set(hopProgramOf(ex)).size > 1 ? "mix" : "line";
}

export function explainFor(ex: Exercise): string {
  switch (modeOf(ex)) {
    case "first":
      return "tr.help.first";
    case "order":
      return "tr.help.order";
    case "hop":
      return { line: "tr.help.hop", mix: "tr.help.hopMix", grid: "tr.help.hopGrid" }[hopForm(ex)];
    case "dance":
      return "tr.help.dance";
    case "dance2":
      return "tr.help.dance2";
    case "remote":
      return "tr.help.remote";
    case "predict":
      return "tr.help.predict";
    case "silly":
      return "tr.help.silly";
    case "swap":
      return "tr.help.swap";
    case "party":
      return ["tr.help.party1", "tr.help.party1", "tr.help.party2", "tr.help.party3", "tr.help.party3"][partyFormOf(ex)]!;
  }
}

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  const pick = typeof v === "string" ? v : "";
  switch (modeOf(ex)) {
    case "first":
      return `tr.hint.first.${diagnoseFirst(ex, pick)}`;
    case "order":
      return `tr.hint.order.${diagnoseOrder(ex, v)}`;
    case "hop":
      return `tr.hint.hop.${diagnoseHop(ex, pick)}`;
    case "dance":
      return `tr.hint.dance.${diagnoseDance(ex, pick)}`;
    case "dance2":
      return DANCE2_HINT[diagnoseDance2(ex, v)];
    case "remote":
      return `tr.hint.remote.${remoteDid(ex, pick)}`;
    case "predict":
      return `tr.hint.predict.${pressedOf(ex)}.${predictOwner(ex, pick)}`;
    case "silly":
      return `tr.hint.silly.${diagnoseSilly(ex, pick)}`;
    case "swap":
      return `tr.hint.swap.${diagnoseSwap(ex, pick)}`;
    case "party":
      return partyFormOf(ex) === 1 ? "tr.hint.party1.way" : `tr.hint.party.${diagnoseParty(ex, v)}`;
  }
}

/** Process praise for what the child did; after a worked model it praises watching and finishing (what they did). */
export function praiseFor(ex: Exercise, st?: ExerciseState): string[] {
  if (st && st.hintStage >= 2) return ["tr.praise.model"];
  switch (modeOf(ex)) {
    case "first":
      return ["tr.praise.first"];
    case "order":
      return ["tr.praise.order.1", "tr.praise.order.2"];
    case "hop":
      return ["tr.praise.hop.1", "tr.praise.hop.2"];
    case "dance":
      return ["tr.praise.dance"];
    case "dance2":
      return ["tr.praise.dance2"];
    case "remote":
      return ["tr.praise.remote"];
    case "predict":
      return ["tr.praise.predict"];
    case "silly":
      return ["tr.praise.silly"];
    case "swap":
      return ["tr.praise.swap"];
    case "party":
      return [partyFormOf(ex) === 1 ? "tr.praise.party1" : partyFormOf(ex) === 2 ? "tr.praise.party2" : "tr.praise.party3"];
  }
}

/** Idle help, per item kind: what to press (icon-only tools are named here). Undefined = the general line. */
export function idleFor(ex: Exercise): string | undefined {
  switch (modeOf(ex)) {
    case "order":
      return "tr.idle.order";
    case "hop":
      return "tr.idle.hop";
    case "dance2":
      return "tr.idle.dance2";
    case "remote":
    case "predict":
      return "tr.idle.chart";
    case "party":
      return partyFormOf(ex) === 1 ? undefined : "tr.idle.party";
    default:
      return undefined;
  }
}

/** Kinds answered with Go (the program is built first); every other kind answers with one tap. */
export const usesGo = (ex: Pick<Exercise, "params">): boolean => {
  const m = modeOf(ex);
  return m === "order" || m === "dance2" || (m === "party" && partyFormOf(ex) > 1);
};

/** The model's spoken cue: "press Go" for the build kinds, "press the glowing one" for one-tap kinds. */
export function hintVoiceFor(ex: Exercise, id: string): string | undefined {
  if (id === "hint.modelTap") return usesGo(ex) ? "tr.hint.pressGo" : "tr.hint.yourTurn";
  return undefined;
}

/** Steps of the worked example on the board: cards placed one by one (order, dance, party), or the robot's hops. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "order":
    case "dance2":
      return a.kind === "sequence" ? a.order.length : 0;
    case "party":
      return a.kind === "sequence" ? a.order.length : 0;
    case "hop":
      return hopProgramOf(ex).length;
    default:
      return 0;
  }
}

/** Short names for screen-reader text. */
export const pieceName = (p: Piece) => PIECES[p].name;
