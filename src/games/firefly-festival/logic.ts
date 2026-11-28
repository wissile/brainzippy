import type { Answer, AnswerValue } from "../../engine/types";

/**
 * Toggle's Firefly Festival — the block languages and their tiny interpreters. PURE: no React, no DOM, no audio.
 * Used by the generator (every answer is computed by running a program), the boards (the child's program runs and
 * performs on screen) and the tests.
 *
 *   Dance    blink / dark beats and `repeat n [body]`                      → a light pattern (one beat per step)
 *   Events   one script per firefly: an event hat + "light up"             → who lights for each event, in event order
 *   Sorter   `if <cond> → crate, (else if <cond> → crate,) else → crate`   → the crate each test fruit lands in
 *   Lanterns rows as binary (1 = lit) or run-length codes (dark run first) → the lit cells
 *   Counter  `set` / `change by` / `if v = k` scripts run on gate events   → the variables' values
 *
 * How the engine checks a built program (D-023 answer kinds, no engine change): the answer is a `match` whose items
 * are the run's observable trace (beat 1, beat 2, … · each cue step · each test fruit) plus the program itself
 * (count, body slots, hats, rule slots). Trace items have exactly one right value, computed by running the intended
 * program; program items accept every value (`accept`). The board runs the CHILD's program through the same
 * interpreter and submits its trace + program, so any program that performs right passes, a wrong run is always
 * submittable (match answers never grey anything out), and the first-miss diagnosis reads the program the child
 * actually built from `state.lastAnswer`. The worked model (`state.model` = pairs) carries the intended program.
 */

const asMap = (v: AnswerValue | null | undefined): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});
export const asString = (v: AnswerValue | null | undefined): string => (typeof v === "string" ? v : "");
export const asList = (v: AnswerValue | null | undefined): string[] => (Array.isArray(v) ? v.map(String) : []);
export const valueMap = asMap;

// ================================================================ program-as-match encoding

export interface TraceItem { id: string; text: string; want: string }
export interface ProgramItem { id: string; text: string; values: readonly string[]; solution: string }

/** A match answer from trace items (one right value each) and program items (any value accepted). */
export function programAnswer(trace: readonly TraceItem[], traceValues: readonly string[], program: readonly ProgramItem[], valueText: (v: string) => string): Extract<Answer, { kind: "match" }> {
  const values = [...new Set([...traceValues, ...program.flatMap((p) => p.values)])];
  const pairs: Record<string, string> = {};
  const accept: Record<string, string[]> = {};
  for (const t of trace) pairs[t.id] = t.want;
  for (const p of program) {
    pairs[p.id] = p.solution;
    accept[p.id] = p.values.filter((v) => v !== p.solution);
  }
  return {
    kind: "match",
    pairs,
    accept,
    items: [...trace.map((t) => ({ id: t.id, text: t.text })), ...program.map((p) => ({ id: p.id, text: p.text }))],
    targets: values.map((v) => ({ id: v, text: valueText(v) })),
  };
}
/** Only the trace part of a submitted/model value (the items without a program prefix). */
export const traceOf = (v: AnswerValue | null | undefined, prefix: string): Record<string, string> =>
  Object.fromEntries(Object.entries(asMap(v)).filter(([k]) => k.startsWith(prefix)));

// ================================================================ Dance

export type Beat = "Y" | "G" | "D";
export const BEATS: readonly Beat[] = ["Y", "G", "D"];
export const BEAT_WORD: Record<Beat, string> = { Y: "yellow blink", G: "green blink", D: "dark" };
export const BEAT_SHORT: Record<Beat, string> = { Y: "Yellow", G: "Green", D: "Dark" };
export type Block = { t: "beat"; b: Beat } | { t: "repeat"; n: number; body: readonly Block[] };
/** A runaway program stops here (the editor can't build one, but the interpreter never loops forever). */
export const MAX_STEPS = 64;

/** Run blocks in order; `repeat n` runs its body n times. Returns the beats played (≤ limit). */
export function runBlocks(blocks: readonly Block[], limit = MAX_STEPS): Beat[] {
  const out: Beat[] = [];
  const exec = (bs: readonly Block[]) => {
    for (const b of bs) {
      if (out.length >= limit) return;
      if (b.t === "beat") out.push(b.b);
      else for (let i = 0; i < Math.max(0, Math.floor(b.n)); i++) exec(b.body);
    }
  };
  exec(blocks);
  return out;
}

