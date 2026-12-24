import type { AnswerOption, Exercise, ExerciseGenerator, GeneratorBand } from "../../engine/types";
import { type Rng, createRng, hashSeed } from "../../engine/rng";
import {
  CITIES, type City, type CityId, COORD_CITIES, AREA, FACTORS, FACTOR_LONG, HISTORY, LETTERS, NAMES, PALS, PARTS, PART_NAME, type Part,
  type Hub, HUB, HUBS, RATIO_PAIRS, ROUTES, type Region, STORIES, hubAt, routeNameAt, WHOLE_HOUR, city, cityIx, millions, shownLat, shownLon, storyAt, withName,
} from "./data";
import {
  KM_PER_DEG, MODES, type Mode, PLOT_LATS, PLOT_LONS, REGIONS, bearing, cityCoord, clearlyEastWest, convert, eastDeg, fmtCoord, fmtLat, fmtTime, fmtUtc, isLate, latId, lonId,
  regionParam, spanDeg, spanSlips, wrap24,
} from "./logic";

/**
 * Yonder's Globe Workshop — seeded generator (pure: same level + rng + index → same exercise).
 * Pedagogy, the full level table and accuracy notes: docs/worlds/globe-workshop.md. Spec: JOURNEYS_PLAN §4 G3.
 *
 * A round is one day in the workshop: 7 items from the inner games unlocked so far, then the World Desk (an engine
 * `closer`, R5a) so it always ends the round. Level 0 is one inner game plus the tutorial; each later level adds at
 * most three new ideas (unit-tested against IDEAS) and at most one new inner game (levels 1–4); no mode fills more
 * than 4 of the 7 slots at level 0, 3 after.
 *
 *   Lv  new ideas                                                                 World Desk rows
 *   0   Coordinate Dive: read a pin's coordinates · plot a flag · the World Desk     two pen pals' pins
 *   1   Time-Zone Call: set a pen pal's clock · when to call · the desk's call time  pin + call time
 *   2   Map Peel: the peel won't lie flat · Greenland's true size · meridians meet   pin + call time
 *   3   Why People Move: push, pull or obstacle · every reason · degrees apart       pin + call time
 *   4   Trade Web: crates to coordinates · a closed route · east or west             pin + time + east/west
 *   5   real time-zone exceptions · pick a map for a job · history's push and pull   + the map for the poster
 *   6   made where it's sold? · half- and quarter-hour zones · how many Greenlands  (half-hour zones on the desk)
 *   7   degrees to kilometers                                                     everything
 */
export const GW_AGES = [12, 14] as const;
export const SKILL = {
  latlong: "geo.coord.latlong",
  timezones: "geo.coord.timezones",
  distortion: "geo.projection.distortion",
  migration: "geo.human.migration",
  trade: "geo.human.trade",
} as const;
export const MODE_SKILL: Record<Mode, string> = {
  pair: SKILL.latlong, plot: SKILL.latlong, span: SKILL.latlong, meridian: SKILL.latlong,
  clock: SKILL.timezones, call: SKILL.timezones, exception: SKILL.timezones,
  peel: SKILL.distortion, truesize: SKILL.distortion, ratio: SKILL.distortion, mapjob: SKILL.distortion,
  pushpull: SKILL.migration, reasons: SKILL.migration, history: SKILL.migration,
  source: SKILL.trade, closure: SKILL.trade, madewhere: SKILL.trade,
  desk: SKILL.timezones,
};
/** Grown-up objective per mode: constant text, never the item's answer (unit-tested). */
export const OBJECTIVE: Record<Mode, string> = {
  pair: "Read the latitude and longitude of a place on a gridded world map, including south and west",
  plot: "Plot a point from its latitude and longitude on a gridded world map",
  span: "Work out the difference in latitude between two places in the same or opposite hemispheres",
  meridian: "Describe how lines of latitude and longitude run on a globe",
  clock: "Work out the local time in another time zone from UTC offsets",
  call: "Choose a call time that falls inside a window in another time zone",
  exception: "Recognize that real time zones follow borders, with exceptions such as half-hour offsets and one national zone",
  peel: "Explain why a globe's surface cannot be flattened without stretching or tearing",
  truesize: "Compare true sizes with sizes on a Mercator map and explain the stretching near the poles",
  ratio: "Use real areas to compare sizes that a Mercator map distorts",
  mapjob: "Choose a globe, an equal-area map or a Mercator map to suit a purpose",
  pushpull: "Sort migration factors into push factors, pull factors and obstacles",
  reasons: "Identify every stated reason for a move, recognizing that people move for several reasons",
  history: "Classify historical migration factors as push, pull or obstacle",
  source: "Locate suppliers on a world map by coordinates to trace where a product's parts come from",
  closure: "Predict which parts of a supply chain are delayed when one route closes, including indirect effects",
  madewhere: "Explain that products are often made from parts made in many places and that places depend on each other",
  desk: "Plan a pen-pal exchange using coordinates, time zones, the shorter way round in longitude and the right map",
};

type DeskRow = "time" | "route" | "map";
export type Slot =
  | { mode: "pair" | "plot" | "meridian" | "exception" | "peel" | "truesize" | "ratio" | "mapjob" | "reasons" | "history" | "closure" | "madewhere" }
  | { mode: "span"; km: boolean }
  | { mode: "clock" | "call"; half: boolean }
  | { mode: "pushpull"; n: 4 | 5 }
  | { mode: "source"; n: 3 | 4 }
  | { mode: "desk"; pals: 1 | 2; rows: readonly DeskRow[]; half: boolean };

/**
 * New ideas per level (unit-tested: ≤ 3 per level; every slot practises an idea already introduced). The desk's map row
 * is practice of "mapjob" (introduced in the same level, earlier in the round, by Map Peel); "half" covers clocks and
 * call times in half- and quarter-hour zones after the exceptions have been met at level 5.
 */
