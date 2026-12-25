import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Brix's Block Builders — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * The toy train is coming to Block Town and nothing is built yet: Brix and Gloop build it from big, soft foam blocks on
 * a play mat. Four inner games and the Train Day finale. Every exercise names its kind in `params.mode`. Index 0–6 of
 * a band rotate through the level's kinds (the newest first); index 7 is Train Day (`closer`). Rationale and the full
 * level table: docs/worlds/block-builders.md (spec: docs/curriculum/engineering.md §J1).
 *
 *   Lv  new ideas (≤ 3; at most one new kind of interaction)  Tower Stack        Roll or Stack     Right Stuff      Fix-It          Train Day
 *   0   tutorial; towers; a round bottom                    pick 3 · bottom    —                 —                —               lookout tower
 *   1   Roll or Stack; a thin bottom                        pick · bottom      rolls             —                —               lookout tower
 *   2   Right Stuff; stack 3 (sequence)                     pick · stack 3     rolls             roof, wall       —               lookout tower
 *   3   Fix-It (problem); "can you stack?"; wheels row      stack 3            stacks            + cushion, plank problem         wheels
 *   4   fix; slide; roof row (rows + Ready)                 stack 3            both ways · slide + pull-rope      problem · fix   wheels + roof
 *   5   sort (match); steady; stack 4                       stack 4 · steady   sort 4 · slide    all five jobs    fix             wheels + roof
 *   6   tap every one (set); 4 towers on a plank; load row  pick 4 · stack 4   sort 4 · slide    job · every      fix             wheels + roof + load
 *   7   problem-then-fix (two steps); sort 5 (the can)      all                sort 5            job · every      both            three rows
 *
 * The Wobble Board (the stability solver, `towerTest`): a tower is a bottom-to-top list of foam pieces (one material,
 * so mass ∝ area), all centred. It stays up only if no piece rests on a curve, the bottom piece isn't round, and at
 * every contact (the floor and each block-on-block face) the pieces above pass the tilt test: (half the contact width)
 * ÷ (height above the contact of their combined center of mass) > 0.5 (the board tips by a game angle whose tangent is
 * 0.5). Every tower shown as an option has every contact ≥ 0.6 (stays) or a deciding contact ≤ 0.4 (falls), so no shown
 * tower sits at the edge. Unit-tested over levels 0–7 × 50 seeds.
 */
export const BL_AGES = [3, 5] as const;
export const SKILL = {
  stable: "engr.struct.stable",
  roll: "engr.machine.roll-slide",
  matter: "sci.matter.properties",
  problem: "engr.design.problem",
} as const;

export type Mode = "pick" | "bottom" | "stack" | "steady" | "rolls" | "slide" | "sort" | "job" | "every" | "problem" | "fix" | "both" | "train";
export const MODES: readonly Mode[] = ["pick", "bottom", "stack", "steady", "rolls", "slide", "sort", "job", "every", "problem", "fix", "both", "train"];
export type InnerGame = "tower-stack" | "roll-stack" | "right-stuff" | "fix-it" | "train-day";
export const GAME_OF: Record<Mode, InnerGame> = {
  pick: "tower-stack", bottom: "tower-stack", stack: "tower-stack", steady: "tower-stack",
  rolls: "roll-stack", slide: "roll-stack", sort: "roll-stack",
  job: "right-stuff", every: "right-stuff",
  problem: "fix-it", fix: "fix-it", both: "fix-it",
  train: "train-day",
};

// ---------------------------------------------------------------- foam pieces and the Wobble Board solver

/**
 * Foam pieces (side view; width × height in block units; one foam material, so a bigger piece is a heavier piece):
 * cubes S, M, L (1, 2, 3), the long plank P (4 × 1), the flat box F (2 × 1), the big long block W (4 × 3: wider than
 * the big cube and as tall, so it is plainly the biggest piece), a ball B (diameter 2), a can 1 wide and 2 tall
 * standing up (CS), and a log lying on its side (CL, diameter 2), drawn end-on so its round face meets the board (a
 * log drawn side-on would show a flat bottom and couldn't roll down a left–right tilt).
 */
export type Piece = "S" | "M" | "L" | "P" | "F" | "W" | "B" | "CS" | "CL";
export const PIECES: readonly Piece[] = ["S", "M", "L", "P", "F", "W", "B", "CS", "CL"];
export const PIECE: Record<Piece, { w: number; h: number; round: boolean; name: string }> = {
  S: { w: 1, h: 1, round: false, name: "small block" },
  M: { w: 2, h: 2, round: false, name: "middle block" },
  L: { w: 3, h: 3, round: false, name: "big block" },
  P: { w: 4, h: 1, round: false, name: "long plank" },
  F: { w: 2, h: 1, round: false, name: "flat box" },
  W: { w: 4, h: 3, round: false, name: "big long block" },
  B: { w: 2, h: 2, round: true, name: "ball" },
  CS: { w: 1, h: 2, round: false, name: "can standing up" },
  CL: { w: 2, h: 2, round: true, name: "log lying on its side" },
};
/** Mass ∝ area (one foam material): the ball's side view is a circle. */
export const pieceArea = (p: Piece): number => (PIECE[p].round ? (Math.PI * PIECE[p].w * PIECE[p].w) / 4 : PIECE[p].w * PIECE[p].h);
export const towerHeight = (t: readonly Piece[]): number => t.reduce((s, p) => s + PIECE[p].h, 0);
export const towerWidth = (t: readonly Piece[]): number => Math.max(...t.map((p) => PIECE[p].w));
/** The Wobble Board's tilt: a game angle whose tangent is 0.5 (a block falls when its center of mass passes outside its base). */
export const TILT = 0.5;
const EPS = 1e-9;

/**
 * The tilt ratio at every contact, from the floor up: contact i is under piece i; its width is the bottom piece's
 * width at the floor and the narrower of the two faces above it; the ratio is half that width ÷ the height of the
 * combined center of mass of the pieces above the contact (pieces are centred, so offsets are 0).
 */
export function contactRatios(t: readonly Piece[]): number[] {
  const ys: number[] = [];
  let y = 0;
  for (const p of t) {
    ys.push(y);
    y += PIECE[p].h;
  }
  return t.map((_, i) => {
    const width = i === 0 ? PIECE[t[0]!].w : Math.min(PIECE[t[i - 1]!].w, PIECE[t[i]!].w);
    let m = 0;
    let c = 0;
    for (let j = i; j < t.length; j++) {
      const a = pieceArea(t[j]!);
      m += a;
      c += a * (ys[j]! + PIECE[t[j]!].h / 2 - ys[i]!);
    }
    return width / 2 / (c / m);
  });
}
export interface TowerTest {
  stays: boolean;
  /** "round": something round at the bottom or under another piece; "tilt": a contact fails the tilt test. */
  why: "ok" | "round" | "tilt";
  ratios: number[];
  /** The lowest ratio (the deciding contact) and its index (0 = the floor). */
  worst: number;
  worstAt: number;
}
/** The Wobble Board rule: rules 1 and 2 (nothing round under anything, no round bottom), then the tilt test. */
export function towerTest(t: readonly Piece[]): TowerTest {
  const ratios = contactRatios(t);
  const worst = Math.min(...ratios);
  const worstAt = ratios.indexOf(worst);
  if (PIECE[t[0]!].round || t.slice(0, -1).some((p) => PIECE[p].round)) return { stays: false, why: "round", ratios, worst, worstAt: 0 };
  return worst > TILT + EPS ? { stays: true, why: "ok", ratios, worst, worstAt } : { stays: false, why: "tilt", ratios, worst, worstAt };
}
const nonIncreasing = (t: readonly Piece[]) => t.every((p, i) => i === 0 || PIECE[p].w <= PIECE[t[i - 1]!].w);
/** Neither wider nor heavier going up: the shape the child is taught ("big at the bottom, small on top"). */
export const bigToSmall = (t: readonly Piece[]) => t.every((p, i) => i === 0 || (PIECE[p].w <= PIECE[t[i - 1]!].w && pieceArea(p) <= pieceArea(t[i - 1]!)));

