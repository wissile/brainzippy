import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { FIX_OPTIONS, IDEAS, NONE_TEXT, PROGRAMS, DKINDS, countBlocks } from "./generator";
import {
  ALT_SCRIPT, BUGS, BUG_SCRIPT, CASES, COUNT_KINDS, type CountKind, FIX_TEXT, LETTERS, OPS, type Op, PREDICT_KINDS, REWRITE_TEXT, SCRIPT_IDS, type ScriptId, TEST_SHORT,
  altsOf, boolSides, BOOL_CHECKS, bugsOf, buildScript, caseText, caseVals, cmp, countMistakes, distractor, distractorWhy, doorWhy, evalOp, evsOf, exprText, gameOf,
  gridId, modeOf, nearest, opOfOpen, p, passes, predictOptions, prizeText, runTrace, sizeShelf, starAfter, traceMistakes, trueShelf, unpack, type Prize, type Script,
} from "./logic";

/**
 * Helper (Hoot, who checks the workshop's tests and the sorter's mistakes), praise and worked models — pure,
 * unit-tested. Round-start lines explain the METHOD of the item's inner game (and each new idea the first time it
 * appears in a round, via `explainKey`). First-miss lines are diagnosed from the wrong answer (`diagnose`): each names
 * the likely misconception and points at the method without giving the answer. The second miss shows
 * `modelSteps(ex)` on the board, one line per runner step.
 */
type Ex = Pick<Exercise, "params" | "answer">;

// ------------------------------------------------------------------------------------------------ item readers
export const countKindOf = (ex: Pick<Exercise, "params">): CountKind => COUNT_KINDS[p(ex, "kind")] ?? "rc";
export const opOf = (ex: Pick<Exercise, "params">): Op => OPS[p(ex, "op")] ?? "and";
export const predictKindOf = (ex: Pick<Exercise, "params">) => PREDICT_KINDS[p(ex, "kind")] ?? "loop";
export const programOf = (ex: Pick<Exercise, "params">) => PROGRAMS[p(ex, "prog")] ?? "loop";
export const dkindOf = (ex: Pick<Exercise, "params">) => DKINDS[p(ex, "dk")] ?? "range";
export const examplesOf = (ex: Pick<Exercise, "params">): Prize[] => Array.from({ length: 6 }, (_, i) => unpack(p(ex, `e${i}`)));
export const testsOf = (ex: Pick<Exercise, "params">): Prize[] => Array.from({ length: 4 }, (_, i) => unpack(p(ex, `t${i}`)));
export const labelsOf = (ex: Pick<Exercise, "params">): Prize[] => Array.from({ length: p(ex, "n", 4) }, (_, i) => unpack(p(ex, `q${i}`)));
export function scriptOf(ex: Pick<Exercise, "params">): Script {
  if (modeOf(ex) === "playtest") return buildScript([BUGS[p(ex, "bug")] ?? "setScore"], altsOf(p(ex, "alts")));
  return buildScript(bugsOf(p(ex, "bugs")), altsOf(p(ex, "alts")));
}
export const testsShown = (ex: Pick<Exercise, "params">): ScriptId[] => (p(ex, "n") === 5 ? [...SCRIPT_IDS] : ["star", "rock", "win", "lose"]);
const optText = (ex: Ex, id: unknown) => (ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id === id)?.text : undefined);

