import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import { CONTINENTS, type ContinentId } from "../postcard-trip/geo";
import {
  FIT_NEVER, LAYOUTS, MONTHS, REAL_COURSES, type RiverStage, spotAt, ATLAS_PLACES, COAST, COMPASS_WORD, FIT_CLUES, HEMI_TEXT, HOME_FAMILY, HOME_NAME, INLAND, LANDFORM_LOOK, LANDFORM_NAME, LANDMARKS, type LandformId, MONTH_TEXT, type Month,
  OPPOSITE, PACK_TEXT, PENPALS, RAINFOREST_NO, RAINFOREST_YES, RIVERS, RIVER_STAGES, SEASON_TEXT, SPARE_COUNTRY, STAGE_TEXT, TRIPS, UPHILL_TEXT, clashes,
  countryContinent, hemiOf, packOf, seasonOf, GEAR,
} from "./data";
import {
  cap, GROUP_TRIPS, LANDFORM_IDS, LANDFORM_SETS, type LandformSet, MODES, type Mode, PLACE_SETS, type PlaceSet, TRIP_GROUPS, type TripGroup, GAME_OF, GROUP_IDEA, continentName,
} from "./logic";

/**
 * Yonder's Balloon Atlas — seeded generator (pure: same level + rng + index (+ band) → same exercise).
 * Pedagogy, the level table and accuracy notes: docs/worlds/balloon-atlas.md. Plan: JOURNEYS_PLAN §4 G2.
 *
 * A round is one balloon trip: 7 landings from the inner games unlocked so far, then the Atlas Page (an engine
 * `closer`, R5a) that always ends the round. Level 0 is one inner game (Backpack Packer) plus the tutorial; each later
 * level adds at most three new ideas (unit-tested against IDEAS) and at most one new inner game (levels 1–4).
 *
 *   Lv  new ideas                                              inner games in the band (before the Atlas Page)
 *   0   pack for a trip · leave out the useless item · Atlas Page          Backpack Packer
 *   1   coast landforms · deserts can be cold                               + Landform Lookout
 *   2   river from source to mouth · which way a real river flows · inland landforms   + River Run
 *   3   landmark → continent (the sticker names its country) · mountaintops are cold · rainforest continents  + Landmark Stickers
 *   4   why homes fit a place · polar places · April and October on the Atlas Page    + Pen-Pal Table
 *   5   landmark → country from memory (clue only after a miss) · which home fits · why foods fit a place
 *   6   four landforms on one panorama · the impossible river card · the tundra in summer
 *   7   a fair sentence about a place · a real river's course
 */
export const YA_AGES = [9, 12] as const;
export const SKILL = {
  continents: "geo.world.continents",
  biomes: "geo.physical.biomes",
  landforms: "geo.physical.landforms",
  landmarks: "geo.place.landmarks",
  daily: "geo.culture.daily-life",
  equator: "geo.world.equator",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  pack: SKILL.biomes, leave: SKILL.biomes, rainforest: SKILL.biomes,
  landform: SKILL.landforms, riverseq: SKILL.landforms, riverdir: SKILL.landforms,
  continent: SKILL.landmarks, country: SKILL.landmarks,
  home: SKILL.daily, food: SKILL.daily, fit: SKILL.daily, fair: SKILL.daily,
  atlas: SKILL.equator,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  pack: "Choose the gear a biome and season call for and leave out what is useless there",
  leave: "Spot the item that would be useless in a biome and season",
  rainforest: "Identify the continents where tropical rainforests grow",
  landform: "Identify landforms such as islands, peninsulas, bays, deltas, valleys, plateaus, mountains and plains from above",
  riverseq: "Order the course of a river from its source to its mouth",
  riverdir: "Work out which way a real river flows: downhill from high ground to the sea",
  continent: "Match famous natural and human-made landmarks to their continents",
  country: "Match famous landmarks to their countries using the continent they are on",
  home: "Explain how a kind of home fits the climate and land of its place",
  food: "Explain how a food fits the climate and land where it is grown",
  fit: "Choose the kind of home that fits a described place",
  atlas: "Use hemisphere and season to choose what a place is like in a given month",
  fair: "Tell a fair sentence about the people of a place from one that generalises to a whole country",
};
/** Landmark → continent items that show the country on the sticker practise country → continent (review H1). */
export const CONTINENT_CLUE_OBJECTIVE = "Place countries on their continents, with famous landmarks as the pictures";

