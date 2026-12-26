import { INK } from "../../characters/palette";
import { COIN, type Coin, type JarName, type ThingId, type ToyId, type TripId } from "./model";

/**
 * Budge's Three Jars — original SVG art (creative-director rules: one coherent chunky style, ink outline #2B2140, no
 * emoji, no stock, no gradients for their own sake).
 *  - House coins: the real coins' relative sizes, colour family and edge only (US Mint specifications), with our own
 *    Market Square emblems: penny an acorn, nickel a shell, dime a star, quarter a sun. The emblem face has no numeral;
 *    the value face has the numeral and ¢. No portrait, building, eagle, shield, torch, flag or motto (money.md J0, J6).
 *  - The toy note says PLAY, is peach with a jar emblem, and resembles no US note.
 *  - Toys and trip things are simple original drawings with no brands or characters.
 */
export const TJ = {
  wall: "#E9C79A", wallDark: "#C99A63", floor: "#B57C46", shelf: "#9A6234", shelfTop: "#C1854B",
  copper: "#C9733A", copperLight: "#ECA56F", copperDark: "#8C4A1E",
  silver: "#C9D2DE", silverLight: "#F2F6FA", silverDark: "#7E8BA0",
  glass: "#E6F6FF", glassEdge: "#9FCBE6",
  save: "#4D96FF", spend: "#FF9F43", share: "#FF8FB1",
  note: "#FFD3A8", noteDark: "#B26A2A",
  leaf: "#5DBB63", sky: "#9ED8FF", sun: "#FFD43B",
} as const;
const FONT = "'Baloo 2', 'Nunito', system-ui, sans-serif";

// ---------------------------------------------------------------- house coins

function Emblem({ e, fill }: { e: (typeof COIN)[Coin]["emblem"]; fill: string }) {
  switch (e) {
    case "acorn":
      return (
        <g fill={fill}>
          <path d="M37 47 Q50 37 63 47 Q63 55 50 55 Q37 55 37 47 Z" />
          <path d="M40 55 Q40 74 50 78 Q60 74 60 55 Z" opacity="0.75" />
          <rect x="48" y="31" width="4" height="9" rx="2" />
        </g>
      );
    case "shell":
      return (
        <g fill="none" stroke={fill} strokeWidth="4" strokeLinecap="round">
          <path d="M28 64 Q50 18 72 64 Z" fill={fill} fillOpacity="0.35" />
          <path d="M50 64 L50 34 M50 64 L38 40 M50 64 L62 40 M50 64 L31 52 M50 64 L69 52" />
          <path d="M44 64 L56 64 L54 72 L46 72 Z" fill={fill} />
        </g>
      );
    case "star":
      return <path d="M50 26 L56 43 L74 43 L60 54 L65 72 L50 61 L35 72 L40 54 L26 43 L44 43 Z" fill={fill} />;
    case "sun":
      return (
        <g fill={fill} stroke={fill} strokeWidth="4" strokeLinecap="round">
          <circle cx="50" cy="50" r="11" />
          {Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return <line key={i} x1={50 + Math.cos(a) * 17} y1={50 + Math.sin(a) * 17} x2={50 + Math.cos(a) * 25} y2={50 + Math.sin(a) * 25} />;
          })}
        </g>
      );
  }
}

/** A notched outline: 48 small ridges round the rim. */
const REEDED = (() => {
  const n = 96;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = i % 2 === 0 ? 46 : 43.6;
    return `${(50 + Math.cos(a) * r).toFixed(2)} ${(50 + Math.sin(a) * r).toFixed(2)}`;
  });
  return `M${pts.join(" L")} Z`;
})();

