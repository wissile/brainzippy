import type { LearningPath } from "../registry";
import islandsJson from "./islands.json";

/**
 * Islands for the ocean map and the journey islands (D-041, docs/PATHS.md). Pure data + geometry; no React.
 * Art and the stop bands come from scripts/gen_islands.py (which checks every band stays on grass and clear of
 * the island's trees and buildings for 5–8 stops). Island coordinates are 0..1 of the island's 480×300 art.
 */

export type Pt = { x: number; y: number };
export interface Box { x: number; y: number; w: number; h: number }

/** Island art id per library (path id): every journey has its own silhouette and landmark (D-049). Unknown ids use "generic". */
const ART_OF: Record<string, string> = {
  english: "word-woods",
  math: "number-hill",
  pilot: "sky-school",
  sci: "fizz-lab",
  cs: "code-garden",
  nature: "wild-shore",
  geo: "postcard-port",
  money: "market-square",
  sel: "calm-cove",
  engr: "build-yard",
  cyber: "safety-lookout",
};
export const ISLAND_ASPECT = 480 / 300;
export const HOME_ASPECT = 240 / 160;

const DATA = islandsJson as Record<string, { line: number[][]; spots: number[][] }>;

export const artIdOf = (pathId: string): string => ART_OF[pathId] ?? "generic";

/** Stops shown on an island for an age band: young children see a short trail, older ones a longer one. */
export function stopsForAge(band: readonly [number, number]): number {
  const age = band[0];
  return age <= 5 ? 5 : age <= 8 ? 7 : 8;
}

