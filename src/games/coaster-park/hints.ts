import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { IDEAS, barsFor, BARS_SCENES } from "./generator";
import {
  CAR_NAME, type Car, type ClearOutcome, EVIDENCE, G, type Mode, PARTICLE_QS, type ParticlePic, SCENARIOS, STORE_TEXT, type Store, accelMistakes, afterLoss,
  budgetMistakes, changeById, clearOutcome, clearWhy, dialSolutions, dialWhy, dropMistakes, energyHeight, fmtNum, gameOf, keMistakes, keFactor, lighter, lossMistakes,
  modeOf, p, parseBars, parseDial, peMistakes, pushWhy, round2, scaleMistakes, threshold, barsTotal, jarMistakes,
} from "./logic";

/**
 * Helper (Brix, the ride engineer), praise and worked models — pure, unit-tested.
 * Round-start lines explain the METHOD of the item's inner game (and each new idea the first time it appears in a
 * round, via `explainKey`). First-miss lines are diagnosed from the wrong answer (`diagnose`): each names the likely
 * misconception and points at the method without giving the answer. The second miss shows `modelSteps(ex)` on the
 * board, one line per runner step, with the answer filled in to confirm.
 */
type Ex = Pick<Exercise, "params" | "answer">;

/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params). */
export function ideasOfItem(ex: Pick<Exercise, "params">): string[] {
  const mode = modeOf(ex);
  if (mode === "clear") return p(ex, "loss") ? ["clear", "friction"] : ["clear"];
  if (mode === "stores") return p(ex, "n") === 4 ? ["stores", "elastic"] : ["stores"];
  if (mode === "order") return ["order", ...(p(ex, "n") >= 3 ? ["hills3"] : []), ...(p(ex, "n") >= 4 ? ["hills4"] : []), ...(p(ex, "dec") ? ["decoy"] : [])];
  return [mode];
}
/**
 * GameRunner `helper.explainKey`: Brix explains each inner game the first time it appears in a round, and each idea
 * that is new at the item's level the first time that idea appears (so nothing new ever arrives unexplained).
 */
export function explainKey(ex: Pick<Exercise, "params">): string {
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}

/** Explanation line id for the item. */
export function explainFor(ex: Pick<Exercise, "params">): string {
  const mode = modeOf(ex);
  if (mode === "clear" && p(ex, "loss")) return "cp.help.clearf";
  if (mode === "order" && p(ex, "dec")) return "cp.help.orderx";
  if (mode === "pe") return "cp.help.peGpe";
  if (mode === "drop") return "cp.help.dropGpe";
  return `cp.help.${mode}`;
}

