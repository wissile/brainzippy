import type { AnswerOption, Exercise, ExerciseGenerator } from "../../engine/types";
import type { Rng } from "../../engine/rng";
import {
  BIN_WORD, BOTH, COLOURS, type Colour, stmtText, BEAT_SHORT, COUNT_MAX, type Beat, type Bin, type Cond, type Dance, type Ev, type FruitId, type Fly, type Grid, type Hat, type Rule, type Script,
  FLY_NAME, FRUITS, FRUIT_IDS, HAT_TEXT, NONE, codeText, condId, condText, counterProgram, type CounterSpec, danceAnswer, decodeRle, encodeOptions, EV_TEXT, failing,
  finalValue, firstOnly, fixVerdict, flyToken, holds, litCells, patternText, react, rleRow, ruleId, ruleText, rulesAnswer, runDance, runTests, sameCond, sortFruit,
  tokenText, wireAnswer,
} from "./logic";

/**
 * Toggle's Firefly Festival — procedural exercises. PURE: same (level, rng, index) → same exercise.
 * Five inner games at one night festival plus a finale; each exercise names its form in `params.mode`. Index 0–6 of a
 * band rotate through the level's forms; index 7 is the finale (`closer`): the Opening Show (L0–2), then Bug Patrol.
 * Every answer is computed by running a program through the interpreters in ./logic. Rationale and the level table
 * with parameters: docs/worlds/firefly-festival.md.
 *
 *   Lv  new ideas (≤ 3)                                  forms (rotation)                                   finale
 *   0   tutorial; Firefly Dance: set the repeat count,  count predict                                       show
 *       read a program (predict its pattern); Show
 *   1   build the repeat's body; When Tapped: listen     build listen count listen predict listen build     show
 *   2   Fruit Sorter: route a fruit (if / else)          route build listen predict route count listen      show
 *   3   Gate Counter: tally; Bug Patrol: which test;     tally route listen build tally route predict       ptest
 *       two scripts may share a hat
 *   4   Pixel Lanterns: binary decode; wire event hats;  decode wire tally route build listen decode        ptest
 *       "100 g or more" vs "more than 100 g"
 *   5   build if/else rules; reset with if; fix a dance  rules reset fix decode wire route tally            ptest
 *   6   run-length decode; else-if routing; event order  rle elif order rules reset fix wire                ptest
 *   7   encode a row; formula vs value; Bug Patrol fix   encode formula rle elif order reset rules          ptest | pfix
 *   8   else-if rules (and rule-order bugs); more pieces decode wire rules formula encode order fix         ptest | pfix
 *       (5×5 binary lanterns, three-firefly wiring)
 *
 * No answer is ever timed.
 */
export const FF_AGES = [10, 12] as const;
export const SKILL = {
  repeat: "cs.loop.repeat",
  loopDebug: "cs.loop.debug",
  events: "cs.cond.events",
  ifElse: "cs.cond.if-else",
  test: "cs.debug.test",
  encode: "cs.data.encode",
  counter: "cs.var.counter",
} as const;

export type Form =
  | "count" | "predict" | "build" | "fix"
  | "listen" | "order" | "wire"
  | "route" | "elif" | "rules"
  | "decode" | "rle" | "encode"
  | "tally" | "reset" | "formula"
  | "show" | "ptest" | "pfix";
export const FORMS: readonly Form[] = ["count", "predict", "build", "fix", "listen", "order", "wire", "route", "elif", "rules", "decode", "rle", "encode", "tally", "reset", "formula", "show", "ptest", "pfix"];
export type Game = "dance" | "events" | "sorter" | "lanterns" | "counter" | "show" | "patrol";
export const GAME_OF: Record<Form, Game> = {
  count: "dance", predict: "dance", build: "dance", fix: "dance",
  listen: "events", order: "events", wire: "events",
  route: "sorter", elif: "sorter", rules: "sorter",
  decode: "lanterns", rle: "lanterns", encode: "lanterns",
  tally: "counter", reset: "counter", formula: "counter",
  show: "show", ptest: "patrol", pfix: "patrol",
};
export const GAME_TITLE: Record<Game, string> = {
  dance: "Firefly Dance", events: "When Tapped", sorter: "Fruit Sorter", lanterns: "Pixel Lanterns", counter: "Gate Counter", show: "Opening Show", patrol: "Bug Patrol",
};
export const SKILL_OF: Record<Form, string> = {
  count: SKILL.repeat, predict: SKILL.repeat, build: SKILL.repeat, show: SKILL.repeat, fix: SKILL.loopDebug,
  listen: SKILL.events, order: SKILL.events, wire: SKILL.events,
  route: SKILL.ifElse, elif: SKILL.ifElse, rules: SKILL.ifElse,
  ptest: SKILL.test, pfix: SKILL.test,
  decode: SKILL.encode, rle: SKILL.encode, encode: SKILL.encode,
  tally: SKILL.counter, reset: SKILL.counter, formula: SKILL.counter,
};
/** Forms whose answer is a program the child builds and runs (match: trace + program). */
export const BUILDS: readonly Form[] = ["count", "build", "fix", "wire", "rules"];

// ---------------------------------------------------------------- vocabularies

export const BEAT_CODE: readonly Beat[] = ["Y", "G", "D"];
const code = (b: Beat | null) => (b === null ? -1 : BEAT_CODE.indexOf(b));
const beatOf = (n: number | undefined): Beat | null => (n === undefined || n < 0 ? null : (BEAT_CODE[n] ?? null));
/** Repeat bodies a cue card can be built from (never one block twice in a row only, so every reading differs). */
const BODIES2: readonly (readonly Beat[])[] = [["Y", "D"], ["G", "D"], ["Y", "G"], ["G", "Y"]];
const BODIES3: readonly (readonly Beat[])[] = [["Y", "Y", "D"], ["Y", "G", "D"], ["G", "G", "D"], ["Y", "D", "D"], ["G", "Y", "Y"], ["Y", "G", "G"]];
const FLY_ORDER: readonly Fly[] = ["a", "b", "c"];
export const EVS: readonly Ev[] = ["start", "drum", "moon", "tapa", "tapb", "tapc"];
export const COND_LIST: readonly Cond[] = [
  { k: "col", c: "red" }, { k: "col", c: "yellow" }, { k: "col", c: "green" }, { k: "col", c: "orange" },
  { k: "wt", op: "gt", g: 50 }, { k: "wt", op: "gt", g: 100 }, { k: "wt", op: "gt", g: 150 }, { k: "wt", op: "ge", g: 100 },
];
export const condCode = (c: Cond) => COND_LIST.findIndex((x) => sameCond(x, c));
export const BIN_CODE: readonly Bin[] = ["L", "M", "R"];

