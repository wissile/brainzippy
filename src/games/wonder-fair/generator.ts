import type { AnswerOption, Exercise, ExerciseGenerator } from "../../engine/types";
import type { Rng } from "../../engine/rng";

/**
 * Dabble's Wonder Fair — procedural exercises. PURE: same (level, rng, index) → same exercise.
 * Five stalls (inner games) at one travelling fair, plus the Golden Ticket finale. Each exercise names its form in
 * `params.mode`; levels unlock forms and add at most three new ideas each. Index 0–6 of a band rotate through the
 * level's forms (newest first); index 7 is the Golden Ticket (`closer`). Rationale: docs/worlds/wonder-fair.md.
 *
 *   Lv  new ideas (≤ 3)                                   forms (rotation order)
 *   0   tutorial; Ramp Racers: push size, ramp height;    push ramp                                · ticket push/ramp
 *       Golden Ticket (one difference)
 *   1   Drum Stall: what is shaking, where sound starts   vibrate source push ramp
 *   2   Shadow Theatre: shadow shape; same push, heavier  shadow mass vibrate push source ramp
 *   3   Freezer: can it change back?; pitch (size, length) undo pitch shadow ramp mass vibrate push · 3 lanes · ticket + drum, freezer
 *   4   shadow side; freezer sorting; pitch: thickness     side sort pitch undo shadow mass source
 *   5   Magnet Fishing (pick one); light screens (sort);  magnet screens side pitch sort push vibrate · 3 instruments · ticket + shadow, magnet
 *       ticket with a second, irrelevant difference
 *   6   magnet: pick them all; chimes low→high; which     fishing chimes needs screens magnet pitch undo
 *       wagon needs the bigger push
 *   7   refreeze (melted is not gone); reverse questions  refreeze pitch undo fishing chimes side needs · undo 3 cards
 *       (lower, can't); pitch: tightness
 *   8   traps: hard pluck ≠ higher, big ≠ sounding;       pitch vibrate chimes fishing screens sort refreeze · 4 chimes · 6 things · 4 screens
 *       more pieces everywhere
 *
 * No answer is ever timed.
 */
export const WF_AGES = [5, 8] as const;
export const SKILL = {
  push: "sci.force.push-pull",
  sound: "sci.wave.sound",
  light: "sci.wave.light",
  reversible: "sci.matter.reversible",
  magnet: "sci.elec.magnet-materials",
} as const;

export type Form =
  | "push" | "ramp" | "mass" | "needs"
  | "vibrate" | "source" | "pitch" | "chimes"
  | "shadow" | "side" | "screens"
  | "undo" | "sort" | "refreeze"
  | "magnet" | "fishing"
  | "ticket";
export const FORMS: readonly Form[] = ["push", "ramp", "mass", "needs", "vibrate", "source", "pitch", "chimes", "shadow", "side", "screens", "undo", "sort", "refreeze", "magnet", "fishing", "ticket"];
export type Stall = "ramp-racers" | "drum-stall" | "shadow-theatre" | "freezer" | "magnet-fishing" | "golden-ticket";
export const STALL_OF: Record<Form, Stall> = {
  push: "ramp-racers", ramp: "ramp-racers", mass: "ramp-racers", needs: "ramp-racers",
  vibrate: "drum-stall", source: "drum-stall", pitch: "drum-stall", chimes: "drum-stall",
  shadow: "shadow-theatre", side: "shadow-theatre", screens: "shadow-theatre",
  undo: "freezer", sort: "freezer", refreeze: "freezer",
  magnet: "magnet-fishing", fishing: "magnet-fishing",
  ticket: "golden-ticket",
};
export const STALL_TITLE: Record<Stall, string> = {
  "ramp-racers": "Ramp Racers", "drum-stall": "Drum & String Stall", "shadow-theatre": "Shadow Theatre", freezer: "Ice-Lolly Freezer", "magnet-fishing": "Magnet Fishing", "golden-ticket": "Golden Ticket",
};

// ---------------------------------------------------------------- vocabularies (data; art.tsx draws them)

export const LANES = ["a", "b", "c"] as const;
/** Third answers shown in the tray ("the same", "no shadow"): misconception options that are never right. */
export const SAME = "same";
export const NONE = "none";
export const isTrayOption = (id: string): boolean => id === SAME || id === NONE;
export type Lane = (typeof LANES)[number];
/** Lanes are numbered (a badge on each), because they stack in tall boxes and sit side by side in wide ones. */
export const laneWord = (id: string, _n?: number): string => `lane ${LANES.indexOf(id as Lane) + 1}`;
export const WAGON_COLOURS = ["red", "blue", "green", "purple"] as const;
export type WagonColour = (typeof WAGON_COLOURS)[number];

export const INSTRUMENTS = ["drum", "band", "bell"] as const;
export type Instrument = (typeof INSTRUMENTS)[number];
export const INSTRUMENT_WORD: Record<Instrument, string> = { drum: "drum", band: "rubber band", bell: "bell" };
/** What makes a higher or lower sound: size (drums), thickness and tightness (rubber bands), length (chimes). */
export const PITCH_PROPS = ["size", "thick", "length", "tight"] as const;
export type PitchProp = (typeof PITCH_PROPS)[number];
export const PITCH_THING: Record<PitchProp, "drum" | "band" | "chime"> = { size: "drum", thick: "band", length: "chime", tight: "band" };
/** [higher-sounding, lower-sounding] words for each property. */
export const PITCH_WORDS: Record<PitchProp, readonly [string, string]> = { size: ["small", "big"], thick: ["thin", "thick"], length: ["short", "long"], tight: ["tight", "loose"] };

export const PUPPETS = ["bunny", "cat", "bird", "fish"] as const;
export type Puppet = (typeof PUPPETS)[number];

