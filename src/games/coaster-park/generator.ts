import type { AnswerOption, Exercise, ExerciseGenerator } from "../../engine/types";
import type { Rng } from "../../engine/rng";
import {
  type Bars, CAR_NAME, CHANGES, CLEAR_OUTCOMES, CLEAR_TEXT, type Car, DIAL_MASS, DIAL_SPEED, EVIDENCE, HEAVY_PICKS, type HeavyPick, MODES, MOMENTS, type Mode,
  PARTICLE_QS, PARTICLE_SET, PARTICLE_TEXT, type ParticleQ, SCENARIOS, STORES, STORE_TEXT, type Store, afterLoss, barsKey, barsText, clearOutcome, dialId,
  dialSolutions, dropKJ, energyHeight, fmtNum, keJ, lighter, peKJ, scaledKE, threshold,
} from "./logic";

/**
 * Dabble's Coaster Park — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/coaster-park.md. Spec: JOURNEYS_PLAN §1 S3.
 *
 * A round is one ride review: 7 items from the inner games unlocked so far, then the Opening Sign-off (an engine
 * `closer`, R5a) so it always ends the round. Level 0 is one inner game plus the tutorial; each later level adds at
 * most three new ideas (unit-tested against IDEAS) and one new inner game at most (levels 1–4); no mode fills more
 * than 4 of the 7 slots (3 from level 1).
 *
 *   Lv  new ideas                                                      finale
 *   0   coaster: GPE = mgh (tutorial) · can it clear the crest?         2 hills
 *   1   dial: KE = ½mv² · the mass/speed dial                          2 hills
 *   2   bumper: equal and opposite pushes · whose speed changes more   3 hills
 *   3   brake: energy stores (sort) · energy budget · friction losses  3 hills
 *   4   floss: chemical or physical? · mass in a closed jar · heavier car   3 hills
 *   5   KE after a change · a = F ÷ m · particle pictures              3 hills
 *   6   energy bar charts · evidence tables · a hill that can't fit    3 hills + one that can't fit
 *   7   % friction loss · gas has mass · KE in the dip                 3 hills + one that can't fit
 *   8   elastic store · 4 hills                                        4 hills + one that can't fit
 */
export const CP_AGES = [12, 14] as const;
export const SKILL = {
  potential: "sci.energy.potential",
  kinetic: "sci.energy.kinetic",
  interactions: "sci.force.interactions",
  conserve: "sci.energy.conserve",
  change: "sci.chem.change",
  particles: "sci.chem.particles",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  pe: SKILL.potential, clear: SKILL.potential, heavy: SKILL.potential, drop: SKILL.potential, order: SKILL.potential,
  ke: SKILL.kinetic, dial: SKILL.kinetic, scale: SKILL.kinetic,
  push: SKILL.interactions, after: SKILL.interactions, accel: SKILL.interactions,
  stores: SKILL.conserve, budget: SKILL.conserve, bars: SKILL.conserve, loss: SKILL.conserve,
  change: SKILL.change, evidence: SKILL.change, jar: SKILL.change, gas: SKILL.change,
  particles: SKILL.particles,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  pe: "Calculate gravitational potential energy with GPE = m × g × h",
  clear: "Predict whether a coaster car clears a crest from its starting height and friction losses",
  heavy: "Explain that a heavier car reaches the same height and speed when there is no friction",
  drop: "Calculate kinetic energy in a dip as the potential energy lost",
  ke: "Calculate kinetic energy with KE = ½ × m × v²",
  dial: "Change mass or speed to multiply kinetic energy, knowing speed counts twice",
  scale: "Predict how kinetic energy changes when mass or speed changes",
  push: "Explain that the two forces in a collision are equal and opposite",
  after: "Predict that the lighter object's speed changes more in a collision",
  accel: "Use a = F ÷ m with the equal and opposite forces of a collision",
  stores: "Identify the energy store that holds most of the energy",
  budget: "Use conservation of energy: the energy in equals the energy out",
  bars: "Choose the energy bar chart that keeps the total energy the same",
  loss: "Calculate the energy left after a percentage is transferred to heat",
  change: "Tell chemical changes (new substances) from physical changes",
  evidence: "Use evidence to decide whether a change is chemical or physical",
  jar: "Use conservation of mass in a closed container",
  particles: "Choose the particle model that matches a state or a mixture",
  gas: "Explain mass changes in open and sealed containers: gas has mass",
  order: "Order coaster hills so the car clears every crest despite friction losses",
};

export type Slot =
  | { mode: "pe" }
  | { mode: "clear"; friction: boolean }
  | { mode: "heavy" }
  | { mode: "drop" }
  | { mode: "ke" }
  | { mode: "dial"; hard: boolean }
  | { mode: "scale"; hard: boolean }
  | { mode: "push" }
  | { mode: "after" }
  | { mode: "accel" }
  | { mode: "stores"; elastic: boolean }
  | { mode: "budget" }
  | { mode: "bars" }
  | { mode: "loss" }
  | { mode: "change"; n: 4 | 5 }
  | { mode: "evidence" }
  | { mode: "jar" }
  | { mode: "particles" }
  | { mode: "gas" }
  | { mode: "order"; n: 2 | 3 | 4; decoy: boolean };

