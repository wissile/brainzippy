import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { FUTURE_ITEMS, RECORD_ITEMS, WASTED_ITEMS, WHY_ITEMS } from "./data";
import {
  BIKE_POOL, CARD_POOL, COMPARE_POOL, IDEAS, KIND_NAME, MIXES, MIX_POOL, PLANTERS, ROWS, type Row, SAVERS, SAVE_POOL, STORM_POOL, bikeAnswer, bikeValues, claimSlips, compareSlips, costSlips,
  earlyMoreSlips, earlyTable, frostDrop, gapSlips, gapTree, growsAnswer, interestSlips, mixMiss, mixStats, monthSlips, phraseKind, plansMoreSlips, plansWalks, premiumSlips, rightMix, rowAnswer, rowsOf, saveValues,
  storyAt, stormValues, worstOf, yearSlips,
} from "./generator";
import {
  KINDS, type Mode, borrowCost, claimPays, fmt, fmtD, fmtW, gameOf, gap, growExact, modeOf, monthInterestExact, p, premiumExact, signed, simpleExact, sum, toCents,
} from "./logic";

/**
 * Helpers (Rumble explains growth, orchards, borrowing and the club; Fenn explains offers), praise and worked models —
 * pure, unit-tested. Round-start lines explain the METHOD of the item's idea (each inner game the first time it appears
 * in a round, and each idea new at the item's level, via `explainKey`). First-miss lines are diagnosed from the wrong
 * answer (`diagnose`): each names the likely mix-up and points at the method without giving the answer, and never fits
 * a wrong option. The second miss shows `modelSteps(ex)`, one line per runner step, with the answer in place.
 */
type Ex = Pick<Exercise, "params" | "answer">;
const P = p;

