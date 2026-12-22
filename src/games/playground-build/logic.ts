import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  SAME, balanceKey, balanceOf, boardPlanOf, decodeAttrs, isHard, downOf, formOf, liftOf, parseFixOpt, parseKey, problemOf, projectOf, rulesOf, type Form,
} from "./generator";
import { FIXES, PROBLEMS, broken, ruleOf, type Kind } from "./model";

/**
 * What Rumble (the helper, with his measuring tape) and Brix say, chosen per form, plus the diagnosis of typical wrong
 * answers. Pure: no React, no audio.
 *  - innerGameKey: Rumble explains each form the first time it appears in a round (GameRunner helper.explainKey)
 *  - explainFor:   the idea, before the first item of a form
 *  - hintFor:      after a first miss, a line about THAT mistake (diagnosed from the wrong answer)
 *  - modelTapFor:  after a second miss, Brix says what Rumble measured and which control to press
 *  - praiseFor:    process praise that names what the child just did
 */

const asString = (v: AnswerValue | null): string => (typeof v === "string" ? v : "");
const asList = (v: AnswerValue | null): string[] => (Array.isArray(v) ? v.map(String) : []);
export const optionOf = (ex: Exercise, id: string) => {
  const a = ex.answer;
  return (a.kind === "choice" || a.kind === "set" ? a.options : []).find((o) => o.id === id);
};
const correctOf = (ex: Exercise): string => (ex.answer.kind === "choice" ? ex.answer.correct : "");

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Rules: the first picked rule that the plan follows (the child didn't check it), or "missed" (a broken rule left out). */
export function diagnoseRule(ex: Exercise, value: AnswerValue | null): Kind | "missed" {
  const pj = projectOf(ex);
  const plan = boardPlanOf(ex);
  const picks = ex.answer.kind === "set" ? asList(value) : [asString(value)];
  const bad = broken(pj, plan, rulesOf(ex));
  for (const id of picks) {
    const kind = parseKey(optionOf(ex, id)?.art)[2] as Kind | undefined;
    if (kind && !bad.includes(kind)) return kind;
  }
  return "missed";
}

/** Plan Picker: the rule the picked plan breaks, and whether it is the big, fancy plan (the trap). */
export function diagnosePick(ex: Exercise, picked: string): { kind: Kind; fancy: boolean } {
  const pj = projectOf(ex);
  const a = decodeAttrs(parseKey(optionOf(ex, picked)?.art)[2]);
  const kind = broken(pj, a, rulesOf(ex))[0] ?? "planks";
  return { kind, fancy: !!a.fancy && kind === "planks" };
}

/** Plan Picker · test: picked the build with a ✗ ("test"), "the same" when one has a ✗ ("same"), or A/B when both match ("alike"). */
export type TestMiss = "test" | "same" | "alike";
export const diagnoseTest = (ex: Exercise, picked: string): TestMiss => (correctOf(ex) === SAME ? "alike" : picked === SAME ? "same" : "test");

/** Seesaw · down: the equal-seats item ("equal"), or a miss on an unequal one ("far": where you sit matters). */
export const diagnoseDown = (ex: Exercise): "equal" | "far" => (correctOf(ex) === "level" ? "equal" : "far");
/** Lift ("easiest"): seat 1 ("near": close to the middle is easier) or seat 2 ("mid": farther, but not far enough). */
export const diagnoseLift = (picked: string): "near" | "mid" => (picked === "s1" ? "near" : "mid");
/** Pivot ("easiest"): the log halfway along ("middle": the log must be in the middle) or at spot 2 ("mid"). */
export const diagnosePivot = (picked: string): "middle" | "mid" => (picked === "x3" ? "middle" : "mid");
/** Balance: the small crate too close to the middle ("near") or too far out ("far"). */
export const diagnoseBalance = (ex: Exercise, picked: string): "near" | "far" => (Number(picked.slice(1)) < Number(correctOf(ex).slice(1)) ? "near" : "far");
/** Pulley: push the rope up / let go (how), or down / stays (direction). */
export const diagnosePulley = (picked: string): "push" | "letgo" | "over" => (picked === "push" ? "push" : picked === "letgo" ? "letgo" : "over");
/** Wheels: drag it, or the square wheels / posts. */
export const diagnoseWheels = (ex: Exercise, picked: string): "drag" | "square" | "drag.logs" | "posts" => {
  const logs = (ex.params?.rl ?? 0) === 1;
  if (picked === "drag") return logs ? "drag.logs" : "drag";
  return logs ? "posts" : "square";
};
/** Test Day: start over ("restart": failure means start over) or change a part that passed ("other"). */
export const diagnoseFix = (ex: Exercise, picked: string): "restart" | "other" => (parseFixOpt(optionOf(ex, picked)?.art).type === "restart" ? "restart" : "other");

// ---------------------------------------------------------------- helper lines

export const innerGameKey = (ex: Exercise): string => formOf(ex);
export const EXPLAIN: Record<Form, string> = {
  problem: "pg.help.problem", fixn: "pg.help.fixn",
  rules: "pg.help.rules", rulesSet: "pg.help.rules.every",
  pick: "pg.help.compare", test: "pg.help.test", weak: "pg.help.weak",
  down: "pg.help.lever", lift: "pg.help.lever", pivot: "pg.help.pivot", balance: "pg.help.balance",
  ramp: "pg.help.ramp", slide: "pg.help.slide", pulley: "pg.help.pulley", ropes: "pg.help.ropes", wheels: "pg.help.wheels",
  fix: "pg.help.improve",
};
export const explainFor = (ex: Exercise): string => EXPLAIN[formOf(ex)];

/** The first-miss line: about the mistake the child just made. */
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  const picked = asString(v);
  switch (formOf(ex)) {
    case "problem":
      return `pg.hint.card.${problemOf(ex)}`;
    case "fixn":
      return `pg.hint.fixn.${problemOf(ex)}`;
    case "rules":
    case "rulesSet": {
      const d = diagnoseRule(ex, v);
      return d === "missed" ? "pg.hint.rules.missed" : `pg.hint.rule.${projectOf(ex)}.${d}`;
    }
    case "pick": {
      const d = diagnosePick(ex, picked);
      return d.fancy ? "pg.hint.fancy" : `pg.hint.pick.${projectOf(ex)}.${d.kind}`;
    }
    case "test":
      return `pg.hint.${diagnoseTest(ex, picked)}`;
    case "weak":
      return "pg.hint.weak";
    case "down":
      return `pg.hint.${diagnoseDown(ex)}`;
    case "lift":
      return isHard(ex) ? "pg.hint.lift.hard" : `pg.hint.lift.${diagnoseLift(picked)}`;
    case "pivot":
      return isHard(ex) ? "pg.hint.pivot.hard" : `pg.hint.pivot.${diagnosePivot(picked)}`;
    case "balance":
      return `pg.hint.balance.${diagnoseBalance(ex, picked)}`;
    case "ramp":
      return (ex.params?.q ?? 0) === 1 ? "pg.hint.ramp.way" : "pg.hint.ramp";
    case "slide":
      return (ex.params?.q ?? 0) === 1 ? "pg.hint.slide.slow" : "pg.hint.slide";
    case "pulley":
      return `pg.hint.${diagnosePulley(picked)}`;
    case "ropes":
      return "pg.hint.ropes";
    case "wheels":
      return `pg.hint.${diagnoseWheels(ex, picked)}`;
    case "fix":
      return `pg.hint.${diagnoseFix(ex, picked)}`;
  }
}