export type Slot =
  | { mode: "pack"; g: TripGroup; n: 2 | 3; u: 2 | 3 }
  | { mode: "leave"; g: TripGroup }
  | { mode: "rainforest" }
  | { mode: "landform"; set: LandformSet; n: 3 | 4 }
  | { mode: "riverseq"; uphill: boolean; real: boolean }
  | { mode: "riverdir" }
  | { mode: "continent"; n: 3 | 4 }
  | { mode: "country"; n: 3 | 4 }
  | { mode: "home" }
  | { mode: "food" }
  | { mode: "fit" }
  | { mode: "fair" }
  | { mode: "atlas"; places: PlaceSet; months: 2 | 4 };

/** New ideas per level (unit-tested: ≤ 3 per level; every slot practises only ideas already introduced). */
export const IDEAS: readonly (readonly string[])[] = [
  ["pack", "leave", "atlas"],
  ["coast", "colddesert"],
  ["riverseq", "riverdir", "inland"],
  ["continent", "mountain", "rainforest"],
  ["home", "polar", "seasons4"],
  ["country", "fit", "food"],
  ["mixed4", "uphill", "tundrasummer"],
  ["fair", "realriver"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "pack":
      return [...new Set(["pack", GROUP_IDEA[s.g]])];
    case "leave":
      return ["leave", ...(GROUP_IDEA[s.g] === "pack" ? [] : [GROUP_IDEA[s.g]])];
    case "landform":
      return s.set === "mixed" ? ["coast", "inland", ...(s.n === 4 ? ["mixed4"] : [])] : [s.set];
    case "riverseq":
      return ["riverseq", ...(s.uphill ? ["uphill"] : []), ...(s.real ? ["realriver"] : [])];
    case "continent":
      return ["continent"];
    case "country":
      return ["country"];
    case "atlas":
      return ["atlas", ...(s.places === "city" ? [] : ["polar"]), ...(s.months === 4 ? ["seasons4"] : [])];
    default:
      return [s.mode];
  }
}