/** Lantern pictures (rows of 1 = lit). 4×4 for binary codes from level 4; 5×5 for run-length codes and level 8. */
export const SHAPES4: Record<string, Grid> = {
  lantern: ["0110", "1111", "1111", "0110"],
  arrow: ["0100", "1110", "0100", "0100"],
  boat: ["0010", "0110", "1111", "0110"],
  moon: ["0110", "1100", "1100", "0110"],
  sparkle: ["1001", "0110", "0110", "1001"],
  flag: ["1110", "1100", "1000", "1000"],
  cup: ["1001", "1001", "1111", "0110"],
};
export const SHAPES5: Record<string, Grid> = {
  heart: ["01010", "11111", "11111", "01110", "00100"],
  star: ["00100", "01110", "11111", "01110", "01010"],
  house: ["00100", "01110", "11111", "11011", "11011"],
  tree: ["00100", "01110", "11111", "00100", "00100"],
  moon: ["01110", "11000", "11000", "11000", "01110"],
  bug: ["10001", "01110", "11111", "01110", "10001"],
  arrow: ["00100", "01110", "10101", "00100", "00100"],
  key: ["11100", "10111", "11101", "00001", "00000"],
};
export const SHAPE4_IDS = Object.keys(SHAPES4);
export const SHAPE5_IDS = Object.keys(SHAPES5);
export const SHAPE_WORD: Record<string, string> = { lantern: "lantern", arrow: "arrow", boat: "boat", moon: "moon", sparkle: "sparkle", flag: "flag", cup: "cup", heart: "heart", star: "star", house: "house", tree: "tree", bug: "beetle", key: "key" };
export const gridOf = (ex: Pick<Exercise, "params">): Grid => {
  const size = ex.params?.size ?? 4;
  const ids = size === 5 ? SHAPE5_IDS : SHAPE4_IDS;
  const id = ids[ex.params?.shape ?? 0] ?? ids[0]!;
  return (size === 5 ? SHAPES5 : SHAPES4)[id]!;
};
export const shapeIdOf = (ex: Pick<Exercise, "params">): string => ((ex.params?.size ?? 4) === 5 ? SHAPE5_IDS : SHAPE4_IDS)[ex.params?.shape ?? 0] ?? "lantern";

export const VAR_CODE = ["visitors", "lanterns", "total"] as const;

// ---------------------------------------------------------------- levels

type Closer = "show" | "ptest" | "pfix";
type Family = "threshold" | "colour" | "boundary" | "elif";
interface Level {
  forms: readonly Form[];
  closers: readonly Closer[];
  /** Repeat bodies (2 or 3 blocks) and the counts a cue card may use. */
  bodies: readonly (readonly Beat[])[];
  reps: readonly [number, number];
  /** Fireflies in When Tapped (listen: always 3, so a first miss still leaves a real choice); listen may give two the same hat. */
  flies: 3;
  share: boolean;
  wireFlies: 2 | 3;
  /** Sorter conditions on offer. */
  conds: readonly Cond[];
  rulesElif: boolean;
  families: readonly Family[];
  lantern: 4 | 5;
  opens: readonly [number, number];
}
const C_COL = COND_LIST.slice(0, 4);
const C2 = [...C_COL, COND_LIST[5]!]; // + more than 100 g
const C3 = [...C_COL, COND_LIST[4]!, COND_LIST[5]!, COND_LIST[6]!];
const C5 = [...C3, COND_LIST[7]!]; // + 100 g or more
const BASE: Omit<Level, "forms" | "closers"> = {
  bodies: BODIES2, reps: [2, 4], flies: 3, share: false, wireFlies: 2, conds: C2, rulesElif: false, families: ["threshold", "colour"], lantern: 4, opens: [3, 7],
};
export const FF_LEVELS: readonly Level[] = [
  { ...BASE, forms: ["count", "predict"], closers: ["show"], bodies: [["Y", "D"], ["G", "D"]], reps: [2, 4] },
  { ...BASE, forms: ["build", "listen", "count", "listen", "predict", "listen", "build"], closers: ["show"] },
  { ...BASE, forms: ["route", "build", "listen", "predict", "route", "count", "listen"], closers: ["show"], bodies: [...BODIES2, ...BODIES3], flies: 3 },
  { ...BASE, forms: ["tally", "route", "listen", "build", "tally", "route", "predict"], closers: ["ptest"], bodies: [...BODIES2, ...BODIES3], reps: [2, 5], flies: 3, share: true, conds: C3 },
  { ...BASE, forms: ["decode", "wire", "tally", "route", "build", "listen", "decode"], closers: ["ptest"], bodies: BODIES3, reps: [2, 5], flies: 3, share: true, conds: C5, families: ["threshold", "colour", "boundary"], opens: [4, 9] },
  { ...BASE, forms: ["rules", "reset", "fix", "decode", "wire", "route", "tally"], closers: ["ptest"], bodies: BODIES3, reps: [2, 5], flies: 3, share: true, conds: C5, families: ["threshold", "colour", "boundary"], opens: [4, 9] },
  { ...BASE, forms: ["rle", "elif", "order", "rules", "reset", "fix", "wire"], closers: ["ptest"], bodies: BODIES3, reps: [2, 5], flies: 3, share: true, conds: C5, families: ["threshold", "colour", "boundary"], opens: [4, 9] },
  { ...BASE, forms: ["encode", "formula", "rle", "elif", "order", "reset", "rules"], closers: ["ptest", "pfix"], bodies: BODIES3, reps: [2, 5], flies: 3, share: true, conds: C5, families: ["threshold", "colour", "boundary"], opens: [4, 9] },
  {
    ...BASE, forms: ["decode", "wire", "rules", "formula", "encode", "order", "fix"], closers: ["ptest", "pfix"], bodies: BODIES3, reps: [3, 5], flies: 3, share: true, wireFlies: 3,
    conds: C5, rulesElif: true, families: ["threshold", "colour", "boundary", "elif"], lantern: 5, opens: [5, 9],
  },
];
export const FF_MAX_LEVEL = FF_LEVELS.length - 1;
/**
 * The new ideas each level brings (≤ 3; the doc's level table shows the same). Besides new forms: shared-hats (two
 * scripts with one hat both run), or-more ("100 g or more" vs "more than 100 g", boundary bugs), rules-elif (else-if
 * rules and rule-order bugs), more-pieces (5×5 binary lanterns, three-firefly wiring). Unit-tested against FF_LEVELS.
 */
export const IDEAS: readonly (readonly string[])[] = [
  ["count", "predict", "show"],
  ["build", "listen"],
  ["route"],
  ["tally", "ptest", "shared-hats"],
  ["decode", "wire", "or-more"],
  ["rules", "reset", "fix"],
  ["rle", "elif", "order"],
  ["encode", "formula", "pfix"],
  ["rules-elif", "more-pieces"],
];
/** Items per round (roundLength); the last index of every band is the finale. */
export const BAND = 8;

