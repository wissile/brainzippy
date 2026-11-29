import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  BUILDS, type Form, counterSpecOf, evOf, formOf, givenDance, gridOf, paletteOf, ruleOf, scriptsOf, solutionDance, testsOf, fruitOf,
} from "./generator";
import {
  type Ev, asList, asString, diagnoseCounter, diagnoseDance, diagnoseLantern, diagnoseListen, diagnoseRoute, diagnoseRules, diagnoseWire, readDance, readRule, readWire,
} from "./logic";

/**
 * What Fenn (the helper, a debugging fox with a magnifier) and Toggle say, chosen per form, plus the diagnosis of
 * typical wrong answers. Pure: no React, no audio. Unit-tested line by line (tests/unit/firefly-festival.test.ts).
 *  - explainKey: Fenn explains each form the first time it appears in a round (GameRunner helper.explainKey)
 *  - explainFor: the METHOD for the item's inner game (never the answer)
 *  - diagnose / hintFor: the first-miss line, chosen from the wrong answer (named misconceptions in ./logic)
 *  - praiseFor: process praise for what the child actually did
 *  - modelTapFor / alongStepsFor: the worked model's last line and its steps on the board
 */
type Ex = Pick<Exercise, "params" | "answer">;

const isElifRules = (ex: Pick<Exercise, "params">) => formOf(ex) === "rules" && (ex.params?.elif ?? 0) === 1;
/**
 * A sorter or Bug Patrol item that uses "… g or more" (in its rule, buggy rule or condition palette). Its form's
 * explanation then also explains the edge (exactly 100 g counts as "100 g or more", not as "more than 100 g").
 */
export function usesOrMore(ex: Pick<Exercise, "params">): boolean {
  const f = formOf(ex);
  const ge = (c: { k: string; op?: string }) => c.k === "wt" && c.op === "ge";
  const conds = (r: ReturnType<typeof ruleOf>) => [r.c1, ...(r.c2 ? [r.c2] : [])];
  if (f === "route" || f === "elif") return conds(ruleOf(ex)).some(ge);
  if (f === "rules") return [...conds(ruleOf(ex)), ...paletteOf(ex)].some(ge);
  if (f === "ptest" || f === "pfix") return [...conds(ruleOf(ex, "g")), ...conds(ruleOf(ex, "x"))].some(ge);
  return false;
}
/**
 * GameRunner `helper.explainKey`, always by FORM: Fenn explains each form the first time it appears in a round with
 * that form's own line (else-if rules are their own idea). The "or more" edge is a variant of the form's key, so the
 * first item of a form that uses the edge gets the form's line WITH the edge in it, and never loses the form's line.
 */
export const explainKey = (ex: Pick<Exercise, "params">): string => `${isElifRules(ex) ? "rules-elif" : formOf(ex)}${usesOrMore(ex) ? ":or-more" : ""}`;
const EDGE_LINES: readonly Form[] = ["route", "elif", "rules", "ptest", "pfix"];
export function explainFor(ex: Pick<Exercise, "params">): string {
  const base = isElifRules(ex) ? "ff.help.rules.elif" : `ff.help.${formOf(ex)}`;
  return usesOrMore(ex) && EDGE_LINES.includes(formOf(ex)) ? `${base}.ormore` : base;
}

