import { Bobbo } from "../../characters/Bobbo";
import { Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import { Brix } from "../../characters/library/Brix";
import { INK } from "../../characters/palette";
import type { MascotState } from "../../engine/types";
import {
  PIECE, cardOf, fixOf, isBigArt, materialOf, pieceOf, thingOf, towerHeight, towerOf, towerWidth, wheelOf,
  type Fix, type Friend, type Job, type Material, type Piece, type Problem, type Thing, type Wheel,
} from "./generator";

/**
 * Original art for Brix's Block Builders. Critter Crew style: ink outlines (#2B2140), flat bright fills, soft white
 * highlights, rounded "foam" corners. Pieces are drawn to one scale inside an item (so a bigger piece looks bigger);
 * every picture carries its meaning in shape as well as colour (round vs flat, a wavy arrow vs two blocks, ✓ / ✗
 * badges drawn by the boards). No text in the art except the sticker rim; nothing resembles a real toy, brand or
 * product.
 */
export const BL = {
  sky: "#CFEFFF",
  skyLow: "#EEF9FF",
  grass: "#8FCB6A",
  grassDeep: "#5FA548",
  mat: "#7FD3C4",
  matDeep: "#4FB3A4",
  wood: "#C58A52",
  woodDeep: "#8A5A33",
  water: "#5AB4E8",
  waterLight: "#9ED8F7",
  metal: "#C9D3E0",
  metalDeep: "#8E9BB0",
  paper: "#FFFDF4",
  hat: "#FFD43B",
  navy: "#34557A",
} as const;
const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const Box = ({ children, label, className = "", viewBox = "0 0 100 100" }: { children: React.ReactNode; label?: string; className?: string; viewBox?: string }) => (
  <svg viewBox={viewBox} className={`bl-art ${className}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
    {children}
  </svg>
);

// ---------------------------------------------------------------- foam pieces

/** Piece colours, per colour theme (stack items vary the theme so a round of stacks doesn't look the same). */
const THEMES: readonly Record<Piece, string>[] = [
  { S: "#FFD43B", M: "#5AB4E8", L: "#FF7A6B", P: "#7BC86C", F: "#A98BE8", W: "#FF9F43", B: "#FF6B8B", CS: "#4FC1B5", CL: "#4FC1B5" },
  { S: "#FF9F43", M: "#7BC86C", L: "#A98BE8", P: "#FFD43B", F: "#5AB4E8", W: "#FF7A6B", B: "#FF6B8B", CS: "#4FC1B5", CL: "#4FC1B5" },
  { S: "#FF7A6B", M: "#FFD43B", L: "#5AB4E8", P: "#FF9F43", F: "#7BC86C", W: "#A98BE8", B: "#FF6B8B", CS: "#4FC1B5", CL: "#4FC1B5" },
];
export const pieceColor = (p: Piece, theme = 0) => THEMES[theme % THEMES.length]![p];

/** One foam piece with its bottom-left corner at (x, y), `u` user units per block unit. */
export function PieceShape({ p, x, y, u, theme = 0, ghost = false }: { p: Piece; x: number; y: number; u: number; theme?: number; ghost?: boolean }) {
  const { w, h } = PIECE[p];
  const W = w * u;
  const H = h * u;
  const top = y - H;
  const fill = ghost ? "none" : pieceColor(p, theme);
  const sw = Math.max(1.6, Math.min(3, u * 0.14));
  const line = ghost ? { stroke: "#9a6e00", strokeWidth: sw, strokeDasharray: `${u * 0.3} ${u * 0.22}`, fill: "rgba(255, 233, 150, 0.55)" } : { stroke: INK, strokeWidth: sw };
  if (p === "B") {
    const r = W / 2;
    return (
      <g data-piece={p}>
        <circle cx={x + r} cy={top + r} r={r} fill={fill} {...line} />
        {!ghost && <path d={`M${x + r * 0.2} ${top + r * 0.9} Q${x + r} ${top + r * 1.35} ${x + r * 1.8} ${top + r * 0.9}`} fill="none" stroke="#fff" strokeWidth={u * 0.22} strokeLinecap="round" opacity="0.9" />}
        {!ghost && <circle cx={x + r * 0.62} cy={top + r * 0.55} r={r * 0.16} fill="#fff" opacity="0.7" />}
      </g>
    );
  }
  if (p === "CL") {
    // a log lying on its side, seen end-on: its round face meets the board (so it rolls with the tilt)
    const r = W / 2;
    return (
      <g data-piece={p}>
        <circle cx={x + r} cy={top + r} r={r} fill={ghost ? "none" : "#F1C88E"} {...line} stroke={ghost ? line.stroke : BL.woodDeep} />
        <circle cx={x + r} cy={top + r} r={r} fill="none" {...line} />
        {!ghost && <circle cx={x + r} cy={top + r} r={r * 0.62} fill="none" stroke={BL.wood} strokeWidth={Math.max(1.2, u * 0.1)} />}
        {!ghost && <circle cx={x + r} cy={top + r} r={r * 0.28} fill="none" stroke={BL.wood} strokeWidth={Math.max(1.2, u * 0.1)} />}
      </g>
    );
  }
  if (p === "CS") {
    return (
      <g data-piece={p}>
        {(
          <>
            <rect x={x} y={top} width={W} height={H} rx={u * 0.12} fill={fill} {...line} />
            <ellipse cx={x + W / 2} cy={top} rx={W / 2} ry={u * 0.2} fill={ghost ? "none" : BL.metal} {...line} />
            {!ghost && <path d={`M${x + 2} ${top + H * 0.35} H${x + W - 2} M${x + 2} ${top + H * 0.7} H${x + W - 2}`} stroke="#fff" strokeOpacity="0.55" strokeWidth={u * 0.12} />}
          </>
        )}
      </g>
    );
  }
  const rx = Math.min(W, H) * 0.16;
  return (
    <g data-piece={p}>
      <rect x={x} y={top} width={W} height={H} rx={rx} fill={fill} {...line} />
      {!ghost && <path d={`M${x + rx * 1.2} ${top + Math.min(H * 0.28, u * 0.4)} H${x + W - rx * 1.2}`} stroke="#fff" strokeOpacity="0.55" strokeWidth={Math.min(u * 0.16, H * 0.18)} strokeLinecap="round" />}
      {!ghost && p === "F" && <path d={`M${x + W / 2} ${top + 1} V${y - 1}`} stroke={INK} strokeOpacity="0.35" strokeWidth={sw * 0.8} />}
      {!ghost && (p === "S" || p === "M" || p === "L") && <circle cx={x + W / 2} cy={top + H * 0.58} r={Math.min(W, H) * 0.14} fill="#fff" opacity="0.4" />}
    </g>
  );
}

/** A piece alone in a 100 × 100 box, drawn at a shared scale `u` (so pieces in one item compare by size), standing on a line. */
export function PieceArt({ p, u = 20, theme = 0, label }: { p: Piece; u?: number; theme?: number; label?: string }) {
  const { w } = PIECE[p];
  return (
    <Box label={label}>
      <path d="M8 88 H92" stroke={INK} strokeOpacity="0.25" strokeWidth="3" strokeLinecap="round" />
      <PieceShape p={p} x={50 - (w * u) / 2} y={88} u={u} theme={theme} />
    </Box>
  );
}

/** Pieces of a tower stacked from the floor y, centred on x (offsets are 0 in every item). */
export function StackShape({ t, cx, y, u, theme = 0, ghost = false }: { t: readonly Piece[]; cx: number; y: number; u: number; theme?: number; ghost?: boolean }) {
  let at = y;
  return (
    <g>
      {t.map((p, i) => {
        const el = <PieceShape key={i} p={p} x={cx - (PIECE[p].w * u) / 2} y={at} u={u} theme={theme} ghost={ghost} />;
        at -= PIECE[p].h * u;
        return el;
      })}
    </g>
  );
}

export type TestState = "idle" | "stays" | "falls";
/**
 * A tower on a little Wobble Board in a 100 × 100 box. `fit` = the tallest and widest tower of the item (block units),
 * so every tower of an item is drawn to one scale. The test: the board tips and levels; a tower that falls keeps
 * tipping and tumbles onto the soft mat (CSS, transform only; reduced motion: an 8° lean and the ✗, no tumble).
 */
export function TowerPic({ t, fit, state = "idle", theme = 0, label }: { t: readonly Piece[]; fit: { h: number; w: number }; state?: TestState; theme?: number; label?: string }) {
  const u = Math.min(76 / Math.max(fit.w, 2.5), 74 / Math.max(fit.h, 2.5));
  const floor = 84;
  const w0 = PIECE[t[0]!].w * u;
  const tip = { transformOrigin: `${50 + w0 / 2}px ${floor}px` } as React.CSSProperties;
  return (
    <Box label={label} className={`bl-towerpic is-${state}`}>
      <rect x="4" y="88" width="92" height="9" rx="4.5" fill={BL.mat} stroke={INK} strokeWidth="2.5" />
      <g className="bl-tilt" style={{ transformOrigin: "50px 88px" }}>
        <rect x="14" y={floor} width="72" height="5" rx="2.5" fill={BL.wood} stroke={INK} strokeWidth="2.5" />
        <g className="bl-tw" style={tip}>
          <StackShape t={t} cx={50} y={floor} u={u} theme={theme} />
        </g>
      </g>
    </Box>
  );
}

/** The scale shared by an item's towers. */
export const fitOf = (towers: readonly (readonly Piece[])[]) => ({ h: Math.max(...towers.map(towerHeight)), w: Math.max(...towers.map(towerWidth)) });

/** The big Wobble Board of the scene: a soft mat, a low rocker table, and whatever stands on it (children). */
export function WobbleBoard({ children, state = "idle", tip }: { children?: React.ReactNode; state?: TestState; tip?: string }) {
  return (
    <svg viewBox="0 0 200 150" className={`bl-art bl-wobble is-${state}`} aria-hidden="true">
      <rect x="4" y="128" width="192" height="18" rx="9" fill={BL.mat} stroke={INK} strokeWidth="3" />
      <path d="M14 132 h172" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeDasharray="10 12" />
      <path d="M88 128 Q100 108 112 128 Z" fill={BL.woodDeep} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <g className="bl-tilt" style={{ transformOrigin: "100px 116px" }}>
        <rect x="30" y="110" width="140" height="9" rx="4.5" fill={BL.wood} stroke={INK} strokeWidth="3" />
        <path d="M40 114 h20 M80 114 h20 M120 114 h20" stroke={BL.woodDeep} strokeWidth="2" strokeLinecap="round" />
        <g className="bl-tw" style={tip ? { transformOrigin: tip } : undefined}>{children}</g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- Roll or Stack: shape things

export function ThingShape({ thing }: { thing: Thing }) {
  switch (thing) {
    case "ball":
      return (
        <g>
          <circle cx="50" cy="58" r="30" fill="#FF6B8B" {...S} />
          <path d="M22 52 Q50 76 78 52" fill="none" stroke="#fff" strokeWidth="7" />
          <path d="M26 70 Q50 86 74 70" fill="none" stroke="#FFD43B" strokeWidth="5" />
          <circle cx="40" cy="42" r="5" fill="#fff" opacity="0.7" />
        </g>
      );
    case "beachball":
      return (
        <g>
          <circle cx="50" cy="56" r="32" fill="#fff" {...S} />
          <path d="M50 24 C34 40 34 72 50 88 L50 24 Z" fill="#5AB4E8" />
          <path d="M50 24 C66 40 66 72 50 88 Z" fill="#FFD43B" />
          <path d="M18 56 C34 46 66 46 82 56 C66 50 34 50 18 56 Z" fill="#FF7A6B" />
          <circle cx="50" cy="56" r="32" fill="none" {...S} />
          <circle cx="50" cy="56" r="5" fill="#fff" {...S} strokeWidth={2} />
        </g>
      );
    case "orange":
      return (
        <g>
          <circle cx="50" cy="58" r="28" fill="#FF9F43" {...S} />
          <path d="M50 30 q2 -8 10 -10" fill="none" stroke={BL.woodDeep} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M52 28 q10 -10 20 -4 q-8 10 -20 4 Z" fill="#5FA548" stroke={INK} strokeWidth="2.5" />
          {[[38, 50], [58, 46], [46, 66], [64, 64], [36, 68]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#D97A1F" />)}
        </g>
      );
    case "tennisball":
      return (
        <g>
          <circle cx="50" cy="60" r="24" fill="#D7F05B" {...S} />
          <path d="M30 48 Q44 60 30 74 M70 48 Q56 60 70 74" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "canLying":
      // lying on its side, seen end-on (a little of its side shows behind): the round rim touches the ground
      return (
        <g>
          <path d="M50 30 L66 22 A28 28 0 0 1 78 74 L62 82 Z" fill="#4FC1B5" {...S} />
          <circle cx="50" cy="58" r="28" fill={BL.metal} {...S} />
          <circle cx="50" cy="58" r="21" fill="#E7EDF5" stroke={BL.metalDeep} strokeWidth="3" />
          <circle cx="50" cy="58" r="12" fill="none" stroke={BL.metalDeep} strokeWidth="2" />
        </g>
      );
    case "canStanding":
      return (
        <g>
          <rect x="33" y="24" width="34" height="62" rx="4" fill="#4FC1B5" {...S} />
          <ellipse cx="50" cy="24" rx="17" ry="6" fill={BL.metal} {...S} />
          <path d="M35 44 h30 M35 64 h30" stroke="#fff" strokeOpacity="0.6" strokeWidth="4" />
          <path d="M20 88 H80" stroke={INK} strokeOpacity="0.25" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "log":
      // lying on its side, seen end-on: bark behind, tree rings in front
      return (
        <g>
          <path d="M50 30 L66 22 A28 28 0 0 1 78 74 L62 82 Z" fill={BL.wood} {...S} />
          <circle cx="50" cy="58" r="28" fill="#F1C88E" stroke={BL.woodDeep} strokeWidth="5" />
          <circle cx="50" cy="58" r="28" fill="none" {...S} />
          <circle cx="50" cy="58" r="17" fill="none" stroke={BL.wood} strokeWidth="2.5" />
          <circle cx="50" cy="58" r="8" fill="none" stroke={BL.wood} strokeWidth="2.5" />
        </g>
      );
    case "wheel":
      return (
        <g>
          <circle cx="50" cy="56" r="30" fill="#4A4F63" {...S} />
          <circle cx="50" cy="56" r="17" fill={BL.metal} {...S} />
          <circle cx="50" cy="56" r="5" fill="#FFD43B" {...S} strokeWidth={2} />
          <path d="M50 39 V73 M33 56 H67" stroke={BL.metalDeep} strokeWidth="3" />
        </g>
      );
    case "jar":
      // a round bead jar lying on its side, seen end-on through its clear bottom (the red lid is behind)
      return (
        <g>
          <path d="M50 30 L66 22 A28 28 0 0 1 78 74 L62 82 Z" fill="#FF7A6B" {...S} />
          <circle cx="50" cy="58" r="28" fill="#BFE8FF" {...S} />
          {[[40, 50, "#FF6B8B"], [56, 46, "#FFD43B"], [62, 62, "#7BC86C"], [44, 68, "#A98BE8"], [52, 58, "#5AB4E8"], [34, 60, "#FF9F43"]].map(([x, y, c]) => <circle key={`${x}-${y}`} cx={x as number} cy={y as number} r="6" fill={c as string} stroke={INK} strokeWidth="1.5" />)}
          <circle cx="50" cy="58" r="28" fill="none" {...S} />
        </g>
      );
    case "cube":
      return (
        <g>
          <rect x="24" y="32" width="52" height="52" rx="8" fill="#FF7A6B" {...S} />
          <path d="M50 44 l4 9 10 1 -8 7 3 10 -9 -6 -9 6 3 -10 -8 -7 10 -1 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </g>
      );
    case "flatbox":
      return (
        <g>
          <rect x="12" y="58" width="76" height="26" rx="5" fill="#A98BE8" {...S} />
          <path d="M50 58 V84 M12 70 H88" stroke="#FFD43B" strokeWidth="5" />
          <rect x="12" y="58" width="76" height="26" rx="5" fill="none" {...S} />
        </g>
      );
    case "book":
      return (
        <g>
          <path d="M12 66 H86 V82 H12 Z" fill={BL.paper} {...S} />
          <path d="M16 70 H82 M16 75 H82" stroke="#D6CDBB" strokeWidth="2" />
          <path d="M10 60 H88 V68 H10 Z" fill="#5AB4E8" {...S} />
          <path d="M10 82 H88 V87 H10 Z" fill="#5AB4E8" {...S} />
        </g>
      );
    case "brick":
      return (
        <g>
          <rect x="14" y="56" width="72" height="30" rx="3" fill="#D9653B" {...S} />
          <path d="M18 61 H82" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />
          {[30, 50, 70].map((x) => <circle key={x} cx={x} cy="72" r="3.5" fill="#A84720" />)}
        </g>
      );
    case "plank":
      return (
        <g>
          <rect x="6" y="66" width="88" height="16" rx="4" fill={BL.wood} {...S} />
          <path d="M14 72 q20 -3 40 0 q16 3 32 0" fill="none" stroke={BL.woodDeep} strokeWidth="2.5" />
        </g>
      );
    case "block":
      return (
        <g>
          <rect x="34" y="20" width="32" height="66" rx="4" fill="#F1C88E" {...S} />
          <path d="M40 30 q6 10 0 20 q-4 10 2 22" fill="none" stroke={BL.wood} strokeWidth="3" />
        </g>
      );
    case "tissuebox":
      return (
        <g>
          <rect x="14" y="54" width="72" height="32" rx="4" fill="#7BC86C" {...S} />
          <path d="M14 66 H86" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" />
          <path d="M42 54 q8 -14 16 0 Z" fill="#fff" {...S} strokeWidth={2.5} />
          <ellipse cx="50" cy="55" rx="12" ry="3" fill="#5FA548" />
        </g>
      );
  }
}
/** Where each thing's top edge and centre are in its 100 × 100 picture (the test block lands on the top; rollers turn about the centre). */
export const THING_TOP: Record<Thing, number> = {
  ball: 28, beachball: 24, orange: 30, tennisball: 36, canLying: 30, log: 30, wheel: 26, jar: 30,
  cube: 32, flatbox: 58, book: 60, brick: 56, plank: 66, canStanding: 18, block: 20, tissuebox: 54,
};
export const THING_CY: Record<Thing, number> = {
  ball: 58, beachball: 56, orange: 58, tennisball: 60, canLying: 58, log: 58, wheel: 56, jar: 58,
  cube: 58, flatbox: 71, book: 73, brick: 71, plank: 74, canStanding: 55, block: 53, tissuebox: 70,
};
/** Gloop's test table: a thing stands at (100, TABLE_Y), drawn at TABLE_S of its 100 × 100 picture (its bottom at 86). */
export const TABLE_Y = 92;
export const TABLE_S = 0.5;
/** The top of the test block (20 high) that is put on a thing: its bottom sits exactly on the thing's top edge. */
export const testBlockY = (t: Thing) => TABLE_Y + (THING_TOP[t] - 86) * TABLE_S - 20;
export const ThingArt = ({ thing, label }: { thing: Thing; label?: string }) => <Box label={label}><ThingShape thing={thing} /></Box>;

/** The two sort bins: Rollers (a wavy arrow) and Stackers (two blocks), so the bins differ in shape, not colour alone. */
export function BinIcon({ bin }: { bin: "rollers" | "stackers" }) {
  return (
    <Box>
      {bin === "rollers" ? (
        <g>
          <circle cx="30" cy="62" r="16" fill="#FF6B8B" {...S} />
          <path d="M50 62 q8 -12 16 0 t16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M80 54 l8 8 -8 8" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : (
        <g>
          <rect x="28" y="56" width="44" height="28" rx="5" fill="#5AB4E8" {...S} />
          <rect x="38" y="30" width="24" height="26" rx="4" fill="#FFD43B" {...S} />
        </g>
      )}
    </Box>
  );
}

/** The steep, shiny toy slide (Roll or Stack · slide): the chosen thing waits at the top, then slides or rolls down. */
export function SlideScene({ children }: { children?: React.ReactNode }) {
  return (
    <svg viewBox="0 0 200 150" className="bl-art bl-slide" aria-hidden="true">
      <rect x="4" y="128" width="192" height="18" rx="9" fill={BL.mat} stroke={INK} strokeWidth="3" />
      <path d="M34 40 V128 M50 40 V128" stroke="#5A6B85" strokeWidth="5" strokeLinecap="round" />
      <path d="M34 60 H50 M34 84 H50 M34 108 H50" stroke="#5A6B85" strokeWidth="4" strokeLinecap="round" />
      <path d="M40 40 L170 120 L186 120 L186 128 L164 128 L36 50 Z" fill="#FFD43B" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M52 52 L160 118" stroke="#fff" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 40 H56" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      {children}
    </svg>
  );
}
/** Gloop's test table for rolls / stacks: a gently tipped table; a roller rolls off, a flat thing sits still (and a block sits on it). */
export function TestTable({ children }: { children?: React.ReactNode }) {
  return (
    <svg viewBox="0 0 200 150" className="bl-art bl-table" aria-hidden="true">
      <rect x="4" y="128" width="192" height="18" rx="9" fill={BL.mat} stroke={INK} strokeWidth="3" />
      <path d="M52 100 L48 128 M148 92 L152 128" stroke={BL.woodDeep} strokeWidth="7" strokeLinecap="round" />
      <path d="M28 98 L172 86 L173 94 L29 106 Z" fill={BL.wood} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {children}
    </svg>
  );
}

// ---------------------------------------------------------------- Right Stuff: materials and job scenes

export function MaterialShape({ m, big = false }: { m: Material; big?: boolean }) {
  switch (m) {
    case "plastic":
      return (
        <g>
          <path d="M14 34 Q50 24 86 34 L80 76 Q50 84 20 76 Z" fill="#9ED8F7" fillOpacity="0.85" {...S} />
          <path d="M26 40 Q40 36 56 38" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "tray":
      return (
        <g>
          <path d="M12 46 H88 L80 72 H20 Z" fill={BL.metal} {...S} />
          <path d="M20 52 H80" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="M28 64 H72" stroke={BL.metalDeep} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "paper":
      return (
        <g>
          <path d="M24 22 H66 L78 34 V82 H24 Z" fill={BL.paper} {...S} />
          <path d="M66 22 V34 H78" fill="none" {...S} />
          <path d="M32 46 H70 M32 56 H70 M32 66 H60" stroke="#C9C1AE" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "towel":
      return (
        <g>
          <path d="M22 26 H78 V80 H22 Z" fill="#FF9FB8" {...S} />
          <path d="M22 66 H78 M22 72 H78" stroke="#fff" strokeWidth="3" />
          <path d="M22 26 Q50 36 78 26" fill="none" stroke="#E5739A" strokeWidth="3" />
        </g>
      );
    case "cardboard":
      return (
        <g>
          <path d="M16 36 H84 V76 H16 Z" fill="#D9AE76" {...S} />
          <path d="M16 44 Q24 40 32 44 T48 44 T64 44 T80 44" fill="none" stroke="#B8894F" strokeWidth="2.5" />
          <path d="M30 58 H70" stroke="#B8894F" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "woodblock":
      return (
        <g>
          <rect x="22" y="34" width="56" height="44" rx="4" fill="#F1C88E" {...S} />
          <path d="M30 44 q12 6 0 14 q-6 6 4 12" fill="none" stroke={BL.wood} strokeWidth="3" />
        </g>
      );
    case "brick":
      return (
        <g>
          <rect x="16" y="42" width="68" height="32" rx="3" fill="#D9653B" {...S} />
          <path d="M20 48 H80" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />
          {[32, 50, 68].map((x) => <circle key={x} cx={x} cy="60" r="3.5" fill="#A84720" />)}
        </g>
      );
    case "pillow": {
      const k = big ? 1 : 0.72;
      return (
        <g transform={`translate(50 56) scale(${k}) translate(-50 -56)`}>
          <path d="M10 34 Q50 22 90 34 Q96 56 90 78 Q50 90 10 78 Q4 56 10 34 Z" fill="#FFF3BF" {...S} />
          <path d="M30 50 Q50 58 70 50" fill="none" stroke="#E8C96B" strokeWidth="3" strokeLinecap="round" />
          {[10, 90].map((x) => <circle key={x} cx={x} cy={x === 10 ? 34 : 78} r="3" fill="#E8C96B" />)}
        </g>
      );
    }
    case "pudding":
      return (
        <g>
          <path d="M22 78 Q20 40 50 34 Q80 40 78 78 Z" fill="#E6A15A" {...S} />
          <path d="M26 50 Q50 40 74 50 Q68 58 60 52 Q52 60 44 52 Q36 60 26 50 Z" fill="#7A3E1F" stroke={INK} strokeWidth="2" />
          <path d="M14 80 H86" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <circle cx="40" cy="64" r="3" fill="#fff" opacity="0.5" />
        </g>
      );
    case "sponge":
      return (
        <g>
          <rect x="20" y="40" width="60" height="36" rx="8" fill="#FFE066" {...S} />
          <rect x="20" y="40" width="60" height="10" rx="5" fill="#7BC86C" {...S} />
          {[[32, 60], [48, 66], [62, 58], [70, 68], [40, 70]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="#E0B92E" />)}
        </g>
      );
    case "rope":
      return (
        <g>
          <path d="M16 40 C40 10 60 90 84 56" fill="none" stroke={INK} strokeWidth="13" strokeLinecap="round" />
          <path d="M16 40 C40 10 60 90 84 56" fill="none" stroke="#D9AE76" strokeWidth="8" strokeLinecap="round" />
          <path d="M16 40 C40 10 60 90 84 56" fill="none" stroke="#B8894F" strokeWidth="2.5" strokeDasharray="4 5" />
        </g>
      );
    case "ribbon":
      return (
        <g>
          <path d="M14 60 C30 30 46 80 62 50 S84 40 88 58" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
          <path d="M14 60 C30 30 46 80 62 50 S84 40 88 58" fill="none" stroke="#FF6B8B" strokeWidth="6.5" strokeLinecap="round" />
        </g>
      );
    case "stick":
      return (
        <g>
          <path d="M14 70 L86 34" stroke={INK} strokeWidth="11" strokeLinecap="round" />
          <path d="M14 70 L86 34" stroke={BL.wood} strokeWidth="6" strokeLinecap="round" />
          <path d="M56 49 l6 -12" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "noodle":
      return (
        <g>
          <path d="M12 56 C22 40 30 72 40 56 S58 40 66 56 S82 72 88 54" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M12 56 C22 40 30 72 40 56 S58 40 66 56 S82 72 88 54" fill="none" stroke="#FFE7A3" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "paperstrip":
      return (
        <g>
          <path d="M10 48 L90 42 L90 58 L10 64 Z" fill={BL.paper} {...S} />
          <path d="M20 54 H80" stroke="#C9C1AE" strokeWidth="2.5" strokeDasharray="6 5" />
        </g>
      );
    case "woodplank":
      return (
        <g>
          <rect x="6" y="46" width="88" height="18" rx="4" fill={BL.wood} {...S} />
          <path d="M14 53 q20 -3 40 0 q16 3 32 0" fill="none" stroke={BL.woodDeep} strokeWidth="2.5" />
        </g>
      );
    case "board":
      return (
        <g>
          <rect x="8" y="40" width="84" height="28" rx="4" fill="#B57A44" {...S} />
          <path d="M14 48 q22 -4 44 0 q14 3 28 0 M14 60 q20 3 36 0" fill="none" stroke={BL.woodDeep} strokeWidth="2.5" />
        </g>
      );
    case "cloth":
      return (
        <g>
          <path d="M12 34 Q30 42 50 34 Q70 26 88 34 L84 74 Q66 66 50 74 Q32 82 16 74 Z" fill="#7FD3C4" {...S} />
          <path d="M24 46 H76 M22 58 H78" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" strokeDasharray="5 5" />
        </g>
      );
  }
}
/** Each material's drawn box in its 100 × 100 picture (x0, y0, x1, y1), so a scene can set it exactly in its place. */
const MAT_BOX: Record<Material, readonly [number, number, number, number]> = {
  plastic: [14, 24, 86, 84], tray: [12, 46, 88, 72], paper: [24, 22, 78, 82], towel: [22, 26, 78, 80], cardboard: [16, 36, 84, 76],
  woodblock: [22, 34, 78, 78], brick: [16, 42, 84, 74], pillow: [4, 22, 96, 90], pudding: [14, 34, 86, 82], sponge: [20, 40, 80, 76],
  rope: [10, 26, 90, 74], ribbon: [8, 34, 94, 76], stick: [10, 30, 90, 74], noodle: [6, 38, 94, 72], paperstrip: [8, 40, 92, 66],
  woodplank: [6, 46, 94, 64], board: [8, 40, 92, 68], cloth: [10, 26, 90, 82],
};
export function materialBox(m: Material, big = false): readonly [number, number, number, number] {
  if (m !== "pillow" || big) return MAT_BOX[m];
  const k = 0.72; // the small pillow is drawn at 72 % about (50, 56)
  return [50 - 46 * k, 56 - 34 * k, 50 + 46 * k, 56 + 34 * k];
}
/**
 * The transform that sets a material into a target box of a scene: "stretch" fills it (a roof sheet, a plank, a rope);
 * "contain" keeps the material's shape, stands it on the box's bottom edge and centres it (a wall block, a cushion).
 */
export function fitMaterial(m: Material, big: boolean, box: readonly [number, number, number, number], mode: "stretch" | "contain"): string {
  const [bx0, by0, bx1, by1] = materialBox(m, big);
  const [x0, y0, x1, y1] = box;
  let sx = (x1 - x0) / (bx1 - bx0);
  let sy = (y1 - y0) / (by1 - by0);
  if (mode === "contain") sx = sy = Math.min(sx, sy);
  const w = (bx1 - bx0) * sx;
  const tx = mode === "contain" ? x0 + ((x1 - x0) - w) / 2 - bx0 * sx : x0 - bx0 * sx;
  const ty = y1 - by1 * sy;
  return `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`;
}
/** Where each job's material goes, and how it is fitted (every scene draws its ground or surface under that box). */
export const JOB_BOX: Record<Job, { box: readonly [number, number, number, number]; mode: "stretch" | "contain" }> = {
  roof: { box: [36, 28, 164, 46], mode: "stretch" }, // on top of the station's posts (post tops at y 44)
  wall: { box: [62, 72, 102, 116], mode: "contain" }, // standing on the road (y 116) in the tunnel mouth
  cushion: { box: [62, 70, 152, 93], mode: "contain" }, // on the seat (seat top at y 92)
  rope: { box: [22, 84, 100, 100], mode: "stretch" }, // from the hand to the wagon's hook (98, 92)
  plank: { box: [30, 98, 170, 108], mode: "stretch" }, // across the puddle, ends on both banks (bank tops at y 104)
};
export const MaterialArt = ({ m, big = false }: { m: Material; big?: boolean }) => <Box><MaterialShape m={m} big={big} /></Box>;

/** Job results (drawn on the job scene after a test): it works, or what happens to a material that doesn't. */
export type JobResult = "works" | "soaks" | "squish" | "hard" | "snaps" | "flops" | "none";
/**
 * A job scene: the train station roof frame in the rain, the tunnel wall with a toy car rolling up, the train seat,
 * the toy wagon and its pull-rope, the puddle a toy car must cross. The chosen material sits in its place.
 */
export function JobScene({ job, m, big = false, result = "none" }: { job: Job; m: Material | null; big?: boolean; result?: JobResult }) {
  // the CSS test animations transform the inner group, so the placement lives on an outer group (a CSS transform
  // would replace an SVG transform attribute on the same element)
  const place = () => m && <g transform={fitMaterial(m, big, JOB_BOX[job].box, JOB_BOX[job].mode)} data-testid="placed-material"><g className="bl-placed"><MaterialShape m={m} big={big} /></g></g>;
  return (
    <svg viewBox="0 0 200 150" className={`bl-art bl-job is-${job} res-${result}`} aria-hidden="true">
      <rect x="0" y="118" width="200" height="32" fill={BL.grass} />
      <path d="M0 118 H200" stroke={BL.grassDeep} strokeWidth="3" />
      {job === "roof" && (
        <g>
          <g className="bl-rain">{[30, 60, 90, 120, 150, 172].map((x, i) => <path key={x} d={`M${x} ${8 + (i % 2) * 8} l-3 9`} stroke={BL.water} strokeWidth="4" strokeLinecap="round" />)}</g>
          <rect x="40" y="66" width="120" height="52" rx="4" fill="#FFF3BF" stroke={INK} strokeWidth="3" />
          <rect x="88" y="84" width="24" height="34" rx="3" fill={BL.navy} stroke={INK} strokeWidth="3" />
          <path d="M44 66 V44 M156 66 V44" stroke={BL.woodDeep} strokeWidth="5" strokeLinecap="round" />
          {place()}
          {result === "soaks" && <g className="bl-drips">{[70, 100, 130].map((x) => <path key={x} d={`M${x} 70 q-4 8 0 12 q4 -4 0 -12 Z`} fill={BL.water} stroke={INK} strokeWidth="1.5" />)}</g>}
        </g>
      )}
      {job === "wall" && (
        <g>
          <path d="M20 118 V60 Q20 30 60 30 H140 Q180 30 180 60 V118" fill="none" stroke="#8E9BB0" strokeWidth="6" />
          <path d="M60 118 V80 Q60 62 80 62 H120 Q140 62 140 80 V118" fill="#4A4F63" stroke={INK} strokeWidth="3" />
          <path d="M0 116 H200" stroke="#5A6B85" strokeWidth="5" strokeDasharray="10 8" />
          {place()}
          <g transform="translate(150 96)"><g className="bl-pushcar">
            <rect x="0" y="0" width="34" height="16" rx="5" fill="#FF7A6B" stroke={INK} strokeWidth="2.5" />
            <circle cx="8" cy="18" r="5" fill="#4A4F63" stroke={INK} strokeWidth="2" />
            <circle cx="26" cy="18" r="5" fill="#4A4F63" stroke={INK} strokeWidth="2" />
          </g></g>
        </g>
      )}
      {job === "cushion" && (
        <g>
          <rect x="44" y="40" width="20" height="78" rx="6" fill="#FF7A6B" stroke={INK} strokeWidth="3" />
          <rect x="44" y="92" width="112" height="16" rx="6" fill="#FF7A6B" stroke={INK} strokeWidth="3" />
          <path d="M60 108 V118 M146 108 V118" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" />
          {place()}
        </g>
      )}
      {job === "rope" && (
        <g>
          <rect x="96" y="80" width="80" height="26" rx="5" fill="#FF7A6B" stroke={INK} strokeWidth="3" />
          <circle cx="112" cy="110" r="9" fill="#4A4F63" stroke={INK} strokeWidth="3" />
          <circle cx="160" cy="110" r="9" fill="#4A4F63" stroke={INK} strokeWidth="3" />
          <rect x="108" y="64" width="22" height="16" rx="3" fill="#5AB4E8" stroke={INK} strokeWidth="2.5" />
          <rect x="134" y="70" width="18" height="10" rx="3" fill="#FFD43B" stroke={INK} strokeWidth="2.5" />
          <circle cx="98" cy="92" r="4" fill={INK} />
          {place()}
        </g>
      )}
      {job === "plank" && (
        <g>
          <path d="M40 120 Q100 108 160 120 Q100 136 40 120 Z" fill={BL.water} stroke={INK} strokeWidth="3" />
          <path d="M70 122 h20 M110 124 h24" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <rect x="0" y="104" width="44" height="14" rx="4" fill="#E8D4A8" stroke={INK} strokeWidth="2.5" />
          <rect x="156" y="104" width="44" height="14" rx="4" fill="#E8D4A8" stroke={INK} strokeWidth="2.5" />
          {place()}
          <g transform="translate(6 86)"><g className="bl-crosscar">
            <rect x="0" y="0" width="30" height="14" rx="5" fill="#5AB4E8" stroke={INK} strokeWidth="2.5" />
            <circle cx="7" cy="16" r="4.5" fill="#4A4F63" stroke={INK} strokeWidth="2" />
            <circle cx="23" cy="16" r="4.5" fill="#4A4F63" stroke={INK} strokeWidth="2" />
          </g></g>
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- Fix-It Friends: friends, scenes, cards, builds

export function FriendArt({ friend, state = "idle", size = "100%" }: { friend: Friend; state?: MascotState; size?: number | string }) {
  switch (friend) {
    case "Bobbo":
      return <Bobbo state={state} size={size} />;
    case "Puff":
      return <Puff state={state} size={size} />;
    case "Hoot":
      return <Hoot state={state} size={size} />;
    case "Rumble":
      return <Rumble state={state} size={size} />;
    case "Zuzu":
      return <Zuzu state={state} size={size} />;
  }
}

/** The friend's toy bunny (feet at x, y): small enough that only the toy, never the friend, goes up the steps. */
function toyBunny(x: number, y: number, s: number) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="-4.5" cy="-24" rx="3.5" ry="9" fill="#F3D9E6" {...S} strokeWidth={2.5} />
      <ellipse cx="4.5" cy="-24" rx="3.5" ry="9" fill="#F3D9E6" {...S} strokeWidth={2.5} />
      <circle cx="0" cy="-9" r="9" fill="#F3D9E6" {...S} strokeWidth={2.5} />
      <circle cx="-3" cy="-10" r="1.4" fill={INK} />
      <circle cx="3" cy="-10" r="1.4" fill={INK} />
      <circle cx="0" cy="-6.5" r="1.3" fill="#FF8FA3" />
    </g>
  );
}

/** Card icons (problem cards): a picture of the problem itself; the one-word label is HTML beside it (for grown-ups). */
export function CardIcon({ p }: { p: Problem }) {
  switch (p) {
    case "high":
      return <g><path d="M8 86 H92" stroke={INK} strokeWidth="4" strokeLinecap="round" /><rect x="56" y="38" width="34" height="48" rx="3" fill={BL.wood} {...S} /><path d="M50 30 L73 14 L96 30 Z" fill="#FF7A6B" {...S} />{toyBunny(26, 86, 1)}<path d="M44 74 V44 M36 52 L44 42 L52 52" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></g>;
    case "cross":
      return <g><path d="M10 70 Q50 56 90 70 Q50 86 10 70 Z" fill={BL.water} {...S} /><rect x="8" y="46" width="26" height="12" rx="4" fill="#5AB4E8" {...S} /><path d="M60 34 l14 14 M74 34 l-14 14" stroke="#E5484D" strokeWidth="6" strokeLinecap="round" /></g>;
    case "wet":
      return <g>{[26, 50, 74].map((x, i) => <path key={x} d={`M${x} ${18 + i * 6} q-7 12 0 18 q7 -6 0 -18 Z`} fill={BL.water} {...S} strokeWidth={2.5} />)}<rect x="24" y="62" width="52" height="24" rx="4" fill="#FF9F43" {...S} /></g>;
    case "heavy":
      return <g><path d="M30 46 H70 L80 86 H20 Z" fill="#5A6B85" {...S} /><path d="M40 46 Q40 28 50 28 Q60 28 60 46" fill="none" stroke={INK} strokeWidth="6" /><path d="M14 92 H86" stroke={INK} strokeWidth="4" strokeLinecap="round" /></g>;
    case "falls":
      return <g transform="rotate(18 50 86)"><rect x="40" y="58" width="22" height="28" rx="3" fill="#FFD43B" {...S} /><rect x="34" y="30" width="34" height="28" rx="3" fill="#FF7A6B" {...S} /><rect x="30" y="6" width="42" height="24" rx="3" fill="#5AB4E8" {...S} /></g>;
    case "rolls":
      return <g><path d="M6 56 H62" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" /><circle cx="70" cy="66" r="13" fill="#FF6B8B" {...S} /><path d="M40 40 h14 M36 48 h12" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M76 84 q4 4 8 2" fill="none" stroke={INK} strokeWidth="3" /></g>;
    case "step":
      return <g><path d="M10 86 H48 V52 H90" fill="none" stroke={INK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" /><rect x="14" y="62" width="28" height="16" rx="4" fill="#FF7A6B" {...S} /><circle cx="20" cy="82" r="4" fill={INK} /><circle cx="36" cy="82" r="4" fill={INK} /></g>;
    case "sunny":
      return <g><circle cx="50" cy="48" r="18" fill="#FFD43B" {...S} />{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M${50 + Math.cos(a) * 26} ${48 + Math.sin(a) * 26} L${50 + Math.cos(a) * 36} ${48 + Math.sin(a) * 36}`} stroke={INK} strokeWidth="5" strokeLinecap="round" />; })}</g>;
    case "bumpy":
      return <g><path d="M8 70 l12 -14 12 14 12 -14 12 14 12 -14 12 14 12 -14" fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" /><rect x="30" y="74" width="16" height="16" fill="#4A4F63" {...S} /><rect x="58" y="74" width="16" height="16" fill="#4A4F63" {...S} /></g>;
    case "hard":
      return <g><rect x="18" y="56" width="64" height="26" rx="3" fill="#D9653B" {...S} /><path d="M22 62 H78" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" /><path d="M36 22 l6 14 M50 18 v16 M64 22 l-6 14" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g>;
    case "sags":
      return <g><path d="M12 44 Q50 76 88 44" fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" /><path d="M12 44 Q50 76 88 44" fill="none" stroke={BL.wood} strokeWidth="7" strokeLinecap="round" /><path d="M8 44 V86 M92 44 V86" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" /></g>;
  }
}
export const CardArt = ({ p }: { p: Problem }) => <Box><CardIcon p={p} /></Box>;

