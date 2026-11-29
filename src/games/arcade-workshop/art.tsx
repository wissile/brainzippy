import { INK } from "../../characters/palette";
import { parseGrid, unpack } from "./logic";

/**
 * Toggle's Arcade Workshop — original SVG art: the island arcade's back workshop at night (pegboard, workbench,
 * unbranded cabinets with blank screens), the Comet Catch ship / star / rock icons, prize tokens for the sorter,
 * the tile-layout pictures, the logic door and the Arcade Engineer badge. Flat fills with the Critter Crew ink
 * outline and a calm palette for ages 12–14 (slate, paper, Toggle's lime as the accent). No real games or brands.
 */
export const AW = {
  wall: "#2B3350",
  wallLow: "#3B4466",
  floor: "#262B40",
  bench: "#8B6B4A",
  benchDark: "#5E4630",
  peg: "#3A4466",
  paper: "#FBF8F1",
  navy: "#1F2A44",
  slate: "#4E5B6E",
  lime: "#A8D83F",
  limeDeep: "#46650E",
  teal: "#2EC4B6",
  purple: "#7652D6",
  coral: "#FF6B6B",
  gold: "#FFD43B",
  // sorter markers: each ≥ 3:1 against the paper chart
  spiky: "#C7423F",
  round: "#2F6FC4",
  tile: "#7652D6",
  torch: "#C9661B",
  ink: INK,
} as const;
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** An unbranded arcade cabinet (side-on silhouette with a blank glowing screen). 120 × 260 box. */
function Cabinet({ x, colour, lit }: { x: number; colour: string; lit: boolean }) {
  return (
    <g transform={`translate(${x} 430)`}>
      <path d="M10 0 H110 L120 40 V260 H0 V40 Z" fill={colour} {...S} />
      <rect x="18" y="52" width="84" height="64" rx="8" fill={lit ? "#BFE8E2" : "#1B2033"} stroke={INK} strokeWidth="4" />
      {lit && <path d="M30 96 l14 -16 l12 10 l18 -22 l16 18" fill="none" stroke={AW.navy} strokeWidth="4" opacity="0.5" />}
      <rect x="14" y="136" width="92" height="30" rx="6" fill={AW.navy} stroke={INK} strokeWidth="3" />
      <circle cx="40" cy="151" r="7" fill={AW.gold} stroke={INK} strokeWidth="2.5" />
      <circle cx="64" cy="151" r="7" fill={AW.coral} stroke={INK} strokeWidth="2.5" />
      <path d="M86 151 V140" stroke={INK} strokeWidth="4" />
      <circle cx="86" cy="138" r="6" fill={AW.lime} stroke={INK} strokeWidth="2.5" />
      <rect x="44" y="196" width="32" height="10" rx="3" fill="#1B2033" />
    </g>
  );
}

/** The workshop: pegboard wall, cabinets (lit for the story's ending), workbench with a laptop and a soldering lamp. */
export function WorkshopBackground({ lit = false }: { lit?: boolean }) {
  return (
    <svg className="scene-bg aw-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="aw-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={AW.wall} />
          <stop offset="1" stopColor={AW.wallLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#aw-wall)" />
      {/* pegboard */}
      <rect x="560" y="90" width="520" height="300" rx="12" fill={AW.peg} stroke={INK} strokeWidth="4" opacity="0.9" />
      {Array.from({ length: 9 }, (_, r) => Array.from({ length: 17 }, (_, c) => <circle key={`${r}-${c}`} cx={590 + c * 29} cy={118 + r * 30} r="3" fill="#232A44" />))}
      <path d="M640 150 v80 M630 150 h20" stroke="#C9CED8" strokeWidth="8" strokeLinecap="round" />
      <path d="M720 140 q30 0 30 30 v70" fill="none" stroke="#C9CED8" strokeWidth="8" strokeLinecap="round" />
      <rect x="800" y="150" width="90" height="60" rx="8" fill={AW.slate} stroke={INK} strokeWidth="3" />
      <path d="M815 196 h60 M815 180 h40 M815 164 h50" stroke={AW.lime} strokeWidth="4" />
      <circle cx="960" cy="200" r="40" fill="none" stroke={AW.teal} strokeWidth="8" />
      {/* string lights */}
      <path className="aw-lights" d="M0 60 Q400 120 800 60 T1600 60" fill="none" stroke="#1B2033" strokeWidth="3" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = 50 + i * 100;
        const y = 60 + 32 * Math.sin((x / 800) * Math.PI) ** 2;
        return <circle key={i} className="aw-bulb" cx={x} cy={y + 8} r="7" fill={[AW.gold, AW.lime, AW.teal, AW.coral][i % 4]} opacity={lit ? 1 : 0.7} />;
      })}
      {/* cabinets */}
      <Cabinet x={70} colour={AW.purple} lit={lit} />
      <Cabinet x={220} colour={AW.teal} lit={lit} />
      <Cabinet x={1290} colour={AW.coral} lit={lit} />
      <Cabinet x={1440} colour={AW.lime} lit={lit} />
      {/* floor and bench */}
      <rect x="0" y="690" width="1600" height="210" fill={AW.floor} />
      <rect x="430" y="560" width="760" height="34" rx="6" fill={AW.bench} {...S} />
      <path d="M470 594 V760 M1150 594 V760" stroke={AW.benchDark} strokeWidth="18" />
      <g transform="translate(560 470)">
        <path d="M0 90 H170 L190 60 H20 Z" fill={AW.slate} stroke={INK} strokeWidth="4" />
        <rect x="24" y="0" width="150" height="62" rx="6" fill={AW.navy} stroke={INK} strokeWidth="4" />
        <path d="M40 18 h40 M52 32 h60 M52 46 h30" stroke={AW.lime} strokeWidth="5" strokeLinecap="round" />
      </g>
      <g transform="translate(950 440)">
        <path d="M30 120 L50 40 L110 10" fill="none" stroke="#C9CED8" strokeWidth="8" strokeLinecap="round" />
        <path d="M96 0 L150 20 L130 46 Z" fill={AW.gold} stroke={INK} strokeWidth="4" />
        <rect x="0" y="110" width="70" height="14" rx="4" fill={AW.slate} stroke={INK} strokeWidth="3" />
      </g>
    </svg>
  );
}

