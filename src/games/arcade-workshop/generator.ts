import type { AnswerOption, Exercise, ExerciseGenerator } from "../../engine/types";
import type { Rng } from "../../engine/rng";
import {
  ALTS, ALT_SCRIPT, type Alt, blockSpeech, BASIC_BUGS, BUGS, BUG_SCRIPT, type Bug, CASES, CONFUSIONS, COUNT_KINDS, type CountKind, DISTRACTORS, type DistractorKind, type Ev, FIX_TEXT,
  GAME_OF, LETTERS, MODES, type Mode, OPS, type Op, PREDICT_KINDS, type PredictKind, type Prize, type ProgramId, REWRITE_TEXT, SCRIPT_IDS, SHELF_RULE, SHELF_TEXT, type ScriptId,
  TEST_TEXT, altMask, buildScript, bugMask, caseText, clearWinner, countTotal, distractor, evCode, evalOp, exprText, gridId, lineId, nearest, pack, passes, predictOptions,
  predictSnippet, prizeText, program, runTrace, scriptSpeech, traceScore, trueShelf, caseVals,
} from "./logic";

/**
 * Toggle's Arcade Workshop — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/arcade-workshop.md. Spec: JOURNEYS_PLAN §2 C3.
 *
 * A round is one workshop night: 7 items from the inner games unlocked so far, then Playtest Night (an engine
 * `closer`, R5a) so it always ends the round. Level 0 is one inner game plus the tutorial; each later level adds at
 * most three new ideas (unit-tested against IDEAS) and at most one new inner game (levels 1–4); no mode fills more
 * than 4 of the 7 slots (3 from level 1).
 */
export const AW_AGES = [12, 14] as const;
export const SKILL = {
  events: "cs.game.events",
  nested: "cs.game.nested",
  bridge: "cs.text.bridge",
  ai: "cs.ai.examples",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  trace: SKILL.events, rules: SKILL.events, playtest: SKILL.events,
  count: SKILL.nested, grid: SKILL.nested, cases: SKILL.nested, cond: SKILL.nested,
  parsons: SKILL.bridge, predict: SKILL.bridge,
  label: SKILL.ai, nearest: SKILL.ai, test: SKILL.ai, fix: SKILL.ai,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  trace: "Trace a score variable through a game's events",
  rules: "Check which playtests a game's event scripts pass",
  count: "Work out how many tiles nested loops place",
  grid: "Predict the layout nested loops draw",
  cases: "Decide which cases open a door with and, or and not",
  cond: "Choose the condition that matches a truth table",
  parsons: "Order Python lines to match a block script",
  predict: "Predict what a short Python program prints",
  label: "Label examples that a sorter will learn patterns from",
  nearest: "Predict a nearest-neighbour sorter's answer from its examples",
  test: "Test a sorter on new items and find its mistakes",
  fix: "Explain why lopsided examples make a sorter wrong, and choose a fix",
  playtest: "Find the smallest fix for a failing playtest",
};

export type Slot =
  | { mode: "trace"; reset: boolean }
  | { mode: "rules"; more: boolean }
  | { mode: "count"; kind: CountKind }
  | { mode: "grid" }
  | { mode: "cases"; op: "and" | "or" | "not" }
  | { mode: "cond" }
  | { mode: "parsons"; set: "basic" | "indent" | "adv" }
  | { mode: "predict"; kind: PredictKind }
  | { mode: "label"; n: 4 | 6 }
  | { mode: "nearest"; bias: boolean }
  | { mode: "test" }
  | { mode: "fix"; q: "why" | "fix" }
  | { mode: "playtest"; more: boolean };

