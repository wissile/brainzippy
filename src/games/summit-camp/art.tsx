import { Bobbo } from "../../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import { CREW, INK } from "../../characters/palette";
import type { MascotState } from "../../engine/types";
import type { Bin, Mate, Sign, StrengthIcon } from "./data";

/**
 * Snug's Summit Camp — original SVG art (Critter Crew only; nothing copied from any reference product): the lookout
 * summit above Calm Cove, the route strip, strength icons, the body-sign marks (drawn shapes, never colour), the
 * camp-chat laughing face and the grey stand-in for a photo (photos are never drawn), the Debrief bin figures and the
 * Summit Team sticker. Everything decorative is aria-hidden; boards carry the words.
 */

/** The camp: a cove at the foot, pines and tents on the slope, the ridge and the summit with its flag. */
export function SummitBackground({ full = false }: { full?: boolean }) {
  return (
    <svg className={`sc-bg ${full ? "is-full" : ""}`} viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#CFE6F5" />
          <stop offset="1" stopColor="#FFF1E8" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sc-sky)" />
      <circle cx="1320" cy="150" r="70" fill="#FFE7A8" />
      <path d="M0 560 L260 330 L420 450 L640 190 L820 400 L980 250 L1200 470 L1400 320 L1600 470 L1600 900 L0 900 Z" fill="#B8C7D9" />
      <path d="M560 290 L640 190 L720 290 L690 280 L660 300 L630 278 L600 296 Z" fill="#fff" />
      <path d="M640 190 V120" stroke={INK} strokeWidth="6" />
      <path d="M640 122 L700 138 L640 156 Z" fill="#FFBE98" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M0 640 Q300 520 620 600 T1200 580 T1600 600 L1600 900 L0 900 Z" fill="#8FC79A" />
      <path d="M0 720 Q400 640 800 700 T1600 690 L1600 900 L0 900 Z" fill="#6FB37F" />
      <path d="M0 800 Q420 760 800 800 T1600 790 L1600 900 L0 900 Z" fill="#9AD3E0" />
      {[[140, 640], [230, 670], [1340, 640], [1450, 660], [1240, 690]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M0 -90 L34 0 L-34 0 Z" fill="#3F8F5A" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M-6 0 H6 V18 H-6 Z" fill="#8A5A3B" />
        </g>
      ))}
      {[[420, 700, "#FF9F43"], [560, 720, "#8E6CEF"], [1040, 712, "#2EC4B6"]].map(([x, y, c], i) => (
        <path key={i} transform={`translate(${x} ${y})`} d="M-60 0 L0 -70 L60 0 Z M0 -70 V0" fill={String(c)} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      ))}
      <path d="M300 760 C 500 640, 640 560, 760 470 S 900 330, 640 200" fill="none" stroke="#fff" strokeWidth="8" strokeDasharray="4 22" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

/** Prompt-pill icons: a neutral scene icon per inner game (never a teammate, a feeling or an answer). */
export function ScObject({ kind }: { kind: string }) {
  const s = { stroke: INK, strokeWidth: 6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 100 100" className="sc-icon" aria-hidden="true">
      {kind === "sc-tent" && <><path d="M10 84 L50 18 L90 84 Z" fill="#FF9F43" {...s} /><path d="M50 18 V84 M40 84 L50 58 L60 84" fill="#FFF1E8" {...s} /></>}
      {kind === "sc-chat" && <><rect x="10" y="16" width="80" height="54" rx="14" fill="#fff" {...s} /><path d="M30 70 L26 88 L46 70" fill="#fff" {...s} /><path d="M28 36 H72 M28 52 H58" {...s} /></>}
      {kind === "sc-stone" && <><ellipse cx="50" cy="60" rx="38" ry="26" fill="#C9D6E3" {...s} /><path d="M30 54 Q42 46 56 50" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></>}
      {kind === "sc-pin" && <><path d="M50 90 C30 62 20 50 20 36 A30 30 0 0 1 80 36 C80 50 70 62 50 90 Z" fill="#FF6B6B" {...s} /><circle cx="50" cy="36" r="11" fill="#fff" {...s} /></>}
      {kind === "sc-compass" && <><circle cx="50" cy="50" r="38" fill="#fff" {...s} /><path d="M50 18 L60 50 L50 82 L40 50 Z" fill="#4D96FF" {...s} /><path d="M40 50 L50 82 L60 50 Z" fill="#FFF1E8" {...s} /></>}
      {kind === "sc-flag" && <><path d="M26 90 V12" {...s} fill="none" /><path d="M28 14 L82 28 L28 46 Z" fill="#FFBE98" {...s} /><path d="M10 90 H50" {...s} /></>}
      {kind === "sc-lantern" && <><path d="M36 16 H64 M50 8 V16" {...s} fill="none" /><rect x="28" y="20" width="44" height="62" rx="12" fill="#FFE08A" {...s} /><path d="M38 34 V68 M62 34 V68" {...s} /><path d="M30 88 H70" {...s} /></>}
    </svg>
  );
}