/** Comet Catch icons (16 px grid, drawn at any size): the ship, a star and a rock. */
export function EventIcon({ kind }: { kind: "star" | "rock" | "ship" }) {
  return (
    <svg viewBox="0 0 32 32" className="aw-evicon" aria-hidden="true">
      {kind === "star" && <path d="M16 3 L19.5 12 L29 12.5 L21.5 18.5 L24 28 L16 22.5 L8 28 L10.5 18.5 L3 12.5 L12.5 12 Z" fill={AW.gold} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />}
      {kind === "rock" && <path d="M6 20 L9 10 L18 6 L26 11 L28 21 L20 27 L10 26 Z" fill="#8A8496" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />}
      {kind === "ship" && <path d="M16 3 L24 24 L16 20 L8 24 Z" fill={AW.lime} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />}
    </svg>
  );
}

/** A prize token for the sorter: body radius grows with size (1–6); `points` spikes around it. */
export function PrizeArt({ code }: { code: number }) {
  const q = unpack(code);
  const r = 9 + q.x * 2.2;
  const spikes = Array.from({ length: q.y }, (_, i) => {
    const a = (i / Math.max(1, q.y)) * Math.PI * 2 - Math.PI / 2;
    const w = 0.32;
    const p = (ang: number, rad: number) => `${32 + rad * Math.cos(ang)} ${32 + rad * Math.sin(ang)}`;
    return `M${p(a - w, r - 1)} L${p(a, r + 9)} L${p(a + w, r - 1)} Z`;
  });
  return (
    <svg viewBox="0 0 64 64" className="aw-prize" aria-hidden="true">
      {spikes.map((d, i) => <path key={i} d={d} fill={AW.gold} stroke={INK} strokeWidth="2" strokeLinejoin="round" />)}
      <circle cx="32" cy="32" r={r} fill={AW.teal} stroke={INK} strokeWidth="2.5" />
      <circle cx={32 - r * 0.35} cy={32 - r * 0.35} r={r * 0.22} fill="#fff" opacity="0.6" />
    </svg>
  );
}

/** A tile layout picture (option art for Level Loops): r rows × c columns, or one row. 132 × 92 box. */
export function GridArt({ id }: { id: string }) {
  const g = parseGrid(id) ?? { rows: 1, cols: 1 };
  const W = 132, H = 92, pad = 6;
  const s = Math.min((W - pad * 2) / g.cols, (H - pad * 2) / Math.max(g.rows, 2), 22);
  const x0 = (W - s * g.cols) / 2, y0 = (H - s * g.rows) / 2;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="aw-gridart" aria-hidden="true">
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="8" fill="#fff" stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: g.rows }, (_, r) => Array.from({ length: g.cols }, (_, c) => (
        <rect key={`${r}-${c}`} x={x0 + c * s + 1} y={y0 + r * s + 1} width={s - 2} height={s - 2} rx="2.5" fill={AW.tile} stroke={INK} strokeWidth="1.6" />
      )))}
    </svg>
  );
}

