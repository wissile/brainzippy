import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  OUTCOMES, SPARE, coinOf, coinOfId, countMiss, formOf, goalKindOf, saverOf, splitOf, toyOfOption, valueOfId,
  type Form, type GoalKind, type Outcome,
} from "./generator";
import { COIN, JARS, coinList, isCoin, jarFromParams, value, weeksTo, type Coin, type JarName } from "./model";

/**
 * What Puff (coins and counting), Budge (buying and needs) and Rumble (jars and goals) say, chosen per form, plus the
 * diagnosis of typical wrong answers (money.md J2.5). Pure: no React, no audio.
 *  - innerGameKey: each form (and each Goal Chart kind) is explained the first time it appears in a round
 *  - explainFor:   the idea, before the first item of a form
 *  - hintFor:      after a first miss, a line about THAT mistake (diagnosed from the wrong answer)
 *  - modelTapFor:  after a second miss, which control to press to finish the worked model
 *  - praiseFor:    process praise that names what the child just did
 */
export type Who = "puff" | "budge" | "rumble";
const asString = (v: AnswerValue | null): string => (typeof v === "string" ? v : "");
const asNumber = (v: AnswerValue | null): number | null => (typeof v === "number" ? v : null);
const correctOf = (ex: Exercise): string => (ex.answer.kind === "choice" ? ex.answer.correct : "");
const optionOf = (ex: Exercise, id: string) => (ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id === id) : undefined);

// ---------------------------------------------------------------- explanations

export const innerGameKey = (ex: Exercise): string => (formOf(ex) === "goal" ? `goal:${goalKindOf(ex)}` : formOf(ex));
export const EXPLAIN: Record<Form, string> = {
  value: "tj.help.value", most: "tj.help.size", match: "tj.help.value",
  same: "tj.help.count", mixed: "tj.help.mixed",
  buy: "tj.help.afford", enough: "tj.help.enough", more: "tj.help.more",
  sort: "tj.help.need",
  halves: "tj.help.halves", plan: "tj.help.jars",
  goal: "tj.help.goal",
};
/** Each Goal Chart kind has its own first-appearance line, so a new weekly amount is always explained (M2). */
const GOAL_EXPLAIN: Record<GoalKind, string> = { coins: "tj.help.goal", dimes: "tj.help.goal.dimes", dollars: "tj.help.goal.dollars", start: "tj.help.start", race: "tj.help.race" };
export function explainFor(ex: Exercise): string {
  if (formOf(ex) === "goal") return GOAL_EXPLAIN[goalKindOf(ex)];
  // the tutorial level shows only the penny and the nickel, so its explanation names only those two (M2)
  if (formOf(ex) === "value" && ex.difficulty === 1) return "tj.help.value.start";
  return EXPLAIN[formOf(ex)];
}

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** The first coin placed on the wrong value card in Coin Detective · match, and the card it went on. */
export function firstWrongMatch(ex: Exercise, v: AnswerValue | null): { coin: Coin; card: number } | null {
  if (ex.answer.kind !== "match" || !v || typeof v !== "object" || Array.isArray(v)) return null;
  const given = v as Record<string, string>;
  for (const it of ex.answer.items) {
    const t = given[it.id];
    if (t && t !== ex.answer.pairs[it.id]) return { coin: coinOfId(it.id), card: valueOfId(t) };
  }
  return null;
}
/**
 * A coin answered as another coin's value: the line names the coin whose value was said and points at the ONE feature
 * that really differs between it and the coin shown (content review H4), never size on a lone coin unless the emblem
 * says it too:
 *   penny vs a silver coin → colour · nickel vs dime or quarter → edge · dime vs quarter → emblem (and size).
 */
export type Cue = "silver" | "copper" | "ridged" | "smooth" | "star" | "sun";
export function cueFor(shown: Coin, said: Coin): Cue {
  if (COIN[shown].metal !== COIN[said].metal) return COIN[shown].metal === "copper" ? "copper" : "silver";
  if (COIN[shown].edge !== COIN[said].edge) return COIN[shown].edge;
  return COIN[shown].emblem === "star" ? "star" : "sun";
}
export const valueLine = (coin: Coin, said: number): string => (isCoin(said) ? `tj.hint.is.${said}.${cueFor(coin, said)}` : "tj.hint.is.50");

