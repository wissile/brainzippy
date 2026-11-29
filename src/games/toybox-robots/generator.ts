import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Toggle's Toybox Robots — procedural exercises. PURE: same (level, rng, index) → same exercise.
 * Five inner games in Toggle's toybox, plus the Party Run finale. The robots do exactly what the picture cards say:
 * whatever the child answers, a robot acts it out (a silly stack, a wrong dance move, a hop the wrong way), so every
 * answer is tested in front of the child, and never with a crash or a scary failure.
 * Levels unlock the games one by one and add at most three new ideas each. Index 0–6 rotate through the level's item
 * kinds (the newest first); index 7 is the finale (`closer`). Rationale and level table: docs/worlds/toybox-robots.md.
 *
 *   Lv  new ideas                                    Getting Ready     Robot Hop            Robot Dance        Remote        Silly Step     Party Run (finale)
 *   0   tutorial; first card; order 2 (+ decoy)      first 3 · order 2 —                    —                  —             —              make Bobbo's cake (order 3)
 *   1   Robot Hop; 1-card finale                     first · order 2   strip 4, 1–2 cards   —                  —             —              1 card (4 arrows)
 *   2   Robot Dance (AB); order 3                    first · order 3   strip 4              next: AB           —             —              1 card
 *   3   Remote (which button?); mixed arrows; 2-card order 3          strip 5, mixed       AB                 which button  —              2 cards in a line
 *       finale
 *   4   "what will it do?"; AAB/ABB; order 4         order 3–4         strip 5, mixed       AB · AAB · ABB     + what does   —              2 cards in a line
 *   5   Silly Step; hop on the 2-row rug; a block    order 3–4         2-row rug, 2 cards   AB · AAB · ABB     both          silly card (3) 2 cards around a block
 *       in the finale
 *   6   two gaps; ABC; silly card in 4               order 3–4         2-row rug            + ABC · 2 gaps     both          silly card (4) 2 cards around a block
 *   7   swapped cards; 3 hop cards; 3-card finale    order 3–4         2-row rug, 3 cards   all                both          + swapped      3 cards around blocks
 *
 * Nothing is timed. Directions are arrows and pictures only: no left/right words are spoken or shown.
 */
export const TR_AGES = [3, 5] as const;
export const SKILL = {
  order: "cs.seq.order",
  follow: "cs.seq.follow",
  pattern: "math.pattern.repeat",
  cause: "cs.io.cause",
  debug: "cs.debug.spot",
  build: "cs.seq.build",
} as const;

export type Mode = "first" | "order" | "hop" | "dance" | "dance2" | "remote" | "predict" | "silly" | "swap" | "party";
export const MODES: readonly Mode[] = ["first", "order", "hop", "dance", "dance2", "remote", "predict", "silly", "swap", "party"];
export type InnerGame = "getting-ready" | "robot-hop" | "robot-dance" | "remote-control" | "silly-step" | "party-run";
export const GAME_OF: Record<Mode, InnerGame> = {
  first: "getting-ready",
  order: "getting-ready",
  hop: "robot-hop",
  dance: "robot-dance",
  dance2: "robot-dance",
  remote: "remote-control",
  predict: "remote-control",
  silly: "silly-step",
  swap: "silly-step",
  party: "party-run",
};

// ---------------------------------------------------------------- Getting Ready: the party things the robots build

/**
 * Every routine is a STACK the robot builds from the bottom up, and the item always shows the finished picture, so the
 * order is fixed by what the child can see (the bottom layer goes first), never by a household convention.
 * `w`/`h` are the drawn size in a 100-wide stacking box (art.tsx draws each piece to exactly that box).
 */
export const PIECES = {
  cone: { name: "cone", w: 44, h: 54 },
  scoop: { name: "scoop of ice cream", w: 56, h: 36 },
  cherry: { name: "cherry", w: 22, h: 28 },
  plate: { name: "plate", w: 96, h: 12 },
  bread: { name: "slice of bread", w: 78, h: 18 },
  cheese: { name: "slice of cheese", w: 84, h: 12 },
  big: { name: "big block", w: 72, h: 30 },
  mid: { name: "middle block", w: 56, h: 26 },
  small: { name: "small block", w: 40, h: 22 },
  star: { name: "star", w: 36, h: 34 },
  cake: { name: "cake", w: 70, h: 38 },
  icing: { name: "icing", w: 74, h: 14 },
  candle: { name: "candle", w: 14, h: 32 },
} as const satisfies Record<string, { name: string; w: number; h: number }>;
export type Piece = keyof typeof PIECES;
export const PIECE_IDS = Object.keys(PIECES) as Piece[];

export type Routine = "cone" | "sandwich" | "tower" | "cake";
export const ROUTINE_IDS: readonly Routine[] = ["cone", "sandwich", "tower", "cake"];
/** `say` is the spoken name ({thing} in tr.prompt.order); `steps[n]` the n-step version, bottom first. */
export const ROUTINES: Record<Routine, { say: string; steps: Partial<Record<2 | 3 | 4, readonly Piece[]>> }> = {
  cone: { say: "ice cream", steps: { 2: ["cone", "scoop"], 3: ["cone", "scoop", "cherry"] } },
  sandwich: { say: "sandwich", steps: { 3: ["bread", "cheese", "bread"], 4: ["plate", "bread", "cheese", "bread"] } },
  tower: { say: "tower", steps: { 2: ["big", "small"], 3: ["big", "mid", "small"], 4: ["big", "mid", "small", "star"] } },
  cake: { say: "cake", steps: { 2: ["cake", "candle"], 3: ["plate", "cake", "candle"], 4: ["plate", "cake", "icing", "candle"] } },
};
export const routinesWith = (n: 2 | 3 | 4): Routine[] => ROUTINE_IDS.filter((r) => !!ROUTINES[r].steps[n]);
/** Pieces that clearly don't belong in a routine (Silly Step): never part of it, and silly on top of it. */
export const SILLY: Record<Routine, readonly Piece[]> = {
  cone: ["bread", "big", "cheese", "small"],
  sandwich: ["scoop", "star", "candle", "small"],
  tower: ["scoop", "bread", "cheese", "cone"],
  cake: ["big", "cone", "cheese", "bread"],
};