/** New ideas per level (unit-tested: ≤ 3 per level; every slot practises an idea already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["trace", "rules", "playtest"],
  ["count", "grid"],
  ["cases", "or", "reset"],
  ["parsons", "predict", "eq"],
  ["label", "nearest", "torch"],
  ["test", "not", "bias"],
  ["cond", "indent", "why"],
  ["fix", "moreBugs", "triple"],
  ["pyBool", "pyBlocks", "label6"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "trace": return s.reset ? ["trace", "reset"] : ["trace"];
    case "rules": return s.more ? ["rules", "moreBugs"] : ["rules"];
    case "playtest": return s.more ? ["playtest", "moreBugs"] : ["playtest"];
    case "count": return s.kind === "rc" ? ["count"] : ["count", s.kind];
    case "cases": return s.op === "and" ? ["cases"] : ["cases", s.op];
    case "parsons": return s.set === "basic" ? ["parsons"] : s.set === "indent" ? ["parsons", "indent"] : ["parsons", "pyBlocks"];
    case "predict": return s.kind === "loop" ? ["predict"] : ["predict", { eq: "eq", indent: "indent", bool: "pyBool", nested: "pyBlocks" }[s.kind]];
    case "label": return s.n === 6 ? ["label", "label6"] : ["label"];
    case "nearest": return s.bias ? ["nearest", "bias"] : ["nearest"];
    case "test": return ["test", "bias"]; // test items always use lopsided examples: the sorter gets some prizes wrong
    case "fix": return [s.q];
    default: return [s.mode];
  }
}

const TR: Slot = { mode: "trace", reset: false };
const TRR: Slot = { mode: "trace", reset: true };
const RU: Slot = { mode: "rules", more: false };
const RUM: Slot = { mode: "rules", more: true };
const PT: Slot = { mode: "playtest", more: false };
const PTM: Slot = { mode: "playtest", more: true };
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Rule Wiring: trace the score; check scripts against playtests", slots: [TR, RU, TR, RU, TR, RU, RU, PT] },
  { label: "Level Loops opens: how many tiles nested loops place; which layout they draw", slots: [{ mode: "count", kind: "rc" }, { mode: "grid" }, TR, RU, { mode: "count", kind: "rc" }, { mode: "grid" }, TR, PT] },
  { label: "Logic Doors opens: and and or on door cases; a reset block in the score trace", slots: [{ mode: "cases", op: "and" }, { mode: "count", kind: "rc" }, { mode: "cases", op: "or" }, TRR, { mode: "grid" }, RU, { mode: "cases", op: "and" }, PT] },
  { label: "Blocks to Python opens: order the lines; predict the print; = and ==", slots: [{ mode: "parsons", set: "basic" }, { mode: "predict", kind: "loop" }, { mode: "cases", op: "or" }, { mode: "predict", kind: "eq" }, { mode: "count", kind: "rc" }, { mode: "parsons", set: "basic" }, TRR, PT] },
  { label: "Prize Sorter opens: label the examples; predict the nearest example's shelf; a torch per row", slots: [{ mode: "label", n: 4 }, { mode: "nearest", bias: false }, { mode: "count", kind: "torch" }, { mode: "parsons", set: "basic" }, { mode: "cases", op: "or" }, { mode: "label", n: 4 }, { mode: "predict", kind: "eq" }, PT] },
  { label: "Test the sorter on new prizes; not in a condition; lopsided examples make the sorter wrong", slots: [{ mode: "test" }, { mode: "cases", op: "not" }, RU, { mode: "nearest", bias: false }, { mode: "predict", kind: "loop" }, { mode: "test" }, { mode: "grid" }, PT] },
  { label: "Truth table to condition; indentation changes the program; why the sorter fails", slots: [{ mode: "cond" }, { mode: "predict", kind: "indent" }, { mode: "fix", q: "why" }, { mode: "test" }, { mode: "cases", op: "not" }, { mode: "parsons", set: "indent" }, TRR, PT] },
  { label: "Choose the sorter's fix; two bugs and more kinds; three nested loops", slots: [{ mode: "fix", q: "fix" }, { mode: "nearest", bias: true }, { mode: "count", kind: "triple" }, { mode: "cond" }, { mode: "predict", kind: "indent" }, RUM, { mode: "label", n: 4 }, PTM] },
  { label: "and and or in Python; nested blocks in Python; six examples to label", slots: [{ mode: "predict", kind: "bool" }, { mode: "parsons", set: "adv" }, { mode: "label", n: 6 }, { mode: "fix", q: "fix" }, { mode: "predict", kind: "nested" }, { mode: "count", kind: "triple" }, { mode: "test" }, PTM] },
];
export const AW_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string, art?: string): AnswerOption => (art ? { id, text, art } : { id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: AW_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], objectKind: GAME_OF[mode], variety: mode,
});
/** Keypad answers: whole numbers, any value may be typed, so typical wrong answers reach the diagnosis. */
const keyed = (value: number) => ({ kind: "numeric" as const, value, tolerance: 0 });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ------------------------------------------------------------------------------------------------ Rule Wiring
export function traceItem(rng: Rng, reset: boolean, id: string, seed: number, tutorial = false): Item {
  let a = 1, b = 1, evs: Ev[] = ["star", "star", "star", "rock"];
  if (!tutorial) {
    for (let guard = 0; guard < 200; guard++) {
      a = rng.int(1, 3);
      b = rng.int(1, 2);
      const n = rng.int(4, 6);
      evs = Array.from({ length: n }, (_, i) => (i === 0 ? "star" : rng.chance(0.35) ? "rock" : "star"));
      if (reset) evs[n - 1] = "star";
      const rocks = evs.filter((e) => e === "rock").length;
      const run = runTrace(evs, a, b, reset);
      if (rocks >= 1 && rocks <= 2 && run.every((s) => s >= 0) && traceScore(evs, a, b, reset) > 0) break;
    }
  }
  const rockBlock = reset ? "set score to 0" : `change score by -${b}`;
  return {
    ...base(seed, "trace", id),
    ...(tutorial ? { tutorial: true } : {}),
    answer: keyed(traceScore(evs, a, b, reset)),
    params: { m: m("trace"), a, b, reset: reset ? 1 : 0, n: evs.length, ev: evCode(evs) },
    prompt: tutorial
      ? { line: "aw.prompt.tutorial", text: "Follow the playtest event by event. Type the score at the end, then press Done." }
      : { line: reset ? "aw.prompt.traceReset" : "aw.prompt.trace", text: `Score starts at 0. Playtest: ${evs.join(", ")}. What is the score at the end?` },
    a11yDescription: `Comet Catch practice version, where rocks cost points. Scripts: when ship touches star, change score by ${a}. When ship touches rock, ${rockBlock}. The score starts at 0. Playtest events in order: ${evs.join(", ")}. Type the score at the end, then press Done.`,
  };
}