/**
 * Why a tower shown as an option stays or falls — exactly one reason, or null (not shown: at the edge, or two reasons):
 *  stays  — no curves, widths never grow going up, every contact ≥ 0.6 (the pools below also ask that nothing gets
 *           heavier going up, and keep plank-bottomed towers for level 6+)
 *  bigtop — a piece wider than the bottom sits above it (the bottom is not the widest piece), the bottom is at least
 *           2 wide, deciding contact ≤ 0.4
 *  narrow — a thin bottom (1 wide) under a tall stack (≥ 3 high), widths never grow, deciding contact ≤ 0.4
 *  round  — a ball or a lying can at the bottom (nothing round anywhere else); the same tower with that piece as a box
 *           would stay (every contact ≥ 0.6), so roundness is the only reason it falls
 */
export type TowerKind = "stays" | "bigtop" | "narrow" | "round";
export function classifyTower(t: readonly Piece[]): TowerKind | null {
  if (t.length < 2 || t.slice(1).some((p) => PIECE[p].round)) return null;
  const r = contactRatios(t);
  const worst = Math.min(...r);
  if (PIECE[t[0]!].round) return nonIncreasing(t) && worst >= 0.6 - EPS ? "round" : null;
  if (worst >= 0.6 - EPS) return nonIncreasing(t) ? "stays" : null;
  if (worst > 0.4 + EPS) return null;
  if (PIECE[t[0]!].w === 1 && nonIncreasing(t) && towerHeight(t) >= 3) return "narrow";
  if (PIECE[t[0]!].w >= 2 && t.slice(1).some((p) => PIECE[p].w > PIECE[t[0]!].w)) return "bigtop";
  return null;
}

/** Tower art key and parsing: "t~L.M.S" (bottom first). */
export const towerArt = (t: readonly Piece[]) => `t~${t.join(".")}`;
export const towerOf = (art: string | undefined): Piece[] => {
  const s = (art ?? "").split("~")[1] ?? "";
  const list = s.split(".").filter((p): p is Piece => PIECES.includes(p as Piece));
  return list.length ? list : ["L"];
};
export const pieceArt = (p: Piece) => `p~${p}`;
export const pieceOf = (art: string | undefined): Piece => {
  const p = (art ?? "").split("~")[1] as Piece;
  return PIECES.includes(p) ? p : "S";
};
const key = (t: readonly Piece[]) => t.join(".");
const parse = (s: string): Piece[] => s.split(".") as Piece[];

/** Every 2–4-piece tower (8 high or less), classified once; option pools are filtered from this list (deterministic order). */
const ALL_TOWERS: { t: Piece[]; kind: TowerKind }[] = (() => {
  const out: { t: Piece[]; kind: TowerKind }[] = [];
  const grow = (t: Piece[]) => {
    if (t.length >= 2 && towerHeight(t) <= 8) {
      const kind = classifyTower(t);
      if (kind) out.push({ t: [...t], kind });
    }
    if (t.length === 4) return;
    for (const p of PIECES) if (towerHeight([...t, p]) <= 8) grow([...t, p]);
  };
  for (const p of PIECES) grow([p]);
  return out;
})();
const distinct = (t: readonly Piece[]) => new Set(t).size === t.length;
const BLOCKS: readonly Piece[] = ["S", "M", "L", "P", "F", "W"];
const L0_STAYS_KEYS: readonly string[] = ["L.M.S", "L.M", "M.S", "L.S", "W.M.S", "L.F.S"];
/**
 * Towers that stay (levels 1–5, the Train Day tower and load): block pieces only, no piece twice, ≤ 7 high, nothing
 * wider or heavier going up (so "big at the bottom, small on top" and the praise are true of every one), and no plank
 * at the bottom (a big block on the long plank is level 6's new idea). Level 0's own towers are kept out, so a round
 * that steps up never shows one twice.
 */
export const STAYS: readonly string[] = ALL_TOWERS.filter((x) => x.kind === "stays" && distinct(x.t) && x.t.every((p) => BLOCKS.includes(p)) && towerHeight(x.t) <= 7 && bigToSmall(x.t) && x.t[0] !== "P" && !L0_STAYS_KEYS.includes(key(x.t))).map((x) => key(x.t));
/** Big on top: no piece twice, 2–3 pieces, no can, ≤ 7 high. */
export const BIGTOP: readonly string[] = ALL_TOWERS.filter((x) => x.kind === "bigtop" && distinct(x.t) && x.t.length <= 3 && !x.t.includes("CS") && towerHeight(x.t) <= 7).map((x) => key(x.t));
/** A thin bottom under a tall stack: small blocks and standing cans, 3–5 high, no more than 3 pieces. */
export const NARROW: readonly string[] = ALL_TOWERS.filter((x) => x.kind === "narrow" && x.t.length <= 3 && towerHeight(x.t) <= 5).map((x) => key(x.t));
/** A ball or a lying can at the bottom. */
export const ROUND: readonly string[] = ALL_TOWERS.filter((x) => x.kind === "round" && distinct(x.t)).map((x) => key(x.t));
/** Level 6+: a tall tower on the long plank stays up, even with a big block on it (the tallest of the four, so height alone never decides lower down). */
export const PLANK_TALL: readonly string[] = ALL_TOWERS.filter((x) => x.kind === "stays" && distinct(x.t) && x.t.every((p) => BLOCKS.includes(p)) && x.t[0] === "P" && towerHeight(x.t) >= 5 && towerHeight(x.t) <= 7).map((x) => key(x.t));
/** Level 0: only the extreme contrasts (big-first / big on top / a ball or lying can at the bottom). */
export const L0_STAYS: readonly string[] = L0_STAYS_KEYS.filter((s) => classifyTower(s.split(".") as Piece[]) === "stays");
/** The tutorial's tower (big, middle, small): kept out of level 0's picks so the first round never shows it twice. */
export const TUTORIAL_TOWER = "L.M.S";
export const L0_BIGTOP: readonly string[] = ["M.L", "M.W", "M.L.S"];
export const L0_ROUND: readonly string[] = ["B.S", "B.F", "CL.S", "CL.F"];
export const TOWER_REASONS: readonly Exclude<TowerKind, "stays">[] = ["bigtop", "narrow", "round"];
const POOL: Record<Exclude<TowerKind, "stays">, readonly string[]> = { bigtop: BIGTOP, narrow: NARROW, round: ROUND };

/**
 * Bottom and steady: the stack given above an empty bottom place, and the three bottoms. A base that passes (the big
 * block, the long plank or the big long block), a round one (ball or lying can: rule 2) and the small block (fails the
 * tilt test with the given stack on it). Level 0 offers the big block with two round bottoms only.
 */
export const BOTTOM_GIVEN: readonly string[] = ["M", "M.S", "F", "F.S", "M.F"];
export const STEADY_GIVEN: readonly string[] = ["L.M.S", "L.F.S", "L.M", "W.M.S", "W.L"];
export const PASS_BASES: readonly Piece[] = ["L", "P", "W"];

/**
 * Stack: the block sets whose only passing order is the biggest (and widest) first; the solver tries every order. The
 * passing order has every contact ≥ 0.54 and every other order fails at a contact ≤ 0.46 (unit-tested). Three blocks:
 * the cubes, or the big long block with two cubes; four blocks: the big long block, the big cube, then the middle cube
 * or the flat box, then the small cube. The big long block is wider than the big cube and as tall, so "the biggest" is
 * never in doubt.
 */
export const STACK3: readonly string[] = ["L.M.S", "W.M.S", "W.L.M", "W.L.S"];
export const STACK4: readonly string[] = ["W.L.M.S", "W.L.F.S"];
export const STACK_COLORS = 3;

// ---------------------------------------------------------------- Roll or Stack: shape things

export type Thing =
  | "ball" | "beachball" | "orange" | "tennisball" | "canLying" | "log" | "wheel" | "jar"
  | "cube" | "flatbox" | "book" | "brick" | "plank" | "canStanding" | "block" | "tissuebox";