export const IDEAS: readonly (readonly string[])[] = [
  ["pair", "plot", "desk"],
  ["clock", "call", "deskTime"],
  ["peel", "truesize", "meridian"],
  ["pushpull", "reasons", "span"],
  ["source", "closure", "deskRoute"],
  ["exception", "mapjob", "history"],
  ["madewhere", "half", "ratio"],
  ["km"],
];
export function ideaOf(s: Slot): string[] {
  switch (s.mode) {
    case "span": return s.km ? ["span", "km"] : ["span"];
    case "clock": case "call": return s.half ? [s.mode, "half"] : [s.mode];
    case "desk": return ["desk", ...(s.rows.includes("time") ? ["deskTime"] : []), ...(s.rows.includes("route") ? ["deskRoute"] : []), ...(s.rows.includes("map") ? ["mapjob"] : []), ...(s.half ? ["half"] : [])];
    default: return [s.mode];
  }
}

const S = <M extends Slot["mode"]>(mode: M, extra: object = {}) => ({ mode, ...extra }) as Slot;
const desk = (pals: 1 | 2, rows: readonly DeskRow[], half = false): Slot => ({ mode: "desk", pals, rows, half });
export interface LevelSpec { label: string; slots: readonly Slot[] }
export const LEVELS: readonly LevelSpec[] = [
  { label: "Coordinate Dive: read a pin's coordinates and plot a flag, south and west included", slots: [S("pair"), S("plot"), S("pair"), S("plot"), S("pair"), S("plot"), S("plot"), desk(2, [])] },
  { label: "Time-Zone Call opens: set a pen pal's clock; when to call", slots: [S("clock", { half: false }), S("pair"), S("call", { half: false }), S("plot"), S("clock", { half: false }), S("call", { half: false }), S("plot"), desk(1, ["time"])] },
  { label: "Map Peel opens: the peel won't lie flat; Greenland's true size; meridians meet at the poles", slots: [S("peel"), S("truesize"), S("clock", { half: false }), S("meridian"), S("call", { half: false }), S("plot"), S("pair"), desk(1, ["time"])] },
  { label: "Why People Move opens: push, pull or obstacle; every reason; degrees of latitude apart", slots: [S("pushpull", { n: 4 }), S("reasons"), S("span", { km: false }), S("truesize"), S("clock", { half: false }), S("pushpull", { n: 4 }), S("meridian"), desk(1, ["time"])] },
  { label: "Trade Web opens: crates to coordinates; a closed route; east or west on the desk", slots: [S("source", { n: 3 }), S("closure"), S("pushpull", { n: 5 }), S("span", { km: false }), S("call", { half: false }), S("source", { n: 3 }), S("peel"), desk(1, ["time", "route"])] },
  { label: "Real time-zone exceptions; pick a map for a job; push and pull in history", slots: [S("exception"), S("mapjob"), S("history"), S("closure"), S("reasons"), S("clock", { half: false }), S("plot"), desk(1, ["time", "route", "map"])] },
  { label: "Made where it's sold?; clocks in half- and quarter-hour zones; how many Greenlands fit in Africa", slots: [S("madewhere"), S("clock", { half: true }), S("ratio"), S("exception"), S("source", { n: 4 }), S("history"), S("span", { km: false }), desk(1, ["time", "route", "map"], true)] },
  { label: "Degrees of latitude to kilometers; everything mixed", slots: [S("span", { km: true }), S("closure"), S("ratio"), S("call", { half: true }), S("pushpull", { n: 5 }), S("mapjob"), S("plot"), desk(1, ["time", "route", "map"], true)] },
];
export const GW_MAX_LEVEL = LEVELS.length - 1;
export const BAND = 8;

/**
 * Banks that a round deals out without repeats (review M8): the migration slots (sorts and letters) share the six story
 * families, history and ratio slots their own banks. One shuffle per round (`band.round`, the same in every band), so no
 * two slots of a round share a pick in any band the round can reach; the slot's ordinal in the level table picks from it.
 */
const slotsOf = (modes: readonly Slot["mode"][]) =>
  LEVELS.flatMap((l, lv) => l.slots.flatMap((s, i) => (modes.includes(s.mode) ? [`${lv}:${i}`] : [])));
export const MOVE_SLOTS = slotsOf(["pushpull", "reasons"]);
export const HISTORY_SLOTS = slotsOf(["history"]);
export const RATIO_SLOTS = slotsOf(["ratio"]);
interface Ctx { lv: number; index: number; band?: GeneratorBand }
function dealt(rng: Rng, ctx: Ctx, salt: string, slots: readonly string[], n: number): number {
  const k = slots.indexOf(`${ctx.lv}:${ctx.index % BAND}`);
  // without a round (a test calling the generator directly) the item's own rng picks
  if (ctx.band?.round === undefined || k < 0) return rng.int(0, n - 1);
  return createRng(hashSeed(ctx.band.round, "gw", salt)).shuffle(Array.from({ length: n }, (_, i) => i))[k % n]!;
}

