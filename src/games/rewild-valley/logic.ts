/**
 * Ripple's Rewild Valley — the authored fact tables and the pure model every item is generated from (no React, no DOM).
 * Unit-tested in tests/unit/rewild-valley.test.ts. One model is shared by the generator, the boards, the hints and the
 * tests, so a question, its picture, its diagnosis and its worked model can never disagree.
 *
 * Every factual claim here is listed for expert review in docs/worlds/rewild-valley.md ("Accuracy notes", "Review flags").
 *
 * Simplifications (all labelled on the board and in the world doc):
 *   food web        a small authored model of one temperate valley; real animals eat more things than the model shows,
 *                   and real populations also depend on weather, disease and space ("in this food web model")
 *   effects         a species that returns: its food decreases, its predators increase (one arrow away); two arrows away
 *                   the sign flips back. Effects are "likely" changes in the model, never a story about a keystone species
 *   energy          flows one way, from the sun through the web, and most of it leaves as heat at each step; "about 10%
 *                   passes to the next level" is a rule of thumb (real values vary, often 5–20%)
 *   matter          cycles: decomposers return carbon and nutrients to the air and soil, where plants take them up again
 *   climate         the long-term average of weather, by convention over 30 years (WMO climate normals, e.g. 1991–2020)
 *   example data    every temperature record is example data shaped like a real station's record (not a real station)
 *   budget          the Valley Planner's credits and costs are fictional
 * Hollow Brook (the valley and its village) is fictional.
 */

// ------------------------------------------------------------------------------------------------ games and modes
export type Game = "web" | "ripple" | "loops" | "climate" | "plan";
export const GAMES: readonly Game[] = ["web", "ripple", "loops", "climate", "plan"];
export type Mode =
  | "roles" | "feeds" | "arrow" | "decay" // Web Weaver
  | "first" | "direct" | "second" // Ripple Effects
  | "sortcf" | "heat" | "missing" | "tenth" // Loops & Flows
  | "wvc" | "normal" | "mean" | "cold" | "rise" // Climate Station
  | "plan"; // Valley Planner (the finale)
export const MODES: readonly Mode[] = [
  "roles", "feeds", "arrow", "decay",
  "first", "direct", "second",
  "sortcf", "heat", "missing", "tenth",
  "wvc", "normal", "mean", "cold", "rise",
  "plan",
];
export const GAME_OF: Record<Mode, Game> = {
  roles: "web", feeds: "web", arrow: "web", decay: "web",
  first: "ripple", direct: "ripple", second: "ripple",
  sortcf: "loops", heat: "loops", missing: "loops", tenth: "loops",
  wvc: "climate", normal: "climate", mean: "climate", cold: "climate", rise: "climate",
  plan: "plan",
};
export const GAME_TITLE: Record<Game, string> = {
  web: "Web Weaver",
  ripple: "Ripple Effects",
  loops: "Loops & Flows",
  climate: "Climate Station",
  plan: "Valley Planner",
};

type Params = { params?: Readonly<Record<string, number>> };
export const modeOf = (ex: Params): Mode => MODES[ex.params?.m ?? 0] ?? "roles";
export const gameOf = (ex: Params): Game => GAME_OF[modeOf(ex)];
export const p = (ex: Params, k: string, d = 0): number => ex.params?.[k] ?? d;

export type Mistake<W extends string> = { value: number; why: W };
export const round2 = (x: number) => Math.round(x * 100) / 100;
/** Keep the first mistake for each value; drop any that equal the right answer or can't be typed (≤ 0, not finite). */
export function uniq<W extends string>(right: number, xs: Mistake<W>[]): Mistake<W>[] {
  const seen = new Set<number>([round2(right)]);
  const out: Mistake<W>[] = [];
  for (const x of xs) {
    const v = round2(x.value);
    if (!Number.isFinite(v) || v <= 0 || seen.has(v)) continue;
    seen.add(v);
    out.push({ value: v, why: x.why });
  }
  return out;
}
/** Numbers as the board writes them: thin-space thousands (12 000), at most 2 decimals. */
export function fmtNum(x: number): string {
  const r = round2(x);
  const [i, d] = String(Math.abs(r)).split(".");
  const int = i!.length > 4 ? i!.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : i!;
  return `${r < 0 ? "−" : ""}${int}${d ? `.${d}` : ""}`;
}
/** Tenths (an integer) as a one-decimal string: 94 → "9.4". */
export const tenths = (t: number) => (t / 10).toFixed(1);

