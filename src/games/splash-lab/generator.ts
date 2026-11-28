import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { createRng, type Rng } from "../../engine/rng";

/**
 * Dabble's Splash Lab — procedural exercises. PURE: same (level, rng, index, band) → same exercise.
 * Four inner games around one lab test tank, plus the Parade Check finale. Every item is a small experiment:
 * the child guesses, the board runs the test (splash, push, rain, sunshine), and the result stays on screen.
 * Levels unlock the games one by one and add at most three new ideas each. Index 0–6 rotate through the level's
 * item kinds (the newest first); index 7 is the finale (`closer`). Rationale: docs/worlds/splash-lab.md.
 *
 *   Lv  new ideas                               Sink or Float               Push the Boat       Rain Hat Shop        Sunny Ice Pops            Finale
 *   0   guess, spot (tutorial)                  guess · spot 2 "floats?"    —                   —                    —                         which boat floats (2)
 *   1   Push the Boat (race)                    same                        race: soft vs hard  —                    —                         floats (2)
 *   2   Rain Hat Shop; big log, big rock        + big log, big rock         race                hat: 2 hats          —                         floats (2)
 *   3   Ice Pops (melts first); 3 hats;         same                        race                hat: 3 hats          sun: melts first          floats AND dry (3)
 *       two-part finale
 *   4   tubs; flag (2 pushes); "which sinks?"   tubs 3 · spot sinks too     race · flag 2       hat 3                sun                       floats and dry (3)
 *   5   melt order; hats (tap all); spot 3      tubs 3 · spot 3             flag 2              hat 3 · hats 4       sun · melt (3 pictures)   floats and dry (3)
 *   6   flag 3 pushes; "stays frozen longer";   tubs 4                      race · flag 3       hats 4               sun + frozen longer · melt floats and dry (3)
 *       4 toys in the tubs
 *   7   shiny-paper trap; 4-boat finale         tubs 4 · spot 3             flag 3              hat · hats + shiny   sun both ways · melt      floats and dry (4)
 *
 * Nothing is timed. Accuracy: only solid things with clear-cut results in plain fresh water (no hollow toys, no
 * salt water); "it's made of wood, and wood floats" is a labelled simplification (density comes later).
 */
export const SL_AGES = [3, 5] as const;
export const SKILL = {
  float: "sci.matter.float",
  push: "sci.force.push-pull",
  props: "sci.matter.properties",
  heat: "sci.matter.heat",
} as const;

export type Mode = "guess" | "spot" | "tubs" | "race" | "flag" | "hat" | "hats" | "sun" | "melt" | "parade";
export const MODES: readonly Mode[] = ["guess", "spot", "tubs", "race", "flag", "hat", "hats", "sun", "melt", "parade"];
export type InnerGame = "sink-float" | "push-boat" | "rain-hat" | "ice-pops" | "parade-check";
export const GAME_OF: Record<Mode, InnerGame> = {
  guess: "sink-float",
  spot: "sink-float",
  tubs: "sink-float",
  race: "push-boat",
  flag: "push-boat",
  hat: "rain-hat",
  hats: "rain-hat",
  sun: "ice-pops",
  melt: "ice-pops",
  parade: "parade-check",
};

// ---------------------------------------------------------------- the things we test

export type Size = "small" | "medium" | "big";
export type Material = "wood" | "apple" | "leaf" | "cork" | "metal" | "stone" | "glass";
/**
 * Every thing is solid (nothing hollow, no air pockets that a child can't see) and behaves the same in any plain water.
 * No feather (it floats on trapped air and oils, and feeds "light things float"); the wooden spoon next to the metal
 * spoon shows the same shape in a different material, the clearest "made of" contrast.
 */