/** The first item put in the wrong bag (Packing Time): a fun extra in Need, or a need in Fun extra. */
export function firstWrongSort(ex: Exercise, v: AnswerValue | null): "fun" | "need" | null {
  if (ex.answer.kind !== "match" || !v || typeof v !== "object" || Array.isArray(v)) return null;
  const given = v as Record<string, string>;
  for (const it of ex.answer.items) {
    const t = given[it.id];
    if (t && t !== ex.answer.pairs[it.id]) return ex.answer.pairs[it.id] === "fun" ? "fun" : "need";
  }
  return null;
}
/** How many things went in the right bag on a miss (the state line after the hint). */
export function rightCount(ex: Exercise, v: AnswerValue | null): number {
  if (ex.answer.kind !== "match" || !v || typeof v !== "object" || Array.isArray(v)) return 0;
  const given = v as Record<string, string>;
  const pairs = ex.answer.pairs;
  return Object.keys(pairs).filter((k) => given[k] === pairs[k]).length;
}

/** Toy Fair · enough: the miss. */
export function enoughMiss(T: number, p: number, picked: Outcome): "compare" | "short" {
  if (T < p && picked !== "short") return "short";
  return "compare";
}

/** Split the Jars: what the amount put in the asked jar shows. */
export type SplitMiss = `all.${JarName}` | "equal" | `which.${JarName}` | "few" | "many";
export function splitMiss(ex: Exercise, put: number): SplitMiss {
  const s = splitOf(ex);
  const total = s.n * s.coin;
  const ans = s.parts[s.ask];
  // every coin in the asked jar: the line depends on the jar (content review H3)
  if (put === total) return `all.${s.ask}`;
  const onePart = ans / s.plan[s.ask];
  if (formOf(ex) === "plan") {
    if (s.plan[s.ask] > 1 && put === onePart) return "equal";
    for (const j of JARS) if (j !== s.ask && s.plan[j] > 0 && s.parts[j] !== ans && put === s.parts[j]) return `which.${j}`;
  }
  return put < ans ? "few" : "many";
}

/** Goal Chart (number): the head start ignored (G ÷ R), or a week off (counts the start or misses a week). */
export function goalMiss(ex: Exercise, picked: number): "start" | "weeks" {
  const s = saverOf(ex);
  return goalKindOf(ex) === "start" && picked === s.goal / s.rate ? "start" : "weeks";
}

/** The first-miss line: about the mistake the child just made. */
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (formOf(ex)) {
    case "value":
      return valueLine(coinOf(ex), valueOfId(asString(v)));
    case "most": {
      const picked = coinOfId(asString(v));
      const right = coinOfId(correctOf(ex));
      return right === 10 && picked === 5 ? "tj.hint.size" : `tj.hint.most.${picked}`;
    }
    case "match": {
      const w = firstWrongMatch(ex, v);
      if (!w) return "tj.hint.match";
      return w.card === SPARE ? "tj.hint.is.50" : valueLine(w.coin, w.card);
    }
    case "same":
    case "mixed": {
      const m = countMiss(jarFromParams(ex.params), asNumber(v) ?? 0);
      return m.kind === "coins" ? "tj.hint.coins" : m.kind === "oneStep" ? "tj.hint.mixed" : m.kind === "slip" ? `tj.hint.skip.${m.coin}` : "tj.hint.coins";
    }
    case "buy":
      return "tj.hint.afford";
    case "enough": {
      const T = value(jarFromParams(ex.params));
      return `tj.hint.${enoughMiss(T, ex.params?.price ?? 0, (OUTCOMES as readonly string[]).includes(asString(v)) ? (asString(v) as Outcome) : "some")}`;
    }
    case "more": {
      const T = value(jarFromParams(ex.params));
      return asNumber(v) === T ? "tj.hint.jar" : "tj.hint.price";
    }
    case "sort":
      return firstWrongSort(ex, v) === "need" ? "tj.hint.need" : "tj.hint.fun";
    case "halves":
    case "plan": {
      const m = splitMiss(ex, asNumber(v) ?? 0);
      if (m === "few" || m === "many") return `tj.hint.${formOf(ex) === "halves" ? "half" : "plan"}.${m}`;
      return `tj.hint.${m}`;
    }
    case "goal":
      return goalKindOf(ex) === "race" ? `tj.hint.${raceMiss(ex, asString(v))}` : `tj.hint.${goalMiss(ex, asNumber(v) ?? 0)}`;
  }
}

/**
 * Two savers: picked the one with the bigger head start (who saves less each week), the one who saves more each week
 * (with the smaller head start), "Same week" when one is first, or a name when they tie (content review L3).
 */
export function raceMiss(ex: Exercise, picked: string): "race.start" | "race.rate" | "race.same" | "race" {
  const right = correctOf(ex);
  if (right === "same") return "race.same";
  if (picked === "same") return "race";
  const me = saverOf(ex, picked === "bobbo" ? "a" : "b");
  const other = saverOf(ex, picked === "bobbo" ? "b" : "a");
  return me.start > other.start ? "race.start" : "race.rate";
}