type Item = Omit<Exercise, "difficulty">;
const m = (mode: Mode) => MODES.indexOf(mode);
const opt = (id: string, text: string): AnswerOption => ({ id, text });
const GAME_KIND: Record<Mode, string> = {
  pair: "dive", plot: "dive", span: "dive", meridian: "dive", clock: "zone", call: "zone", exception: "zone",
  peel: "peel", truesize: "peel", ratio: "peel", mapjob: "peel", pushpull: "move", reasons: "move", history: "move",
  source: "trade", closure: "trade", madewhere: "trade", desk: "desk",
};
const base = (seed: number, mode: Mode, id: string) => ({
  id, seed, ages: GW_AGES, interaction: "choose" as const, skillId: MODE_SKILL[mode], objective: OBJECTIVE[mode], objectKind: GAME_KIND[mode], variety: GAME_KIND[mode],
});
const pickCity = (rng: Rng, ids: readonly CityId[]) => city(rng.pick(ids));
const GRID_ARIA = "A world map with lines of latitude and longitude every 10 degrees, labelled every 30 degrees; the equator and the prime meridian are drawn thicker.";
/** Which 10° grid cell a point is in, as a sighted child reads it off the grid ("between 30°S and 40°S…"). */
export function cellText(lat: number, lon: number): string {
  const band = (v: number, pos: string, neg: string) => {
    const lo = Math.floor(Math.abs(v) / 10) * 10;
    const w = (x: number) => (x === 0 ? "0°" : `${x}°${v >= 0 ? pos : neg}`);
    return `between ${w(lo)} and ${w(lo + 10)}`;
  };
  return `${band(lat, "N", "S")} and ${band(lon, "E", "W")}`;
}
const palName = (i: number) => PALS[i % PALS.length]!;

// ------------------------------------------------------------------------------------------------ Coordinate Dive
export function pairItem(rng: Rng, id: string, seed: number, fixed?: CityId): Item {
  const c = fixed ? city(fixed) : pickCity(rng, COORD_CITIES);
  const la = shownLat(c), lo = shownLon(c);
  const all = [opt("right", fmtCoord(la, lo)), opt("swap", `${Math.abs(lo)}°${la > 0 ? "N" : "S"}, ${Math.abs(la)}°${lo > 0 ? "E" : "W"}`), opt("ns", fmtCoord(-la, lo)), opt("ew", fmtCoord(la, -lo))];
  return {
    ...base(seed, "pair", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(all) },
    params: { m: m("pair"), c: cityIx(c.id) },
    prompt: { line: "gw.prompt.pair", text: `Read the pin on ${c.name}. Which coordinates are right, to the nearest degree?` },
    a11yDescription: `${GRID_ARIA} A pin marks ${c.name}, ${c.country}: it sits ${cellText(c.lat, c.lon)}. Choose its coordinates (latitude first).`,
  };
}

export function plotItem(rng: Rng, id: string, seed: number, fixed?: readonly [number, number], tutorial = false): Item {
  let la = 0, lo = 0;
  if (fixed) [la, lo] = fixed;
  else
    do {
      la = rng.pick(PLOT_LATS.filter((x) => x !== 0 && x !== 70));
      lo = rng.pick(PLOT_LONS.filter((x) => x !== 0));
    } while (Math.abs(la) === Math.abs(lo) || Math.abs(Math.abs(la) - Math.abs(lo)) < 20);
  const targets = [...PLOT_LATS.map((x) => opt(latId(x), fmtLat(x))), ...PLOT_LONS.map((x) => opt(lonId(x), `${Math.abs(x)}°${x > 0 ? "E" : "W"}`))];
  return {
    ...base(seed, "plot", id),
    ...(tutorial ? { tutorial: true } : {}),
    answer: { kind: "match", pairs: { lat: latId(la), lon: lonId(lo) }, items: [opt("lat", "Latitude"), opt("lon", "Longitude")], targets },
    params: { m: m("plot"), la, lo },
    prompt: tutorial
      ? { line: "gw.prompt.tutorial", text: `Plot the survey flag at ${fmtCoord(la, lo)}: drag it, or move it with the compass buttons. Then press Drop flag.` }
      : { line: "gw.prompt.plot", text: `Plot the survey flag at ${fmtCoord(la, lo)}, then press Drop flag.` },
    a11yDescription: `${GRID_ARIA} The survey flag starts at 0°, 0°, where the equator meets the prime meridian. Move it to ${fmtCoord(la, lo)} with the north, south, east and west buttons (10 degrees a press) or by dragging, then drop it.`,
  };
}

function spanItem(rng: Rng, km: boolean, id: string, seed: number): Item {
  for (;;) {
    const a = pickCity(rng, COORD_CITIES), b = pickCity(rng, COORD_CITIES);
    if (a.id === b.id) continue;
    const opposite = Math.sign(shownLat(a)) !== Math.sign(shownLat(b));
    if (opposite !== rng.chance(0.5)) continue;
    const deg = spanDeg(a, b);
    if (deg < 10) continue;
    const value = km ? deg * KM_PER_DEG : deg;
    // every typical slip lands well outside the ±2° tolerance, and the slips differ from each other (each one diagnosable)
    const unit = km ? KM_PER_DEG : 1;
    const slips = spanSlips(a, b, km).filter((x) => x.why !== "km.hundred");
    if (slips.some((x) => Math.abs(x.value - value) < 4 * unit)) continue;
    if (slips.some((x, i) => slips.some((y, j) => j > i && x.why !== y.why && Math.abs(x.value - y.value) < 2 * unit))) continue;
    return {
      ...base(seed, "span", id),
      answer: { kind: "numeric", value, tolerance: km ? 2 * KM_PER_DEG : 2, unit: km ? "km" : "°" },
      params: { m: m("span"), a: cityIx(a.id), b: cityIx(b.id), km: km ? 1 : 0 },
      prompt: km
        ? { line: "gw.prompt.km", text: `About how many km is it north–south from ${a.name} (${fmtLat(shownLat(a))}) to ${b.name} (${fmtLat(shownLat(b))})? 1° of latitude ≈ 111 km.` }
        : { line: "gw.prompt.span", text: `How many degrees of latitude is it from ${a.name} (${fmtLat(shownLat(a))}) to ${b.name} (${fmtLat(shownLat(b))})?` },
      a11yDescription: `${GRID_ARIA} Pins mark ${a.name} at latitude ${fmtLat(shownLat(a))} and ${b.name} at latitude ${fmtLat(shownLat(b))}. ${km ? "One degree of latitude is about 111 kilometers. Type the north–south distance in kilometers" : "Type the difference in latitude in degrees"}, then press Done.`,
    };
  }
}

