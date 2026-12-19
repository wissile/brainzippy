import { INK } from "../../characters/palette";
import { PG } from "./art";

/** The new playground, piece by piece (the strip above the board fills one per solved item; the outro shows them). */
export const PIECES = ["bench", "slide", "swing", "seesaw", "sandbox", "ramp", "roof", "bridge"] as const;
export type Piece = (typeof PIECES)[number];

export function PieceIcon({ id, place }: { id: Piece; place?: { x: number; y: number; s: number } }) {
  const body = (() => {
    switch (id) {
      case "bench":
        return <g><rect x="6" y="12" width="28" height="6" rx="2" fill={PG.plank} /><rect x="6" y="20" width="28" height="5" rx="2" fill={PG.plank} /><path d="M9 25 V34 M31 25 V34" strokeWidth="3" /></g>;
      case "slide":
        return <g><path d="M8 34 V8 H16 V34" fill="none" /><path d="M16 9 L36 34" stroke={PG.red} strokeWidth="6" /><path d="M16 9 L36 34" fill="none" /></g>;
      case "swing":
        return <g><path d="M4 34 L10 6 L16 34 M24 34 L30 6 L36 34 M8 7 H32" fill="none" /><path d="M17 7 V24 M23 7 V24" strokeWidth="1.6" /><rect x="15" y="23" width="10" height="4" fill={PG.plank} /></g>;
      case "seesaw":
        return <g><path d="M16 34 L20 26 L24 34 Z" fill={PG.steel} /><rect x="3" y="21" width="34" height="5" rx="2" fill={PG.wood} transform="rotate(-10 20 23)" /></g>;
      case "sandbox":
        return <g><path d="M4 22 H36 L33 34 H7 Z" fill={PG.woodDark} /><path d="M8 24 H32 L30 31 H10 Z" fill={PG.sand} /></g>;
      case "ramp":
        return <g><rect x="26" y="14" width="10" height="20" fill={PG.wood} /><path d="M4 34 L26 14 V34 Z" fill={PG.plank} /></g>;
      case "roof":
        return <g><path d="M4 14 L20 5 L36 14 Z" fill="#FF8A65" /><path d="M8 14 V34 M32 14 V34" strokeWidth="3" /></g>;
      case "bridge":
        return <g><path d="M2 24 Q20 30 38 24" stroke={PG.plank} strokeWidth="6" fill="none" /><path d="M2 24 Q20 30 38 24 M2 14 Q20 20 38 14 M10 16 V26 M20 18 V28 M30 16 V26" fill="none" /></g>;
    }
  })();
  if (place) return <svg x={place.x} y={place.y} width={place.s} height={place.s} viewBox="0 0 40 40" aria-hidden="true"><g stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">{body}</g></svg>;
  return <svg viewBox="0 0 40 40" className="pg-piece-art" aria-hidden="true"><g stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">{body}</g></svg>;
}

/** The finished playground for the outro (the pieces built this round, side by side on the grass). */
export function NewPlayground({ done }: { done: number }) {
  const n = Math.max(1, Math.min(PIECES.length, done));
  return (
    <svg viewBox="0 0 400 200" className="pg-new-playground" aria-hidden="true">
      <rect x="2" y="168" width="396" height="30" rx="12" fill={PG.grass} stroke={INK} strokeWidth="3" />
      {PIECES.slice(0, n).map((p, i) => <PieceIcon key={p} id={p} place={{ x: 8 + (i % 4) * 98, y: i < 4 ? 92 : 4, s: 86 }} />)}
    </svg>
  );
}