/** The misconception a wrong answer shows (hint key suffix). Always returns a key that has a line for the form. */
export function diagnose(ex: Ex, value: AnswerValue | null): string {
  const f = formOf(ex);
  switch (f) {
    case "count":
    case "build":
    case "fix": {
      const k = ex.params?.k ?? 2;
      const miss = diagnoseDance(solutionDance(ex), readDance(value, k), givenDance(ex) ?? undefined);
      if (f === "count") return miss === "extra" || miss === "short" || miss === "beats" ? miss : "count";
      if (f === "build") return miss === "fixcount" || miss === "fixbody" ? "both" : miss;
      return miss;
    }
    case "predict":
    case "show": {
      const opts = ex.answer.kind === "choice" ? ex.answer.options : [];
      const i = opts.findIndex((o) => o.id === asString(value));
      const kind = ex.params?.[`w${i}`] ?? -1;
      if (f === "predict") return kind === 2 ? "first" : "extra";
      return kind === 3 ? "short" : kind === 2 ? "order" : "extra";
    }
    case "listen":
      return diagnoseListen(scriptsOf(ex), evOf(ex.params?.ev), asList(value));
    case "order": {
      const opts = ex.answer.kind === "choice" ? ex.answer.options : [];
      const i = opts.findIndex((o) => o.id === asString(value));
      return (ex.params?.[`w${i}`] ?? 1) === 2 ? "all" : "screen";
    }
    case "wire": {
      const events: Ev[] = Array.from({ length: ex.params?.ne ?? 0 }, (_, i) => evOf(ex.params?.[`e${i}`]));
      const sol = scriptsOf(ex);
      return diagnoseWire(sol, events, readWire(value, sol.map((s) => s.fly)));
    }
    case "route":
    case "elif": {
      const miss = diagnoseRoute(ruleOf(ex), fruitOf(ex), asString(value));
      if (f === "route") return miss === "lastmatch" || miss === "elif" ? "other" : miss;
      return miss === "both" ? "other" : miss;
    }
    case "rules": {
      const child = readRule(value);
      if (!child) return "cond";
      const miss = diagnoseRules(ruleOf(ex), child);
      return !isElifRules(ex) && miss === "order" ? "cond" : miss;
    }
    case "ptest":
      return asString(value) === "none" ? "none" : "passing";
    case "pfix": {
      const opts = ex.answer.kind === "choice" ? ex.answer.options : [];
      const i = opts.findIndex((o) => o.id === asString(value));
      return (ex.params?.[`w${i}`] ?? 2) === 1 ? "breaks" : "still";
    }
    case "decode":
    case "rle": {
      const miss = diagnoseLantern(gridOf(ex), asList(value));
      if (f === "decode") return miss === "full" ? "cells" : miss;
      return miss === "amount" ? "cells" : miss;
    }
    case "encode": {
      const opts = ex.answer.kind === "choice" ? ex.answer.options : [];
      const i = opts.findIndex((o) => o.id === asString(value));
      return (["right", "noZero", "extraZero", "count", "swapped"] as const)[ex.params?.[`w${i}`] ?? 4] ?? "swapped";
    }
    case "tally":
    case "reset":
    case "formula": {
      const miss = diagnoseCounter(counterSpecOf(ex), typeof value === "number" ? value : NaN);
      const ok: Record<string, readonly string[]> = {
        tally: ["start", "step", "plus1", "minus1"],
        reset: ["noreset", "mixed", "atk"],
        formula: ["formula", "start"],
      };
      const key = ok[f]!.includes(miss) ? miss : "trace";
      // lanterns questions have their own lines (counting every opening as a lantern, or never adding one)
      return f === "reset" && counterSpecOf(ex).ask === "lanterns" && (key === "noreset" || key === "atk") ? `lanterns.${key}` : key;
    }
  }
}

/** Every first-miss hint key each form can produce (the unit tests check that each has a line). */
export const HINT_KEYS: Record<Form, readonly string[]> = {
  count: ["extra", "short", "beats", "count"],
  build: ["empty", "extra", "short", "beats", "count", "order", "body", "both"],
  fix: ["empty", "extra", "short", "beats", "count", "order", "body", "both", "fixcount", "fixbody"],
  predict: ["extra", "first"],
  show: ["extra", "short", "order"],
  listen: ["all", "top", "missed", "wrong"],
  order: ["screen", "all"],
  wire: ["start", "swap", "tapme", "nohat", "cue"],
  route: ["both", "iffalse", "elsetrue", "other"],
  elif: ["lastmatch", "elif", "iffalse", "elsetrue", "other"],
  rules: ["swap", "same", "order", "cond"],
  ptest: ["none", "passing"],
  pfix: ["breaks", "still"],
  decode: ["inverted", "mirrored", "amount", "cells"],
  rle: ["inverted", "mirrored", "full", "cells"],
  encode: ["noZero", "extraZero", "count", "swapped"],
  tally: ["start", "step", "plus1", "minus1", "trace"],
  reset: ["noreset", "mixed", "atk", "lanterns.noreset", "lanterns.atk", "trace"],
  formula: ["formula", "start", "trace"],
};

/**
 * Lines shared inside ONE inner game where the screen is the same (the dance's count misses in count / build / fix:
 * every dance editor has the count buttons). Everything else has its own line per form.
 */