function rulesItem(rng: Rng, more: boolean, id: string, seed: number): Item {
  const tests: ScriptId[] = more ? [...SCRIPT_IDS] : ["star", "rock", "win", "lose"];
  const pool = more ? BUGS : BASIC_BUGS;
  const bugs: Bug[] = [];
  for (const b of rng.shuffle([...pool])) if (bugs.length < (more ? 2 : 1) && !bugs.some((x) => BUG_SCRIPT[x] === BUG_SCRIPT[b])) bugs.push(b);
  const alts: Alt[] = rng.chance(0.6) ? rng.shuffle([...ALTS]).filter((a) => !bugs.some((b) => BUG_SCRIPT[b] === ALT_SCRIPT[a])).slice(0, 1) : [];
  const s = buildScript(bugs, alts);
  const options = rng.shuffle(tests.map((t) => opt(t, TEST_TEXT[t])));
  return {
    ...base(seed, "rules", id),
    answer: { kind: "set", correct: tests.filter((t) => passes(s, t)), options },
    params: { m: m("rules"), bugs: bugMask(bugs), alts: altMask(alts), n: tests.length },
    prompt: { line: "aw.prompt.rules", text: `Read Comet Catch's scripts. Tick every playtest they pass (${tests.length} tests), then press Check.` },
    a11yDescription: `Comet Catch scripts. ${scriptSpeech(s)}. ${tests.length} playtests to check, one per script. Tick every playtest the scripts pass, then press Check.`,
  };
}

// ------------------------------------------------------------------------------------------------ Level Loops
export const countBlocks = (kind: CountKind, r: number, c: number, d: number): { text: string; depth: number }[] =>
  kind === "rc"
    ? [{ text: `repeat ${r} times`, depth: 0 }, { text: `repeat ${c} times`, depth: 1 }, { text: "place tile, step right", depth: 2 }, { text: "go to the start of the next row", depth: 1 }]
    : kind === "torch"
      ? [{ text: `repeat ${r} times`, depth: 0 }, { text: `repeat ${c} times`, depth: 1 }, { text: "place tile, step right", depth: 2 }, { text: "place torch", depth: 1 }, { text: "go to the start of the next row", depth: 1 }]
      : [{ text: `repeat ${r} times`, depth: 0 }, { text: `repeat ${c} times`, depth: 1 }, { text: `repeat ${d} times`, depth: 2 }, { text: "place tile, step right", depth: 3 }, { text: "next row", depth: 2 }, { text: "next floor", depth: 1 }];