const pack = (g: TripGroup, n: 2 | 3 = 2, u: 2 | 3 = 3): Slot => ({ mode: "pack", g, n, u });
const leave = (g: TripGroup): Slot => ({ mode: "leave", g });
const lf = (set: LandformSet, n: 3 | 4 = 3): Slot => ({ mode: "landform", set, n });
const atlas = (places: PlaceSet, months: 2 | 4 = 2): Slot => ({ mode: "atlas", places, months });
const rseq = (uphill = false, real = false): Slot => ({ mode: "riverseq", uphill, real });
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Backpack Packer: pack for a hot desert, a rainforest or the winter cold; leave out the useless item", slots: [pack("base"), leave("base"), pack("base"), leave("base"), pack("base"), leave("base"), pack("base"), atlas("city")] },
  { label: "Landform Lookout opens: island, peninsula, bay and delta; a desert can be freezing", slots: [lf("coast"), pack("colddesert"), leave("base"), lf("coast"), pack("base"), lf("coast"), leave("colddesert"), atlas("city")] },
  { label: "River Run opens: source to mouth; which way a real river flows; valley, plateau, mountain and plain", slots: [{ mode: "riverdir" }, rseq(), lf("inland"), pack("base", 3, 3), { mode: "riverdir" }, lf("coast"), leave("colddesert"), atlas("city")] },
  { label: "Landmark Stickers opens: landmark to continent, with the country on the sticker; mountaintops are cold even near the equator; rainforests on several continents", slots: [{ mode: "continent", n: 3 }, pack("mountain", 3, 3), { mode: "rainforest" }, { mode: "riverdir" }, { mode: "continent", n: 3 }, lf("inland"), rseq(), atlas("city")] },
  { label: "Pen-Pal Table opens: why homes fit a place; polar places, April and October on the Atlas Page", slots: [{ mode: "home" }, { mode: "continent", n: 3 }, pack("rainforest2", 3, 3), { mode: "riverdir" }, lf("mixed"), { mode: "home" }, rseq(), atlas("any", 4)] },
  { label: "Landmark to country from memory (the continent shows after a miss); which home fits a place; why foods fit a place", slots: [{ mode: "country", n: 3 }, { mode: "fit" }, pack("base", 3, 3), { mode: "food" }, rseq(), lf("inland"), { mode: "riverdir" }, atlas("any", 4)] },
  { label: "Four landforms on one panorama; a river card that can't happen; the tundra in summer", slots: [lf("mixed", 4), rseq(true), { mode: "country", n: 3 }, pack("tundrasummer", 3, 3), { mode: "home" }, { mode: "riverdir" }, leave("tundrasummer"), atlas("any", 4)] },
  { label: "Mixed atlas: a fair sentence about a place; a real river's course; four landmark stickers on five country pages", slots: [{ mode: "country", n: 4 }, lf("mixed", 4), { mode: "fit" }, leave("mountain"), rseq(false, true), pack("any", 3, 3), { mode: "fair" }, atlas("any", 4)] },
];
export const YA_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

type Item = Omit<Exercise, "difficulty">;
const mIx = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: YA_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], objectKind: GAME_OF[mode], variety: GAME_OF[mode],
});

/**
 * No-repeat picks within a band: the k-th slot of the same kind in a level takes the k-th element of a shuffle of the
 * pool seeded by the band (so two items of one kind in a round use different trips, rivers, letters…). Without a band
 * (a test calling the generator directly) the item's own rng picks.
 */
function occurrence(level: number, index: number, same: (s: Slot) => boolean): number {
  const slots = LEVELS[level]!.slots;
  let k = 0;
  for (let i = 0; i < index % BAND; i++) if (same(slots[i]!)) k++;
  return k;
}
function bandPick<T>(rng: Rng, band: GeneratorBand | undefined, key: string, pool: readonly T[], k: number): T {
  if (!band) return rng.pick(pool);
  const order = createRng(hashSeed(band.seed, key)).shuffle([...pool]);
  return order[k % order.length]!;
}