export const THINGS = {
  block: { floats: true, size: "medium", made: "wood", name: "wooden block" },
  apple: { floats: true, size: "medium", made: "apple", name: "apple" },
  leaf: { floats: true, size: "small", made: "leaf", name: "leaf" },
  cork: { floats: true, size: "small", made: "cork", name: "cork" },
  woodspoon: { floats: true, size: "medium", made: "wood", name: "wooden spoon" },
  stick: { floats: true, size: "small", made: "wood", name: "wooden stick" },
  log: { floats: true, size: "big", made: "wood", name: "big wooden log" },
  spoon: { floats: false, size: "medium", made: "metal", name: "metal spoon" },
  key: { floats: false, size: "small", made: "metal", name: "metal key" },
  pebble: { floats: false, size: "small", made: "stone", name: "little pebble" },
  marble: { floats: false, size: "small", made: "glass", name: "glass marble" },
  rock: { floats: false, size: "big", made: "stone", name: "big rock" },
} as const satisfies Record<string, { floats: boolean; size: Size; made: Material; name: string }>;
export type Thing = keyof typeof THINGS;
export const THING_IDS = Object.keys(THINGS) as Thing[];
const BASIC: readonly Thing[] = ["block", "apple", "leaf", "cork", "woodspoon", "stick", "spoon", "key", "pebble", "marble"];
/** The tutorial's thing: kept out of level 0's band so the first round never tests it twice. */
export const TUTORIAL_THING: Thing = "block";
const ALL: readonly Thing[] = THING_IDS;

export type Push = "soft" | "medium" | "hard";
export const PUSHES: readonly Push[] = ["soft", "medium", "hard"];
export type HatMat = "plastic" | "rubber" | "paper" | "wool" | "straw" | "sparkly";
export const HAT_MATS: readonly HatMat[] = ["plastic", "rubber", "paper", "wool", "straw", "sparkly"];
/** Rain runs off plastic and rubber; it soaks into paper (also shiny paper) and wool, and drips through the gaps in straw. */
export const WATERPROOF: Readonly<Record<HatMat, boolean>> = { plastic: true, rubber: true, paper: false, wool: false, straw: false, sparkly: false };
export type Hull = "wood" | "stone";
export type Roof = "plastic" | "paper" | "none";
export type MeltStep = "frozen" | "drip" | "puddle";
export const MELT_STEPS: readonly MeltStep[] = ["frozen", "drip", "puddle"];

// ---------------------------------------------------------------- level table

interface Level {
  kinds: readonly Mode[];
  things: readonly Thing[];
  spot: { n: 2 | 3; sinkToo: boolean };
  tubs: { n: 3 | 4 };
  flag: { n: 2 | 3 };
  hat: { n: 2 | 3; shiny: boolean };
  hats: { shiny: boolean };
  sun: { longer: boolean };
  parade: { form: "float" | "check"; n: 2 | 3 | 4 };
}

const SPOT2 = { n: 2, sinkToo: false } as const;
const HAT3 = { n: 3, shiny: false } as const;
export const SL_LEVELS: readonly Level[] = [
  { kinds: ["guess", "spot"], things: BASIC, spot: SPOT2, tubs: { n: 3 }, flag: { n: 2 }, hat: { n: 2, shiny: false }, hats: { shiny: false }, sun: { longer: false }, parade: { form: "float", n: 2 } },
  { kinds: ["race", "guess", "spot"], things: BASIC, spot: SPOT2, tubs: { n: 3 }, flag: { n: 2 }, hat: { n: 2, shiny: false }, hats: { shiny: false }, sun: { longer: false }, parade: { form: "float", n: 2 } },
  { kinds: ["hat", "race", "spot", "guess"], things: ALL, spot: SPOT2, tubs: { n: 3 }, flag: { n: 2 }, hat: { n: 2, shiny: false }, hats: { shiny: false }, sun: { longer: false }, parade: { form: "float", n: 2 } },
  { kinds: ["sun", "hat", "race", "guess", "spot"], things: ALL, spot: SPOT2, tubs: { n: 3 }, flag: { n: 2 }, hat: HAT3, hats: { shiny: false }, sun: { longer: false }, parade: { form: "check", n: 3 } },
  { kinds: ["tubs", "flag", "sun", "spot", "hat", "race", "guess"], things: ALL, spot: { n: 2, sinkToo: true }, tubs: { n: 3 }, flag: { n: 2 }, hat: HAT3, hats: { shiny: false }, sun: { longer: false }, parade: { form: "check", n: 3 } },
  { kinds: ["melt", "hats", "spot", "tubs", "flag", "sun", "hat"], things: ALL, spot: { n: 3, sinkToo: true }, tubs: { n: 3 }, flag: { n: 2 }, hat: HAT3, hats: { shiny: false }, sun: { longer: false }, parade: { form: "check", n: 3 } },
  { kinds: ["flag", "sun", "tubs", "hats", "melt", "race", "guess"], things: ALL, spot: { n: 3, sinkToo: true }, tubs: { n: 4 }, flag: { n: 3 }, hat: HAT3, hats: { shiny: false }, sun: { longer: true }, parade: { form: "check", n: 3 } },
  { kinds: ["hats", "tubs", "flag", "melt", "sun", "spot", "hat"], things: ALL, spot: { n: 3, sinkToo: true }, tubs: { n: 4 }, flag: { n: 3 }, hat: { n: 3, shiny: true }, hats: { shiny: true }, sun: { longer: true }, parade: { form: "check", n: 4 } },
];
export const SL_MAX_LEVEL = SL_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Parade Check finale. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(SL_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng) => ({ ages: SL_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999) });