const blocksSpeech = (bs: readonly { text: string; depth: number }[]) => bs.map((x) => `${x.depth ? `${"inside ".repeat(x.depth).trim()}: ` : ""}${x.text}`).join("; ");

function countItem(rng: Rng, kind: CountKind, id: string, seed: number): Item {
  let r = 2, c = 3, d = 1;
  for (let guard = 0; guard < 50; guard++) {
    if (kind === "rc") { r = rng.int(2, 5); c = rng.int(3, 6); }
    else if (kind === "torch") { r = rng.int(2, 4); c = rng.int(3, 5); }
    else { r = rng.int(2, 3); c = rng.int(2, 4); d = rng.int(2, 4); }
    if (r !== c && (kind !== "triple" || (c !== d && r * c * d <= 48))) break;
  }
  const what = kind === "torch" ? "tiles and torches" : "tiles";
  return {
    ...base(seed, "count", id),
    answer: keyed(countTotal(kind, r, c, d)),
    params: { m: m("count"), kind: COUNT_KINDS.indexOf(kind), r, c, d },
    prompt: {
      line: kind === "rc" ? "aw.prompt.count" : kind === "torch" ? "aw.prompt.countTorch" : "aw.prompt.countTriple",
      text: kind === "torch" ? "How many things (tiles and torches) does this code place?" : kind === "triple" ? "How many tiles does this code place in the tower?" : "How many tiles does this code place?",
    },
    a11yDescription: `Level code, nested repeat blocks: ${blocksSpeech(countBlocks(kind, r, c, d))}. Type how many ${what} it places in total, then press Done.`,
  };
}

function gridItem(rng: Rng, id: string, seed: number): Item {
  let r = 2, c = 3;
  for (let guard = 0; guard < 50; guard++) {
    r = rng.int(2, 4);
    c = rng.int(3, 6);
    if (r !== c && r + c <= 9) break;
  }
  const ids = [gridId(r, c), gridId(c, r), lineId(r + c)];
  const text = (x: string) => (x.startsWith("g-line") ? `One row of ${r + c} tiles` : x === gridId(r, c) ? `${r} rows of ${c} tiles` : `${c} rows of ${r} tiles`);
  return {
    ...base(seed, "grid", id),
    answer: { kind: "choice", correct: gridId(r, c), options: rng.shuffle(ids.map((x) => opt(x, text(x), x))) },
    params: { m: m("grid"), r, c },
    prompt: { line: "aw.prompt.grid", text: "Which layout does this code draw?" },
    a11yDescription: `Level code, nested repeat blocks: ${blocksSpeech(countBlocks("rc", r, c, 1))}. Three layout pictures to choose from.`,
  };
}

// ------------------------------------------------------------------------------------------------ Logic Doors
function casesItem(rng: Rng, kind: "and" | "or" | "not", id: string, seed: number): Item {
  const op: Op = kind === "not" ? rng.pick(["andNot", "orNot"] as const) : kind;
  const inp = rng.int(0, 3);
  const items = rng.shuffle(CASES.map((c) => opt(`c-${c}`, cap(caseText(c, inp)))));
  return {
    ...base(seed, "cases", id),
    answer: { kind: "match", pairs: Object.fromEntries(CASES.map((c) => [`c-${c}`, evalOp(op, ...caseVals(c)) ? "open" : "shut"])), items, targets: [opt("open", "Open"), opt("shut", "Shut")] },
    params: { m: m("cases"), op: OPS.indexOf(op), inp },
    prompt: { line: "aw.prompt.cases", text: `Door rule: open if ${exprText(op, inp)}. Set each case to open or shut, then press Check.` },
    a11yDescription: `Logic door. Rule: the door opens if ${exprText(op, inp).replace(/_/g, " ")}. Four cases: ${items.map((i) => i.text).join("; ")}. Set each case to open or shut, then press Check.`,
  };
}

function condItem(rng: Rng, id: string, seed: number): Item {
  const op = rng.pick(OPS);
  const inp = rng.int(0, 3);
  const options = rng.shuffle([op, ...CONFUSIONS[op]].map((o) => opt(o.toLowerCase(), exprText(o, inp))));
  return {
    ...base(seed, "cond", id),
    answer: { kind: "choice", correct: op.toLowerCase(), options },
    params: { m: m("cond"), op: OPS.indexOf(op), inp },
    prompt: { line: "aw.prompt.cond", text: "The door must open exactly in the rows marked open. Which condition does that?" },
    a11yDescription: `Door truth table. ${CASES.map((c) => `${caseText(c, inp)}: ${evalOp(op, ...caseVals(c)) ? "open" : "shut"}`).join(". ")}. Choose the condition that opens the door in exactly those cases.`,
  };
}