/** Who says a line (the helper on screen matches the voice): Puff for coins and counting, Budge for buying and needs, Rumble for jars and goals. */
export function whoSays(line: string): Who {
  if (/^tj\.(help|hint)\.(afford|enough|more|need|fun|compare|short|price|jar)$/.test(line)) return "budge";
  if (/^tj\.(help|hint)\.(value|size|count|mixed|is\.|most\.|least\.|coins|skip\.|match)/.test(line)) return "puff";
  return "rumble";
}

// ---------------------------------------------------------------- the worked model

/** The worked model's last line: which control to press to finish. */
export function modelTapFor(ex: Exercise): string {
  switch (formOf(ex)) {
    case "match":
    case "sort":
      return "tj.model.ready";
    case "same":
    case "mixed":
      return "tj.model.count";
    case "halves":
    case "plan":
      return "tj.model.coin";
    case "goal":
      return goalKindOf(ex) === "race" ? "tj.model.tap" : "tj.model.weeks";
    default:
      return "tj.model.tap";
  }
}

/**
 * Steps of the worked model: the coins flip one by one (value, most), each coin goes on its card (match), Puff counts
 * every coin, the coins worth the most first (counting), the jar and price bars (Toy Fair), each thing goes in its bag (sort), each part
 * of the plan fills (split), and Rumble jumps week by week (goal).
 */
export function alongStepsFor(ex: Exercise): number {
  switch (formOf(ex)) {
    case "value":
    case "buy":
    case "enough":
      return 1;
    case "most":
      return 3;
    case "match":
    case "sort":
      return 4;
    case "same":
    case "mixed":
      return coinList(jarFromParams(ex.params)).length;
    case "more":
      return 2;
    case "halves":
    case "plan": {
      const s = splitOf(ex);
      return s.plan.save + s.plan.spend + s.plan.share;
    }
    case "goal": {
      if (goalKindOf(ex) === "race") return Math.max(weeksTo(saverOf(ex, "a")), weeksTo(saverOf(ex, "b")));
      return weeksTo(saverOf(ex));
    }
  }
}
/** Rumble says the week number as he jumps (goal); everything else is spoken by the board (amounts) or not at all. */
export const alongSayFor = (ex: Exercise, i: number): number | null => (formOf(ex) === "goal" ? i + 1 : null);

/** Idle help: what to do on this board (it never points at an answer). */
export function idleFor(ex: Exercise): string | undefined {
  switch (formOf(ex)) {
    case "match":
      return "tj.idle.match";
    case "same":
    case "mixed":
      return "tj.idle.count";
    case "buy":
    case "enough":
    case "more":
      return "tj.idle.toy";
    case "sort":
      return "tj.idle.sort";
    case "halves":
    case "plan":
      return "tj.idle.jar";
    case "goal":
      return "tj.idle.goal";
    default:
      return undefined;
  }
}

// ---------------------------------------------------------------- praise

/**
 * Process praise, only for what the child did (it names the coin, the counting step, the plan). After a miss the
 * praise is about using the hint and trying again.
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "attempts">): string[] {
  if (st && st.attempts > 1) return ["tj.praise.again"];
  switch (formOf(ex)) {
    case "value":
      return [coinOf(ex) === 10 ? "tj.praise.size" : `tj.praise.value.${coinOf(ex)}`];
    case "most": {
      return [coinOfId(correctOf(ex)) === 10 ? "tj.praise.size" : "tj.praise.most"];
    }
    case "match":
      return ["tj.praise.match"];
    case "same": {
      const j = jarFromParams(ex.params);
      const c = ([1, 5, 10] as Coin[]).find((k) => j[k] > 0) ?? 1;
      return [`tj.praise.skip.${c}`];
    }
    case "mixed":
      return ["tj.praise.worthmost"];
    case "buy":
    case "enough":
      return ["tj.praise.afford"];
    case "more":
      return ["tj.praise.more"];
    case "sort":
      return ["tj.praise.need"];
    case "halves":
      return ["tj.praise.half"];
    case "plan":
      return ["tj.praise.plan"];
    case "goal": {
      const gk = goalKindOf(ex);
      return [gk === "start" ? "tj.praise.start" : gk === "race" ? "tj.praise.race" : "tj.praise.weeks"];
    }
  }
}

/** For boards and tests: the toy and price an option shows. */
export const toyPick = (ex: Exercise, id: string) => toyOfOption(optionOf(ex, id));