// ---------------------------------------------------------------- moves (dance and remote)

export type Move = "clap" | "spin" | "wave" | "jump" | "beep";
export const DANCE_MOVES: readonly Move[] = ["clap", "spin", "wave", "jump"];
export const REMOTE_MOVES: readonly Move[] = ["spin", "wave", "jump", "clap", "beep"];
export type Unit = "AB" | "AAB" | "ABB" | "ABC";
export type Shape = "star" | "heart" | "circle";
export const SHAPES: readonly Shape[] = ["star", "heart", "circle"];

// ---------------------------------------------------------------- rugs and arrows (Robot Hop, Party Run)

export type Dir = "u" | "d" | "l" | "r";
export const DIRS: readonly Dir[] = ["l", "u", "d", "r"];
export const DELTA: Record<Dir, [number, number]> = { u: [-1, 0], d: [1, 0], l: [0, -1], r: [0, 1] };
export const OPPOSITE: Record<Dir, Dir> = { u: "d", d: "u", l: "r", r: "l" };
export interface Rug { rows: number; cols: number }
export type Cell = [number, number];
export const cellIndex = (rug: Rug, [r, c]: Cell) => r * rug.cols + c;
export const cellAt = (rug: Rug, i: number): Cell => [Math.floor(i / rug.cols), i % rug.cols];
export const inRug = (rug: Rug, [r, c]: Cell) => r >= 0 && c >= 0 && r < rug.rows && c < rug.cols;
export interface Run {
  /** Every cell the robot stood on, start first (a bumped move adds nothing). */
  path: Cell[];
  end: Cell;
  /** Where the run stopped early: a step off the rug or into a toy block (the robot sits down, nothing breaks). */
  bump: null | { at: number; kind: "edge" | "block" };
}
/** Follow arrow cards exactly, one hop per card. Pure; the robot stops (and sits) at the first bump. */
export function runProgram(rug: Rug, start: Cell, dirs: readonly Dir[], blocks: readonly number[] = []): Run {
  const path: Cell[] = [start];
  let at = start;
  for (let i = 0; i < dirs.length; i++) {
    const [dr, dc] = DELTA[dirs[i]!];
    const next: Cell = [at[0] + dr, at[1] + dc];
    if (!inRug(rug, next)) return { path, end: at, bump: { at: i, kind: "edge" } };
    if (blocks.includes(cellIndex(rug, next))) return { path, end: at, bump: { at: i, kind: "block" } };
    at = next;
    path.push(at);
  }
  return { path, end: at, bump: null };
}

// ---------------------------------------------------------------- level table

interface Level {
  kinds: readonly Mode[];
  order: readonly (2 | 3 | 4)[];
  hop: { rug: "strip4" | "strip5" | "grid"; cards: readonly number[]; mixed: boolean };
  dance: readonly Unit[];
  silly: 3 | 4;
  /** Finale form: 0 = "make Bobbo's cake" (a Getting Ready closer, level 0: no arrows before Robot Hop), 1–4 = Party Run. */
  party: 0 | 1 | 2 | 3 | 4;
}
const STRIP4 = { rug: "strip4", cards: [1, 2], mixed: false } as const;
const STRIP5 = { rug: "strip5", cards: [2, 3], mixed: true } as const;
const GRID2 = { rug: "grid", cards: [2], mixed: true } as const;
export const TR_LEVELS: readonly Level[] = [
  { kinds: ["first", "order"], order: [2], hop: STRIP4, dance: ["AB"], silly: 3, party: 0 },
  { kinds: ["hop", "first", "order"], order: [2], hop: STRIP4, dance: ["AB"], silly: 3, party: 1 },
  { kinds: ["dance", "hop", "order", "first"], order: [3], hop: STRIP4, dance: ["AB"], silly: 3, party: 1 },
  { kinds: ["remote", "dance", "hop", "order"], order: [3], hop: STRIP5, dance: ["AB"], silly: 3, party: 2 },
  { kinds: ["predict", "remote", "order", "dance", "hop"], order: [3, 4], hop: STRIP5, dance: ["AB", "AAB", "ABB"], silly: 3, party: 2 },
  { kinds: ["silly", "hop", "predict", "order", "dance", "remote"], order: [3, 4], hop: GRID2, dance: ["AB", "AAB", "ABB"], silly: 3, party: 3 },
  { kinds: ["dance2", "silly", "remote", "hop", "order", "predict", "dance"], order: [3, 4], hop: GRID2, dance: ["AB", "AAB", "ABB", "ABC"], silly: 4, party: 3 },
  { kinds: ["swap", "hop", "dance2", "silly", "order", "predict", "remote"], order: [3, 4], hop: { rug: "grid", cards: [3], mixed: true }, dance: ["AB", "AAB", "ABB", "ABC"], silly: 4, party: 4 },
];
export const TR_MAX_LEVEL = TR_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Party Run finale. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(TR_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng) => ({ ages: TR_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999) });

// ---------------------------------------------------------------- art keys (data only; art.tsx draws them)

export const pieceArt = (p: Piece) => `piece~${p}`;
export const moveArt = (m: Move) => `move~${m}`;
export const shapeArt = (s: Shape) => `button~${s}`;
export const arrowArt = (d: Dir) => `arrow~${d}`;
export const pieceOf = (art: string | undefined): Piece => {
  const p = (art ?? "").split("~")[1] as Piece;
  return p in PIECES ? p : "cone";
};
export const moveOf = (art: string | undefined): Move => {
  const m = (art ?? "").split("~")[1] as Move;
  return REMOTE_MOVES.includes(m) ? m : "clap";
};
const dirName: Record<Dir, string> = { u: "up", d: "down", l: "left", r: "right" };
/** Screen-reader words for an arrow card (pictures carry the meaning on screen; nothing here is spoken by the voice). */
export const arrowWords = (d: Dir) => `arrow pointing ${dirName[d]}`;
const article = (s: string) => (/^[aeiou]/.test(s) ? "an" : "a");

