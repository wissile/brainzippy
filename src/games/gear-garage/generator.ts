import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import {
  CRITERIA, CRIT_NAME, type Criterion, DESIGN_NAMES, type Design, KING, KIND_WORD, type Kind, type Loads, MODES, type Matrix, type Mode, type Run, TESTED, TEST_VARS, TRUSSES,
  type TestVar, type Truss, VAR_NAME, VAR_VALUES, bestPassing, chainRatio, cmp, compoundRatio, failsWhy, fmtQ, isHalfStep, isTop, isWhole, jointAt, jointWords, kindOf,
  lastTurn, median, memberShape, mul, passes, plain, q, solveTruss, sum, trussIx, val, weighted, TURN_WORD, type Turn, flip, add, kingRole,
  zeroReason, sweepTruss, isSymmetricLoad, totalLoad, benchFit, hubFits, tradeModules, compoundFit,
} from "./logic";

/**
 * Brix's Gear Garage — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/gear-garage.md. Spec: docs/curriculum/engineering.md §J3.
 *
 * A round is one day in the garage before Hill Climb Day: 7 items from the inner games unlocked so far, then Hill Climb
 * Day (an engine `closer`, R5a), so it always ends the round. Each level adds at most three new ideas (unit-tested
 * against IDEAS); no mode fills more than 4 of the 7 slots at level 0, 3 after.
 *
 *   Lv  new ideas                                                     Hill Climb Day rules
 *   0   meshed gears flip direction (2 gears) · the climb rule        climb
 *   1   longer trains (count the meshes) · gear turns · one member    climb
 *   2   speed vs turning force · fair tests · why repeat trials       climb
 *   3   idler gears · label every member · the mean                   climb
 *   4   chains · the decision matrix · flat trusses                   climb
 *   5   zero-force members · re-run a faulty trial · constraints      climb + flat speed
 *   6   compound gears · the rafter force · combine the best parts    climb + flat speed
 *   7   new weights · the hoist moves · don't drop a surprise         climb + flat speed + budget
 */
export const GG_AGES = [12, 14] as const;
export const SKILL = {
  gears: "engr.mech.gears",
  forces: "engr.struct.forces",
  fair: "engr.test.fair",
  data: "engr.test.data",
  matrix: "engr.design.matrix",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  direction: SKILL.gears, crank: SKILL.gears, turns: SKILL.gears, tradeoff: SKILL.gears, idler: SKILL.gears, compound: SKILL.gears, chain: SKILL.gears,
  member: SKILL.forces, label: SKILL.forces, zero: SKILL.forces, force: SKILL.forces, hoist: SKILL.forces,
  fair: SKILL.fair, trials: SKILL.fair, mean: SKILL.data, rerun: SKILL.data, drop: SKILL.data, combine: SKILL.data,
  total: SKILL.matrix, pick: SKILL.matrix, weights: SKILL.matrix,
  climb: SKILL.gears,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  direction: "Predict the direction of the last gear in a train of meshed gears from the number of meshes",
  crank: "Choose the input direction that turns the last gear of a train the required way",
  turns: "Work out how many turns a driven gear makes from the tooth counts of a meshed pair",
  tradeoff: "Explain the trade-off between speed and turning force in a gear pair",
  idler: "Explain that an idler gear changes direction but not the speed ratio",
  compound: "Work out the output of a two-stage compound gear train by multiplying the stage ratios",
  chain: "Predict the direction and speed of chained sprockets and choose a gear for climbing",
  member: "Identify whether a truss member is in tension or compression",
  label: "Label every member of a truss as in tension, in compression or carrying no force",
  zero: "Find a zero-force member from the joints of a truss",
  force: "Work out the force in a sloping rafter of a king post truss from joint equilibrium",
  hoist: "Predict how member forces change when a load moves to another joint",
  fair: "Choose a fair test that changes only the variable being tested",
  trials: "Explain why repeated trials and controlled variables make a test reliable",
  mean: "Find the mean of repeated trial results",
  rerun: "Re-run a trial with a logged fault and recalculate the mean",
  drop: "Re-run a surprising result to check it rather than dropping it",
  combine: "Combine the best-performing part from each single-feature test into a new design",
  total: "Calculate a design's weighted total in a decision matrix",
  pick: "Choose the best design with a weighted decision matrix, ruling out designs that fail a constraint",
  weights: "Predict how changing a criterion's weight changes the best design",
  climb: "Choose a rear sprocket that meets every rule for a hill climb",
};

export type Slot =
  | { mode: "direction" | "crank"; n: 2 | 3 | 5 }
  | { mode: "member"; flat: boolean }
  | { mode: "label"; set: "king" | "warren" | "any" }
  | { mode: "idler" | "chain" | "rerun"; v: number }
  | { mode: "pick"; constraint: boolean }
  | { mode: "climb"; rules: 1 | 2 | 3 }
  | { mode: "turns" | "tradeoff" | "compound" | "zero" | "force" | "hoist" | "fair" | "trials" | "mean" | "drop" | "combine" | "total" | "weights" };

/** New ideas per level (unit-tested: ≤ 3 per level; every slot practises only ideas already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["direction", "climb"],
  ["train", "turns", "member"],
  ["tradeoff", "fair", "trials"],
  ["idler", "label", "mean"],
  ["chain", "matrix", "flat"],
  ["zero", "rerun", "constraint"],
  ["compound", "force", "combine"],
  ["weights", "hoist", "drop"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "direction": case "crank": return s.n > 2 ? ["direction", "train"] : ["direction"];
    case "member": return s.flat ? ["member", "flat"] : ["member"];
    case "label": return s.set === "king" ? ["label"] : s.set === "warren" ? ["label", "flat"] : ["label", "flat", "zero"];
    case "chain": return s.v === 2 ? ["chain", "climb"] : ["chain"];
    case "total": return ["matrix"];
    case "pick": return s.constraint ? ["matrix", "constraint"] : ["matrix"];
    case "climb": return s.rules === 1 ? ["climb"] : ["climb", "constraint"];
    case "rerun": return ["rerun"];
    default: return [s.mode];
  }
}

const S = (mode: Slot["mode"], extra: object = {}) => ({ mode, ...extra }) as Slot;
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Gear Bench: meshed gears flip direction; the climb rule on Hill Climb Day", slots: [S("direction", { n: 2 }), S("crank", { n: 2 }), S("direction", { n: 2 }), S("crank", { n: 2 }), S("direction", { n: 2 }), S("crank", { n: 2 }), S("direction", { n: 2 }), S("climb", { rules: 1 })] },
  { label: "Roof Truss opens: tension or compression; gear turns from teeth; longer trains", slots: [S("direction", { n: 3 }), S("turns"), S("member", { flat: false }), S("crank", { n: 3 }), S("turns"), S("member", { flat: false }), S("direction", { n: 2 }), S("climb", { rules: 1 })] },
  { label: "Test Track opens: fair tests and repeated trials; speed or turning force", slots: [S("tradeoff"), S("fair"), S("turns"), S("trials"), S("member", { flat: false }), S("tradeoff"), S("fair"), S("climb", { rules: 1 })] },
  { label: "Idler gears; label every member of the king post truss; the mean of three trials", slots: [S("idler", { v: 0 }), S("direction", { n: 5 }), S("label", { set: "king" }), S("mean"), S("fair"), S("idler", { v: 1 }), S("mean"), S("climb", { rules: 1 })] },
  { label: "Design Review opens: weighted totals and picks; chains and sprockets; Pratt, Howe and Warren trusses", slots: [S("chain", { v: 0 }), S("member", { flat: true }), S("label", { set: "warren" }), S("mean"), S("total"), S("pick", { constraint: false }), S("chain", { v: 1 }), S("climb", { rules: 1 })] },
  { label: "Zero-force members; re-run a faulty trial; constraints rule designs out", slots: [S("chain", { v: 2 }), S("idler", { v: 0 }), S("zero"), S("label", { set: "any" }), S("rerun", { v: 0 }), S("pick", { constraint: true }), S("rerun", { v: 1 }), S("climb", { rules: 2 })] },
  { label: "Compound gears; the force in a rafter; combine the best parts from each test", slots: [S("compound"), S("force"), S("combine"), S("zero"), S("total"), S("pick", { constraint: true }), S("chain", { v: 1 }), S("climb", { rules: 2 })] },
  { label: "New weights change the winner; the hoist moves; a surprising trial is re-run, not dropped", slots: [S("weights"), S("hoist"), S("drop"), S("compound"), S("force"), S("combine"), S("idler", { v: 1 }), S("climb", { rules: 3 })] },
];
export const GG_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

// ---------------------------------------------------------------- pools dealt without repeats in a round

/**
 * Every slot draws from a pool (`poolKey`). A round deals one shuffle of each pool (seeded by `band.round`, the same in
 * every band), and each slot's ordinal among that pool's slots in the whole level table picks from it, so no two slots
 * of a round (in any band the round can reach) share a gear set, truss + load, data table or matrix (unit-tested).
 */
