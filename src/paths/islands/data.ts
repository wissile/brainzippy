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

type Band = { line: number[][]; pins?: Record<string, string> };
/** A phone trail: the window (x0, x1, y0, y1 picture fractions) it fits in on a stage `stage` px wide. */
type PhoneBand = Band & { spots: (number[] | null)[]; win: number[]; stage: number };
type IslandData = Band & { spots: number[][]; tall?: PhoneBand; short?: PhoneBand };
const DATA = islandsJson as Record<string, IslandData>;
const dataOf = (artId: string): IslandData => DATA[artId] ?? DATA.generic!;

export const artIdOf = (pathId: string): string => ART_OF[pathId] ?? "generic";

/** Stops shown on an island for an age band: young children see a short trail, older ones a longer one. */
export function stopsForAge(band: readonly [number, number]): number {
  const age = band[0];
  return age <= 5 ? 5 : age <= 8 ? 7 : 8;
}

/** Which trail a journey island shows (scripts/gen_islands.py, D-053): the wide serpentine; on a portrait phone the
 * tall one (rows inside the part of the stage the phone shows); on a short landscape phone one waving row. Each has
 * its own picture (props fitted to that trail). A short journey (2–4 stops) uses the wide trail everywhere. */
export type TrailKind = "wide" | "tall" | "short";
export const PHONE_TRAIL = {
  /** A portrait phone: narrower than this (px) and taller than wide. */
  portraitMaxW: 600,
  /** A short screen: the island's box is lower than this (px) and wider than high. */
  shortMaxH: 320,
} as const;
/** The trail for an island box `w` × `h` px and `n` stops (the wide one where the island has no phone trail). */
export function trailKindFor(artId: string, w: number, h: number, n = 7): TrailKind {
  const d = dataOf(artId);
  if (n < 5) return "wide";
  if (w > 0 && w < PHONE_TRAIL.portraitMaxW && h > w && d.tall) return "tall";
  if (h > 0 && h < PHONE_TRAIL.shortMaxH && w > h && d.short) return "short";
  return "wide";
}
/** A phone trail's window (x0, x1, y0, y1 picture fractions) and the stage width it was checked at; null for "wide". */
export function phoneWindow(artId: string, kind: TrailKind): { win: [number, number, number, number]; stage: number } | null {
  const b = kind === "wide" ? undefined : dataOf(artId)[kind];
  return b ? { win: [b.win[0]!, b.win[1]!, b.win[2]!, b.win[3]!], stage: b.stage } : null;
}
function bandOf(artId: string, n: number, kind: TrailKind): Band {
  const d = dataOf(artId);
  return (n >= 5 && kind !== "wide" && d[kind]) || d;
}

/** The whole trail (the dashed curve the stops sit on), picture fractions. */
export const trailLine = (artId: string, n: number, kind: TrailKind = "wide"): Pt[] => bandOf(artId, n, kind).line.map(([x, y]) => ({ x: x!, y: y! }));

/** n points spread evenly (by length) along the island's checked trail: the first and last stops are its ends. */
export function trailPoints(artId: string, n: number, kind: TrailKind = "wide"): Pt[] {
  const line = trailLine(artId, n, kind);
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

/** Where each of n stops shows its PLAY pin (U above, D below, R/L beside; checked by scripts/gen_islands.py). */
export const pinsOf = (artId: string, n: number, kind: TrailKind = "wide"): string => bandOf(artId, n, kind).pins?.[String(n)] ?? "U".repeat(n);

/** Where the host (0) and a friend (1) stand: bottom-centre of the figure, island coordinates (clear of that trail);
 * null where a phone trail leaves no room for that person. */
export const spotsOf = (artId: string, kind: TrailKind = "wide"): (Pt | null)[] => {
  const d = dataOf(artId);
  const src: (number[] | null)[] = (kind !== "wide" && d[kind]?.spots) || d.spots;
  return src.map((q) => (q ? { x: q[0]!, y: q[1]! } : null));
};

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
  maxIsland: 360,
  /** The name pill starts at this share of the picture's height: on the cliff, just under the coast (D-053). */
  plaqueAt: 0.86,
  /** Room for a focus ring (5 px outline + 4 px offset) round every island. */
  ring: 10,
  /** Plaque text size range (px). */
  minFont: 13,
  maxFont: 17,
  /** Characters in the longest island name ("Monster Island", "Safety Lookout") and the longest word ("Postcard"). */
  longestName: 14,
  longestWord: 8,
  /** Islands still being built are drawn this much smaller than the live journeys and Monster Island. */
  smallScale: 0.78,
  /** The shortest island button (picture + pill), px: a 3–5 tap target (D-053 QA). */
  minTarget: 66,
} as const;