const near = (a: number, b: number) => Math.abs(round2(a) - round2(b)) < 0.006;
const findWhy = <W extends string>(xs: { value: number; why: W }[], n: number) => xs.find((x) => near(x.value, n))?.why ?? null;

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const n = typeof value === "number" ? value : NaN;
  const tag = (fam: string, w: string | null) => (w ? `${fam}.${w}` : null);
  switch (mode) {
    case "pe": return tag("pe", findWhy(peMistakes(p(ex, "mass"), p(ex, "h")), n));
    case "drop": return tag("drop", findWhy(dropMistakes(p(ex, "mass"), p(ex, "h1"), p(ex, "h2")), n));
    case "ke": return tag("ke", findWhy(keMistakes(p(ex, "mass"), p(ex, "v")), n));
    case "scale": return tag("scale", findWhy(scaleMistakes(p(ex, "e0"), p(ex, "mf"), p(ex, "sf")), n));
    case "accel": return tag("accel", findWhy(accelMistakes(p(ex, "f"), p(ex, "mass"), p(ex, "other")), n));
    case "budget": return n === 0 ? "budget.usedUp" : tag("budget", findWhy(budgetMistakes(p(ex, "total"), p(ex, "known")), n));
    case "loss": return n === 0 ? "budget.usedUp" : tag("loss", findWhy(lossMistakes(p(ex, "e"), p(ex, "loss")), n));
    case "jar": {
      const total = p(ex, "base") + p(ex, "added");
      const w = findWhy(jarMistakes(p(ex, "base"), p(ex, "added"), p(ex, "kind")), n);
      if (w) return `jar.${w}`;
      if (!Number.isFinite(n)) return null;
      return n < total ? (p(ex, "kind") ? "jar.gasMass" : "jar.gone") : n > total ? "jar.heavier" : null;
    }
    case "clear": return typeof value === "string" ? `clear.${clearWhy(p(ex, "h1"), p(ex, "h2"), p(ex, "loss"), value as ClearOutcome)}` : null;
    case "heavy": return value === "more" ? "heavy.more" : value === "less" ? "heavy.less" : null;
    case "dial": {
      if (typeof value !== "string") return null;
      const [a, b] = parseDial(value);
      return `dial.${dialWhy(p(ex, "target"), a, b)}`;
    }
    case "push": {
      if (value !== "red" && value !== "blue") return null;
      return `push.${pushWhy(value, { red: p(ex, "mr"), blue: p(ex, "mb") }, { red: p(ex, "vr"), blue: p(ex, "vb") })}`;
    }
    case "after": return value === "same" ? "after.same" : value === "red" || value === "blue" ? "after.heavier" : null;
    case "stores": {
      if (!value || typeof value !== "object") return null;
      const a = ex.answer;
      if (a.kind !== "match") return null;
      const wrong = a.items.find((it) => (value as Record<string, string>)[it.id] !== a.pairs[it.id]);
      return wrong ? `stores.${a.pairs[wrong.id]}` : null;
    }
    case "bars": {
      const b = typeof value === "string" ? parseBars(value) : null;
      if (!b) return null;
      const start = barsFor(BARS_SCENES[p(ex, "sc")] ?? "dip", p(ex, "e"), p(ex, "q")).before;
      return barsTotal(b) < barsTotal(start) ? "bars.usedUp" : "bars.created";
    }
    case "change": {
      if (!Array.isArray(value)) return null;
      const a = ex.answer;
      if (a.kind !== "set") return null;
      const wrong = (value as string[]).map((id) => changeById(id)).find((c) => c && c.tag !== "chemical");
      if (wrong) return `change.${wrong.tag}`;
      return a.correct.some((id) => !(value as string[]).includes(id)) ? "change.missed" : null;
    }
    case "evidence": {
      if (typeof value !== "string") return null;
      const sc = SCENARIOS[p(ex, "sc")] ?? "caramel";
      return value === EVIDENCE[sc].right ? null : `evid.${sc}.${value}`;
    }
    case "particles": {
      if (typeof value !== "string") return null;
      const q = PARTICLE_QS[p(ex, "q")] ?? "dissolve";
      const pic = value as ParticlePic;
      if (pic === "gasp") return q === "expand" ? "pt.gaspSolid" : "pt.gaspLiquid";
      return ["vanished", "lump", "bigger", "solid"].includes(pic) ? `pt.${pic}` : null;
    }
    case "gas": return typeof value === "string" && ["destroyed", "nomass", "less", "more"].includes(value) ? `gas.${value}` : null;
    case "order": {
      if (!Array.isArray(value)) return null;
      return (value as string[]).includes("hx") ? "order.decoy" : "order.order";
    }
  }
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `cp.hint.${d}` : explainFor(st.exercise);
}

/** True when a keypad value is right only via the answer's `also` list (GPE / dip KE worked with g = 9.8). */
export function usedAlso(ex: Pick<Exercise, "answer">, value: unknown): boolean {
  const a = ex.answer;
  if (a.kind !== "numeric" || typeof value !== "number" || !a.also?.length) return false;
  const near = (x: number) => Math.abs(value - x) <= a.tolerance + 1e-9;
  return !near(a.value) && a.also.some(near);
}

/** Praise the process the item needed (never speed or ability). */
export function praiseFor(ex: Pick<Exercise, "params">): string[] {
  switch (modeOf(ex)) {
    case "pe": case "ke": case "drop": case "accel": return ["cp.praise.calcPlaced", "cp.praise.calc2"];
    case "clear": case "heavy": return ["cp.praise.predict"];
    case "dial": case "scale": return ["cp.praise.dial"];
    case "push": case "after": return ["cp.praise.force"];
    case "stores": case "budget": case "bars": case "loss": return ["cp.praise.energy"];
    case "change": case "evidence": case "jar": case "gas": return ["cp.praise.chem"];
    case "particles": return ["cp.praise.particles"];
    case "order": return ["cp.praise.order"];
  }
}