/** The coin's body as a <g> in a 100×100 box (used by HouseCoin and inside other drawings). */
export function CoinBody({ c, face = "value" }: { c: Coin; face?: "emblem" | "value" | "plain" }) {
  const info = COIN[c];
  const copper = info.metal === "copper";
  const fill = copper ? TJ.copper : TJ.silver;
  const light = copper ? TJ.copperLight : TJ.silverLight;
  const dark = copper ? TJ.copperDark : TJ.silverDark;
  const ridged = info.edge === "ridged";
  const label = `${c}¢`;
  return (
    <g>
      <circle cx="50" cy="53" r="45" fill={INK} opacity="0.16" />
      {/* a ridged (reeded) edge shows on the outline itself, as on a real dime or quarter (content review L5) */}
      {ridged ? <path d={REEDED} fill={fill} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /> : <circle cx="50" cy="50" r="45" fill={fill} stroke={INK} strokeWidth="4.5" />}
      {ridged ? (
        <g stroke={dark} strokeWidth="2.6" strokeLinecap="round">
          {Array.from({ length: 40 }, (_, i) => {
            const a = (i / 40) * Math.PI * 2;
            return <line key={i} x1={50 + Math.cos(a) * 37.5} y1={50 + Math.sin(a) * 37.5} x2={50 + Math.cos(a) * 42} y2={50 + Math.sin(a) * 42} />;
          })}
        </g>
      ) : (
        <circle cx="50" cy="50" r="39.5" fill="none" stroke={dark} strokeWidth="3" />
      )}
      <circle cx="50" cy="50" r="34" fill={light} stroke={dark} strokeWidth="2.5" />
      {/* "plain": a coin too small to carry readable words or an emblem (decorative piles; the amount is printed beside) */}
      {face === "emblem" ? (
        <Emblem e={info.emblem} fill={dark} />
      ) : face === "value" ? (
        <text className="tj-coin-n" x="50" y={label.length > 2 ? 62 : 64} textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize={label.length > 2 ? 36 : 42} fill={INK}>{label}</text>
      ) : null}
      <path d="M24 34 A30 30 0 0 1 40 19" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
    </g>
  );
}

/**
 * A house coin (viewBox 100×100; boards size it by the real diameter). `face`: the emblem face (no numeral) or the
 * value face (numeral and ¢). Copper penny; silver nickel, dime and quarter; smooth edge on the penny and nickel,
 * ridged edge on the dime and quarter.
 */
export function HouseCoin({ c, face = "value" }: { c: Coin; face?: "emblem" | "value" | "plain" }) {
  return (
    <svg viewBox="0 0 100 100" className={`tj-coin tj-c${c} face-${face}`} aria-hidden="true">
      <CoinBody c={c} face={face} />
    </svg>
  );
}

/** The toy note (viewBox 160×80): PLAY, a jar emblem, a big 1. Peach, rounded, nothing like a US note. */
export function ToyNote() {
  return (
    <svg viewBox="0 0 160 80" className="tj-note" aria-hidden="true">
      <NoteBody />
    </svg>
  );
}
export function NoteBody({ plain = false }: { plain?: boolean }) {
  if (plain) {
    // a note in a chart stack: too small for words, so it keeps its shape, colour and jar emblem only
    return (
      <g>
        <rect x="4" y="4" width="152" height="68" rx="14" fill={TJ.note} stroke={INK} strokeWidth="6" />
        <path d="M68 26 H92 V30 Q98 34 98 44 V56 Q98 62 92 62 H68 Q62 62 62 56 V44 Q62 34 68 30 Z" fill={TJ.glass} stroke={INK} strokeWidth="4" />
      </g>
    );
  }
  return (
    <g>
      <rect x="4" y="8" width="152" height="68" rx="14" fill={INK} opacity="0.16" />
      <rect x="4" y="4" width="152" height="68" rx="14" fill={TJ.note} stroke={INK} strokeWidth="4.5" />
      <rect x="14" y="13" width="132" height="50" rx="10" fill="none" stroke={TJ.noteDark} strokeWidth="3" strokeDasharray="7 5" />
      <path d="M68 26 H92 V30 Q98 34 98 44 V56 Q98 62 92 62 H68 Q62 62 62 56 V44 Q62 34 68 30 Z" fill={TJ.glass} stroke={INK} strokeWidth="3" />
      <rect x="66" y="19" width="28" height="8" rx="3" fill={TJ.noteDark} stroke={INK} strokeWidth="2.5" />
      <text x="80" y="54" textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize="19" fill={INK}>$1</text>
      <text x="33" y="48" textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize="26" fill={TJ.noteDark}>1</text>
      <text x="128" y="45" textAnchor="middle" fontFamily={FONT} fontWeight="800" fontSize="14" letterSpacing="1" fill={TJ.noteDark}>PLAY</text>
    </g>
  );
}

// ---------------------------------------------------------------- jars and their icons

export function KiteIcon() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <path d="M30 6 L50 26 L30 50 L10 26 Z" fill="#FFD43B" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M30 6 L30 50 M10 26 L50 26" stroke={INK} strokeWidth="2.5" />
      <path d="M30 50 Q24 54 30 57 Q36 59 32 60" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
