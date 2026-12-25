import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import {
  type Game, type Mode, fmt, gameOf, interestByYear, itemName, modeOf, p, simpleInterest, sumOf, thingName, toCents, unitPrice, walkMonth,
} from "./logic";
import {
  BANK_ITEMS, IDEAS, PLAN_NAME, TARGET_NAME, WEEKLY, available, biggest, fitsOf, fixOf, grossSlips, interestSlips, leftSlips, lowestTag, monthOf, saleOf, shelfOf, shortSlips,
  surpriseOf, surpriseWalk, takehomeSlips, totalSlips, weeklyAfter, weeklyOf, availableAfter,
} from "./generator";
import voice from "./voice.json";

/**
 * Helpers (Budge for pay, budgets and prices; Brix for the storm; Hoot for interest and banks), praise and worked
 * models — pure, unit-tested. Round-start lines explain the METHOD of the item's idea (each inner game the first time
 * it appears in a round, and each idea new at the item's level, via `explainKey`). First-miss lines are diagnosed from
 * the wrong answer (`diagnose`): each names the likely misconception and points at the method without giving the
 * answer, and never fits a wrong option. The second miss shows `modelSteps(ex)`, one line per runner step.
 */
type Ex = Pick<Exercise, "params" | "answer">;
const P = p;