// ------------------------------------------------------------------------------------------------ Backpack Packer
export function packItem(rng: Rng, tripId: string, g: TripGroup, n: number, u: number, id: string, seed: number, tutorial = false): Item {
  const t = TRIPS.findIndex((x) => x.id === tripId);
  const trip = TRIPS[t]!;
  const needed = tutorial ? trip.needed.slice(0, n) : rng.shuffle([...trip.needed]).slice(0, n);
  const useless = tutorial ? trip.useless.slice(0, u) : rng.shuffle([...trip.useless]).slice(0, u);
  const options = (tutorial ? [needed[0]!, useless[0]!, useless[1]!, needed[1]!, useless[2]!] : rng.shuffle([...needed, ...useless])).map((x) => opt(x, GEAR[x]));
  return {
    ...base(seed, "pack", id),
    ...(tutorial ? { tutorial: true } : {}),
    answer: { kind: "set", correct: needed, options },
    params: { m: mIx("pack"), t, g: TRIP_GROUPS.indexOf(g) },
    prompt: tutorial
      ? { line: "ya.prompt.tutorial", text: "Read the letter. Tick each thing that will help on this trip, then press Check." }
      : { line: "ya.prompt.pack", text: `Pack for ${trip.place}: tick what helps, leave out what's useless, then press Check.` },
    a11yDescription: `A letter from a pen pal: ${trip.letter} Items: ${options.map((o) => o.text).join("; ")}. Tick every item that will help on this trip and none that would be useless, then press Check.`,
  };
}
function leaveItem(rng: Rng, tripId: string, g: TripGroup, nNeeded: number, id: string, seed: number): Item {
  const t = TRIPS.findIndex((x) => x.id === tripId);
  const trip = TRIPS[t]!;
  const needed = rng.shuffle([...trip.needed]).slice(0, nNeeded);
  const odd = rng.pick(trip.useless);
  const options = rng.shuffle([...needed, odd]).map((x) => opt(x, GEAR[x]));
  return {
    ...base(seed, "leave", id),
    answer: { kind: "choice", correct: odd, options },
    params: { m: mIx("leave"), t, g: TRIP_GROUPS.indexOf(g) },
    prompt: { line: "ya.prompt.leave", text: `Packing for ${trip.place}: which one should stay at home?` },
    a11yDescription: `A letter from a pen pal: ${trip.letter} Items: ${options.map((o) => o.text).join("; ")}. Choose the one item that would be useless on this trip.`,
  };
}
function rainforestItem(rng: Rng, id: string, seed: number): Item {
  const ids = rng.shuffle([...RAINFOREST_YES, ...RAINFOREST_NO]);
  const options = ids.map((c) => opt(c, continentName(c)));
  return {
    ...base(seed, "rainforest", id),
    answer: { kind: "set", correct: [...RAINFOREST_YES], options },
    params: { m: mIx("rainforest") },
    prompt: { line: "ya.prompt.rainforest", text: "Ripple's rainforest letters: tick every continent where a tropical rainforest grows, then press Check." },
    a11yDescription: `Ripple's world map with the equator marked and the tropics, the band either side of the equator, shaded. Continents: ${options.map((o) => o.text).join(", ")}. Tick every continent with tropical rainforest (hot, wet forest in the tropics), then press Check.`,
  };
}

// ------------------------------------------------------------------------------------------------ Landform Lookout
const SPOT_IDS = ["a", "b", "c", "d", "e"] as const;
/** Pick n landforms + 1 spare from the set, never two that clash on the drawing; spots get shuffled letters. */
export function landformItem(rng: Rng, set: LandformSet, n: number, id: string, seed: number, layoutIn?: number): Item {
  const family: readonly LandformId[] = set === "coast" ? COAST : set === "inland" ? INLAND : [...COAST, ...INLAND];
  const layout = layoutIn ?? rng.int(0, LAYOUTS - 1);
  for (;;) {
    const chosen: LandformId[] = [];
    for (const x of rng.shuffle([...family])) if (chosen.length < n && chosen.every((c) => !clashes(c, x))) chosen.push(x);
    if (chosen.length < n) continue;
    const spares = rng.shuffle([...COAST, ...INLAND].filter((x) => !chosen.includes(x) && chosen.every((c) => !clashes(c, x))));
    // the spare comes from the same family where it can (so the picture's other half doesn't give it away)
    const spare = spares.find((x) => family.includes(x)) ?? spares[0];
    if (!spare) continue;
    const shown = [...chosen, spare];
    const letters = SPOT_IDS.slice(0, shown.length);
    // letters run left to right across the panorama, so "Spot A" is always the leftmost
    const byX = [...shown].sort((a, b) => spotAt(layout, a)[0] - spotAt(layout, b)[0]);
    const spotOf = Object.fromEntries(byX.map((x, i) => [x, letters[i]!])) as Record<LandformId, string>;
    const params: Record<string, number> = { m: mIx("landform"), ls: LANDFORM_SETS.indexOf(set), n, lay: layout };
    for (const x of shown) params[`s:${spotOf[x]}`] = LANDFORM_IDS.indexOf(x);
    const items = rng.shuffle([...chosen]).map((x) => opt(x, LANDFORM_NAME[x]));
    const targets = letters.map((l) => opt(l, `Spot ${l.toUpperCase()}`));
    return {
      ...base(seed, "landform", id),
      answer: { kind: "match", pairs: Object.fromEntries(chosen.map((x) => [x, spotOf[x]])), items, targets },
      params,
      prompt: { line: "ya.prompt.landform", text: `From the basket: put each landform name on its spot. One spot is left over. Then press Check.` },
      a11yDescription: `A view from the balloon basket over mountains, a river and the coast, with ${letters.length} lettered spots: ${letters.map((l) => `Spot ${l.toUpperCase()}, ${LANDFORM_LOOK[shown.find((x) => spotOf[x] === l)!]}`).join("; ")}. Name cards: ${items.map((i) => i.text).join(", ")}. Put each name on its spot (one spot stays empty), then press Check.`,
    };
  }
}

