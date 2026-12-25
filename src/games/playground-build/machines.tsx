import { INK } from "../../characters/palette";
import { Crate, Friend, PG, Bucket, type Who } from "./art";
import { DECK_H, handsFor } from "./model";

/**
 * The seesaw and the Machine Yard (original SVG). The seesaw has Rumble's tape on the plank: seat marks 1, 2 and 3 on
 * each side of the middle, so distances can be counted. Tests run on the board: the plank tips, the push meter fills,
 * the bucket rises or stays down. Every loop or transform has a reduced-motion path in the CSS (tilts jump to the end).
 */

// ---------------------------------------------------------------- seesaw (viewBox 320 × 170)

export interface OnPlank { who: Who | "crate"; seat: number; side: "left" | "right"; bricks?: number; color?: string; ghost?: boolean; w?: number }
const MID = 160, PIV_Y = 140, PLANK_Y = 110, GAP = 42;
const seatX = (side: "left" | "right", seat: number) => MID + (side === "left" ? -1 : 1) * GAP * seat;

/** A seesaw, level or tipped (`tilt`: which side is down). `lit` lights seat marks (Rumble measuring). */
export function SeesawArt({ loads, tilt, lit = [], small = false, still = false }: { loads: readonly OnPlank[]; tilt: "left" | "right" | "level"; lit?: readonly { side: "left" | "right"; seat: number }[]; small?: boolean; still?: boolean }) {
  const angle = tilt === "left" ? -9 : tilt === "right" ? 9 : 0;
  return (
    <svg viewBox="0 0 320 170" className="pg-art pg-seesaw" aria-hidden="true">
      <rect width="320" height="170" fill={PG.sky} />
      <rect y={PIV_Y + 6} width="320" height="24" fill={PG.grass} />
      <path d={`M${MID - 18} ${PIV_Y + 8} L${MID} ${PLANK_Y + 6} L${MID + 18} ${PIV_Y + 8} Z`} fill={PG.steel} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <g className={`pg-tilt ${still ? "still" : ""}`} style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${MID}px ${PLANK_Y + 6}px` }}>
        <rect x="14" y={PLANK_Y - 2} width="292" height="18" rx="6" fill={PG.wood} stroke={INK} strokeWidth="3" />
        {/* Rumble's tape: seat marks 1–3 each side */}
        {(["left", "right"] as const).flatMap((side) => [1, 2, 3].map((s) => {
          const on = lit.some((l) => l.side === side && l.seat === s);
          return (
            <g key={`${side}${s}`}>
              <rect x={seatX(side, s) - 11} y={PLANK_Y - 1} width="22" height="16" rx="3" fill={on ? "#FFF3A6" : PG.hat} stroke={INK} strokeWidth={on ? 2.5 : 1.5} />
              {on && <circle cx={seatX(side, s)} cy={PLANK_Y + 6} r="15" fill="none" stroke="#B07F00" strokeWidth="3" strokeDasharray="4 3" />}
              {!small && <text x={seatX(side, s)} y={PLANK_Y + 12} textAnchor="middle" className="pg-tape-n">{s}</text>}
            </g>
          );
        }))}
        <circle cx={MID} cy={PLANK_Y + 6} r="4" fill={INK} />
        {loads.map((l, i) => (
          <g key={i} opacity={l.ghost ? 0.45 : 1}>
            {l.who === "crate" ? <Crate x={seatX(l.side, l.seat)} y={PLANK_Y} bricks={l.bricks ?? 1} color={l.color} w={l.w ?? (l.bricks && l.bricks >= 3 ? 36 : 30)} /> : <Friend who={l.who} x={seatX(l.side, l.seat)} y={PLANK_Y + 4} s={small ? 50 : 46} />}
          </g>
        ))}
      </g>
    </svg>
  );
}

/** The down options: a small seesaw tipped left, level, or tipped right, with an arrow. */
export function TiltIcon({ dir }: { dir: "left" | "right" | "level" }) {
  const a = dir === "left" ? -14 : dir === "right" ? 14 : 0;
  return (
    <svg viewBox="0 0 80 56" className="pg-art" aria-hidden="true">
      <path d="M32 50 L40 34 L48 50 Z" fill={PG.steel} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <g transform={`rotate(${a} 40 32)`}><rect x="6" y="28" width="68" height="7" rx="3" fill={PG.wood} stroke={INK} strokeWidth="2.5" /></g>
      {dir === "level" ? <path d="M26 12 H54 M26 20 H54" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        : <path d={dir === "left" ? "M14 6 V22 M8 16 L14 22 L20 16" : "M66 6 V22 M60 16 L66 22 L72 16"} stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** The pivot game: a plank 6 long, the crate at one end, the rider at the other, the log at spot 1–3 (or not yet placed). */
const PU = 42;
export function LeverArt({ crateSide, rider, log, lifts, lit = [], still = false, small = false }: { crateSide: "left" | "right"; rider: Who; log: number | null; lifts: boolean; lit?: readonly number[]; still?: boolean; small?: boolean }) {
  const dir = crateSide === "left" ? 1 : -1;
  const x0 = crateSide === "left" ? 34 : 286; // the crate end
  const spotX = (x: number) => x0 + dir * PU * x;
  const y = 120;
  // tested: the plank rests on the log; it lifts the crate (crate end up) or stays with the crate end down
  const angle = log === null ? 0 : (lifts ? 1 : -1) * dir * 9;
  const pivotX = log === null ? 0 : spotX(log);
  return (
    <svg viewBox="0 0 320 170" className="pg-art pg-lever" aria-hidden="true">
      <rect width="320" height="170" fill={PG.sky} />
      <rect y="146" width="320" height="24" fill={PG.grass} />
      {[1, 2, 3].map((x) => {
        const on = lit.includes(x);
        return (
          <g key={x}>
            <ellipse cx={spotX(x)} cy="150" rx="15" ry="5" fill={on ? "#FFF3A6" : "none"} stroke={on ? "#B07F00" : INK} strokeWidth="2" strokeDasharray="4 3" />
            {!small && <text x={spotX(x) + 22} y="162" textAnchor="middle" className="pg-tape-n">{x}</text>}
          </g>
        );
      })}
      {log !== null && <g><circle cx={pivotX} cy="136" r="11" fill={PG.woodDark} stroke={INK} strokeWidth="3" /><circle cx={pivotX} cy="136" r="4" fill={PG.plank} stroke={INK} strokeWidth="1.5" /></g>}
      <g className={`pg-tilt ${still ? "still" : ""}`} style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${log === null ? 160 : pivotX}px ${log === null ? 140 : 124}px` }}>
        <rect x={Math.min(x0, x0 + dir * PU * 6)} y={log === null ? 136 : y} width={PU * 6} height="10" rx="4" fill={PG.wood} stroke={INK} strokeWidth="3" />
        <Crate x={x0 + dir * 22} y={log === null ? 136 : y} bricks={3} w={52} />
        <Friend who={rider} x={x0 + dir * (PU * 6 - 18)} y={(log === null ? 136 : y) + 2} s={44} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- ramps (a card each: viewBox 160 × 112)