// ---------------------------------------------------------------- art keys (data only; art.tsx draws them)

export const thingArt = (t: Thing) => `thing~${t}`;
export const hatArt = (m: HatMat) => `hat~${m}`;
export const boatArt = (hull: Hull, roof: Roof) => `boat~${hull}~${roof}`;
export const meltArt = (s: MeltStep) => `pop~${s}`;
export const thingOf = (art: string | undefined): Thing => {
  const t = (art ?? "").split("~")[1] as Thing;
  return t in THINGS ? t : "block";
};
export const hatOf = (art: string | undefined): HatMat => {
  const m = (art ?? "").split("~")[1] as HatMat;
  return HAT_MATS.includes(m) ? m : "paper";
};
export const boatOf = (art: string | undefined): { hull: Hull; roof: Roof } => {
  const [, hull = "wood", roof = "none"] = (art ?? "").split("~");
  return { hull: hull === "stone" ? "stone" : "wood", roof: roof === "plastic" || roof === "paper" ? roof : "none" };
};
export const meltOf = (art: string | undefined): MeltStep => {
  const s = (art ?? "").split("~")[1] as MeltStep;
  return MELT_STEPS.includes(s) ? s : "frozen";
};

const floaters = (pool: readonly Thing[]) => pool.filter((t) => THINGS[t].floats);
const sinkers = (pool: readonly Thing[]) => pool.filter((t) => !THINGS[t].floats);

/**
 * The band's subjects, decided up front from `band.seed` so one round never tests the same thing twice: for every guess
 * and spot index, whether it is about floating or sinking and which thing is its subject (the guessed thing, or the
 * spot target). Guesses alternate float / sink from a random start (about half each); things are drawn without
 * replacement from shuffled floaters and sinkers (level 0 leaves out the tutorial's block). `used` lists every subject,
 * so spot distractors can prefer things the round has not shown yet. Pure and cached per (level, band seed).
 */
export interface BandPlan { subject: Record<number, { thing: Thing; floats: boolean }>; used: readonly Thing[] }
const planCache = new Map<string, BandPlan>();
export function bandPlan(level: number, bandSeed: number): BandPlan {
  const key = `${level}:${bandSeed}`;
  const hit = planCache.get(key);
  if (hit) return hit;
  const p = SL_LEVELS[level]!;
  const rng = createRng(bandSeed ^ 0x51a5);
  const pool = level === 0 ? p.things.filter((t) => t !== TUTORIAL_THING) : p.things;
  const fl = rng.shuffle(floaters(pool));
  const sk = rng.shuffle(sinkers(pool));
  const start = rng.int(0, 1);
  const qStart = rng.int(0, 1);
  const subject: BandPlan["subject"] = {};
  let g = 0;
  let sp = 0;
  for (let i = 0; i < BAND - 1; i++) {
    const kind = p.kinds[i % p.kinds.length]!;
    let floats: boolean;
    if (kind === "guess") floats = (g++ + start) % 2 === 0;
    else if (kind === "spot") floats = !(p.spot.sinkToo && (sp++ + qStart) % 2 === 1);
    else continue;
    const from = floats ? fl : sk;
    // never runs dry for the level table (unit-tested); a cycle keeps it safe for any future table
    const thing = from.length ? from.shift()! : rng.pick(floats ? floaters(pool) : sinkers(pool));
    subject[i] = { thing, floats };
  }
  const plan = { subject, used: Object.values(subject).map((s) => s.thing) };
  if (planCache.size > 500) planCache.clear();
  planCache.set(key, plan);
  return plan;
}

