import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyResult, initialProgression, isRoundComplete, markPlayed, selectNextExercise, startDifficultyFor } from "../../src/engine/progression";
import { buildRound, generateBand } from "../../src/engine/round";
import { createRng } from "../../src/engine/rng";
import { exerciseReducer, initExercise } from "../../src/engine/session";
import type { Exercise } from "../../src/engine/types";
import { correctValue, lintExercise, validateAnswer } from "../../src/engine/validation";
import { shouldExplain } from "../../src/game/explainRule";
import { getSkill, getWorld } from "../../src/content";
import { registry } from "../../src/content/registry";
import { EXERCISE_PREFIX } from "../../src/analytics/schema";
import cast from "../../src/audio/cast.json";
import { type PlanInput, dayWorlds } from "../../src/daily/planner";
import { emptyDailyLog } from "../../src/engine/progressSchema";
import { gearGarage, ggTutorial } from "../../src/games/gear-garage/definition";
import {
  BAND, CLIMB_POOLS, FAULTS, climbAnswer, isSymmetricLoad, supportPush, sweepTruss, tradeTrap, COMBINE_POOL, COMPOUND_POOL, FAIR_POOL, GG_MAX_LEVEL, HOIST_POOL, IDEAS, IDLER_POOL, LABEL_POOLS, LEVELS, MATRIX_POOLS, MODE_SKILL, OBJECTIVE, POOL_SLOTS, RERUN_POOL,
  TRADE_POOL, TRAINS, TRIALS3, TRIALS_TEXT, TURNS_POOL, ZERO_POOL, CHAIN_POOL, HILL_POOL, MEMBER_KING, MEMBER_FLAT, climbFails, climbOf, combineBest, generateGearGarage, hasConstraints,
  ideaOf, loadCases, loadsOf, matrixOf, poolKey, rafterForce, tradeBest, trussCase, zeroReason,
} from "../../src/games/gear-garage/generator";
import {
  FIXED_PRAISE, HINT_KEYS, diagnose, explainFor, explainKey, hintFor, ideasOfItem, keypadSlips, methodFor, modelLineFor, modelSteps, praiseFor,
} from "../../src/games/gear-garage/hints";
import {
  type Q, add, div, mul, neg, sub,
  GAME_OF, KING, type Mode, TEST_VARS, TRUSSES, bestPassing, chainRatio, changed, climbs, compoundRatio, determinate, eq, failsWhy, fmtQ, gameOf, gearTurn, isFair, isZero,
  jointResidual, kindOf, lastTurn, memberLength, modeOf, passes, plain, q, quickOnFlat, solveTruss, torqueRatio, trainRatio, trainRatioByMesh, val, weighted, wheelPush,
  BENCH_W, HUB_MIN, benchFit, compoundFit, crankReach, hubR, tradeModules,
} from "../../src/games/gear-garage/logic";
import { parseEntry } from "../../src/games/gear-garage/boards/shared";
import { ggBetween, ggIntro, ggOutro } from "../../src/games/gear-garage/story";
import voice from "../../src/games/gear-garage/voice.json";

const lines = voice.lines as Record<string, { text: string; speaker?: string }>;
const SEEDS = Array.from({ length: 50 }, (_, i) => i * 7919 + 13);
const ALL: Exercise[] = [];
for (const seed of SEEDS) for (let level = 0; level <= GG_MAX_LEVEL; level++) ALL.push(...generateBand(gearGarage, level, seed, BAND));
const ofMode = (mode: Mode) => ALL.filter((e) => modeOf(e) === mode);
const P = (ex: Exercise, k: string) => ex.params?.[k] ?? 0;
const num = (ex: Exercise) => (ex.answer.kind === "numeric" ? ex.answer.value : NaN);
const result = (ex: Exercise, attempts = 1) => ({ exerciseId: ex.id, skillId: ex.skillId, difficulty: ex.difficulty, attempts, firstTry: attempts === 1, hintsShown: attempts - 1 });
const CHOICE_MODES: Mode[] = ["direction", "crank", "tradeoff", "member", "zero", "hoist", "fair", "trials", "rerun", "drop", "combine", "pick", "weights", "climb", "idler", "chain"];

describe("registry and definition", () => {
  it("is registered in the engr library, ages 12–14, host Brix with Dabble and Toggle, its five skills and the gg prefix", () => {
    const w = getWorld("gear-garage")!;
    expect(w).toBeDefined();
    expect(w.subject).toBe("engr");
    expect([...w.ages]).toEqual([12, 14]);
    expect(w.characters[0]).toBe("brix");
    expect(w.characters).toEqual(expect.arrayContaining(["dabble", "toggle"]));
    expect(w.maxLevel).toBe(GG_MAX_LEVEL);
    expect([...gearGarage.skillIds].sort()).toEqual(["engr.design.matrix", "engr.mech.gears", "engr.struct.forces", "engr.test.data", "engr.test.fair"]);
    for (const s of gearGarage.skillIds) expect(getSkill(s), s).toBeDefined();
    expect(EXERCISE_PREFIX["gear-garage"]).toBe("gg");
  });
  it("declares the topics engr.mech and engr.test once (§J4), and every skill id once", () => {
    for (const t of ["engr.mech", "engr.test"]) expect(registry.topics.filter((x) => x.id === t)).toHaveLength(1);
    for (const s of gearGarage.skillIds) expect(registry.skills.filter((x) => x.id === s), s).toHaveLength(1);
  });
  it("prerequisites point only at taught skills, and every outside one ends at age 12 or below (§J4)", () => {
    const taught = new Set(registry.worlds.flatMap((w) => w.skills));
    for (const s of gearGarage.skillIds)
      for (const pre of getSkill(s)!.prerequisites) {
        expect(taught.has(pre), `${pre} is taught`).toBe(true);
        if (!gearGarage.skillIds.includes(pre)) expect(getSkill(pre)!.ages[1], `${s} → ${pre}`).toBeLessThanOrEqual(12);
      }
    expect(getSkill("engr.mech.gears")!.prerequisites).toEqual(["math.mult.arrays"]);
    expect(getSkill("engr.struct.forces")!.prerequisites).toEqual(["engr.struct.triangle"]);
    expect(getSkill("engr.test.data")!.prerequisites).toEqual(["engr.test.fair"]);
  });
  it("a new 12-, 13- or 14-year-old's daily plan can open the Gear Garage on day one", () => {
    for (const band of [[12, 14], [12, 12], [14, 14]] as const) {
      const input: PlanInput = { day: "2026-12-18", limit: 6, band, worlds: registry.worlds, skills: registry.skills, levels: {}, log: emptyDailyLog() };
      expect(dayWorlds(input).open, `band ${band}`).toContain("gear-garage");
    }
  });
  it("has 8 levels and exactly one tutorial (two gears, the driver clockwise)", () => {
    expect(GG_MAX_LEVEL + 1).toBe(8);
    expect(gearGarage.exercises.filter((e) => e.tutorial)).toEqual([ggTutorial]);
    expect(ggTutorial.answer).toMatchObject({ kind: "choice", correct: "ccw" });
    expect(lintExercise(ggTutorial)).toEqual([]);
    expect(buildRound(gearGarage, { level: 0, seed: 3 }).exercises[0]!.id).toBe("gg-tutorial-direction");
  });
});

