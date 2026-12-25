import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import {
  DESIGN_NAMES, KING, KIND_WORD, type Mode, TEST_VARS, VAR_NAME, CRIT_SHORT, chainRatio, compoundRatio, fmtQ, kindOf, modeOf, mul, p, plain, q, sum, val, weighted,
  wheelPush, TURN_WORD, gearTurn, type Turn, failsWhy, passes, quickOnFlat, kingRole, trussAt, type Truss,
} from "./logic";
import {
  FAULTS, IDEAS, LETTER, PART_TESTS, climbAnswer, climbFails, climbOf, combineBest, compoundSlips, fmtRmin, forceSlips, hasConstraints, idlerSlips, matrixOf, meanSlips, rafterForce, rerunSlips,
  trussCase, turnsSlips, zeroReason, sweepTruss, supportPush,
} from "./generator";

/**
 * Helper (Dabble, who runs the garage's tests and explains every bench), praise and worked models — pure,
 * unit-tested. Round-start lines explain the METHOD of the item's idea (each inner game the first time it appears in a
 * round, and each idea new at the item's level, via `explainKey`). First-miss lines are diagnosed from the wrong answer
 * (`diagnose`): each names the likely misconception and points at the method without giving the answer, and never
 * fits a wrong option. The second miss shows `modelSteps(ex)`, one line per runner step, with the answer in place.
 */
type Ex = Pick<Exercise, "params" | "answer">;
const P = p;