export const MERIDIAN_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "On the globe, how do lines of longitude (meridians) run?", opts: { right: "From pole to pole, meeting at both poles", parallel: "Side by side, the same distance apart, never meeting", swap: "East–west, in rings around the Earth" } },
  { q: "On the globe, how do lines of latitude (parallels) run?", opts: { right: "East–west rings that never meet, smaller near the poles", swap: "From pole to pole, meeting at both poles", only: "There is only one, the equator, around the middle" } },
  { q: "Where are lines of longitude farthest apart?", opts: { right: "At the equator", poles: "Near the poles", same: "Nowhere: they're the same distance apart everywhere" } },
];
function meridianItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, MERIDIAN_TEXT.length - 1);
  const t = MERIDIAN_TEXT[v]!;
  return {
    ...base(seed, "meridian", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, s))) },
    params: { m: m("meridian"), v },
    prompt: { line: `gw.prompt.meridian${v}`, text: `${t.q} Spin the globe to look.` },
    a11yDescription: "A globe on a stand with lines of latitude and longitude every 15 degrees. On the globe, the lines of longitude are drawn from the North Pole to the South Pole, where they all meet, and the lines of latitude are drawn as rings around it. Drag the globe, or use the spin buttons, to turn it. Choose the best answer.",
  };
}

// ------------------------------------------------------------------------------------------------ Time-Zone Call
/** Two cities whose standard offsets differ by `lo`…`hi` hours (never 0 or 12, so going the wrong way is a different time). */
function zonePair(rng: Rng, half: boolean, lo: number, hi: number): [City, City] {
  for (;;) {
    const f = pickCity(rng, WHOLE_HOUR);
    const t = half ? city(rng.pick(["delhi", "kathmandu"] as const)) : pickCity(rng, WHOLE_HOUR);
    const pair: [City, City] = half && rng.chance(0.3) ? [t, f] : [f, t];
    const d = Math.abs(pair[1].utc - pair[0].utc);
    if (pair[0].id !== pair[1].id && d >= lo && d <= hi) return pair;
  }
}
function clockItem(rng: Rng, half: boolean, id: string, seed: number): Item {
  const [f, t] = zonePair(rng, half, 2, 10);
  const h = rng.int(6, 20);
  const pal = rng.int(0, PALS.length - 1);
  return {
    ...base(seed, "clock", id),
    answer: { kind: "numeric", value: convert(h, f, t), tolerance: 0.01, min: 0, max: 23.75, step: 0.25 },
    params: { m: m("clock"), f: cityIx(f.id), t: cityIx(t.id), h, pal, half: half ? 1 : 0 },
    prompt: { line: "gw.prompt.clock", text: `It's ${fmtTime(h)} in ${f.name} (${fmtUtc(f.utc)}). Set ${palName(pal)}'s clock in ${t.name} (${fmtUtc(t.utc)}).` },
    a11yDescription: `Two clocks. ${f.name}, ${fmtUtc(f.utc)}: ${fmtTime(h)}. ${t.name}, ${fmtUtc(t.utc)}: set this clock. Standard time; daylight saving is left out. The dial turns in steps of 15 minutes (arrow keys), or an hour at a time (Page Up, Page Down, or the hour buttons). Then press Done.`,
  };
}
/** Calls are planned for a time when Yonder is awake too (07:00–21:00). */
export const awake = (h: number) => h >= 7 && h <= 21;
export function callTimes(s: number, f: City, t: City) {
  return { right: convert(s, t, f), wrongway: wrap24(s + (t.utc - f.utc)), same: s };
}
function callItem(rng: Rng, half: boolean, id: string, seed: number): Item {
  let f: City, t: City, s: number;
  do {
    [f, t] = zonePair(rng, half, 3, 10);
    s = rng.int(8, 18);
  } while (!awake(callTimes(s, f, t).right));
  const pal = rng.int(0, PALS.length - 1);
  const ts = callTimes(s, f, t);
  return {
    ...base(seed, "call", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle((["right", "wrongway", "same"] as const).map((k) => opt(k, fmtTime(ts[k])))) },
    params: { m: m("call"), f: cityIx(f.id), t: cityIx(t.id), s, pal, half: half ? 1 : 0 },
    prompt: { line: "gw.prompt.call", text: `${palName(pal)} in ${t.name} (${fmtUtc(t.utc)}) is free from ${fmtTime(s)} to ${fmtTime(s + 2)} there. I'm visiting ${f.name} (${fmtUtc(f.utc)}): when should I call, on my clock?` },
    a11yDescription: `Two clocks. ${palName(pal)} is in ${t.name}, ${fmtUtc(t.utc)}, free from ${fmtTime(s)} to ${fmtTime(s + 2)} local time. Yonder is visiting ${f.name}, ${fmtUtc(f.utc)}. Standard time; daylight saving is left out. Choose the time on Yonder's clock that starts the call.`,
  };
}
export const EXCEPTION_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "China stretches about 5,000 km from east to west. How many official time zones does it use?", opts: { right: "One: Beijing Time, UTC+8", strips: "One for every 15° strip it crosses", cities: "A different time in every city" } },
  { q: "India's clocks are set to UTC+5:30. When it's 12:00 in London (UTC+0), what time is it in New Delhi?", opts: { right: "17:30", drop: "17:00", wrongway: "06:30" } },
  { q: "Nepal's clocks are set to UTC+5:45. When it's 12:00 in London (UTC+0), what time is it in Kathmandu?", opts: { right: "17:45", drop: "17:00", wrongway: "06:15" } },
  { q: "Do all places use the time of their own straight 15° strip?", opts: { right: "No: countries choose their clocks, not the strips", strips: "Yes: every place keeps the time of its own 15° strip", own: "No: each city keeps its own sun time" } },
];
function exceptionItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, EXCEPTION_TEXT.length - 1);
  const t = EXCEPTION_TEXT[v]!;
  return {
    ...base(seed, "exception", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, s))) },
    params: { m: m("exception"), v },
    prompt: { line: `gw.prompt.exception${v}`, text: t.q },
    a11yDescription: `A strip map of time zones: the ideal 15-degree strips and, below them, six cities with their real clocks. ${v === 0 ? "China's two cities, Chengdu and Beijing, are marked." : v === 1 ? "New Delhi is marked." : v === 2 ? "Kathmandu is marked." : "No city is marked."} Standard time; daylight saving is left out. Choose the best answer.`,
  };
}