// ------------------------------------------------------------------------------------------------ ideas and explanations
/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Pick<Exercise, "params">): string[] {
  const mode = modeOf(ex);
  switch (mode) {
    case "trace": return p(ex, "reset") ? ["trace", "reset"] : ["trace"];
    case "rules": return p(ex, "n") === 5 ? ["rules", "moreBugs"] : ["rules"];
    case "playtest": return p(ex, "n") === 5 ? ["playtest", "moreBugs"] : ["playtest"];
    case "count": return countKindOf(ex) === "rc" ? ["count"] : ["count", countKindOf(ex)];
    case "cases": {
      const op = opOf(ex);
      return op === "and" ? ["cases"] : op === "or" ? ["cases", "or"] : ["cases", "not"];
    }
    case "parsons": return p(ex, "set") === 0 ? ["parsons"] : p(ex, "set") === 1 ? ["parsons", "indent"] : ["parsons", "pyBlocks"];
    case "predict": {
      const k = predictKindOf(ex);
      return k === "loop" ? ["predict"] : ["predict", { eq: "eq", indent: "indent", bool: "pyBool", nested: "pyBlocks" }[k]];
    }
    case "label": return p(ex, "n") === 6 ? ["label", "label6"] : ["label"];
    case "nearest": return p(ex, "bias") ? ["nearest", "bias"] : ["nearest"];
    case "test": return ["test", "bias"];
    case "fix": return [p(ex, "q") ? "fix" : "why"];
    default: return [mode];
  }
}
/**
 * GameRunner `helper.explainKey`: Hoot explains each inner game the first time it appears in a round, and each idea
 * that is new at the item's level the first time that idea appears (so nothing new ever arrives unexplained).
 */
export function explainKey(ex: Pick<Exercise, "params">): string {
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}

/** Explanation line id for the item (the method of its inner game, or of its variant). */
export function explainFor(ex: Pick<Exercise, "params">): string {
  const mode = modeOf(ex);
  switch (mode) {
    case "trace": return p(ex, "reset") ? "aw.help.traceReset" : "aw.help.trace";
    case "rules": return p(ex, "n") === 5 ? "aw.help.rulesMore" : "aw.help.rules";
    case "count": return { rc: "aw.help.count", torch: "aw.help.countTorch", triple: "aw.help.countTriple" }[countKindOf(ex)];
    case "cases": return { and: "aw.help.cases", or: "aw.help.casesOr", andNot: "aw.help.casesNot", orNot: "aw.help.casesNot" }[opOf(ex)];
    case "parsons": return p(ex, "set") === 0 ? "aw.help.parsons" : p(ex, "set") === 1 ? "aw.help.parsonsIndent" : "aw.help.parsonsAdv";
    case "predict": return { loop: "aw.help.predictRange", eq: "aw.help.predictEq", indent: "aw.help.predictIndent", bool: "aw.help.predictBool", nested: "aw.help.predictNested" }[predictKindOf(ex)];
    case "nearest": return p(ex, "bias") ? "aw.help.nearestBias" : "aw.help.nearest";
    case "test": return "aw.help.testBias";
    case "fix": return p(ex, "q") ? "aw.help.fix" : "aw.help.why";
    default: return `aw.help.${mode}`;
  }
}

