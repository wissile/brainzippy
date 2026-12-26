import { CREW, INK } from "../../characters/palette";
import { Face } from "../feelings-garden/critters";
import type { Feel, FriendId, PropId, Snack } from "./bank";

/**
 * Original SVG art for Snug's Sandcastle Day (Critter Crew only; nothing copied from any reference product). Feelings are
 * carried by faces and body shapes (a smile, a tear, a frown and fists, wide eyes), never by colour: a friend's colour
 * never changes. Every picture is decorative (aria-hidden); the boards carry the words and the sr-only scene text.
 */
const SAND = "#F7D9A0";
const SAND_DK = "#E3B66C";
const SEA = "#7CC8F0";
const PEACH = "#FFBE98";
const S = 3; // stroke
const W = "#fff";

// ------------------------------------------------------------------ the beach (game background)

export function BeachBg() {
  return (
    <svg className="scene-bg sd-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sd-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#BFE7FF" /><stop offset="1" stopColor="#FFF3DC" /></linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#sd-sky)" />
      <circle cx="1360" cy="150" r="70" fill="#FFE27A" />
      <g className="sd-cloud" fill={W} opacity="0.9"><ellipse cx="300" cy="150" rx="120" ry="34" /><ellipse cx="380" cy="128" rx="70" ry="30" /></g>
      <path d="M0 430 Q400 400 800 430 T1600 430 L1600 600 L0 600 Z" fill={SEA} />
      <g className="sd-waves" fill="none" stroke={W} strokeWidth="8" strokeLinecap="round" opacity="0.7">
        <path d="M80 480 q40 -18 80 0 M420 500 q40 -18 80 0 M820 470 q40 -18 80 0 M1220 495 q40 -18 80 0" />
      </g>
      <path d="M0 560 Q500 520 900 560 T1600 545 L1600 900 L0 900 Z" fill={SAND} />
      <path d="M0 560 Q500 520 900 560 T1600 545" fill="none" stroke={W} strokeWidth="10" opacity="0.6" />
      <g fill={SAND_DK} opacity="0.5"><circle cx="200" cy="720" r="6" /><circle cx="640" cy="800" r="5" /><circle cx="1100" cy="700" r="7" /><circle cx="1450" cy="820" r="5" /></g>
    </svg>
  );
}

// ------------------------------------------------------------------ small pieces

