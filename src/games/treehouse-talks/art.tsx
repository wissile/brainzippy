import { Bobbo } from "../../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import type { MascotState } from "../../engine/types";
import type { Friend } from "./bank";

/**
 * Original art for Snug's Treehouse Talks (no reference product's art): the treehouse room seen from inside, the
 * treehouse in its tree for the story, small Crew portraits for the case cards, the neutral lantern prompt icon and the
 * "Council Chair" sticker (a round treehouse window with two lanterns and a twig gavel, J3.9). Palette: warm planks,
 * leaf greens and Snug's peach and plum. All decorative SVG is aria-hidden; the boards carry the words.
 */
const INK = "#2B2140";
const PLANK = ["#C98F5E", "#B97E4F", "#D29B69", "#BF8656"];
const LEAF = ["#5FA35A", "#77B85F", "#4E8F4C"];

/** The council room: plank walls, a round leafy window, a hanging lantern and the meeting table's edge. */
export function TreehouseBg() {
  return (
    <svg className="tt-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#E9C9A2" />
      {Array.from({ length: 16 }, (_, i) => (
        <rect key={i} x={i * 100} y="0" width="100" height="1000" fill={PLANK[i % 4]} opacity="0.55" />
      ))}
      {Array.from({ length: 16 }, (_, i) => <line key={`l${i}`} x1={i * 100} y1="0" x2={i * 100} y2="1000" stroke="#8C5A36" strokeWidth="4" opacity="0.35" />)}
      {[[120, 220], [460, 640], [910, 180], [1320, 520], [1480, 860], [760, 860]].map(([x, y], i) => <circle key={`k${i}`} cx={x} cy={y} r="9" fill="#8C5A36" opacity="0.45" />)}
      {/* round window with leaves */}
      <g transform="translate(1330 230)">
        <circle r="150" fill="#CFE9F7" stroke="#7A4A2A" strokeWidth="26" />
        <circle r="150" fill="none" stroke={INK} strokeWidth="6" opacity="0.4" />
        {LEAF.map((c, i) => <ellipse key={i} cx={-60 + i * 55} cy={70 - i * 30} rx="70" ry="36" fill={c} transform={`rotate(${-20 + i * 25})`} opacity="0.9" />)}
        <path d="M-150 0 H150 M0 -150 V150" stroke="#7A4A2A" strokeWidth="14" />
      </g>
      {/* lantern on a rope */}
      <g className="tt-lantern" transform="translate(300 0)">
        <line x1="0" y1="0" x2="0" y2="150" stroke="#6B4423" strokeWidth="6" />
        <rect x="-38" y="150" width="76" height="96" rx="18" fill="#FFD98A" stroke={INK} strokeWidth="6" />
        <rect x="-26" y="164" width="52" height="68" rx="12" fill="#FFF3C9" />
        <rect x="-44" y="140" width="88" height="18" rx="6" fill="#7A3E6B" stroke={INK} strokeWidth="5" />
        <rect x="-44" y="240" width="88" height="16" rx="6" fill="#7A3E6B" stroke={INK} strokeWidth="5" />
      </g>
      {/* bunting */}
      <path d="M520 60 Q820 150 1120 60" fill="none" stroke="#6B4423" strokeWidth="5" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const x = 560 + i * 100, y = 80 + Math.sin((i / 5) * Math.PI) * 52;
        return <path key={i} d={`M${x - 26} ${y} L${x + 26} ${y} L${x} ${y + 50} Z`} fill={["#FFBE98", "#9FD3C7", "#FFD98A", "#C9B6F2"][i % 4]} stroke={INK} strokeWidth="4" />;
      })}
      {/* table edge */}
      <path d="M0 900 Q800 840 1600 900 V1000 H0 Z" fill="#8C5A36" />
      <path d="M0 900 Q800 840 1600 900" fill="none" stroke={INK} strokeWidth="6" opacity="0.5" />
    </svg>
  );
}