const clampLevel = (level: number) => Math.max(0, Math.min(FF_MAX_LEVEL, Math.floor(level) || 0));
type Gen = Omit<Exercise, "difficulty">;
const mode = (f: Form) => FORMS.indexOf(f);
const base = (rng: Rng, f: Form) => ({
  ages: FF_AGES, interaction: "choose" as const, seed: rng.int(1, 999_999), skillId: SKILL_OF[f], variety: GAME_OF[f], objectKind: `ff-${GAME_OF[f]}`,
});
const id = (f: Form, extra: string, level: number, index: number) => `ff-${f}${extra ? `-${extra}` : ""}-l${level}n${index}`;

// ---------------------------------------------------------------- Firefly Dance

function pickDance(p: Level, rng: Rng): Dance {
  const body = rng.pick(p.bodies);
  return { count: rng.int(p.reps[0], p.reps[1]), body: [...body] };
}
const danceParams = (d: Dance, prefix: "s" | "g", nKey: "n" | "gn"): Record<string, number> => {
  const out: Record<string, number> = { [nKey]: d.count };
  d.body.forEach((b, i) => (out[`${prefix}${i}`] = code(b)));
  return out;
};
export const solutionDance = (ex: Pick<Exercise, "params">): Dance => ({
  count: ex.params?.n ?? 2,
  body: Array.from({ length: ex.params?.k ?? 2 }, (_, i) => beatOf(ex.params?.[`s${i}`])),
});
export const givenDance = (ex: Pick<Exercise, "params">): Dance | null =>
  ex.params?.gn === undefined ? null : { count: ex.params.gn, body: Array.from({ length: ex.params?.k ?? 2 }, (_, i) => beatOf(ex.params?.[`g${i}`])) };
export const targetOf = (ex: Pick<Exercise, "params">): Beat[] => runDance(solutionDance(ex));

/** count · body given; set the repeat count. build · fill the body and the count. fix · a given program has one bug. */
export function danceBuildExercise(form: "count" | "build" | "fix", level: number, rng: Rng, index: number, tutorial = false): Gen {
  const p = FF_LEVELS[level]!;
  const sol = tutorial ? { count: 3, body: ["Y", "D"] as Beat[] } : pickDance(p, rng);
  const target = runDance(sol);
  let given: Dance | null = null;
  if (form === "fix") {
    // one bug: the count is one off, or one body block is different (the cycle changes)
    if (rng.chance(0.5)) given = { count: sol.count + (sol.count >= COUNT_MAX - 1 || rng.chance(0.5) ? -1 : 1), body: sol.body };
    else {
      const at = rng.int(0, sol.body.length - 1);
      const swaps = BEAT_CODE.filter((b) => b !== sol.body[at]);
      let body = sol.body.map((b, i) => (i === at ? rng.pick(swaps) : b));
      if (runDance({ count: 1, body }).join() === runDance({ count: 1, body: sol.body }).join()) body = sol.body.map((b, i) => (i === at ? swaps[0]! : b));
      given = { count: sol.count, body };
    }
  }
  const params: Record<string, number> = { mode: mode(form), lv: level, k: sol.body.length, ...danceParams(sol, "s", "n"), ...(given ? danceParams(given, "g", "gn") : {}) };
  const prompts = {
    count: { line: "ff.prompt.count", text: "Set the repeat count so the firefly matches the cue card." },
    build: { line: "ff.prompt.build", text: "Build the body of the repeat, then set its count. Match the cue card!" },
    fix: { line: "ff.prompt.fix", text: "This dance has one bug. Fix the program, then run it." },
  };
  const objective = {
    count: "Choose how many times a repeat block runs to make a light pattern",
    build: "Build a repeat block's body and count to make a light pattern with few blocks",
    fix: "Find and fix a wrong count or a wrong block in a repeat",
  }[form];
  const shownBody = form === "count" ? ` The repeat's body is fixed: ${patternText(sol.body.filter((b): b is Beat => b !== null))}.` : "";
  const shownGiven = given ? ` Toggle's program: repeat ${given.count}, body ${patternText(given.body.filter((b): b is Beat => b !== null))}.` : "";
  return {
    ...base(rng, form),
    id: tutorial ? "ff-count-tutorial" : id(form, String(target.length), level, index),
    objective,
    answer: danceAnswer(target, sol),
    params,
    prompt: prompts[form],
    a11yDescription: `Firefly Dance. The cue card shows ${target.length} beats: ${patternText(target)}.${shownBody}${shownGiven} ${form === "count" ? "Set the repeat count with the minus and plus buttons" : `Fill ${sol.body.length} body slots with blink or dark blocks and set the count`}, then press Run.`,
    ...(tutorial ? { tutorial: true } : {}),
  };
}

/** predict · a program is shown → which light pattern will it make? (its run, one repeat more, or only the first block repeated) */
export function predictExercise(level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  let d = pickDance(p, rng);
  if (d.count >= COUNT_MAX) d = { ...d, count: COUNT_MAX - 1 };
  const kinds = [
    { id: "run", pat: runDance(d) },
    { id: "extra", pat: runDance({ ...d, count: d.count + 1 }) },
    { id: "first", pat: firstOnly(d) },
  ];
  const opts = rng.shuffle(kinds).map((k, i) => ({ ...k, oid: `o${i + 1}` }));
  const options: AnswerOption[] = opts.map((o) => ({ id: o.oid, art: `pat~${o.pat.join("")}`, text: patternText(o.pat) }));
  const params: Record<string, number> = { mode: mode("predict"), lv: level, k: d.body.length, ...danceParams(d, "s", "n") };
  opts.forEach((o, i) => (params[`w${i}`] = ["run", "extra", "first"].indexOf(o.id)));
  return {
    ...base(rng, "predict"),
    id: id("predict", String(d.count), level, index),
    objective: "Predict the light pattern a repeat block makes",
    answer: { kind: "choice", correct: opts.find((o) => o.id === "run")!.oid, options },
    params,
    prompt: { line: "ff.prompt.predict", text: "Which light pattern will this program make?" },
    a11yDescription: `Firefly Dance. Toggle's program: repeat ${d.count}, with the body ${patternText(d.body.filter((b): b is Beat => b !== null))}. Three light patterns. Choose the one the program makes.`,
  };
}