/** The editor's program: one `repeat count [body]`; empty body slots do nothing. */
export interface Dance { count: number; body: readonly (Beat | null)[] }
export const danceBlocks = (d: Dance): Block[] => [{ t: "repeat", n: d.count, body: d.body.filter((b): b is Beat => b !== null).map((b) => ({ t: "beat", b })) }];
export const runDance = (d: Dance): Beat[] => runBlocks(danceBlocks(d));
export const COUNT_MIN = 1;
export const COUNT_MAX = 9;
export const patternText = (p: readonly Beat[]): string => p.map((b) => BEAT_SHORT[b]).join(", ");
export const danceText = (d: Dance): string => {
  const body = d.body.filter((b): b is Beat => b !== null);
  return `repeat ${d.count}: ${body.length ? body.map((b) => BEAT_SHORT[b].toLowerCase()).join(", ") : "nothing"}`;
};

/** The misconception reading "only the first block repeats; the rest plays once". */
export const firstOnly = (d: Dance): Beat[] => {
  const body = d.body.filter((b): b is Beat => b !== null);
  if (!body.length) return [];
  return [...Array.from({ length: d.count }, () => body[0]!), ...body.slice(1)];
};

/** Dance trace: `b0…` one per target beat (Y/G/D or none) + `end` (stop, or more when the run is longer). */
export const DANCE_TRACE_VALUES = ["Y", "G", "D", "none", "stop", "more"] as const;
export function danceTrace(target: readonly Beat[], out: readonly Beat[]): Record<string, string> {
  const t: Record<string, string> = {};
  target.forEach((_, i) => (t[`b${i}`] = out[i] ?? "none"));
  t.end = out.length > target.length ? "more" : "stop";
  return t;
}
export const SLOT_VALUES = ["Y", "G", "D", "empty"] as const;
export const countValue = (n: number) => `n${n}`;
export const COUNT_VALUES = Array.from({ length: COUNT_MAX - COUNT_MIN + 1 }, (_, i) => countValue(i + COUNT_MIN));
/** The program part of a dance submission. */
export function danceProgram(d: Dance): Record<string, string> {
  const p: Record<string, string> = { "p-n": countValue(d.count) };
  d.body.forEach((b, i) => (p[`p-s${i}`] = b ?? "empty"));
  return p;
}
export const danceValue = (target: readonly Beat[], d: Dance): Record<string, string> => ({ ...danceTrace(target, runDance(d)), ...danceProgram(d) });
/** Read the program back from a submitted or modelled value. */
export function readDance(v: AnswerValue | null | undefined, slots: number): Dance {
  const m = asMap(v);
  const count = Number((m["p-n"] ?? "n1").slice(1)) || 1;
  const body = Array.from({ length: slots }, (_, i) => {
    const s = m[`p-s${i}`];
    return s === "Y" || s === "G" || s === "D" ? s : null;
  });
  return { count, body };
}
export function danceAnswer(target: readonly Beat[], solution: Dance): Extract<Answer, { kind: "match" }> {
  const trace: TraceItem[] = [...target.map((b, i) => ({ id: `b${i}`, text: `Beat ${i + 1}`, want: b as string })), { id: "end", text: "End", want: "stop" }];
  const program: ProgramItem[] = [
    { id: "p-n", text: "Repeat count", values: COUNT_VALUES, solution: countValue(solution.count) },
    ...solution.body.map((b, i) => ({ id: `p-s${i}`, text: `Body slot ${i + 1}`, values: SLOT_VALUES, solution: b ?? "empty" })),
  ];
  return programAnswer(trace, DANCE_TRACE_VALUES, program, (v) => (v in BEAT_SHORT ? BEAT_SHORT[v as Beat] : v.startsWith("n") ? v.slice(1) : v));
}

/**
 * Dance misses (first-miss hint keys):
 *  empty   nothing in the repeat's body
 *  extra   right body, one repeat too many  ("repeat 3 runs 4 times")
 *  short   right body, one repeat too few
 *  beats   right body, but the count is the number of beats, not of rounds
 *  count   right body, another wrong count
 *  order   the body's blocks are right but in the wrong order
 *  body    right count, wrong body blocks
 *  both    count and body both off
 *  fixcount (fix items) the count was changed although the bug is in the body
 *  fixbody  (fix items) the body was changed although the bug is the count
 */
