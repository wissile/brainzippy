import type { Exercise } from "../../engine/types";

/**
 * Brix's Gear Garage — pure logic shared by the generator, hints, boards and tests (no React). Every number is exact:
 * gear ratios, truss member forces and matrix totals use rationals (`Q`), so "no force" means exactly 0.
 * Inner games and their modes (each item's mode is `params.m`, an index into MODES):
 *   gears   Gear Bench      direction · crank · turns · tradeoff · idler · compound · chain
 *   truss   Roof Truss      member · label · zero · force · hoist
 *   track   Test Track      fair · trials · mean · rerun · drop · combine
 *   review  Design Review   total · pick · weights
 *   climb   Hill Climb Day  climb (the finale, an engine closer)
 */
export const MODES = [
  "direction", "crank", "turns", "tradeoff", "idler", "compound", "chain",
  "member", "label", "zero", "force", "hoist",
  "fair", "trials", "mean", "rerun", "drop", "combine",
  "total", "pick", "weights",
  "climb",
] as const;
export type Mode = (typeof MODES)[number];
export type Game = "gears" | "truss" | "track" | "review" | "climb";
export const GAME_OF: Record<Mode, Game> = {
  direction: "gears", crank: "gears", turns: "gears", tradeoff: "gears", idler: "gears", compound: "gears", chain: "gears",
  member: "truss", label: "truss", zero: "truss", force: "truss", hoist: "truss",
  fair: "track", trials: "track", mean: "track", rerun: "track", drop: "track", combine: "track",
  total: "review", pick: "review", weights: "review",
  climb: "climb",
};
export const GAME_TITLE: Record<Game, string> = {
  gears: "Gear Bench", truss: "Roof Truss", track: "Test Track", review: "Design Review", climb: "Hill Climb Day",
};
export const p = (ex: Pick<Exercise, "params">, k: string, d = 0) => ex.params?.[k] ?? d;
export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[p(ex, "m")] ?? "direction";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[modeOf(ex)];

// ---------------------------------------------------------------- exact rationals

/** A reduced fraction n/d with d > 0. Small integers only (tooth counts, kN), so plain numbers stay exact. */
export interface Q { readonly n: number; readonly d: number }
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export function q(n: number, d = 1): Q {
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error(`bad rational ${n}/${d}`);
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g + 0, d: (s * d) / g };
}
export const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
export const div = (a: Q, b: Q) => {
  if (b.n === 0) throw new Error("divide by zero");
  return q(a.n * b.d, a.d * b.n);
};
export const neg = (a: Q) => q(-a.n, a.d);
export const isZero = (a: Q) => a.n === 0;
export const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
export const cmp = (a: Q, b: Q) => Math.sign(a.n * b.d - b.n * a.d);
export const val = (a: Q) => a.n / a.d;
export const isWhole = (a: Q) => a.d === 1;
/** Whole or a half (3/2), the only non-whole answers the keypad asks for. */
export const isHalfStep = (a: Q) => a.d === 1 || a.d === 2;
/** "3", "1.5", "2/3" (only whole numbers and halves are typed answers; thirds appear in shown ratios only). */
export const fmtQ = (a: Q) => (a.d === 1 ? `${a.n}` : a.d === 2 ? `${a.n / 2}` : `${a.n}/${a.d}`);

// ---------------------------------------------------------------- gears