/** How much light a material lets through (1-PS4-3): clear-cut everyday examples only. */
export type LightClass = "through" | "some" | "none";
export const LIGHT_CLASSES: readonly LightClass[] = ["through", "some", "none"];
export const MATERIALS: Record<string, { light: LightClass; name: string }> = {
  glass: { light: "through", name: "clear glass" },
  wrap: { light: "through", name: "clear plastic wrap" },
  bottle: { light: "through", name: "clear plastic bottle" },
  tissue: { light: "some", name: "tissue paper" },
  wax: { light: "some", name: "wax paper" },
  frosted: { light: "some", name: "frosted glass" },
  card: { light: "none", name: "cardboard" },
  wood: { light: "none", name: "wooden board" },
  book: { light: "none", name: "book" },
  tray: { light: "none", name: "metal tray" },
};
/** "See-through", not "lets light through": translucent things let some light through too (content review N1). */
export const LIGHT_BIN_WORD: Record<LightClass, string> = { through: "See\u2011through", some: "Some light", none: "No light" };

/** Changes for the freezer stall (2-PS1-4). `back` = can be changed back by cooling or warming again. */
export const CHANGES: Record<string, { back: boolean; before: string; after: string; name: string }> = {
  ice: { back: true, before: "ice cube", after: "water", name: "ice melts into water" },
  freeze: { back: true, before: "juice", after: "ice lolly", name: "juice freezes into an ice lolly" },
  choc: { back: true, before: "chocolate", after: "melted chocolate", name: "chocolate melts" },
  butter: { back: true, before: "butter", after: "melted butter", name: "butter melts" },
  water: { back: true, before: "water", after: "ice cubes", name: "water freezes into ice cubes" },
  toast: { back: false, before: "bread", after: "toast", name: "bread is toasted" },
  egg: { back: false, before: "raw egg", after: "cooked egg", name: "an egg is cooked" },
  cake: { back: false, before: "cake batter", after: "baked cake", name: "batter is baked into a cake" },
  pop: { back: false, before: "corn kernels", after: "popcorn", name: "corn pops into popcorn" },
};
export type ChangeBin = "back" | "noBack";

/** Magnet fishing (3-PS2-3 context): iron and steel are pulled; aluminium, copper and non-metals are not. No coins. */
export type MagnetClass = "steel" | "metal" | "other";
export const THINGS: Record<string, { cls: MagnetClass; name: string }> = {
  clip: { cls: "steel", name: "steel paper clip" },
  nut: { cls: "steel", name: "steel nut" }, // not a spoon: stainless cutlery is often not magnetic
  nail: { cls: "steel", name: "iron nail" },
  bolt: { cls: "steel", name: "steel bolt" },
  pin: { cls: "steel", name: "steel safety pin" },
  can: { cls: "metal", name: "aluminium can" },
  foil: { cls: "metal", name: "aluminium foil" },
  wire: { cls: "metal", name: "copper wire" },
  block: { cls: "other", name: "wooden block" },
  duck: { cls: "other", name: "plastic duck" },
  marble: { cls: "other", name: "glass marble" },
  eraser: { cls: "other", name: "rubber eraser" },
};
const ofClass = (cls: MagnetClass) => Object.keys(THINGS).filter((k) => THINGS[k]!.cls === cls);

/** Golden Ticket scenarios: two set-ups that differ in one thing that matters (the cause). */
export const TICKET_STALLS = ["push", "ramp", "drum", "freezer", "shadow", "magnet"] as const;
export type TicketStall = (typeof TICKET_STALLS)[number];
export const REASONS: Record<string, string> = {
  push: "Push size", height: "Ramp height", size: "Drum size", cold: "Cold", material: "What it's made of",
  colour: "Colour", wheels: "Wheels", stick: "Drumstick", amount: "How much juice", shape: "Shape", bigness: "Size",
};
export const TICKET: Record<TicketStall, { cause: string; others: readonly [string, string]; skill: string; thing: string }> = {
  push: { cause: "push", others: ["colour", "wheels"], skill: SKILL.push, thing: "wagon" },
  ramp: { cause: "height", others: ["colour", "wheels"], skill: SKILL.push, thing: "car" },
  drum: { cause: "size", others: ["colour", "stick"], skill: SKILL.sound, thing: "drum" },
  freezer: { cause: "cold", others: ["colour", "amount"], skill: SKILL.reversible, thing: "juice" },
  shadow: { cause: "material", others: ["colour", "shape"], skill: SKILL.light, thing: "puppet" },
  magnet: { cause: "material", others: ["colour", "bigness"], skill: SKILL.magnet, thing: "clip" },
};

// ---------------------------------------------------------------- levels

interface Level {
  forms: readonly Form[];
  /** Ramp Racers lanes. */
  lanes: 2 | 3;
  /** Drum Stall "which one is making a sound?": instruments shown; bigStill = a bigger, still instrument as the trap. */
  vibrate: { n: 2 | 3; bigStill: boolean };
  /** Pitch: properties used; lower = also "which is lower?"; loud = the lower band is plucked hard (louder) as the trap. */
  pitch: { props: readonly PitchProp[]; lower: boolean; loud: boolean };
  chimes: 3 | 4;
  undo: { n: 2 | 3; cant: boolean };
  sort: 4 | 5;
  screens: 3 | 4;
  fishing: 5 | 6;
  /** Golden Ticket: scenarios on offer; extra = the set-ups also differ in colour (which does not matter). */
  ticket: { stalls: readonly TicketStall[]; extra: boolean };
}