// ------------------------------------------------------------------------------------------------ River Run
function riverseqItem(rng: Rng, uphill: boolean, real: boolean, id: string, seed: number, courseIn?: number): Item {
  const variant = RIVER_STAGES.map(() => rng.int(0, 1));
  const rc = real ? (courseIn ?? rng.int(0, REAL_COURSES.length - 1)) : -1;
  const course = rc >= 0 ? REAL_COURSES[rc]! : null;
  const river = course ? RIVERS.find((r) => r.id === course.river)! : null;
  const textOf = (st: RiverStage, i: number) => (course ? course.stages[i]! : STAGE_TEXT[st][variant[i] === 1 ? 1 : 0]);
  const pieces = rng.shuffle([...RIVER_STAGES.map((st, i) => opt(st, textOf(st, i))), ...(uphill ? [opt("uphill", UPHILL_TEXT)] : [])]);
  const params: Record<string, number> = { m: mIx("riverseq"), up: uphill ? 1 : 0, rc };
  RIVER_STAGES.forEach((st, i) => (params[`v:${st}`] = variant[i]!));
  const name = river ? river.name.replace(/^the /, "the ") : "";
  return {
    ...base(seed, "riverseq", id),
    answer: { kind: "sequence", order: [...RIVER_STAGES], pieces },
    params,
    prompt: course
      ? { line: "ya.prompt.riverReal", text: `Follow ${name} downhill: put the places in order, from where it starts to the sea. Then press Check.` }
      : { line: uphill ? "ya.prompt.riverseqUp" : "ya.prompt.riverseq", text: uphill ? "Follow a typical river downhill to the sea. One card can't happen: leave it out. Then press Check." : "Follow a typical river downhill, from where it starts to the sea: put the cards in order, then press Check." },
    a11yDescription: course
      ? `${cap(name)} (simplified), with four empty steps from where it starts to the sea. Cards: ${pieces.map((x) => x.text).join("; ")}. Put the places in order along the river, then press Check.`
      : `A typical river (simplified) from the mountains to the sea, with ${RIVER_STAGES.length} empty steps, from where it starts to the sea. Cards: ${pieces.map((x) => x.text).join("; ")}. Put the cards in order down the river${uphill ? " and leave out the card that can't happen" : ""}, then press Check.`,
  };
}
function riverdirItem(rng: Rng, riverId: string, id: string, seed: number): Item {
  const r = RIVERS.findIndex((x) => x.id === riverId);
  const river = RIVERS[r]!;
  const dirs = rng.shuffle([river.flows, OPPOSITE[river.flows], river.side]);
  const options = dirs.map((d) => opt(d, COMPASS_WORD[d]));
  return {
    ...base(seed, "riverdir", id),
    answer: { kind: "choice", correct: river.flows, options },
    params: { m: mIx("riverdir"), r },
    prompt: { line: "ya.prompt.riverdir", text: `Which way does ${river.name} flow, overall? Look for the high ground and the sea.` },
    a11yDescription: `A simplified map of ${river.name} with north at the top (a north arrow points up). The high ground, the ${river.high}, is at the ${sideWord(OPPOSITE[river.flows])} end of the river, and the ${river.sea} is at the ${sideWord(river.flows)} end. Choose the overall direction the water flows: ${options.map((o) => o.text).join(", ")}.`,
  };
}
const sideWord = (d: string) => ({ n: "northern", s: "southern", e: "eastern", w: "western" })[d] ?? d;

