import type { AnswerOption, Exercise, ExerciseGenerator } from "../../engine/types";
import type { Rng } from "../../engine/rng";
import {
  ARROW_LINKS, COLD_PICKS, DECAY_PICKS, DECAY_SCENES, DIRECT_SPECIES, EFFECTS, EFFECT_TEXT, EXTRAS, FLOWS, FLOW_CARDS, FLOW_TEXT, FOOD_NAME, type FoodId, HARD_BAD, HEAT_CASES,
  HEAT_PICKS, LOOPS, MISSING_PICKS, MODES, type Mode, NATIVE_GOOD_MOW, NORMAL_MONTHS, NORMAL_PICKS, type Need, ORGS, ORG_IDS, type OrgId, PLAN_TEXT, RIPPLE_FIRST, RIPPLE_SECOND,
  ROLES, ROLE_TEXT, TENTH_CHAINS, WCS, WC_CARDS, WC_TEXT, changeText, coldText, decayText, directOf, fmtNum, heatText, isDead, missingText, needOf, normalText, org,
  passOn, passingPlans, planSpec, predict, webDistance, yearSeries,
} from "./logic";

/**
 * Ripple's Rewild Valley — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/rewild-valley.md. Spec: JOURNEYS_PLAN §3 N3.
 *
 * A round is one season of the five-year plan: 7 items from the inner games unlocked so far, then the Valley Planner (an
 * engine `closer`, R5a) so it always ends the round. Level 0 is one inner game plus the tutorial; each later level adds
 * at most three new ideas (unit-tested against IDEAS) and at most one new inner game (levels 1–3); no mode fills more
 * than 4 of the 7 slots at level 0, 3 after.
 *
 *   Lv  new ideas                                                              Valley Planner
 *   0   Web Weaver: producer/consumer/decomposer · what happens to dead leaves · the planner   3 needs
 *   1   Ripple Effects: one arrow away · energy arrows (incl. a decomposer's) · arrow direction 3 needs
 *   2   Loops & Flows: matter, energy or both · where energy ends up · direct links             3 needs
 *   3   Climate Station: weather or climate · the 30-year normal · a wildlife corridor         4 needs
 *   4   the 30-year average · two arrows away · plan options that need reasoning              4 needs, 4 bad (≥ 1 hard)
 *   5   about 10% passes on · one extreme day vs the trend · shelter                          5 needs, 3 bad
 *   6   how much warmer · closing the matter loop · 10% twice                                 5 needs, 3 bad
 *   7   a four-arrow web · a stream free to wind · tempting extras over budget                 6 needs, 1 bad + 1 extra
 */
export const RV_AGES = [11, 14] as const;
export const SKILL = {
  decomposers: "nature.web.decomposers",
  change: "nature.web.change",
  cycles: "nature.ecosystem.cycles",
  climate: "nature.climate.weather-vs-climate",
  solutions: "nature.conserve.solutions",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  roles: SKILL.decomposers, feeds: SKILL.decomposers, arrow: SKILL.decomposers, decay: SKILL.decomposers,
  first: SKILL.change, direct: SKILL.change, second: SKILL.change,
  sortcf: SKILL.cycles, heat: SKILL.cycles, missing: SKILL.cycles, tenth: SKILL.cycles,
  wvc: SKILL.climate, normal: SKILL.climate, mean: SKILL.climate, cold: SKILL.climate, rise: SKILL.climate,
  plan: SKILL.solutions,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  roles: "Sort living things into producers, consumers and decomposers by how they get their food",
  feeds: "Draw energy arrows in a food web from each food to its eater, including decomposers",
  arrow: "Choose the arrow direction that shows energy moving from food to eater",
  decay: "Explain that decomposers break down dead matter and return nutrients to the soil",
  first: "Predict how a population one link away changes when a species leaves or returns",
  direct: "Identify every population directly linked to a species: its food and its predators",
  second: "Predict a two-step effect that passes along a food chain",
  sortcf: "Tell matter, which cycles, from energy, which flows through and leaves as heat",
  heat: "Explain that most energy taken in by an animal is released as heat",
  missing: "Complete a matter cycle with the step decomposers provide",
  tenth: "Use the rule of thumb that about a tenth of the energy passes to the next level",
  wvc: "Tell weather (hours and days) from climate (averages over decades)",
  normal: "Identify a climate normal as an average over three decades",
  mean: "Calculate a thirty-year average from three decade averages",
  cold: "Explain that one extreme day is weather and does not overturn a long-term trend",
  rise: "Read the change between decade averages on a temperature record",
  plan: "Plan a rewilding design that meets biodiversity rules within a budget",
};

