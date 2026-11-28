import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { PUSHES, THINGS, WATERPROOF, boatOf, flagPushes, guessThing, hatOf, meltOf, modeOf, paradeForm, spotQ, sunQ, thingOf, type HatMat, type Push, type Thing } from "./generator";

/**
 * What Gloop (the helper) and Dabble say, per inner game, and the diagnosis of typical wrong answers. Pure: no React,
 * no audio. Every hint line belongs to one inner game and fits what is on the board at that moment (the test result
 * of the wrong pick stays visible, so hints talk about what the child can see).
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a strategy after the first miss, chosen from the wrong answer (named misconceptions below)
 *  - praiseFor:  process praise for what the child actually did
 */

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/**
 * Sink or Float. The thing the child got wrong decides the hint, and its size names the misconception:
 *  bigFloats   — a big thing that floats was called a sinker ("big things sink")
 *  smallSinks  — a small thing that sinks was called a floater ("small things float")
 *  made        — anything else: look at what it is made of
 */
export type FloatMiss = "bigFloats" | "smallSinks" | "made";
export function floatMiss(thing: Thing): FloatMiss {
  const t = THINGS[thing];
  if (t.floats && t.size === "big") return "bigFloats";
  if (!t.floats && t.size === "small") return "smallSinks";
  return "made";
}
/** Which thing a Sink or Float miss is about: the guessed thing, the wrong pick, or the first thing in the wrong tub. */
export function missedThing(ex: Exercise, value: AnswerValue | null): Thing {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "guess":
      return guessThing(ex);
    case "spot":
      return a.kind === "choice" ? thingOf(a.options.find((o) => o.id === value)?.art ?? a.options.find((o) => o.id !== a.correct)?.art) : "block";
    case "tubs": {
      if (a.kind !== "match") return "block";
      const got = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, string>) : {};
      const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
      return thingOf(wrong.art);
    }
    default:
      return "block";
  }
}

/**
 * The first-miss line about one thing. Each names the thing and what it is made of ("A metal spoon sinks"), never a
 * rule for every shape ("metal sinks": children know metal ships float). Big floaters and small sinkers name the
 * size misconception first.
 */
export const THING_HINT: Record<Thing, string> = {
  block: "sl.hint.thing.block",
  apple: "sl.hint.thing.apple",
  leaf: "sl.hint.thing.leaf",
  cork: "sl.hint.obj.cork",
  woodspoon: "sl.hint.obj.woodspoon",
  stick: "sl.hint.obj.stick",
  log: "sl.hint.obj.log",
  spoon: "sl.hint.obj.spoon",
  key: "sl.hint.obj.key",
  pebble: "sl.hint.obj.pebble",
  marble: "sl.hint.obj.marble",
  rock: "sl.hint.obj.rock",
};

/** Push the Boat, flag: the push was too soft (stopped before the flag) or too hard (went past it). */
export type FlagMiss = "soft" | "hard";
export const diagnoseFlag = (ex: Exercise, picked: Push): FlagMiss => {
  const pushes = flagPushes(ex);
  const right = ex.answer.kind === "choice" ? (ex.answer.correct as Push) : "soft";
  return PUSHES.indexOf(picked) < PUSHES.indexOf(right) && pushes.includes(picked) ? "soft" : "hard";
};

/**
 * Rain Hat Shop: the soaking material picked decides the hint (paper soaks, wool soaks, straw has gaps, shiny paper
 * is the "shiny means waterproof" trap). The tap-all form also looks at what is left to do after the miss (right picks
 * stay chosen, wrong ones are removed):
 *  ready-<mat> — every dry hat was already picked, plus a soaker: the soaker is out, so now press Ready
 *  soggyMore   — a soaker and some (not all) dry hats: one more dry hat to find
 *  <mat>       — only soakers picked: find a hat rain runs off
 *  more        — no soaker, but a dry hat missed
 */
type Soaker = Exclude<HatMat, "plastic" | "rubber">;
export type HatMiss = Soaker | `ready-${Soaker}` | "soggyMore" | "more";
export function diagnoseHat(ex: Exercise, value: AnswerValue | null): HatMiss {
  const a = ex.answer;
  if (a.kind === "choice") {
    const m = hatOf(a.options.find((o) => o.id === value)?.art);
    return WATERPROOF[m] ? "paper" : (m as HatMiss);
  }
  if (a.kind === "set") {
    const picked = Array.isArray(value) ? (value as string[]) : [];
    const wrong = a.options.find((o) => picked.includes(o.id) && !a.correct.includes(o.id));
    if (!wrong) return "more";
    const soaker = hatOf(wrong.art) as Soaker;
    const dryPicked = a.correct.filter((c) => picked.includes(c)).length;
    if (dryPicked === a.correct.length) return `ready-${soaker}`;
    return dryPicked > 0 ? "soggyMore" : soaker;
  }
  return "paper";
}

/**
 * Sunny Ice Pops, melt order:
 *  reverse — puddle first (the order is backwards)
 *  middle  — frozen first, then the puddle before the dripping one
 *  start   — something else first: find the frozen one first
 */