export type Turn = "cw" | "ccw";
export const flip = (t: Turn): Turn => (t === "cw" ? "ccw" : "cw");
export const TURN_WORD: Record<Turn, string> = { cw: "clockwise", ccw: "counterclockwise" };
/** Direction of gear i (0 = the driver) in a straight train of meshed gears: each mesh flips it. */
export const gearTurn = (driver: Turn, i: number): Turn => (i % 2 === 0 ? driver : flip(driver));
/** The last gear of a train of `count` gears (count − 1 meshes). */
export const lastTurn = (driver: Turn, count: number): Turn => gearTurn(driver, count - 1);
/** Output turns per input turn for a meshed pair or a straight train: T_first / T_last (idlers cancel). */
export const trainRatio = (teeth: readonly number[]): Q => q(teeth[0]!, teeth[teeth.length - 1]!);
/** The same, worked mesh by mesh (each idler's teeth cancel): the product of T_i / T_i+1. */
export function trainRatioByMesh(teeth: readonly number[]): Q {
  let r = q(1);
  for (let i = 0; i + 1 < teeth.length; i++) r = mul(r, q(teeth[i]!, teeth[i + 1]!));
  return r;
}
/** Ideal (no friction) torque multiplier of a meshed pair or train: T_last / T_first. */
export const torqueRatio = (teeth: readonly number[]): Q => q(teeth[teeth.length - 1]!, teeth[0]!);
/** Compound train: A drives B; C is fixed on B's shaft and drives D. Output turns per A turn = (A/B)(C/D). */
export const compoundRatio = (a: number, b: number, c: number, d: number): Q => mul(q(a, b), q(c, d));
/** Chain: the wheel (fixed to the rear sprocket) turns front/rear times per pedal turn, the same way as the pedals. */
export const chainRatio = (front: number, rear: number): Q => q(front, rear);

/** Hill Climb Day (game units): wheel push = pedal push × rear teeth ÷ front teeth. */
export const wheelPush = (pedal: number, front: number, rear: number): Q => q(pedal * rear, front);
export const climbs = (pedal: number, front: number, rear: number, need: number) => cmp(wheelPush(pedal, front, rear), q(need)) >= 0;
/** Flat-speed rule (game): wheel turns per pedal turn F / R must be at least r_min. */
export const quickOnFlat = (front: number, rear: number, rMin: Q) => cmp(q(front, rear), rMin) >= 0;

// ---------------------------------------------------------------- trusses (method of joints, exact)

export interface Joint { id: string; x: number; y: number }
export interface Member { id: string; a: string; b: string }
export interface Truss { id: string; name: string; joints: readonly Joint[]; members: readonly Member[]; pin: string; roller: string }
/** Downward point loads at joints, in kN (example loads). */
export type Loads = Readonly<Record<string, number>>;
export interface TrussSolution {
  /** Member force: > 0 tension (stretched), < 0 compression (squeezed), exactly 0 no force. */
  force: Record<string, Q>;
  /** Support reactions (pin: x and y; roller: y), positive right / up. */
  reaction: { px: Q; py: Q; ry: Q };
}
const jointOf = (t: Truss, id: string) => {
  const j = t.joints.find((x) => x.id === id);
  if (!j) throw new Error(`no joint ${id}`);
  return j;
};
/** Member length (all members are 3-4-5 multiples, so lengths are whole). */
export function memberLength(t: Truss, m: Member): number {
  const a = jointOf(t, m.a), b = jointOf(t, m.b);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  if (!Number.isInteger(L)) throw new Error(`${t.id} ${m.id}: length ${L} is not whole`);
  return L;
}
/** Static determinacy: m + 3 = 2j. */
export const determinate = (t: Truss) => t.members.length + 3 === 2 * t.joints.length;

/**
 * Solve a pin-jointed plane truss (pin + roller) by the method of joints, as one exact linear system (Gauss–Jordan
 * over rationals). Unknowns: every member force, then the pin's Rx, Ry and the roller's Ry. Two equations per joint
 * (ΣFx = 0, ΣFy = 0). Throws if the truss is not determinate or the system is singular (unstable).
 */
