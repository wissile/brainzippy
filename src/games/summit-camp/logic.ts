import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { READ_NO, type Mate, type ToneKind } from "./data";
import { cardsOf, cardId, formOf, isUnsafe, scenario, type Card, type Form } from "./generator";

/**
 * What Hoot (the helper, evening storyteller) and Snug (trip leader) say, chosen per item. Pure: no React, no audio.
 *  - explainKey / explainFor: each idea is explained the first time it appears in a round
 *  - diagnose / hintFor:      after a first miss, a line about THAT pick (pair-diagnosed: what was shown, what was picked);
 *                             it gives a clue, never the answer, and never fits a right option (unit-tested)
 *  - modelLineFor:            after a second miss, the worked model (the fitting cards glow; the learner brings one)
 *  - praiseFor:               process praise naming what the learner did; after a miss, praise for thinking it through
 * No line asks about the learner's own feelings, friends, family or life (J6.1 rule 2), and no line says "wrong".
 */
type Ex = Pick<Exercise, "params" | "answer">;
const asString = (v: AnswerValue | null | undefined) => (typeof v === "string" ? v : "");
const asRecord = (v: AnswerValue | null | undefined) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
const asArray = (v: AnswerValue | null | undefined) => (Array.isArray(v) ? (v as readonly string[]) : null);

// ---------------------------------------------------------------- explanations (Hoot)

const KEY: Record<Form, string> = {
  match: "team", choose: "team", route: "team", include: "include", read: "read", rewrite: "rewrite", body: "body", step: "step",
  order: "order", setback: "setback", sayno: "sayno", photo: "photo", debrief: "debrief",
};
export const hasSecret = (ex: Pick<Exercise, "params">) => formOf(ex) === "debrief" && cardsOf(ex).some((c) => c.kind === "secret");
/** GameRunner `helper.explainKey`: one key per idea, so each idea is explained the first time it appears in a round. */
export const explainKey = (ex: Pick<Exercise, "params">): string => (hasSecret(ex) ? "secret" : KEY[formOf(ex)]);
const EXPLAIN: Record<string, string> = {
  team: "sc.help.team", include: "sc.help.include", read: "sc.help.message", rewrite: "sc.help.rewrite", body: "sc.help.stress", step: "sc.help.step",
  order: "sc.help.plan", setback: "sc.help.setback", sayno: "sc.help.pressure", photo: "sc.help.photo", debrief: "sc.help.debrief", secret: "sc.help.secret",
};
export const explainFor = (ex: Pick<Exercise, "params">): string => EXPLAIN[explainKey(ex)]!;

// ---------------------------------------------------------------- diagnosis (first miss)

/** The first card (in the order shown) given a bin it doesn't accept, and that bin. */
export function firstWrongCard(ex: Ex, v: AnswerValue | null | undefined): { card: Card; bin: string } | null {
  const given = asRecord(v);
  if (!given || ex.answer.kind !== "match") return null;
  const a = ex.answer;
  for (const c of cardsOf(ex)) {
    const id = cardId(c);
    const b = given[id];
    if (b !== undefined && b !== a.pairs[id] && !a.accept?.[id]?.includes(b)) return { card: c, bin: b };
  }
  return null;
}
/** Team Roles · match: the first task (in the order shown) given a teammate whose strength doesn't fit, and that teammate. */
export function firstWrongTask(ex: Ex, v: AnswerValue | null | undefined): { task: string; mate: Mate } | null {
  const given = asRecord(v);
  if (!given || ex.answer.kind !== "match") return null;
  const a = ex.answer;
  for (const it of a.items) {
    const m = given[it.id];
    if (m !== undefined && m !== a.pairs[it.id] && !a.accept?.[it.id]?.includes(m)) return { task: it.id, mate: m as Mate };
  }
  return null;
}
/** Goal Ladder · order: the first slot holding a step that belongs later (it needs an earlier step first). */
export function firstEarlyStep(ex: Ex, v: AnswerValue | null | undefined): string | null {
  const got = asArray(v);
  if (!got || ex.answer.kind !== "sequence") return null;
  const order = ex.answer.order;
  const i = got.findIndex((id, k) => id !== order[k]);
  return i < 0 ? null : got[i]!;
}

/**
 * The diagnosed hint key for a wrong submission (null when the submission is right or isn't a typical slip).
 * Each key names only the clue that separates the pick from a fitting option.
 */