export const THINGS: readonly Thing[] = ["ball", "beachball", "orange", "tennisball", "canLying", "log", "wheel", "jar", "cube", "flatbox", "book", "brick", "plank", "canStanding", "block", "tissuebox"];
export const THING_NAME: Record<Thing, string> = {
  ball: "ball", beachball: "beach ball", orange: "orange", tennisball: "tennis ball", canLying: "can lying down", log: "log lying down",
  wheel: "toy wheel", jar: "bead jar lying down", cube: "toy cube", flatbox: "flat box", book: "book", brick: "brick", plank: "plank",
  canStanding: "can standing up", block: "wooden block", tissuebox: "tissue box",
};
/**
 * Rollers (curved where they touch the ground, drawn in that pose) and flat-sided things (they stack). A can rolls only
 * when it is drawn lying down. Options are chosen so no item has two defensible answers:
 *  - "Which one will roll?": distractors never include the standing can (it could be tipped over);
 *  - "Which one can you stack?" and the slide: distractors are only round-all-over things (balls, an orange), never a
 *    lying can, log or jar (each has flat ends it could stand on);
 *  - the slide's answer is wide and low (flat box, book, brick, plank, tissue box): tall or narrow things could tumble.
 */
export const ROLLERS: readonly Thing[] = ["ball", "beachball", "orange", "tennisball", "canLying", "log", "wheel", "jar"];
export const FLATS: readonly Thing[] = ["cube", "flatbox", "book", "brick", "plank", "canStanding", "block", "tissuebox"];
export const SPHERES: readonly Thing[] = ["ball", "beachball", "orange", "tennisball"];
export const SLIDERS: readonly Thing[] = ["flatbox", "book", "brick", "plank", "tissuebox"];
export const NOT_ROLL: readonly Thing[] = FLATS.filter((t) => t !== "canStanding");
export const isRoller = (t: Thing) => ROLLERS.includes(t);
export const thingArt = (t: Thing) => `s~${t}`;
export const thingOf = (art: string | undefined): Thing => {
  const t = (art ?? "").split("~")[1] as Thing;
  return THINGS.includes(t) ? t : "ball";
};
export const BIN_TARGETS: readonly AnswerOption[] = [
  { id: "rollers", text: "Rollers", art: "bin~rollers" },
  { id: "stackers", text: "Stackers", art: "bin~stackers" },
];

// ---------------------------------------------------------------- Right Stuff: jobs and materials

export type Job = "roof" | "wall" | "cushion" | "rope" | "plank";
export const JOBS: readonly Job[] = ["roof", "wall", "cushion", "rope", "plank"];
export type Material =
  | "plastic" | "tray" | "paper" | "towel" | "cardboard" | "woodblock" | "brick" | "pillow" | "pudding" | "sponge"
  | "rope" | "ribbon" | "stick" | "noodle" | "paperstrip" | "woodplank" | "board" | "cloth";
export const MATERIALS: readonly Material[] = ["plastic", "tray", "paper", "towel", "cardboard", "woodblock", "brick", "pillow", "pudding", "sponge", "rope", "ribbon", "stick", "noodle", "paperstrip", "woodplank", "board", "cloth"];
export const MATERIAL_NAME: Record<Material, string> = {
  plastic: "plastic sheet", tray: "metal tray", paper: "paper", towel: "towel", cardboard: "cardboard", woodblock: "wooden block",
  brick: "brick", pillow: "pillow", pudding: "pudding", sponge: "sponge", rope: "rope", ribbon: "ribbon", stick: "stick",
  noodle: "cooked noodle", paperstrip: "paper strip", woodplank: "wooden plank", board: "thick board", cloth: "cloth",
};
/**
 * Each job needs one property; options come only from its row (US English: "jelly" is a spread in the US, so the
 * wobbly wall is pudding). The test that plays: rain on the roof, a gentle push on the wall, a sit on the cushion, a
 * tug on the rope, a toy car on the plank.
 */
export const JOB_TABLE: Record<Job, { works: readonly [Material, Material]; not: readonly [Material, Material, Material] }> = {
  roof: { works: ["plastic", "tray"], not: ["paper", "towel", "cardboard"] },
  wall: { works: ["woodblock", "brick"], not: ["pillow", "pudding", "paper"] },
  cushion: { works: ["pillow", "sponge"], not: ["brick", "tray", "woodblock"] },
  rope: { works: ["rope", "ribbon"], not: ["stick", "noodle", "paperstrip"] },
  plank: { works: ["woodplank", "board"], not: ["paper", "cloth", "noodle"] },
};
export const JOB_NAME: Record<Job, string> = { roof: "roof for the train station", wall: "wall for the tunnel", cushion: "cushion for the train seat", rope: "pull-rope for the wagon", plank: "plank over the puddle" };
export const JOB_SHORT: Record<Job, string> = { roof: "roof", wall: "wall", cushion: "cushion", rope: "pull-rope", plank: "plank" };
export const materialArt = (m: Material, big = false) => `m~${m}${big ? "~big" : ""}`;
export const materialOf = (art: string | undefined): Material => {
  const m = (art ?? "").split("~")[1] as Material;
  return MATERIALS.includes(m) ? m : "paper";
};
export const isBigArt = (art: string | undefined) => (art ?? "").split("~")[2] === "big";

// ---------------------------------------------------------------- Fix-It Friends: problems, cards and builds

export type Problem = "high" | "cross" | "wet" | "heavy" | "falls" | "rolls" | "step" | "sunny" | "bumpy" | "hard" | "sags";
export const PROBLEMS: readonly Problem[] = ["high", "cross", "wet", "heavy", "falls", "rolls", "step", "sunny", "bumpy", "hard", "sags"];
export type Fix = "steps" | "bridge" | "lid" | "wheels" | "widebase" | "edge" | "ramp" | "shade" | "roundwheels" | "cushion" | "pillar";
export const FIXES: readonly Fix[] = ["steps", "bridge", "lid", "wheels", "widebase", "edge", "ramp", "shade", "roundwheels", "cushion", "pillar"];
/** One-word problem-card labels (for grown-ups; every card also has an icon). */
export const CARD_WORD: Record<Problem, string> = {
  high: "Too high", cross: "Can't cross", wet: "Gets wet", heavy: "Too heavy", falls: "Falls over", rolls: "Rolls away",
  step: "Big step", sunny: "Too sunny", bumpy: "Bumpy", hard: "Too hard", sags: "Sags",
};
export const FIX_NAME: Record<Fix, string> = {
  steps: "steady steps", bridge: "a plank bridge", lid: "a waterproof lid", wheels: "wheels", widebase: "a wide block at the bottom",
  edge: "a little wall along the edge", ramp: "a ramp", shade: "a shade roof", roundwheels: "round wheels", cushion: "a soft cushion", pillar: "a block underneath",
};
/**
 * The problem → fix table. Each problem has exactly one fix. `noFix` lists builds that would also partly work (never
 * offered with it); `noCard` lists problem cards that could fairly describe the scene too (never shown with it).
 */
export const PROBLEM_TABLE: Record<Problem, { fix: Fix; noFix: readonly Fix[]; noCard: readonly Problem[]; scene: string }> = {
  high: { fix: "steps", noFix: ["ramp", "bridge", "pillar", "widebase"], noCard: ["step"], scene: "has a toy bunny that can't get up onto the play-house porch" },
  cross: { fix: "bridge", noFix: ["steps", "ramp", "pillar"], noCard: ["wet", "sags", "step"], scene: "has a toy car stopped at a big puddle" },
  wet: { fix: "lid", noFix: ["shade"], noCard: ["cross"], scene: "has an open toy box with rain falling into it" },
  heavy: { fix: "wheels", noFix: ["roundwheels", "ramp"], noCard: ["bumpy", "step"], scene: "is tugging a big, heavy crate along the ground" },
  falls: { fix: "widebase", noFix: ["pillar", "edge", "steps"], noCard: ["rolls", "sags"], scene: "has a tall tower on a thin block, tipping over" },
  rolls: { fix: "edge", noFix: ["lid", "widebase"], noCard: ["falls"], scene: "has a ball at the edge of a table, about to roll off" },
  step: { fix: "ramp", noFix: ["steps", "bridge"], noCard: ["high", "heavy", "cross"], scene: "has a toy train stopped at a big step" },
  sunny: { fix: "shade", noFix: ["lid", "pillar"], noCard: ["hard"], scene: "is squinting on a bench in the hot sun" },
  bumpy: { fix: "roundwheels", noFix: ["wheels", "cushion"], noCard: ["heavy", "hard"], scene: "is pulling a wagon with square wheels, going bump, bump" },
  hard: { fix: "cushion", noFix: [], noCard: ["sunny", "bumpy"], scene: "is sitting on a hard brick seat" },
  sags: { fix: "pillar", noFix: ["widebase", "bridge", "steps"], noCard: ["falls", "cross"], scene: "has a long plank bridge that bends down in the middle" },
};
export type Friend = "Bobbo" | "Puff" | "Hoot" | "Rumble" | "Zuzu";
export const FRIENDS: readonly Friend[] = ["Bobbo", "Puff", "Hoot", "Rumble", "Zuzu"];
export const cardArt = (p: Problem) => `c~${p}`;
export const fixArt = (f: Fix) => `x~${f}`;
export const cardOf = (art: string | undefined): Problem => {
  const p = (art ?? "").split("~")[1] as Problem;
  return PROBLEMS.includes(p) ? p : "high";
};
export const fixOf = (art: string | undefined): Fix => {
  const f = (art ?? "").split("~")[1] as Fix;
  return FIXES.includes(f) ? f : "steps";
};
/** The problem a fix belongs to. */
export const problemOfFix = (f: Fix): Problem => PROBLEMS.find((p) => PROBLEM_TABLE[p].fix === f)!;