// ---------------------------------------------------------------- Sink or Float: guess (one thing, float or sink?)

export function guessExercise(level: number, rng: Rng, index: number, things: readonly Thing[], band?: GeneratorBand, forced?: Thing): Gen {
  // about half float, half sink: the answer button is never a fixed slot
  const planned = !forced && band ? bandPlan(level, band.seed).subject[index] : undefined;
  const floats = forced ? THINGS[forced].floats : planned ? planned.floats : (index + rng.int(0, 1)) % 2 === 0;
  const thing = forced ?? planned?.thing ?? rng.pick(floats ? floaters(things) : sinkers(things));
  const t = THINGS[thing];
  const b = base(rng);
  return {
    ...b,
    id: forced ? "sl-guess-tutorial" : `sl-guess-${thing}-l${level}n${index}`,
    skillId: SKILL.float,
    objective: "Predict whether a solid thing will float or sink in water, then test it",
    answer: { kind: "choice", correct: floats ? "float" : "sink", options: [{ id: "float", text: "Floats" }, { id: "sink", text: "Sinks" }] },
    objectKind: thing,
    params: { mode: MODES.indexOf("guess"), th: THING_IDS.indexOf(thing) },
    // the two spoons are named by what they are made of (that IS the contrast); everything else by its short name
    prompt: thing === "spoon" || thing === "woodspoon"
      ? { line: "sl.prompt.guess.spoon", vars: { mat: thing === "spoon" ? "metal" : "wooden" }, text: `Will the ${thing === "spoon" ? "metal" : "wooden"} spoon float or sink?` }
      : { line: "sl.prompt.guess", vars: { thing }, text: `Will the ${thing} float or sink?` },
    a11yDescription: `${/^[aeiou]/.test(t.name) ? "An" : "A"} ${t.name} hangs over Dabble's test tank of water. Guess: will it float on top, or sink to the bottom? Then it drops in and you see.`,
  };
}

// ---------------------------------------------------------------- Sink or Float: spot (which one floats / sinks?)

export function spotExercise(level: number, rng: Rng, index: number, spec: Level["spot"], things: readonly Thing[], band?: GeneratorBand): Gen {
  const plan = band ? bandPlan(level, band.seed) : undefined;
  const planned = plan?.subject[index];
  const q: "float" | "sink" = planned ? (planned.floats ? "float" : "sink") : spec.sinkToo && (index + rng.int(0, 1)) % 2 === 1 ? "sink" : "float";
  const targetPool = q === "float" ? floaters(things) : sinkers(things);
  const otherPool = q === "float" ? sinkers(things) : floaters(things);
  const target = planned?.thing ?? rng.pick(targetPool);
  // distractors: things this round has not tested yet come first
  const fresh = rng.shuffle(otherPool.filter((t) => !plan?.used.includes(t)));
  const seen = rng.shuffle(otherPool.filter((t) => !!plan?.used.includes(t)));
  const others = [...fresh, ...seen].slice(0, spec.n - 1);
  const picks = rng.shuffle([{ t: target, right: true }, ...others.map((t) => ({ t, right: false }))]);
  const options: AnswerOption[] = picks.map((p, i) => ({ id: `o${i + 1}`, art: thingArt(p.t) }));
  const correct = options[picks.findIndex((p) => p.right)]!.id;
  const b = base(rng);
  return {
    ...b,
    id: `sl-spot-${q}-${spec.n}-l${level}n${index}`,
    skillId: SKILL.float,
    objective: `Use what things are made of to find the one that will ${q} in water`,
    answer: { kind: "choice", correct, options },
    objectKind: "tank",
    params: { mode: MODES.indexOf("spot"), q: q === "float" ? 0 : 1 },
    prompt: { line: `sl.prompt.spot.${q}`, text: `Which one ${q}s?` },
    a11yDescription: `${spec.n} things wait by the test tank: ${picks.map((p) => THINGS[p.t].name).join(", ")}. Choose the one that will ${q}. It drops in and you see.`,
  };
}

