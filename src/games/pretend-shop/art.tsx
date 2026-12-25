import { Budge } from "../../characters/library/Budge";
import { CREW, INK } from "../../characters/palette";
import type { MascotState } from "../../engine/types";
import { PACK_SCENES, type Bag, type Coin, type PackScene, type Situation, type Thing, type Toy } from "./generator";

/**
 * Budge's Pretend Shop — original SVG art (creative-director rules: round chunky shapes, ink outline #2B2140, flat
 * fills, no gradients for their own sake, no emoji, no stock art, no brands or characters from other products).
 *
 * House coins (docs/curriculum/money.md §J0): only the EMBLEM face is drawn in this world — penny an acorn, nickel a
 * shell, dime a star, quarter a sun. No numeral, portrait, building, eagle, shield, torch, flag or any other US Mint
 * motif. What carries over to real coins is physical only: the colour family (penny copper, the others silver), the
 * edge (penny and nickel plain, dime and quarter reeded) and the relative size (the boards draw them at the US Mint
 * diameters' ratios). The play coins are stylised learning objects, not replicas (review flag for counsel in the doc).
 */
export const PS = {
  sky: "#9FDCFF",
  skyLow: "#FFF0D2",
  stone: "#E9D6B8",
  stoneDark: "#CDB590",
  wall: "#FFF4E2",
  wood: "#D59A5C",
  woodDark: "#9C6634",
  awning: "#FF7A6B",
  awningLight: "#FFF6E8",
  gold: "#E9A93B",
  copper: "#C9733A",
  copperLight: "#EBA06A",
  copperDark: "#8F4A1F",
  silver: "#C9D2DE",
  silverLight: "#F1F5FA",
  silverDark: "#7F8CA0",
  leaf: "#5DBB63",
  cream: "#FFF8EC",
  tag: "#FFF7D6",
} as const;

// ---------------------------------------------------------------- house coins (emblem face)

const COIN_STYLE: Record<Coin, { fill: string; light: string; dark: string; reeded: boolean }> = {
  penny: { fill: PS.copper, light: PS.copperLight, dark: PS.copperDark, reeded: false },
  nickel: { fill: PS.silver, light: PS.silverLight, dark: PS.silverDark, reeded: false },
  dime: { fill: PS.silver, light: PS.silverLight, dark: PS.silverDark, reeded: true },
  quarter: { fill: PS.silver, light: PS.silverLight, dark: PS.silverDark, reeded: true },
};

function Emblem({ coin, color }: { coin: Coin; color: string }) {
  switch (coin) {
    case "penny": // acorn
      return (
        <g fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round">
          <path d="M38 46 Q50 34 62 46 Q60 52 50 53 Q40 52 38 46 Z" />
          <path d="M40 52 Q40 70 50 74 Q60 70 60 52 Q50 56 40 52 Z" fill="none" />
          <path d="M50 34 L52 27" fill="none" strokeLinecap="round" />
        </g>
      );
    case "nickel": // scallop shell
      return (
        <g fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 60 Q50 22 70 60 Z" />
          <path d="M50 60 L50 36 M50 60 L40 40 M50 60 L60 40 M50 60 L34 50 M50 60 L66 50" />
          <path d="M44 60 L44 66 L56 66 L56 60" />
        </g>
      );
    case "dime": // star
      return <path d="M50 28 L56 43 L72 44 L59 54 L64 70 L50 61 L36 70 L41 54 L28 44 L44 43 Z" fill="none" stroke={color} strokeWidth="3.5" strokeLinejoin="round" />;
    case "quarter": // sun
      return (
        <g fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round">
          <circle cx="50" cy="50" r="11" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <line key={i} x1={50 + Math.cos(a) * 17} y1={50 + Math.sin(a) * 17} x2={50 + Math.cos(a) * 24} y2={50 + Math.sin(a) * 24} />;
          })}
        </g>
      );
  }
}

/** A reeded edge: a finely toothed outline (60 small ridges). */
const TOOTHED = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2;
  const r = i % 2 ? 43.6 : 46;
  return `${i ? "L" : "M"}${(50 + Math.cos(a) * r).toFixed(2)} ${(50 + Math.sin(a) * r).toFixed(2)}`;
}).join(" ") + " Z";

