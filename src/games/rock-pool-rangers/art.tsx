import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { INK } from "../../characters/palette";
import { parseKey, parsePool, type CreatureId, type HidePlace, type Living } from "./generator";

/**
 * Ripple's Rock Pool Rangers — original SVG art (no stock, no emoji). A temperate rocky shore at low tide: grey-brown
 * rocks, bladderwrack, sand, little pools. Animals are drawn simply and true to their real shape (a periwinkle's spiral,
 * a limpet's low cone, a sea star's five arms) so the features the games ask about can be seen. Ink outline = palette INK.
 */
export const RP = {
  sea: "#5FB8E6", seaDeep: "#3C93C4", foam: "#E8F7FF", sand: "#F3DFA8", sandDeep: "#DCC084",
  rock: "#9C8F86", rockDark: "#7A6E67", rockLight: "#BDB2A8", pool: "#8FD3EE", weed: "#6F8B2F", weedDark: "#4F6A1F",
  sun: "#FFD43B", paper: "#FFFDF6", ok: "#5BC46A", no: "#FF6B6B",
} as const;
const SW = 3.5;

// ---------------------------------------------------------------- background

export function ShoreBackground() {
  return (
    <svg className="scene-bg bg rp-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="rp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9FDCFF" /><stop offset="1" stopColor="#E6F7FF" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#rp-sky)" />
      <circle cx="1360" cy="130" r="64" fill={RP.sun} opacity="0.9" />
      <g fill="#fff" opacity="0.85">
        <ellipse cx="300" cy="140" rx="90" ry="26" /><ellipse cx="360" cy="124" rx="60" ry="24" />
        <ellipse cx="980" cy="96" rx="70" ry="20" /><ellipse cx="1030" cy="84" rx="44" ry="18" />
      </g>
      {/* the sea, far out at low tide */}
      <path d="M0 330 Q200 316 400 330 T800 330 T1200 330 T1600 330 V470 H0 Z" fill={RP.sea} />
      <path className="rp-wave" d="M0 340 Q100 330 200 340 T400 340 T600 340 T800 340 T1000 340 T1200 340 T1400 340 T1600 340" fill="none" stroke={RP.foam} strokeWidth="6" strokeLinecap="round" opacity="0.8" />
      <path d="M0 450 Q300 420 620 446 T1200 440 T1600 452 V900 H0 Z" fill={RP.sand} />
      {/* rocks with pools */}
      <path d="M-20 900 L-20 560 Q80 500 210 530 Q330 470 470 540 Q560 600 520 700 Q600 760 560 900 Z" fill={RP.rock} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
      <path d="M1620 900 L1620 540 Q1500 480 1380 530 Q1250 490 1140 560 Q1060 640 1110 720 Q1040 800 1080 900 Z" fill={RP.rock} stroke={INK} strokeWidth="7" strokeLinejoin="round" />
      <ellipse cx="250" cy="650" rx="120" ry="34" fill={RP.pool} stroke={INK} strokeWidth="6" />
      <ellipse cx="1370" cy="640" rx="130" ry="36" fill={RP.pool} stroke={INK} strokeWidth="6" />
      <path d="M180 646 Q220 638 260 646 M1310 636 Q1350 628 1400 636" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
      {/* bladderwrack on the rocks */}
      <g fill={RP.weed} stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M420 560 Q440 600 410 640 Q450 620 470 660 Q480 610 450 580 Z" />
        <path d="M1160 580 Q1150 620 1180 660 Q1140 650 1120 690 Q1110 640 1140 600 Z" />
      </g>
      <g fill={RP.sandDeep} opacity="0.6">
        <circle cx="700" cy="620" r="6" /><circle cx="760" cy="700" r="5" /><circle cx="880" cy="640" r="7" /><circle cx="960" cy="760" r="5" /><circle cx="820" cy="820" r="6" />
      </g>
    </svg>
  );
}
export const NoBasket = () => <span aria-hidden="true" />;

// ---------------------------------------------------------------- animals and other living things (viewBox 0 0 100 100)

export type Pose = "normal" | "closed" | "open";