const BASE: Omit<Level, "forms"> = {
  lanes: 2,
  vibrate: { n: 3, bigStill: false },
  pitch: { props: ["size", "length"], lower: false, loud: false },
  chimes: 3,
  undo: { n: 3, cant: false },
  sort: 4,
  screens: 3,
  fishing: 5,
  ticket: { stalls: ["push", "ramp"], extra: false },
};
// a ticket's stall must already have been met: shadow from L4, the drum and freezer tests from L4, magnets from L6
const T3 = { stalls: ["push", "ramp"], extra: false } as const;
const T4 = { stalls: ["push", "ramp", "drum", "freezer", "shadow"], extra: false } as const;
const T5 = { stalls: ["push", "ramp", "drum", "freezer", "shadow"], extra: true } as const;
const T6 = { stalls: TICKET_STALLS, extra: true } as const;
const P4 = { props: ["size", "length", "thick"], lower: false, loud: false } as const;

export const WF_LEVELS: readonly Level[] = [
  { ...BASE, forms: ["push", "ramp"] },
  { ...BASE, forms: ["vibrate", "source", "push", "ramp"] },
  { ...BASE, forms: ["shadow", "mass", "vibrate", "push", "source", "ramp"] },
  { ...BASE, forms: ["undo", "pitch", "shadow", "ramp", "mass", "vibrate", "push"], lanes: 3, ticket: T3 },
  { ...BASE, forms: ["side", "sort", "pitch", "undo", "shadow", "mass", "source"], lanes: 3, pitch: P4, ticket: T4 },
  { ...BASE, forms: ["magnet", "screens", "side", "pitch", "sort", "push", "vibrate"], lanes: 3, vibrate: { n: 3, bigStill: false }, pitch: P4, ticket: T5 },
  { ...BASE, forms: ["fishing", "chimes", "needs", "screens", "magnet", "pitch", "undo"], lanes: 3, vibrate: { n: 3, bigStill: false }, pitch: P4, ticket: T6 },
  {
    ...BASE, forms: ["refreeze", "pitch", "undo", "fishing", "chimes", "side", "needs"], lanes: 3, vibrate: { n: 3, bigStill: false },
    pitch: { props: ["size", "length", "thick", "tight"], lower: true, loud: false }, undo: { n: 3, cant: true }, ticket: T6,
  },
  {
    ...BASE, forms: ["pitch", "vibrate", "chimes", "fishing", "screens", "sort", "refreeze"], lanes: 3, vibrate: { n: 3, bigStill: true },
    pitch: { props: ["size", "length", "thick", "tight"], lower: true, loud: true }, chimes: 4, undo: { n: 3, cant: true }, screens: 4, fishing: 6, ticket: T6,
  },
];
export const WF_MAX_LEVEL = WF_LEVELS.length - 1;
/** Items per round (roundLength); the last index of every band is the Golden Ticket finale. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(WF_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const base = (rng: Rng) => ({ ages: WF_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999) });
const mode = (f: Form) => FORMS.indexOf(f);
/** A permutation that is not already in order (so there is always something to do). */
function scrambled(n: number, rng: Rng): number[] {
  let p = rng.shuffle(Array.from({ length: n }, (_, i) => i));
  for (let guard = 0; p.every((v, i) => v === i) && guard < 8; guard++) p = rng.shuffle(p);
  if (p.every((v, i) => v === i)) p = [...p.slice(1), p[0]!];
  return p;
}

// ---------------------------------------------------------------- Ramp Racers (choice: which lane)

/**
 * push   · same wagon, different push arrows (rank 0 soft … top hard) → which rolls farthest? (the hardest push)
 * ramp   · same car, ramps of different heights → which rolls farthest? (the highest ramp)
 * mass   · the same push, wagons with 0 / 1 / 3 sandbags → which rolls farthest? (the lightest)
 * needs  · both must reach the flag → which needs the bigger push? (the heaviest)
 * Each lane's rank (`r0…`) is shuffled across lanes, so the answer is never in a fixed place.
 */
export type RampForm = "push" | "ramp" | "mass" | "needs";
export const LOADS = [0, 1, 3] as const; // sandbags per load rank
export function rampExercise(form: RampForm, level: number, rng: Rng, index: number, lanes: 2 | 3, tutorial = false): Gen {
  // two lanes use the extremes (soft vs hard, low vs high, empty vs three sandbags), so the difference is clear-cut
  const ranks = lanes === 2 ? [0, 2] : [0, 1, 2];
  const perm = rng.shuffle([...ranks]);
  const colour = rng.pick(WAGON_COLOURS);
  const ids = LANES.slice(0, lanes);
  // two lanes get a third answer, "the same", so a first miss still leaves a real choice (the misconception that a
  // soft push, a low ramp or a load makes no difference); it is never right
  const options: AnswerOption[] = [...ids.map((id) => ({ id, text: laneWord(id) })), ...(lanes === 2 && form !== "needs" ? [{ id: SAME, text: "The same" }] : [])];
  const want = form === "mass" ? 0 : 2; // mass: the lightest goes farthest; push/ramp: the biggest; needs: the heaviest needs the biggest push
  const correct = ids[perm.indexOf(want)]!;
  const params: Record<string, number> = { mode: mode(form), n: lanes, col: WAGON_COLOURS.indexOf(colour) };
  perm.forEach((r, i) => (params[`r${i}`] = r));
  const how = lanes === 2 ? (form === "needs" ? "bigger" : "farther") : form === "needs" ? "biggest" : "the farthest";
  const thing = form === "ramp" ? "car" : "wagon";
  const prompts: Record<RampForm, { line: string; text: string }> = {
    push: { line: "wf.prompt.push", text: `Which wagon will roll ${how}?` },
    ramp: { line: "wf.prompt.ramp", text: `Which car will roll ${how}?` },
    // "both" only ever for two wagons; three get "every" (content review M1)
    mass: lanes === 2 ? { line: "wf.prompt.mass", text: `Same push for both. Which wagon will roll ${how}?` } : { line: "wf.prompt.mass.3", text: "Same push for every wagon. Which one will roll the farthest?" },
    needs: lanes === 2 ? { line: "wf.prompt.needs", text: `Both must reach the flag. Which wagon needs the ${how} push?` } : { line: "wf.prompt.needs.3", text: "Every wagon must reach the flag. Which one needs the biggest push?" },
  };
  const what = (r: number) =>
    form === "push" ? `${["a soft", "a medium", "a hard"][r]} push`
    : form === "ramp" ? `a ${["low", "middle-height", "high"][r]} ramp`
    : LOADS[r] === 0 ? "an empty wagon" : `a wagon with ${LOADS[r] === 1 ? "one sandbag" : "three sandbags"}`;
  const objectives: Record<RampForm, string> = {
    push: "Predict how the size of a push changes how far a wagon rolls",
    ramp: "Predict how the height of a ramp changes how far a car rolls",
    mass: "Predict how a wagon's load changes how far the same push sends it",
    needs: "Predict which wagon needs a bigger push to move the same distance",
  };
  const b = base(rng);
  return {
    ...b,
    id: tutorial ? "wf-push-tutorial" : `wf-${form}-${lanes}-l${level}n${index}`,
    skillId: SKILL.push,
    objective: objectives[form],
    answer: { kind: "choice", correct, options },
    objectKind: thing,
    params,
    prompt: { ...prompts[form], vars: { how } },
    a11yDescription: `Ramp Racers: ${lanes} lanes. ${perm.map((r, i) => `${laneWord(ids[i]!)}: ${what(r)}`).join("; ")}.${form === "mass" ? " Rumble gives every wagon the same push." : ""}${form === "needs" ? " Each wagon must reach the flag." : ""} Choose a lane${lanes === 2 && form !== "needs" ? ", or The same" : ""}.`,
    ...(tutorial ? { tutorial: true } : {}),
  };
}