// ------------------------------------------------------------------------------------------------ Map Peel
export const PEEL_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "Gloop peels the globe's map and presses it flat. What happens?", opts: { right: "It splits apart, or else it has to stretch", flat: "It lies flat with nothing stretched", harder: "It lies flat if Gloop presses hard enough" } },
  { q: "On a Mercator map, where are places stretched the most?", opts: { right: "Near the poles", equator: "Near the equator", none: "Nowhere: every place is its true size" } },
  { q: "Every flat map of the whole world has to…", opts: { right: "stretch or squash size, shape or distance", perfect: "show every size, shape and distance correctly", careful: "show sizes correctly if it's drawn carefully enough" } },
];
function peelItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, PEEL_TEXT.length - 1);
  const t = PEEL_TEXT[v]!;
  return {
    ...base(seed, "peel", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, s))) },
    params: { m: m("peel"), v },
    prompt: { line: `gw.prompt.peel${v}`, text: `${t.q}${v === 0 ? " Try the Flatten slider." : ""}` },
    a11yDescription: `${v === 1 ? "A Mercator world map with circles of equal real size drawn at the equator, at 40 degrees and at 70 degrees north." : "The globe's map cut into twelve orange-peel strips. A Flatten slider opens the strips out onto the table."} Choose the best answer.`,
  };
}
export const TRUESIZE_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "On this Mercator map Greenland looks about as big as Africa. Which is bigger in real life?", opts: { right: "Africa, many times bigger", greenland: "Greenland, a little bigger", same: "They're about the same size" } },
  { q: "Why does Greenland look so big on this Mercator map?", opts: { right: "Mercator stretches places near the poles", real: "Greenland really is about as big as Africa", mistake: "The map maker drew Greenland too big by mistake" } },
];
function truesizeItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, TRUESIZE_TEXT.length - 1);
  const t = TRUESIZE_TEXT[v]!;
  return {
    ...base(seed, "truesize", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, s))) },
    params: { m: m("truesize"), v },
    prompt: { line: `gw.prompt.truesize${v}`, text: `${t.q} Drag Greenland's true-size outline to Africa to compare.` },
    a11yDescription: "A Mercator world map. Greenland and Africa are drawn at their Mercator sizes and look about the same. A movable outline of Greenland keeps its true size: move it south (drag, arrow keys, or the Move button) and it shrinks on the map. Real areas: Africa about 30.4 million square kilometers, Greenland about 2.2 million. Choose the best answer.",
  };
}
function ratioItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const q = dealt(rng, ctx, "ratio", RATIO_SLOTS, RATIO_PAIRS.length);
  const r = RATIO_PAIRS[q]!;
  return {
    ...base(seed, "ratio", id),
    answer: { kind: "numeric", value: r.value, tolerance: r.tol, unit: "Greenlands" },
    params: { m: m("ratio"), q },
    prompt: { line: `gw.prompt.ratio${q}`, text: `${r.name} ≈ ${millions(r.area)} million km². Greenland ≈ ${millions(AREA.greenland)} million km². About how many Greenlands would cover ${r.name}?` },
    a11yDescription: `A Mercator world map on which Greenland looks bigger than it really is, and a true-size outline of Greenland that can be moved onto ${r.name}. Real areas: ${r.name} about ${millions(r.area)} million square kilometers; Greenland about ${millions(AREA.greenland)} million. Type a number, then press Done.`,
  };
}
export const MAPJOB_TEXT: readonly { q: string; right: "globe" | "mercator" | "equal" }[] = [
  { q: "Which should the school use for a wall poster that compares the sizes of countries fairly?", right: "equal" },
  { q: "Which lets a sailor steer by drawing one straight line at one compass bearing?", right: "mercator" },
  { q: "Which shows the whole Earth with no stretching at all?", right: "globe" },
  { q: "Which is best for finding the shortest route between two far-apart cities with a piece of string?", right: "globe" },
];
export const MAP_TOOL: Record<"globe" | "mercator" | "equal", string> = { globe: "A globe", mercator: "A Mercator map", equal: "An equal-area map (Equal Earth)" };
function mapjobItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, MAPJOB_TEXT.length - 1);
  const t = MAPJOB_TEXT[v]!;
  return {
    ...base(seed, "mapjob", id),
    answer: { kind: "choice", correct: t.right, options: rng.shuffle((["globe", "mercator", "equal"] as const).map((k) => opt(k, MAP_TOOL[k]))) },
    params: { m: m("mapjob"), v },
    prompt: { line: `gw.prompt.mapjob${v}`, text: t.q },
    a11yDescription: "Three tools on the workshop table: a globe, a Mercator map (sizes stretched near the poles; straight lines keep one compass bearing) and an equal-area map (Equal Earth: sizes fair, shapes squashed near the edges). Choose the one for the job.",
  };
}