export function solveTruss(t: Truss, loads: Loads): TrussSolution {
  if (!determinate(t)) throw new Error(`${t.id}: not statically determinate`);
  const n = t.members.length + 3;
  const rows: Q[][] = [];
  for (const j of t.joints) {
    const rx: Q[] = Array.from({ length: n + 1 }, () => q(0));
    const ry: Q[] = Array.from({ length: n + 1 }, () => q(0));
    t.members.forEach((m, k) => {
      if (m.a !== j.id && m.b !== j.id) return;
      const other = jointOf(t, m.a === j.id ? m.b : m.a);
      const L = memberLength(t, m);
      // tension pulls the joint toward the member's other end
      rx[k] = q(other.x - j.x, L);
      ry[k] = q(other.y - j.y, L);
    });
    const M = t.members.length;
    if (j.id === t.pin) { rx[M] = q(1); ry[M + 1] = q(1); }
    if (j.id === t.roller) ry[M + 2] = q(1);
    // Σ = 0 with the load moved to the right-hand side: a downward load −P → +P on the right
    ry[n] = q(loads[j.id] ?? 0);
    rows.push(rx, ry);
  }
  // Gauss–Jordan
  const N = rows.length;
  let r = 0;
  const pivotCol: number[] = [];
  for (let c = 0; c < n && r < N; c++) {
    const piv = rows.findIndex((row, i) => i >= r && !isZero(row[c]!));
    if (piv < 0) continue;
    [rows[r], rows[piv]] = [rows[piv]!, rows[r]!];
    const pr = rows[r]!;
    const inv = pr[c]!;
    for (let k = 0; k <= n; k++) pr[k] = div(pr[k]!, inv);
    for (let i = 0; i < N; i++) {
      if (i === r || isZero(rows[i]![c]!)) continue;
      const f = rows[i]![c]!;
      for (let k = 0; k <= n; k++) rows[i]![k] = sub(rows[i]![k]!, mul(f, pr[k]!));
    }
    pivotCol.push(c);
    r++;
  }
  if (pivotCol.length !== n) throw new Error(`${t.id}: singular system (unstable truss)`);
  const x: Q[] = Array.from({ length: n }, () => q(0));
  pivotCol.forEach((c, i) => (x[c] = rows[i]![n]!));
  const force: Record<string, Q> = {};
  t.members.forEach((m, k) => (force[m.id] = x[k]!));
  const M = t.members.length;
  return { force, reaction: { px: x[M]!, py: x[M + 1]!, ry: x[M + 2]! } };
}
/** Residual of joint equilibrium (must be exactly zero at every joint; unit-tested). */
export function jointResidual(t: Truss, loads: Loads, s: TrussSolution): Q[] {
  const out: Q[] = [];
  for (const j of t.joints) {
    let fx = q(0), fy = q(-(loads[j.id] ?? 0));
    for (const m of t.members) {
      if (m.a !== j.id && m.b !== j.id) continue;
      const o = jointOf(t, m.a === j.id ? m.b : m.a);
      const L = memberLength(t, m);
      fx = add(fx, mul(s.force[m.id]!, q(o.x - j.x, L)));
      fy = add(fy, mul(s.force[m.id]!, q(o.y - j.y, L)));
    }
    if (j.id === t.pin) { fx = add(fx, s.reaction.px); fy = add(fy, s.reaction.py); }
    if (j.id === t.roller) fy = add(fy, s.reaction.ry);
    out.push(fx, fy);
  }
  return out;
}
export type Kind = "T" | "C" | "Z";
export const KIND_WORD: Record<Kind, string> = { T: "tension", C: "compression", Z: "no force" };
export const kindOf = (f: Q): Kind => (f.n > 0 ? "T" : f.n < 0 ? "C" : "Z");

const J = (id: string, x: number, y: number): Joint => ({ id, x, y });
const Mb = (a: string, b: string): Member => ({ id: `${a}${b}`, a, b });
/**
 * The truss library (panel 3 wide, 4 tall; every member 3, 4, 5 or 6 long). Bottom joints A, D, E… left to right,
 * top joints C, F, G… left to right; the pin is always at the left end, the roller at the right end.
 */