export function poolKey(s: Slot): string {
  switch (s.mode) {
    case "direction": case "crank": return `train${s.n}`;
    case "member": return s.flat ? "memberFlat" : "memberKing";
    case "label": return `label-${s.set}`;
    case "idler": return "idler";
    case "chain": return s.v === 2 ? "hill" : "chain";
    case "rerun": return "rerun";
    case "pick": return s.constraint ? "pickC" : "pick";
    case "climb": return `climb${s.rules}`;
    case "mean": case "drop": return "trials3";
    default: return s.mode;
  }
}
export const POOL_SLOTS: Record<string, string[]> = {};
LEVELS.forEach((l, lv) => l.slots.forEach((s, i) => (POOL_SLOTS[poolKey(s)] ??= []).push(`${lv}:${i}`)));
interface Ctx { lv: number; index: number; band?: GeneratorBand }
function dealt(rng: Rng, ctx: Ctx, key: string, n: number): number {
  const k = (POOL_SLOTS[key] ?? []).indexOf(`${ctx.lv}:${ctx.index % BAND}`);
  if (ctx.band?.round === undefined || k < 0) return rng.int(0, n - 1);
  return createRng(hashSeed(ctx.band.round, "gg", key)).shuffle(Array.from({ length: n }, (_, i) => i))[k % n]!;
}
/** A fixed pool built once from a fixed seed: `make` proposes a candidate (or null), duplicates (by `key`) are skipped. */
function buildPool<T>(name: string, size: number, make: (r: Rng) => T | null, key: (t: T) => string): T[] {
  const r = createRng(hashSeed("gg-pool", name));
  const out: T[] = [];
  const seen = new Set<string>();
  for (let guard = 0; out.length < size && guard < 200_000; guard++) {
    const t = make(r);
    if (!t) continue;
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  if (out.length < size) throw new Error(`pool ${name}: only ${out.length} of ${size}`);
  return out;
}

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: GG_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode],
  objectKind: GAME_KIND[mode], variety: GAME_KIND[mode],
});
const GAME_KIND: Record<Mode, string> = {
  direction: "gears", crank: "gears", turns: "gears", tradeoff: "gears", idler: "gears", compound: "gears", chain: "gears",
  member: "truss", label: "truss", zero: "truss", force: "truss", hoist: "truss",
  fair: "track", trials: "track", mean: "track", rerun: "track", drop: "track", combine: "track",
  total: "review", pick: "review", weights: "review", climb: "climb",
};
/** All numbers labelled as game numbers or example loads (unit-tested). */
export const GAME_NUMBERS = "Game numbers.";
export const IDEAL = "Ideal gears: no friction losses.";
export const LETTER = ["A", "B", "C", "D", "E"] as const;

// ------------------------------------------------------------------------------------------------ Gear Bench

/** Tooth counts on the bench (10–48; every gear has the same tooth size, so meshing gears sit T₁ + T₂ apart). */
export const TEETH = [10, 12, 15, 16, 18, 20, 24, 30, 36, 40, 45, 48] as const;
export interface Train { teeth: number[]; driver: Turn }
/** Every gear of a straight train (crank on A) holds its printed tooth count inside its hub. */
export const trainFits = (teeth: readonly number[]) => { const { module } = benchFit(teeth); return teeth.every((t) => hubFits(t, module)); };
const trainPool = (n: number) =>
  buildPool<Train>(`train${n}`, 60, (r) => {
    const teeth = Array.from({ length: n }, () => r.pick(TEETH));
    for (let i = 0; i + 1 < n; i++) if (teeth[i] === teeth[i + 1]) return null;
    if (teeth.reduce((s, t) => s + t, 0) > 32 * n + 40) return null; // fits the bench
    if (!trainFits(teeth)) return null; // every tooth count fits inside its hub, crank included
    return { teeth, driver: r.chance(0.5) ? "cw" : "ccw" };
  }, (t) => `${t.teeth.join(",")}:${t.driver}`);
export const TRAINS: Record<number, Train[]> = { 2: trainPool(2), 3: trainPool(3), 5: trainPool(5) };
export const gearsText = (teeth: readonly number[]) => teeth.map((t, i) => `gear ${LETTER[i]}, ${t} teeth`).join("; ");
function trainA11y(t: Train, crank: boolean): string {
  return `A gear bench seen from the front: ${t.teeth.length} gears in a line, each meshing with the next: ${gearsText(t.teeth)}. Gear A is the driver, with the crank${crank ? "" : `, turning ${TURN_WORD[t.driver]}`}. No gears form a loop.`;
}
const DIR_OPTS = (last: string) => [opt("cw", "Clockwise"), opt("ccw", "Counterclockwise"), opt("none", `It doesn't turn: ${last} is stuck`)];
function directionItem(rng: Rng, s: { n: 2 | 3 | 5 }, id: string, seed: number, ctx: Ctx): Item {
  const pool = TRAINS[s.n]!;
  const t = pool[dealt(rng, ctx, `train${s.n}`, pool.length)]!;
  const last = LETTER[s.n - 1]!;
  return {
    ...base(seed, "direction", id),
    answer: { kind: "choice", correct: lastTurn(t.driver, s.n), options: rng.shuffle(DIR_OPTS(`gear ${last}`)) },
    params: { m: m("direction"), n: s.n, d: t.driver === "cw" ? 0 : 1, ...Object.fromEntries(t.teeth.map((x, i) => [`t${i}`, x])) },
    prompt: { line: "gg.prompt.direction", text: `The crank turns gear A ${TURN_WORD[t.driver]}. Which way does gear ${last} turn?` },
    a11yDescription: trainA11y(t, false),
  };
}
function crankItem(rng: Rng, s: { n: 2 | 3 | 5 }, id: string, seed: number, ctx: Ctx): Item {
  const pool = TRAINS[s.n]!;
  const t = pool[dealt(rng, ctx, `train${s.n}`, pool.length)]!;
  const last = LETTER[s.n - 1]!;
  // the required output direction is drawn as an arrow on the last gear; the driver's own arrow is unknown
  const want: Turn = lastTurn(t.driver, s.n);
  return {
    ...base(seed, "crank", id),
    answer: { kind: "choice", correct: t.driver, options: rng.shuffle([opt("cw", "Turn the crank clockwise"), opt("ccw", "Turn the crank counterclockwise"), opt("either", `Either way: gear ${last} turns ${TURN_WORD[want]} both ways`)]) },
    params: { m: m("crank"), n: s.n, d: t.driver === "cw" ? 0 : 1, w: want === "cw" ? 0 : 1, ...Object.fromEntries(t.teeth.map((x, i) => [`t${i}`, x])) },
    prompt: { line: "gg.prompt.crank", text: `Gear ${last} must turn ${TURN_WORD[want]}, as its arrow shows. Which way should the crank turn gear A?` },
    a11yDescription: `${trainA11y(t, true)} An arrow on gear ${last} shows it must turn ${TURN_WORD[want]}.`,
  };
}

interface Pair { tin: number; tout: number; k: number }
/** Typical wrong turn counts for a meshed pair (the generator keeps each distinct from the answer). */
export function turnsSlips(tin: number, tout: number, k: number): { value: number; why: string }[] {
  return [
    { value: (k * tout) / tin, why: "invert" },
    { value: k, why: "same" },
    { value: tin / tout, why: "once" },
  ];
}
const distinct = (answer: number, slips: readonly { value: number }[]) =>
  slips.every((x) => Math.abs(x.value - answer) > 0.4) && slips.every((x, i) => slips.every((y, j) => j <= i || Math.abs(x.value - y.value) > 0.4));
export const TURNS_POOL: Pair[] = buildPool<Pair>("turns", 40, (r) => {
  const tin = r.pick(TEETH), tout = r.pick(TEETH), k = r.int(2, 6);
  if (tin === tout || !trainFits([tin, tout])) return null;
  const a = q(k * tin, tout);
  if (!isWhole(a) || val(a) > 30 || val(a) < 1) return null;
  if (!distinct(val(a), turnsSlips(tin, tout, k))) return null;
  return { tin, tout, k };
}, (x) => `${x.tin}-${x.tout}-${x.k}`);
function turnsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = TURNS_POOL[dealt(rng, ctx, "turns", TURNS_POOL.length)]!;
  const ans = val(q(x.k * x.tin, x.tout));
  return {
    ...base(seed, "turns", id),
    answer: { kind: "numeric", value: ans, tolerance: 0.01 },
    params: { m: m("turns"), ti: x.tin, to: x.tout, k: x.k },
    prompt: { line: "gg.prompt.turns", text: `The ${x.tin}-tooth driver turns ${x.k} times. How many times does the ${x.tout}-tooth gear turn?` },
    a11yDescription: `Two meshed gears: gear A, the driver, ${x.tin} teeth, turns ${x.k} times; gear B, ${x.tout} teeth. Type how many times gear B turns, then press Done.`,
  };
}

/** Three pairs (driver → driven); exactly one has the largest (or smallest) T_out / T_in. */
export interface Trade { pairs: [number, number][]; ask: "force" | "speed" }
const TRADE_CANDIDATES: Trade[] = buildPool<Trade>("tradeoff", 400, (r) => {
  // 15–36 teeth and a + b ≤ 54, so each pair fits a third of the bench with readable tooth counts
  const T = TEETH.filter((t) => t >= 15 && t <= 36);
  const pairs: [number, number][] = Array.from({ length: 3 }, () => [r.pick(T), r.pick(T)] as [number, number]);
  if (pairs.some(([a, b]) => a === b || a + b > 54)) return null;
  const ratios = pairs.map(([a, b]) => q(b, a));
  if (ratios.some((x, i) => ratios.some((y, j) => j > i && cmp(x, y) === 0))) return null;
  const mods = tradeModules(pairs);
  if (!pairs.every(([a, b], i) => hubFits(a, mods[i]!) && hubFits(b, mods[i]!))) return null; // counts fit their hubs
  return { pairs, ask: r.chance(0.5) ? "force" : "speed" };
}, (t) => `${t.pairs.map((x) => x.join("/")).join(",")}:${t.ask}`);
export const tradeBest = (t: Pick<Trade, "pairs" | "ask">) => {
  const r = t.pairs.map(([a, b]) => val(q(b, a)));
  const target = t.ask === "force" ? Math.max(...r) : Math.min(...r);
  return r.indexOf(target);
};
/** The pair with the biggest driven gear is not the answer (the ratio decides, not the size). */
export const tradeTrap = (t: Pick<Trade, "pairs" | "ask">) => {
  const big = Math.max(...t.pairs.map(([, b]) => b));
  return !t.pairs.some(([, b], i) => b === big && i === tradeBest(t));
};
/** 30 items, half of them force items where the biggest driven gear is a trap (review M2: no "biggest gear wins" cue). */
export const TRADE_POOL: Trade[] = (() => {
  const forceTraps = TRADE_CANDIDATES.filter((t) => t.ask === "force" && tradeTrap(t)).slice(0, 10);
  const rest = TRADE_CANDIDATES.filter((t) => !forceTraps.includes(t)).slice(0, 30 - forceTraps.length);
  return createRng(hashSeed("gg-pool", "tradeoff-mix")).shuffle([...forceTraps, ...rest]);
})();
function tradeoffItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const t = TRADE_POOL[dealt(rng, ctx, "tradeoff", TRADE_POOL.length)]!;
  const best = tradeBest(t);
  const names = ["Pair 1", "Pair 2", "Pair 3"];
  return {
    ...base(seed, "tradeoff", id),
    answer: { kind: "choice", correct: `p${best}`, options: t.pairs.map(([a, b], i) => opt(`p${i}`, `${names[i]}: ${a} teeth drive ${b} teeth`)) },
    params: { m: m("tradeoff"), ask: t.ask === "force" ? 0 : 1, ...Object.fromEntries(t.pairs.flatMap(([a, b], i) => [[`a${i}`, a], [`b${i}`, b]])) },
    prompt: t.ask === "force"
      ? { line: "gg.prompt.force", text: "Which pair gives its driven gear the most turning force? (Ideal gears.)" }
      : { line: "gg.prompt.speed", text: "Which pair makes its driven gear turn the fastest? (Ideal gears.)" },
    a11yDescription: `Three gear pairs on the bench. ${t.pairs.map(([a, b], i) => `${names[i]}: a ${a}-tooth driver meshes with a ${b}-tooth driven gear`).join(". ")}. Each driver turns at the same speed with the same turning force. ${IDEAL}`,
  };
}