// ------------------------------------------------------------------------------------------------ Why People Move
function pushpullItem(rng: Rng, n: 4 | 5, id: string, seed: number, ctx: Ctx): Item {
  const sIx = dealt(rng, ctx, "story", MOVE_SLOTS, STORIES.length);
  const nm = dealt(rng, ctx, "name", MOVE_SLOTS, NAMES.length);
  const story = storyAt(sIx);
  const name = NAMES[nm]!;
  for (;;) {
    const cards = rng.shuffle([...story.cards]).slice(0, Math.min(n, story.cards.length));
    const has = (f: string) => cards.some((c) => c.factor === f);
    if (!has("push") || !has("pull") || !has("obstacle")) continue;
    const title = withName(story.title, name);
    return {
      ...base(seed, "pushpull", id),
      answer: { kind: "match", pairs: Object.fromEntries(cards.map((c) => [c.id, c.factor])), items: cards.map((c) => opt(c.id, withName(c.text, name))), targets: rng.shuffle(FACTORS.map((f) => opt(f, FACTOR_LONG[f]))) },
      params: { m: m("pushpull"), s: sIx, n, nm },
      prompt: { line: "gw.prompt.pushpull", text: `${title} (a made-up story). Sort each card: push, pull or obstacle? Then press Check.` },
      a11yDescription: `${title}; a made-up story. Sort ${cards.length} cards into three groups: push, a reason to leave ${story.from}; pull, a reason to go to ${story.to}; obstacle, something that makes the move harder. Pick a card, then its group. Press Check when every card has a group.`,
    };
  }
}
function reasonsItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const l = dealt(rng, ctx, "story", MOVE_SLOTS, LETTERS.length);
  const nm = dealt(rng, ctx, "name", MOVE_SLOTS, NAMES.length);
  const L = LETTERS[l]!;
  const name = NAMES[nm]!;
  return {
    ...base(seed, "reasons", id),
    answer: { kind: "set", correct: L.reasons.map((r) => r.id), options: rng.shuffle([...L.reasons, ...L.facts].map((r) => opt(r.id, withName(r.text, name)))) },
    params: { m: m("reasons"), l, nm },
    prompt: { line: "gw.prompt.reasons", text: `Read ${name}'s letter (a made-up pen pal). Choose every reason for moving, then press Check.` },
    a11yDescription: `${name}'s letter: "${L.letter}" Choose every reason ${name} gives for moving, and nothing else.`,
  };
}
function historyItem(rng: Rng, id: string, seed: number, ctx: Ctx): Item {
  const h = dealt(rng, ctx, "history", HISTORY_SLOTS, HISTORY.length);
  const H = HISTORY[h]!;
  return {
    ...base(seed, "history", id),
    answer: { kind: "choice", correct: H.factor, options: rng.shuffle(FACTORS.map((f) => opt(f, FACTOR_LONG[f]))) },
    params: { m: m("history"), h },
    prompt: { line: "gw.prompt.history", text: `${H.place}: ${H.text} For the people who moved, was this a push, a pull or an obstacle?` },
    a11yDescription: `A history card. ${H.place}: ${H.text} Source: ${H.source}. Choose push, pull or obstacle.`,
  };
}