const SHARED: Record<string, string> = {
  "build.extra": "ff.hint.count.extra", "build.short": "ff.hint.count.short", "build.beats": "ff.hint.count.beats", "build.count": "ff.hint.count.count",
  "fix.extra": "ff.hint.count.extra", "fix.short": "ff.hint.count.short", "fix.beats": "ff.hint.count.beats", "fix.count": "ff.hint.count.count",
  // the "None: it works" pick (the line was reworded to match the screen; new key so its clip is re-rendered)
  "ptest.none": "ff.hint.ptest.nobug",
  "fix.empty": "ff.hint.build.empty", "fix.order": "ff.hint.build.order", "fix.body": "ff.hint.build.body", "fix.both": "ff.hint.build.both",
};
export const hintLine = (form: Form, key: string): string => SHARED[`${form}.${key}`] ?? `ff.hint.${form}.${key}`;
export const hintFor = (s: Pick<ExerciseState, "exercise" | "lastAnswer">): string => hintLine(formOf(s.exercise), diagnose(s.exercise, s.lastAnswer));
export { BUILDS };

/** Process praise, only for what the child did; after a miss the praise is about using the hint and running it again. */
export function praiseFor(ex: Pick<Exercise, "params">, st?: Pick<ExerciseState, "attempts"> & Partial<Pick<ExerciseState, "hintStage">>): string[] {
  const f = formOf(ex);
  if (st && (st.hintStage ?? 0) >= 2) return ["ff.praise.model"];
  if (st && st.attempts > 1) return [BUILDS.includes(f) ? "ff.praise.again" : "ff.praise.checked"];
  switch (f) {
    case "count":
      return ["ff.praise.count"];
    case "build":
      return ["ff.praise.repeat"];
    case "predict":
    case "show":
      return ["ff.praise.trace"];
    case "fix":
      return ["ff.praise.fix"];
    case "listen":
    case "order":
      return ["ff.praise.hats"];
    case "wire":
      return ["ff.praise.wire"];
    case "route":
    case "elif":
      return [f === "elif" ? "ff.praise.elif" : "ff.praise.route"];
    case "rules":
      return ["ff.praise.rules"];
    case "ptest":
      return ["ff.praise.ptest"];
    case "pfix":
      return ["ff.praise.pfix"];
    case "decode":
    case "rle":
      return ["ff.praise.decode"];
    case "encode":
      return ["ff.praise.encode"];
    default:
      return ["ff.praise.counter"];
  }
}

/** The worked model's last line: what to press now (Run, Check, or the glowing answer). */
export function modelTapFor(ex: Pick<Exercise, "params">): string {
  const f = formOf(ex);
  if (BUILDS.includes(f)) return "ff.model.run";
  if (f === "listen" || f === "decode" || f === "rle" || f === "tally" || f === "reset" || f === "formula") return "ff.model.check";
  return "ff.model.pick";
}

/** Idle help per form (what to press; icon-only tools are named here). */
export function idleFor(ex: Pick<Exercise, "params">): string {
  const f = formOf(ex);
  if (f === "count") return "ff.idle.count";
  if (f === "build" || f === "fix") return "ff.idle.build";
  if (f === "wire") return "ff.idle.wire";
  if (f === "rules") return "ff.idle.rules";
  if (f === "listen") return "ff.idle.listen";
  if (f === "decode" || f === "rle") return "ff.idle.lantern";
  if (f === "tally" || f === "reset" || f === "formula") return "ff.idle.counter";
  return "ff.idle.pick";
}

/** Worked-model steps on the board: one per program part (count + body slots, hats, rule slots), lantern row or trace row. */
export function alongStepsFor(ex: Pick<Exercise, "params" | "answer">): number {
  const f = formOf(ex);
  if (f === "count") return 1;
  if (f === "build" || f === "fix") return (ex.params?.k ?? 2) + 1;
  if (f === "wire") return ex.params?.nf ?? 2;
  if (f === "rules") return (ex.params?.elif ?? 0) === 1 ? 5 : 3;
  if (f === "decode" || f === "rle") return ex.params?.size ?? 4;
  if (f === "tally" || f === "reset" || f === "formula") return Math.min(7, (ex.params?.opens ?? 3) + 1);
  return 2;
}
/** Rows of the counter's trace table revealed by worked-model step i (all of them at the last step). */
export const traceRowsShown = (opens: number, step: number, steps: number): number => (step < 0 ? opens + 1 : Math.min(opens + 1, Math.ceil(((step + 1) * (opens + 1)) / steps)));

/** The palette and tests, re-exported for boards. */
export { paletteOf, testsOf };