export type MeltMiss = "reverse" | "middle" | "start";
export function diagnoseMelt(ex: Exercise, submitted: readonly string[]): MeltMiss {
  const a = ex.answer;
  if (a.kind !== "sequence") return "start";
  const steps = submitted.map((id) => meltOf(a.pieces.find((p) => p.id === id)?.art));
  if (steps.join() === "puddle,drip,frozen") return "reverse";
  if (steps[0] === "frozen") return "middle";
  return "start";
}

/**
 * Parade Check: what is wrong with the boat picked.
 *  sinks — stone hull (float form, or a stone boat with a plastic roof)
 *  soggy — wooden boat with a paper roof
 *  both  — stone hull and a paper roof
 */
export type ParadeMiss = "sinks" | "soggy" | "both";
export function diagnoseParade(ex: Exercise, picked: string): ParadeMiss {
  const a = ex.answer;
  const bt = boatOf(a.kind === "choice" ? a.options.find((o) => o.id === picked)?.art : undefined);
  if (bt.hull === "stone" && bt.roof === "paper") return "both";
  if (bt.hull === "stone") return "sinks";
  return "soggy";
}

// ---------------------------------------------------------------- helper lines

/**
 * Which kind of item an exercise is: Gloop explains each kind the first time it appears in a round (GameRunner
 * `helper.explainKey`). The reversed questions ("which sinks?", "which stays frozen longer?") count as their own kind.
 */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "spot") return `spot-${spotQ(ex)}`;
  if (m === "sun") return `sun-${sunQ(ex)}`;
  if (m === "parade") return `parade-${paradeForm(ex)}`;
  return m;
}

export function explainFor(ex: Exercise): string {
  switch (modeOf(ex)) {
    case "guess":
      return "sl.help.guess";
    case "spot":
      return spotQ(ex) === "sink" ? "sl.help.spot.sink" : "sl.help.spot";
    case "tubs":
      return "sl.help.tubs";
    case "race":
      return "sl.help.race";
    case "flag":
      return (ex.params?.n ?? 2) === 3 ? "sl.help.flag3" : "sl.help.flag";
    case "hat":
      return "sl.help.hat";
    case "hats":
      return "sl.help.hats";
    case "sun":
      return sunQ(ex) === "longer" ? "sl.help.sun.longer" : "sl.help.sun";
    case "melt":
      return "sl.help.meltUndo";
    case "parade":
      return paradeForm(ex) === "check" ? "sl.help.raft.check" : "sl.help.raft.float";
  }
}

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "guess":
    case "spot":
    case "tubs":
      return THING_HINT[missedThing(ex, v)];
    case "race":
      return "sl.hint.race";
    case "flag":
      return `sl.hint.flag.${diagnoseFlag(ex, (typeof v === "string" ? v : "soft") as Push)}`;
    case "hat":
      return `sl.hint.hat.${diagnoseHat(ex, v)}`;
    case "hats": {
      const m = diagnoseHat(ex, v);
      return m.startsWith("ready-") ? `sl.hint.hats.${m}` : m === "soggyMore" ? "sl.hint.hats.soggyMore" : `sl.hint.hat.${m}`;
    }
    case "sun":
      return sunQ(ex) === "longer" ? "sl.hint.sun.longer" : "sl.hint.sun.first";
    case "melt":
      return `sl.hint.melt.${diagnoseMelt(ex, Array.isArray(v) ? (v as string[]) : [])}`;
    case "parade":
      return paradeForm(ex) === "float" ? "sl.hint.raft.stone" : `sl.hint.raft.${diagnoseParade(ex, typeof v === "string" ? v : "")}`;
  }
}

export function praiseFor(ex: Exercise): string[] {
  switch (modeOf(ex)) {
    case "guess":
      return ["sl.praise.guess.1", "sl.praise.guess.2"];
    case "spot":
      return ["sl.praise.spot.1", "sl.praise.spot.2"];
    case "tubs":
      return ["sl.praise.tubs.1", "sl.praise.tubs.2"];
    case "race":
      return ["sl.praise.race"];
    case "flag":
      return ["sl.praise.flag"];
    case "hat":
      return ["sl.praise.hat.1", "sl.praise.hat.2"];
    case "hats":
      return ["sl.praise.hats"];
    case "sun":
      return [sunQ(ex) === "longer" ? "sl.praise.sun.longer" : "sl.praise.sun.first"];
    case "melt":
      return ["sl.praise.melt"];
    case "parade":
      return [paradeForm(ex) === "check" ? "sl.praise.parade.check" : "sl.praise.raft.float"];
  }
}

/** Idle help, per item kind: what to press (icon-only tools are named here). Undefined = the general line. */
export function idleFor(ex: Exercise): string | undefined {
  switch (modeOf(ex)) {
    case "guess":
      return "sl.idle.guess";
    case "tubs":
      return "sl.idle.tubs";
    case "flag":
      return "sl.idle.flag";
    case "hats":
      return "sl.idle.hats";
    case "melt":
      return "sl.idle.meltFirst";
    default:
      return undefined;
  }
}

/** Steps of the worked example on the board: things posted one by one, dry hats lit one by one, pictures placed. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "tubs":
      return a.kind === "match" ? a.items.length : 0;
    case "hats":
      return a.kind === "set" ? a.correct.length : 0;
    case "melt":
      return a.kind === "sequence" ? a.order.length : 0;
    default:
      return 0;
  }
}