export type Slot =
  | { mode: "roles"; n: 3 | 4 | 5 }
  | { mode: "feeds"; n: 2 | 3 | 4 }
  | { mode: "arrow" }
  | { mode: "decay" }
  | { mode: "first" }
  | { mode: "direct" }
  | { mode: "second" }
  | { mode: "sortcf"; n: 4 | 5 }
  | { mode: "heat" }
  | { mode: "missing" }
  | { mode: "tenth"; steps: 1 | 2 }
  | { mode: "wvc"; n: 4 | 5 }
  | { mode: "normal" }
  | { mode: "mean" }
  | { mode: "cold" }
  | { mode: "rise" }
  | { mode: "plan"; needs: readonly Need[]; extras: boolean; hard: boolean };

/**
 * New ideas per level (unit-tested: ≤ 3 per level; every slot practises an idea already introduced). "feeds" is energy
 * arrows including a decomposer's arrow from dead matter: both appear at level 1, where Dabble explains them together.
 * "decoys" are the planner's harder bad options (level 4 on); "extras" are tempting extras over budget (level 7).
 */
export const IDEAS: readonly (readonly string[])[] = [
  ["roles", "decay", "plan"],
  ["feeds", "first", "arrow"],
  ["sortcf", "heat", "direct"],
  ["wvc", "normal", "corridor"],
  ["mean", "second", "decoys"],
  ["tenth", "cold", "shelter"],
  ["rise", "missing", "tenth2"],
  ["feeds4", "stream", "extras"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "feeds":
      return s.n === 4 ? ["feeds", "feeds4"] : ["feeds"];
    case "tenth":
      return s.steps === 2 ? ["tenth", "tenth2"] : ["tenth"];
    case "plan":
      return ["plan", ...s.needs.filter((n) => n === "corridor" || n === "shelter" || n === "stream"), ...(s.hard ? ["decoys"] : []), ...(s.extras ? ["extras"] : [])];
    default:
      return [s.mode];
  }
}

const N3: readonly Need[] = ["water", "native", "path"];
const N4: readonly Need[] = [...N3, "corridor"];
const N5: readonly Need[] = [...N4, "shelter"];
const N6: readonly Need[] = [...N5, "stream"];
export interface LevelSpec { label: string; slots: readonly Slot[] }
const plan = (needs: readonly Need[], hard: boolean, extras: boolean): Slot => ({ mode: "plan", needs, hard, extras });
export const LEVELS: readonly LevelSpec[] = [
  { label: "Web Weaver: producers, consumers and decomposers; what happens to dead leaves", slots: [{ mode: "roles", n: 3 }, { mode: "decay" }, { mode: "roles", n: 4 }, { mode: "decay" }, { mode: "roles", n: 3 }, { mode: "decay" }, { mode: "roles", n: 4 }, plan(N3, false, false)] },
  { label: "Ripple Effects opens: one arrow away; drawing energy arrows, a decomposer's too; which way the arrow points", slots: [{ mode: "first" }, { mode: "feeds", n: 2 }, { mode: "arrow" }, { mode: "first" }, { mode: "decay" }, { mode: "first" }, { mode: "feeds", n: 3 }, plan(N3, false, false)] },
  { label: "Loops & Flows opens: matter, energy or both; where the energy ends up; direct links", slots: [{ mode: "sortcf", n: 4 }, { mode: "heat" }, { mode: "direct" }, { mode: "feeds", n: 3 }, { mode: "first" }, { mode: "arrow" }, { mode: "sortcf", n: 4 }, plan(N3, false, false)] },
  { label: "Climate Station opens: weather or climate; the 30-year normal; a wildlife corridor", slots: [{ mode: "wvc", n: 4 }, { mode: "normal" }, { mode: "sortcf", n: 4 }, { mode: "direct" }, { mode: "heat" }, { mode: "wvc", n: 4 }, { mode: "feeds", n: 3 }, plan(N4, false, false)] },
  { label: "The 30-year average; two arrows away; plan options that need reasoning", slots: [{ mode: "mean" }, { mode: "second" }, { mode: "wvc", n: 5 }, { mode: "sortcf", n: 5 }, { mode: "direct" }, { mode: "normal" }, { mode: "arrow" }, plan(N4, true, false)] },
  { label: "About a tenth passes on; one extreme day against the trend; shelter for wildlife", slots: [{ mode: "tenth", steps: 1 }, { mode: "cold" }, { mode: "second" }, { mode: "mean" }, { mode: "heat" }, { mode: "wvc", n: 5 }, { mode: "roles", n: 5 }, plan(N5, true, false)] },
  { label: "How much warmer; closing the matter loop; a tenth of a tenth", slots: [{ mode: "rise" }, { mode: "missing" }, { mode: "tenth", steps: 2 }, { mode: "cold" }, { mode: "direct" }, { mode: "sortcf", n: 5 }, { mode: "feeds", n: 3 }, plan(N5, true, false)] },
  { label: "A four-arrow web; a stream free to wind; tempting extras over budget", slots: [{ mode: "feeds", n: 4 }, { mode: "rise" }, { mode: "second" }, { mode: "tenth", steps: 2 }, { mode: "cold" }, { mode: "missing" }, { mode: "normal" }, plan(N6, true, true)] },
];
export const RV_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: RV_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], objectKind: GAME_KIND[mode], variety: GAME_KIND[mode],
});
const GAME_KIND: Record<Mode, string> = {
  roles: "web", feeds: "web", arrow: "web", decay: "web",
  first: "ripple", direct: "ripple", second: "ripple",
  sortcf: "loops", heat: "loops", missing: "loops", tenth: "loops",
  wvc: "climate", normal: "climate", mean: "climate", cold: "climate", rise: "climate",
  plan: "plan",
};
/** Keypad answers: any number may be typed (decimals too), so typical wrong answers reach the diagnosis. */
const keyed = (value: number, unit: string) => ({ kind: "numeric" as const, value, tolerance: 0.001, unit });
const orgIx = (id: string) => ORG_IDS.indexOf(id as OrgId);
const EX = "Example data: a made-up record shaped like a real station's.";

