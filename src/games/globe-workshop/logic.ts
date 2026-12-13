import type { Exercise } from "../../engine/types";
import {
  CITIES, type City, type CityId, type Part, type Region, ROUTES_OF, type Route, WHEEL_ROUTES, cityAt, shownLat, shownLon,
} from "./data";

/**
 * Yonder's Globe Workshop — pure logic shared by the generator, hints, boards and tests (no React).
 * Inner games and their modes (each item's mode is `params.m`, an index into MODES):
 *   dive   Coordinate Dive   pair · plot · span · meridian
 *   zone   Time-Zone Call    clock · call · exception
 *   peel   Map Peel          peel · truesize · ratio · mapjob
 *   move   Why People Move   pushpull · reasons · history
 *   trade  Trade Web         source · closure · madewhere
 *   desk   World Desk        desk (the finale, an engine closer)
 */
export const MODES = [
  "pair", "plot", "span", "meridian",
  "clock", "call", "exception",
  "peel", "truesize", "ratio", "mapjob",
  "pushpull", "reasons", "history",
  "source", "closure", "madewhere",
  "desk",
] as const;
export type Mode = (typeof MODES)[number];
export type Game = "dive" | "zone" | "peel" | "move" | "trade" | "desk";
export const GAME_OF: Record<Mode, Game> = {
  pair: "dive", plot: "dive", span: "dive", meridian: "dive",
  clock: "zone", call: "zone", exception: "zone",
  peel: "peel", truesize: "peel", ratio: "peel", mapjob: "peel",
  pushpull: "move", reasons: "move", history: "move",
  source: "trade", closure: "trade", madewhere: "trade",
  desk: "desk",
};
export const GAME_TITLE: Record<Game, string> = {
  dive: "Coordinate Dive", zone: "Time-Zone Call", peel: "Map Peel", move: "Why People Move", trade: "Trade Web", desk: "World Desk",
};
export const p = (ex: Pick<Exercise, "params">, k: string, d = 0) => ex.params?.[k] ?? d;
export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[p(ex, "m")] ?? "pair";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[modeOf(ex)];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- coordinates

export const fmtLat = (lat: number) => (lat === 0 ? "0°" : `${Math.abs(lat)}°${lat > 0 ? "N" : "S"}`);
export const fmtLon = (lon: number) => (lon === 0 || Math.abs(lon) === 180 ? `${Math.abs(lon)}°` : `${Math.abs(lon)}°${lon > 0 ? "E" : "W"}`);
export const fmtCoord = (lat: number, lon: number) => `${fmtLat(lat)}, ${fmtLon(lon)}`;
/** Spoken/screen-reader form: "36 degrees north, 140 degrees east". */
export const sayLat = (lat: number) => (lat === 0 ? "0 degrees" : `${Math.abs(lat)} degrees ${lat > 0 ? "north" : "south"}`);
export const sayLon = (lon: number) => (lon === 0 ? "0 degrees" : `${Math.abs(lon)} degrees ${lon > 0 ? "east" : "west"}`);
export const cityCoord = (c: City) => fmtCoord(shownLat(c), shownLon(c));
export const cityLabel = (c: City) => `${c.name} (${c.country})`;

/** The coordinate map: plate carrée (equirectangular), lon −180…180 → x 0…400, lat 80°N…60°S → y 0…155.6. */
export const MAP = { w: 400, top: 80, bottom: -60, k: 400 / 360 } as const;
export const MAP_H = (MAP.top - MAP.bottom) * MAP.k;
export const mx = (lon: number) => (lon + 180) * MAP.k;
export const my = (lat: number) => (MAP.top - lat) * MAP.k;
/** Plot items snap the flag to the 10° grid inside the drawn map. */
export const PLOT_LATS = [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60, 70] as const;
export const PLOT_LONS = Array.from({ length: 35 }, (_, i) => -170 + i * 10);
export const latId = (lat: number) => `la:${lat}`;
export const lonId = (lon: number) => `lo:${lon}`;
export const idLat = (id: string | undefined) => (id?.startsWith("la:") ? Number(id.slice(3)) : NaN);
export const idLon = (id: string | undefined) => (id?.startsWith("lo:") ? Number(id.slice(3)) : NaN);