/** A shuffle that never leaves the cards in their finished order (so there is always something to do). */
function mixed<T>(rng: Rng, items: readonly T[], same: (a: T, b: T) => boolean): T[] {
  for (let guard = 0; guard < 12; guard++) {
    const s = rng.shuffle([...items]);
    if (!s.every((x, i) => same(x, items[i]!))) return s;
  }
  return [...items.slice(1), items[0]!];
}

// ---------------------------------------------------------------- Getting Ready: first (which card comes first?)

export function firstExercise(level: number, rng: Rng, index: number, forced?: Routine, planned?: Routine): Gen {
  // sandwiches have two slices of bread (two right answers): the 3-card "first" question uses the other routines
  const routine = forced ?? planned ?? rng.pick(FIRST_ROUTINES);
  const steps = ROUTINES[routine].steps[3]!;
  const cards = rng.shuffle(steps.map((p) => p));
  const options: AnswerOption[] = cards.map((p, i) => ({ id: `c${i + 1}`, art: pieceArt(p), text: PIECES[p].name }));
  const correct = options[cards.indexOf(steps[0]!)]!.id;
  const b = base(rng);
  return {
    ...b,
    id: forced ? "tr-first-tutorial" : `tr-first-${routine}-l${level}n${index}`,
    skillId: SKILL.order,
    objective: "Look at a finished picture and find the step a robot must do first",
    answer: { kind: "choice", correct, options },
    objectKind: routine,
    params: { mode: MODES.indexOf("first"), r: ROUTINE_IDS.indexOf(routine), n: 3 },
    prompt: { line: "tr.prompt.first", text: "Look at the picture. Which card comes first?" },
    a11yDescription: `Toggle's robot will build the ${ROUTINES[routine].say} in the picture, from the bottom up. Three picture cards, mixed up: ${cards.map((p) => PIECES[p].name).join(", ")}. Choose the card the robot must do first.`,
  };
}

// ---------------------------------------------------------------- Getting Ready: order (put 2–4 cards in order)

export function orderExercise(level: number, rng: Rng, index: number, sizes: readonly (2 | 3 | 4)[], planned?: { routine: Routine; n: 2 | 3 | 4 }): Gen {
  const n = planned?.n ?? sizes[(index + rng.int(0, sizes.length - 1)) % sizes.length]!;
  const routine = planned?.routine ?? rng.pick(routinesWith(n));
  const steps = ROUTINES[routine].steps[n]!;
  // two cards: add a decoy that is not in the picture and deal all three at random, so the bottom card can be in any
  // place and a miss still leaves a real choice; 3–4 cards are dealt mixed (never already in order)
  const decoy = n === 2 ? rng.pick(SILLY[routine]) : null;
  const cards = decoy ? rng.shuffle([...steps, decoy]) : mixed(rng, steps, (a, b) => a === b);
  const pieces: AnswerOption[] = cards.map((p, i) => ({ id: `p${i + 1}`, art: pieceArt(p), text: p }));
  // two slices of bread are interchangeable (same text): each slot takes the first unused card of its kind
  const used = new Set<string>();
  const order = steps.map((s) => {
    const pc = pieces.find((p) => p.text === s && !used.has(p.id))!;
    used.add(pc.id);
    return pc.id;
  });
  const b = base(rng);
  return {
    ...b,
    id: `tr-order-${routine}-${n}-l${level}n${index}`,
    skillId: SKILL.order,
    objective: `Put ${n} picture steps in an order that builds the finished picture`,
    answer: { kind: "sequence", order, pieces },
    objectKind: routine,
    params: { mode: MODES.indexOf("order"), r: ROUTINE_IDS.indexOf(routine), n },
    prompt: { line: "tr.prompt.order", vars: { thing: ROUTINES[routine].say }, text: `Let's make the ${ROUTINES[routine].say}! Put the cards in order.` },
    a11yDescription: `The picture shows the finished ${ROUTINES[routine].say}. ${cards.length} picture cards, mixed up: ${cards.map((p) => PIECES[p].name).join(", ")}${decoy ? " (one of them is not in the picture)" : ""}. Put ${n} of them in the ${n} spaces, first to last, then press Go. The robot builds exactly what the cards say, from the bottom up.`,
  };
}

/** Level 0's finale: "make Bobbo's cake" — 3 cards in order (plate, cake, candle). A Getting Ready item, so level 0 stays one inner game. */
export function cakeExercise(level: number, rng: Rng, index: number): Gen {
  const ex = orderExercise(level, rng, index, [3], { routine: "cake", n: 3 });
  return {
    ...ex,
    id: `tr-cake-l${level}n${index}`,
    closer: true,
    prompt: { line: "tr.prompt.cake", text: "Party time! Put the cards in order for Bobbo's cake." },
  };
}

// ---------------------------------------------------------------- Robot Hop (where will the robot stop?)

export const HOP_RUGS: Record<Level["hop"]["rug"], Rug> = { strip4: { rows: 1, cols: 4 }, strip5: { rows: 1, cols: 5 }, grid: { rows: 2, cols: 4 } };
/**
 * A fair hop item: no bump, and the robot ends somewhere new (never back where it started). On a strip, 1–2 cards
 * point the same way; the mixed form (3 cards) turns back. On the 2-row rug every program has at least one hop up or
 * down and one along the rug.
 */
