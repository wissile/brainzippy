import { Bobbo } from "../../characters/Bobbo";
import { Puff, Rumble } from "../../characters/Crew";
import { INK } from "../../characters/palette";
import type { FixId, ProblemId } from "./model";

/**
 * Brix's Playground Build — original SVG art (no stock, no emoji). A grassy playground lot drawn in the Critter Crew
 * style: flat colours, ink outline (palette INK), rounded joins. Scenes show only what each problem needs, so a problem
 * card never names something that is drawn in another card's scene. Plans are blueprint sketches (paper, grid, ink);
 * builds are the same shapes in colour. Friends on the seesaw are the real Crew components, nested.
 */
export const PG = {
  sky: "#BFE7FF", grass: "#8FD16A", grassDark: "#6BB34A", wood: "#D9A05B", woodDark: "#A9733A", plank: "#EBC27F",
  paper: "#FFFDF6", grid: "#C9DDF2", line: "#2F5D9A", sand: "#F3DFA8", sandDark: "#D9BE7F", water: "#6EC6F0", waterDark: "#3F9BD0",
  sun: "#FFD43B", steel: "#34557A", hat: "#FFD43B", red: "#FF6B6B", blue: "#4D96FF", ok: "#5BC46A", mud: "#8A6A48", leaf: "#4FA54A",
} as const;
export const PAINT = ["#FF8A65", "#4DC2B5", "#F6C445"] as const;
const SW = 3;

// ---------------------------------------------------------------- background

export function PlaygroundBackground() {
  return (
    <svg className="scene-bg bg pg-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="pg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A9DDFF" /><stop offset="1" stopColor="#E8F7FF" /></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#pg-sky)" />
      <circle cx="1380" cy="130" r="62" fill={PG.sun} />
      <g fill="#fff" opacity="0.9">
        <ellipse className="pg-cloud" cx="320" cy="150" rx="96" ry="28" /><ellipse cx="380" cy="132" rx="58" ry="24" />
        <ellipse cx="960" cy="104" rx="72" ry="20" /><ellipse cx="1010" cy="90" rx="44" ry="18" />
      </g>
      {/* trees and the fence round the lot */}
      <g stroke={INK} strokeWidth="7" strokeLinejoin="round">
        <path d="M120 520 V420" stroke={PG.woodDark} strokeWidth="22" /><circle cx="120" cy="380" r="86" fill={PG.leaf} />
        <path d="M1480 520 V430" stroke={PG.woodDark} strokeWidth="22" /><circle cx="1480" cy="392" r="78" fill={PG.leaf} />
      </g>
      <path d="M0 480 Q400 456 800 470 T1600 468 V900 H0 Z" fill={PG.grass} />
      <g stroke={INK} strokeWidth="5" fill={PG.plank}>
        {Array.from({ length: 21 }, (_, i) => <rect key={i} x={i * 80 - 6} y="430" width="14" height="70" rx="5" />)}
        <rect x="-10" y="446" width="1620" height="12" rx="6" />
        <rect x="-10" y="476" width="1620" height="12" rx="6" />
      </g>
      <path d="M0 600 Q500 570 900 600 T1600 590 V900 H0 Z" fill={PG.grassDark} opacity="0.35" />
      {/* the plan board (a clipboard sketch) and Rumble's tape, at the edge of the lot */}
      <g transform="translate(1290 560) rotate(4)" stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <rect x="0" y="0" width="150" height="190" rx="14" fill={PG.woodDark} />
        <rect x="14" y="24" width="122" height="152" rx="6" fill={PG.paper} />
        <rect x="48" y="-10" width="54" height="28" rx="8" fill="#B8C4D6" />
        <path d="M30 150 L120 110 M75 130 V150 M44 70 H106 M44 90 H90" stroke={PG.line} strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
      <g transform="translate(150 700)" stroke={INK} strokeWidth="6">
        <circle r="38" fill={PG.hat} /><circle r="12" fill="#fff" />
        <rect x="30" y="18" width="190" height="22" rx="4" fill={PG.hat} />
      </g>
    </svg>
  );
}
export const NoBasket = () => <span aria-hidden="true" />;

// ---------------------------------------------------------------- friends (the real Crew, nested; bottom-centre at x, y)