/** Each teammate's strength icon (map, trip log, checklist, knot, bowl, footprints). */
export function StrengthIconArt({ icon }: { icon: StrengthIcon }) {
  const s = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" className="sc-sicon" aria-hidden="true">
      {icon === "map" && <><path d="M6 14 L22 8 L42 14 L58 8 V50 L42 56 L22 50 L6 56 Z" fill="#FFF3D6" {...s} /><path d="M22 8 V50 M42 14 V56" {...s} fill="none" /><path d="M12 38 Q24 26 30 34 T50 24" fill="none" stroke="#FF6B6B" strokeWidth="4" strokeDasharray="3 5" strokeLinecap="round" /></>}
      {icon === "log" && <><rect x="12" y="6" width="40" height="52" rx="5" fill="#E9E2FF" {...s} /><path d="M20 20 H44 M20 30 H44 M20 40 H36" {...s} /><path d="M12 14 H8 M12 26 H8 M12 38 H8 M12 50 H8" {...s} /></>}
      {icon === "list" && <><rect x="10" y="6" width="44" height="52" rx="6" fill="#fff" {...s} /><path d="M18 20 L22 24 L28 16 M18 34 L22 38 L28 30 M18 48 L22 52 L28 44" {...s} fill="none" /><path d="M34 20 H46 M34 34 H46 M34 48 H46" {...s} /></>}
      {icon === "knot" && <><path d="M6 44 C20 44 22 20 34 20 C46 20 44 40 32 40 C20 40 22 22 40 22 C52 22 50 44 58 44" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" /><path d="M6 44 C20 44 22 20 34 20 C46 20 44 40 32 40 C20 40 22 22 40 22 C52 22 50 44 58 44" fill="none" stroke="#E4B87A" strokeWidth="4" strokeLinecap="round" /></>}
      {icon === "bowl" && <><path d="M6 30 H58 C58 46 46 56 32 56 C18 56 6 46 6 30 Z" fill="#FFD9E5" {...s} /><circle cx="22" cy="24" r="6" fill="#6BCB77" {...s} /><circle cx="36" cy="22" r="6" fill="#FF9F43" {...s} /><circle cx="46" cy="26" r="5" fill="#FFD43B" {...s} /></>}
      {icon === "steps" && <><ellipse cx="20" cy="44" rx="8" ry="12" fill="#CFE0FF" {...s} /><ellipse cx="42" cy="22" rx="8" ry="12" fill="#CFE0FF" {...s} /><circle cx="14" cy="28" r="3" fill={INK} /><circle cx="36" cy="6.5" r="3" fill={INK} /></>}
    </svg>
  );
}

const CREW_ART: Record<Mate, (p: { state: MascotState; size: number | string; className?: string }) => React.JSX.Element> = {
  hoot: (p) => <Hoot {...p} />,
  zuzu: (p) => <Zuzu {...p} />,
  bobbo: (p) => <Bobbo {...p} />,
  gloop: (p) => <Gloop {...p} />,
  puff: (p) => <Puff {...p} />,
  rumble: (p) => <Rumble {...p} />,
};
/** A teammate, decorative (its card or the scene text names them). */
export function MateArt({ mate, state = "idle", className = "" }: { mate: Mate; state?: MascotState; className?: string }) {
  const C = CREW_ART[mate];
  return <span className={`sc-mate-art ${className}`} aria-hidden="true">{C({ state, size: "100%", className: "sc-still" })}</span>;
}