/** The worked model's last line (after Rumble's measuring steps): what he found, and which control to press. */
export function modelTapFor(ex: Exercise): string {
  const q = ex.params?.q ?? 0;
  switch (formOf(ex)) {
    case "rulesSet":
      return "pg.model.rulesSet";
    case "test":
      return correctOf(ex) === SAME ? "pg.model.same" : "pg.model.test";
    case "down":
      return correctOf(ex) === "level" ? "pg.model.level" : "pg.model.down";
    case "ramp":
      return q ? "pg.model.ramp.way" : "pg.model.ramp";
    case "slide":
      return q ? "pg.model.slide.slow" : "pg.model.slide";
    case "pulley":
      return q ? "pg.model.pulley.dir" : "pg.model.pulley";
    case "wheels":
      return (ex.params?.rl ?? 0) === 1 ? "pg.model.rollers" : "pg.model.wheels";
    case "lift":
      return isHard(ex) ? "pg.model.lift.hard" : "pg.model.lift";
    case "pivot":
      return isHard(ex) ? "pg.model.pivot.hard" : "pg.model.pivot";
    default:
      return `pg.model.${formOf(ex)}`;
  }
}

/** Idle help: what to press. */
export const idleFor = (ex: Exercise): string | undefined => (formOf(ex) === "rulesSet" ? "pg.idle.set" : undefined);

