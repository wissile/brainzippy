import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { IDEAS } from "./generator";
import {
  ALWAYS_BAD, ARROW_LINKS, type Effect, FLOWS, FLOW_SHORT, FOOD_NAME, type Flow, LOOPS, type Mode, ORG_IDS, type OrgId, RIPPLE_SECOND, ROLE_SHORT,
  type Role, TENTH_CHAINS, WC_SHORT, type Wc, cap, changeText, eatersOf, flowCard, fmtNum, foodsOf, gameOf, isHardBad, meanMistakes, modeOf, org, p, passOn, planCost, planRules,
  planSpec, predict, riseMistakes, round2, tenthMistakes, tenths, wcCard,
} from "./logic";

/**
 * Helper (Dabble, the valley's field scientist), praise and worked models — pure, unit-tested.
 * Round-start lines explain the METHOD of the item's inner game (and each new idea the first time it appears in a
 * round, via `explainKey`). First-miss lines are diagnosed from the wrong answer (`diagnose`): each names the likely
 * misconception and points at the method without giving the answer. The second miss shows `modelSteps(ex)` on the
 * board, one line per runner step, with the answer filled in to confirm.
 */
type Ex = Pick<Exercise, "params" | "answer">;

/** The new ideas an exercise practises (mirrors generator.ideaOf, from the exercise's params and options). */
export function ideasOfItem(ex: Ex): string[] {
  const mode = modeOf(ex);
  if (mode === "feeds") return p(ex, "n") === 4 ? ["feeds", "feeds4"] : ["feeds"];
  if (mode === "tenth") return p(ex, "steps") === 2 ? ["tenth", "tenth2"] : ["tenth"];
  if (mode === "plan") {
    const spec = planSpec(ex);
    return ["plan", ...spec.needs.filter((n) => n === "corridor" || n === "shelter" || n === "stream"), ...(spec.options.some(isHardBad) ? ["decoys"] : []), ...(spec.options.some((o) => o.startsWith("extra-")) ? ["extras"] : [])];
  }
  return [mode];
}
/**
 * GameRunner `helper.explainKey`: Dabble explains each inner game the first time it appears in a round, and each idea
 * that is new at the item's level the first time that idea appears (so nothing new ever arrives unexplained).
 */
export function explainKey(ex: Ex): string {
  const fresh = IDEAS[p(ex, "lv")] ?? [];
  const isNew = ideasOfItem(ex).filter((i) => fresh.includes(i));
  return isNew.length ? `new:${modeOf(ex)}:${isNew.join("+")}` : `game:${gameOf(ex)}`;
}

/** Explanation line id for the item. */
export function explainFor(ex: Pick<Exercise, "params">): string {
  const mode = modeOf(ex);
  if (mode === "tenth" && p(ex, "steps") === 2) return "rv.help.tenth2";
  if (mode === "cold" && p(ex, "hot")) return "rv.help.hot";
  return `rv.help.${mode}`;
}

const near = (a: number, b: number) => Math.abs(round2(a) - round2(b)) < 0.006;
const findWhy = <W extends string>(xs: { value: number; why: W }[], n: number) => xs.find((x) => near(x.value, n))?.why ?? null;
const orgAt = (ex: Pick<Exercise, "params">, k: string): OrgId => ORG_IDS[p(ex, k)] ?? "vole";
/** The Ripple Effects case an item asks about. */
export function rippleOf(ex: Pick<Exercise, "params">) {
  const changed = orgAt(ex, "ch"), t = orgAt(ex, "t");
  const dir = p(ex, "dir") ? 1 : -1;
  const isFood = pathOneLink(changed, t) === "food";
  return { changed, t, dir: dir as 1 | -1, isFood };
}
const pathOneLink = (a: OrgId, b: OrgId): "food" | "predator" | null => (foodsOf(a).includes(b) ? "food" : eatersOf(a).includes(b) ? "predator" : null);
const asMatch = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : null);
/** The first item placed wrongly in a match answer (accepted alternatives count as right). */
function firstWrong(ex: Ex, value: unknown): { item: string; chose: string } | null {
  const a = ex.answer, v = asMatch(value);
  if (a.kind !== "match" || !v) return null;
  for (const it of a.items) {
    const chose = v[it.id];
    if (chose === undefined) continue;
    if (chose !== a.pairs[it.id] && !(a.accept?.[it.id] ?? []).includes(chose)) return { item: it.id, chose };
  }
  return null;
}