// ------------------------------------------------------------------------------------------------ diagnosis
/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const n = typeof value === "number" ? value : NaN;
  const findWhy = (xs: { value: number; why: string }[]) => xs.find((x) => x.value === n)?.why ?? null;
  const tag = (fam: string, w: string | null) => (w ? `${fam}.${w}` : null);
  switch (mode) {
    case "trace": return tag("trace", findWhy(traceMistakes(evsOf(p(ex, "ev"), p(ex, "n")), p(ex, "a"), p(ex, "b"), !!p(ex, "reset"))));
    case "count": return tag("count", findWhy(countMistakes(countKindOf(ex), p(ex, "r"), p(ex, "c"), p(ex, "d"))));
    case "rules": {
      if (!Array.isArray(value)) return null;
      const s = scriptOf(ex);
      const ticked = value as string[];
      const badTick = testsShown(ex).find((t) => ticked.includes(t) && !passes(s, t));
      if (badTick) return `rules.${bugsOf(p(ex, "bugs")).find((b) => BUG_SCRIPT[b] === badTick) ?? "missed"}`;
      const missed = testsShown(ex).find((t) => !ticked.includes(t) && passes(s, t));
      if (!missed) return null;
      return altsOf(p(ex, "alts")).some((a) => ALT_SCRIPT[a] === missed) ? "rules.alt" : "rules.missed";
    }
    case "grid": {
      if (typeof value !== "string") return null;
      if (value === gridId(p(ex, "c"), p(ex, "r"))) return "grid.swap";
      return value.startsWith("g-line") ? "grid.add" : null;
    }
    case "cases": {
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const v = value as Record<string, string>;
      const open = CASES.filter((c) => v[`c-${c}`] === "open");
      return `cases.${doorWhy(opOf(ex), opOfOpen(open), open)}`;
    }
    case "cond": {
      if (typeof value !== "string") return null;
      const chosen = OPS.find((o) => o.toLowerCase() === value) ?? null;
      return chosen && chosen !== opOf(ex) ? `cond.${doorWhy(opOf(ex), chosen)}` : null;
    }
    case "parsons": {
      if (!Array.isArray(value)) return null;
      return (value as string[]).includes("dx") ? `py.${distractorWhy(programOf(ex), dkindOf(ex))}` : "py.order";
    }
    case "predict": {
      const text = optText(ex, value);
      const o = predictOptions(predictKindOf(ex), p(ex, "a"), p(ex, "b"), p(ex, "q")).find((x) => x.out === text);
      return o?.why ? `pred.${o.why === "range" ? "rangeN" : o.why}` : null;
    }
    case "label": {
      if (!value || typeof value !== "object" || Array.isArray(value)) return null;
      const v = value as Record<string, string>;
      const qs = labelsOf(ex);
      const bySize = qs.every((q, i) => v[`p${LETTERS[i]!.toLowerCase()}`] === sizeShelf(q));
      return bySize ? "label.bySize" : "label.count";
    }
    case "nearest": {
      if (value === "none") return "near.unseen";
      if (value !== "spiky" && value !== "round") return null;
      const q = unpack(p(ex, "q"));
      return value === trueShelf(q) ? "near.knows" : "near.straight";
    }
    case "test": {
      if (!Array.isArray(value)) return null;
      const ex6 = examplesOf(ex);
      const ts = testsOf(ex);
      const ticked = value as string[];
      if (ts.some((t, i) => ticked.includes(`t${i + 1}`) && nearest(ex6, t).shelf === trueShelf(t))) return "test.right";
      return ts.some((t, i) => !ticked.includes(`t${i + 1}`) && nearest(ex6, t).shelf !== trueShelf(t)) ? "test.wrongToo" : null;
    }
    case "fix": return typeof value === "string" && ["always", "thinks", "more", "keep"].includes(value) ? `fix.${value}` : null;
    case "playtest": {
      const text = optText(ex, value);
      const bug = BUGS[p(ex, "bug")] ?? "setScore";
      return text === REWRITE_TEXT ? "pt.rewrite" : text === FIX_TEXT[bug].wrong ? "pt.wrong" : null;
    }
  }
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `aw.hint.${d}` : explainFor(st.exercise);
}

/** Praise the process the item needed (never speed or ability); after the worked model, praise following it. */
export function praiseFor(ex: Pick<Exercise, "params">, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["aw.praise.model"];
  switch (modeOf(ex)) {
    case "trace": return ["aw.praise.trace"];
    case "rules": return ["aw.praise.rules"];
    case "count": case "grid": return ["aw.praise.loops"];
    case "cases": case "cond": return ["aw.praise.doors"];
    case "parsons": return ["aw.praise.parsons"];
    case "predict": return ["aw.praise.predict"];
    case "label": return ["aw.praise.label"];
    case "nearest": case "test": return ["aw.praise.nearest"];
    case "fix": return ["aw.praise.fix"];
    case "playtest": return ["aw.praise.playtest"];
  }
}