/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Ex): string[] {
  const mode = modeOf(ex);
  switch (mode) {
    case "direction": case "crank": return P(ex, "n") > 2 ? ["direction", "train"] : ["direction"];
    case "member": return P(ex, "tr") === 0 ? ["member"] : ["member", "flat"];
    case "label": return [["label"], ["label", "flat"], ["label", "flat", "zero"]][P(ex, "set")] ?? ["label"];
    case "chain": return P(ex, "v") === 2 ? ["chain", "climb"] : ["chain"];
    case "total": return ["matrix"];
    case "pick": return hasConstraints(matrixOf(ex)) ? ["matrix", "constraint"] : ["matrix"];
    case "climb": return P(ex, "rules") === 1 ? ["climb"] : ["climb", "constraint"];
    default: return [mode];
  }
}
const IDEA_ORDER = ["direction", "train", "climb", "turns", "member", "tradeoff", "fair", "trials", "idler", "label", "mean", "chain", "matrix", "flat", "zero", "rerun", "constraint", "compound", "force", "combine", "weights", "hoist", "drop"];
/** Help line id per idea (spec names kept where the spec gives one). */
export const IDEA_LINE: Record<string, string> = {
  direction: "gg.help.direction", train: "gg.help.train", climb: "gg.help.climb", turns: "gg.help.gears", member: "gg.help.truss", tradeoff: "gg.help.tradeoff",
  fair: "gg.help.fair", trials: "gg.help.trials", idler: "gg.help.idler", label: "gg.help.label", mean: "gg.help.data", chain: "gg.help.chain", matrix: "gg.help.matrix",
  flat: "gg.help.flat", zero: "gg.help.zero", rerun: "gg.help.rerun", constraint: "gg.help.constraint", compound: "gg.help.compound", force: "gg.help.force",
  combine: "gg.help.combine", weights: "gg.help.weights", hoist: "gg.help.hoist", drop: "gg.help.drop",
};
/** GameRunner `helper.explainKey`: each inner game the first time it appears in a round, and each idea new at the item's level. */
export function explainKey(ex: Ex): string {
  const fresh = IDEAS[P(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${GAME_KEY[modeOf(ex)]}`;
}
const GAME_KEY: Record<Mode, string> = {
  direction: "gears", crank: "gears", turns: "gears", tradeoff: "gears", idler: "gears", compound: "gears", chain: "gears",
  member: "truss", label: "truss", zero: "truss", force: "truss", hoist: "truss",
  fair: "track", trials: "track", mean: "track", rerun: "track", drop: "track", combine: "track",
  total: "review", pick: "review", weights: "review", climb: "climb",
};
/** Explanation line: the idea new at the item's level (the latest one if several), else the item's own idea. */
export function explainFor(ex: Ex): string {
  const ideas = ideasOfItem(ex);
  const fresh = IDEAS[P(ex, "lv")] ?? [];
  const isNew = ideas.filter((i) => fresh.includes(i)).sort((a, b) => IDEA_ORDER.indexOf(b) - IDEA_ORDER.indexOf(a));
  if (isNew.length) return IDEA_LINE[isNew[0]!]!;
  if (modeOf(ex) === "climb" && P(ex, "rules") > 1) return P(ex, "rules") === 3 ? "gg.help.climbBudget" : "gg.help.climbRules";
  if (modeOf(ex) === "pick" && ideas.includes("constraint")) return IDEA_LINE.constraint!;
  // the item's most specific idea
  const own = [...ideas].sort((a, b) => IDEA_ORDER.indexOf(b) - IDEA_ORDER.indexOf(a));
  return IDEA_LINE[own[0]!] ?? "gg.help.direction";
}

const near = (a: number, b: number, tol = 0.011) => Math.abs(a - b) <= tol;
const asMatch = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
/** The value and misconception of each typical keypad slip (for diagnosis and the tests). */
export function keypadSlips(ex: Pick<Exercise, "params">): { value: number; why: string }[] {
  switch (modeOf(ex)) {
    case "turns": return turnsSlips(P(ex, "ti"), P(ex, "to"), P(ex, "k"));
    case "idler": return idlerSlips({ tin: P(ex, "ti"), tid: P(ex, "tid"), tout: P(ex, "to"), k: P(ex, "k") });
    case "compound": return compoundSlips({ a: P(ex, "a"), b: P(ex, "b"), c: P(ex, "c"), d: P(ex, "d"), k: P(ex, "k") });
    case "chain": return [{ value: P(ex, "r") / P(ex, "f"), why: "invertChain" }];
    case "force": return forceSlips(P(ex, "kN"));
    case "mean": return meanSlips([P(ex, "t0"), P(ex, "t1"), P(ex, "t2")]);
    case "rerun": return rerunSlips({ t: [P(ex, "t0"), P(ex, "t1"), P(ex, "t2")], fault: P(ex, "f"), x: P(ex, "x") }).map((s) => ({ ...s, why: s.why === "old" ? "rerunOld" : s.why === "dropped" ? "dropped" : s.why }));
    case "total": {
      const mx = matrixOf(ex), d = mx.designs[P(ex, "ask")]!;
      return [{ value: plain(d), why: "weights" }, { value: plain(d) + sum(mx.weights), why: "addWeights" }];
    }
    default: return [];
  }
}

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const a = ex.answer;
  if (a.kind === "numeric") {
    const n = typeof value === "number" ? value : NaN;
    return keypadSlips(ex).find((s) => near(s.value, n))?.why ?? null;
  }
  const v = typeof value === "string" ? value : "";
  const right = a.kind === "choice" ? a.correct : "";
  if (a.kind === "choice" && v === right) return null;
  switch (mode) {
    case "direction": return v === "none" ? "jam" : P(ex, "n") === 2 ? "flip" : "count";
    case "crank": return v === "either" ? "either" : P(ex, "n") === 2 ? "flip" : "count";
    case "tradeoff": {
      const ratios = [0, 1, 2].map((i) => P(ex, `b${i}`) / P(ex, `a${i}`));
      const ch = Number(v.slice(1));
      const force = P(ex, "ask") === 0;
      if (force && ratios[ch] === Math.min(...ratios)) return "tradeoff";
      if (!force && ratios[ch] === Math.max(...ratios)) return "tradeoffSpeed";
      return "compare";
    }
    case "idler": return v === "speed" ? "idler" : v === "nothing" ? "idlerDir" : null;
    case "chain":
      if (P(ex, "v") === 0) return v === "none" ? "chainStuck" : "chain";
      return "hill";
    case "member": return v === "Z" ? "carries" : "cut";
    case "label": {
      const m = asMatch(value);
      if (!m || a.kind !== "match") return null;
      const wrong = Object.keys(a.pairs).filter((k) => m[k] !== a.pairs[k]);
      if (!wrong.length) return null;
      return wrong.every((k) => a.pairs[k] === "Z") ? "label.zero" : wrong.every((k) => a.pairs[k] !== "Z" && m[k] !== "Z") ? "label.cut" : "label.mixed";
    }
    case "zero": {
      const { t, loads } = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") });
      void t; void loads;
      return "zero";
    }
    case "hoist": return kingRole(v) === "rafter" ? "hoistRafter" : "hoistTie";
    case "fair": {
      const i = Number(v.slice(4));
      const k = P(ex, `k${i}`);
      if (k === 1) return "two";
      if (k === 2) return `wrongvar.${TEST_VARS[P(ex, "x")]}.${TEST_VARS[P(ex, `o${i}`)]}`;
      return null;
    }
    case "trials": return `trials.${v}`;
    case "rerun": return "note";
    case "drop": return "keep";
    case "combine": return v === "all" ? "combine" : "better";
    case "pick": {
      const mx = matrixOf(ex), i = Number(v.slice(1)), d = mx.designs[i]!;
      const why = hasConstraints(mx) ? failsWhy(mx, d) : null;
      if (why) return `constraint.${why}`;
      const ps = mx.designs.map(plain);
      if (ps[i] === Math.max(...ps)) return "weighted";
      return "compareTotals";
    }
    case "weights": {
      const mx = matrixOf(ex), i = Number(v.slice(1));
      const ts = mx.designs.map((d) => weighted(mx, d));
      return ts[i] === Math.max(...ts) ? "reweight" : "compareTotals";
    }
    case "climb": {
      const c = climbOf(ex), i = Number(v.slice(1)), rules = P(ex, "rules") as 1 | 2 | 3;
      const f = climbFails(c, rules, c.opts[i]!, c.price[i])[0];
      // with the flat rule in play, "go bigger" alone would point at the too-slow option (review M2)
      if (f === "climb") return rules > 1 ? "climbFlat" : c.opts[i]! < c.r0 ? "hill" : "climb";
      if (!f && rules === 1) return "smallest";
      return f ?? null;
    }
    default: return null;
  }
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `gg.hint.${d}` : explainFor(st.exercise);
}

/** After a fix, the praise names what was fixed, in that inner game's own words. */
export const FIXED_PRAISE: Record<Mode, string> = {
  direction: "gears", crank: "gears", turns: "teeth", tradeoff: "teeth", idler: "teeth", compound: "teeth", chain: "chain",
  member: "truss", label: "truss", zero: "truss", force: "truss", hoist: "truss",
  fair: "fair", trials: "fair", mean: "data", rerun: "data", drop: "data", combine: "data",
  total: "matrix", pick: "matrix", weights: "matrix", climb: "climb",
};
/** Praise the process the item needed (never speed or ability), chosen from the item and the state. */
export function praiseFor(ex: Ex, st?: Pick<ExerciseState, "hintStage" | "attempts">): string[] {
  if (st?.hintStage === 2) return ["gg.praise.model"];
  if (st && st.attempts > 1) return [`gg.praise.fixed.${FIXED_PRAISE[modeOf(ex)]}`];
  const mode = modeOf(ex);
  switch (mode) {
    case "direction": case "crank": return [P(ex, "n") > 2 ? "gg.praise.flip" : "gg.praise.mesh"];
    case "turns": return ["gg.praise.ratio"];
    case "idler": return [P(ex, "v") === 1 ? "gg.praise.idler" : "gg.praise.idlerTurns"];
    case "chain": return [["gg.praise.chain", "gg.praise.chainTurns", "gg.praise.hill"][P(ex, "v")]!];
    case "member": return ["gg.praise.cut"];
    case "hoist": return ["gg.praise.hoist"];
    case "label": return [ex.answer.kind === "match" && Object.values(ex.answer.pairs).includes("Z") ? "gg.praise.labelZero" : "gg.praise.cut"];
    case "pick": return [hasConstraints(matrixOf(ex)) ? "gg.praise.constraint" : "gg.praise.pick"];
    case "climb": return [["gg.praise.climbRule", "gg.praise.climb", "gg.praise.climbBudget"][P(ex, "rules") - 1]!];
    default: return [`gg.praise.${mode}`];
  }
}

/** The method card shown on the board after a first miss. */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "direction": case "crank": return "Each mesh flips the direction. Count the meshes from the crank: odd flips it, even brings it back.";
    case "turns": return "Teeth passed = teeth passed. Driver turns × driver teeth = driven turns × driven teeth.";
    case "tradeoff": return "Driven teeth ÷ driver teeth: the bigger it is, the more turning force and the slower the driven gear turns.";
    case "idler": return "An idler passes the teeth along. Only the first and last gears set the speed; each mesh still flips the direction.";
    case "compound": return "Work stage by stage: the first stage sets the shaft's turns, and C turns with B. Then the second stage: multiply.";
    case "chain": return P(ex, "v") === 2
      ? "A bigger rear sprocket turns the wheel fewer times per pedal turn, with more turning force for the hill."
      : "A chain wraps around both sprockets, so they turn the same way. Wheel turns per pedal turn = front teeth ÷ rear teeth.";
    case "member": return "Start at a support: it pushes up half the load. Balance joint by joint toward the member. Check with the cut test: joints spring apart = tension, push together = compression.";
    case "label": return P(ex, "set") === 2
      ? "Start at a support (it pushes up half the load) and balance joint by joint. At a joint where every other force lies along one line, a member sticking out of it carries no force."
      : "Start at a support: it pushes up half the load. Balance joint by joint. Check each member with the cut test: spring apart = tension, push together = compression.";
    case "hoist": return "Compare each member before and after. At a joint with no load where the other forces lie along one line, a member sticking out of that line carries no force.";
    case "zero": return "Find a joint where every other force lies along one line (members, a hanging load, or a support pushing straight up). A member sticking out of that line carries no force.";
    case "force": return "At the apex, the two rafters share the load. Each rafter is 5 long and rises 4, so only 4/5 of its force holds the load up.";
    case "fair": return "Read each plan's two runs. A fair test changes only the thing being tested and keeps everything else the same.";
    case "trials": return "One run can be a fluke. Repeating runs, with everything else kept the same, makes the result more reliable.";
    case "mean": return "Mean = add all three trials, then share the total equally: divide by 3.";
    case "rerun": return P(ex, "v") === 1 ? "Swap the faulty trial for its re-run result, then find the mean of all three." : "Check the notes column: re-run the trial with a logged fault.";
    case "drop": return "A surprising result with no logged fault might be real. Re-run the test to check it.";
    case "combine": return "Each table tested one part. Find the best part in each table: check whether higher or lower is better.";
    case "total": return "Weighted total = each score × its weight, then add them up.";
    case "pick": return hasConstraints(matrixOf(ex))
      ? "First rule out any design that breaks a constraint. Then compare the weighted totals of the rest."
      : "Work out each design's weighted total (score × weight, added up) and pick the highest.";
    case "weights": return "Use the new weight for climbing, work out every weighted total again, and compare.";
    case "climb": return P(ex, "rules") === 1
      ? "For each sprocket: wheel push = pedal push × rear teeth ÷ front teeth. It climbs if that is at least what the steep part needs. Then take the smallest that climbs."
      : "Check every rule for each sprocket: the climb, the flat speed (front ÷ rear)" + (P(ex, "rules") === 3 ? ", and the price." : ".");
  }
}

const turnWord = (t: Turn) => TURN_WORD[t];
/** Worked model (second miss): one line per runner step. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "direction": case "crank": {
      const n = P(ex, "n"), d: Turn = P(ex, "d") === 0 ? "cw" : "ccw";
      const steps = Array.from({ length: n }, (_, i) => `${LETTER[i]}: ${turnWord(gearTurn(d, i))}`).join(" → ");
      return mode === "direction"
        ? [`${n - 1} mesh${n === 2 ? "" : "es"}: each one flips the direction.`, `${steps}.`]
        : [`Gear ${LETTER[n - 1]} must turn ${turnWord(gearTurn(d, n - 1))}. Work back: ${n - 1} mesh${n === 2 ? "" : "es"}.`, `${steps}. So turn the crank ${turnWord(d)}.`];
    }
    case "turns": {
      const ti = P(ex, "ti"), to = P(ex, "to"), k = P(ex, "k");
      return [`Teeth passed: ${k} × ${ti} = ${k * ti}.`, `${k * ti} ÷ ${to} = ${fmtQ(q(k * ti, to))} turns.`];
    }
    case "tradeoff": {
      const rs = [0, 1, 2].map((i) => `Pair ${i + 1}: ${P(ex, `b${i}`)} ÷ ${P(ex, `a${i}`)} = ${fmtQ(q(P(ex, `b${i}`), P(ex, `a${i}`)))}`);
      return [`Driven ÷ driver teeth: ${rs.join("; ")}.`, P(ex, "ask") === 0 ? "The biggest number gives the most turning force." : "The smallest number turns the driven gear fastest."];
    }
    case "idler": {
      const ti = P(ex, "ti"), tid = P(ex, "tid"), to = P(ex, "to"), k = P(ex, "k");
      if (P(ex, "v") === 1) return [`Speed: ${ti} teeth in, ${to} teeth out, with or without the ${tid}-tooth idler.`, "Direction: two meshes instead of one, so C turns the other way. The idler changes only the direction."];
      return [`The idler passes the teeth along: ${ti} × ${tid} ÷ ${tid} … its teeth cancel.`, `${k} × ${ti} ÷ ${to} = ${fmtQ(q(k * ti, to))} turns.`];
    }
    case "compound": {
      const a = P(ex, "a"), b = P(ex, "b"), c = P(ex, "c"), d = P(ex, "d"), k = P(ex, "k");
      const s1 = mul(q(k), q(a, b));
      return [`Stage 1: ${k} × ${a} ÷ ${b} = ${fmtQ(s1)} turns of B, and C turns with it.`, `Stage 2: ${fmtQ(s1)} × ${c} ÷ ${d} = ${fmtQ(mul(q(k), compoundRatio(a, b, c, d)))} turns of D.`];
    }
    case "chain": {
      const f = P(ex, "f"), r = P(ex, "r");
      if (P(ex, "v") === 0) return ["The chain wraps around both sprockets.", `So the rear sprocket turns the same way: ${turnWord(P(ex, "d") === 0 ? "cw" : "ccw")}.`];
      if (P(ex, "v") === 2) return [`Rear sprockets: ${P(ex, "r0")}, ${P(ex, "r1")} and ${P(ex, "r2")} teeth.`, `The biggest, ${P(ex, "r2")} teeth, gives the wheel the most turning force: the easiest climb.`];
      return [`Front ÷ rear: ${f} ÷ ${r}.`, `= ${fmtQ(chainRatio(f, r))} wheel turns per pedal turn.`];
    }
    case "member": {
      const x = { tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") };
      const { t, sol } = trussCase(x);
      const mb = t.members[P(ex, "mb")]!.id;
      const k = kindOf(sol.force[mb]!);
      return [...sweepLines(x, mb), k === "T" ? `So ${mb} is in tension: cut it and its joints would spring apart.` : `So ${mb} is in compression: cut it and its joints would push together.`];
    }
    case "label": {
      const x = { tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") };
      const { t, sol, loads } = trussCase(x);
      const zs = t.members.filter((m) => kindOf(sol.force[m.id]!) === "Z").map((m) => zeroLine(t, loads, m.id));
      return [`Each support pushes up ${supportPush(x)} kN. Balance joint by joint from a support: the labels are on the truss.`, ...zs];
    }
    case "zero": {
      const { t, loads } = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") });
      return [zeroLine(t, loads, t.members[P(ex, "z")]!.id), "The other two highlighted members are part of the load's path, so they carry force."];
    }
    case "force": {
      const P0 = P(ex, "kN"), F = rafterForce(P0);
      return [`Two rafters share the apex: each holds up ${P0} ÷ 2 = ${P0 / 2} kN.`, `Only 4/5 of a rafter's force is upward: ${P0 / 2} ÷ 4/5 = ${fmtQ(F)} kN, compression.`];
    }
    case "hoist": {
      const kN = P(ex, "kN");
      return [`Hoist at C: joint D has no load, and AD and DB lie in one line, so CD sticks out of that line: no force.`, `Hoist at D: CD holds the hoist up, ${kN} kN: tension. The rafters stay squeezed and the tie stretched.`];
    }
    case "fair": {
      const x = TEST_VARS[P(ex, "x")]!;
      const fi = [0, 1, 2].find((i) => P(ex, `k${i}`) === 0)!;
      return [`We are testing the ${VAR_NAME[x]}.`, `Plan ${fi + 1} changes only the ${VAR_NAME[x]}. Every other row stays the same.`];
    }
    case "trials": return ["One run can be a fluke: a gust, a slip, a bumpy start.", "Repeat the same test and use the mean, so one odd run doesn't decide."];
    case "mean": {
      const t = [P(ex, "t0"), P(ex, "t1"), P(ex, "t2")];
      return [`${t.join(" + ")} = ${sum(t)} m.`, `${sum(t)} ÷ 3 = ${sum(t) / 3} m.`];
    }
    case "rerun": {
      const t = [P(ex, "t0"), P(ex, "t1"), P(ex, "t2")], f = P(ex, "f"), x = P(ex, "x");
      if (P(ex, "v") === 0) return [`Trial ${f + 1}'s note says ${FAULTS[P(ex, "note")]!.text}.`, `Re-run trial ${f + 1}.`];
      const nt = t.map((y, i) => (i === f ? x : y));
      return [`Swap trial ${f + 1}'s ${t[f]} m for its re-run, ${x} m.`, `${nt.join(" + ")} = ${sum(nt)}; ${sum(nt)} ÷ 3 = ${sum(nt) / 3} m.`];
    }
    case "drop": return ["No fault was logged, so the result might be real.", "Re-run the test to check it before deciding anything."];
    case "combine": {
      const vals = [0, 1, 2].map((i) => [0, 1, 2].map((d) => P(ex, `v${i}${d}`)));
      const best = combineBest({ vals });
      return [...PART_TESTS.map((pt, i) => `${pt.title} (${pt.better === "high" ? "higher" : "lower"} is better): ${DESIGN_NAMES[best[i]!]}, ${vals[i]![best[i]!]}.`), "Then test the new kart: parts can work differently together."];
    }
    case "total": {
      const mx = matrixOf(ex), d = mx.designs[P(ex, "ask")]!;
      return [`${d.scores.map((s, i) => `${s} × ${mx.weights[i]}`).join(" + ")}`, `= ${d.scores.map((s, i) => s * mx.weights[i]!).join(" + ")} = ${weighted(mx, d)}.`];
    }
    case "pick": case "weights": {
      const mx = matrixOf(ex, mode === "weights" ? "new" : "old");
      const out: string[] = [];
      if (mode === "pick" && hasConstraints(mx)) {
        const bad = mx.designs.filter((d) => !passes(mx, d));
        out.push(`${bad.map((d) => `${d.name} is ${failsWhy(mx, d) === "width" ? `too wide (${d.width} cm)` : `over budget ($${d.cost})`}`).join("; ")}: ruled out.`);
      }
      if (mode === "weights") out.push(`Climbing's weight is now 3.`);
      const live = mx.designs.filter((d) => mode !== "pick" || !hasConstraints(mx) || passes(mx, d));
      out.push(`Weighted totals: ${live.map((d) => `${d.name} ${weighted(mx, d)}`).join(", ")}.`);
      const win = live.reduce((b, d) => (weighted(mx, d) > weighted(mx, b) ? d : b));
      out.push(`Build ${win.name}.`);
      return out;
    }
    case "climb": {
      const c = climbOf(ex), rules = P(ex, "rules") as 1 | 2 | 3;
      const lines = c.opts.map((o, i) => {
        const push = wheelPush(c.tp, c.f, o);
        const parts = [`${c.tp} × ${o} ÷ ${c.f} = ${fmtQ(push)} ${val(push) >= c.need ? "≥" : "<"} ${c.need}`];
        if (rules >= 2) parts.push(`${c.f} ÷ ${o} = ${fmtQ(q(c.f, o))} ${quickOnFlat(c.f, o, q(c.rmin[0], c.rmin[1])) ? "≥" : "<"} ${fmtRmin(c)}`);
        if (rules >= 3) parts.push(`$${c.price[i]} ${c.price[i]! <= c.left ? "≤" : ">"} $${c.left}`);
        return `${o} teeth: ${parts.join("; ")} ${climbFails(c, rules, o, c.price[i]).length ? "✗" : "✓"}`;
      });
      if (rules === 1) lines.push(`Smallest that climbs: ${c.opts[climbAnswer(c, 1)]} teeth (the quickest on the flat).`);
      return lines;
    }
  }
}

