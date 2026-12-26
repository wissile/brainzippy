import type { AnswerValue, Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { BACK, BUILD, CALM, COUNCIL, CROSS, FAIR, OPENING, PICK, PLAN, STUCK, TALK, TUTORIAL } from "./bank";
import { cardLine, sceneLine } from "./generator";
import { type Game, type Mode, gameOf, modeOf, p } from "./logic";

/**
 * Helper explanations (Rumble), diagnosed first-miss hints, praise and worked-model lines — pure, unit-tested.
 * Round-start and first-time explanations name the form's idea (explainKey: each form the first time it appears in a
 * round; the whole-poster "next" from level 7 counts as new). First-miss lines are chosen from what was shown AND what was
 * picked, and name only the clue that separates them; none says "wrong". The second miss: Snug's "Let's look together."
 * then the model line, while the fitting cards glow and the player finishes it.
 */
type Ex = Pick<Exercise, "params" | "answer" | "id" | "tutorial">;
const isTutorial = (ex: Pick<Exercise, "tutorial" | "id">) => !!ex.tutorial || ex.id === "tt-tutorial-pick";

export function explainKey(ex: Ex): string {
  const m = modeOf(ex);
  if (m === "next") return p(ex, "lv") >= 7 ? "next-all" : "next";
  return m;
}
const HELP: Record<Mode, string> = {
  calm: "tt.help.calm", pick: "tt.help.i", opening: "tt.help.i", build: "tt.help.parts", back: "tt.help.back", next: "tt.help.poster",
  order: "tt.help.whole", fair: "tt.help.fair", council: "tt.help.fair", stuck: "tt.help.stuck", plan: "tt.help.plan", who: "tt.help.who", when: "tt.help.when",
};
export function explainFor(ex: Ex): string {
  const m = modeOf(ex);
  if (m === "next" && p(ex, "lv") >= 7) return "tt.help.whole";
  return HELP[m];
}

const asMap = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
const asList = (v: unknown) => (Array.isArray(v) ? (v as string[]) : null);

/** The misconception a wrong answer shows (the hint key suffix: tt.hint.<key>), or null for a right one. */
export function diagnose(ex: Ex, value: AnswerValue | null | unknown): string | null {
  const m = modeOf(ex);
  const a = ex.answer;
  if (a.kind === "choice") {
    if (typeof value !== "string" || value === a.correct || a.also?.includes(value)) return null;
    switch (m) {
      case "calm": return value === "threat" ? "threat" : "sarcasm";
      case "pick": case "opening": return "blame";
      case "back": return value === "subject" ? "subject" : "argue";
      case "next": return "poster";
      case "fair": return value === "only-a" ? "bothA" : value === "only-b" ? "bothB" : "none";
      case "council": return value === "only-bobbo" ? "bothA" : value === "only-zuzu" ? "bothB" : "none";
      case "stuck": return value === "fixed" ? "fixed" : "same";
      default: return null;
    }
  }
  if (a.kind === "sequence") {
    const v = asList(value);
    if (!v) return null;
    if (m === "order") return "order";
    if (m === "plan") return "plan";
    // build: the first slot that isn't right names its own mix-up
    for (let i = 0; i < a.order.length; i++) {
      const got = v[i];
      if (got === a.order[i]) continue;
      if (i === 0 && got === "dis") return "disguised";
      if (i === 1 && got === "jud") return "action";
      if (i === 2 && got === "dem") return "ask";
      return "parts";
    }
    return null;
  }
  if (a.kind === "match") {
    const v = asMap(value);
    if (!v) return null;
    return m === "when" ? "when" : "who";
  }
  return null;
}
/** Every hint key and its line (unit-tested: each exists). */
export const HINT_KEYS = ["blame", "sarcasm", "threat", "disguised", "action", "ask", "parts", "argue", "subject", "poster", "order", "fixed", "same", "who", "when", "bothA", "bothB", "none", "plan"] as const;
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const key = diagnose(s.exercise, s.lastAnswer);
  return key ? `tt.hint.${key}` : explainFor(s.exercise);
}

