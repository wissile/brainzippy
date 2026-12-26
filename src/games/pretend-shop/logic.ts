import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import {
  BAGS, COINS, SITUATION, artKind, bagOf, coinOf, jarOf, modeOf, nOf, packNeeds, packSceneOf, priceOf, situationOf, sortKindsOf, targetCoin, thingOf,
  type Coin, type Mode, type PackScene, type Situation, type Thing,
} from "./generator";

/**
 * What Puff (the helper) and Budge (the host) say, per inner game, and the diagnosis of typical wrong answers. Pure: no
 * React, no audio. Every hint line belongs to one inner game and fits what is on the board at that moment (hint lines
 * carry no words from the item: the runner passes only numbers to helper lines, so a friend is never named in a hint).
 *  - explainFor: the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:    a clue after the first miss, chosen from the wrong answer (named misconceptions in the world doc)
 *  - praiseFor:  process praise for what the child actually did (a modelled-answer line after the worked model)
 *  - rightAnswers: an independent checker (unit-tested: every item has exactly one right answer)
 */
const asMap = (v: AnswerValue | null): Record<string, string> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : {});

// ---------------------------------------------------------------- diagnosis (wrong answer → misconception)

/** Penny Pay: too few pennies on the counter (stopped early), or more than dots (didn't stop). */
export function payMiss(ex: Exercise, value: AnswerValue | null): "fewer" | "more" {
  return typeof value === "number" && value > nOf(ex) ? "more" : "fewer";
}
/** Saving Jar: counted the full spaces, counted every space, or another count (off by one). */
export function jarMiss(ex: Exercise, value: AnswerValue | null): "full" | "all" | "touch" {
  const { m, f } = jarOf(ex);
  if (value === f && f !== m - f) return "full";
  if (value === m) return "all";
  return "touch";
}
/** Counting (a friend's purse, Closing Time): pennies not all touched before answering, or all touched but another number picked. */
export function countMiss(ex: Exercise, touched: number | undefined): "touch" | "last" {
  return (touched ?? 0) >= nOf(ex) ? "last" : "touch";
}
/**
 * Coin Sort · name: the coin picked instead of the one asked for. The clue says how the picked coin looks (never its
 * name, so a nickel or dime is never named before level 6 teaches it) and one look only the asked coin has.
 */
export function namePicked(ex: Exercise, value: AnswerValue | null): Coin {
  const a = ex.answer;
  const o = a.kind === "choice" ? a.options.find((x) => x.id === value) ?? a.options.find((x) => x.id !== a.correct) : undefined;
  return coinOf(o?.art);
}
/** Coin Sort · sort: the first coin in a place that isn't its own (the clue is about that coin). */
export function sortMiss(ex: Exercise, value: AnswerValue | null): Coin {
  const a = ex.answer;
  if (a.kind !== "match") return "penny";
  const got = asMap(value);
  const wrong = a.items.find((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]) ?? a.items[0]!;
  return coinOf(wrong.art);
}
/** Picnic Packing · pack: a need put with the fun extras, or a fun extra put with the needs. */
export function packMiss(ex: Exercise, value: AnswerValue | null): "need" | "extra" {
  const a = ex.answer;
  if (a.kind !== "match") return "need";
  const got = asMap(value);
  const wrong = a.items.filter((it) => got[it.id] !== undefined && got[it.id] !== a.pairs[it.id]);
  return wrong.some((it) => a.pairs[it.id] === "need") || wrong.length === 0 ? "need" : "extra";
}

// ---------------------------------------------------------------- helper lines

/** Which kind of item an exercise is (Puff explains each kind the first time it appears in a round). Four-coin items are their own kind. */
export function innerGameKey(ex: Exercise): string {
  const m = modeOf(ex);
  if (m === "sort" || m === "name") return `${m}${sortKindsOf(ex)}`;
  return m;
}
const EXPLAIN: Record<string, string> = {
  pay: "ps.help.pay",
  purse: "ps.help.purse",
  sort2: "ps.help.coins",
  sort4: "ps.help.coins4",
  name2: "ps.help.name",
  name4: "ps.help.name4",
  buy: "ps.help.enough",
  jar: "ps.help.save",
  need: "ps.help.need",
  pack: "ps.help.pack",
  count: "ps.help.count",
};
export const explainFor = (ex: Exercise): string => EXPLAIN[innerGameKey(ex)] ?? "ps.help.pay";