// ---------------------------------------------------------------- Drum & String Stall

/** vibrate · n instruments, exactly one is shaking (wiggle lines) → which one is making a sound? */
export function vibrateExercise(level: number, rng: Rng, index: number, spec: Level["vibrate"]): Gen {
  const kinds = rng.shuffle([...INSTRUMENTS]).slice(0, spec.n);
  const sounding = rng.int(0, spec.n - 1);
  // the trap (level 8): the sounding one is small and a still one is big, so "big = makes the sound" is tested
  const sizes = kinds.map((_, i) => (spec.bigStill ? (i === sounding ? 0 : 1) : rng.int(0, 1)));
  const options: AnswerOption[] = kinds.map((k, i) => ({ id: `i${i + 1}`, art: `inst~${k}~${sizes[i]}~${i === sounding ? 1 : 0}`, text: INSTRUMENT_WORD[k] }));
  const b = base(rng);
  return {
    ...b,
    id: `wf-vibrate-${spec.n}-l${level}n${index}`,
    skillId: SKILL.sound,
    objective: "Tell that a sound comes from something that is shaking (vibrating)",
    answer: { kind: "choice", correct: options[sounding]!.id, options },
    objectKind: "drum",
    params: { mode: mode("vibrate"), n: spec.n, big: spec.bigStill ? 1 : 0 },
    prompt: { line: "wf.prompt.vibrate", text: "Which one is making a sound right now?" },
    a11yDescription: `The Drum Stall: ${kinds.map((k, i) => `a ${sizes[i] ? "big" : "small"} ${INSTRUMENT_WORD[k]}${i === sounding ? ", shaking with wiggle lines" : ", sitting still"}`).join("; ")}. Choose the one making a sound.`,
  };
}

/** source · Zuzu plays an instrument → where does the sound start: the shaking part, or Zuzu's ear? */
export function sourceExercise(level: number, rng: Rng, index: number): Gen {
  const inst = INSTRUMENTS[(index + rng.int(0, 2)) % INSTRUMENTS.length]!;
  const options: AnswerOption[] = rng.shuffle([
    { id: "part", art: `part~${inst}`, text: inst === "drum" ? "drum skin" : INSTRUMENT_WORD[inst] },
    { id: "ear", art: "ear", text: "Zuzu's ear" },
    { id: "hand", art: `hand~${inst}`, text: "Zuzu's hand" },
  ]);
  const lines: Record<Instrument, string> = {
    drum: "Zuzu taps the drum. Where does the sound start?",
    band: "Zuzu plucks the rubber band. Where does the sound start?",
    bell: "Zuzu rings the bell. Where does the sound start?",
  };
  const b = base(rng);
  return {
    ...b,
    id: `wf-source-${inst}-l${level}n${index}`,
    skillId: SKILL.sound,
    objective: "Tell that a sound starts where something shakes, and that ears hear it",
    answer: { kind: "choice", correct: "part", options },
    objectKind: inst === "band" ? "band" : inst,
    params: { mode: mode("source"), inst: INSTRUMENTS.indexOf(inst) },
    prompt: { line: `wf.prompt.source.${inst}`, text: lines[inst] },
    a11yDescription: `Zuzu plays the ${INSTRUMENT_WORD[inst]}. Three pictures: the ${inst === "drum" ? "drum skin" : INSTRUMENT_WORD[inst]}, Zuzu's ear and Zuzu's hand. Choose where the sound starts.`,
  };
}

/**
 * pitch · two of the same instrument that differ in one property (size, thickness, length or tightness) → which makes
 * the higher (or lower) sound? rank 0 = the higher-sounding one (small, thin, short, tight). With `loud`, the
 * lower-sounding band is plucked hard (bigger wiggles = louder) to test "louder = higher".
 */