export const TRUSSES: readonly Truss[] = [
  {
    id: "king", name: "King post truss",
    joints: [J("A", 0, 0), J("D", 3, 0), J("B", 6, 0), J("C", 3, 4)],
    members: [Mb("A", "C"), Mb("B", "C"), Mb("A", "D"), Mb("D", "B"), Mb("C", "D")],
    pin: "A", roller: "B",
  },
  {
    id: "pratt2", name: "Pratt truss, 2 panels",
    joints: [J("A", 0, 0), J("D", 3, 0), J("B", 6, 0), J("E", 0, 4), J("C", 3, 4), J("F", 6, 4)],
    members: [Mb("A", "D"), Mb("D", "B"), Mb("E", "C"), Mb("C", "F"), Mb("A", "E"), Mb("D", "C"), Mb("B", "F"), Mb("E", "D"), Mb("F", "D")],
    pin: "A", roller: "B",
  },
  {
    id: "howe2", name: "Howe truss, 2 panels",
    joints: [J("A", 0, 0), J("D", 3, 0), J("B", 6, 0), J("E", 0, 4), J("C", 3, 4), J("F", 6, 4)],
    members: [Mb("A", "D"), Mb("D", "B"), Mb("E", "C"), Mb("C", "F"), Mb("A", "E"), Mb("D", "C"), Mb("B", "F"), Mb("A", "C"), Mb("B", "C")],
    pin: "A", roller: "B",
  },
  {
    id: "pratt3", name: "Pratt truss, 3 panels",
    joints: [J("A", 0, 0), J("D", 3, 0), J("G", 6, 0), J("B", 9, 0), J("E", 0, 4), J("C", 3, 4), J("H", 6, 4), J("F", 9, 4)],
    members: [Mb("A", "D"), Mb("D", "G"), Mb("G", "B"), Mb("E", "C"), Mb("C", "H"), Mb("H", "F"), Mb("A", "E"), Mb("D", "C"), Mb("G", "H"), Mb("B", "F"), Mb("E", "D"), Mb("C", "G"), Mb("F", "G")],
    pin: "A", roller: "B",
  },
  {
    id: "pratt3m", name: "Pratt truss, 3 panels (middle diagonal mirrored)",
    joints: [J("A", 0, 0), J("D", 3, 0), J("G", 6, 0), J("B", 9, 0), J("E", 0, 4), J("C", 3, 4), J("H", 6, 4), J("F", 9, 4)],
    members: [Mb("A", "D"), Mb("D", "G"), Mb("G", "B"), Mb("E", "C"), Mb("C", "H"), Mb("H", "F"), Mb("A", "E"), Mb("D", "C"), Mb("G", "H"), Mb("B", "F"), Mb("E", "D"), Mb("H", "D"), Mb("F", "G")],
    pin: "A", roller: "B",
  },
  {
    id: "howe3", name: "Howe truss, 3 panels",
    joints: [J("A", 0, 0), J("D", 3, 0), J("G", 6, 0), J("B", 9, 0), J("E", 0, 4), J("C", 3, 4), J("H", 6, 4), J("F", 9, 4)],
    members: [Mb("A", "D"), Mb("D", "G"), Mb("G", "B"), Mb("E", "C"), Mb("C", "H"), Mb("H", "F"), Mb("A", "E"), Mb("D", "C"), Mb("G", "H"), Mb("B", "F"), Mb("A", "C"), Mb("D", "H"), Mb("B", "H")],
    pin: "A", roller: "B",
  },
  {
    id: "howe3m", name: "Howe truss, 3 panels (middle diagonal mirrored)",
    joints: [J("A", 0, 0), J("D", 3, 0), J("G", 6, 0), J("B", 9, 0), J("E", 0, 4), J("C", 3, 4), J("H", 6, 4), J("F", 9, 4)],
    members: [Mb("A", "D"), Mb("D", "G"), Mb("G", "B"), Mb("E", "C"), Mb("C", "H"), Mb("H", "F"), Mb("A", "E"), Mb("D", "C"), Mb("G", "H"), Mb("B", "F"), Mb("A", "C"), Mb("G", "C"), Mb("B", "H")],
    pin: "A", roller: "B",
  },
  {
    id: "warren", name: "Warren truss",
    joints: [J("A", 0, 0), J("D", 6, 0), J("B", 12, 0), J("C", 3, 4), J("F", 9, 4)],
    members: [Mb("A", "D"), Mb("D", "B"), Mb("C", "F"), Mb("A", "C"), Mb("C", "D"), Mb("D", "F"), Mb("F", "B")],
    pin: "A", roller: "B",
  },
];
export const trussAt = (i: number) => TRUSSES[i] ?? TRUSSES[0]!;
export const trussIx = (id: string) => TRUSSES.findIndex((t) => t.id === id);
export const KING = TRUSSES[0]!;
/** Load cases per truss (joint → kN), from the cases the generator may use (unit-tested: each solves). */
export interface LoadCase { id: string; loads: Loads; text: string }
const span = (t: Truss) => Math.max(...t.joints.map((j) => j.x));
export const isTop = (t: Truss, id: string) => jointOf(t, id).y > 0;
/** Where a joint sits, in words (for screen readers and member labels). */
export function jointWords(t: Truss, id: string): string {
  const j = jointOf(t, id), w = span(t);
  if (id === t.pin) return "the left support";
  if (id === t.roller) return "the right support";
  const side = j.x === 0 ? "left end" : j.x === w ? "right end" : j.x * 2 === w ? "middle" : j.x * 2 < w ? "left" : "right";
  if (t.id === "king" && id === "C") return "the apex";
  return `the ${j.y > 0 ? "top" : "bottom"} ${side} joint`;
}
/** "sloping", "level" or "upright", for the member's description. */
export function memberShape(t: Truss, m: Member): string {
  const a = jointOf(t, m.a), b = jointOf(t, m.b);
  return a.y === b.y ? "level" : a.x === b.x ? "upright" : "sloping";
}
/** A member's role name in a king post truss (rafter, tie half, king post). */
export function kingRole(m: string): string {
  return m === "AC" || m === "BC" ? "rafter" : m === "CD" ? "king post" : "tie";
}
export const trussSpan = span;
export const jointAt = jointOf;