/** The misconception a wrong answer most likely shows (hint key suffix), or null when it isn't a typical one. */
export function diagnose(ex: Ex, value: unknown): string | null {
  const mode = modeOf(ex);
  const n = typeof value === "number" ? value : NaN;
  const tag = (fam: string, w: string | null) => (w ? `${fam}.${w}` : null);
  switch (mode) {
    case "roles": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const role = org(w.item)?.role;
      if (w.item === "fungus" && w.chose === "producer") return "roles.fungusPlant";
      return role ? `roles.${role}` : null;
    }
    case "feeds": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const src = w.chose.replace(/^f-/, "");
      if (org(src)?.eats.includes(w.item as OrgId)) return "feeds.reversed"; // its own eater: the arrow drawn backwards
      if (org(w.item)?.role === "decomposer") return "feeds.decomposer";
      return "feeds.notes";
    }
    case "arrow": return value === "reversed" ? "arrow.reversed" : value === "both" ? "arrow.both" : null;
    case "decay": return typeof value === "string" && ["vanish", "roots", "sun"].includes(value) ? `decay.${value}` : null;
    case "first": {
      if (typeof value !== "string" || !["up", "down", "same"].includes(value)) return null;
      const r = rippleOf(ex);
      return value === "same" ? (r.isFood ? "first.sameFood" : "first.samePred") : r.isFood ? "first.flipFood" : "first.flipPred";
    }
    case "second": return value === "same" ? "second.same" : value === "up" || value === "down" ? "second.flip" : null;
    case "direct": {
      if (!Array.isArray(value)) return null;
      const a = ex.answer;
      if (a.kind !== "set") return null;
      const sel = value as string[];
      if (sel.some((id) => !a.correct.includes(id))) return "direct.far";
      const x = orgAt(ex, "x");
      if (eatersOf(x).some((e) => !sel.includes(e))) return "direct.predator";
      if (foodsOf(x).some((f) => !sel.includes(f))) return "direct.food";
      return null;
    }
    case "sortcf": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      const flow = flowCard(w.item)?.flow;
      if (flow === "both") return "sortcf.both"; // a feeding card under matter or energy alone
      if (w.chose === "both") return flow === "energy" ? "sortcf.energyBoth" : "sortcf.matterBoth";
      return flow === "energy" ? "sortcf.energyCycles" : "sortcf.matterFlows";
    }
    case "heat": return typeof value === "string" && ["recycled", "stored", "passed"].includes(value) ? `heat.${value}` : null;
    case "missing": return typeof value === "string" && ["vanish", "energy", "sunlight"].includes(value) ? `missing.${value}` : null;
    case "tenth": return tag("tenth", findWhy(tenthMistakes(p(ex, "e"), p(ex, "steps", 1)), n));
    case "wvc": {
      const w = firstWrong(ex, value);
      if (!w) return null;
      return wcCard(w.item)?.wc === "weather" ? "wvc.weather" : "wvc.climate";
    }
    case "normal": return typeof value === "string" && ["hotDay", "thisYear", "short"].includes(value) ? `normal.${value}` : null;
    case "mean": return tag("mean", findWhy(meanMistakes(p(ex, "d1"), p(ex, "d2"), p(ex, "d3")), n));
    case "rise": return tag("rise", findWhy(riseMistakes(p(ex, "d1"), p(ex, "d2"), p(ex, "d3")), n));
    case "cold": {
      if (typeof value !== "string" || !["cooling", "wrongData", "noCold"].includes(value)) return null;
      return p(ex, "hot") ? `hot.${value}` : `cold.${value}`;
    }
    case "plan": {
      if (!Array.isArray(value)) return null;
      return planWhy(ex, value as string[]);
    }
  }
}