// ------------------------------------------------------------------------------------------------ method card and worked model
/** The method card shown on the board after a first miss (and kept while the model shows). */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "trace": return p(ex, "reset") ? "Start at 0. Run each event's block in order. \"Set score to 0\" wipes the score; it doesn't subtract." : "Start at 0. Run each event's block in order, one event at a time.";
    case "rules": return "Each playtest checks one script. Put the test's numbers into that script and see what it does.";
    case "count": return { rc: "Nested loops multiply: the inner block runs outer × inner times.", torch: "A block inside only the outer loop runs once per outer pass.", triple: "Three nested loops: multiply all three counts." }[countKindOf(ex)];
    case "grid": return "The inner loop builds one row. The outer loop repeats that row.";
    case "cases": case "cond": return "and: both sides True. or: at least one side True. not flips True and False.";
    case "parsons": return "One line per block, top to bottom. A line inside a loop or if is indented 4 spaces, under a line ending in a colon.";
    case "predict": return {
      loop: "range(n) runs n times: i = 0, 1, … n − 1.",
      eq: "= stores a value. == compares and gives True or False; it changes nothing.",
      indent: "Indented lines run inside the loop, every pass. Unindented lines run once, after it.",
      bool: "and is True only if both sides are True. or is True if at least one side is.",
      nested: "The inner loop runs all the way through for every pass of the outer loop.",
    }[predictKindOf(ex)];
    case "label": return "Count the points: 4 or more is Spiky, 2 or fewer is Round. Size doesn't decide.";
    case "nearest": return "The sorter finds the example nearest in a straight line on the chart and copies its shelf. It doesn't know the rule.";
    case "test": return "For each test prize: find the example nearest in a straight line, take its shelf, compare it with the person's label.";
    case "fix": return "A sorter can only learn patterns that are in its examples. Lopsided examples teach the wrong pattern.";
    case "playtest": return "Find the failing test, find the script it checks, and change one block there.";
  }
}

const signed = (x: number) => (x < 0 ? `−${-x}` : `+${x}`);
const tf = (b: boolean) => (b ? "True" : "False");