// ------------------------------------------------------------------------------------------------ Landmark Stickers
const INHABITED: readonly ContinentId[] = CONTINENTS.filter((c) => c !== "antarctica");
function continentItem(rng: Rng, n: number, id: string, seed: number, clue: boolean): Item {
  const conts = rng.shuffle([...CONTINENTS]).slice(0, n + 1);
  const used = conts.slice(0, n);
  const marks = used.map((c) => rng.pick(LANDMARKS.filter((l) => l.continent === c)));
  const items = marks.map((l) => opt(l.id, l.name));
  const targets = rng.shuffle([...conts]).map((c) => opt(c, continentName(c)));
  return {
    ...base(seed, "continent", id),
    ...(clue ? { skillId: SKILL.continents, objective: CONTINENT_CLUE_OBJECTIVE } : {}),
    answer: { kind: "match", pairs: Object.fromEntries(marks.map((l) => [l.id, l.continent])), items, targets },
    params: { m: mIx("continent"), n, clue: clue ? 1 : 0 },
    prompt: { line: "ya.prompt.continent", text: "Stick each landmark on its continent's atlas page. One page stays empty. Then press Check." },
    a11yDescription: `Landmark stickers: ${marks.map((l) => `${l.name}, ${l.feature}${clue ? (l.country ? `, in ${l.country}` : ", with no country") : ""}`).join("; ")}. Atlas pages: ${targets.map((t) => t.text).join(", ")}. Put each sticker on its continent (one page stays empty), then press Check.`,
  };
}
function countryItem(rng: Rng, n: number, id: string, seed: number): Item {
  for (;;) {
    const conts = rng.shuffle([...INHABITED]);
    const used = conts.slice(0, n);
    const spareCont = conts.slice(n).find((c) => SPARE_COUNTRY[c]);
    if (!spareCont) continue;
    const marks = used.map((c) => rng.pick(LANDMARKS.filter((l) => l.continent === c)));
    const countries = [...marks.map((l) => l.country!), SPARE_COUNTRY[spareCont]!];
    if (new Set(countries.map((c) => countryContinent(c))).size !== countries.length) continue;
    const cid = (c: string) => `c-${c.replace(/^the /, "").replace(/\s+/g, "-").toLowerCase()}`;
    const items = marks.map((l) => opt(l.id, l.name));
    const targets = rng.shuffle(countries).map((c) => opt(cid(c), c.replace(/^the /, "The ")));
    return {
      ...base(seed, "country", id),
      answer: { kind: "match", pairs: Object.fromEntries(marks.map((l) => [l.id, cid(l.country!)])), items, targets },
      params: { m: mIx("country"), n, clue: 0 },
      prompt: { line: "ya.prompt.country", text: "Stick each landmark on the page of the country it's in. One page stays empty. Then press Check." },
      a11yDescription: `Landmark stickers: ${marks.map((l) => `${l.name}, ${l.feature}`).join("; ")}. Country pages: ${targets.map((t) => t.text).join(", ")}. Put each sticker on the country it is in (one page stays empty), then press Check. After a first try, each sticker shows its continent as a clue.`,
    };
  }
}