/** The worked-model line (second miss), spoken after Snug's "Let's look together." */
export function modelLineFor(ex: Ex): string {
  const m = modeOf(ex);
  switch (m) {
    case "calm": return "tt.model.calm";
    case "pick": case "opening": return "tt.model.i";
    case "build": return "tt.model.build";
    case "back": return "tt.model.back";
    case "next": return `tt.model.next.${p(ex, "d") + 1}`;
    case "order": return "tt.model.order";
    case "fair": case "council": return "tt.model.fair";
    case "stuck": return "tt.model.stuck";
    case "plan": return "tt.model.plan";
    case "who": case "when": return "tt.model.sort";
  }
}

const PRAISE: Record<Mode, string> = {
  calm: "tt.praise.calm", pick: "tt.praise.i", opening: "tt.praise.i", build: "tt.praise.build", back: "tt.praise.back", next: "tt.praise.step",
  order: "tt.praise.order", fair: "tt.praise.fair", council: "tt.praise.fair", stuck: "tt.praise.stuck", plan: "tt.praise.plan", who: "tt.praise.who", when: "tt.praise.when",
};
/** Praise from the item's state: its own process on a first try, the hint after one miss, the model after two. */
export function praiseFor(ex: Ex, st?: Pick<ExerciseState, "attempts" | "hintStage">): string[] {
  if (st && (st.hintStage >= 2 || st.attempts >= 3)) return ["tt.praise.model"];
  if (st && st.attempts === 2) return ["tt.praise.fixed"];
  return [PRAISE[modeOf(ex)]];
}

/** Idle help line by board. */
export function idleLineFor(ex: Ex): string {
  const m = modeOf(ex);
  if (m === "build") return "tt.idle.build";
  if (m === "order" || m === "plan") return "tt.idle.order";
  if (m === "who" || m === "when") return "tt.idle.sort";
  return "tt.idle.choose";
}

/** The scene line for an item (what happened), spoken when the board opens and on "Hear it again". */
export function sceneLineOf(ex: Ex): string {
  const m = modeOf(ex);
  const s = p(ex, "s");
  if (isTutorial(ex)) return sceneLine("tutorial", TUTORIAL.id);
  switch (m) {
    case "calm": return sceneLine("calm", CALM[s]!.id);
    case "pick": return sceneLine("pick", PICK[s]!.id);
    case "opening": return sceneLine("opening", OPENING[s]!.id);
    case "back": return sceneLine("back", BACK[s]!.id);
    case "next": case "order": return sceneLine("talk", TALK[s]!.id);
    case "build": return sceneLine("build", BUILD[s]!.id);
    case "fair": return sceneLine("fair", FAIR[s]!.id);
    case "council": return "tt.sc.council";
    case "stuck": return sceneLine("stuck", STUCK[s]!.id);
    case "plan": return sceneLine("plan", PLAN[s]!.id);
    case "who": case "when": return sceneLine("cross", CROSS[s]!.id);
  }
}
/** The needs board's two lines (Fair Idea and the Council), or none. */
export function needLinesOf(ex: Ex): string[] {
  const m = modeOf(ex);
  const s = p(ex, "s");
  if (m === "fair") return [cardLine("fair", FAIR[s]!.id, "needA"), cardLine("fair", FAIR[s]!.id, "needB")];
  if (m === "council") return [cardLine("council", COUNCIL[s]!.id, "needB"), cardLine("council", COUNCIL[s]!.id, "needZ")];
  return [];
}

/** The outro's second line, from the forms solved this round (the newest kind of case is named; J3.2). */
export function outroLine(modes: readonly Mode[]): string {
  if (modes.some((m) => m === "who" || m === "when")) return "tt.story.outro2.choices";
  if (modes.some((m) => m === "stuck" || m === "plan")) return "tt.story.outro2.stuck";
  if (modes.some((m) => m === "next" || m === "order" || m === "fair" || m === "council")) return "tt.story.outro2.steps";
  return "tt.story.outro2.talk";
}
export type { Game };
export { gameOf };