/** Worked model (second miss): one line per runner step (2–5 lines). */
export function modelSteps(ex: Ex): string[] {
  switch (modeOf(ex)) {
    case "trace": {
      const evs = evsOf(p(ex, "ev"), p(ex, "n"));
      const a = p(ex, "a"), b = p(ex, "b"), reset = !!p(ex, "reset");
      const run = runTrace(evs, a, b, reset);
      const chain = evs.map((e, i) => `${e} ${e === "star" ? signed(a) : reset ? "set 0" : signed(-b)} → ${run[i]}`).join(", ");
      return ["Start: score 0.", `${chain}.`, `Score at the end: ${run.at(-1)}.`];
    }
    case "rules": {
      const s = scriptOf(ex);
      return testsShown(ex).map((t) => `${TEST_SHORT[t]}: ${testWhy(s, t)} → ${passes(s, t) ? "pass" : "fails"}.`);
    }
    case "count": {
      const r = p(ex, "r"), c = p(ex, "c"), d = p(ex, "d");
      const k = countKindOf(ex);
      if (k === "triple") return [`Innermost loop: ${d} tiles in each row.`, `${c} rows per floor: ${c} × ${d} = ${c * d}.`, `${r} floors: ${r} × ${c * d} = ${r * c * d} tiles.`];
      const steps = [`Inner loop: ${c} tiles in each row.`, `Outer loop: ${r} rows, so ${r} × ${c} = ${r * c} tiles.`];
      return k === "torch" ? [...steps, `The torch is in the outer loop only: ${r} torches. ${r * c} + ${r} = ${r * c + r}.`] : steps;
    }
    case "grid": return [`Inner loop: ${p(ex, "c")} tiles in a row.`, `Outer loop: that row ${p(ex, "r")} times, so ${p(ex, "r")} rows of ${p(ex, "c")}.`];
    case "cases": {
      const op = opOf(ex), inp = p(ex, "inp");
      return CASES.map((c) => {
        const [a, b] = caseVals(c);
        return `${caseText(c, inp)}: ${opPhrase(op, a, b)} → ${evalOp(op, a, b) ? "open" : "shut"}.`;
      });
    }
    case "cond": {
      const op = opOf(ex), inp = p(ex, "inp");
      const open = CASES.filter((c) => evalOp(op, ...caseVals(c))).map((c) => caseText(c, inp));
      return [`Open rows: ${open.join("; ")}.`, `${exprText(op, inp)} is True in exactly those rows.`];
    }
    case "parsons": {
      const prog = programOf(ex);
      const why = distractorWhy(prog, dkindOf(ex));
      const d = distractor(prog, dkindOf(ex), p(ex, "x"), p(ex, "y"));
      const note = {
        range: `"${d.text}" runs one pass too many: range(n) already runs n times.`,
        colon: `"${d.text.trim()}" has no colon at the end: Python stops with a SyntaxError.`,
        eq: `"${d.text}" stores instead of comparing: an if needs ==.`,
        indent: `"${d.text.trim()}" at that indent ${prog === "nested" && dkindOf(ex) === "indent" ? "would run only once, after both loops" : "isn't where the block needs it: Python reads the indent"}.`,
      }[why];
      return ["Each block becomes one Python line, in the same order.", "Lines inside a loop, if or else are indented 4 spaces.", note];
    }
    case "predict": return predictSteps(ex);
    case "label": {
      const qs = labelsOf(ex);
      const on = (s: string) => qs.flatMap((q, i) => (trueShelf(q) === s ? [LETTERS[i]] : [])).join(", ");
      return [`Spiky (4 or more points): ${on("spiky")}.`, `Round (2 or fewer points): ${on("round")}.`, "The size of a prize never decides its shelf."];
    }
    case "nearest": {
      const ex6 = examplesOf(ex), q = unpack(p(ex, "q"));
      const nn = nearest(ex6, q);
      const steps = [`Closest example to the new prize: ${LETTERS[nn.i]} (${prizeText(ex6[nn.i]!)}), on the ${nn.shelf} shelf.`, `The sorter copies that shelf: ${nn.shelf}.`];
      return nn.shelf !== trueShelf(q) ? [...steps, `A person would say ${trueShelf(q)}: the sorter is wrong here. It copies examples; it doesn't know the rule.`] : steps;
    }
    case "test": {
      const ex6 = examplesOf(ex);
      return testsOf(ex).map((t, i) => {
        const nn = nearest(ex6, t);
        return `T${i + 1}: closest ${LETTERS[nn.i]} → ${nn.shelf}; person says ${trueShelf(t)}: ${nn.shelf === trueShelf(t) ? "right" : "wrong"}.`;
      });
    }
    case "fix":
      return p(ex, "q")
        ? ["Size splits these examples as well as points do, so a small spiky prize sits closest to a round example.", "More of the same examples keep the same gap.", "Examples that fill it (small spiky, big round) fix it. Then test again."]
        : ["Spiky examples: all big. Round examples: all small.", "So size splits them as well as points do.", "A small spiky prize sits closest to a round example, and a big round prize closest to a spiky one."];
    case "playtest": {
      const bug = BUGS[p(ex, "bug")] ?? "setScore";
      return [`Failing: the ${TEST_SHORT[BUG_SCRIPT[bug]].toLowerCase()}.`, `It checks the ${BUG_SCRIPT[bug] === "lose" ? "game-over" : BUG_SCRIPT[bug]} script only.`, `Smallest fix: ${FIX_TEXT[bug].fix.charAt(0).toLowerCase()}${FIX_TEXT[bug].fix.slice(1)}.`];
    }
  }
}