/** Where the pill starts (share of the picture height): small islands tuck it closer under the coast. */
export const plaqueAtFor = (art: number): number => (art < 200 ? 0.8 : OCEAN.plaqueAt);
/** Plaque text size for an island picture `art` px wide. */
export const plaqueFont = (art: number): number => Math.round(Math.max(OCEAN.minFont, Math.min(OCEAN.maxFont, art * 0.085)));
/** The pill's border + side padding (islands.css .ocean-plaque: 3 px border, 7 px padding each side). */
const PLAQUE_PAD = 20;
/** Width a line of `chars` characters needs at `font` px in the plaque when the name is not known (a safe estimate). */
export const plaqueTextWidth = (chars: number, font: number): number => chars * 0.56 * font + PLAQUE_PAD;
// advance widths of Baloo 2 ExtraBold (the plaque face, self-hosted) in hundredths of an em: a-z, A-Z, space ' - &
const GLYPHS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ '-&";
const ADV = [54, 59, 49, 59, 55, 43, 56, 58, 28, 29, 56, 28, 85, 58, 59, 58, 59, 41, 49, 40, 58, 55, 79, 52, 55, 48, 63, 62, 57, 67, 55, 53, 66, 67, 30, 41, 62, 51, 80, 68, 70, 58, 70, 61, 55, 56, 66, 63, 86, 60, 57, 56, 20, 22, 35, 67];
/** Width of a known name on one line at `font` px, padding included (+4% for rendering differences). */
export const nameWidth = (name: string, font: number): number =>
  [...name].reduce((w, ch) => w + (ADV[GLYPHS.indexOf(ch)] ?? 62), 0) / 100 * font * 1.04 + PLAQUE_PAD;
/** A compact name pill: border + padding + the name lines; the thin progress bar sits in the bottom padding. */
export const plaqueHeight = (font: number, lines: 1 | 2): number => Math.ceil(lines * font * 1.12 + 6 + 6 + 4);

/** A stable pseudo-random number in [-1, 1] per string (FNV-1a), for the archipelago nudge. */
function jitter(id: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 2001) / 1000 - 1;
}

/**
 * The zoomed-out ocean (D-049, D-053): every island at once, no scrolling, laid out as an archipelago rather than a
 * table. Rows alternate between big islands (Monster Island and the live journeys) and smaller ones (journeys still
 * being built), staggered, with Monster Island in the middle row. The search picks the row sizes that give the biggest
 * pictures. Each slot: `art` (the picture, 1.6 aspect), `plaque` (a compact name pill on the coast) and `box` (the
 * button: picture + pill); everything stays `OCEAN.ring` px inside the box so a focus ring is never clipped.
 */
export interface OceanSlot { id: string; art: Box; plaque: Box; box: Box; row: number; col: number; cell: Box; small: boolean; lines: 1 | 2 }
export interface OceanLayout { w: number; h: number; cols: number; rows: number; slots: OceanSlot[]; island: number; plaqueH: number; font: number; lines: 1 | 2; cw: number; ch: number; gap: number }

export function oceanLayout(ids: readonly string[], w: number, h: number, home = "home", smallIds: readonly string[] = [], names: Readonly<Record<string, string>> = {}): OceanLayout {
  const L = oceanLayoutOf(ids, w, h, home, smallIds, names, false);
  const shortest = (o: OceanLayout) => (o.slots.length ? Math.min(...o.slots.map((s) => Math.min(s.box.w, s.box.h))) : 0);
  if (!smallIds.length || shortest(L) >= OCEAN.minTarget - 0.01) return L;
  // short landscape phones: separate rows for the smaller islands cost a row's height, so every island shares the
  // rows at one size instead (islands still being built keep their fog and pill, just not the smaller picture)
  const U = oceanLayoutOf(ids, w, h, home, smallIds, names, true);
  return shortest(U) > shortest(L) + 0.5 ? U : L;
}