// ---------------------------------------------------------------- Train Day: the train car's rows

export type Row = "tower" | "wheels" | "roof" | "cargo";
export type Wheel = "round" | "square" | "triangle";
export const WHEELS: readonly Wheel[] = ["round", "square", "triangle"];
export const wheelArt = (w: Wheel) => `w~${w}`;
export const wheelOf = (art: string | undefined): Wheel => {
  const w = (art ?? "").split("~")[1] as Wheel;
  return WHEELS.includes(w) ? w : "round";
};
/** The row an option belongs to (option ids are "<row>-<n>"). */
export const rowOfId = (id: string): Row => (id.split("-")[0] as Row) ?? "wheels";

// ---------------------------------------------------------------- level table

interface Level {
  kinds: readonly Mode[];
  pick: { n: 3 | 4 };
  bottom: { easy: boolean };
  stack: { n: 3 | 4 };
  rolls: { both: boolean; stacksFirstAt: number };
  sort: { n: 4 | 5 };
  jobs: readonly Job[];
  fix: { n: 3 | 4 };
  train: readonly Row[];
}
const BASE: Omit<Level, "kinds"> = {
  pick: { n: 3 }, bottom: { easy: false }, stack: { n: 3 }, rolls: { both: true, stacksFirstAt: -1 }, sort: { n: 4 },
  jobs: JOBS, fix: { n: 3 }, train: ["wheels", "roof"],
};
export const BL_LEVELS: readonly Level[] = [
  { ...BASE, kinds: ["pick", "bottom"], bottom: { easy: true }, rolls: { both: false, stacksFirstAt: -1 }, train: ["tower"] },
  { ...BASE, kinds: ["rolls", "bottom", "pick"], rolls: { both: false, stacksFirstAt: -1 }, train: ["tower"] },
  { ...BASE, kinds: ["job", "stack", "rolls", "pick"], rolls: { both: false, stacksFirstAt: -1 }, jobs: ["roof", "wall"], train: ["tower"] },
  // the level's Roll-or-Stack item asks the new question, "Which one can you stack?"; both ways at random from level 4
  { ...BASE, kinds: ["problem", "job", "stack", "rolls"], rolls: { both: false, stacksFirstAt: 0 }, jobs: ["roof", "wall", "cushion", "plank"], train: ["wheels"] },
  { ...BASE, kinds: ["fix", "slide", "stack", "job", "problem", "rolls"] },
  { ...BASE, kinds: ["sort", "steady", "stack", "slide", "fix", "job"], stack: { n: 4 } },
  { ...BASE, kinds: ["every", "pick", "sort", "slide", "stack", "job", "fix"], pick: { n: 4 }, stack: { n: 4 }, train: ["wheels", "roof", "cargo"] },
  { ...BASE, kinds: ["both", "sort", "every", "pick", "stack", "job", "steady"], pick: { n: 4 }, stack: { n: 4 }, sort: { n: 5 }, train: ["wheels", "roof", "cargo"] },
];
export const BL_MAX_LEVEL = BL_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is Train Day. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(BL_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const lower = (id: string) => id.toLowerCase().replace(/[^a-z0-9.-]/g, "");
const base = (rng: Rng, mode: Mode) => ({ ages: BL_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), variety: mode });
const an = (s: string) => (/^[aeiou]/.test(s) ? "an" : "a");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A tower in words, bottom first ("the big block, then the middle block, then the small block on top"). */
export const towerWords = (t: readonly Piece[]): string =>
  t.length === 1 ? `the ${PIECE[t[0]!].name}` : `${t.map((p, i) => `${i === 0 ? "" : i === t.length - 1 ? "then on top " : "then "}the ${PIECE[p].name}`).join(", ")}`;

// ---------------------------------------------------------------- band plan (no subject twice in a round)

/**
 * The subjects of a band, decided up front from the round seed, so one round never asks about the same thing twice in
 * one kind, even across the levels a round steps through: every pool is shuffled once per round (`band.round`), and
 * level L starts at its own offset in it (two or three places per level), so neighbouring levels draw different
 * subjects. Within a band the k-th item of a kind takes the k-th subject. Pure and cached.
 */
interface BandPlan { l0: string[]; stack3: string[]; stack4: string[]; stays: string[]; plankTall: string[]; roller: Thing[]; flat: Thing[]; slider: Thing[]; problem: Problem[]; friend: Friend[]; jobs: Job[]; rightOf: Record<Job, number> }
const planCache = new Map<string, BandPlan>();
const rotate = <T,>(list: readonly T[], by: number): T[] => list.map((_, i) => list[(i + by) % list.length]!);
export function bandPlan(level: number, band: GeneratorBand): BandPlan {
  const roundSeed = band.round ?? band.seed;
  const cacheKey = `${level}:${band.seed}:${roundSeed}`;
  const hit = planCache.get(cacheKey);
  if (hit) return hit;
  const r = createRng((roundSeed ^ 0x5b1c) >>> 0);
  const lv = BL_LEVELS[level]!;
  const l0 = r.shuffle(L0_STAYS.filter((t) => t !== TUTORIAL_TOWER));
  const stack3 = r.shuffle([...STACK3]);
  const stack4 = r.shuffle([...STACK4]);
  const stays = r.shuffle([...STAYS]);
  const plankTall = r.shuffle([...PLANK_TALL]);
  const roller = r.shuffle([...ROLLERS]);
  const flat = r.shuffle([...NOT_ROLL]);
  const slider = r.shuffle([...SLIDERS]);
  const problem = r.shuffle([...PROBLEMS]);
  const friend = r.shuffle([...FRIENDS]);
  const allJobs = r.shuffle([...JOBS]);
  const rightOf = Object.fromEntries(JOBS.map((j) => [j, r.int(0, 1)])) as Record<Job, number>;
  // jobs: the ones new at this level first, then the others in round order, rotated per level
  const prev = level > 0 ? BL_LEVELS[level - 1]!.jobs : [];
  const avail = allJobs.filter((j) => lv.jobs.includes(j));
  const fresh = avail.filter((j) => !prev.includes(j));
  const older = rotate(avail.filter((j) => prev.includes(j)), level * 2);
  const plan: BandPlan = {
    l0,
    stack3: rotate(stack3, level),
    stack4: rotate(stack4, level),
    stays: rotate(stays, level * 3),
    plankTall: rotate(plankTall, level),
    roller: rotate(roller, level * 2),
    flat: rotate(flat, level * 2),
    slider: rotate(slider, level),
    problem: rotate(problem, level * 3),
    friend: rotate(friend, level * 2),
    jobs: [...fresh, ...older],
    rightOf: Object.fromEntries(JOBS.map((j) => [j, (rightOf[j] + level) % 2])) as Record<Job, number>,
  };
  if (planCache.size > 500) planCache.clear();
  planCache.set(cacheKey, plan);
  return plan;
}
const planOf = (level: number, rng: Rng, band?: GeneratorBand) => bandPlan(level, band ?? { seed: rng.int(1, 1e9) });
/** How many items of this index's kind came before it in the band (the rotation is index-based). */
export const occurrence = (level: number, index: number) => Math.floor((index % BAND) / BL_LEVELS[level]!.kinds.length);
/** Items of several kinds that share a subject pool (job + every, problem + fix + both): count them all, in band order. */
const sharedOccurrence = (level: number, index: number, kinds: readonly Mode[]) => {
  const ks = BL_LEVELS[level]!.kinds;
  let n = 0;
  for (let i = 0; i < (index % BAND); i++) if (kinds.includes(ks[i % ks.length]!)) n++;
  return n;
};
const nth = <T,>(list: readonly T[], k: number): T => list[k % list.length]!;