/**
 * Body signs drawn over a teammate (same 200 × 230 box as every Crew drawing): heartbeat lines, tight-shoulder marks,
 * flutter marks on the tummy, sweat drops by the paws, motion lines by a bouncing knee. Shapes only, never colour.
 */
export function BodySigns({ signs, glow = false }: { signs: readonly Sign[]; glow?: boolean }) {
  const s = { stroke: INK, strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <svg viewBox="0 0 200 230" className={`sc-signs ${glow ? "is-clue" : ""}`} aria-hidden="true" data-testid="sc-signs">
      {signs.includes("heart") && <g data-sign="heart"><path d="M150 132 C150 122 164 120 166 130 C168 120 182 122 182 132 C182 144 166 152 166 156 C166 152 150 144 150 132 Z" fill="#FF8FA3" stroke={INK} strokeWidth="4" /><path d="M140 142 H146 L150 134 L156 150 L160 142" {...s} transform="translate(30 30)" /><path d="M188 120 L196 112 M190 136 L200 136" {...s} /></g>}
      {signs.includes("shoulders") && <g data-sign="shoulders"><path d="M30 82 L44 92 M24 96 L40 100 M170 82 L156 92 M176 96 L160 100" {...s} /><path d="M36 70 l6 -6 6 6 6 -6 M150 70 l6 -6 6 6 6 -6" {...s} /></g>}
      {signs.includes("tummy") && <g data-sign="tummy"><path d="M84 168 C78 156 92 152 94 164 C96 152 110 156 104 168" fill="#FFF3D6" stroke={INK} strokeWidth="4" /><path d="M110 184 C106 176 116 172 118 180 C120 172 130 176 126 184" fill="#FFF3D6" stroke={INK} strokeWidth="4" /><path d="M70 186 l4 -4 M132 160 l4 -4" {...s} /></g>}
      {signs.includes("paws") && <g data-sign="paws"><path d="M24 150 C18 162 18 170 24 172 C30 170 30 162 24 150 Z M176 150 C170 162 170 170 176 172 C182 170 182 162 176 150 Z M14 176 C10 184 10 188 14 190 C18 188 18 184 14 176 Z" fill="#BDE7FF" stroke={INK} strokeWidth="4" /></g>}
      {signs.includes("fidget") && <g data-sign="fidget"><path d="M40 212 Q48 204 56 212 M30 222 Q38 214 46 222 M150 204 L162 200 M152 216 L166 214 M150 226 L162 228" {...s} /></g>}
    </svg>
  );
}