export const hopOk = (rug: Rug, start: Cell, dirs: readonly Dir[], mix: boolean): boolean => {
  const run = runProgram(rug, start, dirs);
  if (run.bump || cellIndex(rug, run.end) === cellIndex(rug, start)) return false;
  if (rug.rows === 1) {
    if (dirs.some((d) => d === "u" || d === "d")) return false;
    return mix && dirs.length >= 3 ? new Set(dirs).size > 1 : new Set(dirs).size === 1;
  }
  return dirs.some((d) => d === "u" || d === "d") && dirs.some((d) => d === "l" || d === "r");
};
export function hopExercise(level: number, rng: Rng, index: number, spec: Level["hop"]): Gen {
  const rug = HOP_RUGS[spec.rug];
  const nCards = spec.cards[(index + rng.int(0, spec.cards.length - 1)) % spec.cards.length]!;
  const palette: readonly Dir[] = rug.rows === 1 ? ["l", "r"] : DIRS;
  const sameWay = rug.rows === 1 && !(spec.mixed && nCards >= 3);
  let start: Cell = [0, 0];
  let dirs: Dir[] = ["r"];
  for (let guard = 0; guard < 400; guard++) {
    const s: Cell = [rng.int(0, rug.rows - 1), rng.int(0, rug.cols - 1)];
    const d0 = rng.pick(palette);
    const d = sameWay ? Array.from({ length: nCards }, () => d0) : Array.from({ length: nCards }, () => rng.pick(palette));
    if (hopOk(rug, s, d, spec.mixed)) {
      start = s;
      dirs = d;
      break;
    }
  }
  const end = runProgram(rug, start, dirs).end;
  const options: AnswerOption[] = [];
  for (let i = 0; i < rug.rows * rug.cols; i++) if (i !== cellIndex(rug, start)) options.push({ id: `t${i}`, text: squareWords(rug, i) });
  const b = base(rng);
  return {
    ...b,
    id: `tr-hop-${spec.rug}-${dirs.join("")}-l${level}n${index}`,
    skillId: SKILL.follow,
    objective: rug.rows === 1 ? "Follow arrow cards one hop at a time and predict where a robot stops on a rug" : "Follow arrow cards in every direction, one hop each, and predict where a robot stops on a two-row rug",
    answer: { kind: "choice", correct: `t${cellIndex(rug, end)}`, options },
    objectKind: "rug",
    params: { mode: MODES.indexOf("hop"), rows: rug.rows, cols: rug.cols, start: cellIndex(rug, start), prog: encodeDirs(dirs) },
    prompt: { line: "tr.prompt.hop", text: "Where will the robot stop? Tap the square." },
    a11yDescription: `A rug of ${rug.rows === 1 ? `${rug.cols} squares in a row` : `2 rows of ${rug.cols} squares`}. The robot stands on ${squareWords(rug, cellIndex(rug, start))}. Arrow cards, in order: ${dirs.map(arrowWords).join(", then ")}. Each card is one hop. Choose the square where the robot will stop.`,
  };
}
export const squareWords = (rug: Rug, i: number): string => {
  const [r, c] = cellAt(rug, i);
  return rug.rows === 1 ? `square ${c + 1} of ${rug.cols}` : `row ${r + 1}, square ${c + 1}`;
};
/** Arrow programs travel in params as a base-4 number with a leading 1 (so leading "l" cards survive). */
export const encodeDirs = (dirs: readonly Dir[]): number => dirs.reduce((acc, d) => acc * 4 + DIRS.indexOf(d), 1);
export const decodeDirs = (code: number | undefined): Dir[] => {
  const out: Dir[] = [];
  let v = Math.max(1, Math.floor(code ?? 1));
  while (v > 1) {
    out.unshift(DIRS[v % 4]!);
    v = Math.floor(v / 4);
  }
  return out;
};

// ---------------------------------------------------------------- Robot Dance (what comes next? / fill two gaps)