interface Idl { tin: number; tid: number; tout: number; k: number }
export function idlerSlips(x: Idl): { value: number; why: string }[] {
  return [
    { value: (x.k * x.tin) / x.tid, why: "idler" },
    { value: (x.k * x.tid) / x.tout, why: "idler" },
    { value: (x.k * x.tout) / x.tin, why: "invert" },
    { value: x.k, why: "same" },
  ];
}
export const IDLER_POOL: Idl[] = buildPool<Idl>("idler", 40, (r) => {
  const tin = r.pick(TEETH), tid = r.pick(TEETH), tout = r.pick(TEETH), k = r.int(2, 6);
  if (new Set([tin, tid, tout]).size < 3 || tin + 2 * tid + tout > 150 || !trainFits([tin, tid, tout])) return null;
  const a = q(k * tin, tout);
  if (!isWhole(a) || val(a) > 30) return null;
  if (!distinct(val(a), idlerSlips({ tin, tid, tout, k }).filter((s, i, all) => all.findIndex((y) => y.why === s.why && Math.abs(y.value - s.value) < 1e-9) === i))) return null;
  return { tin, tid, tout, k };
}, (x) => `${x.tin}-${x.tid}-${x.tout}-${x.k}`);
function idlerItem(rng: Rng, v: number, id: string, seed: number, ctx: Ctx): Item {
  const x = IDLER_POOL[dealt(rng, ctx, "idler", IDLER_POOL.length)]!;
  const a11y = `Three gears in a line: gear A, the driver, ${x.tin} teeth; gear B, the idler, ${x.tid} teeth; gear C, ${x.tout} teeth. A meshes with B, and B meshes with C.`;
  if (v === 1)
    return {
      ...base(seed, "idler", id),
      answer: { kind: "choice", correct: "dir", options: rng.shuffle([opt("dir", "Only which way gear C turns"), opt("speed", "How fast gear C turns"), opt("nothing", "Nothing at all: it just fills the gap")]) },
      params: { m: m("idler"), v: 1, ti: x.tin, tid: x.tid, to: x.tout, k: x.k },
      prompt: { line: "gg.prompt.idler", text: `Gear B, the idler, sits between gears A and C. Compared with A meshing straight with C, what does the idler change?` },
      a11yDescription: `${a11y} Compare it with A meshing straight with C.`,
    };
  return {
    ...base(seed, "idler", id),
    answer: { kind: "numeric", value: val(q(x.k * x.tin, x.tout)), tolerance: 0.01 },
    params: { m: m("idler"), v: 0, ti: x.tin, tid: x.tid, to: x.tout, k: x.k },
    prompt: { line: "gg.prompt.idlerTurns", text: `The ${x.tin}-tooth driver turns ${x.k} times. How many times does the ${x.tout}-tooth gear C turn?` },
    a11yDescription: `${a11y} The driver turns ${x.k} times. Type how many times gear C turns, then press Done.`,
  };
}

interface Comp { a: number; b: number; c: number; d: number; k: number }
export function compoundSlips(x: Comp): { value: number; why: string }[] {
  const r1 = q(x.a, x.b), r2 = q(x.c, x.d);
  return [
    { value: val(mul(q(x.k), add(r1, r2))), why: "added" },
    { value: val(mul(q(x.k), r1)), why: "stage" },
    { value: val(mul(q(x.k), r2)), why: "stage" },
    { value: val(mul(q(x.k), q(x.d * x.b, x.c * x.a))), why: "invert" },
  ];
}
export const COMPOUND_POOL: Comp[] = buildPool<Comp>("compound", 30, (r) => {
  const a = r.pick(TEETH), b = r.pick(TEETH), c = r.pick(TEETH), d = r.pick(TEETH), k = r.int(1, 4);
  if (a === b || c === d || b === c) return null;
  { const { module } = compoundFit(a, b, c, d); if (![a, d].every((t) => hubFits(t, module))) return null; } // A's and D's printed counts fit their hubs
  const r1 = q(a, b), r2 = q(c, d);
  if (!isHalfStep(r1) || !isHalfStep(r2)) return null; // stage ratios whole or halves
  const tot = compoundRatio(a, b, c, d);
  const ans = mul(q(k), tot);
  if (!isWhole(ans) || val(ans) < 2 || val(ans) > 36) return null;
  if (val(r1) === 1 || val(r2) === 1) return null;
  const slips = compoundSlips({ a, b, c, d, k });
  if (slips.some((s) => Math.abs(s.value - val(ans)) < 0.4)) return null;
  // slips of different kinds stay apart, so each is diagnosed as itself
  if (slips.some((x, i) => slips.some((y, j) => j > i && x.why !== y.why && Math.abs(x.value - y.value) < 0.4))) return null;
  return { a, b, c, d, k };
}, (x) => `${x.a}-${x.b}-${x.c}-${x.d}-${x.k}`);
function compoundItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = COMPOUND_POOL[dealt(rng, ctx, "compound", COMPOUND_POOL.length)]!;
  const ans = val(mul(q(x.k), compoundRatio(x.a, x.b, x.c, x.d)));
  return {
    ...base(seed, "compound", id),
    answer: { kind: "numeric", value: ans, tolerance: 0.01 },
    params: { m: m("compound"), a: x.a, b: x.b, c: x.c, d: x.d, k: x.k },
    prompt: { line: "gg.prompt.compound", text: `Gear A (${x.a} teeth) turns ${x.k} time${x.k === 1 ? "" : "s"}. B (${x.b}) and C (${x.c}) are fixed on one shaft; C drives D (${x.d}). How many times does D turn?` },
    a11yDescription: `A compound gear train, seen from the side. Stage 1: gear A, the driver, ${x.a} teeth, meshes with gear B, ${x.b} teeth. Gear C, ${x.c} teeth, is fixed on the same shaft as B, so B and C turn together. Stage 2: gear C meshes with gear D, ${x.d} teeth. Gear A turns ${x.k} time${x.k === 1 ? "" : "s"}.`,
  };
}

