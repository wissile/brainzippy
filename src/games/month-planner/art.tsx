import { Budge } from "../../characters/library";
import type { MascotState } from "../../engine/types";

/**
 * Budge's Month Planner — original SVG art. Ages 9–12: a calm, paper-and-wood register (the Seaside Hut's desk, a
 * four-week calendar strip, envelopes, a market shelf and Hoot's seed bank), Market Square's mustard with sea teal,
 * ink outline #2B2140. No brands, banks, logos or real products: the seed bank is a little round building with a leaf
 * sign, envelopes carry only their job, and shelf items are plain fruit, rolls, cups and stationery. Text never sits in
 * the SVGs that carry the answer (it is HTML, so it stays ≥ 12 px); the pictures are decoration and are aria-hidden.
 */
export const INK = "#2B2140";
export const MP = {
  mustard: "#E9A93B", mustardDeep: "#B9791A", cream: "#FCF1DC", teal: "#2E8C8C", tealDeep: "#1F5F63", sea: "#7CC6D6", seaDeep: "#4FA3B8",
  sand: "#F2D9A6", wood: "#C99A62", woodDeep: "#8E6236", leaf: "#6BAF5B", leafDeep: "#3E7D3A", paper: "#FFFDF6", red: "#C8553D", sky: "#DCEFF4",
  glass: "#CFEAF2", grey: "#8A8496", rose: "#E7A3A0",
} as const;
const S = { stroke: INK, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

// ---------------------------------------------------------------- the Seaside Hut (background)

export function HutBackground() {
  return (
    <svg className="mp-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="900" fill="#F3E6CC" />
      {/* plank wall */}
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${70 + i * 70} H1600`} stroke="#E2CFA8" strokeWidth="5" />)}
      {/* the window onto the sea, with Hoot's seed bank on the far shore */}
      <g transform="translate(980 120)">
        <rect width="460" height="300" rx="14" fill={MP.sky} {...S} strokeWidth="10" />
        <rect x="0" y="190" width="460" height="110" fill={MP.sea} />
        <path d="M0 210 Q60 198 120 210 T240 210 T360 210 T460 210" fill="none" stroke="#fff" strokeWidth="6" opacity="0.8" />
        <path d="M250 190 Q300 150 360 152 Q420 154 460 190 Z" fill={MP.sand} />
        <g transform="translate(350 118)"><SeedBankHouse s={0.55} /></g>
        <circle cx="90" cy="70" r="34" fill="#FFE08A" />
        <path d="M230 0 V300 M0 150 H460" stroke={MP.woodDeep} strokeWidth="12" />
        <rect width="460" height="300" rx="14" fill="none" {...S} strokeWidth="10" />
      </g>
      {/* a four-week wall calendar */}
      <g transform="translate(150 110)">
        <rect width="420" height="300" rx="12" fill={MP.paper} {...S} strokeWidth="8" />
        <rect width="420" height="64" rx="12" fill={MP.mustard} {...S} strokeWidth="8" />
        {[90, 160, 230].map((x) => <circle key={x} cx={x + 20} cy="0" r="10" fill={MP.grey} {...S} strokeWidth="5" />)}
        {Array.from({ length: 4 }, (_, i) => <rect key={i} x={24 + i * 98} y="90" width="84" height="180" rx="8" fill={i < 2 ? "#EEF6EE" : "#fff"} stroke="#B9AE94" strokeWidth="4" />)}
        <path d="M44 150 l14 14 l26 -30" fill="none" stroke={MP.leafDeep} strokeWidth="9" {...{ strokeLinecap: "round" as const }} />
        <path d="M142 150 l14 14 l26 -30" fill="none" stroke={MP.leafDeep} strokeWidth="9" {...{ strokeLinecap: "round" as const }} />
      </g>
      {/* the desk with envelopes, a notepad and Budge's pencil */}
      <rect x="0" y="600" width="1600" height="300" fill={MP.wood} />
      <rect x="0" y="600" width="1600" height="26" fill={MP.woodDeep} />
      <g transform="translate(90 670)">
        {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${i * 112} ${i % 2 ? 14 : 0}) rotate(${(i - 1.5) * 4})`}><EnvelopeShape w={100} h={66} tone={[MP.cream, "#E4F1EF", "#F8E3D7", "#EEF6EE"][i]!} /></g>)}
      </g>
      <g transform="translate(1040 650) rotate(-6)">
        <rect width="240" height="170" rx="10" fill={MP.paper} {...S} strokeWidth="6" />
        {[40, 74, 108, 142].map((y) => <path key={y} d={`M24 ${y} H216`} stroke="#D9CFB8" strokeWidth="5" />)}
        <rect x="200" y="-20" width="20" height="150" rx="4" fill={MP.mustard} {...S} strokeWidth="5" transform="rotate(20 210 60)" />
      </g>
    </svg>
  );
}

