import { createRng } from "../../engine/rng";

/**
 * Pure layout maths for the Pretend Shop boards (no React, no DOM), so it can be unit-tested at the sizes the e2e sweep
 * measures. Every play target is at least 64 px (ages 3–5).
 */
export const MIN_TARGET = 64;

/**
 * Largest square cell for `n` items in a w×h zone; never below `min`. When no arrangement fits `min` both ways, the one
 * that overflows least is chosen (sideways overflow counts double: it pushes things off the screen).
 */
export function gridFor(n: number, w: number, h: number, max = 140, gap = 8, min = MIN_TARGET): { cols: number; cell: number } {
  let best = { cols: 1, cell: 0 };
  let leastOver = { cols: 1, score: Infinity };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows, max);
    if (cell >= best.cell - 0.5) best = { cols, cell };
    const score = Math.max(min * cols + gap * (cols - 1) - w, 0) * 2 + Math.max(min * rows + gap * (rows - 1) - h, 0);
    if (score < leastOver.score) leastOver = { cols, score };
  }
  if (best.cell >= min - 0.5) return { cols: best.cols, cell: Math.max(min, Math.floor(best.cell)) };
  return { cols: leastOver.cols, cell: min };
}

/** Width and height of `sizes` laid out row by row in `cols` columns (each column as wide as its widest item). */
export function coinGridBox(sizes: readonly number[], cols: number, gap: number): { w: number; h: number } {
  const rows = Math.ceil(sizes.length / cols);
  let w = gap * (cols - 1);
  for (let c = 0; c < cols; c++) w += Math.max(0, ...sizes.filter((_, i) => i % cols === c));
  let h = gap * (rows - 1);
  for (let r = 0; r < rows; r++) h += Math.max(0, ...sizes.slice(r * cols, r * cols + cols));
  return { w, h };
}
/** Columns for a bench of coins of different sizes: the most columns that fit w×h; else the arrangement that overflows least. */
export function coinGridCols(sizes: readonly number[], w: number, h: number, gap: number): { cols: number; fits: boolean } {
  let least = { cols: 1, over: Infinity };
  for (let cols = sizes.length; cols >= 1; cols--) {
    const box = coinGridBox(sizes, cols, gap);
    if (box.w <= w && box.h <= h) return { cols, fits: true };
    const over = Math.max(box.w - w, 0) * 2 + Math.max(box.h - h, 0);
    if (over < least.over) least = { cols, over };
  }
  return { cols: least.cols, fits: false };
}

export type CountLayoutKind = "row" | "rows" | "scatter";
export interface CountPlacement {
  /** Penny diameter in px. */
  size: number;
  /** Penny centres in px from the field's top-left corner, in reading order (row by row, left to right). */
  spots: { x: number; y: number }[];
  /** The grid each penny's cell belongs to (cell index = row × cols + col), in the same order as `spots`. */
  cols: number;
  cells: number[];
}
/**
 * Where the counting pennies go in a w×h field. Each penny gets its own cell of a cols × rows grid and stays inside it
 * (diameter ≤ cell − 8, jitter only in the slack), so no two pennies (or their number badges) ever overlap. A row that
 * can't hold its pennies at 64 px wraps onto another row; a scatter uses the grid of cells that gives the biggest pennies.
 * Spots come back in reading order, so the Tab order and Puff's worked count go row by row (QA M3).
 */
export function countPlacement(n: number, kind: CountLayoutKind, w: number, h: number, seed: number): CountPlacement {
  const grids: [number, number][] =
    kind === "scatter" ? ([[4, 3], [5, 2], [3, 4], [6, 2], [2, 5], [5, 3], [4, 4]] as [number, number][]).filter(([c, r]) => c * r >= n)
    : kind === "rows" ? [[Math.ceil(n / 2), 2], [Math.ceil(n / 3), 3], [Math.ceil(n / 4), 4]]
    : [[n, 1], [Math.ceil(n / 2), 2], [Math.ceil(n / 3), 3]];
  const sizeOf = ([c, r]: [number, number]) => Math.floor(Math.min(96, w / c - 8, h / r - 8));
  let pick: [number, number] = grids[0]!;
  if (kind === "scatter") {
    for (const g of grids) if (sizeOf(g) > sizeOf(pick)) pick = g;
  } else {
    pick = grids.find((g) => sizeOf(g) >= MIN_TARGET) ?? grids.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a));
  }
  const [cols, rows] = pick;
  const cw = w / cols;
  const ch = h / rows;
  const size = Math.max(MIN_TARGET, sizeOf(pick));
  const rng = createRng(seed);
  if (kind === "scatter") {
    const cells = rng.shuffle(Array.from({ length: cols * rows }, (_, i) => i)).slice(0, n).sort((a, b) => a - b);
    const sx = Math.max(0, (cw - size) / 2 - 1);
    const sy = Math.max(0, (ch - size) / 2 - 1);
    return { size, cols, cells, spots: cells.map((c) => ({ x: (c % cols + 0.5) * cw + (rng.next() * 2 - 1) * sx, y: (Math.floor(c / cols) + 0.5) * ch + (rng.next() * 2 - 1) * sy })) };
  }
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols);
    const c = i - r * cols;
    // each row centred, with the same cell width as the full rows
    spots.push({ x: w / 2 + (c - (inRow - 1) / 2) * cw, y: (r + 0.5) * ch });
  }
  return { size, spots, cols, cells: spots.map((_, i) => i) };
}