// ------------------------------------------------------------------------------------------------ the valley's food web
export type Role = "producer" | "consumer" | "decomposer";
export const ROLES: readonly Role[] = ["producer", "consumer", "decomposer"];
export const ROLE_TEXT: Record<Role, string> = {
  producer: "Producer: makes food from sunlight",
  consumer: "Consumer: eats other living things",
  decomposer: "Decomposer: breaks down dead matter",
};
export const ROLE_SHORT: Record<Role, string> = { producer: "Producers", consumer: "Consumers", decomposer: "Decomposers" };

export type OrgId =
  | "oak" | "grass" | "algae" | "bramble"
  | "vole" | "grasshopper" | "caterpillar" | "bluetit" | "kestrel" | "mayfly" | "trout" | "frog" | "heron"
  | "fungus" | "bacteria";
export type FoodId = OrgId | "leaves" | "log";
/** Dead-matter sources: a decomposer's arrow may start at either (H1: both are dead matter, so both are accepted). */
export const DEAD: readonly FoodId[] = ["leaves", "log"];
export const isDead = (f: string) => (DEAD as readonly string[]).includes(f);
export interface Org {
  id: OrgId;
  name: string;
  /** For sentences about the population ("the voles"). */
  plural: string;
  role: Role;
  /** What it gets its energy from IN THIS MODEL (food → eater). Real diets are wider (see the world doc). */
  eats: readonly FoodId[];
  /** Field note shown on the board: a true, plain sentence. */
  note: string;
}
/** The authored fact table (reviewed list: docs/worlds/rewild-valley.md). */
export const ORGS: readonly Org[] = [
  // plural "oak leaves": Ripple Effects asks about the leaves (birds reduce leaf damage), not the number of trees (M1)
  { id: "oak", name: "Oak tree", plural: "oak leaves", role: "producer", eats: [], note: "Oak leaves make food from sunlight." },
  { id: "grass", name: "Meadow grass", plural: "meadow grasses", role: "producer", eats: [], note: "Grass makes food from sunlight." },
  { id: "algae", name: "Stream algae", plural: "stream algae", role: "producer", eats: [], note: "Algae on the stones make food from sunlight." },
  { id: "bramble", name: "Bramble", plural: "brambles", role: "producer", eats: [], note: "Bramble leaves make food from sunlight." },
  { id: "vole", name: "Field vole", plural: "voles", role: "consumer", eats: ["grass"], note: "Voles graze meadow grass." },
  { id: "grasshopper", name: "Grasshopper", plural: "grasshoppers", role: "consumer", eats: ["grass"], note: "Grasshoppers chew grass." },
  { id: "caterpillar", name: "Moth caterpillar", plural: "caterpillars", role: "consumer", eats: ["oak"], note: "These caterpillars eat oak leaves." },
  { id: "bluetit", name: "Blue tit", plural: "blue tits", role: "consumer", eats: ["caterpillar"], note: "Blue tits feed caterpillars to their chicks." },
  { id: "kestrel", name: "Kestrel", plural: "kestrels", role: "consumer", eats: ["vole"], note: "Kestrels hover over the meadow to hunt voles." },
  { id: "mayfly", name: "Mayfly nymph", plural: "mayfly nymphs", role: "consumer", eats: ["algae"], note: "Mayfly nymphs scrape algae off stream stones." },
  { id: "trout", name: "Brown trout", plural: "trout", role: "consumer", eats: ["mayfly"], note: "Trout eat mayfly nymphs." },
  { id: "frog", name: "Common frog", plural: "frogs", role: "consumer", eats: ["grasshopper"], note: "Frogs catch grasshoppers." },
  { id: "heron", name: "Grey heron", plural: "herons", role: "consumer", eats: ["trout", "frog"], note: "Herons stalk the shallows for fish and frogs." },
  { id: "fungus", name: "Bracket fungus", plural: "bracket fungi", role: "decomposer", eats: ["log"], note: "Bracket fungi feed on dead wood." },
  { id: "bacteria", name: "Soil bacteria", plural: "soil bacteria", role: "decomposer", eats: ["leaves"], note: "Soil bacteria break down dead leaves." },
  // Earthworms are detritivores (they eat dead matter; fungi and bacteria do the decomposing), so they are not sorted
  // or given arrows here (H2); the decay text says "worms (detritivores) help".
];
export const FOOD_NAME: Record<FoodId, string> = {
  ...(Object.fromEntries(ORGS.map((o) => [o.id, o.name])) as Record<OrgId, string>),
  leaves: "Dead leaves",
  log: "Fallen log",
};
/** Short labels for bins and diagram pills. */
export const FOOD_SHORT: Record<FoodId, string> = {
  oak: "Oak", grass: "Grass", algae: "Algae", bramble: "Bramble", vole: "Vole", grasshopper: "Grasshopper", caterpillar: "Caterpillar", bluetit: "Blue tit",
  kestrel: "Kestrel", mayfly: "Mayfly", trout: "Trout", frog: "Frog", heron: "Heron", fungus: "Fungus", bacteria: "Bacteria",
  leaves: "Dead leaves", log: "Fallen log",
};
export const org = (id: string): Org | undefined => ORGS.find((o) => o.id === id);
export const ORG_IDS = ORGS.map((o) => o.id);
/** Who eats `id` in the model (its predators / grazers). */
export const eatersOf = (id: FoodId): OrgId[] => ORGS.filter((o) => o.eats.includes(id)).map((o) => o.id);
/** Living foods (prey or plants) of `id` in the model. */
export const foodsOf = (id: OrgId): OrgId[] => (org(id)?.eats ?? []).filter((f): f is OrgId => f !== "leaves" && f !== "log");
/** Links between living things (undirected) for distances in the web. */
export function webDistance(a: OrgId, b: OrgId): number {
  if (a === b) return 0;
  const nbrs = (x: OrgId) => [...foodsOf(x), ...eatersOf(x)];
  let frontier: OrgId[] = [a];
  const seen = new Set<OrgId>([a]);
  for (let d = 1; d <= ORG_IDS.length; d++) {
    const next: OrgId[] = [];
    for (const x of frontier)
      for (const y of nbrs(x)) {
        if (y === b) return d;
        if (!seen.has(y)) {
          seen.add(y);
          next.push(y);
        }
      }
    if (!next.length) break;
    frontier = next;
  }
  return Infinity;
}
/** The living species of the Ripple Effects web (decomposers and bramble are left out of that picture). */
export const WEB_SPECIES: readonly OrgId[] = ["oak", "caterpillar", "bluetit", "grass", "vole", "kestrel", "grasshopper", "frog", "heron", "algae", "mayfly", "trout"];