/** One play coin, emblem face (viewBox 100×100; the board sizes it by its real relative diameter). */
export function CoinArt({ coin }: { coin: Coin }) {
  const s = COIN_STYLE[coin];
  return (
    <svg viewBox="0 0 100 100" className={`ps-coin-art is-${coin}`} aria-hidden="true">
      <circle cx="50" cy="53" r="45" fill={INK} opacity="0.16" />
      {s.reeded ? <path d={TOOTHED} fill={s.fill} stroke={INK} strokeWidth="3" strokeLinejoin="round" /> : <circle cx="50" cy="50" r="45" fill={s.fill} stroke={INK} strokeWidth="4" />}
      {s.reeded ? (
        <g stroke={s.dark} strokeWidth="2.6" strokeLinecap="round">
          {Array.from({ length: 44 }, (_, i) => {
            const a = (i / 44) * Math.PI * 2;
            return <line key={i} x1={50 + Math.cos(a) * 37.5} y1={50 + Math.sin(a) * 37.5} x2={50 + Math.cos(a) * 42} y2={50 + Math.sin(a) * 42} />;
          })}
        </g>
      ) : (
        <circle cx="50" cy="50" r="39.5" fill="none" stroke={s.light} strokeWidth="5" />
      )}
      <circle cx="50" cy="50" r="34" fill={s.light} stroke={s.dark} strokeWidth="2.5" />
      <Emblem coin={coin} color={s.dark} />
      <path d="M22 38 A31 31 0 0 1 38 20" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

/**
 * The outline of a coin in its till place: its size, its colour family and its edge (a toothed ring for a reeded coin,
 * a smooth ring for a plain one). No emblem: the emblems don't exist on real coins, so sorting must use the physical
 * cues that carry over (content review H3).
 */
export function CoinOutline({ coin }: { coin: Coin }) {
  const s = COIN_STYLE[coin];
  return (
    <svg viewBox="0 0 100 100" className="ps-coin-outline" aria-hidden="true">
      {s.reeded ? <path d={TOOTHED} fill={s.light} stroke={s.dark} strokeWidth="3.5" /> : <circle cx="50" cy="50" r="45" fill={s.light} stroke={s.dark} strokeWidth="4" />}
      <circle cx="50" cy="50" r="34" fill={s.fill} opacity="0.35" />
      <circle cx="50" cy="50" r="34" fill="none" stroke={s.dark} strokeWidth="3" strokeDasharray="7 6" />
    </svg>
  );
}

/** A plain coin shape (no colour family, emblem or edge): the prompt icon for "Which one is the …?". */
export function PlainCoins() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g fill="#fff" stroke={INK} strokeWidth="4">
        <circle cx="38" cy="56" r="26" strokeDasharray="6 5" />
        <circle cx="62" cy="44" r="26" />
      </g>
      <path d="M57 38 Q62 30 70 36 Q72 44 63 48 L63 54 M63 60 L63 62" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- toys (16)

const st = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export function ToyArt({ toy }: { toy: Toy }) {
  return (
    <svg viewBox="0 0 100 100" className={`ps-toy is-${toy}`} aria-hidden="true">
      <ToyShape toy={toy} />
    </svg>
  );
}
export function ToyShape({ toy }: { toy: Toy }) {
  switch (toy) {
    case "ball":
      return (
        <g {...st}>
          <circle cx="50" cy="52" r="34" fill="#FFF6E8" />
          <path d="M18 44 Q50 30 82 44 L84 56 Q50 44 16 58 Z" fill={CREW.rumble} />
          <path d="M22 72 Q50 58 78 72 Q66 84 50 86 Q34 84 22 72 Z" fill="#FF7A6B" />
          <path d="M30 30 Q36 24 44 22" stroke="#fff" strokeWidth="5" fill="none" />
        </g>
      );
    case "kite":
      return (
        <g {...st}>
          <path d="M50 10 L78 40 L50 74 L22 40 Z" fill={CREW.puff} />
          <path d="M50 10 L50 74 M22 40 L78 40" fill="none" strokeWidth="3" />
          <path d="M50 74 Q44 82 52 87 Q58 91 54 95" fill="none" strokeWidth="3" />
          <path d="M44 80 l8 -4 l0 8 z M50 88 l8 -4 l0 8 z" fill={CREW.sparkle} strokeWidth="2.5" />
        </g>
      );
    case "teddy":
      return (
        <g {...st}>
          <circle cx="32" cy="24" r="10" fill="#C98A52" /><circle cx="68" cy="24" r="10" fill="#C98A52" />
          <ellipse cx="50" cy="72" rx="26" ry="22" fill="#C98A52" />
          <circle cx="50" cy="40" r="22" fill="#C98A52" />
          <ellipse cx="50" cy="47" rx="10" ry="7" fill="#F2D2AE" />
          <circle cx="42" cy="36" r="3" fill={INK} stroke="none" /><circle cx="58" cy="36" r="3" fill={INK} stroke="none" />
          <ellipse cx="50" cy="45" rx="3.5" ry="2.5" fill={INK} stroke="none" />
          <ellipse cx="50" cy="74" rx="12" ry="10" fill="#F2D2AE" strokeWidth="3" />
        </g>
      );
    case "drum":
      return (
        <g {...st}>
          <path d="M20 36 L20 70 Q50 84 80 70 L80 36" fill="#FF7A6B" />
          <ellipse cx="50" cy="36" rx="30" ry="10" fill="#FFF6E8" />
          <path d="M22 44 L36 64 L50 46 L64 64 L78 44" fill="none" stroke="#FFF6E8" strokeWidth="4" />
          <path d="M30 12 L48 32 M72 10 L56 32" strokeWidth="5" />
          <circle cx="29" cy="11" r="5" fill={CREW.sparkle} strokeWidth="3" /><circle cx="73" cy="9" r="5" fill={CREW.sparkle} strokeWidth="3" />
        </g>
      );
    case "boat":
      return (
        <g {...st}>
          <path d="M50 12 L50 62" fill="none" />
          <path d="M53 16 L80 56 L53 56 Z" fill="#FFF6E8" />
          <path d="M47 24 L26 56 L47 56 Z" fill={CREW.sparkle} />
          <path d="M14 62 L86 62 L74 82 L26 82 Z" fill={CREW.rumble} />
          <circle cx="38" cy="72" r="3" fill="#fff" strokeWidth="2.5" /><circle cx="62" cy="72" r="3" fill="#fff" strokeWidth="2.5" />
        </g>
      );
    case "crayons":
      return (
        <g {...st}>
          {[{ x: 22, c: "#FF7A6B", r: -14 }, { x: 44, c: CREW.sparkle, r: 0 }, { x: 66, c: CREW.rumble, r: 14 }].map((k) => (
            <g key={k.x} transform={`rotate(${k.r} ${k.x + 6} 80)`}>
              <rect x={k.x} y="30" width="14" height="54" rx="3" fill={k.c} />
              <path d={`M${k.x} 30 L${k.x + 7} 14 L${k.x + 14} 30 Z`} fill={k.c} />
              <path d={`M${k.x} 46 L${k.x + 14} 46 M${k.x} 68 L${k.x + 14} 68`} strokeWidth="3" />
            </g>
          ))}
        </g>
      );
    case "blocks":
      return (
        <g {...st}>
          <rect x="16" y="54" width="32" height="32" rx="5" fill={CREW.hoot} />
          <rect x="52" y="54" width="32" height="32" rx="5" fill={CREW.rumble} />
          <rect x="34" y="20" width="32" height="32" rx="5" fill="#FF7A6B" />
          <path d="M50 28 L54 36 L62 36 L56 41 L58 48 L50 44 L42 48 L44 41 L38 36 L46 36 Z" fill="#fff" strokeWidth="2.5" />
          <circle cx="32" cy="70" r="7" fill="#fff" strokeWidth="2.5" />
          <path d="M60 78 L68 62 L76 78 Z" fill="#fff" strokeWidth="2.5" />
        </g>
      );
    case "puzzle":
      return (
        <g {...st}>
          <path d="M18 30 L40 30 Q38 18 50 18 Q62 18 60 30 L82 30 L82 50 Q94 48 94 60 Q94 72 82 70 L82 88 L18 88 L18 70 Q30 72 30 60 Q30 48 18 50 Z" fill={CREW.gloop} />
          <path d="M30 40 Q34 36 40 38" fill="none" stroke="#fff" strokeWidth="4" />
        </g>
      );
    case "car":
      return (
        <g {...st}>
          <path d="M12 66 L14 50 Q16 44 24 44 L32 30 Q34 26 40 26 L62 26 Q68 26 72 32 L80 44 Q88 46 88 54 L88 66 Z" fill="#FF7A6B" />
          <path d="M36 32 L34 44 L48 44 L48 32 Z M54 32 L54 44 L72 44 L64 32 Z" fill="#DDF3FF" strokeWidth="3" />
          <circle cx="30" cy="68" r="10" fill={INK} /><circle cx="30" cy="68" r="4" fill="#fff" strokeWidth="2" />
          <circle cx="70" cy="68" r="10" fill={INK} /><circle cx="70" cy="68" r="4" fill="#fff" strokeWidth="2" />
        </g>
      );
    case "yoyo":
      return (
        <g {...st}>
          <path d="M50 8 L50 30" fill="none" strokeWidth="3" />
          <circle cx="50" cy="8" r="4" fill="#fff" strokeWidth="3" />
          <circle cx="50" cy="60" r="30" fill={CREW.zuzu} />
          <circle cx="50" cy="60" r="18" fill="#C9B6FF" strokeWidth="3" />
          <circle cx="50" cy="60" r="5" fill="#fff" strokeWidth="3" />
        </g>
      );
    case "wand":
      return (
        <g {...st}>
          <path d="M28 88 L52 50" strokeWidth="7" stroke="#FF7A6B" />
          <path d="M28 88 L52 50" fill="none" strokeWidth="2" />
          <circle cx="60" cy="36" r="16" fill="none" strokeWidth="5" />
          <circle cx="60" cy="36" r="16" fill="none" stroke="#FF7A6B" strokeWidth="2" />
          <circle cx="82" cy="18" r="8" fill="#DDF3FF" strokeWidth="3" /><circle cx="86" cy="44" r="5" fill="#DDF3FF" strokeWidth="3" /><circle cx="36" cy="16" r="6" fill="#DDF3FF" strokeWidth="3" />
        </g>
      );
    case "book":
      return (
        <g {...st}>
          <path d="M50 26 Q32 18 12 22 L12 78 Q32 74 50 82 Q68 74 88 78 L88 22 Q68 18 50 26 Z" fill="#FFF6E8" />
          <path d="M50 26 L50 82" fill="none" />
          <circle cx="30" cy="46" r="8" fill={CREW.sparkle} strokeWidth="3" />
          <path d="M20 66 L28 56 L36 64 L42 58" fill="none" strokeWidth="3" />
          <path d="M60 40 L80 40 M60 50 L78 50 M60 60 L80 60" fill="none" strokeWidth="3" />
        </g>
      );
    case "rope":
      return (
        <g {...st}>
          <path d="M26 30 Q10 70 50 84 Q90 70 74 30" fill="none" strokeWidth="7" stroke={CREW.zuzu} />
          <path d="M26 30 Q10 70 50 84 Q90 70 74 30" fill="none" strokeWidth="2" />
          <rect x="18" y="8" width="14" height="26" rx="6" fill="#FF7A6B" />
          <rect x="68" y="8" width="14" height="26" rx="6" fill="#FF7A6B" />
        </g>
      );
    case "train":
      return (
        <g {...st}>
          <rect x="14" y="44" width="56" height="28" rx="4" fill={CREW.hoot} />
          <rect x="46" y="24" width="26" height="22" rx="3" fill={CREW.hoot} />
          <rect x="52" y="30" width="14" height="10" rx="2" fill="#DDF3FF" strokeWidth="3" />
          <path d="M20 44 L20 28 L32 28 L32 44" fill={INK} />
          <path d="M70 58 L84 58 L88 72 L70 72 Z" fill="#FF7A6B" />
          <circle cx="28" cy="76" r="8" fill={INK} /><circle cx="56" cy="76" r="8" fill={INK} /><circle cx="78" cy="78" r="6" fill={INK} />
          <circle cx="24" cy="18" r="5" fill="#fff" strokeWidth="2.5" /><circle cx="16" cy="10" r="4" fill="#fff" strokeWidth="2.5" />
        </g>
      );
    case "xylophone":
      return (
        <g {...st}>
          <path d="M14 36 L86 46 M14 76 L86 66" strokeWidth="5" />
          {["#FF7A6B", "#FF9F43", CREW.sparkle, CREW.hoot, CREW.rumble].map((c, i) => (
            <rect key={c} x={18 + i * 14} y={30 + i * 2} width="11" height={50 - i * 6} rx="3" fill={c} strokeWidth="3" />
          ))}
          <path d="M70 14 L92 30" strokeWidth="4" />
          <circle cx="68" cy="12" r="6" fill="#fff" strokeWidth="3" />
        </g>
      );
    case "top":
      return (
        <g {...st}>
          <path d="M50 10 L50 24" strokeWidth="6" />
          <path d="M18 44 Q50 18 82 44 L50 90 Z" fill={CREW.gloop} />
          <path d="M22 48 Q50 30 78 48" fill="none" stroke="#fff" strokeWidth="5" />
          <path d="M30 60 Q50 48 70 60" fill="none" stroke={CREW.sparkle} strokeWidth="5" />
          <path d="M18 44 Q50 18 82 44 L50 90 Z" fill="none" />
        </g>
      );
  }
}

// ---------------------------------------------------------------- Picnic Packing things (needs and fun extras)

const TOY_THINGS: Partial<Record<Thing, Toy>> = { car: "car", wand: "wand", kite: "kite", drum: "drum", boat: "boat", top: "top", teddy: "teddy" };

export function ThingArt({ thing }: { thing: Thing }) {
  const toy = TOY_THINGS[thing];
  return (
    <svg viewBox="0 0 100 100" className={`ps-thing is-${thing}`} aria-hidden="true">
      {toy ? <ToyShape toy={toy} /> : <ThingShape thing={thing} />}
    </svg>
  );
}
function ThingShape({ thing }: { thing: Thing }) {
  switch (thing) {
    case "sunhat":
      return (
        <g {...st}>
          <ellipse cx="50" cy="64" rx="42" ry="16" fill="#F6D78B" />
          <path d="M28 62 Q28 30 50 30 Q72 30 72 62 Z" fill="#F6D78B" />
          <path d="M29 54 Q50 60 71 54 L71 60 Q50 66 29 60 Z" fill="#FF7A6B" strokeWidth="3" />
        </g>
      );
    case "raincoat":
      return (
        <g {...st}>
          <path d="M38 14 Q50 22 62 14 L80 24 L90 54 L78 58 L74 44 L74 88 L26 88 L26 44 L22 58 L10 54 L20 24 Z" fill={CREW.sparkle} />
          <path d="M50 22 L50 88" fill="none" strokeWidth="3" />
          <circle cx="56" cy="44" r="3" fill={INK} stroke="none" /><circle cx="56" cy="60" r="3" fill={INK} stroke="none" /><circle cx="56" cy="76" r="3" fill={INK} stroke="none" />
          <path d="M38 14 Q50 4 62 14" fill={CREW.sparkle} />
        </g>
      );
    case "warmhat":
      return (
        <g {...st}>
          <circle cx="50" cy="16" r="10" fill="#fff" />
          <path d="M20 66 Q20 22 50 22 Q80 22 80 66 Z" fill={CREW.rumble} />
          <rect x="16" y="62" width="68" height="20" rx="8" fill="#9CC3FF" />
          <path d="M28 72 L34 66 L40 72 L46 66 L52 72 L58 66 L64 72 L70 66" fill="none" strokeWidth="3" />
        </g>
      );
    case "waterbottle":
      return (
        <g {...st}>
          <rect x="40" y="8" width="20" height="12" rx="3" fill={CREW.hoot} />
          <path d="M36 22 L64 22 L68 32 L68 88 Q68 94 62 94 L38 94 Q32 94 32 88 L32 32 Z" fill="#DDF3FF" />
          <path d="M33 52 L67 52 L67 88 Q67 93 62 93 L38 93 Q33 93 33 88 Z" fill="#7FC8FF" strokeWidth="0" />
          <path d="M32 52 L68 52" fill="none" strokeWidth="3" />
          <path d="M36 22 L64 22 L68 32 L68 88 Q68 94 62 94 L38 94 Q32 94 32 88 L32 32 Z" fill="none" />
          <path d="M40 34 L40 46" stroke="#fff" strokeWidth="4" />
        </g>
      );
    case "apple":
      return (
        <g {...st}>
          <path d="M50 30 Q30 18 20 36 Q10 60 30 82 Q40 92 50 84 Q60 92 70 82 Q90 60 80 36 Q70 18 50 30 Z" fill="#FF5A4E" />
          <path d="M50 30 Q50 18 56 10" fill="none" stroke="#8A5530" strokeWidth="5" />
          <path d="M54 20 Q66 8 76 16 Q66 26 54 20 Z" fill={PS.leaf} strokeWidth="3" />
          <path d="M28 44 Q30 36 36 34" fill="none" stroke="#fff" strokeWidth="5" />
        </g>
      );
    case "boots":
      return (
        <g {...st}>
          {[0, 1].map((i) => (
            <path key={i} transform={`translate(${i * 36} 0)`} d="M14 18 L38 18 L38 66 L50 70 Q56 74 54 84 L14 84 Z" fill={i ? "#38B26C" : "#4BC97E"} />
          ))}
          <path d="M14 30 L38 30 M50 30 L74 30" fill="none" strokeWidth="3" />
        </g>
      );
    case "soap":
      return (
        <g {...st}>
          <rect x="16" y="46" width="60" height="38" rx="12" fill="#FFD1E1" />
          <path d="M26 56 Q34 52 42 54" fill="none" stroke="#fff" strokeWidth="4" />
          <circle cx="74" cy="32" r="11" fill="#DDF3FF" strokeWidth="3" /><circle cx="56" cy="22" r="7" fill="#DDF3FF" strokeWidth="3" /><circle cx="86" cy="14" r="5" fill="#DDF3FF" strokeWidth="3" />
        </g>
      );
    case "toothbrush":
      return (
        <g {...st} transform="rotate(-35 50 50)">
          <rect x="12" y="44" width="56" height="12" rx="6" fill={CREW.gloop} />
          <rect x="64" y="40" width="26" height="20" rx="5" fill="#fff" />
          <path d="M68 40 L68 30 M74 40 L74 28 M80 40 L80 30 M86 40 L86 30" fill="none" stroke="#9CC3FF" strokeWidth="4" />
        </g>
      );
    case "bandage":
      return (
        <g {...st} transform="rotate(-25 50 50)">
          <rect x="8" y="34" width="84" height="32" rx="16" fill="#F2C29B" />
          <rect x="36" y="38" width="28" height="24" rx="5" fill="#FBE3CF" strokeWidth="3" />
          <circle cx="20" cy="50" r="2" fill={INK} stroke="none" /><circle cx="28" cy="44" r="2" fill={INK} stroke="none" /><circle cx="28" cy="56" r="2" fill={INK} stroke="none" />
          <circle cx="80" cy="50" r="2" fill={INK} stroke="none" /><circle cx="72" cy="44" r="2" fill={INK} stroke="none" /><circle cx="72" cy="56" r="2" fill={INK} stroke="none" />
        </g>
      );
    case "flashlight":
      return (
        <g {...st}>
          <path d="M60 30 L96 14 L96 86 L60 70 Z" fill="#FFF3A6" stroke="none" opacity="0.8" />
          <rect x="10" y="38" width="38" height="24" rx="6" fill={CREW.rumble} />
          <path d="M48 34 L62 28 L62 72 L48 66 Z" fill="#9CC3FF" />
          <rect x="22" y="44" width="10" height="12" rx="3" fill={CREW.sparkle} strokeWidth="3" />
        </g>
      );
    case "pillow":
      return (
        <g {...st}>
          <path d="M14 30 Q12 20 22 22 Q50 30 78 22 Q88 20 86 30 Q82 50 86 70 Q88 80 78 78 Q50 70 22 78 Q12 80 14 70 Q18 50 14 30 Z" fill="#E7DEFF" />
          <path d="M28 40 Q32 36 38 36" fill="none" stroke="#fff" strokeWidth="5" />
        </g>
      );
    case "towel":
      return (
        <g {...st}>
          <path d="M12 22 L88 22" strokeWidth="6" />
          <path d="M20 22 L80 22 L80 86 L20 86 Z" fill={CREW.puff} />
          <path d="M20 70 L80 70 M20 76 L80 76" fill="none" stroke="#fff" strokeWidth="4" />
          <path d="M20 22 L80 22 L80 86 L20 86 Z" fill="none" />
        </g>
      );
    case "balloon":
      return (
        <g {...st}>
          <ellipse cx="50" cy="40" rx="26" ry="30" fill="#FF7A6B" />
          <path d="M46 70 L54 70 L50 76 Z" fill="#FF7A6B" strokeWidth="3" />
          <path d="M50 76 Q42 84 52 89 Q57 92 51 96" fill="none" strokeWidth="3" />
          <path d="M36 28 Q38 20 46 18" fill="none" stroke="#fff" strokeWidth="5" />
        </g>
      );
    case "stickers":
      return (
        <g {...st}>
          <rect x="16" y="14" width="68" height="74" rx="8" fill="#fff" />
          <path d="M34 26 L38 35 L48 36 L41 42 L43 51 L34 46 L25 51 L27 42 L20 36 L30 35 Z" fill={CREW.sparkle} strokeWidth="3" />
          <circle cx="64" cy="38" r="11" fill={CREW.puff} strokeWidth="3" />
          <path d="M26 64 Q34 56 42 64 Q34 80 26 64 Z" fill={CREW.hoot} strokeWidth="3" />
          <path d="M56 58 L74 58 L65 76 Z" fill={CREW.rumble} strokeWidth="3" />
        </g>
      );
    case "partyhat":
      return (
        <g {...st}>
          <path d="M50 10 L80 84 L20 84 Z" fill={CREW.zuzu} />
          <path d="M42 30 L58 30 M36 46 L64 46 M30 62 L70 62" fill="none" stroke={CREW.sparkle} strokeWidth="5" />
          <path d="M50 10 L80 84 L20 84 Z" fill="none" />
          <circle cx="50" cy="10" r="7" fill={CREW.puff} strokeWidth="3" />
        </g>
      );
    case "crown":
      return (
        <g {...st}>
          <path d="M14 74 L14 32 L32 50 L50 24 L68 50 L86 32 L86 74 Z" fill={CREW.sparkle} />
          <rect x="14" y="70" width="72" height="14" rx="3" fill="#F2B518" />
          <circle cx="50" cy="56" r="6" fill={CREW.puff} strokeWidth="3" /><circle cx="30" cy="62" r="4" fill={CREW.gloop} strokeWidth="2.5" /><circle cx="70" cy="62" r="4" fill={CREW.gloop} strokeWidth="2.5" />
        </g>
      );
    case "glitterjar":
      return (
        <g {...st}>
          <rect x="32" y="10" width="36" height="12" rx="3" fill={CREW.zuzu} />
          <path d="M28 22 L72 22 L76 34 L76 84 Q76 92 68 92 L32 92 Q24 92 24 84 L24 34 Z" fill="#E7F7FF" />
          {[[38, 50, CREW.puff], [56, 44, CREW.sparkle], [46, 64, CREW.gloop], [62, 70, CREW.zuzu], [36, 78, CREW.sparkle], [58, 58, CREW.puff]].map(([x, y, c], i) => (
            <path key={i} d={`M${x} ${Number(y) - 4} L${Number(x) + 3} ${y} L${x} ${Number(y) + 4} L${Number(x) - 3} ${y} Z`} fill={c as string} strokeWidth="1.5" />
          ))}
        </g>
      );
    default:
      return <circle cx="50" cy="50" r="30" fill="#fff" {...st} />;
  }
}

// ---------------------------------------------------------------- bags (Picnic Packing · pack)

export function BagArt({ bag }: { bag: Bag }) {
  return (
    <svg viewBox="0 0 100 100" className={`ps-bag is-${bag}`} aria-hidden="true">
      {bag === "need" ? (
        <g {...st}>
          <path d="M34 26 Q34 10 50 10 Q66 10 66 26" fill="none" strokeWidth="5" />
          <rect x="20" y="24" width="60" height="68" rx="16" fill={CREW.rumble} />
          <rect x="30" y="56" width="40" height="28" rx="8" fill="#9CC3FF" />
          <path d="M30 66 L70 66" fill="none" strokeWidth="3" />
          <path d="M30 40 Q50 46 70 40" fill="none" strokeWidth="3" />
        </g>
      ) : (
        <g {...st}>
          <path d="M22 40 L78 40 L72 92 L28 92 Z" fill={CREW.puff} />
          <path d="M36 40 Q36 26 50 26 Q64 26 64 40" fill="none" strokeWidth="4" />
          {/* a party popper with streamers */}
          <path d="M58 58 L80 30 L88 40 Z" fill={CREW.sparkle} strokeWidth="3" />
          <path d="M82 28 Q88 16 96 18 M86 34 Q96 30 98 38 M78 26 Q76 14 84 8" fill="none" stroke={CREW.zuzu} strokeWidth="3" />
          <circle cx="36" cy="58" r="4" fill={CREW.sparkle} strokeWidth="2" /><circle cx="46" cy="74" r="4" fill={CREW.gloop} strokeWidth="2" /><circle cx="60" cy="80" r="4" fill="#fff" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- shop scene pieces

/** Budge's open purse (a soft pouch with a clasp), drawn behind the pennies it holds. */
export function PurseArt() {
  return (
    <svg viewBox="0 0 200 120" preserveAspectRatio="none" className="ps-purse-art" aria-hidden="true">
      <path d="M10 30 Q100 10 190 30 L184 104 Q100 118 16 104 Z" fill="#F7B267" stroke={INK} strokeWidth="5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d="M10 30 Q100 46 190 30" fill="none" stroke={INK} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <path d="M16 36 Q100 54 184 36" fill="none" stroke="#C97E3A" strokeWidth="4" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** The till (a cash tray with a bell), for Closing Time and the coin sort. */
export function TillArt() {
  return (
    <svg viewBox="0 0 120 100" className="ps-till-art" aria-hidden="true">
      <g {...st}>
        <rect x="10" y="40" width="100" height="50" rx="10" fill={PS.gold} />
        <rect x="20" y="20" width="80" height="26" rx="6" fill={PS.cream} />
        <rect x="30" y="26" width="60" height="14" rx="3" fill="#BEE3C8" strokeWidth="3" />
        <path d="M24 62 L96 62" fill="none" strokeWidth="3" />
        <circle cx="60" cy="76" r="5" fill={INK} stroke="none" />
        <path d="M96 14 Q104 4 112 14 Z" fill={CREW.sparkle} strokeWidth="3" />
      </g>
    </svg>
  );
}

/** The shop's striped awning (stretches horizontally). */
export function AwningArt() {
  const n = 9;
  const w = 450 / n;
  return (
    <svg viewBox="0 0 450 64" preserveAspectRatio="none" className="ps-awning-art" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${i * w} 0 L${(i + 1) * w} 0 L${(i + 1) * w} 40 Q${(i + 0.5) * w} 62 ${i * w} 40 Z`} fill={i % 2 ? PS.awningLight : PS.awning} stroke={INK} strokeWidth="4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** Market Square behind Budge's shop: rooftops, a cobbled square, bunting and the shop front. */
export function ShopBackground() {
  return (
    <svg className="scene-bg ps-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="1600" height="900" fill={PS.sky} />
      <rect y="420" width="1600" height="480" fill={PS.skyLow} opacity="0.6" />
      <g className="ps-drift" fill="#fff" opacity="0.9">
        <ellipse cx="260" cy="130" rx="110" ry="32" /><ellipse cx="320" cy="108" rx="66" ry="36" />
        <ellipse cx="1120" cy="90" rx="90" ry="26" /><ellipse cx="1170" cy="74" rx="56" ry="28" />
      </g>
      {/* rooftops of Market Square */}
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M0 520 L0 330 L120 250 L240 330 L240 520 Z" fill="#FFD9A8" />
        <path d="M-10 336 L120 246 L250 336" fill="none" />
        <path d="M240 520 L240 300 L400 300 L400 520 Z" fill="#CFE8D2" />
        <path d="M230 300 L320 230 L410 300 Z" fill="#E98B6A" />
        <path d="M1200 520 L1200 290 L1360 220 L1520 290 L1520 520 Z" fill="#D9D2FF" />
        <path d="M1190 296 L1360 214 L1530 296" fill="none" />
        <path d="M1520 520 L1520 320 L1620 320 L1620 520 Z" fill="#FFE7B0" />
      </g>
      <g fill="#fff" stroke={INK} strokeWidth="5">
        <rect x="60" y="380" width="50" height="60" rx="6" /><rect x="140" y="380" width="50" height="60" rx="6" />
        <rect x="290" y="350" width="64" height="70" rx="6" />
        <rect x="1260" y="340" width="56" height="64" rx="6" /><rect x="1400" y="340" width="56" height="64" rx="6" />
      </g>
      {/* bunting */}
      <path d="M0 200 Q800 300 1600 200" fill="none" stroke={INK} strokeWidth="4" />
      {Array.from({ length: 15 }, (_, i) => {
        const x = 60 + i * 105;
        const y = 200 + Math.sin((x / 1600) * Math.PI) * 92;
        const c = [PS.awning, CREW.sparkle, CREW.gloop, CREW.puff, CREW.rumble][i % 5];
        return <path key={i} d={`M${x - 26} ${y} L${x + 26} ${y + 2} L${x} ${y + 46} Z`} fill={c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />;
      })}
      {/* cobbles */}
      <path d="M0 520 L1600 520 L1600 900 L0 900 Z" fill={PS.stone} />
      <g fill={PS.stoneDark} opacity="0.7">
        {Array.from({ length: 26 }, (_, i) => <ellipse key={i} cx={(i * 137) % 1600 + 40} cy={560 + ((i * 53) % 300)} rx="34" ry="12" />)}
      </g>
      <path d="M0 520 L1600 520" stroke={INK} strokeWidth="6" />
      {/* the shop front, centre */}
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <rect x="460" y="250" width="680" height="300" fill={PS.wall} />
        <rect x="520" y="330" width="560" height="200" rx="10" fill="#E8F6FF" />
        <path d="M520 410 L1080 410 M520 470 L1080 470" stroke={PS.woodDark} />
      </g>
      <g transform="translate(440 210)">
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={`M${i * 72} 0 L${(i + 1) * 72} 0 L${(i + 1) * 72} 56 Q${(i + 0.5) * 72} 90 ${i * 72} 56 Z`} fill={i % 2 ? PS.awningLight : PS.awning} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- situation scenes (Picnic Packing), viewBox 200×150

/**
 * The situation, drawn around the space where Bobbo stands (Bobbo is drawn by the board on the left half). The right
 * half carries the clue (rain clouds, an empty plate, a close-up of a scraped knee with a grown-up's hand beside it...).
 * Nothing unsafe: no child alone in water, no climbing, no flames; the dark tent has the moon outside.
 */
export function SituationScene({ sit }: { sit: Situation | "rainmud" }) {
  if (sit === "rainmud")
    return (
      <svg viewBox="0 0 200 150" className="ps-sit-art is-rainmud" aria-hidden="true">
        <rect width="200" height="150" fill="#AFC3D6" />
        <rect y="108" width="200" height="42" fill="#B9D98F" />
        <path d="M0 108 L200 108" stroke={INK} strokeWidth="3" />
        <SituationProps sit="rain" />
        <SituationProps sit="muddy" />
      </svg>
    );
  const sky = sit === "dark" ? "#2F3A7A" : sit === "cold" ? "#DCEFFF" : sit === "rain" ? "#AFC3D6" : sit === "sunny" ? "#FFE9A8" : "#CFEAFF";
  const ground = sit === "muddy" ? "#B9D98F" : sit === "cold" ? "#F4FAFF" : sit === "dark" ? "#2C4A3A" : "#BFE6A8";
  const indoors = sit === "clean" || sit === "teeth" || sit === "wet" || sit === "sleepy";
  return (
    <svg viewBox="0 0 200 150" className={`ps-sit-art is-${sit}`} aria-hidden="true">
      {indoors ? (
        <>
          <rect width="200" height="150" fill={sit === "sleepy" || sit === "teeth" ? "#E3DDFF" : "#E6F6FF"} />
          <rect y="112" width="200" height="38" fill={sit === "sleepy" ? "#C9A47E" : "#CFE2EE"} />
          <path d="M0 112 L200 112" stroke={INK} strokeWidth="3" />
        </>
      ) : (
        <>
          <rect width="200" height="150" fill={sky} />
          <rect y="108" width="200" height="42" fill={ground} />
          <path d="M0 108 L200 108" stroke={INK} strokeWidth="3" />
        </>
      )}
      <SituationProps sit={sit} />
    </svg>
  );
}
const ZOOM = ({ children, x = 150, y = 56, r = 34 }: { children: React.ReactNode; x?: number; y?: number; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#fff" stroke={INK} strokeWidth="3.5" />
    <g transform={`translate(${x - 50 * (r / 50)} ${y - 50 * (r / 50)}) scale(${r / 50})`}>{children}</g>
  </g>
);
function SituationProps({ sit }: { sit: Situation }) {
  switch (sit) {
    case "rain":
      return (
        <g {...st} strokeWidth="3">
          <path d="M100 30 Q100 12 122 14 Q134 0 152 10 Q176 6 178 28 Q192 34 180 46 L104 46 Q88 42 100 30 Z" fill="#E9EEF5" />
          <path d="M18 26 Q20 12 38 14 Q50 4 62 14 Q78 14 76 30 L22 32 Q10 32 18 26 Z" fill="#E9EEF5" />
          <g className="ps-drops" stroke="#3C8BD1" strokeWidth="3">
            {[[112, 58], [130, 72], [150, 56], [166, 76], [124, 94], [176, 98], [30, 46], [52, 52], [70, 44], [142, 104]].map(([x, y], i) => <path key={i} d={`M${x} ${y} l-3 8`} />)}
          </g>
          <ellipse cx="150" cy="128" rx="30" ry="6" fill="#9CC3E6" />
        </g>
      );
    case "cold":
      return (
        <g {...st} strokeWidth="3">
          <g stroke="#7FA9D9" strokeWidth="2.5">
            {([[120, 30], [160, 24], [140, 62], [182, 56], [30, 30], [70, 20], [110, 90], [176, 96]] as const).map(([x, y], i) => (
              <g key={i}><path d={`M${x - 6} ${y} L${x + 6} ${y} M${x} ${y - 6} L${x} ${y + 6} M${x - 4} ${y - 4} L${x + 4} ${y + 4} M${x - 4} ${y + 4} L${x + 4} ${y - 4}`} /></g>
            ))}
          </g>
          <path d="M150 108 L150 70 M150 80 L138 70 M150 86 L164 76" fill="none" stroke="#8A5530" strokeWidth="5" />
          <path d="M136 108 Q150 100 164 108" fill="#fff" />
        </g>
      );
    case "thirsty":
      return (
        <g {...st} strokeWidth="3">
          <circle cx="176" cy="24" r="14" fill="#FFE066" />
          <rect x="120" y="94" width="64" height="14" rx="3" fill={PS.wood} />
          <path d="M134 60 L162 60 L158 94 L138 94 Z" fill="#fff" />
          <path d="M138 66 L158 66" fill="none" stroke="#9CC3E6" strokeDasharray="3 3" />
          <path d="M100 40 q4 -6 8 0 M108 30 q4 -6 8 0" fill="none" stroke="#FF9F43" />
        </g>
      );
    case "hungry":
      return (
        <g {...st} strokeWidth="3">
          <rect x="116" y="96" width="70" height="12" rx="3" fill={PS.wood} />
          <ellipse cx="151" cy="90" rx="30" ry="8" fill="#fff" />
          <ellipse cx="151" cy="89" rx="18" ry="4" fill="none" stroke="#C9D2DE" />
          <path d="M98 66 q6 -4 0 -8 q-6 -4 0 -8 M108 70 q6 -4 0 -8 q-6 -4 0 -8" fill="none" stroke="#FF9F43" />
        </g>
      );
    case "sunny":
      return (
        <g {...st} strokeWidth="3">
          <circle cx="160" cy="36" r="20" fill="#FFD43B" />
          <g stroke="#F2B518" strokeWidth="4">
            {Array.from({ length: 10 }, (_, i) => {
              const a = (i / 10) * Math.PI * 2;
              return <line key={i} x1={160 + Math.cos(a) * 26} y1={36 + Math.sin(a) * 26} x2={160 + Math.cos(a) * 36} y2={36 + Math.sin(a) * 36} />;
            })}
          </g>
          <path d="M104 40 l10 6 M100 52 l12 2" fill="none" stroke="#F2B518" strokeWidth="3" />
        </g>
      );
    case "muddy":
      return (
        <g {...st} strokeWidth="3">
          <path d="M96 140 Q120 112 160 116 Q196 118 198 136 Q170 150 120 148 Z" fill="#8A5A2E" />
          <ellipse cx="142" cy="128" rx="14" ry="4" fill="#A9774A" stroke="none" />
          <ellipse cx="176" cy="134" rx="8" ry="3" fill="#A9774A" stroke="none" />
          <path d="M120 106 l4 -6 l4 6 M160 104 l4 -6 l4 6" fill="none" stroke="#5E8F3E" />
        </g>
      );
    case "clean":
      return (
        <g {...st} strokeWidth="3">
          <Sink />
          <ZOOM x={150} y={40} r={30}>
            <path d="M30 70 Q24 40 40 34 Q50 22 60 34 Q76 40 70 70 Z" fill="#FF9F43" />
            <ellipse cx="44" cy="54" rx="9" ry="6" fill="#8A5A2E" /><ellipse cx="60" cy="62" rx="7" ry="5" fill="#8A5A2E" /><ellipse cx="50" cy="40" rx="5" ry="4" fill="#8A5A2E" />
          </ZOOM>
        </g>
      );
    case "wet":
      return (
        <g {...st} strokeWidth="3">
          <Sink />
          <ZOOM x={150} y={40} r={30}>
            <path d="M30 70 Q24 40 40 34 Q50 22 60 34 Q76 40 70 70 Z" fill="#FF9F43" />
            {[[36, 78], [50, 84], [64, 78], [44, 50], [58, 46]].map(([x, y], i) => <path key={i} d={`M${x} ${Number(y) - 8} Q${Number(x) + 5} ${y} ${x} ${Number(y) + 2} Q${Number(x) - 5} ${y} ${x} ${Number(y) - 8} Z`} fill="#7FC8FF" strokeWidth="2.5" />)}
          </ZOOM>
        </g>
      );
    case "teeth":
      return (
        <g {...st} strokeWidth="3">
          <Sink />
          <rect x="138" y="10" width="40" height="34" rx="6" fill="#DDF3FF" />
          <path d="M146 18 l8 8" stroke="#fff" strokeWidth="4" />
          <circle cx="28" cy="22" r="12" fill="#FFF3A6" />
          <circle cx="33" cy="18" r="10" fill="#E3DDFF" stroke="none" />
          <rect x="132" y="76" width="12" height="20" rx="3" fill="#FF8FB1" />
        </g>
      );
    case "knee":
      return (
        <g {...st} strokeWidth="3">
          <ZOOM x={148} y={56} r={34}>
            <path d="M20 30 Q50 20 80 30 L76 80 Q50 90 24 80 Z" fill="#FF9F43" />
            <ellipse cx="50" cy="54" rx="12" ry="7" fill="#FF8FB1" strokeWidth="2.5" />
            <path d="M44 52 l12 0 M46 56 l8 0" fill="none" stroke="#E2557A" strokeWidth="2" />
          </ZOOM>
          {/* a grown-up's hand reaching in to help */}
          <path d="M200 120 L176 118 Q166 116 166 108 Q166 102 172 102 L184 104 L186 96 Q188 90 194 92 L200 94 Z" fill="#C58C64" />
        </g>
      );
    case "dark":
      return (
        <g {...st} strokeWidth="3">
          <path d="M100 0 L200 0 L200 150 L100 150 Z" fill="#1E2552" stroke="none" />
          <path d="M100 150 L150 20 L200 150" fill="none" stroke="#5A64A8" strokeWidth="4" />
          {/* outside the tent, top left: the moon and stars */}
          <circle cx="44" cy="26" r="11" fill="#FFF3A6" />
          <circle cx="50" cy="22" r="10" fill="#2F3A7A" stroke="none" />
          {[[20, 16], [78, 14], [70, 40], [12, 44]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" fill="#FFF3A6" stroke="none" />)}
        </g>
      );
    case "sleepy":
      return (
        <g {...st} strokeWidth="3">
          <rect x="112" y="80" width="84" height="28" rx="6" fill="#9CC3FF" />
          <path d="M112 80 L112 64 Q112 58 118 58 L120 58 L120 80 Z" fill={PS.wood} />
          <rect x="112" y="104" width="84" height="10" rx="3" fill={PS.wood} />
          <path d="M140 30 L152 30 L140 42 L152 42 M160 16 L168 16 L160 24 L168 24" fill="none" stroke="#7A6FB8" strokeWidth="3.5" />
        </g>
      );
  }
}
function Sink() {
  return (
    <g {...st} strokeWidth="3">
      <rect x="112" y="80" width="80" height="16" rx="4" fill="#fff" />
      <path d="M118 96 L186 96 L176 112 L128 112 Z" fill="#E6F0F6" />
      <path d="M150 80 L150 68 Q150 62 158 62 L164 62" fill="none" strokeWidth="5" stroke="#7F8CA0" />
    </g>
  );
}

// ---------------------------------------------------------------- characters, prompt icons, reward

export function BudgeMascot({ state = "idle", talking = false, size = 160 }: { state?: MascotState; talking?: boolean; size?: number | string }) {
  return <Budge state={state} talking={talking} size={size} />;
}
export function NoBasket() {
  return <svg viewBox="0 0 10 10" aria-hidden="true" />;
}
/** Prompt icons (the runner's ObjectArt). */
export function ShopObject({ kind }: { kind: string }) {
  if (kind === "coins") return <PlainCoins />;
  if ((PACK_SCENES as readonly string[]).includes(kind)) return <SituationScene sit={kind as PackScene} />;
  if (kind === "penny" || kind === "nickel" || kind === "dime" || kind === "quarter") return <CoinArt coin={kind} />;
  if (kind === "till") return <TillArt />;
  if (kind === "jar") return <MiniJar />;
  if (kind === "purse") return <svg viewBox="0 0 200 120" aria-hidden="true"><PurseArt /></svg>;
  return <CoinArt coin="penny" />;
}
function MiniJar() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g {...st}>
        <rect x="30" y="10" width="40" height="12" rx="3" fill={PS.gold} />
        <path d="M26 22 L74 22 L78 34 L78 86 Q78 92 72 92 L28 92 Q22 92 22 86 L22 34 Z" fill="#E7F7FF" />
        <circle cx="50" cy="76" r="9" fill={PS.copper} strokeWidth="3" />
        <circle cx="50" cy="54" r="9" fill="none" strokeWidth="2.5" strokeDasharray="3 3" />
      </g>
    </svg>
  );
}

/** "Shop Helper": a little striped awning over one big copper penny with an acorn emblem, and Budge's pencil. */
export function ShopHelperSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Shop Helper sticker: a striped shop awning over a big copper penny with an acorn, and a pencil">
      <circle cx="120" cy="120" r="112" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="98" fill={PS.cream} stroke={PS.gold} strokeWidth="6" />
      <g transform="translate(40 44)">
        {Array.from({ length: 5 }, (_, i) => (
          <path key={i} d={`M${i * 32} 0 L${(i + 1) * 32} 0 L${(i + 1) * 32} 26 Q${(i + 0.5) * 32} 44 ${i * 32} 26 Z`} fill={i % 2 ? PS.awningLight : PS.awning} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        ))}
      </g>
      <g transform="translate(70 92) scale(1)">
        <circle cx="50" cy="53" r="45" fill={INK} opacity="0.16" />
        <circle cx="50" cy="50" r="45" fill={PS.copper} stroke={INK} strokeWidth="5" />
        <circle cx="50" cy="50" r="39.5" fill="none" stroke={PS.copperLight} strokeWidth="5" />
        <circle cx="50" cy="50" r="34" fill={PS.copperLight} stroke={PS.copperDark} strokeWidth="2.5" />
        <Emblem coin="penny" color={PS.copperDark} />
        <path d="M22 38 A31 31 0 0 1 38 20" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
      </g>
      <g transform="rotate(-38 176 176)">
        <rect x="128" y="168" width="84" height="18" rx="4" fill="#FF9F43" stroke={INK} strokeWidth="5" />
        <rect x="128" y="168" width="16" height="18" rx="3" fill="#FF8FB1" stroke={INK} strokeWidth="5" />
        <path d="M212 168 L234 177 L212 186 Z" fill="#FBE3B8" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      </g>
      <path d="M190 54 L195 67 L209 68 L198 76 L202 90 L190 82 L178 90 L182 76 L171 68 L185 67 Z" fill={CREW.sparkle} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