/** The first rule a plan breaks, in the order a field scientist would check it. */
export function planWhy(ex: Ex, sel: readonly string[]): string | null {
  const spec = planSpec(ex);
  const has = (id: string) => sel.includes(id);
  if (has("native-bad")) return "plan.invasive";
  if (has("native-mow")) return "plan.mowing";
  if (has("water-drain")) return "plan.drain";
  if (has("path-bad")) return "plan.splitPath";
  if (has("shelter-bad")) return "plan.tidy";
  if (has("stream-bad")) return "plan.concrete";
  if (spec.needs.includes("water") && !has("water-good")) return has("water-bad") ? "plan.hilltop" : "plan.noWater";
  if (spec.needs.includes("corridor") && !has("corridor-good")) return has("corridor-bad") ? "plan.roadHedge" : has("corridor-fence") ? "plan.fence" : "plan.noCorridor";
  for (const nd of ["native", "path", "shelter", "stream"] as const) if (spec.needs.includes(nd) && !has(`${nd}-good`)) return `plan.no${cap(nd)}`;
  if (planCost(spec, sel) > spec.budget) {
    if (has("extra-parking")) return "plan.parking";
    if (sel.some((o) => o.startsWith("extra-"))) return "plan.extra";
    return "plan.budget";
  }
  return null;
}

/** First-miss line, diagnosed from what the child entered or chose (falls back to the method explanation). */
export function hintFor(st: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const d = diagnose(st.exercise, st.lastAnswer);
  return d ? `rv.hint.${d}` : explainFor(st.exercise);
}

/** Praise the process the item needed (never speed or ability). */
export function praiseFor(ex: Pick<Exercise, "params">): string[] {
  switch (modeOf(ex)) {
    case "roles": return ["rv.praise.roles"];
    case "decay": return ["rv.praise.decay"];
    case "feeds": case "arrow": return ["rv.praise.arrows"];
    case "first": case "second": return ["rv.praise.ripple", "rv.praise.ripple2"];
    case "direct": return ["rv.praise.direct"];
    case "sortcf": return ["rv.praise.loops"];
    case "heat": return ["rv.praise.heat"];
    case "missing": return ["rv.praise.missing"];
    case "tenth": case "mean": case "rise": return ["rv.praise.calc"];
    case "wvc": return ["rv.praise.wvc"];
    case "normal": return ["rv.praise.normal"];
    case "cold": return ["rv.praise.climate"];
    case "plan": return ["rv.praise.plan"];
  }
}

/** The method card shown on the board after a first miss (and kept while the model shows). */
export function methodFor(ex: Ex): string {
  switch (modeOf(ex)) {
    case "roles": return "Producers make food from sunlight. Consumers eat living things. Decomposers feed on dead matter.";
    case "feeds": return "An arrow starts at the food and points to the eater: it shows where the energy goes.";
    case "arrow": return "Energy moves one way: from the food to the eater. The arrow points to the eater.";
    case "decay": return "Dead matter doesn't vanish: decomposers break it down and its nutrients return to the soil.";
    case "first": return "One arrow away: a species' food changes the opposite way; its predators change the same way.";
    case "direct": return "One arrow away means its food and the animals that eat it, in either direction.";
    case "second": return "Go one arrow at a time: first the species next to the change, then the one after it.";
    case "sortcf": return "Matter (carbon, nitrogen, atoms) is used again. Energy flows through and leaves as heat. Eating passes on both.";
    case "heat": return "Animals use most of their food's energy to live, move and keep warm: it leaves as heat.";
    case "missing": return "Matter goes round: decomposers return carbon to the air and nutrients to the soil.";
    case "tenth": return "About a tenth passes on at each step: divide by 10 once per arrow.";
    case "wvc": return "Weather: what happens over hours or days. Climate: the usual pattern (averages and range) over about 30 years.";
    case "normal": return "A climate normal is an average over 30 years, such as 1991–2020.";
    case "mean": return "Three decades of ten years each: add the three averages and divide by 3.";
    case "cold": return "One day is weather. A trend shows up in averages over many years.";
    case "rise": return "Subtract the first decade's average from the last decade's average.";
    case "plan": return "Every need on the checklist must pass, nothing on the plan may break a rule, and the total must fit the budget.";
  }
}

const effectWord = (e: Effect) => (e === "up" ? "increase" : e === "down" ? "decrease" : "stay the same");
const kJ = (x: number) => `${fmtNum(x)} kJ`;