export function pitchExercise(level: number, rng: Rng, index: number, spec: Level["pitch"]): Gen {
  const prop = spec.props[(index + rng.int(0, spec.props.length - 1)) % spec.props.length]!;
  const q: "higher" | "lower" = spec.lower && rng.chance(0.5) ? "lower" : "higher";
  const loud = spec.loud && q === "higher" && PITCH_THING[prop] === "band";
  const order = rng.shuffle([0, 1]);
  const options: AnswerOption[] = order.map((rank, i) => ({
    id: `p${i + 1}`,
    art: `pitch~${prop}~${rank}~${loud && rank === 1 ? 1 : 0}`,
    text: `${PITCH_WORDS[prop][rank]} ${PITCH_THING[prop]}`,
  }));
  options.push({ id: SAME, text: "They sound the same" }); // never right: they are made differently
  const want = q === "higher" ? 0 : 1;
  const thing = PITCH_THING[prop];
  const b = base(rng);
  return {
    ...b,
    id: `wf-pitch-${prop}-${q}${loud ? "-loud" : ""}-l${level}n${index}`,
    skillId: SKILL.sound,
    objective: q === "higher" ? `Predict which of two ${thing}s sounds higher from how it is made` : `Predict which of two ${thing}s sounds lower from how it is made`,
    answer: { kind: "choice", correct: options[order.indexOf(want)]!.id, options },
    objectKind: thing,
    params: { mode: mode("pitch"), prop: PITCH_PROPS.indexOf(prop), q: q === "higher" ? 0 : 1, loud: loud ? 1 : 0 },
    prompt: { line: "wf.prompt.pitch", vars: { thing, hl: q }, text: `Which ${thing} makes the ${q} sound?` },
    a11yDescription: `Two ${thing}s: ${order.map((rank) => `a ${PITCH_WORDS[prop][rank]} ${thing}${loud ? (rank === 1 ? ", plucked hard" : ", plucked gently") : ""}`).join(", and ")}. Choose the one that makes the ${q} sound, or They sound the same.`,
  };
}