// ------------------------------------------------------------------------------------------------ Web Weaver
/** Energy-arrow pairs (food → eater) for "which arrow shows the energy?" */
export const ARROW_LINKS: readonly (readonly [FoodId, OrgId])[] = ORGS.flatMap((o) => o.eats.map((f) => [f, o.id] as const));
export type ArrowPick = "right" | "reversed" | "both";

/** What happens to dead plant matter (Web Weaver "decay"). */
export type DecayPick = "decompose" | "vanish" | "roots" | "sun";
export const DECAY_PICKS: readonly DecayPick[] = ["decompose", "vanish", "roots", "sun"];
export const DECAY_SCENES = [
  { id: "leaves", text: "The oak's leaves fall in autumn", what: "the leaves", one: false },
  { id: "log", text: "A dead branch falls into the wood", what: "the branch", one: true },
  { id: "stems", text: "Last year's meadow grass dies back", what: "the old stems", one: false },
] as const;
export function decayText(sc: number): Record<DecayPick, string> {
  const s = DECAY_SCENES[sc] ?? DECAY_SCENES[0];
  const what = s.what;
  const verb = (plural: string, single: string) => (s.one ? single : plural);
  return {
    decompose: `Fungi and bacteria break down ${what}, worms (detritivores) help, and nutrients return to the soil`,
    vanish: `Over time ${what} just ${verb("disappear", "disappears")}`,
    roots: `Plants take ${what} back up through their roots as food`,
    sun: `${cap(what)} ${verb("turn", "turns")} into energy that goes back to the sun`,
  };
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ------------------------------------------------------------------------------------------------ Ripple Effects
export type Effect = "up" | "down" | "same";
export const EFFECTS: readonly Effect[] = ["up", "down", "same"];
export const EFFECT_TEXT: Record<Effect, string> = { up: "They increase", down: "They decrease", same: "They stay the same" };
/** +1 a species returns (more of them), −1 it leaves (fewer). */
export type Dir = 1 | -1;
export const sign = (e: Effect) => (e === "up" ? 1 : e === "down" ? -1 : 0);
export const effectOf = (s: number): Effect => (s > 0 ? "up" : s < 0 ? "down" : "same");
/**
 * The model's prediction for `target` when `changed` returns (dir +1) or leaves (−1): one arrow away, its food goes the
 * other way and its predators the same way; two arrows away along one path the sign flips again. Only asked where there
 * is exactly one path (checked by `pathsBetween`).
 */
export function predict(changed: OrgId, dir: Dir, target: OrgId): Effect {
  const path = [...pathsBetween(changed, target)].sort((a, b) => a.length - b.length)[0];
  if (!path) return "same";
  let s: number = dir;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    s = foodsOf(a).includes(b) ? -s : s; // a eats b: more a → less b; b eats a: more a → more b
  }
  return effectOf(s);
}
/** All simple food-web paths (as species lists) from a to b of length ≤ 3 links. */
export function pathsBetween(a: OrgId, b: OrgId): OrgId[][] {
  const out: OrgId[][] = [];
  const walk = (path: OrgId[]) => {
    const last = path[path.length - 1]!;
    if (last === b && path.length > 1) return void out.push(path);
    if (path.length > 3) return;
    for (const y of [...foodsOf(last), ...eatersOf(last)]) if (!path.includes(y)) walk([...path, y]);
  };
  walk([a]);
  return out;
}
/**
 * Authored Ripple Effects scenarios (reviewed): who changes, and which species are asked about. `first` targets are one
 * arrow away; `second` targets are two arrows away along a single path.
 */