const UNIT_SHAPE: Record<Unit, readonly number[]> = { AB: [0, 1], AAB: [0, 0, 1], ABB: [0, 1, 1], ABC: [0, 1, 2] };
export interface Dance { unit: Unit; moves: Move[]; shown: Move[]; next: Move[] }
/** The dance row: two whole repeats of the unit plus 0..len-1 more moves, then the gap(s). */
export function makeDance(rng: Rng, unit: Unit, gaps: 1 | 2): Dance {
  const shape = UNIT_SHAPE[unit];
  const letters = Math.max(...shape) + 1;
  const moves = rng.shuffle([...DANCE_MOVES]).slice(0, letters);
  const r = rng.int(0, shape.length - 1);
  const len = shape.length * 2 + r;
  const at = (i: number) => moves[shape[i % shape.length]!]!;
  const shown = Array.from({ length: len }, (_, i) => at(i));
  const next = Array.from({ length: gaps }, (_, g) => at(len + g));
  return { unit, moves, shown, next };
}
export function danceExercise(level: number, rng: Rng, index: number, units: readonly Unit[]): Gen {
  const unit = units[(index + rng.int(0, units.length - 1)) % units.length]!;
  const d = makeDance(rng, unit, 1);
  const answer = d.next[0]!;
  const last = d.shown.at(-1)!;
  const others = DANCE_MOVES.filter((m) => m !== answer);
  // distractors: the last move again (the "copy the last one" mistake) when it is wrong, then another move
  const picks: Move[] = [answer];
  if (last !== answer) picks.push(last);
  for (const m of rng.shuffle([...others])) if (picks.length < 3 && !picks.includes(m)) picks.push(m);
  const opts = rng.shuffle(picks);
  const options: AnswerOption[] = opts.map((m) => ({ id: m, art: moveArt(m), text: m }));
  const b = base(rng);
  return {
    ...b,
    id: `tr-dance-${unit.toLowerCase()}-${d.shown.length}-l${level}n${index}`,
    skillId: SKILL.pattern,
    objective: unit === "AB" ? "Continue a dance pattern of two moves that repeat" : "Continue a dance pattern whose repeating part has three moves",
    answer: { kind: "choice", correct: answer, options },
    objectKind: "dance",
    params: { mode: MODES.indexOf("dance"), u: (["AB", "AAB", "ABB", "ABC"] as Unit[]).indexOf(unit), dance: encodeMoves(d.shown) },
    prompt: { line: "tr.prompt.dance", text: "What comes next in the robot's dance?" },
    a11yDescription: `The robot's dance so far: ${d.shown.join(", ")}, then a space. Choose the move that comes next: ${opts.join(", ")}.`,
  };
}
export function dance2Exercise(level: number, rng: Rng, index: number, units: readonly Unit[]): Gen {
  const unit = units[(index + rng.int(0, units.length - 1)) % units.length]!;
  const d = makeDance(rng, unit, 2);
  // stamps: the dance's moves plus one move it doesn't use, two copies each (so "the same move twice" can be tried)
  const extra = rng.pick(DANCE_MOVES.filter((m) => !d.moves.includes(m)));
  const stamps = rng.shuffle([...d.moves, extra]);
  const pieces: AnswerOption[] = stamps.flatMap((m) => [1, 2].map((k) => ({ id: `${m}-${k}`, art: moveArt(m), text: m })));
  const order = d.next[0] === d.next[1] ? [`${d.next[0]}-1`, `${d.next[0]}-2`] : [`${d.next[0]}-1`, `${d.next[1]}-1`];
  const b = base(rng);
  return {
    ...b,
    id: `tr-dance2-${unit.toLowerCase()}-${d.shown.length}-l${level}n${index}`,
    skillId: SKILL.pattern,
    objective: "Continue a repeating dance pattern by two more moves",
    answer: { kind: "sequence", order, pieces },
    objectKind: "dance",
    params: { mode: MODES.indexOf("dance2"), u: (["AB", "AAB", "ABB", "ABC"] as Unit[]).indexOf(unit), dance: encodeMoves(d.shown), st: encodeMoves(stamps) },
    prompt: { line: "tr.prompt.dance2", text: "Finish the dance! Fill both spaces, then press Go." },
    a11yDescription: `The robot's dance so far: ${d.shown.join(", ")}, then two spaces. Put a move in each space, then press Go. Moves to use: ${stamps.join(", ")}.`,
  };
}
export const encodeMoves = (ms: readonly Move[]): number => ms.reduce((acc, m) => acc * 5 + REMOTE_MOVES.indexOf(m), 1);
export const decodeMoves = (code: number | undefined): Move[] => {
  const out: Move[] = [];
  let v = Math.max(1, Math.floor(code ?? 1));
  while (v > 1) {
    out.unshift(REMOTE_MOVES[v % 5]!);
    v = Math.floor(v / 5);
  }
  return out;
};

// ---------------------------------------------------------------- Remote Control (which button? / what will it do?)

export interface RemoteSetup { map: Record<Shape, Move>; remote: Shape[]; chart: Shape[] }
function remoteSetup(rng: Rng): RemoteSetup {
  const moves = rng.shuffle([...REMOTE_MOVES]).slice(0, 3);
  const map = { star: moves[0]!, heart: moves[1]!, circle: moves[2]! };
  // the remote and the chart list the buttons in two different orders, so matching by position never works
  const remote = rng.shuffle([...SHAPES]);
  let chart = rng.shuffle([...SHAPES]);
  for (let g = 0; g < 6 && chart.every((s, i) => s === remote[i]); g++) chart = rng.shuffle([...SHAPES]);
  return { map, remote, chart };
}
const setupParams = (s: RemoteSetup) => ({
  mS: REMOTE_MOVES.indexOf(s.map.star),
  mH: REMOTE_MOVES.indexOf(s.map.heart),
  mC: REMOTE_MOVES.indexOf(s.map.circle),
  rem: s.remote.reduce((a, x) => a * 3 + SHAPES.indexOf(x), 1),
  ch: s.chart.reduce((a, x) => a * 3 + SHAPES.indexOf(x), 1),
});
export const setupOf = (ex: Pick<Exercise, "params">): RemoteSetup => {
  const p = ex.params ?? {};
  const shapes = (code: number | undefined): Shape[] => {
    const out: Shape[] = [];
    let v = Math.max(1, Math.floor(code ?? 1));
    while (v > 1 && out.length < 3) {
      out.unshift(SHAPES[v % 3]!);
      v = Math.floor(v / 3);
    }
    return out.length === 3 ? out : [...SHAPES];
  };
  return {
    map: { star: REMOTE_MOVES[p.mS ?? 0]!, heart: REMOTE_MOVES[p.mH ?? 1]!, circle: REMOTE_MOVES[p.mC ?? 2]! },
    remote: shapes(p.rem),
    chart: shapes(p.ch),
  };
};
export function remoteExercise(level: number, rng: Rng, index: number): Gen {
  const s = remoteSetup(rng);
  const target = rng.pick(SHAPES);
  const move = s.map[target];
  const options: AnswerOption[] = s.remote.map((sh) => ({ id: sh, art: shapeArt(sh), text: `${sh} button` }));
  const b = base(rng);
  return {
    ...b,
    id: `tr-remote-${move}-l${level}n${index}`,
    skillId: SKILL.cause,
    objective: "Use a picture chart to find which remote button makes a robot do a move",
    answer: { kind: "choice", correct: target, options },
    objectKind: "remote",
    params: { mode: MODES.indexOf("remote"), ...setupParams(s), ask: REMOTE_MOVES.indexOf(move) },
    prompt: { line: "tr.prompt.remote", vars: { move }, text: `Which button makes the robot ${move}?` },
    a11yDescription: `Toggle's chart shows what each remote button does: ${s.chart.map((sh) => `the ${sh} button makes the robot ${s.map[sh]}`).join("; ")}. The remote has a ${s.remote.join(", a ")} button. Choose the button that makes the robot ${move}.`,
  };
}
export function predictExercise(level: number, rng: Rng, index: number): Gen {
  const s = remoteSetup(rng);
  const pressed = rng.pick(SHAPES);
  const moves = rng.shuffle(SHAPES.map((sh) => s.map[sh]));
  const options: AnswerOption[] = moves.map((m) => ({ id: m, art: moveArt(m), text: m }));
  const b = base(rng);
  return {
    ...b,
    id: `tr-predict-${pressed}-l${level}n${index}`,
    skillId: SKILL.cause,
    objective: "Predict what a robot will do when a remote button is pressed, using a picture chart",
    answer: { kind: "choice", correct: s.map[pressed], options },
    objectKind: "remote",
    params: { mode: MODES.indexOf("predict"), ...setupParams(s), press: SHAPES.indexOf(pressed) },
    prompt: { line: "tr.prompt.predict", vars: { shape: pressed }, text: `Bobbo presses the ${pressed} button. What will the robot do?` },
    a11yDescription: `Toggle's chart shows what each remote button does: ${s.chart.map((sh) => `the ${sh} button makes the robot ${s.map[sh]}`).join("; ")}. Bobbo presses the ${pressed} button. Choose what the robot will do: ${moves.join(", ")}.`,
  };
}

