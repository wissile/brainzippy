/**
 * Toggle's Arcade Workshop — pure logic (no React, no DOM). Unit-tested in tests/unit/arcade-workshop*.test.ts.
 * One model is shared by the generator, the boards, the hints and the tests, so a question, its picture, its diagnosis
 * and its worked model can never disagree.
 *
 *   Rule Wiring      a tiny event script for "Comet Catch" (a fictional mini-game) and five playtests, one per script
 *   Level Loops      nested repeat blocks that lay out a level: tiles = outer × inner (+ one torch per row)
 *   Logic Doors      and / or / not conditions on two inputs, as truth tables
 *   Blocks to Python Python 3 programs whose printed output is computed here AND checked in real CPython
 *                    (tests/unit/arcade-workshop.python.test.ts, scripts/verify_arcade_python.py)
 *   Prize Sorter     a 1-nearest-neighbour classifier over two features of fictional arcade prizes (size, points);
 *                    it "learns patterns from examples": it copies the shelf of the closest example. No generative AI,
 *                    no network, no people: only game items.
 *   Playtest Night   one script bug, one failing playtest, the smallest fix
 */

// ------------------------------------------------------------------------------------------------ games and modes
export type Game = "wire" | "loops" | "doors" | "python" | "sorter" | "playtest";
export const GAMES: readonly Game[] = ["wire", "loops", "doors", "python", "sorter", "playtest"];
export type Mode =
  | "trace" | "rules" // Rule Wiring
  | "count" | "grid" // Level Loops
  | "cases" | "cond" // Logic Doors
  | "parsons" | "predict" // Blocks to Python
  | "label" | "nearest" | "test" | "fix" // Prize Sorter
  | "playtest"; // Playtest Night (the finale)
export const MODES: readonly Mode[] = ["trace", "rules", "count", "grid", "cases", "cond", "parsons", "predict", "label", "nearest", "test", "fix", "playtest"];
export const GAME_OF: Record<Mode, Game> = {
  trace: "wire", rules: "wire",
  count: "loops", grid: "loops",
  cases: "doors", cond: "doors",
  parsons: "python", predict: "python",
  label: "sorter", nearest: "sorter", test: "sorter", fix: "sorter",
  playtest: "playtest",
};
export const GAME_TITLE: Record<Game, string> = {
  wire: "Rule Wiring",
  loops: "Level Loops",
  doors: "Logic Doors",
  python: "Blocks to Python",
  sorter: "Prize Sorter",
  playtest: "Playtest Night",
};

type Params = { params?: Readonly<Record<string, number>> };
export const modeOf = (ex: Params): Mode => MODES[ex.params?.m ?? 0] ?? "trace";
export const gameOf = (ex: Params): Game => GAME_OF[modeOf(ex)];
export const p = (ex: Params, k: string, d = 0): number => ex.params?.[k] ?? d;