/** show (finale, levels 0–2) · the cue card's dance → which of three programs makes it? Each is run to check. */
export function showExercise(level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  let d = pickDance(p, rng);
  if (d.count >= COUNT_MAX) d = { ...d, count: COUNT_MAX - 1 };
  const target = runDance(d);
  const body = d.body.filter((b): b is Beat => b !== null);
  const reversed = [...body].reverse();
  const third: Dance = reversed.join() !== body.join() ? { count: d.count, body: reversed } : { count: d.count - 1, body };
  const progs = rng.shuffle([
    { kind: "right", d },
    { kind: "extra", d: { count: d.count + 1, body: d.body } as Dance },
    { kind: third.count === d.count ? "order" : "short", d: third },
  ]);
  const options: AnswerOption[] = progs.map((x, i) => ({ id: `p${i + 1}`, art: `prog~${x.d.count}~${x.d.body.map((b) => b ?? "").join("")}`, text: `Repeat ${x.d.count}: ${x.d.body.filter((b): b is Beat => b !== null).map((b) => BEAT_SHORT[b].toLowerCase()).join(", ")}` }));
  const params: Record<string, number> = { mode: mode("show"), lv: level, k: d.body.length, ...danceParams(d, "s", "n") };
  progs.forEach((x, i) => (params[`w${i}`] = ["right", "extra", "order", "short"].indexOf(x.kind)));
  return {
    ...base(rng, "show"),
    id: id("show", String(target.length), level, index),
    objective: "Choose the repeat program that makes a light pattern, by running each one in your head",
    closer: true,
    answer: { kind: "choice", correct: options[progs.findIndex((x) => x.kind === "right")]!.id, options },
    params,
    prompt: { line: "ff.prompt.show", text: "Opening Show! Which program makes the cue card's dance?" },
    a11yDescription: `Opening Show. The cue card shows ${target.length} beats: ${patternText(target)}. Three programs: ${options.map((o) => o.text).join("; ")}. Choose the one that makes the cue card's dance.`,
  };
}

// ---------------------------------------------------------------- When Tapped

const scriptsParams = (scripts: readonly Script[]): Record<string, number> => Object.fromEntries(scripts.map((s) => [`h${s.fly}`, s.hat === null ? -1 : ["start", "drum", "moon", "tap"].indexOf(s.hat)]));
export const scriptsOf = (ex: Pick<Exercise, "params">): Script[] =>
  (["a", "b", "c"] as const).slice(0, ex.params?.nf ?? 2).map((fly) => {
    const h = ex.params?.[`h${fly}`] ?? -1;
    return { fly, hat: h < 0 ? null : ((["start", "drum", "moon", "tap"] as const)[h] ?? null) };
  });
export const evOf = (n: number | undefined): Ev => EVS[n ?? 1] ?? "drum";
const evPhrase = (e: Ev) => (e === "start" ? "the show starts" : e === "drum" ? "the drum beats" : e === "moon" ? "someone taps the moon" : `someone taps ${FLY_NAME[e.slice(3) as Fly]}`);
export const EV_PHRASES = EVS.map(evPhrase);

/** listen · one script per firefly; one thing happens → tap every firefly that lights up (set). */
export function listenExercise(level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  const flies = (["a", "b", "c"] as const).slice(0, p.flies);
  let scripts: Script[] = [];
  let ev: Ev = "drum";
  // half the items: the TOP script does not run (tests "screen order"); some levels let two scripts share a hat
  const topSilent = index % 2 === 0 || rng.chance(0.5);
  // levels with shared hats: odd slots always give two fireflies the hat of what happens (both scripts run)
  const wantShared = p.share && index % 2 === 1;
  for (let guard = 0; guard < 200; guard++) {
    const pool: Hat[] = ["start", "drum", "moon", "tap"];
    const hats = flies.map(() => rng.pick(pool));
    if (!p.share && new Set(hats.filter((h) => h !== "tap")).size !== hats.filter((h) => h !== "tap").length) continue;
    scripts = flies.map((fly, i) => ({ fly, hat: hats[i]! }));
    const evs: Ev[] = ["start", "drum", "moon", ...flies.map((f) => `tap${f}` as Ev)];
    ev = rng.pick(evs);
    const lit = react(scripts, ev);
    if (lit.length === 0 || lit.length === flies.length) continue;
    if (wantShared && lit.length !== 2 && guard < 190) continue;
    if (topSilent && lit.includes("a")) continue;
    break;
  }
  const options: AnswerOption[] = flies.map((f) => ({ id: f, text: FLY_NAME[f] }));
  const right = react(scripts, ev);
  return {
    ...base(rng, "listen"),
    id: id("listen", flyToken(right), level, index),
    objective: "Predict which scripts run when an event happens",
    answer: { kind: "set", correct: right, options },
    params: { mode: mode("listen"), lv: level, nf: flies.length, ev: EVS.indexOf(ev), ...scriptsParams(scripts) },
    prompt: { line: `ff.prompt.listen.${ev}`, text: `${EV_TEXT(ev)}. Tap every firefly that lights up, then press Check.` },
    a11yDescription: `When Tapped. Scripts, top to bottom: ${scripts.map((s) => `${FLY_NAME[s.fly]}: ${HAT_TEXT[s.hat!]}, light up`).join("; ")}. ${EV_TEXT(ev)}. Choose every firefly that lights up, then press Check.`,
  };
}

/** order · three scripts; two things happen one after the other → in what order do the fireflies light? (choice) */
export function orderExercise(level: number, rng: Rng, index: number): Gen {
  const flies = ["a", "b", "c"] as const;
  let scripts: Script[] = [];
  let e1: Ev = "drum";
  let e2: Ev = "moon";
  for (let guard = 0; guard < 300; guard++) {
    const hats = rng.shuffle<Hat>(["drum", "moon", "tap", rng.pick<Hat>(["start", "tap"])]).slice(0, 3);
    if (hats.filter((h) => h !== "tap").length !== new Set(hats.filter((h) => h !== "tap")).size) continue;
    scripts = flies.map((fly, i) => ({ fly, hat: hats[i]! }));
    const evs: Ev[] = ["drum", "moon", "tapa", "tapb", "tapc"];
    e1 = rng.pick(evs);
    e2 = rng.pick(evs.filter((e) => e !== e1));
    const r1 = react(scripts, e1);
    const r2 = react(scripts, e2);
    if (r1.length !== 1 || r2.length !== 1) continue;
    // the first to light sits LOWER on the screen, so screen order and event order differ; the third stays dark
    const pos = (f: Fly) => FLY_ORDER.indexOf(f);
    if (pos(r1[0]!) <= pos(r2[0]!)) continue;
    break;
  }
  const x = react(scripts, e1)[0]!;
  const y = react(scripts, e2)[0]!;
  const kinds = rng.shuffle([
    { k: "event", seq: [x, y] as Fly[] },
    { k: "screen", seq: [y, x] as Fly[] },
    { k: "all", seq: ["a", "b", "c"] as Fly[] },
  ]);
  const options: AnswerOption[] = kinds.map((o, i) => ({ id: `q${i + 1}`, art: `ord~${o.seq.join("")}`, text: o.seq.map((f) => FLY_NAME[f]).join(", then ") }));
  const params: Record<string, number> = { mode: mode("order"), lv: level, nf: 3, e1: EVS.indexOf(e1), e2: EVS.indexOf(e2), ...scriptsParams(scripts) };
  kinds.forEach((o, i) => (params[`w${i}`] = ["event", "screen", "all"].indexOf(o.k)));
  return {
    ...base(rng, "order"),
    id: id("order", `${x}${y}`, level, index),
    objective: "Predict the order scripts run in when events happen one after another",
    answer: { kind: "choice", correct: options[kinds.findIndex((o) => o.k === "event")]!.id, options },
    params,
    prompt: { line: "ff.prompt.order", vars: { e1: evPhrase(e1), e2: evPhrase(e2) }, text: `First ${evPhrase(e1)}, then ${evPhrase(e2)}. In what order do they light up?` },
    a11yDescription: `When Tapped. Scripts, top to bottom: ${scripts.map((s) => `${FLY_NAME[s.fly]}: ${HAT_TEXT[s.hat!]}, light up`).join("; ")}. First ${evPhrase(e1)}, then ${evPhrase(e2)}. Three answers: ${options.map((o) => o.text).join("; ")}.`,
  };
}