/** The ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Ex): string[] {
  const mode = modeOf(ex);
  switch (mode) {
    case "interest": case "year": case "compare": return ["compound"];
    case "early": case "earlyMore": return ["early"];
    case "cost": return ["borrow"];
    case "month": return ["apr"];
    case "plans": case "plansMore": return ["minimum"];
    case "grows": return ["hardest"];
    case "record": return ["record"];
    case "bumpy": case "future": return ["risk"];
    case "frost": case "why": return ["spread"];
    case "premium": case "wasted": return ["premium"];
    case "claim": return P(ex, "under") ? ["hardest"] : ["claim"];
    case "flags": case "act": return ["flags"];
    case "plan": return ["compound", "borrow", "risk", "premium", "flags"].slice(0, P(ex, "rows", 1));
  }
}
/** Help line per idea (spec J4.7 names kept). */
export const IDEA_LINE: Record<string, string> = {
  compound: "oc.help.compound", early: "oc.help.early", borrow: "oc.help.borrow", apr: "oc.help.apr", minimum: "oc.help.minimum", record: "oc.help.record",
  risk: "oc.help.risk", spread: "oc.help.mix", premium: "oc.help.insure", claim: "oc.help.claim", flags: "oc.help.scam",
};
const MODE_LINE: Partial<Record<Mode, string>> = { grows: "oc.help.grows", claim: "oc.help.claimUnder", plan: "oc.help.plan" };
/** GameRunner `helper.explainKey`: each inner game the first time it appears in a round, and each idea new at the item's level. */
export function explainKey(ex: Ex): string {
  const fresh = IDEAS[P(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length && modeOf(ex) !== "plan" ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}
/** Explanation line: the plan's own line; else the idea new at the item's level, else the item's own idea. */
export function explainFor(ex: Ex): string {
  const mode = modeOf(ex);
  if (mode === "plan") return "oc.help.plan";
  if (MODE_LINE[mode] && (mode !== "claim" || P(ex, "under"))) return MODE_LINE[mode]!;
  return IDEA_LINE[ideasOfItem(ex)[0]!] ?? "oc.help.compound";
}

/** The value and misconception of each typical keypad slip (cents, or baskets for a gap), for diagnosis and tests. */
export function keypadSlips(ex: Pick<Exercise, "params">): { value: number; why: string }[] {
  const m = modeOf(ex);
  switch (m) {
    case "interest": return interestSlips(P(ex, "P"), P(ex, "r"), P(ex, "t"));
    case "year": return yearSlips(P(ex, "P"), P(ex, "r"), P(ex, "t"));
    case "compare": return compareSlips({ P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") as 2 | 3 });
    case "earlyMore": return earlyMoreSlips({ D: P(ex, "D"), r: P(ex, "r") });
    case "cost": return costSlips({ B: P(ex, "B"), M: P(ex, "M"), n: P(ex, "n") });
    case "month": return monthSlips({ B: P(ex, "B"), apr: P(ex, "apr") });
    case "plansMore": return plansMoreSlips({ B: P(ex, "B"), apr: P(ex, "apr"), fast: P(ex, "fast"), slow: P(ex, "slow") });
    case "premium": return premiumSlips({ n: P(ex, "n"), k: P(ex, "k"), C: P(ex, "C") });
    case "claim": return claimSlips({ R: P(ex, "R"), D: P(ex, "D") });
    case "bumpy": { const s = storyAt(P(ex, "s")); return P(ex, "v") === 2 ? gapSlips(s, KINDS[P(ex, "k")]!) : []; }
    default: return [];
  }
}
/** A typed value in the item's own unit: cents for money, baskets for a gap. */
const typedUnit = (ex: Ex, v: number) => (modeOf(ex) === "bumpy" ? Math.round(v) : toCents(v));
const asMatch = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);

/** The first row of the plan that doesn't meet its rule, with its hint key (null when every row does). */
export function planMiss(ex: Ex, value: unknown): { row: Row; why: string } | null {
  const v = asMatch(value);
  if (!v) return null;
  for (const row of rowsOf(ex)) {
    const pick = (v[row] ?? "").split(".")[1] ?? "";
    if (pick === rowAnswer(row, ex)) continue;
    return { row, why: rowWhy(ex, row, pick) };
  }
  return null;
}
function rowWhy(ex: Ex, row: Row, pick: string): string {
  switch (row) {
    case "save": return "goal";
    case "bike": {
      const x = BIKE_POOL[P(ex, "bk")]!;
      return pick === "save" ? "deadline" : bikeValues(x).saveMonth <= x.d ? "saveFirst" : "cost";
    }
    case "mix": {
      // the limit is checked first, and the hint names the story where the mix breaks it (matching the row card)
      const x = MIX_POOL[P(ex, "mx")]!, mm = mixMiss(x, x.mixes[Number(pick)] ?? 0);
      return mm?.rule === "limit" ? `floor.${mm.story}` : "mixgoal";
    }
    case "storm": return pick === "deluxe" ? "budget" : "storm";
    case "offer": return "reply";
  }
}

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const a = ex.answer;
  if (a.kind === "numeric") {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const n = typedUnit(ex, value);
    if (mode === "claim" && P(ex, "under") && n > 0) return "under";
    return keypadSlips(ex).find((s) => s.value === n)?.why ?? null;
  }
  if (a.kind === "set") {
    const picked = Array.isArray(value) ? (value as string[]) : [];
    if (picked.some((id) => !a.correct.includes(id))) return "neutral";
    // name the kind of the first red flag still missed (a promise, a rush, a crowd, a stranger, a secret, a strange way to pay)
    const missed = a.correct.find((id) => !picked.includes(id));
    return missed ? `flags.${phraseKind(ex, missed)}` : null;
  }
  if (a.kind === "match") return planMiss(ex, value)?.why ?? null;
  const v = typeof value === "string" ? value : "";
  if (a.kind !== "choice" || v === a.correct) return null;
  switch (mode) {
    case "early": return "early";
    case "plans": return "minimum";
    case "grows": return { grows: "grow", same: "equal", slow: "shrink" }[growsAnswer({ B: P(ex, "B"), apr: P(ex, "apr"), pay: P(ex, "pay") })];
    case "record": return RECORD_ITEMS[P(ex, "v")]!.wrong[Number(v.slice(1))]?.hint ?? "score";
    case "bumpy": {
      if (P(ex, "v") === 1) return "total";
      const w = worstOf(storyAt(P(ex, "s")));
      return v === `s${w.best}` ? "bestworst" : "lowest";
    }
    case "future": return FUTURE_ITEMS[P(ex, "v")]!.wrong[Number(v.slice(1))]?.hint ?? "past";
    case "frost": return "basket";
    case "plan": return planMiss(ex, { save: v })?.why ?? null;
    case "why": return WHY_ITEMS[P(ex, "v")]!.wrong[Number(v.slice(1))]?.hint ?? "mix";
    case "wasted": return WASTED_ITEMS[P(ex, "v")]!.wrong[Number(v.slice(1))]?.hint ?? "wasted";
    case "act": return "reply";
    default: return null;
  }
}

/** First-miss line, diagnosed from what the learner entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `oc.hint.${d}` : explainFor(st.exercise);
}

/** After a fix, the praise names what was fixed, in that inner game's own words. */
export const FIXED_PRAISE: Record<ReturnType<typeof gameOf>, string> = { leaves: "leaves", bike: "bike", mix: "mix", club: "club", offer: "offer", plan: "plan" };
/** Concept items (no numbers to re-check) get their own "you thought again" line. */
const CONCEPT_MODES: readonly Mode[] = ["record", "future", "why", "wasted", "act"];
/** Praise the process the item needed (never speed or ability), chosen from the item and the state. */
export function praiseFor(ex: Ex, st?: Pick<ExerciseState, "hintStage" | "attempts">): string[] {
  if (st?.hintStage === 2) return ["oc.praise.model"];
  if (st && st.attempts > 1) return [CONCEPT_MODES.includes(modeOf(ex)) ? "oc.praise.fixed.concept" : `oc.praise.fixed.${FIXED_PRAISE[gameOf(ex)]}`];
  const mode = modeOf(ex);
  switch (mode) {
    case "interest": return ["oc.praise.interest"];
    case "year": return [P(ex, "t") >= 2 ? "oc.praise.compound" : "oc.praise.interest"];
    case "earlyMore": return ["oc.praise.early"];
    case "plans": case "plansMore": return ["oc.praise.minimum"];
    case "bumpy": return [["oc.praise.worst", "oc.praise.total", "oc.praise.spread"][P(ex, "v")]!];
    case "frost": return ["oc.praise.mix"];
    case "claim": return [P(ex, "under") ? "oc.praise.under" : "oc.praise.claim"];
    default: return [`oc.praise.${mode}`];
  }
}

/** The method card shown on the board after a first miss. */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "interest": return "This year's interest = the rate × the balance at the START of this year (last year's end balance).";
    case "year": return "Year by year: interest = rate × the year's starting balance; the end balance = start + interest. Next year starts from that end balance.";
    case "compare": return "Simple interest is paid on the starting amount only. Compound interest is added each year and earns interest too. Work out both year-end balances, then subtract.";
    case "early": return "Same deposit, same rate. Look at year 5: the early saver's money has already grown, and from then on both grow at the same rate.";
    case "earlyMore": return "Read both balances in the year-10 row, then subtract: the early saver's minus the late saver's.";
    case "cost": return "Total paid back = payment × number of months. The cost of borrowing = total paid back − what was borrowed.";
    case "month": return "The APR is a yearly rate. In this model one month's rate is the APR ÷ 12. Interest = balance × that monthly rate.";
    case "plans": return "Compare the TOTAL paid, not the monthly payment. A smaller payment takes more months, and interest is added every month.";
    case "plansMore": return "Find each plan's total interest in the table. Take the faster plan's interest away from the slower plan's.";
    case "grows": return "Work out one month's interest (APR ÷ 12 × the balance). Compare it with the payment: smaller, the same, or bigger?";
    case "record": return "When you're an adult, a credit record is a history of paying back what you borrowed. A credit score is a prediction of paying back on time.";
    case "bumpy": return P(ex, "v") === 1
      ? "A total is the ten seasons added up (a loss takes baskets away). Add each tree's row, then compare."
      : P(ex, "v") === 0
        ? "The worst season is the biggest loss: the lowest number in the tree's row (a minus number is a loss)."
        : "Ups and downs = the gap between a tree's best and worst season: best − worst. Subtracting a loss adds it.";
    case "future": return "The table shows what happened. It can't promise what happens next, good or bad.";
    case "frost": return "Add each orchard's three plots in the frost season. Compare the drops: which is smaller?";
    case "why": return "When one kind has a bad season, a mix still has the other kinds. It lowers the damage, but a mix can still lose.";
    case "premium": return "The club's yearly cost = broken shelters a year × repair cost. Each family's premium = that cost ÷ the number of families.";
    case "wasted": return "Insurance is protection: every family pays a little so no one pays a big repair alone, even in a calm year.";
    case "claim": return P(ex, "under")
      ? "Budge pays up to the deductible first. If the repair costs no more than the deductible, the club pays nothing."
      : "Budge pays the deductible first. The club pays the rest: repair − deductible.";
    case "flags": return "A red flag is a big promise with no risk, a rush, \"everyone's joining\", a stranger out of nowhere, a secret, or a strange way to pay. Ordinary news isn't one.";
    case "act": return "Too good to be true? Stop. Don't reply, don't pay, don't share details, and tell a trusted adult.";
    case "plan": return "Check each row against its own rule. A row only counts when it meets its rule.";
  }
}