/** A tiny critter for idea pictures: a round body in a Crew colour, with a simple face. */
type Mood = "smile" | "sad" | "angry" | "calm" | "open";
export function Mini({ x, y, s = 1, c, mood = "smile", flip = false }: { x: number; y: number; s?: number; c: string; mood?: Mood; flip?: boolean }) {
  const mouth =
    mood === "smile" ? <path d="M-7 6 Q0 13 7 6" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      : mood === "sad" ? <path d="M-6 10 Q0 4 6 10" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        : mood === "angry" ? <path d="M-6 9 L6 9" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          : mood === "open" ? <ellipse cx="0" cy="8" rx="4" ry="4.5" fill={INK} />
            : <path d="M-5 7 Q0 10 5 7" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />;
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-18 20 Q-20 -14 0 -18 Q20 -14 18 20 Z" fill={c} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
      <circle cx="-6" cy="-3" r="3" fill={INK} /><circle cx="6" cy="-3" r="3" fill={INK} />
      {mood === "angry" && <path d="M-11 -10 L-3 -7 M11 -10 L3 -7" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />}
      {mood === "calm" && <path d="M-9 -3 Q-6 -6 -3 -3 M3 -3 Q6 -6 9 -3" fill={c} stroke={INK} strokeWidth="2.2" />}
      {mouth}
    </g>
  );
}
/** A generic grown-up (only on the "Tell a grown-up" card): a tall, plain, friendly figure. */
export const GrownUp = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="-26" r="10" fill="#E8C9A8" stroke={INK} strokeWidth={S} />
    <path d="M-14 22 L-12 -8 Q0 -16 12 -8 L14 22 Z" fill="#9AA6C8" stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <circle cx="-3.5" cy="-27" r="1.8" fill={INK} /><circle cx="3.5" cy="-27" r="1.8" fill={INK} />
    <path d="M-4 -22 Q0 -19 4 -22" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
  </g>
);
const Bucket = ({ x, y, s = 1, tipped = false, c = "#FF6B6B" }: { x: number; y: number; s?: number; tipped?: boolean; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s}) ${tipped ? "rotate(-90)" : ""}`}>
    <path d="M-13 -14 L13 -14 L10 14 L-10 14 Z" fill={c} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <path d="M-13 -14 Q0 -30 13 -14" fill="none" stroke={INK} strokeWidth="2.5" />
    {!tipped && <path d="M-12 -14 Q0 -20 12 -14 Z" fill={SAND_DK} stroke={INK} strokeWidth="2" />}
  </g>
);
const Spade = ({ x, y, s = 1, r = 0, c = "#4D96FF" }: { x: number; y: number; s?: number; r?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(${r})`}>
    <path d="M0 -26 L0 6" stroke="#8A5A3C" strokeWidth="5" strokeLinecap="round" />
    <path d="M-9 4 L9 4 L7 18 Q0 24 -7 18 Z" fill={c} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
  </g>
);
const Tower = ({ x, y, s = 1, flag = true }: { x: number; y: number; s?: number; flag?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16 20 L-16 -6 L-11 -6 L-11 -12 L-5 -12 L-5 -6 L5 -6 L5 -12 L11 -12 L11 -6 L16 -6 L16 20 Z" fill={SAND_DK} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <rect x="-4" y="6" width="8" height="14" rx="4" fill="#C08A4A" />
    {flag && <><path d="M0 -12 L0 -30" stroke={INK} strokeWidth="2.5" /><path d="M0 -30 L12 -25 L0 -20 Z" fill="#FF6B6B" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></>}
  </g>
);
const ShellPic = ({ x, y, s = 1, c = "#FFC1D6" }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-16 10 Q0 -24 16 10 Z" fill={c} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <path d="M0 8 L0 -14 M-7 8 L-3 -12 M7 8 L3 -12" stroke={INK} strokeWidth="2" />
    <path d="M-6 10 L6 10 L4 16 L-4 16 Z" fill={c} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
  </g>
);
const Ball = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle r="14" fill={W} stroke={INK} strokeWidth={S} />
    <path d="M0 -14 Q-12 0 0 14 Z" fill="#FF6B6B" /><path d="M0 -14 Q12 0 0 14 Z" fill="#4D96FF" />
    <circle r="14" fill="none" stroke={INK} strokeWidth={S} />
  </g>
);
const Kite = ({ x, y, s = 1, r = 0 }: { x: number; y: number; s?: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(${r})`}>
    <path d="M0 -18 L13 0 L0 20 L-13 0 Z" fill="#FFD43B" stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <path d="M0 -18 L0 20 M-13 0 L13 0" stroke={INK} strokeWidth="1.8" />
    <path d="M0 20 Q-6 28 0 34 Q6 40 0 46" fill="none" stroke={INK} strokeWidth="2" />
  </g>
);
const Boat = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-18 0 L18 0 L12 10 L-12 10 Z" fill="#FF9F43" stroke={INK} strokeWidth={S} strokeLinejoin="round" />
    <path d="M0 0 L0 -24 L14 -4 Z" fill={W} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
  </g>
);
const Water = ({ y = 60, h = 30 }: { y?: number; h?: number }) => (
  <><rect x="0" y={y} width="120" height={h} fill={SEA} /><path d={`M8 ${y + 8} q8 -5 16 0 M48 ${y + 12} q8 -5 16 0 M90 ${y + 7} q8 -5 16 0`} fill="none" stroke={W} strokeWidth="2.5" strokeLinecap="round" /></>
);
const Sand = ({ y = 68 }: { y?: number }) => <path d={`M0 ${y} Q60 ${y - 6} 120 ${y} L120 90 L0 90 Z`} fill={SAND} />;
const Bubble = ({ x, y, w, children }: { x: number; y: number; w: number; children?: React.ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M${-w / 2} -14 Q${-w / 2} -26 ${-w / 2 + 10} -26 L${w / 2 - 10} -26 Q${w / 2} -26 ${w / 2} -14 L${w / 2} -2 Q${w / 2} 8 ${w / 2 - 10} 8 L-2 8 L-10 18 L-10 8 L${-w / 2 + 10} 8 Q${-w / 2} 8 ${-w / 2} -2 Z`} fill={W} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    {children}
  </g>
);

// ------------------------------------------------------------------ scene props ("what happened"), viewBox 0 0 120 90