// ---------------------------------------------------------------- Silly Step (one silly card / two swapped cards)

export function sillyExercise(level: number, rng: Rng, index: number, n: 3 | 4, planned?: Routine): Gen {
  const routine = planned ?? rng.pick(routinesWith(n));
  const steps = ROUTINES[routine].steps[n]!;
  const at = (index + rng.int(0, n - 1)) % n;
  const intruder = rng.pick(SILLY[routine]);
  const cards = steps.map((p, i) => (i === at ? intruder : p));
  const options: AnswerOption[] = cards.map((p, i) => ({ id: `c${i + 1}`, art: pieceArt(p), text: PIECES[p].name }));
  const b = base(rng);
  return {
    ...b,
    id: `tr-silly-${routine}-${n}-${at}-l${level}n${index}`,
    skillId: SKILL.debug,
    objective: "Spot the step in a robot's picture program that does not belong, and fix it",
    answer: { kind: "choice", correct: `c${at + 1}`, options },
    objectKind: routine,
    params: { mode: MODES.indexOf("silly"), r: ROUTINE_IDS.indexOf(routine), n, at, fix: PIECE_IDS.indexOf(steps[at]!) },
    prompt: { line: "tr.prompt.silly", text: "One card is silly! Tap the silly card." },
    a11yDescription: `The picture shows the ${ROUTINES[routine].say} the robot should build. The robot's cards, in order: ${cards.map((p) => PIECES[p].name).join(", ")}. It built exactly that. Choose the card that does not belong.`,
  };
}
export function swapExercise(level: number, rng: Rng, index: number, planned?: Routine): Gen {
  // four cards, two neighbours swapped; no sandwich (its two slices of bread look alike, so a card that looks just like
  // a swapped one would be marked wrong)
  const routine = planned ?? rng.pick(SWAP_ROUTINES);
  const steps = ROUTINES[routine].steps[4]!;
  const choices = [0, 1, 2].filter((i) => steps[i] !== steps[i + 1]);
  const at = choices[(index + rng.int(0, choices.length - 1)) % choices.length]!;
  const cards = steps.map((p, i) => (i === at ? steps[at + 1]! : i === at + 1 ? steps[at]! : p));
  const options: AnswerOption[] = cards.map((p, i) => ({ id: `c${i + 1}`, art: pieceArt(p), text: PIECES[p].name }));
  const b = base(rng);
  return {
    ...b,
    id: `tr-swap-${routine}-${at}-l${level}n${index}`,
    skillId: SKILL.debug,
    objective: "Find where a robot's picture program first goes wrong when two steps have swapped places",
    // either swapped card is right: tapping one swaps the pair back
    answer: { kind: "choice", correct: `c${at + 1}`, also: [`c${at + 2}`], options },
    objectKind: routine,
    params: { mode: MODES.indexOf("swap"), r: ROUTINE_IDS.indexOf(routine), n: 4, at },
    prompt: { line: "tr.prompt.swap", text: "Two cards swapped places! Tap one of them." },
    a11yDescription: `The picture shows the ${ROUTINES[routine].say} the robot should build. The robot's cards, in order: ${cards.map((p) => PIECES[p].name).join(", ")}. It built exactly that. Two cards next to each other have swapped places: choose one of them.`,
  };
}

// ---------------------------------------------------------------- Party Run (finale: take the cake to Bobbo)

export const PARTY_RUG: Rug = { rows: 3, cols: 3 };
/** Every program of length n over the four arrows. */
function allPrograms(n: number): Dir[][] {
  let out: Dir[][] = [[]];
  for (let i = 0; i < n; i++) out = out.flatMap((p) => DIRS.map((d) => [...p, d]));
  return out;
}
const reaches = (start: Cell, goal: number, blocks: readonly number[]) => (p: readonly Dir[]) => {
  const run = runProgram(PARTY_RUG, start, p, blocks);
  return !run.bump && cellIndex(PARTY_RUG, run.end) === goal;
};
/** The number of n-card programs that bring the cake to Bobbo (the generator keeps it at exactly one). */
export const solutionsOf = (start: Cell, goal: number, blocks: readonly number[], n: number) => allPrograms(n).filter(reaches(start, goal, blocks));

