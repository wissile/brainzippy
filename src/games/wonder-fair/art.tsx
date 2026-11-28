import { CREW, INK } from "../../characters/palette";
import type { ReactNode } from "react";
import {
  CHIME_LENGTHS, type Instrument, type LightClass, type PitchProp, type Puppet, type TicketStall, type WagonColour, LOADS, WAGON_COLOURS,
  changeOf, chimeLength, materialOf, parseInstrument, parseKey, parsePitch, parseShade, thingOf,
} from "./generator";

/**
 * Original art for Dabble's Wonder Fair. Critter Crew style: ink outlines, flat bright fills, soft white highlights.
 * Every experiment is drawn so the given that matters is visible without sound or text: push arrows by length, ramp
 * heights, sandbags, wiggle lines on what is shaking, pitch by size / thickness / length / tightness (and, once
 * answered, notes drawn high or low), dark shadows, beams of light, before → after cards. No text in the art except
 * the sticker rim and the two material tags on the magnet ticket (steel / aluminium), which can't be seen by eye.
 */
export const WF = {
  sky: "#9FDcff", skyLow: "#FFE7B8", grass: "#8ED081", grassDeep: "#64B45A", track: "#F4DDB2", trackLine: "#D9B57A",
  red: "#FF6B6B", redDeep: "#D9474F", yellow: "#FFD43B", yellowDeep: "#E2A800", blue: "#4D96FF", teal: "#2EC4B6",
  wood: "#E7A86A", woodDeep: "#B9763F", metal: "#C9D3DC", metalDeep: "#8C9AA8", glass: "#D9F3FF", sand: "#C99A5B",
  shadow: "#3A3350", paper: "#FFFDF8", ice: "#CFF3FF", juice: "#FF8A3D", choc: "#8B5A3C", chocDeep: "#5E3A24", copper: "#D9824B",
} as const;
export const WAGON_FILL: Record<WagonColour, string> = { red: "#FF6B6B", blue: "#4D96FF", green: "#5BC46A", purple: "#8E6CEF" };
const SW = 4; // standard ink stroke

// ---------------------------------------------------------------- scene

export function FairBackground() {
  return (
    <svg className="scene-bg bg wf-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="wf-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8FD3FF" /><stop offset="0.6" stopColor="#CDEFFF" /><stop offset="1" stopColor="#FFF1CF" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#wf-sky)" />
      <circle cx="1330" cy="150" r="70" fill="#FFE066" opacity="0.9" />
      {/* a big wheel far away */}
      <g opacity="0.55" stroke="#7E6BB8" strokeWidth="8" fill="none">
        <circle cx="260" cy="360" r="190" />
        {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <path key={i} d={`M260 360 L${260 + 190 * Math.cos(a)} ${360 + 190 * Math.sin(a)}`} />; })}
        <path d="M200 620 L260 360 L320 620" />
      </g>
      {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return <rect key={i} x={260 + 190 * Math.cos(a) - 22} y={360 + 190 * Math.sin(a) - 10} width="44" height="34" rx="10" fill={[WF.red, WF.yellow, WF.teal, WF.blue][i % 4]} opacity="0.7" className="wf-cab" />; })}
      {/* striped tents */}
      {[[520, 640, 260, WF.red], [930, 660, 300, WF.teal], [1330, 650, 270, "#8E6CEF"]].map(([x, y, w, c], i) => {
        const X = x as number, Y = y as number, W = w as number;
        return (
          <g key={i}>
            <path d={`M${X - W / 2} ${Y} L${X} ${Y - W * 0.62} L${X + W / 2} ${Y} Z`} fill="#fff" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
            {[-0.33, 0, 0.33].map((k) => <path key={k} d={`M${X} ${Y - W * 0.62} L${X + k * W - W * 0.08} ${Y} L${X + k * W + W * 0.08} ${Y} Z`} fill={c as string} />)}
            <path d={`M${X - W / 2} ${Y} L${X} ${Y - W * 0.62} L${X + W / 2} ${Y} Z`} fill="none" stroke={INK} strokeWidth="7" strokeLinejoin="round" />
            <rect x={X - W / 2 + 10} y={Y} width={W - 20} height="140" fill="#FFF6E2" stroke={INK} strokeWidth="7" />
            <path d={`M${X - 40} ${Y + 140} V${Y + 50} Q${X} ${Y + 20} ${X + 40} ${Y + 50} V${Y + 140}`} fill={WF.shadow} opacity="0.75" />
            <path d={`M${X} ${Y - W * 0.62} V${Y - W * 0.62 - 40}`} stroke={INK} strokeWidth="6" />
            <path d={`M${X} ${Y - W * 0.62 - 40} L${X + 40} ${Y - W * 0.62 - 28} L${X} ${Y - W * 0.62 - 16} Z`} fill={WF.yellow} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
          </g>
        );
      })}
      {/* bunting with bulbs */}
      <path d="M0 120 Q400 210 800 130 T1600 140" fill="none" stroke={INK} strokeWidth="5" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = 40 + i * 100;
        const y = 132 + Math.sin((i / 16) * Math.PI * 2) * 30 + (i < 8 ? 30 : 0) * Math.sin((i / 8) * Math.PI);
        return <path key={i} d={`M${x - 22} ${y} L${x + 22} ${y} L${x} ${y + 40} Z`} fill={[WF.red, WF.yellow, WF.teal, WF.blue, "#FF8FB1"][i % 5]} stroke={INK} strokeWidth="4" strokeLinejoin="round" />;
      })}
      {Array.from({ length: 22 }, (_, i) => <circle key={i} className="wf-bulb" cx={30 + i * 72} cy={250 + (i % 2) * 14} r="9" fill="#FFF3A6" stroke={INK} strokeWidth="3" style={{ animationDelay: `${(i % 5) * 0.3}s` }} />)}
      <path d="M0 760 Q400 720 800 750 T1600 740 L1600 900 L0 900 Z" fill={WF.grass} />
      <path d="M0 820 Q500 790 1000 815 T1600 810 L1600 900 L0 900 Z" fill={WF.grassDeep} />
    </svg>
  );
}

export const NoBasket = () => <span aria-hidden="true" />;

// ---------------------------------------------------------------- Ramp Racers

export function Wagon({ colour, load = 0, car = false }: { colour: string; load?: number; car?: boolean }) {
  if (car)
    return (
      <g>
        <path d="M2 18 Q4 6 16 4 L30 4 Q40 6 44 18 Z" fill={colour} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <rect x="0" y="14" width="46" height="10" rx="5" fill={colour} stroke={INK} strokeWidth={SW} />
        <path d="M14 8 H28 L32 15 H12 Z" fill="#E6F7FF" stroke={INK} strokeWidth="2.5" />
        <circle cx="11" cy="25" r="6" fill={INK} /><circle cx="35" cy="25" r="6" fill={INK} />
        <circle cx="11" cy="25" r="2.2" fill="#fff" /><circle cx="35" cy="25" r="2.2" fill="#fff" />
      </g>
    );
  return (
    <g>
      {/* sandbags first, so the wagon's rim sits in front of them */}
      {Array.from({ length: load }, (_, i) => {
        const pos = [[10, 0], [24, 0], [17, -9]][i]!;
        return (
          <g key={i} transform={`translate(${pos[0]} ${pos[1]})`}>
            <path d="M0 10 Q0 0 7 0 Q14 0 14 10 Z" fill={WF.sand} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M4 2 L7 -2 L10 2" fill="none" stroke={INK} strokeWidth="2" />
          </g>
        );
      })}
      <path d="M0 8 H48 L44 24 H4 Z" fill={colour} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d="M48 12 L58 6" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="12" cy="26" r="6" fill={INK} /><circle cx="36" cy="26" r="6" fill={INK} />
      <circle cx="12" cy="26" r="2.2" fill="#fff" /><circle cx="36" cy="26" r="2.2" fill="#fff" />
    </g>
  );
}