export interface RippleCase { id: string; changed: OrgId; dir: Dir; first: readonly OrgId[]; second: readonly OrgId[] }
export const RIPPLE_CASES: readonly RippleCase[] = [
  { id: "kestrel-back", changed: "kestrel", dir: 1, first: ["vole"], second: ["grass"] },
  { id: "kestrel-gone", changed: "kestrel", dir: -1, first: ["vole"], second: ["grass"] },
  { id: "bluetit-back", changed: "bluetit", dir: 1, first: ["caterpillar"], second: ["oak"] },
  { id: "bluetit-gone", changed: "bluetit", dir: -1, first: ["caterpillar"], second: ["oak"] },
  { id: "heron-back", changed: "heron", dir: 1, first: ["trout", "frog"], second: ["mayfly", "grasshopper"] },
  { id: "trout-back", changed: "trout", dir: 1, first: ["mayfly", "heron"], second: ["algae"] },
  { id: "frog-back", changed: "frog", dir: 1, first: ["grasshopper", "heron"], second: ["grass"] },
  { id: "vole-back", changed: "vole", dir: 1, first: ["grass", "kestrel"], second: [] },
  { id: "mayfly-back", changed: "mayfly", dir: 1, first: ["algae", "trout"], second: ["heron"] },
  { id: "caterpillar-gone", changed: "caterpillar", dir: -1, first: ["oak", "bluetit"], second: [] },
];
export const RIPPLE_FIRST = RIPPLE_CASES.flatMap((c) => c.first.map((t) => ({ c, t })));
export const RIPPLE_SECOND = RIPPLE_CASES.flatMap((c) => c.second.map((t) => ({ c, t })));
/** Middle species for "which populations change directly?" (each has food and a predator in the model). */
export const DIRECT_SPECIES: readonly OrgId[] = ["vole", "grasshopper", "caterpillar", "mayfly", "trout", "frog"];
/** One arrow away: its foods and its predators. */
export const directOf = (x: OrgId): OrgId[] => [...foodsOf(x), ...eatersOf(x)];
export const changeText = (c: Pick<RippleCase, "changed" | "dir">) => `${cap(org(c.changed)!.plural)} ${c.dir > 0 ? "return to" : "leave"} the valley`;

// ------------------------------------------------------------------------------------------------ Loops & Flows
export type Flow = "matter" | "energy" | "both";
/** Three bins (M4): when one living thing eats another, its matter AND some of its energy pass on (NGSS LS2.B). */
export const FLOWS: readonly Flow[] = ["matter", "energy", "both"];
export const FLOW_TEXT: Record<Flow, string> = { matter: "Matter: cycles round and is used again", energy: "Energy: flows through and leaves as heat", both: "Both: matter and energy pass on" };
export const FLOW_SHORT: Record<Flow, string> = { matter: "Matter cycles", energy: "Energy flows", both: "Both pass on" };
export interface FlowCard { id: string; flow: Flow; text: string; short: string }
/**
 * Authored statements (reviewed). Energy cards are only about light, heat or energy use; matter cards only follow atoms
 * (no feeding event, so neither reads as "both"); "both" cards are one living thing eating another.
 */