export function BookIcon() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true">
      <path d="M8 14 Q19 9 30 14 V50 Q19 45 8 50 Z" fill="#8EE3C8" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M52 14 Q41 9 30 14 V50 Q41 45 52 50 Z" fill="#9EC8FF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="19" cy="27" r="4" fill="#FF8FB1" stroke={INK} strokeWidth="2" />
      <path d="M38 24 L44 22 L42 30 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
export function PawIcon() {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" fill="#FF8FB1" stroke={INK} strokeWidth="3">
      <ellipse cx="30" cy="38" rx="13" ry="11" />
      <ellipse cx="15" cy="24" rx="5.5" ry="7" />
      <ellipse cx="25" cy="15" rx="5.5" ry="7" />
      <ellipse cx="36" cy="15" rx="5.5" ry="7" />
      <ellipse cx="46" cy="24" rx="5.5" ry="7" />
    </svg>
  );
}
export const JarIcon = ({ jar }: { jar: JarName }) => (jar === "save" ? <KiteIcon /> : jar === "spend" ? <BookIcon /> : <PawIcon />);

/** A see-through jar (viewBox 100×120, stretched to its box) with its lid in the jar's colour and fill lines. */
export function GlassJar({ jar, lines = 0 }: { jar: JarName; lines?: number }) {
  const band = TJ[jar];
  return (
    <svg viewBox="0 0 100 120" className="tj-glass" aria-hidden="true" preserveAspectRatio="none">
      <path d="M22 18 H78 V28 Q92 36 92 54 V106 Q92 116 82 116 H18 Q8 116 8 106 V54 Q8 36 22 28 Z" fill={TJ.glass} stroke={INK} strokeWidth="4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <rect x="18" y="4" width="64" height="16" rx="6" fill={band} stroke={INK} strokeWidth="4" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: lines }, (_, i) => {
        const y = 112 - ((i + 1) * 80) / (lines + 0.3);
        return <line key={i} x1="10" x2="20" y1={y} y2={y} stroke={INK} strokeWidth="3" strokeLinecap="round" opacity="0.55" vectorEffect="non-scaling-stroke" />;
      })}
      <path d="M18 46 Q16 70 18 96" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.8" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ---------------------------------------------------------------- toys and trip things (viewBox 100×100)