const RU = 22;
/** A ramp of length L up to the deck (2 high); tested, the push meter shows hands (12 × 2 ÷ L, one hand per 2). */
export function RampArt({ len, cargo, tested }: { len: number; cargo: string; tested: boolean }) {
  const h = DECK_H * RU;
  const run = Math.sqrt(len * len - DECK_H * DECK_H) * RU;
  const top = 92 - h;
  const x1 = 124, x0 = x1 - run;
  const ang = (-Math.atan2(h, run) * 180) / Math.PI;
  return (
    <svg viewBox="0 0 160 112" className="pg-art" aria-hidden="true">
      <rect width="160" height="112" fill={PG.sky} />
      <rect y="92" width="160" height="20" fill={PG.grass} />
      <rect x={x1} y={top} width="32" height={92 - top} fill={PG.woodDark} stroke={INK} strokeWidth="2.5" />
      <rect x={x1 - 2} y={top - 6} width="36" height="8" rx="2" fill={PG.wood} stroke={INK} strokeWidth="2.5" />
      <path d={`M${x0} 92 L${x1} ${top} L${x1} 92 Z`} fill={PG.plank} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <g transform={`translate(${x0 + run * 0.22} ${92 - h * 0.22}) rotate(${ang}) scale(0.5)`}><WagonMini cargo={cargo} /></g>
      {tested && <Meter hands={handsFor(len)} x={4} y={4} />}
    </svg>
  );
}
const WagonMini = ({ cargo }: { cargo: string }) => (
  <g stroke={INK} strokeWidth="4" strokeLinejoin="round">
    {cargo === "sand" && <path d="M4 -14 q18 -14 36 0 Z" fill={PG.sand} />}
    {cargo === "logs" && <rect x="6" y="-22" width="30" height="8" rx="4" fill={PG.woodDark} />}
    {cargo === "toys" && <circle cx="20" cy="-18" r="7" fill={PG.blue} />}
    <rect x="0" y="-16" width="44" height="14" rx="3" fill={PG.red} />
    <circle cx="10" cy="0" r="6" fill="#555" /><circle cx="34" cy="0" r="6" fill="#555" />
  </g>
);
/** The push meter: a hand per unit and the number (labelled "about" on the board). */
export function Meter({ hands, x, y, max = 4 }: { hands: number; x: number; y: number; max?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width={max * 17 + 30} height="24" rx="12" fill="#fff" stroke={INK} strokeWidth="2" />
      {Array.from({ length: max }, (_, i) => <Hand key={i} x={6 + i * 17} y={3} on={i < hands} />)}
      <text x={max * 17 + 17} y="19.5" textAnchor="middle" className="pg-meter-n">{hands}</text>
    </g>
  );
}
const Hand = ({ x, y, on }: { x: number; y: number; on: boolean }) => (
  <path transform={`translate(${x} ${y})`} d="M3 16 V7 q0 -2 2 -2 q2 0 2 2 V4 q0 -2 2 -2 q2 0 2 2 V5 q0 -2 2 -2 q2 0 2 2 V11 q0 5 -5 5 Z" fill={on ? "#FF9F43" : "#EEE8F5"} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
);