// ---------------------------------------------------------------- Sink or Float: tubs (sort into the float tub / sink tub)

export const TUB_TARGETS: readonly AnswerOption[] = [
  { id: "float", text: "Float tub", art: "tub~float" },
  { id: "sink", text: "Sink tub", art: "tub~sink" },
];
export function tubsExercise(level: number, rng: Rng, index: number, spec: Level["tubs"], things: readonly Thing[]): Gen {
  // at least one of each; never all the same
  const nFloat = rng.int(1, spec.n - 1);
  const chosen = rng.shuffle([...rng.shuffle(floaters(things)).slice(0, nFloat), ...rng.shuffle(sinkers(things)).slice(0, spec.n - nFloat)]);
  const items: AnswerOption[] = chosen.map((t, i) => ({ id: `t${i + 1}`, art: thingArt(t) }));
  const pairs = Object.fromEntries(chosen.map((t, i) => [`t${i + 1}`, THINGS[t].floats ? "float" : "sink"]));
  const b = base(rng);
  return {
    ...b,
    id: `sl-tubs-${spec.n}-l${level}n${index}`,
    skillId: SKILL.float,
    objective: "Sort things into floaters and sinkers by what they are made of",
    answer: { kind: "match", pairs, items, targets: [...TUB_TARGETS] },
    objectKind: "tank",
    params: { mode: MODES.indexOf("tubs"), n: spec.n },
    prompt: { line: "sl.prompt.tubs", text: "Put each thing in the float tub or the sink tub!" },
    a11yDescription: `${spec.n} things to test: ${chosen.map((t) => THINGS[t].name).join(", ")}. The float tub shows a toy on top of the water; the sink tub shows a toy at the bottom. Put each thing in a tub, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Push the Boat: race (which boat goes farther?)

export const BOAT_COLOURS = ["red", "blue", "green", "yellow"] as const;
export type BoatColour = (typeof BOAT_COLOURS)[number];
export function raceExercise(level: number, rng: Rng, index: number): Gen {
  const hardLane = rng.int(0, 1); // 0 = top boat gets the hard push
  const colour = rng.pick(BOAT_COLOURS);
  const correct = hardLane === 0 ? "a" : "b";
  const push = (lane: number) => (lane === hardLane ? "a hard push" : "a soft push");
  const b = base(rng);
  return {
    ...b,
    id: `sl-race-${correct}-l${level}n${index}`,
    skillId: SKILL.push,
    objective: "Predict that a harder push makes the same boat go farther",
    answer: { kind: "choice", correct, options: [{ id: "a", text: "Top boat" }, { id: "b", text: "Bottom boat" }] },
    objectKind: "boat",
    params: { mode: MODES.indexOf("race"), hard: hardLane, col: BOAT_COLOURS.indexOf(colour) },
    prompt: { line: "sl.prompt.race", text: "Which boat will go farther?" },
    a11yDescription: `Two of Bobbo's toy boats, the same size, side by side on calm water. The top boat gets ${push(0)}; the bottom boat gets ${push(1)}. Choose the boat that will go farther.`,
  };
}

// ---------------------------------------------------------------- Push the Boat: flag (which push stops at the flag?)

export const DIST_WORDS = { 2: ["near", "far"], 3: ["near", "in the middle", "far"] } as const;
export function flagExercise(level: number, rng: Rng, index: number, spec: Level["flag"]): Gen {
  const pushes: Push[] = spec.n === 2 ? ["soft", "hard"] : ["soft", "medium", "hard"];
  // where the flag stands: near → soft, (middle → medium), far → hard. The buttons keep their soft → hard order
  // (it is a scale); the right one moves because the flag does.
  const dist = (index + rng.int(0, spec.n - 1)) % spec.n;
  const correct = pushes[dist]!;
  const where = DIST_WORDS[spec.n][dist]!;
  const b = base(rng);
  return {
    ...b,
    id: `sl-flag-${spec.n}-${dist}-l${level}n${index}`,
    skillId: SKILL.push,
    objective: spec.n === 2 ? "Choose a soft or a hard push to make a boat go a short or a long way" : "Match the strength of a push to how far the boat must go",
    answer: { kind: "choice", correct, options: pushes.map((p) => ({ id: p, text: `${p === "medium" ? "Middle" : p === "soft" ? "Soft" : "Hard"} push` })) },
    objectKind: "flag",
    params: { mode: MODES.indexOf("flag"), n: spec.n, dist, col: rng.int(0, BOAT_COLOURS.length - 1) },
    prompt: { line: "sl.prompt.flag", text: "Which push gets the boat to the flag?" },
    a11yDescription: `Bobbo's toy boat waits at the start of a water lane. A flag stands ${where} along the lane. Choose ${spec.n === 2 ? "a soft or a hard push" : "a soft, middle or hard push"} to make the boat stop at the flag.`,
  };
}

