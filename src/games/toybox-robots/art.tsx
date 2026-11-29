import { CREW, INK } from "../../characters/palette";
import { PIECES, moveOf, pieceOf, type Dir, type Move, type Piece, type Shape } from "./generator";

/**
 * Original art for Toggle's Toybox Robots. Critter Crew style: ink outlines, flat bright fills, soft white highlights.
 * The robot is a little sky-blue tin wind-up toy (a key on its back, one antenna bulb, round feet) — deliberately
 * unlike Toggle's lime command blocks so the two never get confused. Party pieces are drawn to exact boxes so the robot
 * can stack them in ANY order (the stack the child programmed, silly or not). Arrow cards match Garden Path's lime
 * cards, so the hand-off looks familiar. No text in the art except the sticker rim.
 */
export const TR = {
  wall: "#FFF1DC",
  wallStripe: "#FFE6C2",
  shelf: "#D9A066",
  shelfDeep: "#A86E36",
  floor: "#F7D9A8",
  rug: "#8FD3C8",
  rugDeep: "#5DB5A8",
  rugLight: "#C9EDE7",
  robot: "#5BB8F5",
  robotLight: "#A9DCFB",
  robotDeep: "#2F86C7",
  bulb: "#FFD43B",
  lime: "#A8D83F",
  limeDeep: "#7DAF22",
  block: "#F2545B",
  blockDeep: "#B8323A",
} as const;
const W = 3.5; // ink stroke in the 100-unit stacking box

// ---------------------------------------------------------------- the robot

export type Pose = "idle" | Move | "carry" | "think" | "happy" | "sit";