/** A push arrow: length and thickness grow with the push (rank 0 soft, 1 medium, 2 hard). */
function PushArrow({ x, y, rank, unknown = false, glow = false }: { x: number; y: number; rank: number; unknown?: boolean; glow?: boolean }) {
  const len = [16, 30, 46][rank]!;
  const t = [5, 8, 11][rank]!;
  if (unknown)
    return (
      <g>
        <path d={`M${x - 34} ${y} H${x - 8} M${x - 14} ${y - 7} L${x - 4} ${y} L${x - 14} ${y + 7}`} fill="none" stroke={INK} strokeWidth="3" strokeDasharray="4 3" strokeLinecap="round" />
        <circle cx={x + 8} cy={y - 4} r="9" fill="#fff" stroke={INK} strokeWidth="2.5" />
        <text x={x + 8} y={y + 1.5} textAnchor="middle" className="wf-svg-q">?</text>
      </g>
    );
  return (
    <path
      className={glow ? "wf-cause" : undefined}
      d={`M${x - len - 6} ${y - t / 2} H${x - 10} V${y - t / 2 - 5} L${x} ${y} L${x - 10} ${y + t / 2 + 5} V${y + t / 2} H${x - len - 6} Z`}
      fill={WF.red} stroke={INK} strokeWidth="2.5" strokeLinejoin="round"
    />
  );
}

/** Rumble's push paddle: a round paw on a stick. */
const Paddle = ({ x, y }: { x: number; y: number }) => (
  <g transform={`rotate(18 ${x} ${y + 20})`}>
    <rect x={x - 3} y={y - 2} width="6" height="22" rx="3" fill={WF.woodDeep} stroke={INK} strokeWidth="2.5" />
    <ellipse cx={x + 2} cy={y - 4} rx="6" ry="9" fill={CREW.rumble} stroke={INK} strokeWidth="3" />
  </g>
);

export const TRACK = { x0: 60, len: 240, ground: 84 } as const;
export type LaneForm = "push" | "ramp" | "mass" | "needs";
/**
 * One lane of Ramp Racers (viewBox 320 × 100). `rolled` moves the wagon to `dist` (fraction of the track) and draws
 * its trail; `reveal` (needs) shows the push each wagon needed. Ticks every 40 units make distance countable.
 */