/** The logic door (decorative): shut or slid open, with a status light. */
export function DoorArt({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 120 120" className="aw-door" aria-hidden="true">
      <rect x="12" y="10" width="96" height="104" rx="10" fill={AW.slate} stroke={INK} strokeWidth="4" />
      <rect x="22" y="20" width="76" height="94" fill="#1B2033" />
      <g className="aw-door-l" style={{ transform: open ? "translateX(-30px)" : undefined }}>
        <rect x="22" y="20" width="38" height="94" fill="#9AA6B8" stroke={INK} strokeWidth="3" />
      </g>
      <g className="aw-door-r" style={{ transform: open ? "translateX(30px)" : undefined }}>
        <rect x="60" y="20" width="38" height="94" fill="#9AA6B8" stroke={INK} strokeWidth="3" />
      </g>
      <circle cx="60" cy="14" r="5" fill={open ? AW.lime : AW.coral} stroke={INK} strokeWidth="2" />
    </svg>
  );
}

/** Prompt / object icons per inner game (objectKind). */
export function AwObject({ kind }: { kind: string }) {
  const body = (() => {
    switch (kind) {
      case "loops": return <g>{[0, 1, 2].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={20 + c * 22} y={20 + r * 22} width="18" height="18" rx="3" fill={AW.tile} stroke={INK} strokeWidth="3" />))}</g>;
      case "doors": return <g><rect x="22" y="14" width="56" height="74" rx="6" fill={AW.slate} stroke={INK} strokeWidth="4" /><path d="M50 18 V86" stroke={INK} strokeWidth="3" /><circle cx="50" cy="10" r="5" fill={AW.lime} stroke={INK} strokeWidth="2" /></g>;
      case "python": return <g><path d="M34 22 L14 50 L34 78 M66 22 L86 50 L66 78" fill="none" stroke={AW.navy} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /><path d="M56 26 L44 74" stroke={AW.limeDeep} strokeWidth="7" strokeLinecap="round" /></g>;
      case "sorter": return <g><rect x="14" y="56" width="72" height="26" rx="4" fill={AW.bench} stroke={INK} strokeWidth="4" /><circle cx="34" cy="42" r="12" fill={AW.round} stroke={INK} strokeWidth="3" /><path d="M66 26 L72 40 L86 42 L74 50 L78 64 L66 56 L54 64 L58 50 L46 42 L60 40 Z" fill={AW.spiky} stroke={INK} strokeWidth="3" strokeLinejoin="round" /></g>;
      case "playtest": return <g transform="translate(22 6) scale(0.34)"><path d="M10 0 H110 L120 40 V260 H0 V40 Z" fill={AW.purple} stroke={INK} strokeWidth="10" /><rect x="18" y="52" width="84" height="64" rx="8" fill="#BFE8E2" stroke={INK} strokeWidth="8" /></g>;
      default: return <g><rect x="14" y="30" width="72" height="40" rx="10" fill={AW.lime} stroke={INK} strokeWidth="4" /><path d="M30 30 v-8 h16 v8" fill={AW.lime} stroke={INK} strokeWidth="4" /><path d="M28 50 h44" stroke={AW.limeDeep} strokeWidth="5" strokeLinecap="round" /></g>;
    }
  })();
  return <svg viewBox="0 0 100 100" className="aw-icon" aria-hidden="true">{body}</svg>;
}

/** The Arcade Engineer badge: a hex badge with a joystick over circuit traces. */
export function EngineerSticker() {
  return (
    <svg viewBox="0 0 200 200" className="aw-sticker" role="img" aria-label="Arcade Engineer badge">
      <path d="M100 8 L180 54 V146 L100 192 L20 146 V54 Z" fill={AW.navy} {...S} strokeWidth={6} />
      <path d="M100 24 L166 62 V138 L100 176 L34 138 V62 Z" fill="none" stroke={AW.lime} strokeWidth="4" />
      <path d="M50 120 H76 L88 104 H112 M150 120 H124 L112 136 H92 M60 80 H84" fill="none" stroke={AW.teal} strokeWidth="4" strokeLinecap="round" />
      {[[50, 120], [150, 120], [60, 80]].map(([x, y]) => <circle key={`${x}`} cx={x} cy={y} r="5" fill={AW.teal} stroke={INK} strokeWidth="2" />)}
      <rect x="70" y="118" width="60" height="24" rx="8" fill={AW.slate} stroke={INK} strokeWidth="4" />
      <path d="M100 118 V78" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      <path d="M100 118 V78" stroke="#C9CED8" strokeWidth="4" strokeLinecap="round" />
      <circle cx="100" cy="70" r="16" fill={AW.coral} stroke={INK} strokeWidth="4" />
      <circle cx="94" cy="64" r="4" fill="#fff" opacity="0.7" />
      <path d="M128 52 L132 62 L142 63 L134 69 L137 79 L128 73 L119 79 L122 69 L114 63 L124 62 Z" fill={AW.gold} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export const NoBasket = () => <span className="aw-nobasket" aria-hidden="true" />;