const PROP: Record<PropId, React.ReactNode> = {
  swing: (<><path d="M4 10 Q60 0 116 12" fill="none" stroke="#8A5A3C" strokeWidth="8" strokeLinecap="round" /><path d="M44 10 L40 62 M76 10 L80 62" stroke={INK} strokeWidth="2.5" /><rect x="34" y="60" width="52" height="8" rx="3" fill="#FF9F43" stroke={INK} strokeWidth={S} /><Sand y={80} /></>),
  shell: (<><Sand /><ShellPic x={60} y={58} s={1.6} /></>),
  kite: (<><Kite x={70} y={28} s={1.3} r={12} /><path d="M20 86 Q40 60 64 52" fill="none" stroke={INK} strokeWidth="1.6" /><Sand y={82} /></>),
  tower: (<><Sand /><Tower x={60} y={58} s={1.5} /></>),
  towerDown: (<><Sand /><path d="M28 74 Q40 54 60 58 Q82 52 94 74 Z" fill={SAND_DK} stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M84 64 L104 56" stroke={INK} strokeWidth="2.5" /><path d="M104 56 L100 44 L94 52 Z" fill="#FF6B6B" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></>),
  bucket: (<><Sand /><Bucket x={60} y={56} s={1.5} /></>),
  bucketTipped: (<><Sand /><Bucket x={52} y={60} s={1.4} tipped /><path d="M62 64 Q84 56 104 72 L62 74 Z" fill={SAND_DK} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></>),
  ball: (<><Sand /><Ball x={60} y={44} s={1.4} /><path d="M38 28 l-6 -6 M82 28 l6 -6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  ballSea: (<><Water y={44} h={46} /><Ball x={88} y={50} s={0.9} /><path d="M70 64 q8 -5 16 0" fill="none" stroke={W} strokeWidth="2.5" /></>),
  starfish: (<><Sand y={50} /><path d="M60 40 L66 54 L82 54 L69 63 L74 78 L60 69 L46 78 L51 63 L38 54 L54 54 Z" fill="#FF9F43" stroke={INK} strokeWidth={S} strokeLinejoin="round" /></>),
  crab: (<><Sand y={60} /><g transform="translate(60 60)"><ellipse rx="22" ry="13" fill="#FF6B6B" stroke={INK} strokeWidth={S} /><path d="M-14 -10 L-18 -24 M14 -10 L18 -24" stroke={INK} strokeWidth="2.5" /><circle cx="-18" cy="-26" r="4" fill={W} stroke={INK} strokeWidth="2" /><circle cx="18" cy="-26" r="4" fill={W} stroke={INK} strokeWidth="2" /><path d="M-22 0 Q-36 -8 -32 -18 Q-26 -12 -30 -8 M22 0 Q36 -8 32 -18 Q26 -12 30 -8" fill="#FF6B6B" stroke={INK} strokeWidth="2.5" /><path d="M-16 10 l-8 8 M-8 12 l-4 9 M8 12 l4 9 M16 10 l8 8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></g><path d="M94 48 l8 -4 M96 58 l10 0" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  wave: (<><Sand y={76} /><path d="M0 80 L0 40 Q20 6 56 14 Q86 22 80 48 Q72 34 58 38 Q44 44 50 66 Q60 78 76 80 Z" fill={SEA} stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M56 14 Q70 10 78 22" fill="none" stroke={W} strokeWidth="3" /><circle cx="88" cy="44" r="3" fill={W} stroke={INK} strokeWidth="1.5" /><circle cx="96" cy="56" r="2.5" fill={W} stroke={INK} strokeWidth="1.5" /></>),
  seagull: (<><g transform="translate(60 44)"><ellipse rx="20" ry="12" fill={W} stroke={INK} strokeWidth={S} /><circle cx="18" cy="-10" r="10" fill={W} stroke={INK} strokeWidth={S} /><path d="M27 -10 L38 -6 L27 -4 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><circle cx="20" cy="-12" r="2" fill={INK} /><path d="M-8 -6 Q-2 -30 10 -14" fill="#D7DDE8" stroke={INK} strokeWidth="2.5" /></g><path d="M100 30 l8 -6 M102 40 l10 -2 M100 50 l8 4" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><Sand y={76} /></>),
  cave: (<><path d="M4 88 L4 40 Q20 4 60 6 Q100 4 116 40 L116 88 Z" fill="#9E8F86" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M30 88 Q30 34 60 34 Q90 34 90 88 Z" fill="#2B2F5C" stroke={INK} strokeWidth={S} /><circle cx="52" cy="66" r="2.5" fill={W} /><circle cx="64" cy="66" r="2.5" fill={W} /></>),
  bee: (<><g transform="translate(60 44)"><ellipse rx="16" ry="11" fill="#FFD43B" stroke={INK} strokeWidth={S} /><path d="M-4 -10 L-4 10 M5 -10 L5 10" stroke={INK} strokeWidth="4" /><ellipse cx="-6" cy="-16" rx="8" ry="6" fill="#E8F6FF" stroke={INK} strokeWidth="2.5" /><ellipse cx="6" cy="-16" rx="8" ry="6" fill="#E8F6FF" stroke={INK} strokeWidth="2.5" /></g><path d="M14 70 Q28 50 36 66 Q44 78 40 56" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="3 4" /><Sand y={82} /></>),
  boat: (<><Water y={52} h={38} /><Boat x={60} y={52} s={1.4} /></>),
  boatAway: (<><Water y={44} h={46} /><Boat x={92} y={46} s={0.6} /><path d="M20 70 q8 -5 16 0" fill="none" stroke={W} strokeWidth="2.5" /></>),
  kiteTree: (<><path d="M50 90 L54 40 L66 40 L70 90 Z" fill="#8A5A3C" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><circle cx="60" cy="30" r="28" fill="#7CC765" stroke={INK} strokeWidth={S} /><Kite x={78} y={22} s={0.9} r={40} /></>),
  spade: (<><Sand y={60} /><Spade x={60} y={50} s={1.4} r={10} /></>),
  shellBroken: (<><Sand /><g transform="translate(46 60) rotate(-18)"><path d="M-14 8 Q-4 -18 2 8 Z" fill="#FFC1D6" stroke={INK} strokeWidth={S} strokeLinejoin="round" /></g><g transform="translate(74 60) rotate(18)"><path d="M-2 8 Q4 -18 14 8 Z" fill="#FFC1D6" stroke={INK} strokeWidth={S} strokeLinejoin="round" /></g><path d="M58 40 L62 48 L58 56" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  flag: (<><Sand y={70} /><path d="M60 80 L60 22" stroke={INK} strokeWidth="3.5" /><path d="M60 22 L88 32 L60 42 Z" fill="#FF6B6B" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M20 30 Q34 24 46 30 M16 44 Q30 38 42 44" fill="none" stroke="#7CB7E8" strokeWidth="3" strokeLinecap="round" /></>),
  rockpool: (<><Sand y={46} /><ellipse cx="60" cy="66" rx="46" ry="16" fill={SEA} stroke={INK} strokeWidth={S} /><path d="M30 50 l-4 -10 M60 46 l0 -12 M90 50 l4 -10" stroke={W} strokeWidth="3" strokeLinecap="round" /><circle cx="36" cy="38" r="3" fill={SEA} stroke={INK} strokeWidth="1.5" /><circle cx="86" cy="36" r="3" fill={SEA} stroke={INK} strokeWidth="1.5" /></>),
  drawing: (<><Sand y={30} /><path d="M30 60 Q36 44 48 52 Q58 40 64 54 M76 50 L84 60 L94 46 M40 72 Q60 80 82 72" fill="none" stroke={SAND_DK} strokeWidth="4" strokeLinecap="round" /><path d="M0 36 Q30 28 60 36 L60 30 Q30 22 0 30 Z" fill={SEA} opacity="0.8" /></>),
  jelly: (<><Sand y={50} /><path d="M38 66 Q38 42 60 42 Q82 42 82 66 Z" fill="#E6D4FF" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M44 66 q2 8 -2 14 M54 66 q2 8 -2 14 M66 66 q2 8 -2 14 M76 66 q2 8 -2 14" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  moat: (<><Sand y={30} /><ellipse cx="60" cy="64" rx="50" ry="18" fill={SEA} stroke={INK} strokeWidth={S} /><ellipse cx="60" cy="62" rx="30" ry="9" fill={SAND} stroke={INK} strokeWidth="2.5" /><Tower x={60} y={46} s={0.8} /><path d="M18 56 Q24 48 30 58" fill={SAND_DK} stroke={INK} strokeWidth="2" /></>),
  tangle: (<><Kite x={86} y={20} s={0.8} r={-20} /><path d="M20 80 Q30 40 50 60 Q70 80 60 50 Q50 30 70 40 Q90 50 78 30" fill="none" stroke={INK} strokeWidth="2" /><circle cx="56" cy="54" r="12" fill="none" stroke={INK} strokeWidth="2" /><Sand y={84} /></>),
};
export function Prop({ id }: { id: PropId }) {
  return <svg className="sd-prop" viewBox="0 0 120 90" aria-hidden="true">{PROP[id]}</svg>;
}

// ------------------------------------------------------------------ face cards

const FACE_EYES = [{ cx: -20, cy: -6, r: 13, s: -1 as const }, { cx: 20, cy: -6, r: 13, s: 1 as const }];
/** A round, Snug-peach face with one clear feeling (a shape mark too: tear, steam puffs, sweat drop). */
export function FaceArt({ feel }: { feel: Feel }) {
  return (
    <svg className="sd-face" viewBox="-60 -60 120 120" aria-hidden="true">
      <circle r="50" fill={PEACH} stroke={INK} strokeWidth="4" />
      <Face face={feel} eyes={FACE_EYES} mouth={{ x: 0, y: 24, s: 1.15 }} skin={PEACH} cheeks={[[-30, 14], [30, 14]]} />
      {feel === "sad" && <path d="M-24 12 Q-17 24 -24 30 Q-31 24 -24 12 Z" fill="#9ED8FF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      {feel === "scared" && <path d="M38 -34 Q46 -22 38 -16 Q30 -22 38 -34 Z" fill="#DFF3FF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />}
      {feel === "angry" && <path d="M-46 -40 q-6 -8 0 -14 M46 -40 q6 -8 0 -14" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}

// ------------------------------------------------------------------ idea pictures, viewBox 0 0 120 90

const C = CREW;
const IDEA_PIC: Record<string, React.ReactNode> = {
  ask: (<><Mini x={36} y={58} c={C.bobbo} /><Bubble x={80} y={36} w={52}><text x="0" y="-4" textAnchor="middle" fontSize="22" fontWeight="800" fill={INK}>?</text></Bubble><Bucket x={98} y={74} s={0.6} /></>),
  help: (<><Mini x={34} y={58} c={C.hoot} /><Bubble x={78} y={34} w={50}><path d="M-8 -9 L8 -9 M0 -17 L0 -1" stroke={INK} strokeWidth="4" strokeLinecap="round" /></Bubble><Spade x={100} y={66} s={0.6} /></>),
  grab: (<><Mini x={34} y={58} c={C.zuzu} mood="angry" /><Bucket x={84} y={54} s={0.9} /><path d="M54 52 L70 52 M64 46 L70 52 L64 58" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><Mini x={100} y={70} s={0.5} c={C.gloop} mood="sad" /></>),
  knock: (<><Mini x={34} y={60} c={C.rumble} mood="angry" /><g transform="rotate(28 84 70)"><Tower x={84} y={56} s={0.9} flag={false} /></g><path d="M56 50 l10 -4 M56 62 l12 0" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>),
  pushin: (<><Mini x={30} y={60} c={C.gloop} mood="angry" /><Mini x={70} y={60} c={C.puff} mood="sad" /><Mini x={100} y={60} s={0.9} c={C.hoot} /><path d="M46 44 L54 44 M50 40 L54 44 L50 48" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>),
  later: (<><Mini x={34} y={60} c={C.puff} /><Bubble x={80} y={34} w={54}><circle cx="0" cy="-9" r="10" fill={W} stroke={INK} strokeWidth="2.5" /><path d="M0 -9 L0 -15 M0 -9 L5 -6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></Bubble><path d="M14 40 q-6 -8 0 -14" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  nextto: (<><Mini x={30} y={60} c={C.zuzu} /><Tower x={58} y={60} s={0.7} flag={false} /><Mini x={90} y={60} c={C.bobbo} /><Tower x={110} y={62} s={0.5} flag={false} /></>),
  goaway: (<><Mini x={34} y={60} c={C.hoot} mood="angry" /><Bubble x={80} y={34} w={50}><path d="M-12 -9 L12 -9 M4 -15 L12 -9 L4 -3" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></Bubble></>),
  knockbucket: (<><Mini x={34} y={60} c={C.bobbo} mood="angry" /><Bucket x={84} y={64} s={0.9} tipped /><path d="M92 70 Q104 64 112 74 L92 76 Z" fill={SAND_DK} stroke={INK} strokeWidth="2" /><path d="M54 54 l10 -2 M54 64 l12 0" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>),
  turns: (<><Mini x={28} y={58} c={C.puff} /><Mini x={92} y={58} c={C.zuzu} /><ShellPic x={60} y={40} s={0.8} /><path d="M40 70 Q60 84 80 70 M76 66 L80 70 L74 74" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>),
  together: (<><Mini x={34} y={58} c={C.gloop} /><Mini x={86} y={58} c={C.rumble} flip /><ShellPic x={60} y={66} s={0.8} /><path d="M50 40 Q60 30 70 40" fill="none" stroke={INK} strokeWidth="2.5" /></>),
  keep: (<><Mini x={46} y={58} c={C.hoot} /><ShellPic x={70} y={60} s={0.7} /><Mini x={100} y={62} s={0.8} c={C.bobbo} mood="sad" /><circle cx="22" cy="24" r="12" fill="#FFE27A" stroke={INK} strokeWidth="2.5" /><circle cx="22" cy="24" r="5" fill="none" stroke={INK} strokeWidth="2" /></>),
  snatch: (<><Mini x={34} y={58} c={C.zuzu} mood="angry" /><ShellPic x={64} y={40} s={0.7} /><Mini x={96} y={60} c={C.puff} mood="sad" /><path d="M78 40 L50 40 M56 34 L50 40 L56 46" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>),
  breathe: (<><Mini x={40} y={58} c={C.rumble} mood="calm" /><path d="M62 30 Q74 22 86 30 Q98 38 110 30 M62 46 Q74 38 86 46 Q98 54 110 46" fill="none" stroke="#7CB7E8" strokeWidth="4" strokeLinecap="round" /></>),
  stone: (<><Mini x={40} y={58} c={C.puff} mood="calm" /><ellipse cx="84" cy="52" rx="16" ry="12" fill="#A8E6CF" stroke={INK} strokeWidth={S} /><path d="M76 48 Q82 44 88 46" fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" /></>),
  tell: (<><Mini x={34} y={62} c={C.gloop} /><GrownUp x={84} y={52} s={1.1} /><path d="M50 36 Q56 28 64 30" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  kick: (<><Mini x={34} y={56} c={C.bobbo} mood="angry" /><Tower x={86} y={58} s={0.9} flag={false} /><path d="M52 72 L66 66" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M70 50 l-6 -6 M72 62 l-8 0" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  throw: (<><Mini x={34} y={58} c={C.hoot} mood="angry" /><g fill={SAND_DK} stroke={INK} strokeWidth="1.5"><circle cx="70" cy="34" r="4" /><circle cx="82" cy="28" r="3.5" /><circle cx="92" cy="38" r="4" /><circle cx="78" cy="44" r="3" /></g><path d="M52 44 Q60 36 66 36" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="3 4" /></>),
  invite: (<><Mini x={32} y={58} c={C.zuzu} /><Bubble x={78} y={34} w={50}><path d="M-12 -9 L8 -9 M2 -15 L8 -9 L2 -3" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="scale(-1 1)" /></Bubble><Mini x={104} y={68} s={0.6} c={C.hoot} /></>),
  sitwith: (<><Mini x={46} y={60} c={C.bobbo} /><Mini x={80} y={60} c={C.rumble} /><ellipse cx="100" cy="76" rx="14" ry="8" fill="#9E8F86" stroke={INK} strokeWidth="2.5" /><path d="M58 40 q4 -6 8 0 q4 -6 8 0 L66 50 Z" fill="#FF8FB1" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></>),
  waveover: (<><Mini x={34} y={60} c={C.puff} /><path d="M52 44 L56 26 M50 30 q4 -6 10 -2 M58 22 q6 -2 8 4" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><Mini x={96} y={62} s={0.8} c={C.gloop} /><path d="M70 38 q6 -4 10 0 M68 48 q8 -4 14 2" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  spot: (<><rect x="14" y="20" width="92" height="56" rx="6" fill={W} stroke={INK} strokeWidth={S} /><Mini x={34} y={52} s={0.7} c={C.hoot} /><Mini x={58} y={52} s={0.7} c={C.zuzu} /><rect x="74" y="34" width="24" height="34" rx="5" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="4 4" /></>),
  without: (<><rect x="20" y="30" width="56" height="40" rx="6" fill="#5B5F7A" stroke={INK} strokeWidth={S} /><circle cx="48" cy="50" r="12" fill="#B9C3D6" stroke={INK} strokeWidth={S} /><rect x="26" y="24" width="14" height="8" rx="2" fill="#5B5F7A" stroke={INK} strokeWidth="2.5" /><Mini x={100} y={64} s={0.8} c={C.rumble} mood="sad" /></>),
  higher: (<><Tower x={50} y={66} s={0.8} flag={false} /><Tower x={50} y={40} s={0.6} flag={false} /><path d="M80 66 L80 28 M74 34 L80 28 L86 34" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><Mini x={104} y={66} s={0.6} c={C.puff} mood="sad" /></>),
  pickshells: (<><Mini x={36} y={58} c={C.hoot} /><ShellPic x={70} y={70} s={0.5} /><ShellPic x={88} y={66} s={0.5} c="#FFE27A" /><Mini x={106} y={40} s={0.5} c={C.zuzu} mood="sad" /></>),
};
export function IdeaPic({ pic }: { pic: string }) {
  return <svg className="sd-idea" viewBox="0 0 120 90" aria-hidden="true">{IDEA_PIC[pic]}</svg>;
}
export const IDEA_PICS = Object.keys(IDEA_PIC);

// ------------------------------------------------------------------ the shared sandcastle (round progress)

/** The friends' sandcastle: one tower appears for every solved item (progress, not a timer). */
export function CastleArt({ towers, total }: { towers: number; total: number }) {
  const n = Math.max(1, total);
  const w = 400;
  const step = (w - 40) / n;
  return (
    <svg className="sd-castle-art" viewBox={`0 0 ${w} 70`} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path d={`M10 66 L10 44 L${w - 10} 44 L${w - 10} 66 Z`} fill={SAND_DK} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
      <path d={`M${w / 2 - 14} 66 L${w / 2 - 14} 54 Q${w / 2} 44 ${w / 2 + 14} 54 L${w / 2 + 14} 66 Z`} fill="#C08A4A" />
      {Array.from({ length: n }, (_, i) => {
        const x = 20 + step * (i + 0.5);
        const up = i < towers;
        return up ? (
          <g key={i} className="sd-tower" data-built="true">
            <path d={`M${x - 14} 46 L${x - 14} 14 L${x - 9} 14 L${x - 9} 8 L${x - 3} 8 L${x - 3} 14 L${x + 3} 14 L${x + 3} 8 L${x + 9} 8 L${x + 9} 14 L${x + 14} 14 L${x + 14} 46 Z`} fill={SAND} stroke={INK} strokeWidth={S} strokeLinejoin="round" />
            <path d={`M${x} 8 L${x} -4`} stroke={INK} strokeWidth="2" /><path d={`M${x} -4 L${x + 9} 0 L${x} 4 Z`} fill={["#FF6B6B", "#FFD43B", "#4D96FF", "#6BCB77"][i % 4]} stroke={INK} strokeWidth="1.5" />
          </g>
        ) : (
          <rect key={i} x={x - 12} y={30} width="24" height="16" rx="3" fill="none" stroke={INK} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="4 4" />
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------ Whose Turn? pieces

/** The rope swing under the cove tree (Whose Turn?). */
export function SwingArt() {
  return (
    <svg className="sd-swing" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M8 120 L14 20" stroke="#8A5A3C" strokeWidth="10" strokeLinecap="round" />
      <path d="M10 22 Q60 6 118 20" fill="none" stroke="#8A5A3C" strokeWidth="8" strokeLinecap="round" />
      <circle cx="24" cy="18" r="20" fill="#7CC765" stroke={INK} strokeWidth={S} />
      <path d="M66 14 L64 84 M96 18 L98 84" stroke={INK} strokeWidth="2.5" />
      <rect x="56" y="82" width="50" height="9" rx="3" fill="#FF9F43" stroke={INK} strokeWidth={S} />
    </svg>
  );
}
/** A stepping stone in the line; the first one has a little flag. */
export function StoneArt({ flag }: { flag: boolean }) {
  return (
    <svg className="sd-stone" viewBox="0 0 80 40" aria-hidden="true">
      <ellipse cx="40" cy="26" rx="34" ry="11" fill="#B8ADA4" stroke={INK} strokeWidth={S} />
      <path d="M22 24 Q30 20 38 23" fill="none" stroke={W} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      {flag && <><path d="M64 26 L64 2" stroke={INK} strokeWidth="2.5" /><path d="M64 2 L78 8 L64 14 Z" fill="#FFD43B" stroke={INK} strokeWidth="2" strokeLinejoin="round" /></>}
    </svg>
  );
}

// ------------------------------------------------------------------ Share the Snack

export function SnackArt({ snack }: { snack: Snack }) {
  return (
    <svg className="sd-snack" viewBox="-30 -30 60 60" aria-hidden="true">
      {snack === "melon" && <><path d="M-24 -6 A24 24 0 0 0 24 -6 Z" fill="#6BCB77" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M-19 -6 A19 19 0 0 0 19 -6 Z" fill="#FF6B6B" /><g fill={INK}><ellipse cx="-8" cy="2" rx="1.6" ry="2.4" /><ellipse cx="0" cy="6" rx="1.6" ry="2.4" /><ellipse cx="8" cy="2" rx="1.6" ry="2.4" /></g></>}
      {snack === "apple" && <><path d="M0 18 L-21 -8 A28 28 0 0 1 21 -8 Z" fill="#FFF4D6" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M-21 -8 A28 28 0 0 1 21 -8" fill="none" stroke="#E5484D" strokeWidth="6" strokeLinecap="round" /><path d="M-21 -8 A28 28 0 0 1 21 -8" fill="none" stroke={INK} strokeWidth="2" /><ellipse cx="-4" cy="4" rx="2" ry="3.2" fill="#8A5A3C" transform="rotate(-20 -4 4)" /><ellipse cx="4" cy="4" rx="2" ry="3.2" fill="#8A5A3C" transform="rotate(20 4 4)" /></>}
      {snack === "cracker" && <><rect x="-20" y="-16" width="40" height="32" rx="5" fill="#F3C77A" stroke={INK} strokeWidth={S} /><g fill="#C98B52"><circle cx="-9" cy="-6" r="2" /><circle cx="0" cy="-6" r="2" /><circle cx="9" cy="-6" r="2" /><circle cx="-9" cy="6" r="2" /><circle cx="0" cy="6" r="2" /><circle cx="9" cy="6" r="2" /></g></>}
      {snack === "orange" && <><path d="M-24 4 A24 24 0 0 1 24 4 Z" fill="#FF9F43" stroke={INK} strokeWidth={S} strokeLinejoin="round" /><path d="M-18 2 A18 18 0 0 1 18 2 Z" fill="#FFC97A" /><path d="M0 2 L0 -16 M0 2 L-12 -10 M0 2 L12 -10" stroke="#FF9F43" strokeWidth="2" /></>}
    </svg>
  );
}
export function PlateArt() {
  return (
    <svg className="sd-plate-art" viewBox="-40 -24 80 48" aria-hidden="true">
      <ellipse rx="36" ry="20" fill={W} stroke={INK} strokeWidth={S} />
      <ellipse rx="24" ry="12" fill="none" stroke="#C9D7E8" strokeWidth="2.5" />
    </svg>
  );
}

// ------------------------------------------------------------------ Wave Breaths: the optional breathing shell

export function BreathShellArt() {
  return (
    <svg className="sd-breath-art" viewBox="-40 -40 80 80" aria-hidden="true">
      <path d="M-30 18 Q0 -46 30 18 Z" fill="#FFE2CC" stroke={INK} strokeWidth={S} strokeLinejoin="round" />
      <path d="M0 16 L0 -18 M-12 16 L-5 -15 M12 16 L5 -15" stroke={INK} strokeWidth="2.2" />
      <path d="M-10 18 L10 18 L7 28 L-7 28 Z" fill="#FFE2CC" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

// ------------------------------------------------------------------ Castle Photo

/** The photo frame (a camera's view), corner marks only so the friends inside stay clear. */
export function PhotoFrameArt() {
  return (
    <svg className="sd-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 18 L2 2 L18 2 M82 2 L98 2 L98 18 M98 82 L98 98 L82 98 M18 98 L2 98 L2 82" fill="none" stroke={INK} strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}
export function RockArt() {
  return (
    <svg className="sd-rock" viewBox="0 0 100 50" aria-hidden="true">
      <path d="M6 48 Q4 14 40 10 Q86 6 94 48 Z" fill="#9E8F86" stroke={INK} strokeWidth={S} strokeLinejoin="round" />
      <path d="M30 24 Q44 18 56 22" fill="none" stroke={W} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

// ------------------------------------------------------------------ prompt pill icons (neutral: never a face, a feeling or an idea)

const OBJ: Record<string, React.ReactNode> = {
  "sd-shell": <ShellPic x={30} y={30} s={1.1} />,
  "sd-flag": <><path d="M20 54 L20 8" stroke={INK} strokeWidth="3.5" /><path d="M20 8 L46 16 L20 26 Z" fill="#FFD43B" stroke={INK} strokeWidth={S} strokeLinejoin="round" /></>,
  "sd-spade": <Spade x={30} y={30} s={1.1} r={20} />,
  "sd-wave": <path d="M4 44 Q14 10 34 16 Q52 22 48 40 Q42 30 34 34 Q26 40 30 52 L4 52 Z" fill={SEA} stroke={INK} strokeWidth={S} strokeLinejoin="round" />,
  "sd-plate": <g transform="translate(30 32) scale(0.7)"><ellipse rx="36" ry="20" fill={W} stroke={INK} strokeWidth="4" /><ellipse rx="24" ry="12" fill="none" stroke="#C9D7E8" strokeWidth="3" /></g>,
  "sd-camera": <><rect x="6" y="18" width="48" height="32" rx="6" fill="#5B5F7A" stroke={INK} strokeWidth={S} /><circle cx="30" cy="34" r="10" fill="#B9C3D6" stroke={INK} strokeWidth={S} /><rect x="12" y="12" width="12" height="8" rx="2" fill="#5B5F7A" stroke={INK} strokeWidth="2.5" /></>,
};
export function SdObject({ kind }: { kind: string }) {
  return <svg viewBox="0 0 60 60" aria-hidden="true">{OBJ[kind] ?? OBJ["sd-shell"]}</svg>;
}
export const OBJECT_KINDS = Object.keys(OBJ);
export const NoBasket = () => <span aria-hidden="true" />;

// ------------------------------------------------------------------ the reward sticker

/** "Sandcastle Friend": a round sandcastle with two towers shaped like Snug's ears and a little shell flag. */
export function SandcastleSticker() {
  return (
    <svg className="sd-sticker" viewBox="0 0 200 200" role="img" aria-label="Sandcastle Friend sticker: a round sandcastle with two ear-shaped towers and a shell flag">
      <circle cx="100" cy="100" r="92" fill="#BFE7FF" stroke={INK} strokeWidth="6" />
      <path d="M8 120 Q100 100 192 120 L186 140 Q100 196 14 140 Z" fill={SAND} />
      <path d="M44 150 L44 96 L156 96 L156 150 Z" fill={SAND_DK} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M52 98 C34 84 34 52 54 44 C74 38 86 66 84 98 Z" fill={SAND} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M148 98 C166 84 166 52 146 44 C126 38 114 66 116 98 Z" fill={SAND} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M86 150 L86 124 Q100 110 114 124 L114 150 Z" fill="#C08A4A" stroke={INK} strokeWidth="4" />
      <path d="M100 96 L100 60" stroke={INK} strokeWidth="4" />
      <g transform="translate(112 62) scale(0.9)"><path d="M-14 8 Q0 -18 14 8 Z" fill="#FFC1D6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M0 6 L0 -10" stroke={INK} strokeWidth="2.5" /></g>
      <circle cx="72" cy="120" r="4" fill={INK} /><circle cx="128" cy="120" r="4" fill={INK} />
    </svg>
  );
}

/** Friends' body colours (for small marks that belong to a friend, never to a feeling). */
export const FRIEND_COLOUR: Record<FriendId, string> = { bobbo: C.bobbo, zuzu: C.zuzu, gloop: C.gloop, hoot: C.hoot, rumble: C.rumble, puff: C.puff };