/** Mercator, R chosen so the full width is 400; cut at 84°N and 60°S. */
const R = 400 / (2 * Math.PI);
const Y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
export const MERC = { top: 84, bottom: -60 } as const;
export const MERC_H = R * (Y(MERC.top) - Y(MERC.bottom));
export const mercX = (lon: number) => (lon + 180) * MAP.k;
export const mercY = (lat: number) => R * (Y(MERC.top) - Y(Math.max(-85, Math.min(85, lat))));
export const mercLat = (y: number) => (Math.atan(Math.sinh(Y(MERC.top) - y / R)) * 180) / Math.PI;

type LL = readonly [number, number];
const toV = ([lon, lat]: LL) => {
  const l = (lon * Math.PI) / 180, f = (lat * Math.PI) / 180;
  return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)] as const;
};
const toLL = ([x, y, z]: readonly [number, number, number]): [number, number] => [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI];
/**
 * Move a shape across the sphere without changing its true size: the rigid rotation that carries `from` to `to`
 * (Rodrigues' formula). Drawn on a Mercator map afterwards, it shows the shape's size at its new latitude.
 */
export function moveOnSphere(ring: readonly LL[], from: LL, to: LL): [number, number][] {
  const a = toV(from), b = toV(to);
  const k = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const s = Math.hypot(k[0]!, k[1]!, k[2]!);
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (s < 1e-9) return ring.map(([lo, la]) => [lo, la]);
  const u = k.map((x) => x / s) as [number, number, number];
  const th = Math.atan2(s, c);
  return ring.map((pt) => {
    const v = toV(pt);
    const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const r = [0, 1, 2].map((i) => v[i]! * Math.cos(th) + cr[i]! * Math.sin(th) + u[i]! * d * (1 - Math.cos(th))) as [number, number, number];
    return toLL(r);
  });
}
/** True (spherical) area of a lon/lat ring in km², via the Lambert equal-area cylindrical projection. */
export function trueArea(ring: readonly LL[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [l1, f1] = ring[i]!, [l2, f2] = ring[(i + 1) % ring.length]!;
    const x1 = (l1 * Math.PI) / 180, y1 = Math.sin((f1 * Math.PI) / 180), x2 = (l2 * Math.PI) / 180, y2 = Math.sin((f2 * Math.PI) / 180);
    s += x1 * y2 - x2 * y1;
  }
  return (Math.abs(s) / 2) * 6371 ** 2;
}
/** Area of a ring as drawn on the Mercator map (map units²). */
export function mercArea(ring: readonly LL[]): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [l1, f1] = ring[i]!, [l2, f2] = ring[(i + 1) % ring.length]!;
    s += mercX(l1) * mercY(f2) - mercX(l2) * mercY(f1);
  }
  return Math.abs(s) / 2;
}
/** Orthographic projection for the workshop globe: centre (lon0, lat0), radius r → [x, y, visible]. */
export function ortho([lon, lat]: LL, lon0: number, lat0: number, r: number): [number, number, boolean] {
  const l = ((lon - lon0) * Math.PI) / 180, f = (lat * Math.PI) / 180, f0 = (lat0 * Math.PI) / 180;
  const x = r * Math.cos(f) * Math.sin(l);
  const y = -r * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l));
  const vis = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l) >= 0;
  return [x, y, vis];
}

// ---------------------------------------------------------------- time

export const wrap24 = (h: number) => ((h % 24) + 24) % 24;
const pad = (n: number) => String(n).padStart(2, "0");
/** 14.5 → "14:30" (quarter hours). */
export function fmtTime(h: number): string {
  const q = Math.round(wrap24(h) * 4) % 96;
  return `${pad(Math.floor(q / 4))}:${pad((q % 4) * 15)}`;
}
/** 5.5 → "UTC+5:30", −5 → "UTC−5", 0 → "UTC+0". */
export function fmtUtc(o: number): string {
  const sign = o < 0 ? "−" : "+";
  const a = Math.abs(o), hh = Math.floor(a), mm = Math.round((a - hh) * 60);
  return `UTC${sign}${hh}${mm ? `:${pad(mm)}` : ""}`;
}
/** "5 hours 30 minutes" for a time difference. */
export function fmtDiff(d: number): string {
  const a = Math.abs(d), hh = Math.floor(a), mm = Math.round((a - hh) * 60);
  return `${hh} hour${hh === 1 ? "" : "s"}${mm ? ` ${mm} minutes` : ""}`;
}
/** The local time in city `to` when it is `h` in city `from`. */
export const convert = (h: number, from: City, to: City) => wrap24(h + to.utc - from.utc);
export const sameTime = (a: number, b: number) => Math.abs(wrap24(a) - wrap24(b)) < 0.01 || Math.abs(Math.abs(wrap24(a) - wrap24(b)) - 24) < 0.01;