function oceanLayoutOf(ids: readonly string[], w: number, h: number, home: string, smallIds: readonly string[], names: Readonly<Record<string, string>>, uniform: boolean): OceanLayout {
  const empty: OceanLayout = { w, h, cols: 1, rows: 1, slots: [], island: 0, plaqueH: 0, font: OCEAN.minFont, lines: 1, cw: 0, ch: 0, gap: 0 };
  const iw = w - 2 * OCEAN.ring, ih = h - 2 * OCEAN.ring;
  if (!ids.length || iw <= 0 || ih <= 0) return empty;
  const fog = ids.filter((i) => smallIds.includes(i) && i !== home);
  const small = uniform ? [] : fog;
  const bigLive = ids.filter((i) => !small.includes(i) && i !== home);
  const hasHome = ids.includes(home);
  const nb = bigLive.length + (hasHome ? 1 : 0), ns = small.length;
  const gap = Math.max(8, Math.min(18, Math.min(iw, ih) * 0.025));
  type Fit = { aw: number; kb: number; ks: number; rowsB: number; rowsS: number; font: number; lines: 1 | 2; phB: number; phS: number; pwB: number; pwS: number; minH: number };
  // what each plaque needs: its own name on one line (known names are measured), or its longest word on each of two
  // a live journey's pill also holds the "your journey" flag (reserved on all of them: the layout never jumps when the
  // child switches journeys)
  const flag = (id: string, font: number) => (id !== home && !fog.includes(id) ? Math.max(13, font * 1.05) + 4 : 0);
  // (the unmeasured estimate is generous enough to hold it)
  const oneLine = (id: string, font: number) => (names[id] ? nameWidth(names[id]!, font) + flag(id, font) : plaqueTextWidth(OCEAN.longestName, font));
  const oneWord = (id: string, font: number) => (names[id] ? Math.max(...names[id]!.split(" ").map((wd) => nameWidth(wd, font))) : plaqueTextWidth(OCEAN.longestWord, font));
  const bigIds = ids.filter((i) => !small.includes(i));
  // one row type: k boxes of a picture `a` px wide side by side, plaques sharing the font
  const rowFit = (a: number, k: number, font: number, group: readonly string[]) => {
    const room = (iw - (k - 1) * gap) / k;
    const need1 = Math.max(0, ...group.map((i) => oneLine(i, font))), needW = Math.max(0, ...group.map((i) => oneWord(i, font)));
    const pw = Math.min(room, Math.max(a, need1));
    const lines: 1 | 2 = need1 <= pw + 0.01 ? 1 : 2;
    return { room, pw, boxW: Math.max(a, pw), lines, ok: needW <= pw + 0.01 };
  };
  // an island still being built is drawn smaller, but its button (picture + pill) never drops under OCEAN.minTarget
  // tall: on short landscape phones the smaller picture grows back towards the live size instead
  const smallArt = (aw: number): number => {
    let as = aw * OCEAN.smallScale;
    for (let i = 0; i < 3; i++) {
      const ph = plaqueHeight(plaqueFont(as), 1);
      const need = ((OCEAN.minTarget - ph) / plaqueAtFor(as)) * ISLAND_ASPECT;
      as = Math.min(aw, Math.max(as, need));
    }
    return as;
  };
  const fits = (aw: number, kb: number, ks: number): Fit | null => {
    const as = smallArt(aw);
    const font = plaqueFont(ns ? as : aw);
    const B = rowFit(aw, kb, font, bigIds), S = rowFit(as, Math.max(1, ks), font, small);
    if (B.boxW > B.room + 0.01 || !B.ok || (ns && (S.boxW > S.room + 0.01 || !S.ok))) return null;
    const phB = plaqueHeight(font, B.lines), phS = plaqueHeight(font, ns ? S.lines : B.lines);
    const rowsB = Math.ceil(nb / kb), rowsS = ns ? Math.ceil(ns / ks) : 0;
    const hB = (aw / ISLAND_ASPECT) * plaqueAtFor(aw) + phB, hS = (as / ISLAND_ASPECT) * plaqueAtFor(as) + phS;
    if (rowsB * hB + rowsS * hS + (rowsB + rowsS - 1) * gap > ih) return null;
    const lines: 1 | 2 = B.lines === 2 || (ns > 0 && S.lines === 2) ? 2 : 1;
    return { aw, kb, ks, rowsB, rowsS, font, lines, phB, phS, pwB: B.pw, pwS: S.pw, minH: ns ? Math.min(hB, hS) : hB };
  };
  let best: Fit | null = null;
  for (let kb = 1; kb <= Math.max(1, nb); kb++) {
    for (let ks = 1; ks <= Math.max(1, ns); ks++) {
      let lo = 16, hi: number = OCEAN.maxIsland, ok: Fit | null = null;
      for (let it = 0; it < 24; it++) {
        const mid = (lo + hi) / 2, f = fits(mid, kb, ks);
        if (f) { ok = f; lo = mid; } else hi = mid;
      }
      // the biggest pictures win, but a layout whose shortest button stays a full tap target (OCEAN.minTarget) beats
      // one with bigger pictures in a row too short to tap comfortably (short landscape phones)
      if (!ok) continue;
      const tall = (f: Fit) => f.minH >= OCEAN.minTarget - 0.01;
      if (!best || (tall(ok) && !tall(best)) || (tall(ok) === tall(best) && (tall(ok) ? ok.aw > best.aw + 0.5 : ok.minH > best.minH + 0.5))) best = ok;
    }
  }
  if (!best) return empty;
  const { aw, kb, ks, rowsB, rowsS, font, lines, phB, phS, pwB, pwS } = best;
  const as = smallArt(aw);
  // rows: the big rows in the middle (Monster Island and the live journeys at the heart of the archipelago), the
  // smaller islands still being built round them
  const R_ = rowsB + rowsS, mid = (R_ - 1) / 2;
  const central = Array.from({ length: R_ }, (_, i) => i).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid) || p - q);
  const kinds: ("B" | "S")[] = Array.from({ length: R_ }, () => "S");
  for (const i of central.slice(0, rowsB)) kinds[i] = "B";
  // Monster Island: the big row nearest the middle, in the middle of it
  const bigRows = kinds.map((k, i) => (k === "B" ? i : -1)).filter((i) => i >= 0);
  const homeRow = bigRows.reduce((p, i) => (Math.abs(i - (kinds.length - 1) / 2) < Math.abs(p - (kinds.length - 1) / 2) ? i : p), bigRows[0] ?? 0);
  const rowsItems: string[][] = kinds.map(() => []);
  const bigQueue = [...bigLive], smallQueue = [...small];
  kinds.forEach((k, r) => {
    const cap = k === "B" ? kb : ks;
    const q = k === "B" ? bigQueue : smallQueue;
    const remainingRows = kinds.slice(r).filter((x) => x === k).length;
    const want = Math.min(cap, Math.ceil((q.length + (k === "B" && hasHome && r <= homeRow ? 1 : 0)) / remainingRows));
    const take = k === "B" && hasHome && r === homeRow ? Math.max(0, want - 1) : want;
    rowsItems[r] = q.splice(0, take);
    if (k === "B" && hasHome && r === homeRow) rowsItems[r]!.splice(Math.floor(rowsItems[r]!.length / 2), 0, home);
  });
  const rowH = kinds.map((k) => ((k === "B" ? aw : as) / ISLAND_ASPECT) * plaqueAtFor(k === "B" ? aw : as) + (k === "B" ? phB : phS));
  const slackY = Math.max(0, ih - rowH.reduce((p, x) => p + x, 0) - (kinds.length - 1) * gap);
  const padY = slackY / (kinds.length + 1);
  const slots: OceanSlot[] = [];
  let y = OCEAN.ring + padY;
  kinds.forEach((k, r) => {
    const items = rowsItems[r]!;
    const a = k === "B" ? aw : as, pw = k === "B" ? pwB : pwS;
    const boxW = Math.max(a, pw), boxH = rowH[r]!;
    const slackX = Math.max(0, iw - items.length * boxW - (items.length - 1) * gap);
    const sp = slackX / (items.length + 1);
    const stagger = (r % 2 ? 1 : -1) * sp * (k === "B" ? 0.6 : 0.35); // neighbouring rows shift opposite ways (live rows more)
    items.forEach((id, c) => {
      const cx0 = OCEAN.ring + sp * (c + 1) + gap * c + boxW * (c + 0.5) + stagger;
      const cx = cx0 + (id === home ? 0 : sp * 0.3 * jitter(id, 1));
      const top = y + (id === home ? padY * 0.2 : padY * 0.6 * jitter(id, 2));
      const art: Box = { x: cx - a / 2, y: top, w: a, h: a / ISLAND_ASPECT };
      // each pill as small as its own name allows (one line where it fits)
      const own: 1 | 2 = oneLine(id, font) <= pw + 0.01 ? 1 : 2;
      const plaque: Box = { x: cx - pw / 2, y: top + art.h * plaqueAtFor(a), w: pw, h: plaqueHeight(font, own) };
      const box: Box = { x: cx - boxW / 2, y: top, w: boxW, h: boxH };
      // the cell: the box widened to half the space to its neighbours (used by the tight-layout route fallback)
      const cell: Box = { x: box.x - (sp + gap) / 2, y: y - gap / 2, w: boxW + sp + gap, h: boxH + gap };
      slots.push({ id, art, plaque, box, row: r, col: c, cell, small: k === "S" || fog.includes(id), lines: own });
    });
    y += boxH + gap + padY;
  });
  // keep everything inside (the stagger and nudge never push a box over the ring margin)
  for (const sl of slots) {
    const dx = Math.max(0, OCEAN.ring - sl.box.x) - Math.max(0, sl.box.x + sl.box.w - (w - OCEAN.ring));
    const dy = Math.max(0, OCEAN.ring - sl.box.y) - Math.max(0, sl.box.y + sl.box.h - (h - OCEAN.ring));
    for (const bx of [sl.art, sl.plaque, sl.box, sl.cell]) { bx.x += dx; bx.y += dy; }
  }
  slots.sort((p, q) => p.row - q.row || p.art.x - q.art.x);
  return { w, h, cols: Math.max(kb, ks), rows: kinds.length, slots, island: aw, plaqueH: Math.max(phB, phS), font, lines, cw: iw / Math.max(kb, ks), ch: ih / kinds.length, gap };
}

