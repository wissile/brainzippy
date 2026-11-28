import { CREW, INK } from "../../characters/palette";
import { BOAT_COLOURS, THINGS, boatOf, hatOf, meltOf, thingOf, type BoatColour, type HatMat, type Hull, type MeltStep, type Push, type Roof, type Thing } from "./generator";

/**
 * Original art for Dabble's Splash Lab. Critter Crew style: ink outlines, flat bright fills, soft white highlights.
 * Things are drawn at their real-world size class (small things small, the log and the rock big) so the picture itself
 * carries the "big things can float, small things can sink" evidence. No text in the art except the sticker rim.
 */
export const SL = {
  wall: "#DDF3FF",
  wallLine: "#C3E6F7",
  bench: "#F2C48D",
  benchDeep: "#C98E52",
  floor: "#B7E0D2",
  water: "#8FD8F0",
  waterDeep: "#4FB6DA",
  glass: "rgba(255,255,255,0.35)",
  wood: "#E2A15F",
  woodDeep: "#A9692F",
  stone: "#A9AFB8",
  stoneDeep: "#7D848F",
  metal: "#C9D3DE",
  metalDeep: "#8C99A8",
  sun: "#FFD43B",
  shade: "#5B8DEF",
  cloud: "#C7D3E6",
  rain: "#4D96FF",
} as const;
export const BOAT_FILL: Record<BoatColour, string> = { red: "#F2545B", blue: "#4D96FF", green: "#5BC46A", yellow: "#FFD43B" };
export const boatColour = (i: number | undefined): BoatColour => BOAT_COLOURS[i ?? 0] ?? "red";
const SIZE_SCALE = { small: 0.68, medium: 0.84, big: 1 } as const;

// ---------------------------------------------------------------- the things we test (100 × 100 box)

