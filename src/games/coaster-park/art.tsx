import { INK } from "../../characters/palette";
import { type ParticlePic, parseBars } from "./logic";

/**
 * Dabble's Coaster Park — original SVG art: Thrill Ridge Park (fictional) on a hillside with its coaster, big wheel
 * and stalls; the coaster car, bumper cars, prompt icons, the energy bar charts, particle pictures and the Ride
 * Inspector badge. Flat fills with the Critter Crew ink outline and a calm, data-first palette for ages 12–14
 * (slate, steel, Dabble's coral as the accent). No real parks, rides or brands.
 */
export const CP = {
  sky: "#CFE3EE",
  skyLow: "#EEF3F1",
  dusk: "#2E3A5C",
  duskLow: "#7D6A8F",
  hill: "#A9CBA0",
  hillDeep: "#7FAF7A",
  ground: "#D9CBB0",
  steel: "#8A97A8",
  steelDark: "#4E5B6E",
  navy: "#1F2A44",
  coral: "#FF6B6B",
  coralDeep: "#C7423F",
  paper: "#FBF8F1",
  red: "#D9483B",
  blue: "#2F74C9",
  gold: "#FFD43B",
  // energy stores (bar charts, bins): each ≥ 3:1 against the paper card
  gpe: "#2F6FC4",
  ke: "#C9661B",
  thermal: "#C23B3B",
  elastic: "#7652D6",
  ink: INK,
} as const;
export const STORE_COLOUR = { gpe: CP.gpe, ke: CP.ke, thermal: CP.thermal, elastic: CP.elastic } as const;
const S = { stroke: INK, strokeWidth: 4, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The coaster car, side view, nose right. 80 × 44 box, wheels on y = 40. */
export function CoasterCar({ colour = CP.coral }: { colour?: string }) {
  return (
    <g>
      <path d="M6 14 H62 Q76 14 76 28 V34 H6 Z" fill={colour} {...S} strokeWidth={3.5} />
      <path d="M14 14 V6 Q14 2 18 2 H26 V14 M40 14 V6 Q40 2 44 2 H52 V14" fill={CP.navy} stroke={INK} strokeWidth="3" />
      <rect x="10" y="20" width="56" height="5" rx="2" fill="#fff" opacity="0.55" />
      <circle cx="20" cy="38" r="6" fill={CP.steelDark} stroke={INK} strokeWidth="3" />
      <circle cx="58" cy="38" r="6" fill={CP.steelDark} stroke={INK} strokeWidth="3" />
    </g>
  );
}

/** A bumper car seen from above, nose right. 70 × 50 box, centred on (35, 25). */
export function BumperCar({ colour }: { colour: string }) {
  return (
    <g>
      <rect x="2" y="4" width="66" height="42" rx="18" fill="#3A4256" {...S} strokeWidth={3} />
      <rect x="8" y="9" width="54" height="32" rx="13" fill={colour} stroke={INK} strokeWidth="3" />
      <circle cx="30" cy="25" r="9" fill={CP.navy} stroke={INK} strokeWidth="2.5" />
      <path d="M44 15 V35" stroke={INK} strokeWidth="3" />
      <path d="M30 2 V-14" stroke={CP.steel} strokeWidth="3" />
    </g>
  );
}

/** Thrill Ridge Park in daylight (play) or at dusk with the lights on (story). */
export function ParkBackground({ dusk = false }: { dusk?: boolean }) {
  const lights = dusk ? CP.gold : "#fff";
  return (
    <svg className="scene-bg cp-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="cp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dusk ? CP.dusk : CP.sky} />
          <stop offset="1" stopColor={dusk ? CP.duskLow : CP.skyLow} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#cp-sky)" />
      <g className="cp-cloud" fill="#fff" opacity={dusk ? 0.15 : 0.7}>
        <path d="M120 170 Q140 120 210 130 Q250 80 330 110 Q400 100 410 160 Q460 170 440 200 H130 Z" />
        <path d="M980 120 Q1000 80 1060 88 Q1100 50 1170 72 Q1230 66 1236 110 Q1280 118 1264 146 H990 Z" />
      </g>
      <path d="M0 640 Q260 520 560 580 T1100 560 T1600 600 V900 H0 Z" fill={dusk ? "#5D6E66" : CP.hill} />
      {/* the big wheel */}
      <g transform="translate(1290 430)">
        <g className="cp-wheel">
          <circle r="150" fill="none" stroke={CP.steelDark} strokeWidth="8" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return (
              <g key={i}>
                <path d={`M0 0 L${150 * Math.cos(a)} ${150 * Math.sin(a)}`} stroke={CP.steel} strokeWidth="4" />
                <circle cx={150 * Math.cos(a)} cy={150 * Math.sin(a)} r="13" fill={i % 2 ? CP.coral : CP.gpe} stroke={INK} strokeWidth="3" />
              </g>
            );
          })}
        </g>
        <path d="M0 0 L-80 210 M0 0 L80 210" stroke={CP.steelDark} strokeWidth="12" strokeLinecap="round" />
        <circle r="16" fill={CP.navy} stroke={INK} strokeWidth="4" />
      </g>
      {/* the coaster: supports, track, lights */}
      <g>
        {[140, 220, 300, 380, 460, 560, 660, 760, 860].map((x) => (
          <path key={x} d={`M${x} ${trackY(x)} V700`} stroke={CP.steel} strokeWidth="7" />
        ))}
        <path d={TRACK} fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
        <path d={TRACK} fill="none" stroke={CP.coral} strokeWidth="9" strokeLinecap="round" />
        <path d={TRACK} fill="none" stroke={lights} strokeWidth="3" strokeDasharray="3 26" strokeLinecap="round" opacity={dusk ? 1 : 0.8} />
        <g transform="translate(258 228) rotate(-48) scale(1.2)"><CoasterCar /></g>
      </g>
      {/* stalls */}
      <g transform="translate(980 600)">
        <rect width="160" height="110" fill={CP.paper} {...S} />
        <path d="M-10 0 L20 -46 H140 L170 0 Z" fill={CP.coral} {...S} />
        <path d="M30 -46 L20 0 M60 -46 L60 0 M100 -46 L100 0 M130 -46 L140 0" stroke="#fff" strokeWidth="8" />
        <circle cx="80" cy="60" r="26" fill="#F7B6C8" stroke={INK} strokeWidth="4" />
        <path d="M80 86 V108" stroke={INK} strokeWidth="5" />
      </g>
      <rect x="0" y="700" width="1600" height="200" fill={dusk ? "#6B6152" : CP.ground} />
      <path d="M0 700 H1600" stroke={INK} strokeWidth="5" opacity="0.5" />
    </svg>
  );
}
const TRACK = "M80 700 L280 200 Q330 140 380 260 Q440 420 520 440 Q600 450 640 360 Q680 290 740 360 Q800 440 900 470 Q1000 500 1040 600 L1080 700";
/** Approximate track height for a support at x (background only). */
function trackY(x: number): number {
  if (x <= 280) return 700 - ((x - 80) / 200) * 500;
  if (x <= 380) return 230;
  if (x <= 520) return 380;
  if (x <= 640) return 400;
  if (x <= 740) return 340;
  return 460;
}