/** New ideas per level (unit-tested: ≤ 3 per level; every slot practises an idea already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["pe", "clear", "order"],
  ["ke", "dial"],
  ["push", "after", "hills3"],
  ["stores", "budget", "friction"],
  ["change", "jar", "heavy"],
  ["scale", "accel", "particles"],
  ["bars", "evidence", "decoy"],
  ["loss", "gas", "drop"],
  ["elastic", "hills4"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "clear":
      return s.friction ? ["clear", "friction"] : ["clear"];
    case "stores":
      return s.elastic ? ["stores", "elastic"] : ["stores"];
    case "order":
      return ["order", ...(s.n >= 3 ? ["hills3"] : []), ...(s.n >= 4 ? ["hills4"] : []), ...(s.decoy ? ["decoy"] : [])];
    default:
      return [s.mode];
  }
}

const CLR: Slot = { mode: "clear", friction: false };
const CLF: Slot = { mode: "clear", friction: true };
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Energy Coaster: GPE = mgh; can the car clear the crest?", slots: [{ mode: "pe" }, CLR, { mode: "pe" }, CLR, CLR, { mode: "pe" }, CLR, { mode: "order", n: 2, decoy: false }] },
  { label: "Mass vs Speed Dial opens: KE = ½mv²; the dial", slots: [{ mode: "ke" }, { mode: "dial", hard: false }, { mode: "pe" }, CLR, { mode: "ke" }, { mode: "dial", hard: false }, CLR, { mode: "order", n: 2, decoy: false }] },
  { label: "Bumper Cars opens: equal and opposite pushes; whose speed changes more; three hills", slots: [{ mode: "push" }, { mode: "after" }, { mode: "ke" }, CLR, { mode: "push" }, { mode: "dial", hard: false }, { mode: "pe" }, { mode: "order", n: 3, decoy: false }] },
  { label: "Brake Zone opens: energy stores; the energy budget; friction losses on the coaster", slots: [{ mode: "stores", elastic: false }, { mode: "budget" }, CLF, { mode: "push" }, { mode: "stores", elastic: false }, { mode: "dial", hard: false }, { mode: "after" }, { mode: "order", n: 3, decoy: false }] },
  { label: "Candy-Floss Lab opens: chemical or physical; mass in a closed jar; the heavier car", slots: [{ mode: "change", n: 4 }, { mode: "jar" }, { mode: "heavy" }, { mode: "budget" }, { mode: "change", n: 4 }, { mode: "ke" }, CLF, { mode: "order", n: 3, decoy: false }] },
  { label: "KE after a change; acceleration from a push; particle pictures", slots: [{ mode: "scale", hard: false }, { mode: "accel" }, { mode: "particles" }, { mode: "stores", elastic: false }, { mode: "jar" }, { mode: "dial", hard: true }, { mode: "heavy" }, { mode: "order", n: 3, decoy: false }] },
  { label: "Energy bar charts; evidence tables; a hill that can't fit the ride", slots: [{ mode: "bars" }, { mode: "evidence" }, { mode: "scale", hard: true }, { mode: "accel" }, { mode: "particles" }, { mode: "budget" }, CLF, { mode: "order", n: 3, decoy: true }] },
  { label: "Percentage friction loss; gas has mass; kinetic energy in the dip", slots: [{ mode: "loss" }, { mode: "gas" }, { mode: "drop" }, { mode: "evidence" }, { mode: "bars" }, { mode: "push" }, { mode: "change", n: 5 }, { mode: "order", n: 3, decoy: true }] },
  { label: "Elastic energy joins the stores; four hills; everything mixed", slots: [{ mode: "stores", elastic: true }, { mode: "drop" }, { mode: "loss" }, { mode: "scale", hard: true }, { mode: "accel" }, { mode: "gas" }, { mode: "particles" }, { mode: "order", n: 4, decoy: true }] },
];
export const CP_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string, art?: string): AnswerOption => (art ? { id, text, art } : { id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: CP_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], objectKind: mode === "order" ? "signoff" : modeKind(mode),
});
const modeKind = (mode: Mode) => ({ pe: "coaster", clear: "coaster", heavy: "coaster", drop: "coaster", ke: "dial", dial: "dial", scale: "dial", push: "bumper", after: "bumper", accel: "bumper", stores: "brake", budget: "brake", bars: "brake", loss: "brake", change: "floss", evidence: "floss", jar: "floss", particles: "floss", gas: "floss", order: "signoff" } as const)[mode];
/** Keypad answers: any number may be typed (decimals too), so typical wrong answers reach the diagnosis. */
const keyed = (value: number, unit: string) => ({ kind: "numeric" as const, value, tolerance: 0.001, unit });
const step = (rng: Rng, lo: number, hi: number, by: number) => rng.int(lo / by, hi / by) * by;
const G_CARD = "g = 10 N/kg (rounded from 9.8)";