// ------------------------------------------------------------------------------------------------ Web Weaver
export function rolesItem(rng: Rng, n: number, id: string, seed: number, fixed?: readonly OrgId[]): Item {
  const picks: OrgId[] = fixed ? [...fixed] : ROLES.map((r) => rng.pick(ORGS.filter((o) => o.role === r)).id);
  while (picks.length < n) {
    const o = rng.pick(ORGS.filter((x) => !picks.includes(x.id)));
    picks.push(o.id);
  }
  const items = (fixed ? picks : rng.shuffle(picks)).map((x) => opt(x, org(x)!.name));
  const targets = rng.shuffle(ROLES.map((r) => opt(r, ROLE_TEXT[r])));
  return {
    ...base(seed, "roles", id),
    ...(fixed ? { tutorial: true } : {}),
    answer: { kind: "match", pairs: Object.fromEntries(picks.map((x) => [x, org(x)!.role])), items, targets },
    params: { m: m("roles"), n },
    prompt: fixed
      ? { line: "rv.prompt.tutorial", text: "Sort each living thing by how it gets its food: tap a card, then its group. Then press Check." }
      : { line: "rv.prompt.roles", text: "Sort the survey cards: producer, consumer or decomposer? Then press Check." },
    a11yDescription: `Sort ${items.length} living things from the valley survey into three groups: ${targets.map((t) => t.text).join("; ")}. Pick a card, then pick its group. Press Check when every card has a group.`,
  };
}