// ------------------------------------------------------------------------------------------------ Blocks to Python
export const PROGRAMS: readonly ProgramId[] = ["loop", "if", "ifelse", "nested"];
export const DKINDS: readonly DistractorKind[] = ["range", "colon", "eq", "indent"];
export const PSETS = ["basic", "indent", "adv"] as const;
function parsonsItem(rng: Rng, set: "basic" | "indent" | "adv", id: string, seed: number): Item {
  const prog: ProgramId = set === "adv" ? rng.pick(["ifelse", "nested"] as const) : rng.pick(["loop", "if"] as const);
  const dk = rng.pick(set === "basic" ? DISTRACTORS[prog].basic : DISTRACTORS[prog].indent);
  const x = prog === "loop" ? rng.int(2, 5) : prog === "if" ? rng.pick([3, 4, 5, 5, 5] as const) : prog === "ifelse" ? rng.int(0, 3) : rng.int(2, 3);
  const y = prog === "loop" ? rng.int(2, 5) : prog === "if" ? 5 : prog === "ifelse" ? 0 : rng.int(3, 5);
  const pr = program(prog, x, y);
  const dx = distractor(prog, dk, x, y);
  const pieces = rng.shuffle([...pr.lines.map((t, i) => opt(`l${i + 1}`, t)), opt("dx", dx.text)]);
  return {
    ...base(seed, "parsons", id),
    answer: { kind: "sequence", order: pr.lines.map((_, i) => `l${i + 1}`), pieces },
    params: { m: m("parsons"), prog: PROGRAMS.indexOf(prog), dk: DKINDS.indexOf(dk), x, y, set: PSETS.indexOf(set) },
    prompt: { line: "aw.prompt.parsons", text: "Put the Python lines in order to match the blocks. One line card doesn't belong." },
    a11yDescription: `Block script, ${pr.blocks.length} blocks in order: ${pr.blocks.map((_, i) => blockSpeech(pr, i)).join("; ")}. ${pieces.length} Python line cards; one doesn't belong. A block inside another becomes a line indented under it. Place one line for each block, in order, then press Run.`,
  };
}

const OPT_IDS = ["oa", "ob", "oc"] as const;
function predictParams(rng: Rng, kind: PredictKind): { a: number; b: number; q: number } {
  switch (kind) {
    case "loop": return { a: rng.int(2, 5), b: rng.int(2, 5), q: 0 };
    case "eq": {
      const a = rng.int(2, 9);
      return { a, b: rng.pick([a - 2, a - 1, a + 1, a + 2].filter((v) => v >= 0)), q: rng.int(0, 1) };
    }
    case "indent": return { a: rng.int(2, 3), b: rng.int(2, 5), q: rng.int(0, 1) };
    case "bool": {
      const q = rng.int(0, 2);
      const leftTrue = rng.chance(0.5);
      if (q === 0) return { q, a: leftTrue ? rng.int(5, 9) : rng.int(1, 4), b: leftTrue ? 0 : rng.int(1, 3) };
      if (q === 1) return { q, a: leftTrue ? rng.int(11, 15) : rng.int(6, 10), b: leftTrue ? 0 : 1 };
      return { q, a: leftTrue ? 3 : rng.pick([1, 2, 4, 5] as const), b: leftTrue ? rng.int(0, 1) : rng.int(2, 3) };
    }
    case "nested": return { a: rng.int(2, 4), b: rng.int(3, 5), q: 0 };
  }
}
function predictItem(rng: Rng, kind: PredictKind, id: string, seed: number): Item {
  const { a, b, q } = predictParams(rng, kind);
  const sn = predictSnippet(kind, a, b, q);
  const outs = rng.shuffle(predictOptions(kind, a, b, q));
  const options = outs.map((o, i) => opt(OPT_IDS[i]!, o.out));
  return {
    ...base(seed, "predict", id),
    answer: { kind: "choice", correct: OPT_IDS[outs.findIndex((o) => o.why === null)]!, options },
    params: { m: m("predict"), kind: PREDICT_KINDS.indexOf(kind), a, b, q },
    prompt: { line: "aw.prompt.predict", text: "What does this Python program print?" },
    a11yDescription: `Python program, ${sn.code.length} lines: ${sn.code.map((l, i) => `line ${i + 1}${l.startsWith("        ") ? ", indented twice" : l.startsWith("    ") ? ", indented" : ""}: ${l.trim()}`).join(". ")}. Three possible outputs to choose from.`,
  };
}