export type DanceMiss = "empty" | "extra" | "short" | "beats" | "count" | "order" | "body" | "both" | "fixcount" | "fixbody";
export function diagnoseDance(solution: Dance, child: Dance, given?: Dance): DanceMiss {
  const target = runDance(solution);
  const cycle = runDance({ count: 1, body: solution.body });
  const mine = runDance({ count: 1, body: child.body });
  if (!mine.length) return "empty";
  const sameCycle = mine.join() === cycle.join();
  if (given) {
    const bugInBody = runDance({ count: 1, body: given.body }).join() !== cycle.join();
    const bodyChanged = runDance({ count: 1, body: given.body }).join() !== mine.join();
    if (bugInBody && !sameCycle && !bodyChanged && child.count !== given.count) return "fixcount";
    if (!bugInBody && given.count !== solution.count && bodyChanged && child.count === given.count) return "fixbody";
  }
  if (sameCycle) {
    if (child.count === solution.count + 1) return "extra";
    if (child.count === solution.count - 1) return "short";
    if (child.count === target.length && child.count !== solution.count) return "beats";
    return "count";
  }
  const sorted = (xs: readonly Beat[]) => [...xs].sort().join();
  if (sorted(mine) === sorted(cycle)) return "order";
  return child.count === solution.count ? "body" : "both";
}

// ================================================================ Events

export type Fly = "a" | "b" | "c";
export const FLIES: readonly Fly[] = ["a", "b", "c"];
export const FLY_NAME: Record<Fly, string> = { a: "Firefly 1", b: "Firefly 2", c: "Firefly 3" };
export const FLY_COLOUR_WORD: Record<Fly, string> = { a: "yellow", b: "green", c: "blue" };
/** Hats (events a script waits for). `tap` = "when this firefly is tapped": it hears only its own firefly. */
export type Hat = "start" | "drum" | "moon" | "tap";
export const HATS: readonly Hat[] = ["start", "drum", "moon", "tap"];
export const HAT_TEXT: Record<Hat, string> = { start: "When the show starts", drum: "When the drum beats", moon: "When the moon is tapped", tap: "When this firefly is tapped" };
/** Things that can happen at the festival. */
export type Ev = "start" | "drum" | "moon" | `tap${Fly}`;
export const EV_TEXT = (e: Ev): string => (e === "start" ? "The show starts" : e === "drum" ? "The drum beats" : e === "moon" ? "Someone taps the moon" : `Someone taps ${FLY_NAME[e.slice(3) as Fly]}`);
export interface Script { fly: Fly; hat: Hat | null }

/** Which fireflies light up when `ev` happens: every script whose hat matches, never just the top one. */
export function react(scripts: readonly Script[], ev: Ev): Fly[] {
  return scripts.filter((s) => s.hat !== null && (s.hat === "tap" ? ev === `tap${s.fly}` : s.hat === ev)).map((s) => s.fly);
}
/** Run a show: for each event, in the order they happen, the fireflies that light. */
export const runShow = (scripts: readonly Script[], events: readonly Ev[]): Fly[][] => events.map((e) => react(scripts, e));
/** A set of fireflies as one token ("none", "a", "ab", …). */
export const flyToken = (fs: readonly Fly[]): string => (fs.length ? [...fs].sort().join("") : "none");
export const FLY_TOKENS = ["none", "a", "b", "c", "ab", "ac", "bc", "abc"] as const;
export const tokenText = (t: string): string => (t === "none" ? "Nobody" : t.split("").map((f) => FLY_NAME[f as Fly]).join(" and "));
export const hatValue = (h: Hat | null) => `hat.${h ?? "none"}`;
export const HAT_VALUES = [...HATS.map((h) => hatValue(h)), hatValue(null)];
export function wireValue(scripts: readonly Script[], events: readonly Ev[]): Record<string, string> {
  const v: Record<string, string> = {};
  runShow(scripts, events).forEach((fs, i) => (v[`s${i}`] = flyToken(fs)));
  for (const s of scripts) v[`h-${s.fly}`] = hatValue(s.hat);
  return v;
}
export function readWire(v: AnswerValue | null | undefined, flies: readonly Fly[]): Script[] {
  const m = asMap(v);
  return flies.map((fly) => {
    const h = (m[`h-${fly}`] ?? "hat.none").slice(4);
    return { fly, hat: (HATS as readonly string[]).includes(h) ? (h as Hat) : null };
  });
}
export function wireAnswer(solution: readonly Script[], events: readonly Ev[]): Extract<Answer, { kind: "match" }> {
  const trace = runShow(solution, events).map((fs, i) => ({ id: `s${i}`, text: `Cue ${i + 1}`, want: flyToken(fs) }));
  const program = solution.map((s) => ({ id: `h-${s.fly}`, text: `${FLY_NAME[s.fly]} hat`, values: HAT_VALUES, solution: hatValue(s.hat) }));
  return programAnswer(trace, FLY_TOKENS, program, (v) => (v.startsWith("hat.") ? (v === "hat.none" ? "No hat" : HAT_TEXT[v.slice(4) as Hat]) : tokenText(v)));
}