/** n points spread evenly (by length) along the island's checked stop band. */
export function trailPoints(artId: string, n: number): Pt[] {
  const line = (DATA[artId] ?? DATA.generic!).line.map(([x, y]) => ({ x: x!, y: y! }));
  if (n <= 1) return [line[Math.floor(line.length / 2)]!];
  const seg = line.slice(1).map((b, i) => Math.hypot(b.x * 480 - line[i]!.x * 480, b.y * 300 - line[i]!.y * 300));
  const total = seg.reduce((a, b) => a + b, 0);
  return Array.from({ length: n }, (_, i) => {
    let d = (total * i) / (n - 1);
    let j = 0;
    while (j < seg.length - 1 && d > seg[j]!) d -= seg[j++]!;
    const t = seg[j] ? Math.min(1, d / seg[j]!) : 0;
    const a = line[j]!, b = line[j + 1]!;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

/** Where the host (0) and a friend (1) stand: bottom-centre of the figure, island coordinates. */
export const spotsOf = (artId: string): Pt[] => (DATA[artId] ?? DATA.generic!).spots.map(([x, y]) => ({ x: x!, y: y! }));

// ------------------------------------------------------------------------------------------- stops (levels)

export interface IslandStop {
  world: LearningPath["worlds"][number];
  /** 0-based level of that world (0..maxLevel, maxLevel is the highest). */
  level: number;
  state: "done" | "here" | "today" | "later";
  /** Last stop of the whole path. */
  last: boolean;
}

// a world's stops run from level 0 to its hand-off level (where the path moves on), the last world's to its top level
const lastLevelOf = (path: Pick<LearningPath, "worlds">, i: number): number => {
  const w = path.worlds[i]!;
  return i === path.worlds.length - 1 ? w.maxLevel : Math.max(0, Math.min(w.maxLevel, w.handoff ?? w.maxLevel));
};

/** Every stop of a path in trail order (one per level of each world, up to its hand-off level). */
export function pathStops(path: Pick<LearningPath, "worlds">): { world: LearningPath["worlds"][number]; level: number }[] {
  const all: { world: LearningPath["worlds"][number]; level: number }[] = [];
  path.worlds.forEach((world, i) => {
    for (let level = 0; level <= lastLevelOf(path, i); level++) all.push({ world, level });
  });
  return all;
}

function stopIndex(path: Pick<LearningPath, "worlds">, all: ReturnType<typeof pathStops>, current: { index: number; level: number }): number {
  const curWorld = path.worlds[current.index];
  const at = curWorld ? all.findIndex((s) => s.world === curWorld && s.level === Math.max(0, Math.min(current.level, lastLevelOf(path, current.index)))) : -1;
  return at < 0 ? 0 : at;
}

/**
 * Where the child is on a whole journey, for the zoomed-out ocean (D-049): stop `at` (1-based) of `total`. Null when
 * the child has never started this journey (`world` = the path's stored world id, undefined if none).
 */
export function journeyProgress(path: Pick<LearningPath, "worlds">, world: string | undefined, levels: Readonly<Record<string, number>>): { at: number; total: number } | null {
  if (!world) return null;
  const index = path.worlds.findIndex((w) => w.id === world);
  if (index < 0) return null;
  const all = pathStops(path);
  if (!all.length) return null;
  return { at: stopIndex(path, all, { index, level: levels[world] ?? 0 }) + 1, total: all.length };
}

/**
 * The window of stops shown on the island: each stop is one level of one of the path's worlds, in trail order.
 * Starts `behind` stops (at most 2) before the current one, so the child sees what they did (callers pass only as
 * many as were really played: a child placed in the middle of a path sees no ticks for stops they skipped), holds
 * `n` stops, and marks the current stop, the next ones the child can still play today (`todayLeft` rounds,
 * including the current one) and the rest as later.
 */
export function stopWindow(path: Pick<LearningPath, "worlds">, current: { index: number; level: number }, n: number, todayLeft: number, behind = 2): IslandStop[] {
  const all = pathStops(path);
  if (!all.length) return [];
  const at = stopIndex(path, all, current);
  const size = Math.min(n, all.length);
  const start = Math.max(0, Math.min(at - Math.max(0, Math.min(2, behind)), all.length - size));
  return all.slice(start, start + size).map((s, k) => {
    const i = start + k;
    const state = i < at ? "done" : i === at ? "here" : i < at + Math.max(1, todayLeft) ? "today" : "later";
    return { ...s, state, last: i === all.length - 1 };
  });
}

// ------------------------------------------------------------------------------------------- ocean layout (D-049)

/**
 * The zoomed-out ocean: every island at once, scaled to fit the box (w × h px) with no scrolling. Islands sit in the
 * grid of columns × rows that gives the biggest island pictures, home in the most central cell, the next ids (callers
 * pass live islands before fogged ones) in the cells nearest it; a small deterministic nudge per island inside its cell
 * makes an archipelago instead of a table. Each slot: `art` (the island picture, 1.6 aspect), `plaque` (the name plaque
 * BELOW the picture, so it never hides the coast; D-049 review) and `box` (the button: picture + plaque). Everything
 * stays `OCEAN.ring` px inside the box so a focus ring is never clipped. Plaque text is `font` px (never under
 * `OCEAN.minFont`) and wraps onto two lines when the longest name does not fit on one.
 */
export interface OceanSlot { id: string; art: Box; plaque: Box; box: Box; row: number; col: number; cell: Box }
export interface OceanLayout { w: number; h: number; cols: number; rows: number; slots: OceanSlot[]; island: number; plaqueH: number; font: number; lines: 1 | 2; cw: number; ch: number; gap: number }

export const OCEAN = {
  /** Biggest island picture (px wide) on very large screens. */
  maxIsland: 340,
  /** The plaque starts at this share of the picture's height (the coast ends above it: scripts/gen_islands.py). */
  plaqueAt: 0.95,
  /** Room for a focus ring (5 px outline + 4 px offset) round every island. */
  ring: 10,
  /** Plaque text size range (px). */
  minFont: 13,
  maxFont: 18,
  /** Characters in the longest island name ("Monster Island", "Safety Lookout") and the longest word ("Postcard"). */
  longestName: 14,
  longestWord: 8,
} as const;

/** Plaque text size for an island picture `art` px wide. */
export const plaqueFont = (art: number): number => Math.round(Math.max(OCEAN.minFont, Math.min(OCEAN.maxFont, art * 0.1)));
/** Width a line of `chars` characters needs at `font` px in the plaque (bold rounded display face + padding). */
export const plaqueTextWidth = (chars: number, font: number): number => chars * 0.6 * font + 22;
/** Plaque height: padding + border + name lines + the progress row (a bar, dots or "Being built" at ≥ 13 px). */
export const plaqueHeight = (font: number, lines: 1 | 2): number => Math.ceil(10 + lines * font * 1.1 + Math.max(OCEAN.minFont, font * 0.85) * 1.15 + 3);

/** A stable pseudo-random number in [-1, 1] per string (FNV-1a), for the archipelago nudge. */
function jitter(id: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 2001) / 1000 - 1;
}

export function oceanLayout(ids: readonly string[], w: number, h: number, home = "home"): OceanLayout {
  const n = ids.length;
  const empty: OceanLayout = { w, h, cols: 1, rows: 1, slots: [], island: 0, plaqueH: 0, font: OCEAN.minFont, lines: 1, cw: 0, ch: 0, gap: 0 };
  const iw = w - 2 * OCEAN.ring, ih = h - 2 * OCEAN.ring;
  if (!n || iw <= 0 || ih <= 0) return empty;
  type Pick = { cols: number; rows: number; aw: number; cw: number; ch: number; gap: number; pw: number; ph: number; font: number; lines: 1 | 2 };
  let best: Pick | null = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    if (rows * cols - n >= cols) continue; // never a whole empty row
    const cw = iw / cols, ch = ih / rows;
    const gap = Math.max(6, Math.min(18, Math.min(cw, ch) * 0.06));
    const room = cw - gap; // the widest a plaque (or picture) may be
    // the picture size and the plaque depend on each other (font grows with the picture): settle in a few rounds
    let aw = Math.min(room, OCEAN.maxIsland);
    let font = plaqueFont(aw), lines: 1 | 2 = 1, pw = room, ph = 0;
    for (let k = 0; k < 4; k++) {
      font = plaqueFont(aw);
      pw = Math.min(room, Math.max(aw * 1.15, Math.min(room, plaqueTextWidth(OCEAN.longestName, font))));
      lines = plaqueTextWidth(OCEAN.longestName, font) <= pw ? 1 : 2;
      ph = plaqueHeight(font, lines);
      aw = Math.max(0, Math.min(room, OCEAN.maxIsland, (ch - gap - ph) / OCEAN.plaqueAt * ISLAND_ASPECT));
    }
    if (plaqueTextWidth(OCEAN.longestWord, font) > pw) continue; // a word would not fit even on two lines
    const cand: Pick = { cols, rows, aw, cw, ch, gap, pw, ph, font, lines };
    // prefer the bigger picture; on a tie (both capped) prefer the more balanced grid
    if (!best || aw > best.aw + 0.5 || (Math.abs(aw - best.aw) <= 0.5 && Math.abs(cw / ch - ISLAND_ASPECT) < Math.abs(best.cw / best.ch - ISLAND_ASPECT))) best = cand;
  }
  if (!best) return empty;
  const { cols, rows, cw, ch, gap, pw, ph, font, lines, aw } = best;
  const cells: { r: number; c: number; x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
    const off = ((cols - inRow) * cw) / 2; // a short last row is centred
    for (let c = 0; c < inRow; c++) cells.push({ r, c, x: OCEAN.ring + off + cw * (c + 0.5), y: OCEAN.ring + ch * (r + 0.5) });
  }
  // cells, most central first (rows a little cheaper than columns: wide screens keep home in the middle row)
  const order = cells.map((c, i) => ({ c, i, d: Math.hypot((c.x - w / 2) / w, ((c.y - h / 2) / h) * 1.15) })).sort((a, b) => a.d - b.d || a.i - b.i);
  const homeIndex = ids.indexOf(home);
  const queue = homeIndex >= 0 ? [ids[homeIndex]!, ...ids.filter((_, i) => i !== homeIndex)] : [...ids];
  const slots: OceanSlot[] = queue.map((id, k) => {
    const cell = order[k]!.c;
    const artW = aw, artH = artW / ISLAND_ASPECT;
    const boxW = Math.max(artW, pw), boxH = artH * OCEAN.plaqueAt + ph;
    const slackX = Math.max(0, (cw - gap - boxW) / 2);
    const slackY = Math.max(0, (ch - gap - boxH) / 2);
    const cx = cell.x + (id === home ? 0 : slackX * 0.8 * jitter(id, 1));
    const top = cell.y - boxH / 2 + (id === home ? 0 : slackY * 0.8 * jitter(id, 2));
    const art: Box = { x: cx - artW / 2, y: top, w: artW, h: artH };
    const plaque: Box = { x: cx - pw / 2, y: top + artH * OCEAN.plaqueAt, w: pw, h: ph };
    return { id, art, plaque, box: { x: cx - boxW / 2, y: top, w: boxW, h: boxH }, row: cell.r, col: cell.c, cell: { x: cell.x - cw / 2, y: cell.y - ch / 2, w: cw, h: ch } };
  });
  // reading order (Tab, screen readers): row by row, left to right
  slots.sort((a, b) => a.row - b.row || a.art.x - b.art.x);
  return { w, h, cols, rows, slots, island: aw, plaqueH: ph, font, lines, cw, ch, gap };
}

/** Where a boat parks at an island: by its west coast, a little below the middle, never hanging off the picture. Stage px. */
export function dockOf(art: Box): Pt {
  return { x: art.x + art.w * 0.21, y: art.y + art.h * 0.6 };
}

/** The boat's width on the zoomed-out ocean for an island picture `art` px wide. */
export const boatWidth = (art: number): number => Math.round(Math.max(40, Math.min(120, art * 0.42)));

/** Control point of the gentle curve between two docks (bends to the left of the direction of travel). */
function bend(a: Pt, b: Pt): Pt {
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const k = Math.min(120, len * 0.25);
  return { x: mx - (dy / len) * k, y: my + (dx / len) * k };
}

/** A gentle curve between two docks (SVG path) for the boat to follow. */
export function sailPath(a: Pt, b: Pt): string {
  const c = bend(a, b);
  const f = (v: number) => Math.round(v);
  return `M${f(a.x)} ${f(a.y)} Q${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`;
}

/** n + 1 points along that curve at equal time steps, eased in and out (keyframes for a transform-only animation). */
export function sailPoints(a: Pt, b: Pt, n = 24): Pt[] {
  const c = bend(a, b);
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ease(i / n), u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  });
}