// ---------------------------------------------------------------- slides (a card each)

/** A slide at `angle` from a deck 56 high; tested, its finishing place (1st = first to the bottom). */
export function SlideArt({ angle, place }: { angle: number; place: number | null }) {
  const H = 56;
  const run = H / Math.tan((angle * Math.PI) / 180);
  const x0 = 26, top = 92 - H;
  return (
    <svg viewBox="0 0 160 112" className="pg-art" aria-hidden="true">
      <rect width="160" height="112" fill={PG.sky} />
      <rect y="92" width="160" height="20" fill={PG.grass} />
      <rect x="6" y={top} width="20" height={H} fill={PG.woodDark} stroke={INK} strokeWidth="2.5" />
      <rect x="4" y={top - 5} width="26" height="7" rx="2" fill={PG.wood} stroke={INK} strokeWidth="2.5" />
      <path d={`M${x0} ${top} L${x0 + run} 92`} stroke={INK} strokeWidth="12" strokeLinecap="round" />
      <path d={`M${x0} ${top} L${x0 + run} 92`} stroke={PG.red} strokeWidth="7" strokeLinecap="round" />
      {place !== null && (
        <g transform={`translate(${Math.min(132, x0 + run + 4)} 70)`}>
          <circle r="17" fill={place === 1 ? PG.sun : "#fff"} stroke={INK} strokeWidth="2.5" />
          <text y="6" textAnchor="middle" className="pg-place">{place === 1 ? "1st" : place === 2 ? "2nd" : "3rd"}</text>
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- pulley (scene) and its options

/** The treehouse beam, a fixed pulley, the bucket on one rope end and a friend holding the other. `up`: the bucket is lifted. */
export function PulleyArt({ who, load, up }: { who: Who; load: string; up: boolean }) {
  const by = up ? 70 : 140;
  const hand = up ? 132 : 100;
  return (
    <svg viewBox="0 0 240 160" className="pg-art" aria-hidden="true">
      <rect width="240" height="160" fill={PG.sky} />
      <rect y="140" width="240" height="20" fill={PG.grass} />
      <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
        <rect x="196" y="8" width="14" height="132" fill={PG.woodDark} />
        <rect x="40" y="10" width="170" height="12" rx="3" fill={PG.wood} />
        <path d="M120 22 V28" />
        <circle cx="120" cy="40" r="14" fill="#A6B9CF" /><circle cx="120" cy="40" r="4" fill={INK} />
      </g>
      <g className={`pg-lift ${up ? "is-up" : ""}`}>
        <path d={`M106 40 V${by - 34}`} stroke={INK} strokeWidth="2.5" />
        <Bucket x={106} y={by} s={1.2} load={load} />
      </g>
      <path d={`M134 40 V${hand}`} stroke={INK} strokeWidth="2.5" />
      <Friend who={who} x={140} y={140} s={50} />
    </svg>
  );
}
/** Pulley options: pull the rope down, push it up, let go; or the bucket goes up / down / stays. */
export function ActIcon({ act }: { act: string }) {
  const arrow = (d: "up" | "down") => <path d={d === "up" ? "M40 44 V12 M30 22 L40 12 L50 22" : "M40 12 V44 M30 34 L40 44 L50 34"} stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <svg viewBox="0 0 80 56" className="pg-art" aria-hidden="true">
      {(act === "pull" || act === "push" || act === "letgo") && <path d="M20 2 V54" stroke={INK} strokeWidth="3" />}
      {act === "pull" && <><path d="M12 30 q8 -6 16 0 v10 h-16 Z" fill="#FF9F43" stroke={INK} strokeWidth="2.5" />{arrow("down")}</>}
      {act === "push" && <><path d="M12 30 q8 6 16 0 v-10 h-16 Z" fill="#FF9F43" stroke={INK} strokeWidth="2.5" />{arrow("up")}</>}
      {act === "letgo" && <><path d="M44 24 l6 -10 M52 28 l10 -6 M54 36 l12 0" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M36 30 q8 -8 16 0 v12 h-16 Z" fill="#FF9F43" stroke={INK} strokeWidth="2.5" /></>}
      {act === "up" && <><Bucket x={18} y={50} s={0.8} />{arrow("up")}</>}
      {act === "down" && <><Bucket x={18} y={50} s={0.8} />{arrow("down")}</>}
      {act === "stays" && <><Bucket x={18} y={50} s={0.8} /><path d="M32 22 H52 M32 34 H52" stroke={INK} strokeWidth="5" strokeLinecap="round" /></>}
    </svg>
  );
}

/** Two ropes (level 7): a bucket on one rope over a fixed wheel, or on a moving wheel held by two ropes; tested, the pull meter. */
export function RopesArt({ kind, load, tested }: { kind: "one" | "two" | "same"; load: string; tested: boolean }) {
  if (kind === "same") {
    return (
      <svg viewBox="0 0 160 112" className="pg-art" aria-hidden="true">
        <rect width="160" height="112" fill="#F6F2FF" />
        <path d="M46 44 H114 M46 64 H114" stroke={INK} strokeWidth="9" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 112" className="pg-art" aria-hidden="true">
      <rect width="160" height="112" fill={PG.sky} />
      <rect y="96" width="160" height="16" fill={PG.grass} />
      <rect x="10" y="6" width="140" height="8" rx="3" fill={PG.wood} stroke={INK} strokeWidth="2.5" />
      {kind === "one" ? (
        <g stroke={INK} strokeWidth="2.5">
          <circle cx="70" cy="24" r="10" fill="#A6B9CF" />
          <path d="M60 24 V60 M80 24 V80" /><path d="M74 80 q6 -6 12 0 v8 h-12 Z" fill="#FF9F43" strokeWidth="2" />
          <Bucket x={60} y={86} s={1} load={load} />
        </g>
      ) : (
        <g stroke={INK} strokeWidth="2.5">
          {/* the fixed pulley's axle; the moving pulley hangs from exactly two ropes (x = 60 and x = 80) */}
          <path d="M90 14 V24" />
          <circle cx="90" cy="24" r="8" fill="#A6B9CF" />
          <path d="M98 24 V80" /><path d="M92 80 q6 -6 12 0 v8 h-12 Z" fill="#FF9F43" strokeWidth="2" />
          <circle cx="70" cy="58" r="10" fill="#A6B9CF" />
          <path d="M60 58 V14 M80 58 V24" fill="none" />
          <path d="M70 68 V72" />
          <Bucket x={70} y={96} s={1} load={load} />
        </g>
      )}
      {tested && <Meter hands={kind === "one" ? 2 : 1} x={100} y={84} max={2} />}
    </svg>
  );
}

// ---------------------------------------------------------------- wheels (a card each)

/** A heavy thing moved by dragging, on round wheels, on square wheels, on round logs or on square posts; tested, the pull meter. */
export function WheelsArt({ way, thing, tested }: { way: string; thing: number; tested: boolean }) {
  const body = thing === 0 ? PG.sand : thing === 1 ? PG.blue : thing === 2 ? PG.leaf : PG.red;
  const y = way === "drag" ? 92 : 76;
  const hands = way === "round" || way === "logs" ? 1 : 3;
  return (
    <svg viewBox="0 0 160 112" className="pg-art" aria-hidden="true">
      <rect width="160" height="112" fill={PG.sky} />
      <rect y="92" width="160" height="20" fill={PG.grass} />
      <g stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
        <rect x="34" y={y - 34} width="76" height="34" rx="4" fill={thing === 0 ? PG.woodDark : body} />
        {thing === 0 && <rect x="40" y={y - 30} width="64" height="12" fill={PG.sand} />}
        {thing === 2 && <path d={`M46 ${y - 34} q6 -16 14 0 q8 -18 16 0 q8 -14 16 0`} fill={PG.leaf} />}
        {thing === 1 && <path d={`M34 ${y - 20} H110`} />}
        {thing === 3 && [0, 1, 2].map((i) => <rect key={i} x={40 + i * 22} y={y - 26} width="18" height="10" rx="2" fill="#C65B3B" />)}
        <path d={`M110 ${y - 20} L140 ${y - 26}`} strokeWidth="3" />
        {way === "drag" && <path d="M38 98 l-10 4 M58 98 l-10 4 M78 98 l-10 4" strokeWidth="2.5" stroke="#8A6A48" />}
        {way === "round" && <><circle cx="50" cy="83" r="9" fill="#555" /><circle cx="94" cy="83" r="9" fill="#555" /></>}
        {way === "square" && <><rect x="41" y="76" width="16" height="16" fill="#555" /><rect x="86" y="76" width="16" height="16" fill="#555" /></>}
        {way === "logs" && [44, 72, 100].map((x) => <circle key={x} cx={x} cy="84" r="8" fill={PG.woodDark} />)}
        {way === "posts" && [38, 66, 94].map((x) => <rect key={x} x={x} y="76" width="16" height="16" fill={PG.woodDark} />)}
      </g>
      {tested && <Meter hands={hands} x={4} y={4} max={3} />}
    </svg>
  );
}