/**
 * Events misses:
 *  listen (set: which fireflies light?) — all (every script runs, top to bottom) · top (the top script runs first
 *         whatever happened) · missed (two scripts share the hat: both run) · wrong (a script whose event didn't happen)
 *  order  (choice of light orders) — screen (scripts run in screen order) · all (every script runs, top to bottom)
 *  wire   (hats on fireflies) — start (the show-start hat everywhere) · swap (two hats swapped) · tapme (a tap hat on a
 *         firefly that should answer someone else's tap or the drum) · nohat (a firefly that should light has no hat) · cue
 */
export type ListenMiss = "all" | "top" | "missed" | "wrong";
export function diagnoseListen(scripts: readonly Script[], ev: Ev, picked: readonly string[]): ListenMiss {
  const right = react(scripts, ev);
  const flies = scripts.map((s) => s.fly);
  if (picked.length === flies.length && flies.length > right.length) return "all";
  const wrong = picked.filter((p) => !right.includes(p as Fly));
  if (wrong.length && wrong.includes(flies[0]!) && !right.includes(flies[0]!)) return "top";
  if (!wrong.length) return "missed";
  return "wrong";
}
export type WireMiss = "start" | "swap" | "tapme" | "nohat" | "cue";
export function diagnoseWire(solution: readonly Script[], events: readonly Ev[], child: readonly Script[]): WireMiss {
  const placed = child.filter((s) => s.hat !== null);
  if (placed.length >= 2 && placed.every((s) => s.hat === "start") && !events.includes("start")) return "start";
  const want = runShow(solution, events);
  const lights = (f: Fly) => want.some((fs) => fs.includes(f));
  if (child.some((s) => s.hat === null && lights(s.fly))) return "nohat";
  const hatOf = (xs: readonly Script[], f: Fly) => xs.find((s) => s.fly === f)?.hat ?? null;
  for (const a of child)
    for (const b of child)
      if (a.fly < b.fly && a.hat !== null && b.hat !== null && a.hat !== b.hat && a.hat === hatOf(solution, b.fly) && b.hat === hatOf(solution, a.fly)) return "swap";
  if (child.some((s) => s.hat === "tap" && hatOf(solution, s.fly) !== "tap" && lights(s.fly))) return "tapme";
  return "cue";
}

// ================================================================ Sorter

export type Colour = "red" | "yellow" | "green" | "orange";
export const COLOURS: readonly Colour[] = ["red", "yellow", "green", "orange"];
/**
 * Fruit for the sorter: colour and a weight tag in grams. Weights are rounded typical values for one piece (labelled
 * "about" on the tag; real fruit vary), chosen so tests can sit on both sides of 50, 100 and 150 g and exactly on 100.
 */
export const FRUITS = {
  cherry: { colour: "red", g: 10, name: "cherry" },
  strawberry: { colour: "red", g: 20, name: "strawberry" },
  apple: { colour: "red", g: 150, name: "apple" },
  apricot: { colour: "orange", g: 40, name: "apricot" },
  orange: { colour: "orange", g: 140, name: "orange" },
  mango: { colour: "orange", g: 200, name: "mango" },
  lime: { colour: "green", g: 60, name: "lime" },
  pear: { colour: "green", g: 180, name: "pear" },
  lemon: { colour: "yellow", g: 100, name: "lemon" },
  banana: { colour: "yellow", g: 120, name: "banana" },
} as const satisfies Record<string, { colour: Colour; g: number; name: string }>;
export type FruitId = keyof typeof FRUITS;
export const FRUIT_IDS = Object.keys(FRUITS) as FruitId[];
export type Bin = "L" | "M" | "R";
export const BIN_WORD: Record<Bin, string> = { L: "left crate", M: "middle crate", R: "right crate" };
export const BIN_SHORT: Record<Bin, string> = { L: "Left", M: "Middle", R: "Right" };
export type Cond = { k: "col"; c: Colour } | { k: "wt"; op: "gt" | "ge"; g: number };
export interface Rule { c1: Cond; b1: Bin; c2?: Cond; b2?: Bin; els: Bin }

