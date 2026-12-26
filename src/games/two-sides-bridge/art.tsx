import { CREW, INK } from "../../characters/palette";
import { ScenePicture } from "../feelings-garden/art";
import { Face, Sparkle, Sweat, Tear } from "../feelings-garden/critters";
import { PROPS, type FaceId, type PropId } from "../feelings-garden/bank";
import type { Feel, FriendId, ListenPic, Lamp, Pic, TbProp } from "./bank";

/**
 * Snug's Two-Sides Bridge — original SVG art (Critter Crew palette, 4–5 px ink outline as in src/characters). Scene
 * pictures reuse Feelings Garden's original props and add this world's own (a plank, a puddle, a closed rope, a kite in a
 * tree, the lighthouse lamps…). Feelings are drawn with faces and marks, never with colour alone; every card also has
 * its word. The trusted grown-up is a generic, tall, gentle critter with no gender, uniform or ethnicity cue.
 */
const WOOD = "#C98B52";
const WOOD_D = "#9C6334";
const WATER = "#7CC8F0";
const PEACH = "#FFBE98";
const PLUM = "#7A3E6B";
const GROWN = "#B48CF0";

const isGardenProp = (p: string): p is PropId => (PROPS as readonly string[]).includes(p);

// ---------------------------------------------------------------- tiny figures

/** A friend, tiny: a round blob in a friend colour with an optional mood; facing left, right, or turned away. */
export function Mini({ x, y, s = 1, friend, mood = "smile", face = "front", talk = false }: { x: number; y: number; s?: number; friend: FriendId; mood?: "smile" | "sad" | "laugh" | "calm" | "o" | "down"; face?: "front" | "left" | "right" | "back"; talk?: boolean }) {
  const c = CREW[friend];
  const dx = face === "left" ? -5 : face === "right" ? 5 : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -24 C16 -24 22 -10 22 4 C22 16 14 20 0 20 C-14 20 -22 16 -22 4 C-22 -10 -16 -24 0 -24 Z" fill={c} stroke={INK} strokeWidth="3.5" />
      {face !== "back" && (
        <g transform={`translate(${dx} 0)`}>
          <circle cx="-7" cy="-6" r="3" fill={INK} /><circle cx="7" cy="-6" r="3" fill={INK} />
          {mood === "smile" && <path d="M-5 5 Q0 10 5 5" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />}
          {mood === "calm" && <path d="M-4 6 L4 6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />}
          {(mood === "sad" || mood === "down") && <path d="M-5 9 Q0 4 5 9" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />}
          {mood === "laugh" && <path d="M-6 4 Q0 13 6 4 Z" fill="#4A2545" stroke={INK} strokeWidth="2" />}
          {(mood === "o" || talk) && mood !== "laugh" && <ellipse cx="0" cy="7" rx="3.4" ry="4" fill="#4A2545" />}
        </g>
      )}
      {face === "back" && <path d="M-12 -4 Q0 -12 12 -4" fill="none" stroke={INK} strokeWidth="2" opacity="0.5" />}
    </g>
  );
}
/** The trusted grown-up: tall and gentle, with a heart badge (generic, not a person). */
export function GrownUp({ x, y, s = 1, busy = false }: { x: number; y: number; s?: number; busy?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 -40 C14 -40 18 -26 18 -10 L18 22 L-18 22 L-18 -10 C-18 -26 -14 -40 0 -40 Z" fill={GROWN} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="-6" cy="-22" r="2.8" fill={INK} /><circle cx="6" cy="-22" r="2.8" fill={INK} />
      <path d="M-5 -12 Q0 -8 5 -12" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M0 12 C-8 6 -8 0 -3 0 C-1 0 0 2 0 3 C0 2 1 0 3 0 C8 0 8 6 0 12 Z" fill="#FF6B8B" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {busy && (
        <g stroke={INK} strokeWidth="3" strokeLinejoin="round">
          <rect x="12" y="-30" width="24" height="18" rx="2" fill="#E6B27A" />
          <rect x="16" y="-48" width="22" height="18" rx="2" fill="#F2C98F" />
        </g>
      )}
    </g>
  );
}
const Heart = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 6 C-10 -2 -10 -10 -4 -10 C-1 -10 0 -7 0 -6 C0 -7 1 -10 4 -10 C10 -10 10 -2 0 6 Z" fill="#FF6B8B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
);
const ground = <path d="M6 76 Q60 70 114 76 L114 86 L6 86 Z" fill="#9BD67F" />;
const kiteShape = (x: number, y: number, s = 1, c = "#FF8FB1") => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={INK} strokeWidth="3" strokeLinejoin="round">
    <path d="M0 -18 L14 0 L0 22 L-14 0 Z" fill={c} />
    <path d="M0 -18 L0 22 M-14 0 L14 0" fill="none" strokeWidth="2" />
    <path d="M0 22 q-6 8 0 14 q6 6 0 12" fill="none" strokeWidth="2.5" />
  </g>
);