const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const Guitar = () => (<g {...S}><circle cx="40" cy="64" r="20" fill="#FF9F43" /><circle cx="56" cy="50" r="14" fill="#FF9F43" /><circle cx="44" cy="60" r="6" fill={INK} /><path d="M58 44 L84 18" strokeWidth="8" /><path d="M80 12 L90 22" strokeWidth="6" /></g>);
const Comic = () => (<g {...S}><rect x="22" y="14" width="56" height="72" rx="6" fill="#9EC8FF" /><rect x="30" y="24" width="18" height="18" rx="3" fill="#fff" /><rect x="52" y="24" width="18" height="18" rx="3" fill="#FFD43B" /><rect x="30" y="48" width="40" height="28" rx="3" fill="#fff" /><path d="M38 62 Q50 54 62 62" fill="none" /></g>);
const Glow = () => (<g {...S}><path d="M30 30 L36 44 L50 46 L39 55 L42 70 L30 62 L18 70 L21 55 L10 46 L24 44 Z" fill="#B6F36B" /><circle cx="68" cy="34" r="12" fill="#FFE66B" /><path d="M62 60 Q72 54 82 60 Q86 74 72 82 Q58 74 62 60 Z" fill="#7FE7FF" /></g>);
const BeachBall = () => (<g {...S}><circle cx="50" cy="52" r="34" fill="#fff" /><path d="M50 18 Q30 50 50 86 Q40 52 50 18 Z" fill="#FF6B6B" /><path d="M50 18 Q70 50 50 86 Q60 52 50 18 Z" fill="#4D96FF" /><circle cx="50" cy="52" r="34" fill="none" /><circle cx="50" cy="52" r="6" fill="#FFD43B" /></g>);
const Bucket = () => (<g {...S}><path d="M24 40 H66 L60 86 H30 Z" fill="#FF8FB1" /><path d="M26 40 Q45 14 64 40" fill="none" /><path d="M76 30 L78 66" strokeWidth="5" /><path d="M70 66 Q78 64 86 70 L82 86 Q74 88 70 82 Z" fill="#FFD43B" /></g>);
const Boat = () => (<g {...S}><path d="M14 62 H86 L74 82 H26 Z" fill="#FF6B6B" /><path d="M50 18 V62" /><path d="M52 22 L76 56 H52 Z" fill="#fff" /><path d="M48 30 L28 56 H48 Z" fill="#FFD43B" /></g>);
const Duck = () => (<g {...S}><path d="M18 60 Q20 84 50 84 Q80 84 82 58 Q66 64 58 54 Q70 46 66 32 Q60 18 46 22 Q34 26 36 42 Q38 52 46 56 Q30 60 18 60 Z" fill="#FFD43B" /><path d="M66 34 L80 36 L68 42" fill="#FF9F43" /><circle cx="52" cy="32" r="3.5" fill={INK} /></g>);
const Wand = () => (<g {...S}><path d="M28 88 L50 52" strokeWidth="7" /><circle cx="60" cy="36" r="16" fill="none" strokeWidth="5" /><circle cx="26" cy="26" r="8" fill="#DDF3FF" /><circle cx="82" cy="20" r="6" fill="#DDF3FF" /><circle cx="84" cy="56" r="9" fill="#DDF3FF" /></g>);
const Car = () => (<g {...S}><path d="M12 64 V52 Q14 44 24 44 L34 30 H64 L76 44 Q88 46 88 56 V64 Z" fill="#4D96FF" /><path d="M38 34 H50 V44 H32 Z M54 34 H62 L70 44 H54 Z" fill="#DDF3FF" /><circle cx="30" cy="66" r="9" fill={INK} /><circle cx="70" cy="66" r="9" fill={INK} /></g>);
const Ball = () => (<g {...S}><circle cx="50" cy="52" r="32" fill="#FF9F43" /><path d="M20 44 Q50 60 80 44 M26 72 Q50 54 74 72" fill="none" /></g>);
const PartyHat = () => (<g {...S}><path d="M50 12 L76 82 H24 Z" fill="#8E6CEF" /><path d="M36 50 L44 56 M56 40 L62 46 M58 64 L66 70 M34 70 L40 74" stroke="#FFD43B" strokeWidth="5" /><circle cx="50" cy="12" r="7" fill="#FF8FB1" /><path d="M20 84 H80" strokeWidth="6" /></g>);
const Binoculars = () => (<g {...S}><rect x="16" y="34" width="28" height="44" rx="12" fill="#6BCB77" /><rect x="56" y="34" width="28" height="44" rx="12" fill="#6BCB77" /><rect x="40" y="44" width="20" height="14" rx="5" fill="#2EC4B6" /><circle cx="30" cy="70" r="9" fill="#DDF3FF" /><circle cx="70" cy="70" r="9" fill="#DDF3FF" /></g>);
const Kazoo = () => (<g {...S}><path d="M12 56 L20 42 H80 Q90 50 80 60 H20 Z" fill="#FFD43B" /><circle cx="52" cy="42" r="9" fill="#FF6B6B" /><path d="M86 40 Q92 36 94 30 M88 52 H96 M86 64 Q92 68 94 74" fill="none" strokeWidth="3" /></g>);
const YoYo = () => (<g {...S}><path d="M50 8 V40" strokeWidth="3" /><circle cx="50" cy="62" r="26" fill="#FF6B6B" /><circle cx="50" cy="62" r="10" fill="#fff" /><path d="M30 46 Q24 62 30 78" fill="none" strokeWidth="3" /></g>);
const JumpRope = () => (<g {...S}><path d="M26 30 Q50 116 74 30" fill="none" strokeWidth="4" /><rect x="18" y="10" width="14" height="24" rx="6" fill="#FF8FB1" /><rect x="68" y="10" width="14" height="24" rx="6" fill="#FF8FB1" /></g>);
const Drum = () => (<g {...S}><path d="M18 40 V70 Q50 88 82 70 V40" fill="#4D96FF" /><ellipse cx="50" cy="40" rx="32" ry="11" fill="#FFF3D6" /><path d="M22 48 L36 74 L50 50 L64 76 L78 48" fill="none" stroke="#FFD43B" strokeWidth="4" /><path d="M64 26 L84 8 M36 26 L18 10" strokeWidth="5" /></g>);
const Top = () => (<g {...S}><path d="M50 10 V26" strokeWidth="6" /><path d="M18 44 Q50 20 82 44 Q70 70 50 90 Q30 70 18 44 Z" fill="#2EC4B6" /><path d="M24 48 Q50 60 76 48" fill="none" stroke="#FFD43B" strokeWidth="5" /></g>);
const Pinwheel = () => (<g {...S}><path d="M50 50 V94" strokeWidth="5" /><path d="M50 50 L50 12 Q72 22 50 50 Z" fill="#FF6B6B" /><path d="M50 50 L88 50 Q78 72 50 50 Z" fill="#FFD43B" /><path d="M50 50 L14 50 Q22 28 50 50 Z" fill="#6BCB77" /><path d="M50 50 L66 82 Q42 84 50 50 Z" fill="#4D96FF" /><circle cx="50" cy="50" r="4" fill={INK} /></g>);
const Jacket = () => (<g {...S}><path d="M34 16 L50 26 L66 16 L86 30 L80 50 L72 46 V86 H28 V46 L20 50 L14 30 Z" fill="#FF6B6B" /><path d="M50 26 V86" /><path d="M42 22 L50 34 L58 22" fill="#fff" /><rect x="34" y="56" width="10" height="8" rx="2" fill="#fff" /><rect x="56" y="56" width="10" height="8" rx="2" fill="#fff" /></g>);
const SleepingBag = () => (<g {...S}><rect x="20" y="16" width="60" height="72" rx="22" fill="#4D96FF" /><rect x="30" y="24" width="40" height="20" rx="10" fill="#fff" /><path d="M28 56 H72 M28 70 H72" fill="none" stroke="#9EC8FF" strokeWidth="4" /></g>);
const Bottle = () => (<g {...S}><rect x="40" y="10" width="20" height="12" rx="3" fill="#2EC4B6" /><path d="M36 22 H64 L66 34 V84 Q66 90 60 90 H40 Q34 90 34 84 V34 Z" fill="#DDF3FF" /><path d="M34 50 H66 V84 Q66 90 60 90 H40 Q34 90 34 84 Z" fill="#7FD3FF" /></g>);
const Flashlight = () => (<g {...S}><path d="M12 42 H52 V62 H12 Z" fill="#8E6CEF" /><path d="M52 36 L66 30 V74 L52 68 Z" fill="#8E6CEF" /><path d="M72 36 L92 26 M74 52 H94 M72 68 L92 78" stroke="#FFB800" strokeWidth="5" /><rect x="22" y="48" width="12" height="8" rx="2" fill="#fff" /></g>);
const SunHat = () => (<g {...S}><ellipse cx="50" cy="64" rx="40" ry="14" fill="#FFD43B" /><path d="M28 62 Q30 30 50 30 Q70 30 72 62 Z" fill="#FFD43B" /><path d="M28 56 Q50 64 72 56" fill="none" stroke="#FF6B6B" strokeWidth="6" /></g>);
const Sunscreen = () => (<g {...S}><path d="M32 30 H68 V82 Q68 90 60 90 H40 Q32 90 32 82 Z" fill="#fff" /><rect x="40" y="14" width="20" height="16" rx="4" fill="#FF9F43" /><circle cx="50" cy="58" r="11" fill="#FFD43B" /><path d="M50 40 V44 M50 72 V76 M36 58 H39 M61 58 H64" stroke="#FF9F43" strokeWidth="3" /></g>);
const Raincoat = () => (<g {...S}><path d="M50 12 Q30 12 30 34 L16 84 H84 L70 34 Q70 12 50 12 Z" fill="#FFD43B" /><path d="M36 34 Q50 26 64 34" fill="none" /><path d="M50 36 V84" /><circle cx="56" cy="50" r="2.5" fill={INK} /><circle cx="56" cy="64" r="2.5" fill={INK} /></g>);
const Boots = () => (<g {...S}><path d="M14 20 H36 V70 H50 Q56 70 56 78 V86 H14 Z" fill="#6BCB77" /><path d="M50 20 H72 V70 H86 Q92 70 92 78 V86 H50 V74" fill="#2EC4B6" /></g>);
const Backpack = () => (<g {...S}><path d="M38 24 Q38 12 50 12 Q62 12 62 24" fill="none" /><rect x="22" y="22" width="56" height="66" rx="18" fill="#8E6CEF" /><rect x="32" y="56" width="36" height="22" rx="7" fill="#B9A3F5" /><path d="M32 62 H68" /></g>);
const LunchBox = () => (<g {...S}><path d="M38 30 Q38 18 50 18 Q62 18 62 30" fill="none" /><rect x="14" y="30" width="72" height="54" rx="10" fill="#FF6B6B" /><path d="M14 50 H86" /><rect x="44" y="44" width="12" height="12" rx="3" fill="#FFD43B" /></g>);
const Basket = () => (<g {...S}><path d="M24 44 Q50 6 76 44" fill="none" strokeWidth="5" /><circle cx="40" cy="40" r="9" fill="#FF6B6B" /><circle cx="60" cy="38" r="8" fill="#6BCB77" /><path d="M14 44 H86 L76 86 H24 Z" fill="#D9A25E" /><path d="M20 58 H80 M24 72 H76 M38 44 L40 86 M50 44 V86 M62 44 L60 86" stroke="#9A6234" strokeWidth="3" /><path d="M14 44 H86 L76 86 H24 Z" fill="none" /></g>);
const Blanket = () => (<g {...S}><path d="M12 40 L72 28 L88 62 L28 76 Z" fill="#fff" /><path d="M27 37 L43 73 M42 34 L58 70 M57 31 L73 66 M18 54 L80 43" stroke="#FF6B6B" strokeWidth="6" /><path d="M12 40 L72 28 L88 62 L28 76 Z" fill="none" /></g>);
const Sneakers = () => (<g {...S}><path d="M10 74 V54 Q10 44 20 44 H34 Q40 58 58 62 Q84 64 90 72 V78 H10 Z" fill="#FFFFFF" /><path d="M10 72 H90" strokeWidth="5" /><path d="M30 50 L38 46 M36 56 L44 52" stroke="#4D96FF" strokeWidth="4" /><path d="M10 78 H90 V84 H10 Z" fill="#4D96FF" /></g>);
const Shoes = () => (<g {...S}><path d="M10 70 V50 Q10 42 18 42 H28 Q34 52 46 56 Q54 58 56 66 V74 H10 Z" fill="#FF9F43" /><path d="M46 82 V60 Q46 52 54 52 H64 Q70 62 82 66 Q90 68 92 76 V82 Z" fill="#4D96FF" /><path d="M24 50 L30 46 M60 60 L66 56" /></g>);
const MapArt = () => (<g {...S}><path d="M12 22 L36 14 L64 22 L88 14 V78 L64 86 L36 78 L12 86 Z" fill="#FFF3D6" /><path d="M36 14 V78 M64 22 V86" /><path d="M22 66 Q36 46 48 58 T74 40" fill="none" stroke="#FF6B6B" strokeWidth="4" strokeDasharray="5 6" /><path d="M70 32 L80 42 M80 32 L70 42" stroke="#FF6B6B" strokeWidth="4" /></g>);
const Kite = () => (<g {...S}><path d="M50 8 L80 40 L50 76 L20 40 Z" fill="#FFD43B" /><path d="M50 8 V76 M20 40 H80" strokeWidth="3" /><path d="M50 76 Q40 84 50 90 Q60 96 52 98" fill="none" strokeWidth="3" /></g>);
const Stickers = () => (<g {...S}><rect x="16" y="14" width="68" height="72" rx="8" fill="#fff" /><circle cx="36" cy="34" r="10" fill="#FF8FB1" /><path d="M64 24 L68 34 L78 34 L70 40 L73 50 L64 44 L55 50 L58 40 L50 34 L60 34 Z" fill="#FFD43B" strokeWidth="3" /><path d="M28 60 Q36 52 44 60 Q36 76 28 60 Z" fill="#6BCB77" strokeWidth="3" /><rect x="54" y="58" width="20" height="16" rx="4" fill="#9EC8FF" strokeWidth="3" /></g>);