/** A laughing face for the fictional chat (drawn, not an emoji: emoji fonts differ by device). */
export const LaughFace = () => (
  <svg viewBox="0 0 40 40" className="sc-laugh" aria-hidden="true">
    <circle cx="20" cy="20" r="17" fill="#FFD43B" stroke={INK} strokeWidth="3" />
    <path d="M11 15 Q14 12 17 15 M23 15 Q26 12 29 15" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <path d="M10 21 H30 Q28 32 20 32 Q12 32 10 21 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    <path d="M7 13 C5 18 6 21 8 22 M33 13 C35 18 34 21 32 22" fill="none" stroke="#4D96FF" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/** The grey stand-in for a photo: a frame with a mountain glyph (no person is drawn). */
export const PhotoGlyph = () => (
  <svg viewBox="0 0 60 44" className="sc-photo-glyph" aria-hidden="true">
    <rect x="2" y="2" width="56" height="40" rx="6" fill="#D9DCE3" stroke="#5B5F6B" strokeWidth="3" />
    <path d="M8 36 L22 20 L32 30 L40 22 L52 36 Z" fill="#AEB3BF" />
    <circle cx="44" cy="12" r="4" fill="#AEB3BF" />
  </svg>
);

/** Debrief bin figures: one figure, two figures side by side, and a taller neutral adult (generic roles only). */
export function BinFigure({ bin }: { bin: Bin }) {
  const fig = (x: number, h: number, c: string) => (
    <g key={x}>
      <circle cx={x} cy={34 - h} r="8" fill={c} stroke={INK} strokeWidth="3.5" />
      <path d={`M${x - 10} 52 Q${x - 10} ${44 - h} ${x} ${44 - h} Q${x + 10} ${44 - h} ${x + 10} 52 Z`} fill={c} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 64 56" className="sc-binfig" aria-hidden="true">
      {bin === "alone" && fig(32, 0, "#CFE0FF")}
      {bin === "friend" && <>{fig(22, 0, "#CFE0FF")}{fig(42, 0, "#FFD9E5")}</>}
      {bin === "adult" && <>{fig(24, 10, "#C9F0D2")}{fig(44, 0, "#CFE0FF")}<path d="M24 14 l3 -5 3 5" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>}
    </svg>
  );
}

/** The route strip: eight camp stops along a trail to the summit flag (one fills per solved item; decorative). */
export function RouteStrip({ done, total }: { done: number; total: number }) {
  const w = 300;
  const xs = Array.from({ length: total }, (_, i) => 14 + (i * (w - 56)) / Math.max(1, total - 1));
  return (
    <svg viewBox={`0 0 ${w} 40`} className="sc-route-svg" aria-hidden="true">
      <path d={`M14 28 ${xs.map((x, i) => `L${x} ${28 - i * 2}`).join(" ")} L${w - 18} 10`} fill="none" stroke="#8A7A9A" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
      {xs.map((x, i) => (
        <g key={i} transform={`translate(${x} ${28 - i * 2})`}>
          <circle r="7" fill={i < done ? "#7A3E6B" : "#fff"} stroke="#7A3E6B" strokeWidth="3" />
          {i < done && <path d="M-3.5 0 L-1 3 L4 -3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
        </g>
      ))}
      <path d={`M${w - 18} 26 V4`} stroke={INK} strokeWidth="3" />
      <path d={`M${w - 17} 5 L${w - 2} 9 L${w - 17} 14 Z`} fill={done >= total ? "#FFBE98" : "#fff"} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/** "Summit Team": a summit flag with six small handprints in the Crew's colours. */
export function SummitSticker() {
  const hand = (x: number, y: number, c: string, r: number) => (
    <g key={c} transform={`translate(${x} ${y}) rotate(${r}) scale(0.62)`}>
      <ellipse cx="0" cy="6" rx="11" ry="12" fill={c} stroke={INK} strokeWidth="3.5" />
      {[-9, -3, 3, 9].map((fx, i) => <ellipse key={i} cx={fx} cy={-10 + Math.abs(fx) * 0.25} rx="3.4" ry="6" fill={c} stroke={INK} strokeWidth="3" />)}
      <ellipse cx="-13" cy="4" rx="3.2" ry="5.5" fill={c} stroke={INK} strokeWidth="3" transform="rotate(-35 -13 4)" />
    </g>
  );
  const colours = [CREW.hoot, CREW.zuzu, CREW.bobbo, CREW.gloop, CREW.puff, CREW.rumble];
  return (
    <svg viewBox="0 0 240 240" className="sc-sticker" role="img" aria-label="Summit Team sticker: a summit flag with six handprints">
      <circle cx="120" cy="120" r="112" fill="#FFF1E8" stroke={INK} strokeWidth="8" />
      <path d="M30 196 L96 110 L124 140 L160 92 L214 196 Z" fill="#B8C7D9" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M150 104 L160 92 L172 108 L164 106 L158 112 Z" fill="#fff" />
      <path d="M160 92 V30" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M162 32 L222 40 L222 86 L162 78 Z" fill="#FFBE98" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      {colours.map((c, i) => hand(176 + (i % 3) * 17, 48 + Math.floor(i / 3) * 21, c, -10 + i * 5))}
      <text x="120" y="222" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="24" fill={INK}>SUMMIT TEAM</text>
    </svg>
  );
}

/** Snug, the trip leader (the world's mascot). */
export const SnugMascot = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => (
  <Snug state={state === "celebrating" ? "encouraging" : state} talking={talking} size={size ?? "100%"} />
);
export const NoBasket = () => <span className="sc-nobasket" aria-hidden="true" />;
export const ScIcon = ScObject;