/** Food chains (food first) the arrow web is built from. */
const CHAINS: readonly (readonly OrgId[])[] = [["grass", "vole", "kestrel"], ["oak", "caterpillar", "bluetit"], ["algae", "mayfly", "trout", "heron"], ["grass", "grasshopper", "frog", "heron"]];
function feedsItem(rng: Rng, n: 2 | 3 | 4, id: string, seed: number): Item {
  const long = CHAINS.filter((c) => c.length === 4);
  const chain = n === 4 ? rng.pick(long) : rng.pick(CHAINS);
  // eaters: two (or three) neighbouring consumers of the chain, plus a decomposer from n = 3
  const consumers = chain.slice(1);
  const nCons = n === 4 ? 3 : 2;
  const start = rng.int(0, consumers.length - nCons);
  const eaters: OrgId[] = consumers.slice(start, start + nCons);
  const decomposer: OrgId | null = n >= 3 ? rng.pick(["fungus", "bacteria"] as const) : null;
  if (decomposer) eaters.push(decomposer);
  const foodOf = (e: OrgId): FoodId => (chain.indexOf(e) > 0 ? chain[chain.indexOf(e) - 1]! : org(e)!.eats[0]!);
  const targets = new Set<FoodId>(eaters.map(foodOf));
  // the reversal trap: the top eater of the shown links is also a source (only reachable by drawing an arrow backwards)
  targets.add(eaters[nCons - 1]!);
  if (n === 4) targets.add(chain[2] === "trout" ? "frog" : "trout"); // the heron's other food: accepted too
  // H1: both dead-matter sources are right for a decomposer (accepted); its traps are the living sources on the board
  // (plants and animals), diagnosed as "decomposers get their energy from dead matter". Without a decomposer, one dead
  // source is a distractor for the consumers.
  if (decomposer) {
    if (n === 3) targets.add(decomposer === "fungus" ? "leaves" : "log");
  } else targets.add(rng.pick(["leaves", "log"] as const));
  const tlist = rng.shuffle([...targets]);
  /** Right sources: what it eats in the model; for a decomposer, any dead-matter source on the board. */
  const valid = (e: OrgId) => tlist.filter((t) => org(e)!.eats.includes(t) || (org(e)!.role === "decomposer" && isDead(t)));
  const pairs: Record<string, string> = {};
  const accept: Record<string, string[]> = {};
  for (const e of eaters) {
    const v = valid(e);
    pairs[e] = `f-${foodOf(e)}`;
    const more = v.filter((t) => t !== foodOf(e)).map((t) => `f-${t}`);
    if (more.length) accept[e] = more;
  }
  const items = rng.shuffle(eaters).map((e) => opt(e, org(e)!.name));
  return {
    ...base(seed, "feeds", id),
    answer: { kind: "match", pairs, ...(Object.keys(accept).length ? { accept } : {}), items, targets: tlist.map((t) => opt(`f-${t}`, FOOD_NAME[t])) },
    params: { m: m("feeds"), n },
    prompt: { line: "rv.prompt.feeds", text: "Draw the energy arrows: tap each eater, then where its energy comes from. Then press Check." },
    a11yDescription: `Energy arrows. Field notes: ${eaters.map((e) => org(e)!.note).join(" ")} For each eater, choose the source its energy comes from, so the arrow runs from the food to the eater. Sources: ${tlist.map((t) => FOOD_NAME[t]).join(", ")}. Press Check when every eater has an arrow.`,
  };
}

function arrowItem(rng: Rng, id: string, seed: number): Item {
  const li = rng.int(0, ARROW_LINKS.length - 1);
  const [food, eater] = ARROW_LINKS[li]!;
  const f = FOOD_NAME[food], e = org(eater)!.name;
  const options = rng.shuffle([opt("right", `${f} → ${e}`), opt("reversed", `${e} → ${f}`), opt("both", "Both ways: the energy goes round")]);
  return {
    ...base(seed, "arrow", id),
    answer: { kind: "choice", correct: "right", options },
    params: { m: m("arrow"), li },
    prompt: { line: "rv.prompt.arrow", text: "Read the field note. Which arrow shows the energy in this link?" },
    a11yDescription: `Field note: ${org(eater)!.note} Choose the arrow that shows how energy moves between ${f.toLowerCase()} and ${e.toLowerCase()}.`,
  };
}

function decayItem(rng: Rng, id: string, seed: number): Item {
  const sc = rng.int(0, DECAY_SCENES.length - 1);
  const t = decayText(sc);
  return {
    ...base(seed, "decay", id),
    answer: { kind: "choice", correct: "decompose", options: rng.shuffle(DECAY_PICKS.map((k) => opt(k, t[k]))) },
    params: { m: m("decay"), sc },
    prompt: { line: "rv.prompt.decay", text: `${DECAY_SCENES[sc]!.text}. What happens to the matter in ${DECAY_SCENES[sc]!.what}?` },
    a11yDescription: `Survey photo note: ${DECAY_SCENES[sc]!.text.toLowerCase()}. Choose what happens to the matter in ${DECAY_SCENES[sc]!.what} over the following months.`,
  };
}