/** An envelope outline (no text): body, flap, and a little stamp-free label strip. */
export function EnvelopeShape({ w = 120, h = 80, tone = MP.cream, open = false }: { w?: number; h?: number; tone?: string; open?: boolean }) {
  return (
    <g>
      <rect width={w} height={h} rx="8" fill={tone} {...S} strokeWidth="5" />
      <path d={open ? `M4 4 L${w / 2} ${-h * 0.45} L${w - 4} 4` : `M4 4 L${w / 2} ${h * 0.55} L${w - 4} 4`} fill={open ? tone : "none"} {...S} strokeWidth="5" />
      <path d={`M4 ${h - 4} L${w * 0.38} ${h * 0.52} M${w - 4} ${h - 4} L${w * 0.62} ${h * 0.52}`} fill="none" {...S} strokeWidth="4" opacity="0.5" />
    </g>
  );
}
/** A small envelope icon for the envelope cards (decoration; the card's words are HTML). */
export function EnvelopeIcon({ tone = MP.cream }: { tone?: string }) {
  return <svg className="mp-env-icon" viewBox="-4 -4 68 48" aria-hidden="true"><EnvelopeShape w={60} h={40} tone={tone} /></svg>;
}

// ---------------------------------------------------------------- Hoot's seed bank

/** Hoot's seed bank: a little round building with a domed roof and a leaf sign (fictional; no name or logo). */
export function SeedBankHouse({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <path d="M-90 0 V-90 A90 90 0 0 1 90 -90 V0 Z" fill={MP.cream} {...S} strokeWidth="7" />
      <path d="M-104 -86 A104 104 0 0 1 104 -86 Z" fill={MP.teal} {...S} strokeWidth="7" />
      <rect x="-26" y="-64" width="52" height="64" rx="24" fill={MP.woodDeep} {...S} strokeWidth="6" />
      <circle cx="-56" cy="-56" r="15" fill={MP.glass} {...S} strokeWidth="5" />
      <circle cx="56" cy="-56" r="15" fill={MP.glass} {...S} strokeWidth="5" />
      {/* the leaf sign */}
      <circle cx="0" cy="-132" r="24" fill="#fff" {...S} strokeWidth="5" />
      <path d="M-12 -122 Q-14 -146 12 -146 Q14 -124 -12 -122 Z" fill={MP.leaf} {...S} strokeWidth="4" />
      <path d="M-10 -124 L8 -142" stroke={INK} strokeWidth="3" />
      <rect x="-110" y="-4" width="220" height="12" rx="4" fill={MP.sand} {...S} strokeWidth="5" />
    </g>
  );
}
/** A credit union (in the game): a gabled building with a round window and a handshake-free, text-free door. */
export function CreditUnionHouse({ s = 1 }: { s?: number }) {
  return (
    <g transform={`scale(${s})`}>
      <rect x="-86" y="-96" width="172" height="96" fill="#E8EEF8" {...S} strokeWidth="7" />
      <path d="M-100 -92 L0 -150 L100 -92 Z" fill={MP.mustard} {...S} strokeWidth="7" />
      <circle cx="0" cy="-116" r="14" fill={MP.glass} {...S} strokeWidth="5" />
      <rect x="-24" y="-62" width="48" height="62" rx="6" fill={MP.tealDeep} {...S} strokeWidth="6" />
      {[-60, 60].map((x) => <rect key={x} x={x - 14} y="-74" width="28" height="30" rx="4" fill={MP.glass} {...S} strokeWidth="5" />)}
      <rect x="-110" y="-4" width="220" height="12" rx="4" fill={MP.sand} {...S} strokeWidth="5" />
    </g>
  );
}
/** A glass jar of cash on a shelf at home (or empty), for the deposit-insurance items. */
export function JarArt({ empty = false }: { empty?: boolean }) {
  return (
    <svg className="mp-jar" viewBox="0 0 120 150" aria-hidden="true">
      <rect x="8" y="132" width="104" height="12" rx="4" fill={MP.wood} {...S} strokeWidth="4" />
      <rect x="34" y="18" width="52" height="14" rx="4" fill={MP.grey} {...S} strokeWidth="4" />
      <path d="M30 32 H90 Q100 40 100 56 V120 Q100 132 88 132 H32 Q20 132 20 120 V56 Q20 40 30 32 Z" fill={MP.glass} opacity="0.8" {...S} strokeWidth="5" />
      {!empty && <>
        <rect x="32" y="92" width="56" height="30" rx="4" fill="#CFE8C4" {...S} strokeWidth="3" />
        <rect x="36" y="80" width="50" height="14" rx="3" fill="#CFE8C4" {...S} strokeWidth="3" transform="rotate(-8 60 87)" />
        <circle cx="48" cy="72" r="8" fill={MP.mustard} {...S} strokeWidth="3" />
      </>}
    </svg>
  );
}