// ---------------------------------------------------------------- this world's scene pictures (120 × 90)

const TB_ART: Record<TbProp, React.ReactNode> = {
  plank: (<>{ground}<g stroke={INK} strokeWidth="3.5" strokeLinejoin="round"><rect x="16" y="46" width="88" height="16" rx="4" fill={WOOD} /><path d="M30 50 l0 8 M60 50 l0 8 M90 50 l0 8" stroke={WOOD_D} strokeWidth="3" /></g><circle cx="24" cy="54" r="2.5" fill={INK} /><circle cx="96" cy="54" r="2.5" fill={INK} /></>),
  puddle: (<><ellipse cx="60" cy="66" rx="46" ry="13" fill={WATER} stroke={INK} strokeWidth="3.5" /><path d="M38 64 q8 -4 16 0 M66 68 q8 -4 16 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><g stroke={INK} strokeWidth="3" strokeLinejoin="round"><path d="M44 30 L44 52 Q44 58 52 58 L60 58 L60 52 L52 52 L52 30 Z" fill="#FFD43B" /><path d="M68 30 L68 52 Q68 58 76 58 L84 58 L84 52 L76 52 L76 30 Z" fill="#FFD43B" /></g><path d="M30 44 l-6 -6 M92 44 l6 -6 M60 20 l0 -8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  closed: (<>{ground}<g stroke={INK} strokeWidth="3.5"><path d="M24 76 L24 34 M96 76 L96 34" /><circle cx="24" cy="32" r="5" fill="#FFD43B" /><circle cx="96" cy="32" r="5" fill="#FFD43B" /></g><path d="M24 40 Q60 58 96 40" fill="none" stroke="#FF6B6B" strokeWidth="5" strokeDasharray="10 6" /><g transform="translate(60 52)"><rect x="-16" y="-10" width="32" height="20" rx="4" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M-6 -4 L6 4 M6 -4 L-6 4" stroke={INK} strokeWidth="3.5" strokeLinecap="round" /></g></>),
  "tree-kite": (<>{ground}<path d="M60 86 L60 50" stroke={WOOD_D} strokeWidth="9" strokeLinecap="round" /><circle cx="60" cy="34" r="28" fill="#6BCB77" stroke={INK} strokeWidth="3.5" /><circle cx="40" cy="44" r="14" fill="#6BCB77" stroke={INK} strokeWidth="3" /><circle cx="82" cy="42" r="15" fill="#6BCB77" stroke={INK} strokeWidth="3" />{kiteShape(76, 18, 0.75)}<path d="M76 34 Q66 56 30 72" fill="none" stroke={INK} strokeWidth="1.8" /></>),
  shelf: (<><rect x="18" y="8" width="84" height="76" rx="4" fill="#FFF1E8" stroke={INK} strokeWidth="3" /><g stroke={INK} strokeWidth="3.5"><path d="M18 30 L102 30 M18 56 L102 56" /></g><g stroke={INK} strokeWidth="2.5">{[30, 50, 70].map((x, i) => <rect key={x} x={x} y="14" width="14" height="16" rx="3" fill={["#FF6B6B", "#4D96FF", "#FFD43B"][i]} />)}</g><path d="M60 46 L60 36 M55 41 L60 36 L65 41" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /><Mini x={60} y={70} s={0.55} friend="gloop" mood="o" /></>),
  zip: (<><path d="M30 14 L90 14 L98 82 L22 82 Z" fill="#9FD8FF" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M60 14 L60 82" stroke={INK} strokeWidth="3" strokeDasharray="4 3" /><rect x="54" y="40" width="12" height="16" rx="3" fill="#FFD43B" stroke={INK} strokeWidth="3" /><path d="M78 30 l8 -6 M80 40 l10 0" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  glue: (<><rect x="38" y="34" width="44" height="46" rx="8" fill="#FFF8EE" stroke={INK} strokeWidth="3.5" /><rect x="34" y="20" width="52" height="16" rx="5" fill="#FF9F43" stroke={INK} strokeWidth="3.5" /><path d="M48 56 L72 56 M48 64 L66 64" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><path d="M92 22 q8 4 6 12 M24 22 q-8 4 -6 12" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  hurt: (<>{ground}<Mini x={58} y={60} s={0.85} friend="gloop" mood="sad" /><g transform="rotate(-10 78 42)"><rect x="66" y="38" width="26" height="9" rx="4" fill="#FFE6BA" stroke={INK} strokeWidth="2.5" /><path d="M76 42 l0 1 M82 42 l0 1" stroke={INK} strokeWidth="2" strokeLinecap="round" /></g><path d="M30 46 l-8 -4 M30 56 l-9 0 M92 58 l8 2" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  lost: (<>{ground}<path d="M60 76 C44 56 36 46 36 34 C36 20 46 12 60 12 C74 12 84 20 84 34 C84 46 76 56 60 76 Z" fill="#FF6B6B" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><circle cx="60" cy="34" r="12" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M56 30 Q56 25 60 25 Q65 25 65 30 Q65 34 60 35 L60 38" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" /><circle cx="60" cy="42" r="1.8" fill={INK} /></>),
  unkind: (<><Mini x={84} y={60} s={0.8} friend="bobbo" mood="sad" /><path d="M14 16 L58 16 Q66 16 66 24 L66 38 Q66 46 58 46 L40 46 L32 54 L34 46 L22 46 Q14 46 14 38 Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M24 31 q4 -6 8 0 t8 0 t8 0 t8 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M70 30 L76 24 M72 40 L80 38" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  glass: (<>{ground}<g stroke={INK} strokeWidth="3" strokeLinejoin="round" fill="#CFEFFF"><path d="M30 70 L42 52 L50 70 Z" /><path d="M54 72 L64 46 L76 66 Z" /><path d="M80 72 L86 58 L94 70 Z" /></g><path d="M64 34 l0 -8 M52 38 l-5 -6 M76 38 l5 -6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  climb: (<>{ground}<g stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M28 86 L28 18 M92 86 L92 18" /><path d="M28 30 L92 30 M28 50 L92 50 M28 70 L92 70" strokeWidth="3.5" /></g><Mini x={60} y={14} s={0.55} friend="zuzu" mood="sad" /><Sweat x={74} y={4} s={0.6} /></>),
  busy: (<><GrownUp x={60} y={56} s={1} busy /></>),
  hut: (<>{ground}<path d="M24 76 L24 42 L60 18 L96 42 L96 76 Z" fill="#FFC75A" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M16 46 L60 14 L104 46" fill="none" stroke="#C1442E" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><rect x="50" y="52" width="20" height="24" rx="3" fill={WOOD} stroke={INK} strokeWidth="3" /><rect x="30" y="50" width="12" height="12" rx="2" fill="#9FD8FF" stroke={INK} strokeWidth="2.5" /><rect x="78" y="50" width="12" height="12" rx="2" fill="#9FD8FF" stroke={INK} strokeWidth="2.5" /></>),
  wall: (<>{ground}<rect x="30" y="8" width="60" height="70" rx="4" fill="#FFF1E8" stroke={INK} strokeWidth="3.5" />{[[40, 20, "#FF6B6B"], [70, 26, "#4D96FF"], [48, 40, "#FFD43B"], [76, 50, "#6BCB77"], [42, 62, "#8E6CEF"], [66, 68, "#FF9F43"]].map(([x, y, c]) => <circle key={`${x}${y}`} cx={x as number} cy={y as number} r="5" fill={c as string} stroke={INK} strokeWidth="2" />)}</>),
  goose: (<>{ground}<ellipse cx="62" cy="58" rx="26" ry="16" fill="#fff" stroke={INK} strokeWidth="3.5" /><path d="M78 52 C86 40 84 28 90 22 C96 18 102 22 100 28 C98 34 92 34 88 40 C86 46 86 50 84 54" fill="#fff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M100 26 L110 28 L100 32 Z" fill="#FF9F43" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><circle cx="95" cy="25" r="2" fill={INK} /><path d="M52 74 L52 82 M66 74 L66 82" stroke="#FF9F43" strokeWidth="4" strokeLinecap="round" /><path d="M44 54 Q56 48 66 56" fill="none" stroke={INK} strokeWidth="2.5" /></>),
  pair: (<>{ground}<Mini x={26} y={58} s={0.55} friend="zuzu" /><Mini x={46} y={58} s={0.55} friend="puff" /><Mini x={76} y={58} s={0.55} friend="rumble" /><Mini x={96} y={58} s={0.55} friend="bobbo" /><path d="M36 40 q0 -10 0 -10 M86 40 q0 -10 0 -10" stroke={INK} strokeWidth="0" /><path d="M30 66 Q36 72 42 66 M80 66 Q86 72 92 66" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  lantern: (<><rect x="0" y="0" width="120" height="90" rx="8" fill="#3B3470" /><path d="M60 8 L60 22" stroke={INK} strokeWidth="3" /><path d="M48 22 L72 22 L76 30 L76 64 L72 72 L48 72 L44 64 L44 30 Z" fill="#FFD43B" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><circle cx="60" cy="47" r="18" fill="#FFF3A6" opacity="0.7" /><path d="M44 30 L76 30 M44 64 L76 64" stroke={INK} strokeWidth="3" /><circle cx="20" cy="18" r="2" fill="#fff" /><circle cx="100" cy="26" r="2" fill="#fff" /><circle cx="94" cy="70" r="1.6" fill="#fff" /></>),
  stones: (<><path d="M6 60 Q60 50 114 60 L114 86 L6 86 Z" fill={WATER} /><g stroke={INK} strokeWidth="3">{[[30, 66, 14, 8, "#C9D2DE"], [56, 72, 12, 7, "#E6B27A"], [80, 64, 15, 8, "#B9C3D6"], [96, 76, 10, 6, "#D9C7B0"]].map(([x, y, rx, ry, c]) => <ellipse key={`${x}`} cx={x as number} cy={y as number} rx={rx as number} ry={ry as number} fill={c as string} />)}</g><path d="M14 40 q16 -10 30 0 q14 -10 30 0" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="3 5" strokeLinecap="round" /></>),
  shade: (<>{ground}<path d="M30 86 L30 46" stroke={WOOD_D} strokeWidth="8" strokeLinecap="round" /><circle cx="30" cy="32" r="24" fill="#6BCB77" stroke={INK} strokeWidth="3.5" /><ellipse cx="44" cy="76" rx="30" ry="6" fill="#4E9E4A" opacity="0.45" /><circle cx="98" cy="20" r="12" fill="#FFD43B" stroke={INK} strokeWidth="3" /><path d="M98 2 L98 -2 M114 20 L118 20 M110 8 L113 5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  wheel: (<>{ground}<circle cx="60" cy="42" r="30" fill="none" stroke={INK} strokeWidth="3.5" />{[0, 60, 120, 180, 240, 300].map((a, i) => { const r = (a * Math.PI) / 180; return <g key={a}><path d={`M60 42 L${60 + 30 * Math.sin(r)} ${42 - 30 * Math.cos(r)}`} stroke={INK} strokeWidth="2" /><rect x={60 + 30 * Math.sin(r) - 6} y={42 - 30 * Math.cos(r) - 5} width="12" height="10" rx="3" fill={["#FF6B6B", "#FFD43B", "#4D96FF", "#6BCB77", "#FF8FB1", "#8E6CEF"][i]} stroke={INK} strokeWidth="2" /></g>; })}<path d="M44 84 L60 42 L76 84" fill="none" stroke={INK} strokeWidth="3.5" /></>),
  train: (<>{ground}<path d="M10 78 L110 78" stroke={INK} strokeWidth="3" /><g stroke={INK} strokeWidth="3" strokeLinejoin="round"><rect x="18" y="44" width="34" height="26" rx="5" fill="#FF6B6B" /><rect x="56" y="50" width="26" height="20" rx="4" fill="#4D96FF" /><rect x="86" y="50" width="22" height="20" rx="4" fill="#FFD43B" /><rect x="22" y="34" width="12" height="12" rx="2" fill="#2B2140" /></g>{[26, 44, 64, 76, 92, 102].map((x) => <circle key={x} cx={x} cy="74" r="5" fill="#fff" stroke={INK} strokeWidth="2.5" />)}</>),
  chair: (<><g stroke={INK} strokeWidth="3.5" strokeLinejoin="round"><rect x="38" y="16" width="44" height="34" rx="6" fill={WOOD} /><rect x="34" y="48" width="52" height="12" rx="4" fill={WOOD_D} /><path d="M40 60 L38 82 M80 60 L82 82" fill="none" strokeWidth="5" strokeLinecap="round" /></g><Heart x={60} y={34} s={1} /></>),
  clay: (<><ellipse cx="60" cy="76" rx="36" ry="7" fill="#C1854B" stroke={INK} strokeWidth="3" /><path d="M36 70 C36 52 48 40 60 40 C72 40 84 52 84 70 Z" fill="#6BCB77" stroke={INK} strokeWidth="3.5" /><circle cx="50" cy="40" r="8" fill="#6BCB77" stroke={INK} strokeWidth="3" /><circle cx="70" cy="40" r="8" fill="#6BCB77" stroke={INK} strokeWidth="3" /><circle cx="50" cy="40" r="3" fill={INK} /><circle cx="70" cy="40" r="3" fill={INK} /><path d="M50 58 Q60 64 70 58" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  hat: (<><path d="M26 70 L60 16 L94 70 Z" fill="#FFF8EE" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M20 70 L100 70" stroke={INK} strokeWidth="5" strokeLinecap="round" /><path d="M44 50 L76 50" stroke="#FF6B6B" strokeWidth="5" /><circle cx="60" cy="16" r="6" fill="#FFD43B" stroke={INK} strokeWidth="2.5" /></>),
  poster: (<><rect x="22" y="10" width="76" height="70" rx="4" fill="#fff" stroke={INK} strokeWidth="3.5" /><circle cx="44" cy="34" r="10" fill="#FFD43B" stroke={INK} strokeWidth="2.5" /><path d="M32 64 L52 46 L66 58 L76 50 L90 64 Z" fill="#6BCB77" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M70 26 L88 26 M70 34 L84 34" stroke={INK} strokeWidth="3" strokeLinecap="round" /></>),
  paperkite: (<><path d="M30 86 Q40 66 52 52" fill="none" stroke={INK} strokeWidth="2" />{kiteShape(64, 30, 1.25, "#FFF8EE")}<path d="M56 24 l6 4 M66 40 l6 -4" stroke="#8E6CEF" strokeWidth="2.5" strokeLinecap="round" /><Sparkle x={96} y={20} s={0.7} /></>),
  story: (<><path d="M20 26 L60 32 L100 26 L100 74 L60 80 L20 74 Z" fill="#fff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M60 32 L60 80" stroke={INK} strokeWidth="3" /><path d="M30 42 L52 45 M30 52 L52 55 M68 45 L90 42 M68 55 L90 52" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><Sparkle x={96} y={14} s={0.6} /></>),
  stop: (<><g transform="translate(60 44)"><path d="M-16 -32 L16 -32 L32 -16 L32 16 L16 32 L-16 32 L-32 16 L-32 -16 Z" fill="#E9E4F2" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M-12 -6 L-12 -18 Q-12 -22 -8 -22 Q-4 -22 -4 -18 L-4 -10 M-4 -20 Q-4 -24 0 -24 Q4 -24 4 -20 L4 -10 M4 -18 Q4 -22 8 -22 Q12 -22 12 -18 L12 6 Q12 18 0 18 Q-12 18 -14 6 L-18 -2 Q-20 -8 -14 -8 L-12 -6" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></g></>),
  cheer: (<><Mini x={60} y={58} s={0.95} friend="hoot" mood="laugh" /><path d="M30 46 L22 30 M90 46 L98 30" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle cx="20" cy="26" r="5" fill="#6BCB77" stroke={INK} strokeWidth="2.5" /><circle cx="100" cy="26" r="5" fill="#6BCB77" stroke={INK} strokeWidth="2.5" /><Sparkle x={60} y={14} s={0.7} /></>),
  partner: (<>{ground}<Mini x={42} y={56} s={0.8} friend="puff" /><Mini x={78} y={56} s={0.8} friend="rumble" /><path d="M56 62 Q60 66 64 62" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><Heart x={60} y={20} s={1} /></>),
  low: (<>{ground}<g stroke={INK} strokeWidth="3" strokeLinejoin="round"><rect x="20" y="66" width="24" height="10" rx="2" fill={WOOD} /><rect x="44" y="56" width="24" height="20" rx="2" fill={WOOD} /></g><Mini x={86} y={58} s={0.7} friend="zuzu" mood="calm" /><path d="M70 40 L100 40" stroke={INK} strokeWidth="2" strokeDasharray="4 4" /></>),
  shh: (<>{ground}<Mini x={60} y={54} s={1} friend="puff" mood="calm" /><path d="M60 40 L60 66" stroke={INK} strokeWidth="4" strokeLinecap="round" /><circle cx="60" cy="68" r="5" fill={CREW.puff} stroke={INK} strokeWidth="2.5" /><path d="M86 24 q8 -6 14 0 M90 34 q8 -4 12 2" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 4" /></>),
  tell: (<>{ground}<Mini x={36} y={62} s={0.8} friend="gloop" mood="o" face="right" /><GrownUp x={88} y={48} s={0.95} /><path d="M52 34 L66 34 M60 28 L66 34 L60 40" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>),
  together: (<>{ground}<Mini x={42} y={56} s={0.78} friend="zuzu" mood="laugh" /><Mini x={78} y={56} s={0.78} friend="gloop" mood="laugh" /><path d="M58 62 Q60 58 62 62" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" /><Sparkle x={60} y={18} s={0.7} /><Sparkle x={24} y={26} s={0.5} /><Sparkle x={96} y={24} s={0.5} /></>),
  broken: (<>{ground}<g stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M18 78 L18 34 M50 78 L50 34 M70 78 L70 52 M102 78 L102 34" /><path d="M18 42 L50 42 M70 60 L102 42" strokeWidth="3.5" /><path d="M50 56 L58 64 M70 52 L62 44" strokeWidth="3" /></g><path d="M56 30 l4 -8 l4 8 Z" fill="#FFD43B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M60 26 l0 -1" stroke={INK} strokeWidth="2" /></>),
  watch: (<><Mini x={40} y={62} s={0.8} friend="bobbo" mood="o" face="right" /><path d="M58 44 L100 22 M58 50 L104 44" stroke={INK} strokeWidth="2" strokeDasharray="4 4" /><ellipse cx="96" cy="22" rx="18" ry="9" fill="#fff" stroke={INK} strokeWidth="3" /><ellipse cx="84" cy="18" rx="10" ry="7" fill="#fff" stroke={INK} strokeWidth="3" /></>),
};

/** Pictures that draw a friend: they always draw the card's own friend (content review M5). */
const WITH_FRIEND: Partial<Record<TbProp, (f: FriendId) => React.ReactNode>> = {
  hurt: (f) => (<>{ground}<Mini x={58} y={60} s={0.85} friend={f} mood="sad" /><g transform="rotate(-10 78 42)"><rect x="66" y="38" width="26" height="9" rx="4" fill="#FFE6BA" stroke={INK} strokeWidth="2.5" /></g><path d="M30 46 l-8 -4 M30 56 l-9 0 M92 58 l8 2" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  unkind: (f) => (<><Mini x={84} y={60} s={0.8} friend={f} mood="sad" /><path d="M14 16 L58 16 Q66 16 66 24 L66 38 Q66 46 58 46 L40 46 L32 54 L34 46 L22 46 Q14 46 14 38 Z" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M24 31 q4 -6 8 0 t8 0 t8 0 t8 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M70 30 L76 24 M72 40 L80 38" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></>),
  climb: (f) => (<>{ground}<g stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M28 86 L28 18 M92 86 L92 18" /><path d="M28 30 L92 30 M28 50 L92 50 M28 70 L92 70" strokeWidth="3.5" /></g><Mini x={60} y={14} s={0.55} friend={f} mood="sad" /><Sweat x={74} y={4} s={0.6} /></>),
};
/** Any scene picture (Feelings Garden's props or this world's), in a 120 × 90 box. */
export function Picture({ id, friend }: { id: Pic; friend?: FriendId }) {
  if (isGardenProp(id)) return <ScenePicture id={id} />;
  const draw = WITH_FRIEND[id as TbProp];
  if (draw) return <svg className="tb-pic-svg" viewBox="0 0 120 90" aria-hidden="true">{draw(friend ?? "bobbo")}</svg>;
  return (
    <svg className="tb-pic-svg" viewBox="0 0 120 90" aria-hidden="true">
      {TB_ART[id as TbProp] ?? TB_ART.plank}
    </svg>
  );
}
/** "Says Sorry! and runs off": a friend dashing away with motion lines. */
export function RunOff() {
  return (
    <svg className="tb-pic-svg" viewBox="0 0 120 90" aria-hidden="true">
      {ground}
      <Mini x={80} y={56} s={0.8} friend="rumble" mood="o" face="right" />
      <path d="M30 44 L56 44 M24 54 L54 54 M34 64 L56 64" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M90 22 L106 22 M100 16 L106 22 L100 28" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ---------------------------------------------------------------- feeling faces (cards)

const FACE_EYES = [
  { cx: -13, cy: -6, r: 9, s: -1 as const },
  { cx: 13, cy: -6, r: 9, s: 1 as const },
];
/** A feeling card's face: a round face with the feeling's eyes, brows, mouth and mark (the word sits under it). */
export function FeelFace({ feel }: { feel: Feel | FaceId }) {
  return (
    <svg className="tb-face-svg" viewBox="-44 -44 88 88" aria-hidden="true">
      <circle r="38" fill="#FFF3C4" stroke={INK} strokeWidth="4" />
      <Face face={feel as FaceId} eyes={FACE_EYES} mouth={{ x: 0, y: 14, s: 0.7 }} skin="#FFF3C4" cheeks={[[-22, 9], [22, 9]]} />
      {(feel === "sad" || feel === "lonely") && <Tear x={-15} y={8} s={0.7} />}
      {feel === "nervous" && <Sweat x={27} y={-18} s={0.7} />}
      {(feel === "proud" || feel === "excited") && <Sparkle x={30} y={-30} s={0.75} />}
      {feel === "angry" && <path d="M-34 -30 l6 6 M34 -30 l-6 6" stroke={INK} strokeWidth="3" strokeLinecap="round" />}
      {feel === "frustrated" && <path d="M-12 -40 q4 -8 8 0 q4 -8 8 0 q4 -8 8 0" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />}
      {feel === "disappointed" && <g fill="#fff" stroke={INK} strokeWidth="2"><circle cx="26" cy="18" r="4" /><circle cx="33" cy="12" r="2.6" /></g>}
    </svg>
  );
}

// ---------------------------------------------------------------- Good Listener vignettes

/** Two friends: the talker (left, with a speech bubble about the thing) and the listener in one of five poses. */
export function ListenArt({ pic, talker, listener }: { pic: ListenPic; talker: FriendId; listener: FriendId }) {
  const away = pic === "away";
  return (
    <svg className="tb-listen-svg" viewBox="0 0 120 90" aria-hidden="true">
      {ground}
      <path d="M8 10 L40 10 Q46 10 46 16 L46 26 Q46 32 40 32 L26 32 L20 38 L21 32 L14 32 Q8 32 8 26 L8 16 Q8 10 14 10 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
      <path d="M14 21 q3 -4 6 0 t6 0 t6 0 t6 0" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <Mini x={30} y={60} s={0.78} friend={talker} mood="o" face="right" />
      <Mini x={86} y={60} s={0.78} friend={listener} mood={pic === "over" ? "o" : "calm"} face={away ? "back" : "left"} talk={pic === "over"} />
      {pic === "nod" && <path d="M86 26 q-6 4 0 8 q6 4 0 8" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />}
      {pic === "wait" && <g fill={INK}><circle cx="78" cy="30" r="2.2" /><circle cx="86" cy="30" r="2.2" /><circle cx="94" cy="30" r="2.2" /></g>}
      {pic === "fidget" && (
        <g>
          <ellipse cx="102" cy="72" rx="8" ry="6" fill="#A8E6CF" stroke={INK} strokeWidth="2.5" />
          <path d="M112 64 l4 -3 M112 72 l5 0" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {pic === "over" && (
        <g>
          <path d="M74 10 L106 10 Q112 10 112 16 L112 26 Q112 32 106 32 L98 32 L100 38 L92 32 L80 32 Q74 32 74 26 L74 16 Q74 10 80 10 Z" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <circle cx="93" cy="21" r="6" fill="#FF6B6B" stroke={INK} strokeWidth="2" />
          <path d="M58 22 L66 18 M58 28 L68 28" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {away && (
        <g>
          <circle cx="108" cy="30" r="7" fill="#FF6B6B" stroke={INK} strokeWidth="2.5" />
          <path d="M60 50 L70 50 M58 60 L70 60 M62 70 L70 70" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- Help Signal lamps

/** A lighthouse lamp with its sign: a hand (try first), two figures (ask for help), a figure and a bright beam (right away). */
export function LampArt({ lamp, lit = false }: { lamp: Lamp; lit?: boolean }) {
  const glass = lamp === "try" ? "#FFE27A" : lamp === "ask" ? "#9FD8FF" : "#FFB08A";
  return (
    <svg className="tb-lamp-svg" viewBox="0 0 100 100" aria-hidden="true">
      {(lit || lamp === "now") && <path d="M50 30 L4 4 L4 56 Z M50 30 L96 4 L96 56 Z" fill={lamp === "now" ? "#FFE27A" : glass} opacity={lit ? 0.55 : 0.3} />}
      <rect x="30" y="14" width="40" height="34" rx="8" fill={glass} stroke={INK} strokeWidth="4" />
      <path d="M26 14 L74 14 L64 4 L36 4 Z" fill="#C1442E" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M34 48 L66 48 L70 96 L30 96 Z" fill="#fff" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 66 L68 66 M31 82 L69 82" stroke="#C1442E" strokeWidth="6" />
      <g transform="translate(50 31)">
        {lamp === "try" && <path d="M-6 6 L-6 -6 Q-6 -9 -3 -9 Q0 -9 0 -6 L0 -2 M0 -8 Q0 -11 3 -11 Q6 -11 6 -8 L6 2 Q6 10 -1 10 Q-8 10 -9 4 L-11 -1" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />}
        {lamp === "ask" && (<g><circle cx="-7" cy="-4" r="5" fill="#fff" stroke={INK} strokeWidth="2.2" /><circle cx="7" cy="-4" r="5" fill="#fff" stroke={INK} strokeWidth="2.2" /><path d="M-14 10 Q-7 0 0 10 Q7 0 14 10" fill="#fff" stroke={INK} strokeWidth="2.2" /></g>)}
        {lamp === "now" && (<g><path d="M-4 -12 C6 -12 8 -6 8 0 L8 12 L-8 12 L-8 0 C-8 -6 -6 -12 -4 -12 Z" fill={GROWN} stroke={INK} strokeWidth="2.2" /><circle cx="0" cy="-4" r="1.6" fill={INK} /><path d="M10 -10 L16 -14 M10 -2 L18 -2 M10 6 L16 10" stroke={INK} strokeWidth="2.4" strokeLinecap="round" /></g>)}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- the creek, the bridge, the sticker

export function CreekBackground() {
  return (
    <svg className="scene-bg tb-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="tb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#BFE6FF" />
          <stop offset="1" stopColor="#FFF1E8" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#tb-sky)" />
      <circle cx="1340" cy="140" r="70" fill="#FFE27A" />
      <g className="tb-cloud" fill="#fff" opacity="0.9"><ellipse cx="320" cy="150" rx="92" ry="32" /><ellipse cx="380" cy="128" rx="58" ry="34" /></g>
      <g className="tb-cloud c2" fill="#fff" opacity="0.85"><ellipse cx="960" cy="96" rx="78" ry="26" /><ellipse cx="1004" cy="80" rx="48" ry="28" /></g>
      <path d="M0 520 Q260 440 560 500 L560 900 L0 900 Z" fill="#A8DD8E" />
      <path d="M1040 500 Q1340 430 1600 500 L1600 900 L1040 900 Z" fill="#A8DD8E" />
      <path d="M0 600 Q300 560 600 610 L600 900 L0 900 Z" fill="#8BCF73" />
      <path d="M1000 610 Q1300 560 1600 600 L1600 900 L1000 900 Z" fill="#8BCF73" />
      <path d="M540 520 Q800 560 1060 520 L1120 900 L480 900 Z" fill={WATER} />
      <g className="tb-water" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.7">
        <path d="M600 640 q40 -16 80 0 t80 0" /><path d="M820 720 q40 -16 80 0 t80 0" /><path d="M640 800 q40 -16 80 0 t80 0" />
      </g>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <rect x="540" y="508" width="520" height="24" rx="6" fill={WOOD} />
        <path d="M560 532 L560 600 M1040 532 L1040 600" />
      </g>
    </svg>
  );
}

/** The bridge across the strip: one plank per solved item (progress, never a timer); Zuzu's bank left, Gloop's right. */
export function BridgePlanks({ done, total }: { done: number; total: number }) {
  const w = 300;
  const gap = 4;
  const pw = (w - 40 - gap * (total - 1)) / total;
  return (
    <svg className="tb-planks-svg" viewBox={`0 0 ${w} 40`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d="M0 40 L0 18 Q10 14 20 18 L20 40 Z" fill="#8BCF73" stroke={INK} strokeWidth="2.5" />
      <path d={`M${w} 40 L${w} 18 Q${w - 10} 14 ${w - 20} 18 L${w - 20} 40 Z`} fill="#8BCF73" stroke={INK} strokeWidth="2.5" />
      <rect x="20" y="28" width={w - 40} height="12" fill={WATER} />
      <circle cx="10" cy="11" r="7" fill={CREW.zuzu} stroke={INK} strokeWidth="2.5" />
      <circle cx={w - 10} cy="11" r="7" fill={CREW.gloop} stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: total }, (_, i) => {
        const x = 20 + i * (pw + gap);
        return i < done ? (
          <rect key={i} className="tb-plank is-in" x={x} y="16" width={pw} height="12" rx="2.5" fill={i === Math.floor(total / 2) - 1 || i === Math.floor(total / 2) ? "#E0A068" : WOOD} stroke={INK} strokeWidth="2.5" />
        ) : (
          <rect key={i} className="tb-plank" x={x} y="16" width={pw} height="12" rx="2.5" fill="none" stroke={INK} strokeOpacity="0.4" strokeWidth="2" strokeDasharray="4 3" />
        );
      })}
    </svg>
  );
}

/** Bridge Builder sticker: a little wooden footbridge with a heart-shaped middle plank. */
export function BridgeSticker() {
  return (
    <svg viewBox="0 0 240 240" className="sticker-svg" role="img" aria-label="Bridge Builder sticker: a little wooden footbridge with a heart-shaped middle plank">
      <circle cx="120" cy="120" r="112" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="100" fill="#EAF6FF" />
      <path d="M20 150 Q120 128 220 150 L220 200 Q120 230 20 200 Z" fill={WATER} />
      <path d="M48 176 q20 -10 40 0 M140 186 q20 -10 40 0" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M30 150 Q120 96 210 150" fill="none" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <path d="M30 150 Q120 96 210 150" fill="none" stroke={WOOD} strokeWidth="4" strokeLinecap="round" />
      {[-4, -3, -2, 2, 3, 4].map((k) => {
        const x = 120 + k * 20;
        const y = 150 - 54 * (1 - ((x - 120) / 90) ** 2) + 14;
        return <rect key={k} x={x - 9} y={y - 8} width="18" height="16" rx="3" fill={WOOD} stroke={INK} strokeWidth="4" />;
      })}
      <g transform="translate(120 112)">
        <path d="M0 22 C-26 4 -26 -16 -11 -16 C-4 -16 0 -10 0 -6 C0 -10 4 -16 11 -16 C26 -16 26 4 0 22 Z" fill="#E0A068" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M-12 -2 L12 -2 M-8 8 L8 8" stroke={WOOD_D} strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(36 116)"><ellipse cx="-10" cy="-20" rx="8" ry="10" fill={PEACH} stroke={INK} strokeWidth="3" transform="rotate(-25 -10 -20)" /><ellipse cx="10" cy="-20" rx="8" ry="10" fill={PEACH} stroke={INK} strokeWidth="3" transform="rotate(25 10 -20)" /><path d="M0 -18 C18 -18 24 -6 24 4 C24 14 16 18 0 18 C-16 18 -24 14 -24 4 C-24 -6 -18 -18 0 -18 Z" fill={PEACH} stroke={INK} strokeWidth="3.5" /><circle cx="-7" cy="-2" r="2.6" fill={INK} /><circle cx="7" cy="-2" r="2.6" fill={INK} /><ellipse cx="0" cy="5" rx="4.5" ry="3" fill={PLUM} /></g>
      <Sparkle x={196} y={64} s={0.9} /><Sparkle x={58} y={58} s={0.7} />
    </svg>
  );
}

/** The prompt pill's icon: always a neutral plank (never a face, feeling or idea card: it must not give the answer). */
export function TbObject(_p: { kind: string }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" className="tb-icon">
      <rect x="6" y="22" width="48" height="16" rx="4" fill={WOOD} stroke={INK} strokeWidth="3.5" />
      <path d="M18 26 l0 8 M30 26 l0 8 M42 26 l0 8" stroke={WOOD_D} strokeWidth="2.5" />
    </svg>
  );
}
export function NoBasket() {
  return <svg viewBox="0 0 10 10" aria-hidden="true" />;
}
/** A thought bubble holding a picture (what a friend wanted or likes). */
export function ThoughtBubble({ pic }: { pic: Pic }) {
  return (
    <span className="tb-thought">
      <span className="tb-thought-pic"><Picture id={pic} /></span>
      <span className="tb-thought-dot d1" aria-hidden="true" />
      <span className="tb-thought-dot d2" aria-hidden="true" />
    </span>
  );
}