/** Ride Inspector badge (the world's achievement). */
export function InspectorSticker() {
  return (
    <svg viewBox="0 0 200 200" className="cp-sticker" role="img" aria-label="Ride Inspector badge">
      <circle cx="100" cy="100" r="92" fill={CP.navy} stroke={INK} strokeWidth="8" />
      <circle cx="100" cy="100" r="72" fill={CP.paper} stroke={CP.gold} strokeWidth="6" />
      <path d="M44 132 L78 70 Q92 50 104 80 Q116 110 130 96 Q142 84 156 118" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d="M44 132 L78 70 Q92 50 104 80 Q116 110 130 96 Q142 84 156 118" fill="none" stroke={CP.coral} strokeWidth="6" strokeLinecap="round" />
      <path d="M78 140 l14 14 l30 -32" fill="none" stroke="#2E8B57" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Prompt icons by object kind (inner game). */
export function CpObject({ kind }: { kind: string }) {
  const body = (() => {
    switch (kind) {
      case "dial":
        return (
          <g>
            <circle cx="50" cy="56" r="34" fill={CP.paper} {...S} />
            <path d="M24 70 A30 30 0 0 1 76 70" fill="none" stroke={CP.ke} strokeWidth="6" />
            <path d="M50 56 L70 36" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <circle cx="50" cy="56" r="5" fill={INK} />
          </g>
        );
      case "bumper":
        return <g transform="translate(15 32)"><BumperCar colour={CP.red} /></g>;
      case "brake":
        return (
          <g>
            <rect x="14" y="58" width="72" height="12" fill={CP.steelDark} stroke={INK} strokeWidth="3" />
            {[22, 36, 50, 64, 78].map((x) => <rect key={x} x={x - 3} y="40" width="6" height="18" fill={CP.thermal} stroke={INK} strokeWidth="2" />)}
            <path d="M30 32 q6 -8 0 -16 M50 32 q6 -8 0 -16 M70 32 q6 -8 0 -16" stroke={CP.thermal} strokeWidth="3" fill="none" />
          </g>
        );
      case "floss":
        return (
          <g>
            <circle cx="50" cy="36" r="24" fill="#F7B6C8" {...S} />
            <path d="M50 60 V92" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          </g>
        );
      case "signoff":
        return (
          <g>
            <rect x="20" y="12" width="60" height="78" rx="6" fill={CP.paper} {...S} />
            <path d="M32 34 H68 M32 48 H68" stroke={CP.steel} strokeWidth="4" />
            <path d="M34 68 l10 10 l20 -22" fill="none" stroke="#2E8B57" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      default:
        return (
          <g>
            <path d="M8 86 L36 30 Q46 16 56 40 Q66 64 92 60" fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />
            <path d="M8 86 L36 30 Q46 16 56 40 Q66 64 92 60" fill="none" stroke={CP.coral} strokeWidth="5" strokeLinecap="round" />
          </g>
        );
    }
  })();
  return <svg viewBox="0 0 100 100" className="cp-icon" aria-hidden="true">{body}</svg>;
}

/** An "after" energy bar chart (option art): GPE, KE and thermal bars to the same scale, max 240 kJ. */
export function BarsArt({ code, max = 240 }: { code: string; max?: number }) {
  const b = parseBars(code) ?? [0, 0, 0];
  const cols = [CP.gpe, CP.ke, CP.thermal];
  const labels = ["GPE", "KE", "Heat"];
  return (
    <svg viewBox="0 0 124 84" className="cp-bars" aria-hidden="true">
      <path d="M6 64 H118" stroke={INK} strokeWidth="2.5" />
      {b.map((v, i) => {
        const h = (v / max) * 54;
        return (
          <g key={i}>
            {v > 0 && <rect x={12 + i * 38} y={64 - h} width="26" height={h} fill={cols[i]} stroke={INK} strokeWidth="2" />}
            <text x={25 + i * 38} y="80" textAnchor="middle" className="cp-bars-label">{labels[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Particle pictures (option art): a 100 × 80 box of particles; sugar particles are coral, the rest steel blue. */
export function ParticleArt({ pic }: { pic: ParticlePic }) {
  const dots: { x: number; y: number; r?: number; sugar?: boolean; jig?: boolean }[] = [];
  const grid = (cols: number, rows: number, x0: number, y0: number, d: number, extra?: Partial<(typeof dots)[number]>) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dots.push({ x: x0 + c * d, y: y0 + r * d, ...extra });
  };
  const jumble: readonly [number, number][] = [[14, 66], [27, 64], [40, 67], [53, 64], [66, 66], [79, 64], [20, 54], [34, 52], [47, 55], [60, 52], [73, 55], [86, 53], [16, 42], [29, 41], [43, 43], [57, 40], [71, 43], [84, 41]];
  const spread: readonly [number, number][] = [[16, 18], [58, 14], [84, 30], [30, 46], [70, 54], [14, 66], [48, 70], [88, 66]];
  switch (pic) {
    case "solid": grid(6, 4, 18, 22, 13); break;
    case "vibrate": grid(5, 4, 16, 20, 16, { jig: true }); break;
    case "liquid": jumble.forEach(([x, y]) => dots.push({ x, y })); break;
    case "gasp": spread.forEach(([x, y]) => dots.push({ x, y })); break;
    case "bigger": grid(4, 3, 20, 26, 20, { r: 9.5 }); break;
    case "mixed":
      jumble.forEach(([x, y]) => dots.push({ x, y }));
      [[22, 30], [50, 24], [78, 32], [36, 60], [64, 47]].forEach(([x, y]) => dots.push({ x: x!, y: y!, r: 4.5, sugar: true }));
      break;
    case "vanished": jumble.forEach(([x, y]) => dots.push({ x, y })); break;
    case "lump":
      jumble.slice(6).forEach(([x, y]) => dots.push({ x, y: y - 22 }));
      grid(5, 2, 34, 62, 8, { r: 4, sugar: true });
      break;
  }
  return (
    <svg viewBox="0 0 100 80" className="cp-particles" aria-hidden="true">
      <rect x="3" y="3" width="94" height="74" rx="8" fill="#fff" stroke={INK} strokeWidth="2.5" />
      {dots.map((d, i) => (
        <g key={i}>
          {d.jig && <path d={`M${d.x - 8} ${d.y} h3 M${d.x + 5} ${d.y} h3`} stroke={CP.steelDark} strokeWidth="1.6" />}
          <circle cx={d.x} cy={d.y} r={d.r ?? 5.5} fill={d.sugar ? CP.coral : "#7DA7D9"} stroke={INK} strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  );
}

export const NoBasket = () => <span className="cp-nobasket" aria-hidden="true" />;