// ------------------------------------------------------------------------------------------------ Energy Coaster
export function peItem(rng: Rng, id: string, seed: number, tutorial = false): Item {
  const mass = tutorial ? 500 : rng.pick([200, 300, 400, 500, 600] as const);
  const h = tutorial ? 40 : step(rng, 10, 60, 5);
  return {
    ...base(seed, "pe", id),
    ...(tutorial ? { tutorial: true } : {}),
    answer: keyed(peKJ(mass, h), "kJ"),
    params: { m: m("pe"), mass, h },
    prompt: tutorial
      ? { line: "cp.prompt.tutorial", text: `The ${mass} kg car is pulled to the top of the ${h} m lift hill. Work out its GPE = m × g × h in kJ, then press Done.` }
      : { line: "cp.prompt.pe", text: `The ${mass} kg car is pulled to the top of the ${h} m lift hill. How much gravitational potential energy does it store, in kJ?` },
    a11yDescription: `A coaster car with a mass of ${mass} kilograms sits at the top of a lift hill ${h} metres above the lowest point of the ride. ${G_CARD}. 1 kilojoule is 1000 joules. Type the gravitational potential energy in kilojoules, then press Done.`,
  };
}

function clearItem(rng: Rng, friction: boolean, id: string, seed: number): Item {
  let h1: number, h2: number, loss = 0;
  const want = rng.pick(friction ? (["clears", "clears", "rolls", "rolls", "just"] as const) : (["clears", "clears", "rolls", "just", "just"] as const));
  if (!friction) {
    h1 = step(rng, 30, 60, 5);
    h2 = want === "clears" ? h1 - step(rng, 5, 15, 5) : want === "just" ? h1 : h1 + step(rng, 5, 10, 5);
  } else {
    loss = rng.pick([10, 20, 25] as const);
    h1 = loss === 25 ? rng.pick([40, 60, 80] as const) : rng.pick([40, 50, 60] as const);
    const e = energyHeight(h1, loss);
    h2 = want === "clears" ? e - rng.int(2, 5) : want === "just" ? e : e + rng.int(1, h1 - e - 1);
  }
  const right = clearOutcome(h1, h2, loss);
  const options = rng.shuffle(CLEAR_OUTCOMES.map((o) => opt(o, CLEAR_TEXT[o])));
  const fr = loss ? ` Friction turns ${loss}% of its starting energy into heat before the crest.` : " No friction on this section.";
  return {
    ...base(seed, "clear", id),
    answer: { kind: "choice", correct: right, options },
    params: { m: m("clear"), h1, h2, loss },
    prompt: { line: loss ? "cp.prompt.clearf" : "cp.prompt.clear", text: `The car starts from rest at the top of the ${h1} m lift hill. Can it get over the ${h2} m crest?${fr}` },
    a11yDescription: `Track profile: the car is released from rest at the top of a ${h1} metre lift hill. The next crest is ${h2} metres high.${loss ? ` On the way, friction turns ${loss} percent of the car's starting energy into heat (a simplified, made-up rate).` : " There is no friction on this section."} Choose what happens.`,
  };
}

function heavyItem(rng: Rng, id: string, seed: number): Item {
  const q = rng.int(0, 1);
  const m1 = rng.pick([300, 400] as const);
  const m2 = m1 + step(rng, 100, 300, 100);
  const h = step(rng, 30, 60, 5);
  const text: Record<HeavyPick, string> = q
    ? { same: "Just as fast at the bottom as the lighter car", more: "Faster at the bottom than the lighter car", less: "Slower at the bottom than the lighter car" }
    : { same: `The same as the lighter car: crests up to just under ${h} m`, more: `Crests higher than ${h} m`, less: "Only lower crests than the lighter car" };
  return {
    ...base(seed, "heavy", id),
    answer: { kind: "choice", correct: "same", options: rng.shuffle(HEAVY_PICKS.map((k) => opt(k, text[k]))) },
    params: { m: m("heavy"), m1, m2, h, q },
    prompt: {
      line: q ? "cp.prompt.heavyv" : "cp.prompt.heavyh",
      text: `Brix swaps the ${m1} kg car for a ${m2} kg car full of riders. Both start from rest at ${h} m with no friction. ${q ? "What is the heavier car's speed at the bottom?" : "How high a crest can the heavier car get over?"}`,
    },
    a11yDescription: `Two coaster cars on the same track: a lighter car of ${m1} kilograms and a heavier car of ${m2} kilograms. Both are released from rest at ${h} metres, with no friction. ${q ? "Choose the heavier car's speed at the bottom." : "Choose how high the heavier car can climb."}`,
  };
}