// ------------------------------------------------------------------------------------------------ Pen-Pal Table
function penpalItem(rng: Rng, kind: "home" | "food", ppId: string, id: string, seed: number): Item {
  const pp = PENPALS.findIndex((x) => x.id === ppId);
  const x = PENPALS[pp]!;
  const options = rng.shuffle([opt("right", x.right), opt("wrong", x.wrong), opt("notwhy", x.notWhy)]);
  return {
    ...base(seed, kind, id),
    answer: { kind: "choice", correct: "right", options },
    params: { m: mIx(kind), pp },
    prompt: { line: kind === "home" ? "ya.prompt.home" : "ya.prompt.food", text: `${x.question} Choose the reason that explains it.` },
    a11yDescription: `Hoot's pen-pal letter: ${x.letter} ${x.question} Answers: ${options.map((o) => o.text).join(" / ")}`,
  };
}
function fairItem(rng: Rng, ppId: string, id: string, seed: number): Item {
  const pp = PENPALS.findIndex((x) => x.id === ppId);
  const x = PENPALS[pp]!;
  const f = x.fair!;
  const options = rng.shuffle([opt("fair", f.right), opt("most", f.most), opt("everyone", f.everyone)]);
  return {
    ...base(seed, "fair", id),
    answer: { kind: "choice", correct: "fair", options },
    params: { m: mIx("fair"), pp },
    prompt: { line: "ya.prompt.fair", text: "Which sentence about this place is fair?" },
    a11yDescription: `Hoot's pen-pal letter: ${x.letter} Which sentence is fair? Answers: ${options.map((o) => o.text).join(" / ")}`,
  };
}
function fitItem(rng: Rng, clueId: string, id: string, seed: number): Item {
  const fc = FIT_CLUES.findIndex((x) => x.id === clueId);
  const clue = FIT_CLUES[fc]!;
  const fam = HOME_FAMILY[clue.home];
  const never = FIT_NEVER[fam];
  const others = (["water", "hot", "cold"] as const).filter((f) => f !== fam).map((f) => rng.pick((Object.keys(HOME_FAMILY) as (keyof typeof HOME_FAMILY)[]).filter((h) => HOME_FAMILY[h] === f && !never.includes(h))));
  const options = rng.shuffle([clue.home, ...others]).map((h) => opt(h, HOME_NAME[h]));
  return {
    ...base(seed, "fit", id),
    answer: { kind: "choice", correct: clue.home, options },
    params: { m: mIx("fit"), fc },
    prompt: { line: "ya.prompt.fit", text: `A pen pal's place: ${clue.text} Which kind of home fits it best?` },
    a11yDescription: `Hoot's pen-pal letter describes a place: ${clue.text} Homes: ${options.map((o) => o.text).join("; ")}. Choose the home that fits this place best.`,
  };
}

// ------------------------------------------------------------------------------------------------ Atlas Page (finale)
export const ATLAS_SLOTS = ["hemi", "season", "pack"] as const;
export const HEMI_IDS = ["north", "south", "equator"] as const;
export const SEASON_IDS = ["spring", "summer", "autumn", "winter"] as const;
export const PACK_IDS = ["coat", "summer", "between", "polar"] as const;
export function atlasItem(rng: Rng, places: PlaceSet, id: string, seed: number, placeId?: string, month?: Month, months: 2 | 4 = 4): Item {
  const pool = ATLAS_PLACES.filter((x) => (places === "city" ? !x.polar : places === "polar" ? x.polar : true));
  const place = placeId ? ATLAS_PLACES.find((x) => x.id === placeId)! : rng.pick(pool);
  const monthPool: readonly Month[] = months === 2 ? ["january", "july"] : MONTHS;
  // a polar place is only asked about in its winter (a polar summer isn't a "summer pack" summer)
  const m: Month = month ?? (place.polar ? (hemiOf(place) === "north" ? "january" : "july") : rng.pick(monthPool));
  const targets = [
    ...HEMI_IDS.map((h) => opt(`h-${h}`, HEMI_TEXT[h])),
    ...SEASON_IDS.map((x) => opt(`s-${x}`, SEASON_TEXT[x])),
    ...PACK_IDS.map((k) => opt(`p-${k}`, PACK_TEXT[k])),
  ];
  const items = [opt("hemi", "Hemisphere"), opt("season", `Season in ${MONTH_TEXT[m]}`), opt("pack", "Backpack")];
  const lat = Math.abs(place.at[1]).toFixed(0);
  return {
    ...base(seed, "atlas", id),
    closer: true,
    answer: { kind: "match", pairs: { hemi: `h-${hemiOf(place)}`, season: `s-${seasonOf(place, m)}`, pack: `p-${packOf(place, m)}` }, items, targets },
    params: { m: mIx("atlas"), pl: ATLAS_PLACES.indexOf(place), mo: MONTHS.indexOf(m), ps: PLACE_SETS.indexOf(places), mn: months },
    prompt: { line: "ya.prompt.atlas", text: `Atlas page: ${MONTH_TEXT[m]} ${place.prep} ${place.name}. Choose the hemisphere, the season and the backpack, then press Check.` },
    a11yDescription: `Atlas page for ${place.name} in ${MONTH_TEXT[m]}. A world map shows the equator as a red line around the middle and a pin at ${place.name}, ${lat} degrees ${place.at[1] > 0 ? "north of (above)" : "south of (below)"} the equator. Choose one sticker in each row: hemisphere (${HEMI_IDS.map((h) => HEMI_TEXT[h]).join(", ")}), season (${SEASON_IDS.map((x) => SEASON_TEXT[x]).join(", ")}) and backpack (${PACK_IDS.map((k) => PACK_TEXT[k]).join("; ")}), then press Check.`,
  };
}