// ------------------------------------------------------------------------------------------------ Ripple Effects
const effectOpts = (rng: Rng) => rng.shuffle(EFFECTS.map((k) => opt(k, EFFECT_TEXT[k])));
function rippleItem(rng: Rng, mode: "first" | "second", id: string, seed: number): Item {
  const list = mode === "first" ? RIPPLE_FIRST : RIPPLE_SECOND;
  const k = rng.int(0, list.length - 1);
  const { c, t } = list[k]!;
  const right = predict(c.changed, c.dir, t);
  const tName = org(t)!.plural;
  return {
    ...base(seed, mode, id),
    answer: { kind: "choice", correct: right, options: effectOpts(rng) },
    params: { m: m(mode), k, ch: orgIx(c.changed), dir: c.dir > 0 ? 1 : 0, t: orgIx(t) },
    prompt: { line: mode === "first" ? "rv.prompt.first" : "rv.prompt.second", text: `${changeText(c)}. In this food web model, what happens to the ${tName}${mode === "second" ? " (two arrows away)" : ""}?` },
    a11yDescription: `Food web model of the valley. ${changeText(c)}. ${webAria()} Choose what is likely to happen to the ${tName}.`,
  };
}
/** The whole model web, as text (food → eater). */
export const webAria = () => `Arrows show energy moving from food to eater: ${ORGS.filter((o) => o.role === "consumer").flatMap((o) => o.eats.map((f) => `${FOOD_NAME[f]} to ${o.name}`)).join("; ")}.`;

function directItem(rng: Rng, id: string, seed: number): Item {
  const x = rng.pick(DIRECT_SPECIES);
  const dir = rng.chance(0.7) ? 1 : -1;
  const right = directOf(x);
  const far = rng.shuffle(ORGS.filter((o) => o.role !== "decomposer" && o.id !== "bramble" && webDistance(x, o.id) > 2).map((o) => o.id));
  const options = rng.shuffle([...right, ...far.slice(0, 5 - right.length)]).map((o) => opt(o, org(o)!.name));
  return {
    ...base(seed, "direct", id),
    answer: { kind: "set", correct: right, options },
    params: { m: m("direct"), x: orgIx(x), dir: dir > 0 ? 1 : 0 },
    prompt: { line: "rv.prompt.direct", text: `${changeText({ changed: x, dir })}. Tick every population one arrow away, then press Check.` },
    a11yDescription: `Food web model of the valley. ${changeText({ changed: x, dir })}. ${webAria()} Tick every population one arrow away, then press Check.`,
  };
}