function ThingShape({ thing }: { thing: Thing }) {
  switch (thing) {
    case "block":
      return (
        <g>
          <path d="M18 34 L40 20 H86 L64 34 Z" fill="#F0BB7E" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M64 34 L86 20 V64 L64 80 Z" fill={SL.woodDeep} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <rect x="18" y="34" width="46" height="46" fill={SL.wood} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M24 46 Q40 42 58 48 M24 60 Q42 56 58 62 M24 72 Q38 70 56 74" fill="none" stroke={SL.woodDeep} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "apple":
      return (
        <g>
          <path d="M50 30 C34 18 12 26 14 52 C16 76 34 92 50 84 C66 92 84 76 86 52 C88 26 66 18 50 30 Z" fill="#F2545B" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M50 30 Q52 18 58 10" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M56 18 Q70 6 82 14 Q70 26 56 18 Z" fill="#5BC46A" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M28 42 Q30 34 38 32" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case "leaf":
      return (
        <g>
          <path d="M14 74 C14 36 44 14 88 16 C86 58 60 86 22 82 Z" fill="#5BC46A" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M10 88 L24 76 Q48 54 78 26" fill="none" stroke="#2E7D3A" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 54 L36 38 M52 44 L62 54 M30 66 L46 70" stroke="#2E7D3A" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "cork":
      return (
        <g>
          <path d="M30 24 H70 L64 84 H36 Z" fill="#D9A066" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <ellipse cx="50" cy="24" rx="20" ry="7" fill="#E9BC85" stroke={INK} strokeWidth="5" />
          {[[42, 44], [56, 52], [46, 66], [58, 72], [40, 58]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.6" fill="#A9692F" />)}
        </g>
      );
    case "woodspoon":
      // the same spoon shape as the metal one, carved from wood
      return (
        <g transform="rotate(-35 50 50)">
          <rect x="45" y="44" width="10" height="50" rx="5" fill={SL.wood} stroke={INK} strokeWidth="5" />
          <ellipse cx="50" cy="28" rx="18" ry="24" fill={SL.wood} stroke={INK} strokeWidth="5" />
          <ellipse cx="50" cy="28" rx="10" ry="15" fill={SL.woodDeep} opacity="0.4" />
          <path d="M48 52 V88 M44 10 Q50 20 46 34" fill="none" stroke={SL.woodDeep} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "stick":
      return (
        <g transform="rotate(-20 50 50)">
          <path d="M8 56 Q50 46 92 50 L92 60 Q50 56 8 66 Z" fill="#B87A45" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M56 50 Q62 36 70 30" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M70 30 Q80 22 88 28 Q80 36 70 30 Z" fill="#5BC46A" stroke={INK} strokeWidth="3" />
          <path d="M20 58 H44 M60 54 H80" stroke="#8A5530" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "log":
      return (
        <g>
          <path d="M18 30 H78 A14 22 0 0 1 78 74 H18 Z" fill="#B87A45" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M30 40 H64 M26 52 H70 M32 64 H60" stroke="#8A5530" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="18" cy="52" rx="14" ry="22" fill="#F0C98F" stroke={INK} strokeWidth="5" />
          <ellipse cx="18" cy="52" rx="8" ry="13" fill="none" stroke="#C98E52" strokeWidth="3" />
          <ellipse cx="18" cy="52" rx="3" ry="5" fill="#C98E52" />
          <path d="M60 30 Q66 20 76 20" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M70 21 Q78 12 86 18 Q78 26 70 21 Z" fill="#5BC46A" stroke={INK} strokeWidth="3" />
        </g>
      );
    case "spoon":
      return (
        <g transform="rotate(-35 50 50)">
          <rect x="45" y="44" width="10" height="50" rx="5" fill={SL.metal} stroke={INK} strokeWidth="5" />
          <ellipse cx="50" cy="28" rx="18" ry="24" fill={SL.metal} stroke={INK} strokeWidth="5" />
          <ellipse cx="50" cy="28" rx="10" ry="15" fill={SL.metalDeep} opacity="0.45" />
          <path d="M42 16 Q46 10 52 10" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case "key":
      return (
        <g transform="rotate(-20 50 50)">
          <circle cx="30" cy="50" r="18" fill={SL.metal} stroke={INK} strokeWidth="5" />
          <circle cx="30" cy="50" r="7" fill="#fff" stroke={INK} strokeWidth="4" />
          <path d="M46 44 H90 V56 H82 V66 H72 V56 H64 V64 H56 V56 H46 Z" fill={SL.metal} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M22 38 Q26 34 32 34" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
    case "pebble":
      return (
        <g>
          <path d="M16 58 C14 36 40 26 60 28 C82 30 90 48 84 62 C78 78 54 80 38 78 C24 76 17 70 16 58 Z" fill={SL.stone} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          {[[36, 50], [56, 60], [66, 44], [44, 66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill={SL.stoneDeep} />)}
          <path d="M30 44 Q36 36 46 36" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        </g>
      );
    case "marble":
      return (
        <g>
          <circle cx="50" cy="52" r="34" fill="#7FC8F8" stroke={INK} strokeWidth="5" />
          <path d="M26 60 C38 40 58 74 76 46" fill="none" stroke="#2D6FD1" strokeWidth="7" strokeLinecap="round" />
          <path d="M28 70 C44 58 56 80 70 66" fill="none" stroke="#FF8FB1" strokeWidth="5" strokeLinecap="round" />
          <path d="M34 34 Q42 26 54 26" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        </g>
      );
    case "rock":
      return (
        <g>
          <path d="M8 80 L14 46 L34 22 L62 18 L84 34 L94 62 L88 82 Z" fill={SL.stone} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M34 22 L42 48 L14 46 M42 48 L62 18 M42 48 L70 60 L84 34 M70 60 L88 82 M42 48 L30 82" fill="none" stroke={SL.stoneDeep} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M26 36 Q34 28 44 26" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
        </g>
      );
  }
}

/** A thing to test, drawn at its size class. `sized={false}` fills the box (prompt icon). */
export function ThingArt({ thing, sized = true, className = "" }: { thing: Thing; sized?: boolean; className?: string }) {
  const s = sized ? SIZE_SCALE[THINGS[thing].size] : 1;
  return (
    <svg viewBox="0 0 100 100" className={`sl-thing ${className}`} aria-hidden="true" data-thing={thing}>
      <g transform={`translate(50 ${sized ? 96 - 46 * s : 50}) scale(${s}) translate(-50 -50)`}>
        <ThingShape thing={thing} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- floats / sinks pictograms and the two tubs

/** A little water cross-section: an orange ball resting on the surface (floats) or on the bottom (sinks). */
export function FloatSinkPic({ kind }: { kind: "float" | "sink" }) {
  return (
    <svg viewBox="0 0 100 90" className="sl-fs-pic" aria-hidden="true">
      <rect x="6" y="30" width="88" height="54" rx="10" fill={SL.water} stroke={INK} strokeWidth="5" />
      <path d="M8 34 Q20 28 32 34 T56 34 T80 34 T94 34" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      {kind === "float" ? (
        <>
          <circle cx="50" cy="28" r="15" fill={CREW.bobbo} stroke={INK} strokeWidth="5" />
          <path d="M42 22 Q46 17 52 17" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M28 40 V60 M21 53 L28 61 L35 53" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="56" cy="68" r="13" fill={CREW.bobbo} stroke={INK} strokeWidth="5" />
          <path d="M14 82 H86" stroke={SL.waterDeep} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** The test tank (glass box of water) drawn behind the things that are dropped into it. */
export function Tank() {
  return (
    <svg viewBox="0 0 300 160" preserveAspectRatio="none" className="sl-tank-art" aria-hidden="true">
      <rect x="4" y="28" width="292" height="128" rx="16" fill={SL.water} />
      <rect x="4" y="100" width="292" height="56" rx="16" fill={SL.waterDeep} opacity="0.5" />
      <path d="M6 32 Q30 24 54 32 T102 32 T150 32 T198 32 T246 32 T294 32" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <rect x="4" y="6" width="292" height="150" rx="16" fill="none" stroke={INK} strokeWidth="6" vectorEffect="non-scaling-stroke" />
      <path d="M20 20 V140" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ---------------------------------------------------------------- boats, pushes, the flag

/** Bobbo's toy boat, side view: a solid wooden hull with a coloured stripe and sail. */
export function ToyBoat({ colour = "red" }: { colour?: BoatColour }) {
  const c = BOAT_FILL[colour];
  return (
    <svg viewBox="0 0 120 90" className="sl-boat" aria-hidden="true">
      <path d="M58 12 V60" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M62 14 L98 54 H62 Z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M54 20 L26 54 H54 Z" fill={c} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M8 58 H112 L98 82 H22 Z" fill={SL.wood} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M14 66 H106" stroke={c} strokeWidth="6" />
    </svg>
  );
}

/** A push, as an arrow: soft = short and thin, middle, hard = long and thick, with 1, 2 or 3 chevrons. */
export function PushArrow({ push }: { push: Push }) {
  const k = push === "soft" ? 1 : push === "medium" ? 2 : 3;
  const len = 30 + k * 16; // the hard push's tip stays inside the 110-wide box
  const th = 8 + k * 4;
  const y = 30;
  return (
    <svg viewBox="0 0 110 60" className={`sl-push-arrow is-${push}`} aria-hidden="true">
      <path d={`M${8} ${y - th / 2} H${8 + len} V${y - th / 2 - 8} L${8 + len + 20} ${y} L${8 + len} ${y + th / 2 + 8} V${y + th / 2} H8 Z`} fill="#FF8A2B" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
      {Array.from({ length: k }, (_, i) => (
        <path key={i} d={`M${16 + i * 14} ${y - 6} l6 6 -6 6`} fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

export function FlagArt() {
  return (
    <svg viewBox="0 0 60 100" className="sl-flag" aria-hidden="true">
      <path d="M14 8 V94" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M17 10 L54 24 L17 40 Z" fill="#F2545B" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <circle cx="14" cy="8" r="5" fill={CREW.sparkle} stroke={INK} strokeWidth="3" />
    </svg>
  );
}

// ---------------------------------------------------------------- Rain Hat Shop

/** A hat, front view in a 100 × 80 box. `soggy`: it soaked up the rain (droopy, dark patches, drips). */
export function HatArt({ mat, soggy = false, dry = false }: { mat: HatMat; soggy?: boolean; dry?: boolean }) {
  return (
    <svg viewBox="0 0 100 80" className={`sl-hat ${soggy ? "is-soggy" : ""}`} aria-hidden="true" data-mat={mat}>
      <g transform={soggy ? "translate(0 4) skewX(-4)" : undefined}>
        <HatShape mat={mat} />
        {soggy && (
          <g className="sl-soak">
            <path d="M30 40 Q38 34 46 42 Q40 50 30 40 Z M56 30 Q66 26 70 36 Q62 40 56 30 Z" fill="#1E3A6E" opacity="0.28" />
            {[22, 44, 66, 80].map((x, i) => <path key={i} className="sl-drip" style={{ animationDelay: `${i * 0.25}s` }} d={`M${x} 64 q-4 7 0 10 q4 -3 0 -10 Z`} fill={SL.rain} stroke={INK} strokeWidth="1.5" />)}
          </g>
        )}
      </g>
      {dry && (
        <g className="sl-runoff">
          <path d="M6 58 q-4 6 0 9 q4 -3 0 -9 Z M94 58 q-4 6 0 9 q4 -3 0 -9 Z" fill={SL.rain} stroke={INK} strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}
function HatShape({ mat }: { mat: HatMat }) {
  switch (mat) {
    case "plastic":
      return (
        <g>
          <path d="M6 60 Q50 40 94 60 Q90 70 50 66 Q10 70 6 60 Z" fill="#FFD43B" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M24 56 Q26 18 50 16 Q74 18 76 56 Z" fill="#FFD43B" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M34 46 Q34 28 46 24" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <path d="M60 50 Q64 40 62 32" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case "rubber":
      return (
        <g>
          <path d="M16 62 Q14 14 50 12 Q86 14 84 62 Q50 70 16 62 Z" fill="#4D96FF" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M22 50 Q50 58 78 50 M26 36 Q50 44 74 36" fill="none" stroke="#2D6FD1" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 26 Q38 18 48 18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
        </g>
      );
    case "paper":
      return (
        <g>
          <path d="M10 62 L50 12 L90 62 Z" fill="#FFF6DE" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <rect x="10" y="54" width="80" height="12" fill="#F2E6C4" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M34 38 H64 M30 44 H70 M38 32 H58" stroke="#B9AE93" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "sparkly":
      return (
        <g>
          <path d="M10 62 L50 12 L90 62 Z" fill="#FF8FB1" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <rect x="10" y="54" width="80" height="12" fill="#E86A96" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M34 30 L42 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          {([[58, 38], [40, 46], [66, 50], [50, 28]] as const).map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 5} l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z`} fill="#FFE27A" stroke={INK} strokeWidth="1.2" />
          ))}
        </g>
      );
    case "wool":
      return (
        <g>
          <circle cx="50" cy="12" r="9" fill="#FF8FB1" stroke={INK} strokeWidth="4" />
          <path d="M18 56 Q16 18 50 18 Q84 18 82 56 Z" fill="#8E6CEF" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <rect x="14" y="52" width="72" height="14" rx="6" fill="#FF8FB1" stroke={INK} strokeWidth="4.5" />
          {[28, 40, 52, 64, 74].map((x) => <path key={x} d={`M${x} 26 v24`} stroke="#6F4FD0" strokeWidth="3" strokeDasharray="4 3" />)}
        </g>
      );
    case "straw":
      return (
        <g>
          <ellipse cx="50" cy="60" rx="46" ry="12" fill="#F2D28A" stroke={INK} strokeWidth="4.5" />
          <path d="M28 58 Q28 22 50 22 Q72 22 72 58 Z" fill="#F2D28A" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M28 50 H72" stroke="#F2545B" strokeWidth="6" />
          {/* the weave, with little gaps the rain gets through */}
          {([[36, 32], [48, 30], [60, 32], [42, 40], [56, 40], [16, 60], [30, 64], [70, 64], [84, 60]] as const).map(([x, y], i) => <rect key={i} x={x - 2.4} y={y - 2.4} width="4.8" height="4.8" fill="#fff" stroke="#B88B3A" strokeWidth="1.2" />)}
        </g>
      );
  }
}

export function RainCloud({ raining = true }: { raining?: boolean }) {
  return (
    <svg viewBox="0 0 160 110" className={`sl-cloud ${raining ? "is-raining" : ""}`} aria-hidden="true">
      {raining && [30, 54, 78, 102, 126].map((x, i) => (
        <path key={i} className="sl-raindrop" style={{ animationDelay: `${(i % 3) * 0.3}s` }} d={`M${x} 70 q-5 9 0 13 q5 -4 0 -13 Z`} fill={SL.rain} stroke={INK} strokeWidth="2" />
      ))}
      <path d="M30 66 Q8 66 10 48 Q12 32 32 34 Q34 12 60 14 Q78 2 96 16 Q124 8 130 34 Q154 34 150 52 Q148 68 126 66 Z" fill={SL.cloud} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M40 38 Q46 28 58 28" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- Sunny Ice Pops

const FLAVOUR = [["#FF6B6B", "#C8424A"], ["#FFA94D", "#D9771F"], ["#8CE99A", "#3FA35A"]] as const;
/** One ice pop at a melting step: frozen hard, dripping, or a puddle with the stick lying in it. */
export function IcePop({ step, flavour = 0 }: { step: MeltStep; flavour?: number }) {
  const [c, d] = FLAVOUR[flavour % FLAVOUR.length]!;
  return (
    <svg viewBox="0 0 100 110" className={`sl-pop is-${step}`} aria-hidden="true" data-step={step}>
      {step === "frozen" && (
        <g>
          <rect x="44" y="72" width="12" height="32" rx="5" fill="#E9BC85" stroke={INK} strokeWidth="4" />
          <path d="M28 76 V28 Q28 8 50 8 Q72 8 72 28 V76 Z" fill={c} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M38 62 V30 Q38 20 46 18" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.75" />
          {/* frost sparkles */}
          <path d="M62 30 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2 Z M58 56 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5 Z" fill="#fff" stroke={INK} strokeWidth="1" />
        </g>
      )}
      {step === "drip" && (
        <g>
          <ellipse cx="50" cy="100" rx="26" ry="6" fill={c} stroke={INK} strokeWidth="3.5" opacity="0.9" />
          <rect x="44" y="70" width="12" height="30" rx="5" fill="#E9BC85" stroke={INK} strokeWidth="4" />
          <path d="M30 74 V44 Q30 26 50 26 Q70 26 70 44 V74 Q66 84 62 74 Q58 90 52 74 Q46 86 40 74 Q34 82 30 74 Z" fill={c} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M66 80 q-4 7 0 10 q4 -3 0 -10 Z M36 84 q-3 6 0 8 q3 -2 0 -8 Z" fill={d} stroke={INK} strokeWidth="2" />
        </g>
      )}
      {step === "puddle" && (
        <g>
          <path d="M8 86 Q10 70 34 72 Q50 62 70 72 Q94 70 92 88 Q86 100 52 98 Q12 100 8 86 Z" fill={c} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          <path d="M22 82 Q30 76 42 78" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
          <rect x="46" y="76" width="40" height="11" rx="5" fill="#E9BC85" stroke={INK} strokeWidth="4" transform="rotate(-8 66 82)" />
        </g>
      )}
    </svg>
  );
}

export function SunArt() {
  return (
    <svg viewBox="0 0 100 100" className="sl-sun" aria-hidden="true">
      <g className="sl-sun-rays">
        {Array.from({ length: 8 }, (_, i) => <path key={i} d="M50 6 V20" stroke="#F59F00" strokeWidth="7" strokeLinecap="round" transform={`rotate(${i * 45} 50 50)`} />)}
      </g>
      <circle cx="50" cy="50" r="24" fill={SL.sun} stroke={INK} strokeWidth="5" />
      <path d="M38 44 Q42 36 50 36" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function UmbrellaArt() {
  return (
    <svg viewBox="0 0 120 110" className="sl-umbrella" aria-hidden="true">
      <path d="M60 30 V104" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <path d="M6 44 Q12 6 60 6 Q108 6 114 44 Q100 36 88 44 Q74 34 60 44 Q46 34 32 44 Q20 36 6 44 Z" fill={SL.shade} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M32 44 Q38 14 60 6 Q82 14 88 44" fill="none" stroke="#fff" strokeWidth="4" opacity="0.6" />
    </svg>
  );
}

// ---------------------------------------------------------------- Parade Check rafts

/**
 * A parade raft: a flat, solid slab (no hollow hull, so floating depends only on what it is made of) of lashed wooden
 * logs or of solid stone, with a mast and flag or (in the two-part check) a plastic or a paper roof over Bobbo's seat.
 */
export function ParadeBoat({ hull, roof, sunk = false, soggy = false }: { hull: Hull; roof: Roof; sunk?: boolean; soggy?: boolean }) {
  return (
    <svg viewBox="0 0 140 110" className={`sl-pboat hull-${hull} roof-${roof} ${sunk ? "is-sunk" : ""} ${soggy ? "is-soggy" : ""}`} aria-hidden="true" data-hull={hull} data-roof={roof}>
      <g className="sl-pboat-body">
        {roof === "none" && (
          <g>
            <path d="M70 18 V76" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <path d="M73 20 L104 36 L73 50 Z" fill="#F2545B" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          </g>
        )}
        {roof !== "none" && (
          <g transform={soggy ? "translate(0 6) skewX(-6)" : undefined}>
            <path d="M34 78 V46 M106 78 V46" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            {roof === "plastic" ? (
              <g>
                <path d="M22 48 Q70 6 118 48 Z" fill="#4D96FF" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                <path d="M44 38 Q56 24 72 22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path d="M22 48 L70 16 L118 48 Z" fill="#FFF6DE" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                <path d="M54 36 H86 M48 42 H92 M62 30 H78" stroke="#B9AE93" strokeWidth="3" strokeLinecap="round" />
                {soggy && <path d="M50 32 Q60 28 66 38 Q56 42 50 32 Z M78 36 Q88 34 90 44 Q82 46 78 36 Z" fill="#1E3A6E" opacity="0.28" />}
              </g>
            )}
            {soggy && [40, 64, 92].map((x, i) => <path key={i} className="sl-drip" style={{ animationDelay: `${i * 0.3}s` }} d={`M${x} 54 q-4 7 0 10 q4 -3 0 -10 Z`} fill={SL.rain} stroke={INK} strokeWidth="1.5" />)}
          </g>
        )}
        {hull === "wood" ? (
          <g>
            {/* three solid logs side by side, tied with rope */}
            {[78, 88, 98].map((y) => <rect key={y} x="8" y={y - 5} width="124" height="10" rx="5" fill={SL.wood} stroke={INK} strokeWidth="4" />)}
            {[8, 132].map((x) => <ellipse key={x} cx={x} cy="88" rx="5" ry="15" fill="#F0C98F" stroke={INK} strokeWidth="4" />)}
            {[34, 106].map((x) => <path key={x} d={`M${x} 72 V104`} stroke="#C98E52" strokeWidth="5" strokeLinecap="round" />)}
          </g>
        ) : (
          <g>
            {/* one solid slab of stone, cracked like a rock */}
            <path d="M6 76 L20 72 H122 L134 78 L130 102 H12 Z" fill={SL.stone} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M40 72 L48 86 L38 102 M48 86 L76 84 L84 72 M76 84 L96 102 M108 72 L114 88 L130 92" fill="none" stroke={SL.stoneDeep} strokeWidth="3" strokeLinejoin="round" />
            {[[24, 88], [62, 94], [100, 82], [120, 96]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.8" fill={SL.stoneDeep} />)}
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- Dabble's fogged goggles (a surprise is data!)

export function FoggyGoggles() {
  return (
    <svg viewBox="0 0 120 60" className="sl-goggles" aria-hidden="true">
      <path d="M4 30 H16 M104 30 H116" stroke="#FF6B6B" strokeWidth="7" strokeLinecap="round" />
      {[34, 86].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="30" r="22" fill="#9FD4F5" stroke="#FF6B6B" strokeWidth="7" />
          <circle cx={cx - 6} cy="26" r="10" fill="#fff" opacity="0.95" className="sl-fog" />
          <circle cx={cx + 7} cy="35" r="8" fill="#fff" opacity="0.85" className="sl-fog" />
        </g>
      ))}
      <path d="M56 30 H64" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- background

export function LabBackground() {
  return (
    <svg className="scene-bg bg sl-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="1600" height="900" fill={SL.wall} />
      {Array.from({ length: 14 }, (_, i) => <path key={`v${i}`} d={`M${i * 120} 0 V600`} stroke={SL.wallLine} strokeWidth="4" />)}
      {Array.from({ length: 6 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 120} H1600`} stroke={SL.wallLine} strokeWidth="4" />)}
      {/* window with a rain cloud and the sun peeking out */}
      <g transform="translate(1180 70)">
        <rect width="300" height="230" rx="24" fill="#BDE8FF" stroke={INK} strokeWidth="8" />
        <circle cx="220" cy="70" r="40" fill={SL.sun} stroke={INK} strokeWidth="6" />
        <path d="M60 130 Q30 130 34 104 Q38 84 64 88 Q70 60 104 64 Q130 52 150 74 Q182 72 184 100 Q186 130 156 130 Z" fill="#fff" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M150 0 V230 M0 115 H300" stroke="#fff" strokeWidth="10" />
        <rect width="300" height="230" rx="24" fill="none" stroke={INK} strokeWidth="8" />
      </g>
      {/* shelf with flasks and a watering can */}
      <g transform="translate(90 170)">
        <rect x="0" y="120" width="420" height="22" rx="8" fill={SL.bench} stroke={INK} strokeWidth="6" />
        <path d="M40 120 V60 Q40 40 60 40 H70 Q90 40 90 60 V120 Z" fill="#B2F2BB" stroke={INK} strokeWidth="6" />
        <path d="M150 120 L180 50 V20 H210 V50 L240 120 Z" fill="#FFC9DE" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
        <path d="M160 100 H230" stroke="#FF8FB1" strokeWidth="10" />
        <rect x="290" y="60" width="90" height="60" rx="14" fill={CREW.rumble} stroke={INK} strokeWidth="6" />
        <path d="M380 76 L420 50" stroke={INK} strokeWidth="8" strokeLinecap="round" />
        <path d="M300 60 Q335 20 370 60" fill="none" stroke={INK} strokeWidth="7" />
      </g>
      {/* floor and the long lab bench */}
      <rect y="600" width="1600" height="300" fill={SL.floor} />
      <path d="M0 600 H1600" stroke={INK} strokeWidth="6" opacity="0.3" />
      <g transform="translate(160 610)">
        <rect x="0" y="0" width="1280" height="40" rx="14" fill={SL.bench} stroke={INK} strokeWidth="8" />
        <path d="M60 40 V240 M1220 40 V240" stroke={SL.benchDeep} strokeWidth="26" strokeLinecap="round" />
      </g>
      {([[260, 470, 20], [360, 420, 12], [1460, 470, 16], [1520, 420, 10], [780, 90, 14]] as const).map(([x, y, r], i) => (
        <g key={i} className="sl-float" style={{ animationDelay: `${i * 0.9}s` }}>
          <circle cx={x} cy={y} r={r} fill="rgba(255,255,255,0.6)" stroke="#7FC7D9" strokeWidth="3" />
        </g>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- sticker, prompt icons, basket stub

/** "Splash Scientist" sticker: a big water drop wearing Dabble-style goggles, with splashes and the name on the rim. */
export function SplashScientistSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Splash Scientist sticker: a smiling water drop wearing safety goggles">
      <circle cx="120" cy="120" r="114" fill="#FF6B6B" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="88" fill="#E7F7FF" stroke={INK} strokeWidth="4" />
      <path d="M120 44 C140 78 164 102 164 132 C164 160 144 180 120 180 C96 180 76 160 76 132 C76 102 100 78 120 44 Z" fill={SL.water} stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M96 118 Q98 98 110 84" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      <g transform="translate(78 108) scale(0.7)"><FoggyGogglesClear /></g>
      <path d="M106 156 Q120 168 134 156" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M52 166 q-6 -14 4 -20 M188 166 q6 -14 -4 -20 M60 84 l10 6 M180 84 l-10 6" stroke={SL.waterDeep} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path id="sl-arc" d="M14.7 132 A106 106 0 0 0 225.3 132" fill="none" />
      <text className="sl-sticker-text" fill="#fff"><textPath href="#sl-arc" startOffset="50%" textAnchor="middle">SPLASH SCIENTIST</textPath></text>
    </svg>
  );
}
function FoggyGogglesClear() {
  return (
    <g>
      <path d="M4 30 H16 M104 30 H116" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {[34, 86].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="30" r="22" fill="#fff" stroke={INK} strokeWidth="6" />
          <circle cx={cx + 2} cy="32" r="8" fill={INK} />
          <circle cx={cx + 5} cy="28" r="3" fill="#fff" />
        </g>
      ))}
      <path d="M56 30 H64" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

export function LabIcon({ kind }: { kind: string }) {
  if (kind in THINGS) return <ThingArt thing={kind as Thing} sized={false} />;
  switch (kind) {
    case "boat":
      return <ToyBoat colour="red" />;
    case "raft":
      return <ParadeBoat hull="wood" roof="none" />;
    case "flag":
      return <FlagArt />;
    case "cloud":
      return <RainCloud raining={false} />;
    case "sun":
      return <SunArt />;
    case "pop":
      return <IcePop step="frozen" />;
    default:
      return <FloatSinkPic kind="float" />;
  }
}
export function NoBasket() {
  return <span className="sl-no-basket" aria-hidden="true" />;
}

/** Art for an option key (used by tests and the model): thing / hat / boat / ice pop. */
export function OptionArt({ art }: { art: string | undefined }) {
  const k = (art ?? "").split("~")[0];
  if (k === "hat") return <HatArt mat={hatOf(art)} />;
  if (k === "boat") { const b = boatOf(art); return <ParadeBoat hull={b.hull} roof={b.roof} />; }
  if (k === "pop") return <IcePop step={meltOf(art)} />;
  return <ThingArt thing={thingOf(art)} />;
}