// ------------------------------------------------------------------------------------------------ Prize Sorter
const spot = (rng: Rng, xs: readonly number[], ys: readonly number[]): Prize => ({ x: rng.pick(xs), y: rng.pick(ys) });
const SPIKY_Y = [4, 5, 6] as const;
const ROUND_Y = [0, 1, 2] as const;
/** Six examples, three per shelf, all at different spots. Lopsided: every spiky example big, every round one small. */
export function examplesFor(rng: Rng, lopsided: boolean): Prize[] {
  for (let guard = 0; guard < 200; guard++) {
    const ex: Prize[] = lopsided
      ? [...Array.from({ length: 3 }, () => spot(rng, [4, 5, 6], SPIKY_Y)), ...Array.from({ length: 3 }, () => spot(rng, [1, 2, 3], ROUND_Y))]
      : [spot(rng, [1, 2], SPIKY_Y), spot(rng, [3, 4], SPIKY_Y), spot(rng, [5, 6], SPIKY_Y), spot(rng, [1, 2], ROUND_Y), spot(rng, [3, 4], ROUND_Y), spot(rng, [5, 6], ROUND_Y)];
    if (new Set(ex.map(pack)).size === ex.length) return rng.shuffle(ex);
  }
  throw new Error("examplesFor: no layout");
}
/** A prize the examples get wrong: small and spiky, or big and round, with a clear nearest example (null: none). */
function trickyFor(rng: Rng, ex: readonly Prize[], avoid: readonly Prize[]): Prize | null {
  for (let guard = 0; guard < 120; guard++) {
    const q = rng.chance(0.5) ? spot(rng, [1, 2], SPIKY_Y) : spot(rng, [5, 6], ROUND_Y);
    if ([...ex, ...avoid].some((e) => pack(e) === pack(q))) continue;
    if (nearest(ex, q).shelf !== trueShelf(q) && clearWinner(ex, q)) return q;
  }
  return null;
}
/** A prize the examples get right, with a clear nearest example (null: none). */
function fairFor(rng: Rng, ex: readonly Prize[], avoid: readonly Prize[]): Prize | null {
  for (let guard = 0; guard < 120; guard++) {
    const q = spot(rng, [1, 2, 3, 4, 5, 6], rng.chance(0.5) ? SPIKY_Y : ROUND_Y);
    if ([...ex, ...avoid].some((e) => pack(e) === pack(q))) continue;
    if (nearest(ex, q).shelf === trueShelf(q) && clearWinner(ex, q)) return q;
  }
  return null;
}
/** Examples plus `tricky` prizes they get wrong and `fair` prizes they get right (new examples until all are found). */
export function sorterSet(rng: Rng, lopsided: boolean, tricky: number, fair: number): { ex: Prize[]; tricky: Prize[]; fair: Prize[] } {
  for (let guard = 0; guard < 200; guard++) {
    const ex = examplesFor(rng, lopsided);
    const found: Prize[] = [];
    for (let i = 0; i < tricky + fair; i++) {
      const q = i < tricky ? trickyFor(rng, ex, found) : fairFor(rng, ex, found);
      if (!q) break;
      found.push(q);
    }
    if (found.length === tricky + fair) return { ex, tricky: found.slice(0, tricky), fair: found.slice(tricky) };
  }
  throw new Error("sorterSet: no layout");
}
const exParams = (ex: readonly Prize[]) => Object.fromEntries(ex.map((e, i) => [`e${i}`, pack(e)]));
const exSpeech = (ex: readonly Prize[]) => ex.map((e, i) => `${LETTERS[i]}: ${prizeText(e)}, ${trueShelf(e)} shelf`).join("; ");