/** Trip length: a first visit gets the longer ride; never more than 2.6 s (the landing adds ~0.1 s). */
export function sailMs(distance: number, first: boolean): number {
  return Math.round(first ? Math.max(2200, Math.min(2600, 1500 + distance * 1.4)) : Math.max(1500, Math.min(2200, 1100 + distance)));
}

/** The camera at the end of the zoom: `translate(x, y) scale(k)` (origin top-left) that centres a box (the island and its docked boat). */
export function cameraOn(art: Box, w: number, h: number, maxScale = 4, fill = 0.92): { x: number; y: number; k: number } {
  const k = Math.max(1, Math.min(maxScale, (w * fill) / art.w, (h * fill) / art.h));
  return { x: w / 2 - (art.x + art.w / 2) * k, y: h / 2 - (art.y + art.h / 2) * k, k };
}

/**
 * Arrow-key move on the ocean. Grid-aware so every island is reachable: left/right go to the next island in the same
 * row, up/down to the nearest island (by x) in the row above/below. Slots without rows (or no grid neighbour) fall back
 * to the nearest island whose centre lies in that direction (within ±60°). Null at the edge.
 */
export function nearestInDirection(slots: readonly (Pick<OceanSlot, "id" | "art"> & { row?: number })[], from: string, dir: "left" | "right" | "up" | "down"): string | null {
  const c = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const me = slots.find((s) => s.id === from);
  if (!me) return null;
  const o = c(me.art);
  if (me.row !== undefined) {
    if (dir === "left" || dir === "right") {
      const row = slots.filter((s) => s.row === me.row && s.id !== from).map((s) => ({ id: s.id, dx: c(s.art).x - o.x })).filter((s) => (dir === "left" ? s.dx < 0 : s.dx > 0));
      if (!row.length) return null;
      return row.sort((a, b) => Math.abs(a.dx) - Math.abs(b.dx))[0]!.id;
    }
    const target = me.row + (dir === "up" ? -1 : 1);
    const row = slots.filter((s) => s.row === target);
    if (!row.length) return null;
    return row.map((s) => ({ id: s.id, dx: Math.abs(c(s.art).x - o.x) })).sort((a, b) => a.dx - b.dx)[0]!.id;
  }
  const [ux, uy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir] as [number, number];
  let best: { id: string; score: number } | null = null;
  for (const s of slots) {
    if (s.id === from) continue;
    const p = c(s.art), dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1;
    const along = (dx * ux + dy * uy) / d; // cosine to the arrow's direction
    if (along < 0.5) continue;
    const score = d * (2 - along); // nearer and straighter wins
    if (!best || score < best.score) best = { id: s.id, score };
  }
  return best?.id ?? null;
}