/** wire · the cue card lists things that happen and who must light → put a hat on each firefly, then Run the show. */
export function wireExercise(level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  const flies = (["a", "b", "c"] as const).slice(0, p.wireFlies);
  const hats = rng.shuffle<Hat>(["drum", "moon", "tap"]).slice(0, flies.length);
  const solution: Script[] = flies.map((fly, i) => ({ fly, hat: hats[i]! }));
  const events = rng.shuffle(solution.map((s) => (s.hat === "tap" ? (`tap${s.fly}` as Ev) : (s.hat as Ev))));
  const ans = wireAnswer(solution, events);
  const params: Record<string, number> = { mode: mode("wire"), lv: level, nf: flies.length, ne: events.length, ...scriptsParams(solution) };
  events.forEach((e, i) => (params[`e${i}`] = EVS.indexOf(e)));
  return {
    ...base(rng, "wire"),
    id: id("wire", String(flies.length), level, index),
    objective: "Give each sprite an event script so a show plays in the right order",
    answer: ans,
    params,
    prompt: { line: "ff.prompt.wire", text: "Give each firefly a hat so the show follows the cue card. Then press Run." },
    a11yDescription: `When Tapped. Cue card: ${events.map((e, i) => `${i + 1}. ${EV_TEXT(e)}: ${tokenText(flyToken(react(solution, e)))} lights up`).join(". ")}. Hats to use: ${["start", "drum", "moon", "tap"].map((h) => HAT_TEXT[h as Hat]).join("; ")}. Put a hat on each firefly, then press Run.`,
  };
}

// ---------------------------------------------------------------- Fruit Sorter

const ruleParams = (r: Rule, pre: "r" | "g" | "x"): Record<string, number> => ({
  [`${pre}c1`]: condCode(r.c1), [`${pre}b1`]: BIN_CODE.indexOf(r.b1), [`${pre}els`]: BIN_CODE.indexOf(r.els),
  ...(r.c2 && r.b2 ? { [`${pre}c2`]: condCode(r.c2), [`${pre}b2`]: BIN_CODE.indexOf(r.b2) } : {}),
});
export function ruleOf(ex: Pick<Exercise, "params">, pre: "r" | "g" | "x" = "r"): Rule {
  const q = ex.params ?? {};
  const c = (k: string) => COND_LIST[q[`${pre}${k}`] ?? 0]!;
  const b = (k: string) => BIN_CODE[q[`${pre}${k}`] ?? 0]!;
  return q[`${pre}c2`] !== undefined ? { c1: c("c1"), b1: b("b1"), c2: c("c2"), b2: b("b2"), els: b("els") } : { c1: c("c1"), b1: b("b1"), els: b("els") };
}
export const testsOf = (ex: Pick<Exercise, "params">): FruitId[] => Array.from({ length: ex.params?.nt ?? 0 }, (_, i) => FRUIT_IDS[ex.params?.[`t${i}`] ?? 0]!);
export const paletteOf = (ex: Pick<Exercise, "params">): Cond[] => Array.from({ length: ex.params?.np ?? 0 }, (_, i) => COND_LIST[ex.params?.[`p${i}`] ?? 0]!);
export const fruitOf = (ex: Pick<Exercise, "params">): FruitId => FRUIT_IDS[ex.params?.fr ?? 0]!;
const fruitText = (f: FruitId) => `${FRUITS[f].name} (${FRUITS[f].colour}, about ${FRUITS[f].g} g)`;

/** route · the sorter's rule and one fruit → which crate? (if / else: + "Both crates"; else-if: three crates) */
export function routeExercise(form: "route" | "elif", level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  let rule: Rule;
  let fruit: FruitId;
  if (form === "route") {
    const c1 = rng.pick(p.conds);
    const b1: Bin = rng.pick(["L", "R"] as const);
    rule = { c1, b1, els: b1 === "L" ? "R" : "L" };
    // half the fruit make the condition false (the else branch), half true
    const wantTrue = (index + rng.int(0, 1)) % 2 === 0;
    const pool = FRUIT_IDS.filter((f) => holds(c1, f) === wantTrue);
    fruit = rng.pick(pool.length ? pool : FRUIT_IDS);
  } else {
    const col = rng.pick(C_COL);
    const wt = rng.pick(p.conds.filter((c) => c.k === "wt"));
    const [c1, c2] = rng.chance(0.5) ? [col, wt] : [wt, col];
    const [b1, b2, els] = rng.shuffle<Bin>(["L", "M", "R"]);
    rule = { c1, b1: b1!, c2, b2: b2!, els: els! };
    // most items: BOTH conditions hold (the first true rule wins); the rest: only the second, or neither
    const both = FRUIT_IDS.filter((f) => holds(c1, f) && holds(c2, f));
    const k = (index + rng.int(0, 2)) % 3;
    const pool = k < 2 && both.length ? both : FRUIT_IDS.filter((f) => (k === 2 ? !holds(c1, f) : !holds(c1, f) && holds(c2, f)));
    fruit = rng.pick(pool.length ? pool : FRUIT_IDS);
  }
  const bins: Bin[] = form === "route" ? ["L", "R"] : ["L", "M", "R"];
  const options: AnswerOption[] = [...bins.map((b) => ({ id: b, text: BIN_WORD[b].replace(/^./, (c) => c.toUpperCase()) })), ...(form === "route" ? [{ id: BOTH, text: "Both crates" }] : [])];
  return {
    ...base(rng, form),
    id: id(form, fruit, level, index),
    objective: form === "route" ? "Trace an if / else rule to find the one branch that runs" : "Trace an if / else-if / else rule: the first condition that holds decides",
    answer: { kind: "choice", correct: sortFruit(rule, fruit), options },
    params: { mode: mode(form), lv: level, fr: FRUIT_IDS.indexOf(fruit), ...ruleParams(rule, "r") },
    prompt: { line: "ff.prompt.route", vars: { fruit: FRUITS[fruit].name }, text: `Where will the ${FRUITS[fruit].name} go?` },
    a11yDescription: `Fruit Sorter. The rule: ${ruleText(rule)}. The test fruit: ${fruitText(fruit)}. Choose the crate it goes to${form === "route" ? ", or Both crates" : ""}.`,
  };
}