/** chimes · 3–4 hanging chimes of different lengths → tap them from the lowest sound (longest) to the highest. */
export const CHIME_LENGTHS: Record<3 | 4, readonly number[]> = { 3: [100, 74, 50], 4: [100, 82, 64, 46] };
/** Every chime has its own name (by the length the picture shows), so a screen-reader user can order them. */
export const CHIME_NAMES: Record<3 | 4, readonly string[]> = { 3: ["longest chime", "middle chime", "shortest chime"], 4: ["longest chime", "second-longest chime", "second-shortest chime", "shortest chime"] };
export function chimesExercise(level: number, rng: Rng, index: number, n: 3 | 4): Gen {
  const lengths = CHIME_LENGTHS[n]; // order: lowest sound (longest) → highest (shortest)
  const perm = scrambled(n, rng);
  const pieces: AnswerOption[] = perm.map((rank, i) => ({ id: `c${i + 1}`, art: `chime~${lengths[rank]}`, text: CHIME_NAMES[n][rank]! }));
  const order = lengths.map((_, rank) => pieces[perm.indexOf(rank)]!.id);
  const b = base(rng);
  return {
    ...b,
    id: `wf-chimes-${n}-l${level}n${index}`,
    skillId: SKILL.sound,
    objective: `Order ${n} chimes from the lowest sound to the highest by their length`,
    answer: { kind: "sequence", order, pieces },
    objectKind: "chime",
    params: { mode: mode("chimes"), n },
    prompt: { line: "wf.prompt.chimes", text: "Tap the chimes from the lowest sound to the highest." },
    a11yDescription: `${n} hanging chimes of different lengths and a rack with ${n} spaces, from low sounds to high sounds. Put the chimes in order, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Shadow Theatre

/** shadow · a puppet in the torch beam → which shadow? the same shape, dark (not a coloured picture, not another shape). */
export function shadowExercise(level: number, rng: Rng, index: number): Gen {
  const puppet = PUPPETS[(index + rng.int(0, 3)) % PUPPETS.length]!;
  const other = rng.pick(PUPPETS.filter((p) => p !== puppet));
  const options: AnswerOption[] = rng.shuffle([
    { id: "dark", art: `shade~${puppet}~dark` },
    { id: "mirror", art: `shade~${puppet}~mirror` },
    { id: "other", art: `shade~${other}~dark` },
  ]).map((o, i) => ({ ...o, text: `Shadow ${i + 1}` }));
  const b = base(rng);
  return {
    ...b,
    id: `wf-shadow-${puppet}-l${level}n${index}`,
    skillId: SKILL.light,
    objective: "Predict the shadow an object makes when it blocks light",
    answer: { kind: "choice", correct: "dark", options },
    objectKind: `puppet-${puppet}`,
    params: { mode: mode("shadow"), pup: PUPPETS.indexOf(puppet), oth: PUPPETS.indexOf(other) },
    prompt: { line: "wf.prompt.shadow", vars: { puppet }, text: `Which shadow will the ${puppet} puppet make?` },
    a11yDescription: `The torch shines on a ${puppet} puppet. Three pictures: ${options.map((o) => (o.id === "dark" ? `a dark ${puppet} shape` : o.id === "mirror" ? `a colourful ${puppet} picture, like a mirror` : `a dark ${other} shape`)).join("; ")}. Choose the shadow.`,
  };
}

/** side · the torch shines from the left or right → on which side of the puppet does its shadow fall? (the far side) */
export function sideExercise(level: number, rng: Rng, index: number): Gen {
  const torch: "left" | "right" = (index + rng.int(0, 1)) % 2 === 0 ? "left" : "right";
  const options: AnswerOption[] = [
    { id: "l", text: "Left of the puppet" },
    { id: "r", text: "Right of the puppet" },
    { id: NONE, text: "No shadow" }, // never right: the puppet always blocks the light
  ];
  const puppet = rng.pick(PUPPETS);
  const b = base(rng);
  return {
    ...b,
    id: `wf-side-${torch}-l${level}n${index}`,
    skillId: SKILL.light,
    objective: "Predict where a shadow falls from where the light comes from",
    answer: { kind: "choice", correct: torch === "left" ? "r" : "l", options },
    objectKind: "torch",
    params: { mode: mode("side"), torch: torch === "left" ? 0 : 1, pup: PUPPETS.indexOf(puppet) },
    prompt: { line: "wf.prompt.side", vars: { side: torch }, text: `The torch shines from the ${torch}. Where will the shadow fall?` },
    a11yDescription: `A ${puppet} puppet stands in front of the theatre wall. The torch shines from the ${torch}. Choose the side of the wall where its shadow will fall: left or right of the puppet, or No shadow.`,
  };
}

/** screens · sort materials into lets light through / some light / no light (match, 3 bins). */
export function screensExercise(level: number, rng: Rng, index: number, n: 3 | 4): Gen {
  const byClass = (c: LightClass) => Object.keys(MATERIALS).filter((k) => MATERIALS[k]!.light === c);
  const picks = LIGHT_CLASSES.map((c) => rng.pick(byClass(c)));
  if (n === 4) {
    const extra = rng.pick(LIGHT_CLASSES);
    picks.push(rng.pick(byClass(extra).filter((k) => !picks.includes(k))));
  }
  const mats = rng.shuffle(picks);
  const items: AnswerOption[] = mats.map((m, i) => ({ id: `m${i + 1}`, art: `mat~${m}`, text: MATERIALS[m]!.name }));
  const targets: AnswerOption[] = LIGHT_CLASSES.map((c) => ({ id: c, art: `bin~${c}`, text: LIGHT_BIN_WORD[c] }));
  const pairs = Object.fromEntries(mats.map((m, i) => [`m${i + 1}`, MATERIALS[m]!.light]));
  const b = base(rng);
  return {
    ...b,
    id: `wf-screens-${n}-l${level}n${index}`,
    skillId: SKILL.light,
    objective: "Sort materials by how much light they let through",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "torch",
    params: { mode: mode("screens"), n },
    prompt: { line: "wf.prompt.screens", text: "Sort them: how much light gets through each one?" },
    a11yDescription: `${n} screens for the shadow theatre: ${mats.map((m) => MATERIALS[m]!.name).join(", ")}. Three boxes: lets light through, some light, no light. Put each screen in a box, then press Ready.`,
  };
}

// ---------------------------------------------------------------- Ice-Lolly Freezer

const changesWhere = (back: boolean) => Object.keys(CHANGES).filter((k) => CHANGES[k]!.back === back);

/** undo · change cards (before → after) → which one can be changed back? (from level 7 also: which one can't?) */
export function undoExercise(level: number, rng: Rng, index: number, spec: Level["undo"]): Gen {
  const cant = spec.cant && (index + rng.int(0, 1)) % 2 === 1;
  const odd = rng.pick(changesWhere(cant ? false : true));
  const rest = rng.shuffle(changesWhere(cant ? true : false)).slice(0, spec.n - 1);
  const cards = rng.shuffle([odd, ...rest]);
  const options: AnswerOption[] = cards.map((c, i) => ({ id: `k${i + 1}`, art: `change~${c}`, text: `${CHANGES[c]!.before} to ${CHANGES[c]!.after}` }));
  const b = base(rng);
  return {
    ...b,
    id: `wf-undo-${cant ? "cant" : "can"}-${spec.n}-l${level}n${index}`,
    skillId: SKILL.reversible,
    objective: "Tell changes that can be undone (melting, freezing) from changes that cannot (cooking)",
    answer: { kind: "choice", correct: options[cards.indexOf(odd)]!.id, options },
    objectKind: "lolly",
    params: { mode: mode("undo"), q: cant ? 1 : 0, n: spec.n },
    prompt: cant ? { line: "wf.prompt.undo.cant", text: "Which one can't be changed back?" } : { line: "wf.prompt.undo.can", text: "Which one can be changed back?" },
    a11yDescription: `${spec.n} change cards: ${cards.map((c) => CHANGES[c]!.name).join("; ")}. Choose the one that ${cant ? "can't" : "can"} be changed back.`,
  };
}

/** sort · 4–5 change cards → the "can change back" box or the "can't change back" box (match, 2 bins). */
export function sortExercise(level: number, rng: Rng, index: number, n: 4 | 5): Gen {
  const nBack = n === 4 ? 2 : rng.int(2, 3);
  const cards = rng.shuffle([...rng.shuffle(changesWhere(true)).slice(0, nBack), ...rng.shuffle(changesWhere(false)).slice(0, n - nBack)]);
  const items: AnswerOption[] = cards.map((c, i) => ({ id: `k${i + 1}`, art: `change~${c}`, text: `${CHANGES[c]!.before} to ${CHANGES[c]!.after}` }));
  const targets: AnswerOption[] = [
    { id: "back", art: "bin~back", text: "Can change back" },
    { id: "noBack", art: "bin~noBack", text: "Can't change back" },
  ];
  const pairs = Object.fromEntries(cards.map((c, i) => [`k${i + 1}`, CHANGES[c]!.back ? "back" : "noBack"]));
  const b = base(rng);
  return {
    ...b,
    id: `wf-sort-${n}-l${level}n${index}`,
    skillId: SKILL.reversible,
    objective: "Sort changes into those that can be undone and those that cannot",
    answer: { kind: "match", pairs, items, targets },
    objectKind: "lolly",
    params: { mode: mode("sort"), n },
    prompt: { line: "wf.prompt.sort", text: "Sort the changes. Can each one be changed back?" },
    a11yDescription: `${n} change cards: ${cards.map((c) => CHANGES[c]!.name).join("; ")}. Two boxes: can change back, and can't change back. Put each card in a box, then press Ready.`,
  };
}