const ART: Record<string, () => React.JSX.Element> = {
  guitar: Guitar, comic: Comic, glow: Glow, beachball: BeachBall, bucket: Bucket, boat: Boat, duck: Duck, wand: Wand, car: Car,
  ball: Ball, partyhat: PartyHat, binoculars: Binoculars, kazoo: Kazoo, yoyo: YoYo, jumprope: JumpRope, drum: Drum, top: Top, pinwheel: Pinwheel,
  jacket: Jacket, sleepingbag: SleepingBag, bottle: Bottle, flashlight: Flashlight, sunhat: SunHat, sunscreen: Sunscreen, raincoat: Raincoat,
  boots: Boots, backpack: Backpack, lunchbox: LunchBox, basket: Basket, blanket: Blanket, shoes: Shoes, sneakers: Sneakers, map: MapArt, kite: Kite, stickers: Stickers,
};
export const hasArt = (id: string) => id in ART;
export function ThingArt({ id }: { id: ThingId | ToyId | string }) {
  const A = ART[id] ?? Ball;
  return <svg viewBox="0 0 100 100" className="tj-thing" aria-hidden="true"><A /></svg>;
}

// ---------------------------------------------------------------- camping bags and trip pictures

export function BagArt({ bin }: { bin: "need" | "fun" }) {
  return bin === "need" ? (
    <svg viewBox="0 0 100 100" aria-hidden="true"><g {...S}><path d="M38 24 Q38 12 50 12 Q62 12 62 24" fill="none" /><rect x="20" y="22" width="60" height="68" rx="18" fill="#2EC4B6" /><rect x="30" y="56" width="40" height="24" rx="7" fill="#8EE3C8" /><path d="M40 38 L48 46 L62 32" fill="none" strokeWidth="5" /></g></svg>
  ) : (
    <svg viewBox="0 0 100 100" aria-hidden="true"><g {...S}><rect x="18" y="40" width="64" height="48" rx="8" fill="#FF8FB1" /><rect x="14" y="30" width="72" height="14" rx="5" fill="#FFB8CE" /><path d="M50 30 V88" stroke="#FFD43B" strokeWidth="7" /><path d="M50 30 Q34 8 30 22 Q28 30 50 30 Q72 30 70 22 Q66 8 50 30 Z" fill="#FFD43B" /></g></svg>
  );
}

