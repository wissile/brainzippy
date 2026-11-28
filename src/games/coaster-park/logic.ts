/**
 * Dabble's Coaster Park — pure physics and chemistry logic (no React, no DOM). Unit-tested in
 * tests/unit/coaster-park.test.ts. One model is shared by the generator, the boards, the hints and the tests, so a
 * question, its picture, its diagnosis and its worked model can never disagree.
 *
 * Model (simplified honestly for ages 12–14; every simplification is labelled on the board and in the world doc):
 *   g = 10 N/kg                      rounded from 9.8, as in Dabble's Rocket Lab
 *   gravitational potential energy   GPE = m × g × h   (h above the lowest point of the ride)
 *   kinetic energy                   KE  = ½ × m × v²
 *   friction                         a stated, made-up % of the car's STARTING energy becomes heat on each section
 *   energy height                    (energy the car still has as GPE + KE) ÷ (m × g): the highest crest it can reach
 *   bumper cars                      the two pushes in a collision are equal and opposite; acceleration a = F ÷ m
 *   chemistry                        a chemical change makes new substances; mass is conserved in a closed container
 * The park ("Thrill Ridge Park"), its rides and every number are fictional.
 */

export const G = 10;
export const G_REAL = 9.8;

// ------------------------------------------------------------------------------------------------ games and modes
export type Game = "coaster" | "dial" | "bumper" | "brake" | "floss" | "signoff";
export const GAMES: readonly Game[] = ["coaster", "dial", "bumper", "brake", "floss", "signoff"];
export type Mode =
  | "pe" | "clear" | "heavy" | "drop" // Energy Coaster
  | "ke" | "dial" | "scale" // Mass vs Speed Dial
  | "push" | "after" | "accel" // Bumper Cars
  | "stores" | "budget" | "bars" | "loss" // Brake Zone
  | "change" | "evidence" | "jar" | "particles" | "gas" // Candy-Floss Lab
  | "order"; // Opening Sign-off (the finale)
export const MODES: readonly Mode[] = [
  "pe", "clear", "heavy", "drop",
  "ke", "dial", "scale",
  "push", "after", "accel",
  "stores", "budget", "bars", "loss",
  "change", "evidence", "jar", "particles", "gas",
  "order",
];
export const GAME_OF: Record<Mode, Game> = {
  pe: "coaster", clear: "coaster", heavy: "coaster", drop: "coaster",
  ke: "dial", dial: "dial", scale: "dial",
  push: "bumper", after: "bumper", accel: "bumper",
  stores: "brake", budget: "brake", bars: "brake", loss: "brake",
  change: "floss", evidence: "floss", jar: "floss", particles: "floss", gas: "floss",
  order: "signoff",
};
export const GAME_TITLE: Record<Game, string> = {
  coaster: "Energy Coaster",
  dial: "Mass vs Speed Dial",
  bumper: "Bumper Cars",
  brake: "Brake Zone",
  floss: "Candy-Floss Lab",
  signoff: "Opening Sign-off",
};

type Params = { params?: Readonly<Record<string, number>> };
export const modeOf = (ex: Params): Mode => MODES[ex.params?.m ?? 0] ?? "pe";
export const gameOf = (ex: Params): Game => GAME_OF[modeOf(ex)];
export const p = (ex: Params, k: string, d = 0): number => ex.params?.[k] ?? d;

export type Mistake<W extends string> = { value: number; why: W };
export const round2 = (x: number) => Math.round(x * 100) / 100;
/** Keep the first mistake for each value; drop any that equal the right answer or can't be typed (≤ 0, not finite). */
export function uniq<W extends string>(right: number, xs: Mistake<W>[]): Mistake<W>[] {
  const seen = new Set<number>([round2(right)]);
  const out: Mistake<W>[] = [];
  for (const x of xs) {
    const v = round2(x.value);
    if (!Number.isFinite(v) || v <= 0 || seen.has(v)) continue;
    seen.add(v);
    out.push({ value: v, why: x.why });
  }
  return out;
}
/** Numbers as the board writes them: thin-space thousands (12 000), at most 2 decimals. */
export function fmtNum(x: number): string {
  const r = round2(x);
  const [i, d] = String(Math.abs(r)).split(".");
  const int = i!.length > 4 ? i!.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : i!;
  return `${r < 0 ? "−" : ""}${int}${d ? `.${d}` : ""}`;
}