export const FLOW_CARDS: readonly FlowCard[] = [
  { id: "e-sun", flow: "energy", text: "Sunlight is captured by meadow grass leaves", short: "Sunlight captured by grass" },
  { id: "e-kestrel", flow: "energy", text: "A hovering kestrel's muscles warm the air around it", short: "Kestrel's muscles warm the air" },
  { id: "e-compost", flow: "energy", text: "A heap of rotting leaves feels warm inside", short: "Rotting heap feels warm" },
  { id: "e-vole", flow: "energy", text: "A vole uses energy from its food to keep its body warm", short: "Vole keeps its body warm" },
  { id: "e-trout", flow: "energy", text: "A swimming trout gives off heat to the water", short: "Trout gives off heat" },
  { id: "m-leaves", flow: "matter", text: "Carbon in fallen leaves goes back to the air as carbon dioxide", short: "Leaf carbon back to the air" },
  { id: "m-nitrogen", flow: "matter", text: "Nitrogen from droppings is taken up again by grass roots", short: "Nitrogen back to grass roots" },
  { id: "m-oak", flow: "matter", text: "An oak takes in carbon dioxide that animals breathed out", short: "Oak takes in breathed-out CO₂" },
  { id: "m-log", flow: "matter", text: "Nitrogen from a rotted log returns to the soil", short: "Log's nitrogen back to soil" },
  { id: "m-atoms", flow: "matter", text: "The same carbon atoms pass from the air to grass and back again", short: "Carbon: air to grass and back" },
  { id: "m-roots", flow: "matter", text: "Nutrients from rotting leaves are taken up by new roots", short: "Leaf nutrients to new roots" },
  { id: "b-kestrel", flow: "both", text: "A kestrel eats a vole", short: "Kestrel eats a vole" },
  { id: "b-bluetit", flow: "both", text: "A blue tit eats a caterpillar", short: "Blue tit eats a caterpillar" },
  { id: "b-frog", flow: "both", text: "A frog catches a grasshopper", short: "Frog eats a grasshopper" },
  { id: "b-vole", flow: "both", text: "A vole eats meadow grass", short: "Vole eats grass" },
];
export const flowCard = (id: string) => FLOW_CARDS.find((c) => c.id === id);

/** "Where does most of the energy end up?" */
export type HeatPick = "heat" | "recycled" | "stored" | "passed";
export const HEAT_PICKS: readonly HeatPick[] = ["heat", "recycled", "stored", "passed"];
/** Endotherms only (H3): "keeps warm" is true for a vole, a blue tit and a kestrel, not for a trout (an ectotherm). */
export const HEAT_CASES = [
  { eater: "vole", food: "grass" },
  { eater: "bluetit", food: "caterpillar" },
  { eater: "kestrel", food: "vole" },
] as const;
export function heatText(c: number): Record<HeatPick, string> {
  const hc = HEAT_CASES[c] ?? HEAT_CASES[0];
  const eater = org(hc.eater)!, pred = eatersOf(hc.eater)[0];
  return {
    heat: "Most is released as heat as it lives, moves and keeps warm",
    recycled: "It goes back into the soil, where plants use the energy again",
    stored: `Almost all of it stays stored in the ${eater.name.toLowerCase()}'s body`,
    passed: pred ? `Nearly all of it passes on to the ${org(pred)!.plural} that eat it` : "Nearly all of it passes on to whatever eats it next",
  };
}

/** "Which step closes the loop?" (carbon or nitrogen). */
export type MissingPick = "decomposers" | "vanish" | "energy" | "sunlight";
export const MISSING_PICKS: readonly MissingPick[] = ["decomposers", "vanish", "energy", "sunlight"];
export const LOOPS = [
  {
    id: "carbon", element: "Carbon", path: ["Carbon dioxide in the air", "Meadow grass", "Field vole", "Droppings and remains"], back: "the air",
    boxes: [["Carbon dioxide", "in the air"], ["Meadow", "grass"], ["Field", "vole"], ["Droppings", "and remains"]],
  },
  {
    id: "nitrogen", element: "Nitrogen", path: ["Nutrients in the soil", "Oak leaves", "Moth caterpillar", "Droppings and fallen leaves"], back: "the soil",
    boxes: [["Nutrients", "in the soil"], ["Oak", "leaves"], ["Moth", "caterpillar"], ["Droppings and", "fallen leaves"]],
  },
] as const;
export function missingText(l: number): Record<MissingPick, string> {
  const lp = LOOPS[l] ?? LOOPS[0];
  return {
    decomposers: lp.id === "carbon" ? "Decomposers break them down and breathe out carbon dioxide" : "Decomposers break them down and release nutrients into the soil",
    vanish: `They just disappear, so new ${lp.element.toLowerCase()} is made`,
    energy: `The ${lp.path[2]!.toLowerCase()}'s leftover energy turns back into ${lp.element.toLowerCase()}`,
    sunlight: `Sunlight carries the ${lp.element.toLowerCase()} back to ${lp.back}`,
  };
}