// ---------------------------------------------------------------- Rain Hat Shop: hat (which hat keeps Bobbo dry?)

const SOAKERS: readonly HatMat[] = ["paper", "wool", "straw"];
export const HAT_NAME: Record<HatMat, string> = { plastic: "yellow plastic hat", rubber: "rubber cap", paper: "paper hat", wool: "woolly hat", straw: "straw hat", sparkly: "shiny sparkly paper hat" };
export function hatExercise(level: number, rng: Rng, index: number, spec: Level["hat"]): Gen {
  const dry: HatMat = rng.pick(["plastic", "rubber"] as const);
  // the shiny-paper trap (level 7): a shiny hat that still goes soggy is always one of the wrong hats
  const soak = spec.shiny ? ["sparkly" as HatMat, ...rng.shuffle([...SOAKERS]).slice(0, spec.n - 2)] : rng.shuffle([...SOAKERS]).slice(0, spec.n - 1);
  const mats = rng.shuffle([dry, ...soak]);
  const options: AnswerOption[] = mats.map((m, i) => ({ id: `h${i + 1}`, art: hatArt(m) }));
  const correct = options[mats.indexOf(dry)]!.id;
  const b = base(rng);
  return {
    ...b,
    id: `sl-hat-${spec.n}${spec.shiny ? "-shiny" : ""}-l${level}n${index}`,
    skillId: SKILL.props,
    objective: "Choose a material that keeps rain out for a rain hat, then test it",
    answer: { kind: "choice", correct, options },
    objectKind: "cloud",
    params: { mode: MODES.indexOf("hat"), n: spec.n },
    prompt: { line: "sl.prompt.hat", text: "Which hat keeps Bobbo dry in the rain?" },
    a11yDescription: `Bobbo stands under a little rain cloud. The hat shop has ${spec.n} hats: ${mats.map((m) => HAT_NAME[m]).join(", ")}. Choose the hat that keeps him dry. The rain tests it.`,
  };
}

// ---------------------------------------------------------------- Rain Hat Shop: hats (tap every hat that keeps him dry)

export function hatsExercise(level: number, rng: Rng, index: number, spec: Level["hats"]): Gen {
  const nDry = rng.chance(0.6) ? 2 : 1;
  const dry: HatMat[] = nDry === 2 ? ["plastic", "rubber"] : [rng.pick(["plastic", "rubber"] as const)];
  const soakPool: HatMat[] = spec.shiny ? ["sparkly", ...rng.shuffle([...SOAKERS])] : rng.shuffle([...SOAKERS]);
  const mats = rng.shuffle([...dry, ...soakPool.slice(0, 4 - nDry)]);
  const options: AnswerOption[] = mats.map((m, i) => ({ id: `h${i + 1}`, art: hatArt(m) }));
  const correct = options.filter((o) => WATERPROOF[hatOf(o.art)]).map((o) => o.id);
  const b = base(rng);
  return {
    ...b,
    id: `sl-hats-${nDry}${spec.shiny ? "-shiny" : ""}-l${level}n${index}`,
    skillId: SKILL.props,
    objective: "Find every material in a group that keeps rain out",
    answer: { kind: "set", correct, options },
    objectKind: "cloud",
    params: { mode: MODES.indexOf("hats"), dry: nDry },
    prompt: { line: "sl.prompt.hats", text: "Tap every hat that keeps Bobbo dry. Then press Ready!" },
    a11yDescription: `The hat shop has 4 hats: ${mats.map((m) => HAT_NAME[m]).join(", ")}. Choose every hat that keeps rain out, then press Ready. The rain tests them.`,
  };
}