/** refreeze · the lolly melted (or the chocolate melted) → what happens when it is cold again? It sets again. */
export function refreezeExercise(level: number, rng: Rng, index: number): Gen {
  const what: "juice" | "choc" = (index + rng.int(0, 1)) % 2 === 0 ? "juice" : "choc";
  const options: AnswerOption[] = rng.shuffle([
    { id: "again", art: `after~${what}~again`, text: what === "juice" ? "Frozen again" : "Hard again" },
    { id: "puddle", art: `after~${what}~puddle`, text: "Still runny" },
    { id: "gone", art: `after~${what}~gone`, text: "All gone" },
  ]);
  const b = base(rng);
  return {
    ...b,
    id: `wf-refreeze-${what}-l${level}n${index}`,
    skillId: SKILL.reversible,
    objective: "Predict that a melted solid is still there and sets again when it is cooled",
    answer: { kind: "choice", correct: "again", options },
    objectKind: what === "juice" ? "lolly" : "chocolate",
    params: { mode: mode("refreeze"), what: what === "juice" ? 0 : 1 },
    prompt: what === "juice"
      ? { line: "wf.prompt.refreeze.juice", text: "The ice lolly melted. What happens back in the freezer?" }
      : { line: "wf.prompt.refreeze.choc", text: "The chocolate melted. What happens when it cools down?" },
    a11yDescription: what === "juice"
      ? "A melted ice lolly: a puddle of juice in its mould goes back into the freezer. Three pictures: frozen again; still runny juice; an empty mould. Choose what happens."
      : "Melted chocolate in a dish is left to cool. Three pictures: hard chocolate again, in a new shape; still runny; an empty dish. Choose what happens.",
  };
}

// ---------------------------------------------------------------- Magnet Fishing

/** magnet · three things (one steel or iron, one other metal, one non-metal) → which will the magnet pick up? */
export function magnetExercise(level: number, rng: Rng, index: number): Gen {
  const things = rng.shuffle([rng.pick(ofClass("steel")), rng.pick(ofClass("metal")), rng.pick(ofClass("other"))]);
  const options: AnswerOption[] = things.map((t, i) => ({ id: `t${i + 1}`, art: `thing~${t}`, text: THINGS[t]!.name }));
  const correct = options[things.findIndex((t) => THINGS[t]!.cls === "steel")]!.id;
  const b = base(rng);
  return {
    ...b,
    id: `wf-magnet-l${level}n${index}`,
    skillId: SKILL.magnet,
    objective: "Predict which objects a magnet pulls: things made of iron or steel, not every metal",
    answer: { kind: "choice", correct, options },
    objectKind: "magnet",
    params: { mode: mode("magnet") },
    prompt: { line: "wf.prompt.magnet", text: "Which one will the magnet pick up?" },
    a11yDescription: `Three things in the fishing pond: ${things.map((t) => THINGS[t]!.name).join(", ")}. Choose the one the magnet will pick up.`,
  };
}

/** fishing · 5–6 things (2–3 steel or iron, ≥ 1 other metal) → tap every one the magnet will pick up, then Fish (set). */
export function fishingExercise(level: number, rng: Rng, index: number, n: 5 | 6): Gen {
  const nSteel = n === 5 ? 2 : rng.int(2, 3);
  const nMetal = rng.int(1, 2);
  const picks = [
    ...rng.shuffle(ofClass("steel")).slice(0, nSteel),
    ...rng.shuffle(ofClass("metal")).slice(0, nMetal),
    ...rng.shuffle(ofClass("other")).slice(0, n - nSteel - nMetal),
  ];
  const things = rng.shuffle(picks);
  const options: AnswerOption[] = things.map((t, i) => ({ id: `t${i + 1}`, art: `thing~${t}`, text: THINGS[t]!.name }));
  const correct = options.filter((_, i) => THINGS[things[i]!]!.cls === "steel").map((o) => o.id);
  const b = base(rng);
  return {
    ...b,
    id: `wf-fishing-${n}-l${level}n${index}`,
    skillId: SKILL.magnet,
    objective: "Choose every object a magnet will pull, by what each one is made of",
    answer: { kind: "set", correct, options },
    objectKind: "magnet",
    params: { mode: mode("fishing"), n },
    prompt: { line: "wf.prompt.fishing", text: "Tap everything the magnet will pick up. Then press Fish!" },
    a11yDescription: `${n} things in the fishing pond: ${things.map((t) => THINGS[t]!.name).join(", ")}. Choose every one the magnet will pick up, then press Fish.`,
  };
}

// ---------------------------------------------------------------- Golden Ticket (finale)

/**
 * Two set-ups (top and bottom) and their results: what made the difference? Options are picture "reason" chips.
 * Levels 0–4: only the cause differs. Levels 5+: the colour differs too (it doesn't matter), so the child has to use
 * what they learned at the stall, not just spot a difference.
 */