/** The zero rule, worded for one member at the joint that shows it (review H1: every zero gets its reason). */
export function zeroLine(t: Truss, loads: Readonly<Record<string, number>>, m: string): string {
  const z = zeroReason(t, loads, m)!;
  const why = { tee: "two members lie in one line", pair: "it has only one other member", support: "the support pushes straight up", load: "the load hangs straight down" }[z.rule];
  return `${m}: no force. At ${z.joint}, ${why}, so every other force there is ${z.line}; ${m} sticks out of that line, so nothing balances it.`;
}
/** Joint by joint from a support, as far as the joint that settles `target` (all members if none). */
export function sweepLines(x: { tr: number; lc: number; kN: number }, target?: string): string[] {
  const { t, sol, loads } = trussCase(x);
  const order = sweepTruss(t, loads) ?? [];
  const out = [`Each support pushes up ${supportPush(x)} kN (the loads are the same on both sides).`];
  for (const step of order) {
    out.push(`Joint ${step.joint}: ${step.members.map((m) => `${m} ${KIND_WORD[kindOf(sol.force[m]!)]}`).join(", ")}.`);
    if (target && step.members.includes(target)) break;
  }
  return out;
}

/** The spoken line for the worked model; where the board itself shows the filled-in answer, it points at the board. */
export function modelLineFor(ex: Pick<Exercise, "params">): string {
  const mode = modeOf(ex);
  return mode === "label" ? "gg.model.board" : mode === "pick" || mode === "weights" || mode === "combine" || mode === "fair" ? "gg.model.table" : "gg.model";
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "jam", "flip", "count", "either", "invert", "same", "once", "tradeoff", "tradeoffSpeed", "compare", "idler", "idlerDir", "added", "stage",
  "chain", "chainStuck", "invertChain", "hill",
  "cut", "carries", "label.zero", "label.cut", "label.mixed", "zero", "slope", "share", "tie", "hoistRafter", "hoistTie",
  "two", ...["tires", "sprocket", "sandbags"].flatMap((x) => TEST_VARS.filter((z) => z !== x).map((z) => `wrongvar.${x}.${z}`)),
  "trials.stronger", "trials.biggest", "trials.harder", "trials.fewer", "trials.best", "trials.first",
  "sum", "max", "min", "median", "note", "rerunOld", "dropped", "keep", "combine", "better",
  "weights", "addWeights", "weighted", "constraint.width", "constraint.cost", "compareTotals", "reweight",
  "climb", "climbFlat", "smallest", "flat", "budget",
];
export { CRIT_SHORT, KING, trussAt, val };
