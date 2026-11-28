import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { CHANGES, MATERIALS, NONE, SAME, THINGS, changeOf, formOf, laneRanks, laneWord, materialOf, parseInstrument, parsePitch, pitchPropOf, pitchQOf, thingOf, type Form, type LightClass, type PitchProp } from "./generator";

/**
 * What Rumble (the helper) and Dabble say, chosen per form, plus the diagnosis of typical wrong answers.
 * Pure: no React, no audio.
 *  - innerGameKey: Rumble explains each form the first time it appears in a round (GameRunner helper.explainKey)
 *  - explainFor:   what to look at, before the first item of a form
 *  - hintFor:      the idea after a first miss, chosen from the wrong answer (named misconceptions below)
 *  - praiseFor:    process praise for the form just solved
 *  - alongSteps:   how many steps the worked model (the test run) takes on the board after a second miss
 */

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

const asString = (v: AnswerValue | null): string => (typeof v === "string" ? v : "");
const asList = (v: AnswerValue | null): string[] => (Array.isArray(v) ? v.map(String) : []);
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});

/**
 * Ramp Racers (any wrong lane):
 *  push  — "a soft push goes just as far": the bigger push makes the bigger change
 *  ramp  — the height of the ramp doesn't matter
 *  mass  — "heavier things roll farther by themselves"
 *  needs — a heavy wagon needs no bigger push
 */
export type RampMiss = "push" | "ramp" | "mass" | "needs";

/** Drum Stall "which one is making a sound?": picked a still one (or, at level 8, the big still one: big = loud). */
export type VibrateMiss = "still" | "big";
export function diagnoseVibrate(ex: Exercise, picked: string): VibrateMiss {
  const a = ex.answer;
  if (a.kind !== "choice") return "still";
  const art = a.options.find((o) => o.id === picked)?.art;
  return (ex.params?.big ?? 0) === 1 && parseInstrument(art).big ? "big" : "still";
}

/** Pitch: the property's own rule for the question asked; or, when the lower band was plucked hard, "louder = higher". */
export type PitchMiss = `${PitchProp}.${"higher" | "lower"}` | "loud" | `same.${PitchProp}`;
export function diagnosePitch(ex: Exercise, picked: string): PitchMiss {
  const a = ex.answer;
  const prop = pitchPropOf(ex);
  const q = pitchQOf(ex);
  if (picked === SAME) return `same.${prop}`; // "they sound the same": the property makes no difference
  if (a.kind === "choice" && parsePitch(a.options.find((o) => o.id === picked)?.art).hard) return "loud";
  return `${prop}.${q}`;
}

/**
 * Chimes (low → high):
 *  reverse — short to long (thinks short = low)
 *  middle  — both ends right, the middle swapped (compared with one neighbour only)
 *  start   — anything else: find the longest first
 */
export type ChimesMiss = "reverse" | "middle" | "start";
export function diagnoseChimes(order: readonly string[], submitted: readonly string[]): ChimesMiss {
  const rev = [...order].reverse();
  if (submitted.length === order.length && submitted.every((id, i) => id === rev[i])) return "reverse";
  if (submitted[0] === order[0] && submitted[submitted.length - 1] === order[order.length - 1]) return "middle";
  return "start";
}

/** Shadow shape: the coloured mirror picture ("a shadow is a reflection") or another puppet's shape. */
export type ShadowMiss = "mirror" | "shape";
export const diagnoseShadow = (picked: string): ShadowMiss => (picked === "mirror" ? "mirror" : "shape");

/** Light screens / freezer sorting: the true box of the first card put in the wrong box decides the hint. */
export function firstWrongItem(ex: Exercise, value: AnswerValue | null): string | undefined {
  const a = ex.answer;
  if (a.kind !== "match") return undefined;
  const got = asMap(value);
  return (a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items.find((it) => got[it.id] === undefined))?.id;
}
export function diagnoseScreens(ex: Exercise, value: AnswerValue | null): LightClass {
  const a = ex.answer;
  if (a.kind !== "match") return "through";
  const id = firstWrongItem(ex, value) ?? a.items[0]!.id;
  return MATERIALS[materialOf(a.items.find((it) => it.id === id)?.art)]?.light ?? "through";
}