/** Worked model (second miss): one line per runner step. */
export function modelSteps(ex: Ex): string[] {
  const mode: Mode = modeOf(ex);
  const a = ex.answer;
  switch (mode) {
    case "roles": {
      if (a.kind !== "match") return [];
      const by = (r: Role) => a.items.filter((it) => a.pairs[it.id] === r).map((it) => it.text).join(", ");
      return (["producer", "consumer", "decomposer"] as const).filter((r) => by(r)).map((r) => `${ROLE_SHORT[r]}: ${by(r)}.`);
    }
    case "feeds": {
      if (a.kind !== "match") return [];
      return a.items.map((it) => `${FOOD_NAME[(a.pairs[it.id] ?? "").replace(/^f-/, "") as OrgId] ?? ""} → ${it.text}`);
    }
    case "arrow": {
      const [food, eater] = ARROW_LINKS[p(ex, "li")] ?? ARROW_LINKS[0]!;
      return [`${org(eater)!.name} gets its energy from ${FOOD_NAME[food].toLowerCase()}.`, `So the arrow runs ${FOOD_NAME[food]} → ${org(eater)!.name}.`];
    }
    case "decay":
      return ["Fungi and bacteria (decomposers) feed on the dead matter; worms (detritivores) help break it up.", "As it is broken down, carbon goes to the air and nutrients go into the soil, ready for new plants."];
    case "first": {
      const r = rippleOf(ex);
      const e = predict(r.changed, r.dir, r.t);
      return [
        `${changeText({ changed: r.changed, dir: r.dir })}.`,
        r.isFood ? `${cap(org(r.changed)!.plural)} eat ${org(r.t)!.plural}: ${r.dir > 0 ? "more" : "fewer"} eaters, so ${r.dir > 0 ? "more" : "fewer"} ${org(r.t)!.plural} are eaten.` : `${cap(org(r.t)!.plural)} eat ${org(r.changed)!.plural}: ${r.dir > 0 ? "more" : "less"} food for them.`,
        `The ${org(r.t)!.plural} are likely to ${effectWord(e)}.`,
      ];
    }
    case "second": {
      const k = RIPPLE_SECOND[p(ex, "k")];
      const r = rippleOf(ex);
      const mid = k ? [...foodsOf(r.changed), ...eatersOf(r.changed)].find((x) => [...foodsOf(x), ...eatersOf(x)].includes(r.t)) : undefined;
      const m1 = mid ? predict(r.changed, r.dir, mid) : "same";
      const e = predict(r.changed, r.dir, r.t);
      return [
        `${changeText({ changed: r.changed, dir: r.dir })}.`,
        mid ? `One arrow away: the ${org(mid)!.plural} ${effectWord(m1)}.` : "",
        `Two arrows away: so the ${org(r.t)!.plural} ${effectWord(e)}.`,
      ].filter(Boolean);
    }
    case "direct": {
      const x = orgAt(ex, "x");
      const foods = foodsOf(x).map((f) => org(f)!.plural), eaters = eatersOf(x).map((f) => org(f)!.plural);
      return [`What ${org(x)!.plural} eat: ${foods.join(" and ")}.`, `What eats ${org(x)!.plural}: ${eaters.join(" and ")}.`, "Those are one arrow away; the others are further off."];
    }
    case "sortcf": {
      if (a.kind !== "match") return [];
      const by = (f: Flow) => a.items.filter((it) => a.pairs[it.id] === f).map((it) => flowCard(it.id)?.short ?? it.text).join("; ");
      return FLOWS.filter((f) => by(f)).map((f) => `${FLOW_SHORT[f]}: ${by(f)}.`);
    }
    case "heat":
      return ["Food gives an animal energy to live, move and keep warm.", "Most of that energy leaves its body as heat; only a small part is built into its body and can pass on."];
    case "missing": {
      const lp = LOOPS[p(ex, "l")] ?? LOOPS[0];
      return [`${lp.path[lp.path.length - 1]} are food for decomposers.`, lp.id === "carbon" ? "Decomposers break them down and breathe out carbon dioxide into the air." : "Decomposers break them down and release nutrients into the soil.", "The loop is closed: the same atoms are used again."];
    }
    case "tenth": {
      const e = p(ex, "e"), steps = p(ex, "steps", 1);
      const ch = TENTH_CHAINS[p(ex, "ci")] ?? TENTH_CHAINS[0];
      const l1 = passOn(e, 1);
      return steps === 1
        ? [`About a tenth passes on: ${kJ(e)} ÷ 10`, `= ${kJ(l1)} reach the ${ch.level1}.`]
        : [`To the ${ch.level1}: ${kJ(e)} ÷ 10 = ${kJ(l1)}`, `To the ${ch.level2}: ${kJ(l1)} ÷ 10`, `= ${kJ(passOn(e, 2))}`];
    }
    case "wvc": {
      if (a.kind !== "match") return [];
      const by = (w: Wc) => a.items.filter((it) => a.pairs[it.id] === w).length;
      return [`${WC_SHORT.weather}: the ${by("weather")} notes about one day or a few days.`, `${WC_SHORT.climate}: the ${by("climate")} notes about what is usual over many years.`];
    }
    case "normal": return ["Climate is the usual weather over a long period, described with 30-year averages by convention.", "So it's the 30-year average, 1991–2020."];
    case "mean": {
      const d1 = p(ex, "d1"), d2 = p(ex, "d2"), d3 = p(ex, "d3");
      return [`${tenths(d1)} + ${tenths(d2)} + ${tenths(d3)} = ${tenths(d1 + d2 + d3)}`, `${tenths(d1 + d2 + d3)} ÷ 3 = ${fmtNum((d1 + d2 + d3) / 30)} °C`];
    }
    case "cold":
      return [p(ex, "hot") ? "A record-hot day is one day's weather." : "A very cold day is one day's weather.", "The 30-year record shows the trend: the decade averages are still rising.", "Climate is judged from long-term averages, not one day."];
    case "rise": {
      const d1 = p(ex, "d1"), d3 = p(ex, "d3");
      return [`2011–2020 average: ${tenths(d3)} °C. 1991–2000 average: ${tenths(d1)} °C.`, `${tenths(d3)} − ${tenths(d1)} = ${fmtNum((d3 - d1) / 10)} °C`];
    }
    case "plan": {
      const spec = planSpec(ex);
      if (a.kind !== "set") return [];
      return ["Keep every option a checklist rule needs.", `Leave out anything that breaks a rule${spec.options.some((o) => o.startsWith("extra-")) ? " or busts the budget" : ""}.`, `Cost: ${planCost(spec, a.correct)} of ${spec.budget} credits. Every rule passes.`];
    }
  }
}