/** The wind-up robot, in a 120 × 140 box. `holding` is drawn above the hands in carry pose. */
export function Robot({ pose = "idle", holding, label }: { pose?: Pose; holding?: React.ReactNode; label?: string }) {
  const arm = (side: "l" | "r") => {
    const sx = side === "l" ? 30 : 90;
    // rotation of each arm around its shoulder, per pose (0 = hanging down)
    const rot: Record<Pose, [number, number]> = {
      idle: [10, -10], clap: [-58, 58], spin: [85, -85], wave: [10, -150], jump: [45, -45], beep: [14, -14], carry: [-88, 88], think: [10, -128], happy: [148, -148], sit: [30, -30],
    };
    const r = rot[pose][side === "l" ? 0 : 1];
    return (
      <g className={`tr-arm tr-arm-${side}`} transform={`rotate(${r} ${sx} 74)`}>
        <rect x={sx - 5} y="72" width="10" height="28" rx="5" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
        <circle cx={sx} cy="102" r="7.5" fill={TR.robotLight} stroke={INK} strokeWidth="4" />
      </g>
    );
  };
  const sit = pose === "sit";
  const up = pose === "jump" ? -12 : sit ? 10 : 0;
  return (
    <svg viewBox="0 0 120 140" className={`tr-robot-art is-${pose}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* floor shadow */}
      <ellipse cx="60" cy="134" rx={pose === "jump" ? 22 : 30} ry="4.5" fill={INK} opacity="0.14" />
      <g transform={`translate(0 ${up})`}>
        {/* wind-up key behind the body */}
        <g className="tr-key">
          <rect x="88" y="78" width="14" height="6" rx="3" fill={TR.bulb} stroke={INK} strokeWidth="3.5" />
          <path d="M102 70 Q114 70 114 81 Q114 92 102 92 Q108 81 102 70 Z" fill={TR.bulb} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </g>
        {/* legs and round feet */}
        {sit ? (
          <g>
            <ellipse cx="44" cy="122" rx="12" ry="7" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
            <ellipse cx="76" cy="122" rx="12" ry="7" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
          </g>
        ) : (
          <g className="tr-legs">
            <rect x="44" y="104" width="10" height="16" rx="4" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
            <rect x="66" y="104" width="10" height="16" rx="4" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
            <ellipse cx="48" cy="124" rx="12" ry="7" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
            <ellipse cx="72" cy="124" rx="12" ry="7" fill={TR.robotDeep} stroke={INK} strokeWidth="4" />
          </g>
        )}
        {/* body with a chest panel */}
        <rect x="32" y="66" width="56" height="42" rx="12" fill={TR.robot} stroke={INK} strokeWidth="4.5" />
        <rect x="44" y="76" width="32" height="20" rx="6" fill={TR.robotLight} stroke={INK} strokeWidth="3" />
        <circle cx="52" cy="86" r="3.5" fill={CREW.puff} stroke={INK} strokeWidth="2" />
        <circle cx="60" cy="86" r="3.5" fill={TR.bulb} stroke={INK} strokeWidth="2" />
        <circle cx="68" cy="86" r="3.5" fill={CREW.hoot} stroke={INK} strokeWidth="2" />
        {/* head */}
        <g className="tr-head" transform={pose === "think" ? "rotate(-10 60 46)" : undefined}>
          <path d="M60 24 V12" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          {pose === "beep" && <circle cx="60" cy="9" r="12" fill="#FFF2B0" opacity="0.9" />}
          <circle className="tr-bulb" cx="60" cy="9" r="6.5" fill={TR.bulb} stroke={INK} strokeWidth="3.5" />
          <rect x="30" y="24" width="60" height="42" rx="16" fill={TR.robotLight} stroke={INK} strokeWidth="4.5" />
          <rect x="24" y="38" width="7" height="14" rx="3" fill={TR.robotDeep} stroke={INK} strokeWidth="3" />
          <rect x="89" y="38" width="7" height="14" rx="3" fill={TR.robotDeep} stroke={INK} strokeWidth="3" />
          {sit ? (
            <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none">
              <path d="M42 42 Q47 38 52 42" />
              <path d="M68 42 Q73 38 78 42" />
            </g>
          ) : (
            <g>
              <circle cx="47" cy="42" r="7" fill="#fff" stroke={INK} strokeWidth="3" />
              <circle cx="73" cy="42" r="7" fill="#fff" stroke={INK} strokeWidth="3" />
              <circle className="tr-pupil" cx={pose === "think" ? 49 : 48} cy={pose === "think" ? 40 : 43} r="3.2" fill={INK} />
              <circle className="tr-pupil" cx={pose === "think" ? 75 : 74} cy={pose === "think" ? 40 : 43} r="3.2" fill={INK} />
            </g>
          )}
          {pose === "think" || sit ? (
            <path d="M52 56 Q60 53 68 57" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          ) : (
            <path d="M50 54 Q60 62 70 54" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          )}
          <path d="M36 32 Q40 27 48 27" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.7" />
        </g>
        {/* arms in front of the body, so every move reads (clapping hands meet over the chest; a wave clears the head) */}
        {pose !== "carry" && arm("l")}
        {pose !== "carry" && arm("r")}
        {/* carry: both arms reach forward under what it holds */}
        {pose === "carry" && (
          <g>
            <rect x="26" y="70" width="10" height="24" rx="5" fill={TR.robotDeep} stroke={INK} strokeWidth="4" transform="rotate(-70 31 74)" />
            <rect x="84" y="70" width="10" height="24" rx="5" fill={TR.robotDeep} stroke={INK} strokeWidth="4" transform="rotate(70 89 74)" />
          </g>
        )}
        {holding && <g className="tr-holding">{holding}</g>}
        {/* move marks (they explain the move in a still picture too) */}
        {pose === "clap" && <path d="M46 80 L38 74 M60 76 V66 M74 80 L82 74" stroke={INK} strokeWidth="3.5" strokeLinecap="round" className="tr-marks" />}
        {pose === "spin" && (
          <g className="tr-marks" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round">
            <path d="M16 96 Q8 70 22 50" />
            <path d="M16 50 L22 50 L22 56" />
            <path d="M104 50 Q112 76 98 96" />
            <path d="M104 96 L98 96 L98 90" />
          </g>
        )}
        {pose === "jump" && <path d="M40 138 H52 M56 140 H66 M70 138 H80" stroke={INK} strokeWidth="3" strokeLinecap="round" className="tr-marks" transform="translate(0 -4)" />}
        {pose === "beep" && (
          <g className="tr-marks" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round">
            <path d="M76 4 Q82 9 76 14" />
            <path d="M82 0 Q91 9 82 18" />
            <path d="M44 4 Q38 9 44 14" />
            <path d="M38 0 Q29 9 38 18" />
          </g>
        )}
        {pose === "wave" && <path d="M98 26 Q104 20 100 12 M106 32 Q114 24 110 14" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" className="tr-marks" />}
        {pose === "think" && (
          <g className="tr-marks">
            <circle cx="102" cy="20" r="12" fill="#fff" stroke={INK} strokeWidth="3" />
            <path d="M98 16 Q98 11 102 11 Q107 11 107 15 Q107 18 102 20 V22" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            <circle cx="102" cy="27" r="1.8" fill={INK} />
          </g>
        )}
        {sit && (
          <g className="tr-marks" fill={TR.bulb} stroke={INK} strokeWidth="2">
            <path d="M24 30 l3 6 l6 1 l-5 4 l1 6 l-5 -3 l-5 3 l1 -6 l-5 -4 l6 -1 Z" />
            <path d="M96 26 l2.5 5 l5 1 l-4 3.5 l1 5 l-4.5 -2.5 l-4.5 2.5 l1 -5 l-4 -3.5 l5 -1 Z" />
          </g>
        )}
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- party pieces (each drawn in its own w × h box)

function PieceShape({ piece }: { piece: Piece }) {
  const { w, h } = PIECES[piece];
  switch (piece) {
    case "cone":
      return (
        <g>
          <path d={`M2 6 H${w - 2} L${w / 2} ${h - 2} Z`} fill="#E8A657" stroke={INK} strokeWidth={W} strokeLinejoin="round" />
          <path d={`M10 14 L${w / 2 + 6} ${h - 14} M${w - 10} 14 L${w / 2 - 6} ${h - 14} M18 6 L${w / 2 + 10} 30 M${w - 18} 6 L${w / 2 - 10} 30`} stroke="#B9772F" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="1.5" y="2" width={w - 3} height="8" rx="4" fill="#F0BC74" stroke={INK} strokeWidth={W} />
        </g>
      );
    case "scoop":
      return (
        <g>
          <path d={`M4 ${h - 8} C2 12 14 2 ${w / 2} 2 C${w - 14} 2 ${w - 2} 12 ${w - 4} ${h - 8} Q${w - 10} ${h - 2} ${w - 16} ${h - 8} Q${w - 22} ${h} ${w / 2} ${h - 8} Q22 ${h} 16 ${h - 8} Q10 ${h - 2} 4 ${h - 8} Z`} fill="#FF9FC0" stroke={INK} strokeWidth={W} strokeLinejoin="round" />
          <path d="M14 14 Q18 8 26 7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case "cherry":
      return (
        <g>
          <path d={`M${w / 2} 14 Q${w / 2 + 2} 6 ${w - 3} 2`} fill="none" stroke="#5E8C2A" strokeWidth="3" strokeLinecap="round" />
          <circle cx={w / 2} cy={h - 9} r="8.5" fill="#E2323F" stroke={INK} strokeWidth={W} />
          <circle cx={w / 2 - 3} cy={h - 12} r="2.2" fill="#fff" opacity="0.85" />
        </g>
      );
    case "plate":
      return (
        <g>
          <path d={`M2 3 H${w - 2} Q${w - 8} ${h - 1} ${w / 2} ${h - 1} Q8 ${h - 1} 2 3 Z`} fill="#fff" stroke={INK} strokeWidth={W} strokeLinejoin="round" />
          <path d={`M14 4.5 H${w - 14}`} stroke="#9ED7F5" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "bread":
      return (
        <g>
          <rect x="2" y="2" width={w - 4} height={h - 4} rx="7" fill="#E9B26B" stroke={INK} strokeWidth={W} />
          <rect x="7" y="5.5" width={w - 14} height={h - 11} rx="4" fill="#FBE3B5" />
        </g>
      );
    case "cheese":
      return (
        <g>
          <path d={`M2 2 H${w - 2} V${h - 5} Q${w - 6} ${h - 1} ${w - 10} ${h - 5} H10 Q6 ${h - 1} 2 ${h - 5} Z`} fill="#FFD43B" stroke={INK} strokeWidth={W} strokeLinejoin="round" />
          <circle cx="20" cy="6" r="1.8" fill="#E0A800" />
          <circle cx={w / 2} cy="7" r="2" fill="#E0A800" />
          <circle cx={w - 22} cy="6" r="1.6" fill="#E0A800" />
        </g>
      );
    case "big":
    case "mid":
    case "small": {
      const fill = piece === "big" ? "#F2545B" : piece === "mid" ? "#4D96FF" : "#6BCB77";
      const studs = piece === "big" ? 3 : piece === "mid" ? 2 : 1;
      return (
        <g>
          <rect x="2" y="2" width={w - 4} height={h - 4} rx="5" fill={fill} stroke={INK} strokeWidth={W} />
          <rect x="7" y="6" width={w - 14} height={h - 12} rx="3" fill="#fff" opacity="0.28" />
          {/* toy studs on top (shape tells the blocks apart as well as size) */}
          {Array.from({ length: studs }, (_, i) => (
            <circle key={i} cx={(w / (studs + 1)) * (i + 1)} cy={h / 2} r="3.4" fill="#fff" stroke={INK} strokeWidth="2" />
          ))}
        </g>
      );
    }
    case "star":
      return (
        <path
          d="M18 2 L22.5 12.5 L34 13.5 L25.3 21 L28 32 L18 26 L8 32 L10.7 21 L2 13.5 L13.5 12.5 Z"
          fill={TR.bulb}
          stroke={INK}
          strokeWidth={W}
          strokeLinejoin="round"
        />
      );
    case "cake":
      return (
        <g>
          <rect x="2" y="4" width={w - 4} height={h - 6} rx="6" fill="#F7C8A0" stroke={INK} strokeWidth={W} />
          <path d={`M4 ${h / 2 + 2} H${w - 4}`} stroke="#E28AA8" strokeWidth="4" />
          <path d={`M4 ${h / 2 + 2} H${w - 4}`} stroke={INK} strokeWidth="1.2" opacity="0.35" />
          {[14, 30, 46, 60].map((x) => <circle key={x} cx={x} cy={h - 9} r="2" fill="#E28AA8" />)}
        </g>
      );
    case "icing":
      return (
        <g>
          <path d={`M2 3 H${w - 2} V8 Q${w - 6} 14 ${w - 10} 8 Q${w - 16} 13 ${w - 22} 8 Q${w / 2} 14 ${w / 2 - 6} 8 Q24 13 18 8 Q12 14 8 8 Q4 12 2 8 Z`} fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          {[12, 26, 40, 54, 64].map((x, i) => <rect key={x} x={x} y="3.5" width="4" height="2" rx="1" fill={["#FF8FB1", "#4D96FF", "#FFD43B", "#6BCB77", "#8E6CEF"][i]} />)}
        </g>
      );
    case "candle":
      return (
        <g>
          <path d={`M${w / 2} 2 Q${w / 2 + 4} 6 ${w / 2} 10 Q${w / 2 - 4} 6 ${w / 2} 2 Z`} fill="#FFB238" stroke={INK} strokeWidth="2" />
          <rect x="2" y="11" width={w - 4} height={h - 13} rx="3" fill="#8E6CEF" stroke={INK} strokeWidth="3" />
          <path d={`M3 18 L${w - 3} 15 M3 26 L${w - 3} 23`} stroke="#fff" strokeWidth="2.2" opacity="0.8" />
        </g>
      );
  }
}

/**
 * Card views for the flat pieces: a plate, a slice of bread, a slice of cheese and icing are thin from the side (how
 * the robot stacks them), so their cards show them the way children recognise them (from above / face on).
 */
function CardView({ piece }: { piece: Piece }) {
  switch (piece) {
    case "plate":
      return (
        <svg viewBox="0 0 100 100" className="tr-piece-art" aria-hidden="true">
          <ellipse cx="50" cy="56" rx="44" ry="24" fill="#fff" stroke={INK} strokeWidth="4.5" />
          <ellipse cx="50" cy="54" rx="28" ry="13" fill="#EAF6FD" stroke="#9ED7F5" strokeWidth="3" />
          <path d="M18 50 Q24 40 36 37" stroke="#9ED7F5" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case "bread":
      return (
        <svg viewBox="0 0 100 100" className="tr-piece-art" aria-hidden="true">
          <path d="M20 86 V44 C8 40 8 16 30 14 C38 10 62 10 70 14 C92 16 92 40 80 44 V86 Z" fill="#E9B26B" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M28 80 V40 C18 36 18 22 34 21 C42 18 58 18 66 21 C82 22 82 36 72 40 V80 Z" fill="#FBE3B5" />
        </svg>
      );
    case "cheese":
      return (
        <svg viewBox="0 0 100 100" className="tr-piece-art" aria-hidden="true">
          <rect x="14" y="18" width="72" height="64" rx="6" fill="#FFD43B" stroke={INK} strokeWidth="4.5" />
          <circle cx="34" cy="38" r="7" fill="#E0A800" />
          <circle cx="62" cy="34" r="5" fill="#E0A800" />
          <circle cx="56" cy="62" r="8" fill="#E0A800" />
          <circle cx="30" cy="66" r="4" fill="#E0A800" />
        </svg>
      );
    case "icing":
      return (
        <svg viewBox="0 0 100 100" className="tr-piece-art" aria-hidden="true">
          <path d="M12 60 Q10 40 30 40 Q34 22 52 26 Q70 18 76 38 Q92 40 88 60 Q86 72 76 66 Q72 80 62 70 Q54 84 46 70 Q36 80 32 68 Q18 76 12 60 Z" fill="#fff" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
          {[[34, 50, "#FF8FB1"], [50, 40, "#4D96FF"], [62, 54, "#FFD43B"], [44, 58, "#6BCB77"], [70, 46, "#8E6CEF"]].map(([x, y, c], i) => <rect key={i} x={x as number} y={y as number} width="7" height="3.5" rx="1.7" fill={c as string} transform={`rotate(${i * 37} ${x} ${y})`} />)}
        </svg>
      );
    default:
      return null;
  }
}

/** One piece as a card picture (flat pieces get a face-on view; the rest are drawn as the robot stacks them). */
export function PieceArt({ piece }: { piece: Piece }) {
  if (piece === "plate" || piece === "bread" || piece === "cheese" || piece === "icing") return <CardView piece={piece} />;
  const { w, h } = PIECES[piece];
  const s = Math.max(w, h) + 8;
  return (
    <svg viewBox={`${-(s - w) / 2} ${-(s - h) / 2} ${s} ${s}`} className="tr-piece-art" aria-hidden="true">
      <PieceShape piece={piece} />
    </svg>
  );
}

/**
 * A stack of pieces, built bottom-first in exactly the order given (silly orders make silly stacks). `shown` limits how
 * many are on the table yet (the robot's build animation); `ghost` draws the rest as faint outlines.
 */
export function StackArt({ pieces, shown, ghost = false, className = "" }: { pieces: readonly Piece[]; shown?: number; ghost?: boolean; className?: string }) {
  const total = Math.max(120, pieces.reduce((a, p) => a + PIECES[p].h, 0) + 10);
  let y = total - 4;
  const placed = pieces.map((p, i) => {
    const { w, h } = PIECES[p];
    y -= h;
    return { p, x: (100 - w) / 2, y, i };
  });
  const n = shown ?? pieces.length;
  return (
    <svg viewBox={`0 0 100 ${total}`} className={`tr-stack-art ${className}`} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      <ellipse cx="50" cy={total - 3} rx="44" ry="3" fill={INK} opacity="0.12" />
      {placed.map(({ p, x, y: py, i }) =>
        i < n ? (
          <g key={i} transform={`translate(${x} ${py})`} className="tr-stack-piece">
            <PieceShape piece={p} />
          </g>
        ) : ghost ? (
          <g key={i} transform={`translate(${x} ${py})`} opacity="0.18">
            <PieceShape piece={p} />
          </g>
        ) : null,
      )}
    </svg>
  );
}

/** The finished-picture frame: a pinned photo of what the robot should build. */
export function GoalFrame({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <span className="tr-goal-frame" aria-hidden="true">
      <svg viewBox="0 0 40 20" className="tr-goal-pin"><circle cx="20" cy="10" r="7" fill={CREW.puff} stroke={INK} strokeWidth="3" /></svg>
      <StackArt pieces={pieces} />
    </span>
  );
}

// ---------------------------------------------------------------- moves (dance and remote cards)

/** A move card: the robot in that pose (pose marks explain the move without words). */
export const MOVE_TINT: Record<Move, string> = { clap: "#FFE58A", spin: "#D9CCFF", wave: "#FFC9DA", jump: "#C8F0C2", beep: "#BFE3FF" };
/** A bold symbol per move (corner badge), so moves differ by shape and not only by the robot's arms or colour. */
function MoveGlyph({ move }: { move: Move }) {
  const k = { fill: "none", stroke: INK, strokeWidth: 4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (move) {
    case "clap":
      return <g {...k}><path d="M-7 8 V-6 Q-7 -10 -3 -10 Q1 -10 1 -6 V6" /><path d="M7 8 V-6 Q7 -10 3 -10" /><path d="M-12 -12 L-15 -16 M12 -12 L15 -16 M0 -14 V-18" strokeWidth={3} /></g>;
    case "spin":
      return <g {...k}><path d="M9 -6 A11 11 0 1 0 10 6" /><path d="M4 -10 L10 -6 L12 -13" /></g>;
    case "wave":
      return <g {...k}><path d="M-12 0 Q-6 -10 0 0 Q6 10 12 0" /><path d="M-12 8 Q-6 -2 0 8 Q6 18 12 8" strokeWidth={3} opacity={0.6} /></g>;
    case "jump":
      return <g {...k}><path d="M0 12 V-10 M-8 -2 L0 -11 L8 -2" /><path d="M-10 14 H10" strokeWidth={3} /></g>;
    case "beep":
      return <g {...k}><path d="M-12 -4 H-6 L1 -10 V10 L-6 4 H-12 Z" fill={INK} strokeWidth={2.5} /><path d="M5 -5 Q9 0 5 5 M9 -9 Q15 0 9 9" /></g>;
  }
}
export function MoveArt({ move }: { move: Move }) {
  return (
    <svg viewBox="0 0 120 140" className="tr-move-art" aria-hidden="true">
      <circle cx="60" cy="74" r="56" fill={MOVE_TINT[move]} />
      <svg x="0" y="0" width="120" height="140"><Robot pose={move} /></svg>
      <g transform="translate(101 121)">
        <circle r="18" fill="#fff" stroke={INK} strokeWidth="3.5" />
        <MoveGlyph move={move} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- arrow cards (Garden Path's lime cards)

const ROT: Record<Dir, number> = { r: 0, d: 90, l: 180, u: 270 };
export function ArrowArt({ d, ghost = false }: { d: Dir; ghost?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className="tr-arrow-art" aria-hidden="true">
      <rect x="6" y="6" width="88" height="88" rx="24" fill={ghost ? "#F4FBE4" : TR.lime} stroke={INK} strokeWidth="4" strokeDasharray={ghost ? "8 6" : undefined} />
      {!ghost && <path d="M18 30 C20 20 28 15 38 14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.6" />}
      <g transform={`rotate(${ROT[d]} 50 50)`}>
        <path d="M20 41 L52 41 L52 25 L81 50 L52 75 L52 59 L20 59 Z" fill={ghost ? TR.limeDeep : "#fff"} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" opacity={ghost ? 0.7 : 1} />
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- remote control

export const SHAPE_FILL: Record<Shape, string> = { star: "#FFD43B", heart: "#FF7BA6", circle: "#4D96FF" };
export function ShapeIcon({ shape, size = 100 }: { shape: Shape; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size === 100 ? undefined : size} className="tr-shape-art" aria-hidden="true">
      {shape === "star" && <path d="M50 10 L61 37 L90 39 L67 57 L75 86 L50 70 L25 86 L33 57 L10 39 L39 37 Z" fill={SHAPE_FILL.star} stroke={INK} strokeWidth="6" strokeLinejoin="round" />}
      {shape === "heart" && <path d="M50 86 C20 64 8 48 12 32 C16 16 38 12 50 30 C62 12 84 16 88 32 C92 48 80 64 50 86 Z" fill={SHAPE_FILL.heart} stroke={INK} strokeWidth="6" strokeLinejoin="round" />}
      {shape === "circle" && <circle cx="50" cy="50" r="36" fill={SHAPE_FILL.circle} stroke={INK} strokeWidth="6" />}
      <path d={shape === "circle" ? "M30 38 Q34 26 46 22" : "M32 40 Q36 30 44 28"} stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

// ---------------------------------------------------------------- the party rug

export function CakeArt() {
  return (
    <svg viewBox="0 0 100 92" className="tr-cake-art" aria-hidden="true">
      <g transform="translate(2 82) scale(1)"><PieceShape piece="plate" /></g>
      <g transform="translate(15 44)"><PieceShape piece="cake" /></g>
      <g transform="translate(13 32)"><PieceShape piece="icing" /></g>
      <g transform="translate(43 2)"><PieceShape piece="candle" /></g>
    </svg>
  );
}
export function ToyBlockArt() {
  return (
    <svg viewBox="0 0 100 100" className="tr-block-art" aria-hidden="true">
      <path d="M16 34 L34 18 H86 L68 34 Z" fill="#FF8A8F" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M68 34 L86 18 V70 L68 86 Z" fill={TR.blockDeep} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <rect x="16" y="34" width="52" height="52" rx="4" fill={TR.block} stroke={INK} strokeWidth="5" />
      <rect x="25" y="43" width="34" height="34" rx="6" fill="#fff" stroke={INK} strokeWidth="3.5" />
      <circle cx="42" cy="60" r="8" fill={TR.bulb} stroke={INK} strokeWidth="3" />
    </svg>
  );
}
export function FootprintArt({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 40 40" className="tr-foot-art" aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="#FFF3BF" stroke="#9A6E00" strokeWidth="3" />
      <text x="20" y="26.5" textAnchor="middle" fontSize="18" fill={INK} style={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>{n}</text>
    </svg>
  );
}

// ---------------------------------------------------------------- scene background

export function ToyBackground() {
  return (
    <svg className="scene-bg tr-bg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1200" height="800" fill={TR.wall} />
      {Array.from({ length: 13 }, (_, i) => <rect key={i} x={i * 100} y="0" width="50" height="560" fill={TR.wallStripe} />)}
      {/* party bunting */}
      <path d="M0 70 Q300 140 600 80 Q900 20 1200 90" fill="none" stroke={INK} strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 50 + i * 100;
        const t = x < 600 ? x / 600 : (x - 600) / 600;
        const y = x < 600 ? (1 - t) ** 2 * 70 + 2 * (1 - t) * t * 140 + t * t * 80 : (1 - t) ** 2 * 80 + 2 * (1 - t) * t * 20 + t * t * 90;
        const fills = [CREW.puff, CREW.sparkle, CREW.gloop, CREW.zuzu, CREW.bobbo, CREW.rumble];
        return <path key={i} className="tr-flag" d={`M${x - 26} ${y} L${x + 26} ${y} L${x} ${y + 48} Z`} fill={fills[i % fills.length]} stroke={INK} strokeWidth="4" strokeLinejoin="round" />;
      })}
      {/* toy shelf */}
      <rect x="80" y="250" width="300" height="20" rx="6" fill={TR.shelf} stroke={INK} strokeWidth="5" />
      <rect x="820" y="230" width="300" height="20" rx="6" fill={TR.shelf} stroke={INK} strokeWidth="5" />
      <g transform="translate(110 186)"><PieceArtInline piece="big" /></g>
      <g transform="translate(200 196)"><circle cx="30" cy="30" r="28" fill={CREW.rumble} stroke={INK} strokeWidth="5" /><path d="M8 26 Q30 40 52 26" stroke="#fff" strokeWidth="5" fill="none" /></g>
      <g transform="translate(290 170)"><rect x="0" y="20" width="60" height="60" rx="10" fill={CREW.hoot} stroke={INK} strokeWidth="5" /><circle cx="30" cy="20" r="14" fill={TR.bulb} stroke={INK} strokeWidth="5" /></g>
      <svg x="850" y="125" width="96" height="112"><Robot pose="idle" /></svg>
      <g transform="translate(980 166)"><rect x="0" y="0" width="90" height="64" rx="10" fill={CREW.zuzu} stroke={INK} strokeWidth="5" /><circle cx="22" cy="64" r="12" fill={INK} /><circle cx="68" cy="64" r="12" fill={INK} /></g>
      {/* floor and the toybox */}
      <rect y="560" width="1200" height="240" fill={TR.floor} />
      <path d="M0 560 H1200" stroke={INK} strokeWidth="5" opacity="0.35" />
      <ellipse cx="600" cy="690" rx="520" ry="80" fill={TR.rug} opacity="0.55" />
      <g transform="translate(40 560)">
        <rect x="0" y="0" width="190" height="120" rx="14" fill={CREW.bobbo} stroke={INK} strokeWidth="6" />
        <rect x="-8" y="-24" width="206" height="34" rx="12" fill="#FFB86B" stroke={INK} strokeWidth="6" />
        <circle cx="95" cy="60" r="20" fill={TR.bulb} stroke={INK} strokeWidth="5" />
      </g>
    </svg>
  );
}
function PieceArtInline({ piece }: { piece: Piece }) {
  return <g transform="scale(1.6)"><PieceShape piece={piece} /></g>;
}

/** Prompt-pill icon per item kind (objectKind): the routine, the rug, the dance, the remote, the cake. */
export function ToyIcon({ kind }: { kind: string }) {
  switch (kind) {
    case "cone":
      return <PieceArt piece="scoop" />;
    case "sandwich":
      return <PieceArt piece="bread" />;
    case "tower":
      return <PieceArt piece="big" />;
    case "cake":
      return <CakeArt />;
    case "rug":
    case "dance":
      return <Robot pose={kind === "dance" ? "wave" : "idle"} />;
    case "remote":
      return <ShapeIcon shape="star" />;
    default:
      if (kind.startsWith("piece~")) return <PieceArt piece={pieceOf(kind)} />;
      if (kind.startsWith("move~")) return <MoveArt move={moveOf(kind)} />;
      return <Robot />;
  }
}

export function NoBasket() {
  return <span aria-hidden="true" />;
}

/** Sticker: "Robot Coder" — the robot holding up an arrow card, on a cog-edged badge. */
export function RobotCoderSticker() {
  const cogs = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <rect key={i} x={120 - 12} y={22} width="24" height="26" rx="5" fill={TR.robot} stroke={INK} strokeWidth="5" transform={`rotate(${(a * 180) / Math.PI} 120 128)`} />;
  });
  return (
    <svg viewBox="0 0 240 240" className="sticker-art" role="img" aria-label="Robot Coder sticker: the wind-up robot holding up a lime arrow card, on a cog-shaped badge">
      {cogs}
      <circle cx="120" cy="128" r="92" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="128" r="80" fill="#E6F4FD" />
      <svg x="50" y="56" width="120" height="140"><Robot pose="happy" /></svg>
      <g transform="rotate(12 171 77)"><svg x="140" y="46" width="62" height="62" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="24" fill={TR.lime} stroke={INK} strokeWidth="6" /><path d="M20 41 L52 41 L52 25 L81 50 L52 75 L52 59 L20 59 Z" fill="#fff" stroke={INK} strokeWidth="6" strokeLinejoin="round" /></svg></g>
      <path d="M40 196 L200 196 L212 222 L190 220 L120 230 L50 220 L28 222 Z" fill={CREW.zuzu} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <text x="120" y="219" textAnchor="middle" fontSize="20" fill="#fff" letterSpacing="1.2" style={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>ROBOT CODER</text>
    </svg>
  );
}