export function ticketExercise(level: number, rng: Rng, index: number, spec: Level["ticket"]): Gen {
  const stall = rng.pick(spec.stalls);
  const t = TICKET[stall];
  const lane: "1" | "2" = rng.chance(0.5) ? "1" : "2"; // the two tests carry number tags (they stack or sit side by side)
  const ids = rng.shuffle([t.cause, ...t.others]);
  const options: AnswerOption[] = ids.map((id) => ({ id, art: `reason~${id}`, text: REASONS[id]! }));
  const extra = spec.extra || stall === "shadow"; // a card puppet and a clear one never share a colour
  const prompts: Record<TicketStall, string> = {
    push: `In test ${lane}, the wagon rolled farther. What made the difference?`,
    ramp: `In test ${lane}, the car rolled farther. What made the difference?`,
    drum: `In test ${lane}, the drum sounded higher. What made the difference?`,
    freezer: `Only the juice in test ${lane} froze. What made the difference?`,
    shadow: `Only the puppet in test ${lane} made a dark shadow. What made the difference?`,
    magnet: `The magnet picked up only the clip in test ${lane}. What made the difference?`,
  };
  const results: Record<TicketStall, [string, string]> = {
    push: ["a wagon given a hard push rolled far", "a wagon of the same size given a soft push rolled a short way"],
    ramp: ["a car from a high ramp rolled far", "a car of the same size from a low ramp rolled a short way"],
    drum: ["a small drum made a high sound", "a big drum made a low sound"],
    freezer: ["a cup of juice in the freezer froze", "the same amount of juice on a warm table stayed runny"],
    shadow: ["a cardboard puppet made a dark shadow", "a clear plastic puppet made hardly any shadow"],
    magnet: ["the magnet picked up a steel clip", "it did not pick up an aluminium clip of the same size"],
  };
  const [win, lose] = results[stall];
  const b = base(rng);
  return {
    ...b,
    id: `wf-ticket-${stall}-l${level}n${index}`,
    skillId: t.skill,
    objective: "Find the one change that made the difference between two tests",
    answer: { kind: "choice", correct: t.cause, options },
    objectKind: "ticket",
    closer: true,
    params: { mode: mode("ticket"), st: TICKET_STALLS.indexOf(stall), lane: lane === "1" ? 0 : 1, extra: extra ? 1 : 0, col: rng.int(0, WAGON_COLOURS.length - 1) },
    prompt: { line: `wf.prompt.ticket.${stall}`, vars: { lane }, text: prompts[stall] },
    a11yDescription: `Golden Ticket: two tests. Test ${lane}: ${win}. Test ${lane === "1" ? "2" : "1"}: ${lose}.${extra ? " Their colours are different too." : " Everything else looks the same."} Choose what made the difference.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generateWonderFair: ExerciseGenerator = (rawLevel, rng, index) => {
  const level = clampLevel(rawLevel);
  const p = WF_LEVELS[level]!;
  if (index % BAND === BAND - 1) return ticketExercise(level, rng, index, p.ticket);
  const form = p.forms[(index % BAND) % p.forms.length]!;
  switch (form) {
    case "push":
    case "ramp":
    case "mass":
    case "needs":
      return rampExercise(form, level, rng, index, p.lanes);
    case "vibrate":
      return vibrateExercise(level, rng, index, p.vibrate);
    case "source":
      return sourceExercise(level, rng, index);
    case "pitch":
      return pitchExercise(level, rng, index, p.pitch);
    case "chimes":
      return chimesExercise(level, rng, index, p.chimes);
    case "shadow":
      return shadowExercise(level, rng, index);
    case "side":
      return sideExercise(level, rng, index);
    case "screens":
      return screensExercise(level, rng, index, p.screens);
    case "undo":
      return undoExercise(level, rng, index, p.undo);
    case "sort":
      return sortExercise(level, rng, index, p.sort);
    case "refreeze":
      return refreezeExercise(level, rng, index);
    case "magnet":
      return magnetExercise(level, rng, index);
    case "fishing":
      return fishingExercise(level, rng, index, p.fishing);
    case "ticket":
      return ticketExercise(level, rng, index, p.ticket);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "push";
export const stallOf = (ex: Pick<Exercise, "params">): Stall => STALL_OF[formOf(ex)];
/** Ramp Racers: each lane's rank (0 small … 2 big), top to bottom. */
export const laneRanks = (ex: Pick<Exercise, "params">): number[] => Array.from({ length: ex.params?.n ?? 2 }, (_, i) => ex.params?.[`r${i}`] ?? 0);
export const ticketStallOf = (ex: Pick<Exercise, "params">): TicketStall => TICKET_STALLS[ex.params?.st ?? 0] ?? "push";
export const pitchPropOf = (ex: Pick<Exercise, "params">): PitchProp => PITCH_PROPS[ex.params?.prop ?? 0] ?? "size";
export const pitchQOf = (ex: Pick<Exercise, "params">): "higher" | "lower" => ((ex.params?.q ?? 0) === 1 ? "lower" : "higher");

/** Art-key parsers (art keys are data; art.tsx draws them). */
export const parseKey = (art: string | undefined): string[] => (art ?? "").split("~");
export const materialOf = (art: string | undefined): string => parseKey(art)[1] ?? "glass";
export const changeOf = (art: string | undefined): string => parseKey(art)[1] ?? "ice";
export const thingOf = (art: string | undefined): string => parseKey(art)[1] ?? "clip";
export function parseInstrument(art: string | undefined): { kind: Instrument; big: boolean; shaking: boolean } {
  const [, k = "drum", s = "0", v = "0"] = parseKey(art);
  return { kind: k as Instrument, big: s === "1", shaking: v === "1" };
}
export function parsePitch(art: string | undefined): { prop: PitchProp; rank: 0 | 1; hard: boolean } {
  const [, p = "size", r = "0", h = "0"] = parseKey(art);
  return { prop: p as PitchProp, rank: r === "1" ? 1 : 0, hard: h === "1" };
}
export const chimeLength = (art: string | undefined): number => Number(parseKey(art)[1] ?? 100);
export function parseShade(art: string | undefined): { puppet: Puppet; kind: "dark" | "mirror" } {
  const [, p = "bunny", k = "dark"] = parseKey(art);
  return { puppet: p as Puppet, kind: k === "mirror" ? "mirror" : "dark" };
}