/** The method card shown on the board after a first miss (and kept while the model shows). */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "pe": return "GPE = m × g × h, with g = 10 N/kg. 1 kJ = 1000 J.";
    case "clear": return p(ex, "loss") ? "Energy height left = start height − friction's share. Clears only if it's higher than the crest." : "No friction: the car can climb back to its start height, never higher.";
    case "heavy": return "GPE = m × g × h and KE = ½ × m × v²: both grow with mass, so the mass cancels.";
    case "drop": return "KE in the dip = GPE lost = m × g × (drop in height).";
    case "ke": return "KE = ½ × m × v². Square the speed first.";
    case "dial": return "KE grows by (mass factor) × (speed factor)².";
    case "scale": return "Mass × 2 → KE × 2. Speed × 2 → KE × 4. Speed × ½ → KE × ¼.";
    case "push": return "Newton's third law: the two pushes are equal in size and opposite in direction.";
    case "after": return "Same force on both: a = F ÷ m, so less mass means a bigger change in speed.";
    case "accel": return "a = F ÷ m. Both cars feel the same force; use the mass of the car you're asked about.";
    case "stores": return "High and still: GPE. Moving: KE. Warm: thermal. Stretched or squashed: elastic.";
    case "budget": return "Energy in = energy out. Nothing is used up; it is transferred.";
    case "bars": return "The total energy (all the bars added) stays the same.";
    case "loss": return "Heat = loss% of the start. Energy left = start − heat.";
    case "change": return "Chemical change: a new substance forms (gas, new smell, can't be undone).";
    case "evidence": return "A new substance means a chemical change. Colour alone isn't enough.";
    case "jar": return "Closed container: nothing gets in or out, so the total mass stays the same.";
    case "particles": return "Particles never grow, shrink or vanish: they move, spread out or pack together.";
    case "gas": return "Gas has mass. In an open container it can escape; in a sealed one it can't.";
    case "order": return "Each crest must be below the car's energy height at that point, and that height falls every section.";
  }
}

const kJ = (x: number) => `${fmtNum(x)} kJ`;