/** Chain: front and rear sprocket teeth with F / R whole or a half, at least 1 (as on a kart or bike). */
interface Chn { f: number; r: number }
export const FRONTS = [24, 30, 36, 42, 48] as const;
export const REARS = [12, 14, 16, 18, 20, 24, 28, 32, 36] as const;
export const CHAIN_POOL: Chn[] = buildPool<Chn>("chain", 12, (r) => {
  const f = r.pick(FRONTS), rr = r.pick(REARS);
  const x = chainRatio(f, rr);
  if (!isHalfStep(x) || val(x) < 1.5 || val(x) > 4) return null;
  return { f, r: rr };
}, (x) => `${x.f}-${x.r}`);
interface Hill { f: number; rears: [number, number, number] }
export const HILL_POOL: Hill[] = buildPool<Hill>("hill", 20, (r) => {
  const f = r.pick(FRONTS);
  const rears = r.shuffle([...REARS]).slice(0, 3).sort((a, b) => a - b) as [number, number, number];
  if (rears[2] - rears[0] < 8) return null;
  return { f, rears };
}, (h) => `${h.f}-${h.rears.join(",")}`);
function chainItem(rng: Rng, v: number, id: string, seed: number, ctx: Ctx): Item {
  if (v === 2) {
    const h = HILL_POOL[dealt(rng, ctx, "hill", HILL_POOL.length)]!;
    return {
      ...base(seed, "chain", id),
      answer: { kind: "choice", correct: `r${h.rears[2]}`, options: rng.shuffle(h.rears.map((t) => opt(`r${t}`, `The ${t}-tooth rear sprocket`))) },
      params: { m: m("chain"), v: 2, f: h.f, r0: h.rears[0], r1: h.rears[1], r2: h.rears[2] },
      prompt: { line: "gg.prompt.hill", text: `The front sprocket has ${h.f} teeth. Which rear sprocket makes the kart easiest to pedal up the hill?` },
      a11yDescription: `A kart's chain drive: the pedals turn a ${h.f}-tooth front sprocket, and the chain can run on one of three rear sprockets on the wheel: ${h.rears.join(", ")} teeth.`,
    };
  }
  const c = CHAIN_POOL[dealt(rng, ctx, "chain", CHAIN_POOL.length)]!;
  const ratio = chainRatio(c.f, c.r);
  const a11y = `A kart's chain drive: the pedals turn a ${c.f}-tooth front sprocket; a chain wraps around it and around a ${c.r}-tooth rear sprocket fixed to the back wheel.`;
  if (v === 0) {
    const d: Turn = rng.chance(0.5) ? "cw" : "ccw";
    return {
      ...base(seed, "chain", id),
      answer: { kind: "choice", correct: d, options: rng.shuffle(DIR_OPTS("the rear sprocket")) },
      params: { m: m("chain"), v: 0, f: c.f, r: c.r, d: d === "cw" ? 0 : 1 },
      prompt: { line: "gg.prompt.chain", text: `The pedals turn the front sprocket ${TURN_WORD[d]}. Which way does the rear sprocket turn?` },
      a11yDescription: `${a11y} The front sprocket turns ${TURN_WORD[d]}.`,
    };
  }
  return {
    ...base(seed, "chain", id),
    answer: { kind: "numeric", value: val(ratio), tolerance: 0.01 },
    params: { m: m("chain"), v: 1, f: c.f, r: c.r },
    prompt: { line: "gg.prompt.chainTurns", text: `Front sprocket ${c.f} teeth, rear sprocket ${c.r} teeth. How many times does the wheel turn for one turn of the pedals? (A half is .5)` },
    a11yDescription: `${a11y} Type how many times the wheel turns for one turn of the pedals (a decimal or a fraction such as 3/2), then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Roof Truss

export const LOADS = [8, 16, 24, 32] as const;
/** Load cases per truss: one joint, every bottom joint, every top joint, or every inner joint (unit-tested: each solves). */
export function loadCases(t: Truss): { id: string; joints: string[] }[] {
  const inner = t.joints.filter((j) => j.id !== t.pin && j.id !== t.roller).map((j) => j.id);
  const bottom = inner.filter((j) => !isTop(t, j)), top = inner.filter((j) => isTop(t, j));
  const out = inner.map((j) => ({ id: j, joints: [j] }));
  if (bottom.length > 1) out.push({ id: "bottom", joints: bottom });
  if (top.length > 1) out.push({ id: "top", joints: top });
  if (bottom.length && top.length) out.push({ id: "all", joints: inner });
  return out;
}
export const loadsOf = (_t: Truss, joints: readonly string[], kN: number): Loads => Object.fromEntries(joints.map((j) => [j, kN]));
export const loadText = (t: Truss, joints: readonly string[], kN: number) =>
  joints.length === 1 ? `${kN} kN hangs at ${jointWords(t, joints[0]!)} (${joints[0]})` : `${kN} kN hangs at each of joints ${joints.join(", ")}`;
/** The member's description for screen readers: "Member AC, from the left support up to the apex, sloping". */
export function memberWords(t: Truss, id: string): string {
  const mb = t.members.find((x) => x.id === id)!;
  const a = jointAt(t, mb.a), b = jointAt(t, mb.b);
  const [lo, hi] = a.y < b.y || (a.y === b.y && a.x < b.x) ? [mb.a, mb.b] : [mb.b, mb.a];
  const way = a.y === b.y ? "across to" : "up to";
  return `Member ${id}, from ${jointWords(t, lo)} ${way} ${jointWords(t, hi)}, ${memberShape(t, mb)}`;
}
export const trussA11y = (t: Truss, joints: readonly string[], kN: number) =>
  `${t.name}, pin-jointed, with a pin support at A on the left and a roller at B on the right. Example loads: ${loadText(t, joints, kN)}. Members: ${t.members.map((x) => memberWords(t, x.id)).join("; ")}. In this model, members are joined by pins and loads sit on the joints; the members' own weight is ignored.`;

/** Why a member carries no force: the world's one zero rule, read at one joint (logic.ts; null when it doesn't show it). */
export { zeroReason, sweepTruss, isSymmetricLoad };

interface TCase { tr: number; lc: number; kN: number }
/** Solutions are linear in the load: each truss + load case is solved once for 1 kN and scaled (unit-tested against a direct solve). */
const SOLVED = new Map<string, ReturnType<typeof solveTruss>>();
const caseOf = (x: TCase) => {
  const t = TRUSSES[x.tr]!;
  const c = loadCases(t)[x.lc]!;
  const loads = loadsOf(t, c.joints, x.kN);
  const key = `${x.tr}:${x.lc}`;
  let unit = SOLVED.get(key);
  if (!unit) SOLVED.set(key, (unit = solveTruss(t, loadsOf(t, c.joints, 1))));
  const k = q(x.kN);
  const sol = {
    force: Object.fromEntries(Object.entries(unit.force).map(([m, f]) => [m, mul(f, k)])),
    reaction: { px: mul(unit.reaction.px, k), py: mul(unit.reaction.py, k), ry: mul(unit.reaction.ry, k) },
  };
  return { t, c, loads, sol };
};
export const trussCase = caseOf;
/** Sign pattern and size per member at 1 kN (cached per truss + load case; pools read this, never re-solving). */
const UNIT = new Map<string, { kinds: Record<string, Kind>; mag: Record<string, number> }>();
function unitCase(tr: number, lc: number) {
  const key = `${tr}:${lc}`;
  let u = UNIT.get(key);
  if (!u) {
    const { sol } = caseOf({ tr, lc, kN: 1 });
    u = { kinds: Object.fromEntries(Object.entries(sol.force).map(([m, f]) => [m, kindOf(f)])), mag: Object.fromEntries(Object.entries(sol.force).map(([m, f]) => [m, Math.abs(val(f))])) };
    UNIT.set(key, u);
  }
  return u;
}
const FLAT = ["pratt2", "howe2", "pratt3", "pratt3m", "howe3", "howe3m", "warren"].map(trussIx);
/**
 * Only cases a learner can work out (review H1, H2): loads mirror-symmetric (each support pushes up half the total, so
 * no moments are needed), every member settled joint by joint from a support (`sweepTruss`), and every member with no
 * force shown by the world's zero rule (`zeroReason`); a zero that holds only by symmetry is never asked.
 */
const workable = (x: { tr: number; lc: number }) => {
  const t = TRUSSES[x.tr]!, c = loadCases(t)[x.lc]!;
  const loads = loadsOf(t, c.joints, 1);
  if (!isSymmetricLoad(t, loads) || !sweepTruss(t, loads)) return false;
  const u = unitCase(x.tr, x.lc);
  return Object.keys(u.kinds).every((m) => u.kinds[m] !== "Z" || zeroReason(t, loads, m));
};
const allCases = (trs: readonly number[]): TCase[] =>
  trs.flatMap((tr) => loadCases(TRUSSES[tr]!).flatMap((_, lc) => (workable({ tr, lc }) ? LOADS.map((kN) => ({ tr, lc, kN })) : [])));
interface MCase extends TCase { mb: string }
const memberCases = (trs: readonly number[]): MCase[] =>
  allCases(trs).flatMap((x) => Object.entries(unitCase(x.tr, x.lc).mag).filter(([, f]) => f * x.kN >= 1).map(([mb]) => ({ ...x, mb })));
const spread = <T,>(name: string, xs: T[], n: number) => createRng(hashSeed("gg-pool", name)).shuffle(xs).slice(0, n);
/** Truss pools are built on first use (each needs dozens of exact solves), so loading the world stays light. */
const lazy = <T,>(f: () => T) => {
  let v: T | undefined;
  return () => (v ??= f());
};
export const MEMBER_KING = lazy(() => spread("memberKing", memberCases([trussIx("king")]), 40));
export const MEMBER_FLAT = lazy(() => spread("memberFlat", memberCases(FLAT), 40));
const zeros = (x: TCase) => Object.values(unitCase(x.tr, x.lc).kinds).filter((k) => k === "Z").length;
export const LABEL_POOLS: Record<"king" | "warren" | "any", () => TCase[]> = {
  king: lazy(() => allCases([trussIx("king")]).filter((x) => zeros(x) === 0)),
  warren: lazy(() => allCases([trussIx("warren")]).filter((x) => zeros(x) === 0)),
  // a few zero members (each shown by the zero rule), never a truss where most members do nothing
  any: lazy(() => spread("labelAny", allCases(FLAT).filter((x) => zeros(x) >= 1 && zeros(x) <= Math.floor(TRUSSES[x.tr]!.members.length / 3)), 40)),
};
interface ZCase extends TCase { zero: string; others: [string, string] }
/** One zero member shown by the zero rule among the options (others in the truss may be zero too, but aren't offered). */
export const ZERO_POOL = lazy((): ZCase[] => spread("zero", allCases([trussIx("king"), ...FLAT]).flatMap((x) => {
  const t = TRUSSES[x.tr]!, u = unitCase(x.tr, x.lc);
  const zs = Object.keys(u.kinds).filter((mb) => u.kinds[mb] === "Z");
  const live = Object.keys(u.mag).filter((mb) => u.mag[mb]! * x.kN >= 1);
  if (!zs.length || live.length < 2) return [];
  const r = createRng(hashSeed("gg-zero", x.tr, x.lc, x.kN));
  const others = r.shuffle(live).slice(0, 2) as [string, string];
  void t;
  return [{ ...x, zero: r.pick(zs), others }];
}), 40));
/** Each support's upward push for the item's symmetric loads (half the total), shown on the board. */
export const supportPush = (x: TCase) => {
  const t = TRUSSES[x.tr]!;
  return totalLoad(loadsOf(t, loadCases(t)[x.lc]!.joints, x.kN)) / 2;
};

const KIND_OPTS = () => [opt("T", "Tension: it is stretched"), opt("C", "Compression: it is squeezed"), opt("Z", "No force")];
function memberItem(rng: Rng, flat: boolean, id: string, seed: number, ctx: Ctx): Item {
  const pool = (flat ? MEMBER_FLAT : MEMBER_KING)();
  const x = pool[dealt(rng, ctx, flat ? "memberFlat" : "memberKing", pool.length)]!;
  const { t, c, sol } = caseOf(x);
  return {
    ...base(seed, "member", id),
    answer: { kind: "choice", correct: kindOf(sol.force[x.mb]!), options: rng.shuffle(KIND_OPTS()) },
    params: { m: m("member"), tr: x.tr, lc: x.lc, kN: x.kN, mb: t.members.findIndex((y) => y.id === x.mb) },
    prompt: { line: "gg.prompt.member", text: `Member ${x.mb} is highlighted. With the load on, is it in tension, compression or carrying no force?` },
    a11yDescription: `${trussA11y(t, c.joints, x.kN)} The asked member is ${x.mb}.`,
  };
}
function labelItem(rng: Rng, set: "king" | "warren" | "any", id: string, seed: number, ctx: Ctx): Item {
  const pool = LABEL_POOLS[set]();
  const x = pool[dealt(rng, ctx, `label-${set}`, pool.length)]!;
  const { t, c, sol } = caseOf(x);
  return {
    ...base(seed, "label", id),
    answer: {
      kind: "match",
      pairs: Object.fromEntries(t.members.map((mb) => [mb.id, kindOf(sol.force[mb.id]!)])),
      items: t.members.map((mb) => opt(mb.id, mb.id)),
      targets: [opt("T", "Tension"), opt("C", "Compression"), opt("Z", "No force")],
    },
    params: { m: m("label"), tr: x.tr, lc: x.lc, kN: x.kN, set: ["king", "warren", "any"].indexOf(set) },
    prompt: { line: "gg.prompt.label", text: `Label every member: press it to switch between Tension, Compression and No force, then press Check.` },
    a11yDescription: trussA11y(t, c.joints, x.kN),
  };
}
function zeroItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const zp = ZERO_POOL();
  const x = zp[dealt(rng, ctx, "zero", zp.length)]!;
  const { t, c } = caseOf(x);
  const ix = (mb: string) => t.members.findIndex((y) => y.id === mb);
  return {
    ...base(seed, "zero", id),
    answer: { kind: "choice", correct: x.zero, options: rng.shuffle([x.zero, ...x.others].map((mb) => opt(mb, `Member ${mb}`))) },
    params: { m: m("zero"), tr: x.tr, lc: x.lc, kN: x.kN, z: ix(x.zero), o0: ix(x.others[0]), o1: ix(x.others[1]) },
    prompt: { line: "gg.prompt.zero", text: `Three members are highlighted: ${[x.zero, ...x.others].sort().join(", ")}. Which one carries no force?` },
    a11yDescription: `${trussA11y(t, c.joints, x.kN)} The three highlighted members are ${[x.zero, ...x.others].sort().join(", ")}.`,
  };
}
/** King post rafter force for an apex load P: 5P/8 compression (P a multiple of 8, so it is whole). */
export const rafterForce = (P: number) => q(5 * P, 8);
export function forceSlips(P: number): { value: number; why: string }[] {
  return [{ value: P / 2, why: "slope" }, { value: P, why: "share" }, { value: (3 * P) / 8, why: "tie" }, { value: (5 * P) / 4, why: "share" }];
}
function forceItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const P = LOADS[dealt(rng, ctx, "force", LOADS.length)]!;
  return {
    ...base(seed, "force", id),
    answer: { kind: "numeric", value: val(rafterForce(P)), tolerance: 0.01, unit: "kN" },
    params: { m: m("force"), tr: 0, lc: loadCases(KING).findIndex((c) => c.id === "C"), kN: P },
    prompt: { line: "gg.prompt.rafter", text: `The apex carries ${P} kN. What is the force in each rafter? (Each rafter is 5 long and rises 4.)` },
    a11yDescription: `${trussA11y(KING, ["C"], P)} Each rafter is 5 units long, 3 across and 4 up. Type the force in one rafter in kilonewtons, then press Done.`,
  };
}
interface Hoist { kN: number; rafter: string; tie: string }
export const HOIST_POOL: Hoist[] = LOADS.flatMap((kN) => ["AC", "BC"].flatMap((rafter) => ["AD", "DB"].map((tie) => ({ kN, rafter, tie }))));
function hoistItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = HOIST_POOL[dealt(rng, ctx, "hoist", HOIST_POOL.length)]!;
  const ix = (mb: string) => KING.members.findIndex((y) => y.id === mb);
  return {
    ...base(seed, "hoist", id),
    answer: { kind: "choice", correct: "CD", options: rng.shuffle([opt("CD", "Member CD, the king post"), opt(x.rafter, `Member ${x.rafter}, a rafter`), opt(x.tie, `Member ${x.tie}, half of the tie`)]) },
    params: { m: m("hoist"), tr: 0, kN: x.kN, r: ix(x.rafter), t: ix(x.tie) },
    prompt: { line: "gg.prompt.hoist", text: `The ${x.kN} kN kart hoist moves from the apex C down to the middle of the tie, D. Which member changes from no force to tension?` },
    a11yDescription: `King post truss: a pin support at A on the left, a roller at B on the right, the apex C, and D in the middle of the tie. Members AC and BC (rafters), AD and DB (the tie) and CD (the king post). Before: the ${x.kN} kN hoist hangs at the apex C. After: it hangs at D. Example loads; members are joined by pins.`,
  };
}