/** About 10% of the energy passes from one level to the next (rule of thumb). */
export const TENTH = 0.1;
export const passOn = (e: number, steps: number) => round2(e * TENTH ** steps);
export type TenthWhy = "allPassed" | "lost" | "lostTwice" | "twoTenths" | "oneStep" | "times" | "minusTen";
export function tenthMistakes(e: number, steps: number): Mistake<TenthWhy>[] {
  return uniq(passOn(e, steps), [
    { value: e, why: "allPassed" },
    { value: e * 0.9, why: "lost" },
    { value: steps === 2 ? e * 0.81 : NaN, why: "lostTwice" }, // took a tenth away at each step
    { value: steps === 2 ? e * 0.2 : NaN, why: "twoTenths" }, // two steps read as two tenths
    { value: steps === 2 ? e * 0.1 : NaN, why: "oneStep" },
    { value: e * 10, why: "times" },
    { value: e - 10, why: "minusTen" },
    { value: e - 10 * steps, why: "minusTen" },
  ]);
}
export const TENTH_CHAINS = [
  { producer: "Meadow plants", level1: "voles", level2: "kestrels" },
  { producer: "Oak leaves", level1: "caterpillars", level2: "blue tits" },
  { producer: "Stream algae", level1: "mayfly nymphs", level2: "trout" },
] as const;

// ------------------------------------------------------------------------------------------------ Climate Station
export type Wc = "weather" | "climate";
export const WCS: readonly Wc[] = ["weather", "climate"];
export const WC_TEXT: Record<Wc, string> = { weather: "Weather: one day or a few days", climate: "Climate: the averages and usual range over 30 years" };
export const WC_SHORT: Record<Wc, string> = { weather: "Weather", climate: "Climate" };
export interface WcCard { id: string; wc: Wc; text: string; short: string }
/** Authored statements about Hollow Brook (fictional; any numbers are example data). */
export const WC_CARDS: readonly WcCard[] = [
  { id: "w-flood", wc: "weather", text: "Heavy rain flooded the lane last Tuesday", short: "Rain flooded the lane" },
  { id: "w-wind", wc: "weather", text: "It's 14 °C and windy this afternoon", short: "14 °C and windy today" },
  { id: "w-frost", wc: "weather", text: "There was frost on the morning of 2 May", short: "Frost on 2 May" },
  { id: "w-weekend", wc: "weather", text: "Next weekend should be dry and sunny", short: "Dry next weekend" },
  { id: "w-ice", wc: "weather", text: "The pond froze during one cold week in January", short: "Pond froze one week" },
  { id: "w-hot", wc: "weather", text: "Yesterday was the hottest day of the summer", short: "Hottest day yesterday" },
  { id: "c-july", wc: "climate", text: "July days here average 21 °C (1991–2020)", short: "July averages 21 °C" },
  { id: "c-rain", wc: "climate", text: "The valley averages 820 mm of rain a year over 30 years", short: "820 mm a year (30 yrs)" },
  { id: "c-winter", wc: "climate", text: "Winters here are usually mild and wet", short: "Mild, wet winters" },
  { id: "c-frost", wc: "climate", text: "On average, the first frost comes in late October", short: "First frost: late Oct" },
  { id: "c-decades", wc: "climate", text: "Each decade since 1991 has been warmer on average here", short: "Each decade warmer" },
  { id: "c-snow", wc: "climate", text: "Snow is rare here: a few days in a typical year", short: "Snow is rare" },
];
export const wcCard = (id: string) => WC_CARDS.find((c) => c.id === id);