// ---------------------------------------------------------------- Sunny Ice Pops: sun (sun or shade?)

export function sunExercise(level: number, rng: Rng, index: number, spec: Level["sun"]): Gen {
  const q: "first" | "longer" = spec.longer && (index + rng.int(0, 1)) % 2 === 1 ? "longer" : "first";
  const sunSide = rng.int(0, 1); // 0 = the sunny ice pop is on the left (top when stacked)
  const flavour = rng.int(0, 2);
  const correct = q === "first" ? "sun" : "shade";
  const options: AnswerOption[] = sunSide === 0
    ? [{ id: "sun", text: "Ice pop in the sun" }, { id: "shade", text: "Ice pop in the shade" }]
    : [{ id: "shade", text: "Ice pop in the shade" }, { id: "sun", text: "Ice pop in the sun" }];
  const b = base(rng);
  return {
    ...b,
    id: `sl-sun-${q}-${sunSide}-l${level}n${index}`,
    skillId: SKILL.heat,
    objective: q === "first" ? "Predict which of two ice pops melts faster: one in sunshine or one in shade" : "Predict which of two ice pops stays frozen longer: one in sunshine or one in shade",
    answer: { kind: "choice", correct, options },
    objectKind: "sun",
    params: { mode: MODES.indexOf("sun"), q: q === "first" ? 0 : 1, side: sunSide, fl: flavour },
    prompt: q === "first" ? { line: "sl.prompt.sun.first", text: "Which ice pop will melt first?" } : { line: "sl.prompt.sun.longer", text: "Which ice pop will stay frozen longer?" },
    a11yDescription: `Two ice pops, just the same, on a warm day. One sits in bright sunshine; the other sits in the shade under a big umbrella. Choose the one that will ${q === "first" ? "melt first" : "stay frozen longer"}.`,
  };
}

// ---------------------------------------------------------------- Sunny Ice Pops: melt (put three pictures in order)

export function meltExercise(level: number, rng: Rng, index: number): Gen {
  let perm = rng.shuffle([0, 1, 2]);
  for (let guard = 0; perm.every((v, i) => v === i) && guard < 8; guard++) perm = rng.shuffle([0, 1, 2]);
  if (perm.every((v, i) => v === i)) perm = [1, 2, 0];
  const flavour = rng.int(0, 2);
  const pieces: AnswerOption[] = perm.map((step, i) => ({ id: `p${i + 1}`, art: meltArt(MELT_STEPS[step]!), text: MELT_STEPS[step]! }));
  const order = MELT_STEPS.map((s) => pieces.find((p) => meltOf(p.art) === s)!.id);
  const b = base(rng);
  return {
    ...b,
    id: `sl-melt-${perm.join("")}-l${level}n${index}`,
    skillId: SKILL.heat,
    objective: "Put the steps of melting in order, from frozen to a puddle",
    answer: { kind: "sequence", order, pieces },
    objectKind: "pop",
    params: { mode: MODES.indexOf("melt"), fl: flavour },
    prompt: { line: "sl.prompt.meltOrder", text: "What happens in the sun? Put the pictures in order!" },
    a11yDescription: `Three pictures of one ice pop in the sun, mixed up: ${perm.map((s) => (s === 0 ? "frozen hard" : s === 1 ? "dripping" : "a puddle with a stick")).join(", ")}. Put them in order: first, next, last. Then press Ready.`,
  };
}

// ---------------------------------------------------------------- Parade Check (finale)