export function LaneArt({ form, rank, colour, rolled, dist, reveal = false, glow = false, keepPush = false }: { form: LaneForm; rank: number; colour: string; rolled: boolean; dist: number; reveal?: boolean; glow?: boolean; keepPush?: boolean }) {
  const ramp = form === "ramp";
  const h = [20, 36, 54][rank]!;
  // on a ramp the car's wheels rest on the slope (from (2, ground − h) down to (96, ground)) and it tilts with it
  const slopeX = 30;
  const slopeY = TRACK.ground - (h * (96 - slopeX)) / 94;
  const startX = ramp ? slopeX - 23 : 36;
  const startY = ramp ? slopeY - 31 : TRACK.ground - 30;
  const endX = TRACK.x0 + dist * TRACK.len - 24;
  const dx = rolled ? endX - startX : 0;
  const dy = rolled ? TRACK.ground - 30 - startY : 0;
  const load = form === "mass" || form === "needs" ? LOADS[rank]! : 0;
  const pushRank = form === "push" ? rank : form === "needs" ? rank : 1;
  return (
    <svg viewBox="0 0 320 100" className="wf-lane-svg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y={TRACK.ground} width="320" height="16" fill={WF.track} />
      <path d={`M0 ${TRACK.ground} H320`} stroke={WF.trackLine} strokeWidth="3" />
      {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${TRACK.x0 + i * 40} ${TRACK.ground + 3} V${TRACK.ground + 11}`} stroke={WF.trackLine} strokeWidth="3" strokeLinecap="round" />)}
      {form === "needs" && (
        <g>
          <path d={`M${TRACK.x0 + 0.8 * TRACK.len + 8} ${TRACK.ground} V${TRACK.ground - 46}`} stroke={INK} strokeWidth="3" />
          <path d={`M${TRACK.x0 + 0.8 * TRACK.len + 8} ${TRACK.ground - 46} L${TRACK.x0 + 0.8 * TRACK.len + 30} ${TRACK.ground - 39} L${TRACK.x0 + 0.8 * TRACK.len + 8} ${TRACK.ground - 32} Z`} fill={WF.yellow} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      )}
      {ramp && <path className={glow ? "wf-cause" : undefined} d={`M2 ${TRACK.ground} V${TRACK.ground - h} L96 ${TRACK.ground} Z`} fill={WF.wood} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
      {rolled && <path d={`M${startX + 24} ${TRACK.ground + 6} H${endX + 24}`} stroke={INK} strokeWidth="2.5" strokeDasharray="5 5" opacity="0.6" />}
      {!ramp && (!rolled || keepPush) && <Paddle x={14} y={TRACK.ground - 20} />}
      {!ramp && (form !== "needs" || reveal) && (!rolled || keepPush) && <PushArrow x={40} y={TRACK.ground - 48} rank={pushRank} glow={glow} />}
      {!ramp && form === "needs" && !reveal && !rolled && <PushArrow x={40} y={TRACK.ground - 48} rank={1} unknown />}
      {form === "needs" && reveal && rolled && <PushArrow x={startX + dx + 4} y={TRACK.ground - 48} rank={pushRank} glow={glow} />}
      <g className="wf-roll" style={{ transform: `translate(${dx}px, ${dy}px)` }}>
        <g transform={ramp && !rolled ? `translate(${startX} ${startY}) rotate(${Math.atan2(h, 94) * 57.3} 23 31)` : `translate(${startX} ${startY})`}>
          <Wagon colour={colour} load={load} car={ramp} />
        </g>
      </g>
    </svg>
  );
}

// ---------------------------------------------------------------- Drum & String Stall

/** Wiggle arcs: sound made by shaking. `big` = a hard hit or pluck (louder). */
function Wiggles({ cx, cy, r, big = false }: { cx: number; cy: number; r: number; big?: boolean }) {
  const rings = big ? [r, r + 9, r + 18] : [r, r + 7];
  return (
    <g className="wf-wiggle" fill="none" stroke={INK} strokeWidth={big ? 3.5 : 2.5} strokeLinecap="round">
      {rings.map((rr, i) => (
        <g key={i} opacity={1 - i * 0.22}>
          <path d={`M${cx - rr} ${cy - rr * 0.5} q${-rr * 0.18} ${rr * 0.5} 0 ${rr}`} />
          <path d={`M${cx + rr} ${cy - rr * 0.5} q${rr * 0.18} ${rr * 0.5} 0 ${rr}`} />
        </g>
      ))}
    </g>
  );
}

function Drum({ s = 1, colour = WF.red, shaking = false, cx = 60, base = 108 }: { s?: number; colour?: string; shaking?: boolean; cx?: number; base?: number }) {
  const w = 76 * s, h = 46 * s, ry = 12 * s;
  const top = base - h;
  return (
    <g className={shaking ? "wf-shake" : undefined}>
      <path d={`M${cx - w / 2} ${top} V${base - ry} A${w / 2} ${ry} 0 0 0 ${cx + w / 2} ${base - ry} V${top}`} fill={colour} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <path d={Array.from({ length: 5 }, (_, i) => `M${cx - w / 2 + (i * w) / 4} ${top + 4} L${cx - w / 2 + ((i + 0.5) * w) / 4} ${base - ry - 2}`).join(" ")} stroke="#fff" strokeWidth={2.5 * s} opacity="0.8" />
      <ellipse cx={cx} cy={top} rx={w / 2} ry={ry} fill={WF.paper} stroke={INK} strokeWidth={SW} />
      {shaking && <path d={`M${cx - w * 0.3} ${top} q${w * 0.075} -5 ${w * 0.15} 0 t${w * 0.15} 0 t${w * 0.15} 0 t${w * 0.15} 0`} fill="none" stroke={INK} strokeWidth="2" />}
      {shaking && <Wiggles cx={cx} cy={top - 6} r={w / 2 + 6} />}
    </g>
  );
}

/** A rubber band stretched over an open box. thick: band width · loose: sags · shaking: several blurred band lines. */
function BandBox({ thick = false, loose = false, shaking = false, hard = false }: { thick?: boolean; loose?: boolean; shaking?: boolean; hard?: boolean }) {
  const y = 74;
  const d = (dy: number) => (loose ? `M18 ${y + dy} Q60 ${y + 18 + dy} 102 ${y + dy}` : `M18 ${y + dy} H102`);
  const w = thick ? 9 : 3.4;
  const band = (dy: number, op = 1) => (
    <g opacity={op}>
      <path d={d(dy)} fill="none" stroke={INK} strokeWidth={w + 4} strokeLinecap="round" />
      <path d={d(dy)} fill="none" stroke="#FF5C8A" strokeWidth={w} strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      <rect x="10" y="50" width="100" height="54" rx="8" fill={WF.wood} stroke={INK} strokeWidth={SW} />
      <ellipse cx="60" cy="76" rx="20" ry="13" fill={WF.woodDeep} stroke={INK} strokeWidth="3" />
      {/* a peg at each end holds the band */}
      <circle cx="16" cy={y} r="5.5" fill={WF.metal} stroke={INK} strokeWidth="2.5" />
      <circle cx="104" cy={y} r="5.5" fill={WF.metal} stroke={INK} strokeWidth="2.5" />
      {shaking ? (
        <g className="wf-pluck">{band(-3, 0.45)}{band(0)}{band(3, 0.45)}</g>
      ) : band(0)}
      {shaking && <Wiggles cx={60} cy={y - 6} r={hard ? 26 : 20} big={hard} />}
    </g>
  );
}

function Bell({ shaking = false, s = 1 }: { shaking?: boolean; s?: number }) {
  return (
    <g className={shaking ? "wf-ring" : undefined} transform={`translate(${60 - 60 * s} ${108 - 108 * s}) scale(${s})`}>
      <rect x="54" y="14" width="12" height="30" rx="5" fill={WF.woodDeep} stroke={INK} strokeWidth={SW} />
      <path d="M30 92 Q32 50 60 44 Q88 50 90 92 Z" fill={WF.yellow} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
      <rect x="24" y="90" width="72" height="10" rx="5" fill={WF.yellowDeep} stroke={INK} strokeWidth={SW} />
      <circle cx="60" cy="104" r="6" fill={WF.yellowDeep} stroke={INK} strokeWidth="3" />
      <path d="M40 80 Q42 60 54 54" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
      {shaking && <Wiggles cx={60} cy={70} r={38} />}
    </g>
  );
}

export function InstrumentArt({ art }: { art: string | undefined }) {
  const p = parseInstrument(art);
  const s = p.big ? 1 : 0.74;
  return (
    <svg viewBox="0 0 120 120" className="wf-art" aria-hidden="true">
      {p.kind === "drum" ? <Drum s={s * 1.1} shaking={p.shaking} /> : p.kind === "bell" ? <Bell shaking={p.shaking} s={s} /> : (
        <g transform={`translate(${60 - 60 * s} ${108 - 108 * s}) scale(${s})`}><BandBox shaking={p.shaking} /></g>
      )}
    </svg>
  );
}

/** Source: the shaking part, close up, or Zuzu's ear (ears hear sounds; they don't make them). */
export function PartArt({ art }: { art: string | undefined }) {
  const [kind, inst] = parseKey(art);
  if (kind === "hand")
    return (
      <svg viewBox="0 0 120 120" className="wf-art" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="#EFE7FF" />
        {/* Zuzu's purple hand, a finger reaching out to tap or pluck */}
        <path d="M30 86 C26 70 32 58 44 56 L44 40 C44 33 54 33 54 40 L54 54 L84 50 C92 49 93 60 85 61 L62 64 C70 70 70 84 58 90 Z" fill={CREW.zuzu} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M44 66 Q50 70 56 68" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        {inst === "bell" && <rect x="78" y="30" width="10" height="22" rx="4" fill={WF.woodDeep} stroke={INK} strokeWidth="3" />}
      </svg>
    );
  if (kind === "ear")
    return (
      <svg viewBox="0 0 120 120" className="wf-art" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="#EFE7FF" />
        <path d="M44 30 C70 16 96 34 90 60 C86 78 74 76 70 92 C66 106 48 104 44 92" fill={CREW.zuzu} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
        <path d="M58 44 C72 38 82 50 76 62 C72 70 64 68 62 78" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 120 120" className="wf-art" aria-hidden="true">
      {inst === "bell" ? <Bell shaking /> : inst === "band" ? <BandBox shaking /> : <Drum s={1.2} shaking />}
    </svg>
  );
}

/** Notes for the answered pitch test: drawn high and small for a high sound, low and big for a low one. */
function Notes({ high }: { high: boolean }) {
  const y = high ? 10 : 34;
  const s = high ? 0.8 : 1.15;
  return (
    <g className="wf-notes" transform={`translate(${high ? 74 : 92} ${y}) scale(${s})`}>
      <path d="M8 18 V0 L22 -4 V14" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="5" cy="18" rx="5.5" ry="4" fill={INK} /><ellipse cx="19" cy="14" rx="5.5" ry="4" fill={INK} />
    </g>
  );
}

export function PitchArt({ art, notes = false }: { art: string | undefined; notes?: boolean }) {
  const p = parsePitch(art);
  const high = p.rank === 0;
  return (
    <svg viewBox="0 0 120 120" className="wf-art" aria-hidden="true">
      {p.prop === "size" ? (
        <Drum s={high ? 0.72 : 1.18} colour={WF.teal} shaking />
      ) : p.prop === "length" ? (
        <g><path d="M24 8 H96" stroke={WF.woodDeep} strokeWidth="6" strokeLinecap="round" /><ChimeTube x={60} len={high ? 52 : 100} /><Wiggles cx={60} cy={high ? 44 : 70} r={14} /></g>
      ) : (
        <BandBox thick={p.prop === "thick" && !high} loose={p.prop === "tight" && !high} shaking hard={p.hard} />
      )}
      {notes && <Notes high={high} />}
    </svg>
  );
}

/** A hanging chime tube (length in viewBox units; the frame is 120 tall). */
function ChimeTube({ x, len }: { x: number; len: number }) {
  return (
    <g>
      <path d={`M${x} 8 V16`} stroke={INK} strokeWidth="2" />
      <rect x={x - 7} y="16" width="14" height={len * 0.98} rx="6" fill={WF.metal} stroke={INK} strokeWidth="3" />
      <rect x={x - 3} y="20" width="3.5" height={len * 0.98 - 8} rx="1.75" fill="#fff" opacity="0.7" />
    </g>
  );
}
export function ChimeArt({ art }: { art: string | undefined }) {
  const len = chimeLength(art);
  return (
    <svg viewBox="0 0 60 120" className="wf-art wf-chime-art" aria-hidden="true">
      <path d="M10 8 H50" stroke={WF.woodDeep} strokeWidth="5" strokeLinecap="round" />
      <ChimeTube x={30} len={len} />
    </svg>
  );
}
export const CHIME_MAX = Math.max(...CHIME_LENGTHS[4]);

// ---------------------------------------------------------------- Shadow Theatre

const PUPPET_FILL: Record<Puppet, string> = { bunny: "#FFB3D1", cat: WF.yellow, bird: CREW.gloop, fish: "#FF9F43" };

/** Shapes of each puppet (100 × 100 box): one solid silhouette when filled dark. */
function PuppetShape({ kind, fill, face, stroke }: { kind: Puppet; fill: string; face: boolean; stroke: string | undefined }) {
  const st = stroke ? { stroke, strokeWidth: 3, strokeLinejoin: "round" as const } : {};
  const eye = (x: number, y: number) => face && <circle cx={x} cy={y} r="2.8" fill={INK} />;
  switch (kind) {
    case "bunny":
      return (
        <g fill={fill} {...st}>
          <ellipse cx="41" cy="22" rx="6.5" ry="18" transform="rotate(-10 41 22)" />
          <ellipse cx="59" cy="22" rx="6.5" ry="18" transform="rotate(10 59 22)" />
          <ellipse cx="50" cy="75" rx="21" ry="18" />
          <circle cx="50" cy="46" r="16" />
          {eye(44, 44)}{eye(56, 44)}
        </g>
      );
    case "cat":
      return (
        <g fill={fill} {...st}>
          <path d="M70 82 Q90 76 86 56" fill="none" stroke={fill} strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="48" cy="74" rx="20" ry="19" />
          <path d="M32 34 L35 12 L48 26 Z" /><path d="M52 26 L65 12 L68 34 Z" />
          <circle cx="50" cy="40" r="18" />
          {eye(43, 38)}{eye(57, 38)}
        </g>
      );
    case "bird":
      return (
        <g fill={fill} {...st}>
          <path d="M28 52 L8 42 L12 66 Z" />
          <path d="M80 38 L94 42 L80 47 Z" />
          <ellipse cx="50" cy="58" rx="26" ry="18" />
          <circle cx="70" cy="40" r="12" />
          <path d="M44 74 V90 M56 74 V90" stroke={fill} strokeWidth="4" />
          {eye(73, 38)}
        </g>
      );
    case "fish":
      return (
        <g fill={fill} {...st}>
          <path d="M66 50 L92 32 L92 68 Z" />
          <path d="M36 36 L50 20 L58 38 Z" />
          <ellipse cx="44" cy="50" rx="28" ry="17" />
          {eye(30, 46)}
        </g>
      );
  }
}

/** A puppet on its stick: as made (coloured card), as clear plastic, as its dark shadow, or as a coloured mirror picture. */
export function PuppetArt({ kind, look, colour }: { kind: Puppet; look: "puppet" | "clear" | "dark" | "mirror" | "faint"; colour?: string }) {
  if (look === "dark") return <PuppetShape kind={kind} fill={WF.shadow} face={false} stroke={undefined} />;
  if (look === "faint") return <g opacity="0.16"><PuppetShape kind={kind} fill={WF.shadow} face={false} stroke={undefined} /></g>;
  if (look === "mirror")
    return (
      <g transform="translate(100 0) scale(-1 1)">
        <PuppetShape kind={kind} fill={colour ?? PUPPET_FILL[kind]} face stroke={INK} />
      </g>
    );
  return (
    <g>
      <rect x="47" y="80" width="6" height="20" rx="3" fill={WF.woodDeep} stroke={INK} strokeWidth="2" />
      <PuppetShape kind={kind} fill={look === "clear" ? (colour ? `${colour}40` : "rgba(217, 243, 255, 0.55)") : colour ?? PUPPET_FILL[kind]} face={look !== "clear"} stroke={INK} />
    </g>
  );
}

export function ShadeArt({ art }: { art: string | undefined }) {
  const s = parseShade(art);
  return (
    <svg viewBox="0 0 100 100" className="wf-art" aria-hidden="true">
      <rect x="2" y="2" width="96" height="96" rx="14" fill="#FFF7E0" />
      <g transform="translate(8 8) scale(0.84)"><PuppetArt kind={s.puppet} look={s.kind === "mirror" ? "mirror" : "dark"} /></g>
    </svg>
  );
}

export function Torch({ x, y, flip = false, s = 1 }: { x: number; y: number; flip?: boolean; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <rect x="-30" y="-9" width="34" height="18" rx="6" fill={WF.blue} stroke={INK} strokeWidth="3.5" />
      <path d="M4 -13 L16 -17 V17 L4 13 Z" fill={WF.metal} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="-20" y="-4" width="10" height="8" rx="3" fill="#fff" opacity="0.7" />
    </g>
  );
}

export const PUPPET_COLOUR = PUPPET_FILL;

// ---------------------------------------------------------------- materials (light screens)

export function MaterialArt({ art }: { art: string | undefined }) {
  const m = materialOf(art);
  const pane = (fill: string, extra?: ReactNode) => (
    <g>
      <rect x="18" y="14" width="64" height="72" rx="6" fill={fill} stroke={INK} strokeWidth={SW} />
      {extra}
    </g>
  );
  return (
    <svg viewBox="0 0 100 100" className="wf-art" aria-hidden="true">
      {m === "glass" && pane("rgba(205, 238, 255, 0.55)", <path d="M30 30 L44 22 M30 46 L56 30" stroke="#fff" strokeWidth="5" strokeLinecap="round" />)}
      {m === "wrap" && (
        <g>
          <path d="M14 22 Q30 16 50 22 T86 22 V80 Q70 86 50 80 T14 80 Z" fill="rgba(215, 242, 255, 0.5)" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M26 36 Q40 30 56 38 M30 60 Q46 54 66 62" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {m === "bottle" && (
        <g>
          <path d="M42 10 H58 V24 Q72 32 72 46 V86 Q72 92 66 92 H34 Q28 92 28 86 V46 Q28 32 42 24 Z" fill="rgba(210, 240, 255, 0.5)" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="40" y="6" width="20" height="8" rx="3" fill={WF.blue} stroke={INK} strokeWidth="3" />
          <path d="M36 50 V80" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {m === "tissue" && (
        <g>
          <path d="M16 18 Q34 12 50 18 T84 16 L86 82 Q66 90 50 82 T14 84 Z" fill="#FFFFFF" fillOpacity="0.85" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M28 34 L38 44 M60 30 L54 46 M40 62 L52 70 M66 58 L72 70" stroke="#C9C2D9" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {m === "wax" && pane("#FFF4C2", <path d="M28 30 Q50 36 72 28 M28 56 Q50 62 72 54" stroke="#E8D58A" strokeWidth="4" fill="none" strokeLinecap="round" />)}
      {m === "frosted" && pane("#E6F2F8", <g fill="#fff">{Array.from({ length: 18 }, (_, i) => <circle key={i} cx={26 + (i % 6) * 10} cy={24 + Math.floor(i / 6) * 22 + (i % 2) * 6} r="3" />)}</g>)}
      {m === "card" && (
        <g>
          <rect x="16" y="18" width="68" height="66" rx="4" fill="#C98E55" stroke={INK} strokeWidth={SW} />
          <path d="M16 40 H84 M50 18 V40" stroke="#9C6A3A" strokeWidth="3.5" />
        </g>
      )}
      {m === "wood" && (
        <g>
          <rect x="14" y="22" width="72" height="58" rx="6" fill={WF.wood} stroke={INK} strokeWidth={SW} />
          <path d="M22 38 Q40 32 56 40 T80 38 M22 56 Q44 50 60 58 T80 60" fill="none" stroke={WF.woodDeep} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {m === "book" && (
        <g>
          <rect x="22" y="14" width="56" height="72" rx="5" fill={WF.blue} stroke={INK} strokeWidth={SW} />
          <rect x="22" y="14" width="12" height="72" rx="4" fill="#2F6FD1" stroke={INK} strokeWidth="3" />
          <rect x="42" y="30" width="28" height="10" rx="3" fill={WF.yellow} stroke={INK} strokeWidth="2.5" />
        </g>
      )}
      {m === "tray" && (
        <g>
          <rect x="10" y="26" width="80" height="50" rx="10" fill={WF.metal} stroke={INK} strokeWidth={SW} />
          <rect x="20" y="34" width="60" height="34" rx="6" fill="#DDE5EC" stroke={WF.metalDeep} strokeWidth="2.5" />
          <path d="M28 42 L40 36" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** A box header for light screens: the torch beam passes fully, dimly, or not at all. */
export function LightBinArt({ cls }: { cls: LightClass }) {
  return (
    <svg viewBox="0 0 120 50" className="wf-bin-art" aria-hidden="true">
      <Torch x={30} y={25} s={0.8} />
      <path d="M44 15 L108 4 V46 L44 35 Z" fill="#FFF3A6" opacity={cls === "through" ? 0.95 : cls === "some" ? 0.4 : 0.08} />
      <rect x="64" y="8" width="8" height="34" rx="2" fill={cls === "through" ? "rgba(205,238,255,0.6)" : cls === "some" ? "#FFFFFF" : "#C98E55"} stroke={INK} strokeWidth="2.5" />
      {cls === "none" && <path d="M76 18 L108 12 V38 L76 32 Z" fill={WF.shadow} opacity="0.75" />}
      {cls === "some" && <path d="M76 17 L108 10 V40 L76 33 Z" fill="#FFF3A6" opacity="0.35" />}
    </svg>
  );
}

// ---------------------------------------------------------------- Ice-Lolly Freezer

/** Small food pictures in an 80 × 80 box. */
function Food({ k }: { k: string }) {
  switch (k) {
    case "ice cube":
      return <g><rect x="18" y="20" width="44" height="44" rx="8" fill={WF.ice} stroke={INK} strokeWidth={SW} /><path d="M26 30 L36 26" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g>;
    case "ice cubes":
      return <g>{[[10, 34], [40, 34], [25, 12]].map(([x, y], i) => <rect key={i} x={x} y={y} width="30" height="30" rx="6" fill={WF.ice} stroke={INK} strokeWidth="3.5" />)}</g>;
    case "water":
      return <g><path d="M22 18 H58 L54 68 H26 Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /><path d="M24 38 H56 L54 68 H26 Z" fill="#8FD6F5" /><path d="M22 18 H58 L54 68 H26 Z" fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /></g>;
    case "juice":
      return <g><path d="M22 18 H58 L54 68 H26 Z" fill="#fff" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /><path d="M24 32 H56 L54 68 H26 Z" fill={WF.juice} /><path d="M22 18 H58 L54 68 H26 Z" fill="none" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /></g>;
    case "ice lolly":
      return <g><rect x="34" y="52" width="12" height="24" rx="4" fill={WF.wood} stroke={INK} strokeWidth="3" /><rect x="22" y="8" width="36" height="50" rx="16" fill={WF.juice} stroke={INK} strokeWidth={SW} /><path d="M30 18 V40" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" /></g>;
    case "chocolate":
      return <g><rect x="14" y="18" width="52" height="44" rx="5" fill={WF.choc} stroke={INK} strokeWidth={SW} /><path d="M31 18 V62 M48 18 V62 M14 40 H66" stroke={WF.chocDeep} strokeWidth="3" /></g>;
    case "melted chocolate":
      return <g><ellipse cx="40" cy="58" rx="32" ry="12" fill={WF.paper} stroke={INK} strokeWidth="3.5" /><path d="M16 56 Q20 42 34 46 Q42 36 54 46 Q66 44 64 56 Q50 64 16 56 Z" fill={WF.choc} stroke={INK} strokeWidth="3" strokeLinejoin="round" /></g>;
    case "butter":
      return <g><path d="M12 40 L28 26 H68 V52 L52 64 H12 Z" fill="#FFE58A" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M12 40 H52 L68 26 M52 40 V64" fill="none" stroke={INK} strokeWidth="3" /></g>;
    case "melted butter":
      return <g><ellipse cx="40" cy="56" rx="32" ry="12" fill={WF.paper} stroke={INK} strokeWidth="3.5" /><ellipse cx="40" cy="54" rx="22" ry="7" fill="#FFE58A" stroke={INK} strokeWidth="2.5" /></g>;
    case "bread":
      return <g><path d="M14 40 Q14 16 40 16 Q66 16 66 40 V66 H14 Z" fill="#F5D6A0" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /><path d="M20 42 Q20 24 40 24 Q60 24 60 42 V60 H20 Z" fill="#FFF0D0" /></g>;
    case "toast":
      return <g><path d="M14 40 Q14 16 40 16 Q66 16 66 40 V66 H14 Z" fill="#B9763F" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /><path d="M20 42 Q20 24 40 24 Q60 24 60 42 V60 H20 Z" fill="#D99A55" /><path d="M28 36 L36 40 M44 46 L52 42 M30 52 L38 50" stroke="#8A5226" strokeWidth="3" strokeLinecap="round" /></g>;
    case "raw egg":
      return <ellipse cx="40" cy="42" rx="20" ry="26" fill="#FFF6E8" stroke={INK} strokeWidth={SW} />;
    case "cooked egg":
      return <g><path d="M12 44 Q10 22 32 24 Q44 12 58 24 Q72 30 66 48 Q64 64 42 62 Q16 66 12 44 Z" fill="#fff" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><circle cx="40" cy="42" r="11" fill={WF.yellow} stroke={INK} strokeWidth="3" /></g>;
    case "cake batter":
      return <g><path d="M10 34 H70 Q68 66 40 66 Q12 66 10 34 Z" fill="#9EC9F0" stroke={INK} strokeWidth={SW} strokeLinejoin="round" /><ellipse cx="40" cy="34" rx="30" ry="8" fill="#FFE7B0" stroke={INK} strokeWidth="3" /></g>;
    case "baked cake":
      return <g><rect x="14" y="34" width="52" height="32" rx="4" fill="#E6A15A" stroke={INK} strokeWidth={SW} /><path d="M14 40 Q24 30 34 40 T54 40 T66 38 V30 H14 Z" fill="#FFB3D1" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><circle cx="40" cy="24" r="5" fill={WF.red} stroke={INK} strokeWidth="2.5" /></g>;
    case "corn kernels":
      return <g>{[[26, 40], [40, 48], [52, 38], [34, 56], [48, 58]].map(([x, y], i) => <path key={i} d={`M${x! - 6} ${y! - 4} Q${x} ${y! - 12} ${x! + 6} ${y! - 4} L${x} ${y! + 6} Z`} fill={WF.yellow} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />)}</g>;
    case "popcorn":
      return <g>{[[28, 40], [44, 34], [56, 46], [36, 56], [50, 60]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="9" fill="#FFFBEF" stroke={INK} strokeWidth="2.5" /><circle cx={x! + 6} cy={y! - 5} r="6" fill="#FFFBEF" stroke={INK} strokeWidth="2.5" /></g>)}</g>;
    default:
      return <circle cx="40" cy="40" r="20" fill="#ddd" />;
  }
}

export const CHANGE_PICS: Record<string, readonly [string, string]> = {
  ice: ["ice cube", "water"], freeze: ["juice", "ice lolly"], choc: ["chocolate", "melted chocolate"], butter: ["butter", "melted butter"],
  water: ["water", "ice cubes"], toast: ["bread", "toast"], egg: ["raw egg", "cooked egg"], cake: ["cake batter", "baked cake"], pop: ["corn kernels", "popcorn"],
};
/** A change card: before → after. */
export function ChangeArt({ art }: { art: string | undefined }) {
  const [a, b] = CHANGE_PICS[changeOf(art)] ?? ["ice cube", "water"];
  return (
    <svg viewBox="0 0 200 90" className="wf-art wf-change-art" aria-hidden="true">
      <g transform="translate(4 5)"><Food k={a} /></g>
      <path d="M90 45 H110 M102 36 L112 45 L102 54" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(116 5)"><Food k={b} /></g>
    </svg>
  );
}

export function ChangeBinArt({ bin }: { bin: "back" | "noBack" }) {
  return (
    <svg viewBox="0 0 120 50" className="wf-bin-art" aria-hidden="true">
      {bin === "back" ? (
        <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M38 22 Q60 4 82 22" /><path d="M76 12 L83 23 L71 25" />
          <path d="M82 30 Q60 48 38 30" /><path d="M44 40 L37 29 L49 27" />
        </g>
      ) : (
        <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M30 25 H84" /><path d="M74 15 L86 25 L74 35" />
          <path d="M96 13 V37" stroke={WF.red} strokeWidth="6" />
        </g>
      )}
    </svg>
  );
}

/** Refreeze outcomes: set again, still runny, or (the misconception) gone. */
export function AfterArt({ art }: { art: string | undefined }) {
  const [, what, out] = parseKey(art);
  const juice = what === "juice";
  return (
    <svg viewBox="0 0 100 100" className="wf-art" aria-hidden="true">
      {juice ? (
        <g>
          <path d="M22 30 H78 V84 Q78 90 72 90 H28 Q22 90 22 84 Z" fill="rgba(255,255,255,0.8)" stroke={INK} strokeWidth={SW} />
          {out === "again" && <g><rect x="30" y="34" width="40" height="50" rx="14" fill={WF.juice} stroke={INK} strokeWidth="3.5" /><rect x="45" y="10" width="10" height="30" rx="3" fill={WF.wood} stroke={INK} strokeWidth="3" /><path d="M38 44 V66" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.7" /><path d="M12 22 L18 28 M18 22 L12 28 M84 18 L90 24 M90 18 L84 24" stroke={WF.blue} strokeWidth="3" strokeLinecap="round" /></g>}
          {out === "puddle" && <g><path d="M25 70 Q50 62 75 70 V84 Q75 88 70 88 H30 Q25 88 25 84 Z" fill={WF.juice} /><path d="M40 66 q4 -4 8 0" stroke="#fff" strokeWidth="3" fill="none" /></g>}
          {out === "gone" && <path d="M34 60 L44 50 M56 64 L66 54" stroke="#C9C2D9" strokeWidth="3" strokeLinecap="round" />}
          <path d="M22 30 H78 V84 Q78 90 72 90 H28 Q22 90 22 84 Z" fill="none" stroke={INK} strokeWidth={SW} />
        </g>
      ) : (
        <g>
          <ellipse cx="50" cy="72" rx="40" ry="16" fill={WF.paper} stroke={INK} strokeWidth={SW} />
          {out === "again" && <path d="M24 70 Q22 56 36 58 Q44 46 58 56 Q74 52 76 66 Q70 78 50 78 Q30 78 24 70 Z" fill={WF.choc} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
          {out === "again" && <path d="M40 62 L48 58 M58 64 L64 60" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />}
          {out === "puddle" && <g><ellipse cx="50" cy="70" rx="28" ry="9" fill={WF.choc} stroke={INK} strokeWidth="3" /><path d="M36 72 Q36 82 40 84 M60 72 Q62 80 58 84" stroke={WF.choc} strokeWidth="4" fill="none" strokeLinecap="round" /></g>}
          {out === "gone" && <path d="M38 70 L46 64 M56 74 L64 68" stroke="#C9C2D9" strokeWidth="3" strokeLinecap="round" />}
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- Magnet Fishing

const CLIP = "M34 24 V70 Q34 82 46 82 Q58 82 58 70 V30 Q58 22 50 22 Q42 22 42 30 V66";
const CLIP_FLAT = "M24 34 H70 Q82 34 82 46 Q82 58 70 58 H30 Q22 58 22 50 Q22 42 30 42 H66";
export function ThingArt({ art }: { art: string | undefined }) {
  const t = thingOf(art);
  const steel = { fill: WF.metal, stroke: INK, strokeWidth: 3.5 };
  return (
    <svg viewBox="0 0 100 100" className="wf-art" aria-hidden="true">
      {t === "clip" && <path d={CLIP} fill="none" stroke={INK} strokeWidth="9" strokeLinecap="round" />}
      {t === "clip" && <path d={CLIP} fill="none" stroke={WF.metal} strokeWidth="4" strokeLinecap="round" />}
      {t === "nut" && <g><path d="M50 18 L78 34 V66 L50 82 L22 66 V34 Z" {...steel} strokeLinejoin="round" /><circle cx="50" cy="50" r="14" fill="#fff" stroke={INK} strokeWidth="3.5" /><path d="M40 50 A10 10 0 0 1 60 50" fill="none" stroke={WF.metalDeep} strokeWidth="2.5" /><path d="M30 38 L42 31" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></g>}
      {t === "nail" && <g transform="rotate(-30 50 50)"><rect x="30" y="16" width="40" height="8" rx="3" fill="#9AA6B2" stroke={INK} strokeWidth="3" /><path d="M45 24 H55 V76 L50 88 L45 76 Z" fill="#9AA6B2" stroke={INK} strokeWidth="3" strokeLinejoin="round" /></g>}
      {t === "bolt" && <g><path d="M30 20 H70 L76 32 L70 44 H30 L24 32 Z" {...steel} strokeLinejoin="round" /><rect x="42" y="44" width="16" height="40" rx="3" {...steel} /><path d="M42 54 L58 50 M42 64 L58 60 M42 74 L58 70" stroke={INK} strokeWidth="2.5" /></g>}
      {t === "pin" && (
        <g fill="none" strokeLinecap="round">
          <path d="M24 70 H70 Q82 70 82 60 Q82 50 70 50 H30" stroke={INK} strokeWidth="8" /><circle cx="22" cy="60" r="10" stroke={INK} strokeWidth="8" />
          <path d="M24 70 H70 Q82 70 82 60 Q82 50 70 50 H30" stroke={WF.metal} strokeWidth="3.5" /><circle cx="22" cy="60" r="10" stroke={WF.metal} strokeWidth="3.5" />
          <rect x="64" y="44" width="20" height="14" rx="5" fill={WF.metal} stroke={INK} strokeWidth="3" />
        </g>
      )}
      {t === "can" && <g><rect x="28" y="16" width="44" height="70" rx="8" fill="#E2E8EE" stroke={INK} strokeWidth="3.5" /><rect x="28" y="36" width="44" height="28" fill={WF.teal} stroke={INK} strokeWidth="3" /><ellipse cx="50" cy="18" rx="20" ry="5" fill="#CBD3DB" stroke={INK} strokeWidth="3" /></g>}
      {t === "foil" && <path d="M28 52 L34 32 L50 24 L68 30 L76 48 L70 68 L52 78 L32 72 Z" fill="#E6EBF0" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
      {t === "foil" && <path d="M40 40 L50 48 L62 38 M44 62 L54 54 L64 64" stroke="#A9B4BF" strokeWidth="3" fill="none" />}
      {t === "wire" && <path d="M18 70 C30 30 40 80 52 40 S74 70 84 30" fill="none" stroke={WF.copper} strokeWidth="7" strokeLinecap="round" />}
      {t === "wire" && <path d="M18 70 C30 30 40 80 52 40 S74 70 84 30" fill="none" stroke="#F5B98E" strokeWidth="2" strokeLinecap="round" />}
      {t === "block" && <g><rect x="24" y="30" width="52" height="46" rx="6" fill={WF.wood} stroke={INK} strokeWidth="3.5" /><path d="M24 30 L36 20 H86 L76 30 M76 76 L86 66 V20" fill="#F2C08E" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /></g>}
      {t === "duck" && <g><ellipse cx="48" cy="64" rx="30" ry="18" fill={WF.yellow} stroke={INK} strokeWidth="3.5" /><circle cx="64" cy="38" r="15" fill={WF.yellow} stroke={INK} strokeWidth="3.5" /><path d="M78 38 L92 42 L78 46 Z" fill="#FF8A2B" stroke={INK} strokeWidth="3" /><circle cx="67" cy="34" r="3" fill={INK} /></g>}
      {t === "marble" && <g><circle cx="50" cy="52" r="26" fill="rgba(160, 220, 255, 0.7)" stroke={INK} strokeWidth="3.5" /><path d="M36 52 Q50 36 64 52 Q50 66 36 52 Z" fill={WF.red} opacity="0.8" /><path d="M38 38 Q44 32 52 32" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" /></g>}
      {t === "eraser" && <g><path d="M18 58 L44 32 H82 L56 58 Z" fill="#FF8FB1" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M18 58 V72 H56 L82 46 V32 M56 58 V72" fill="#F06C99" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /></g>}
    </svg>
  );
}

export function Magnet({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-22 -20 V4 A22 22 0 0 0 22 4 V-20 H10 V4 A10 10 0 0 1 -10 4 V-20 Z" fill={WF.red} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="-22" y="-28" width="12" height="10" fill="#E9EEF3" stroke={INK} strokeWidth="3" />
      <rect x="10" y="-28" width="12" height="10" fill="#E9EEF3" stroke={INK} strokeWidth="3" />
    </g>
  );
}

// ---------------------------------------------------------------- Golden Ticket

export function ReasonArt({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 64 64" className="wf-reason-art" aria-hidden="true">
      {id === "push" && <path d="M6 26 H40 V16 L58 32 L40 48 V38 H6 Z" fill={WF.red} stroke={INK} strokeWidth="3" strokeLinejoin="round" />}
      {id === "height" && <g><path d="M6 54 V14 L58 54 Z" fill={WF.wood} stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M14 10 V30 M9 15 L14 9 L19 15" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" /></g>}
      {id === "size" && <g><Drum s={0.28} colour={WF.teal} cx={14} base={54} /><Drum s={0.46} colour={WF.teal} cx={45} base={54} /></g>}
      {id === "cold" && <g stroke={WF.blue} strokeWidth="4.5" strokeLinecap="round">{[0, 60, 120].map((a) => <path key={a} d="M32 8 V56" transform={`rotate(${a} 32 32)`} />)}<circle cx="32" cy="32" r="5" fill="#fff" stroke={INK} strokeWidth="2.5" /></g>}
      {id === "material" && <g><rect x="8" y="12" width="22" height="40" rx="4" fill="#C98E55" stroke={INK} strokeWidth="3" /><rect x="34" y="12" width="22" height="40" rx="4" fill="rgba(205,238,255,0.7)" stroke={INK} strokeWidth="3" /><path d="M40 20 L48 16" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></g>}
      {id === "colour" && <g><path d="M32 6 Q50 30 50 40 A18 18 0 0 1 14 40 Q14 30 32 6 Z" fill="#FF8FB1" stroke={INK} strokeWidth="3" /><circle cx="24" cy="40" r="5" fill={WF.yellow} /><circle cx="38" cy="44" r="5" fill={WF.blue} /></g>}
      {id === "wheels" && <g><circle cx="32" cy="32" r="22" fill={INK} /><circle cx="32" cy="32" r="9" fill="#fff" />{[0, 60, 120].map((a) => <path key={a} d="M32 12 V52" stroke="#fff" strokeWidth="3" transform={`rotate(${a} 32 32)`} opacity="0.5" />)}</g>}
      {id === "stick" && <g transform="rotate(35 32 32)"><rect x="29" y="10" width="7" height="44" rx="3.5" fill={WF.wood} stroke={INK} strokeWidth="3" /><circle cx="32.5" cy="10" r="8" fill="#fff" stroke={INK} strokeWidth="3" /></g>}
      {id === "amount" && <g><path d="M14 10 H50 L46 56 H18 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M16 28 H48 L46 56 H18 Z" fill={WF.juice} /><path d="M14 10 H50 L46 56 H18 Z" fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M8 28 H14" stroke={INK} strokeWidth="3" /></g>}
      {id === "shape" && <path d="M32 6 L39 24 L58 24 L43 36 L49 56 L32 44 L15 56 L21 36 L6 24 L25 24 Z" fill="none" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />}
      {id === "bigness" && <g><rect x="6" y="34" width="20" height="20" rx="3" fill={WF.yellow} stroke={INK} strokeWidth="3" /><rect x="30" y="14" width="28" height="40" rx="3" fill={WF.yellow} stroke={INK} strokeWidth="3" /></g>}
    </svg>
  );
}

/**
 * One set-up of the Golden Ticket test (viewBox 320 × 100): `win` is the set-up where the cause is present (and the
 * result shows it). `colour` is its colour; `glow` pulses the cause (worked model).
 */
export function TicketPanel({ stall, win, colour, glow }: { stall: TicketStall; win: boolean; colour: string; glow: boolean }) {
  if (stall === "push" || stall === "ramp") return <LaneArt form={stall} rank={win ? 2 : 0} colour={colour} rolled dist={win ? 0.84 : 0.3} glow={glow} keepPush />;
  return (
    <svg viewBox="0 0 320 100" className="wf-lane-svg" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <rect x="0" y="86" width="320" height="14" fill={WF.track} />
      {stall === "drum" && (
        <g>
          <g className={glow ? "wf-cause" : undefined}><Drum s={win ? 0.62 : 1.05} colour={colour} cx={110} base={94} shaking /></g>
          <rect x="150" y="30" width="6" height="40" rx="3" fill={WF.wood} stroke={INK} strokeWidth="2.5" transform="rotate(25 153 50)" />
          <g transform={`translate(190 ${win ? 6 : 40}) scale(${win ? 1 : 1.3})`}>
            <path d="M8 22 V2 L24 -2 V18" fill="none" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
            <ellipse cx="5" cy="22" rx="6" ry="4.5" fill={INK} /><ellipse cx="21" cy="18" rx="6" ry="4.5" fill={INK} />
          </g>
          <path d="M250 18 V82" stroke={INK} strokeWidth="2" opacity="0.4" />
          <text x="260" y="26" className="wf-svg-tag">high</text>
          <text x="260" y="80" className="wf-svg-tag">low</text>
        </g>
      )}
      {stall === "freezer" && (
        <g>
          {win ? (
            <g className={glow ? "wf-cause" : undefined}>
              <rect x="70" y="10" width="110" height="76" rx="10" fill="#DDF4FF" stroke={INK} strokeWidth="3.5" />
              {[[84, 22], [160, 26], [92, 70]].map(([x, y], i) => <path key={i} d={`M${x! - 5} ${y} H${x! + 5} M${x} ${y! - 5} V${y! + 5}`} stroke={WF.blue} strokeWidth="2.5" strokeLinecap="round" />)}
            </g>
          ) : (
            <g className={glow ? "wf-cause" : undefined}>
              <rect x="60" y="74" width="130" height="10" rx="4" fill={WF.wood} stroke={INK} strokeWidth="3" />
              <circle cx="40" cy="28" r="14" fill={WF.yellow} stroke={INK} strokeWidth="3" />
            </g>
          )}
          <g transform={`translate(106 ${win ? 22 : 18})`}>
            <path d="M0 0 H40 L36 52 H4 Z" fill={colour} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M4 14 H36 L34 48 H6 Z" fill={win ? "#FFC199" : WF.juice} />
            {win ? <path d="M8 22 L16 18 M20 32 L28 28" stroke="#fff" strokeWidth="3" strokeLinecap="round" /> : <path d="M10 14 q5 -4 10 0 t10 0" fill="none" stroke="#fff" strokeWidth="2.5" />}
          </g>
          <text x="214" y="56" className="wf-svg-tag">{win ? "frozen" : "runny"}</text>
        </g>
      )}
      {stall === "shadow" && (
        <g>
          <rect x="196" y="8" width="110" height="78" rx="6" fill="#FFF7E0" stroke={INK} strokeWidth="3" />
          <path d="M40 50 L140 18 V82 Z" fill="#FFF3A6" opacity="0.6" />
          <Torch x={34} y={50} s={0.9} />
          <g className={glow ? "wf-cause" : undefined} transform="translate(104 18) scale(0.66)"><PuppetArt kind="bunny" look={win ? "puppet" : "clear"} colour={colour} /></g>
          <g transform="translate(222 14) scale(0.66)"><PuppetArt kind="bunny" look={win ? "dark" : "faint"} /></g>
        </g>
      )}
      {stall === "magnet" && (
        <g>
          <path d="M60 4 V20" stroke={INK} strokeWidth="3" />
          <Magnet x={60} y={46} s={0.9} />
          <g className={glow ? "wf-cause" : undefined} transform={win ? "translate(39 52) scale(0.42)" : "translate(78 62) scale(0.42)"}>
            <path d={win ? CLIP : CLIP_FLAT} fill="none" stroke={INK} strokeWidth="14" strokeLinecap="round" />
            <path d={win ? CLIP : CLIP_FLAT} fill="none" stroke={colour} strokeWidth="8" strokeLinecap="round" />
          </g>
          <text x="122" y="60" className="wf-svg-tag">{win ? "steel clip" : "aluminium clip"}</text>
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------- prompt icons, sticker

export function FairIcon({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      {(kind === "wagon" || kind === "car") && <g transform="translate(4 18)"><Wagon colour={WF.red} car={kind === "car"} /></g>}
      {kind === "drum" && <Drum s={0.6} cx={32} base={56} />}
      {kind === "band" && <g transform="scale(0.53)"><BandBox /></g>}
      {kind === "bell" && <g transform="scale(0.53)"><Bell /></g>}
      {kind === "chime" && <g transform="translate(17 0) scale(0.5)"><ChimeTube x={30} len={100} /></g>}
      {kind.startsWith("puppet") && <g transform="translate(6 4) scale(0.56)"><PuppetArt kind={(kind.split("-")[1] ?? "bunny") as Puppet} look="puppet" /></g>}
      {kind === "torch" && <g><path d="M30 32 L62 18 V46 Z" fill="#FFF3A6" /><Torch x={24} y={32} s={0.8} /></g>}
      {kind === "lolly" && <g transform="translate(-8 -6) scale(0.95)"><Food k="ice lolly" /></g>}
      {kind === "chocolate" && <g transform="translate(-8 -8)"><Food k="chocolate" /></g>}
      {kind === "magnet" && <Magnet x={32} y={34} s={1} />}
      {kind === "ticket" && <TicketShape w={60} h={34} x={2} y={15} />}
    </svg>
  );
}

function TicketShape({ w, h, x, y, children }: { w: number; h: number; x: number; y: number; children?: ReactNode }) {
  const r = h * 0.18;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0 H${w} V${h / 2 - r} A${r} ${r} 0 0 0 ${w} ${h / 2 + r} V${h} H0 V${h / 2 + r} A${r} ${r} 0 0 0 0 ${h / 2 - r} Z`} fill={WF.yellow} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d={`M${w * 0.72} 4 V${h - 4}`} stroke={WF.yellowDeep} strokeWidth="2.5" strokeDasharray="3 3" />
      <path d={`M${w * 0.35} ${h * 0.22} L${w * 0.4} ${h * 0.42} L${w * 0.5} ${h * 0.44} L${w * 0.42} ${h * 0.58} L${w * 0.45} ${h * 0.8} L${w * 0.35} ${h * 0.68} L${w * 0.25} ${h * 0.8} L${w * 0.28} ${h * 0.58} L${w * 0.2} ${h * 0.44} L${w * 0.3} ${h * 0.42} Z`} fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      {children}
    </g>
  );
}