// ------------------------------------------------------------------------------------------------ Loops & Flows
function sortcfItem(rng: Rng, n: 4 | 5, id: string, seed: number): Item {
  const en = rng.shuffle(FLOW_CARDS.filter((c) => c.flow === "energy"));
  const ma = rng.shuffle(FLOW_CARDS.filter((c) => c.flow === "matter"));
  const bo = rng.shuffle(FLOW_CARDS.filter((c) => c.flow === "both"));
  // one feeding card ("both") and the rest split between energy and matter (at least one of each)
  const nE = n === 5 ? rng.int(1, 3) : rng.int(1, 2);
  const picked = rng.shuffle([bo[0]!, ...en.slice(0, nE), ...ma.slice(0, n - 1 - nE)]);
  const targets = rng.shuffle(FLOWS.map((f) => opt(f, FLOW_TEXT[f])));
  return {
    ...base(seed, "sortcf", id),
    answer: { kind: "match", pairs: Object.fromEntries(picked.map((c) => [c.id, c.flow])), items: picked.map((c) => opt(c.id, c.text)), targets },
    params: { m: m("sortcf"), n },
    prompt: { line: "rv.prompt.sortcf", text: "Is each card about matter that cycles, energy that flows through, or both? Sort them, then press Check." },
    a11yDescription: `Sort ${picked.length} cards about the valley into three groups: ${targets.map((t) => t.text).join("; ")}. Pick a card, then pick its group. Press Check when every card is sorted.`,
  };
}
function heatItem(rng: Rng, id: string, seed: number): Item {
  const c = rng.int(0, HEAT_CASES.length - 1);
  const t = heatText(c);
  const hc = HEAT_CASES[c]!;
  return {
    ...base(seed, "heat", id),
    answer: { kind: "choice", correct: "heat", options: rng.shuffle(HEAT_PICKS.map((k) => opt(k, t[k]))) },
    params: { m: m("heat"), c },
    prompt: { line: "rv.prompt.heat", text: `A ${org(hc.eater)!.name.toLowerCase()} eats ${org(hc.food)!.plural}. Where does most of the energy in its food end up?` },
    a11yDescription: `Energy flow picture: sunlight to producers, then ${org(hc.food)!.plural}, then the ${org(hc.eater)!.name.toLowerCase()}, with wavy lines leaving each step. Choose where most of the energy the ${org(hc.eater)!.name.toLowerCase()} takes in ends up.`,
  };
}
function missingItem(rng: Rng, id: string, seed: number): Item {
  const l = rng.int(0, LOOPS.length - 1);
  const t = missingText(l);
  const lp = LOOPS[l]!;
  return {
    ...base(seed, "missing", id),
    answer: { kind: "choice", correct: "decomposers", options: rng.shuffle(MISSING_PICKS.map((k) => opt(k, t[k]))) },
    params: { m: m("missing"), l },
    prompt: { line: "rv.prompt.missing", text: `${lp.element} goes round the valley in a loop. Which step closes the gap?` },
    a11yDescription: `A loop diagram for ${lp.element.toLowerCase()}: ${lp.path.join(", then ")}, then a missing step back to ${lp.path[0]!.toLowerCase()}. Choose the missing step.`,
  };
}
const ENERGIES = [12_000, 15_000, 18_000, 20_000, 24_000, 30_000, 36_000, 40_000] as const;
function tenthItem(rng: Rng, steps: 1 | 2, id: string, seed: number): Item {
  const ci = rng.int(0, TENTH_CHAINS.length - 1);
  const ch = TENTH_CHAINS[ci]!;
  const e = rng.pick(ENERGIES);
  const who = steps === 1 ? ch.level1 : ch.level2;
  return {
    ...base(seed, "tenth", id),
    answer: keyed(passOn(e, steps), "kJ"),
    params: { m: m("tenth"), ci, e, steps },
    prompt: { line: steps === 1 ? "rv.prompt.tenth" : "rv.prompt.tenth2", text: `${ch.producer} capture ${fmtNum(e)} kJ (example numbers). About a tenth passes on at each step. How many kJ reach the ${who}?` },
    a11yDescription: `Energy pyramid, example numbers. ${ch.producer}: ${e} kilojoules. Next level: ${ch.level1}${steps === 2 ? `. Level after that: ${ch.level2}` : ""}. About one tenth of the energy passes from each level to the next (a rule of thumb; real values vary). Type the kilojoules that reach the ${who}, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Climate Station
function wvcItem(rng: Rng, n: 4 | 5, id: string, seed: number): Item {
  const we = rng.shuffle(WC_CARDS.filter((c) => c.wc === "weather"));
  const cl = rng.shuffle(WC_CARDS.filter((c) => c.wc === "climate"));
  const nW = n === 5 ? rng.int(2, 3) : 2;
  const picked = rng.shuffle([...we.slice(0, nW), ...cl.slice(0, n - nW)]);
  const targets = rng.shuffle(WCS.map((w) => opt(w, WC_TEXT[w])));
  return {
    ...base(seed, "wvc", id),
    answer: { kind: "match", pairs: Object.fromEntries(picked.map((c) => [c.id, c.wc])), items: picked.map((c) => opt(c.id, c.text)), targets },
    params: { m: m("wvc"), n },
    prompt: { line: "rv.prompt.wvc", text: "Weather or climate? Sort the station's notes, then press Check." },
    a11yDescription: `Sort ${picked.length} notes from the valley's weather station (example data) into two groups: ${targets.map((t) => t.text).join("; ")}. Press Check when every note is sorted.`,
  };
}
function normalItem(rng: Rng, id: string, seed: number): Item {
  const mo = rng.int(0, NORMAL_MONTHS.length - 1);
  const t = normalText(mo);
  const what = NORMAL_MONTHS[mo] === "year" ? "climate" : `${NORMAL_MONTHS[mo]} climate`;
  return {
    ...base(seed, "normal", id),
    answer: { kind: "choice", correct: "normal", options: rng.shuffle(NORMAL_PICKS.map((k) => opt(k, t[k]))) },
    params: { m: m("normal"), mo },
    prompt: { line: "rv.prompt.normal", text: `The station is writing the valley's fact sheet. Which one describes its ${what}?` },
    a11yDescription: `The valley's weather station (example data). Choose the measurement that describes the valley's ${what}.`,
  };
}
/** Decade averages in tenths of °C, warming, with a mean that is a whole number of tenths and not the middle decade. */
export function decades(rng: Rng, needMean: boolean): [number, number, number] {
  for (;;) {
    const d1 = rng.int(86, 92);
    const d2 = d1 + rng.int(1, 4);
    const d3 = d2 + rng.int(2, 5);
    if (!needMean) return [d1, d2, d3];
    if ((d1 + d2 + d3) % 3 === 0 && (d1 + d2 + d3) / 3 !== d2) return [d1, d2, d3];
  }
}
const climateParams = (mode: Mode, d: readonly number[], ns: number) => ({ m: m(mode), d1: d[0]!, d2: d[1]!, d3: d[2]!, ns });
const decadeAria = (d: readonly number[]) => `Decade averages: 1991 to 2000, ${(d[0]! / 10).toFixed(1)} degrees; 2001 to 2010, ${(d[1]! / 10).toFixed(1)} degrees; 2011 to 2020, ${(d[2]! / 10).toFixed(1)} degrees.`;
function meanItem(rng: Rng, id: string, seed: number): Item {
  const d = decades(rng, true);
  // the chart's data table lists every yearly value, so keep a record in which no year equals the 30-year average
  let ns = rng.int(1, 999_999);
  for (let i = 0; i < 200 && yearSeries(d[0], d[1], d[2], ns).includes((d[0] + d[1] + d[2]) / 3); i++) ns = rng.int(1, 999_999);
  return {
    ...base(seed, "mean", id),
    answer: keyed((d[0] + d[1] + d[2]) / 30, "°C"),
    params: climateParams("mean", d, ns),
    prompt: { line: "rv.prompt.mean", text: "Work out the 30-year average (1991–2020) from the three decade averages, in °C." },
    a11yDescription: `A chart of the valley's yearly average temperature, 1991 to 2020. ${EX} ${decadeAria(d)} Each decade has ten years. Type the 30-year average in degrees Celsius, then press Done.`,
  };
}
function coldItem(rng: Rng, id: string, seed: number): Item {
  const d = decades(rng, false);
  const ns = rng.int(1, 999_999);
  const hot = rng.int(0, 1);
  const t = coldText(hot);
  return {
    ...base(seed, "cold", id),
    answer: { kind: "choice", correct: "weather", options: rng.shuffle(COLD_PICKS.map((k) => opt(k, t[k]))) },
    params: { ...climateParams("cold", d, ns), hot },
    prompt: hot
      ? { line: "rv.prompt.hot", text: "The hottest day in 10 years: 33 °C. Does that one day prove the climate is warming?" }
      : { line: "rv.prompt.cold", text: "The coldest day in 10 years: −9 °C. Does that one day show the climate is cooling?" },
    a11yDescription: `A chart of the valley's yearly average temperature, 1991 to 2020, with a trend line rising. ${EX} ${decadeAria(d)} A note says this ${hot ? "summer had the hottest day in 10 years, 33 degrees" : "winter had the coldest day in 10 years, minus 9 degrees"}. Choose the best answer.`,
  };
}
function riseItem(rng: Rng, id: string, seed: number): Item {
  const d = decades(rng, false);
  const ns = rng.int(1, 999_999);
  return {
    ...base(seed, "rise", id),
    answer: keyed((d[2] - d[0]) / 10, "°C"),
    params: climateParams("rise", d, ns),
    prompt: { line: "rv.prompt.rise", text: "How much warmer was the 2011–2020 average than the 1991–2000 average, in °C?" },
    a11yDescription: `A chart of the valley's yearly average temperature, 1991 to 2020. ${EX} ${decadeAria(d)} Type how many degrees warmer the last decade's average was than the first decade's, then press Done.`,
  };
}