export function TripArt({ trip }: { trip: TripId }) {
  return (
    <svg viewBox="0 0 200 120" className="tj-trip" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {trip === "cold" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#2E3A6E" stroke="none" />
          <circle cx="160" cy="30" r="14" fill="#FFF3B0" />
          <path d="M20 22 l2 4 M60 14 l2 4 M110 26 l2 4" stroke="#fff" strokeWidth="3" />
          <path d="M0 104 Q100 90 200 104 V124 H0 Z" fill="#E8F1FF" />
          <path d="M60 100 L96 44 L132 100 Z" fill="#FF9F43" />
          <path d="M96 44 L96 100 M88 100 L96 74 L104 100" />
        </g>
      )}
      {trip === "beach" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#9ED8FF" stroke="none" />
          <circle cx="160" cy="30" r="16" fill="#FFD43B" />
          <path d="M-4 74 H204 V96 H-4 Z" fill="#3FB8D9" />
          <path d="M-4 92 Q100 82 204 92 V124 H-4 Z" fill="#F6DDA0" />
          <path d="M40 92 V56 M40 56 Q24 54 18 62 M40 56 Q56 50 64 58 M40 56 Q36 42 26 40" fill="none" stroke="#9A6234" strokeWidth="5" />
        </g>
      )}
      {trip === "rain" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#B7C8DA" stroke="none" />
          <path d="M50 46 Q50 24 74 26 Q84 10 106 18 Q130 12 136 34 Q156 36 152 50 Z" fill="#fff" />
          <path d="M70 60 l-6 12 M100 60 l-6 12 M130 60 l-6 12 M85 80 l-6 12 M115 80 l-6 12" stroke="#4D96FF" strokeWidth="4" />
          <path d="M-4 104 Q100 96 204 104 V124 H-4 Z" fill="#7FD27A" />
          <ellipse cx="150" cy="108" rx="26" ry="6" fill="#9EC8FF" />
        </g>
      )}
      {trip === "school" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#BFE6FF" stroke="none" />
          <path d="M-4 104 H204 V124 H-4 Z" fill="#7FD27A" />
          <path d="M56 104 V54 L100 28 L144 54 V104 Z" fill="#FF6B6B" />
          <rect x="88" y="74" width="24" height="30" fill="#FFF3D6" />
          <circle cx="100" cy="52" r="8" fill="#fff" />
          <path d="M100 28 V14 L114 18 L100 22" fill="#FFD43B" />
        </g>
      )}
      {trip === "picnic" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#BFE6FF" stroke="none" />
          <path d="M-4 88 Q100 78 204 88 V124 H-4 Z" fill="#7FD27A" />
          <path d="M150 90 V54" stroke="#9A6234" strokeWidth="7" />
          <circle cx="150" cy="44" r="24" fill="#5DBB63" />
          <path d="M30 104 L100 96 L120 112 L48 120 Z" fill="#fff" />
          <path d="M46 102 L62 118 M64 100 L82 116 M86 98 L102 112" stroke="#FF6B6B" strokeWidth="4" />
        </g>
      )}
      {trip === "hike" && (
        <g {...S}>
          <rect x="-4" y="-4" width="208" height="128" fill="#BFE6FF" stroke="none" />
          <path d="M-4 110 L70 36 L120 84 L150 56 L210 110 V124 H-4 Z" fill="#6BCB77" />
          <path d="M60 46 L70 36 L80 46 Z" fill="#fff" />
          <path d="M20 118 Q60 96 76 78 Q90 64 104 72" fill="none" stroke="#F6DDA0" strokeWidth="6" strokeDasharray="8 6" />
          <path d="M150 56 L150 40 L164 44 L150 48" fill="#FF6B6B" strokeWidth="3" />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- background, prompt icons, sticker

export function BurrowBackground() {
  return (
    <svg className="scene-bg bg tj-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="1600" height="900" fill={TJ.wall} />
      {/* the burrow's earthy wall: soft rounded stones and a root */}
      <g fill={TJ.wallDark} opacity="0.45">
        <ellipse cx="180" cy="160" rx="70" ry="34" /><ellipse cx="520" cy="90" rx="50" ry="24" /><ellipse cx="1080" cy="120" rx="80" ry="30" />
        <ellipse cx="1500" cy="460" rx="56" ry="26" /><ellipse cx="90" cy="420" rx="46" ry="22" /><ellipse cx="760" cy="60" rx="40" ry="18" />
      </g>
      <path d="M260 0 Q240 80 290 150 Q320 200 300 260" fill="none" stroke={TJ.wallDark} strokeWidth="10" strokeLinecap="round" opacity="0.55" />
      {/* a round window onto Market Square */}
      <circle cx="1300" cy="250" r="130" fill={TJ.sky} stroke={TJ.shelf} strokeWidth="22" />
      <g className="tj-cloud"><ellipse cx="1260" cy="220" rx="46" ry="16" fill="#fff" /><ellipse cx="1290" cy="206" rx="28" ry="14" fill="#fff" /></g>
      <path d="M1180 330 Q1300 270 1420 330 V370 H1180 Z" fill="#7FD27A" />
      <path d="M1250 320 V286 L1278 268 L1306 286 V320 Z" fill="#FF9F43" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M1300 130 V370 M1170 250 H1430" stroke={TJ.shelf} strokeWidth="10" />
      {/* the shelf */}
      <rect x="0" y="560" width="1600" height="34" fill={TJ.shelfTop} stroke={INK} strokeWidth="6" />
      <rect x="0" y="594" width="1600" height="306" fill={TJ.floor} />
      <path d="M0 700 Q400 680 800 704 T1600 696" fill="none" stroke={TJ.wallDark} strokeWidth="8" opacity="0.5" />
    </svg>
  );
}

export function TjIcon({ kind }: { kind: string }) {
  switch (kind) {
    case "coin":
      return <HouseCoin c={10} face="emblem" />;
    case "jar":
    case "jars":
      return <GlassJar jar={kind === "jar" ? "spend" : "save"} />;
    case "toy":
      return <ThingArt id="yoyo" />;
    case "trip":
      return <BagArt bin="need" />;
    case "chart":
      return <KiteIcon />;
    default:
      return <HouseCoin c={1} face="emblem" />;
  }
}

/** The Jar Planner sticker: three little jars with kite, book and paw icons, the Save jar fullest, a star-emblem dime on top. */
export function JarSticker() {
  const jar = (x: number, fill: number, band: string, Icon: () => React.JSX.Element, key: string) => (
    <g key={key} transform={`translate(${x} 74)`}>
      <path d="M8 10 H52 V18 Q62 24 62 38 V84 Q62 92 54 92 H6 Q-2 92 -2 84 V38 Q-2 24 8 18 Z" fill={TJ.glass} stroke={INK} strokeWidth="4" />
      <path d={`M0 ${90 - fill} H60 V84 Q60 90 54 90 H6 Q0 90 0 84 Z`} fill={TJ.copperLight} opacity="0.9" />
      <rect x="4" y="2" width="52" height="12" rx="5" fill={band} stroke={INK} strokeWidth="3.5" />
      <svg x="13" y="26" width="34" height="34" viewBox="0 0 60 60"><Icon /></svg>
    </g>
  );
  return (
    <svg viewBox="0 0 260 200" className="tj-sticker" aria-hidden="true">
      <circle cx="130" cy="104" r="94" fill="#FFF3D6" stroke={INK} strokeWidth="6" />
      {jar(30, 56, TJ.save, KiteIcon, "save")}
      {jar(100, 34, TJ.spend, BookIcon, "spend")}
      {jar(170, 24, TJ.share, PawIcon, "share")}
      <g transform="translate(40 14) scale(0.52)"><CoinBody c={10} face="emblem" /></g>
    </svg>
  );
}

export const NoBasket = () => <span aria-hidden="true" />;