// ------------------------------------------------------------------------------------------------ Energy Coaster
/** GPE in kJ for a car of m kg at h m (g = 10 N/kg). */
export const peKJ = (m: number, h: number) => (m * G * h) / 1000;
/** The same GPE worked with g = 9.8 (accepted as right too: real physics; the cards round g to 10). */
export const peKJ98 = (m: number, h: number) => round2((m * G_REAL * h) / 1000);
export type PeWhy = "noG" | "joules" | "halfGpe";
export function peMistakes(m: number, h: number): Mistake<PeWhy>[] {
  return uniq(peKJ(m, h), [
    { value: (m * h) / 1000, why: "noG" },
    { value: m * h, why: "noG" },
    { value: m * G * h, why: "joules" },
    { value: (m * G * h) / 2000, why: "halfGpe" },
  ]);
}

/** Energy height (m) at the next crest after one section that turns loss% of the starting energy into heat. */
export const energyHeight = (h1: number, loss: number) => (h1 * (100 - loss)) / 100;
export type ClearOutcome = "clears" | "just" | "rolls";
export const CLEAR_OUTCOMES: readonly ClearOutcome[] = ["clears", "just", "rolls"];
export function clearOutcome(h1: number, h2: number, loss: number): ClearOutcome {
  const e = energyHeight(h1, loss);
  return e > h2 ? "clears" : e === h2 ? "just" : "rolls";
}
export const CLEAR_TEXT: Record<ClearOutcome, string> = {
  clears: "It clears the crest, with speed to spare",
  just: "It just reaches the top, with no speed left",
  rolls: "It can't reach the top and rolls back",
};
export type ClearWhy = "usedUp" | "usedUpF" | "ignoredFriction" | "higher" | "spareQ" | "exactQ";
/** Why a child might pick `chosen` instead of the right outcome. */
export function clearWhy(h1: number, h2: number, loss: number, chosen: ClearOutcome): ClearWhy {
  const right = clearOutcome(h1, h2, loss);
  if (right === "just") return "exactQ";
  if (chosen === "rolls") return loss > 0 ? "usedUpF" : "usedUp"; // the car could make it: energy isn't used up just by moving
  if (h2 > h1) return "higher"; // it can never climb above where it started
  if (loss > 0 && h2 < h1) return "ignoredFriction";
  return chosen === "just" ? "spareQ" : "higher";
}

/** Heavier car: same top height, same speed at the bottom (mass cancels when there is no friction). */
export type HeavyPick = "same" | "more" | "less";
export const HEAVY_PICKS: readonly HeavyPick[] = ["same", "more", "less"];

/** KE (kJ) at a dip h2 for a car released from rest at h1 (no friction): GPE lost. */
export const dropKJ = (m: number, h1: number, h2: number) => (m * G * (h1 - h2)) / 1000;
export const dropKJ98 = (m: number, h1: number, h2: number) => round2((m * G_REAL * (h1 - h2)) / 1000);
export type DropWhy = "fullHeight" | "dipGpe" | "half" | "noG";
export function dropMistakes(m: number, h1: number, h2: number): Mistake<DropWhy>[] {
  return uniq(dropKJ(m, h1, h2), [
    { value: peKJ(m, h1), why: "fullHeight" },
    { value: peKJ(m, h2), why: "dipGpe" },
    { value: dropKJ(m, h1, h2) / 2, why: "half" },
    { value: (m * (h1 - h2)) / 1000, why: "noG" },
    { value: m * (h1 - h2), why: "noG" },
  ]);
}