function Periwinkle({ pose }: { pose: Pose }) {
  return (
    <g>
      {pose !== "closed" && <path d="M22 74 Q30 64 50 66 L74 68 Q82 70 80 76 Z" fill="#B9A17A" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />}
      {pose !== "closed" && <path d="M26 70 L14 60 M30 68 L22 56" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
      <path d="M30 70 C24 46 44 26 64 32 C80 37 84 58 72 70 Z" fill="#6E6A3C" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M44 66 C38 52 48 40 60 42 C70 44 72 56 64 62 C58 66 52 60 56 54" fill="none" stroke="#C9C08A" strokeWidth="3.5" strokeLinecap="round" />
      {pose === "closed" && <ellipse cx="44" cy="68" rx="11" ry="5" fill="#8A5A3A" stroke={INK} strokeWidth="2.5" />}
    </g>
  );
}
function Limpet({ pose }: { pose: Pose }) {
  const lift = pose === "open" ? -8 : 0;
  return (
    <g>
      <path d="M8 82 H92" stroke={INK} strokeWidth={SW} strokeLinecap="round" />
      {pose === "open" && <path d="M22 80 Q50 72 78 80" fill="#E8C9A0" stroke={INK} strokeWidth="2.5" />}
      <g transform={`translate(0 ${lift})`}>
        <path d="M14 80 Q30 40 52 34 Q72 40 86 80 Z" fill="#C9B79A" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M52 36 L30 79 M52 36 L42 80 M52 36 L60 80 M52 36 L72 80" stroke="#8E7B62" strokeWidth="2.5" />
      </g>
      {pose === "closed" && <g fill={RP.pool} stroke={INK} strokeWidth="1.5"><path d="M20 90 q3 -6 6 0 a3 3 0 0 1 -6 0Z" /><path d="M74 90 q3 -6 6 0 a3 3 0 0 1 -6 0Z" /></g>}
    </g>
  );
}
function Mussel({ pose }: { pose: Pose }) {
  return (
    <g transform="rotate(-24 50 50)">
      {pose === "open" && <path d="M18 54 Q50 76 86 52" fill="#F2C49B" stroke={INK} strokeWidth="2.5" />}
      <path d="M14 52 C20 28 64 22 88 46 C80 62 40 68 14 52 Z" fill="#2F3E6B" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M22 50 C34 40 60 38 78 46 M30 54 C44 48 62 48 74 52" fill="none" stroke="#6F86C2" strokeWidth="2.5" strokeLinecap="round" />
      {pose === "open" && <path d="M14 56 C30 74 66 76 88 54" fill="none" stroke={INK} strokeWidth={SW} />}
    </g>
  );
}
function Whelk() {
  return (
    <g>
      <path d="M34 84 C24 70 30 46 46 30 L58 10 L62 34 C76 50 74 74 60 86 Z" fill="#EFE3C6" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M40 62 Q54 56 68 62 M44 46 Q54 42 64 46 M50 30 Q56 28 60 30" fill="none" stroke="#B88B5A" strokeWidth="4" strokeLinecap="round" />
      <path d="M44 84 Q50 72 58 84" fill="#8A5A3A" stroke={INK} strokeWidth="2.5" />
    </g>
  );
}
function Anemone({ pose }: { pose: Pose }) {
  if (pose === "closed") {
    return (
      <g>
        <path d="M18 84 C16 52 84 52 82 84 Z" fill="#C8323C" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M34 66 Q40 62 46 64" stroke="#F08A8F" strokeWidth="3" fill="none" strokeLinecap="round" />
        <g fill={RP.pool} stroke={INK} strokeWidth="1.5"><path d="M30 50 q3 -6 6 0 a3 3 0 0 1 -6 0Z" /><path d="M64 48 q3 -6 6 0 a3 3 0 0 1 -6 0Z" /></g>
      </g>
    );
  }
  const tent = Array.from({ length: 9 }, (_, i) => {
    const t = Math.PI * (1.08 + (i / 8) * 0.84);
    const x = 50 + Math.cos(t) * 30, y = 46 + Math.sin(t) * 26;
    return `M${50 + Math.cos(t) * 14} ${48 + Math.sin(t) * 8} Q${(x + 50) / 2} ${y - 4} ${x} ${y}`;
  });
  return (
    <g>
      <g stroke={INK} strokeWidth="9" strokeLinecap="round" fill="none">{tent.map((d) => <path key={d} d={d} />)}</g>
      <g stroke="#E0505A" strokeWidth="5" strokeLinecap="round" fill="none">{tent.map((d) => <path key={d} d={d} />)}</g>
      <path d="M26 86 C24 60 34 48 50 48 C66 48 76 60 74 86 Z" fill="#C8323C" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <ellipse cx="50" cy="50" rx="18" ry="5" fill="#8E1E28" stroke={INK} strokeWidth="2.5" />
    </g>
  );
}
function SeaStar() {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 44 : 17;
    return `${50 + Math.cos(a) * r} ${52 + Math.sin(a) * r}`;
  });
  return (
    <g>
      <path d={`M${pts.join(" L")} Z`} fill="#FF8A3D" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <g fill="#FFD3A8">
        {Array.from({ length: 5 }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; return [14, 24].map((r) => <circle key={`${i}-${r}`} cx={50 + Math.cos(a) * r} cy={52 + Math.sin(a) * r} r="3" />); })}
      </g>
    </g>
  );
}
function BrittleStar() {
  return (
    <g>
      {Array.from({ length: 5 }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        const b = a + 0.5;
        const x1 = 50 + Math.cos(a) * 24, y1 = 52 + Math.sin(a) * 24;
        const x2 = 50 + Math.cos(b) * 46, y2 = 52 + Math.sin(b) * 46;
        return <g key={i}><path d={`M50 52 Q${x1} ${y1} ${x2} ${y2}`} stroke={INK} strokeWidth="8" strokeLinecap="round" fill="none" /><path d={`M50 52 Q${x1} ${y1} ${x2} ${y2}`} stroke="#9A7FB5" strokeWidth="4" strokeLinecap="round" fill="none" /></g>;
      })}
      <circle cx="50" cy="52" r="12" fill="#B79CD0" stroke={INK} strokeWidth={SW} />
      <path d="M50 44 L52 50 L58 50 L53 54 L55 60 L50 56 L45 60 L47 54 L42 50 L48 50 Z" fill="#E4D6F0" />
    </g>
  );
}
function Crab({ hermit = false }: { hermit?: boolean }) {
  const body = hermit ? "#E0603A" : "#5E8C3A";
  const legs = hermit ? "#C94E2C" : "#4D7530";
  return (
    <g>
      {/* legs (drawn, never counted) */}
      <g stroke={INK} strokeWidth="7" strokeLinecap="round" fill="none">
        <path d="M30 60 L14 70 L10 82 M32 64 L20 78 L18 88 M36 66 L30 82" />
        {!hermit && <path d="M70 60 L86 70 L90 82 M68 64 L80 78 L82 88 M64 66 L70 82" />}
      </g>
      <g stroke={legs} strokeWidth="3.5" strokeLinecap="round" fill="none">
        <path d="M30 60 L14 70 L10 82 M32 64 L20 78 L18 88 M36 66 L30 82" />
        {!hermit && <path d="M70 60 L86 70 L90 82 M68 64 L80 78 L82 88 M64 66 L70 82" />}
      </g>
      {/* claws */}
      <path d="M30 50 L18 36" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M30 50 L18 36" stroke={legs} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M8 34 C8 20 24 18 26 30 L20 30 L22 38 C14 42 8 40 8 34 Z" fill={body} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {!hermit && <>
        <path d="M70 50 L82 36" stroke={INK} strokeWidth="7" strokeLinecap="round" />
        <path d="M70 50 L82 36" stroke={legs} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M92 34 C92 20 76 18 74 30 L80 30 L78 38 C86 42 92 40 92 34 Z" fill={body} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      </>}
      {hermit ? (
        <>
          <path d="M44 86 C30 76 36 46 56 40 C80 34 94 54 88 72 C84 86 64 92 44 86 Z" fill="#EFE3C6" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M60 52 C74 50 80 66 70 74 C62 80 54 72 58 64" fill="none" stroke="#B88B5A" strokeWidth="4" strokeLinecap="round" />
          <path d="M28 66 C24 52 34 44 46 50 L44 70 Z" fill={body} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M34 48 L32 36 M40 48 L42 36" stroke={INK} strokeWidth="2.5" />
          <circle cx="32" cy="34" r="4" fill={INK} /><circle cx="42" cy="34" r="4" fill={INK} />
        </>
      ) : (
        <>
          <path d="M22 56 C20 38 36 30 50 30 C64 30 80 38 78 56 C74 68 26 68 22 56 Z" fill={body} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M42 32 L40 22 M58 32 L60 22" stroke={INK} strokeWidth="2.5" />
          <circle cx="40" cy="20" r="4" fill={INK} /><circle cx="60" cy="20" r="4" fill={INK} />
          <path d="M34 48 Q50 54 66 48" fill="none" stroke="#8DB85E" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}
function Prawn() {
  return (
    <g>
      <path d="M26 40 Q6 20 4 8 M30 38 Q20 14 26 4" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M24 44 C30 30 60 28 76 40 C88 50 88 66 78 74 L70 66 C74 58 70 50 60 48 C46 46 36 52 24 44 Z" fill="#F3E8E2" fillOpacity="0.85" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M78 74 L88 86 M78 74 L72 88 M78 74 L82 90" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M42 44 L44 52 M52 42 L54 50 M62 42 L64 50" stroke="#D99A8A" strokeWidth="2.5" />
      <path d="M38 50 L34 62 M46 50 L44 62 M54 50 L54 62 M62 50 L64 60" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <circle cx="30" cy="40" r="3.5" fill={INK} />
    </g>
  );
}
function Fish({ goby = false }: { goby?: boolean }) {
  const body = goby ? "#D9C08E" : "#8C7A4E";
  return (
    <g>
      <path d="M78 52 L96 38 L94 66 Z" fill={body} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M8 54 C10 38 34 32 56 36 C70 38 80 46 80 52 C80 60 68 66 54 68 C32 70 8 66 8 54 Z" fill={body} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      {goby ? (
        <>
          <path d="M30 37 Q36 24 44 35 M52 36 Q60 24 68 40" fill="#C9AE78" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          <g fill="#8E7346"><circle cx="40" cy="52" r="3" /><circle cx="52" cy="58" r="3" /><circle cx="62" cy="50" r="2.5" /><circle cx="30" cy="58" r="2.5" /></g>
          <circle cx="20" cy="46" r="6" fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx="21" cy="46" r="3" fill={INK} />
        </>
      ) : (
        <>
          <path d="M26 36 C40 26 64 28 76 44" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path d="M26 36 C40 26 64 28 76 44" fill="none" stroke="#B59C66" strokeWidth="3" strokeLinecap="round" />
          <path d="M30 50 Q44 46 56 52 M36 60 Q48 56 60 60" fill="none" stroke="#5F5232" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="18" cy="46" r="5" fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx="17" cy="46" r="2.5" fill={INK} />
        </>
      )}
      <path d="M40 64 L36 76 L48 68" fill={body} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M12 58 Q16 60 20 58" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}
function Jelly() {
  return (
    <g>
      <path d="M34 54 Q30 70 36 90 M46 56 Q42 74 48 92 M56 56 Q60 74 54 90 M66 54 Q70 70 64 88" fill="none" stroke="#B9A7E0" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 54 C14 24 86 24 86 54 Q76 50 68 56 Q60 50 50 56 Q40 50 32 56 Q24 50 14 54 Z" fill="#DCD3F5" fillOpacity="0.9" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <g fill="none" stroke="#9C86D6" strokeWidth="3"><circle cx="36" cy="42" r="5" /><circle cx="50" cy="38" r="5" /><circle cx="64" cy="42" r="5" /></g>
    </g>
  );
}
function Seaweed() {
  return (
    <g fill={RP.weed} stroke={INK} strokeWidth={SW} strokeLinejoin="round">
      <path d="M48 92 C46 70 40 58 30 44 C24 34 28 20 36 14 C38 28 44 34 50 46 C54 34 62 24 70 20 C72 34 64 48 56 58 C60 70 58 82 56 92 Z" />
      <g fill="#A6B84E" stroke={INK} strokeWidth="2"><ellipse cx="34" cy="30" rx="4" ry="5" /><ellipse cx="64" cy="34" rx="4" ry="5" /><ellipse cx="46" cy="62" rx="4" ry="5" /></g>
    </g>
  );
}
function Plankton() {
  return (
    <g>
      <circle cx="50" cy="50" r="40" fill="#D8F1FB" stroke={INK} strokeWidth={SW} />
      <g stroke={INK} strokeWidth="2">
        <circle cx="36" cy="40" r="6" fill="#8FD48A" /><path d="M58 32 l10 4 l-4 9 l-10 -4 Z" fill="#B7E07A" />
        <circle cx="62" cy="60" r="5" fill="#8FD48A" /><path d="M30 60 q6 -8 12 0 q-6 8 -12 0Z" fill="#E9D27A" />
        <circle cx="48" cy="70" r="3.5" fill="#B7E07A" /><circle cx="70" cy="44" r="3" fill="#E9D27A" />
      </g>
      <path d="M22 30 Q30 18 44 14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}
function Gull() {
  return (
    <g>
      <path d="M24 60 C22 40 44 32 62 40 L88 44 L66 52 C66 68 50 78 34 74 Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M34 50 C50 44 70 46 90 30 C78 56 56 62 40 62 Z" fill="#A9B4C2" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M20 46 L6 50 L20 54 Z" fill="#FFD43B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="10" cy="51" r="1.8" fill="#E0505A" />
      <path d="M24 38 C18 38 16 46 20 50 C24 54 30 50 30 44 C30 40 28 38 24 38 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <circle cx="24" cy="44" r="2.5" fill={INK} />
      <path d="M40 74 L38 88 M48 74 L48 88" stroke="#E8A53A" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** One living thing, centred in a 100 × 100 box. */
export function Creature({ id, pose = "normal" }: { id: Living | string; pose?: Pose }) {
  switch (id) {
    case "periwinkle": return <Periwinkle pose={pose} />;
    case "limpet": return <Limpet pose={pose} />;
    case "mussel": return <Mussel pose={pose} />;
    case "whelk": return <Whelk />;
    case "anemone": return <Anemone pose={pose} />;
    case "star": return <SeaStar />;
    case "brittle": return <BrittleStar />;
    case "crab": return <Crab />;
    case "hermit": return <Crab hermit />;
    case "prawn": return <Prawn />;
    case "blenny": return <Fish />;
    case "goby": return <Fish goby />;
    case "jelly": return <Jelly />;
    case "seaweed": return <Seaweed />;
    case "plankton": return <Plankton />;
    case "gull": return <Gull />;
    case "tide": return <TideIcon />;
    default: return <Periwinkle pose={pose} />;
  }
}
function TideIcon() {
  return (
    <g>
      <path d="M6 66 Q20 56 34 66 T62 66 T94 66 V92 H6 Z" fill={RP.sea} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M50 52 V14 M38 26 L50 12 L62 26" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M50 52 V14 M38 26 L50 12 L62 26" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** A card picture: `animal~<id>`. */
export function AnimalArt({ art }: { art: string | undefined }) {
  return <svg viewBox="0 0 100 100" className="rp-art" aria-hidden="true"><Creature id={parseKey(art)[1] ?? "periwinkle"} /></svg>;
}

// ---------------------------------------------------------------- Tide Clock pictures (viewBox 0 0 120 100)

const Sun = ({ x, y, r = 12 }: { x: number; y: number; r?: number }) => (
  <g>
    <g stroke="#E8A800" strokeWidth="3" strokeLinecap="round">{Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M${x + Math.cos(a) * (r + 3)} ${y + Math.sin(a) * (r + 3)} L${x + Math.cos(a) * (r + 8)} ${y + Math.sin(a) * (r + 8)}`} />; })}</g>
    <circle cx={x} cy={y} r={r} fill={RP.sun} stroke={INK} strokeWidth="2.5" />
  </g>
);
const Drops = ({ pts }: { pts: [number, number][] }) => (
  <g fill={RP.pool} stroke={INK} strokeWidth="1.5">{pts.map(([x, y], i) => <path key={i} d={`M${x} ${y} q3 -7 6 0 a3 3 0 0 1 -6 0Z`} />)}</g>
);
/** `hide~<animal>~<place>`: how the animal stays wet (its way), on a hot dry rock (or wide open in the sun), up on the dry sand. */
export function HideArt({ art }: { art: string | undefined }) {
  const [, animal = "crab", place = "sun"] = parseKey(art);
  const p = place as HidePlace;
  const put = (pose: Pose, x = 34, y = 30, s = 0.52) => <g transform={`translate(${x} ${y}) scale(${s})`}><Creature id={animal} pose={pose} /></g>;
  return (
    <svg viewBox="0 0 120 100" className="rp-art" aria-hidden="true">
      {p === "sand" && <>
        <rect x="0" y="0" width="120" height="100" fill="#FFF3CF" />
        <Sun x={98} y={20} />
        <path d="M0 70 Q40 56 80 66 T120 62 V100 H0 Z" fill={RP.sand} stroke={INK} strokeWidth="2.5" />
        {put("normal", 30, 34)}
        <path d="M14 30 q4 -6 0 -12 M22 32 q4 -6 0 -12" stroke="#E8A800" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>}
      {p === "sun" && <>
        <rect x="0" y="0" width="120" height="100" fill="#FFF3CF" />
        <Sun x={98} y={20} />
        <path d="M6 96 Q10 64 40 60 Q70 54 104 66 Q116 78 114 96 Z" fill={RP.rockLight} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        {put(animal === "crab" || animal === "blenny" ? "normal" : "open", 32, 20)}
        <path d="M14 30 q4 -6 0 -12 M22 32 q4 -6 0 -12" stroke="#E8A800" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </>}
      {p === "weed" && <>
        <rect x="0" y="0" width="120" height="100" fill="#E3F2F7" />
        <path d="M4 96 Q8 62 40 58 Q72 52 106 64 Q118 76 116 96 Z" fill={RP.rock} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        {put("normal", 34, 30, 0.5)}
        <g fill={RP.weed} stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M14 58 C30 40 52 44 60 60 C70 44 92 40 104 60 C96 64 92 72 84 70 C76 76 66 70 60 72 C52 76 42 70 34 72 C26 74 20 66 14 58 Z" />
        </g>
        <Drops pts={[[30, 84], [76, 86], [92, 78]]} />
      </>}
      {p === "pool" && <>
        <rect x="0" y="0" width="120" height="100" fill="#E3F2F7" />
        <path d="M2 96 Q4 50 30 46 Q60 40 92 46 Q118 52 118 96 Z" fill={RP.rock} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <ellipse cx="60" cy="72" rx="46" ry="18" fill={RP.pool} stroke={INK} strokeWidth="2.5" />
        {put("normal", 36, 46, 0.46)}
        <path d="M24 66 Q36 60 48 66" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <path d="M84 30 Q100 22 110 34" fill="none" stroke={RP.weedDark} strokeWidth="5" strokeLinecap="round" />
      </>}
      {p === "close" && <>
        <rect x="0" y="0" width="120" height="100" fill="#E3F2F7" />
        <path d="M4 96 Q8 62 40 58 Q72 52 106 64 Q118 76 116 96 Z" fill={RP.rock} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        {put("closed", 34, 24)}
        <Drops pts={[[22, 30], [92, 34], [86, 84]]} />
      </>}
    </svg>
  );
}

/** `tide~<id>`: pictures for the tide questions (labels say them; Ripple reads them). */
export function TideArt({ art }: { art: string | undefined }) {
  const id = parseKey(art)[1] ?? "back";
  const beach = (sea: number) => (
    <>
      <rect width="120" height="100" fill="#E6F7FF" />
      <path d={`M0 ${sea} Q30 ${sea - 6} 60 ${sea} T120 ${sea} V100 H0 Z`} fill={RP.sand} stroke={INK} strokeWidth="2.5" />
      <path d={`M0 0 H120 V${sea - 4} Q90 ${sea - 10} 60 ${sea - 4} T0 ${sea - 4} Z`} fill={RP.sea} opacity="0.9" />
    </>
  );
  const arrow = (d: string) => <><path d={d} fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d={d} fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></>;
  return (
    <svg viewBox="0 0 120 100" className="rp-art" aria-hidden="true">
      {id === "back" && <>{beach(40)}{arrow("M60 34 V82 M48 70 L60 84 L72 70")}<path d="M10 92 Q20 86 30 92" stroke={RP.seaDeep} strokeWidth="3" fill="none" /></>}
      {id === "away" && <>{beach(26)}{arrow("M60 84 V34 M48 46 L60 32 L72 46")}<Sun x={100} y={70} r={9} /></>}
      {id === "dry" && <>
        <rect width="120" height="100" fill="#FFF3CF" /><Sun x={98} y={20} />
        <path d="M0 50 H120 V100 H0 Z" fill="#E2C98E" stroke={INK} strokeWidth="2.5" />
        <path d="M10 62 L30 70 L26 86 M30 70 L52 64 L70 76 L66 94 M70 76 L94 66 L110 80" fill="none" stroke="#9C7F45" strokeWidth="3" strokeLinecap="round" />
      </>}
      {id === "twice" && <>
        <rect width="120" height="100" fill="#EAF6FF" />
        <path d="M14 70 A46 46 0 0 1 106 70" fill="none" stroke={INK} strokeWidth="3" strokeDasharray="5 5" />
        <Sun x={22} y={56} r={9} />
        <path d="M100 46 A10 10 0 1 0 104 64 A8 8 0 1 1 100 46 Z" fill="#FFF2B3" stroke={INK} strokeWidth="2.5" />
        {[38, 82].map((x) => <path key={x} d={`M${x - 10} 30 Q${x - 5} 22 ${x} 30 T${x + 10} 30`} fill="none" stroke={RP.seaDeep} strokeWidth="4" strokeLinecap="round" />)}
        <path d="M0 78 Q30 72 60 78 T120 78 V100 H0 Z" fill={RP.sea} stroke={INK} strokeWidth="2.5" />
      </>}
      {id === "year" && <>
        <rect width="120" height="100" fill="#F4F1F8" />
        <rect x="26" y="18" width="68" height="70" rx="8" fill="#fff" stroke={INK} strokeWidth="3" />
        <rect x="26" y="18" width="68" height="18" rx="8" fill={RP.no} stroke={INK} strokeWidth="3" />
        <g fill={RP.rockLight}>{Array.from({ length: 12 }, (_, i) => <rect key={i} x={34 + (i % 4) * 14} y={44 + Math.floor(i / 4) * 13} width="9" height="8" rx="2" />)}</g>
        <path d="M34 48 Q37 44 40 48 T46 48" fill="none" stroke={RP.seaDeep} strokeWidth="3" strokeLinecap="round" />
      </>}
      {id === "never" && <>
        <rect width="120" height="100" fill="#F4F1F8" />
        <path d="M24 58 Q42 42 60 58 T96 58" fill="none" stroke={RP.seaDeep} strokeWidth="8" strokeLinecap="round" />
        <circle cx="60" cy="54" r="34" fill="none" stroke={INK} strokeWidth="5" />
        <path d="M36 78 L84 30" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      </>}
      {id === "covered" && <>
        <rect width="120" height="100" fill={RP.sea} />
        <path d="M10 96 Q14 70 40 66 Q70 60 100 70 Q114 80 112 96 Z" fill={RP.rockDark} stroke={INK} strokeWidth="2.5" opacity="0.7" />
        <path d="M0 30 Q15 22 30 30 T60 30 T90 30 T120 30" fill="none" stroke={RP.foam} strokeWidth="4" strokeLinecap="round" />
        <path d="M0 48 Q15 40 30 48 T60 48 T90 48 T120 48" fill="none" stroke={RP.foam} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      </>}
      {id === "stay" && <>
        <rect width="120" height="100" fill="#FFF3CF" /><Sun x={100} y={18} r={9} />
        <path d="M0 88 Q30 82 60 88 T120 88 V100 H0 Z" fill={RP.sea} stroke={INK} strokeWidth="2.5" />
        <path d="M8 86 Q12 46 40 42 Q72 36 104 48 Q116 64 112 86 Z" fill={RP.rockLight} stroke={INK} strokeWidth="2.5" />
        <ellipse cx="58" cy="58" rx="22" ry="7" fill={RP.pool} stroke={INK} strokeWidth="2.5" />
      </>}
      {id === "gone" && <>
        <rect width="120" height="100" fill="#E6F7FF" />
        <path d="M6 90 Q10 60 36 56 Q66 50 100 60 Q114 72 112 90 Z" fill={RP.rock} stroke={INK} strokeWidth="2.5" strokeDasharray="6 5" opacity="0.6" />
        {arrow("M30 50 Q60 20 92 34 M84 24 L94 34 L82 42")}
      </>}
    </svg>
  );
}

// ---------------------------------------------------------------- Pool Count pictures

/** Fixed spots in a 200 × 120 pool (deterministic layout; never overlapping). */
const SPOTS: [number, number][] = [[56, 36], [100, 34], [144, 36], [34, 67], [78, 67], [122, 67], [166, 67], [76, 98], [124, 98]];
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
/** The rendered width of an SVG (so its labels can be drawn at a fixed screen size). */
function useSvgWidth(): [React.RefObject<SVGSVGElement | null>, number] {
  const ref = useRef<SVGSVGElement>(null);
  const [w, setW] = useState(200);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      // a pool keeps its 200 × 130 shape: the drawn width is the smaller of the box's width and height × 200/130
      const drawn = Math.min(r.width, (r.height * 200) / 130);
      if (drawn > 0) setW((old) => (Math.abs(old - drawn) < 1 ? old : drawn));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/**
 * A rock pool with its animals. `lit` = kinds counted so far in the worked model (one of each gets a numbered ring).
 * The model's numbers are drawn at a fixed screen size (at least 14 px), however small the pool is drawn.
 */
export function PoolArt({ art, lit = -1 }: { art: string | undefined; lit?: number }) {
  const groups = parsePool(art);
  const all = groups.flatMap((g, gi) => Array.from({ length: g.n }, (_, j) => ({ kind: g.kind, gi, first: j === 0 })));
  const h = hash(art ?? "");
  const order = SPOTS.map((_, i) => i).sort((a, b) => ((a * 7 + h) % 11) - ((b * 7 + h) % 11));
  const [ref, drawn] = useSvgWidth();
  const k = 200 / Math.max(60, drawn); // user units per screen pixel
  const font = Math.max(11, 14 * k);
  const r = Math.max(8, font * 0.72);
  return (
    <svg ref={ref} viewBox="0 0 200 130" className="rp-art rp-pool-art" aria-hidden="true">
      <path d="M4 70 C4 20 50 6 100 8 C150 6 196 20 196 70 C196 118 150 128 100 126 C50 128 4 118 4 70 Z" fill={RP.rock} stroke={INK} strokeWidth="4" />
      <path d="M16 70 C16 30 56 18 100 20 C144 18 184 30 184 70 C184 108 144 116 100 114 C56 116 16 108 16 70 Z" fill={RP.pool} stroke={INK} strokeWidth="3" />
      <path d="M40 36 Q60 28 80 34" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
      {all.slice(0, SPOTS.length).map((a, i) => {
        const [x, y] = SPOTS[order[i]!]!;
        const on = a.first && a.gi <= lit;
        return (
          <g key={i} transform={`translate(${x - 19} ${y - 19})`}>
            {on && <circle cx="19" cy="19" r="20" fill="#FFF3BF" stroke="#B07F00" strokeWidth="3" />}
            <g transform="scale(0.38)"><Creature id={a.kind} /></g>
            {on && <g><circle cx="34" cy="4" r={r} fill="#FFD43B" stroke={INK} strokeWidth={Math.max(2, 2 * k)} /><text x="34" y={4 + font * 0.36} textAnchor="middle" className="rp-svg-num" style={{ fontSize: font }}>{a.gi + 1}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- sorting pages and the promise boxes (viewBox 0 0 60 30)

/**
 * Page and box icons. They draw the FEATURE, never an animal that is dealt as a card (that would give the answer
 * away): an empty spiral shell outline (crossed out for "No shell"), a bent, jointed leg, an arm spreading from a
 * middle, a plain body with neither; for the ways of staying wet, seaweed with drops, a pool, a press-down onto a
 * rock, a little round door, a shell closing, and things drawn in towards a middle.
 */
const ShellOutline = () => (
  <g fill="none" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    <path d="M20 24 C16 14 24 5 33 7 C41 9 43 18 38 24 Z" fill="#fff" />
    <path d="M27 22 C24 16 28 11 33 12 C37 13 37 18 34 20 C32 21 30 19 31 17" />
  </g>
);
export function BinArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 60 30" className="rp-bin-art" aria-hidden="true">
      {id === "shell" && <g transform="translate(1 0)"><ShellOutline /></g>}
      {id === "noshell" && <g transform="translate(1 0)"><g opacity="0.55"><ShellOutline /></g><path d="M18 5 L44 26" stroke={RP.no} strokeWidth="4" strokeLinecap="round" /><path d="M18 5 L44 26" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" /></g>}
      {id === "legs" && <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 8 L26 13 L22 26 M34 8 L46 13 L42 26" stroke={INK} strokeWidth="5" />
        <path d="M14 8 L26 13 L22 26 M34 8 L46 13 L42 26" stroke="#9FD6C2" strokeWidth="2.5" />
        <g fill={INK}><circle cx="26" cy="13" r="2.2" /><circle cx="46" cy="13" r="2.2" /></g>
      </g>}
      {id === "arms" && <g>
        <circle cx="22" cy="15" r="5" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <path d="M26 13 C34 9 44 8 52 11 C44 14 34 17 26 17 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M18 12 L12 6 M18 18 L12 24" stroke={INK} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
      </g>}
      {id === "none" && <g><ellipse cx="30" cy="15" rx="14" ry="9" fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx="24" cy="13" r="1.8" fill={INK} /></g>}
      {id === "weed" && <g><path d="M22 28 C20 20 16 14 18 6 C22 12 26 16 28 24 C30 16 34 10 40 6 C40 14 36 22 34 28 Z" fill={RP.weed} stroke={INK} strokeWidth="2" strokeLinejoin="round" /><Drops pts={[[44, 18], [12, 20]]} /></g>}
      {id === "pool" && <g><path d="M6 24 Q8 10 30 10 Q52 10 54 24 Z" fill={RP.rock} stroke={INK} strokeWidth="2" strokeLinejoin="round" /><ellipse cx="30" cy="20" rx="18" ry="5" fill={RP.pool} stroke={INK} strokeWidth="2" /></g>}
      {id === "clamp" && <g><path d="M8 26 H52" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M22 4 V18 M17 13 L22 19 L27 13 M38 4 V18 M33 13 L38 19 L43 13" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></g>}
      {id === "door" && <g><circle cx="30" cy="15" r="11" fill="#8A5A3A" stroke={INK} strokeWidth="2.5" /><path d="M24 12 Q30 9 36 12" fill="none" stroke="#C8A17A" strokeWidth="2" strokeLinecap="round" /><circle cx="36" cy="17" r="1.8" fill="#FFD43B" stroke={INK} strokeWidth="1" /></g>}
      {id === "shut" && <g fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 16 Q30 2 46 16" fill="#E8EEF8" /><path d="M14 16 Q30 30 46 16" fill="#E8EEF8" /><path d="M8 8 L14 14 M52 8 L46 14" /></g>}
      {id === "tentacles" && <g fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="30" cy="15" r="6" fill="#E0505A" /><path d="M10 5 L20 11 M50 5 L40 11 M10 25 L20 19 M50 25 L40 19" /><path d="M16 11 L20 11 L19 7 M44 11 L40 11 L41 7 M16 19 L20 19 L19 23 M44 19 L40 19 L41 23" /></g>}
      {id === "do" && <g><circle cx="30" cy="15" r="12" fill={RP.ok} stroke={INK} strokeWidth="2.5" /><path d="M23 15 L28 20 L37 10" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></g>}
      {id === "dont" && <g><rect x="18" y="3" width="24" height="24" rx="5" fill={RP.no} stroke={INK} strokeWidth="2.5" /><path d="M24 9 L36 21 M36 9 L24 21" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></g>}
    </svg>
  );
}

// ---------------------------------------------------------------- Ranger's Promise pictures (viewBox 0 0 120 90)

/** A small, round explorer (an original Critter-style figure, not a person). `big` = the grown-up. */
const Explorer = ({ x, y, big = false, colour = "#8E6CEF", run = false }: { x: number; y: number; big?: boolean; colour?: string; run?: boolean }) => {
  const s = big ? 1.3 : 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d={run ? "M-6 10 L-14 22 M6 10 L14 18" : "M-5 10 L-7 22 M5 10 L7 22"} stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="0" cy="0" rx="12" ry="13" fill={colour} stroke={INK} strokeWidth="2.5" />
      <circle cx="-4" cy="-3" r="2.2" fill={INK} /><circle cx="4" cy="-3" r="2.2" fill={INK} />
      <path d="M-4 4 Q0 7 4 4" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
};
const Hand = ({ x, y, r = 0 }: { x: number; y: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <path d="M0 0 C-4 -10 4 -16 10 -12 L22 -12 C26 -12 26 -6 22 -6 L14 -6 L24 -4 C28 -3 27 3 23 3 L12 3 C10 8 2 8 0 0 Z" fill="#F6C9A0" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M-2 -2 L-20 -2" stroke="#7CC8F0" strokeWidth="10" strokeLinecap="round" />
  </g>
);
const Rock = ({ x, y, flipped = false }: { x: number; y: number; flipped?: boolean }) => (
  <path transform={`translate(${x} ${y})`} d={flipped ? "M-24 -4 Q-20 -22 0 -22 Q22 -22 24 -4 Q10 2 0 0 Q-12 2 -24 -4 Z" : "M-24 4 Q-22 -16 0 -18 Q22 -16 24 4 Z"} fill={flipped ? "#C8BBAE" : RP.rock} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
);
const Ground = ({ wet = true }: { wet?: boolean }) => (
  <>
    <rect width="120" height="90" fill="#E8F5FB" />
    <path d="M0 64 Q30 56 60 62 T120 60 V90 H0 Z" fill={wet ? RP.rockLight : RP.sand} stroke={INK} strokeWidth="2" />
  </>
);
const Mini = ({ id, x, y, s = 0.26, pose = "normal" as Pose }: { id: string; x: number; y: number; s?: number; pose?: Pose }) => <g transform={`translate(${x} ${y}) scale(${s})`}><Creature id={id} pose={pose} /></g>;
const Bucket = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-16 -12 L16 -12 L12 14 L-12 14 Z" fill="#FF9F43" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M-16 -12 Q0 -32 16 -12" fill="none" stroke={INK} strokeWidth="2.5" />
  </g>
);
const House = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-12 0 L0 -12 L12 0 V12 H-12 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="-4" y="4" width="8" height="8" fill="#8E6CEF" /></g>
);
const Go = ({ d }: { d: string }) => <><path d={d} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><path d={d} fill="none" stroke="#FFD43B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>;

export function ActArt({ art }: { art: string | undefined }) {
  const id = parseKey(art)[1] ?? "grownup";
  const scene: Record<string, ReactNode> = {
    grownup: <><Ground /><Explorer x={44} y={40} big colour="#4D96FF" /><Explorer x={74} y={46} /><path d="M56 44 L66 46" stroke={INK} strokeWidth="3" strokeLinecap="round" /><ellipse cx="98" cy="74" rx="16" ry="5" fill={RP.pool} stroke={INK} strokeWidth="2" /></>,
    alone: <><Ground /><Explorer x={60} y={44} /><path d="M0 30 Q20 22 40 30" stroke={RP.seaDeep} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M86 22 q0 -8 6 -8 q6 0 6 6 q0 4 -6 6 v4 M92 34 v1" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>,
    walk: <><Ground /><Explorer x={58} y={42} /><g fill={INK} opacity="0.35"><ellipse cx="24" cy="74" rx="4" ry="2.5" /><ellipse cx="36" cy="70" rx="4" ry="2.5" /></g><Drops pts={[[84, 70], [96, 74]]} /></>,
    run: <><Ground /><Explorer x={58} y={40} run /><path d="M30 34 H42 M26 42 H40 M32 50 H42" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><Drops pts={[[76, 70], [86, 66], [94, 72]]} /></>,
    rockback: <><Ground /><Rock x={60} y={62} /><Mini id="crab" x={44} y={58} s={0.18} /><Go d="M30 34 Q60 10 90 34 M82 26 L90 34 L80 38" /></>,
    flip: <><Ground /><Rock x={60} y={62} flipped /><Mini id="periwinkle" x={46} y={36} s={0.16} pose="closed" /><Mini id="periwinkle" x={62} y={38} s={0.16} pose="closed" /><Sun x={104} y={16} r={8} /></>,
    shellsleave: <><Ground wet={false} /><Mini id="whelk" x={26} y={42} s={0.3} /><Mini id="hermit" x={66} y={40} s={0.3} /><path d="M58 30 q4 -6 8 0 q4 -6 8 0 q0 6 -8 10 q-8 -4 -8 -10Z" fill="#FF8FB1" stroke={INK} strokeWidth="2" /></>,
    shellstake: <><Ground wet={false} /><Bucket x={40} y={56} /><Mini id="whelk" x={30} y={30} s={0.18} /><Mini id="periwinkle" x={42} y={28} s={0.18} pose="closed" /><Go d="M62 54 H86 M80 48 L88 54 L80 60" /><House x={102} y={52} /></>,
    lookback: <><Ground /><Mini id="crab" x={20} y={40} s={0.3} /><g transform="translate(64 30)"><circle r="14" fill="#DFF4FF" fillOpacity="0.6" stroke={INK} strokeWidth="3" /><path d="M10 10 L22 22" stroke={INK} strokeWidth="5" strokeLinecap="round" /></g><Go d="M70 72 Q86 60 100 72 M94 64 L100 72 L92 76" /></>,
    bucket: <><Ground /><Bucket x={44} y={56} /><Mini id="crab" x={34} y={26} s={0.2} /><Go d="M62 54 H86 M80 48 L88 54 L80 60" /><House x={102} y={52} /></>,
    litter: <><Ground wet={false} /><path d="M70 30 L96 30 L92 72 L74 72 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><rect x="34" y="34" width="12" height="24" rx="4" fill="#9FD6C2" stroke={INK} strokeWidth="2.5" /><Hand x={30} y={52} r={-10} /><Go d="M50 30 Q62 18 74 26" /></>,
    pull: <><Ground /><Rock x={58} y={70} /><Mini id="anemone" x={44} y={30} s={0.3} /><Hand x={86} y={34} r={160} /><Go d="M80 20 L96 8" /></>,
    jellylook: <><Ground wet={false} /><Mini id="jelly" x={60} y={44} s={0.3} /><Explorer x={28} y={40} /><g transform="translate(46 36)"><circle r="7" fill="#DFF4FF" fillOpacity="0.6" stroke={INK} strokeWidth="2.5" /></g><path d="M40 60 L52 62" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" /></>,
    jellypoke: <><Ground wet={false} /><Mini id="jelly" x={22} y={44} s={0.3} /><Hand x={78} y={54} r={180} /><path d="M58 40 L62 34 M64 46 L70 42" stroke="#E8A800" strokeWidth="3" strokeLinecap="round" /></>,
    limpet: <><Ground /><Rock x={58} y={74} /><Mini id="limpet" x={44} y={36} s={0.3} /><Hand x={88} y={44} r={160} /><Go d="M76 24 L94 10" /></>,
  };
  return <svg viewBox="0 0 120 90" className="rp-art" aria-hidden="true">{scene[id] ?? scene.grownup}</svg>;
}

// ---------------------------------------------------------------- prompt icons, the field guide, the tide strip, the sticker

export function GuideBook({ open = false }: { open?: boolean }) {
  return open ? (
    <svg viewBox="0 0 64 44" aria-hidden="true" className="rp-book">
      <path d="M32 8 Q18 2 4 6 V40 Q18 36 32 42 Q46 36 60 40 V6 Q46 2 32 8 Z" fill={RP.paper} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M32 8 V42" stroke={INK} strokeWidth="2.5" />
      <path d="M10 14 H26 M10 20 H24 M38 14 H54 M38 20 H52" stroke={RP.rockLight} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="rp-book">
      <rect x="12" y="6" width="42" height="52" rx="6" fill="#3E9B5F" stroke={INK} strokeWidth="3.5" />
      <rect x="12" y="6" width="10" height="52" rx="4" fill="#2E7A48" stroke={INK} strokeWidth="3" />
      <g transform="translate(26 18) scale(0.24)"><SeaStar /></g>
    </svg>
  );
}
/**
 * The prompt pill's icon. Neutral for the questions, so it never shows an answer: the field guide for the sorts,
 * Dabble's magnifier for Is It a Fish?, a pool for Pool Count, a chain of arrows for the food chain. ("What does the
 * periwinkle eat?" shows the periwinkle: it is the question, not an answer.)
 */
export function RpIcon({ kind }: { kind: string }) {
  if (kind === "guide") return <GuideBook />;
  if (kind === "fish") return <svg viewBox="0 0 100 100" aria-hidden="true"><Magnifier /></svg>;
  if (kind === "pool") return <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 60 C6 30 30 22 50 22 C70 22 94 30 94 60 C94 82 70 88 50 88 C30 88 6 82 6 60 Z" fill={RP.rock} stroke={INK} strokeWidth={SW} /><ellipse cx="50" cy="60" rx="34" ry="18" fill={RP.pool} stroke={INK} strokeWidth="3" /><path d="M30 54 Q40 48 50 52" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>;
  if (kind === "chain") return <svg viewBox="0 0 100 100" aria-hidden="true"><g fill="#fff" stroke={INK} strokeWidth="3.5"><circle cx="16" cy="50" r="11" /><circle cx="50" cy="50" r="11" /><circle cx="84" cy="50" r="11" /></g><path d="M29 50 H36 M33 45 L38 50 L33 55 M63 50 H70 M67 45 L72 50 L67 55" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  const id = kind.startsWith("animal-") ? kind.slice(7)
    : kind === "tide" ? "tide"
    : kind === "promise" ? "hermit"
    : "periwinkle";
  return <svg viewBox="0 0 100 100" aria-hidden="true"><Creature id={id} /></svg>;
}
const Magnifier = () => (
  <g>
    <circle cx="42" cy="42" r="26" fill="#DFF4FF" fillOpacity="0.8" stroke={INK} strokeWidth="7" />
    <path d="M30 34 Q36 26 46 26" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    <path d="M62 62 L86 86" stroke={INK} strokeWidth="13" strokeLinecap="round" />
    <path d="M62 62 L86 86" stroke="#FF9F43" strokeWidth="6" strokeLinecap="round" />
  </g>
);

/** A page of the field guide: the drawing, the name and one fact (the board shows it when an item is solved). */
export function GuidePage({ id, fact, name }: { id: string; fact: string; name: string }) {
  return (
    <div className="rp-page">
      <svg viewBox="0 0 100 100" className="rp-page-pic" aria-hidden="true"><Creature id={id} /></svg>
      <span className="rp-page-words"><b>{name}</b><span>{fact}</span></span>
    </div>
  );
}

/** Rock Pool Ranger badge: a round badge with a sea star, a magnifier and Ripple's kelp leaf. */
export function RangerBadge() {
  return (
    <svg viewBox="0 0 240 240" className="rp-sticker" role="img" aria-label="Rock Pool Ranger sticker: a round badge with a sea star, a magnifier and a kelp leaf">
      <circle cx="120" cy="120" r="112" fill="#E6F9F2" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="94" fill={RP.pool} stroke={INK} strokeWidth="4" />
      <path d="M30 140 Q75 120 120 140 T210 140 V170 Q120 230 30 170 Z" fill={RP.sea} />
      <g transform="translate(54 50) scale(0.95)"><SeaStar /></g>
      <g transform="translate(150 116)">
        <circle r="26" fill="#fff" fillOpacity="0.55" stroke={INK} strokeWidth="6" />
        <path d="M18 18 L40 40" stroke={INK} strokeWidth="10" strokeLinecap="round" />
        <path d="M18 18 L40 40" stroke="#FF9F43" strokeWidth="5" strokeLinecap="round" />
      </g>
      <path d="M78 176 C90 150 120 146 132 156 C118 160 100 168 78 176 Z" fill="#3E9B5F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <text x="120" y="222" textAnchor="middle" className="rp-sticker-text">RANGER</text>
    </svg>
  );
}

/** Ripple's open field guide for the story: eight page slots (four per side), filled with this round's drawings. */
const SPREAD_SLOTS: [number, number][] = [[22, 28], [82, 28], [22, 100], [82, 100], [164, 28], [224, 28], [164, 100], [224, 100]];
export function GuideSpread({ pages }: { pages: readonly string[] }) {
  return (
    <svg viewBox="0 0 300 180" aria-hidden="true">
      <path d="M150 20 Q80 4 10 16 V170 Q80 156 150 172 Q220 156 290 170 V16 Q220 4 150 20 Z" fill={RP.paper} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M150 20 V172" stroke={INK} strokeWidth="4" />
      {SPREAD_SLOTS.map(([x, y], i) => {
        const id = pages[i];
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="54" height="58" rx="6" fill={id ? "#fff" : "none"} stroke={id ? INK : RP.rockLight} strokeWidth="2.5" strokeDasharray={id ? undefined : "5 4"} />
            {id && <g transform="translate(4 6) scale(0.46)"><Creature id={id} /></g>}
          </g>
        );
      })}
    </svg>
  );
}

/** Small pieces re-used by boards. */
export { Sun, Drops };
export type { CreatureId };