function labelItem(rng: Rng, n: 4 | 6, id: string, seed: number): Item {
  let qs: Prize[] = [];
  for (let guard = 0; guard < 200; guard++) {
    qs = rng.shuffle([spot(rng, [1, 2, 3], SPIKY_Y), spot(rng, [4, 5, 6], ROUND_Y), ...Array.from({ length: n - 2 }, () => spot(rng, [1, 2, 3, 4, 5, 6], rng.chance(0.5) ? SPIKY_Y : ROUND_Y))]);
    const shelves = new Set(qs.map(trueShelf));
    if (new Set(qs.map(pack)).size === n && shelves.size === 2) break;
  }
  const items = qs.map((q, i) => opt(`p${LETTERS[i]!.toLowerCase()}`, `Prize ${LETTERS[i]}: ${prizeText(q)}`, `prize-${pack(q)}`));
  return {
    ...base(seed, "label", id),
    answer: { kind: "match", pairs: Object.fromEntries(qs.map((q, i) => [items[i]!.id, trueShelf(q)])), items, targets: [opt("spiky", `${SHELF_TEXT.spiky}: ${SHELF_RULE.spiky}`), opt("round", `${SHELF_TEXT.round}: ${SHELF_RULE.round}`)] },
    params: { m: m("label"), n, ...Object.fromEntries(qs.map((q, i) => [`q${i}`, pack(q)])) },
    prompt: { line: "aw.prompt.label", text: `Label each example for the sorter: Spiky has 4 or more points, Round 2 or fewer. Then press Check.` },
    a11yDescription: `Prize Sorter training. ${n} example prizes to label: ${items.map((i) => i.text).join("; ")}. Spiky shelf: 4 or more points. Round shelf: 2 or fewer points. Put each prize on a shelf, then press Check.`,
  };
}

export const NONE_TEXT = "No answer: it has never seen a prize like this";
function nearestItem(rng: Rng, bias: boolean, id: string, seed: number): Item {
  const set = sorterSet(rng, bias, bias ? 1 : 0, bias ? 0 : 1);
  const ex = set.ex;
  const q = (bias ? set.tricky[0] : set.fair[0])!;
  const options = rng.shuffle([opt("spiky", SHELF_TEXT.spiky), opt("round", SHELF_TEXT.round), opt("none", NONE_TEXT)]);
  return {
    ...base(seed, "nearest", id),
    answer: { kind: "choice", correct: nearest(ex, q).shelf, options },
    params: { m: m("nearest"), bias: bias ? 1 : 0, ...exParams(ex), q: pack(q) },
    prompt: { line: "aw.prompt.nearest", text: `The sorter learned from the examples on the chart. Which shelf will it choose for the new prize (${prizeText(q)})?` },
    a11yDescription: `Prize Sorter chart: size across, points up. Examples: ${exSpeech(ex)}. New prize: ${prizeText(q)}. The sorter copies the shelf of the closest example. Choose the shelf it will pick.`,
  };
}

function testItem(rng: Rng, id: string, seed: number): Item {
  const nWrong = rng.int(1, 2);
  const set = sorterSet(rng, true, nWrong, 4 - nWrong);
  const ex = set.ex;
  const ts = [...set.tricky, ...set.fair];
  const order = rng.shuffle([0, 1, 2, 3]);
  const shown = order.map((i) => ts[i]!);
  const options = shown.map((t, i) => opt(`t${i + 1}`, `T${i + 1}: ${prizeText(t)}. A person says ${trueShelf(t)}.`));
  return {
    ...base(seed, "test", id),
    answer: { kind: "set", correct: shown.flatMap((t, i) => (nearest(ex, t).shelf !== trueShelf(t) ? [`t${i + 1}`] : [])), options },
    params: { m: m("test"), ...exParams(ex), ...Object.fromEntries(shown.map((t, i) => [`t${i}`, pack(t)])) },
    prompt: { line: "aw.prompt.test", text: "Test the sorter on four new prizes. Tick every one it gets wrong, then press Check." },
    a11yDescription: `Prize Sorter chart: size across, points up. Examples: ${exSpeech(ex)}. Test prizes: ${options.map((o) => o.text).join(" ")} The sorter copies the shelf of the closest example. Tick every test prize it sorts onto the wrong shelf, then press Check.`,
  };
}