export type Who = "puff" | "bobbo" | "rumble";
export function Friend({ who, x, y, s, flip = false }: { who: Who; x: number; y: number; s: number; flip?: boolean }) {
  const C = who === "puff" ? Puff : who === "rumble" ? Rumble : null;
  return (
    <g transform={`translate(${x - s / 2} ${y - s * 1.08})${flip ? ` translate(${s} 0) scale(-1 1)` : ""}`}>
      {C ? <C size={s} state="idle" /> : <Bobbo size={s} state="idle" />}
    </g>
  );
}

// ---------------------------------------------------------------- playground objects (scene units: a 240 × 160 picture)

const Ground = ({ y = 132, h = 28 }: { y?: number; h?: number }) => <rect x="0" y={y} width="240" height={h} fill={PG.grass} />;
export function Sun({ x, y, r = 16, hot = false }: { x: number; y: number; r?: number; hot?: boolean }) {
  return (
    <g>
      {hot && <g stroke="#F59F00" strokeWidth="3" strokeLinecap="round">{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M${x + Math.cos(a) * (r + 4)} ${y + Math.sin(a) * (r + 4)} L${x + Math.cos(a) * (r + 11)} ${y + Math.sin(a) * (r + 11)}`} />; })}</g>}
      <circle cx={x} cy={y} r={r} fill={PG.sun} stroke={INK} strokeWidth={SW} />
    </g>
  );
}
const Heat = ({ x, y }: { x: number; y: number }) => (
  <g className="pg-heat" fill="none" stroke="#FF8A3D" strokeWidth="2.5" strokeLinecap="round">
    {[0, 12, 24].map((d) => <path key={d} d={`M${x + d} ${y} q4 -5 0 -10 q-4 -5 0 -10`} />)}
  </g>
);
/** A bench: `seats` cushions along the seat, legs at both ends (or one), an optional back. */
export function Bench({ x, y, seats = 3, legs = 4, back = true, color = PG.wood }: { x: number; y: number; seats?: number; legs?: number; back?: boolean; color?: string }) {
  const w = seats * 26 + 8;
  return (
    <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      {back && <><rect x={x + 4} y={y - 26} width="6" height="26" fill={PG.woodDark} /><rect x={x + w - 10} y={y - 26} width="6" height="26" fill={PG.woodDark} /><rect x={x} y={y - 30} width={w} height="10" rx="3" fill={color} /></>}
      <rect x={x + 4} y={y + 6} width="7" height="22" fill={PG.woodDark} />
      {legs >= 4 && <rect x={x + w - 11} y={y + 6} width="7" height="22" fill={PG.woodDark} />}
      <rect x={x - 2} y={y} width={w + 4} height="9" rx="3" fill={color} />
      {Array.from({ length: seats }, (_, i) => <rect key={i} x={x + 6 + i * 26} y={y - 7} width="22" height="8" rx="4" fill="#8E6CEF" />)}
    </g>
  );
}
export function Sandbox({ x, y, w = 110, water = false }: { x: number; y: number; w?: number; water?: boolean }) {
  return (
    <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      <path d={`M${x} ${y} L${x + w} ${y} L${x + w - 10} ${y + 22} L${x + 10} ${y + 22} Z`} fill={PG.woodDark} />
      <path d={`M${x + 8} ${y + 3} L${x + w - 8} ${y + 3} L${x + w - 14} ${y + 16} L${x + 14} ${y + 16} Z`} fill={water ? PG.water : PG.sand} />
      {water ? <path d={`M${x + 24} ${y + 9} q8 -3 16 0 M${x + 60} ${y + 11} q8 -3 16 0`} stroke="#fff" fill="none" /> : <path d={`M${x + 30} ${y + 9} q10 -4 20 0`} stroke={PG.sandDark} fill="none" />}
    </g>
  );
}
export function Cloud({ x, y, rain = false }: { x: number; y: number; rain?: boolean }) {
  return (
    <g>
      {rain && <g stroke={PG.waterDark} strokeWidth="3" strokeLinecap="round">{[0, 16, 32, 48].map((d) => <path key={d} className="pg-rain" d={`M${x - 20 + d} ${y + 16} l-4 12`} style={{ animationDelay: `${d * 12}ms` }} />)}</g>}
      <path d={`M${x - 34} ${y + 10} q-12 -16 6 -20 q6 -16 26 -8 q16 -10 28 6 q16 0 12 22 Z`} fill="#E9EEF6" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
    </g>
  );
}
export function Deck({ x, y, w = 60, top = 70 }: { x: number; y: number; w?: number; top?: number }) {
  return (
    <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      <rect x={x + 6} y={top} width="8" height={y - top} fill={PG.woodDark} />
      <rect x={x + w - 14} y={top} width="8" height={y - top} fill={PG.woodDark} />
      <rect x={x} y={top - 8} width={w} height="12" rx="3" fill={PG.wood} />
    </g>
  );
}
export function Wagon({ x, y, cargo = "sand" }: { x: number; y: number; cargo?: string }) {
  return (
    <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      {cargo === "sand" && <path d={`M${x + 4} ${y - 14} q18 -14 36 0 Z`} fill={PG.sand} />}
      {cargo === "logs" && <g fill={PG.woodDark}><rect x={x + 6} y={y - 20} width="30" height="7" rx="3.5" /><rect x={x + 10} y={y - 27} width="24" height="7" rx="3.5" /></g>}
      {cargo === "toys" && <g><circle cx={x + 14} cy={y - 18} r="6" fill={PG.red} /><rect x={x + 22} y={y - 25} width="12" height="12" rx="2" fill={PG.blue} /></g>}
      <rect x={x} y={y - 16} width="44" height="14" rx="3" fill={PG.red} />
      <path d={`M${x + 44} ${y - 10} l14 -10`} fill="none" strokeLinecap="round" />
      <circle cx={x + 10} cy={y} r="6" fill="#555" /><circle cx={x + 34} cy={y} r="6" fill="#555" />
    </g>
  );
}
export function Bucket({ x, y, s = 1, load = "sand" }: { x: number; y: number; s?: number; load?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth={SW / s} strokeLinejoin="round">
      <path d="M-12 -24 Q0 -36 12 -24" fill="none" />
      {load === "sand" && <path d="M-11 -20 q11 -8 22 0 Z" fill={PG.sand} />}
      {load === "apples" && <g fill={PG.red}><circle cx="-5" cy="-21" r="5" /><circle cx="5" cy="-21" r="5" /></g>}
      {load === "toys" && <g><circle cx="-4" cy="-21" r="5" fill={PG.blue} /><rect x="1" y="-26" width="9" height="9" fill={PG.sun} /></g>}
      <path d="M-13 -20 L13 -20 L10 0 L-10 0 Z" fill="#A6B9CF" />
    </g>
  );
}
export function Crate({ x, y, bricks, color = PG.red, w = 30 }: { x: number; y: number; bricks: number; color?: string; w?: number }) {
  const h = w * 0.8;
  return (
    <g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx="3" fill={color} />
      {Array.from({ length: bricks }, (_, i) => <rect key={i} x={x - w / 2 + 4} y={y - 6 - (i + 1) * (h - 8) / 3.2} width={w - 8} height={(h - 8) / 3.6} rx="1.5" fill="#C65B3B" strokeWidth={SW * 0.7} />)}
    </g>
  );
}

// ---------------------------------------------------------------- the fifteen problem scenes

function SceneBody({ p }: { p: ProblemId }) {
  switch (p) {
    case "hot":
      return (<><Sun x={196} y={30} r={18} hot /><Bench x={60} y={104} seats={3} /><Heat x={84} y={90} /><Friend who="puff" x={190} y={134} s={52} /></>);
    case "seats":
      return (<><Bench x={70} y={104} seats={2} back /><Friend who="puff" x={86} y={108} s={40} /><Friend who="bobbo" x={112} y={108} s={36} /><Friend who="rumble" x={186} y={134} s={52} /></>);
    case "rain":
      return (<><Cloud x={118} y={36} rain /><Sandbox x={64} y={104} water /></>);
    case "shade":
      return (<><Sun x={196} y={30} r={18} hot /><Sandbox x={44} y={106} /><Friend who="bobbo" x={98} y={118} s={40} /><Heat x={130} y={96} /></>);
    case "step":
      return (<><Deck x={150} y={132} w={80} top={86} /><path d="M150 132 V86" stroke={INK} strokeWidth={SW} /><Wagon x={84} y={126} /><Friend who="puff" x={58} y={134} s={44} /></>);
    case "bucket":
      return (<><Deck x={130} y={132} w={96} top={44} /><path d="M140 40 L178 14 L216 40" fill="#FF8A65" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <g stroke={INK} strokeWidth={SW}><path d="M110 132 L128 40 M124 132 L142 40" /><path d="M114 112 H128 M118 92 H132 M122 72 H136 M126 54 H140" /></g>
        <Friend who="bobbo" x={62} y={134} s={46} /><Bucket x={92} y={132} s={1.25} /></>);
    case "pond":
      return (<><path d="M0 100 Q60 96 110 122 L110 160 H0 Z" fill={PG.grassDark} /><ellipse cx="172" cy="138" rx="62" ry="16" fill={PG.water} stroke={INK} strokeWidth={SW} />
        <circle cx="172" cy="132" r="9" fill={PG.red} stroke={INK} strokeWidth={SW} /><path d="M163 132 H181" stroke="#fff" strokeWidth="2.5" /><path d="M150 140 q8 -3 14 0 M184 142 q8 -3 14 0" stroke="#fff" strokeWidth="2.5" fill="none" /></>);
    case "gate":
      return (<><g stroke={INK} strokeWidth={SW}><rect x="40" y="70" width="10" height="64" fill={PG.woodDark} /><rect x="150" y="70" width="10" height="64" fill={PG.woodDark} />
        <path d="M160 80 H230 M160 110 H230" stroke={PG.plank} strokeWidth="8" /><path d="M160 80 H230 M160 110 H230" fill="none" />
        <path d="M50 76 L104 64 L104 124 L50 128 Z" fill={PG.plank} /><path d="M66 73 V126 M84 69 V125" fill="none" /></g>
        <g className="pg-wind" stroke="#7A8CA8" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M116 70 q14 -6 26 0" /><path d="M120 92 q14 -6 26 0" /></g></>);
    case "wobble":
      return (<><Deck x={6} y={132} w={60} top={76} /><Deck x={174} y={132} w={60} top={76} />
        <g className="pg-wobble" stroke={INK} strokeWidth={SW}><path d="M66 70 Q120 86 174 70" stroke={PG.plank} strokeWidth="9" fill="none" /><path d="M66 70 Q120 86 174 70" fill="none" /><path d="M66 46 Q120 60 174 46" fill="none" /></g>
        <g stroke="#FF8A3D" strokeWidth="2.5" strokeLinecap="round"><path d="M104 96 l6 -4 M120 100 l0 -6 M136 96 l-6 -4" /></g><Friend who="bobbo" x={36} y={70} s={36} /></>);
    case "bar":
      return (<><g stroke={INK} strokeWidth={SW}><rect x="110" y="20" width="8" height="114" fill={PG.blue} /><rect x="200" y="20" width="8" height="114" fill={PG.blue} />
        {[30, 54].map((yy) => <rect key={yy} x="114" y={yy} width="90" height="7" rx="3.5" fill={PG.sun} />)}</g><Friend who="puff" x={84} y={134} s={52} /><path d="M100 82 l10 -20" stroke={INK} strokeWidth="2.5" strokeDasharray="3 4" /></>);
    case "steep":
      return (<><Deck x={40} y={132} w={50} top={30} /><path d="M86 26 L120 132" stroke={PG.red} strokeWidth="12" strokeLinecap="round" /><path d="M86 26 L120 132" stroke={INK} strokeWidth={SW} />
        <Friend who="bobbo" x={64} y={26} s={28} /><path d="M140 48 q8 -8 0 -16" stroke={INK} strokeWidth="2.5" fill="none" /></>);
    case "seesaw":
      return (<><path d="M110 132 L124 106 L138 132 Z" fill={PG.steel} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        {/* the right end is down (positive angle = clockwise in SVG), with the crate on it; the empty end is up */}
        <g transform="rotate(16 124 106)"><rect x="34" y="100" width="180" height="9" rx="4" fill={PG.wood} stroke={INK} strokeWidth={SW} /><Crate x={190} y={100} bricks={3} w={36} /></g>
        <path d="M216 120 l10 -4 M218 130 l10 0" stroke="#FF8A3D" strokeWidth="2.5" strokeLinecap="round" /></>);
    case "mud":
      return (<><path d="M0 150 Q100 120 240 140 L240 160 L0 160 Z" fill={PG.sand} stroke={INK} strokeWidth={SW} /><g fill={PG.mud} stroke={INK} strokeWidth="2"><ellipse cx="70" cy="142" rx="26" ry="7" /><ellipse cx="160" cy="138" rx="30" ry="7" /></g>
        <g fill={PG.mud}>{[[110, 134], [124, 140], [196, 132], [210, 138]].map(([fx, fy]) => <ellipse key={fx} cx={fx} cy={fy} rx="4" ry="2.5" />)}</g>
        <Friend who="bobbo" x={118} y={132} s={42} /><path d="M100 120 l-6 -4 M138 120 l6 -4" stroke={PG.mud} strokeWidth="3" strokeLinecap="round" /></>);
    case "bikes":
      return (<g stroke={INK} strokeWidth={SW}>{[[60, 122], [150, 126]].map(([bx, by], i) => (
        <g key={i} transform={`translate(${bx} ${by}) rotate(${i ? -8 : 6})`}><ellipse cx="-18" cy="4" rx="16" ry="6" fill="none" /><ellipse cx="22" cy="4" rx="16" ry="6" fill="none" /><path d="M-18 4 L2 -2 L22 4 M2 -2 L-2 -8" fill="none" stroke={i ? PG.blue : PG.red} strokeWidth="4" /></g>))}</g>);
    case "toys":
      return (<g stroke={INK} strokeWidth={SW}><circle cx="44" cy="128" r="10" fill={PG.red} /><circle cx="196" cy="122" r="8" fill={PG.blue} /><Bucket x={110} y={136} s={0.8} load="none" />
        <path d="M150 140 l20 -18" stroke={PG.woodDark} strokeWidth="4" /><rect x="166" y="114" width="10" height="10" fill="#A6B9CF" transform="rotate(40 171 119)" /><rect x="76" y="134" width="16" height="10" rx="2" fill={PG.sun} /></g>);
    case "trash":
      return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
        <path d="M100 132 L96 96 H144 L140 132 Z" fill="#7A8CA8" /><path d="M104 104 V126 M120 104 V128 M136 104 V126" fill="none" strokeWidth="2" />
        <g fill="#fff">{[[106, 90], [122, 86], [138, 92], [114, 80], [130, 78]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7" />)}</g>
        <rect x="84" y="122" width="12" height="9" rx="2" fill="#fff" transform="rotate(-20 90 126)" /><circle cx="160" cy="130" r="5" fill="#fff" /><path d="M58 132 l12 -4 l2 6 Z" fill={PG.sun} />
        <path d="M150 92 L170 70" strokeWidth="2.5" fill="none" /></g>);
    case "tunnel":
      return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
        <rect x="56" y="84" width="150" height="48" rx="24" fill={PG.blue} /><path d="M86 84 V132 M116 84 V132 M146 84 V132 M176 84 V132" stroke="#3D7FE0" strokeWidth="3" />
        <ellipse cx="62" cy="108" rx="12" ry="22" fill="#1C1630" /><Friend who="puff" x={30} y={134} s={40} /></g>);
    case "gap":
      return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round" fill={PG.plank}>
        {[20, 44, 68, 92, 140, 164, 188, 212].map((x) => <rect key={x} x={x} y="76" width="18" height="58" rx="4" />)}
        <rect x="6" y="90" width="228" height="8" rx="4" /><rect x="6" y="116" width="228" height="8" rx="4" />
        <path d="M118 80 V130 M134 80 V130" stroke="#FF8A3D" strokeWidth="2.5" strokeDasharray="4 4" fill="none" /></g>);
    case "swingseat":
      return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round">
        <path d="M40 134 L60 30 L80 134 M160 134 L180 30 L200 134" fill="none" strokeWidth="5" /><rect x="52" y="24" width="136" height="10" rx="4" fill={PG.wood} />
        <path d="M86 34 V102 M110 34 V102" fill="none" strokeWidth="2" /><rect x="80" y="100" width="36" height="8" rx="3" fill={PG.plank} />
        <path d="M134 34 V104 M158 34 V70" fill="none" strokeWidth="2" /><rect x="128" y="104" width="8" height="30" rx="3" fill={PG.plank} /></g>);
  }
}
/** The scene for a problem (Wish List · problem; smaller on Test Day's named-fix items). */
export function SceneArt({ p }: { p: ProblemId }) {
  return (
    <svg viewBox="0 0 240 160" className="pg-art" aria-hidden="true">
      <rect width="240" height="160" fill={PG.sky} />
      <Ground />
      <SceneBody p={p} />
    </svg>
  );
}

// ---------------------------------------------------------------- problem card icons (what the card is about) and fix icons (60 × 60)

/** A problem card's small picture: just the thing the card is about (never the trouble itself, so a card is read, not matched). */
export function CardIcon({ p }: { p: ProblemId }) {
  const body = (() => {
    switch (p) {
      case "hot":
      case "seats":
        return <Bench x={13} y={36} seats={1} back />;
      case "rain":
      case "shade":
        return <Sandbox x={2} y={26} w={56} />;
      case "step":
        return <Wagon x={4} y={46} cargo="none" />;
      case "bucket":
        return <Bucket x={30} y={52} s={1.3} load="none" />;
      case "pond":
        return (<g stroke={INK} strokeWidth={SW}><circle cx="30" cy="30" r="18" fill={PG.red} /><path d="M12 30 H48" stroke="#fff" strokeWidth="4" /><path d="M12 30 H48" fill="none" /></g>);
      case "gate":
        return (<g stroke={INK} strokeWidth={SW}><rect x="4" y="8" width="7" height="46" fill={PG.woodDark} /><rect x="49" y="8" width="7" height="46" fill={PG.woodDark} /><rect x="13" y="14" width="34" height="34" fill={PG.plank} /><path d="M24 14 V48 M36 14 V48" fill="none" /></g>);
      case "wobble":
        return (<g stroke={INK} strokeWidth={SW}><rect x="2" y="30" width="56" height="8" fill={PG.plank} /><path d="M2 18 H58" fill="none" /><path d="M10 18 V30 M30 18 V30 M50 18 V30" fill="none" /></g>);
      case "bar":
        return (<g stroke={INK} strokeWidth={SW}><rect x="8" y="4" width="6" height="52" fill={PG.blue} /><rect x="46" y="4" width="6" height="52" fill={PG.blue} />{[12, 28, 44].map((y) => <rect key={y} x="12" y={y} width="36" height="5" fill={PG.sun} />)}</g>);
      case "steep":
        return (<g stroke={INK} strokeLinecap="round"><rect x="6" y="12" width="12" height="44" fill={PG.wood} strokeWidth={SW} /><path d="M16 14 L52 52" stroke={PG.red} strokeWidth="9" /><path d="M16 14 L52 52" strokeWidth={SW} /></g>);
      case "seesaw":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><path d="M22 54 L30 38 L38 54 Z" fill={PG.steel} /><rect x="2" y="32" width="56" height="7" rx="3" fill={PG.wood} /></g>);
      case "mud":
        return (<g stroke={INK} strokeWidth={SW}><path d="M2 54 Q30 30 58 40 L58 58 L2 58 Z" fill={PG.sand} /><g fill={INK} stroke="none"><ellipse cx="22" cy="46" rx="4" ry="2.5" /><ellipse cx="34" cy="41" rx="4" ry="2.5" /></g></g>);
      case "bikes":
        return (<g stroke={INK} strokeWidth={SW} fill="none"><circle cx="14" cy="40" r="11" /><circle cx="46" cy="40" r="11" /><path d="M14 40 L28 24 L46 40 M28 24 L24 16" stroke={PG.blue} strokeWidth="4" /><path d="M14 40 L28 24 L46 40" /></g>);
      case "toys":
        return (<g stroke={INK} strokeWidth={SW}><circle cx="18" cy="40" r="12" fill={PG.blue} /><path d="M38 50 L52 18" stroke={PG.woodDark} strokeWidth="4" /><rect x="46" y="8" width="12" height="12" fill="#A6B9CF" transform="rotate(24 52 14)" /></g>);
      case "trash":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><path d="M18 54 L14 16 H46 L42 54 Z" fill="#7A8CA8" /><rect x="10" y="10" width="40" height="7" rx="3" fill="#7A8CA8" /></g>);
      case "tunnel":
        return (<g stroke={INK} strokeWidth={SW}><rect x="4" y="18" width="52" height="28" rx="14" fill={PG.blue} /><ellipse cx="10" cy="32" rx="5" ry="12" fill="#1C1630" /></g>);
      case "gap":
        return (<g stroke={INK} strokeWidth={SW} fill={PG.plank}>{[4, 18, 32, 46].map((x) => <rect key={x} x={x} y="14" width="10" height="38" rx="3" />)}<rect x="2" y="24" width="56" height="5" rx="2" /></g>);
      case "swingseat":
        return (<g stroke={INK} strokeWidth={SW}><path d="M6 6 H54" strokeWidth="4" /><path d="M20 6 V40 M40 6 V40" strokeWidth="2" /><rect x="14" y="40" width="32" height="7" rx="3" fill={PG.plank} /></g>);
    }
  })();
  return <svg viewBox="0 0 60 60" className="pg-art" aria-hidden="true">{body}</svg>;
}

export function FixIcon({ f }: { f: FixId }) {
  const body = (() => {
    switch (f) {
      case "roof":
        return (<><Bench x={18} y={44} seats={1} back={false} /><g stroke={INK} strokeWidth={SW}><rect x="10" y="14" width="5" height="40" fill={PG.woodDark} /><rect x="45" y="14" width="5" height="40" fill={PG.woodDark} /><path d="M4 16 L30 6 L56 16 Z" fill="#FF8A65" strokeLinejoin="round" /></g></>);
      case "longbench":
        // a longer bench: four seats (the problem scene shows two)
        return <g transform="translate(0 6) scale(0.52)"><Bench x={2} y={60} seats={4} back /></g>;
      case "cover":
        return (<><Sandbox x={4} y={36} w={52} /><path d="M4 34 Q30 24 56 34 L56 38 L4 38 Z" fill={PG.blue} stroke={INK} strokeWidth={SW} strokeLinejoin="round" /></>);
      case "umbrella":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><path d="M30 18 V56" /><path d="M6 24 Q30 2 54 24 Z" fill={PG.red} /><path d="M18 24 Q24 14 30 24 Q36 14 42 24" fill="none" /></g>);
      case "ramp":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><rect x="38" y="24" width="18" height="30" fill={PG.wood} /><path d="M4 54 L38 24 L38 54 Z" fill={PG.plank} /></g>);
      case "pulley":
        return (<g stroke={INK} strokeWidth={SW}><path d="M4 8 H56" strokeWidth="6" /><circle cx="30" cy="18" r="9" fill="#A6B9CF" /><path d="M21 18 V40 M39 18 V50" fill="none" /><Bucket x={21} y={56} s={0.6} /></g>);
      case "fence":
        return (<g stroke={INK} strokeWidth={SW} fill={PG.plank}>{[6, 20, 34, 48].map((x) => <rect key={x} x={x} y="26" width="8" height="28" rx="3" />)}<rect x="2" y="34" width="56" height="6" rx="3" /></g>);
      case "latch":
        return (<g stroke={INK} strokeWidth={SW}><rect x="4" y="10" width="24" height="44" fill={PG.plank} /><rect x="32" y="10" width="10" height="44" fill={PG.woodDark} /><path d="M20 30 H42" strokeWidth="5" stroke="#7A8CA8" /><circle cx="20" cy="30" r="3" fill={INK} /></g>);
      case "braces":
        return (<g stroke={INK} strokeWidth={SW}><rect x="4" y="12" width="52" height="8" fill={PG.plank} /><rect x="6" y="20" width="6" height="34" fill={PG.woodDark} /><rect x="48" y="20" width="6" height="34" fill={PG.woodDark} /><path d="M12 22 L48 52 M48 22 L12 52" strokeWidth="4" /></g>);
      case "lowstep":
        return (<g stroke={INK} strokeWidth={SW}><rect x="40" y="6" width="6" height="50" fill={PG.blue} /><rect x="20" y="18" width="26" height="5" fill={PG.sun} /><rect x="6" y="44" width="28" height="12" rx="2" fill={PG.wood} /></g>);
      case "gentle":
        return (<g stroke={INK} strokeLinecap="round"><path d="M8 20 L54 52" stroke={PG.red} strokeWidth="9" /><path d="M8 20 L54 52" strokeWidth={SW} /><rect x="2" y="18" width="10" height="38" fill={PG.wood} strokeWidth={SW} /></g>);
      case "crateoff":
        return (<><Crate x={30} y={44} bricks={2} w={24} /><path d="M30 18 V4 M24 10 L30 4 L36 10" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><rect x="4" y="48" width="52" height="6" rx="3" fill={PG.wood} stroke={INK} strokeWidth={SW} /></>);
      case "stones":
        return (<g fill="#B8B2AA" stroke={INK} strokeWidth={SW}><ellipse cx="12" cy="48" rx="9" ry="5" /><ellipse cx="30" cy="38" rx="9" ry="5" /><ellipse cx="48" cy="28" rx="9" ry="5" /></g>);
      case "rack":
        return (<g stroke={INK} strokeWidth={SW} fill="none"><path d="M4 54 H56" /><path d="M10 54 V30 Q18 22 26 30 V54 M34 54 V30 Q42 22 50 30 V54" stroke="#7A8CA8" strokeWidth="5" /><path d="M10 54 V30 Q18 22 26 30 V54 M34 54 V30 Q42 22 50 30 V54" /></g>);
      case "toybox":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><rect x="8" y="26" width="44" height="28" rx="4" fill={PG.blue} /><path d="M6 26 L54 26 L50 16 L10 16 Z" fill="#7FB2FF" /><circle cx="30" cy="40" r="5" fill={PG.sun} /></g>);
      case "bigbin":
        return (<g stroke={INK} strokeWidth={SW} strokeLinejoin="round"><path d="M10 56 L4 10 H56 L50 56 Z" fill={PG.ok} /><rect x="2" y="4" width="56" height="8" rx="3" fill={PG.ok} /><path d="M20 18 V48 M30 18 V50 M40 18 V48" strokeWidth="2" /></g>);
      case "windows":
        return (<g stroke={INK} strokeWidth={SW}><rect x="2" y="16" width="56" height="30" rx="15" fill={PG.blue} />{[16, 30, 44].map((x) => <circle key={x} cx={x} cy="31" r="5" fill="#FFF3A6" />)}</g>);
      case "board":
        return (<g stroke={INK} strokeWidth={SW}><rect x="22" y="4" width="16" height="52" rx="4" fill={PG.plank} /><circle cx="30" cy="14" r="2" fill={INK} /><circle cx="30" cy="46" r="2" fill={INK} /></g>);
      case "newseat":
        return (<g stroke={INK} strokeWidth={SW}><path d="M14 4 V36 M46 4 V36" strokeWidth="2.5" /><rect x="8" y="34" width="44" height="10" rx="4" fill={PG.red} /><path d="M10 54 l4 -4 M50 54 l-4 -4" strokeWidth="2" /></g>);
    }
  })();
  return <svg viewBox="0 0 60 60" className="pg-art" aria-hidden="true">{body}</svg>;
}

// ---------------------------------------------------------------- sticker

export function PlannerSticker() {
  return (
    <svg viewBox="0 0 240 240" className="pg-sticker" role="img" aria-label="Playground Planner sticker: Brix's clipboard with a seesaw sketch and a big check mark">
      <circle cx="120" cy="120" r="112" fill="#FFF6CC" stroke={INK} strokeWidth="6" />
      <g transform="translate(60 40) rotate(-4 60 80)" stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <rect x="0" y="0" width="120" height="150" rx="12" fill={PG.woodDark} />
        <rect x="12" y="20" width="96" height="120" rx="6" fill={PG.paper} />
        <rect x="38" y="-10" width="44" height="24" rx="7" fill="#B8C4D6" />
        <g stroke={PG.line} strokeWidth="5" strokeLinecap="round" fill="none"><path d="M24 104 L96 84" /><path d="M54 112 L60 94 L66 112 Z" /></g>
        <path d="M34 60 L52 78 L90 38" stroke={PG.ok} strokeWidth="12" strokeLinecap="round" fill="none" />
        <path d="M34 60 L52 78 L90 38" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>
      {/* a ribbon, not a word: shown small on the reward screen, letters would fall under 12 px (QA L2) */}
      <path d="M64 186 H176 L168 198 L176 210 H64 L72 198 Z" fill={PG.ok} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