export type Mistake<W extends string> = { value: number; why: W };
/** Keep the first mistake per value; drop any that equal the right answer, are negative or aren't whole numbers. */
export function uniq<W extends string>(right: number, xs: Mistake<W>[]): Mistake<W>[] {
  const seen = new Set<number>([right]);
  const out: Mistake<W>[] = [];
  for (const x of xs) {
    if (!Number.isInteger(x.value) || x.value < 0 || seen.has(x.value)) continue;
    seen.add(x.value);
    out.push(x);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ Rule Wiring: scripts
/**
 * "Comet Catch": the player's ship catches stars and dodges rocks. Five scripts, each checked by one playtest:
 *   start  when the game starts: set score to 0, set lives to 3
 *   star   when the ship touches a star: change score by 1 (or a bug: set score to 1, change by 2)
 *   rock   when the ship touches a rock: change lives by -1
 *   win    when score = 5: show "You win"          (score ≥ 5 is a different form that also passes)
 *   lose   when lives = 0: show "Game over"        (lives < 1 is a different form that also passes)
 */
export type ScriptId = "start" | "star" | "rock" | "win" | "lose";
export const SCRIPT_IDS: readonly ScriptId[] = ["start", "star", "rock", "win", "lose"];
export type Cmp = "=" | "≥" | ">" | "<";
export interface Script {
  startScore: number;
  startLives: number;
  starOp: "change" | "set";
  starAmt: number;
  rockAmt: number;
  winOp: Cmp;
  winAt: number;
  loseOp: Cmp;
  loseAt: number;
}
export const GOOD: Script = { startScore: 0, startLives: 3, starOp: "change", starAmt: 1, rockAmt: -1, winOp: "=", winAt: 5, loseOp: "=", loseAt: 0 };
export const cmp = (op: Cmp, a: number, b: number) => (op === "=" ? a === b : op === "≥" ? a >= b : op === ">" ? a > b : a < b);

/** The five playtests (what a developer would check by hand), each about one script. */
export const TEST_TEXT: Record<ScriptId, string> = {
  start: "Press start: score is 0 and lives are 3",
  star: "Catch a star at score 3: score becomes 4",
  rock: "Hit a rock with 3 lives: lives become 2",
  win: "Score reaches 5: \"You win\" shows (not at 4)",
  lose: "Lives reach 0: \"Game over\" shows (not at 1)",
};
export const TEST_SHORT: Record<ScriptId, string> = { start: "Start test", star: "Star test", rock: "Rock test", win: "Win test", lose: "Game-over test" };
export const starAfter = (s: Script, score: number) => (s.starOp === "set" ? s.starAmt : score + s.starAmt);
export function passes(s: Script, t: ScriptId): boolean {
  switch (t) {
    case "start": return s.startScore === 0 && s.startLives === 3;
    case "star": return starAfter(s, 3) === 4;
    case "rock": return 3 + s.rockAmt === 2;
    case "win": return cmp(s.winOp, 5, s.winAt) && !cmp(s.winOp, 4, s.winAt);
    case "lose": return cmp(s.loseOp, 0, s.loseAt) && !cmp(s.loseOp, 1, s.loseAt);
  }
}
export const failing = (s: Script, tests: readonly ScriptId[] = SCRIPT_IDS) => tests.filter((t) => !passes(s, t));

/** A bug changes one block in one script (so it fails exactly that script's playtest; unit-tested). */
export type Bug = "setScore" | "starTwo" | "winNumber" | "winGreater" | "livesStart" | "rockSign" | "loseLess" | "loseOne";
export const BUGS: readonly Bug[] = ["setScore", "starTwo", "winNumber", "winGreater", "livesStart", "rockSign", "loseLess", "loseOne"];
export const BASIC_BUGS: readonly Bug[] = ["setScore", "winNumber", "rockSign"];
export const BUG_SCRIPT: Record<Bug, ScriptId> = {
  setScore: "star", starTwo: "star", winNumber: "win", winGreater: "win", livesStart: "start", rockSign: "rock", loseLess: "lose", loseOne: "lose",
};
export const BUG_PATCH: Record<Bug, Partial<Script>> = {
  setScore: { starOp: "set", starAmt: 1 },
  starTwo: { starAmt: 2 },
  winNumber: { winAt: 10 },
  winGreater: { winOp: ">" },
  livesStart: { startLives: 0 },
  rockSign: { rockAmt: 1 },
  loseLess: { loseOp: "<" },
  loseOne: { loseAt: 1 },
};
/** Written differently, still right (a script may use them; they never fail a test). */
export type Alt = "winAtLeast" | "loseBelowOne";
export const ALTS: readonly Alt[] = ["winAtLeast", "loseBelowOne"];
export const ALT_SCRIPT: Record<Alt, ScriptId> = { winAtLeast: "win", loseBelowOne: "lose" };
export const ALT_PATCH: Record<Alt, Partial<Script>> = { winAtLeast: { winOp: "≥" }, loseBelowOne: { loseOp: "<", loseAt: 1 } };

export function buildScript(bugs: readonly Bug[], alts: readonly Alt[] = []): Script {
  let s: Script = { ...GOOD };
  for (const a of alts) s = { ...s, ...ALT_PATCH[a] };
  for (const b of bugs) s = { ...s, ...BUG_PATCH[b] };
  return s;
}
/** Bug and alt flags as numbers (exercise params are numbers only): one bit per bug / alt. */
export const bugMask = (bugs: readonly Bug[]) => bugs.reduce((m, b) => m | (1 << BUGS.indexOf(b)), 0);
export const bugsOf = (mask: number): Bug[] => BUGS.filter((_, i) => mask & (1 << i));
export const altMask = (alts: readonly Alt[]) => alts.reduce((m, a) => m | (1 << ALTS.indexOf(a)), 0);
export const altsOf = (mask: number): Alt[] => ALTS.filter((_, i) => mask & (1 << i));

/** The script as block rows: one event header and its blocks, in a fixed order. */
export function scriptRows(s: Script): { id: ScriptId; when: string; blocks: string[] }[] {
  const cmpText = (op: Cmp) => (op === "≥" ? "≥" : op);
  return [
    { id: "start", when: "when the game starts", blocks: [`set score to ${s.startScore}`, `set lives to ${s.startLives}`] },
    { id: "star", when: "when ship touches star", blocks: [s.starOp === "set" ? `set score to ${s.starAmt}` : `change score by ${s.starAmt}`, "hide star"] },
    { id: "rock", when: "when ship touches rock", blocks: [`change lives by ${s.rockAmt}`] },
    { id: "win", when: `when score ${cmpText(s.winOp)} ${s.winAt}`, blocks: ['show "You win"'] },
    { id: "lose", when: `when lives ${cmpText(s.loseOp)} ${s.loseAt}`, blocks: ['show "Game over"'] },
  ];
}
/** One line per script, as a screen reader hears it. */
export const scriptSpeech = (s: Script) => scriptRows(s).map((r) => `${r.when}: ${r.blocks.join(", ")}`).join(". ");

/** Playtest Night fixes: the smallest fix (one block in the failing script) and a plausible fix in the wrong place. */
export const FIX_TEXT: Record<Bug, { fix: string; wrong: string; wrongPatch: Partial<Script> }> = {
  setScore: { fix: 'In the star script, change "set score to 1" to "change score by 1"', wrong: 'Change the win check to "score = 1"', wrongPatch: { winAt: 1 } },
  starTwo: { fix: 'In the star script, change "change score by 2" to "change score by 1"', wrong: 'Change the win check to "score = 10"', wrongPatch: { winAt: 10 } },
  winNumber: { fix: 'In the win script, change "score = 10" to "score = 5"', wrong: "Make each star worth 2 points", wrongPatch: { starAmt: 2 } },
  winGreater: { fix: 'In the win script, change "score > 5" to "score = 5"', wrong: "Start the score at 1", wrongPatch: { startScore: 1 } },
  livesStart: { fix: 'In the start script, change "set lives to 0" to "set lives to 3"', wrong: 'Delete the "Game over" script', wrongPatch: { loseAt: -99 } },
  rockSign: { fix: 'In the rock script, change "change lives by 1" to "change lives by -1"', wrong: "Start with 2 lives", wrongPatch: { startLives: 2 } },
  loseLess: { fix: 'In the game-over script, change "lives < 0" to "lives = 0"', wrong: "Make each rock cost 2 lives", wrongPatch: { rockAmt: -2 } },
  loseOne: { fix: 'In the game-over script, change "lives = 1" to "lives = 0"', wrong: "Start with 4 lives", wrongPatch: { startLives: 4 } },
};
export const REWRITE_TEXT = "Delete every script and build the whole game again";
/** The smallest fix: undo the bug's patch (back to the working block). */
export const fixedScript = (bugs: readonly Bug[], fixed: Bug, alts: readonly Alt[] = []) => buildScript(bugs.filter((b) => b !== fixed), alts);

// ------------------------------------------------------------------------------------------------ Rule Wiring: score trace
/** One playtest run: star = change score by `a`; rock = change score by −b, or "set score to 0" (reset). */
export type Ev = "star" | "rock";
export const evCode = (evs: readonly Ev[]) => evs.reduce((c, e, i) => c + (e === "rock" ? 1 << i : 0), 0);
export const evsOf = (code: number, n: number): Ev[] => Array.from({ length: n }, (_, i) => (code & (1 << i) ? "rock" : "star"));
export function runTrace(evs: readonly Ev[], a: number, b: number, reset: boolean): number[] {
  const out: number[] = [];
  let s = 0;
  for (const e of evs) {
    s = e === "star" ? s + a : reset ? 0 : s - b;
    out.push(s);
  }
  return out;
}
export const traceScore = (evs: readonly Ev[], a: number, b: number, reset: boolean) => runTrace(evs, a, b, reset).at(-1) ?? 0;
export type TraceWhy = "ignoredRock" | "countStars" | "rockAdds" | "countEvents" | "resetEnd";
export function traceMistakes(evs: readonly Ev[], a: number, b: number, reset: boolean): Mistake<TraceWhy>[] {
  const stars = evs.filter((e) => e === "star").length;
  const rocks = evs.length - stars;
  const right = traceScore(evs, a, b, reset);
  return uniq(right, [
    { value: stars * a, why: "ignoredRock" },
    { value: stars, why: "countStars" },
    { value: stars * a + rocks * (reset ? 0 : b), why: "rockAdds" },
    { value: evs.length, why: "countEvents" },
    ...(reset ? [{ value: 0, why: "resetEnd" as const }] : []),
  ]);
}

// ------------------------------------------------------------------------------------------------ Level Loops
export type CountKind = "rc" | "torch" | "triple";
export const COUNT_KINDS: readonly CountKind[] = ["rc", "torch", "triple"];
export function countTotal(kind: CountKind, r: number, c: number, d: number): number {
  return kind === "rc" ? r * c : kind === "torch" ? r * c + r : r * c * d;
}
export type CountWhy = "add" | "inner" | "outer" | "torchOutside" | "torchOnce" | "torchInner" | "addTriple" | "twoOfThree";
export function countMistakes(kind: CountKind, r: number, c: number, d: number): Mistake<CountWhy>[] {
  const right = countTotal(kind, r, c, d);
  if (kind === "rc") return uniq(right, [{ value: r + c, why: "add" }, { value: c, why: "inner" }, { value: r, why: "outer" }]);
  if (kind === "torch")
    return uniq(right, [
      { value: r * c, why: "torchOutside" },
      { value: r * c + 1, why: "torchOnce" },
      { value: 2 * r * c, why: "torchInner" },
      { value: r + c + 1, why: "add" },
      { value: r + c + r, why: "add" },
    ]);
  return uniq(right, [{ value: r + c + d, why: "addTriple" }, { value: r * c + d, why: "addTriple" }, { value: c * d, why: "twoOfThree" }, { value: r * c, why: "twoOfThree" }]);
}
/** Grid pictures (option ids): r rows × c columns, or one line of n tiles (the "add the loops" picture). */
export const gridId = (r: number, c: number) => `g-r${r}c${c}`;
export const lineId = (n: number) => `g-line${n}`;
export function parseGrid(id: string): { rows: number; cols: number } | null {
  const g = /^g-r(\d+)c(\d+)$/.exec(id);
  if (g) return { rows: Number(g[1]), cols: Number(g[2]) };
  const l = /^g-line(\d+)$/.exec(id);
  return l ? { rows: 1, cols: Number(l[1]) } : null;
}

// ------------------------------------------------------------------------------------------------ Logic Doors
export type Op = "and" | "or" | "andNot" | "orNot";
export const OPS: readonly Op[] = ["and", "or", "andNot", "orNot"];
export const evalOp = (op: Op, a: boolean, b: boolean) => (op === "and" ? a && b : op === "or" ? a || b : op === "andNot" ? a && !b : a || !b);
/** Two door inputs (game variables, Python-style names) and how a row describes them. */
export const INPUTS: readonly { a: string; b: string; aYes: string; aNo: string; bYes: string; bNo: string }[] = [
  { a: "has_key", b: "alarm_on", aYes: "has the key", aNo: "no key", bYes: "alarm on", bNo: "alarm off" },
  { a: "has_map", b: "boss_awake", aYes: "has the map", aNo: "no map", bYes: "boss awake", bNo: "boss asleep" },
  { a: "shield_up", b: "lava_below", aYes: "shield up", aNo: "shield down", bYes: "lava below", bNo: "no lava" },
  { a: "has_pass", b: "door_jammed", aYes: "has a pass", aNo: "no pass", bYes: "door jammed", bNo: "door clear" },
];
export const exprText = (op: Op, inp: number) => {
  const v = INPUTS[inp] ?? INPUTS[0]!;
  return op === "and" ? `${v.a} and ${v.b}` : op === "or" ? `${v.a} or ${v.b}` : op === "andNot" ? `${v.a} and not ${v.b}` : `${v.a} or not ${v.b}`;
};
export type Case = "tt" | "tf" | "ft" | "ff";
export const CASES: readonly Case[] = ["tt", "tf", "ft", "ff"];
export const caseVals = (c: Case): [boolean, boolean] => [c[0] === "t", c[1] === "t"];
export const caseText = (c: Case, inp: number) => {
  const v = INPUTS[inp] ?? INPUTS[0]!;
  const [a, b] = caseVals(c);
  return `${a ? v.aYes : v.aNo}, ${b ? v.bYes : v.bNo}`;
};
export const openSet = (op: Op) => CASES.filter((c) => evalOp(op, ...caseVals(c)));
export const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Which op a set of "open" rows matches (null: none of the four). */
export const opOfOpen = (open: readonly string[]): Op | null => OPS.find((op) => sameSet(openSet(op), open)) ?? null;
export type DoorWhy = "andAsOr" | "orAsAnd" | "notIgnored" | "notMoved" | "allSame" | "rows";
/** The likely mix-up when a child's open rows match `chosen` instead of `rule`. */
export function doorWhy(rule: Op, chosen: Op | null, open?: readonly string[]): DoorWhy {
  if (open && (open.length === 0 || open.length === CASES.length)) return "allSame";
  if (!chosen || chosen === rule) return "rows";
  const hasNot = (o: Op) => o === "andNot" || o === "orNot";
  const isAnd = (o: Op) => o === "and" || o === "andNot";
  if (hasNot(rule) && !hasNot(chosen) && isAnd(rule) === isAnd(chosen)) return "notIgnored";
  if (!hasNot(rule) && hasNot(chosen) && isAnd(rule) === isAnd(chosen)) return "notMoved";
  return isAnd(rule) ? "andAsOr" : "orAsAnd";
}
/** Logic Doors `cond` options: the rule plus its two most likely confusions (all four tables differ). */
export const CONFUSIONS: Record<Op, readonly [Op, Op]> = { and: ["or", "andNot"], or: ["and", "orNot"], andNot: ["and", "orNot"], orNot: ["or", "andNot"] };

// ------------------------------------------------------------------------------------------------ Blocks to Python
/**
 * Python 3 snippets. `code` is exactly what the board shows (4-space indents); `out` is what CPython prints (lines
 * joined by "\n", no trailing newline). Every snippet × level × 50 seeds is executed in real CPython by the unit test
 * when python3 is available, and the committed fixture by scripts/verify_arcade_python.py.
 */
export interface Snippet { code: string[]; out: string }
export type PredictKind = "loop" | "eq" | "indent" | "bool" | "nested";
export const PREDICT_KINDS: readonly PredictKind[] = ["loop", "eq", "indent", "bool", "nested"];

export function loopSnippet(n: number, a: number): Snippet {
  return { code: ["total = 0", `for i in range(${n}):`, `    total = total + ${a}`, "print(total)"], out: String(n * a) };
}
/** q 0: a lone `lives == y` line (compares, changes nothing); q 1: print the comparison. */
export function eqSnippet(x: number, y: number, q: number): Snippet {
  return q === 0
    ? { code: [`lives = ${x}`, `lives == ${y}`, "print(lives)"], out: String(x) }
    : { code: [`lives = ${x}`, `print(lives == ${y})`], out: x === y ? "True" : "False" };
}
/** q 0: print inside the loop (one line per pass); q 1: print after the loop (one line). */
export function indentSnippet(n: number, a: number, q: number): Snippet {
  const body = ["total = 0", `for i in range(${n}):`, `    total = total + ${a}`];
  return q === 0
    ? { code: [...body, "    print(total)"], out: Array.from({ length: n }, (_, i) => String((i + 1) * a)).join("\n") }
    : { code: [...body, "print(total)"], out: String(n * a) };
}
export const BOOL_CHECKS: readonly { left: string; right: string }[] = [
  { left: "score >= 5", right: "lives > 0" },
  { left: "coins > 10", right: "has_key" },
  { left: "level == 3", right: "lives > 1" },
];
/** Exactly one side is true, so `and` prints False and `or` prints True. */
export function boolSnippet(k: number, s: number, l: number): Snippet {
  const c = BOOL_CHECKS[k] ?? BOOL_CHECKS[0]!;
  const varA = c.left.split(" ")[0]!;
  const varB = c.right.split(" ")[0]!;
  const lhs = k === 0 ? s >= 5 : k === 1 ? s > 10 : s === 3;
  const rhs = k === 1 ? l === 1 : k === 0 ? l > 0 : l > 1;
  const bVal = k === 1 ? (l === 1 ? "True" : "False") : String(l);
  return {
    code: [`${varA} = ${s}`, `${varB} = ${bVal}`, `print(${c.left} and ${c.right})`, `print(${c.left} or ${c.right})`],
    out: `${lhs && rhs ? "True" : "False"}\n${lhs || rhs ? "True" : "False"}`,
  };
}
export const boolSides = (k: number, s: number, l: number): [boolean, boolean] => [k === 0 ? s >= 5 : k === 1 ? s > 10 : s === 3, k === 1 ? l === 1 : k === 0 ? l > 0 : l > 1];
export function nestedSnippet(r: number, c: number): Snippet {
  return { code: ["count = 0", `for row in range(${r}):`, `    for col in range(${c}):`, "        count = count + 1", "print(count)"], out: String(r * c) };
}
export function predictSnippet(kind: PredictKind, a: number, b: number, q: number): Snippet {
  switch (kind) {
    case "loop": return loopSnippet(a, b);
    case "eq": return eqSnippet(a, b, q);
    case "indent": return indentSnippet(a, b, q);
    case "bool": return boolSnippet(q, a, b);
    case "nested": return nestedSnippet(a, b);
  }
}
/** Predict options: the real output plus two outputs from named misconceptions (all different; unit-tested). */
export type PredictWhy = "range" | "once" | "eqAssigns" | "printsCompare" | "valueNotBool" | "indentInside" | "indentOutside" | "printFirst" | "andOr" | "andAsOr" | "orAsAnd" | "add" | "inner";
export function predictOptions(kind: PredictKind, a: number, b: number, q: number): { out: string; why: PredictWhy | null }[] {
  const right = predictSnippet(kind, a, b, q).out;
  switch (kind) {
    case "loop":
      return [{ out: right, why: null }, { out: String((a + 1) * b), why: "range" }, { out: String(b), why: "once" }];
    case "eq":
      return q === 0
        ? [{ out: right, why: null }, { out: String(b), why: "eqAssigns" }, { out: a === b ? "True" : "False", why: "printsCompare" }]
        : // q 1 always compares different numbers (False): "True" means lives was taken to become b first
          [{ out: right, why: null }, { out: right === "True" ? "False" : "True", why: "eqAssigns" }, { out: String(a), why: "valueNotBool" }];
    case "indent": {
      const lines = Array.from({ length: a }, (_, i) => String((i + 1) * b)).join("\n");
      const before = Array.from({ length: a }, (_, i) => String(i * b)).join("\n");
      return q === 0
        ? [{ out: right, why: null }, { out: String(a * b), why: "indentInside" }, { out: before, why: "printFirst" }]
        : [{ out: right, why: null }, { out: lines, why: "indentOutside" }, { out: String((a + 1) * b), why: "range" }];
    }
    case "bool": {
      const [l, r] = boolSides(q, a, b);
      const and = l && r, or = l || r;
      const t = (x: boolean) => (x ? "True" : "False");
      // and is False and or is True (exactly one side is true); the third option is "both True" or "both False"
      const third = (a + b) % 2 === 0 ? { out: `${t(true)}\n${t(true)}`, why: "andAsOr" as const } : { out: `${t(false)}\n${t(false)}`, why: "orAsAnd" as const };
      return [{ out: right, why: null }, { out: `${t(or)}\n${t(and)}`, why: "andOr" }, third];
    }
    case "nested":
      return [{ out: right, why: null }, { out: String(a + b), why: "add" }, { out: String(b), why: "inner" }];
  }
}

/** Parsons programs: the block script, the Python lines (4-space indents) and its output. */
export type ProgramId = "loop" | "if" | "ifelse" | "nested";
export interface Program { blocks: string[]; lines: string[]; out: string }
export function program(id: ProgramId, x: number, y: number): Program {
  switch (id) {
    case "loop":
      return { blocks: ["set total to 0", `repeat ${x} times`, `change total by ${y}`, "say total"], lines: ["total = 0", `for i in range(${x}):`, `    total = total + ${y}`, "print(total)"], out: String(x * y) };
    case "if":
      return { blocks: [`set score to ${x}`, `if score = ${y} then`, 'say "You win"'], lines: [`score = ${x}`, `if score == ${y}:`, '    print("You win")'], out: x === y ? "You win" : "" };
    case "ifelse":
      return {
        blocks: [`set lives to ${x}`, "if lives = 0 then", 'say "Game over"', "else", 'say "Keep going"'],
        lines: [`lives = ${x}`, "if lives == 0:", '    print("Game over")', "else:", '    print("Keep going")'],
        out: x === 0 ? "Game over" : "Keep going",
      };
    case "nested":
      return {
        blocks: [`repeat ${x} times`, `repeat ${y} times`, 'write "#" (same line)', "start a new line"],
        lines: [`for row in range(${x}):`, `    for col in range(${y}):`, '        print("#", end="")', "    print()"],
        out: Array.from({ length: x }, () => "#".repeat(y)).join("\n"),
      };
  }
}
/** The distractor line: which correct line it imitates, its text, and the misconception it carries. */
export type DistractorKind = "range" | "colon" | "eq" | "indent";
export function distractor(id: ProgramId, kind: DistractorKind, x: number, y: number): { at: number; text: string } {
  const pr = program(id, x, y);
  if (id === "loop") {
    if (kind === "range") return { at: 1, text: `for i in range(${x + 1}):` };
    if (kind === "colon") return { at: 1, text: `for i in range(${x})` };
    return { at: 2, text: pr.lines[2]!.trimStart() };
  }
  if (id === "if") {
    if (kind === "eq") return { at: 1, text: `if score = ${y}:` };
    if (kind === "colon") return { at: 1, text: `if score == ${y}` };
    return { at: 2, text: pr.lines[2]!.trimStart() };
  }
  if (id === "ifelse") {
    if (kind === "eq") return { at: 1, text: "if lives = 0:" };
    return { at: 3, text: "    else:" };
  }
  // nested: the end-of-row print() pulled out of the outer loop (valid Python, wrong picture), or the "#" print under-indented
  if (kind === "indent") return { at: 3, text: "print()" };
  return { at: 2, text: '    print("#", end="")' };
}
/** Distractor kinds per program: `basic` before indentation is an idea of its own (level 6), `indent` after. */
export const DISTRACTORS: Record<ProgramId, { basic: readonly DistractorKind[]; indent: readonly DistractorKind[] }> = {
  loop: { basic: ["range", "colon"], indent: ["indent"] },
  if: { basic: ["eq", "colon"], indent: ["indent"] },
  ifelse: { basic: ["eq"], indent: ["eq", "indent"] },
  nested: { basic: ["colon"], indent: ["indent", "colon"] },
};
/** The nested program's "colon"-slot distractor is really an indentation slip; name it by what it teaches. */
export const distractorWhy = (id: ProgramId, kind: DistractorKind): DistractorKind => (id === "nested" ? "indent" : kind);
export const indentOf = (line: string) => Math.floor((line.length - line.trimStart().length) / 4);
/** For each block of a program: the block it sits inside (the nearest block above with a smaller indent), or -1. */
export function parentsOf(pr: Pick<Program, "lines">): number[] {
  return pr.lines.map((l, i) => {
    const d = indentOf(l);
    for (let j = i - 1; j >= 0; j--) if (indentOf(pr.lines[j]!) < d) return j;
    return -1;
  });
}
/** A block as a screen reader hears it, with its nesting ("inside repeat 3 times: change total by 2"). */
export const blockSpeech = (pr: Program, i: number) => {
  const par = parentsOf(pr)[i]!;
  return par < 0 ? pr.blocks[i]! : `inside ${pr.blocks[par]!.replace(/ then$/, "")}: ${pr.blocks[i]!}`;
};

// ------------------------------------------------------------------------------------------------ Prize Sorter
/**
 * Fictional arcade prizes with two features: size (1–6) and points (spikes, 0–6). A person labels them: 4 or more
 * points → the Spiky shelf, 2 or fewer → the Round shelf (3 is never used, so labels are unambiguous). The sorter is
 * 1-nearest-neighbour: it copies the shelf of the closest example (straight-line distance on the chart).
 */
export type Shelf = "spiky" | "round";
export interface Prize { x: number; y: number }
export const SHELF_TEXT: Record<Shelf, string> = { spiky: "Spiky shelf", round: "Round shelf" };
export const SHELF_RULE: Record<Shelf, string> = { spiky: "4 or more points", round: "2 or fewer points" };
export const trueShelf = (q: Prize): Shelf => (q.y >= 4 ? "spiky" : "round");
export const d2 = (a: Prize, b: Prize) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/** The sorter: index of the nearest example (ties → the earlier example) and its shelf. */
export function nearest(examples: readonly Prize[], q: Prize): { i: number; shelf: Shelf } {
  let best = 0;
  examples.forEach((e, i) => {
    if (d2(e, q) < d2(examples[best]!, q)) best = i;
  });
  return { i: best, shelf: trueShelf(examples[best]!) };
}
/** True when the nearest example of the other shelf is clearly further (distance ratio ≥ 1.3), so the chart reads clearly. */
export function clearWinner(examples: readonly Prize[], q: Prize): boolean {
  const n = nearest(examples, q);
  const other = examples.filter((e) => trueShelf(e) !== n.shelf);
  if (!other.length) return true;
  const dOther = Math.min(...other.map((e) => d2(e, q)));
  return dOther >= 1.69 * d2(examples[n.i]!, q) && d2(examples[n.i]!, q) > 0;
}
/** Prizes as params: x and y packed into one number (x × 10 + y). */
export const pack = (q: Prize) => q.x * 10 + q.y;
export const unpack = (n: number): Prize => ({ x: Math.floor(n / 10), y: n % 10 });
export const LETTERS = "ABCDEFGH";
export const prizeText = (q: Prize) => `size ${q.x}, ${q.y} ${q.y === 1 ? "point" : "points"}`;
/**
 * The chart as drawn: one feature unit is U px across AND up (square cells), so "closest on the chart" by eye is the
 * same straight-line distance the sorter uses (unit-tested in drawn pixels).
 */
export const CHART = { X0: 40, Y0: 214, U: 29 } as const;
export const chartXY = (q: Prize) => ({ x: CHART.X0 + q.x * CHART.U, y: CHART.Y0 - q.y * CHART.U });

/** "Sorted by size": big (≥ 4) → spiky. The pattern a lopsided set of examples teaches. */
export const sizeShelf = (q: Prize): Shelf => (q.x >= 4 ? "spiky" : "round");