// ---------------------------------------------------------------- test track

export const TEST_VARS = ["tires", "sprocket", "sandbags", "hill", "rider"] as const;
export type TestVar = (typeof TEST_VARS)[number];
export const VAR_NAME: Record<TestVar, string> = { tires: "tires", sprocket: "rear sprocket", sandbags: "sandbags", hill: "hill", rider: "pedaling" };
export const VAR_HEAD: Record<TestVar, string> = { tires: "Tires", sprocket: "Rear sprocket", sandbags: "Sandbags", hill: "Hill", rider: "Pedaling" };
export const VAR_VALUES: Record<TestVar, readonly string[]> = {
  tires: ["narrow", "wide", "knobby"],
  sprocket: ["24 teeth", "28 teeth", "32 teeth"],
  sandbags: ["2", "3"],
  hill: ["Lookout", "Mill"],
  rider: ["Pedal-Bot", "Brix"],
};
/** The variables a fair-test question tests (the others are held the same, or changed by a distractor plan). */
export const TESTED: readonly TestVar[] = ["tires", "sprocket", "sandbags"];
export type Run = Readonly<Record<TestVar, number>>;
/** The variables whose values differ between two runs. */
export const changed = (a: Run, b: Run): TestVar[] => TEST_VARS.filter((v) => a[v] !== b[v]);
/** A plan is fair for "does X change the climb?" exactly when X is the only variable that differs. */
export const isFair = (a: Run, b: Run, x: TestVar) => {
  const c = changed(a, b);
  return c.length === 1 && c[0] === x;
};

export const sum = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0);
export const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
/** Mean as an exact rational (the generator only uses sums divisible by the count, so it is whole). */
export const meanQ = (xs: readonly number[]) => q(sum(xs), xs.length);

// ---------------------------------------------------------------- design review (weighted decision matrix)

export const CRITERIA = ["climb", "light", "repair", "comfort"] as const;
export type Criterion = (typeof CRITERIA)[number];
export const CRIT_NAME: Record<Criterion, string> = { climb: "Climbs the steep part", light: "Light to carry", repair: "Easy to repair", comfort: "Comfortable" };
export const CRIT_SHORT: Record<Criterion, string> = { climb: "Climbing", light: "Light", repair: "Repair", comfort: "Comfort" };
export interface Design { name: string; scores: readonly number[]; cost: number; width: number }
export interface Matrix {
  criteria: readonly Criterion[];
  weights: readonly number[];
  designs: readonly Design[];
  /** Constraints (game dollars, cm); a design that fails either is out, whatever its total. */
  budget: number;
  trackWidth: number;
}
export const weighted = (mx: Pick<Matrix, "weights">, d: Pick<Design, "scores">) => d.scores.reduce((s, x, i) => s + x * mx.weights[i]!, 0);
export const plain = (d: Pick<Design, "scores">) => sum(d.scores);
export const passes = (mx: Pick<Matrix, "budget" | "trackWidth">, d: Pick<Design, "cost" | "width">) => d.cost <= mx.budget && d.width <= mx.trackWidth;
export const failsWhy = (mx: Pick<Matrix, "budget" | "trackWidth">, d: Pick<Design, "cost" | "width">): "cost" | "width" | null =>
  d.width > mx.trackWidth ? "width" : d.cost > mx.budget ? "cost" : null;