/** The ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Ex): string[] {
  const mode = modeOf(ex);
  const lv = P(ex, "lv");
  switch (mode) {
    case "fits": return P(ex, "sv") === 1 ? ["fits", "savefirst"] : ["fits"];
    case "fix": return P(ex, "l2") === 1 ? ["fix"] : ["fix", "savefirst"];
    case "left": return ["savefirst"];
    case "unit": return P(ex, "n") === 3 ? ["unit", "unit3"] : ["unit"];
    case "fund": case "short": case "surprise": return ["emergency"];
    case "interest": case "total": case "payer": return ["interest"];
    case "bank": case "where": return ["banks"];
    default: void lv; return [mode];
  }
}
/** Help line id per idea (the spec's names, J3.7, plus the finale's calendar lines). */
export const IDEA_LINE: Record<string, string> = {
  gross: "bu.help.hours", enough: "bu.help.calendar", takehome: "bu.help.pay", fits: "bu.help.budget", fix: "bu.help.fix", savefirst: "bu.help.save",
  leftover: "bu.help.monthend", unit: "bu.help.unit", unit3: "bu.help.unit", sale: "bu.help.sale", emergency: "bu.help.emergency", oppcost: "bu.help.choice",
  interest: "bu.help.interest", banks: "bu.help.banks",
};
const IDEA_ORDER = ["gross", "enough", "takehome", "fits", "fix", "savefirst", "leftover", "unit", "unit3", "sale", "emergency", "oppcost", "interest", "banks"];
/** GameRunner `helper.explainKey`: each inner game the first time it appears in a round, and each idea new at the item's level (once per game). */
export function explainKey(ex: Ex): string {
  const fresh = IDEAS[P(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${gameOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}
/** Explanation line: the idea new at the item's level (the latest one if several), else the item's own most specific idea. */
export function explainFor(ex: Ex): string {
  const ideas = ideasOfItem(ex);
  const fresh = IDEAS[P(ex, "lv")] ?? [];
  const isNew = ideas.filter((i) => fresh.includes(i)).sort((a, b) => IDEA_ORDER.indexOf(b) - IDEA_ORDER.indexOf(a));
  if (isNew.length) return IDEA_LINE[isNew[0]!]!;
  const mode = modeOf(ex);
  if (mode === "left") return "bu.help.save";
  if (mode === "fix") return "bu.help.fix";
  if (mode === "short" || mode === "surprise") return "bu.help.emergency";
  const own = [...ideas].sort((a, b) => IDEA_ORDER.indexOf(b) - IDEA_ORDER.indexOf(a));
  return IDEA_LINE[own[0]!] ?? "bu.help.pay";
}

/** The value (dollars, as typed) and misconception of each typical keypad slip. */
export function keypadSlips(ex: Pick<Exercise, "params">): { value: number; why: string }[] {
  const c = (xs: { value: number; why: string }[]) => xs.map((x) => ({ value: x.value / 100, why: x.why }));
  switch (modeOf(ex)) {
    case "gross": return grossSlips({ h: P(ex, "h"), r: P(ex, "r") / 100 }).map((x) => ({ value: x.value, why: x.why }));
    case "takehome": return c(takehomeSlips({ g: P(ex, "g"), d: P(ex, "d") }));
    case "left": return c(leftSlips({ pay: P(ex, "pay"), s: P(ex, "s"), home: P(ex, "home"), food: P(ex, "food"), boat: P(ex, "boat") }));
    case "short": return c(shortSlips({ repair: P(ex, "rp"), em: P(ex, "em") }));
    case "interest": return c(interestSlips({ P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") }));
    case "total": return c(totalSlips({ P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") }));
    default: return [];
  }
}

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const a = ex.answer;
  if (a.kind === "numeric") {
    const n = typeof value === "number" ? toCents(value) : NaN;
    return keypadSlips(ex).find((s) => toCents(s.value) === n)?.why ?? null;
  }
  const v = typeof value === "string" ? value : "";
  if (a.kind !== "choice" || v === a.correct || !a.options.some((o) => o.id === v)) return null;
  switch (modeOf(ex)) {
    case "fits": return "over";
    case "unit": {
      if (v === "same") return "same";
      const s = shelfOf(ex), k = Number(v.slice(1));
      return k === biggest(s) ? "bigger" : k === lowestTag(s) ? "tag" : "unit";
    }
    case "sale": return v === "sale" ? "sale" : v === "regular" ? "regular" : "same";
    case "fund": return v === "food" ? "food" : "goal";
    case "oppcost": return v === "chosen" ? "chosen" : "nothing";
    case "payer": return v === "budge" ? "payer" : "nobody";
    case "bank": return BANK_ITEMS[P(ex, "q")]?.hint[v] ?? null;
    case "enough": return "weeks";
    case "fix": return v === "small" ? "short" : P(ex, "l2") === 1 ? "more" : "rule";
    case "leftover": return "leftover";
    case "surprise": return v === "small" ? "short" : "rule";
    case "where": return v === "jar" ? "jar" : "leftover";
    default: return null;
  }
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `bu.hint.${d}` : explainFor(st.exercise);
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "add", "hour", "gross", "deduct", "donly", "over", "savefirst", "spent", "missed", "leftover", "bigger", "tag", "unit", "sale", "regular", "same",
  "food", "goal", "gap", "chosen", "nothing", "years", "total", "percent", "addback", "payer", "nobody", "insured", "jar", "cu", "limit", "stillhers",
  "accounts", "short", "rule", "more", "weeks",
];

/** After a fix, the praise names what was fixed, in that inner game's own words. */
export const FIXED_PRAISE: Record<Game, string> = { payday: "payday", envelopes: "envelopes", bestbuy: "bestbuy", storm: "storm", choice: "choice", seed: "seed", review: "review" };
/** Praise the process the item needed (never speed or ability), chosen from the item and the state. */
export function praiseFor(ex: Ex, st?: Pick<ExerciseState, "hintStage" | "attempts">): string[] {
  if (st?.hintStage === 2) return ["bu.praise.model"];
  if (st && st.attempts > 1) return [`bu.praise.fixed.${FIXED_PRAISE[gameOf(ex)]}`];
  const mode: Mode = modeOf(ex);
  const line: Record<Mode, string> = {
    gross: "bu.praise.multiply", takehome: "bu.praise.takehome", fits: "bu.praise.fits", left: "bu.praise.savefirst", unit: "bu.praise.unit", sale: "bu.praise.sale",
    fund: "bu.praise.fund", short: "bu.praise.gap", oppcost: "bu.praise.cost", interest: "bu.praise.interest", total: "bu.praise.total", payer: "bu.praise.payer",
    bank: "bu.praise.banks", enough: "bu.praise.enough", fix: "bu.praise.plan", leftover: "bu.praise.leftover", surprise: "bu.praise.plan", where: "bu.praise.where",
  };
  return [line[mode]];
}

/** The method card shown on the board after a first miss. */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "gross": return "Every hour earns the same pay. Hours worked × pay for one hour = pay.";
    case "takehome": return "Deductions come out of the pay. Take-home pay = pay before deductions − deductions.";
    case "fits": return "Add up each plan's envelopes. A plan fits when its total is no more than the pay.";
    case "left": return "Savings come out first. Then take away Home, Food and Boat. What's left goes to Fun.";
    case "unit": return "Price for one = pack price ÷ how many are in the pack. The lowest price for one is the better value.";
    case "sale": return "Sale price for one = sale price ÷ how many you get. Compare it with the regular price for one.";
    case "fund": return "Each envelope has a job. Food is for food and Save is for the telescope. Surprises come from the Emergency envelope.";
    case "short": return "How much more = the repair cost − what the emergency fund holds.";
    case "oppcost": return "The Fun money can pay for only one of them. The opportunity cost is the thing given up.";
    case "interest": return "Simple interest = money saved × rate ÷ 100 × years. The same amount every year.";
    case "total": return "First the interest: money × rate ÷ 100 × years. Then add it to the money saved.";
    case "payer": return "A bank pays savers interest for keeping their money there.";
    case "bank": return "Deposits at insured banks and credit unions are protected, up to a limit, even if the bank closes. Cash at home isn't.";
    case "enough": return "Add up all four weeks (4 × each week's spending). Then compare the total with the pay.";
    case "fix": return P(ex, "l2") === 1
      ? "For each change, work out the new spending for 4 weeks and compare it with the pay. Only one makes every week covered."
      : "Savings stay saved. For each change, work out 4 weeks of spending and compare it with the money after savings.";
    case "leftover": return "Money left at the end of the month doesn't vanish. It's still Budge's.";
    case "surprise": return "Surprises come from the Emergency envelope. The Save envelope stays saved, and a small cut may not cover the repair.";
    case "where": return "A jar at home earns no interest, and leftover money doesn't disappear. Insured savings are protected and earn interest.";
  }
}

/** Worked model (second miss): one line per runner step, with the answer in place. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "gross": {
      const h = P(ex, "h"), r = P(ex, "r");
      return [`${h} hours, ${fmt(r)} for each hour.`, `${h} × ${fmt(r)} = ${fmt(h * r)}.`];
    }
    case "takehome": {
      const g = P(ex, "g"), d = P(ex, "d");
      return [`Pay before deductions: ${fmt(g)}. Deductions come out: ${fmt(d)}.`, `${fmt(g)} − ${fmt(d)} = ${fmt(g - d)}.`];
    }
    case "fits": {
      const f = fitsOf(ex);
      return [...f.plans.map((pl, j) => `${PLAN_NAME[j]}: ${(f.save ? pl : pl.slice(1)).map(fmt).join(" + ")} = ${fmt(sumOf(pl))} ${sumOf(pl) <= f.pay ? "≤" : ">"} ${fmt(f.pay)} ${sumOf(pl) <= f.pay ? "✓" : "✗"}`), `${PLAN_NAME[f.right]} fits the pay.`];
    }
    case "left": {
      const pay = P(ex, "pay"), s = P(ex, "s"), h = P(ex, "home"), f = P(ex, "food"), b = P(ex, "boat");
      return [`Savings first: ${fmt(pay)} ÷ 10 = ${fmt(s)}. ${fmt(pay)} − ${fmt(s)} = ${fmt(pay - s)}.`, `${fmt(pay - s)} − ${fmt(h)} − ${fmt(f)} − ${fmt(b)} = ${fmt(pay - s - h - f - b)} for Fun.`];
    }
    case "unit": {
      const s = shelfOf(ex);
      const u = s.packs.map((pk) => unitPrice(pk.price, pk.count));
      const best = u.indexOf(Math.min(...u));
      return [...s.packs.map((pk, k) => `${pk.count} ${itemName(s.item, pk.count)}: ${fmt(pk.price)} ÷ ${pk.count} = ${fmt(u[k]!)} for one.`), `The lowest price for one: the ${s.packs[best]!.count}-pack.`];
    }
    case "sale": {
      const s = saleOf(ex), one = unitPrice(s.x, s.k);
      const verdict = one < s.u ? "The sale is the better deal." : one > s.u ? "The regular price is the better deal." : "They cost the same for one.";
      return [`Sale: ${fmt(s.x)} ÷ ${s.k} = ${fmt(one)} for one.`, `Regular: ${fmt(s.u)} for one. ${verdict}`];
    }
    case "fund": return [`The repair is a surprise: ${fmt(P(ex, "rp"))}.`, `The Emergency envelope (${fmt(P(ex, "em"))}) is for surprises. Food and Save keep their jobs.`];
    case "short": {
      const rp = P(ex, "rp"), em = P(ex, "em");
      return [`Repair ${fmt(rp)}; the emergency fund has ${fmt(em)}.`, `${fmt(rp)} − ${fmt(em)} = ${fmt(rp - em)} more.`];
    }
    case "oppcost": return [`The Fun money (${fmt(P(ex, "pr"))}) can buy only one thing.`, `Budge chose the ${thingName(P(ex, "a"))}, so she gave up the ${thingName(P(ex, "b"))}.`];
    case "interest": case "total": {
      const Pp = P(ex, "P"), r = P(ex, "r"), t = P(ex, "t");
      const y = simpleInterest(Pp, r, 1), I = simpleInterest(Pp, r, t);
      const out = [`One year: ${fmt(Pp)} × ${r} ÷ 100 = ${fmt(y)}.`, t === 1 ? `1 year: ${fmt(I)} of interest.` : `${t} years × ${fmt(y)} = ${fmt(I)} of interest.`];
      if (mode === "total") out.push(`${fmt(Pp)} + ${fmt(I)} = ${fmt(Pp + I)}.`);
      return out;
    }
    case "payer": return ["Budge's money is kept at the bank.", "So the bank pays Budge interest."];
    case "bank": {
      const b = BANK_ITEMS[P(ex, "q")]!;
      return ["Deposits at insured banks and credit unions are protected, up to a limit.", `So: ${b.options.find(([i]) => i === b.correct)![1]}.`];
    }
    case "enough": {
      const pay = P(ex, "pay"), w = P(ex, "wk");
      const verdict = pay > 4 * w ? "Enough, with some left over." : pay === 4 * w ? "Exactly enough." : "Not enough: the plan needs a change.";
      return [`4 weeks × ${fmt(w)} = ${fmt(4 * w)}.`, `Pay ${fmt(pay)} ${pay > 4 * w ? ">" : pay === 4 * w ? "=" : "<"} ${fmt(4 * w)}. ${verdict}`];
    }
    case "fix": {
      const x = fixOf(ex);
      const A = available(x);
      const line = (c: "works" | "small" | "other") => {
        const W = weeklyAfter(x, c), A2 = availableAfter(x, c);
        return `4 × ${fmt(W)} = ${fmt(4 * W)} ${4 * W <= A2 ? "≤" : ">"} ${fmt(A2)}`;
      };
      const out = [x.save ? `Money after savings: ${fmt(x.pay)} − ${fmt(x.save)} = ${fmt(A)}.` : `Money for the month: ${fmt(A)}.`];
      out.push(`Cut ${TARGET_NAME[x.target]} by ${fmt(x.small)}: ${line("small")} ✗`);
      out.push(x.level2 ? `Spend more: ${line("other")} ✗` : "Use the savings: breaks \"savings stay saved\" ✗");
      out.push(`Cut ${TARGET_NAME[x.target]} by ${fmt(x.works)}: ${line("works")} ✓`);
      return out;
    }
    case "leftover": return [`${fmt(P(ex, "end"))} is left after week 4.`, "It's still Budge's: she can save it or use it next month."];
    case "surprise": {
      const x = surpriseOf(ex);
      const w = surpriseWalk(x, "small").runsOut;
      return [
        `A smaller fun budget saves only ${fmt(x.cut)}: the money still runs out in week ${w} ✗`,
        `The Save envelope stays saved ✗`,
        `The Emergency envelope (${fmt(x.em)}) covers the ${fmt(x.repair)} repair, and every week is covered ✓`,
      ];
    }
    case "where": return ["A jar earns no interest, and money doesn't disappear.", `The seed bank: ${fmt(P(ex, "end"))} is protected and earns interest ✓`];
  }
}

/** The calendar walk the board shows (current plan, or after a chosen change), for every finale mode. */
export function calendarFor(ex: Ex, choice: string | null = null) {
  const mode = modeOf(ex);
  const x = monthOf(ex);
  if (mode === "enough") {
    const pay = P(ex, "pay"), w = P(ex, "wk");
    return walkMonth(pay, w);
  }
  if (mode === "fix") {
    const f = fixOf(ex);
    if (choice === "works" || choice === "small" || choice === "other") return walkMonth(availableAfter(f, choice), weeklyAfter(f, choice));
    return walkMonth(available(f), weeklyOf(f));
  }
  if (mode === "surprise") {
    const s = surpriseOf(ex);
    if (choice === "fund" || choice === "save" || choice === "small") return surpriseWalk(s, choice);
    return walkMonth(available(s), weeklyOf(s), { week: s.week, amount: s.repair });
  }
  return walkMonth(available(x), weeklyOf(x));
}
export { WEEKLY, interestByYear };

/** The spoken line for the worked model. */
export const modelLineFor = (ex: Pick<Exercise, "params">) => (modeOf(ex) === "fits" || modeOf(ex) === "unit" ? "bu.model.table" : "bu.model");

/** Who speaks a helper line (its voice-line speaker): Budge, Brix or Hoot; the helper drawn on screen follows it. */
export type Who = "hoot" | "brix" | "budge";
const SPEAKER = voice.lines as Record<string, { speaker?: string }>;
export const helperFor = (line: string | undefined): Who => {
  const s = line ? SPEAKER[line]?.speaker : undefined;
  return s === "brix" || s === "budge" ? s : "hoot";
};