export function GoldenTicketSticker() {
  return (
    <svg viewBox="0 0 240 240" className="wf-sticker" role="img" aria-label="Golden Ticket sticker: a shining ticket stamped with Dabble's goggles">
      <circle cx="120" cy="120" r="112" fill="#FFF6D6" stroke={INK} strokeWidth="6" />
      <circle cx="120" cy="120" r="96" fill="none" stroke={WF.yellowDeep} strokeWidth="3" strokeDasharray="6 6" />
      <g transform="rotate(-10 120 120)">
        <TicketShape w={170} h={96} x={35} y={72} />
        {/* Dabble's goggles stamp */}
        <g transform="translate(150 120)">
          <rect x="-22" y="-12" width="44" height="24" rx="12" fill="#BDEBFF" stroke={INK} strokeWidth="3.5" />
          <path d="M0 -12 V12" stroke={INK} strokeWidth="3" />
          <path d="M-14 -4 L-8 -8 M8 -4 L14 -8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
      {[[46, 52], [196, 60], [186, 196], [52, 188]].map(([x, y], i) => <path key={i} d={`M${x} ${y! - 10} L${x! + 3} ${y! - 3} L${x! + 10} ${y} L${x! + 3} ${y! + 3} L${x} ${y! + 10} L${x! - 3} ${y! + 3} L${x! - 10} ${y} L${x! - 3} ${y! - 3} Z`} fill={WF.yellow} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />)}
      <text x="120" y="222" textAnchor="middle" className="wf-sticker-text">WONDER FAIR</text>
    </svg>
  );
}

/** Wagon colour for an index (ticket and lanes). */
export const wagonFill = (i: number): string => WAGON_FILL[WAGON_COLOURS[i % WAGON_COLOURS.length]!];
/** Instrument names for aria labels. */
export const INSTRUMENT_NAME: Record<Instrument, string> = { drum: "drum", band: "rubber band on a box", bell: "bell" };
export type { PitchProp };