function dropItem(rng: Rng, id: string, seed: number): Item {
  const mass = rng.pick([200, 300, 400, 500, 600] as const);
  const h2 = rng.pick([5, 10, 15] as const);
  const h1 = step(rng, h2 + 20, 60, 5);
  return {
    ...base(seed, "drop", id),
    answer: keyed(dropKJ(mass, h1, h2), "kJ"),
    params: { m: m("drop"), mass, h1, h2 },
    prompt: { line: "cp.prompt.drop", text: `The ${mass} kg car starts from rest at ${h1} m. The bottom of the dip is ${h2} m above the ground. With no friction, how much kinetic energy does it have in the dip, in kJ?` },
    a11yDescription: `Track profile: a ${mass} kilogram car is released from rest at ${h1} metres. The bottom of the next dip is ${h2} metres above the ground. No friction. ${G_CARD}. Type the kinetic energy in the dip in kilojoules, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Mass vs Speed Dial
const KE_CTX = ["go-kart (with its driver)", "bumper car (with its rider)", "log-flume boat", "swan pedal boat", "mini-coaster car"] as const;
function keItem(rng: Rng, id: string, seed: number): Item {
  const ctx = rng.int(0, KE_CTX.length - 1);
  const mass = rng.pick([40, 60, 80, 100, 120, 150, 200] as const);
  const v = rng.pick([3, 4, 5, 6, 8, 10] as const);
  return {
    ...base(seed, "ke", id),
    answer: keyed(keJ(mass, v), "J"),
    params: { m: m("ke"), mass, v, ctx },
    prompt: { line: "cp.prompt.ke", text: `The ${KE_CTX[ctx]} has a mass of ${mass} kg and moves at ${v} m/s. What is its kinetic energy, in joules?` },
    a11yDescription: `A ${KE_CTX[ctx]} on the test track: mass ${mass} kilograms, speed ${v} metres per second. Kinetic energy is one half times mass times speed squared. Type the kinetic energy in joules, then press Done.`,
  };
}
export const dialText = (a: number, b: number) => `Mass ×${a}, speed ×${b}`;
function dialItem(rng: Rng, hard: boolean, id: string, seed: number): Item {
  const target = rng.pick(hard ? ([4, 8, 9, 12, 18] as const) : ([2, 4, 9] as const));
  const [first, ...rest] = rng.shuffle(dialSolutions(target));
  const options = DIAL_MASS.flatMap((a) => DIAL_SPEED.map((b) => opt(dialId(a, b), dialText(a, b))));
  return {
    ...base(seed, "dial", id),
    answer: { kind: "choice", correct: first!, ...(rest.length ? { also: rest } : {}), options },
    params: { m: m("dial"), target },
    prompt: { line: "cp.prompt.dial", text: `Set the dials so the test car has ${target} times as much kinetic energy, then press Test.` },
    a11yDescription: `The Mass vs Speed Dial. The test car starts at mass times 1 and speed times 1. The target is ${target} times the kinetic energy. Use the mass and speed buttons to set the dials, then press Test.`,
  };
}
type Change = { mf: number; sf: number; text: string };
const CHANGES_EASY: readonly Change[] = [
  { mf: 1, sf: 2, text: "Its speed doubles" },
  { mf: 1, sf: 0.5, text: "Its speed halves" },
  { mf: 2, sf: 1, text: "Its mass doubles (more riders) at the same speed" },
];
const CHANGES_HARD: readonly Change[] = [...CHANGES_EASY, { mf: 1, sf: 3, text: "Its speed triples" }, { mf: 3, sf: 1, text: "Its mass triples (more riders) at the same speed" }];
function scaleItem(rng: Rng, hard: boolean, id: string, seed: number): Item {
  const list = hard ? CHANGES_HARD : CHANGES_EASY;
  const ci = rng.int(0, list.length - 1);
  const c = list[ci]!;
  const e0 = rng.pick([400, 800, 1200, 1600, 2000, 2400, 3200] as const);
  return {
    ...base(seed, "scale", id),
    answer: keyed(scaledKE(e0, c.mf, c.sf), "J"),
    params: { m: m("scale"), e0, mf: c.mf, sf: c.sf },
    prompt: { line: "cp.prompt.scale", text: `The test car has ${fmtNum(e0)} J of kinetic energy. ${c.text}. How much kinetic energy does it have now, in joules?` },
    a11yDescription: `Data card. Before: kinetic energy ${e0} joules. Change: ${c.text.toLowerCase()}. After: kinetic energy unknown. Type the new kinetic energy in joules, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Bumper Cars
const MASSES = [150, 200, 250, 300] as const;
function bumperSetup(rng: Rng, needDiff: boolean) {
  const kind = needDiff ? rng.int(0, 1) : rng.int(0, 2);
  let heavy: number = rng.pick(MASSES.slice(1));
  const light = rng.pick(MASSES.filter((x) => x < heavy));
  let mH = heavy, mL = light, vH: number, vL: number;
  if (kind === 0) { vH = rng.int(2, 4); vL = 0; } // heavy and moving into a light parked car
  else if (kind === 1) { vL = rng.int(3, 4); vH = rng.int(1, 2); } // light and fast into heavy and slow
  else { heavy = light; mH = mL = light; vH = rng.int(2, 4); vL = 0; } // same mass, one parked
  const heavyIsRed = rng.chance(0.5);
  const mass: Record<Car, number> = heavyIsRed ? { red: mH, blue: mL } : { red: mL, blue: mH };
  const speed: Record<Car, number> = heavyIsRed ? { red: vH, blue: vL } : { red: vL, blue: vH };
  return { mass, speed };
}
const carDesc = (c: Car, mass: Record<Car, number>, speed: Record<Car, number>) => `${CAR_NAME[c]} (${mass[c]} kg, ${speed[c] === 0 ? "parked" : `${speed[c]} m/s`})`;
const mover = (speed: Record<Car, number>): Car => (speed.red >= speed.blue ? "red" : "blue");
function bumperParams(mode: Mode, mass: Record<Car, number>, speed: Record<Car, number>) {
  return { m: m(mode), mr: mass.red, mb: mass.blue, vr: speed.red, vb: speed.blue };
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function pushItem(rng: Rng, id: string, seed: number): Item {
  const { mass, speed } = bumperSetup(rng, false);
  const a = mover(speed), b: Car = a === "red" ? "blue" : "red";
  const options = rng.shuffle([
    opt("red", "The red car pushes harder"),
    opt("blue", "The blue car pushes harder"),
    opt("eq", "Both pushes are the same size, in opposite directions"),
  ]);
  return {
    ...base(seed, "push", id),
    answer: { kind: "choice", correct: "eq", options },
    params: bumperParams("push", mass, speed),
    prompt: { line: "cp.prompt.push", text: `${cap(carDesc(a, mass, speed))} bumps into ${carDesc(b, mass, speed)}. During the bump, which car pushes harder on the other?` },
    a11yDescription: `Bumper car rink, seen from above. The red car: ${mass.red} kilograms, ${speed.red === 0 ? "parked" : `moving at ${speed.red} metres per second`}. The blue car: ${mass.blue} kilograms, ${speed.blue === 0 ? "parked" : `moving at ${speed.blue} metres per second`}. They bump. Choose which car pushes harder on the other.`,
  };
}
function afterItem(rng: Rng, id: string, seed: number): Item {
  const { mass, speed } = bumperSetup(rng, true);
  const a = mover(speed), b: Car = a === "red" ? "blue" : "red";
  const options = rng.shuffle([
    opt("red", "The red car's speed changes more"),
    opt("blue", "The blue car's speed changes more"),
    opt("same", "Both speeds change by the same amount"),
  ]);
  return {
    ...base(seed, "after", id),
    answer: { kind: "choice", correct: lighter(mass), options },
    params: bumperParams("after", mass, speed),
    prompt: { line: "cp.prompt.after", text: `${cap(carDesc(a, mass, speed))} bumps into ${carDesc(b, mass, speed)}. Each car feels the same-size push. Whose speed changes more?` },
    a11yDescription: `Bumper car rink, seen from above. The red car: ${mass.red} kilograms. The blue car: ${mass.blue} kilograms. They bump, and each feels the same-size push. Choose whose speed changes more.`,
  };
}
function accelItem(rng: Rng, id: string, seed: number): Item {
  const acc = rng.pick([2, 3, 4, 5, 6] as const);
  const mass = rng.pick(MASSES);
  const other = rng.pick(MASSES.filter((x) => x !== mass));
  const f = acc * mass;
  const ask: Car = rng.chance(0.5) ? "red" : "blue";
  const oth: Car = ask === "red" ? "blue" : "red";
  const asPusher = rng.chance(0.5) ? 1 : 0; // 1: the force is stated as the asked car's push on the other (third law step)
  const pusher = asPusher ? ask : oth, pushed = asPusher ? oth : ask;
  return {
    ...base(seed, "accel", id),
    answer: keyed(f / mass, "m/s²"),
    params: { m: m("accel"), f, mass, other, ask: ask === "red" ? 0 : 1, rev: asPusher },
    prompt: { line: "cp.prompt.accel", text: `In a bump, ${CAR_NAME[pusher]} pushes ${CAR_NAME[pushed]} with a force of ${f} N. ${cap(CAR_NAME[ask])} has a mass of ${mass} kg and ${CAR_NAME[oth]} ${other} kg. What is ${CAR_NAME[ask]}'s acceleration during the bump, in m/s²?` },
    a11yDescription: `Bumper car rink. ${cap(CAR_NAME[pusher])} pushes ${CAR_NAME[pushed]} with a force of ${f} newtons. ${cap(CAR_NAME[ask])}: ${mass} kilograms. ${cap(CAR_NAME[oth])}: ${other} kilograms. Acceleration is force divided by mass. Type ${CAR_NAME[ask]}'s acceleration in metres per second squared, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Brake Zone
function storesItem(rng: Rng, elastic: boolean, id: string, seed: number): Item {
  const stores: Store[] = elastic ? [...STORES] : STORES.filter((s) => s !== "elastic");
  const picked = stores.map((s) => rng.pick(MOMENTS.filter((x) => x.store === s)));
  const items = rng.shuffle(picked.map((x) => opt(x.id, x.text)));
  const targets = rng.shuffle(stores.map((s) => opt(s, STORE_TEXT[s])));
  return {
    ...base(seed, "stores", id),
    answer: { kind: "match", pairs: Object.fromEntries(picked.map((x) => [x.id, x.store])), items, targets },
    params: { m: m("stores"), n: stores.length },
    prompt: { line: "cp.prompt.stores", text: "Sort each ride moment into the energy store that holds most of its energy, then press Check." },
    a11yDescription: `Sort ${items.length} ride moments into ${targets.length} energy stores: ${targets.map((t) => t.text).join("; ")}. Pick a moment, then pick its store. Press Check when every moment has a store.`,
  };
}
function budgetItem(rng: Rng, id: string, seed: number): Item {
  const total = step(rng, 60, 240, 20);
  const sound = step(rng, 4, 30, 2);
  const ask = rng.int(0, 1); // 0: ask sound + air, given the brakes; 1: ask the brakes, given sound + air
  const known = ask === 0 ? total - sound : sound;
  return {
    ...base(seed, "budget", id),
    answer: keyed(total - known, "kJ"),
    params: { m: m("budget"), total, known, ask },
    prompt: {
      line: "cp.prompt.budget",
      text: ask === 0
        ? `The car enters the brake zone with ${total} kJ of kinetic energy and stops. The brake fins gain ${known} kJ of thermal energy. How much goes to sound and warming the air, in kJ?`
        : `The car enters the brake zone with ${total} kJ of kinetic energy and stops. ${known} kJ goes to sound and warming the air. How much thermal energy do the brake fins gain, in kJ?`,
    },
    a11yDescription: `Brake zone energy budget. Energy in: ${total} kilojoules of kinetic energy; the car stops. ${ask === 0 ? `Brake fins gain ${known} kilojoules of thermal energy. Sound and warming the air: unknown.` : `Sound and warming the air: ${known} kilojoules. Brake fins: unknown.`} Type the unknown energy in kilojoules, then press Done.`,
  };
}
export type BarsScene = "dip" | "dipf" | "brake";
export const BARS_SCENES: readonly BarsScene[] = ["dip", "dipf", "brake"];
export function barsFor(scene: BarsScene, e: number, q: number): { before: Bars; right: Bars; wrong: readonly Bars[] } {
  if (scene === "dip") return { before: [e, 0, 0], right: [0, e, 0], wrong: [[0, e / 2, 0], [e, e, 0]] };
  if (scene === "dipf") return { before: [e, 0, 0], right: [0, e - q, q], wrong: [[0, e - q, 0], [0, e, q]] };
  return { before: [0, e, 0], right: [0, 0, e], wrong: [[0, 0, 0], [0, 0, e / 2]] };
}
function barsItem(rng: Rng, id: string, seed: number): Item {
  const sc = rng.int(0, 2);
  const scene = BARS_SCENES[sc]!;
  const e = rng.pick([100, 120, 160, 200, 240] as const);
  const q = rng.pick([10, 20, 30] as const);
  const b = barsFor(scene, e, q);
  const options = rng.shuffle([b.right, ...b.wrong].map((x) => opt(barsKey(x), barsText(x), barsKey(x))));
  const when = scene === "brake" ? "after the brakes stop the car" : "at the bottom of the dip";
  return {
    ...base(seed, "bars", id),
    answer: { kind: "choice", correct: barsKey(b.right), options },
    params: { m: m("bars"), sc, e, q },
    prompt: {
      line: "cp.prompt.bars",
      text: scene === "brake"
        ? `The car brakes from ${e} kJ of kinetic energy to a stop. Which bar chart shows the energy after it stops?`
        : `The car starts from rest at the top with ${e} kJ of GPE.${scene === "dipf" ? ` Friction turns ${q} kJ into heat on the way down.` : " No friction."} Which bar chart shows the energy at the bottom of the dip (height 0 m)?`,
    },
    a11yDescription: `Energy bar charts. Before: ${barsText(b.before)}. Choose the chart that shows the energy ${when}.`,
  };
}
function lossItem(rng: Rng, id: string, seed: number): Item {
  const e = rng.pick([200, 240, 300, 400, 500, 600] as const);
  const loss = rng.pick([10, 15, 20, 25] as const);
  return {
    ...base(seed, "loss", id),
    answer: keyed(afterLoss(e, loss), "kJ"),
    params: { m: m("loss"), e, loss },
    prompt: { line: "cp.prompt.loss", text: `The car starts this section with ${e} kJ. Friction and air resistance turn ${loss}% of it into heat. How much energy is left as height and movement, in kJ?` },
    a11yDescription: `Track section energy card. Energy in: ${e} kilojoules. ${loss} percent becomes heat (a simplified, made-up rate). Type the energy left as gravitational potential and kinetic energy, in kilojoules, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Candy-Floss Lab
function changeItem(rng: Rng, n: 4 | 5, id: string, seed: number): Item {
  const chem = rng.shuffle(CHANGES.filter((c) => c.tag === "chemical")).slice(0, rng.int(1, 2));
  const traps = rng.shuffle(CHANGES.filter((c) => c.tag === "colour" || c.tag === "dissolve")).slice(0, 1);
  const rest = rng.shuffle(CHANGES.filter((c) => c.tag !== "chemical" && !traps.includes(c))).slice(0, n - chem.length - traps.length);
  const options = rng.shuffle([...chem, ...traps, ...rest].map((c) => opt(c.id, c.text)));
  return {
    ...base(seed, "change", id),
    answer: { kind: "set", correct: chem.map((c) => c.id), options },
    params: { m: m("change"), n },
    prompt: { line: "cp.prompt.change", text: "Tick every chemical change around the candy-floss stall, then press Check." },
    a11yDescription: `${options.length} changes seen around the candy-floss stall. Select every chemical change (a new substance forms), then press Check.`,
  };
}
function evidenceItem(rng: Rng, id: string, seed: number): Item {
  const sc = rng.int(0, SCENARIOS.length - 1);
  const ev = EVIDENCE[SCENARIOS[sc]!];
  return {
    ...base(seed, "evidence", id),
    answer: { kind: "choice", correct: ev.right, options: rng.shuffle(ev.options.map((o) => opt(o.id, o.text))) },
    params: { m: m("evidence"), sc },
    prompt: { line: "cp.prompt.evidence", text: `Evidence table: ${ev.title.toLowerCase()}. Which conclusion does the evidence support?` },
    a11yDescription: `Evidence table for: ${ev.title}. ${ev.rows.map((r) => `${r[0]}: before, ${r[1]}; after, ${r[2]}`).join(". ")}. Choose the conclusion the evidence supports.`,
  };
}
function jarItem(rng: Rng, id: string, seed: number): Item {
  const kind = rng.int(0, 1); // 0 dissolve sugar in a jar of water; 1 fizz inside a sealed bottle
  const baseG = kind === 0 ? rng.pick([250, 300, 320, 350, 400] as const) : rng.pick([200, 240, 260, 300] as const);
  const added = kind === 0 ? rng.pick([10, 15, 20, 25, 30, 40] as const) : rng.pick([5, 8, 10, 12, 15] as const);
  return {
    ...base(seed, "jar", id),
    answer: keyed(baseG + added, "g"),
    params: { m: m("jar"), kind, base: baseG, added },
    prompt: {
      line: kind === 0 ? "cp.prompt.jar" : "cp.prompt.jarfizz",
      text: kind === 0
        ? `The jar of water weighs ${baseG} g. Brix stirs in ${added} g of sugar until it dissolves. What does the jar weigh now, in g?`
        : `A sealed bottle of vinegar weighs ${baseG} g. A ${added} g cup of baking soda sits inside, above the vinegar. Brix tips the sealed bottle and it fizzes. What does it all weigh now, in g?`,
    },
    a11yDescription: kind === 0
      ? `A scale reads ${baseG} grams for a jar of water. ${added} grams of sugar is stirred in until it dissolves. Type the new reading in grams, then press Done.`
      : `A sealed bottle of vinegar weighs ${baseG} grams. A small cup with ${added} grams of baking soda sits inside, above the vinegar. The sealed bottle is tipped so they mix and fizz; nothing can get in or out. Type the new reading in grams, then press Done.`,
  };
}
function particlesItem(rng: Rng, id: string, seed: number): Item {
  const qi = rng.int(0, PARTICLE_QS.length - 1);
  const q: ParticleQ = PARTICLE_QS[qi]!;
  const set = PARTICLE_SET[q];
  const options = rng.shuffle([set.right, ...set.wrong].map((pic) => opt(pic, PARTICLE_TEXT[pic], `pt-${pic}`)));
  const text: Record<ParticleQ, string> = {
    dissolve: "Sugar has dissolved in a cup of water. Which picture shows the particles?",
    liquid: "The dipping chocolate has melted. Which picture shows the particles in the liquid chocolate?",
    gas: "The air inside a bumper car's tyre is a gas. Which picture shows the particles of a gas?",
    expand: "On a hot day the steel coaster rail gets slightly longer. Which particle picture explains why?",
  };
  return {
    ...base(seed, "particles", id),
    answer: { kind: "choice", correct: set.right, options },
    params: { m: m("particles"), q: qi },
    prompt: { line: `cp.prompt.pt.${q}`, text: text[q] },
    a11yDescription: `${text[q]} Three particle pictures to choose from.`,
  };
}
function gasItem(rng: Rng, id: string, seed: number): Item {
  const q = rng.int(0, 1); // 0 open beaker (mass drops); 1 sealed bottle (mass stays)
  const before = rng.pick([180, 220, 250, 300] as const);
  const drop = rng.pick([2, 3, 4, 5] as const);
  const options = q === 0
    ? [opt("escaped", "Carbon dioxide gas escaped into the air, and gas has mass"), opt("destroyed", "Some of the matter was destroyed by the reaction"), opt("nomass", "The bubbles weigh less than nothing, so the liquid got lighter")]
    : [opt("same", "The same: the gas is trapped inside and still has mass"), opt("less", "Less: gas has no mass"), opt("more", "More: the new substances are heavier")];
  return {
    ...base(seed, "gas", id),
    answer: { kind: "choice", correct: q === 0 ? "escaped" : "same", options: rng.shuffle(options) },
    params: { m: m("gas"), q, before, drop },
    prompt: q === 0
      ? { line: "cp.prompt.gasopen", text: `Baking soda and vinegar fizz in an open beaker on the scale: ${before} g before, ${before - drop} g after. Why did the reading drop?` }
      : { line: "cp.prompt.gassealed", text: `The same fizz happens in a sealed bottle that reads ${before} g. What will the scale read after the fizzing stops?` },
    a11yDescription: q === 0
      ? `An open beaker on a scale. Before the fizzing: ${before} grams. After: ${before - drop} grams. Choose why the reading dropped.`
      : `A sealed bottle on a scale reads ${before} grams before the fizzing. Choose what it reads after.`,
  };
}

// ------------------------------------------------------------------------------------------------ Opening Sign-off (finale)
function orderItem(rng: Rng, n: 2 | 3 | 4, decoy: boolean, id: string, seed: number): Item {
  const loss = n === 4 ? rng.pick([10, 15] as const) : decoy ? rng.pick([10, 15, 20] as const) : 10;
  const h0 = loss === 15 ? rng.pick([60, 80, 100] as const) : rng.pick(n === 2 ? ([50, 60] as const) : ([50, 60, 70, 80] as const));
  const gap = (h0 * loss) / 100;
  const hills = Array.from({ length: n }, (_, i) => threshold(h0, loss, i + 1) - rng.int(1, gap - 1));
  const dec = decoy ? threshold(h0, loss, 1) + rng.int(1, gap - 1) : 0;
  const pieces = rng.shuffle([...hills.map((h, i) => opt(`h${i + 1}`, `${h} m`)), ...(decoy ? [opt("hx", `${dec} m`)] : [])]);
  const params: Record<string, number> = { m: m("order"), h0, loss, n, dec };
  hills.forEach((h, i) => (params[`h${i + 1}`] = h));
  return {
    ...base(seed, "order", id),
    closer: true,
    answer: { kind: "sequence", order: hills.map((_, i) => `h${i + 1}`), pieces },
    params,
    prompt: {
      line: decoy ? "cp.prompt.orderx" : "cp.prompt.order",
      text: `Sign-off: the car starts from rest at ${h0} m, and friction turns ${loss}% of its starting energy into heat on every section. Put the hills in an order it can clear${decoy ? " (one hill can't be used)" : ""}, then press Test run.`,
    },
    a11yDescription: `Opening sign-off. Lift hill ${h0} metres; the car starts from rest. Friction turns ${loss} percent of the starting energy into heat on every section (a simplified, made-up rate). Hill cards: ${pieces.map((x) => x.text).join(", ")}. Place ${n} hills on the track in an order the car can clear${decoy ? "; one card can't be used" : ""}, then press Test run.`,
  };
}

// ------------------------------------------------------------------------------------------------ the generator
export function itemFor(rng: Rng, slot: Slot, id: string, seed: number): Item {
  switch (slot.mode) {
    case "pe": return peItem(rng, id, seed);
    case "clear": return clearItem(rng, slot.friction, id, seed);
    case "heavy": return heavyItem(rng, id, seed);
    case "drop": return dropItem(rng, id, seed);
    case "ke": return keItem(rng, id, seed);
    case "dial": return dialItem(rng, slot.hard, id, seed);
    case "scale": return scaleItem(rng, slot.hard, id, seed);
    case "push": return pushItem(rng, id, seed);
    case "after": return afterItem(rng, id, seed);
    case "accel": return accelItem(rng, id, seed);
    case "stores": return storesItem(rng, slot.elastic, id, seed);
    case "budget": return budgetItem(rng, id, seed);
    case "bars": return barsItem(rng, id, seed);
    case "loss": return lossItem(rng, id, seed);
    case "change": return changeItem(rng, slot.n, id, seed);
    case "evidence": return evidenceItem(rng, id, seed);
    case "jar": return jarItem(rng, id, seed);
    case "particles": return particlesItem(rng, id, seed);
    case "gas": return gasItem(rng, id, seed);
    case "order": return orderItem(rng, slot.n, slot.decoy, id, seed);
  }
}

export const generateCoasterPark: ExerciseGenerator = (level, rng, index) => {
  const lv = Math.max(0, Math.min(CP_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `cp-${slot.mode}-l${lv}n${index}`, seed);
  return { ...item, params: { ...item.params, lv } };
};