/** Every program the rule editor can make from a palette (to prove the intended rule is the only one that sorts the tests). */
function allRules(conds: readonly Cond[], bins: readonly Bin[], elif: boolean): Rule[] {
  const out: Rule[] = [];
  for (const c1 of conds) for (const b1 of bins) for (const els of bins) {
    if (!elif) out.push({ c1, b1, els });
    else for (const c2 of conds) for (const b2 of bins) out.push({ c1, b1, c2, b2, els });
  }
  return out;
}

/** rules · the goal card says where fruit should go → fill the rule's slots, then run the test fruit. */
export function rulesExercise(level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  const elif = p.rulesElif && index % 2 === 0;
  const bins: Bin[] = elif ? ["L", "M", "R"] : ["L", "R"];
  for (let guard = 0; ; guard++) {
    let goal: Rule;
    if (elif) {
      const col = rng.pick(C_COL);
      const wt = rng.pick(p.conds.filter((c) => c.k === "wt"));
      const [c1, c2] = rng.chance(0.5) ? [col, wt] : [wt, col];
      const [b1, b2, els] = rng.shuffle<Bin>(["L", "M", "R"]);
      goal = { c1, b1: b1!, c2, b2: b2!, els: els! };
    } else {
      const c1 = rng.pick(p.conds);
      const b1: Bin = rng.pick(["L", "R"] as const);
      goal = { c1, b1, els: b1 === "L" ? "R" : "L" };
    }
    // palette: the needed condition(s) + distractors of both kinds
    const need = [goal.c1, ...(goal.c2 ? [goal.c2] : [])];
    const others = rng.shuffle(p.conds.filter((c) => !need.some((n) => sameCond(n, c))));
    const palette = rng.shuffle([...need, ...others.slice(0, (elif ? 4 : 3) - need.length)]);
    const tests = rng.shuffle(FRUIT_IDS).slice(0, 4) as FruitId[];
    const want = runTests(goal, tests).join();
    const outcomes = new Set(runTests(goal, tests));
    if (outcomes.size < bins.length && guard < 400) continue;
    if (elif && !tests.some((f) => holds(goal.c1, f) && holds(goal.c2!, f)) && guard < 400) continue;
    // the goal is the ONLY program from this palette that sorts every test right
    const passing = allRules(palette, bins, elif).filter((r) => runTests(r, tests).join() === want);
    if ((passing.length !== 1 || ruleId(passing[0]!) !== ruleId(goal)) && guard < 400) continue;
    const params: Record<string, number> = { mode: mode("rules"), lv: level, nt: tests.length, np: palette.length, elif: elif ? 1 : 0, ...ruleParams(goal, "r") };
    tests.forEach((f, i) => (params[`t${i}`] = FRUIT_IDS.indexOf(f)));
    palette.forEach((c, i) => (params[`p${i}`] = condCode(c)));
    return {
      ...base(rng, "rules"),
      id: id("rules", elif ? "elif" : "if", level, index),
      objective: elif ? "Build an if / else-if / else rule that sorts every test into the right crate" : "Build an if / else rule that sorts every test into the right crate",
      answer: rulesAnswer(goal, tests, palette, bins),
      params,
      prompt: { line: elif ? "ff.prompt.rules.elif" : "ff.prompt.rules", text: elif ? "Build an if, else-if, else rule for the goal card. Then press Run." : "Build an if, else rule for the goal card. Then press Run." },
      a11yDescription: `Fruit Sorter. Goal card: ${goalText(goal)} Test fruit: ${tests.map(fruitText).join("; ")}. Conditions to choose from: ${palette.map(condText).join("; ")}. Fill the rule's slots, then press Run.`,
    };
  }
}
/** The goal card in words (what should happen), e.g. "Red fruit go to the left crate. All other fruit go to the right crate." */
export function goalText(g: Rule): string {
  const who = (c: Cond) => (c.k === "col" ? `${c.c} fruit` : c.op === "gt" ? `fruit over ${c.g} g` : `fruit of ${c.g} g or more`);
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  if (g.c2 && g.b2) return `${cap(who(g.c1))} go to the ${BIN_WORD[g.b1]}. Other ${who(g.c2)} go to the ${BIN_WORD[g.b2]}. Everything else goes to the ${BIN_WORD[g.els]}.`;
  return `${cap(who(g.c1))} go to the ${BIN_WORD[g.b1]}. All other fruit go to the ${BIN_WORD[g.els]}.`;
}

// ---------------------------------------------------------------- Bug Patrol (finale, levels 3–8)

function bugPair(family: Family, rng: Rng): { goal: Rule; buggy: Rule } {
  const side = rng.pick(["L", "R"] as const);
  const other: Bin = side === "L" ? "R" : "L";
  switch (family) {
    case "threshold": {
      const [gg, bg] = rng.pick([[100, 150], [100, 50], [50, 100], [150, 100]] as const);
      return { goal: { c1: { k: "wt", op: "gt", g: gg }, b1: side, els: other }, buggy: { c1: { k: "wt", op: "gt", g: bg }, b1: side, els: other } };
    }
    case "boundary":
      return { goal: { c1: { k: "wt", op: "ge", g: 100 }, b1: side, els: other }, buggy: { c1: { k: "wt", op: "gt", g: 100 }, b1: side, els: other } };
    case "colour": {
      const [gc, bc] = rng.shuffle(COLOURS) as [Colour, Colour];
      return { goal: { c1: { k: "col", c: gc }, b1: side, els: other }, buggy: { c1: { k: "col", c: bc }, b1: side, els: other } };
    }
    case "elif": {
      const col: Cond = rng.pick(C_COL);
      const wt: Cond = rng.pick([COND_LIST[4]!, COND_LIST[5]!]);
      const [b1, b2, els] = rng.shuffle<Bin>(["L", "M", "R"]);
      return { goal: { c1: col, b1: b1!, c2: wt, b2: b2!, els: els! }, buggy: { c1: wt, b1: b2!, c2: col, b2: b1!, els: els! } };
    }
  }
}
/** Single edits of the buggy program (fix candidates): another condition, swapped crates, swapped rule order. */
function edits(buggy: Rule, conds: readonly Cond[]): Rule[] {
  const out: Rule[] = conds.filter((c) => !sameCond(c, buggy.c1)).map((c) => ({ ...buggy, c1: c }));
  out.push({ ...buggy, b1: buggy.els, els: buggy.b1 });
  if (buggy.c2 && buggy.b2) {
    out.push({ ...buggy, c1: buggy.c2, b1: buggy.b2, c2: buggy.c1, b2: buggy.b1 });
    for (const c of conds) if (!sameCond(c, buggy.c2)) out.push({ ...buggy, c2: c });
  }
  return out;
}