// ------------------------------------------------------------------------------------------------ Trade Web (fictional)
const sep = (a: City, b: City) => Math.hypot(shownLon(a) - shownLon(b), shownLat(a) - shownLat(b));
/** `n` cities at least `gap` degrees apart on the map, so their pins never overlap. */
function spreadCities(rng: Rng, n: number, gap: number, must: readonly CityId[] = [], pool: readonly CityId[] = COORD_CITIES): City[] {
  for (;;) {
    const out: City[] = must.map(city);
    for (const id of rng.shuffle([...pool])) {
      const c = city(id);
      if (out.length < n && !out.some((o) => o.id === c.id) && out.every((o) => sep(o, c) >= gap)) out.push(c);
    }
    if (out.length === n) return out;
  }
}
export const pinId = (c: City) => `pin-${c.id}`;
/** Pins are lettered west to east, so a letter never tells which crate goes where. */
export function pinLetters(ids: readonly string[]): Record<string, string> {
  const sorted = [...ids].sort((a, b) => shownLon(city(a.slice(4))) - shownLon(city(b.slice(4))));
  return Object.fromEntries(sorted.map((id, i) => [id, String.fromCharCode(65 + i)]));
}
function sourceItem(rng: Rng, n: 3 | 4, id: string, seed: number): Item {
  const cities = spreadCities(rng, n + 1, 48);
  const parts = rng.shuffle(PARTS.filter((x) => x !== "wheels")).slice(0, n) as Part[];
  const pins = rng.shuffle(cities.map(pinId));
  const letters = pinLetters(pins);
  return {
    ...base(seed, "source", id),
    answer: { kind: "match", pairs: Object.fromEntries(parts.map((pt, i) => [pt, pinId(cities[i]!)])), items: parts.map((pt, i) => opt(pt, `${PART_NAME[pt]}: ${cityCoord(cities[i]!)}`)), targets: pins.map((pid) => opt(pid, `Supplier ${letters[pid]}`)) },
    params: { m: m("source"), n },
    prompt: { line: "gw.prompt.source", text: "Zip-9 bike (made up): drag each crate to the supplier pin at its coordinates (to the nearest degree). One pin is spare. Then press Check." },
    a11yDescription: `${GRID_ARIA} Supplier pins (made-up suppliers): ${[...pins].sort((a, b) => letters[a]!.localeCompare(letters[b]!)).map((pid) => `${letters[pid]}, ${cellText(city(pid.slice(4)).lat, city(pid.slice(4)).lon)}`).join("; ")}. Crates: ${parts.map((pt, i) => `${PART_NAME[pt]} from ${cityCoord(cities[i]!)}`).join("; ")}. Put each crate on the pin at its coordinates; one pin is spare.`,
  };
}
/** A supply web: five parts, each non-wheel part from one region; Atlantic and Pacific both used. */
function web(rng: Rng, wheels: boolean): { parts: Part[]; regions: Partial<Record<Part, Region>> } {
  for (;;) {
    const others = rng.shuffle(PARTS.filter((x) => x !== "wheels")).slice(0, wheels ? 4 : 5) as Part[];
    const parts = rng.shuffle(wheels ? [...others, "wheels" as Part] : others);
    const regions: Partial<Record<Part, Region>> = {};
    for (const pt of others) regions[pt] = rng.pick(REGIONS);
    const rs = Object.values(regions);
    const pac = rs.filter((r) => r === "asia" || r === "australia").length;
    if (pac >= 1 && pac <= rs.length - 1) return { parts, regions };
  }
}
const regionParams = (regions: Partial<Record<Part, Region>>) => Object.fromEntries(Object.entries(regions).map(([pt, r]) => [regionParam(pt as Part), REGIONS.indexOf(r!)]));
function closureItem(rng: Rng, id: string, seed: number): Item {
  for (;;) {
    const w = web(rng, rng.chance(0.6));
    const r = rng.int(0, ROUTES.length - 1);
    const hb = rng.int(0, HUBS.length - 1);
    const hub = hubAt(hb);
    const late = w.parts.filter((pt) => isLate(pt, w.regions[pt], ROUTES[r]!));
    if (late.length === 0 || late.length === w.parts.length) continue;
    const closed = routeNameAt(ROUTES[r]!, hub);
    return {
      ...base(seed, "closure", id),
      answer: { kind: "set", correct: late, options: w.parts.map((pt) => opt(pt, PART_NAME[pt])) },
      params: { m: m("closure"), r, hb, ...regionParams(w.regions) },
      prompt: { line: "gw.prompt.closure", text: `Zip-9 bike (made up): the ${closed} is closed for a month. Choose every part that will be late, then press Check.` },
      a11yDescription: `The made-up Zip-9 bike's supply web. The factory is on ${HUB[hub].coast}. ${w.parts.map((pt) => (pt === "wheels" ? "Wheels: built in South America from spokes made in Asia (spokes cross the Pacific to South America), then shipped by the Atlantic sea route" : `${PART_NAME[pt]}: from ${regionName(w.regions[pt]!)}, by the ${routeList(w.regions[pt]!, hub)}`)).join(". ")}. The ${closed} is closed. Choose every part that will be late.`,
    };
  }
}
const regionName = (r: Region) => ({ europe: "Europe", africa: "Africa", southAmerica: "South America", asia: "Asia", australia: "Australia" })[r];
const routeList = (r: Region, hub: Hub) => (r === "asia" || r === "australia" ? `Pacific sea route, then the ${HUB[hub].rail.replace(/^Cross-/, "cross-")}` : "Atlantic sea route");
export const MADEWHERE_TEXT: readonly { q: string; opts: Record<string, string> }[] = [
  { q: "Zip-9 bikes are sold in a shop in {country}. Where were their parts made?", opts: { right: "Parts were made on several continents", sold: "All in {country}, where the bikes are sold", one: "In one big factory that makes every part" } },
  { q: "The gears supplier has to close for a month. What happens to the bike shop in {country}?", opts: { right: "New bikes run late: no gears, no bikes", far: "Nothing changes: the gears supplier is far away", local: "Only shops near the gears supplier are hit" } },
];
function madewhereItem(rng: Rng, id: string, seed: number): Item {
  const v = rng.int(0, MADEWHERE_TEXT.length - 1);
  const t = MADEWHERE_TEXT[v]!;
  let w = web(rng, true);
  while (v === 1 && !w.parts.includes("gears")) w = web(rng, true);
  const hb = rng.int(0, HUBS.length - 1);
  const country = HUB[hubAt(hb)].country;
  const fill = (x: string) => x.replaceAll("{country}", country);
  return {
    ...base(seed, "madewhere", id),
    answer: { kind: "choice", correct: "right", options: rng.shuffle(Object.entries(t.opts).map(([k, s]) => opt(k, fill(s)))) },
    params: { m: m("madewhere"), v, hb, ...regionParams(w.regions) },
    prompt: { line: `gw.prompt.madewhere${v}`, text: `${fill(t.q)} (The Zip-9 bike and its suppliers are made up.)` },
    a11yDescription: `The made-up Zip-9 bike's supply web: ${w.parts.map((pt) => (pt === "wheels" ? "wheels built in South America from spokes made in Asia" : `${PART_NAME[pt].toLowerCase()} from ${regionName(w.regions[pt]!)}`)).join("; ")}; all go to a factory in ${country}, then to the shop. Choose the best answer.`,
  };
}