/** Build pictures (the fixes). */
export function FixIcon({ f }: { f: Fix }) {
  switch (f) {
    case "steps":
      // a staircase: blocks lined up on one side, each step a little higher (never a centred tower)
      return <g><rect x="10" y="62" width="80" height="24" rx="3" fill="#FF7A6B" {...S} /><rect x="36" y="38" width="54" height="24" rx="3" fill="#5AB4E8" {...S} /><rect x="62" y="14" width="28" height="24" rx="3" fill="#FFD43B" {...S} /><path d="M14 54 Q24 44 34 40 Q42 30 56 20" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="4 5" strokeLinecap="round" /><path d="M50 18 l7 1 -3 7" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g>;
    case "bridge":
      return <g><path d="M10 74 Q50 60 90 74 Q50 90 10 74 Z" fill={BL.water} {...S} /><rect x="6" y="54" width="88" height="12" rx="4" fill={BL.wood} {...S} /></g>;
    case "lid":
      return <g><rect x="18" y="52" width="64" height="34" rx="4" fill="#FF9F43" {...S} /><path d="M12 46 H88 V54 H12 Z" fill="#9ED8F7" {...S} /><path d="M42 34 q8 -14 16 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g>;
    case "wheels":
      return <g><rect x="18" y="38" width="64" height="30" rx="4" fill="#5A6B85" {...S} /><circle cx="32" cy="74" r="10" fill="#4A4F63" {...S} /><circle cx="68" cy="74" r="10" fill="#4A4F63" {...S} /><circle cx="32" cy="74" r="3" fill={BL.metal} /><circle cx="68" cy="74" r="3" fill={BL.metal} /></g>;
    case "widebase":
      return <g><rect x="10" y="66" width="80" height="20" rx="4" fill={BL.wood} {...S} /><rect x="36" y="42" width="28" height="24" rx="3" fill="#FF7A6B" {...S} /><rect x="40" y="22" width="20" height="20" rx="3" fill="#5AB4E8" {...S} /></g>;
    case "edge":
      return <g><path d="M8 62 H92" stroke={BL.woodDeep} strokeWidth="7" strokeLinecap="round" /><rect x="76" y="40" width="12" height="20" rx="3" fill="#FFD43B" {...S} /><circle cx="60" cy="50" r="10" fill="#FF6B8B" {...S} /><path d="M18 62 V86 M82 62 V86" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" /></g>;
    case "ramp":
      return <g><path d="M10 84 L70 50 H90 V84 Z" fill={BL.wood} {...S} /><path d="M70 50 V84" stroke={INK} strokeWidth="3" /><rect x="22" y="62" width="22" height="12" rx="4" fill="#FF7A6B" transform="rotate(-30 33 68)" {...S} /></g>;
    case "shade":
      return <g><path d="M10 38 L50 18 L90 38 Z" fill="#7BC86C" {...S} /><path d="M22 38 V82 M78 38 V82" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" /><rect x="30" y="66" width="40" height="8" rx="3" fill={BL.wood} {...S} /></g>;
    case "roundwheels":
      return <g><rect x="14" y="40" width="72" height="24" rx="4" fill="#FF7A6B" {...S} /><circle cx="30" cy="72" r="12" fill="#4A4F63" {...S} /><circle cx="70" cy="72" r="12" fill="#4A4F63" {...S} /><circle cx="30" cy="72" r="4" fill="#FFD43B" /><circle cx="70" cy="72" r="4" fill="#FFD43B" /></g>;
    case "cushion":
      return <g><path d="M14 50 Q50 38 86 50 Q90 64 86 76 Q50 86 14 76 Q10 64 14 50 Z" fill="#A98BE8" {...S} /><path d="M32 62 Q50 68 68 62" fill="none" stroke="#7D62C4" strokeWidth="3" strokeLinecap="round" /></g>;
    case "pillar":
      return <g><rect x="6" y="36" width="88" height="12" rx="4" fill={BL.wood} {...S} /><rect x="40" y="48" width="20" height="38" rx="3" fill="#5AB4E8" {...S} /><path d="M2 88 H98" stroke={INK} strokeOpacity="0.3" strokeWidth="3" /></g>;
  }
}
export const FixArt = ({ f }: { f: Fix }) => <Box><FixIcon f={f} /></Box>;