describe("exact gear math", () => {
  it("meshed gears flip; a chain keeps the direction; parity of the meshes decides the last gear", () => {
    expect(gearTurn("cw", 1)).toBe("ccw");
    expect(lastTurn("cw", 2)).toBe("ccw");
    expect(lastTurn("cw", 3)).toBe("cw");
    expect(lastTurn("ccw", 5)).toBe("ccw");
    for (const n of [2, 3, 5]) for (const t of TRAINS[n]!) expect(lastTurn(t.driver, n)).toBe((n - 1) % 2 ? (t.driver === "cw" ? "ccw" : "cw") : t.driver);
  });
  it("idlers cancel: the mesh-by-mesh product equals first ÷ last for every train", () => {
    for (const n of [2, 3, 5]) for (const t of TRAINS[n]!) expect(eq(trainRatioByMesh(t.teeth), trainRatio(t.teeth))).toBe(true);
    for (const x of IDLER_POOL) expect(eq(trainRatioByMesh([x.tin, x.tid, x.tout]), q(x.tin, x.tout))).toBe(true);
  });
  it("ideal torque is the inverse of the speed ratio; compound stages multiply; chain = front ÷ rear", () => {
    expect(eq(torqueRatio([12, 36]), q(3))).toBe(true);
    expect(eq(compoundRatio(36, 12, 24, 16), q(9, 2))).toBe(true);
    expect(fmtQ(chainRatio(36, 24))).toBe("1.5");
    expect(eq(wheelPush(30, 24, 24), q(30))).toBe(true); // the spec's worked example: F 24, T_p 30, T_req 30, r_min 1 → R = 24
    expect(climbs(30, 24, 24, 30) && quickOnFlat(24, 24, q(1))).toBe(true);
    expect(climbs(30, 24, 18, 30)).toBe(false);
    expect(quickOnFlat(24, 36, q(1))).toBe(false);
  });
  it("turns: whole answers that differ from every typical slip (inverted, the driver's own turns, one turn only)", () => {
    for (const x of TURNS_POOL) {
      const a = q(x.k * x.tin, x.tout);
      expect(a.d).toBe(1);
      expect(val(a)).not.toBe((x.k * x.tout) / x.tin);
      expect(val(a)).not.toBe(x.k);
    }
    for (const ex of ofMode("turns")) for (const s of keypadSlips(ex)) expect(Math.abs(s.value - num(ex)), ex.id).toBeGreaterThan(0.4);
  });
  it("idler turns: the idler's teeth never give the right answer by accident", () => {
    for (const ex of ofMode("idler").filter((e) => P(e, "v") === 0)) {
      expect(num(ex)).toBe((P(ex, "k") * P(ex, "ti")) / P(ex, "to"));
      expect(Math.abs((P(ex, "k") * P(ex, "ti")) / P(ex, "tid") - num(ex))).toBeGreaterThan(0.4);
      expect(Math.abs((P(ex, "k") * P(ex, "tid")) / P(ex, "to") - num(ex))).toBeGreaterThan(0.4);
    }
  });
  it("compound: stage ratios whole or halves, total whole, and the 'added ratios' slip is a different number", () => {
    for (const x of COMPOUND_POOL) {
      expect([1, 2]).toContain(q(x.a, x.b).d);
      expect([1, 2]).toContain(q(x.c, x.d).d);
      const ans = val(compoundRatio(x.a, x.b, x.c, x.d)) * x.k;
      expect(Number.isInteger(ans)).toBe(true);
      expect(Math.abs(x.k * (x.a / x.b + x.c / x.d) - ans)).toBeGreaterThan(0.4);
    }
  });
  it("tradeoff (review M2): the pair with the biggest driven gear is a trap in at least a third of the items; hints speak of the ratio", () => {
    expect(TRADE_POOL.filter(tradeTrap).length / TRADE_POOL.length).toBeGreaterThanOrEqual(1 / 3);
    expect(TRADE_POOL.filter((t) => t.ask === "force" && tradeTrap(t)).length).toBeGreaterThanOrEqual(10);
    for (const k of ["gg.hint.tradeoff", "gg.hint.tradeoffSpeed"]) expect(lines[k]!.text).toMatch(/compared with its driver/);
  });
  it("tradeoff: no two pairs share a ratio, and exactly one pair is the extreme asked for", () => {
    for (const t of TRADE_POOL) {
      const r = t.pairs.map(([a, b]) => val(q(b, a)));
      expect(new Set(r).size).toBe(3);
      const best = tradeBest(t);
      expect(r[best]).toBe(t.ask === "force" ? Math.max(...r) : Math.min(...r));
    }
  });
  it("chain: front ÷ rear is whole or a half (typed 1.5 or 3/2)", () => {
    for (const c of CHAIN_POOL) expect([1, 2]).toContain(chainRatio(c.f, c.r).d);
    expect(parseEntry("3/2")).toBe(1.5);
    expect(parseEntry("1.5")).toBe(1.5);
    expect(Number.isNaN(parseEntry("3/"))).toBe(true);
    for (const ex of ofMode("chain").filter((e) => P(e, "v") === 1)) expect(validateAnswer(ex.answer, parseEntry(`${P(ex, "f")}/${P(ex, "r")}`)).correct).toBe(true);
  });
  it("hill: the biggest rear sprocket is the easiest climb (the most wheel push)", () => {
    for (const h of HILL_POOL) expect(Math.max(...h.rears)).toBe(h.rears[2]);
  });
});