/**
 * Camera keyframes for a trip (one per boat point, same timing): starts at the whole ocean (identity), follows the
 * boat while zooming in, and ends exactly on `cameraOn(art)`, so the boat stays in view and lands at the island.
 */
export function cameraPath(boat: readonly Pt[], art: Box, w: number, h: number, margin = 40, boatHalf = 0, fill = 0.92): { x: number; y: number; k: number }[] {
  const end = cameraOn(art, w, h, 4, fill);
  const goal = { x: art.x + art.w / 2, y: art.y + art.h / 2 };
  const n = Math.max(1, boat.length - 1);
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return boat.map((p, i) => {
    const t = i / n;
    if (i === n) return end;
    const k = 1 + (end.k - 1) * ease(t);
    const e = ease(t);
    // look between the boat and the island, but never so far from the boat that it leaves the view
    // the boat (half-width boatHalf, scaled with the camera) stays fully inside the view, with `margin` to spare
    const rx = Math.max(0, w / 2 - margin - boatHalf * k) / k, ry = Math.max(0, h / 2 - margin - boatHalf * k) / k;
    const f = { x: Math.max(p.x - rx, Math.min(p.x + rx, p.x + (goal.x - p.x) * e)), y: Math.max(p.y - ry, Math.min(p.y + ry, p.y + (goal.y - p.y) * e)) };
    const wgt = smooth(Math.min(1, t / 0.35)); // ease in from the still ocean
    return { x: (w / 2 - f.x * k) * wgt, y: (h / 2 - f.y * k) * wgt, k: 1 + (k - 1) * wgt };
  });
}