/**
 * A friend's problem scene (200 × 150): the friend beside their situation. `fixed` draws the build in place and the
 * friend celebrating. The friend is an HTML layer (Crew art), positioned by the board.
 */
export function ProblemProps({ p, fixed = false }: { p: Problem; fixed?: boolean }) {
  const ground = <><rect x="0" y="120" width="200" height="30" fill={BL.grass} /><path d="M0 120 H200" stroke={BL.grassDeep} strokeWidth="3" /></>;
  switch (p) {
    case "high":
      // a toy bunny on the grass below the play-house porch; fixed: block steps from the grass up to the porch, the bunny on top
      return <g>{ground}<rect x="126" y="80" width="70" height="40" fill={BL.wood} {...S} /><path d="M130 92 H192 M130 106 H192" stroke={BL.woodDeep} strokeWidth="2" /><rect x="150" y="44" width="42" height="36" rx="2" fill="#FFF3D6" {...S} /><path d="M146 46 L171 24 L196 46 Z" fill="#FF7A6B" {...S} /><rect x="164" y="58" width="14" height="22" rx="2" fill="#5AB4E8" {...S} />{fixed ? toyBunny(138, 80, 1) : toyBunny(108, 120, 1)}{fixed && <g className="bl-placed"><rect x="84" y="107" width="42" height="13" rx="2" fill="#FF7A6B" {...S} /><rect x="98" y="94" width="28" height="13" rx="2" fill="#5AB4E8" {...S} /><rect x="112" y="81" width="14" height="13" rx="2" fill="#FFD43B" {...S} /></g>}</g>;
    case "cross":
      // fixed: a plank bridge resting on the ground on both sides of the puddle
      return <g>{ground}<path d="M62 126 Q120 108 178 126 Q120 146 62 126 Z" fill={BL.water} {...S} /><g transform="translate(26 106)"><rect x="0" y="0" width="30" height="13" rx="5" fill="#5AB4E8" {...S} strokeWidth={2.5} /><circle cx="7" cy="15" r="4.5" fill="#4A4F63" /><circle cx="23" cy="15" r="4.5" fill="#4A4F63" /></g>{fixed && <g className="bl-placed"><rect x="54" y="110" width="132" height="10" rx="3" fill={BL.wood} {...S} /><path d="M62 115 q30 -2 60 0 q30 2 56 0" fill="none" stroke={BL.woodDeep} strokeWidth="2" /></g>}</g>;
    case "wet":
      // fixed: a waterproof lid on the toy box (the toys are inside)
      return <g>{ground}<g className="bl-rain">{[90, 116, 142, 168].map((x, i) => <path key={x} d={`M${x} ${16 + (i % 2) * 12} l-3 10`} stroke={BL.water} strokeWidth="4" strokeLinecap="round" />)}</g>{!fixed && <><circle cx="122" cy="80" r="8" fill="#FF6B8B" {...S} /><rect x="138" y="72" width="14" height="14" rx="3" fill="#5AB4E8" {...S} /></>}<rect x="104" y="84" width="70" height="36" rx="4" fill="#FF9F43" {...S} />{fixed && <g className="bl-placed"><rect x="100" y="74" width="78" height="10" rx="3" fill="#9ED8F7" {...S} /><path d="M131 74 q8 -10 16 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /></g>}</g>;
    case "heavy": {
      // a crate of blocks dragged along the ground; fixed: the crate rides on wheels that stand on the ground
      const up = fixed ? 16 : 0;
      return <g>{ground}<g transform={`translate(0 ${-up})`}><rect x="128" y="66" width="12" height="12" rx="2" fill="#FFD43B" {...S} /><rect x="146" y="62" width="14" height="16" rx="2" fill="#FF7A6B" {...S} /><rect x="164" y="68" width="10" height="10" rx="2" fill="#7BC86C" {...S} /><path d="M120 76 H180 L186 120 H114 Z" fill="#5A6B85" {...S} /><path d="M124 92 H182 M122 106 H184" stroke="#8E9BB0" strokeWidth="4" /></g><path d={`M96 92 L120 ${96 - up}`} stroke={INK} strokeWidth="5" strokeLinecap="round" />{fixed && <g className="bl-placed"><circle cx="130" cy="111" r="9" fill="#4A4F63" {...S} /><circle cx="170" cy="111" r="9" fill="#4A4F63" {...S} /><circle cx="130" cy="111" r="3" fill={BL.metal} /><circle cx="170" cy="111" r="3" fill={BL.metal} /></g>}</g>;
    }
    case "falls":
      return <g>{ground}<g transform={fixed ? "" : "rotate(14 158 120)"}><rect x={fixed ? 120 : 150} y={fixed ? 104 : 100} width={fixed ? 76 : 16} height={fixed ? 16 : 20} rx="3" fill={fixed ? BL.wood : "#FFD43B"} {...S} /><rect x="136" y="66" width="44" height={fixed ? 38 : 34} rx="3" fill="#FF7A6B" {...S} /><rect x="140" y="34" width="36" height="32" rx="3" fill="#5AB4E8" {...S} /></g></g>;
    case "rolls":
      // the ball at the table's edge; fixed: a little wall along the edge, the ball resting against it
      return <g>{ground}<path d="M96 70 H190" stroke={BL.woodDeep} strokeWidth="8" strokeLinecap="round" /><path d="M110 70 V120 M180 70 V120" stroke={BL.woodDeep} strokeWidth="6" /><circle cx={fixed ? 168 : 180} cy="54" r="12" fill="#FF6B8B" {...S} />{!fixed && <path d="M150 49 h14 M148 57 h12" stroke={INK} strokeWidth="3" strokeLinecap="round" />}{fixed && <g className="bl-placed"><rect x="182" y="50" width="9" height="16" rx="2" fill="#FFD43B" {...S} /></g>}</g>;
    case "step":
      // the toy train at a big step; fixed: a ramp from the ground up to the top of the step
      return <g>{ground}<path d="M130 120 V80 H200 V120 Z" fill="#E8D4A8" {...S} /><g transform={`translate(${fixed ? 36 : 70} 100)`}><rect x="0" y="0" width="44" height="18" rx="5" fill="#FF7A6B" {...S} strokeWidth={2.5} /><rect x="6" y="-12" width="14" height="12" rx="3" fill="#5AB4E8" {...S} strokeWidth={2} /><circle cx="10" cy="20" r="4.5" fill="#4A4F63" /><circle cx="34" cy="20" r="4.5" fill="#4A4F63" /></g>{fixed && <g className="bl-placed"><path d="M84 120 L130 80 L130 120 Z" fill={BL.wood} {...S} /></g>}</g>;
    case "sunny":
      // a bench in the hot sun; fixed: a shade roof on posts over the bench
      return <g>{ground}<g className="bl-sun"><circle cx="170" cy="28" r="16" fill="#FFD43B" {...S} />{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M${170 + Math.cos(a) * 22} ${28 + Math.sin(a) * 22} L${170 + Math.cos(a) * 30} ${28 + Math.sin(a) * 30}`} stroke={INK} strokeWidth="4" strokeLinecap="round" />; })}</g>{fixed && <g className="bl-placed"><path d="M26 100 V46 M114 100 V46" stroke={BL.woodDeep} strokeWidth="5" strokeLinecap="round" /><path d="M10 48 L70 24 L130 48 Z" fill="#7BC86C" {...S} /></g>}<rect x="20" y="100" width="100" height="10" rx="4" fill={BL.wood} {...S} /><path d="M30 110 V120 M110 110 V120" stroke={BL.woodDeep} strokeWidth="6" strokeLinecap="round" /></g>;
    case "bumpy":
      return <g>{ground}<rect x="100" y="78" width="74" height="24" rx="5" fill="#FF7A6B" {...S} />{fixed ? <><circle cx="114" cy="108" r="11" fill="#4A4F63" {...S} /><circle cx="160" cy="108" r="11" fill="#4A4F63" {...S} /></> : <><rect x="104" y="98" width="20" height="20" fill="#4A4F63" {...S} /><rect x="150" y="98" width="20" height="20" fill="#4A4F63" {...S} /></>}<path d="M100 88 L84 80" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g>;
    case "hard":
      // a hard brick seat; fixed: a soft cushion lying on top of it
      return <g>{ground}<rect x="40" y="96" width="90" height="24" rx="3" fill="#D9653B" {...S} /><path d="M44 102 H126" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" />{fixed && <g className="bl-placed"><path d="M40 96 Q42 84 85 84 Q128 84 130 96 Z" fill="#A98BE8" {...S} /><path d="M62 91 Q85 95 108 91" fill="none" stroke="#7D62C4" strokeWidth="2.5" strokeLinecap="round" /></g>}</g>;
    case "sags":
      return <g>{ground}<path d="M40 122 Q100 104 160 122 Q100 140 40 122 Z" fill={BL.water} {...S} /><rect x="16" y="82" width="26" height="38" rx="3" fill="#E8D4A8" {...S} /><rect x="158" y="82" width="26" height="38" rx="3" fill="#E8D4A8" {...S} /><path d={fixed ? "M20 80 Q100 80 180 80" : "M20 80 Q100 112 180 80"} fill="none" stroke={INK} strokeWidth="12" strokeLinecap="round" /><path d={fixed ? "M20 80 Q100 80 180 80" : "M20 80 Q100 112 180 80"} fill="none" stroke={BL.wood} strokeWidth="7" strokeLinecap="round" />{fixed && <rect x="90" y="86" width="20" height="34" rx="3" fill="#5AB4E8" {...S} />}</g>;
  }
}
/** Where the friend stands in each scene (percent of the scene box: left, bottom, width). */
export const FRIEND_AT: Record<Problem, { x: number; b: number; w: number }> = {
  high: { x: 2, b: 18, w: 28 }, cross: { x: 4, b: 20, w: 22 }, wet: { x: 14, b: 18, w: 28 }, heavy: { x: 26, b: 18, w: 28 },
  falls: { x: 16, b: 18, w: 30 }, rolls: { x: 14, b: 18, w: 30 }, step: { x: 6, b: 18, w: 26 }, sunny: { x: 22, b: 30, w: 26 },
  bumpy: { x: 14, b: 18, w: 30 }, hard: { x: 30, b: 33, w: 30 }, sags: { x: 0, b: 18, w: 20 },
};

// ---------------------------------------------------------------- Train Day

export function WheelIcon({ w }: { w: Wheel }) {
  if (w === "round") return <g><circle cx="50" cy="54" r="28" fill="#4A4F63" {...S} /><circle cx="50" cy="54" r="10" fill="#FFD43B" {...S} /></g>;
  if (w === "square") return <g><rect x="24" y="28" width="52" height="52" rx="3" fill="#4A4F63" {...S} /><circle cx="50" cy="54" r="10" fill="#FFD43B" {...S} /></g>;
  return <g><path d="M50 22 L82 80 H18 Z" fill="#4A4F63" {...S} /><circle cx="50" cy="60" r="9" fill="#FFD43B" {...S} /></g>;
}
export const WheelArt = ({ w }: { w: Wheel }) => <Box><WheelIcon w={w} /></Box>;

/**
 * The train car, built from the chosen parts (200 × 120): wheels, a roof, a load. `bad` lists rows whose part fails
 * (square wheels go bump-bump, a paper roof sags soggy, the load tips onto the car's padded floor).
 */
export function TrainCar({ wheel, roof, cargo, bad = [], theme = 0, cargoH = 4 }: { wheel: Wheel | null; roof: Material | null; cargo: readonly Piece[] | null; bad?: readonly string[]; theme?: number; cargoH?: number }) {
  // the load always fits under the roof: the tallest load of the row stands 34 units high at most (car top y 56, roof y 6–20)
  const cu = Math.min(6.5, 34 / Math.max(cargoH, 1));
  const wheelAt = (cx: number) =>
    wheel === "square" ? <rect x={cx - 11} y="92" width="22" height="22" rx="2" fill="#4A4F63" {...S} />
    : wheel === "triangle" ? <path d={`M${cx} 90 L${cx + 13} 114 H${cx - 13} Z`} fill="#4A4F63" {...S} />
    : wheel === "round" ? <g><circle cx={cx} cy="103" r="12" fill="#4A4F63" {...S} /><circle cx={cx} cy="103" r="4" fill="#FFD43B" /></g>
    : <circle cx={cx} cy="103" r="12" fill="none" stroke={INK} strokeOpacity="0.35" strokeWidth="3" strokeDasharray="5 4" />;
  return (
    <svg viewBox="0 0 200 124" className={`bl-art bl-traincar ${bad.map((b) => `bad-${b}`).join(" ")}`} aria-hidden="true">
      <path d="M0 116 H200" stroke="#8A5A33" strokeWidth="5" />
      <path d="M8 120 h14 M36 120 h14 M64 120 h14 M92 120 h14 M120 120 h14 M148 120 h14 M176 120 h14" stroke="#8A5A33" strokeWidth="4" />
      <g className="bl-car">
        <rect x="30" y="56" width="140" height="36" rx="6" fill="#FF7A6B" stroke={INK} strokeWidth="3" />
        <rect x="38" y="84" width="124" height="6" rx="3" fill="#FFB3A8" />
        <path d="M28 66 H18 M172 66 H182" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path d="M44 56 V18 M156 56 V18" stroke={BL.woodDeep} strokeWidth="4" strokeLinecap="round" />
        {roof ? <g transform={fitMaterial(roof, false, [36, 6, 164, 20], "stretch")}><g className="bl-roof"><MaterialShape m={roof} /></g></g> : <path d="M40 14 H160" stroke={INK} strokeOpacity="0.35" strokeWidth="4" strokeDasharray="8 6" />}
        {cargo && <g className="bl-cargo" style={{ transformOrigin: `${100 + (PIECE[cargo[0]!].w * cu) / 2}px 56px` }}><StackShape t={cargo} cx={100} y={56} u={cu} theme={theme} /></g>}
        <g className="bl-wheels">{wheelAt(60)}{wheelAt(140)}</g>
      </g>
    </svg>
  );
}
/** The little toy train engine that pulls the car on the lap. */
export function Engine() {
  return (
    <svg viewBox="0 0 120 124" className="bl-art bl-engine" aria-hidden="true">
      <rect x="10" y="50" width="80" height="42" rx="6" fill={BL.navy} stroke={INK} strokeWidth="3" />
      <rect x="54" y="22" width="36" height="30" rx="4" fill="#5AB4E8" stroke={INK} strokeWidth="3" />
      <rect x="20" y="30" width="14" height="22" rx="3" fill="#FFD43B" stroke={INK} strokeWidth="3" />
      <path d="M90 76 H108 L112 92 H90 Z" fill="#FFD43B" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="32" cy="103" r="12" fill="#4A4F63" stroke={INK} strokeWidth="3" />
      <circle cx="74" cy="103" r="12" fill="#4A4F63" stroke={INK} strokeWidth="3" />
      <circle cx="68" cy="36" r="4" fill="#fff" />
      <path d="M0 116 H120" stroke="#8A5A33" strokeWidth="5" />
    </svg>
  );
}

// ---------------------------------------------------------------- Block Town (round progress), background, sticker

/** The buildings of Block Town, one per item of the round. */
export function TownBuilding({ i }: { i: number }) {
  const c = ["#FF7A6B", "#5AB4E8", "#FFD43B", "#7BC86C", "#A98BE8", "#FF9F43", "#4FC1B5", "#FF6B8B"][i % 8]!;
  const kind = i % 4;
  return (
    <svg viewBox="0 0 100 100" className="bl-art" aria-hidden="true">
      {kind === 0 && <><rect x="20" y="44" width="60" height="46" rx="4" fill={c} {...S} /><path d="M14 46 L50 16 L86 46 Z" fill={BL.wood} {...S} /><rect x="42" y="64" width="16" height="26" rx="2" fill={BL.navy} {...S} /></>}
      {kind === 1 && <><rect x="26" y="20" width="48" height="70" rx="4" fill={c} {...S} /><rect x="36" y="30" width="12" height="12" rx="2" fill="#fff" {...S} strokeWidth={2} /><rect x="52" y="30" width="12" height="12" rx="2" fill="#fff" {...S} strokeWidth={2} /><rect x="36" y="52" width="12" height="12" rx="2" fill="#fff" {...S} strokeWidth={2} /><rect x="52" y="52" width="12" height="12" rx="2" fill="#fff" {...S} strokeWidth={2} /></>}
      {kind === 2 && <><rect x="14" y="58" width="72" height="32" rx="4" fill={c} {...S} /><rect x="30" y="30" width="40" height="28" rx="4" fill="#fff" {...S} /><rect x="40" y="12" width="20" height="18" rx="3" fill={c} {...S} /></>}
      {kind === 3 && <><path d="M20 90 V50 Q20 26 50 26 Q80 26 80 50 V90 Z" fill={c} {...S} /><path d="M38 90 V64 Q38 54 50 54 Q62 54 62 64 V90 Z" fill="#4A4F63" {...S} /></>}
    </svg>
  );
}

export function YardBackground() {
  return (
    <svg className="scene-bg bg bl-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="bl-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BL.sky} />
          <stop offset="1" stopColor={BL.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bl-sky)" />
      <g className="bl-drift">
        <path d="M240 150 q-40 0 -36 -30 q6 -26 40 -20 q14 -34 56 -26 q30 -10 46 20 q40 0 38 30 q-2 26 -40 26 Z" fill="#fff" opacity="0.9" />
        <path d="M1220 120 q-34 0 -30 -26 q6 -22 34 -18 q12 -28 48 -22 q26 -8 40 18 q34 0 32 26 q-2 22 -34 22 Z" fill="#fff" opacity="0.9" />
      </g>
      <path d="M0 520 C300 480 600 500 900 520 C1200 540 1400 490 1600 500 V900 H0 Z" fill="#A8DC8C" />
      {/* the yard fence */}
      {Array.from({ length: 17 }, (_, i) => <rect key={i} x={i * 100 + 20} y="440" width="50" height="120" rx="10" fill="#F4E2C2" stroke={INK} strokeWidth="5" />)}
      <rect x="0" y="470" width="1600" height="22" fill="#E8D0A8" stroke={INK} strokeWidth="5" />
      <path d="M0 600 C300 570 600 590 900 600 C1200 610 1400 580 1600 590 V900 H0 Z" fill={BL.grass} />
      {/* the soft foam play mat */}
      <path d="M180 900 L330 660 H1270 L1420 900 Z" fill={BL.mat} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M560 660 L480 900 M800 660 V900 M1040 660 L1120 900 M260 780 H1340" stroke={BL.matDeep} strokeWidth="5" />
      {/* a few foam blocks lying about */}
      <rect x="120" y="760" width="90" height="90" rx="14" fill="#FFD43B" stroke={INK} strokeWidth="6" />
      <rect x="1410" y="740" width="120" height="60" rx="12" fill="#A98BE8" stroke={INK} strokeWidth="6" />
      <circle cx="1480" cy="700" r="40" fill="#FF6B8B" stroke={INK} strokeWidth="6" />
    </svg>
  );
}

export function BlockBuilderSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Block Builder sticker: a three-block tower, big at the bottom, wearing Brix's yellow hard hat">
      <circle cx="120" cy="120" r="114" fill={BL.navy} stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="88" fill="#E4EBF3" stroke={INK} strokeWidth="4" />
      <rect x="66" y="146" width="108" height="40" rx="10" fill="#FF7A6B" stroke={INK} strokeWidth="5" />
      <rect x="84" y="112" width="72" height="34" rx="8" fill="#5AB4E8" stroke={INK} strokeWidth="5" />
      <rect x="100" y="84" width="40" height="28" rx="7" fill="#FFD43B" stroke={INK} strokeWidth="5" />
      <path d="M92 84 C92 58 104 48 120 48 C136 48 148 58 148 84 Z" fill={BL.hat} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M84 86 Q120 76 156 86" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <rect x="114" y="50" width="12" height="32" rx="5" fill="#F0B91C" stroke={INK} strokeWidth="3" />
      <path id="bl-arc" d="M14.7 132 A106 106 0 0 0 225.3 132" fill="none" />
      <text className="bl-sticker-text" fill="#fff"><textPath href="#bl-arc" startOffset="50%" textAnchor="middle">BLOCK BUILDER</textPath></text>
    </svg>
  );
}

/** The skin's ObjectArt (used only by generic runner pieces): a small foam block. */
export function BlockIcon({ kind: _kind }: { kind: string }) {
  return <PieceArt p="M" u={30} />;
}
export function BrixMascot({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) {
  return <Brix state={state} talking={talking} size={size ?? "100%"} />;
}
export function NoBasket() {
  return <span aria-hidden="true" />;
}

/** Any option picture by its art key (towers are drawn by the boards, which know the item's scale). */
export function OptionArt({ art, u }: { art: string | undefined; u?: number }) {
  const k = (art ?? "").split("~")[0];
  if (k === "t") return <TowerPic t={towerOf(art)} fit={fitOf([towerOf(art)])} />;
  if (k === "p") return <PieceArt p={pieceOf(art)} u={u} />;
  if (k === "s") return <ThingArt thing={thingOf(art)} />;
  if (k === "m") return <MaterialArt m={materialOf(art)} big={isBigArt(art)} />;
  if (k === "c") return <CardArt p={cardOf(art)} />;
  if (k === "x") return <FixArt f={fixOf(art)} />;
  if (k === "w") return <WheelArt w={wheelOf(art)} />;
  if (k === "bin") return <BinIcon bin={(art ?? "").endsWith("rollers") ? "rollers" : "stackers"} />;
  return <PieceArt p="S" />;
}