export function holds(c: Cond, f: FruitId): boolean {
  const fr = FRUITS[f];
  if (c.k === "col") return fr.colour === c.c;
  return c.op === "gt" ? fr.g > c.g : fr.g >= c.g;
}
/** Run the sorter on one fruit: the first rule whose condition holds decides; otherwise `else`. Only ONE crate. */
export function sortFruit(r: Rule, f: FruitId): Bin {
  if (holds(r.c1, f)) return r.b1;
  if (r.c2 && r.b2 && holds(r.c2, f)) return r.b2;
  return r.els;
}
export const runTests = (r: Rule, tests: readonly FruitId[]): Bin[] => tests.map((f) => sortFruit(r, f));
export const condId = (c: Cond): string => (c.k === "col" ? `col-${c.c}` : `wt-${c.op}-${c.g}`);
export function parseCond(id: string): Cond | null {
  const [k, a, b] = id.split("-");
  if (k === "col" && (COLOURS as readonly string[]).includes(a ?? "")) return { k: "col", c: a as Colour };
  if (k === "wt" && (a === "gt" || a === "ge") && Number.isFinite(Number(b))) return { k: "wt", op: a, g: Number(b) };
  return null;
}
export const condText = (c: Cond): string => (c.k === "col" ? `colour is ${c.c}` : c.op === "gt" ? `weight is more than ${c.g} g` : `weight is ${c.g} g or more`);
export const sameCond = (a: Cond | undefined, b: Cond | undefined) => !!a && !!b && condId(a) === condId(b);
export const ruleText = (r: Rule): string =>
  `if ${condText(r.c1)}: ${BIN_WORD[r.b1]}${r.c2 && r.b2 ? `; else if ${condText(r.c2)}: ${BIN_WORD[r.b2]}` : ""}; else: ${BIN_WORD[r.els]}`;
export const ruleId = (r: Rule): string => [condId(r.c1), r.b1, r.c2 ? condId(r.c2) : "", r.b2 ?? "", r.els].join("|");

export const BIN_VALUES = ["L", "M", "R"] as const;
export function rulesValue(r: Rule, tests: readonly FruitId[]): Record<string, string> {
  const v: Record<string, string> = {};
  runTests(r, tests).forEach((b, i) => (v[`f${i}`] = b));
  v["r-c1"] = condId(r.c1);
  v["r-b1"] = r.b1;
  if (r.c2 && r.b2) {
    v["r-c2"] = condId(r.c2);
    v["r-b2"] = r.b2;
  }
  v["r-els"] = r.els;
  return v;
}
export function readRule(v: AnswerValue | null | undefined): Rule | null {
  const m = asMap(v);
  const c1 = parseCond(m["r-c1"] ?? "");
  const b1 = m["r-b1"] as Bin | undefined;
  const els = m["r-els"] as Bin | undefined;
  if (!c1 || !b1 || !els) return null;
  const c2 = m["r-c2"] ? parseCond(m["r-c2"]) : null;
  const b2 = m["r-b2"] as Bin | undefined;
  return c2 && b2 ? { c1, b1, c2, b2, els } : { c1, b1, els };
}
export function rulesAnswer(solution: Rule, tests: readonly FruitId[], conds: readonly Cond[], bins: readonly Bin[]): Extract<Answer, { kind: "match" }> {
  const trace = runTests(solution, tests).map((b, i) => ({ id: `f${i}`, text: `Test ${i + 1}: ${FRUITS[tests[i]!].name}`, want: b as string }));
  const condIds = conds.map(condId);
  const program: ProgramItem[] = [
    { id: "r-c1", text: "If slot", values: condIds, solution: condId(solution.c1) },
    { id: "r-b1", text: "If crate", values: bins, solution: solution.b1 },
    ...(solution.c2 && solution.b2
      ? [
          { id: "r-c2", text: "Else-if slot", values: condIds, solution: condId(solution.c2) },
          { id: "r-b2", text: "Else-if crate", values: bins, solution: solution.b2 },
        ]
      : []),
    { id: "r-els", text: "Else crate", values: bins, solution: solution.els },
  ];
  return programAnswer(trace, BIN_VALUES, program, (v) => (v in BIN_WORD ? BIN_SHORT[v as Bin] : parseCond(v) ? condText(parseCond(v)!) : v));
}