/** Parade rafts are flat, solid slabs (no hollow hull): a wooden raft or a stone raft, so only the material differs. */
export const BOAT_NAME = (hull: Hull, roof: Roof) => `${hull === "wood" ? "Wooden" : "Stone"} raft${roof === "none" ? "" : ` with a ${roof} roof`}`;
export function paradeExercise(level: number, rng: Rng, index: number, spec: Level["parade"]): Gen {
  const boats: { hull: Hull; roof: Roof }[] =
    spec.form === "float"
      ? [{ hull: "wood", roof: "none" }, { hull: "stone", roof: "none" }]
      : [{ hull: "wood", roof: "plastic" }, { hull: "wood", roof: "paper" }, { hull: "stone", roof: "plastic" }, { hull: "stone", roof: "paper" }].slice(0, spec.n) as { hull: Hull; roof: Roof }[];
  const shuffled = rng.shuffle(boats);
  const options: AnswerOption[] = shuffled.map((bt, i) => ({ id: `b${i + 1}`, art: boatArt(bt.hull, bt.roof) }));
  const correct = options[shuffled.findIndex((bt) => bt.hull === "wood" && (spec.form === "float" || bt.roof === "plastic"))]!.id;
  const b = base(rng);
  return {
    ...b,
    id: `sl-parade-${spec.form}-${spec.n}-l${level}n${index}`,
    skillId: spec.form === "float" ? SKILL.float : SKILL.props,
    objective: spec.form === "float" ? "Use what a raft is made of to choose one that floats" : "Check two things at once: a raft that floats and a roof that keeps rain out",
    answer: { kind: "choice", correct, options },
    objectKind: "raft",
    closer: true,
    params: { mode: MODES.indexOf("parade"), form: spec.form === "float" ? 0 : 1, n: spec.n },
    prompt: spec.form === "float" ? { line: "sl.prompt.raft.float", text: "Parade check! Which raft floats?" } : { line: "sl.prompt.raft.check", text: "Parade check! Which raft floats and keeps Bobbo dry?" },
    a11yDescription: `Puddle Parade check. ${shuffled.length} flat rafts wait on the bank: ${shuffled.map((bt) => BOAT_NAME(bt.hull, bt.roof).toLowerCase()).join("; ")}. ${spec.form === "float" ? "Choose the raft that floats." : "It is raining. Choose the raft that floats and keeps Bobbo dry."}`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generateSplashLab: ExerciseGenerator = (rawLevel, rng, index, band) => {
  const level = clampLevel(rawLevel);
  const p = SL_LEVELS[level]!;
  if (index % BAND === BAND - 1) return paradeExercise(level, rng, index, p.parade);
  const mode = p.kinds[(index % BAND) % p.kinds.length]!;
  switch (mode) {
    case "guess":
      return guessExercise(level, rng, index, p.things, band);
    case "spot":
      return spotExercise(level, rng, index, p.spot, p.things, band);
    case "tubs":
      return tubsExercise(level, rng, index, p.tubs, p.things);
    case "race":
      return raceExercise(level, rng, index);
    case "flag":
      return flagExercise(level, rng, index, p.flag);
    case "hat":
      return hatExercise(level, rng, index, p.hat);
    case "hats":
      return hatsExercise(level, rng, index, p.hats);
    case "sun":
      return sunExercise(level, rng, index, p.sun);
    case "melt":
      return meltExercise(level, rng, index);
    case "parade":
      return paradeExercise(level, rng, index, p.parade);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[ex.params?.mode ?? 0] ?? "guess";
export const guessThing = (ex: Pick<Exercise, "params">): Thing => THING_IDS[ex.params?.th ?? 0] ?? "block";
export const spotQ = (ex: Pick<Exercise, "params">): "float" | "sink" => ((ex.params?.q ?? 0) === 1 ? "sink" : "float");
export const sunQ = (ex: Pick<Exercise, "params">): "first" | "longer" => ((ex.params?.q ?? 0) === 1 ? "longer" : "first");
export const paradeForm = (ex: Pick<Exercise, "params">): "float" | "check" => ((ex.params?.form ?? 0) === 1 ? "check" : "float");
export const flagPushes = (ex: Pick<Exercise, "params">): Push[] => ((ex.params?.n ?? 2) === 3 ? ["soft", "medium", "hard"] : ["soft", "hard"]);
/** How far a push sends the boat, as a fraction of the lane (the flag for distance d of n stands at the same place). */
export const reachOf = (push: Push, n: number): number => {
  const i = n === 3 ? PUSHES.indexOf(push) : push === "hard" ? 1 : 0;
  return n === 3 ? [0.42, 0.63, 0.84][i]! : [0.45, 0.82][i]!;
};
export const flagAt = (ex: Pick<Exercise, "params">): number => {
  const n = ex.params?.n ?? 2;
  return reachOf(flagPushes(ex)[ex.params?.dist ?? 0]!, n);
};