export function patrolExercise(form: "ptest" | "pfix", level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  for (let guard = 0; ; guard++) {
    const family = rng.pick(p.families);
    const { goal, buggy } = bugPair(family, rng);
    const tests = rng.shuffle(FRUIT_IDS).slice(0, 4) as FruitId[];
    const bad = failing(buggy, goal, tests);
    if (bad.length !== 1 && guard < 600) continue;
    // the three passing tests must not all land in one crate (a weak test set would be too easy to read)
    if (new Set(runTests(goal, tests)).size < 2 && guard < 600) continue;
    let options: AnswerOption[];
    let correct: string;
    const params: Record<string, number> = { mode: mode(form), lv: level, nt: 4, fam: ["threshold", "colour", "boundary", "elif"].indexOf(family), bad: bad[0] ?? 0, ...ruleParams(goal, "g"), ...ruleParams(buggy, "x") };
    tests.forEach((f, i) => (params[`t${i}`] = FRUIT_IDS.indexOf(f)));
    if (form === "ptest") {
      options = [...tests.map((f, i) => ({ id: `t${i}`, art: `fruit~${f}`, text: `Test ${i + 1}: ${FRUITS[f].name}` })), { id: NONE, text: "None: it works" }];
      correct = `t${bad[0]}`;
    } else {
      const pool = rng.shuffle(edits(buggy, COND_LIST));
      const pickV = (v: "fixed" | "breaks" | "still") => pool.find((r) => fixVerdict(r, goal, tests, buggy) === v);
      // the true fix: sorts EVERY fruit like the goal card (the goal condition, or the rule-order swap), never a
      // lucky edit that only happens to pass these four tests
      const fixed = pool.find((r) => FRUIT_IDS.every((f) => sortFruit(r, f) === sortFruit(goal, f)));
      const breaks = pickV("breaks");
      const still = pickV("still");
      if ((!fixed || !breaks || !still) && guard < 600) continue;
      if (!fixed || !breaks || !still) throw new Error("pfix: no candidates");
      const cands = rng.shuffle([{ k: "fixed", r: fixed }, { k: "breaks", r: breaks }, { k: "still", r: still }]);
      options = cands.map((c, i) => ({ id: `f${i + 1}`, art: `rule~${ruleId(c.r)}`, text: ruleText(c.r) }));
      cands.forEach((c, i) => (params[`w${i}`] = ["fixed", "breaks", "still"].indexOf(c.k)));
      correct = options[cands.findIndex((c) => c.k === "fixed")]!.id;
    }
    const expect = runTests(goal, tests);
    return {
      ...base(rng, form),
      id: id(form, ["threshold", "colour", "boundary", "elif"][params.fam!]!, level, index),
      objective: form === "ptest" ? "Choose the test case that shows a bug in a program" : "Choose the fix that makes every test pass, checking that it breaks nothing",
      closer: true,
      answer: { kind: "choice", correct, options },
      params,
      prompt: form === "ptest" ? { line: "ff.prompt.ptest", text: "Bug Patrol! Which test will catch the bug?" } : { line: "ff.prompt.pfix", vars: { t: String(bad[0]! + 1) }, text: `Bug Patrol! Test ${bad[0]! + 1} fails. Which fix makes every test pass?` },
      a11yDescription: `Bug Patrol. Goal card: ${goalText(goal)} Toggle's sorter: ${ruleText(buggy)}. Tests: ${tests.map((f, i) => `test ${i + 1}, ${fruitText(f)}, should go to the ${BIN_WORD[expect[i]!]}`).join("; ")}.${form === "pfix" ? ` Test ${bad[0]! + 1} fails. Three fixes: ${options.map((o) => o.text).join("; ")}.` : " Choose the test that shows the bug, or None."}`,
    };
  }
}

// ---------------------------------------------------------------- Pixel Lanterns

/** decode / rle · a lantern's code, row by row → light the cells (set). */
export function decodeExercise(form: "decode" | "rle", level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  const size: 4 | 5 = form === "rle" ? 5 : p.lantern;
  const ids = size === 5 ? SHAPE5_IDS : SHAPE4_IDS;
  const shape = rng.int(0, ids.length - 1);
  const grid = (size === 5 ? SHAPES5 : SHAPES4)[ids[shape]!]!;
  const options: AnswerOption[] = grid.flatMap((row, r) => [...row].map((_, c) => ({ id: `c${r}${c}`, text: `Row ${r + 1}, square ${c + 1}` })));
  const codes = grid.map((row) => (form === "rle" ? codeText(rleRow(row)) : row));
  return {
    ...base(rng, form),
    id: id(form, String(size), level, index),
    objective: form === "rle" ? "Decode a picture from run-length codes (dark run first)" : "Decode a picture from rows of 1s and 0s",
    answer: { kind: "set", correct: litCells(grid), options },
    params: { mode: mode(form), lv: level, size, shape },
    prompt: form === "rle" ? { line: "ff.prompt.rle", text: "Light the lantern from its run-length code. Then press Check." } : { line: "ff.prompt.decode", text: "Light the lantern from its code: 1 means lit. Then press Check." },
    a11yDescription: `Pixel Lanterns. A ${size} by ${size} lantern. ${form === "rle" ? "Run-length codes, dark run first" : "Codes, 1 means lit and 0 means dark"}: ${codes.map((c, r) => `row ${r + 1}: ${form === "rle" ? c : c.split("").join(" ")}`).join("; ")}. Light the squares, then press Check.`,
  };
}

/** encode · the lantern's picture with one row marked → which run-length code makes that row? (choice) */
export function encodeExercise(level: number, rng: Rng, index: number): Gen {
  const shape = rng.int(0, SHAPE5_IDS.length - 1);
  const grid = SHAPES5[SHAPE5_IDS[shape]!]!;
  // prefer rows that START lit half the time (the leading 0 is the idea being tested)
  const startLit = grid.map((row, r) => (row[0] === "1" ? r : -1)).filter((r) => r >= 0);
  const rows = grid.map((_, r) => r).filter((r) => encodeOptions(grid[r]!).length >= 3);
  const wantLit = (index + rng.int(0, 1)) % 2 === 0 && startLit.some((r) => rows.includes(r));
  const row = rng.pick(wantLit ? startLit.filter((r) => rows.includes(r)) : rows);
  const opts = rng.shuffle(encodeOptions(grid[row]!));
  const options: AnswerOption[] = opts.map((o, i) => ({ id: `k${i + 1}`, art: `code~${codeText(o.code)}`, text: codeText(o.code) }));
  const params: Record<string, number> = { mode: mode("encode"), lv: level, size: 5, shape, row };
  opts.forEach((o, i) => (params[`w${i}`] = ["right", "noZero", "extraZero", "count", "swapped"].indexOf(o.kind)));
  return {
    ...base(rng, "encode"),
    id: id("encode", `r${row}`, level, index),
    objective: "Encode a row of a picture as a run-length code (dark run first)",
    answer: { kind: "choice", correct: options[opts.findIndex((o) => o.kind === "right")]!.id, options },
    params,
    prompt: { line: "ff.prompt.encode", vars: { row: String(row + 1) }, text: `Which code makes row ${row + 1}?` },
    a11yDescription: `Pixel Lanterns. A 5 by 5 lantern. Row ${row + 1}, left to right: ${[...grid[row]!].map((c) => (c === "1" ? "lit" : "dark")).join(", ")}. Codes start with a dark run. Choose the code for row ${row + 1}: ${options.map((o) => o.text).join("; ")}.`,
  };
}