/**
 * Sorter misses:
 *  route  — both (the fruit goes to two crates: "if runs both branches") · iffalse (the if crate although the
 *           condition is false) · elsetrue (else although it holds) · lastmatch (else-if: a later rule also holds and
 *           was picked: the first true rule wins) · skipif (else-if: the else-if crate although the first rule holds)
 *  rules  — swap (right test, crates swapped) · same (if and else send to one crate) · order (else-if conditions swapped)
 *           · cond (another test)
 */
export const BOTH = "both";
export type RouteMiss = "both" | "iffalse" | "elsetrue" | "lastmatch" | "elif" | "other";
export function diagnoseRoute(r: Rule, f: FruitId, picked: string): RouteMiss {
  if (picked === BOTH) return "both";
  const h1 = holds(r.c1, f);
  const h2 = !!r.c2 && holds(r.c2, f);
  if (r.c2 && r.b2) {
    if (h1 && picked === r.b2) return "lastmatch";
    if (!h1 && !h2 && picked === r.b2) return "elif";
  }
  if (!h1 && picked === r.b1) return "iffalse";
  if ((h1 || h2) && picked === r.els) return "elsetrue";
  return "other";
}
export type RulesMiss = "swap" | "same" | "order" | "cond";
export function diagnoseRules(solution: Rule, child: Rule): RulesMiss {
  if (child.b1 === child.els && !(child.c2 && child.b2 && child.b2 !== child.els)) return "same";
  if (solution.c2 && child.c2 && sameCond(child.c1, solution.c2) && sameCond(child.c2, solution.c1)) return "order";
  if (sameCond(child.c1, solution.c1) && (!solution.c2 || sameCond(child.c2, solution.c2)) && (child.b1 !== solution.b1 || child.els !== solution.els || child.b2 !== solution.b2)) return "swap";
  return "cond";
}

// ================================================================ Bug Patrol

/** Tests where the program disagrees with the goal (the bug shows). */
export const failing = (program: Rule, goal: Rule, tests: readonly FruitId[]): number[] => tests.flatMap((f, i) => (sortFruit(program, f) !== sortFruit(goal, f) ? [i] : []));
export const NONE = "none";
export type PatrolMiss = "none" | "passing" | "breaks" | "still";
/** A fix candidate's verdict, by running it on every test. */
export function fixVerdict(candidate: Rule, goal: Rule, tests: readonly FruitId[], buggy: Rule): "fixed" | "breaks" | "still" {
  const bad = failing(candidate, goal, tests);
  if (!bad.length) return "fixed";
  const was = failing(buggy, goal, tests);
  return was.every((i) => !bad.includes(i)) ? "breaks" : "still";
}

// ================================================================ Lanterns

export type Grid = readonly string[]; // rows of "0"/"1"
export const cellId = (r: number, c: number) => `c${r}${c}`;
export const litCells = (g: Grid): string[] => g.flatMap((row, r) => row.split("").flatMap((ch, c) => (ch === "1" ? [cellId(r, c)] : [])));
/** Run-length code of a row: lengths of alternating runs, ALWAYS starting with a dark run (0 when the row starts lit). */
export function rleRow(row: string): number[] {
  const out: number[] = [];
  let cur = "0";
  let n = 0;
  for (const ch of row) {
    if (ch === cur) n++;
    else {
      out.push(n);
      cur = ch;
      n = 1;
    }
  }
  out.push(n);
  return out;
}
/** Decode a run-length code (dark run first) into a row of `width`; null if it doesn't fill the row exactly. */
export function decodeRle(code: readonly number[], width: number): string | null {
  let row = "";
  code.forEach((n, i) => (row += (i % 2 === 0 ? "0" : "1").repeat(Math.max(0, n))));
  return row.length === width ? row : null;
}
export const codeText = (code: readonly number[]) => code.join(" ");
export const binaryText = (row: string) => row;
/** Misconception pictures for a whole grid. */
export const invertGrid = (g: Grid): string[] => g.map((row) => row.replace(/[01]/g, (ch) => (ch === "1" ? "0" : "1")));
export const mirrorGrid = (g: Grid): string[] => g.map((row) => [...row].reverse().join(""));
/** "Numbers are amounts": light as many cells as the row has 1s, packed from the left. */
export const packGrid = (g: Grid): string[] => g.map((row) => "1".repeat([...row].filter((c) => c === "1").length).padEnd(row.length, "0"));
export const fullGrid = (g: Grid): string[] => g.map((row) => "1".repeat(row.length));
const sameCells = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
/**
 * Lantern misses (decode, from the lit cells):
 *  inverted (lit the 0s; for run-length codes: started with a lit run) · mirrored (read each row right to left)
 *  · amount (as many lit cells as the code says, but packed: numbers read as amounts only) · full (every number read
 *  as "light this many" in a row, so every row is full) · cells (a few slips: check row by row)
 */