// ------------------------------------------------------------------------------------------------ Test Track

/** Fair-test items: three plans of two runs; exactly one changes only the tested variable. */
interface Fair { x: TestVar; base: Run; plans: Run[][]; kinds: ("fair" | "two" | "wrongvar")[]; other: TestVar[] }
const otherVal = (r: Rng, v: TestVar, cur: number) => {
  const n = VAR_VALUES[v].length;
  return (cur + r.int(1, n - 1)) % n;
};
export const FAIR_POOL: Fair[] = buildPool<Fair>("fair", 36, (r) => {
  const x = r.pick(TESTED);
  const b = Object.fromEntries(TEST_VARS.map((v) => [v, r.int(0, VAR_VALUES[v].length - 1)])) as Run;
  // the rider stays the Pedal-Bot in the fair plan (it pedals the same way every run)
  const bb = { ...b, rider: 0 };
  const fair: Run[] = [bb, { ...bb, [x]: otherVal(r, x, bb[x]) }];
  const y = r.pick(TEST_VARS.filter((v) => v !== x));
  const two: Run[] = [bb, { ...bb, [x]: otherVal(r, x, bb[x]), [y]: otherVal(r, y, bb[y]) }];
  const z = r.pick(TEST_VARS.filter((v) => v !== x));
  const wrong: Run[] = [bb, { ...bb, [z]: otherVal(r, z, bb[z]) }];
  const order = r.shuffle([0, 1, 2]);
  const all = [fair, two, wrong], kinds = ["fair", "two", "wrongvar"] as const;
  return { x, base: bb, plans: order.map((i) => all[i]!), kinds: order.map((i) => kinds[i]!), other: order.map((i) => (i === 1 ? y : i === 2 ? z : x)) };
}, (f) => JSON.stringify(f.plans));
export const FAIR_Q: Record<TestVar, (from: string, to: string) => string> = {
  tires: (a, b) => `Do ${b} tires climb farther than ${a} tires?`,
  sprocket: (a, b) => `Does a ${b.replace(" teeth", "-tooth")} rear sprocket climb farther than a ${a.replace(" teeth", "-tooth")} one?`,
  sandbags: (a, b) => `Does carrying ${b} sandbags instead of ${a} change the climb?`,
  hill: () => "",
  rider: () => "",
};
const PLAN = ["Plan 1", "Plan 2", "Plan 3"] as const;
const runText = (r: Run) => TEST_VARS.map((v) => `${VAR_NAME[v]} ${VAR_VALUES[v][r[v]]}`).join(", ");
function fairItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const f = FAIR_POOL[dealt(rng, ctx, "fair", FAIR_POOL.length)]!;
  const fi = f.kinds.indexOf("fair");
  const to = f.plans[fi]![1]![f.x];
  const question = FAIR_Q[f.x](VAR_VALUES[f.x][f.base[f.x]]!, VAR_VALUES[f.x][to]!);
  const params: Record<string, number> = { m: m("fair"), x: TEST_VARS.indexOf(f.x) };
  f.plans.forEach((pl, k) => pl.forEach((run, ri) => TEST_VARS.forEach((v, vi) => (params[`r${k}${ri}${vi}`] = run[v]))));
  f.kinds.forEach((k, i) => (params[`k${i}`] = ["fair", "two", "wrongvar"].indexOf(k)));
  f.other.forEach((v, i) => (params[`o${i}`] = TEST_VARS.indexOf(v)));
  return {
    ...base(seed, "fair", id),
    answer: { kind: "choice", correct: `plan${fi}`, options: PLAN.map((t, i) => opt(`plan${i}`, t)) },
    params,
    prompt: { line: "gg.prompt.fair", text: `${question} Which test plan is fair?` },
    a11yDescription: `Three test plans, each with two runs on the test hill. ${f.plans.map((pl, k) => `${PLAN[k]}: run 1, ${runText(pl[0]!)}; run 2, ${runText(pl[1]!)}`).join(". ")}.`,
  };
}
export const TRIALS_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "Why does Dabble run each test three times?", opts: { right: "To spot a fluke and get a more reliable result", stronger: "To make the kart stronger each time", biggest: "So we can keep the biggest number" } },
  { q: "Why does the Pedal-Bot pedal every test run instead of Brix?", opts: { right: "It pushes the same way every run, so who pedals isn't a second change", harder: "It pedals harder than Brix can", fewer: "So the test needs fewer runs" } },
  { q: "Two runs of the same kart gave 40 m and 47 m. What should Dabble do next?", opts: { right: "Run more trials and use the mean", best: "Report 47 m, the better run", first: "Report 40 m, because it came first" } },
];
function trialsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const v = dealt(rng, ctx, "trials", TRIALS_TEXT.length);
  const t = TRIALS_TEXT[v]!;
  return {
    ...base(seed, "trials", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, s))) },
    params: { m: m("trials"), v },
    prompt: { line: `gg.prompt.trials${v}`, text: t.q },
    a11yDescription: `Dabble's test clipboard. ${t.q} Choose the best answer.`,
  };
}
/** Three trial distances (whole meters, sum divisible by 3); about two thirds have mean ≠ median. */
export const TRIALS3: number[][] = buildPool<number[]>("trials3", 40, (r) => {
  const t = [r.int(30, 60), r.int(30, 60), r.int(30, 60)];
  if (new Set(t).size < 3 || sum(t) % 3 !== 0) return null;
  if (Math.max(...t) - Math.min(...t) > 12) return null;
  if (median(t) === sum(t) / 3 && r.chance(0.7)) return null;
  return t;
}, (t) => t.join(","));
export function meanSlips(t: readonly number[]): { value: number; why: string }[] {
  const out = [{ value: sum(t), why: "sum" }, { value: Math.max(...t), why: "max" }, { value: Math.min(...t), why: "min" }];
  if (median(t) !== sum(t) / 3) out.push({ value: median(t), why: "median" });
  return out;
}
const log = (t: readonly number[]) => t.map((x, i) => `trial ${i + 1}, ${x} m`).join("; ");
function meanItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const t = TRIALS3[dealt(rng, ctx, "trials3", TRIALS3.length)]!;
  return {
    ...base(seed, "mean", id),
    answer: { kind: "numeric", value: sum(t) / 3, tolerance: 0.01, unit: "m" },
    params: { m: m("mean"), t0: t[0]!, t1: t[1]!, t2: t[2]! },
    prompt: { line: "gg.prompt.mean", text: `Three trials of the same kart on Lookout Hill. What is the mean climb distance?` },
    a11yDescription: `Trial log, climb distance in meters (example test data): ${log(t)}. No faults were logged. Type the mean, then press Done.`,
  };
}
/** Re-run items: the noted (faulty) trial is the low result; the re-run makes the new sum divisible by 3. */
/**
 * Re-run items (review M1): the log note decides, not the size of the result. About half the faults lower the climb
 * (the noted trial is the lowest), a quarter raise it (the noted trial is the highest) and a quarter could go either way
 * (the noted trial looks normal), so "re-run the lowest" is not a rule that works; exactly one trial has a note.
 */