// ------------------------------------------------------------------------------------------------ World Desk (finale)
export const DESK_JOBS = [0, 1] as const; // MAPJOB_TEXT rows used on the desk (poster → equal-area; sailing → Mercator)
export function deskItem(rng: Rng, s: Extract<Slot, { mode: "desk" }>, id: string, seed: number): Item {
  for (;;) {
    const halfPool: readonly CityId[] = COORD_CITIES.filter((c) => c === "delhi" || c === "kathmandu");
    const wholePool: readonly CityId[] = COORD_CITIES.filter((c) => Number.isInteger(city(c).utc));
    const b = s.half && rng.chance(0.7) ? pickCity(rng, halfPool) : pickCity(rng, wholePool);
    const a = pickCity(rng, s.half ? COORD_CITIES : wholePool);
    if (a.id === b.id) continue;
    const diff = Math.abs(b.utc - a.utc);
    const e = eastDeg(a, b);
    if (s.rows.includes("time") && (diff < 3 || diff > 10)) continue;
    // the longitude count is clear (never near 180°) and the real great-circle route also sets off east or west
    if (s.rows.includes("route") && !(clearlyEastWest(e) && clearlyEastWest(bearing(a, b)))) continue;
    if (sep(a, b) < 48) continue;
    // pins at least 48° apart (and from Yonder's own city), so no two pin buttons overlap
    const pins = s.pals === 2 ? spreadCities(rng, 4, 48, [a.id, b.id]) : spreadCities(rng, 4, 48, [a.id, b.id]).filter((c) => c.id !== a.id);
    const pa = rng.int(0, PALS.length - 1);
    let pb = rng.int(0, PALS.length - 1);
    if (pb === pa) pb = (pa + 1) % PALS.length;
    const st = rng.int(8, 18);
    const v = rng.pick(DESK_JOBS);
    const ts = callTimes(st, a, b);
    if (s.rows.includes("time") && !awake(ts.right)) continue;
    const pinOpts = rng.shuffle(pins.map(pinId));
    const letters = pinLetters(pinOpts);
    const items: AnswerOption[] = [];
    const targets: AnswerOption[] = pinOpts.map((pid) => opt(pid, `Pin ${letters[pid]}`));
    const pairs: Record<string, string> = {};
    if (s.pals === 2) {
      items.push(opt("pin-a", `Letter for ${palName(pa)}: ${cityCoord(a)}`), opt("pin-b", `Letter for ${palName(pb)}: ${cityCoord(b)}`));
      pairs["pin-a"] = pinId(a);
      pairs["pin-b"] = pinId(b);
    } else {
      items.push(opt("pin-b", `Where is ${palName(pb)}? ${cityCoord(b)}`));
      pairs["pin-b"] = pinId(b);
    }
    if (s.rows.includes("time")) {
      items.push(opt("time", `${palName(pb)} is free ${fmtTime(st)}–${fmtTime(st + 2)} in ${b.name} (${fmtUtc(b.utc)}). Yonder, visiting ${a.name} (${fmtUtc(a.utc)}), calls at…`));
      targets.push(...rng.shuffle((["right", "wrongway", "same"] as const).map((k) => opt(`t-${k}`, fmtTime(ts[k])))));
      pairs.time = "t-right";
    }
    if (s.rows.includes("route")) {
      items.push(opt("route", `Zephy flies the parcel from ${a.name} (${fmtLon(a)}) to ${b.name} (${fmtLon(b)}). The shorter way round, counting degrees of longitude:`));
      targets.push(opt("r-east", "Fly east"), opt("r-west", "Fly west"), opt("r-same", "Same either way"));
      pairs.route = e <= 180 ? "r-east" : "r-west";
    }
    if (s.rows.includes("map")) {
      items.push(opt("map", v === 0 ? "A wall poster comparing the sizes of their two countries fairly:" : "A sea chart to steer by one compass bearing:"));
      targets.push(...rng.shuffle((["globe", "mercator", "equal"] as const).map((k) => opt(`m-${k}`, MAP_TOOL[k]))));
      pairs.map = v === 0 ? "m-equal" : "m-mercator";
    }
    return {
      ...base(seed, "desk", id),
      closer: true,
      answer: { kind: "match", pairs, items, targets },
      params: { m: m("desk"), a: cityIx(a.id), b: cityIx(b.id), s: st, v, pa, pb, pals: s.pals, half: s.half ? 1 : 0 },
      prompt: { line: "gw.prompt.desk", text: s.pals === 2 ? "World Desk: post each letter to the pin at its coordinates (to the nearest degree), then press Send." : "World Desk: fill in the pen-pal exchange card (coordinates to the nearest degree), then press Send." },
      a11yDescription: `World Desk. ${GRID_ARIA} ${s.pals === 2 ? "" : `Yonder is visiting ${a.name}, ${cityCoord(a)}. `}Pins: ${[...pinOpts].sort((x, y) => letters[x]!.localeCompare(letters[y]!)).map((pid) => `${letters[pid]}, ${cellText(city(pid.slice(4)).lat, city(pid.slice(4)).lon)}`).join("; ")}. Fill in each line of the card: ${items.map((it) => it.text).join(" ")} Standard time; daylight saving is left out.`,
    };
  }
}
const fmtLon = (c: City) => `${Math.abs(shownLon(c))}°${shownLon(c) > 0 ? "E" : "W"}`;

// ------------------------------------------------------------------------------------------------ entry
function itemFor(rng: Rng, s: Slot, id: string, seed: number, ctx: Ctx): Item {
  switch (s.mode) {
    case "pair": return pairItem(rng, id, seed);
    case "plot": return plotItem(rng, id, seed);
    case "span": return spanItem(rng, s.km, id, seed);
    case "meridian": return meridianItem(rng, id, seed);
    case "clock": return clockItem(rng, s.half, id, seed);
    case "call": return callItem(rng, s.half, id, seed);
    case "exception": return exceptionItem(rng, id, seed);
    case "peel": return peelItem(rng, id, seed);
    case "truesize": return truesizeItem(rng, id, seed);
    case "ratio": return ratioItem(rng, id, seed, ctx);
    case "mapjob": return mapjobItem(rng, id, seed);
    case "pushpull": return pushpullItem(rng, s.n, id, seed, ctx);
    case "reasons": return reasonsItem(rng, id, seed, ctx);
    case "history": return historyItem(rng, id, seed, ctx);
    case "source": return sourceItem(rng, s.n, id, seed);
    case "closure": return closureItem(rng, id, seed);
    case "madewhere": return madewhereItem(rng, id, seed);
    case "desk": return deskItem(rng, s, id, seed);
  }
}

export const generateGlobeWorkshop: ExerciseGenerator = (level, rng, index, band) => {
  const lv = Math.max(0, Math.min(GW_MAX_LEVEL, level));
  const slot = LEVELS[lv]!.slots[index % BAND]!;
  const seed = rng.int(1, 999_999);
  const item = itemFor(rng, slot, `gw-${slot.mode}-l${lv}n${index}`, seed, { lv, index, band });
  return { ...item, params: { ...item.params, lv } };
};

export { CITIES };