// ------------------------------------------------------------------------------------------------ entry
function itemFor(rng: Rng, s: Slot, level: number, index: number, band: GeneratorBand | undefined, id: string, seed: number): Item {
  const k = (same: (x: Slot) => boolean) => occurrence(level, index, same);
  // pack and leave share one no-repeat order per trip group, so a round never visits the same trip twice when it can be
  // avoided; level 0 leaves out the Sahara, the tutorial's trip (seven other base trips for its seven slots)
  const tripKey = (g: TripGroup) => `trip:${g}`;
  const tripK = (g: TripGroup) => k((x) => (x.mode === "pack" || x.mode === "leave") && x.g === g);
  const tripsOf = (g: TripGroup) => (level === 0 ? GROUP_TRIPS[g].filter((t) => t !== "sahara") : GROUP_TRIPS[g]);
  switch (s.mode) {
    case "pack":
      return packItem(rng, bandPick(rng, band, tripKey(s.g), tripsOf(s.g), tripK(s.g)), s.g, s.n, s.u, id, seed);
    case "leave":
      return leaveItem(rng, bandPick(rng, band, tripKey(s.g), tripsOf(s.g), tripK(s.g)), s.g, level === 0 ? 2 : 3, id, seed);
    case "rainforest": return rainforestItem(rng, id, seed);
    case "landform": return landformItem(rng, s.set, s.n, id, seed);
    case "riverseq": return riverseqItem(rng, s.uphill, s.real, id, seed);
    case "riverdir": return riverdirItem(rng, bandPick(rng, band, "river", RIVERS.map((r) => r.id), k((x) => x.mode === "riverdir")), id, seed);
    case "continent": return continentItem(rng, s.n, id, seed, level < 5);
    case "country": return countryItem(rng, s.n, id, seed);
    case "home":
    case "food": {
      const pool = PENPALS.filter((x) => x.kind === s.mode).map((x) => x.id);
      return penpalItem(rng, s.mode, bandPick(rng, band, s.mode, pool, k((x) => x.mode === s.mode)), id, seed);
    }
    case "fair": return fairItem(rng, bandPick(rng, band, "fair", PENPALS.filter((x) => x.fair).map((x) => x.id), k((x) => x.mode === "fair")), id, seed);
    case "fit": return fitItem(rng, bandPick(rng, band, "fit", FIT_CLUES.map((c) => c.id), k((x) => x.mode === "fit")), id, seed);
    case "atlas": return atlasItem(rng, s.places, id, seed, undefined, undefined, s.months);
  }
}

export const generateBalloonAtlas: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(YA_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, lv, index, band, `ya-${slot.mode}-l${lv}n${index}`, seed);
  return { ...item, params: { ...item.params, lv } };
};