function testWhy(s: Script, t: ScriptId): string {
  switch (t) {
    case "start": return `score ${s.startScore}, lives ${s.startLives}`;
    case "star": return `score 3 → ${starAfter(s, 3)}`;
    case "rock": return `lives 3 → ${3 + s.rockAmt}`;
    case "win": return `score ${s.winOp} ${s.winAt} is ${tf(cmp(s.winOp, 5, s.winAt))} at 5, ${tf(cmp(s.winOp, 4, s.winAt))} at 4`;
    case "lose": return `lives ${s.loseOp} ${s.loseAt} is ${tf(cmp(s.loseOp, 0, s.loseAt))} at 0, ${tf(cmp(s.loseOp, 1, s.loseAt))} at 1`;
  }
}
function opPhrase(op: Op, a: boolean, b: boolean): string {
  return op === "and" ? `${tf(a)} and ${tf(b)}` : op === "or" ? `${tf(a)} or ${tf(b)}` : op === "andNot" ? `${tf(a)} and not ${tf(b)}` : `${tf(a)} or not ${tf(b)}`;
}
function predictSteps(ex: Ex): string[] {
  const a = p(ex, "a"), b = p(ex, "b"), q = p(ex, "q");
  switch (predictKindOf(ex)) {
    case "loop": return [`range(${a}) gives i = 0 to ${a - 1}: ${a} passes.`, `total: ${Array.from({ length: a }, (_, i) => (i + 1) * b).join(", ")}.`, `print runs once, after the loop: ${a * b}.`];
    case "eq": return q === 0
      ? [`lives = ${a} stores ${a}.`, `lives == ${b} only compares (False). lives is still ${a}.`, `print(lives) shows ${a}.`]
      : [`lives = ${a} stores ${a}.`, `Is ${a} equal to ${b}? No.`, "print shows the comparison's result: False."];
    case "indent": return q === 0
      ? [`The loop runs ${a} times; total grows by ${b} each pass.`, `print(total) is indented, so it runs every pass: ${Array.from({ length: a }, (_, i) => (i + 1) * b).join(", ")}, one per line.`]
      : [`The loop runs ${a} times; total grows by ${b} each pass.`, `print(total) isn't indented, so it runs once, after the loop: ${a * b}.`];
    case "bool": {
      const c = BOOL_CHECKS[q] ?? BOOL_CHECKS[0]!;
      const [l, r] = boolSides(q, a, b);
      return [`${c.left} is ${tf(l)}. ${c.right} is ${tf(r)}.`, `and needs both: ${tf(l && r)}. or needs one: ${tf(l || r)}.`];
    }
    case "nested": return [`Inner loop: ${b} passes for every row.`, `Outer loop: ${a} rows, so ${a} × ${b} = ${a * b}.`];
  }
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "trace.ignoredRock", "trace.countStars", "trace.rockAdds", "trace.countEvents", "trace.resetEnd",
  ...BUGS.map((b) => `rules.${b}`), "rules.alt", "rules.missed",
  "count.add", "count.inner", "count.outer", "count.torchOutside", "count.torchOnce", "count.torchInner", "count.addTriple", "count.twoOfThree",
  "grid.swap", "grid.add",
  "cases.andAsOr", "cases.orAsAnd", "cases.notIgnored", "cases.notMoved", "cases.allSame", "cases.rows",
  "cond.andAsOr", "cond.orAsAnd", "cond.notIgnored", "cond.notMoved",
  "py.range", "py.colon", "py.eq", "py.indent", "py.order",
  "pred.rangeN", "pred.once", "pred.eqAssigns", "pred.printsCompare", "pred.valueNotBool", "pred.indentInside", "pred.indentOutside", "pred.printFirst", "pred.andOr", "pred.andAsOr", "pred.orAsAnd", "pred.add", "pred.inner",
  "label.bySize", "label.count",
  "near.unseen", "near.knows", "near.straight",
  "test.right", "test.wrongToo",
  "fix.always", "fix.thinks", "fix.more", "fix.keep",
  "pt.wrong", "pt.rewrite",
];

/** Labels the fix options carry (unit tests and the board). */
export const fixOptions = FIX_OPTIONS;
export const noneText = NONE_TEXT;
export const blocksOf = countBlocks;