export const FAULTS = [
  { text: "the chain slipped off", effect: "low" },
  { text: "the brake was rubbing", effect: "low" },
  { text: "the Pedal-Bot's battery was low", effect: "low" },
  { text: "a sandbag fell off at the start, so the kart was lighter", effect: "high" },
  { text: "someone gave the kart a push at the start", effect: "high" },
  { text: "the measuring tape slipped", effect: "either" },
  { text: "the distance was read from the wrong mark", effect: "either" },
] as const;
interface Rerun { t: number[]; fault: number; x: number; note: number }
export const RERUN_POOL: Rerun[] = buildPool<Rerun>("rerun", 36, (r) => {
  const good = [r.int(38, 60), r.int(38, 60)];
  if (good[0] === good[1] || Math.abs(good[0]! - good[1]!) > 8) return null;
  const roll = r.next();
  const effect = roll < 0.5 ? "low" : roll < 0.75 ? "high" : "either";
  const bad = effect === "low" ? Math.min(...good) - r.int(12, 22) : effect === "high" ? Math.max(...good) + r.int(12, 20) : r.int(Math.min(...good) + 1, Math.max(...good) - 1);
  if (effect === "either" && (bad <= Math.min(...good) || bad >= Math.max(...good))) return null;
  const notes = FAULTS.map((f, i) => ({ f, i })).filter((x) => x.f.effect === effect);
  const note = r.pick(notes).i;
  const fault = r.int(0, 2);
  const t = [...good];
  t.splice(fault, 0, bad);
  const x = r.int(Math.min(...good) - 3, Math.max(...good) + 3);
  if ((good[0]! + good[1]! + x) % 3 !== 0 || t.includes(x)) return null;
  const ans = (good[0]! + good[1]! + x) / 3;
  const slips = rerunSlips({ t, fault, x });
  if (slips.some((y) => Math.abs(y.value - ans) < 0.5) || slips.some((y, i) => slips.some((z, j) => j > i && Math.abs(y.value - z.value) < 0.5))) return null;
  return { t, fault, x, note };
}, (z) => `${z.t.join(",")}:${z.fault}:${z.x}`);
export function rerunSlips(z: Pick<Rerun, "t" | "fault" | "x">): { value: number; why: string }[] {
  const good = z.t.filter((_, i) => i !== z.fault);
  return [
    { value: sum(z.t) / 3, why: "old" },
    { value: sum(good) + z.x, why: "sum" },
    { value: sum(good) / 2, why: "dropped" },
    { value: Math.max(z.x, ...good), why: "max" },
  ];
}
function rerunItem(rng: Rng, v: number, id: string, seed: number, ctx: Ctx): Item {
  const z = RERUN_POOL[dealt(rng, ctx, "rerun", RERUN_POOL.length)]!;
  const note = z.note;
  const k = z.fault + 1;
  const a11yLog = `Trial log, climb distance in meters (example test data): ${z.t.map((x, i) => `trial ${i + 1}, ${x} m${i === z.fault ? `, note: ${FAULTS[note]!.text}` : ""}`).join("; ")}.`;
  if (v === 0)
    return {
      ...base(seed, "rerun", id),
      answer: { kind: "choice", correct: `t${z.fault}`, options: [0, 1, 2].map((i) => opt(`t${i}`, `Re-run trial ${i + 1}`)) },
      params: { m: m("rerun"), v: 0, t0: z.t[0]!, t1: z.t[1]!, t2: z.t[2]!, f: z.fault, x: z.x, note },
      prompt: { line: "gg.prompt.rerun", text: "Dabble can re-run one trial before working out the mean. Which trial should be re-run?" },
      a11yDescription: a11yLog,
    };
  const good = z.t.filter((_, i) => i !== z.fault);
  return {
    ...base(seed, "rerun", id),
    answer: { kind: "numeric", value: (sum(good) + z.x) / 3, tolerance: 0.01, unit: "m" },
    params: { m: m("rerun"), v: 1, t0: z.t[0]!, t1: z.t[1]!, t2: z.t[2]!, f: z.fault, x: z.x, note },
    prompt: { line: "gg.prompt.rerunMean", text: `Trial ${k} had a fault, so it was re-run and climbed ${z.x} m. What's the mean now?` },
    a11yDescription: `${a11yLog} Trial ${k} was re-run: ${z.x} m. Type the new mean, then press Done.`,
  };
}
function dropItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const base3 = TRIALS3[dealt(rng, ctx, "trials3", TRIALS3.length)]!;
  const hi = rng.int(0, 2);
  const t = base3.map((x, i) => (i === hi ? Math.max(...base3) + rng.int(14, 20) : x));
  return {
    ...base(seed, "drop", id),
    answer: { kind: "choice", correct: "rerun", options: rng.shuffle([opt("rerun", "No: re-run the test to check it"), opt("big", "Yes: it's too big to be right"), opt("two", "Yes: use only the other two trials")]) },
    params: { m: m("drop"), t0: t[0]!, t1: t[1]!, t2: t[2]!, h: hi },
    prompt: { line: "gg.prompt.drop", text: `Trial ${hi + 1} climbed much farther than the others, and the log shows no fault. Should Dabble drop it?` },
    a11yDescription: `Trial log, climb distance in meters (example test data): ${log(t)}. No faults were logged.`,
  };
}
/** Combine: three single-part tests; the best part in each comes from a different design. */
export const PART_TESTS = [
  { part: "tires", title: "Tire test", measure: "climb distance (m)", better: "high" as const },
  { part: "frame", title: "Frame test", measure: "frame weight (kg)", better: "low" as const },
  { part: "brakes", title: "Brake test", measure: "stopping distance (m)", better: "low" as const },
] as const;
interface Comb { vals: number[][] } // vals[test][design]
export const COMBINE_POOL: Comb[] = buildPool<Comb>("combine", 30, (r) => {
  const ranges = [[38, 56], [9, 16], [4, 11]] as const;
  const vals = ranges.map(([lo, hi]) => {
    const xs = r.shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, 3);
    return xs;
  });
  const best = vals.map((v, i) => (PART_TESTS[i]!.better === "high" ? v.indexOf(Math.max(...v)) : v.indexOf(Math.min(...v))));
  if (new Set(best).size !== 3) return null;
  return { vals };
}, (c) => JSON.stringify(c.vals));
export const combineBest = (c: Comb) => c.vals.map((v, i) => (PART_TESTS[i]!.better === "high" ? v.indexOf(Math.max(...v)) : v.indexOf(Math.min(...v))));
export const combineWorst = (c: Comb) => c.vals.map((v, i) => (PART_TESTS[i]!.better === "high" ? v.indexOf(Math.min(...v)) : v.indexOf(Math.max(...v))));
const comboText = (ds: readonly number[]) => `${DESIGN_NAMES[ds[0]!]} tires, ${DESIGN_NAMES[ds[1]!]} frame, ${DESIGN_NAMES[ds[2]!]} brakes`;
function combineItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const c = COMBINE_POOL[dealt(rng, ctx, "combine", COMBINE_POOL.length)]!;
  const best = combineBest(c), worst = combineWorst(c);
  const all = best[0]!;
  // the "worst part" distractor swaps a lower-is-better part (frame or brakes) for that test's worst
  const wt = rng.int(1, 2);
  const w = best.map((d, i) => (i === wt ? worst[i]! : d));
  const params: Record<string, number> = { m: m("combine"), wt };
  c.vals.forEach((v, i) => v.forEach((x, d) => (params[`v${i}${d}`] = x)));
  return {
    ...base(seed, "combine", id),
    answer: { kind: "choice", correct: "best", options: rng.shuffle([opt("best", comboText(best)), opt("all", `Everything from ${DESIGN_NAMES[all]}`), opt("worst", comboText(w))]) },
    params,
    prompt: { line: "gg.prompt.combine", text: "Each test changed one part and kept the rest the same. Which new kart combines the best parts?" },
    a11yDescription: `Three single-part test tables (example test data). ${PART_TESTS.map((pt, i) => `${pt.title}, ${pt.measure}, ${pt.better === "high" ? "higher is better" : "lower is better"}: ${DESIGN_NAMES.map((n, d) => `${n} ${c.vals[i]![d]}`).join(", ")}`).join(". ")}.`,
  };
}