/** The smallest box holding all of them. */
export function unionBox(...boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

// ------------------------------------------------------------------------------------------- sea routes (D-052)

/**
 * Fallback for very tight layouts (channels narrower than the water grid): the route runs exactly along the channel
 * boundaries between the cells (column and row boundaries), so it can never cross another island. A short last row is
 * centred, so a route leaving it first runs along its row boundary to a full-row boundary.
 */
function channelRoute(L: OceanLayout, A: OceanSlot, B: OceanSlot): Pt[] {
  const dA = dockOf(A.art), dB = dockOf(B.art);
  const short = (s: OceanSlot) => s.row === L.rows - 1 && L.slots.filter((q) => q.row === s.row).length < L.cols;
  const fullBoundary = (x: number) => OCEAN.ring + Math.round((x - OCEAN.ring) / L.cw) * L.cw;
  const xA = A.cell.x, xB = B.cell.x;
  const facing = (s: OceanSlot, other: OceanSlot) => (other.row > s.row || (other.row === s.row && s.row < L.rows - 1) ? s.cell.y + s.cell.h : s.cell.y);
  const yA = facing(A, B), yB = facing(B, A);
  const pts: Pt[] = [dA, { x: xA, y: dA.y }];
  if (A.row === B.row) pts.push({ x: xA, y: yA }, { x: xB, y: yA });
  else {
    let xv = xA;
    if (short(A)) {
      xv = fullBoundary(xA);
      pts.push({ x: xA, y: yA }, { x: xv, y: yA });
    }
    pts.push({ x: xv, y: yB }, { x: xB, y: yB });
  }
  pts.push({ x: xB, y: dB.y }, dB);
  return roundRoute(pts, L.gap);
}

/**
 * The dashed sea route between two islands (D-052): a shortest path over open water (A* on a small grid) that prefers
 * the middle of the water, so it curves naturally between the islands, then smoothed. It never crosses another
 * island's picture or plaque (each kept `clear` px away) and starts and ends at the two docks. If smoothing would
 * touch an island, the less smoothed path is used. Deterministic.
 */
export function seaRoute(L: OceanLayout, from: string, to: string): Pt[] {
  const A = L.slots.find((s) => s.id === from), B = L.slots.find((s) => s.id === to);
  if (!A || !B) return [];
  const dA = dockOf(A.art), dB = dockOf(B.art);
  if (A.id === B.id) return [dA, dB];
  const clear = 2;
  const cs = Math.max(5, Math.min(10, L.gap * 0.9)); // grid step (px): finer than the narrowest channel
  const nx = Math.ceil(L.w / cs) + 1, ny = Math.ceil(L.h / cs) + 1;
  // obstacles: every other island's box (picture + plaque); the two islands' plaques (their pictures hold the docks)
  const obstacles: Box[] = [];
  for (const s of L.slots) {
    if (s.id === A.id || s.id === B.id) obstacles.push(s.plaque);
    else obstacles.push(s.box);
  }
  const hits = (x: number, y: number, pad: number) => obstacles.some((o) => x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad);
  const blocked = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (hits(i * cs, j * cs, clear)) blocked[j * nx + i] = 1;
  // distance (in cells) to the nearest obstacle or edge: steps near an island cost more, so routes keep to open water
  const dist = new Float32Array(nx * ny).fill(1e9);
  const queue: number[] = [];
  for (let k = 0; k < nx * ny; k++) {
    const i = k % nx, j = (k / nx) | 0;
    if (blocked[k] || i === 0 || j === 0 || i === nx - 1 || j === ny - 1) { dist[k] = 0; queue.push(k); }
  }
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q]!, i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const kk = jj * nx + ii;
      if (dist[kk]! > dist[k]! + 1) { dist[kk] = dist[k]! + 1; queue.push(kk); }
    }
  }
  const node = (p: Pt) => Math.min(ny - 1, Math.max(0, Math.round(p.y / cs))) * nx + Math.min(nx - 1, Math.max(0, Math.round(p.x / cs)));
  const start = node(dA), goal = node(dB);
  blocked[start] = 0;
  blocked[goal] = 0;
  const gx = goal % nx, gy = (goal / nx) | 0;
  const g = new Float64Array(nx * ny).fill(Infinity), came = new Int32Array(nx * ny).fill(-1);
  const open: { k: number; f: number }[] = [{ k: start, f: 0 }];
  g[start] = 0;
  const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;
  while (open.length) {
    let bi = 0;
    for (let t = 1; t < open.length; t++) if (open[t]!.f < open[bi]!.f) bi = t;
    const { k } = open[bi]!;
    open[bi] = open[open.length - 1]!;
    open.pop();
    if (k === goal) break;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj, len] of steps) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const kk = jj * nx + ii;
      if (blocked[kk] && kk !== goal) continue;
      if (di && dj && (blocked[j * nx + ii] || blocked[jj * nx + i])) continue; // no squeezing past a corner
      const cost = g[k]! + len * (1 + 2.5 / (1 + dist[kk]!));
      if (cost < g[kk]!) {
        g[kk] = cost;
        came[kk] = k;
        open.push({ k: kk, f: cost + Math.hypot(ii - gx, jj - gy) });
      }
    }
  }
  if ((came[goal] ?? -1) < 0) return channelRoute(L, A, B); // channels narrower than the grid: follow them exactly
  const cells: Pt[] = [];
  for (let k = goal; k !== start; k = came[k]!) cells.push({ x: (k % nx) * cs, y: ((k / nx) | 0) * cs });
  cells.reverse();
  const raw: Pt[] = [dA, ...cells.slice(1, -1), dB];
  // smooth (Chaikin, endpoints kept) as far as the route stays clear of the islands
  const okPath = (pts: Pt[]) => pts.every((p, i) => i === 0 || i === pts.length - 1 || !obstacles.some((o) => p.x > o.x - 0.5 && p.x < o.x + o.w + 0.5 && p.y > o.y - 0.5 && p.y < o.y + o.h + 0.5));
  let best = raw;
  let cur = raw;
  for (let it = 0; it < 4; it++) {
    const nxt: Pt[] = [cur[0]!];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i]!, b = cur[i + 1]!;
      nxt.push({ x: 0.75 * a.x + 0.25 * b.x, y: 0.75 * a.y + 0.25 * b.y }, { x: 0.25 * a.x + 0.75 * b.x, y: 0.25 * a.y + 0.75 * b.y });
    }
    nxt.push(cur[cur.length - 1]!);
    if (!okPath(nxt)) break;
    best = cur = nxt;
  }
  return best;
}