/** Every hint key `diagnose` can return (for tests and voice coverage). */
export const HINT_KEYS: readonly string[] = [
  "roles.producer", "roles.consumer", "roles.decomposer", "roles.fungusPlant",
  "feeds.reversed", "feeds.decomposer", "feeds.notes",
  "arrow.reversed", "arrow.both",
  "decay.vanish", "decay.roots", "decay.sun",
  "first.sameFood", "first.samePred", "first.flipFood", "first.flipPred",
  "second.same", "second.flip",
  "direct.far", "direct.predator", "direct.food",
  "sortcf.energyCycles", "sortcf.matterFlows", "sortcf.both", "sortcf.energyBoth", "sortcf.matterBoth",
  "heat.recycled", "heat.stored", "heat.passed",
  "missing.vanish", "missing.energy", "missing.sunlight",
  "tenth.allPassed", "tenth.lost", "tenth.lostTwice", "tenth.twoTenths", "tenth.oneStep", "tenth.times", "tenth.minusTen",
  "wvc.weather", "wvc.climate",
  "normal.hotDay", "normal.thisYear", "normal.short",
  "mean.lastDecade", "mean.firstDecade", "mean.middleDecade", "mean.sum", "mean.ends", "mean.div30",
  "rise.picked", "rise.added", "rise.firstStep", "rise.lastStep",
  "cold.cooling", "cold.wrongData", "cold.noCold", "hot.cooling", "hot.wrongData", "hot.noCold",
  "plan.invasive", "plan.mowing", "plan.drain", "plan.splitPath", "plan.tidy", "plan.concrete", "plan.hilltop", "plan.noWater", "plan.roadHedge", "plan.fence", "plan.noCorridor",
  "plan.noNative", "plan.noPath", "plan.noShelter", "plan.noStream", "plan.parking", "plan.extra", "plan.budget",
];

/** The biodiversity checklist for a submitted plan (board overlay after a miss). */
export const checklist = (ex: Ex, sel: readonly string[]) => planRules(planSpec(ex), sel);
/** Plan options that break a rule whatever else is chosen. */
export const isAlwaysBad = (id: string) => ALWAYS_BAD.has(id);