// ---------------------------------------------------------------- Tower Stack · pick (which tower stays up?)

/** The options of a tower pick: one tower that stays, and 2 (3 at level 6+) that fall, each for one reason. */
export function towerOptions(level: number, rng: Rng, right: string, n: 3 | 4): { towers: string[]; kinds: TowerKind[] } {
  if (level === 0) {
    return { towers: [right, rng.pick(L0_BIGTOP), rng.pick(L0_ROUND)], kinds: ["stays", "bigtop", "round"] };
  }
  const reasons: Exclude<TowerKind, "stays">[] = n === 4 ? [...TOWER_REASONS] : rng.shuffle([...TOWER_REASONS]).slice(0, 2);
  const h = towerHeight(parse(right));
  // at level 6+ the tower that stays is the tallest (on a plank); lower down, the wrong towers are any height
  const towers = reasons.map((why) => rng.pick(POOL[why].filter((s) => n === 3 || towerHeight(parse(s)) < h)));
  return { towers: [right, ...towers], kinds: ["stays", ...reasons] };
}
export function pickExercise(level: number, rng: Rng, index: number, spec: Level["pick"], band?: GeneratorBand, forced?: { right: string; wrong: [string, string] }): Gen {
  const plan = planOf(level, rng, band);
  const k = occurrence(level, index);
  const right = forced?.right ?? (level === 0 ? nth(plan.l0, k) : spec.n === 4 ? nth(plan.plankTall, k) : nth(plan.stays, k));
  const opts = forced ? { towers: [forced.right, ...forced.wrong], kinds: ["stays", "bigtop", "round"] as TowerKind[] } : towerOptions(level, rng, right, spec.n);
  const order = forced ? [1, 0, 2] : rng.shuffle(opts.towers.map((_, i) => i));
  const options: AnswerOption[] = order.map((i, j) => ({ id: `t${j + 1}`, art: towerArt(parse(opts.towers[i]!)) }));
  const correct = options[order.indexOf(0)]!.id;
  return {
    ...base(rng, "pick"),
    id: forced ? "bl-pick-tutorial" : lower(`bl-pick-${right}-${spec.n}-l${level}n${index}`),
    skillId: SKILL.stable,
    objective: "Choose the tower that stays up when the board wobbles: big, flat and wide at the bottom, small on top",
    answer: { kind: "choice", correct, options },
    objectKind: "tower",
    params: { mode: MODES.indexOf("pick"), n: spec.n },
    prompt: { line: "bl.prompt.tower", text: "Which tower stays up when the board wobbles?" },
    a11yDescription: `The Wobble Board tips to one side, then levels. ${spec.n} foam towers: ${options.map((o, i) => `tower ${i + 1}, ${towerWords(towerOf(o.art))}`).join("; ")}. Choose the tower that stays up.`,
  };
}

// ---------------------------------------------------------------- Tower Stack · bottom / steady (which bottom?)

export function bottomExercise(level: number, rng: Rng, index: number, spec: Level["bottom"]): Gen {
  const fits = (given: Piece[], b: Piece) => towerTest([b, ...given]).stays && Math.min(...contactRatios([b, ...given])) >= 0.6 - EPS;
  // the small-block bottom (levels 1+) must clearly fail with the given stack on it (deciding contact ≤ 0.4)
  const thin = (g: Piece[]) => spec.easy || (!towerTest(["S", ...g]).stays && Math.min(...contactRatios(["S", ...g])) <= 0.4 + EPS);
  const given = parse(rng.pick(BOTTOM_GIVEN.filter((g) => thin(parse(g)) && (spec.easy ? fits(parse(g), "L") && fits(parse(g), "W") : PASS_BASES.some((b) => fits(parse(g), b))))));
  const pass = rng.pick((spec.easy ? (["L", "W"] as Piece[]) : PASS_BASES).filter((b) => fits(given, b)));
  const round: Piece = rng.pick(["B", "CL"] as Piece[]);
  const third: Piece = spec.easy ? (round === "B" ? "CL" : "B") : "S";
  const bases = rng.shuffle([pass, round, third]);
  const options: AnswerOption[] = bases.map((b, i) => ({ id: `b${i + 1}`, art: pieceArt(b) }));
  const correct = options[bases.indexOf(pass)]!.id;
  return {
    ...base(rng, "bottom"),
    id: lower(`bl-bottom-${pass}-${given.join("")}-${spec.easy ? "e" : "s"}-l${level}n${index}`),
    skillId: SKILL.stable,
    objective: "Choose a flat, wide bottom that keeps a stack up when the board wobbles",
    answer: { kind: "choice", correct, options },
    objectKind: towerArt(given),
    params: { mode: MODES.indexOf("bottom"), easy: spec.easy ? 1 : 0 },
    prompt: { line: "bl.prompt.bottom", text: "Which one goes at the bottom?" },
    a11yDescription: `On the Wobble Board, ${towerWords(given)} wait${given.length === 1 ? "s" : ""} above an empty bottom place. Three bottoms: ${bases.map((b) => `the ${PIECE[b].name}`).join(", ")}. Choose the one that keeps the stack up when the board wobbles.`,
  };
}

export function steadyExercise(level: number, rng: Rng, index: number): Gen {
  const usable = STEADY_GIVEN.filter((g) => {
    const t = parse(g);
    const ok = towerTest(["P", ...t]).stays && Math.min(...contactRatios(["P", ...t])) >= 0.6 - EPS;
    const wobbly = !towerTest(["S", ...t]).stays && Math.min(...contactRatios(["S", ...t])) <= 0.4 + EPS;
    return ok && wobbly;
  });
  const given = parse(rng.pick(usable));
  const bases = rng.shuffle(["P", "S", "B"] as Piece[]);
  const options: AnswerOption[] = bases.map((b, i) => ({ id: `b${i + 1}`, art: pieceArt(b) }));
  const correct = options[bases.indexOf("P")]!.id;
  return {
    ...base(rng, "steady"),
    id: lower(`bl-steady-${given.join("")}-l${level}n${index}`),
    skillId: SKILL.stable,
    objective: "Choose a wide bottom that keeps a tall tower steady",
    answer: { kind: "choice", correct, options },
    objectKind: towerArt(given),
    params: { mode: MODES.indexOf("steady") },
    prompt: { line: "bl.prompt.steady", text: "This tower wobbles. Which bottom keeps it up?" },
    a11yDescription: `A tall tower, ${towerWords(given)}, wobbles on the small block. Three bottoms to try: ${bases.map((b) => `the ${PIECE[b].name}`).join(", ")}. Choose the bottom that keeps it up.`,
  };
}

// ---------------------------------------------------------------- Tower Stack · stack (build it, biggest first)