/** Index of the design with the highest weighted total among those passing every constraint (ties → -1). */
export function bestPassing(mx: Matrix, useConstraints = true): number {
  const ok = mx.designs.map((d, i) => ({ i, t: weighted(mx, d), pass: !useConstraints || passes(mx, d) })).filter((x) => x.pass);
  if (!ok.length) return -1;
  const top = Math.max(...ok.map((x) => x.t));
  const at = ok.filter((x) => x.t === top);
  return at.length === 1 ? at[0]!.i : -1;
}
export const DESIGN_NAMES = ["Sparrow", "Badger", "Otter"] as const;

// ---------------------------------------------------------------- what a 12–14-year-old can work out (review H1, H2)

/** Loads are mirror-symmetric about mid-span (then each support pushes up half the total, no moments needed). */
export function isSymmetricLoad(t: Truss, loads: Loads): boolean {
  const span = Math.max(...t.joints.map((j) => j.x));
  return Object.entries(loads).every(([id, kN]) => {
    const j = jointOf(t, id);
    const m = t.joints.find((x) => x.x === span - j.x && x.y === j.y);
    return !!m && (loads[m.id] ?? 0) === kN;
  });
}
export const totalLoad = (loads: Loads) => Object.values(loads).reduce((s, x) => s + x, 0);

export type ZeroRule = "tee" | "pair" | "support" | "load";
/**
 * The one zero-force rule the world teaches: at a joint where every other force (members, a hanging load, a support
 * that only pushes up because every load hangs straight down) lies along one line, a member that sticks out of that
 * line has nothing to balance it, so it carries no force. It covers the tee joint, the two-member corner, the lone
 * level member at a support and the level member at a loaded corner. Returns the joint and the line, or null.
 */
export function zeroReason(t: Truss, loads: Loads, member: string): { joint: string; rule: ZeroRule; line: "upright" | "level" | "sloping" } | null {
  const mb = t.members.find((x) => x.id === member)!;
  const vec = (jid: string, x: Member) => {
    const o = jointOf(t, x.a === jid ? x.b : x.a), j = jointOf(t, jid);
    return [o.x - j.x, o.y - j.y] as const;
  };
  const parallel = (a: readonly [number, number], b: readonly [number, number]) => a[0] * b[1] - a[1] * b[0] === 0;
  for (const jid of [mb.a, mb.b]) {
    const others: (readonly [number, number])[] = t.members.filter((x) => x.id !== member && (x.a === jid || x.b === jid)).map((x) => vec(jid, x));
    const nMembers = others.length;
    const loaded = (loads[jid] ?? 0) !== 0, support = jid === t.pin || jid === t.roller;
    if (loaded || support) others.push([0, 1]); // straight down / straight up
    if (!others.length) continue;
    const d = others[0]!;
    if (!others.every((o) => parallel(o, d)) || parallel(vec(jid, mb), d)) continue;
    const rule: ZeroRule = support ? "support" : loaded ? "load" : nMembers === 1 ? "pair" : "tee";
    return { joint: jid, rule, line: d[0] === 0 ? "upright" : d[1] === 0 ? "level" : "sloping" };
  }
  return null;
}

/**
 * Work the truss joint by joint, the way a learner can: start from the supports (each pushes up half the total of
 * symmetric loads), then repeatedly take a joint with at most two unknown members (not in line) and balance it.
 * Returns the joints in order with the members each one settles, or null if the learner would get stuck.
 */