export type LanternMiss = "inverted" | "mirrored" | "amount" | "full" | "cells";
export function diagnoseLantern(g: Grid, picked: readonly string[]): LanternMiss {
  const right = litCells(g);
  const variants: [LanternMiss, string[]][] = [["inverted", invertGrid(g)], ["mirrored", mirrorGrid(g)], ["amount", packGrid(g)], ["full", fullGrid(g)]];
  for (const [miss, v] of variants) {
    const cells = litCells(v);
    if (!sameCells(cells, right) && sameCells(cells, picked)) return miss;
  }
  return "cells";
}
/**
 * Encode distractors for one row: noZero (a row that starts lit, written without the leading 0), extraZero (an extra
 * leading 0 on a row that starts dark), count (only how many are lit), swapped (two runs swapped).
 */
export type EncodeOption = "right" | "noZero" | "extraZero" | "count" | "swapped";
export function encodeOptions(row: string): { kind: EncodeOption; code: number[] }[] {
  const right = rleRow(row);
  const lit = [...row].filter((c) => c === "1").length;
  const opts: { kind: EncodeOption; code: number[] }[] = [{ kind: "right", code: right }];
  if (right[0] === 0) opts.push({ kind: "noZero", code: right.slice(1) });
  else opts.push({ kind: "extraZero", code: [0, ...right] });
  opts.push({ kind: "count", code: [lit] });
  for (let i = 0; i + 2 < right.length; i++)
    if (right[i] !== right[i + 2]) {
      const sw = [...right];
      [sw[i], sw[i + 2]] = [sw[i + 2]!, sw[i]!];
      opts.push({ kind: "swapped", code: sw });
      break;
    }
  // keep options whose text differs (an option that also decodes to the row would be a second right answer)
  const seen = new Set<string>();
  return opts.filter((o) => {
    const t = codeText(o.code);
    if (seen.has(t)) return false;
    if (o.kind !== "right" && decodeRle(o.code, row.length) === row) return false;
    seen.add(t);
    return true;
  });
}

// ================================================================ Counter

export type VarName = "visitors" | "lanterns" | "total";
export type Expr = { t: "num"; n: number } | { t: "add"; v: VarName; n: number } | { t: "mul"; v: VarName; n: number };
export type Stmt = { t: "set"; v: VarName; e: Expr } | { t: "change"; v: VarName; by: number } | { t: "if"; v: VarName; eq: number; then: readonly Stmt[] };
export interface CounterProgram { start: readonly Stmt[]; gate: readonly Stmt[] }
export type Vars = Partial<Record<VarName, number>>;