/** The treehouse in its tree (story). `full`: the puppet stage and the word-club table both fit. */
export function TreehouseOutside({ full = false }: { full?: boolean }) {
  return (
    <svg className="tt-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="1000" fill="#CDEBF5" />
      <circle cx="1350" cy="170" r="90" fill="#FFE7A3" />
      <path d="M0 820 Q400 760 800 800 T1600 790 V1000 H0 Z" fill="#8CC971" />
      {/* trunk and branches */}
      <path d="M720 1000 Q740 700 700 520 L900 520 Q860 700 880 1000 Z" fill="#8A5A3B" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
      <path d="M720 600 Q600 560 520 470 M880 600 Q1000 560 1080 470" stroke="#8A5A3B" strokeWidth="34" strokeLinecap="round" fill="none" />
      {[[520, 330, 240], [800, 250, 300], [1080, 330, 240], [660, 420, 200], [940, 420, 200]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={LEAF[i % 3]} stroke={INK} strokeWidth="7" />)}
      {/* the house */}
      <g transform="translate(800 520)">
        <rect x="-230" y="-150" width="460" height="230" rx="14" fill="#D29B69" stroke={INK} strokeWidth="8" />
        {[-170, -90, -10, 70, 150].map((x) => <line key={x} x1={x} y1="-150" x2={x} y2="80" stroke="#8C5A36" strokeWidth="5" opacity="0.6" />)}
        <path d="M-260 -140 L0 -290 L260 -140 Z" fill="#7A3E6B" stroke={INK} strokeWidth="8" strokeLinejoin="round" />
        <circle cx="120" cy="-50" r="58" fill="#FFF3C9" stroke={INK} strokeWidth="7" />
        <path d="M62 -50 H178 M120 -108 V8" stroke="#7A4A2A" strokeWidth="8" />
        <rect x="-170" y="-90" width="110" height="170" rx="10" fill="#7A4A2A" stroke={INK} strokeWidth="7" />
        <path d="M-300 80 H300" stroke={INK} strokeWidth="10" strokeLinecap="round" />
        {full && <>
          <rect x="-30" y="-120" width="110" height="70" rx="8" fill="#FFBE98" stroke={INK} strokeWidth="5" />
          <text x="25" y="-76" textAnchor="middle" fontSize="34" fontWeight="800" fill={INK}>ABC</text>
          <path d="M-220 -140 Q-170 -100 -120 -140" fill="#C9B6F2" stroke={INK} strokeWidth="5" />
        </>}
      </g>
      {/* rope ladder */}
      <g stroke="#6B4423" strokeWidth="6">
        <line x1="600" y1="600" x2="600" y2="900" /><line x1="660" y1="600" x2="660" y2="900" />
        {[640, 690, 740, 790, 840, 890].map((y) => <line key={y} x1="600" y1={y} x2="660" y2={y} />)}
      </g>
      {/* lanterns along the rail */}
      {[560, 1040].map((x) => <g key={x} className="tt-lantern" transform={`translate(${x} 600)`}><line x1="0" y1="0" x2="0" y2="40" stroke="#6B4423" strokeWidth="5" /><rect x="-22" y="40" width="44" height="56" rx="10" fill="#FFD98A" stroke={INK} strokeWidth="5" /></g>)}
    </svg>
  );
}

/** The prompt icon: always the same lantern, never a face, a feeling or an idea card (J0 design-out). */
export function TtObject(_: { kind: string }) {
  return (
    <svg viewBox="0 0 100 100" className="tt-icon" aria-hidden="true">
      <line x1="50" y1="4" x2="50" y2="20" stroke="#6B4423" strokeWidth="5" />
      <rect x="28" y="18" width="44" height="10" rx="4" fill="#7A3E6B" stroke={INK} strokeWidth="4" />
      <rect x="30" y="28" width="40" height="52" rx="12" fill="#FFD98A" stroke={INK} strokeWidth="5" />
      <rect x="38" y="36" width="24" height="36" rx="8" fill="#FFF3C9" />
      <rect x="28" y="80" width="44" height="10" rx="4" fill="#7A3E6B" stroke={INK} strokeWidth="4" />
    </svg>
  );
}
export const NoBasket = () => <div className="tt-nobasket" aria-hidden="true" />;

/** Sticker "Council Chair" (J3.9): a round treehouse window, two lanterns and a little twig gavel. */
export function CouncilChairSticker() {
  return (
    <svg viewBox="0 0 240 240" className="tt-sticker" role="img" aria-label="Council Chair sticker: a round treehouse window with two lanterns and a twig gavel">
      <circle cx="120" cy="120" r="110" fill="#FFF1E8" stroke={INK} strokeWidth="8" />
      <circle cx="120" cy="116" r="74" fill="#CFE9F7" stroke="#7A4A2A" strokeWidth="16" />
      <ellipse cx="96" cy="150" rx="40" ry="20" fill={LEAF[0]} />
      <ellipse cx="146" cy="142" rx="36" ry="18" fill={LEAF[1]} />
      <path d="M46 116 H194 M120 42 V190" stroke="#7A4A2A" strokeWidth="10" />
      {[44, 196].map((x) => (
        <g key={x} transform={`translate(${x} 40)`}>
          <line x1="0" y1="0" x2="0" y2="18" stroke="#6B4423" strokeWidth="4" />
          <rect x="-16" y="18" width="32" height="40" rx="9" fill="#FFD98A" stroke={INK} strokeWidth="5" />
          <rect x="-9" y="25" width="18" height="26" rx="6" fill="#FFF3C9" />
        </g>
      ))}
      {/* twig gavel */}
      <g transform="translate(120 196) rotate(-24)">
        <rect x="-6" y="-8" width="70" height="12" rx="6" fill="#8A5A3B" stroke={INK} strokeWidth="4" />
        <rect x="-30" y="-20" width="34" height="34" rx="9" fill="#A86E45" stroke={INK} strokeWidth="5" />
        <path d="M40 -8 L50 -20" stroke="#5FA35A" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** A small Crew portrait for the case cards (aria-hidden: the card's words name the friend). */
export function Portrait({ who, state = "idle" }: { who: Friend; state?: MascotState }) {
  const s = "100%";
  const c = (() => {
    switch (who) {
      case "bobbo": return <Bobbo state={state} size={s} />;
      case "zuzu": return <Zuzu state={state} size={s} />;
      case "gloop": return <Gloop state={state} size={s} />;
      case "hoot": return <Hoot state={state} size={s} />;
      case "rumble": return <Rumble state={state} size={s} />;
      case "puff": return <Puff state={state} size={s} />;
    }
  })();
  return <span className={`tt-portrait who-${who}`} aria-hidden="true">{c}</span>;
}