// ------------------------------------------------------------------------------------------------ Valley Planner
/**
 * A plan with exactly one passing set of choices (brute-force checked here and in the unit tests): every need's good
 * option is required, every bad or extra option breaks a rule or the budget (the budget leaves less spare than the
 * cheapest option not in the plan). At most 8 options, so the tick list fits every screen.
 */
export function planItem(rng: Rng, needs: readonly Need[], extras: boolean, id: string, seed: number, hard = false): Item {
  for (;;) {
    const roomForDecoys = 8 - needs.length;
    const nExtra = extras ? 1 : 0;
    const nBad = Math.min(needs.length, roomForDecoys - nExtra);
    const pool = rng.shuffle([...needs]);
    let chosen = pool.slice(0, nBad);
    // from level 4 at least one bad option is a harder one that needs reasoning (M6)
    const forced = hard ? (chosen.find((n) => HARD_BAD[n]) ?? pool.find((n) => HARD_BAD[n])) : undefined;
    if (forced && !chosen.includes(forced)) chosen = [forced, ...chosen.slice(0, nBad - 1)];
    const bads = chosen.map((n) => (hard && HARD_BAD[n] && (n === forced || rng.chance(0.5)) ? HARD_BAD[n]! : `${n}-bad`));
    const xs = rng.shuffle([...EXTRAS]).slice(0, nExtra).map((x) => `extra-${x}`);
    const goods = needs.map((n) => `${n}-good`);
    const costs: Record<string, number> = {};
    for (const g of goods) costs[g] = rng.int(2, 4);
    for (const b of bads) costs[b] = rng.int(1, Math.max(1, costs[`${needOf(b)}-good`]! - 1));
    for (const x of xs) costs[x] = rng.int(2, 4);
    const minOther = Math.min(...[...bads, ...xs].map((o) => costs[o]!));
    const slack = minOther >= 2 && rng.chance(0.5) ? 1 : 0;
    const budget = goods.reduce((s, g) => s + costs[g]!, 0) + slack;
    const ids = rng.shuffle([...goods, ...bads, ...xs]);
    const params: Record<string, number> = { m: m("plan"), budget };
    for (const o of ids) params[`c:${o}`] = costs[o]!;
    const text = (o: string) => (o === "native-good" && bads.includes("native-mow") ? NATIVE_GOOD_MOW : PLAN_TEXT[o]!);
    const options = ids.map((o) => opt(o, text(o)));
    const ex = { params, answer: { kind: "set" as const, correct: goods, options } };
    if (passingPlans(planSpec(ex)).length !== 1) continue;
    return {
      ...base(seed, "plan", id),
      closer: true,
      answer: ex.answer,
      params,
      prompt: { line: "rv.prompt.plan", text: `Tick the work the valley needs within ${budget} credits (fictional), then run the check.` },
      a11yDescription: `Valley Planner on the survey map. Budget: ${budget} credits (fictional numbers). Options and costs: ${ids.map((o) => `${text(o)}, ${credits(costs[o]!)}`).join("; ")}. The biodiversity check needs: ${needs.map((n) => NEED_ARIA[n]).join("; ")}; and the plan must stay within the budget. Tick your plan, then run the check.`,
    };
  }
}
export const credits = (n: number) => `${n} ${n === 1 ? "credit" : "credits"}`;
const NEED_ARIA: Record<Need, string> = {
  water: "a pond with clean water where water collects",
  native: "native plants, left to flower",
  path: "a path for visitors that keeps the middle of the wood quiet",
  corridor: "a living corridor linking habitats",
  shelter: "shelter for wildlife",
  stream: "a stream free to wind",
};

