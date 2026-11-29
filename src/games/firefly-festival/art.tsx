import { useId } from "react";
import { INK } from "../../characters/palette";
import type { Beat, Fly, FruitId, Hat } from "./logic";

/**
 * Toggle's Firefly Festival — original SVG art. A night garden festival: paper lanterns on strings, a moon, Rumble's
 * fruit stall, the visitor gate. Fireflies are drawn as BEETLES (dark wing covers, an orange shield behind the head,
 * a glowing tail lantern), because that is what fireflies are (story line ff.story.3).
 */
export const FF = {
  night: "#1b1f4b",
  deep: "#12153a",
  sky: "#2a2f6e",
  paper: "#fffdf8",
  yellow: "#ffd43b",
  green: "#8be07a",
  blue: "#7cc8ff",
  dark: "#3a3f78",
  wood: "#c98b4f",
  woodDark: "#8a5a2b",
  lime: "#a8d83f",
  coral: "#ff8a7a",
} as const;
export const FLY_GLOW: Record<Fly, string> = { a: FF.yellow, b: FF.green, c: FF.blue };
export const BEAT_FILL: Record<Beat, string> = { Y: FF.yellow, G: FF.green, D: FF.dark };

// ---------------------------------------------------------------- background

export function FestivalBackground() {
  return (
    <svg className="scene-bg bg ff-bg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ff-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141842" />
          <stop offset="0.6" stopColor="#2a2f6e" />
          <stop offset="1" stopColor="#3d3a7a" />
        </linearGradient>
        <radialGradient id="ff-moon-glow">
          <stop offset="0" stopColor="#fff6c8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff6c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="800" fill="url(#ff-sky)" />
      {[[90, 80], [230, 150], [380, 60], [520, 120], [700, 70], [860, 140], [1010, 60], [1130, 130], [150, 260], [640, 230], [960, 250]].map(([x, y], i) => (
        <circle key={i} className="ff-star" cx={x} cy={y} r={i % 3 === 0 ? 3 : 2} fill="#fff" opacity={0.8} style={{ animationDelay: `${(i % 5) * 0.7}s` }} />
      ))}
      <circle cx="980" cy="170" r="140" fill="url(#ff-moon-glow)" />
      <circle cx="980" cy="170" r="58" fill="#fff4c2" />
      <circle cx="1002" cy="150" r="58" fill="#2a2f6e" opacity="0.18" />
      {/* lantern strings */}
      <path d="M-20 300 Q300 380 620 300 T1220 300" fill="none" stroke="#151838" strokeWidth="4" />
      {[60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140].map((x, i) => {
        // on the string: two quadratic arcs (sagging, then rising), y = 300 ± 160·t·(1 − t)
        const t = x < 620 ? (x + 20) / 640 : (x - 620) / 600;
        const y = 300 + (x < 620 ? 160 : -160) * t * (1 - t);
        const c = [FF.yellow, FF.coral, FF.green, "#ffb86b"][i % 4];
        return (
          <g key={x} transform={`translate(${x} ${y})`}>
            <line y1="-10" y2="6" stroke="#151838" strokeWidth="3" />
            <rect className="ff-bulb" x="-16" y="6" width="32" height="40" rx="12" fill={c} stroke={INK} strokeWidth="4" style={{ animationDelay: `${(i % 4) * 0.6}s` }} />
          </g>
        );
      })}
      {/* garden hills, stall and gate silhouettes */}
      <path d="M0 620 Q200 560 420 610 T860 600 T1200 590 V800 H0 Z" fill="#1d4a3c" />
      <path d="M0 690 Q300 640 640 690 T1200 680 V800 H0 Z" fill="#163a30" />
      <g transform="translate(150 520)" fill="#14322a">
        <rect x="0" y="40" width="170" height="80" />
        <path d="M-12 44 L85 -6 L182 44 Z" />
      </g>
      <g transform="translate(860 530)" fill="#14322a">
        <rect x="0" y="0" width="22" height="110" />
        <rect x="120" y="0" width="22" height="110" />
        <path d="M-6 6 Q71 -60 148 6 L148 22 Q71 -40 -6 22 Z" />
      </g>
      {[[300, 700], [520, 650], [760, 720], [1080, 660], [120, 740]].map(([x, y], i) => (
        <circle key={i} className="ff-bg-fly" cx={x} cy={y} r="5" fill={FF.yellow} style={{ animationDelay: `${i * 0.9}s` }} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------- firefly (a beetle with a tail lantern)

export function Firefly({ glow, lit, size = "100%", label }: { glow: string; lit: boolean; size?: number | string; label?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 80 96" width={size} height={size} className={`ff-fly ${lit ? "is-lit" : ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <radialGradient id={`g${id}`}>
          <stop offset="0" stopColor={glow} stopOpacity="0.95" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="ff-fly-halo" cx="40" cy="72" r="30" fill={`url(#g${id})`} opacity={lit ? 1 : 0} />
      {/* antennae (with little tips) and stubby legs */}
      <g stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M35 12 Q29 4 22 4" />
        <path d="M45 12 Q51 4 58 4" />
        <path d="M24 42 L14 38 M23 52 L12 54 M25 61 L16 67 M56 42 L66 38 M57 52 L68 54 M55 61 L64 67" />
      </g>
      <circle cx="22" cy="4" r="3" fill={INK} />
      <circle cx="58" cy="4" r="3" fill={INK} />
      {/* tail lantern (the light organ at the tip of the abdomen) */}
      <ellipse className="ff-fly-lamp" cx="40" cy="73" rx="16" ry="15" fill={lit ? glow : "#d9d3b0"} stroke={INK} strokeWidth="4" />
      {lit && <ellipse cx="34" cy="69" rx="5" ry="3.5" fill="#fff" opacity="0.7" />}
      {/* wing covers (elytra) with pale edges */}
      <path d="M40 30 C25 31 20 46 24 62 C28 67 36 67 40 63 Z" fill="#4a3a33" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 30 C55 31 60 46 56 62 C52 67 44 67 40 63 Z" fill="#4a3a33" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M27 37 C25 46 26 55 29 60 M53 37 C55 46 54 55 51 60" stroke="#f2c14e" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* the shield behind the head (pronotum): orange with a dark spot */}
      <path d="M24 32 Q40 14 56 32 Q40 38 24 32 Z" fill="#f29a4a" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="40" cy="28" rx="4.5" ry="3" fill="#7a3b1c" />
      {/* head with big friendly eyes */}
      <circle cx="40" cy="17" r="10" fill="#33282a" stroke={INK} strokeWidth="3.5" />
      <circle cx="35.5" cy="16" r="4" fill="#fff" />
      <circle cx="44.5" cy="16" r="4" fill="#fff" />
      <circle cx="36.3" cy="16.8" r="2" fill={INK} />
      <circle cx="45.3" cy="16.8" r="2" fill={INK} />
      <circle cx="35" cy="15" r="0.9" fill="#fff" />
      <circle cx="44" cy="15" r="0.9" fill="#fff" />
    </svg>
  );
}

/**
 * One beat of a pattern strip. Never colour alone (WCAG 1.4.1): yellow is a STAR, green a DIAMOND, dark a RING; an empty
 * beat is a dashed ring.
 */
export function BeatDot({ b, size = 22 }: { b: Beat | null; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="ff-beat">
      {b === null ? (
        <circle cx="12" cy="12" r="8" fill="none" stroke="#9aa0d0" strokeWidth="2.5" strokeDasharray="3 3" />
      ) : b === "D" ? (
        <circle cx="12" cy="12" r="8" fill={FF.dark} stroke="#c9ccef" strokeWidth="2.5" />
      ) : b === "Y" ? (
        <>
          <circle cx="12" cy="12" r="11.5" fill={BEAT_FILL.Y} opacity="0.3" />
          <path d="M12 1.8 L14.9 8.6 L22.2 9.2 L16.6 14 L18.3 21.2 L12 17.4 L5.7 21.2 L7.4 14 L1.8 9.2 L9.1 8.6 Z" fill={BEAT_FILL.Y} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="11.5" fill={BEAT_FILL.G} opacity="0.3" />
          <path d="M12 2 L21.5 12 L12 22 L2.5 12 Z" fill={BEAT_FILL.G} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- event hats

export function HatIcon({ hat, size = 28 }: { hat: Hat | null; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="ff-hat-icon">
      {hat === "start" && (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <line x1="8" y1="5" x2="8" y2="28" strokeLinecap="round" />
          <path d="M8 6 Q15 3 19 7 T27 7 V17 Q22 20 18 16 T8 17 Z" fill="#6bcb77" />
        </g>
      )}
      {hat === "drum" && (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
          <path d="M5 12 V22 Q16 29 27 22 V12" fill="#ff6b6b" />
          <ellipse cx="16" cy="12" rx="11" ry="5" fill="#fff4dc" />
          <path d="M20 3 L13 11 M27 5 L19 11" strokeLinecap="round" />
        </g>
      )}
      {hat === "moon" && <path d="M21 4 A12 12 0 1 0 28 22 A9.5 9.5 0 1 1 21 4 Z" fill="#fff4c2" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      {hat === "tap" && (
        <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M12 16 V6 a2.5 2.5 0 0 1 5 0 V14 l6 1.5 a3 3 0 0 1 2.3 3.4 L24 26 H13 L7 19 a2.3 2.3 0 0 1 3.4 -3 Z" fill="#ffd8b1" />
          <path d="M5 6 L8 8 M3 12 H7 M9 2 L10 5" stroke="#ffb03b" />
        </g>
      )}
      {hat === null && <circle cx="16" cy="16" r="9" fill="none" stroke="#9aa0d0" strokeWidth="2.5" strokeDasharray="3 3" />}
    </svg>
  );
}

// ---------------------------------------------------------------- fruit

export function FruitArt({ fruit, size = "100%" }: { fruit: FruitId; size?: number | string }) {
  const s = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden="true" className="ff-fruit">
      {fruit === "cherry" && (
        <g {...s}>
          <path d="M30 8 Q24 24 18 34 M30 8 Q36 24 42 36" fill="none" stroke="#4d7a2a" />
          <path d="M30 8 Q38 4 44 9 Q36 12 30 8 Z" fill="#6bcb77" />
          <circle cx="18" cy="40" r="10" fill="#d7263d" />
          <circle cx="42" cy="42" r="10" fill="#d7263d" />
          <circle cx="15" cy="37" r="2.5" fill="#fff" stroke="none" />
        </g>
      )}
      {fruit === "strawberry" && (
        <g {...s}>
          <path d="M30 54 C14 44 10 28 16 20 Q30 14 44 20 C50 28 46 44 30 54 Z" fill="#e63946" />
          <path d="M18 18 L24 12 L30 17 L36 12 L42 18 Q30 24 18 18 Z" fill="#6bcb77" />
          {[[24, 28], [34, 28], [29, 36], [22, 38], [37, 39], [30, 45]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#ffe08a" stroke="none" />)}
        </g>
      )}
      {fruit === "apple" && (
        <g {...s}>
          <path d="M30 18 C18 10 6 20 9 36 C12 50 22 56 30 52 C38 56 48 50 51 36 C54 20 42 10 30 18 Z" fill="#e63946" />
          <path d="M30 18 Q30 10 33 5" fill="none" />
          <path d="M33 10 Q42 4 46 10 Q38 14 33 10 Z" fill="#6bcb77" />
          <circle cx="19" cy="28" r="3" fill="#fff" opacity="0.7" stroke="none" />
        </g>
      )}
      {fruit === "apricot" && (
        <g {...s}>
          <circle cx="30" cy="34" r="16" fill="#ffa94d" />
          <path d="M30 18 Q26 34 30 50" fill="none" strokeWidth="2" />
          <path d="M30 18 Q34 10 40 10 Q38 18 30 18 Z" fill="#6bcb77" />
        </g>
      )}
      {fruit === "orange" && (
        <g {...s}>
          <circle cx="30" cy="33" r="21" fill="#ff922b" />
          {[[22, 26], [36, 24], [28, 38], [40, 38], [20, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.3" fill="#c25e00" stroke="none" />)}
          <path d="M30 12 Q36 4 44 6 Q40 14 30 12 Z" fill="#6bcb77" />
        </g>
      )}
      {fruit === "mango" && (
        <g {...s}>
          <path d="M14 30 C12 14 34 6 46 18 C56 30 48 52 32 54 C20 55 15 44 14 30 Z" fill="#ffb627" />
          <path d="M38 14 C40 22 48 26 52 28" fill="none" stroke="#e8590c" strokeWidth="2" />
          <path d="M40 12 Q46 4 52 6 Q48 14 40 12 Z" fill="#6bcb77" />
        </g>
      )}
      {fruit === "lime" && (
        <g {...s}>
          <ellipse cx="30" cy="34" rx="18" ry="14" fill="#74c69d" />
          <path d="M12 34 L8 33 M48 34 L52 35" />
          <circle cx="23" cy="30" r="2.5" fill="#fff" opacity="0.7" stroke="none" />
        </g>
      )}
      {fruit === "pear" && (
        <g {...s}>
          <path d="M30 10 C24 10 23 20 22 26 C12 32 12 50 30 54 C48 50 48 32 38 26 C37 20 36 10 30 10 Z" fill="#b5e48c" />
          <path d="M30 10 Q31 5 34 3" fill="none" />
        </g>
      )}
      {fruit === "lemon" && (
        <g {...s}>
          <path d="M8 32 Q10 26 14 24 C20 14 40 14 46 24 Q50 26 52 32 Q50 38 46 40 C40 50 20 50 14 40 Q10 38 8 32 Z" fill="#ffe066" />
          <circle cx="22" cy="28" r="2.5" fill="#fff" opacity="0.8" stroke="none" />
        </g>
      )}
      {fruit === "banana" && (
        <g {...s}>
          <path d="M8 22 C12 44 34 54 52 40 C54 38 54 35 51 36 C36 44 20 38 14 20 Z" fill="#ffd43b" />
          <path d="M8 22 L6 16 L12 18 Z" fill="#8a5a2b" />
        </g>
      )}
    </svg>
  );
}

/** A fruit crate (left, middle or right): wooden slats; the word sits under it in HTML. */
export function CrateArt({ size = "100%" }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 80 50" width={size} height={size} aria-hidden="true" className="ff-crate-art">
      <rect x="4" y="8" width="72" height="38" rx="5" fill={FF.wood} stroke={INK} strokeWidth="4" />
      <path d="M6 22 H74 M6 34 H74" stroke={FF.woodDark} strokeWidth="3" />
      <path d="M22 8 V46 M58 8 V46" stroke={FF.woodDark} strokeWidth="3" />
    </svg>
  );
}

// ---------------------------------------------------------------- lanterns and the gate

export function LanternCell({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={`ff-cell-art ${lit ? "is-lit" : ""}`} aria-hidden="true">
      <rect x="3" y="3" width="34" height="34" rx="9" fill={lit ? FF.yellow : "#2c3170"} stroke={lit ? INK : "#9aa0d0"} strokeWidth="3.5" />
      {lit && <rect x="9" y="8" width="8" height="5" rx="2.5" fill="#fff" opacity="0.75" />}
      <path d="M3 14 H37 M3 26 H37" stroke={lit ? "#e0a800" : "#3d4390"} strokeWidth="2" />
    </svg>
  );
}

export function Visitor({ i }: { i: number }) {
  const c = ["#ff8fb1", "#4d96ff", "#6bcb77", "#ffb03b", "#8e6cef"][i % 5];
  return (
    <svg viewBox="0 0 24 34" className="ff-visitor" aria-hidden="true">
      <circle cx="12" cy="8" r="6" fill="#ffd8b1" stroke={INK} strokeWidth="2.5" />
      <path d="M3 32 Q3 16 12 16 Q21 16 21 32 Z" fill={c} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

export function GateArt({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 120 90" className="ff-gate-art" aria-hidden="true">
      <path d="M10 88 V30 Q60 -10 110 30 V88" fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <path d="M10 30 Q60 -10 110 30" fill="none" stroke={FF.lime} strokeWidth="3" />
      {[24, 42, 60, 78, 96].map((x, i) => <circle key={x} cx={x} cy={i === 2 ? 12 : i % 2 ? 16 : 26} r="4" fill={[FF.yellow, FF.coral, FF.green][i % 3]} stroke={INK} strokeWidth="2" />)}
      <g className={`ff-gate-bar ${open ? "is-open" : ""}`} style={{ transformOrigin: "28px 62px" }}>
        <rect x="28" y="58" width="64" height="8" rx="4" fill={FF.coral} stroke={INK} strokeWidth="3" />
      </g>
      <rect x="20" y="54" width="14" height="34" rx="3" fill="#6f7bd6" stroke={INK} strokeWidth="3" />
    </svg>
  );
}

// ---------------------------------------------------------------- sticker and prompt icons

export function FestivalCoderSticker() {
  return (
    <svg viewBox="0 0 220 220" aria-label="Festival Coder sticker" role="img" className="ff-sticker">
      <circle cx="110" cy="110" r="100" fill={FF.night} stroke={INK} strokeWidth="8" />
      <circle cx="110" cy="110" r="84" fill="none" stroke={FF.lime} strokeWidth="6" strokeDasharray="10 9" />
      <text x="56" y="138" fontSize="86" fontWeight="900" fill={FF.lime} stroke={INK} strokeWidth="4" paintOrder="stroke" fontFamily="var(--font-display, sans-serif)">{"{"}</text>
      <text x="138" y="138" fontSize="86" fontWeight="900" fill={FF.lime} stroke={INK} strokeWidth="4" paintOrder="stroke" fontFamily="var(--font-display, sans-serif)">{"}"}</text>
      <g transform="translate(78 58) scale(0.8)"><Firefly glow={FF.yellow} lit size={80} /></g>
      {[[52, 60], [170, 64], [60, 170], [162, 168]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill={FF.yellow} />)}
    </svg>
  );
}

export function FfIcon({ kind }: { kind: string }) {
  const k = kind.replace(/^ff-/, "");
  if (k === "dance" || k === "show") return <Firefly glow={FF.yellow} lit size="100%" />;
  if (k === "events") return <HatIcon hat="drum" size={40} />;
  if (k === "sorter") return <FruitArt fruit="apple" />;
  if (k === "lanterns") return <LanternCell lit />;
  if (k === "counter") return <GateArt open={false} />;
  if (k === "patrol")
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="17" cy="17" r="11" fill="#d8f3ff" stroke={INK} strokeWidth="4" />
        <path d="M25 25 L36 36" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      </svg>
    );
  return <Firefly glow={FF.yellow} lit={false} size="100%" />;
}
export const NoBasket = () => <span className="ff-nobasket" aria-hidden="true" />;