// ---------------------------------------------------------------- latitude span

/** Degrees of latitude between two cities, using the whole degrees shown. */
export const spanDeg = (a: City, b: City) => {
  const la = shownLat(a), lb = shownLat(b);
  return Math.sign(la) === Math.sign(lb) ? Math.abs(la - lb) : Math.abs(la) + Math.abs(lb);
};
export const KM_PER_DEG = 111;
/** Typical wrong spans (degrees, or km from level 7): the wrong operation, one latitude alone, no ×111, ×100. */
export function spanSlips(a: City, b: City, km: boolean): { value: number; why: string }[] {
  const la = shownLat(a), lb = shownLat(b), deg = spanDeg(a, b);
  const opposite = Math.sign(la) !== Math.sign(lb);
  const wrongDeg = opposite ? Math.abs(Math.abs(la) - Math.abs(lb)) : Math.abs(la) + Math.abs(lb);
  return km
    ? [{ value: deg, why: "km.degrees" }, { value: wrongDeg * KM_PER_DEG, why: opposite ? "km.subtract" : "km.add" }, { value: deg * 100, why: "km.hundred" }]
    : [{ value: wrongDeg, why: opposite ? "span.subtract" : "span.add" }, { value: Math.abs(la), why: "span.one" }, { value: Math.abs(lb), why: "span.one" }];
}

// ---------------------------------------------------------------- trade web (fictional Zip-9 bike)

export const REGIONS: readonly Region[] = ["europe", "africa", "southAmerica", "asia", "australia"];
/** The routes a part's journey uses. Wheels are built in South America from spokes made in Asia. */
export const routesOf = (part: Part, region: Region | undefined): readonly Route[] => (part === "wheels" ? WHEEL_ROUTES : region ? ROUTES_OF[region] : []);
export const isLate = (part: Part, region: Region | undefined, closed: Route) => routesOf(part, region).includes(closed);
export const regionParam = (part: Part) => `g:${part}`;
export const regionOf = (ex: Pick<Exercise, "params">, part: Part): Region | undefined => REGIONS[p(ex, regionParam(part), -1)];

// ---------------------------------------------------------------- east or west (World Desk)

/** Degrees of longitude going east from a to b (0…360). */
export const eastDeg = (a: City, b: City) => (((shownLon(b) - shownLon(a)) % 360) + 360) % 360;
/**
 * Initial great-circle bearing from a to b in degrees clockwise from north (0…360), from the stored coordinates: the
 * direction a string stretched on the globe sets off in. The desk's east/west row counts degrees of longitude (a
 * flat-map simplification, labelled on the card); it is used only where the real shortest route also sets off clearly
 * east or west (bearing 30–150° or 210–330°), so it never contradicts the string-on-a-globe lesson (review M4).
 */
export function bearing(a: City, b: City): number {
  const r = Math.PI / 180;
  const f1 = a.lat * r, f2 = b.lat * r, dl = (b.lon - a.lon) * r;
  const y = Math.sin(dl) * Math.cos(f2);
  const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  return ((Math.atan2(y, x) / r) % 360 + 360) % 360;
}
export const clearlyEastWest = (deg: number) => (deg >= 30 && deg <= 150) || (deg >= 210 && deg <= 330);
/** The shorter way round along the latitude lines: east or west. */
export const shorterWay = (a: City, b: City): "east" | "west" => (eastDeg(a, b) <= 180 ? "east" : "west");

export { CITIES, cityAt };
export type { CityId };