// ------------------------------------------------------------------------------------------------ entry
function itemFor(rng: Rng, s: Slot, id: string, seed: number): Item {
  switch (s.mode) {
    case "roles": return rolesItem(rng, s.n, id, seed);
    case "feeds": return feedsItem(rng, s.n, id, seed);
    case "arrow": return arrowItem(rng, id, seed);
    case "decay": return decayItem(rng, id, seed);
    case "first": return rippleItem(rng, "first", id, seed);
    case "second": return rippleItem(rng, "second", id, seed);
    case "direct": return directItem(rng, id, seed);
    case "sortcf": return sortcfItem(rng, s.n, id, seed);
    case "heat": return heatItem(rng, id, seed);
    case "missing": return missingItem(rng, id, seed);
    case "tenth": return tenthItem(rng, s.steps, id, seed);
    case "wvc": return wvcItem(rng, s.n, id, seed);
    case "normal": return normalItem(rng, id, seed);
    case "mean": return meanItem(rng, id, seed);
    case "cold": return coldItem(rng, id, seed);
    case "rise": return riseItem(rng, id, seed);
    case "plan": return planItem(rng, s.needs, s.extras, id, seed, s.hard);
  }
}

export const generateRewildValley: ExerciseGenerator = (level, rng, index) => {
  const lv = Math.max(0, Math.min(RV_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `rv-${slot.mode}-l${lv}n${index}`, seed);
  return { ...item, params: { ...item.params, lv } };
};