export function sweepTruss(t: Truss, loads: Loads): { joint: string; members: string[] }[] | null {
  if (!isSymmetricLoad(t, loads)) return null;
  const known = new Set<string>();
  const order: { joint: string; members: string[] }[] = [];
  for (let guard = 0; known.size < t.members.length && guard < 50; guard++) {
    let progressed = false;
    for (const j of t.joints) {
      const unk = t.members.filter((m) => (m.a === j.id || m.b === j.id) && !known.has(m.id));
      if (!unk.length || unk.length > 2) continue;
      if (unk.length === 2) {
        const v = unk.map((m) => {
          const o = jointOf(t, m.a === j.id ? m.b : m.a);
          return [o.x - j.x, o.y - j.y] as const;
        });
        if (v[0]![0] * v[1]![1] - v[0]![1] * v[1]![0] === 0) continue; // two unknowns in one line can't be split
      }
      for (const m of unk) known.add(m.id);
      order.push({ joint: j.id, members: unk.map((m) => m.id) });
      progressed = true;
    }
    if (!progressed) return null;
  }
  return known.size === t.members.length ? order : null;
}

// ------------------------------------------------------------------------------------------------ bench layout (pure)
// The gear diagrams are drawn from the tooth counts. These fits live here (not in the art) so the item pools can keep
// only items whose every printed tooth count fits inside its gear's hub (unit-tested).

/** The bench's viewBox width (every gear diagram). */
export const BENCH_W = 400;
/** A two-digit tooth count needs a hub of this radius (16-unit monospace digits, 2.5-unit outline, with slack). */
export const HUB_MIN = 14;
/** The hub drawn on a gear of pitch radius r: big enough for its tooth count, never past the tooth roots. */
export const hubR = (r: number, module: number) => Math.min(Math.max(HUB_MIN, 0.42 * r), r - 1.1 * module - 0.8);
/** How far the crank reaches left of gear A's centre (arm + knob + outline). */
export const crankReach = (r: number, module: number) => hubR(r, module) + 27;
/** Length of a straight train in modules (tooth tips included): Σ teeth + 2. */
export const trainLength = (teeth: readonly number[], module: number) =>
  (module * teeth[0]!) / 2 + (module * teeth[teeth.length - 1]!) / 2 + teeth.slice(0, -1).reduce((s, t, i) => s + (module * (t + teeth[i + 1]!)) / 2, 0) + 2 * module;
/**
 * A straight train fitted to the bench: the module that fits the width (crank included) and the biggest gear the
 * height; x0 is where the train (tooth tips) starts.
 */
export function benchFit(teeth: readonly number[], crank = true) {
  const len = trainLength(teeth, 1);
  const cap = Math.min(380 / len, 150 / Math.max(...teeth), 6);
  let module = cap, extra = 0;
  for (let i = 0; i < 3; i++) {
    extra = crank ? Math.max(0, crankReach((module * teeth[0]!) / 2, module) - ((module * teeth[0]!) / 2 + module)) : 0;
    module = Math.min(cap, (380 - extra) / len);
  }
  const x0 = (BENCH_W - len * module - extra) / 2 + extra;
  const maxR = (module * Math.max(...teeth)) / 2 + module;
  return { module, x0, h: Math.round(2 * maxR + 72) };
}
/** Three driver/driven pairs, each fitted to its own third of the bench. */
export const tradeModules = (pairs: readonly (readonly [number, number])[]) => pairs.map(([a, b]) => Math.min((BENCH_W / 3 - 10) / (a + b + 2), 120 / Math.max(a, b), 5));
/** The compound train (A–B, then C on B's shaft – D): one module for all four gears (A carries the crank). */
export function compoundFit(a: number, b: number, c: number, d: number) {
  const span = a / 2 + (a + b) / 2 + (c + d) / 2 + d / 2 + 2;
  const cap = Math.min(380 / span, 140 / Math.max(a, b, c, d), 5);
  let module = cap, extra = 0;
  for (let i = 0; i < 3; i++) {
    extra = Math.max(0, crankReach((module * a) / 2, module) - ((module * a) / 2 + module));
    module = Math.min(cap, (380 - extra) / span);
  }
  const xa = (BENCH_W - span * module - extra) / 2 + extra + (module * a) / 2 + module;
  return { module, span, xa };
}
/** Does a gear of `teeth` at this module hold its printed tooth count inside its hub? */
export const hubFits = (teeth: number, module: number) => hubR((module * teeth) / 2, module) >= HUB_MIN;