/**
 * Where a boat parks at an island: by its west coast, a little below the middle, never hanging off the picture (a boat
 * `half` px half-wide stays inside it, also at the smaller islands still being built). Stage px.
 */
export function dockOf(art: Box, half = art.w * 0.18): Pt {
  // by the west shore (the coast runs at ~12 % of the picture), as low as the pill below allows
  return { x: art.x + Math.max(art.w * 0.15, half), y: art.y + art.h * 0.62 };
}

/** The boat's width on the zoomed-out ocean for an island picture `art` px wide. */
export const boatWidth = (art: number): number => Math.round(Math.max(40, Math.min(120, art * 0.36)));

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
 * to the nearest island whose centre lies in that direction (within ±60°). Null at the edge. `last` (the previous
 * move) makes the opposite arrow go straight back where it came from: staggered rows would otherwise send ↓ then ↑ to a
 * different island (Postcard Port ↓ Number Hill ↑ Wild Shore on a tablet).
 */
export type ArrowDir = "left" | "right" | "up" | "down";
const OPPOSITE: Record<ArrowDir, ArrowDir> = { left: "right", right: "left", up: "down", down: "up" };
export function nearestInDirection(slots: readonly (Pick<OceanSlot, "id" | "art"> & { row?: number })[], from: string, dir: ArrowDir, last?: { from: string; to: string; dir: ArrowDir } | null): string | null {
  const c = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const me = slots.find((s) => s.id === from);
  if (!me) return null;
  if (last && last.to === from && OPPOSITE[last.dir] === dir && slots.some((s) => s.id === last.from)) return last.from;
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

// ------------------------------------------------------------------------------------------- sea routes (D-053)

/**
 * Fallback for very tight layouts (channels narrower than the water grid): the route runs exactly along the channel
 * boundaries between the cells (column and row boundaries), so it can never cross another island. A short last row is
 * centred, so a route leaving it first runs along its row boundary to a full-row boundary.
 */
function channelRoute(L: OceanLayout, A: OceanSlot, B: OceanSlot): Pt[] {
  const half = boatWidth(L.island) / 2;
  const dA = dockOf(A.art, half), dB = dockOf(B.art, half);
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

/** The water grid of a layout (obstacles = every island's picture and plaque) and each cell's distance to the nearest
 * obstacle or edge, built once per layout and shared by all its routes. */
const GRIDS = new WeakMap<OceanLayout, { cs: number; nx: number; ny: number; blocked: Uint8Array; dist: Float32Array }>();
function waterGrid(L: OceanLayout) {
  const hit = GRIDS.get(L);
  if (hit) return hit;
  const clear = 2;
  // a fine grid (two nodes across the narrowest channel), but never more than ~24k nodes
  const cs = Math.max(3, Math.min(12, L.gap * 0.45), Math.sqrt((L.w * L.h) / 24000));
  const nx = Math.ceil(L.w / cs) + 1, ny = Math.ceil(L.h / cs) + 1;
  const blocked = new Uint8Array(nx * ny);
  for (const o of L.slots) {
    const i0 = Math.max(0, Math.floor((o.box.x - clear) / cs)), i1 = Math.min(nx - 1, Math.ceil((o.box.x + o.box.w + clear) / cs));
    const j0 = Math.max(0, Math.floor((o.box.y - clear) / cs)), j1 = Math.min(ny - 1, Math.ceil((o.box.y + o.box.h + clear) / cs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * cs, y = j * cs;
      if (x > o.box.x - clear && x < o.box.x + o.box.w + clear && y > o.box.y - clear && y < o.box.y + o.box.h + clear) blocked[j * nx + i] = 1;
    }
  }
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
  const g = { cs, nx, ny, blocked, dist };
  GRIDS.set(L, g);
  return g;
}

/**
 * The dashed sea route between two islands (D-053): a shortest path over open water (A* on a small grid) that prefers
 * the middle of the water, so it curves naturally between the islands, then smoothed. It never crosses another
 * island's picture or plaque (each kept `clear` px away) and starts and ends at the two docks. If smoothing would
 * touch an island, the less smoothed path is used. Deterministic.
 */
export function seaRoute(L: OceanLayout, from: string, to: string): Pt[] {
  const A = L.slots.find((s) => s.id === from), B = L.slots.find((s) => s.id === to);
  if (!A || !B) return [];
  const half = boatWidth(L.island) / 2;
  const dA = dockOf(A.art, half), dB = dockOf(B.art, half);
  if (A.id === B.id) return [dA, dB];
  const G = waterGrid(L);
  const { cs, nx, ny, dist } = G;
  const inBox = (x: number, y: number, o: Box) => x > o.x - 2 && x < o.x + o.w + 2 && y > o.y - 2 && y < o.y + o.h + 2;
  // the shared grid blocks every island; this trip may also cross its own two pictures (to reach the docks)
  const blocked = G.blocked.slice();
  for (const s of [A, B]) {
    const i0 = Math.max(0, Math.floor((s.art.x - 2) / cs)), i1 = Math.min(nx - 1, Math.ceil((s.art.x + s.art.w + 2) / cs));
    const j0 = Math.max(0, Math.floor((s.art.y - 2) / cs)), j1 = Math.min(ny - 1, Math.ceil((s.art.y + s.art.h + 2) / cs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * cs, y = j * cs;
      if (inBox(x, y, s.art) && !L.slots.some((o) => inBox(x, y, o.plaque) || (o.id !== A.id && o.id !== B.id && inBox(x, y, o.box)))) blocked[j * nx + i] = 0;
    }
  }
  const obstacles: Box[] = L.slots.map((o) => (o.id === A.id || o.id === B.id ? o.plaque : o.box));
  const node = (p: Pt) => Math.min(ny - 1, Math.max(0, Math.round(p.y / cs))) * nx + Math.min(nx - 1, Math.max(0, Math.round(p.x / cs)));
  const start = node(dA), goal = node(dB);
  blocked[start] = 0;
  blocked[goal] = 0;
  const gx = goal % nx, gy = (goal / nx) | 0;
  const g = new Float64Array(nx * ny).fill(Infinity), came = new Int32Array(nx * ny).fill(-1);
  const done = new Uint8Array(nx * ny);
  // binary min-heap of [f, k] (stale entries are skipped when popped)
  const hf: number[] = [], hk: number[] = [];
  const push = (f: number, k: number) => {
    let i = hf.length;
    hf.push(f);
    hk.push(k);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hf[p]! <= hf[i]!) break;
      [hf[p], hf[i]] = [hf[i]!, hf[p]!];
      [hk[p], hk[i]] = [hk[i]!, hk[p]!];
      i = p;
    }
  };
  const pop = (): number => {
    const top = hk[0]!;
    const lf = hf.pop()!, lk = hk.pop()!;
    if (hf.length) {
      hf[0] = lf;
      hk[0] = lk;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < hf.length && hf[l]! < hf[m]!) m = l;
        if (r < hf.length && hf[r]! < hf[m]!) m = r;
        if (m === i) break;
        [hf[m], hf[i]] = [hf[i]!, hf[m]!];
        [hk[m], hk[i]] = [hk[i]!, hk[m]!];
        i = m;
      }
    }
    return top;
  };
  push(0, start);
  g[start] = 0;
  const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;
  while (hf.length) {
    const k = pop();
    if (done[k]) continue;
    done[k] = 1;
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
        push(cost + Math.hypot(ii - gx, jj - gy), kk);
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
  // pull the grid staircase taut (straight runs between the corners it needs), then round those corners: sea lanes
  // that curve instead of turning at right angles
  const hits = (p: Pt) => obstacles.some((o) => p.x > o.x - 1.5 && p.x < o.x + o.w + 1.5 && p.y > o.y - 1.5 && p.y < o.y + o.h + 1.5);
  const segFree = (a: Pt, b: Pt) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(2, cs / 2)));
    for (let i = 1; i < n; i++) if (hits({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
    return true;
  };
  const taut: Pt[] = [raw[0]!];
  for (let i = 0; i < raw.length - 1; ) {
    let j = raw.length - 1;
    while (j > i + 1 && !segFree(raw[i]!, raw[j]!)) j--;
    taut.push(raw[j]!);
    i = j;
  }
  let best: Pt[] = taut.length >= 2 ? taut : raw;
  let cur = best;
  for (let it = 0; it < 6; it++) {
    const nxt: Pt[] = [cur[0]!];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i]!, b = cur[i + 1]!;
      nxt.push({ x: 0.75 * a.x + 0.25 * b.x, y: 0.75 * a.y + 0.25 * b.y }, { x: 0.25 * a.x + 0.75 * b.x, y: 0.25 * a.y + 0.75 * b.y });
    }
    nxt.push(cur[cur.length - 1]!);
    if (!okPath(nxt) || !nxt.every((p, i) => i === 0 || segFree(nxt[i - 1]!, p))) break;
    best = cur = nxt;
  }
  // drop the points a reader could not see (within 0.5 px of the curve): a grid route smoothed four times has thousands
  return simplifyRoute(best, 0.5);
}