/** The first-miss line. `touched`: how many pennies the child touched on a counting board before answering (the board tells). */
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">, touched?: number): string {
  const ex = s.exercise;
  const v = s.lastAnswer;
  switch (modeOf(ex)) {
    case "pay":
      return `ps.hint.${payMiss(ex, v)}`;
    case "purse":
      return `ps.hint.purse.${countMiss(ex, touched)}`;
    case "count":
      return `ps.hint.count.${countMiss(ex, touched)}`;
    case "sort":
      return `ps.hint.sort${sortKindsOf(ex)}.${sortMiss(ex, v)}`;
    case "name":
      return `ps.hint.name.${targetCoin(ex)}.${namePicked(ex, v)}`;
    case "buy":
      return "ps.hint.enough";
    case "jar":
      return `ps.hint.${jarMiss(ex, v)}`;
    case "need":
      return `ps.hint.need.${situationOf(ex)}`;
    case "pack":
      return packMiss(ex, v) === "need" ? `ps.hint.pack.need.${packSceneOf(ex)}` : "ps.hint.pack.extra";
  }
}

/**
 * Praise only for what the child really did: after the worked model (second miss) the child followed it, so the line
 * says so; otherwise one line per kind, naming the step every child took for that kind (and the round's state: the coin
 * named, the situation, whether the purse had just enough pennies or some left over).
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "hintStage">): string[] {
  if (st?.hintStage === 2) return ["ps.praise.model"];
  switch (modeOf(ex)) {
    case "pay":
      return [nOf(ex) === 1 ? "ps.praise.pay.one" : "ps.praise.pay"];
    case "purse":
      return ["ps.praise.purse"];
    case "count":
      return ["ps.praise.count"];
    case "sort":
      return [sortKindsOf(ex) === 2 ? "ps.praise.sort2" : "ps.praise.sort4"];
    case "name":
      return [`ps.praise.name.${targetCoin(ex)}`];
    case "buy": {
      const k = ex.params?.k ?? 0;
      return [(ex.params?.price ?? 0) === k ? "ps.praise.enough.exact" : "ps.praise.enough.left"];
    }
    case "jar":
      return [jarOf(ex).m - jarOf(ex).f === 1 ? "ps.praise.save.one" : "ps.praise.save"];
    case "need":
      return [`ps.praise.need.${situationOf(ex)}`];
    case "pack":
      return [`ps.praise.pack.${packSceneOf(ex)}`];
  }
}

/** Idle help, per item kind: what to press. */
export function idleFor(ex: Exercise): string {
  switch (modeOf(ex)) {
    case "pay":
      return "ps.idle";
    case "purse":
    case "count":
      return "ps.idle.count";
    case "sort":
      return "ps.idle.sort";
    case "pack":
      return "ps.idle.pack";
    default:
      return "ps.idle.pick";
  }
}

/** Built-up answers checked with a button in the tray (Pay or the green Ready), vs one direct pick. */
export const usesTray = (ex: Pick<Exercise, "params">): boolean => {
  const m = modeOf(ex);
  return m === "pay" || m === "sort" || m === "pack";
};
export const usesReady = (ex: Pick<Exercise, "params">): boolean => {
  const m = modeOf(ex);
  return m === "sort" || m === "pack";
};

/** The line after the worked model: what to press now (only ever a control that can be pressed at that moment). */
export function modelTapFor(ex: Exercise): string {
  const m: Mode = modeOf(ex);
  if (m === "pay") return "ps.hint.payTap";
  if (m === "sort" || m === "pack") return "ps.hint.readyTap";
  if (m === "need") return `ps.model.need.${situationOf(ex)}`;
  if (m === "name") return `ps.model.name.${targetCoin(ex)}`;
  if (m === "buy") return "ps.model.buy";
  return "ps.hint.cardTap";
}