// ---------------------------------------------------------------- Gate Counter

export function counterSpecOf(ex: Pick<Exercise, "params">): CounterSpec {
  const q = ex.params ?? {};
  const f = FORMS[q.mode ?? 0];
  const kind = f === "reset" ? "reset" : f === "formula" ? "formula" : "tally";
  return { kind, start: q.st ?? 0, step: q.step ?? 1, opens: q.opens ?? 3, k: q.k ?? 5, ask: VAR_CODE[q.ask ?? 0] ?? "visitors", op: q.op === 1 ? "mul" : "add", b: q.b ?? 2 };
}

/** tally / reset / formula · scripts on a gate; it opens n times → what is the variable now? (typed number) */
export function counterExercise(form: "tally" | "reset" | "formula", level: number, rng: Rng, index: number): Gen {
  const p = FF_LEVELS[level]!;
  let spec: CounterSpec;
  if (form === "tally") spec = { kind: "tally", start: rng.pick([0, 0, 2, 5]), step: rng.pick([1, 1, 2]), opens: rng.int(p.opens[0], p.opens[1]), k: 5, ask: "visitors", op: "add", b: 0 };
  else if (form === "reset") {
    const k = rng.pick([3, 4, 5]);
    spec = { kind: "reset", start: 0, step: 1, opens: rng.int(k + 1, 2 * k + 2), k, ask: (index + rng.int(0, 2)) % 3 === 2 ? "lanterns" : "visitors", op: "add", b: 0 };
  } else {
    const mul = rng.chance(0.35);
    spec = { kind: "formula", start: rng.int(2, 6), step: 1, opens: rng.int(1, 3), k: 5, ask: (index + rng.int(0, 2)) % 3 === 2 ? "visitors" : "total", op: mul ? "mul" : "add", b: mul ? rng.pick([2, 3]) : rng.int(1, 5) };
  }
  const prog = counterProgram(spec);
  const value = finalValue(prog, spec.opens, spec.ask);
  const lines = [...prog.start.map((s) => `when the show starts: ${stmtText(s)}`), ...prog.gate.map((s) => `when the gate opens: ${stmtText(s)}`)];
  return {
    ...base(rng, form),
    id: id(form, spec.ask, level, index),
    objective: form === "formula" ? "Track a variable that was set from another one: it keeps the value, not the formula" : form === "reset" ? "Trace a counter that resets with an if block" : "Trace a variable that counts events",
    answer: { kind: "number", value },
    params: { mode: mode(form), lv: level, st: spec.start, step: spec.step, opens: spec.opens, k: spec.k, ask: VAR_CODE.indexOf(spec.ask), op: spec.op === "mul" ? 1 : 0, b: spec.b },
    prompt: { line: "ff.prompt.counter", vars: { v: spec.ask }, text: `What is ${spec.ask} now?` },
    a11yDescription: `Gate Counter. Scripts: ${lines.join("; ")}. The show started, then the gate opened ${spec.opens} ${spec.opens === 1 ? "time" : "times"}. Type the value of ${spec.ask}, then press Check.`,
  };
}

// ---------------------------------------------------------------- dispatcher

export const generateFireflyFestival: ExerciseGenerator = (rawLevel, rng, index) => {
  const level = clampLevel(rawLevel);
  const p = FF_LEVELS[level]!;
  if (index % BAND === BAND - 1) {
    const closer = p.closers[(index + rng.int(0, p.closers.length - 1)) % p.closers.length]!;
    return closer === "show" ? showExercise(level, rng, index) : patrolExercise(closer, level, rng, index);
  }
  const form = p.forms[(index % BAND) % p.forms.length]!;
  switch (form) {
    case "count":
    case "build":
    case "fix":
      return danceBuildExercise(form, level, rng, index);
    case "predict":
      return predictExercise(level, rng, index);
    case "listen":
      return listenExercise(level, rng, index);
    case "order":
      return orderExercise(level, rng, index);
    case "wire":
      return wireExercise(level, rng, index);
    case "route":
    case "elif":
      return routeExercise(form, level, rng, index);
    case "rules":
      return rulesExercise(level, rng, index);
    case "decode":
    case "rle":
      return decodeExercise(form, level, rng, index);
    case "encode":
      return encodeExercise(level, rng, index);
    case "tally":
    case "reset":
    case "formula":
      return counterExercise(form, level, rng, index);
    case "show":
      return showExercise(level, rng, index);
    case "ptest":
    case "pfix":
      return patrolExercise(form, level, rng, index);
  }
};

// ---------------------------------------------------------------- helpers shared by boards, skin and tests

export const formOf = (ex: Pick<Exercise, "params">): Form => FORMS[ex.params?.mode ?? 0] ?? "count";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[formOf(ex)];
export const levelOf = (ex: Pick<Exercise, "params">): number => ex.params?.lv ?? 0;
export const parseKey = (art: string | undefined): string[] => (art ?? "").split("~");
export const patternOf = (art: string | undefined): Beat[] => [...(parseKey(art)[1] ?? "")].filter((c): c is Beat => c === "Y" || c === "G" || c === "D");
export function progOf(art: string | undefined): Dance {
  const [, n = "1", body = ""] = parseKey(art);
  return { count: Number(n) || 1, body: [...body].filter((c): c is Beat => c === "Y" || c === "G" || c === "D") };
}
export const flySeqOf = (art: string | undefined): Fly[] => [...(parseKey(art)[1] ?? "")].filter((c): c is Fly => c === "a" || c === "b" || c === "c");
export const codeOf = (art: string | undefined): number[] => (parseKey(art)[1] ?? "").split(" ").filter(Boolean).map(Number);
export function parseRuleId(s: string): Rule | null {
  const [c1, b1, c2, b2, els] = s.split("|");
  const C = (x: string | undefined) => COND_LIST.find((c) => condId(c) === x);
  const B = (x: string | undefined) => (x === "L" || x === "M" || x === "R" ? x : undefined);
  const r1 = C(c1);
  const rb1 = B(b1);
  const re = B(els);
  if (!r1 || !rb1 || !re) return null;
  const r2 = C(c2);
  const rb2 = B(b2);
  return r2 && rb2 ? { c1: r1, b1: rb1, c2: r2, b2: rb2, els: re } : { c1: r1, b1: rb1, els: re };
}
export const ruleOfArt = (art: string | undefined): Rule | null => parseRuleId(parseKey(art)[1] ?? "");
export { decodeRle };