/** Douglas-Peucker on an open polyline (endpoints kept). */
export function simplifyRoute(pts: readonly Pt[], tol: number): Pt[] {
  if (pts.length < 3) return [...pts];
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const p = pts[a]!, q = pts[b]!;
    const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy;
    let far = -1, at = -1;
    for (let i = a + 1; i < b; i++) {
      const r = pts[i]!;
      const t = l2 ? Math.max(0, Math.min(1, ((r.x - p.x) * dx + (r.y - p.y) * dy) / l2)) : 0;
      const d = Math.hypot(r.x - p.x - t * dx, r.y - p.y - t * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > tol) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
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
    const cos = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / ((l1 * l2) || 1);
    if (cos > 0.985) {
      out.push(b); // already smooth (under ~10 degrees): rounding would only multiply the points
      continue;
    }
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

// ------------------------------------------------------------------------------------------- sea life (D-053)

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
    { kind: "turtle", size: Math.min(56, Math.max(26, L.island * 0.24)) },
    { kind: "fish", size: Math.min(56, Math.max(26, L.island * 0.24)) },
    { kind: "fish", size: Math.min(48, Math.max(24, L.island * 0.2)) },
    { kind: "cloud", size: Math.min(90, Math.max(44, L.island * 0.4)) },
    { kind: "cloud", size: Math.min(80, Math.max(40, L.island * 0.36)) },
  ];
  const pad = OCEAN.ring;
  const busy = L.slots.map((s) => ({ x: s.box.x - pad, y: s.box.y - pad, w: s.box.w + 2 * pad, h: s.box.h + 2 * pad }));
  const routePts = routes.flatMap((r) => r);
  const out: Decor[] = [];
  const edge = 8; // clear of the ocean's edge (the fish swim ±4 px, the whale's tail pokes out)
  const free = (b: Box) =>
    b.x >= edge && b.y >= edge && b.x + b.w <= L.w - edge && b.y + b.h <= L.h - edge &&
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
