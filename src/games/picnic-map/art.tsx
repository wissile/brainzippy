import { INK } from "../../characters/palette";
import {
  clothesOf, goOf, lmOf, placeOf, posOf, thingOf, viewOfArt,
  type Clothes, type Goer, type Landmark, type PicnicThing, type Place, type Pos, type Spot, type View, type Weather,
} from "./generator";

/**
 * Original art for Yonder's Picnic Map. Critter Crew style: ink outlines, flat bright fills, soft white highlights.
 * Every park landmark is drawn twice: from the ground (side view, Yonder's view) and from up high (top view, Zephy's
 * view), in the same 100 × 100 box, so a map can flip between the two without anything moving. No text in the art
 * except the sticker rim; no picture carries a label that gives an answer away; nothing resembles a real park or brand.
 */
export const PM = {
  sky: "#CFEFFF",
  skyLow: "#EAF8FF",
  grass: "#8FCB6A",
  grassLight: "#A8DC8C",
  grassDeep: "#5FA548",
  leaf: "#4FB25F",
  leafLight: "#7ACB83",
  water: "#5AB4E8",
  waterLight: "#9ED8F7",
  wood: "#B07A48",
  woodDeep: "#7E512F",
  sand: "#F4D27A",
  sandDeep: "#D9AE4E",
  metal: "#C9D3E0",
  red: "#E5484D",
  cloth: "#F3E7D3",
} as const;
const S = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const Eye = ({ x, y, r = 3.2 }: { x: number; y: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={INK} />
    <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.35} fill="#fff" />
  </g>
);
const Box = ({ children, label, className = "" }: { children: React.ReactNode; label?: string; className?: string }) => (
  <svg viewBox="0 0 100 100" className={`pm-art ${className}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
    {children}
  </svg>
);

// ---------------------------------------------------------------- landmarks from the ground (side view)

export function LandmarkSide({ lm }: { lm: Landmark }) {
  switch (lm) {
    case "tree":
      return (
        <g>
          <ellipse cx="50" cy="92" rx="26" ry="4" fill="rgba(43,33,64,0.18)" />
          <path d="M44 92 C46 76 45 64 46 52 H55 C56 64 55 76 57 92 Z" fill={PM.wood} {...S} />
          <circle cx="50" cy="34" r="28" fill={PM.leaf} {...S} />
          <circle cx="40" cy="26" r="9" fill={PM.leafLight} />
          <circle cx="62" cy="40" r="5" fill={PM.leafLight} />
        </g>
      );
    case "pond":
      return (
        <g>
          <path d="M6 76 C20 66 80 66 94 76 C86 86 14 86 6 76 Z" fill={PM.water} {...S} />
          <path d="M22 76 h14 M54 78 h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="44" cy="73" rx="8" ry="2.6" fill={PM.leafLight} stroke={INK} strokeWidth="2" />
          <ellipse cx="68" cy="74" rx="7" ry="2.4" fill={PM.leafLight} stroke={INK} strokeWidth="2" />
          {[14, 20, 82, 88].map((x, i) => <path key={i} d={`M${x} 74 Q${x - 2} 52 ${x + 3} 40`} fill="none" stroke={PM.grassDeep} strokeWidth="3.5" strokeLinecap="round" />)}
          <ellipse cx="17" cy="44" rx="3" ry="8" fill="#8C5E36" stroke={INK} strokeWidth="2.5" />
          <ellipse cx="85" cy="44" rx="3" ry="8" fill="#8C5E36" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "slide":
      return (
        <g>
          <path d="M18 90 V30 M32 90 V30" stroke={PM.woodDeep} strokeWidth="5" strokeLinecap="round" />
          {[40, 52, 64, 76].map((y) => <path key={y} d={`M18 ${y} H32`} stroke={PM.woodDeep} strokeWidth="4" strokeLinecap="round" />)}
          <path d="M16 30 H36 V36 H16 Z" fill={PM.wood} {...S} />
          <path d="M34 30 C52 32 66 70 92 84 L92 92 C62 80 50 44 34 38 Z" fill="#FFB347" {...S} />
          <path d="M40 36 C54 42 64 70 86 82" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.8" />
        </g>
      );
    case "table":
      return (
        <g>
          <ellipse cx="50" cy="92" rx="40" ry="4" fill="rgba(43,33,64,0.15)" />
          <path d="M28 48 L18 90 M72 48 L82 90" stroke={PM.woodDeep} strokeWidth="6" strokeLinecap="round" />
          <rect x="8" y="40" width="84" height="10" rx="3" fill={PM.wood} {...S} />
          <rect x="4" y="66" width="22" height="7" rx="2" fill={PM.wood} {...S} />
          <rect x="74" y="66" width="22" height="7" rx="2" fill={PM.wood} {...S} />
        </g>
      );
    case "sandpit":
      return (
        <g>
          <path d="M14 66 C30 50 70 50 86 66 Z" fill={PM.sand} {...S} />
          <rect x="8" y="66" width="84" height="22" rx="3" fill={PM.wood} {...S} />
          <path d="M8 76 H92" stroke={PM.woodDeep} strokeWidth="2.5" />
          <path d="M64 44 L72 62" stroke={PM.red} strokeWidth="4" strokeLinecap="round" />
          <path d="M60 38 L68 44 L64 48 Z" fill={PM.red} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case "bridge":
      return (
        <g>
          <path d="M4 84 C30 78 70 78 96 84 V94 H4 Z" fill={PM.water} {...S} />
          <path d="M8 74 C30 44 70 44 92 74" fill="none" stroke={PM.woodDeep} strokeWidth="10" strokeLinecap="round" />
          <path d="M8 74 C30 44 70 44 92 74" fill="none" stroke={PM.wood} strokeWidth="5" strokeLinecap="round" />
          {[24, 38, 50, 62, 76].map((x, i) => <path key={i} d={`M${x} ${[60, 52, 50, 52, 60][i]} V${[44, 36, 34, 36, 44][i]}`} stroke={PM.woodDeep} strokeWidth="3.5" strokeLinecap="round" />)}
          <path d="M18 50 C34 30 66 30 82 50" fill="none" stroke={PM.woodDeep} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
  }
}

// ---------------------------------------------------------------- landmarks from up high (top view)

export function LandmarkTop({ lm }: { lm: Landmark }) {
  switch (lm) {
    case "tree":
      // only the top of the leaves shows from above: a big round crown
      return (
        <g>
          <circle cx="53" cy="53" r="38" fill="rgba(43,33,64,0.18)" />
          <path d="M50 12 C66 10 80 18 86 32 C94 44 90 62 84 72 C76 86 60 92 46 88 C30 86 16 76 12 60 C8 44 16 26 30 18 C36 14 42 12 50 12 Z" fill={PM.leaf} {...S} />
          <circle cx="36" cy="34" r="10" fill={PM.leafLight} />
          <circle cx="62" cy="58" r="8" fill={PM.leafLight} opacity="0.8" />
          <circle cx="50" cy="50" r="5" fill="#3E9A4E" />
        </g>
      );
    case "pond":
      return (
        <g>
          <path d="M20 30 C34 12 70 14 82 30 C94 46 88 74 70 82 C52 90 26 86 16 70 C8 56 10 42 20 30 Z" fill={PM.water} {...S} />
          <path d="M30 40 q8 -4 16 0 M54 66 q8 -4 16 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
          <path d="M60 36 a9 9 0 1 0 8 4 l-8 4 Z" fill={PM.leafLight} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M32 62 a7 7 0 1 0 7 3 l-7 3 Z" fill={PM.leafLight} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case "slide":
      // long and thin from above, steps at one end
      return (
        <g>
          <rect x="36" y="6" width="28" height="22" rx="3" fill={PM.wood} {...S} />
          {[12, 18, 24].map((y) => <path key={y} d={`M40 ${y} H60`} stroke={PM.woodDeep} strokeWidth="3" strokeLinecap="round" />)}
          <path d="M40 28 H60 V90 C60 94 40 94 40 90 Z" fill="#FFB347" {...S} />
          <path d="M50 32 V86" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case "table":
      // the table top with a seat on each side
      return (
        <g>
          <rect x="14" y="10" width="14" height="80" rx="3" fill={PM.wood} {...S} />
          <rect x="72" y="10" width="14" height="80" rx="3" fill={PM.wood} {...S} />
          <rect x="34" y="8" width="32" height="84" rx="3" fill={PM.wood} {...S} />
          {[44, 56].map((x) => <path key={x} d={`M${x} 10 V90`} stroke={PM.woodDeep} strokeWidth="2.5" />)}
        </g>
      );
    case "sandpit":
      return (
        <g>
          <rect x="10" y="10" width="80" height="80" rx="4" fill={PM.wood} {...S} />
          <rect x="20" y="20" width="60" height="60" rx="3" fill={PM.sand} {...S} strokeWidth={3} />
          <circle cx="40" cy="42" r="2" fill={PM.sandDeep} /><circle cx="60" cy="58" r="2" fill={PM.sandDeep} /><circle cx="48" cy="66" r="2" fill={PM.sandDeep} />
          <path d="M54 30 L70 46" stroke={PM.red} strokeWidth="4" strokeLinecap="round" />
          <path d="M48 24 L58 28 L54 34 Z" fill={PM.red} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case "bridge":
      return (
        <g>
          <path d="M0 30 C30 36 70 24 100 30 V70 C70 64 30 76 0 70 Z" fill={PM.water} {...S} />
          <rect x="34" y="12" width="32" height="76" rx="3" fill={PM.wood} {...S} />
          {[24, 36, 48, 60, 72].map((y) => <path key={y} d={`M34 ${y} H66`} stroke={PM.woodDeep} strokeWidth="2.5" />)}
        </g>
      );
  }
}

export function LandmarkArt({ lm, view, label }: { lm: Landmark; view: View; label?: string }) {
  return <Box label={label} className={`pm-lm is-${view}`}>{view === "sky" ? <LandmarkTop lm={lm} /> : <LandmarkSide lm={lm} />}</Box>;
}

// ---------------------------------------------------------------- picnic things

export function ThingShape({ thing }: { thing: PicnicThing }) {
  switch (thing) {
    case "basket":
      return (
        <g>
          <path d="M26 46 C26 18 74 18 74 46" fill="none" stroke={PM.woodDeep} strokeWidth="6" strokeLinecap="round" />
          <path d="M14 44 H86 L78 84 H22 Z" fill="#D9A35F" {...S} />
          <path d="M18 58 H82 M20 70 H80" stroke={PM.woodDeep} strokeWidth="2.5" />
          <path d="M14 44 H86 V50 H14 Z" fill={PM.red} stroke={INK} strokeWidth="3" />
          <path d="M26 44 V50 M42 44 V50 M58 44 V50 M74 44 V50" stroke="#fff" strokeWidth="3" />
        </g>
      );
    case "ball":
      return (
        <g>
          <circle cx="50" cy="52" r="34" fill="#FFD43B" {...S} />
          <path d="M18 44 C36 54 64 54 82 44 M24 72 C40 62 60 62 76 72" fill="none" stroke={PM.red} strokeWidth="6" />
          <circle cx="50" cy="52" r="34" fill="none" {...S} />
          <circle cx="38" cy="34" r="6" fill="#fff" opacity="0.7" />
        </g>
      );
    case "teddy":
      return (
        <g>
          <circle cx="32" cy="24" r="9" fill="#C98A5C" {...S} />
          <circle cx="68" cy="24" r="9" fill="#C98A5C" {...S} />
          <ellipse cx="50" cy="70" rx="24" ry="22" fill="#C98A5C" {...S} />
          <circle cx="50" cy="38" r="20" fill="#C98A5C" {...S} />
          <ellipse cx="50" cy="44" rx="8" ry="6" fill="#F1D3B0" />
          <circle cx="50" cy="42" r="2.6" fill={INK} />
          <Eye x={42} y={34} r={2.8} /><Eye x={58} y={34} r={2.8} />
          <ellipse cx="50" cy="72" rx="11" ry="10" fill="#F1D3B0" />
        </g>
      );
    case "cup":
      return (
        <g>
          <path d="M70 40 C86 40 86 66 68 64" fill="none" stroke={INK} strokeWidth="5" />
          <path d="M24 26 H74 L68 84 H30 Z" fill="#4D96FF" {...S} />
          <path d="M28 40 H70" stroke="#fff" strokeWidth="4" opacity="0.8" />
          <circle cx="49" cy="60" r="7" fill="#FFD43B" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "kite":
      return (
        <g>
          <path d="M50 70 C42 80 58 84 50 94" fill="none" stroke={INK} strokeWidth="2.5" />
          <path d="M44 82 l-6 -3 l1 6 Z M56 90 l6 -3 l-1 6 Z" fill={PM.red} stroke={INK} strokeWidth="2" />
          <path d="M50 6 L80 36 L50 70 L20 36 Z" fill="#8E6CEF" {...S} />
          <path d="M50 6 L50 70 M20 36 L80 36" stroke="#fff" strokeWidth="2.5" />
          <path d="M50 6 L80 36 L50 36 Z" fill="#FF8FB1" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case "apple":
      return (
        <g>
          <path d="M50 30 C34 20 16 30 18 52 C20 74 36 88 50 82 C64 88 80 74 82 52 C84 30 66 20 50 30 Z" fill={PM.red} {...S} />
          <path d="M50 30 C50 22 52 16 56 12" stroke={PM.woodDeep} strokeWidth="4" strokeLinecap="round" />
          <path d="M54 20 C62 12 74 14 76 18 C70 24 60 24 54 20 Z" fill={PM.leaf} stroke={INK} strokeWidth="2.5" />
          <ellipse cx="34" cy="44" rx="5" ry="8" fill="#fff" opacity="0.5" />
        </g>
      );
    case "sandwich":
      return (
        <g>
          <path d="M12 74 L50 22 L88 74 Z" fill="#F6E2B3" {...S} />
          <path d="M16 68 L50 30 L84 68" fill="none" stroke={PM.leaf} strokeWidth="5" strokeLinejoin="round" />
          <path d="M12 74 L88 74 L88 82 L12 82 Z" fill="#E8C98A" {...S} />
        </g>
      );
    case "cake":
      return (
        <g>
          <rect x="18" y="46" width="64" height="38" rx="5" fill="#FFC9DE" {...S} />
          <path d="M18 56 C26 64 34 50 42 58 C50 66 58 50 66 58 C74 66 80 56 82 54" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <rect x="46" y="24" width="8" height="22" rx="2" fill="#4D96FF" stroke={INK} strokeWidth="2.5" />
          <path d="M50 10 C56 16 54 22 50 22 C46 22 44 16 50 10 Z" fill="#FFB347" stroke={INK} strokeWidth="2" />
        </g>
      );
  }
}
export const ThingArt = ({ thing, label }: { thing: PicnicThing; label?: string }) => <Box label={label}><ThingShape thing={thing} /></Box>;

// ---------------------------------------------------------------- position scenes (Where's the Basket?)

/** Where a thing sits in a 100 × 100 position scene: centre and size. Also the put board's spot centres (in %). */
export const POS_XY: Record<Spot, Partial<Record<Pos, { x: number; y: number; s: number }>>> = {
  table: { on: { x: 36, y: 22, s: 38 }, under: { x: 36, y: 74, s: 34 }, next: { x: 84, y: 74, s: 32 } },
  bench: { on: { x: 36, y: 41, s: 32 }, under: { x: 36, y: 80, s: 26 }, next: { x: 84, y: 74, s: 32 } },
  // behind the tree: centred on the trunk, so it peeks out on both sides; behind the bush: peeking out from the bush's
  // side at ground level (never sitting on top of it, which would read as "on")
  tree: { behind: { x: 48, y: 76, s: 40 }, front: { x: 46, y: 80, s: 36 }, next: { x: 84, y: 78, s: 32 } },
  bush: { behind: { x: 62, y: 74, s: 34 }, front: { x: 34, y: 78, s: 36 }, next: { x: 85, y: 78, s: 32 } },
};
/** The spot (landmark) drawn from the side, room left on one side for "next to". */
export function SpotShape({ spot }: { spot: Spot }) {
  switch (spot) {
    case "table":
      return (
        <g>
          <ellipse cx="36" cy="94" rx="32" ry="3.5" fill="rgba(43,33,64,0.16)" />
          <path d="M18 48 L8 92 M54 48 L64 92" stroke={PM.woodDeep} strokeWidth="6" strokeLinecap="round" />
          <rect x="2" y="41" width="68" height="9" rx="3" fill={PM.wood} {...S} />
        </g>
      );
    case "bench":
      return (
        <g>
          <ellipse cx="36" cy="94" rx="32" ry="3.5" fill="rgba(43,33,64,0.16)" />
          <path d="M10 26 V58 M62 26 V58" stroke={PM.woodDeep} strokeWidth="5" strokeLinecap="round" />
          <rect x="4" y="22" width="64" height="8" rx="3" fill={PM.wood} {...S} />
          <rect x="4" y="34" width="64" height="7" rx="3" fill={PM.wood} {...S} />
          <path d="M12 62 V92 M60 62 V92" stroke={PM.woodDeep} strokeWidth="5" strokeLinecap="round" />
          <rect x="2" y="58" width="68" height="8" rx="3" fill={PM.wood} {...S} />
        </g>
      );
    case "tree":
      return (
        <g>
          <ellipse cx="46" cy="94" rx="26" ry="3.5" fill="rgba(43,33,64,0.16)" />
          <path d="M40 94 C42 78 41 64 42 50 H54 C55 64 54 78 56 94 Z" fill={PM.wood} {...S} />
          <circle cx="48" cy="30" r="27" fill={PM.leaf} {...S} />
          <circle cx="38" cy="22" r="8" fill={PM.leafLight} />
        </g>
      );
    case "bush":
      return (
        <g transform="translate(-3 11) scale(0.88)">
          <path d="M8 92 C2 74 12 60 24 62 C26 48 42 44 50 54 C58 46 74 52 72 66 C80 70 78 88 70 92 Z" fill={PM.leaf} {...S} />
          <circle cx="26" cy="72" r="5" fill={PM.leafLight} /><circle cx="52" cy="64" r="4" fill={PM.leafLight} />
          <circle cx="40" cy="80" r="3" fill="#FF8FB1" stroke={INK} strokeWidth="1.5" /><circle cx="62" cy="76" r="3" fill="#FF8FB1" stroke={INK} strokeWidth="1.5" />
        </g>
      );
  }
}
const ThingAt = ({ thing, x, y, s }: { thing: PicnicThing; x: number; y: number; s: number }) => (
  <g transform={`translate(${x - s / 2} ${y - s / 2}) scale(${s / 100})`}><ThingShape thing={thing} /></g>
);
/** A soft shadow on the ground under a thing (it stands on the grass, not floating). */
const Shadow = ({ x, y, s }: { x: number; y: number; s: number }) => <ellipse cx={x} cy={Math.min(97, y + s * 0.44)} rx={s * 0.42} ry="2.6" fill="rgba(43,33,64,0.22)" />;
/**
 * One position picture: the spot and Bobbo's thing. Behind: drawn first, so the trunk or the bush hides part of it
 * (it peeks out); in front: drawn last, a little bigger (closer to you) and covering part of the spot; next to:
 * beside it, touching nothing.
 */
export function PosScene({ spot, pos, thing }: { spot: Spot; pos: Pos | null; thing: PicnicThing }) {
  const at = pos ? POS_XY[spot][pos] : undefined;
  const behind = pos === "behind";
  return (
    <Box className="pm-pos">
      <path d="M0 94 H100 V100 H0 Z" fill={PM.grassDeep} opacity="0.35" />
      {at && behind && <><Shadow {...at} /><ThingAt thing={thing} {...at} /></>}
      <SpotShape spot={spot} />
      {at && !behind && <>{pos !== "on" && <Shadow {...at} />}<ThingAt thing={thing} {...at} /></>}
    </Box>
  );
}

// ---------------------------------------------------------------- Land, Water, Sky

export function GoerShape({ g }: { g: Goer }) {
  switch (g) {
    case "car":
      return (
        <g>
          <path d="M10 66 V54 C10 50 14 48 18 48 L28 34 H64 L76 48 H84 C88 48 90 52 90 56 V66 Z" fill={PM.red} {...S} />
          <path d="M32 38 H48 V48 H25 Z M52 38 H62 L71 48 H52 Z" fill={PM.waterLight} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="28" cy="68" r="9" fill={INK} /><circle cx="28" cy="68" r="4" fill={PM.metal} />
          <circle cx="72" cy="68" r="9" fill={INK} /><circle cx="72" cy="68" r="4" fill={PM.metal} />
        </g>
      );
    case "bus":
      return (
        <g>
          <rect x="6" y="28" width="88" height="42" rx="7" fill="#FFD43B" {...S} />
          {[14, 34, 54].map((x) => <rect key={x} x={x} y="36" width="16" height="13" rx="2" fill={PM.waterLight} stroke={INK} strokeWidth="2.5" />)}
          <rect x="74" y="36" width="14" height="26" rx="2" fill={PM.waterLight} stroke={INK} strokeWidth="2.5" />
          <circle cx="24" cy="72" r="8" fill={INK} /><circle cx="24" cy="72" r="3.5" fill={PM.metal} />
          <circle cx="74" cy="72" r="8" fill={INK} /><circle cx="74" cy="72" r="3.5" fill={PM.metal} />
        </g>
      );
    case "train":
      return (
        <g>
          <path d="M4 82 H96" stroke={PM.woodDeep} strokeWidth="4" />
          {[12, 30, 48, 66, 84].map((x) => <path key={x} d={`M${x} 78 V86`} stroke={PM.woodDeep} strokeWidth="3" />)}
          <rect x="8" y="40" width="56" height="30" rx="4" fill="#4D96FF" {...S} />
          <rect x="50" y="24" width="26" height="46" rx="4" fill="#4D96FF" {...S} />
          <rect x="56" y="30" width="14" height="12" rx="2" fill={PM.waterLight} stroke={INK} strokeWidth="2.5" />
          <rect x="16" y="28" width="10" height="12" fill={INK} />
          <rect x="74" y="50" width="16" height="20" rx="3" fill="#2B6FD6" {...S} />
          {[20, 40, 62, 82].map((x) => <circle key={x} cx={x} cy="74" r="6" fill={INK} />)}
        </g>
      );
    case "bike":
      return (
        <g>
          <circle cx="24" cy="66" r="16" fill="none" stroke={INK} strokeWidth="5" />
          <circle cx="76" cy="66" r="16" fill="none" stroke={INK} strokeWidth="5" />
          <path d="M24 66 L42 40 L66 40 L76 66 M42 40 L52 66 L66 40 M52 66 L24 66" fill="none" stroke="#2EC4B6" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M36 34 H48 M62 28 L66 40 M58 28 H70" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "boat":
      return (
        <g>
          <path d="M6 64 C30 58 70 58 94 64" fill="none" stroke={PM.water} strokeWidth="5" strokeLinecap="round" />
          <path d="M12 54 H88 L76 74 H24 Z" fill={PM.red} {...S} />
          <rect x="34" y="34" width="32" height="20" rx="3" fill="#fff" {...S} />
          <circle cx="44" cy="44" r="4" fill={PM.waterLight} stroke={INK} strokeWidth="2" /><circle cx="56" cy="44" r="4" fill={PM.waterLight} stroke={INK} strokeWidth="2" />
          <rect x="44" y="20" width="10" height="14" fill="#FFD43B" {...S} />
        </g>
      );
    case "sailboat":
      return (
        <g>
          <path d="M50 10 V64" stroke={INK} strokeWidth="4" />
          <path d="M53 14 L84 58 H53 Z" fill="#fff" {...S} />
          <path d="M47 22 L22 58 H47 Z" fill="#FFD43B" {...S} />
          <path d="M14 64 H86 L76 80 H24 Z" fill="#4D96FF" {...S} />
        </g>
      );
    case "plane":
      return (
        <g>
          <path d="M8 52 C8 44 18 42 30 42 H78 C90 42 94 48 94 52 C94 56 90 60 78 60 H30 C18 60 8 58 8 52 Z" fill="#fff" {...S} />
          <path d="M40 46 L56 16 H66 L60 46 Z M44 58 L58 84 H68 L62 58 Z" fill="#4D96FF" {...S} />
          <path d="M14 46 L8 28 H18 L26 42 Z" fill="#4D96FF" {...S} />
          {[66, 74, 82].map((x) => <circle key={x} cx={x} cy="50" r="3" fill={PM.waterLight} stroke={INK} strokeWidth="1.8" />)}
        </g>
      );
    case "balloon":
      return (
        <g>
          <path d="M50 8 C76 8 88 28 84 46 C80 62 62 70 58 76 H42 C38 70 20 62 16 46 C12 28 24 8 50 8 Z" fill="#FF8FB1" {...S} />
          <path d="M50 8 C38 24 38 56 46 76 M50 8 C62 24 62 56 54 76" fill="none" stroke={INK} strokeWidth="2.5" />
          <path d="M28 26 C40 30 60 30 72 26" fill="none" stroke="#FFD43B" strokeWidth="5" />
          <path d="M42 76 L40 84 M58 76 L60 84" stroke={INK} strokeWidth="2.5" />
          <rect x="38" y="84" width="24" height="12" rx="2" fill={PM.wood} {...S} />
        </g>
      );
    case "kite":
      return <ThingShape thing="kite" />;
    case "fish":
      return (
        <g>
          <path d="M14 50 C28 28 62 26 76 46 L92 32 V68 L76 54 C62 74 28 72 14 50 Z" fill="#FFB347" {...S} />
          <path d="M44 36 C48 44 48 56 44 64" fill="none" stroke={INK} strokeWidth="2.5" />
          <Eye x={28} y={46} r={3.5} />
        </g>
      );
    case "duck":
      return (
        <g>
          <path d="M14 56 C14 44 24 42 30 48 C40 42 64 42 76 50 C86 58 82 78 64 80 H32 C18 80 12 70 14 56 Z" fill="#fff" {...S} />
          <path d="M34 56 C46 50 62 52 66 62 C58 70 42 70 34 64 Z" fill="#E7E2D6" stroke={INK} strokeWidth="2.5" />
          <path d="M66 48 C64 32 72 22 82 24 C92 26 94 38 88 48 Z" fill="#fff" {...S} />
          <path d="M86 32 L98 36 L88 42 Z" fill="#FFB347" {...S} strokeWidth={2.5} />
          <Eye x={82} y={32} />
          <path d="M34 80 L30 90 M54 80 L56 90" stroke="#FFB347" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "penguin":
      return (
        <g>
          <path d="M50 8 C68 8 74 28 74 46 C74 70 68 88 50 88 C32 88 26 70 26 46 C26 28 32 8 50 8 Z" fill="#3A3550" {...S} />
          <path d="M50 26 C62 26 64 40 64 52 C64 70 60 82 50 82 C40 82 36 70 36 52 C36 40 38 26 50 26 Z" fill="#fff" />
          <path d="M26 44 C16 52 14 64 18 70 C24 66 28 58 28 52 Z M74 44 C84 52 86 64 82 70 C76 66 72 58 72 52 Z" fill="#3A3550" {...S} strokeWidth={3} />
          <path d="M44 24 L56 24 L50 32 Z" fill="#FFB347" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="43" cy="18" r="3" fill="#fff" /><circle cx="43" cy="18" r="1.6" fill={INK} />
          <circle cx="57" cy="18" r="3" fill="#fff" /><circle cx="57" cy="18" r="1.6" fill={INK} />
          <path d="M38 88 h10 M52 88 h10" stroke="#FFB347" strokeWidth="5" strokeLinecap="round" />
        </g>
      );
    case "frog":
      return (
        <g>
          <path d="M18 82 C8 70 14 56 26 54 L74 54 C86 56 92 70 82 82 Z" fill="#6BCB77" {...S} />
          <circle cx="34" cy="44" r="12" fill="#6BCB77" {...S} />
          <circle cx="66" cy="44" r="12" fill="#6BCB77" {...S} />
          <Eye x={34} y={44} r={4.5} /><Eye x={66} y={44} r={4.5} />
          <path d="M36 68 Q50 76 64 68" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M14 84 C20 78 28 80 30 86 M86 84 C80 78 72 80 70 86" fill="none" stroke={INK} strokeWidth="3" />
        </g>
      );
  }
}
export const GoerArt = ({ g }: { g: Goer }) => <Box><GoerShape g={g} /></Box>;

/** Land, water and sky: different shapes as well as colours (a hill with a road; waves; a cloud and the sun). */
export function PlaceShape({ place }: { place: Place }) {
  switch (place) {
    case "land":
      return (
        <g>
          <rect x="4" y="4" width="92" height="92" rx="14" fill="#DDF3CF" stroke={INK} strokeWidth="3" />
          <path d="M4 58 C26 40 60 44 96 54 V82 C96 90 90 96 82 96 H18 C10 96 4 90 4 82 Z" fill={PM.grass} stroke={INK} strokeWidth="3" />
          <path d="M30 96 C40 80 56 70 92 64" fill="none" stroke="#8C7A66" strokeWidth="9" strokeLinecap="round" />
          <path d="M34 90 C44 78 58 72 88 66" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="5 5" />
          <path d="M18 54 V40 M14 46 L18 40 L22 46" stroke={PM.woodDeep} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="18" cy="36" r="8" fill={PM.leaf} stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "water":
      return (
        <g>
          <rect x="4" y="4" width="92" height="92" rx="14" fill="#2F86C8" stroke={INK} strokeWidth="3" />
          {[26, 46, 66, 86].map((y, i) => <path key={y} d={`M${i % 2 ? 4 : 12} ${y} q10 -9 20 0 t20 0 t20 0 t20 0`} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />)}
        </g>
      );
    case "sky":
      return (
        <g>
          <rect x="4" y="4" width="92" height="92" rx="14" fill="#D6F0FF" stroke={INK} strokeWidth="3" />
          <circle cx="72" cy="28" r="12" fill="#FFD43B" stroke={INK} strokeWidth="3" />
          <path d="M18 66 q-10 0 -9 -10 q2 -9 12 -7 q4 -12 18 -9 q10 -4 15 7 q11 0 10 10 q-1 9 -12 9 H18 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M60 82 q-6 0 -6 -6 q1 -6 8 -5 q3 -7 11 -5 q7 0 8 7 q6 1 5 6 q-1 4 -7 4 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
  }
}
export const PlaceArt = ({ place }: { place: Place }) => <Box><PlaceShape place={place} /></Box>;

// ---------------------------------------------------------------- Weather Wardrobe

export function ClothesShape({ c }: { c: Clothes }) {
  switch (c) {
    case "sunhat":
      return (
        <g>
          <ellipse cx="50" cy="62" rx="44" ry="14" fill="#F2D27A" {...S} />
          <path d="M28 60 C28 30 72 30 72 60 Z" fill="#F2D27A" {...S} />
          <path d="M28 54 C40 58 60 58 72 54" fill="none" stroke={PM.red} strokeWidth="6" />
        </g>
      );
    case "sunglasses":
      return (
        <g>
          <path d="M14 40 H86" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M14 40 C12 64 42 66 44 44 Z M56 44 C58 66 88 64 86 40 Z" fill="#3A3550" {...S} />
          <path d="M20 46 L30 44 M62 46 L72 44" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <path d="M44 44 C48 40 52 40 56 44" fill="none" stroke={INK} strokeWidth="4" />
        </g>
      );
    case "raincoat":
      return (
        <g>
          {/* a long yellow raincoat: sleeves to the wrist, a hood, toggles, shiny streaks and raindrops running off */}
          <path d="M36 26 L18 42 L10 76 L21 79 L27 50 L33 44 Z M64 26 L82 42 L90 76 L79 79 L73 50 L67 44 Z" fill="#FFD43B" {...S} />
          <path d="M10 76 L21 79 M90 76 L79 79" stroke="#C99400" strokeWidth="4" strokeLinecap="round" />
          <path d="M34 24 H66 L70 32 L72 94 H28 L30 32 Z" fill="#FFD43B" {...S} />
          <path d="M37 26 C30 6 70 6 63 26 C58 18 42 18 37 26 Z" fill="#FFD43B" {...S} />
          <ellipse cx="50" cy="20" rx="9" ry="5" fill="#C99400" />
          <path d="M50 28 V94" stroke={INK} strokeWidth="2.5" />
          {[42, 58, 74].map((y) => <rect key={y} x="53" y={y - 2} width="9" height="4" rx="2" fill={PM.woodDeep} stroke={INK} strokeWidth="1.5" />)}
          <path d="M38 40 L36 64 M44 70 L43 84 M78 50 L82 66" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
          {[[24, 52], [84, 82], [33, 92]].map(([x, y], i) => <path key={i} d={`M${x} ${y! - 6} C${x! + 3} ${y! - 1} ${x! + 3} ${y! + 2} ${x} ${y! + 2} C${x! - 3} ${y! + 2} ${x! - 3} ${y! - 1} ${x} ${y! - 6} Z`} fill="#4D96FF" stroke={INK} strokeWidth="1.5" />)}
        </g>
      );
    case "umbrella":
      return (
        <g>
          <path d="M8 48 C10 18 90 18 92 48 C84 42 76 42 70 48 C64 42 56 42 50 48 C44 42 36 42 30 48 C24 42 16 42 8 48 Z" fill="#4D96FF" {...S} />
          <path d="M30 48 C32 30 42 20 50 18 M70 48 C68 30 58 20 50 18" fill="none" stroke={INK} strokeWidth="2.5" />
          <path d="M50 18 V82 C50 92 38 92 38 84" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "wellies":
      return (
        <g>
          {[18, 54].map((x) => (
            <path key={x} d={`M${x} 14 H${x + 22} V70 C${x + 22} 74 ${x + 30} 74 ${x + 30} 82 V88 H${x - 2} V20 Z`} fill="#2EC4B6" {...S} />
          ))}
          <path d="M18 24 H40 M54 24 H76" stroke="#fff" strokeWidth="3" />
        </g>
      );
    case "woollyhat":
      return (
        <g>
          <circle cx="50" cy="16" r="9" fill="#fff" {...S} />
          <path d="M20 66 C18 34 32 22 50 22 C68 22 82 34 80 66 Z" fill="#8E6CEF" {...S} />
          <rect x="16" y="62" width="68" height="18" rx="6" fill="#B79CFF" {...S} />
          {[28, 40, 52, 64, 76].map((x) => <path key={x} d={`M${x} 64 V78`} stroke={INK} strokeWidth="2" opacity="0.5" />)}
        </g>
      );
    case "mittens":
      return (
        <g>
          {[[14, 0], [52, 0]].map(([x], i) => (
            <g key={i}>
              <path d={`M${x! + 6} 76 V36 C${x!} 30 ${x! + 4} 18 ${x! + 18} 18 C${x! + 32} 18 ${x! + 36} 30 ${x! + 32} 40 V76 Z`} fill={PM.red} {...S} />
              <path d={`M${x! + 6} 50 C${x! - 4} 46 ${x! - 4} 34 ${x! + 4} 32`} fill={PM.red} {...S} />
              <rect x={x! + 4} y="76" width="30" height="12" rx="3" fill="#fff" {...S} />
            </g>
          ))}
        </g>
      );
    case "scarf":
      return (
        <g>
          <path d="M18 30 C34 22 66 22 82 30 C84 38 80 44 74 44 C60 38 40 38 26 44 C20 44 16 38 18 30 Z" fill="#2EC4B6" {...S} />
          <path d="M60 40 L70 88 H52 L48 42 Z" fill="#2EC4B6" {...S} />
          <path d="M54 56 H66 M56 70 H68" stroke="#fff" strokeWidth="4" />
          <path d="M52 88 V96 M58 88 V96 M64 88 V96 M70 88 V96" stroke={INK} strokeWidth="2.5" />
        </g>
      );
    case "snowboots":
      return (
        <g>
          {[16, 52].map((x) => (
            <g key={x}>
              <path d={`M${x} 26 H${x + 24} V66 C${x + 24} 70 ${x + 32} 72 ${x + 32} 80 V88 H${x - 2} V30 Z`} fill="#8C5E36" {...S} />
              <rect x={x - 4} y="16" width="32" height="14" rx="6" fill="#fff" {...S} />
            </g>
          ))}
        </g>
      );
    case "jacket":
      return (
        <g>
          {/* a puffy, quilted winter jacket: long sleeves with cuffs, a stand-up collar and a zip */}
          <path d="M35 22 L17 38 L9 74 L21 78 L27 48 L33 42 Z M65 22 L83 38 L91 74 L79 78 L73 48 L67 42 Z" fill="#E5484D" {...S} />
          <path d="M14 56 L27 60 M86 56 L73 60" stroke={INK} strokeWidth="2" />
          <path d="M9 74 L21 78 M91 74 L79 78" stroke="#8F1F24" strokeWidth="5" strokeLinecap="round" />
          <path d="M32 20 H68 L71 30 L72 92 H28 L29 30 Z" fill="#E5484D" {...S} />
          {[38, 52, 66, 80].map((y) => <path key={y} d={`M29 ${y} H71`} stroke={INK} strokeWidth="2" />)}
          <path d="M36 20 V8 H64 V20" fill="#C93439" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M50 10 V92" stroke="#fff" strokeWidth="3" />
          <path d="M50 10 V92" stroke={INK} strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="46" y="22" width="8" height="10" rx="2" fill={PM.metal} stroke={INK} strokeWidth="2" />
        </g>
      );
    case "sandals":
      return (
        <g>
          {[14, 54].map((x) => (
            <g key={x}>
              <ellipse cx={x + 16} cy="60" rx="15" ry="30" fill="#F2B37A" {...S} />
              <path d={`M${x + 4} 42 C${x + 10} 36 ${x + 22} 36 ${x + 28} 42 M${x + 3} 62 H${x + 29}`} fill="none" stroke="#8E6CEF" strokeWidth="5" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );
    case "shorts":
      return (
        <g>
          <path d="M18 22 H82 L90 78 H58 L50 46 L42 78 H10 Z" fill="#4D96FF" {...S} />
          <path d="M18 30 H82" stroke={INK} strokeWidth="2.5" />
          <path d="M66 40 Q74 44 72 54" fill="none" stroke="#fff" strokeWidth="2.5" />
        </g>
      );
  }
}
export const ClothesArt = ({ c }: { c: Clothes }) => <Box><ClothesShape c={c} /></Box>;

/** The weather in the park: the sky and the ground (sun; rain clouds and drops; falling snow on white ground; a cold wind bending the grass). */
export function WeatherScene({ weather }: { weather: Weather }) {
  const sky = weather === "sun" ? "#BFE8FF" : weather === "rain" ? "#9FB3C8" : weather === "snow" ? "#C9D7E8" : "#B8D4E6";
  const ground = weather === "snow" ? "#F4F8FF" : weather === "rain" ? "#7FB56A" : PM.grass;
  return (
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" className={`pm-weather is-${weather}`} aria-hidden="true">
      <rect width="200" height="150" fill={sky} />
      <path d="M0 112 C50 102 150 104 200 110 V150 H0 Z" fill={ground} stroke={INK} strokeWidth="2.5" strokeOpacity="0.4" />
      {weather === "sun" && (
        <g className="pm-sun">
          {Array.from({ length: 8 }, (_, i) => <path key={i} d="M164 26 V16" transform={`rotate(${i * 45} 164 44)`} stroke="#F2A900" strokeWidth="5" strokeLinecap="round" />)}
          <circle cx="164" cy="44" r="16" fill="#FFD43B" stroke={INK} strokeWidth="3" />
        </g>
      )}
      {weather === "rain" && (
        <g>
          {/* clouds sit below the top fifth, so a wide panel (which crops top and bottom) never cuts them */}
          <path d="M30 58 q-14 0 -12 -14 q4 -12 18 -9 q6 -16 26 -12 q14 -6 22 9 q16 0 14 14 q-2 12 -18 12 Z" fill="#E6EDF5" stroke={INK} strokeWidth="2.5" />
          <path d="M126 52 q-12 0 -10 -12 q4 -10 16 -8 q6 -14 22 -10 q12 -4 18 8 q14 0 12 12 q-2 10 -16 10 Z" fill="#E6EDF5" stroke={INK} strokeWidth="2.5" />
          {[[34, 72], [52, 84], [70, 70], [88, 86], [132, 66], [150, 78], [168, 68], [24, 94], [110, 96], [180, 92]].map(([x, y], i) => (
            <path key={i} className="pm-drop" style={{ animationDelay: `${i * 0.12}s` }} d={`M${x} ${y! - 7} C${x! + 4} ${y! - 1} ${x! + 4} ${y! + 3} ${x} ${y! + 3} C${x! - 4} ${y! + 3} ${x! - 4} ${y! - 1} ${x} ${y! - 7} Z`} fill="#2F86C8" stroke={INK} strokeWidth="1.5" />
          ))}
        </g>
      )}
      {weather === "snow" && (
        <g>
          <path d="M60 56 q-14 0 -12 -12 q4 -12 18 -9 q6 -14 24 -10 q14 -4 20 8 q14 0 12 13 q-2 10 -16 10 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
          {[[28, 64], [62, 72], [96, 66], [130, 74], [160, 54], [182, 80], [44, 90], [116, 96], [150, 100], [14, 102]].map(([x, y], i) => (
            <g key={i} className="pm-flake" style={{ animationDelay: `${i * 0.2}s` }} transform={`translate(${x} ${y})`}>
              <path d="M0 -6 V6 M-5.2 -3 L5.2 3 M-5.2 3 L5.2 -3" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M0 -6 V6 M-5.2 -3 L5.2 3 M-5.2 3 L5.2 -3" stroke="#5E7896" strokeWidth="1" strokeLinecap="round" />
            </g>
          ))}
          <path d="M20 118 q10 -8 20 0 M150 120 q12 -8 24 0" fill="none" stroke="#C9D7E8" strokeWidth="3" />
        </g>
      )}
      {weather === "wind" && (
        <g>
          <path d="M20 112 C30 90 40 82 60 76 M28 112 C36 96 44 90 62 86" fill="none" stroke={PM.grassDeep} strokeWidth="4" strokeLinecap="round" />
          <g className="pm-gust">
            {[30, 54, 78].map((y, i) => <path key={y} d={`M${20 + i * 12} ${y} H${120 + i * 10} c14 0 14 -16 2 -16 M${60 + i * 8} ${y + 10} H${150 + i * 6} c12 0 12 14 0 14`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />)}
          </g>
          {[[130, 40], [150, 70], [176, 54]].map(([x, y], i) => <path key={i} d={`M${x} ${y} c6 -6 14 -4 14 2 c-4 6 -12 6 -14 -2 Z`} fill="#F2A900" stroke={INK} strokeWidth="2" transform={`rotate(${i * 40} ${x} ${y})`} />)}
          {/* cold cues: a bare winter tree bent by the wind, and frost on the grass */}
          <path d="M172 112 C172 96 170 84 168 70 M170 90 C178 84 184 82 192 80 M169 80 C162 72 158 68 150 66 M168 70 C172 60 178 56 186 54" fill="none" stroke={PM.woodDeep} strokeWidth="4" strokeLinecap="round" />
          {[[16, 118], [44, 116], [86, 117], [120, 118], [150, 116], [188, 118]].map(([x, y], i) => (
            <path key={i} d={`M${x! - 5} ${y} l2 -5 l2 5 l2 -6 l2 6 l2 -5`} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          ))}
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- the park, the maps, the blanket

export function ParkBackground() {
  return (
    <svg className="scene-bg bg pm-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="pm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PM.sky} />
          <stop offset="1" stopColor={PM.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#pm-sky)" />
      <g className="pm-drift">
        <path d="M220 150 q-40 0 -36 -30 q6 -26 40 -20 q14 -34 56 -26 q30 -10 46 20 q40 0 38 30 q-2 26 -40 26 Z" fill="#fff" opacity="0.9" />
        <path d="M1200 120 q-34 0 -30 -26 q6 -22 34 -18 q12 -28 48 -22 q26 -8 40 18 q34 0 32 26 q-2 22 -34 22 Z" fill="#fff" opacity="0.9" />
      </g>
      <path d="M0 520 C240 450 520 470 800 500 C1080 530 1320 450 1600 480 V900 H0 Z" fill={PM.grassLight} />
      <path d="M0 620 C300 580 600 600 900 620 C1200 640 1400 590 1600 600 V900 H0 Z" fill={PM.grass} />
      <path d="M560 900 C620 780 760 720 860 640 C900 610 960 590 1020 580" fill="none" stroke="#E8D4A8" strokeWidth="60" strokeLinecap="round" />
      <g transform="translate(180 400)">
        <path d="M40 260 C44 180 40 120 46 60 H70 C74 120 70 180 78 260 Z" fill={PM.wood} stroke={INK} strokeWidth="6" />
        <circle cx="58" cy="40" r="100" fill={PM.leaf} stroke={INK} strokeWidth="6" />
        <circle cx="24" cy="10" r="34" fill={PM.leafLight} opacity="0.8" />
      </g>
      <g transform="translate(1280 470)">
        <path d="M10 140 C60 120 160 120 210 140 C190 170 30 170 10 140 Z" fill={PM.water} stroke={INK} strokeWidth="6" />
        <path d="M50 140 h40 M120 146 h50" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      </g>
      <g transform="translate(1080 560)">
        <rect x="0" y="0" width="190" height="20" rx="6" fill={PM.wood} stroke={INK} strokeWidth="6" />
        <path d="M30 20 L10 110 M160 20 L180 110" stroke={PM.woodDeep} strokeWidth="12" strokeLinecap="round" />
      </g>
      <path d="M0 900 V820 C160 800 300 820 440 850 L500 900 Z" fill={PM.grassDeep} opacity="0.5" />
    </svg>
  );
}

/** The park map's ground: mown stripes from up high; grass tufts from the ground. Same box, so nothing moves on a flip. */
export function MapGround({ view }: { view: View }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={`pm-mapground is-${view}`} aria-hidden="true">
      <rect width="100" height="100" fill={view === "sky" ? "#9CD47E" : "#A9DC8C"} />
      {view === "sky"
        ? [0, 20, 40, 60, 80].map((x) => <rect key={x} x={x} y="0" width="10" height="100" fill="#8FCB6A" />)
        : [[12, 50], [40, 14], [62, 90], [88, 48], [50, 54], [20, 92], [86, 10]].map(([x, y], i) => (
            <path key={i} d={`M${x! - 3} ${y} l1.5 -4 l1.5 4 l1.5 -5 l1.5 5`} fill="none" stroke={PM.grassDeep} strokeWidth="0.9" strokeLinejoin="round" />
          ))}
    </svg>
  );
}

/** Footprints along a route through the given points (in % of the map). */
export function Footprints({ route }: { route: readonly [number, number][] }) {
  const d = route.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const steps: { x: number; y: number; a: number }[] = [];
  for (let i = 0; i < route.length - 1; i++) {
    const [x1, y1] = route[i]!;
    const [x2, y2] = route[i + 1]!;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90;
    for (let t = 6; t < len - 6; t += 6) steps.push({ x: x1 + ((x2 - x1) * t) / len, y: y1 + ((y2 - y1) * t) / len, a });
  }
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pm-route" aria-hidden="true">
      <path d={d} fill="none" stroke="#F3E2BC" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {steps.map((s, i) => (
        <ellipse key={i} cx={s.x + (i % 2 ? 0.9 : -0.9)} cy={s.y} rx="0.9" ry="1.5" fill={INK} opacity="0.75" transform={`rotate(${s.a} ${s.x} ${s.y})`} />
      ))}
    </svg>
  );
}

/** Bobbo's picnic blanket (round progress): one place per item, each found thing back in its place. */
export function BlanketCloth() {
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="pm-blanket-cloth" aria-hidden="true">
      <defs>
        <pattern id="pm-check" width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="#FFF4F0" />
          <rect width="10" height="10" fill="#F28B8E" />
          <rect x="10" y="10" width="10" height="10" fill="#F28B8E" />
        </pattern>
      </defs>
      <rect width="400" height="40" fill="url(#pm-check)" />
    </svg>
  );
}

/** "Picnic Map Maker" sticker: a folded park map with a picnic basket on it and Zephy's wing over the corner. */
export function PicnicMapSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Picnic Map Maker sticker: a folded park map with a pond, a tree and a picnic basket, and a path across it">
      <circle cx="120" cy="120" r="114" fill="#A8714A" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="88" fill="#F5EAE2" stroke={INK} strokeWidth="4" />
      <path d="M58 70 L96 60 L140 72 L182 62 V166 L140 176 L96 164 L58 174 Z" fill="#9CD47E" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M96 60 V164 M140 72 V176" stroke={INK} strokeWidth="2.5" opacity="0.4" />
      <path d="M70 140 C90 120 110 130 124 110 C136 94 156 100 168 86" fill="none" stroke="#F3E2BC" strokeWidth="8" strokeLinecap="round" />
      <g transform="translate(64 78) scale(0.3)"><LandmarkTop lm="pond" /></g>
      <g transform="translate(140 118) scale(0.3)"><LandmarkTop lm="tree" /></g>
      <g transform="translate(104 98) scale(0.34)"><ThingShape thing="basket" /></g>
      <path id="pm-arc" d="M14.7 132 A106 106 0 0 0 225.3 132" fill="none" />
      <text className="pm-sticker-text" fill="#fff"><textPath href="#pm-arc" startOffset="50%" textAnchor="middle">PICNIC MAP MAKER</textPath></text>
    </svg>
  );
}

/**
 * The view switch's two faces: Yonder's view from the ground (a tree from the side, with an eye at ground level) and
 * Zephy's view from up high (the same tree from the top, with a wing above it). The icon itself shows the idea.
 */
export function ViewIcon({ view }: { view: View }) {
  return (
    <svg viewBox="0 0 100 100" className={`pm-viewicon is-${view}`} aria-hidden="true">
      {view === "ground" ? (
        <g>
          <path d="M6 82 H94" stroke={PM.grassDeep} strokeWidth="5" strokeLinecap="round" />
          <path d="M56 82 V58" stroke={PM.woodDeep} strokeWidth="7" strokeLinecap="round" />
          <circle cx="56" cy="44" r="20" fill={PM.leaf} stroke={INK} strokeWidth="3.5" />
          <path d="M8 64 C14 56 28 56 34 64 C28 72 14 72 8 64 Z" fill="#fff" stroke={INK} strokeWidth="3" />
          <circle cx="21" cy="64" r="4.5" fill={INK} />
        </g>
      ) : (
        <g>
          <circle cx="50" cy="62" r="24" fill={PM.leaf} stroke={INK} strokeWidth="3.5" />
          <circle cx="42" cy="54" r="7" fill={PM.leafLight} />
          <path d="M14 26 C26 14 38 16 50 26 C62 16 74 14 86 26 C74 24 62 28 50 34 C38 28 26 24 14 26 Z" fill="#FFF1D0" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}

/** A small weather sign for the prompt pill. */
export function WeatherIcon({ weather }: { weather: Weather }) {
  return (
    <Box>
      {weather === "sun" && <><circle cx="50" cy="50" r="22" fill="#FFD43B" stroke={INK} strokeWidth="4" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M50 6 V18" transform={`rotate(${i * 45} 50 50)`} stroke="#F2A900" strokeWidth="6" strokeLinecap="round" />)}</>}
      {weather === "rain" && <><path d="M24 54 q-14 0 -12 -14 q4 -12 18 -9 q6 -16 26 -12 q14 -6 22 9 q16 0 14 14 q-2 12 -18 12 Z" fill="#E6EDF5" stroke={INK} strokeWidth="4" />{[30, 50, 70].map((x) => <path key={x} d={`M${x} 66 C${x + 5} 74 ${x + 5} 80 ${x} 80 C${x - 5} 80 ${x - 5} 74 ${x} 66 Z`} fill="#2F86C8" stroke={INK} strokeWidth="2.5" />)}</>}
      {weather === "snow" && <path d="M50 10 V90 M15 30 L85 70 M15 70 L85 30 M42 14 L50 22 L58 14 M42 86 L50 78 L58 86" fill="none" stroke="#5E7896" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />}
      {weather === "wind" && [30, 50, 70].map((y, i) => <path key={y} d={`M${10 + i * 6} ${y} H${70 - i * 6} c14 0 14 -16 2 -16`} fill="none" stroke="#5E7896" strokeWidth="7" strokeLinecap="round" />)}
    </Box>
  );
}

/** The prompt pill's little picture: what the item is about (the thing, the landmark, the traveller, the weather). */
export function PicnicIcon({ kind }: { kind: string }) {
  if (kind === "basket" || kind === "ball" || kind === "teddy" || kind === "kite" || kind === "cup") return <ThingArt thing={kind as PicnicThing} />;
  if ((LANDMARK_KINDS as readonly string[]).includes(kind)) return <LandmarkArt lm={kind as Landmark} view="ground" />;
  if (kind === "views") return <LandmarkArt lm="tree" view="sky" />;
  if ((GOER_KINDS as readonly string[]).includes(kind)) return <GoerArt g={kind as Goer} />;
  if (kind === "sort") return <PlaceArt place="land" />;
  if (kind === "sun" || kind === "rain" || kind === "snow" || kind === "wind") return <WeatherIcon weather={kind} />;
  return <ThingArt thing="basket" />;
}
const LANDMARK_KINDS = ["tree", "pond", "slide", "table", "sandpit", "bridge"] as const;
const GOER_KINDS = ["car", "bus", "train", "bike", "boat", "sailboat", "plane", "balloon", "fish", "duck", "penguin", "frog"] as const;

/**
 * One part of the park picture in Land, Water, Sky: the sky (sun and clouds), the pond (water with waves) or the land
 * (grass, a road and a tree). Shapes differ as well as colours. The three parts together make one park picture.
 */
export function RegionArt({ place }: { place: Place }) {
  return (
    <svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" className={`pm-region-art is-${place}`} aria-hidden="true">
      {place === "sky" && (
        <g>
          <rect width="200" height="100" fill="#CDEBFF" />
          <circle cx="168" cy="34" r="14" fill="#FFD43B" stroke={INK} strokeWidth="3" />
          <path d="M40 54 q-12 0 -11 -11 q2 -10 14 -8 q5 -13 22 -9 q11 -4 17 7 q13 0 12 11 q-1 10 -14 10 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <path d="M112 70 q-7 0 -7 -7 q1 -7 9 -6 q3 -8 13 -6 q8 0 9 8 q7 1 6 7 q-1 5 -8 5 Z" fill="#fff" stroke={INK} strokeWidth="2" />
        </g>
      )}
      {place === "water" && (
        <g>
          <rect width="200" height="100" fill="#2F86C8" />
          {[22, 46, 70].map((y, i) => <path key={y} d={`M${i % 2 ? -6 : 4} ${y} q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0`} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />)}
          <ellipse cx="150" cy="86" rx="12" ry="4" fill={PM.leafLight} stroke={INK} strokeWidth="2" />
        </g>
      )}
      {place === "land" && (
        <g>
          <rect width="200" height="100" fill={PM.grass} />
          <path d="M-10 100 C40 70 120 60 210 50" fill="none" stroke="#8C7A66" strokeWidth="18" />
          <path d="M-10 100 C40 70 120 60 210 50" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="8 8" />
          <path d="M30 44 V26" stroke={PM.woodDeep} strokeWidth="5" strokeLinecap="round" />
          <circle cx="30" cy="20" r="13" fill={PM.leaf} stroke={INK} strokeWidth="3" />
          {[[90, 24], [150, 30], [176, 82]].map(([x, y], i) => <path key={i} d={`M${x! - 4} ${y} l2 -5 l2 5 l2 -6 l2 6`} fill="none" stroke={PM.grassDeep} strokeWidth="2" />)}
        </g>
      )}
    </svg>
  );
}

/**
 * Clothes worn by Bobbo, drawn in Bobbo's own 200 × 230 box so they sit on him: hats on his head, sunglasses over his
 * eyes, a coat or jacket round his body and arms (the face stays free), a scarf at his neck, mittens on his hands,
 * boots or sandals on his feet, an umbrella held up. Order: what goes underneath first.
 */
const WEAR_ORDER: readonly Clothes[] = ["shorts", "sandals", "wellies", "snowboots", "raincoat", "jacket", "scarf", "mittens", "sunglasses", "sunhat", "woollyhat", "umbrella"];
export function WornClothes({ items }: { items: readonly Clothes[] }) {
  const on = WEAR_ORDER.filter((c) => items.includes(c));
  return (
    <svg viewBox="0 0 200 230" className="pm-worn" aria-hidden="true">
      {on.map((c) => <g key={c} className={`pm-worn-${c}`}>{WORN[c]}</g>)}
    </svg>
  );
}
const W = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const boot = (fill: string, cuff?: string) => (
  <g>
    {[56, 104].map((x) => (
      <g key={x}>
        <path d={`M${x} 178 H${x + 34} V204 C${x + 34} 210 ${x + 44} 210 ${x + 44} 214 V218 H${x - 4} V184 Z`} fill={fill} {...W} />
        {cuff && <rect x={x - 4} y="172" width="42" height="12" rx="6" fill={cuff} {...W} strokeWidth={4} />}
      </g>
    ))}
  </g>
);
const coat = (fill: string, lines: boolean) => (
  <g>
    <path d="M44 140 Q26 150 31 170" fill="none" stroke={fill} strokeWidth="16" strokeLinecap="round" />
    <path d="M156 140 Q174 150 169 170" fill="none" stroke={fill} strokeWidth="16" strokeLinecap="round" />
    <path d="M44 140 Q26 150 31 170 M156 140 Q174 150 169 170" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    <path d="M38 146 C40 136 56 134 66 140 Q100 158 134 140 C144 134 160 136 162 146 C166 176 146 204 100 204 C54 204 34 176 38 146 Z" fill={fill} {...W} />
    <path d="M100 152 V204" stroke={INK} strokeWidth="3" />
    {lines && [166, 182].map((y) => <path key={y} d={`M44 ${y} Q100 ${y + 10} 156 ${y}`} fill="none" stroke={INK} strokeWidth="2.5" />)}
  </g>
);
const WORN: Record<Clothes, React.ReactNode> = {
  sunhat: (
    <g>
      <ellipse cx="100" cy="62" rx="76" ry="13" fill="#F2D27A" {...W} />
      <path d="M62 62 C62 20 138 20 138 62 Z" fill="#F2D27A" {...W} />
      <path d="M63 54 C80 60 120 60 137 54" fill="none" stroke={PM.red} strokeWidth="7" />
    </g>
  ),
  woollyhat: (
    <g>
      <circle cx="100" cy="28" r="11" fill="#fff" {...W} />
      <path d="M54 84 C50 38 150 38 146 84 Z" fill="#8E6CEF" {...W} />
      <rect x="50" y="74" width="100" height="18" rx="8" fill="#B79CFF" {...W} />
    </g>
  ),
  sunglasses: (
    <g>
      <path d="M58 108 H142" stroke={INK} strokeWidth="5" />
      <ellipse cx="80" cy="113" rx="20" ry="15" fill="#3A3550" {...W} />
      <ellipse cx="120" cy="113" rx="20" ry="15" fill="#3A3550" {...W} />
      <path d="M70 108 L80 106 M110 108 L120 106" stroke="#fff" strokeWidth="3" />
    </g>
  ),
  raincoat: (
    <g>
      <path d="M44 110 C38 46 162 46 156 110 L146 112 C146 70 54 70 54 112 Z" fill="#FFD43B" {...W} />
      {coat("#FFD43B", false)}
      {[164, 184].map((y) => <rect key={y} x="104" y={y - 2} width="12" height="5" rx="2" fill={PM.woodDeep} stroke={INK} strokeWidth="1.5" />)}
    </g>
  ),
  jacket: (
    <g>
      {coat("#E5484D", true)}
      <path d="M62 142 Q100 160 138 142 L136 130 Q100 148 64 130 Z" fill="#C93439" {...W} strokeWidth={4} />
    </g>
  ),
  scarf: (
    <g>
      <path d="M54 148 Q100 172 146 148 L144 162 Q100 186 56 162 Z" fill="#2EC4B6" {...W} />
      <path d="M118 166 L124 204 H140 L132 164 Z" fill="#2EC4B6" {...W} />
      <path d="M124 182 H136" stroke="#fff" strokeWidth="4" />
    </g>
  ),
  mittens: (
    <g>
      {[33, 167].map((x) => <g key={x}><circle cx={x} cy="170" r="12" fill={PM.red} {...W} /><rect x={x - 10} y="156" width="20" height="7" rx="3" fill="#fff" {...W} strokeWidth={3} /></g>)}
    </g>
  ),
  wellies: boot("#2EC4B6"),
  snowboots: boot("#8C5E36", "#fff"),
  sandals: (
    <g>
      {[76, 124].map((x) => <path key={x} d={`M${x - 16} 200 C${x - 6} 194 ${x + 6} 194 ${x + 16} 200 M${x - 18} 208 H${x + 18}`} fill="none" stroke="#8E6CEF" strokeWidth="5" strokeLinecap="round" />)}
    </g>
  ),
  shorts: <path d="M44 170 Q100 196 156 170 L152 202 H110 L100 190 L90 202 H48 Z" fill="#4D96FF" {...W} />,
  umbrella: (
    <g>
      <path d="M174 34 V164" stroke={INK} strokeWidth="5" />
      <path d="M118 52 C120 6 228 6 230 52 C220 44 210 44 202 52 C194 44 184 44 174 52 C166 44 156 44 148 52 C140 44 128 44 118 52 Z" fill="#4D96FF" {...W} transform="translate(-28 0)" />
    </g>
  ),
};
export function NoBasket() {
  return <span className="pm-no-basket" aria-hidden="true" />;
}

/** Art for any option key: a position picture, a landmark (side / top), a traveller, a place, clothes or a picnic thing. */
export function OptionArt({ art, view = "ground" }: { art: string | undefined; view?: View }) {
  switch ((art ?? "").split("~")[0]) {
    case "s": {
      const p = posOf(art);
      return <PosScene spot={p.spot} pos={p.pos} thing={p.thing} />;
    }
    case "l": {
      const v = viewOfArt(art);
      return <LandmarkArt lm={lmOf(art)} view={v === "card" ? view : v} />;
    }
    case "g":
      return <GoerArt g={goOf(art)} />;
    case "p":
      return <PlaceArt place={placeOf(art)} />;
    case "c":
      return <ClothesArt c={clothesOf(art)} />;
    default:
      return <ThingArt thing={thingOf(art)} />;
  }
}