/** Worked model (second miss): one line per runner step. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  switch (mode) {
    case "pe": {
      const mass = p(ex, "mass"), h = p(ex, "h");
      return [`GPE = m × g × h = ${mass} × ${G} × ${h}`, `= ${fmtNum(mass * G * h)} J`, `÷ 1000 = ${kJ((mass * G * h) / 1000)}`];
    }
    case "clear": {
      const h1 = p(ex, "h1"), h2 = p(ex, "h2"), loss = p(ex, "loss");
      const e = energyHeight(h1, loss);
      const out = clearOutcome(h1, h2, loss);
      return [
        loss ? `Friction takes ${loss}% of the energy: energy height left = ${h1} m × ${(100 - loss) / 100} = ${fmtNum(e)} m.` : `No friction: the car can climb back up to ${h1} m.`,
        `The crest is ${h2} m.`,
        out === "clears" ? `${fmtNum(e)} m is higher than ${h2} m, so it clears the crest with speed to spare.` : out === "just" ? `${fmtNum(e)} m equals ${h2} m: it just reaches the top with no speed left.` : `${fmtNum(e)} m is lower than ${h2} m, so it can't reach the top and rolls back.`,
      ];
    }
    case "heavy": {
      const m1 = p(ex, "m1"), m2 = p(ex, "m2"), h = p(ex, "h");
      return [
        `Heavier car at the top: GPE = ${m2} × ${G} × ${h} J, more than the ${m1} kg car's.`,
        p(ex, "q") ? "At the bottom all of it is KE = ½ × m × v². Mass is on both sides, so v is the same." : "To climb a crest it needs m × g × h again. Mass is on both sides, so it cancels.",
        p(ex, "q") ? "Same speed as the lighter car." : `It reaches the same height as the lighter car: just under ${h} m.`,
      ];
    }
    case "drop": {
      const mass = p(ex, "mass"), h1 = p(ex, "h1"), h2 = p(ex, "h2");
      return [`Drop in height: ${h1} m − ${h2} m = ${h1 - h2} m.`, `GPE lost = ${mass} × ${G} × ${h1 - h2} = ${fmtNum(mass * G * (h1 - h2))} J`, `KE in the dip = ${kJ((mass * G * (h1 - h2)) / 1000)}`];
    }
    case "ke": {
      const mass = p(ex, "mass"), v = p(ex, "v");
      return [`Square the speed: ${v}² = ${v * v}`, `½ × ${mass} × ${v * v}`, `KE = ${fmtNum(0.5 * mass * v * v)} J`];
    }
    case "dial": {
      const t = p(ex, "target");
      const sols = dialSolutions(t).map(parseDial);
      const show = sols.map(([a, b]) => `mass ×${a}, speed ×${b}: ${a} × ${b}² = ${keFactor(a, b)}`).join("; or ");
      return ["KE factor = mass factor × speed factor².", `Target ×${t}: ${show}.`];
    }
    case "scale": {
      const e0 = p(ex, "e0"), mf = p(ex, "mf"), sf = p(ex, "sf");
      const sfT = sf === 0.5 ? "½" : String(sf);
      const fac = mf * sf * sf;
      return [mf !== 1 ? `Mass × ${mf}, so KE × ${mf}.` : `Speed × ${sfT}, so KE × (${sfT})² = × ${fac === 0.25 ? "¼" : fac}.`, `${fmtNum(e0)} J × ${fac === 0.25 ? "¼" : fac} = ${fmtNum(e0 * fac)} J`];
    }
    case "push":
      return ["In a bump, each car pushes on the other.", "Newton's third law: the two pushes are equal in size, opposite in direction, whatever the masses or speeds."];
    case "after": {
      const l = lighter({ red: p(ex, "mr"), blue: p(ex, "mb") });
      return ["Both cars feel the same-size push.", `a = F ÷ m: ${CAR_NAME[l]} has less mass, so its speed changes more.`];
    }
    case "accel": {
      const f = p(ex, "f"), mass = p(ex, "mass");
      const ask: Car = p(ex, "ask") ? "blue" : "red";
      return [p(ex, "rev") ? `Third law: ${CAR_NAME[ask]} feels the same ${f} N push it gives.` : `${cap(CAR_NAME[ask])} feels a ${f} N push.`, `a = F ÷ m = ${f} ÷ ${mass}`, `= ${fmtNum(f / mass)} m/s²`];
    }
    case "stores": {
      const a = ex.answer;
      if (a.kind !== "match") return [];
      return a.items.map((it) => `${it.text}: ${STORE_TEXT[a.pairs[it.id] as Store]}.`);
    }
    case "budget": {
      const total = p(ex, "total"), known = p(ex, "known");
      return ["Energy in = energy out: nothing is used up.", `${kJ(total)} − ${kJ(known)} = ${kJ(total - known)}`];
    }
    case "bars": {
      const sc = BARS_SCENES[p(ex, "sc")] ?? "dip";
      const b = barsFor(sc, p(ex, "e"), p(ex, "q"));
      return [`Total before: ${kJ(barsTotal(b.before))}. The total must stay the same.`, sc === "brake" ? `Stopped: no KE; all ${kJ(p(ex, "e"))} is now thermal (warm brakes and air).` : sc === "dipf" ? `At 0 m: no GPE; ${kJ(p(ex, "q"))} became heat, so KE = ${kJ(b.right[1])}.` : `At 0 m: no GPE, so all ${kJ(p(ex, "e"))} is KE.`];
    }
    case "loss": {
      const e = p(ex, "e"), loss = p(ex, "loss");
      return [`Heat: ${loss}% of ${kJ(e)} = ${kJ((e * loss) / 100)}`, `Left: ${kJ(e)} − ${kJ((e * loss) / 100)} = ${kJ(afterLoss(e, loss))}`];
    }
    case "change": {
      const a = ex.answer;
      if (a.kind !== "set") return [];
      // the chemical changes (ticked on the board), then one line for the rest, so the model fits every screen
      const chem = a.options.filter((o) => changeById(o.id)?.tag === "chemical");
      return [...chem.map((o) => `Chemical, a new substance: ${(o.text ?? "").toLowerCase()}.`), "The others are physical: the same substance, mixed, dissolved or changing state."];
    }
    case "evidence": {
      const ev = EVIDENCE[SCENARIOS[p(ex, "sc")] ?? "caramel"];
      return [`Last row: ${ev.rows[ev.rows.length - 1]![0].toLowerCase()} ${ev.rows[ev.rows.length - 1]![2]}.`, `${ev.options.find((o) => o.id === ev.right)!.text}.`];
    }
    case "jar": {
      const b = p(ex, "base"), a = p(ex, "added");
      return p(ex, "kind")
        ? ["Sealed: nothing gets in or out, so the gas made stays inside, and gas has mass.", `The reading stays ${b + a} g.`]
        : ["Dissolved sugar is still in the jar, spread out.", `${b} g + ${a} g = ${b + a} g`];
    }
    case "particles": {
      const q = PARTICLE_QS[p(ex, "q")] ?? "dissolve";
      return [
        q === "dissolve" ? "Dissolving: the sugar particles spread out between the water particles." : q === "liquid" ? "Liquid: particles still touch, but they're jumbled and slide past each other." : q === "gas" ? "Gas: particles are far apart and spread through the space." : "Heating: particles jiggle more and sit slightly further apart. They don't grow.",
        "The particles themselves never change size or vanish.",
      ];
    }
    case "gas":
      return p(ex, "q") ? ["Sealed: nothing can get in or out.", `The gas stays inside, so the reading stays ${p(ex, "before")} g.`] : ["The reaction makes carbon dioxide gas.", `It escapes from the open beaker, taking ${p(ex, "drop")} g of mass with it.`];
    case "order": {
      const h0 = p(ex, "h0"), loss = p(ex, "loss"), n = p(ex, "n");
      const ts = Array.from({ length: n }, (_, i) => threshold(h0, loss, i + 1));
      const hills = Array.from({ length: n }, (_, i) => p(ex, `h${i + 1}`));
      return [
        `Energy height before each crest: ${ts.map((t) => `${fmtNum(t)} m`).join(" → ")}.`,
        `Tallest first: ${hills.map((h) => `${h} m`).join(", ")}; each one is lower than the energy height there.`,
        p(ex, "dec") ? `${p(ex, "dec")} m is at or above ${fmtNum(ts[0]!)} m, so it can't go anywhere.` : "Any other order puts a hill above the energy height.",
      ];
    }
  }
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every hint key `diagnose` can return for an item (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "pe.noG", "pe.joules", "pe.halfGpe",
  "drop.fullHeight", "drop.dipGpe", "drop.half", "drop.noG",
  "ke.noHalf", "ke.noSquare", "ke.squareMass", "ke.doubled",
  "scale.linear", "scale.squareMass", "scale.unchanged",
  "accel.otherMass", "accel.inverted", "accel.shared", "accel.noDivide",
  "budget.usedUp", "budget.whole", "budget.added", "budget.other",
  "loss.lossOnly", "loss.minusPercent", "loss.noLoss", "loss.added",
  "jar.gone", "jar.gasMass", "jar.partOnly", "jar.subtracted", "jar.heavier",
  "clear.usedUp", "clear.usedUpF", "clear.ignoredFriction", "clear.higher", "clear.spareQ", "clear.exactQ",
  "heavy.more", "heavy.less",
  "dial.linear", "dial.squareMass", "dial.unchanged", "dial.tooMuch", "dial.tooLittle",
  "push.bigger", "push.faster", "push.smaller",
  "after.same", "after.heavier",
  "stores.gpe", "stores.ke", "stores.thermal", "stores.elastic",
  "bars.usedUp", "bars.created",
  "change.colour", "change.dissolve", "change.state", "change.missed",
  ...SCENARIOS.flatMap((sc) => EVIDENCE[sc].options.filter((o) => o.id !== EVIDENCE[sc].right).map((o) => `evid.${sc}.${o.id}`)),
  "pt.vanished", "pt.lump", "pt.bigger", "pt.solid", "pt.gaspLiquid", "pt.gaspSolid",
  "gas.destroyed", "gas.nomass", "gas.less", "gas.more",
  "order.decoy", "order.order",
];