function evalExpr(e: Expr, vars: Vars): number {
  if (e.t === "num") return e.n;
  const x = vars[e.v] ?? 0;
  return e.t === "add" ? x + e.n : x * e.n;
}
function exec(stmts: readonly Stmt[], vars: Vars): void {
  for (const s of stmts) {
    if (s.t === "set") vars[s.v] = evalExpr(s.e, vars); // a variable stores the VALUE now, not the formula
    else if (s.t === "change") vars[s.v] = (vars[s.v] ?? 0) + s.by;
    else if ((vars[s.v] ?? 0) === s.eq) exec(s.then, vars);
  }
}
/** Run the start script, then the gate script once per opening. Returns the values after the start and after each opening. */
export function runCounter(p: CounterProgram, opens: number): Vars[] {
  const vars: Vars = {};
  exec(p.start, vars);
  const history: Vars[] = [{ ...vars }];
  for (let i = 0; i < opens; i++) {
    exec(p.gate, vars);
    history.push({ ...vars });
  }
  return history;
}
export const finalValue = (p: CounterProgram, opens: number, v: VarName): number => runCounter(p, opens).at(-1)?.[v] ?? 0;
export function exprText(e: Expr): string {
  return e.t === "num" ? String(e.n) : e.t === "add" ? `${e.v} + ${e.n}` : `${e.v} × ${e.n}`;
}
export function stmtText(s: Stmt): string {
  if (s.t === "set") return `set ${s.v} to ${exprText(s.e)}`;
  if (s.t === "change") return `change ${s.v} by ${s.by}`;
  return `if ${s.v} = ${s.eq}: ${s.then.map(stmtText).join(", then ")}`;
}

/**
 * Counter misses (typed value):
 *  formula  (total = visitors + 2 / × 2) recomputed with the new visitors: "a variable stores a formula"
 *  noreset  the if-reset never ran (counted straight on) · mixed (answered the other variable) · atk (stopped at k)
 *  start    forgot the start value · step (counted openings, not the step size) · plus1 / minus1 (one opening off)
 *  · trace  anything else (trace it line by line)
 */
export type CounterMiss = "formula" | "noreset" | "mixed" | "atk" | "start" | "step" | "plus1" | "minus1" | "trace";
export interface CounterSpec { kind: "tally" | "reset" | "formula"; start: number; step: number; opens: number; k: number; ask: VarName; op: "add" | "mul"; b: number }
export function counterProgram(s: CounterSpec): CounterProgram {
  if (s.kind === "tally") return { start: [{ t: "set", v: "visitors", e: { t: "num", n: s.start } }], gate: [{ t: "change", v: "visitors", by: s.step }] };
  if (s.kind === "reset")
    return {
      start: [{ t: "set", v: "visitors", e: { t: "num", n: 0 } }, { t: "set", v: "lanterns", e: { t: "num", n: 0 } }],
      gate: [{ t: "change", v: "visitors", by: 1 }, { t: "if", v: "visitors", eq: s.k, then: [{ t: "change", v: "lanterns", by: 1 }, { t: "set", v: "visitors", e: { t: "num", n: 0 } }] }],
    };
  return {
    start: [{ t: "set", v: "visitors", e: { t: "num", n: s.start } }, { t: "set", v: "total", e: { t: s.op, v: "visitors", n: s.b } }],
    gate: [{ t: "change", v: "visitors", by: 1 }],
  };
}
export function counterMistakes(s: CounterSpec): { why: CounterMiss; value: number }[] {
  const ans = finalValue(counterProgram(s), s.opens, s.ask);
  const out: { why: CounterMiss; value: number }[] = [];
  if (s.kind === "formula" && s.ask === "total") {
    const v = s.start + s.opens;
    out.push({ why: "formula", value: s.op === "add" ? v + s.b : v * s.b });
  }
  if (s.kind === "reset") {
    if (s.ask === "visitors") out.push({ why: "noreset", value: s.opens }, { why: "mixed", value: Math.floor(s.opens / s.k) }, { why: "atk", value: s.k });
    else out.push({ why: "noreset", value: 0 }, { why: "mixed", value: s.opens % s.k }, { why: "atk", value: s.opens });
  }
  if (s.kind === "tally") out.push({ why: "start", value: s.step * s.opens }, { why: "step", value: s.start + s.opens });
  if (s.kind === "formula" && s.ask === "visitors") out.push({ why: "start", value: s.opens });
  out.push({ why: "plus1", value: ans + (s.kind === "tally" ? s.step : 1) }, { why: "minus1", value: ans - (s.kind === "tally" ? s.step : 1) });
  // a mistake that equals the right answer (or an earlier mistake) can't be told apart: drop it
  const seen = new Set<number>([ans]);
  return out.filter((m) => (seen.has(m.value) || m.value < 0 ? false : (seen.add(m.value), true)));
}
export function diagnoseCounter(s: CounterSpec, typed: number): CounterMiss {
  return counterMistakes(s).find((m) => m.value === typed)?.why ?? "trace";
}