const pct = (r: number) => `${r}%`;
/** Worked model (second miss): one line per runner step, ending at the answer. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "interest": case "year": {
      const Pp = P(ex, "P"), r = P(ex, "r"), t = P(ex, "t");
      const B = growExact(Pp, r, t)!;
      const lines = Array.from({ length: t }, (_, i) => `Year ${i + 1}: ${pct(r)} of ${fmtD(B[i]!)} = ${fmtD(B[i + 1]! - B[i]!)} → ${fmtD(B[i]!)} + ${fmtD(B[i + 1]! - B[i]!)} = ${fmtD(B[i + 1]!)}`);
      if (mode === "interest") return [...lines.slice(0, -1), `Year ${t}: ${pct(r)} of ${fmtD(B[t - 1]!)} = ${fmtD(B[t]! - B[t - 1]!)} of interest.`];
      return lines;
    }
    case "compare": {
      const c = { P: P(ex, "P"), r: P(ex, "r"), t: P(ex, "t") };
      const B = growExact(c.P, c.r, c.t)![c.t]!, Sv = simpleExact(c.P, c.r, c.t)!;
      return [`Simple: ${fmtD(c.P)} + ${c.t} × ${pct(c.r)} of ${fmtD(c.P)} = ${fmtD(Sv)}.`, `Compound, year by year: ${fmtD(B)}.`, `${fmtD(B)} − ${fmtD(Sv)} = ${fmtD(B - Sv)}.`];
    }
    case "early": case "earlyMore": {
      const e = { D: P(ex, "D"), r: P(ex, "r") }, t = earlyTable(e);
      const [first, late] = SAVERS[P(ex, "sw")]!;
      return mode === "early"
        ? [`Year 5: ${first} has ${fmtD(t.rumble[5]!)}; ${late} starts with ${fmtD(e.D)}.`, `From year 5 both grow at the same rate, and ${first}'s bigger balance earns more each year.`, `So ${first} has more at year 10.`]
        : [`Year 10: ${first} ${fmtD(t.rumble[10]!)}, ${late} ${fmtD(t.bobbo[10]!)}.`, `${fmtD(t.rumble[10]!)} − ${fmtD(t.bobbo[10]!)} = ${fmtD(t.rumble[10]! - t.bobbo[10]!)}.`];
    }
    case "cost": {
      const B = P(ex, "B"), M = P(ex, "M"), n = P(ex, "n");
      return [`Total paid back: ${n} × ${fmtW(M)} = ${fmtD(n * M)}.`, `${fmtD(n * M)} − ${fmtW(B)} borrowed = ${fmtD(borrowCost(B, M, n))}.`];
    }
    case "month": {
      const B = P(ex, "B"), apr = P(ex, "apr");
      return [`Monthly rate: ${apr}% ÷ 12 = ${apr / 12}%.`, `${apr / 12}% of ${fmtW(B)} = ${fmtD(monthInterestExact(B, apr)!)}.`];
    }
    case "plans": case "plansMore": {
      const x = { B: P(ex, "B"), apr: P(ex, "apr"), fast: P(ex, "fast"), slow: P(ex, "slow") };
      const w = plansWalks(x), aFast = P(ex, "aFast") === 1;
      const name = (fast: boolean) => (fast === aFast ? "Plan A" : "Plan B");
      return mode === "plans"
        ? [`${name(true)}: ${fmtW(x.fast)} a month, ${w.fast.months} months, total ${fmtD(w.fast.paid)}.`, `${name(false)}: ${fmtW(x.slow)} a month, ${w.slow.months} months, total ${fmtD(w.slow.paid)}.`, `${name(true)} costs less in total.`]
        : [`Interest: ${name(false)} (slower) ${fmtD(w.slow.interest)}; ${name(true)} (faster) ${fmtD(w.fast.interest)}.`, `${fmtD(w.slow.interest)} − ${fmtD(w.fast.interest)} = ${fmtD(w.slow.interest - w.fast.interest)}.`];
    }
    case "grows": {
      const B = P(ex, "B"), apr = P(ex, "apr"), pay = P(ex, "pay"), i = monthInterestExact(B, apr)!;
      const g = growsAnswer({ B, apr, pay });
      const cmp = g === "grows" ? "smaller than" : g === "same" ? "exactly" : "a little more than";
      const end = g === "grows" ? "So the balance grows" : g === "same" ? "So the balance stays the same" : "So the balance goes down, slowly";
      return [`This month's interest: ${apr / 12}% of ${fmtW(B)} = ${fmtD(i)}.`, `The payment, ${fmtW(pay)}, is ${cmp} ${fmtD(i)}.`, `${end}: ${fmtW(B)} + ${fmtD(i)} − ${fmtW(pay)} = ${fmtD(B + i - pay)}.`];
    }
    case "record": return [RECORD_ITEMS[P(ex, "v")]!.right + "."];
    case "future": return [FUTURE_ITEMS[P(ex, "v")]!.right + "."];
    case "why": return [WHY_ITEMS[P(ex, "v")]!.right + "."];
    case "wasted": return [WASTED_ITEMS[P(ex, "v")]!.right + "."];
    case "bumpy": {
      const s = storyAt(P(ex, "s")), v = P(ex, "v");
      if (v === 2) {
        const k = gapTree(s);
        return [`${KIND_NAME[k]}: best ${signed(Math.max(...s[k]))}, worst ${signed(Math.min(...s[k]))}.`, `${Math.max(...s[k])} − (${signed(Math.min(...s[k]))}) = ${gap(s[k])} baskets.`];
      }
      if (v === 0) {
        const w = worstOf(s);
        return [`${KIND_NAME[w.k]}'s seasons: ${s[w.k].map(signed).join(", ")}.`, `The lowest is ${signed(s[w.k][w.worst]!)}, in season ${w.worst + 1}: its worst season.`];
      }
      if (v === 1) return [`Totals: ${KINDS.map((k) => `${KIND_NAME[k]} ${signed(sum(s[k]))}`).join(", ")}.`, `${KIND_NAME[[...KINDS].sort((a, b) => sum(s[b]) - sum(s[a]))[0]!]} has the highest total in this story.`];
      return [`Gaps (best − worst): ${KINDS.map((k) => `${KIND_NAME[k]} ${gap(s[k])}`).join(", ")}.`];
    }
    case "frost": {
      const s = storyAt(P(ex, "s")), f = s.frost!, k = s.hit!, d = frostDrop(s);
      const [one, mixer] = PLANTERS[P(ex, "sw")]!;
      return [`${one}: 3 × (${signed(s[k][f]!)}) = ${signed(d.rumble)}.`, `${mixer}: ${KINDS.map((x) => `(${signed(s[x][f]!)})`).join(" + ")} = ${signed(d.budge)}.`, `${mixer}'s mix dropped less.`];
    }
    case "premium": {
      const n = P(ex, "n"), k = P(ex, "k"), C = P(ex, "C");
      return [`The club's yearly cost: ${k} × ${fmtW(C)} = ${fmtW(k * C)}.`, `${fmtW(k * C)} ÷ ${n} families = ${fmtD(premiumExact(k, C, n)!)} each.`];
    }
    case "claim": {
      const R = P(ex, "R"), D = P(ex, "D");
      return R <= D
        ? [`The repair, ${fmtW(R)}, is not more than the ${fmtW(D)} deductible.`, "Budge pays it all; the club pays $0.00."]
        : [`Budge pays the deductible first: ${fmtW(D)}.`, `The club pays the rest: ${fmtW(R)} − ${fmtW(D)} = ${fmtD(claimPays(R, D))}.`];
    }
    case "flags": {
      const c = CARD_POOL[P(ex, "c")]!;
      return c.phrases.flatMap((x, j) => (x.flag ? [`Part ${j + 1} is a red flag.`] : []));
    }
    case "act": return ["Don't reply, don't pay, and don't share details.", "Tell a trusted adult."];
    case "plan": return rowsOf(ex).map((row) => `${ROW_TITLE_SHORT[row]}: ${rowModel(ex, row)}`);
  }
}
const ROW_TITLE_SHORT: Record<Row, string> = { save: "Savings", bike: "Bike", mix: "Mix", storm: "Storm", offer: "Offer" };
/** One worked line per plan row: the rule checked for the right option. */
export function rowModel(ex: Ex, row: Row): string {
  switch (row) {
    case "save": { const x = SAVE_POOL[P(ex, "sv")]!, v = saveValues(x); return `start now reaches ${fmt(v.now)} ≥ ${fmtW(x.G)}; year 5 gives ${fmt(v.late)} and the jar ${fmtW(v.jar)}, both short.`; }
    case "bike": {
      const x = BIKE_POOL[P(ex, "bk")]!, v = bikeValues(x), a = bikeAnswer(x);
      return a === "save" ? `saving reaches ${fmtW(x.X)} in month ${v.saveMonth} ≤ ${x.d}, with no interest.` : `saving is too late (month ${v.saveMonth} > ${x.d}); ${a === "borrow" ? `borrowing ${fmt(v.borrowTotal)} < paying later ${fmt(v.laterTotal)}` : `paying later ${fmt(v.laterTotal)} < borrowing ${fmt(v.borrowTotal)}`}.`;
    }
    case "mix": { const x = MIX_POOL[P(ex, "mx")]!, i = rightMix(x), s = mixStats(x, i); return `${MIXES[i]!.name}: total ${s.total} ≥ ${x.goal}, and its worst season loses ${-Math.min(...s.worst)} ≤ ${x.limit}.`; }
    case "storm": { const x = STORM_POOL[P(ex, "sr")]!, v = stormValues(x); return `join: ${fmtW(x.F)} − ${fmtW(x.p)} − ${fmtW(x.D)} = ${fmtW(v.join)} ≥ ${fmtW(x.L)}, and ${fmtW(x.p)} fits the budget.`; }
    case "offer": return "don't reply; tell a trusted adult.";
  }
}

/** The spoken line for the worked model. */
export function modelLineFor(ex: Pick<Exercise, "params" | "answer">): string {
  const a = ex.answer.kind;
  return a === "numeric" ? "oc.model" : a === "set" ? "oc.model.flags" : a === "match" ? "oc.model.board" : "oc.model.choice";
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "same", "base", "again", "balance", "notBalance", "diff", "early", "more",
  "paid", "free", "apr", "minimum", "gap", "grow", "equal", "shrink", "score", "habit", "report", "afford", "rate",
  "spread", "sign", "total", "bestworst", "lowest", "past", "basket", "mix",
  "share", "divide", "wasted", "before", "deductible", "claim", "under",
  "flags.promise", "flags.rush", "flags.crowd", "flags.stranger", "flags.pay", "flags.secret", "neutral", "reply",
  "goal", "deadline", "saveFirst", "cost", "mixgoal", "floor.sunny", "floor.middle", "floor.frost", "storm", "budget",
];
export { COMPARE_POOL, ROWS, sum, fmt };