/** "Which one is the valley's climate?" */
export type NormalPick = "normal" | "hotDay" | "thisYear" | "short";
export const NORMAL_PICKS: readonly NormalPick[] = ["normal", "hotDay", "thisYear", "short"];
export const NORMAL_MONTHS = ["July", "January", "year"] as const;
export function normalText(mo: number): Record<NormalPick, string> {
  const m = NORMAL_MONTHS[mo] ?? "July";
  if (m === "year")
    return {
      normal: "The average temperature over 30 years (1991–2020)",
      hotDay: "The hottest day of last year",
      thisYear: "This year's average temperature",
      short: "The average temperature for 2018–2020",
    };
  return {
    normal: `The average ${m} temperature over 30 years (1991–2020)`,
    hotDay: m === "July" ? "The hottest July day last year" : "The coldest January day last year",
    thisYear: `This year's ${m} average`,
    short: `The average ${m} temperature for 2018–2020`,
  };
}

/** Example annual mean temperatures, 1991–2020 (30 values in tenths of °C); each decade's mean is exactly d1, d2, d3. */
export const YEARS = Array.from({ length: 30 }, (_, i) => 1991 + i);
export function yearSeries(d1: number, d2: number, d3: number, ns: number): number[] {
  let s = (ns >>> 0) || 1;
  const rnd = () => {
    // xorshift32 (deterministic; the board redraws the same record from the item's params)
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  const out: number[] = [];
  for (const d of [d1, d2, d3]) {
    for (let tries = 0; ; tries++) {
      const xs = Array.from({ length: 9 }, () => d + Math.round(rnd() * 10 - 5));
      const last = 10 * d - xs.reduce((a, b) => a + b, 0);
      if (Math.abs(last - d) <= 6 || tries > 40) {
        out.push(...xs, tries > 40 ? d : last);
        if (tries > 40) out.splice(out.length - 10, 10, ...Array.from({ length: 10 }, () => d));
        break;
      }
    }
  }
  return out;
}
export const decadeMean = (xs: readonly number[], k: number) => xs.slice(k * 10, k * 10 + 10).reduce((a, b) => a + b, 0) / 10;
export type MeanWhy = "lastDecade" | "firstDecade" | "middleDecade" | "sum" | "ends" | "div30";
export function meanMistakes(d1: number, d2: number, d3: number): Mistake<MeanWhy>[] {
  return uniq((d1 + d2 + d3) / 30, [
    { value: d3 / 10, why: "lastDecade" },
    { value: d1 / 10, why: "firstDecade" },
    { value: d2 / 10, why: "middleDecade" },
    { value: (d1 + d2 + d3) / 10, why: "sum" },
    { value: (d1 + d3) / 20, why: "ends" },
    // the total ÷ 30 ("30 years"), to 2 and to 1 decimal place
    { value: (d1 + d2 + d3) / 300, why: "div30" },
    { value: Math.round((d1 + d2 + d3) / 30) / 10, why: "div30" },
  ]);
}
export type RiseWhy = "picked" | "added" | "firstStep" | "lastStep";
export function riseMistakes(d1: number, d2: number, d3: number): Mistake<RiseWhy>[] {
  return uniq((d3 - d1) / 10, [
    { value: d3 / 10, why: "picked" },
    { value: (d3 + d1) / 10, why: "added" },
    { value: (d2 - d1) / 10, why: "firstStep" },
    { value: (d3 - d2) / 10, why: "lastStep" },
  ]);
}
/** One extreme day vs the 30-year record. */
export type ColdPick = "weather" | "cooling" | "wrongData" | "noCold";
export const COLD_PICKS: readonly ColdPick[] = ["weather", "cooling", "wrongData", "noCold"];
export function coldText(hot: number): Record<ColdPick, string> {
  return hot
    ? {
      weather: "No. One day is weather; the evidence is the 30-year trend",
      cooling: "Yes. One record-hot day proves the climate is warming",
      wrongData: "Yes. If one day is that hot, the averages must be too low",
      noCold: "No. Hot days mean nothing, and the record shows no change",
    }
    : {
      weather: "No. One day is weather; the 30-year record still shows warming",
      cooling: "Yes. The coldest day in 10 years means the climate is cooling",
      wrongData: "Yes. If one day is that cold, the averages must be wrong",
      noCold: "No, because cold days can't happen in a warming climate",
    };
}

// ------------------------------------------------------------------------------------------------ Valley Planner
export type Need = "water" | "native" | "path" | "corridor" | "shelter" | "stream";
export const NEEDS: readonly Need[] = ["water", "native", "path", "corridor", "shelter", "stream"];
export type Extra = "feeders" | "cafe" | "parking";
export const EXTRAS: readonly Extra[] = ["feeders", "cafe", "parking"];
/**
 * Each need has a good option and a tempting bad one (cheaper). From level 4 some needs use a harder bad option that
 * needs reasoning (`HARD_BAD`, M6): a pond fed by the road drain, weekly mowing, a fence instead of a hedgerow.
 */
export const PLAN_TEXT: Record<string, string> = {
  "water-good": "Pond in the low, wet corner",
  "water-bad": "Pond on the dry hilltop",
  "water-drain": "Pond fed by the road drain",
  "native-mow": "Native meadow, mown every week",
  "corridor-fence": "Fence linking wood and meadow",
  "native-good": "Native wildflower meadow",
  "native-bad": "Fast-spreading non-native shrub",
  "path-good": "Path around the wood's edge",
  "path-bad": "Path through the middle of the wood",
  "corridor-good": "Hedgerow linking wood and meadow",
  "corridor-bad": "Hedgerow along the road",
  "shelter-good": "Log piles and bird boxes",
  "shelter-bad": "Clear all dead wood away",
  "stream-good": "Let the stream wind again",
  "stream-bad": "Reline the stream with concrete",
  "extra-feeders": "Bird feeders by the path",
  "extra-cafe": "Visitor café by the gate",
  "extra-parking": "Ten more car-park spaces",
};
/** The good option's text when its need's bad option is the weekly mowing (the pair differs only in how it's mown). */
export const NATIVE_GOOD_MOW = "Native meadow, mown once in late summer";
/** Harder bad options (level 4 on): they look like the good option but break the same rule. */
export const HARD_BAD: Partial<Record<Need, string>> = { water: "water-drain", native: "native-mow", corridor: "corridor-fence" };
export const isHardBad = (id: string) => Object.values(HARD_BAD).includes(id);
export const RULE_TEXT: Record<Need | "budget", string> = {
  water: "Clean water where it collects",
  native: "Native plants, left to flower",
  path: "A path that leaves the wood's middle quiet",
  corridor: "Habitats linked by a living corridor",
  shelter: "Shelter for wildlife",
  stream: "A stream free to wind",
  budget: "Within the budget",
};
/** Bad options that break their rule even when the good option is also chosen. */
export const ALWAYS_BAD = new Set(["native-bad", "native-mow", "path-bad", "shelter-bad", "stream-bad", "water-drain"]);
export const needOf = (id: string): Need | null => (NEEDS as readonly string[]).includes(id.split("-")[0]!) ? (id.split("-")[0] as Need) : null;

export interface PlanSpec { needs: readonly Need[]; costs: Readonly<Record<string, number>>; budget: number; options: readonly string[] }
/** Read the plan back from an exercise's params and options. */
export function planSpec(ex: Params & { answer?: { kind: string; options?: readonly { id: string }[] } }): PlanSpec {
  const options = ex.answer?.kind === "set" ? (ex.answer.options ?? []).map((o) => o.id) : [];
  const costs = Object.fromEntries(options.map((id) => [id, p(ex, `c:${id}`)]));
  const needs = NEEDS.filter((n) => options.includes(`${n}-good`));
  return { needs, costs, budget: p(ex, "budget"), options };
}
export const planCost = (spec: Pick<PlanSpec, "costs">, sel: readonly string[]) => sel.reduce((s, id) => s + (spec.costs[id] ?? 0), 0);
/** The biodiversity check: each rule passes or fails for the selected options. */
export function planRules(spec: PlanSpec, sel: readonly string[]): { rule: Need | "budget"; ok: boolean }[] {
  const has = (id: string) => sel.includes(id);
  const breaks = (n: Need) => sel.some((id) => ALWAYS_BAD.has(id) && needOf(id) === n);
  const rules: { rule: Need | "budget"; ok: boolean }[] = spec.needs.map((n) => ({ rule: n, ok: has(`${n}-good`) && !breaks(n) }));
  rules.push({ rule: "budget", ok: planCost(spec, sel) <= spec.budget });
  return rules;
}
export const planPasses = (spec: PlanSpec, sel: readonly string[]) => planRules(spec, sel).every((r) => r.ok);
/** Every subset of the options that passes the check (the generator keeps only plans with exactly one). */
export function passingPlans(spec: PlanSpec): string[][] {
  const out: string[][] = [];
  const n = spec.options.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const sel = spec.options.filter((_, i) => mask & (1 << i));
    if (planPasses(spec, sel)) out.push(sel);
  }
  return out;
}