export interface PartyPlan { start: number; goal: number; blocks: number[]; program: Dir[] }
export function partyPlan(rng: Rng, form: 1 | 2 | 3 | 4): PartyPlan {
  const rug = PARTY_RUG;
  if (form === 1) {
    const d = rng.pick(DIRS);
    const start: Cell = [1, 1];
    const goal = runProgram(rug, start, [d]).end;
    return { start: 4, goal: cellIndex(rug, goal), blocks: [], program: [d] };
  }
  const n = form === 4 ? 3 : 2;
  for (let guard = 0; guard < 500; guard++) {
    const start: Cell = [rng.int(0, 2), rng.int(0, 2)];
    let program: Dir[];
    if (form === 2) {
      const d = rng.pick(DIRS);
      program = [d, d];
    } else {
      program = Array.from({ length: n }, () => rng.pick(DIRS));
      const vert = program.some((d) => d === "u" || d === "d");
      const horiz = program.some((d) => d === "l" || d === "r");
      // a real corner to turn, no hop that undoes the last one
      if (!vert || !horiz || program.some((d, i) => i > 0 && OPPOSITE[d] === program[i - 1])) continue;
    }
    const run = runProgram(rug, start, program);
    if (run.bump) continue;
    const goal = cellIndex(rug, run.end);
    const onPath = new Set(run.path.map((c) => cellIndex(rug, c)));
    let blocks: number[] = [];
    if (form >= 3) {
      // toy blocks off the path, until exactly one program of this length still works
      const free = rng.shuffle(Array.from({ length: 9 }, (_, i) => i).filter((i) => !onPath.has(i)));
      for (const f of free) {
        const now = solutionsOf(start, goal, blocks, n).length;
        if (now === 1) break;
        const trial = [...blocks, f];
        if (solutionsOf(start, goal, trial, n).length < now) blocks = trial;
      }
      if (blocks.length === 0 || blocks.length > 2) continue;
    }
    if (solutionsOf(start, goal, blocks, n).length !== 1) continue;
    return { start: cellIndex(rug, start), goal, blocks, program };
  }
  return { start: 6, goal: 2, blocks: [], program: ["u", "u"] }; // unreachable for the level table (unit-tested)
}
export const PARTY_FORM_OF = (level: number) => TR_LEVELS[clampLevel(level)]!.party;
export function partyExercise(level: number, rng: Rng, index: number, form: 1 | 2 | 3 | 4): Gen {
  const plan = partyPlan(rng, form);
  const where = (i: number) => squareWords3(i);
  const blocksWords = plan.blocks.length ? ` ${plan.blocks.length === 1 ? "A toy block is" : "Toy blocks are"} on ${plan.blocks.map(where).join(" and ")}.` : "";
  const b = base(rng);
  const common = {
    ...b,
    objectKind: "cake",
    closer: true,
    params: { mode: MODES.indexOf("party"), form, start: plan.start, goal: plan.goal, b1: plan.blocks[0] ?? -1, b2: plan.blocks[1] ?? -1, prog: encodeDirs(plan.program) },
  } as const;
  if (form === 1) {
    return {
      ...common,
      id: `tr-party-1-${plan.program[0]}-l${level}n${index}`,
      skillId: SKILL.build,
      objective: "Choose the arrow card that moves a robot one square to a goal",
      answer: { kind: "choice", correct: plan.program[0]!, options: DIRS.map((d) => ({ id: d, art: arrowArt(d), text: arrowWords(d) })) },
      prompt: { line: "tr.prompt.party1", text: "Which arrow card takes the cake to Bobbo?" },
      a11yDescription: `Party time! A rug of 3 rows of 3 squares. The robot holds the cake on ${where(plan.start)}. Bobbo waits on ${where(plan.goal)}. Choose the arrow card that takes the robot one hop to Bobbo.`,
    };
  }
  const n = plan.program.length;
  const slots = n + 1;
  // every arrow can be used up to `slots` times (copies share their text, so any copy fits any slot)
  const pieces: AnswerOption[] = DIRS.flatMap((d) => Array.from({ length: slots }, (_, k) => ({ id: `${d}${k + 1}`, art: arrowArt(d), text: d })));
  const count: Partial<Record<Dir, number>> = {};
  const order = plan.program.map((d) => `${d}${(count[d] = (count[d] ?? 0) + 1)}`);
  return {
    ...common,
    id: `tr-party-${form}-${plan.program.join("")}-l${level}n${index}`,
    skillId: SKILL.build,
    objective: form === 2 ? "Build a program of arrow cards that moves a robot in a line to a goal" : "Build a program of arrow cards that takes a robot around toy blocks to a goal",
    answer: { kind: "sequence", order, pieces },
    prompt: form === 2 ? { line: "tr.prompt.party2", text: "Make a row of arrow cards to take the cake to Bobbo!" } : { line: "tr.prompt.party3", text: "Go around the blocks! Take the cake to Bobbo." },
    a11yDescription: `Party time! A rug of 3 rows of 3 squares. The robot holds the cake on ${where(plan.start)}. Bobbo waits on ${where(plan.goal)}.${blocksWords} Put arrow cards in the spaces, one card for each hop (there is room for ${slots}), then press Go.`,
  };
}
export const squareWords3 = (i: number) => squareWords(PARTY_RUG, i);

// ---------------------------------------------------------------- band plan (variety inside one round)

export const FIRST_ROUTINES: readonly Routine[] = ["cone", "tower", "cake"];
export const SWAP_ROUTINES: readonly Routine[] = ["tower", "cake"];
/** The tutorial's routine: kept out of level 0's "first" items so the first round never asks it twice. */
export const TUTORIAL_ROUTINE: Routine = "cone";
/**
 * The band's routines, decided up front from `band.seed` so one round varies what the robot builds: every item that
 * builds something (first, order, silly, swap) takes the next routine from a shuffled cycle, skipping ones that have no
 * version of the size it needs and preferring ones not used yet in the band. Order sizes alternate through the level's
 * sizes from a random start. Pure and cached per (level, band seed).
 */