describe("exact truss solver (method of joints)", () => {
  it("every library truss is determinate (m + 3 = 2j), every member is 3, 4, 5 or 6 long, and every load case solves with zero residual at every joint", () => {
    expect(TRUSSES.length).toBe(8);
    for (const t of TRUSSES) {
      expect(determinate(t), t.id).toBe(true);
      for (const m of t.members) expect([3, 4, 5, 6]).toContain(memberLength(t, m));
      for (const c of loadCases(t))
        for (const kN of [8, 16, 24, 32]) {
          const loads = loadsOf(t, c.joints, kN);
          const s = solveTruss(t, loads);
          for (const r of jointResidual(t, loads, s)) expect(isZero(r), `${t.id} ${c.id}`).toBe(true);
          // the supports carry the whole load
          expect(val(s.reaction.py) + val(s.reaction.ry)).toBeCloseTo(kN * c.joints.length, 9);
          expect(isZero(s.reaction.px)).toBe(true);
        }
    }
    expect(TRUSSES.find((t) => t.id === "pratt3")!.members).toHaveLength(13);
    expect(TRUSSES.find((t) => t.id === "pratt3")!.joints).toHaveLength(8);
  });
  it("the spec's worked check: king post, P = 8 kN at C → rafters 5 kN C, tie halves 3 kN T, king post 0; the hoist at D → CD = +H", () => {
    const s = solveTruss(KING, { C: 8 }).force;
    expect([fmtQ(s.AC!), fmtQ(s.BC!), fmtQ(s.AD!), fmtQ(s.DB!), fmtQ(s.CD!)]).toEqual(["-5", "-5", "3", "3", "0"]);
    const h = solveTruss(KING, { D: 16 }).force;
    expect([fmtQ(h.CD!), fmtQ(h.AC!), fmtQ(h.AD!)]).toEqual(["16", "-10", "6"]);
    for (const P0 of [8, 16, 24, 32]) expect(eq(solveTruss(KING, { C: P0 }).force.AC!, q(-5 * P0, 8))).toBe(true);
    for (const P0 of [8, 16, 24, 32]) expect(fmtQ(rafterForce(P0))).toBe(String((5 * P0) / 8));
  });
  it("the cached 1 kN solution, scaled, equals a direct solve for every case and load", () => {
    for (const [tr, t] of TRUSSES.entries())
      for (const [lc, c] of loadCases(t).entries())
        for (const kN of [8, 16, 24, 32]) {
          const direct = solveTruss(t, loadsOf(t, c.joints, kN)).force, cached = trussCase({ tr, lc, kN }).sol.force;
          for (const m of t.members) expect(eq(direct[m.id]!, cached[m.id]!), `${t.id} ${c.id} ${m.id}`).toBe(true);
        }
  });
  it("review H1: the zero rule is sound (whenever it names a member, the solver agrees it is zero), and every zero in a label item has it", () => {
    for (const [tr, t] of TRUSSES.entries())
      for (const [lc, c] of loadCases(t).entries()) {
        const loads = loadsOf(t, c.joints, 8), sol = solveTruss(t, loads);
        for (const m of t.members) if (zeroReason(t, loads, m.id)) expect(isZero(sol.force[m.id]!), `${t.id} ${c.id} ${m.id}`).toBe(true);
        void tr;
      }
    for (const ex of ofMode("label")) {
      if (ex.answer.kind !== "match") throw new Error("match");
      const { t, loads } = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") });
      const zs = Object.keys(ex.answer.pairs).filter((k) => ex.answer.kind === "match" && ex.answer.pairs[k] === "Z");
      for (const z of zs) expect(zeroReason(t, loads, z), `${ex.id} ${z}`).not.toBeNull();
      // the worked model gives each zero member its reason
      const steps = modelSteps(ex);
      for (const z of zs) expect(steps.some((s) => s.startsWith(`${z}: no force. At `)), `${ex.id} ${z}`).toBe(true);
    }
    expect(ofMode("label").some((e) => e.answer.kind === "match" && Object.values(e.answer.pairs).includes("Z"))).toBe(true);
    // the symmetry-only zero the review found (Pratt, 3 panels, every top joint loaded: CG) is never asked
    const p3 = TRUSSES.find((t) => t.id === "pratt3")!;
    const top = loadsOf(p3, loadCases(p3).find((c) => c.id === "top")!.joints, 8);
    expect(isZero(solveTruss(p3, top).force.CG!)).toBe(true);
    expect(zeroReason(p3, top, "CG")).toBeNull();
  });
  it("review H2: every truss item has symmetric loads (each support pushes up half the total) and is worked joint by joint from a support, two unknowns at a time; the sweep reproduces the solver", () => {
    const items = ALL.filter((e) => ["member", "label", "zero"].includes(modeOf(e)));
    for (const ex of items) {
      const x = { tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") };
      const { t, loads, sol } = trussCase(x);
      expect(isSymmetricLoad(t, loads), ex.id).toBe(true);
      expect(val(sol.reaction.py)).toBe(supportPush(x));
      expect(val(sol.reaction.ry)).toBe(supportPush(x));
      const order = sweepTruss(t, loads);
      expect(order, ex.id).not.toBeNull();
      // re-solve each joint in sweep order from the knowns alone (two equations, ≤ 2 unknowns) and compare with the solver
      const known: Record<string, Q> = {};
      for (const step of order!) {
        const j = t.joints.find((jj) => jj.id === step.joint)!;
        let fx = q(0), fy = q(-(loads[j.id] ?? 0));
        if (j.id === t.pin || j.id === t.roller) fy = add(fy, q(supportPush(x)));
        const dirOf = (mid: string) => {
          const mm = t.members.find((m) => m.id === mid)!, o = t.joints.find((jj) => jj.id === (mm.a === j.id ? mm.b : mm.a))!;
          const L = Math.hypot(o.x - j.x, o.y - j.y);
          return [q(o.x - j.x, L), q(o.y - j.y, L)] as const;
        };
        for (const mm of t.members.filter((m) => (m.a === j.id || m.b === j.id) && m.id in known)) {
          const [dx, dy] = dirOf(mm.id);
          fx = add(fx, mul(known[mm.id]!, dx));
          fy = add(fy, mul(known[mm.id]!, dy));
        }
        // unknowns u·d1 + w·d2 = −(fx, fy)
        const [a, b] = step.members;
        const [a1, a2] = dirOf(a!);
        if (!b) {
          const u = !isZero(a1) ? div(neg(fx), a1) : div(neg(fy), a2);
          known[a!] = u;
        } else {
          const [b1, b2] = dirOf(b);
          const det = sub(mul(a1, b2), mul(a2, b1));
          known[a!] = div(sub(mul(neg(fx), b2), mul(neg(fy), b1)), det);
          known[b] = div(sub(mul(a1, neg(fy)), mul(a2, neg(fx))), det);
        }
      }
      for (const m of t.members) expect(eq(known[m.id]!, sol.force[m.id]!), `${ex.id} ${m.id}`).toBe(true);
    }
    // a member item's worked model walks the joints from a support to the asked member
    for (const ex of ofMode("member")) {
      const steps = modelSteps(ex), mb = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") }).t.members[P(ex, "mb")]!.id;
      expect(steps[0]).toMatch(/Each support pushes up \d+ kN/);
      expect(steps.slice(1, -1).some((s) => s.includes(` ${mb} `) || s.includes(`: ${mb} `))).toBe(true);
    }
    // the review's single off-centre cases are gone: no Warren item with the load at C or F alone
    for (const ex of [...ofMode("member"), ...ofMode("label")]) {
      const t = TRUSSES[P(ex, "tr")]!;
      if (t.id === "warren") expect(["C", "F"]).not.toContain(loadCases(t)[P(ex, "lc")]!.id);
    }
  });
  it("member items: levels 1–4 never ask a zero member (|F| ≥ 1 kN), and the answer is the solver's sign", () => {
    for (const ex of ofMode("member")) {
      const { t, sol } = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") });
      const f = sol.force[t.members[P(ex, "mb")]!.id]!;
      expect(Math.abs(val(f))).toBeGreaterThanOrEqual(1);
      expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(kindOf(f));
    }
    expect(MEMBER_KING().length + MEMBER_FLAT().length).toBeGreaterThanOrEqual(40);
  });
  it("label: the answer is every member's solver sign; levels 3–4 have no zero member; level 5+ has a few", () => {
    for (const ex of ofMode("label")) {
      const { t, sol } = trussCase({ tr: P(ex, "tr"), lc: P(ex, "lc"), kN: P(ex, "kN") });
      if (ex.answer.kind !== "match") throw new Error("match");
      for (const m of t.members) expect(ex.answer.pairs[m.id]).toBe(kindOf(sol.force[m.id]!));
      const zeros = Object.values(ex.answer.pairs).filter((k) => k === "Z").length;
      if (P(ex, "lv") < 5) expect(zeros, ex.id).toBe(0);
      expect(t.members.length).toBeGreaterThanOrEqual(5);
      expect(t.members.length).toBeLessThanOrEqual(13);
    }
    expect(LABEL_POOLS.any().length).toBeGreaterThanOrEqual(20);
  });
  it("zero: exactly one of the three options carries no force, shown by a joint rule; the others carry ≥ 1 kN", () => {
    for (const z of ZERO_POOL()) {
      const { t, sol, loads } = trussCase(z);
      expect(isZero(sol.force[z.zero]!)).toBe(true);
      expect(zeroReason(t, loads, z.zero)).not.toBeNull();
      for (const o of z.others) expect(Math.abs(val(sol.force[o]!))).toBeGreaterThanOrEqual(1);
    }
  });
  it("hoist: on the king post only CD goes from no force to tension when the load moves from C to D", () => {
    for (const h of HOIST_POOL) {
      const before = solveTruss(KING, { C: h.kN }).force, after = solveTruss(KING, { D: h.kN }).force;
      const changedToT = KING.members.filter((m) => isZero(before[m.id]!) && kindOf(after[m.id]!) === "T").map((m) => m.id);
      expect(changedToT).toEqual(["CD"]);
    }
  });
});

describe("test data and decision matrices", () => {
  it("fair: exactly one plan changes only the tested variable; distractors change two (incl. the tested one) or only another", () => {
    for (const f of FAIR_POOL) {
      const fair = f.plans.filter(([a, b]) => isFair(a!, b!, f.x));
      expect(fair).toHaveLength(1);
      f.plans.forEach(([a, b], i) => {
        const c = changed(a!, b!);
        if (f.kinds[i] === "two") expect(c.length === 2 && c.includes(f.x)).toBe(true);
        if (f.kinds[i] === "wrongvar") expect(c.length === 1 && c[0] !== f.x).toBe(true);
      });
    }
    expect(FAIR_POOL.length).toBeGreaterThanOrEqual(30);
  });
  it("mean: whole-meter trials with a sum divisible by 3; the mean differs from the median in at least half the items", () => {
    for (const t of TRIALS3) expect((t[0]! + t[1]! + t[2]!) % 3).toBe(0);
    const differ = ofMode("mean").filter((e) => { const t = [P(e, "t0"), P(e, "t1"), P(e, "t2")].sort((a, b) => a - b); return t[1] !== num(e); }).length;
    expect(differ / ofMode("mean").length).toBeGreaterThanOrEqual(0.5);
  });
  it("rerun (review M1): the note decides, not the size; the fault's effect matches the result; whole new mean; distinct slips", () => {
    const kinds = new Set<string>();
    for (const z of RERUN_POOL) {
      const effect = FAULTS[z.note]!.effect;
      kinds.add(effect);
      if (effect === "low") expect(z.t[z.fault]).toBe(Math.min(...z.t));
      if (effect === "high") expect(z.t[z.fault]).toBe(Math.max(...z.t));
      if (effect === "either") { expect(z.t[z.fault]).toBeGreaterThan(Math.min(...z.t)); expect(z.t[z.fault]).toBeLessThan(Math.max(...z.t)); }
      const good = z.t.filter((_, i) => i !== z.fault);
      expect((good[0]! + good[1]! + z.x) % 3).toBe(0);
    }
    expect([...kinds].sort()).toEqual(["either", "high", "low"]);
    // "re-run the lowest" works in at most about half the items
    expect(RERUN_POOL.filter((z) => z.t[z.fault] === Math.min(...z.t)).length / RERUN_POOL.length).toBeLessThanOrEqual(0.65);
    expect(FAULTS.find((f) => /sandbag/.test(f.text))!.effect).toBe("high"); // a lighter kart climbs farther
    for (const ex of ofMode("rerun").filter((e) => P(e, "v") === 1)) for (const s of keypadSlips(ex)) expect(Math.abs(s.value - num(ex)), `${ex.id} ${s.why}`).toBeGreaterThan(0.4);
  });
  it("combine: each table's best part comes from a different design, with no ties", () => {
    for (const c of COMBINE_POOL) {
      expect(new Set(combineBest(c)).size).toBe(3);
      for (const v of c.vals) expect(new Set(v).size).toBe(3);
    }
  });
  it("matrices: totals ≤ 60; pick has a unique winner ≥ 2 clear; from level 4 the plain-sum winner differs; pickC's top design fails a constraint", () => {
    for (const x of [...MATRIX_POOLS.total, ...MATRIX_POOLS.pick, ...MATRIX_POOLS.pickC]) for (const d of x.mx.designs) expect(weighted(x.mx, d)).toBeLessThanOrEqual(60);
    for (const x of MATRIX_POOLS.pick) {
      expect(bestPassing(x.mx, false)).toBe(x.ask);
      const ps = x.mx.designs.map(plain);
      expect(ps.indexOf(Math.max(...ps))).not.toBe(x.ask);
      const ts = x.mx.designs.map((d) => weighted(x.mx, d)).sort((a, b) => b - a);
      expect(ts[0]! - ts[1]!).toBeGreaterThanOrEqual(2);
    }
    for (const x of MATRIX_POOLS.pickC) {
      const top = bestPassing(x.mx, false);
      expect(passes(x.mx, x.mx.designs[top]!)).toBe(false);
      expect(failsWhy(x.mx, x.mx.designs[top]!)).not.toBeNull();
      expect(bestPassing(x.mx, true)).toBe(x.ask);
      expect(passes(x.mx, x.mx.designs[x.ask]!)).toBe(true);
    }
    for (const x of MATRIX_POOLS.weights) {
      expect(bestPassing({ ...x.mx, weights: x.newW! }, false)).toBe(x.ask);
      expect(bestPassing(x.mx, false)).not.toBe(x.ask);
    }
    for (const x of MATRIX_POOLS.total) expect(x.mx.weights.some((w) => w !== 1)).toBe(true);
  });
  it("matrix params round-trip: the board's matrix is the generator's", () => {
    for (const ex of [...ofMode("pick"), ...ofMode("total"), ...ofMode("weights")]) {
      const mx = matrixOf(ex);
      if (modeOf(ex) === "total") expect(num(ex)).toBe(weighted(mx, mx.designs[P(ex, "ask")]!));
      if (modeOf(ex) === "pick") expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(`d${bestPassing(mx, hasConstraints(mx))}`);
      if (modeOf(ex) === "weights") expect(ex.answer.kind === "choice" && ex.answer.correct).toBe(`d${bestPassing(matrixOf(ex, "new"), false)}`);
    }
  });
  it("Hill Climb Day: levels 0–4 the smallest sprocket that climbs (1, 2 or 3 climb, so the answer is not always the biggest); 5–7 exactly one meets every rule", () => {
    const rank = new Set<number>();
    for (const rules of [1, 2, 3] as const)
      for (const c of CLIMB_POOLS[rules]) {
        const fails = c.opts.map((o, i) => climbFails(c, rules, o, c.price[i]));
        if (rules > 1) expect(fails.filter((f) => f.length === 0)).toHaveLength(1);
        else {
          const ok = c.opts.filter((_, i) => fails[i]!.length === 0);
          expect(ok.length).toBeGreaterThanOrEqual(1);
          expect(c.opts[climbAnswer(c, 1)]).toBe(Math.min(...ok));
          rank.add([...c.opts].sort((a, b) => a - b).indexOf(c.opts[climbAnswer(c, 1)]!));
        }
        expect(climbs(c.tp, c.f, c.r0, c.need)).toBe(false); // the kart really stalled
        // the integer checks agree with the exact rational rules
        c.opts.forEach((o, i) => {
          expect(fails[i]!.includes("climb")).toBe(!climbs(c.tp, c.f, o, c.need));
          if (rules >= 2) expect(fails[i]!.includes("flat")).toBe(!quickOnFlat(c.f, o, q(c.rmin[0], c.rmin[1])));
          expect(Number.isInteger(val(wheelPush(c.tp, c.f, o)))).toBe(true);
        });
        if (rules === 2) expect(fails.map((f) => f.join("+")).sort()).toEqual(["", "climb", "flat"]);
        if (rules === 3) expect(fails.some((f) => f.length === 1 && f[0] === "budget")).toBe(true);
      }
    expect([...rank].sort()).toEqual([0, 1, 2]); // the answer is the smallest, middle or biggest option
    for (const ex of ofMode("climb")) {
      const c = climbOf(ex), rules = P(ex, "rules") as 1 | 2 | 3;
      const right = ex.answer.kind === "choice" ? Number(ex.answer.correct.slice(1)) : -1;
      expect(right).toBe(climbAnswer(c, rules));
      expect(climbFails(c, rules, c.opts[right]!, c.price[right])).toEqual([]);
    }
  });
});

describe("bench layout: every printed tooth count fits its hub; the crank stays on the bench (QA M1, M6)", () => {
  const fits = (t: number, m: number) => hubR((m * t) / 2, m) >= HUB_MIN;
  it("straight trains (direction, crank, turns, idler): every hub holds its count; crank and last gear inside the bench", () => {
    const trains = [...[2, 3, 5].flatMap((n) => TRAINS[n]!.map((t) => t.teeth)), ...TURNS_POOL.map((x) => [x.tin, x.tout]), ...IDLER_POOL.map((x) => [x.tin, x.tid, x.tout])];
    expect(trains.length).toBeGreaterThan(250);
    for (const teeth of trains) {
      const { module, x0 } = benchFit(teeth);
      for (const t of teeth) expect(fits(t, module), `${teeth} (${t} at module ${module.toFixed(2)})`).toBe(true);
      const ax = x0 + (module * teeth[0]!) / 2 + module;
      expect(ax - crankReach((module * teeth[0]!) / 2, module), `${teeth} crank`).toBeGreaterThanOrEqual(2);
      const len = teeth.reduce((s, t) => s + t, 0) + 2;
      expect(x0 + len * module, `${teeth} right edge`).toBeLessThanOrEqual(BENCH_W - 2);
    }
  });
  it("trade pairs and compound trains: every printed count fits its hub", () => {
    for (const t of TRADE_POOL) {
      const mods = tradeModules(t.pairs);
      t.pairs.forEach(([a, b], i) => { expect(fits(a, mods[i]!)).toBe(true); expect(fits(b, mods[i]!)).toBe(true); });
    }
    for (const c of COMPOUND_POOL) {
      const { module, xa } = compoundFit(c.a, c.b, c.c, c.d);
      expect(fits(c.a, module) && fits(c.d, module), JSON.stringify(c)).toBe(true);
      expect(xa - crankReach((module * c.a) / 2, module)).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("level table, rounds and pools", () => {
  it("every level has 8 slots and closes with Hill Climb Day; ≤ 4 of a mode at level 0, ≤ 3 after; ≥ 2 games from level 1, ≥ 3 from level 3", () => {
    LEVELS.forEach((l, lv) => {
      expect(l.slots).toHaveLength(BAND);
      expect(l.slots[BAND - 1]!.mode).toBe("climb");
      expect(l.slots.slice(0, -1).some((s) => s.mode === "climb")).toBe(false);
      const counts = new Map<string, number>();
      for (const s of l.slots.slice(0, -1)) counts.set(s.mode, (counts.get(s.mode) ?? 0) + 1);
      for (const [m, c] of counts) expect(c, `L${lv} ${m}`).toBeLessThanOrEqual(lv === 0 ? 4 : 3);
      const games = new Set(l.slots.slice(0, -1).map((s) => GAME_OF[s.mode]));
      if (lv >= 1) expect(games.size).toBeGreaterThanOrEqual(2);
      if (lv >= 3) expect(games.size).toBeGreaterThanOrEqual(3);
    });
    expect(new Set(LEVELS[0]!.slots.slice(0, -1).map((s) => GAME_OF[s.mode]))).toEqual(new Set(["gears"]));
  });
  it("each level adds at most three new ideas, uses each, and only practises ideas already introduced", () => {
    const seen = new Set<string>();
    LEVELS.forEach((l, lv) => {
      const fresh = IDEAS[lv]!;
      expect(fresh.length).toBeLessThanOrEqual(3);
      for (const i of fresh) seen.add(i);
      const used = new Set(l.slots.flatMap(ideaOf));
      for (const i of fresh) expect(used.has(i), `L${lv} uses ${i}`).toBe(true);
      for (const i of used) expect(seen.has(i), `L${lv}: ${i} introduced`).toBe(true);
    });
  });
  it("inner games unlock one per level: gears (+ finale) → truss → track → review", () => {
    const first = (g: string) => LEVELS.findIndex((l) => l.slots.some((s) => GAME_OF[s.mode] === g));
    expect([first("gears"), first("climb"), first("truss"), first("track"), first("review")]).toEqual([0, 0, 1, 2, 4]);
  });
  it("items' own idea tags match the level table", () => {
    for (const seed of SEEDS.slice(0, 5))
      for (let level = 0; level <= GG_MAX_LEVEL; level++)
        generateBand(gearGarage, level, seed, BAND).forEach((ex, i) => expect(ideasOfItem(ex).sort(), ex.id).toEqual(ideaOf(LEVELS[level]!.slots[i]!).sort()));
  });
  it("every pool is at least as big as the slots that draw from it, so a round never repeats a gear set, truss + load, table or matrix", () => {
    const size: Record<string, number> = {
      train2: TRAINS[2]!.length, train3: TRAINS[3]!.length, train5: TRAINS[5]!.length, turns: TURNS_POOL.length, tradeoff: TRADE_POOL.length, idler: IDLER_POOL.length, compound: COMPOUND_POOL.length,
      chain: CHAIN_POOL.length, hill: HILL_POOL.length, memberKing: MEMBER_KING().length, memberFlat: MEMBER_FLAT().length, "label-king": LABEL_POOLS.king().length, "label-warren": LABEL_POOLS.warren().length,
      "label-any": LABEL_POOLS.any().length, zero: ZERO_POOL().length, force: 4, hoist: HOIST_POOL.length, fair: FAIR_POOL.length, trials: TRIALS_TEXT.length, trials3: TRIALS3.length, rerun: RERUN_POOL.length,
      combine: COMBINE_POOL.length, total: MATRIX_POOLS.total.length, pick: MATRIX_POOLS.pick.length, pickC: MATRIX_POOLS.pickC.length, weights: MATRIX_POOLS.weights.length,
      climb1: CLIMB_POOLS[1].length, climb2: CLIMB_POOLS[2].length, climb3: CLIMB_POOLS[3].length,
    };
    for (const [k, slots] of Object.entries(POOL_SLOTS)) expect(size[k], k).toBeGreaterThanOrEqual(slots.length);
    // spec pools: ≥ 40 gear trains, ≥ 30 data tables, ≥ 30 matrices
    expect(TRAINS[2]!.length + TRAINS[3]!.length + TRAINS[5]!.length + TURNS_POOL.length + IDLER_POOL.length).toBeGreaterThanOrEqual(40);
    expect(TRIALS3.length + RERUN_POOL.length + COMBINE_POOL.length).toBeGreaterThanOrEqual(30);
    expect(Object.values(MATRIX_POOLS).reduce((s, p) => s + p.length, 0)).toBeGreaterThanOrEqual(30);
    for (const l of LEVELS) for (const s of l.slots) expect(POOL_SLOTS[poolKey(s)]).toBeDefined();
  });
  it("no repeated pool pick within a round, across every band the round builds", () => {
    for (const seed of SEEDS.slice(0, 10))
      for (let level = 0; level <= GG_MAX_LEVEL; level++) {
        const round = buildRound(gearGarage, { level, seed });
        const keys = round.exercises.filter((e) => !e.tutorial).map((e) => `${modeOf(e)}|${JSON.stringify({ ...e.params, lv: 0 })}|${JSON.stringify(e.answer.kind === "choice" ? e.answer.correct : "")}`);
        // items of the same pool with identical givens would print identically
        const dup = keys.filter((k, i) => keys.indexOf(k) !== i && !k.startsWith("trials|"));
        expect(dup, `seed ${seed} L${level}`).toEqual([]);
      }
  });
  it("an all-first-try round reaches level + 3 (or the top) and meets at most two inner games beyond its level's", () => {
    const cfg = gearGarage.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= GG_MAX_LEVEL; level++) {
        const round = buildRound(gearGarage, { level, seed });
        const own = new Set(LEVELS[level]!.slots.map((s) => GAME_OF[s.mode]));
        let st = initialProgression(cfg, startDifficultyFor(level, cfg));
        const extra = new Set<string>();
        let top = 0;
        while (!isRoundComplete(st, cfg)) {
          const ex = selectNextExercise(round, st, cfg)!;
          if (!own.has(gameOf(ex))) extra.add(gameOf(ex));
          top = Math.max(top, ex.difficulty);
          st = applyResult(markPlayed(st, ex.id), result(ex), cfg);
        }
        expect(extra.size).toBeLessThanOrEqual(2);
        expect(top).toBe(Math.min(GG_MAX_LEVEL + 1, level + 3));
      }
  });
  it("Hill Climb Day ends every round at every pace; at most 4 items of a mode per round", () => {
    const cfg = gearGarage.progression;
    for (const seed of SEEDS.slice(0, 8))
      for (let level = 0; level <= GG_MAX_LEVEL; level++)
        for (const attempts of [1, 2, 3]) {
          const round = buildRound(gearGarage, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const seq: Exercise[] = [];
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            seq.push(ex);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
          expect(modeOf(seq.at(-1)!), `seed ${seed} L${level} a${attempts}`).toBe("climb");
          const counts = new Map<string, number>();
          for (const e of seq) counts.set(modeOf(e), (counts.get(modeOf(e)) ?? 0) + 1);
          for (const [m, c] of counts) expect(c, `seed ${seed} L${level} a${attempts} ${m}`).toBeLessThanOrEqual(4);
        }
  });
  it("Dabble explains every inner game the first time it appears in a round, and every new idea", () => {
    const cfg = gearGarage.progression;
    for (const seed of SEEDS.slice(0, 6))
      for (let level = 0; level <= GG_MAX_LEVEL; level++)
        for (const attempts of [1, 3]) {
          const round = buildRound(gearGarage, { level, seed });
          let st = initialProgression(cfg, startDifficultyFor(level, cfg));
          const games = new Set<string>(), fresh = new Set<string>();
          while (!isRoundComplete(st, cfg)) {
            const ex = selectNextExercise(round, st, cfg)!;
            const explains = shouldExplain(ex, [...st.played, ex.id], round.exercises, st.results.length, explainKey);
            const newIdeas = ideasOfItem(ex).filter((i) => (IDEAS[P(ex, "lv")] ?? []).includes(i)).join("+");
            if (!games.has(gameOf(ex))) expect(explains, `${ex.id}: new game`).toBe(true);
            if (newIdeas && !fresh.has(`${modeOf(ex)}:${newIdeas}`)) expect(explains, `${ex.id}: new idea`).toBe(true);
            games.add(gameOf(ex));
            if (newIdeas) fresh.add(`${modeOf(ex)}:${newIdeas}`);
            st = applyResult(markPlayed(st, ex.id), result(ex, attempts), cfg);
          }
        }
  });
});

describe("generator: determinism and lint over every level × 50 seeds", () => {
  it("every item lints, has its mode's skill, the right difficulty, a gg- id, its constant objective and its game as the variety key", () => {
    const problems: string[] = [];
    for (const seed of SEEDS)
      for (let level = 0; level <= GG_MAX_LEVEL; level++)
        for (const ex of generateBand(gearGarage, level, seed, BAND)) {
          problems.push(...lintExercise(ex));
          if (ex.difficulty !== level + 1) problems.push(`${ex.id}: difficulty`);
          if (ex.skillId !== MODE_SKILL[modeOf(ex)]) problems.push(`${ex.id}: skill`);
          if (!/^gg-[a-z]+-l\d+n\d+$/.test(ex.id)) problems.push(`${ex.id}: id`);
          if (ex.objective !== OBJECTIVE[modeOf(ex)]) problems.push(`${ex.id}: objective`);
          if (ex.variety !== gameOf(ex)) problems.push(`${ex.id}: variety`);
        }
    expect(problems).toEqual([]);
  });
  it("same (level, seed) → same round; another seed → different content", () => {
    for (let level = 0; level <= GG_MAX_LEVEL; level++) {
      expect(buildRound(gearGarage, { level, seed: 5 })).toEqual(buildRound(gearGarage, { level, seed: 5 }));
      expect(buildRound(gearGarage, { level, seed: 5 }).exercises).not.toEqual(buildRound(gearGarage, { level, seed: 6 }).exercises);
    }
    expect(generateGearGarage(4, createRng(9), 2)).toEqual(generateGearGarage(4, createRng(9), 2));
  });
  it("each item is solvable: its correct value validates and the reducer accepts it", () => {
    for (const ex of ALL) {
      const v = correctValue(ex.answer);
      expect(validateAnswer(ex.answer, v).correct, ex.id).toBe(true);
      expect(exerciseReducer(initExercise(ex), { type: "SUBMIT", value: v }).feedback?.correct, ex.id).toBe(true);
    }
  });
  it("every pick-one item has at least 3 options; the right option appears in every position of each shuffled mode", () => {
    for (const ex of ALL) if (ex.answer.kind === "choice") expect(ex.answer.options.length, ex.id).toBeGreaterThanOrEqual(3);
    for (const mode of ["direction", "crank", "member", "zero", "hoist", "trials", "drop", "combine"] as Mode[]) {
      const pos = new Set<number>();
      for (const ex of ofMode(mode)) if (ex.answer.kind === "choice") { const a = ex.answer; pos.add(a.options.findIndex((o) => o.id === a.correct)); }
      expect(pos.size, mode).toBe(3);
    }
  });
  it("number answers are whole or a half and never equal a diagnosed wrong value", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) {
      expect(Number.isInteger(num(ex) * 2), ex.id).toBe(true);
      for (const s of keypadSlips(ex)) expect(Math.abs(s.value - num(ex)), `${ex.id} ${s.why}`).toBeGreaterThan(0.4);
    }
  });
});

describe("diagnosed first-miss hints", () => {
  it("every wrong option of every choice item gets a diagnosed line that exists", () => {
    for (const ex of ALL) {
      if (ex.answer.kind !== "choice") continue;
      for (const o of ex.answer.options) {
        if (o.id === ex.answer.correct) continue;
        const d = diagnose(ex, o.id);
        expect(d, `${ex.id} ${o.id}`).not.toBeNull();
        expect(lines[`gg.hint.${d}`], `${ex.id} gg.hint.${d}`).toBeDefined();
      }
    }
  });
  it("every typical keypad slip is typable (≤ 2 decimals) and diagnosed", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric"))
      for (const s of keypadSlips(ex)) {
        const typed = Math.round(s.value * 100) / 100;
        expect(diagnose(ex, typed), `${ex.id} ${s.why}`).toBe(s.why);
      }
  });
  it("direction: same way for a pair → flip; wrong parity in a longer train → count; 'doesn't turn' → jam", () => {
    const pair = ofMode("direction").find((e) => P(e, "n") === 2)!, long = ofMode("direction").find((e) => P(e, "n") === 5)!;
    const wrong = (e: Exercise) => (e.answer.kind === "choice" ? (e.answer.correct === "cw" ? "ccw" : "cw") : "");
    expect(hintFor({ exercise: pair, lastAnswer: wrong(pair) })).toBe("gg.hint.flip");
    expect(hintFor({ exercise: long, lastAnswer: wrong(long) })).toBe("gg.hint.count");
    expect(hintFor({ exercise: pair, lastAnswer: "none" })).toBe("gg.hint.jam");
  });
  it("truss: T↔C → the cut test; 'no force' for a loaded member → it carries force; the rafter slips each get a line", () => {
    const m = ofMode("member")[0]!;
    const right = m.answer.kind === "choice" ? m.answer.correct : "";
    expect(hintFor({ exercise: m, lastAnswer: right === "T" ? "C" : "T" })).toBe("gg.hint.cut");
    expect(hintFor({ exercise: m, lastAnswer: "Z" })).toBe("gg.hint.carries");
    const f = ofMode("force")[0]!, P0 = P(f, "kN");
    expect(hintFor({ exercise: f, lastAnswer: P0 / 2 })).toBe("gg.hint.slope");
    expect(hintFor({ exercise: f, lastAnswer: P0 })).toBe("gg.hint.share");
    expect(hintFor({ exercise: f, lastAnswer: (3 * P0) / 8 })).toBe("gg.hint.tie");
  });
  it("label: a first miss names the cut test or the unloaded joints, never which member", () => {
    const ex = ofMode("label").find((e) => P(e, "lv") >= 5)!;
    if (ex.answer.kind !== "match") throw new Error("match");
    const pairs = ex.answer.pairs;
    const z = Object.keys(pairs).find((k) => pairs[k] === "Z")!;
    expect(hintFor({ exercise: ex, lastAnswer: { ...pairs, [z]: "T" } })).toBe("gg.hint.label.zero");
    const nz = Object.keys(pairs).find((k) => pairs[k] === "T")!;
    expect(hintFor({ exercise: ex, lastAnswer: { ...pairs, [nz]: "C" } })).toBe("gg.hint.label.cut");
    for (const k of ["label.zero", "label.cut", "label.mixed"]) expect(lines[`gg.hint.${k}`]!.text).not.toMatch(/\b[A-H]{2}\b/);
  });
  it("fair: two changes → two; the wrong variable → that variable's line (tested and changed named)", () => {
    for (const ex of ofMode("fair").slice(0, 40)) {
      const two = [0, 1, 2].find((i) => P(ex, `k${i}`) === 1)!, wv = [0, 1, 2].find((i) => P(ex, `k${i}`) === 2)!;
      expect(hintFor({ exercise: ex, lastAnswer: `plan${two}` })).toBe("gg.hint.two");
      const key = hintFor({ exercise: ex, lastAnswer: `plan${wv}` });
      expect(lines[key], key).toBeDefined();
      expect(key).toContain(TEST_VARS[P(ex, "x")]!);
    }
  });
  it("matrix: plain sum → weights; a constraint failure → constraint; the old winner → reweight", () => {
    const t = ofMode("total")[0]!, mx = matrixOf(t), d = mx.designs[P(t, "ask")]!;
    expect(hintFor({ exercise: t, lastAnswer: plain(d) })).toBe("gg.hint.weights");
    for (const ex of ofMode("pick").filter((e) => hasConstraints(matrixOf(e)))) {
      const m = matrixOf(ex), top = bestPassing(m, false);
      expect(hintFor({ exercise: ex, lastAnswer: `d${top}` })).toBe(`gg.hint.constraint.${failsWhy(m, m.designs[top]!)}`);
    }
    for (const ex of ofMode("weights")) expect(hintFor({ exercise: ex, lastAnswer: `d${bestPassing(matrixOf(ex), false)}` })).toBe("gg.hint.reweight");
  });
  it("Hill Climb Day: a stalling option, a too-slow one and an over-budget one each get their own line", () => {
    for (const ex of ofMode("climb")) {
      if (ex.answer.kind !== "choice") continue;
      const c = climbOf(ex), rules = P(ex, "rules") as 1 | 2 | 3;
      for (const o of ex.answer.options) {
        if (o.id === ex.answer.correct) continue;
        const i = Number(o.id.slice(1)), f = climbFails(c, rules, c.opts[i]!, c.price[i])[0];
        const h = hintFor({ exercise: ex, lastAnswer: o.id });
        if (!f) expect(h).toBe("gg.hint.smallest");
        else if (f === "climb") expect(h).toBe(rules > 1 ? "gg.hint.climbFlat" : c.opts[i]! < c.r0 ? "gg.hint.hill" : "gg.hint.climb");
        else expect(h).toBe(`gg.hint.${f}`);
      }
    }
  });
  it("every hint key has a voice line; hints never state a number answer", () => {
    for (const k of HINT_KEYS) expect(lines[`gg.hint.${k}`], k).toBeDefined();
    for (const [id, l] of Object.entries(lines)) if (id.startsWith("gg.hint.")) expect(l.text, id).not.toMatch(/\d{2}/);
  });
  it("hintFor falls back to the method line for an untypical miss", () => {
    const ex = ofMode("mean")[0]!;
    expect(hintFor({ exercise: ex, lastAnswer: 999 })).toBe(explainFor(ex));
  });
});

describe("explanations, praise and worked models", () => {
  it("every item explains, praises, shows a method card and models with lines that exist", () => {
    for (const ex of ALL) {
      expect(lines[explainFor(ex)], `${ex.id} ${explainFor(ex)}`).toBeDefined();
      for (const pr of praiseFor(ex)) expect(lines[pr], pr).toBeDefined();
      expect(methodFor(ex).length).toBeGreaterThan(20);
      expect(modelSteps(ex).length, ex.id).toBeGreaterThan(0);
      expect(lines[modelLineFor(ex)]).toBeDefined();
    }
  });
  it("praise uses the state: the worked model, a fix after a hint, or the item's method on a first try", () => {
    const ex = ofMode("turns")[0]!;
    expect(praiseFor(ex, { hintStage: 2, attempts: 3 })).toEqual(["gg.praise.model"]);
    expect(praiseFor(ex, { hintStage: 1, attempts: 2 })).toEqual(["gg.praise.fixed.teeth"]);
    expect(praiseFor(ex, { hintStage: 0, attempts: 1 })).toEqual(["gg.praise.ratio"]);
    for (const g of new Set(Object.values(FIXED_PRAISE))) expect(lines[`gg.praise.fixed.${g}`], g).toBeDefined();
    expect(praiseFor(ofMode("climb").find((e) => P(e, "rules") === 2)!)).toEqual(["gg.praise.climb"]);
  });
  it("the worked model ends at the answer for number items", () => {
    for (const ex of ALL.filter((e) => e.answer.kind === "numeric")) expect(modelSteps(ex).at(-1)!, ex.id).toContain(fmtQ(q(Math.round(num(ex) * 2), 2)));
  });
  it("screen-reader text carries the givens but never the hidden answer", () => {
    for (const ex of ALL) {
      const d = ex.a11yDescription;
      const a = ex.answer;
      if (["direction", "chain"].includes(modeOf(ex)) && a.kind === "choice" && P(ex, "v") === 0) {
        const n = P(ex, "n") || 2;
        expect(d, ex.id).not.toMatch(new RegExp(`gear ${"ABCDE"[n - 1]}[^.;]* turns (clockwise|counterclockwise)`));
      }
      if (a.kind === "numeric" && ["turns", "compound", "total", "force"].includes(modeOf(ex))) expect(d, ex.id).not.toMatch(new RegExp(`\\b${num(ex)} (turns|m\\b|kN)`));
      if (modeOf(ex) === "member" || modeOf(ex) === "label") expect(d).not.toMatch(/tension|compression|no force/i);
      if (modeOf(ex) === "pick" || modeOf(ex) === "weights") expect(d).not.toMatch(/total|wins|ruled out/i);
    }
  });
  it("objectives (grown-up text) are constant per mode and carry no numbers", () => {
    for (const o of Object.values(OBJECTIVE)) expect(o).not.toMatch(/\d/);
  });
});

describe("story, voice and labelling", () => {
  it("4 intro beats, 3 outro beats, between lines at 2, 4, 6 — all voiced, with the spec's lines", () => {
    expect(ggIntro).toHaveLength(4);
    expect(ggOutro).toHaveLength(3);
    expect(Object.keys(ggBetween)).toEqual(["2", "4", "6"]);
    for (const b of [...ggIntro, ...ggOutro, ...Object.values(ggBetween)]) expect(lines[b.line], b.line).toBeDefined();
    expect(lines["gg.story.intro1"]!.text).toMatch(/Hill Climb Day/);
    expect(lines["gg.story.outro3"]!.text).toMatch(/Gear Garage sticker/);
  });
  it("every prompt line exists; lines are prefixed gg., short, never praise ability or speed; speakers are in the cast", () => {
    for (const ex of ALL) expect(lines[ex.prompt!.line], ex.prompt!.line).toBeDefined();
    const speakers = (cast as { speakers: Record<string, unknown> }).speakers;
    for (const [id, l] of Object.entries(lines)) {
      expect(id.startsWith("gg.")).toBe(true);
      expect(l.text.length, id).toBeLessThanOrEqual(170);
      expect(l.text.toLowerCase(), id).not.toMatch(/\b(smart|clever|genius|brilliant|quick learner|speedy)\b/);
      if (l.speaker) expect(speakers[l.speaker], `${id}: ${l.speaker}`).toBeDefined();
    }
  });
  it("game numbers are labelled: example loads, example test data, game numbers in the kart log, ideal gears", () => {
    for (const ex of [...ofMode("member"), ...ofMode("label"), ...ofMode("zero"), ...ofMode("force")]) expect(ex.a11yDescription, ex.id).toMatch(/Example loads/);
    for (const ex of [...ofMode("mean"), ...ofMode("rerun"), ...ofMode("drop"), ...ofMode("combine")]) expect(ex.a11yDescription, ex.id).toMatch(/example test data/);
    for (const ex of ofMode("climb")) expect(ex.a11yDescription).toMatch(/game numbers/);
    for (const ex of ofMode("tradeoff")) expect(ex.a11yDescription).toMatch(/Ideal gears/);
    for (const ex of [...ofMode("pick"), ...ofMode("total"), ...ofMode("weights")]) expect(ex.a11yDescription).toMatch(/game scores/);
  });
  it("US English (no British spellings) in every line, prompt, option and text alternative", () => {
    const UK = /metre|colour|centre\b|favour|analys(e|ing)\b|tyre|towards|programme/i;
    for (const [id, l] of Object.entries(lines)) expect(l.text, id).not.toMatch(UK);
    for (const ex of ALL) {
      expect(`${ex.prompt!.text} ${ex.a11yDescription}`, ex.id).not.toMatch(UK);
      const a = ex.answer;
      const opts = a.kind === "choice" || a.kind === "set" ? a.options : a.kind === "match" ? [...a.items, ...a.targets] : [];
      for (const o of opts) expect(o.text ?? "").not.toMatch(UK);
      for (const s of modelSteps(ex)) expect(s).not.toMatch(UK);
    }
  });
  it("docs = code: the world doc lists every level's label, every inner game, every skill and a review-flag section with dated sources", () => {
    const doc = readFileSync("docs/worlds/gear-garage.md", "utf8");
    for (const l of LEVELS) expect(doc, l.label).toContain(l.label);
    for (const g of ["Gear Bench", "Roof Truss", "Test Track", "Design Review", "Hill Climb Day"]) expect(doc).toContain(g);
    for (const s of gearGarage.skillIds) expect(doc).toContain(s);
    expect(doc).toMatch(/## Review flags/);
    expect(doc).toContain("2026-12-18");
  });
});