/** Steps of the worked example on the board: pennies placed one per dot, pennies or empty jar spaces touched one by one, things carried one by one. */
export function alongStepsFor(ex: Exercise): number {
  const m = modeOf(ex);
  if (m === "pay" || m === "purse" || m === "count") return nOf(ex);
  if (m === "jar") {
    const { m: spaces, f } = jarOf(ex);
    return spaces - f;
  }
  const a = ex.answer;
  if (a.kind === "match") return a.items.length;
  return 0;
}
/** Counting steps say their number (Puff counts aloud); carried coins and things are pictures, so no number. */
export function alongSayFor(ex: Exercise, i: number): number | null {
  const m = modeOf(ex);
  return m === "pay" || m === "purse" || m === "count" || m === "jar" ? i + 1 : null;
}

// ---------------------------------------------------------------- the checker (independent of the generator's answer key)

/** Things that could also do a situation's job (the need, plus every extra excluded for that reason). */
export const meetsJob = (s: Situation): readonly Thing[] => [SITUATION[s].need, ...SITUATION[s].excluded];
const packMeets = (p: PackScene): readonly Thing[] => (p === "rainmud" ? [...meetsJob("rain"), ...meetsJob("muddy")] : meetsJob(p));

/**
 * Every answer the rules accept, worked out from what is drawn (the tag's dots, the purse's pennies, the coins' kinds, the
 * jar's spaces, the situation's job), not from the generator's answer key. A choice item returns option ids (or numbers);
 * a match item returns, per item, every target it may go to.
 */
export function rightAnswers(ex: Exercise): { picks?: (string | number)[]; perItem?: Record<string, string[]> } {
  const a = ex.answer;
  const m = modeOf(ex);
  switch (m) {
    case "pay": {
      // a penny for each dot: the counts 1..purse that leave no dot empty and no penny without a dot
      const purse = ex.params?.purse ?? 0;
      return { picks: Array.from({ length: purse }, (_, i) => i + 1).filter((c) => c === nOf(ex)) };
    }
    case "purse":
    case "count":
    case "jar": {
      if (a.kind !== "number" || !a.choices) return { picks: [] };
      const target = m === "jar" ? jarOf(ex).m - jarOf(ex).f : nOf(ex);
      return { picks: a.choices.filter((c) => c === target) };
    }
    case "buy": {
      if (a.kind !== "choice") return { picks: [] };
      const k = ex.params?.k ?? 0;
      return { picks: a.options.filter((o) => artKind(o.art) === "t" && priceOf(o.art) <= k).map((o) => o.id) };
    }
    case "name": {
      if (a.kind !== "choice") return { picks: [] };
      return { picks: a.options.filter((o) => coinOf(o.art) === targetCoin(ex)).map((o) => o.id) };
    }
    case "need": {
      if (a.kind !== "choice") return { picks: [] };
      const ok = meetsJob(situationOf(ex));
      return { picks: a.options.filter((o) => ok.includes(thingOf(o.art))).map((o) => o.id) };
    }
    case "sort": {
      if (a.kind !== "match") return { perItem: {} };
      return { perItem: Object.fromEntries(a.items.map((it) => [it.id, a.targets.filter((t) => coinOf(t.art) === coinOf(it.art)).map((t) => t.id)])) };
    }
    case "pack": {
      if (a.kind !== "match") return { perItem: {} };
      const scene = packSceneOf(ex);
      const needs = packNeeds(scene);
      const meets = packMeets(scene);
      return {
        perItem: Object.fromEntries(a.items.map((it) => {
          const t = thingOf(it.art);
          // a thing that could do the job but isn't the scene's need would be arguable: it has no right bag (never dealt)
          if (!needs.includes(t) && meets.includes(t)) return [it.id, []];
          return [it.id, a.targets.filter((tg) => bagOf(tg.art) === (needs.includes(t) ? "need" : "extra")).map((tg) => tg.id)];
        })),
      };
    }
  }
}
export { BAGS, COINS };