/** Is this set's only passing order the given one (biggest and widest first)? The solver tries every order (≤ 24). */
export function stackOrders(set: readonly Piece[]): { passing: Piece[][]; worstOther: number; passWorst: number } {
  const perms: Piece[][] = [];
  const go = (rest: Piece[], acc: Piece[]) => {
    if (!rest.length) return void perms.push(acc);
    rest.forEach((p, i) => go([...rest.slice(0, i), ...rest.slice(i + 1)], [...acc, p]));
  };
  go([...set], []);
  const passing = perms.filter((o) => towerTest(o).stays);
  const others = perms.filter((o) => !towerTest(o).stays).map((o) => Math.min(...contactRatios(o)));
  return { passing, worstOther: Math.max(...others), passWorst: passing.length ? Math.min(...contactRatios(passing[0]!)) : 0 };
}
export function stackExercise(level: number, rng: Rng, index: number, spec: Level["stack"], band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  // dealt from the round's shuffled sets (a band never repeats a set while there are sets left)
  const set = parse(nth(spec.n === 4 ? plan.stack4 : plan.stack3, occurrence(level, index)));
  const bench = rng.shuffle([...set]);
  const pieces: AnswerOption[] = bench.map((p, i) => ({ id: `k${i + 1}`, art: pieceArt(p) }));
  const order = set.map((p) => pieces[bench.indexOf(p)]!.id);
  const color = rng.int(0, STACK_COLORS - 1);
  return {
    ...base(rng, "stack"),
    id: lower(`bl-stack-${set.join("")}-${bench.join("")}-c${color}-l${level}n${index}`),
    skillId: SKILL.stable,
    objective: "Build a tower that stays up by stacking the blocks biggest and widest first",
    answer: { kind: "sequence", order, pieces },
    objectKind: "stack",
    params: { mode: MODES.indexOf("stack"), n: spec.n, color },
    prompt: { line: "bl.prompt.stack", text: "Stack the blocks so the tower stays up." },
    a11yDescription: `An empty Wobble Board. ${spec.n} foam blocks to stack: ${bench.map((p) => `the ${PIECE[p].name}`).join(", ")}. Tap them one by one, from the bottom up, then press Ready to test the tower.`,
  };
}

// ---------------------------------------------------------------- Roll or Stack · rolls / stacks (which one will roll?)

export type RollQ = "rolls" | "stacks";
export function rollsExercise(level: number, rng: Rng, index: number, spec: Level["rolls"], band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const k = occurrence(level, index);
  const q: RollQ = spec.both ? (rng.chance(0.5) ? "stacks" : "rolls") : spec.stacksFirstAt >= 0 && k === spec.stacksFirstAt ? "stacks" : "rolls";
  const right = q === "rolls" ? nth(plan.roller, k) : nth(plan.flat, k);
  const others = rng.shuffle(q === "rolls" ? [...NOT_ROLL] : [...SPHERES]).slice(0, 2);
  const things = rng.shuffle([right, ...others]);
  const options: AnswerOption[] = things.map((t, i) => ({ id: `s${i + 1}`, art: thingArt(t) }));
  const correct = options[things.indexOf(right)]!.id;
  return {
    ...base(rng, "rolls"),
    id: lower(`bl-${q}-${right}-l${level}n${index}`),
    skillId: SKILL.roll,
    objective: q === "rolls" ? "Tell which shape rolls: curved surfaces roll" : "Tell which shape can be stacked: flat sides stack",
    answer: { kind: "choice", correct, options },
    objectKind: q,
    params: { mode: MODES.indexOf("rolls"), q: q === "stacks" ? 1 : 0 },
    prompt: q === "rolls" ? { line: "bl.prompt.rolls", text: "Which one will roll?" } : { line: "bl.prompt.stacks", text: "Which one can you stack?" },
    a11yDescription: `Three things on Gloop's test board: ${things.map((t) => `${an(THING_NAME[t])} ${THING_NAME[t]}`).join(", ")}. ${q === "rolls" ? "Choose the one that will roll." : "Choose the one you can stack a block on."}`,
  };
}

export function slideExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const right = nth(plan.slider, occurrence(level, index));
  const things = rng.shuffle([right, ...rng.shuffle([...SPHERES]).slice(0, 2)]);
  const options: AnswerOption[] = things.map((t, i) => ({ id: `s${i + 1}`, art: thingArt(t) }));
  const correct = options[things.indexOf(right)]!.id;
  return {
    ...base(rng, "slide"),
    id: lower(`bl-slide-${right}-l${level}n${index}`),
    skillId: SKILL.roll,
    objective: "Tell which thing slides down a steep slide without rolling: a wide, flat bottom slides",
    answer: { kind: "choice", correct, options },
    objectKind: "slide",
    params: { mode: MODES.indexOf("slide") },
    prompt: { line: "bl.prompt.slide", text: "Which one slides down without rolling?" },
    a11yDescription: `At the top of a short, steep, shiny toy slide: ${things.map((t) => `${an(THING_NAME[t])} ${THING_NAME[t]}`).join(", ")}. Choose the one that slides down without rolling.`,
  };
}