/** Freezer: chose a cooking change as "can change back" (cooked), or a melting/freezing change as "can't" (melted). */
export type UndoMiss = "cooked" | "melted";
export function diagnoseUndo(ex: Exercise, value: AnswerValue | null): UndoMiss {
  const a = ex.answer;
  if (a.kind === "choice") {
    const picked = a.options.find((o) => o.id === asString(value));
    return CHANGES[changeOf(picked?.art)]?.back ? "melted" : "cooked";
  }
  if (a.kind === "match") {
    const id = firstWrongItem(ex, value) ?? a.items[0]!.id;
    return CHANGES[changeOf(a.items.find((it) => it.id === id)?.art)]?.back ? "melted" : "cooked";
  }
  return "cooked";
}

/** Refreeze: "melted means gone" (the empty mould) or "it stays runny in the cold". */
export type RefreezeMiss = `${"gone" | "puddle"}.${"juice" | "choc"}`;
export const diagnoseRefreeze = (ex: Pick<Exercise, "params">, picked: string): RefreezeMiss =>
  `${picked === "gone" ? "gone" : "puddle"}.${(ex.params?.what ?? 0) === 1 ? "choc" : "juice"}`;

/** Magnets: picked another metal ("magnets pull all metals"), a non-metal, or (set) left out a steel thing. */
export type MagnetMiss = "metal" | "other" | "missed";
export function diagnoseMagnet(ex: Exercise, value: AnswerValue | null): MagnetMiss {
  const a = ex.answer;
  const cls = (id: string) => {
    const opts = a.kind === "choice" || a.kind === "set" ? a.options : [];
    return THINGS[thingOf(opts.find((o) => o.id === id)?.art)]?.cls;
  };
  const picks = a.kind === "set" ? asList(value) : [asString(value)];
  const wrong = picks.map(cls).filter((c) => c !== "steel");
  if (wrong.includes("metal")) return "metal";
  if (wrong.includes("other")) return "other";
  return "missed";
}

/** Golden Ticket: picked the colour where colours really differ (a difference that doesn't matter), or something that is the same. */
export type TicketMiss = "colour" | "same";
export const diagnoseTicket = (ex: Pick<Exercise, "params">, picked: string): TicketMiss => (picked === "colour" && (ex.params?.extra ?? 0) === 1 ? "colour" : "same");

// ---------------------------------------------------------------- helper lines

/** Which form an exercise is: Rumble explains each one the first time it appears in a round (GameRunner explainKey). */
export const innerGameKey = (ex: Exercise): string => formOf(ex);

const EXPLAIN: Record<Form, string> = {
  push: "wf.help.push", ramp: "wf.help.ramp", mass: "wf.help.mass", needs: "wf.help.needs.3",
  vibrate: "wf.help.vibrate", source: "wf.help.source", pitch: "wf.help.pitch.size", chimes: "wf.help.chimes",
  shadow: "wf.help.shadow", side: "wf.help.side", screens: "wf.help.screens",
  undo: "wf.help.undo", sort: "wf.help.sort", refreeze: "wf.help.refreeze",
  magnet: "wf.help.magnet.hear", fishing: "wf.help.fishing", ticket: "wf.help.ticket",
};
/** Pitch is explained by the property in front of the child (size, thickness, length or tightness), not all four. */
export function explainFor(ex: Exercise): string {
  const f = formOf(ex);
  if (f === "pitch") return `wf.help.pitch.${pitchPropOf(ex)}`;
  if (f === "needs" && (ex.params?.n ?? 3) === 2) return "wf.help.needs";
  // from L5 two things differ: "change one thing at a time" would be false (content review S2)
  if (f === "ticket" && (ex.params?.extra ?? 0) === 1) return "wf.help.ticket.two";
  return EXPLAIN[f];
}

/** Ramp Racers' live-region result: "both" for two wagons only, "every" for three (content review M1). */
export function rampLiveText(form: Form, n: number, farthestLane: string): string {
  if (form === "needs") return `Test: ${n === 2 ? "both wagons" : "every wagon"} reached the flag. The heaviest needed the biggest push.`;
  return `Test: the ${form === "ramp" ? "car" : "wagon"} in ${laneWord(farthestLane)} rolled farthest.`;
}

