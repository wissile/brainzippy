/**
 * Pure layout maths for the Sandcastle Day boards (no React, no DOM), so it can be unit-tested at the sizes the e2e sweep
 * measures. Every play target is at least 64 px (ages 3–5); cards aim for 96 px where the box allows.
 */
export const MIN_TARGET = 64;

/**
 * Largest square cell for `n` items in a w×h zone, at most `maxCols` columns; never below `min`. When no arrangement
 * fits `min` both ways, the one that overflows least is chosen (sideways overflow counts double).
 */
export function gridFor(n: number, w: number, h: number, max = 140, gap = 8, min = MIN_TARGET, maxCols = n): { cols: number; cell: number } {
  let best = { cols: 1, cell: 0 };
  let leastOver = { cols: 1, score: Infinity };
  for (let cols = 1; cols <= Math.max(1, Math.min(n, maxCols)); cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows, max);
    if (cell >= best.cell - 0.5) best = { cols, cell };
    const score = Math.max(min * cols + gap * (cols - 1) - w, 0) * 2 + Math.max(min * rows + gap * (rows - 1) - h, 0);
    if (score < leastOver.score) leastOver = { cols, score };
  }
  if (best.cell >= min - 0.5) return { cols: best.cols, cell: Math.max(min, Math.floor(best.cell)) };
  return { cols: leastOver.cols, cell: min };
}

export interface CardLayout {
  /** 3 = one row of cards; 1 = one column. */
  cols: number;
  w: number;
  h: number;
  /** Picture beside the words (wide, short cards) rather than above them. */
  side: boolean;
}
/**
 * Three answer cards in a w×h box: one row or one column, whichever gives the bigger cards (a card is never more than
 * 1.5× as tall as it is wide, nor more than 3.2× as wide as it is tall). Never under 64 px either way. `picShare`: how much
 * of a wide card the picture takes (friend cards with short names give the picture more).
 */
export function cardsFor(n: number, w: number, h: number, gap = 10, maxW = 230, maxH = 200, picShare = 0.45): CardLayout {
  const lay = (cols: number): CardLayout => {
    const rows = Math.ceil(n / cols);
    let cw = Math.min(maxW, (w - gap * (cols - 1)) / cols);
    let ch = Math.min(maxH, (h - gap * (rows - 1)) / rows);
    ch = Math.min(ch, cw * 1.5);
    cw = Math.min(cw, ch * 3.2);
    cw = Math.max(MIN_TARGET, Math.floor(cw));
    ch = Math.max(MIN_TARGET, Math.floor(ch));
    return { cols, w: cw, h: ch, side: cw > ch * 1.55 };
  };
  const row = lay(n);
  const col = lay(1);
  // the picture size a card can show: its short side (beside the words in a wide card, above them otherwise)
  const pic = (c: CardLayout) => (c.side ? Math.min(c.h, c.w * picShare) : Math.min(c.w, c.h * 0.7));
  const fits = (c: CardLayout) => c.cols * c.w + gap * (c.cols - 1) <= w + 0.5 && Math.ceil(n / c.cols) * c.h + gap * (Math.ceil(n / c.cols) - 1) <= h + 0.5;
  if (fits(row) !== fits(col)) return fits(row) ? row : col;
  return pic(col) > pic(row) * 1.1 ? col : row;
}