/**
 * Process praise, only for what the child did (it names the round's state: the scene, the fix, the seat). After a miss
 * the praise is about using the hint and trying again.
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "attempts">): string[] {
  if (st && st.attempts > 1) return ["pg.praise.again"];
  const q = ex.params?.q ?? 0;
  switch (formOf(ex)) {
    case "problem":
      return [`pg.praise.problem.${problemOf(ex)}`];
    case "fixn":
      return [`pg.praise.fixn.${PROBLEMS[problemOf(ex)].fix}`];
    case "rules":
      // names what the child found: the rule this plan breaks
      return [`pg.praise.rule.${projectOf(ex)}.${ruleKindOf(ex, correctOf(ex))}`];
    case "rulesSet":
      return ["pg.praise.rules.every"];
    case "pick":
      return [(ex.params?.trap ?? 0) === 1 ? "pg.praise.fancy" : "pg.praise.pick"];
    case "test":
      return [correctOf(ex) === SAME ? "pg.praise.same" : "pg.praise.test"];
    case "weak":
      return ["pg.praise.weak"];
    case "down":
      return [correctOf(ex) === "level" ? "pg.praise.level" : downOf(ex).who === "crates" ? "pg.praise.down.crates" : "pg.praise.down"];
    case "lift":
      return [isHard(ex) ? "pg.praise.near" : `pg.praise.far.${liftOf(ex).rider}`];
    case "pivot":
      return [isHard(ex) ? "pg.praise.pivot.hard" : "pg.praise.pivot"];
    case "balance":
      return [`pg.praise.balance.${balanceKey(balanceOf(ex))}`];
    case "ramp":
      return [q ? "pg.praise.short" : "pg.praise.gentle"];
    case "slide":
      return [q ? "pg.praise.slow" : "pg.praise.slide"];
    case "pulley":
      return [q ? "pg.praise.pulley.dir" : "pg.praise.pulley"];
    case "ropes":
      return ["pg.praise.ropes"];
    case "wheels":
      return [(ex.params?.rl ?? 0) === 1 ? "pg.praise.rollers" : "pg.praise.wheels"];
    case "fix":
      return ["pg.praise.fix"];
  }
}

/**
 * Steps of the worked model (Rumble's tape): one per broken rule (each glows in turn), seats 1–3 measured one by one on
 * the seesaw, both riders' distances for "down"; one beat for the other pick-ones.
 */
export function alongStepsFor(ex: Exercise): number {
  const a = ex.answer;
  if (a.kind === "set") return a.correct.length;
  const f = formOf(ex);
  if (f === "lift" || f === "balance" || f === "pivot") return 3;
  if (f === "down") return 2;
  return 1;
}
export const alongSayFor = (): number | null => null;

/** For tests and boards: the kind of rule a rule option checks. */
export const ruleKindOf = (ex: Exercise, id: string): Kind => parseKey(optionOf(ex, id)?.art)[2] as Kind;
/** The fix card a named-fix option shows. */
export const fixOf = (ex: Exercise, id: string) => FIXES[parseKey(optionOf(ex, id)?.art)[1] as keyof typeof FIXES];
export { ruleOf };