/** The worked model's last line: say which control to press (Fish, Ready, or the glowing picture). */
export function modelTapFor(ex: Exercise): string {
  const f = formOf(ex);
  if (f === "fishing") return "wf.hint.yourTurn.fish";
  if (f === "chimes" || f === "screens" || f === "sort") return "wf.hint.yourTurn.ready";
  return "wf.hint.yourTurn";
}

/** Idle help, per form: what to press (icon-only tools are named here). */
export function idleFor(ex: Exercise): string | undefined {
  switch (formOf(ex)) {
    case "screens":
    case "sort":
      return "wf.idle.sort";
    case "chimes":
      return "wf.idle.chimes";
    case "fishing":
      return "wf.idle.fishing";
    default:
      return undefined;
  }
}

export function hintFor(s: ExerciseState): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  const f = formOf(ex);
  switch (f) {
    case "push":
    case "ramp":
    case "mass":
    case "needs":
      return asString(v) === SAME ? `wf.hint.same.${f}` : `wf.hint.${f}`;
    case "vibrate":
      return `wf.hint.vibrate.${diagnoseVibrate(ex, asString(v))}`;
    case "source":
      return asString(v) === "hand" ? "wf.hint.source.hand" : "wf.hint.source.ear";
    case "pitch":
      return `wf.hint.pitch.${diagnosePitch(ex, asString(v))}`;
    case "chimes":
      return `wf.hint.chimes.${diagnoseChimes(ex.answer.kind === "sequence" ? ex.answer.order : [], asList(v))}`;
    case "shadow":
      return `wf.hint.shadow.${diagnoseShadow(asString(v))}`;
    case "side":
      return asString(v) === NONE ? "wf.hint.side.none" : "wf.hint.side";
    case "screens":
      return `wf.hint.light.${diagnoseScreens(ex, v)}`;
    case "undo":
    case "sort":
      // "baked": toasting, baking, popping (not "cooking", which a child may also file melting under; review N2)
      return diagnoseUndo(ex, v) === "cooked" ? "wf.hint.undo.baked" : "wf.hint.undo.melted";
    case "refreeze":
      return `wf.hint.refreeze.${diagnoseRefreeze(ex, asString(v))}`;
    case "magnet":
    case "fishing":
      return `wf.hint.magnet.${diagnoseMagnet(ex, v)}`;
    case "ticket":
      return `wf.hint.ticket.${diagnoseTicket(ex, asString(v))}`;
  }
}

/**
 * Process praise, only for what the child did: after a miss (the hint or the worked test led the way) the praise is
 * about using the hint and testing, not "you compared…" (content review S4; GameRunner passes the state).
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "attempts">): string[] {
  const f = formOf(ex);
  if (st && st.attempts > 1) return ["wf.praise.again"];
  if (f === "ticket" && (ex.params?.extra ?? 0) === 1) return ["wf.praise.ticket.two"];
  switch (f) {
    case "push":
    case "ramp":
    case "mass":
    case "needs":
      return [`wf.praise.${f}`, "wf.praise.test"];
    case "screens":
      return ["wf.praise.screens"];
    case "sort":
    case "undo":
      return ["wf.praise.undo"];
    case "fishing":
    case "magnet":
      return ["wf.praise.magnet"];
    default:
      return [`wf.praise.${f}`];
  }
}

/** Steps of the worked model (the test run): two beats for a pick-one test; one per piece for build-up answers. */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  switch (a.kind) {
    case "sequence":
      return a.order.length;
    case "match":
      return a.items.length;
    case "set":
      return a.correct.length;
    default:
      return 2;
  }
}
/** Nothing is counted aloud in this world: the model is a test run, shown on the board. */
export const alongSayFor = (): null => null;

/** Ramp Racers: how far each lane's wagon rolls in the test (fraction of the track), from its rank. */
export function rollDistance(form: Form, rank: number): number {
  const far = [0.3, 0.56, 0.84];
  if (form === "mass") return far[2 - rank]!;
  if (form === "needs") return 0.8; // both reach the flag: the heavy one needed the bigger push
  return far[rank]!;
}
/** Lane ranks, re-exported for boards and tests. */
export { laneRanks };