/** The interest plant: a pot (the money saved) with one new leaf per year of interest. */
export function InterestPlant({ years, shown }: { years: number; shown: number }) {
  const leaves = Array.from({ length: years }, (_, i) => i);
  return (
    <svg className="mp-plant" viewBox="-70 -170 140 180" aria-hidden="true">
      <path d="M-40 -40 H40 L32 6 H-32 Z" fill={MP.mustard} {...S} strokeWidth="5" />
      <rect x="-46" y="-50" width="92" height="14" rx="5" fill={MP.mustardDeep} {...S} strokeWidth="5" />
      <path d="M0 -50 V-150" stroke={MP.leafDeep} strokeWidth="7" strokeLinecap="round" />
      {leaves.map((i) => {
        const y = -70 - i * 22, side = i % 2 ? 1 : -1, on = i < shown;
        return <path key={i} d={`M0 ${y} Q${side * 34} ${y - 26} ${side * 50} ${y - 6} Q${side * 26} ${y + 10} 0 ${y} Z`} fill={on ? MP.leaf : "#fff"} stroke={INK} strokeWidth="4" strokeDasharray={on ? undefined : "6 5"} className={on ? "mp-leaf is-on" : "mp-leaf"} />;
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- the storm (Storm Surprise)

/** The hut's window after the storm: one pane cracked (never a person or a home harmed), or mended once fixed. */
export function StormWindow({ fixed = false }: { fixed?: boolean }) {
  return (
    <svg className="mp-window" viewBox="0 0 220 180" aria-hidden="true">
      <rect x="10" y="10" width="200" height="160" rx="10" fill={MP.glass} {...S} strokeWidth="7" />
      <path d="M110 10 V170 M10 90 H210" stroke={MP.woodDeep} strokeWidth="9" />
      <path d="M10 140 Q60 128 110 140 T210 140 V170 H10 Z" fill={MP.seaDeep} opacity="0.55" />
      {[40, 70, 160, 188].map((x, i) => <path key={x} d={`M${x} ${20 + i * 6} l-6 14`} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.8" />)}
      {fixed
        ? <rect x="116" y="16" width="88" height="68" rx="4" fill="#E8F6FA" stroke={MP.leafDeep} strokeWidth="5" />
        : <path d="M130 22 L150 46 L140 58 L170 72 L160 50 L190 40 M150 46 L176 30" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />}
      <rect x="10" y="10" width="200" height="160" rx="10" fill="none" {...S} strokeWidth="7" />
    </svg>
  );
}

// ---------------------------------------------------------------- Payday

/** A time card (decoration above the hour rows). */
export function TimeCardIcon() {
  return (
    <svg className="mp-icon" viewBox="0 0 64 64" aria-hidden="true">
      <rect x="10" y="6" width="44" height="54" rx="6" fill={MP.paper} {...S} strokeWidth="4" />
      <circle cx="32" cy="28" r="13" fill="#fff" {...S} strokeWidth="4" />
      <path d="M32 20 V28 L38 32" fill="none" {...S} strokeWidth="4" />
      <path d="M18 50 H46" stroke={MP.mustardDeep} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- Best Buy shelf items (countable, unbranded)

export function ShelfItem({ item, size = 26 }: { item: number; size?: number }) {
  const g = (() => {
    switch (item) {
      case 0: return <><circle cx="16" cy="19" r="11" fill={MP.red} {...S} strokeWidth="2.5" /><path d="M16 8 Q17 4 20 3" fill="none" {...S} strokeWidth="2.5" /><path d="M17 7 Q23 4 25 8 Q20 10 17 7 Z" fill={MP.leaf} {...S} strokeWidth="2" /></>;
      case 1: return <><path d="M6 26 L24 8 L28 12 L10 30 Z" fill={MP.mustard} {...S} strokeWidth="2.5" /><path d="M6 26 L4 32 L10 30" fill={MP.sand} {...S} strokeWidth="2.5" /><path d="M24 8 L28 12" stroke={MP.rose} strokeWidth="4" /></>;
      case 2: return <><ellipse cx="16" cy="19" rx="13" ry="9" fill={MP.wood} {...S} strokeWidth="2.5" /><path d="M9 15 Q11 12 13 15 M15 14 Q17 11 19 14 M21 15 Q23 12 25 15" fill="none" stroke={MP.woodDeep} strokeWidth="2" /></>;
      case 3: return <><path d="M8 8 H24 L22 30 H10 Z" fill="#fff" {...S} strokeWidth="2.5" /><path d="M9 14 H23 L22 30 H10 Z" fill={MP.mustard} opacity="0.8" /><path d="M19 8 L22 2" {...S} strokeWidth="2.5" /><path d="M8 8 H24 L22 30 H10 Z" fill="none" {...S} strokeWidth="2.5" /></>;
      case 4: return <><path d="M16 9 Q10 9 10 17 Q6 30 16 30 Q26 30 22 17 Q22 9 16 9 Z" fill="#B7D46A" {...S} strokeWidth="2.5" /><path d="M16 9 V4" {...S} strokeWidth="2.5" /></>;
      default: return <><rect x="7" y="5" width="18" height="24" rx="2" fill={MP.teal} {...S} strokeWidth="2.5" /><path d="M11 5 V29" stroke="#fff" strokeWidth="2" /><path d="M14 12 H22 M14 17 H22" stroke="#fff" strokeWidth="2" /></>;
    }
  })();
  return <svg className="mp-item" viewBox="0 0 32 34" width={size} height={size} aria-hidden="true">{g}</svg>;
}

// ---------------------------------------------------------------- Fun-envelope things (opportunity cost)

export function ThingIcon({ thing }: { thing: number }) {
  const g = (() => {
    switch (thing) {
      case 0: return <><path d="M24 4 L40 22 L24 44 L8 22 Z" fill={MP.rose} {...S} strokeWidth="3" /><path d="M24 4 V44 M8 22 H40" stroke={INK} strokeWidth="2" /><path d="M24 44 Q30 52 22 56 Q16 60 24 62" fill="none" {...S} strokeWidth="2.5" /></>;
      case 1: return <><rect x="6" y="14" width="36" height="26" rx="4" fill="#fff" {...S} strokeWidth="3" />{[MP.red, MP.mustard, MP.leaf, MP.teal].map((c, i) => <circle key={c} cx={13 + i * 7.5} cy="27" r="3.5" fill={c} />)}<path d="M36 6 L44 14" {...S} strokeWidth="3" /></>;
      case 2: return <path d="M8 10 H20 Q20 4 25 4 Q30 4 30 10 H40 V22 Q46 22 46 27 Q46 32 40 32 V44 H8 Z" fill={MP.teal} {...S} strokeWidth="3" />;
      case 3: return <><rect x="8" y="6" width="32" height="40" rx="3" fill={MP.mustard} {...S} strokeWidth="3" /><path d="M14 6 V46" stroke={INK} strokeWidth="2.5" /><path d="M20 30 Q26 16 34 24" fill="none" stroke="#fff" strokeWidth="3" /></>;
      case 4: return <><rect x="4" y="8" width="40" height="34" rx="4" fill={MP.tealDeep} {...S} strokeWidth="3" />{[[14, 18], [30, 16], [22, 28], [36, 32], [10, 34]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y! - 3} L${x! + 1} ${y! - 1} L${x! + 3} ${y} L${x! + 1} ${y! + 1} L${x} ${y! + 3} L${x! - 1} ${y! + 1} L${x! - 3} ${y} L${x! - 1} ${y! - 1} Z`} fill="#FFE08A" />)}</>;
      case 5: return <><rect x="4" y="16" width="40" height="16" rx="4" fill={MP.grey} {...S} strokeWidth="3" />{[10, 17, 24, 31, 38].map((x) => <rect key={x} x={x - 2} y="20" width="4" height="8" fill={INK} />)}</>;
      case 6: return <><circle cx="24" cy="30" r="14" fill={MP.red} {...S} strokeWidth="3" /><circle cx="24" cy="30" r="4" fill="#fff" {...S} strokeWidth="2" /><path d="M24 26 V4" {...S} strokeWidth="2.5" /></>;
      case 7: return <>{[[14, 32, MP.red], [34, 32, MP.teal], [24, 14, MP.mustard]].map(([x, y, c]) => <circle key={String(c)} cx={x as number} cy={y as number} r="9" fill={c as string} {...S} strokeWidth="3" />)}</>;
      case 8: return <><rect x="4" y="10" width="40" height="30" rx="3" fill="#fff" {...S} strokeWidth="3" /><path d="M4 25 H44 M24 10 V40" stroke={INK} strokeWidth="2" /><rect x="8" y="14" width="12" height="7" fill={MP.mustard} /><rect x="28" y="29" width="12" height="7" fill={MP.teal} /></>;
      case 9: return <><path d="M6 10 Q16 6 24 12 Q32 6 42 10 V42 Q32 38 24 44 Q16 38 6 42 Z" fill={MP.cream} {...S} strokeWidth="3" /><path d="M24 12 V44" stroke={INK} strokeWidth="2.5" /><path d="M11 22 Q11 17 15 17 Q19 17 19 21 Q19 24 15 26 V29" fill="none" stroke={MP.mustardDeep} strokeWidth="3" strokeLinecap="round" /><circle cx="15" cy="34" r="2" fill={MP.mustardDeep} /></>;
      case 10: return <><path d="M10 18 L24 6 L38 18 Z" fill={MP.red} {...S} strokeWidth="3" /><rect x="12" y="18" width="24" height="20" fill={MP.wood} {...S} strokeWidth="3" /><rect x="8" y="38" width="32" height="5" rx="2" fill={MP.woodDeep} {...S} strokeWidth="2.5" /><path d="M24 43 V58" {...S} strokeWidth="3" /></>;
      default: return <><path d="M10 40 Q24 -6 38 40" fill="none" stroke={MP.rose} strokeWidth="4" /><rect x="6" y="38" width="8" height="16" rx="3" fill={MP.mustard} {...S} strokeWidth="3" /><rect x="34" y="38" width="8" height="16" rx="3" fill={MP.mustard} {...S} strokeWidth="3" /></>;
    }
  })();
  return <svg className="mp-thing" viewBox="0 0 48 62" aria-hidden="true">{g}</svg>;
}

// ---------------------------------------------------------------- objects, mascot, sticker

/** The small art for each inner game (the shared runner's ObjectArt). */
export function MpObject({ kind }: { kind: string }) {
  switch (kind) {
    case "envelopes": return <svg viewBox="-4 -4 68 48" className="mp-icon" aria-hidden="true"><EnvelopeShape w={60} h={40} /></svg>;
    case "bestbuy": return <svg viewBox="0 0 32 34" className="mp-icon" aria-hidden="true"><circle cx="16" cy="19" r="11" fill={MP.red} {...S} strokeWidth="2.5" /></svg>;
    case "storm": return <svg viewBox="0 0 220 180" className="mp-icon" aria-hidden="true"><rect x="10" y="10" width="200" height="160" rx="10" fill={MP.glass} {...S} strokeWidth="9" /></svg>;
    case "seed": return <svg viewBox="-120 -200 240 213" className="mp-icon" aria-hidden="true"><SeedBankHouse /></svg>;
    default: return <TimeCardIcon />;
  }
}
export function BudgeMascot({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) {
  // older register (9–12): calm nods instead of a bouncing celebration
  return <Budge state={state === "celebrating" ? "encouraging" : state} talking={talking} size={size ?? "100%"} />;
}
export function NoBasket() {
  return <svg viewBox="0 0 10 10" className="mp-nobasket" aria-hidden="true" />;
}

/** "Month Planner" sticker: an envelope tucked into a calendar page, with a tiny telescope sticker on the flap. */
export function MonthPlannerSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art mp-sticker" role="img" aria-label="Month Planner sticker: an envelope tucked into a calendar page, with a tiny telescope on the flap">
      <circle cx="120" cy="120" r="112" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="98" fill={MP.cream} stroke={MP.mustard} strokeWidth="6" />
      {/* the calendar page */}
      <g transform="translate(52 44) rotate(-6 68 70)">
        <rect width="136" height="140" rx="10" fill={MP.paper} {...S} strokeWidth="5" />
        <rect width="136" height="30" rx="10" fill={MP.teal} {...S} strokeWidth="5" />
        {[30, 66, 102].map((x) => <circle key={x} cx={x} cy="0" r="6" fill={MP.grey} {...S} strokeWidth="3" />)}
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={12 + (i % 4) * 29} y={42 + Math.floor(i / 4) * 26} width="22" height="18" rx="3" fill={i < 6 ? "#EEF6EE" : "#fff"} stroke="#B9AE94" strokeWidth="2.5" />)}
      </g>
      {/* the envelope tucked in front, flap up, with the telescope sticker */}
      <g transform="translate(66 118) rotate(4 54 34)">
        <rect width="112" height="70" rx="8" fill={MP.mustard} {...S} strokeWidth="5" />
        <path d="M4 4 L56 40 L108 4" fill={MP.mustardDeep} {...S} strokeWidth="5" />
        <g transform="translate(40 14) rotate(-20)">
          <rect x="0" y="0" width="34" height="11" rx="3" fill={MP.teal} {...S} strokeWidth="3" />
          <rect x="-6" y="-2" width="9" height="15" rx="2" fill={MP.tealDeep} {...S} strokeWidth="3" />
          <path d="M18 11 L12 26 M18 11 L24 26" {...S} strokeWidth="3" />
        </g>
      </g>
      <path d="M178 54 L183 67 L197 68 L186 76 L190 90 L178 82 L166 90 L170 76 L159 68 L173 67 Z" fill="#FFE08A" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