export function diagnose(ex: Ex, v: AnswerValue | null | undefined): string | null {
  const f = formOf(ex);
  const a = ex.answer;
  if (a.kind === "choice") {
    const id = asString(v);
    if (!id || id === a.correct || a.also?.includes(id)) return null;
    switch (f) {
      case "choose": case "route": return `strength.${id}`;
      case "include": return `quiet.${scenario.planning(ex).quiet}`;
      case "read": return READ_NO.find((o) => o.id === id)?.kind === "jump" ? "jump" : "certain";
      case "rewrite": return id as ToneKind;
      case "body": return `body.${id}`;
      case "step": return id === "allnight" ? "sleep" : id === "skip" ? "avoid" : "worst";
      case "setback": return id === "giveup" ? "giveup" : "anyway";
      case "sayno": return id === "along" ? `along.${scenario.pressure(ex).target}` : `insult.${scenario.pressure(ex).asker}`;
      case "photo": return `photo.${scenario.photo(ex).subject}`;
      default: return null;
    }
  }
  if (a.kind === "sequence") return firstEarlyStep(ex, v) ? "depends" : null;
  if (a.kind === "match") {
    if (f === "match") {
      const w = firstWrongTask(ex, v);
      return w ? `strength.${w.mate}` : null;
    }
    const w = firstWrongCard(ex, v);
    if (!w) return null;
    if (w.card.kind === "secret") return "secret";
    return isUnsafe(w.card) ? "adult" : "small";
  }
  return null;
}
/** The first-miss line (GameRunner `helper.hintFor`). */
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const k = diagnose(s.exercise, s.lastAnswer);
  return k ? `sc.hint.${k}` : `sc.hint.look`;
}

// ---------------------------------------------------------------- the worked model (second miss)

const MODEL: Record<Form, string> = {
  match: "sc.model.team", choose: "sc.model.choose", route: "sc.model.choose", include: "sc.model.include", read: "sc.model.read",
  rewrite: "sc.model.rewrite", body: "sc.model.body", step: "sc.model.step", order: "sc.model.order", setback: "sc.model.setback",
  sayno: "sc.model.sayno", photo: "sc.model.photo", debrief: "sc.model.debrief",
};
/** The worked model's spoken line. Every Debrief has at least one unsafe card, so its spoken model is the trusted-adult line. */
export const modelLineFor = (ex: Pick<Exercise, "params">): string => (formOf(ex) === "debrief" ? "sc.model.adult" : MODEL[formOf(ex)]);
/** Every line of the model card on screen (the Debrief adds how to sort small problems and "keep telling"). */
export const modelCardLines = (ex: Pick<Exercise, "params">): string[] => (formOf(ex) === "debrief" ? ["sc.model.debrief", "sc.model.adult", "sc.safe.adult"] : [MODEL[formOf(ex)]]);

// ---------------------------------------------------------------- safety cards (shown after the answer or with the hint)

/** The "tell a trusted adult" card a board shows (never before the item is solved or hinted, so it never gives an answer away). */
export function safetyLine(ex: Pick<Exercise, "params">): string | null {
  switch (formOf(ex)) {
    case "sayno": return "sc.safe.pressure";
    case "photo": return "sc.safe.photo";
    case "body": case "step": return "sc.safe.stress";
    default: return null;
  }
}

// ---------------------------------------------------------------- praise (Snug)

export function praiseFor(ex: Ex, st?: Pick<ExerciseState, "attempts">): string[] {
  if (st && st.attempts > 1) return ["sc.praise.again"];
  switch (formOf(ex)) {
    case "match": return ["sc.praise.team"];
    case "choose": case "route": return ["sc.praise.choose"];
    case "include": return [`sc.praise.include.${scenario.planning(ex).quiet}`];
    case "read": return ["sc.praise.read"];
    case "rewrite": return ["sc.praise.rewrite"];
    case "body": return ["sc.praise.body"];
    case "step": return ["sc.praise.step"];
    case "order": return ["sc.praise.order"];
    case "setback": return ["sc.praise.setback"];
    case "sayno": return ["sc.praise.sayno"];
    case "photo": return [`sc.praise.photo.${scenario.photo(ex).subject}`];
    case "debrief": return [hasSecret(ex) ? "sc.praise.secret" : "sc.praise.debrief"];
  }
}

// ---------------------------------------------------------------- idle help (never points at an answer)

export function idleFor(ex: Pick<Exercise, "params">): string {
  switch (formOf(ex)) {
    case "match": return "sc.idle.match";
    case "order": return "sc.idle.order";
    case "debrief": return "sc.idle.debrief";
    default: return "sc.idle.pick";
  }
}

// ---------------------------------------------------------------- the outro (from what the round really did)

/**
 * The outro's second line, from the forms SOLVED this round (Three Jars review M5: never claim what didn't happen).
 * Every round ends with a finale (Route Briefing or the Debrief), so a team or help line always fits.
 */
export function outroLine(forms: readonly string[]): string {
  const has = (...fs: Form[]) => fs.some((f) => forms.includes(f));
  if (has("debrief")) return "sc.story.outro2.help";
  if (has("sayno")) return "sc.story.outro2.pressure";
  if (has("body", "step")) return "sc.story.outro2.stress";
  if (has("include")) return "sc.story.outro2.include";
  return "sc.story.outro2.team";
}