export const FIX_OPTIONS = {
  why: [
    { id: "pattern", text: "Every spiky example was big and every round one small, so small spiky prizes sit closest to round examples" },
    { id: "always", text: "The sorter is always right, so the person's labels must be wrong" },
    { id: "thinks", text: "It understands prizes like a person but made a typing slip" },
  ],
  fix: [
    { id: "cover", text: "Add small spiky and big round examples, then test again" },
    { id: "more", text: "Add 20 more big spiky and small round examples" },
    { id: "keep", text: "Keep it: it learned from data, so it must be fair" },
  ],
} as const;
function fixItem(rng: Rng, q: "why" | "fix", id: string, seed: number): Item {
  const set = sorterSet(rng, true, 2, 0);
  const ex = set.ex;
  const [t0, t1] = set.tricky as [Prize, Prize];
  const options = rng.shuffle(FIX_OPTIONS[q].map((o) => opt(o.id, o.text)));
  return {
    ...base(seed, "fix", id),
    answer: { kind: "choice", correct: q === "why" ? "pattern" : "cover", options },
    params: { m: m("fix"), q: q === "why" ? 0 : 1, ...exParams(ex), t0: pack(t0), t1: pack(t1) },
    prompt: q === "why"
      ? { line: "aw.prompt.why", text: "The sorter got both test prizes wrong. Look at its examples: why?" }
      : { line: "aw.prompt.fix", text: "The sorter gets small spiky and big round prizes wrong. Which fix works?" },
    a11yDescription: `Prize Sorter chart: size across, points up. Examples: ${exSpeech(ex)}. Two test prizes it got wrong: ${prizeText(t0)}, which a person says is ${trueShelf(t0)}; and ${prizeText(t1)}, which a person says is ${trueShelf(t1)}. ${q === "why" ? "Choose why it got them wrong." : "Choose the fix that works."}`,
  };
}

// ------------------------------------------------------------------------------------------------ Playtest Night (finale)
const FIX_IDS = ["f1", "f2", "f3"] as const;
function playtestItem(rng: Rng, more: boolean, id: string, seed: number): Item {
  const bug = rng.pick(more ? BUGS : BASIC_BUGS);
  const alts: Alt[] = rng.chance(0.5) ? rng.shuffle([...ALTS]).filter((a) => ALT_SCRIPT[a] !== BUG_SCRIPT[bug]).slice(0, 1) : [];
  const s = buildScript([bug], alts);
  const tests: ScriptId[] = more ? [...SCRIPT_IDS] : ["star", "rock", "win", "lose"];
  const texts = rng.shuffle([FIX_TEXT[bug].fix, FIX_TEXT[bug].wrong, REWRITE_TEXT]);
  const options = texts.map((t, i) => opt(FIX_IDS[i]!, t));
  return {
    ...base(seed, "playtest", id),
    closer: true,
    answer: { kind: "choice", correct: FIX_IDS[texts.indexOf(FIX_TEXT[bug].fix)]!, options },
    params: { m: m("playtest"), bug: BUGS.indexOf(bug), alts: altMask(alts), n: tests.length },
    prompt: { line: "aw.prompt.playtest", text: "Playtest Night: one test fails. Choose the smallest fix that makes every test pass." },
    a11yDescription: `Playtest Night. Comet Catch scripts: ${scriptSpeech(s)}. Playtest results: ${tests.map((t) => `${TEST_TEXT[t]}: ${passes(s, t) ? "pass" : "fail"}`).join("; ")}. Choose the smallest fix.`,
  };
}

// ------------------------------------------------------------------------------------------------ the generator
export function itemFor(rng: Rng, slot: Slot, id: string, seed: number): Item {
  switch (slot.mode) {
    case "trace": return traceItem(rng, slot.reset, id, seed);
    case "rules": return rulesItem(rng, slot.more, id, seed);
    case "count": return countItem(rng, slot.kind, id, seed);
    case "grid": return gridItem(rng, id, seed);
    case "cases": return casesItem(rng, slot.op, id, seed);
    case "cond": return condItem(rng, id, seed);
    case "parsons": return parsonsItem(rng, slot.set, id, seed);
    case "predict": return predictItem(rng, slot.kind, id, seed);
    case "label": return labelItem(rng, slot.n, id, seed);
    case "nearest": return nearestItem(rng, slot.bias, id, seed);
    case "test": return testItem(rng, id, seed);
    case "fix": return fixItem(rng, slot.q, id, seed);
    case "playtest": return playtestItem(rng, slot.more, id, seed);
  }
}

export const generateArcadeWorkshop: ExerciseGenerator = (level, rng, index) => {
  const lv = Math.max(0, Math.min(AW_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `aw-${slot.mode}-l${lv}n${index}`, seed);
  return { ...item, params: { ...item.params, lv } };
};