export interface BandPlan { routine: Record<number, Routine>; n: Record<number, 2 | 3 | 4> }
const planCache = new Map<string, BandPlan>();
export function bandPlan(level: number, bandSeed: number): BandPlan {
  const key = `${level}:${bandSeed}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const p = TR_LEVELS[level]!;
  const rng = createRng(bandSeed ^ 0x70b0);
  const cycle = rng.shuffle([...ROUTINE_IDS]);
  const plan: BandPlan = { routine: {}, n: {} };
  let o = rng.int(0, p.order.length - 1);
  const pools = new Map<number, readonly Routine[]>();
  for (let i = 0; i < BAND - 1; i++) {
    const kind = p.kinds[i % p.kinds.length]!;
    if (kind === "first") pools.set(i, level === 0 ? FIRST_ROUTINES.filter((r) => r !== TUTORIAL_ROUTINE) : FIRST_ROUTINES);
    else if (kind === "order") {
      const n = p.order[o++ % p.order.length]!;
      plan.n[i] = n;
      pools.set(i, routinesWith(n));
    } else if (kind === "silly") pools.set(i, routinesWith(p.silly));
    else if (kind === "swap") pools.set(i, SWAP_ROUTINES);
  }
  // level 0 ends with Bobbo's cake: the item just before it builds something else
  if (level === 0 && pools.get(BAND - 2)?.some((r) => r !== "cake")) pools.set(BAND - 2, pools.get(BAND - 2)!.filter((r) => r !== "cake"));
  const idx = [...pools.keys()];
  // the most constrained items first (fewest choices), then in order; each takes the least-used routine that differs
  // from both neighbouring build items, in the band's shuffled order
  const order = [...idx].sort((a, b) => pools.get(a)!.length - pools.get(b)!.length || a - b);
  const used: Routine[] = [];
  for (const i of order) {
    const k = idx.indexOf(i);
    const near = [plan.routine[idx[k - 1] ?? -1], plan.routine[idx[k + 1] ?? -1]].filter(Boolean) as Routine[];
    const times = (r: Routine) => used.filter((u) => u === r).length;
    const pool = pools.get(i)!;
    const pick = cycle.filter((r) => pool.includes(r)).sort((a, b) => Number(near.includes(a)) - Number(near.includes(b)) || times(a) - times(b) || cycle.indexOf(a) - cycle.indexOf(b))[0] ?? pool[0]!;
    used.push(pick);
    plan.routine[i] = pick;
  }
  if (planCache.size > 500) planCache.clear();
  planCache.set(key, plan);
  return plan;
}

// ---------------------------------------------------------------- dispatcher

export const generateToyboxRobots: ExerciseGenerator = (rawLevel, rng, index, band?: GeneratorBand) => {
  const level = clampLevel(rawLevel);
  const p = TR_LEVELS[level]!;
  if (index % BAND === BAND - 1) return p.party === 0 ? cakeExercise(level, rng, index) : partyExercise(level, rng, index, p.party);
  const mode = p.kinds[(index % BAND) % p.kinds.length]!;
  const plan = band ? bandPlan(level, band.seed) : undefined;
  const r = plan?.routine[index % BAND];
  switch (mode) {
    case "first":
      return firstExercise(level, rng, index, undefined, r ?? (level === 0 ? rng.pick(FIRST_ROUTINES.filter((x) => x !== TUTORIAL_ROUTINE)) : undefined));
    case "order":
      return orderExercise(level, rng, index, p.order, r && plan?.n[index % BAND] ? { routine: r, n: plan.n[index % BAND]! } : undefined);
    case "hop":
      return hopExercise(level, rng, index, p.hop);
    case "dance":
      return danceExercise(level, rng, index, p.dance);
    case "dance2":
      return dance2Exercise(level, rng, index, p.dance);
    case "remote":
      return remoteExercise(level, rng, index);
    case "predict":
      return predictExercise(level, rng, index);
    case "silly":
      return sillyExercise(level, rng, index, p.silly, r);
    case "swap":
      return swapExercise(level, rng, index, r);
    case "party":
      return p.party === 0 ? cakeExercise(level, rng, index) : partyExercise(level, rng, index, p.party);
  }
};

/** The tutorial: which card comes first for the ice cream (cone, scoop, cherry)? Built once from a fixed seed. */
export const tutorialExercise = (): Gen => firstExercise(0, createRng(20261128), 0, "cone");

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "first";
export const routineOf = (ex: Pick<Exercise, "params">): Routine => ROUTINE_IDS[ex.params?.r ?? 0] ?? "cone";
/** The finished stack for an item's routine (bottom first). */
export const goalOf = (ex: Pick<Exercise, "params">): readonly Piece[] => ROUTINES[routineOf(ex)].steps[(ex.params?.n ?? 3) as 2 | 3 | 4] ?? ROUTINES.cone.steps[3]!;
export const unitOf = (ex: Pick<Exercise, "params">): Unit => (["AB", "AAB", "ABB", "ABC"] as Unit[])[ex.params?.u ?? 0] ?? "AB";
export const danceOf = (ex: Pick<Exercise, "params">): Move[] => decodeMoves(ex.params?.dance);
export const hopRugOf = (ex: Pick<Exercise, "params">): Rug => ({ rows: ex.params?.rows ?? 1, cols: ex.params?.cols ?? 4 });
export const hopProgramOf = (ex: Pick<Exercise, "params">): Dir[] => decodeDirs(ex.params?.prog);
export const partyFormOf = (ex: Pick<Exercise, "params">): 1 | 2 | 3 | 4 => (Math.min(4, Math.max(1, ex.params?.form ?? 1)) as 1 | 2 | 3 | 4);
export const partyOf = (ex: Pick<Exercise, "params">): PartyPlan => {
  const p = ex.params ?? {};
  return { start: p.start ?? 4, goal: p.goal ?? 1, blocks: [p.b1 ?? -1, p.b2 ?? -1].filter((x) => x >= 0), program: decodeDirs(p.prog) };
};
export const shapeName = (s: Shape) => `${s} button`;
export const describeMove = (m: Move) => `${article(m)} ${m}`;