/**
 * A polyline with rounded corners (radius ≤ r, never more than half a leg), as dense points. A rounded corner cuts the
 * inside of the bend by ~0.3 r: callers pass the channel's width (`OceanLayout.gap`) so a route stays in its channel.
 */
export function roundRoute(pts: readonly Pt[], r = 22, steps = 8): Pt[] {
  if (pts.length < 3) return [...pts];
  const out: Pt[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1]!, b = pts[i]!, c = pts[i + 1]!;
    const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const k = Math.min(r, l1 / 2, l2 / 2);
    const p = { x: b.x + ((a.x - b.x) * k) / (l1 || 1), y: b.y + ((a.y - b.y) * k) / (l1 || 1) };
    const q = { x: b.x + ((c.x - b.x) * k) / (l2 || 1), y: b.y + ((c.y - b.y) * k) / (l2 || 1) };
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, u = 1 - t;
      out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, y: u * u * p.y + 2 * u * t * b.y + t * t * q.y });
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

export const routeLength = (pts: readonly Pt[]): number => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y), 0);

/** SVG path for a (rounded) route. */
export const routeD = (pts: readonly Pt[]): string => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

/** n + 1 points along a route at equal time steps, eased in and out by distance travelled (the boat's keyframes). */
export function alongRoute(pts: readonly Pt[], n = 32): Pt[] {
  const total = routeLength(pts);
  if (pts.length < 2 || total === 0) return Array.from({ length: n + 1 }, () => pts[0] ?? { x: 0, y: 0 });
  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y));
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = ease(i / n) * total;
    let j = 1;
    while (j < cum.length - 1 && cum[j]! < d) j++;
    const seg = cum[j]! - cum[j - 1]! || 1, t = (d - cum[j - 1]!) / seg;
    const a = pts[j - 1]!, b = pts[j]!;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