// ------------------------------------------------------------------------------------------------ Mass vs Speed Dial
/** KE in joules. */
export const keJ = (m: number, v: number) => 0.5 * m * v * v;
export type KeWhy = "noHalf" | "noSquare" | "squareMass" | "doubled";
export function keMistakes(m: number, v: number): Mistake<KeWhy>[] {
  return uniq(keJ(m, v), [
    { value: m * v * v, why: "noHalf" },
    { value: 0.5 * m * v, why: "noSquare" },
    { value: 0.5 * m * m * v, why: "squareMass" },
    { value: m * v, why: "doubled" },
  ]);
}
/** The dial: mass ×1–×4 and speed ×1–×3; KE grows by mass factor × speed factor². */
export const DIAL_MASS = [1, 2, 3, 4] as const;
export const DIAL_SPEED = [1, 2, 3] as const;
export const dialId = (a: number, b: number) => `m${a}s${b}`;
export function parseDial(id: string): [number, number] {
  const m = /^m(\d)s(\d)$/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : [1, 1];
}
export const keFactor = (a: number, b: number) => a * b * b;
export const dialSolutions = (target: number) => DIAL_MASS.flatMap((a) => DIAL_SPEED.filter((b) => keFactor(a, b) === target).map((b) => dialId(a, b)));
export type DialWhy = "linear" | "squareMass" | "unchanged" | "tooMuch" | "tooLittle";
export function dialWhy(target: number, a: number, b: number): DialWhy {
  if (a === 1 && b === 1) return "unchanged";
  if (a * b === target) return "linear";
  if (a * a * b === target) return "squareMass";
  return keFactor(a, b) > target ? "tooMuch" : "tooLittle";
}
/** KE after a change: mass × mf, speed × sf (sf may be ½). */
export const scaledKE = (e0: number, mf: number, sf: number) => e0 * mf * sf * sf;
export type ScaleWhy = "linear" | "unchanged" | "squareMass";
export function scaleMistakes(e0: number, mf: number, sf: number): Mistake<ScaleWhy>[] {
  return uniq(scaledKE(e0, mf, sf), [
    ...(sf !== 1 ? [{ value: e0 * mf * sf, why: "linear" as const }] : []),
    ...(mf !== 1 ? [{ value: e0 * mf * mf * sf * sf, why: "squareMass" as const }] : []),
    { value: e0, why: "unchanged" },
  ]);
}

// ------------------------------------------------------------------------------------------------ Bumper Cars
export type Car = "red" | "blue";
export const CAR_NAME: Record<Car, string> = { red: "the red car", blue: "the blue car" };
/** Who pushes harder? Always equal and opposite (Newton's third law). */
export type PushPick = Car | "eq";
export type PushWhy = "bigger" | "faster" | "smaller";
export function pushWhy(chosen: Car, mass: Record<Car, number>, speed: Record<Car, number>): PushWhy {
  const other: Car = chosen === "red" ? "blue" : "red";
  if (mass[chosen] > mass[other]) return "bigger";
  if (speed[chosen] > speed[other]) return "faster";
  return "smaller";
}
/** Which car's speed changes more? The lighter one (same force, a = F ÷ m). */
export type AfterPick = Car | "same";
export const lighter = (mass: Record<Car, number>): Car => (mass.red < mass.blue ? "red" : "blue");
export type AccelWhy = "otherMass" | "inverted" | "shared" | "noDivide";
export function accelMistakes(f: number, m: number, mOther: number): Mistake<AccelWhy>[] {
  return uniq(f / m, [
    { value: f / mOther, why: "otherMass" },
    { value: m / f, why: "inverted" },
    { value: f / (m + mOther), why: "shared" },
    { value: f, why: "noDivide" },
  ]);
}

// ------------------------------------------------------------------------------------------------ Brake Zone
export type Store = "gpe" | "ke" | "thermal" | "elastic";
export const STORES: readonly Store[] = ["gpe", "ke", "thermal", "elastic"];
export const STORE_TEXT: Record<Store, string> = {
  gpe: "Gravitational potential (height)",
  ke: "Kinetic (movement)",
  thermal: "Thermal (warmth)",
  elastic: "Elastic potential (stretch or squash)",
};
export const STORE_SHORT: Record<Store, string> = { gpe: "Height (GPE)", ke: "Movement (KE)", thermal: "Thermal", elastic: "Elastic" };
/** Ride moments and the store holding most of the energy at that moment. */
export const MOMENTS: readonly { id: string; text: string; short: string; store: Store }[] = [
  { id: "lift", short: "Car at the top", text: "A car held still at the top of the lift hill", store: "gpe" },
  { id: "tower", short: "Drop-tower seats", text: "The drop-tower seats locked at the top", store: "gpe" },
  { id: "tank", short: "Flume top tank", text: "Water pumped up into the log flume's top tank", store: "gpe" },
  { id: "dip", short: "Car in the dip", text: "A car racing through the lowest dip", store: "ke" },
  { id: "bumper", short: "Zooming bumper car", text: "A bumper car zooming across the rink", store: "ke" },
  { id: "wheel", short: "Turning big wheel", text: "The big wheel turning at full speed", store: "ke" },
  { id: "fins", short: "Warm brake fins", text: "Brake fins, warm after stopping a car", store: "thermal" },
  { id: "bearing", short: "Warm wheel bearings", text: "Wheel bearings, warm after a day of rides", store: "thermal" },
  { id: "spring", short: "Squashed spring", text: "The launch spring squashed, ready to fire", store: "elastic" },
  { id: "bungee", short: "Stretched bungees", text: "The slingshot ride's bungee cords stretched tight", store: "elastic" },
];
export const momentById = (id: string) => MOMENTS.find((x) => x.id === id);