/** Sort: 4 things (2 rollers, 2 stackers); at level 7, 5 things including the same can lying (roller) and standing (stacker). */
export function sortExercise(level: number, rng: Rng, index: number, spec: Level["sort"], band?: GeneratorBand): Gen {
  const noCan = (t: Thing) => t !== "canLying" && t !== "canStanding";
  // things come from the round's plan, past the ones the band's rolls / stacks / slide items use as their answers
  const plan = planOf(level, rng, band);
  const k = occurrence(level, index);
  const slideAnswers = plan.slider.slice(0, 2);
  const rollers = plan.roller.slice(2).filter(noCan);
  const flats = plan.flat.slice(2).filter((t) => noCan(t) && !slideAnswers.includes(t));
  const take = <T,>(list: readonly T[], n: number, from: number) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]!);
  let things: Thing[];
  if (spec.n === 5) {
    const nFlat = rng.int(1, 2);
    things = rng.shuffle(["canLying", "canStanding", ...take(rollers, 3 - nFlat, k * 3), ...take(flats, nFlat, k * 3)] as Thing[]);
  } else {
    things = rng.shuffle([...take(rollers, 2, k * 2), ...take(flats, 2, k * 2)]);
  }
  const items: AnswerOption[] = things.map((t, i) => ({ id: `s${i + 1}`, art: thingArt(t) }));
  const pairs = Object.fromEntries(things.map((t, i) => [`s${i + 1}`, isRoller(t) ? "rollers" : "stackers"]));
  return {
    ...base(rng, "sort"),
    id: lower(`bl-sort-${spec.n}-${things.join("-")}-l${level}n${index}`),
    skillId: SKILL.roll,
    objective: spec.n === 5 ? "Sort things into rollers and stackers, including the same can lying down and standing up" : "Sort things into rollers and stackers",
    answer: { kind: "match", pairs, items, targets: [...BIN_TARGETS] },
    objectKind: "sort",
    params: { mode: MODES.indexOf("sort"), n: spec.n },
    prompt: { line: "bl.prompt.sort", text: "Rollers go with the wavy arrow. Stackers go with the blocks!" },
    a11yDescription: `${spec.n} things: ${things.map((t) => `${an(THING_NAME[t])} ${THING_NAME[t]}`).join(", ")}. Two bins: Rollers, with a wavy arrow, and Stackers, with two blocks. Put each thing in its bin, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Right Stuff · job / every

export const JOB_PROMPT: Record<Job, string> = {
  roof: "Which one makes a good roof for the train station?",
  wall: "Which one makes a good wall for the tunnel?",
  cushion: "Which one makes a good cushion for the train seat?",
  rope: "Which one makes a good pull-rope for the wagon?",
  plank: "Which one makes a good plank over the puddle?",
};
export const EVERY_PROMPT: Record<Job, string> = {
  roof: "Tap every one that makes a good roof!",
  wall: "Tap every one that makes a good wall!",
  cushion: "Tap every one that makes a good cushion!",
  rope: "Tap every one that makes a good pull-rope!",
  plank: "Tap every one that makes a good plank!",
};
const jobFor = (level: number, rng: Rng, index: number, band?: GeneratorBand): Job => {
  const plan = planOf(level, rng, band);
  return nth(plan.jobs, sharedOccurrence(level, index, ["job", "every"]));
};
export function jobExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const plan = planOf(level, rng, band);
  const job = jobFor(level, rng, index, band);
  const row = JOB_TABLE[job];
  const right = row.works[plan.rightOf[job]]!;
  // level 7, the wall: a big pillow beside a small brick or block ("bigger is stronger" is the trap)
  const big = level === 7 && job === "wall";
  const wrong = big ? (["pillow", rng.pick(["pudding", "paper"] as Material[])] as Material[]) : rng.shuffle([...row.not]).slice(0, 2);
  const mats = rng.shuffle([right, ...wrong]);
  const options: AnswerOption[] = mats.map((m, i) => ({ id: `m${i + 1}`, art: materialArt(m, big && m === "pillow") }));
  const correct = options[mats.indexOf(right)]!.id;
  return {
    ...base(rng, "job"),
    id: lower(`bl-job-${job}-${right}-${wrong.join("")}${big ? "-big" : ""}-l${level}n${index}`),
    skillId: SKILL.matter,
    objective: "Choose a material that suits a job by its property (waterproof, hard, soft, bendy and strong, stiff)",
    answer: { kind: "choice", correct, options },
    objectKind: job,
    params: { mode: MODES.indexOf("job"), job: JOBS.indexOf(job), big: big ? 1 : 0 },
    prompt: { line: `bl.prompt.job.${job}`, text: JOB_PROMPT[job] },
    a11yDescription: `Block Town needs a ${JOB_NAME[job]}. Three things: ${mats.map((m) => `${big && m === "pillow" ? "a big" : an(MATERIAL_NAME[m])} ${MATERIAL_NAME[m]}`).join(", ")}. Choose the one that does the job, and Brix tests it.`,
  };
}
export function everyExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const job = jobFor(level, rng, index, band);
  const row = JOB_TABLE[job];
  const mats = rng.shuffle([...row.works, ...rng.shuffle([...row.not]).slice(0, 2)]);
  const options: AnswerOption[] = mats.map((m, i) => ({ id: `m${i + 1}`, art: materialArt(m) }));
  const correct = options.filter((o) => row.works.includes(materialOf(o.art))).map((o) => o.id);
  return {
    ...base(rng, "every"),
    id: lower(`bl-every-${job}-${mats.join("")}-l${level}n${index}`),
    skillId: SKILL.matter,
    objective: "Choose every material that suits a job (more than one can work)",
    answer: { kind: "set", correct, options },
    objectKind: job,
    params: { mode: MODES.indexOf("every"), job: JOBS.indexOf(job) },
    prompt: { line: `bl.prompt.every.${job}`, text: EVERY_PROMPT[job] },
    a11yDescription: `Block Town needs a ${JOB_NAME[job]}. Four things: ${mats.map((m) => `${an(MATERIAL_NAME[m])} ${MATERIAL_NAME[m]}`).join(", ")}. Choose every one that does the job, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Fix-It Friends · problem / fix / both

export const PROBLEM_STORY: Record<Problem, string> = {
  high: "{friend}'s toy bunny wants to get up on the play-house porch.",
  cross: "{friend}'s toy car wants to get to the other side.",
  wet: "It's raining on {friend}'s toy box.",
  heavy: "{friend} wants to move a big crate of blocks.",
  falls: "{friend} built a tall tower on a thin block.",
  rolls: "{friend}'s ball is at the edge of the table.",
  step: "{friend}'s toy train wants to go up to the top.",
  sunny: "{friend} is sitting on a bench in the hot sun.",
  bumpy: "{friend} is pulling a wagon with square wheels.",
  hard: "{friend} is sitting on a brick seat.",
  sags: "{friend} made a long plank bridge.",
};
export const FIX_PROMPT: Record<Problem, string> = {
  high: "The porch is too high for the toy bunny. Which build fixes it?",
  cross: "The toy car can't cross the puddle. Which build fixes it?",
  wet: "The rain makes the toys wet. Which build fixes it?",
  heavy: "The crate is too heavy to drag. Which build fixes it?",
  falls: "The tower keeps falling over. Which build fixes it?",
  rolls: "The ball keeps rolling off the table. Which build fixes it?",
  step: "The toy train can't get up the big step. Which build fixes it?",
  sunny: "It's too sunny on the bench. Which build fixes it?",
  bumpy: "The square wheels go bump, bump. Which build fixes it?",
  hard: "The brick seat is too hard. Which build fixes it?",
  sags: "The plank bridge sags in the middle. Which build fixes it?",
};
const fill = (s: string, friend: string) => s.replace(/\{friend\}/g, friend);
/** Problem cards for a scene: the scene's card and cards whose problem isn't drawn (never a `noCard` one, both ways). */
export function cardChoices(p: Problem, rng: Rng, n = 3): Problem[] {
  const fair = PROBLEMS.filter((c) => c !== p && !PROBLEM_TABLE[p].noCard.includes(c) && !PROBLEM_TABLE[c].noCard.includes(p));
  return rng.shuffle([p, ...rng.shuffle(fair).slice(0, n - 1)]);
}
/** Builds for a problem: its fix and fixes of other problems, never one of its `noFix` builds. */
export function fixChoices(p: Problem, rng: Rng, n = 3): Fix[] {
  const right = PROBLEM_TABLE[p].fix;
  const fair = FIXES.filter((f) => f !== right && !PROBLEM_TABLE[p].noFix.includes(f));
  return rng.shuffle([right, ...rng.shuffle(fair).slice(0, n - 1)]);
}
const problemFor = (level: number, rng: Rng, index: number, band?: GeneratorBand) => {
  const plan = planOf(level, rng, band);
  const k = sharedOccurrence(level, index, ["problem", "fix", "both"]);
  return { problem: nth(plan.problem, k), friend: nth(plan.friend, k) };
};
export function problemExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const { problem, friend } = problemFor(level, rng, index, band);
  const cards = cardChoices(problem, rng);
  const options: AnswerOption[] = cards.map((c, i) => ({ id: `c${i + 1}`, art: cardArt(c), text: CARD_WORD[c] }));
  const correct = options[cards.indexOf(problem)]!.id;
  return {
    ...base(rng, "problem"),
    id: lower(`bl-problem-${problem}-${friend.toLowerCase()}-l${level}n${index}`),
    skillId: SKILL.problem,
    objective: "Say what a friend's problem is from the situation (define a simple problem)",
    answer: { kind: "choice", correct, options },
    objectKind: problem,
    params: { mode: MODES.indexOf("problem"), p: PROBLEMS.indexOf(problem), f: FRIENDS.indexOf(friend) },
    prompt: { line: `bl.prompt.problem.${problem}`, vars: { friend }, text: `${fill(PROBLEM_STORY[problem], friend)} What's the problem?` },
    a11yDescription: `${friend} ${PROBLEM_TABLE[problem].scene}. Three problem cards: ${cards.map((c) => CARD_WORD[c].toLowerCase()).join(", ")}. Choose the card for ${friend}'s problem.`,
  };
}
export function fixExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const { problem, friend } = problemFor(level, rng, index, band);
  const fixes = fixChoices(problem, rng);
  const options: AnswerOption[] = fixes.map((f, i) => ({ id: `x${i + 1}`, art: fixArt(f) }));
  const correct = options[fixes.indexOf(PROBLEM_TABLE[problem].fix)]!.id;
  return {
    ...base(rng, "fix"),
    id: lower(`bl-fix-${problem}-${friend.toLowerCase()}-l${level}n${index}`),
    skillId: SKILL.problem,
    objective: "Choose the build that solves a friend's problem",
    answer: { kind: "choice", correct, options },
    objectKind: problem,
    params: { mode: MODES.indexOf("fix"), p: PROBLEMS.indexOf(problem), f: FRIENDS.indexOf(friend) },
    prompt: { line: `bl.prompt.fix.${problem}`, text: FIX_PROMPT[problem] },
    a11yDescription: `${friend} ${PROBLEM_TABLE[problem].scene}. Three builds: ${fixes.map((f) => FIX_NAME[f]).join(", ")}. Choose the build that fixes it.`,
  };
}
/** Both: the problem step, then the fix step (one item; a `sequence` of two picks: the card, then the build). */
export function bothExercise(level: number, rng: Rng, index: number, spec: Level["fix"], band?: GeneratorBand): Gen {
  const { problem, friend } = problemFor(level, rng, index, band);
  const cards = cardChoices(problem, rng);
  const fixes = fixChoices(problem, rng, spec.n);
  const pieces: AnswerOption[] = [
    ...cards.map((c, i) => ({ id: `c${i + 1}`, art: cardArt(c), text: CARD_WORD[c] })),
    ...fixes.map((f, i) => ({ id: `x${i + 1}`, art: fixArt(f) })),
  ];
  const order = [`c${cards.indexOf(problem) + 1}`, `x${fixes.indexOf(PROBLEM_TABLE[problem].fix) + 1}`];
  return {
    ...base(rng, "both"),
    id: lower(`bl-both-${problem}-${friend.toLowerCase()}-${spec.n}-l${level}n${index}`),
    skillId: SKILL.problem,
    objective: "Say what a friend's problem is, then choose the build that fixes it",
    answer: { kind: "sequence", order, pieces },
    objectKind: problem,
    params: { mode: MODES.indexOf("both"), p: PROBLEMS.indexOf(problem), f: FRIENDS.indexOf(friend), n: spec.n },
    prompt: { line: `bl.prompt.problem.${problem}`, vars: { friend }, text: `${fill(PROBLEM_STORY[problem], friend)} What's the problem?` },
    a11yDescription: `${friend} ${PROBLEM_TABLE[problem].scene}. First choose the problem card (${cards.map((c) => CARD_WORD[c].toLowerCase()).join(", ")}), then the build that fixes it (${fixes.map((f) => FIX_NAME[f]).join(", ")}).`,
  };
}