// ------------------------------------------------------------------------------------------- sea life (D-052)

export type DecorKind = "compass" | "whale" | "fish" | "turtle" | "cloud";
export interface Decor { kind: DecorKind; x: number; y: number; size: number }

/**
 * Friendly sea life and a compass rose in open water: never over an island, its plaque or its focus ring, never on a
 * sea route. Biggest pieces first; a piece that finds no free water is simply left out (small phones get fewer).
 * Clouds drift at the edges. Deterministic.
 */
export function seaDecor(L: OceanLayout, routes: readonly (readonly Pt[])[]): Decor[] {
  const wants: { kind: DecorKind; size: number }[] = [
    { kind: "compass", size: Math.min(84, Math.max(44, L.island * 0.42)) },
    { kind: "whale", size: Math.min(96, Math.max(48, L.island * 0.46)) },
    { kind: "turtle", size: Math.min(56, Math.max(30, L.island * 0.26)) },
    { kind: "fish", size: Math.min(56, Math.max(30, L.island * 0.26)) },
    { kind: "fish", size: Math.min(48, Math.max(26, L.island * 0.22)) },
    { kind: "cloud", size: Math.min(90, Math.max(44, L.island * 0.4)) },
    { kind: "cloud", size: Math.min(80, Math.max(40, L.island * 0.36)) },
  ];
  const pad = OCEAN.ring;
  const busy = L.slots.map((s) => ({ x: s.box.x - pad, y: s.box.y - pad, w: s.box.w + 2 * pad, h: s.box.h + 2 * pad }));
  const routePts = routes.flatMap((r) => r);
  const out: Decor[] = [];
  const free = (b: Box) =>
    b.x >= 0 && b.y >= 0 && b.x + b.w <= L.w && b.y + b.h <= L.h &&
    !busy.some((q) => b.x < q.x + q.w && q.x < b.x + b.w && b.y < q.y + q.h && q.y < b.y + b.h) &&
    !out.some((d) => b.x < d.x + d.size / 2 + 6 && d.x - d.size / 2 - 6 < b.x + b.w && b.y < d.y + d.size / 2 + 6 && d.y - d.size / 2 - 6 < b.y + b.h) &&
    !routePts.some((p) => p.x > b.x - 6 && p.x < b.x + b.w + 6 && p.y > b.y - 6 && p.y < b.y + b.h + 6);
  for (const want of wants) {
    const step = Math.max(8, want.size / 3);
    let best: { x: number; y: number; score: number } | null = null;
    for (let y = want.size / 2; y <= L.h - want.size / 2; y += step) {
      for (let x = want.size / 2; x <= L.w - want.size / 2; x += step) {
        const b = { x: x - want.size / 2, y: y - want.size / 2, w: want.size, h: want.size };
        if (!free(b)) continue;
        // spread out: far from the pieces already placed, a little towards the corners
        const spread = out.length ? Math.min(...out.map((d) => Math.hypot(d.x - x, d.y - y))) : 0;
        const corner = Math.hypot(x - L.w / 2, y - L.h / 2) * 0.3;
        const score = spread + corner + (want.kind === "compass" ? -y * 0.2 : 0);
        if (!best || score > best.score) best = { x, y, score };
      }
    }
    if (best) out.push({ kind: want.kind, x: best.x, y: best.y, size: want.size });
  }
  return out;
}