// ------------------------------------------------------------------------------------------------ Design Review

/** Matrices (game scores and game dollars), checked by `bestPassing`; each kind has its own pool. */
type MKind = "total" | "pick" | "pickC" | "weights";
export interface MItem { mx: Matrix; ask: number; newW?: number[] }
function randomMatrix(r: Rng, withConstraints: boolean): Matrix {
  const nc = r.chance(0.5) ? 3 : 4;
  const criteria = (nc === 4 ? [...CRITERIA] : [...r.shuffle(CRITERIA.filter((c) => c !== "climb")).slice(0, 2), "climb" as Criterion]).sort((a, b) => CRITERIA.indexOf(a) - CRITERIA.indexOf(b)) as Criterion[];
  const weights = criteria.map(() => r.int(1, 3));
  const designs: Design[] = DESIGN_NAMES.map((name) => ({ name, scores: criteria.map(() => r.int(1, 5)), cost: r.int(60, 140), width: r.int(70, 110) }));
  return { criteria, weights, designs, budget: withConstraints ? r.pick([100, 110, 120]) : 999, trackWidth: withConstraints ? r.pick([90, 95, 100]) : 999 };
}
const margin = (mx: Matrix, i: number, pool: number[]) => {
  const t = weighted(mx, mx.designs[i]!);
  return Math.min(...pool.filter((j) => j !== i).map((j) => t - weighted(mx, mx.designs[j]!)));
};
const plainWinner = (mx: Matrix) => {
  const ps = mx.designs.map(plain), top = Math.max(...ps);
  return ps.filter((x) => x === top).length === 1 ? ps.indexOf(top) : -1;
};
function makeMItem(kind: MKind, r: Rng): MItem | null {
  if (kind === "total") {
    const mx = randomMatrix(r, false);
    if (mx.weights.every((w) => w === 1)) return null;
    const ask = r.int(0, 2);
    const d = mx.designs[ask]!;
    if (weighted(mx, d) > 60 || weighted(mx, d) === plain(d) || weighted(mx, d) === plain(d) + sum(mx.weights)) return null;
    return { mx, ask };
  }
  if (kind === "pick") {
    const mx = randomMatrix(r, false);
    const w = bestPassing(mx, false);
    if (w < 0 || margin(mx, w, [0, 1, 2]) < 2) return null;
    const u = plainWinner(mx);
    if (u < 0 || u === w) return null; // the unweighted winner is a different design
    return { mx, ask: w };
  }
  if (kind === "pickC") {
    const mx = randomMatrix(r, true);
    const top = bestPassing(mx, false);
    if (top < 0 || passes(mx, mx.designs[top]!)) return null; // the top weighted design fails a constraint
    const passing = [0, 1, 2].filter((i) => passes(mx, mx.designs[i]!));
    if (passing.length !== 2) return null;
    const w = bestPassing(mx, true);
    if (w < 0 || margin(mx, w, passing) < 2) return null;
    if (failsWhy(mx, mx.designs[top]!) === null) return null;
    // the other two fail nothing they shouldn't: only the top design is ruled out
    return { mx, ask: w };
  }
  // weights: climbing's weight goes from 1 to 3 and the winner changes
  const mx0 = randomMatrix(r, false);
  if (!mx0.criteria.includes("climb")) return null;
  const ci = mx0.criteria.indexOf("climb");
  const mx = { ...mx0, weights: mx0.weights.map((w, i) => (i === ci ? 1 : w)) };
  const newW = mx.weights.map((w, i) => (i === ci ? 3 : w));
  const a = bestPassing(mx, false), b = bestPassing({ ...mx, weights: newW }, false);
  if (a < 0 || b < 0 || a === b) return null;
  if (margin(mx, a, [0, 1, 2]) < 2 || margin({ ...mx, weights: newW }, b, [0, 1, 2]) < 2) return null;
  if (mx.designs.some((d) => weighted({ weights: newW }, d) > 60)) return null;
  return { mx, ask: b, newW };
}
const mxKey = (x: MItem) => JSON.stringify([x.mx.designs.map((d) => d.scores), x.mx.weights, x.ask]);
export const MATRIX_POOLS: Record<MKind, MItem[]> = {
  total: buildPool("m-total", 30, (r) => makeMItem("total", r), mxKey),
  pick: buildPool("m-pick", 30, (r) => makeMItem("pick", r), mxKey),
  pickC: buildPool("m-pickC", 30, (r) => makeMItem("pickC", r), mxKey),
  weights: buildPool("m-weights", 30, (r) => makeMItem("weights", r), mxKey),
};
export function matrixParams(x: MItem): Record<string, number> {
  const out: Record<string, number> = { nc: x.mx.criteria.length, bud: x.mx.budget, tw: x.mx.trackWidth, ask: x.ask };
  x.mx.criteria.forEach((c, i) => {
    out[`c${i}`] = CRITERIA.indexOf(c);
    out[`w${i}`] = x.mx.weights[i]!;
    if (x.newW) out[`nw${i}`] = x.newW[i]!;
  });
  x.mx.designs.forEach((d, j) => {
    d.scores.forEach((s, i) => (out[`s${j}${i}`] = s));
    out[`cost${j}`] = d.cost;
    out[`wid${j}`] = d.width;
  });
  return out;
}
/** Rebuild the matrix from an item's params (boards, hints, tests). */
export function matrixOf(ex: Pick<Exercise, "params">, which: "old" | "new" = "old"): Matrix {
  const P = (k: string) => ex.params?.[k] ?? 0;
  const nc = P("nc");
  const criteria = Array.from({ length: nc }, (_, i) => CRITERIA[P(`c${i}`)]!);
  const weights = Array.from({ length: nc }, (_, i) => (which === "new" && ex.params?.[`nw${i}`] !== undefined ? P(`nw${i}`) : P(`w${i}`)));
  const designs = DESIGN_NAMES.map((name, j) => ({ name, scores: criteria.map((_, i) => P(`s${j}${i}`)), cost: P(`cost${j}`), width: P(`wid${j}`) }));
  return { criteria, weights, designs, budget: P("bud"), trackWidth: P("tw") };
}
export const hasConstraints = (mx: Pick<Matrix, "budget">) => mx.budget < 999;
const mxA11y = (mx: Matrix) =>
  `Decision matrix (game scores from the tests, 1 to 5; weights 1 to 3 show how much the team cares). Criteria and weights: ${mx.criteria.map((c, i) => `${CRIT_NAME[c]}, weight ${mx.weights[i]}`).join("; ")}. Scores: ${mx.designs.map((d) => `${d.name}: ${d.scores.join(", ")}`).join("; ")}.${hasConstraints(mx) ? ` Constraints: cost at most $${mx.budget} (game dollars) and width at most ${mx.trackWidth} cm. ${mx.designs.map((d) => `${d.name} costs $${d.cost} and is ${d.width} cm wide`).join("; ")}.` : ""}`;
function totalItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = MATRIX_POOLS.total[dealt(rng, ctx, "total", MATRIX_POOLS.total.length)]!;
  const d = x.mx.designs[x.ask]!;
  return {
    ...base(seed, "total", id),
    answer: { kind: "numeric", value: weighted(x.mx, d), tolerance: 0.01 },
    params: { m: m("total"), ...matrixParams(x) },
    prompt: { line: "gg.prompt.total", text: `What is ${d.name}'s weighted total?` },
    a11yDescription: `${mxA11y(x.mx)} Type ${d.name}'s weighted total, then press Done.`,
  };
}
function pickItem(rng: Rng, constraint: boolean, id: string, seed: number, ctx: Ctx): Item {
  const key = constraint ? "pickC" : "pick";
  const pool = MATRIX_POOLS[key];
  const x = pool[dealt(rng, ctx, key, pool.length)]!;
  return {
    ...base(seed, "pick", id),
    answer: { kind: "choice", correct: `d${x.ask}`, options: DESIGN_NAMES.map((n, i) => opt(`d${i}`, `Build ${n}`)) },
    params: { m: m("pick"), ...matrixParams(x) },
    prompt: { line: constraint ? "gg.prompt.pickConstraint" : "gg.prompt.pick", text: constraint ? "Which design should the team build? Check the constraints too." : "Which design should the team build?" },
    a11yDescription: mxA11y(x.mx),
  };
}
function weightsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const x = MATRIX_POOLS.weights[dealt(rng, ctx, "weights", MATRIX_POOLS.weights.length)]!;
  return {
    ...base(seed, "weights", id),
    answer: { kind: "choice", correct: `d${x.ask}`, options: DESIGN_NAMES.map((n, i) => opt(`d${i}`, `${n} wins`)) },
    params: { m: m("weights"), ...matrixParams(x) },
    prompt: { line: "gg.prompt.weights", text: "The team now cares 3 times as much about climbing: its weight goes from 1 to 3. Which design wins now?" },
    a11yDescription: `${mxA11y(x.mx)} Climbing's weight changes from 1 to 3.`,
  };
}

// ------------------------------------------------------------------------------------------------ Hill Climb Day (finale)