/** Energy budget: energy in = energy out (nothing is used up). */
export type BudgetWhy = "usedUp" | "whole" | "added" | "other";
export function budgetMistakes(total: number, known: number): Mistake<BudgetWhy>[] {
  return uniq(total - known, [
    { value: total, why: "whole" },
    { value: total + known, why: "added" },
    { value: known, why: "other" },
  ]);
}
/** Friction takes loss% of E on a section: what's left for GPE + KE. */
export const afterLoss = (e: number, loss: number) => (e * (100 - loss)) / 100;
export type LossWhy = "lossOnly" | "minusPercent" | "noLoss" | "added";
export function lossMistakes(e: number, loss: number): Mistake<LossWhy>[] {
  return uniq(afterLoss(e, loss), [
    { value: (e * loss) / 100, why: "lossOnly" },
    { value: e - loss, why: "minusPercent" },
    { value: e, why: "noLoss" },
    { value: e + (e * loss) / 100, why: "added" },
  ]);
}
/** Bar-chart options: the energy after the change, in kJ per store (gpe, ke, thermal). */
export type Bars = readonly [number, number, number];
export const barsKey = (b: Bars) => `bars-${b[0]}-${b[1]}-${b[2]}`;
export function parseBars(key: string): Bars | null {
  const m = /^bars-(\d+)-(\d+)-(\d+)$/.exec(key);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
export const barsTotal = (b: Bars) => b[0] + b[1] + b[2];
export const barsText = (b: Bars) => `Height ${b[0]} kJ, movement ${b[1]} kJ, thermal ${b[2]} kJ (total ${barsTotal(b)} kJ)`;

// ------------------------------------------------------------------------------------------------ Candy-Floss Lab
export type ChangeTag = "chemical" | "colour" | "dissolve" | "state";
/** Changes seen around the candy-floss stall (descriptions only: never instructions to heat anything). */
export const CHANGES: readonly { id: string; text: string; tag: ChangeTag }[] = [
  { id: "caramel", text: "Sugar in the stall's machine turns brown and smells of caramel", tag: "chemical" },
  { id: "fizz", text: "Baking soda and vinegar fizz in the cleaning bucket", tag: "chemical" },
  { id: "rust", text: "A steel rail by the flume slowly goes rusty", tag: "chemical" },
  { id: "sour", text: "Milk left in the sun at the café goes sour", tag: "chemical" },
  { id: "colour", text: "Pink food colouring is stirred into white sugar", tag: "colour" },
  { id: "dissolve", text: "Sugar dissolves in a cup of water", tag: "dissolve" },
  { id: "damp", text: "Candy floss shrinks into a sticky blob in damp air", tag: "dissolve" },
  { id: "slush", text: "The ice in a slushie melts", tag: "state" },
  { id: "choc", text: "Melted chocolate on a dipped banana sets hard as it cools", tag: "state" },
];
export const changeById = (id: string) => CHANGES.find((c) => c.id === id);

/** Evidence tables: four scenarios, each with its evidence rows and three conclusions (one supported). */
export type Scenario = "caramel" | "colour" | "dissolve" | "fizz";
export const SCENARIOS: readonly Scenario[] = ["caramel", "colour", "dissolve", "fizz"];
export const EVIDENCE: Record<Scenario, { title: string; rows: readonly (readonly [string, string, string])[]; right: string; options: readonly { id: string; text: string }[] }> = {
  caramel: {
    title: "Sugar in the candy-floss machine, left too long",
    rows: [["Colour", "white", "brown"], ["Smell", "none", "toasty caramel"], ["After cooling: white sugar again?", "—", "no"]],
    right: "new",
    options: [
      { id: "new", text: "Chemical change: new substances formed (new colour and smell, and no sugar back)" },
      { id: "melted", text: "Physical change: it only melted, like ice" },
      { id: "hot", text: "No change: it is still sugar, just hotter" },
    ],
  },
  colour: {
    title: "Pink food colouring stirred into white sugar",
    rows: [["Colour", "white", "pink"], ["Smell", "sweet", "the same"], ["Paper test on a dissolved sample", "—", "sugar and pink dye separate"]],
    right: "mixed",
    options: [
      { id: "mixed", text: "Physical change: the sugar and dye are only mixed, no new substance" },
      { id: "colour", text: "Chemical change: the colour changed" },
      { id: "gone", text: "Chemical change: the white sugar was destroyed" },
    ],
  },
  dissolve: {
    title: "Sugar stirred into a cup of water",
    rows: [["Crystals", "visible", "can't be seen"], ["Mass on the scale", "250 g water + 10 g sugar", "260 g"], ["Let the water evaporate", "—", "sugar crystals are left"]],
    right: "spread",
    options: [
      { id: "spread", text: "Physical change: the sugar is still there, spread out in the water" },
      { id: "vanish", text: "Chemical change: the sugar disappeared, so it became something new" },
      { id: "gone", text: "The sugar is gone, so it no longer has any mass" },
    ],
  },
  fizz: {
    title: "Baking soda and vinegar in the cleaning bucket",
    rows: [["Bubbles", "none", "lots of gas"], ["Temperature", "20 °C", "17 °C"], ["Can you get the baking soda back?", "—", "no"]],
    right: "gas",
    options: [
      { id: "gas", text: "Chemical change: a new gas formed that wasn't there before" },
      { id: "air", text: "Physical change: the bubbles are just air stirred in" },
      { id: "mixonly", text: "Physical change: the powder only dissolved" },
    ],
  },
};

/**
 * Masses (grams). kind 0: sugar (added, from outside) dissolves in a jar of water (base): base + added.
 * kind 1: a sealed bottle already holding the vinegar (base) and a cup of baking soda (added) reads base + added before
 * the fizz, and the same after it (nothing gets in or out; the gas stays inside).
 */
export type JarKind = "dissolve" | "fizz";
export type JarWhy = "gone" | "gasMass" | "partOnly" | "subtracted" | "heavier";
export function jarMistakes(base: number, added: number, kind = 0): Mistake<JarWhy>[] {
  const total = base + added;
  if (kind === 1)
    return uniq(total, [
      { value: base, why: "gasMass" },
      { value: added, why: "partOnly" },
      { value: total + added, why: "heavier" },
    ]);
  return uniq(total, [
    { value: base, why: "gone" },
    { value: added, why: "partOnly" },
    { value: base - added, why: "subtracted" },
  ]);
}

/** Particle pictures: questions and options (art keys pt-<code>). */
export type ParticleQ = "dissolve" | "liquid" | "gas" | "expand";
export const PARTICLE_QS: readonly ParticleQ[] = ["dissolve", "liquid", "gas", "expand"];
export type ParticlePic = "solid" | "liquid" | "gasp" | "bigger" | "mixed" | "vanished" | "lump" | "vibrate";
export const PARTICLE_TEXT: Record<ParticlePic, string> = {
  solid: "Particles packed in neat rows, touching",
  liquid: "Particles touching but jumbled, free to slide past each other",
  gasp: "Particles far apart, spread through the space",
  bigger: "The same number of particles, each one drawn bigger",
  mixed: "Small sugar particles spread out between the water particles",
  vanished: "Only water particles, no sugar particles anywhere",
  lump: "Sugar particles still packed in a lump at the bottom",
  vibrate: "Same-size particles in rows, jiggling more and slightly further apart",
};
export const PARTICLE_SET: Record<ParticleQ, { right: ParticlePic; wrong: readonly ParticlePic[] }> = {
  dissolve: { right: "mixed", wrong: ["vanished", "lump"] },
  liquid: { right: "liquid", wrong: ["gasp", "bigger"] },
  gas: { right: "gasp", wrong: ["solid", "bigger"] },
  expand: { right: "vibrate", wrong: ["bigger", "gasp"] },
};

/** Open beaker vs sealed bottle (gas has mass). */
export type GasQ = "open" | "sealed";

// ------------------------------------------------------------------------------------------------ Opening Sign-off
/**
 * The finale: order the hills so the car (released from rest at H0, losing loss% of its starting energy per section)
 * clears every crest. Threshold before crest k (1-based): T_k = H0 × (1 − k × loss / 100). Hill k is chosen in
 * [T_(k+1), T_k), so the only order that works is tallest first; a decoy in [T_1, H0) can't go in at all.
 */
export const threshold = (h0: number, loss: number, k: number) => (h0 * (100 - k * loss)) / 100;
/** Does the car clear every hill in this order? */
export function rideClears(h0: number, loss: number, hills: readonly number[]): boolean {
  return hills.every((h, i) => threshold(h0, loss, i + 1) > h);
}
/** Index (0-based) of the first crest the car fails, or −1. */
export const firstFail = (h0: number, loss: number, hills: readonly number[]) => hills.findIndex((h, i) => threshold(h0, loss, i + 1) <= h);