// ---------------------------------------------------------------- Train Day (finale)

export const TRAIN_PROMPT: Record<"tower" | "wheels" | "roof" | "cargo", { line: string; text: string }> = {
  tower: { line: "bl.prompt.train.tower", text: "The train needs a lookout tower. Which tower stays up when the board wobbles?" },
  wheels: { line: "bl.prompt.train.wheels", text: "Build the train car! Which wheels will roll?" },
  roof: { line: "bl.prompt.train.roof", text: "Build the train car! Pick its wheels and its roof." },
  cargo: { line: "bl.prompt.train.cargo", text: "Build the train car! Pick its wheels, its roof, and a load that rides safely." },
};
/** The rows of a train item, in order (option ids are "<row>-<n>"). */
export function trainRowsOf(ex: Pick<Exercise, "answer">): Row[] {
  const a = ex.answer;
  const opts = a.kind === "choice" || a.kind === "set" ? a.options : [];
  return [...new Set(opts.map((o) => rowOfId(o.id)))];
}
export function trainExercise(level: number, rng: Rng, index: number, band?: GeneratorBand): Gen {
  const rows = BL_LEVELS[level]!.train;
  const options: AnswerOption[] = [];
  const right: string[] = [];
  const say: string[] = [];
  const add = (row: Row, arts: string[], rightAt: number) => {
    const order = rng.shuffle(arts.map((_, i) => i));
    order.forEach((i, j) => options.push({ id: `${row}-${j + 1}`, art: arts[i]! }));
    right.push(`${row}-${order.indexOf(rightAt) + 1}`);
  };
  const plan = planOf(level, rng, band);
  for (const row of rows) {
    if (row === "tower" || row === "cargo") {
      // a different tower from the picks of this band (the plan's list from the far end)
      const pool = level === 0 ? plan.l0 : plan.stays.filter((s) => towerHeight(parse(s)) <= (row === "cargo" ? 4 : 7));
      const r = pool[(pool.length - 1 - (row === "cargo" ? 1 : 0)) % pool.length]!;
      const { towers } = towerOptions(level === 0 ? 0 : Math.min(level, 5), rng, r, 3);
      add(row, towers.map((t) => towerArt(parse(t))), 0);
      say.push(row === "tower" ? `towers: ${towers.map((t) => towerWords(parse(t))).join("; ")}` : `loads: ${towers.map((t) => towerWords(parse(t))).join("; ")}`);
    } else if (row === "wheels") {
      add(row, WHEELS.map(wheelArt), 0);
      say.push("wheels: round, square or triangle");
    } else {
      const good = rng.pick(JOB_TABLE.roof.works);
      const bad = rng.shuffle([...JOB_TABLE.roof.not]).slice(0, 2);
      add(row, [good, ...bad].map((m) => materialArt(m)), 0);
      say.push(`roofs: ${[good, ...bad].map((m) => MATERIAL_NAME[m]).join(", ")}`);
    }
  }
  const tower = rows[0] === "tower";
  const head = tower ? "tower" : rows.includes("cargo") ? "cargo" : rows.includes("roof") ? "roof" : "wheels";
  const answer = rows.length === 1 ? { kind: "choice" as const, correct: right[0]!, options } : { kind: "set" as const, correct: right, options };
  return {
    ...base(rng, "train"),
    // short ids (analytics caps them at 96 characters): the rows, where the right part of each row sits, and the right tower or roof
    id: lower(`bl-train-${rows.map((r) => r[0]).join("")}-${right.map((id) => id.split("-")[1]).join("")}-${rows.includes("roof") ? materialOf(options.find((o) => right.includes(o.id) && o.id.startsWith("roof-"))?.art) : ""}${tower || rows.includes("cargo") ? towerOf(options.find((o) => right.includes(o.id) && (o.id.startsWith("tower-") || o.id.startsWith("cargo-")))?.art).join("") : ""}-l${level}n${index}`),
    skillId: tower ? SKILL.stable : rows.includes("cargo") ? SKILL.stable : rows.includes("roof") ? SKILL.matter : SKILL.roll,
    objective: tower ? "Choose a lookout tower that stays up when the board wobbles" : "Build a train car from parts that do their jobs: round wheels, a waterproof roof and a steady load",
    answer,
    objectKind: "train",
    closer: true,
    params: { mode: MODES.indexOf("train"), rows: tower ? 1 : rows.length, tower: tower ? 1 : 0 },
    prompt: TRAIN_PROMPT[head],
    a11yDescription: tower
      ? `Train Day! The toy train is nearly here, and Block Town needs a lookout tower by the track. Three ${say[0]!}. Choose the tower that stays up when the board wobbles.`
      : `Train Day! Build the train car, one part from each row: ${say.join("; ")}. ${rows.length === 1 ? "Choose the wheels." : "Choose one in each row, then press Ready, and the train does a lap of Block Town."}`,
  };
}

// ---------------------------------------------------------------- the tutorial (authored)

/** The guided first item: three towers, the extreme contrasts (big-first, big on top, a ball at the bottom). */
export const tutorialPick = (rng: Rng) => pickExercise(0, rng, 0, { n: 3 }, undefined, { right: TUTORIAL_TOWER, wrong: ["M.L", "B.S"] });

// ---------------------------------------------------------------- dispatcher

export const generateBlockBuilders: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const p = BL_LEVELS[level]!;
  if (index % BAND === BAND - 1) return trainExercise(level, rng, index, band);
  const mode = p.kinds[(index % BAND) % p.kinds.length]!;
  switch (mode) {
    case "pick":
      return pickExercise(level, rng, index, p.pick, band);
    case "bottom":
      return bottomExercise(level, rng, index, p.bottom);
    case "stack":
      return stackExercise(level, rng, index, p.stack, band);
    case "steady":
      return steadyExercise(level, rng, index);
    case "rolls":
      return rollsExercise(level, rng, index, p.rolls, band);
    case "slide":
      return slideExercise(level, rng, index, band);
    case "sort":
      return sortExercise(level, rng, index, p.sort, band);
    case "job":
      return jobExercise(level, rng, index, band);
    case "every":
      return everyExercise(level, rng, index, band);
    case "problem":
      return problemExercise(level, rng, index, band);
    case "fix":
      return fixExercise(level, rng, index, band);
    case "both":
      return bothExercise(level, rng, index, p.fix, band);
    case "train":
      return trainExercise(level, rng, index, band);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "pick";
export const rollQ = (ex: Pick<Exercise, "params">): RollQ => ((ex.params?.q ?? 0) === 1 ? "stacks" : "rolls");
export const jobOf = (ex: Pick<Exercise, "params">): Job => JOBS[ex.params?.job ?? 0] ?? "roof";
export const problemOf = (ex: Pick<Exercise, "params">): Problem => PROBLEMS[ex.params?.p ?? 0] ?? "high";
export const friendOf = (ex: Pick<Exercise, "params">): Friend => FRIENDS[ex.params?.f ?? 0] ?? "Bobbo";
export const givenOf = (ex: Pick<Exercise, "objectKind">): Piece[] => towerOf(ex.objectKind);
export const isEasyBottom = (ex: Pick<Exercise, "params">) => (ex.params?.easy ?? 0) === 1;
export const stackColor = (ex: Pick<Exercise, "params">) => ex.params?.color ?? 0;
/** The answer's option art helpers. */
export const optionArt = (ex: Exercise, id: string): string | undefined => {
  const a = ex.answer;
  const list = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "sequence" ? a.pieces : a.kind === "match" ? a.items : [];
  return list.find((o) => o.id === id)?.art;
};
export { cap as capFirst, fill as fillFriend };