export interface Climb { f: number; tp: number; need: number; r0: number; opts: number[]; rmin: [number, number]; price: number[]; left: number }
export const SPROCKETS = [12, 16, 20, 24, 28, 32, 36, 40, 44, 48] as const;
const PEDAL = (f: number) => [f / 2, (3 * f) / 4, f, (3 * f) / 2];
/** Which rules an option breaks (in order: climb, flat, budget); [] = meets every rule. */
export function climbFails(c: Climb, rules: 1 | 2 | 3, rear: number, price = 0): ("climb" | "flat" | "budget")[] {
  const out: ("climb" | "flat" | "budget")[] = [];
  // integer forms of the exact rules (unit-tested against climbs / quickOnFlat): tp·R ≥ need·F and F·rd ≥ rn·R
  if (c.tp * rear < c.need * c.f) out.push("climb");
  if (rules >= 2 && c.f * c.rmin[1] < c.rmin[0] * rear) out.push("flat");
  if (rules >= 3 && price > c.left) out.push("budget");
  return out;
}
/** Built directly (not by rejection): sort the bench's sprockets by which rules they break, then deal one of each kind. */
function makeClimb(r: Rng, rules: 1 | 2 | 3): Climb | null {
  const f = r.pick([24, 36, 48]);
  const tp = r.pick(PEDAL(f));
  const need = r.pick([20, 24, 30, 36, 40, 45]);
  const rmin: [number, number] = r.pick([[1, 1], [3, 2], [2, 1]]);
  const left = r.pick([8, 10, 12]);
  // every wheel push shown is a whole number of game units (the model shows the sums)
  const usable = SPROCKETS.filter((s) => (tp * s) % f === 0);
  const base: Climb = { f, tp, need, r0: 0, opts: [], rmin, price: [], left };
  const stall = usable.filter((s) => climbFails(base, 1, s).length > 0);
  const slow = usable.filter((s) => !stall.includes(s) && climbFails(base, 2, s).includes("flat"));
  const good = usable.filter((s) => climbFails(base, rules >= 2 ? 2 : 1, s).length === 0);
  if (stall.length < 2 || !good.length) return null;
  const pickOut = (xs: readonly number[], not: readonly number[]) => {
    const ys = xs.filter((x) => !not.includes(x));
    return ys.length ? r.pick(ys) : null;
  };
  const cheap = () => r.pick([6, 8].filter((x) => x <= left)), dear = () => r.pick([14, 16].filter((x) => x > left));
  let r0: number | null, opts: number[], price: number[];
  if (rules === 1) {
    // 1, 2 or 3 options climb and the answer is the SMALLEST that climbs (the quickest on the flat; review M4), so the
    // answer is the biggest, the middle or the smallest option about equally often: every wheel push must be worked out
    const k = r.pick([1, 2, 3]);
    r0 = r.pick(stall);
    const goods = r.shuffle(good).slice(0, k), stalls = r.shuffle(stall.filter((x) => x !== r0)).slice(0, 3 - k);
    if (goods.length < k || stalls.length < 3 - k) return null;
    opts = [...goods, ...stalls];
    price = opts.map(() => cheap());
  } else {
    if (!slow.length) return null;
    r0 = r.pick(stall);
    const ans = r.pick(good), st = pickOut(stall, [r0]), sl = r.pick(slow);
    if (st === null) return null;
    if (rules === 2) {
      opts = [ans, st, sl];
      price = opts.map(() => cheap());
    } else {
      // one meets all three; one climbs and is quick on the flat but costs more than is left; one stalls or is too slow
      const over = pickOut(good, [ans]);
      if (over === null) return null;
      opts = [ans, over, r.chance(0.5) ? st : sl];
      price = [cheap(), dear(), r.pick([6, 8, 14])];
    }
  }
  const order = r.shuffle([0, 1, 2]);
  return { ...base, r0, opts: order.map((i) => opts[i]!), price: order.map((i) => price[i]!) };
}
/** The right option: rule 1, the smallest sprocket that climbs; rules 2–3, the one that meets every rule. */
export function climbAnswer(c: Climb, rules: 1 | 2 | 3): number {
  const ok = c.opts.map((o, i) => ({ o, i })).filter(({ o, i }) => climbFails(c, rules, o, c.price[i]).length === 0);
  if (rules > 1) return ok.length === 1 ? ok[0]!.i : -1;
  return ok.length ? ok.reduce((a, b) => (b.o < a.o ? b : a)).i : -1;
}
export const CLIMB_POOLS: Record<1 | 2 | 3, Climb[]> = {
  1: buildPool("climb1", 40, (r) => makeClimb(r, 1), (c) => JSON.stringify(c)),
  2: buildPool("climb2", 40, (r) => makeClimb(r, 2), (c) => JSON.stringify(c)),
  3: buildPool("climb3", 40, (r) => makeClimb(r, 3), (c) => JSON.stringify(c)),
};
export function climbOf(ex: Pick<Exercise, "params">): Climb {
  const P = (k: string) => ex.params?.[k] ?? 0;
  return { f: P("f"), tp: P("tp"), need: P("need"), r0: P("r0"), opts: [P("o0"), P("o1"), P("o2")], rmin: [P("rn"), P("rd") || 1], price: [P("p0"), P("p1"), P("p2")], left: P("left") };
}
export const fmtRmin = (c: Pick<Climb, "rmin">) => fmtQ(q(c.rmin[0], c.rmin[1]));
function climbItem(rng: Rng, rules: 1 | 2 | 3, id: string, seed: number, ctx: Ctx): Item {
  const pool = CLIMB_POOLS[rules];
  const c = pool[dealt(rng, ctx, `climb${rules}`, pool.length)]!;
  const right = climbAnswer(c, rules);
  const rulesText = [
    `Wheel push = pedal push × rear teeth ÷ front teeth; the steep part needs a wheel push of at least ${c.need}.`,
    rules >= 2 ? `On the flat, the wheel must turn at least ${fmtRmin(c)} time${fmtRmin(c) === "1" ? "" : "s"} per pedal turn (front ÷ rear).` : "",
    rules >= 3 ? `$${c.left} is left in the budget.` : "",
  ].filter(Boolean).join(" ");
  return {
    ...base(seed, "climb", id),
    closer: true,
    answer: { kind: "choice", correct: `o${right}`, options: c.opts.map((o, i) => opt(`o${i}`, rules >= 3 ? `${o}-tooth rear sprocket, $${c.price[i]}` : `${o}-tooth rear sprocket`)) },
    params: { m: m("climb"), rules, f: c.f, tp: c.tp, need: c.need, r0: c.r0, o0: c.opts[0]!, o1: c.opts[1]!, o2: c.opts[2]!, rn: c.rmin[0], rd: c.rmin[1], p0: c.price[0]!, p1: c.price[1]!, p2: c.price[2]!, left: c.left },
    prompt: { line: rules === 1 ? "gg.prompt.climb" : rules === 2 ? "gg.prompt.climbFlat" : "gg.prompt.climbBudget", text: rules === 1 ? "Hill Climb Day! The kart stalled on the steep part. Which is the smallest rear sprocket that still climbs?" : "Hill Climb Day! The kart stalled on the steep part. Which rear sprocket meets every rule?" },
    a11yDescription: `Lookout Hill, with the kart stopped on the steep part and a wheel chock holding it. Kart log (${GAME_NUMBERS.toLowerCase().replace(".", "")}): front sprocket ${c.f} teeth, rear sprocket ${c.r0} teeth, the Pedal-Bot's pedal push ${c.tp}. ${rulesText}`,
  };
}

// ------------------------------------------------------------------------------------------------ entry
function itemFor(rng: Rng, s: Slot, id: string, seed: number, ctx: Ctx): Item {
  switch (s.mode) {
    case "direction": return directionItem(rng, s, id, seed, ctx);
    case "crank": return crankItem(rng, s, id, seed, ctx);
    case "turns": return turnsItem(rng, id, seed, ctx);
    case "tradeoff": return tradeoffItem(rng, id, seed, ctx);
    case "idler": return idlerItem(rng, s.v, id, seed, ctx);
    case "compound": return compoundItem(rng, id, seed, ctx);
    case "chain": return chainItem(rng, s.v, id, seed, ctx);
    case "member": return memberItem(rng, s.flat, id, seed, ctx);
    case "label": return labelItem(rng, s.set, id, seed, ctx);
    case "zero": return zeroItem(rng, id, seed, ctx);
    case "force": return forceItem(rng, id, seed, ctx);
    case "hoist": return hoistItem(rng, id, seed, ctx);
    case "fair": return fairItem(rng, id, seed, ctx);
    case "trials": return trialsItem(rng, id, seed, ctx);
    case "mean": return meanItem(rng, id, seed, ctx);
    case "rerun": return rerunItem(rng, s.v, id, seed, ctx);
    case "drop": return dropItem(rng, id, seed, ctx);
    case "combine": return combineItem(rng, id, seed, ctx);
    case "total": return totalItem(rng, id, seed, ctx);
    case "pick": return pickItem(rng, s.constraint, id, seed, ctx);
    case "weights": return weightsItem(rng, id, seed, ctx);
    case "climb": return climbItem(rng, s.rules, id, seed, ctx);
  }
}

/** The guided first exercise: two meshed gears, the driver turning clockwise. */
export function tutorialItem(): Item {
  const t: Train = { teeth: [24, 16], driver: "cw" };
  return {
    ...base(7, "direction", "gg-tutorial-direction"),
    tutorial: true,
    answer: { kind: "choice", correct: "ccw", options: DIR_OPTS("gear B") },
    params: { m: m("direction"), n: 2, d: 0, t0: 24, t1: 16, lv: 0 },
    prompt: { line: "gg.prompt.tutorial", text: "The crank turns gear A clockwise. Watch the teeth where they meet: which way does gear B turn?" },
    a11yDescription: trainA11y(t, false),
  };
}

export const generateGearGarage: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(GG_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `gg-${slot.mode}-l${lv}n${index}`, seed, { lv, index, band });
  return { ...item, params: { ...item.params, lv } };
};

export { KIND_WORD, flip, kingRole };
export type { Kind };
