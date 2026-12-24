import { memo } from "react";
import { Brix } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { type Kind, type Truss, type Turn, hubR, jointAt } from "./logic";

/**
 * Brix's Gear Garage — original SVG art. Older register (ages 12–14): workshop steel-navy and safety yellow (Brix's
 * colours, never yellow + black), drafting-paper diagrams, ink outline #2B2140. Every diagram is drawn from the item's
 * numbers (tooth counts, joint coordinates), so the picture is the model. Functional motion only (gears turn at
 * speeds ∝ 1 / teeth so they stay meshed); reduced motion stops every turn (CSS).
 */
export const INK = "#2B2140";
export const GG = {
  navy: "#34557A", navyDeep: "#22384F", navyLight: "#7896BA", steel: "#B9C6D4", steelDark: "#8798AB",
  yellow: "#FFD43B", yellowDeep: "#F0B91C", paper: "#F6F3EA", grid: "#DCE3EA", wood: "#C99A62", woodDeep: "#9A6B3C",
  tension: "#2F6DB0", compression: "#C0532B", zero: "#7A7486", glow: "#FFC24D", glowEdge: "#9A6200", grass: "#7FB069", hill: "#B9925E", sky: "#DDEBF5", tail: "#D9A86C",
} as const;
const S = { stroke: INK, strokeLinejoin: "round" as const };

// ---------------------------------------------------------------- gears

/** A spur gear outline with exactly `teeth` teeth: pitch radius r = module × teeth / 2. */
export function gearPath(teeth: number, module: number): string {
  const r = (module * teeth) / 2, ra = r + 0.9 * module, rr = r - 1.1 * module, pitch = (2 * Math.PI) / teeth;
  const pt = (rad: number, a: number) => `${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const c = i * pitch;
    d += `${i === 0 ? "M" : "L"}${pt(rr, c - 0.3 * pitch)} L${pt(ra, c - 0.16 * pitch)} L${pt(ra, c + 0.16 * pitch)} L${pt(rr, c + 0.3 * pitch)} `;
  }
  return `${d}Z`;
}
export interface GearSpec { x: number; y: number; teeth: number; label: string; phase: number; turn?: Turn | null; tone?: "steel" | "yellow" | "navy" }
/** Lay a straight train out along y = cy, meshing (centers T₁ + T₂ apart) with the teeth interleaved. */
export function layoutTrain(teeth: readonly number[], module: number, x0: number, cy: number, labels: readonly string[]): GearSpec[] {
  const out: GearSpec[] = [];
  let x = x0 + (module * teeth[0]!) / 2 + module;
  let phase = 0;
  teeth.forEach((t, i) => {
    if (i > 0) {
      const prev = teeth[i - 1]!;
      x += (module * (prev + t)) / 2;
      // the tooth of the previous gear nearest the contact line (angle 0) meets a gap on this gear (angle π)
      const pp = (2 * Math.PI) / prev, pc = (2 * Math.PI) / t;
      const prevPhase = out[i - 1]!.phase;
      const tooth0 = prevPhase + Math.round(-prevPhase / pp) * pp; // the tooth nearest angle 0, in [−p/2, p/2]
      const beta = (tooth0 * prev) / t;
      phase = Math.PI - beta + pc / 2;
    }
    out.push({ x, y: cy, teeth: t, label: labels[i] ?? "", phase });
  });
  return out;
}
/** Curved arrow around a gear showing its turn (clockwise or counterclockwise in screen space). */
export function TurnArrow({ r, turn, tone = INK, side = "top" }: { r: number; turn: Turn; tone?: string; side?: "top" | "bottom" }) {
  // the arc runs over the top or under the bottom of the gear (away from its letter); clockwise = left → right on top
  const a0 = side === "top" ? -Math.PI * 0.8 : Math.PI * 0.2, a1 = side === "top" ? -Math.PI * 0.2 : Math.PI * 0.8;
  const R = r + 7;
  const [s, e] = turn === "cw" ? [a0, a1] : [a1, a0];
  const p = (a: number) => `${(R * Math.cos(a)).toFixed(1)} ${(R * Math.sin(a)).toFixed(1)}`;
  const tip = e, dir = turn === "cw" ? 1 : -1;
  const tx = R * Math.cos(tip), ty = R * Math.sin(tip);
  const nx = -Math.sin(tip) * dir, ny = Math.cos(tip) * dir; // tangent
  const ox = Math.cos(tip), oy = Math.sin(tip); // outward
  const head = `M${(tx + nx * 9).toFixed(1)} ${(ty + ny * 9).toFixed(1)} L${(tx + ox * 6).toFixed(1)} ${(ty + oy * 6).toFixed(1)} L${(tx - ox * 6).toFixed(1)} ${(ty - oy * 6).toFixed(1)} Z`;
  return (
    <g className="gg-turnarrow" data-turn={turn}>
      <path d={`M${p(s)} A${R} ${R} 0 0 ${turn === "cw" ? 1 : 0} ${p(e)}`} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" />
      <path d={head} fill={tone} stroke={tone} strokeWidth="1.5" strokeLinejoin="round" />
    </g>
  );
}

/** One gear: body, hub, the tooth count in the hub, its letter outside. `spin` turns it (CSS) at a speed ∝ 1 / teeth. */
export function Gear({ g, module, spin, labelAt = "top", labelR, crank = false, glow = false, showTeeth = true }: { g: GearSpec; module: number; spin: Turn | null; labelAt?: "top" | "bottom"; labelR?: number; crank?: boolean; glow?: boolean; showTeeth?: boolean }) {
  const r = (module * g.teeth) / 2;
  const lr = Math.max(r, labelR ?? 0); // a wide letter label clears a bigger neighbour too
  const fill = g.tone === "yellow" ? GG.yellow : g.tone === "navy" ? GG.navyLight : GG.steel;
  const hub = hubR(r, module);
  const dur = `${(g.teeth * 0.32).toFixed(2)}s`;
  return (
    <g transform={`translate(${g.x.toFixed(1)} ${g.y.toFixed(1)})`}>
      {glow && <circle r={r + module * 1.6} fill="none" stroke={GG.glow} strokeWidth="6" opacity="0.8" />}
      <g className={`gg-gear ${spin ? `is-spin spin-${spin}` : ""}`} style={{ "--dur": dur } as React.CSSProperties}>
        <g transform={`rotate(${((g.phase * 180) / Math.PI).toFixed(2)})`}>
          <path d={gearPath(g.teeth, module)} fill={fill} {...S} strokeWidth="2.5" />
          {/* a spoke mark shows the turning */}
          <path d={`M0 0 L${(r - module * 2).toFixed(1)} 0`} stroke={GG.navyDeep} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
        </g>
      </g>
      <circle r={hub} fill="#fff" {...S} strokeWidth="2.5" />
      {showTeeth && <text y="5.5" textAnchor="middle" className="gg-svg-teeth">{g.teeth}</text>}
      {crank && <g className="gg-crank"><path d={`M${-hub} 0 L${-hub - 16} 0`} stroke={INK} strokeWidth="6" strokeLinecap="round" /><circle cx={-hub - 18} cy={0} r="7" fill={GG.yellow} {...S} strokeWidth="2.5" /></g>}
      {g.label && <text y={labelAt === "top" ? -lr - module - 10 : lr + module + 22} textAnchor="middle" className="gg-svg-strong gg-halo">{g.label}</text>}
    </g>
  );
}

// ---------------------------------------------------------------- chain drive

/** Front sprocket (with pedal crank) and rear sprocket (on the wheel), linked by a chain; teeth drawn exactly. */
export function ChainDrive({ front, rear, w = 400, h = 230, spin = null, rears, frontTurn = null, rearTurn = null, highlight = null }: {
  front: number; rear: number; w?: number; h?: number; spin?: Turn | null; rears?: readonly number[]; frontTurn?: Turn | null; rearTurn?: Turn | null; highlight?: number | null;
}) {
  const module = 2.4;
  const rf = (module * front) / 2, rr = (module * rear) / 2;
  const fx = w * 0.7, rx = w * 0.27, cy = h * 0.55;
  const wheelR = Math.min(h * 0.42, 96);
  // outer tangents of two circles (open chain)
  const dx = fx - rx, L = Math.abs(dx);
  const ang = Math.asin((rf - rr) / L);
  const t1 = { x: rx + rr * Math.sin(ang), y: cy - rr * Math.cos(ang) }, t2 = { x: fx + rf * Math.sin(ang), y: cy - rf * Math.cos(ang) };
  const b1 = { x: rx + rr * Math.sin(ang), y: cy + rr * Math.cos(ang) }, b2 = { x: fx + rf * Math.sin(ang), y: cy + rf * Math.cos(ang) };
  const durF = `${(front * 0.32).toFixed(2)}s`, durR = `${(rear * 0.32).toFixed(2)}s`;
  const cassette = rears && rears.length > 1 ? rears : null;
  return (
    <g>
      {/* the back wheel, with the rear sprocket fixed to it */}
      <circle cx={rx} cy={cy} r={wheelR} fill="none" stroke={INK} strokeWidth="9" opacity="0.85" />
      <circle cx={rx} cy={cy} r={wheelR - 8} fill="none" stroke={GG.steelDark} strokeWidth="2" />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${rx} ${cy} L${(rx + (wheelR - 8) * Math.cos((i * Math.PI) / 4)).toFixed(1)} ${(cy + (wheelR - 8) * Math.sin((i * Math.PI) / 4)).toFixed(1)}`} stroke={GG.steelDark} strokeWidth="1.5" />)}
      {cassette
        ? cassette.map((t, i) => {
          const r = (module * t) / 2;
          return <path key={t} d={gearPath(t, module)} transform={`translate(${rx} ${cy})`} fill={highlight === i ? GG.yellow : i % 2 ? GG.steel : "#D5DEE7"} {...S} strokeWidth={highlight === i ? 3 : 1.8} opacity={0.55 + (0.45 * (i + 1)) / cassette.length} data-r={r} />;
        })
        : (
          <g transform={`translate(${rx} ${cy})`}>
            <g className={`gg-gear ${spin ? `is-spin spin-${spin}` : ""}`} style={{ "--dur": durR } as React.CSSProperties}><path d={gearPath(rear, module)} fill={GG.steel} {...S} strokeWidth="2" /></g>
            <circle r="10" fill="#fff" {...S} strokeWidth="2" />
          </g>
        )}
      {/* chain */}
      <path d={`M${t1.x.toFixed(1)} ${t1.y.toFixed(1)} L${t2.x.toFixed(1)} ${t2.y.toFixed(1)} M${b1.x.toFixed(1)} ${b1.y.toFixed(1)} L${b2.x.toFixed(1)} ${b2.y.toFixed(1)}`} stroke={GG.navyDeep} strokeWidth="4" strokeDasharray="6 3" />
      {/* front sprocket + pedal crank */}
      <g transform={`translate(${fx} ${cy})`}>
        <g className={`gg-gear ${spin ? `is-spin spin-${spin}` : ""}`} style={{ "--dur": durF } as React.CSSProperties}>
          <path d={gearPath(front, module)} fill={GG.steel} {...S} strokeWidth="2" />
          <path d={`M0 0 L${rf + 18} 0`} stroke={INK} strokeWidth="7" strokeLinecap="round" />
          <rect x={rf + 12} y="-6" width="20" height="12" rx="3" fill={GG.yellow} {...S} strokeWidth="2.5" />
        </g>
        <circle r="13" fill="#fff" {...S} strokeWidth="2.5" />
        {frontTurn && <TurnArrow r={rf + module} turn={frontTurn} />}
      </g>
      {rearTurn && <g transform={`translate(${rx} ${cy})`}><TurnArrow r={wheelR} turn={rearTurn} tone={GG.tension} /></g>}
    </g>
  );
}

// ---------------------------------------------------------------- truss

export interface TrussLayout { u: number; ox: number; oy: number; w: number; h: number }
/** Scale and place a truss in a viewBox 400 wide; room above for loads and below for supports and labels. */
export function trussLayout(t: Truss, loads?: Readonly<Record<string, number>>): TrussLayout {
  const span = Math.max(...t.joints.map((j) => j.x));
  const u = Math.min(320 / span, 40);
  const ox = (400 - span * u) / 2;
  // room above for load arrows, below for supports, letters and hanging loads; a caption line when several loads share one
  const multi = loads ? Object.values(loads).filter((kN) => kN > 0).length > 1 : false;
  const top = 52, bottom = 58 + (multi ? 22 : 0);
  return { u, ox, oy: top + 4 * u, w: 400, h: top + 4 * u + bottom };
}
export const jx = (L: TrussLayout, x: number) => L.ox + x * L.u;
export const jy = (L: TrussLayout, y: number) => L.oy - y * L.u;
/** Midpoint of a member in viewBox units (for tags and the HTML buttons laid over the diagram). */
export function memberMid(t: Truss, L: TrussLayout, id: string): { x: number; y: number } {
  const m = t.members.find((x) => x.id === id)!;
  const a = jointAt(t, m.a), b = jointAt(t, m.b);
  return { x: jx(L, (a.x + b.x) / 2), y: jy(L, (a.y + b.y) / 2) };
}
const KIND_COLOR: Record<Kind, string> = { T: GG.tension, C: GG.compression, Z: GG.zero };
export const KIND_GLYPH: Record<Kind, string> = { T: "T", C: "C", Z: "0" };
/**
 * The truss drawing. `kinds` (member → T/C/0) shows tags at the midpoints, each with its letter (state is never shown
 * by colour alone: tension members are also drawn double, compression thick, no-force dashed). `glow` marks asked
 * members; `cut` draws the cut test arrows on one member (pull apart or push together).
 */
export const TrussSvg = memo(function TrussSvg({ t, loads, kinds = {}, glow = [], cut = null, ghostLoad = null, showTags = true }: {
  t: Truss; loads: Readonly<Record<string, number>>; kinds?: Readonly<Record<string, Kind | undefined>>; glow?: readonly string[]; cut?: { member: string; kind: Kind } | null;
  ghostLoad?: string | null; showTags?: boolean;
}) {
  const L = trussLayout(t, loads);
  const span = Math.max(...t.joints.map((j) => j.x));
  return (
    <g>
      <rect width={L.w} height={L.h} rx="12" fill={GG.paper} />
      {/* faint drafting grid, one square per truss unit */}
      {Array.from({ length: span + 1 }, (_, i) => <path key={`v${i}`} d={`M${jx(L, i)} ${jy(L, 4) - 6} V${L.oy + 6}`} stroke={GG.grid} strokeWidth="1" />)}
      {Array.from({ length: 5 }, (_, i) => <path key={`h${i}`} d={`M${L.ox - 6} ${jy(L, i)} H${jx(L, span) + 6}`} stroke={GG.grid} strokeWidth="1" />)}
      {/* members */}
      {t.members.map((mb) => {
        const a = jointAt(t, mb.a), b = jointAt(t, mb.b);
        const k = kinds[mb.id];
        const d = `M${jx(L, a.x)} ${jy(L, a.y)} L${jx(L, b.x)} ${jy(L, b.y)}`;
        return (
          <g key={mb.id} data-member={mb.id}>
            {/* the asked member: a dark-amber outline (5:1 on the paper) around a white channel, so it stands out by shape
                as well as colour */}
            {glow.includes(mb.id) && <><path className="gg-glow" d={d} stroke={GG.glowEdge} strokeWidth="18" strokeLinecap="round" /><path d={d} stroke="#FFFFFF" strokeWidth="12" strokeLinecap="round" /></>}
            <path d={d} stroke={k ? KIND_COLOR[k] : GG.navy} strokeWidth={k === "C" ? 9 : 7} strokeLinecap="round" strokeDasharray={k === "Z" ? "5 6" : undefined} />
            {k === "T" && <path d={d} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />}
          </g>
        );
      })}
      {/* cut test arrows (text equivalent in the method card and the model) */}
      {cut && (() => {
        const m = memberMid(t, L, cut.member);
        const mb = t.members.find((x) => x.id === cut.member)!;
        const a = jointAt(t, mb.a), b = jointAt(t, mb.b);
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const ux = (b.x - a.x) / len, uy = -(b.y - a.y) / len;
        const out = cut.kind === "T";
        const arr = (s: number) => {
          const cx = m.x + ux * 22 * s, cy = m.y + uy * 22 * s;
          const tip = out ? 1 : -1;
          const hx = cx + ux * 10 * s * tip, hy = cy + uy * 10 * s * tip;
          return <path key={s} d={`M${(cx - ux * 8 * s * tip).toFixed(1)} ${(cy - uy * 8 * s * tip).toFixed(1)} L${hx.toFixed(1)} ${hy.toFixed(1)}`} stroke={INK} strokeWidth="3.5" markerEnd="url(#gg-arrowhead)" />;
        };
        return (
          <g className="gg-cut" data-cut={cut.kind}>
            <path d={`M${(m.x - uy * 12).toFixed(1)} ${(m.y - ux * 12).toFixed(1)} L${(m.x + uy * 12).toFixed(1)} ${(m.y + ux * 12).toFixed(1)}`} stroke={INK} strokeWidth="3" strokeDasharray="3 3" />
            {arr(1)}{arr(-1)}
          </g>
        );
      })()}
      <defs>
        <marker id="gg-arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={INK} /></marker>
      </defs>
      {/* joints and their letters (top joints labelled above-left, bottom joints below-left; never on a member) */}
      {t.joints.map((j) => (
        <g key={j.id}>
          <circle cx={jx(L, j.x)} cy={jy(L, j.y)} r="6" fill="#fff" {...S} strokeWidth="2.5" />
          <text x={jx(L, j.x) - (j.id === t.pin || j.id === t.roller ? 26 : 13)} y={j.y > 0 ? jy(L, j.y) - 10 : jy(L, j.y) + 22} textAnchor="middle" className="gg-svg-joint gg-halo">{j.id}</text>
        </g>
      ))}
      {/* supports: pin (triangle) and roller (triangle on wheels) */}
      {[t.pin, t.roller].map((id) => {
        const j = jointAt(t, id);
        const x = jx(L, j.x), y = jy(L, j.y);
        return (
          <g key={id}>
            <path d={`M${x} ${y + 6} L${x - 13} ${y + 26} L${x + 13} ${y + 26} Z`} fill={GG.steel} {...S} strokeWidth="2.5" />
            {id === t.roller ? <><circle cx={x - 7} cy={y + 31} r="4.5" fill="#fff" {...S} strokeWidth="2" /><circle cx={x + 7} cy={y + 31} r="4.5" fill="#fff" {...S} strokeWidth="2" /></> : <path d={`M${x - 17} ${y + 27} H${x + 17}`} stroke={INK} strokeWidth="3" />}
          </g>
        );
      })}
      {/* example loads: an arrow down onto each loaded joint, its value beside the arrow */}
      {/* one load: its value beside the arrow; several equal loads: one caption below the truss (labels never crowd) */}
      {Object.entries(loads).filter(([, kN]) => kN > 0).map(([id, kN], _i, all) => <LoadArrow key={id} L={L} t={t} id={id} kN={kN} label={all.length === 1} />)}
      {Object.values(loads).filter((kN) => kN > 0).length > 1 && <text x={L.w / 2} y={L.h - 6} textAnchor="middle" className="gg-svg-load gg-halo">Each arrow: {Object.values(loads).find((kN) => kN > 0)} kN</text>}
      {ghostLoad && <g opacity="0.45"><LoadArrow L={L} t={t} id={ghostLoad} kN={0} ghost /></g>}
      {/* member tags */}
      {showTags && t.members.map((mb) => {
        const k = kinds[mb.id];
        if (!k) return null;
        const m = memberMid(t, L, mb.id);
        return (
          <g key={`tag${mb.id}`} className="gg-tag" data-tag={mb.id}>
            <circle cx={m.x} cy={m.y} r="11" fill="#fff" stroke={KIND_COLOR[k]} strokeWidth="3" />
            <text x={m.x} y={m.y + 5} textAnchor="middle" className="gg-svg-tag" fill={KIND_COLOR[k]}>{KIND_GLYPH[k]}</text>
          </g>
        );
      })}
    </g>
  );
});
function LoadArrow({ L, t, id, kN, ghost = false, label = true }: { L: TrussLayout; t: Truss; id: string; kN: number; ghost?: boolean; label?: boolean }) {
  const j = jointAt(t, j0(t, id));
  const x = jx(L, j.x), y = jy(L, j.y);
  const top = j.y > 0;
  // labels sit on the side of the arrow away from the nearer end, so they never leave the picture
  const right = j.x * 2 > Math.max(...t.joints.map((q) => q.x));
  // top joints: the arrow comes down from above; bottom joints: the load hangs below on a hook
  const y1 = top ? y - 46 : y + 8, y2 = top ? y - 8 : y + 44;
  return (
    <g className="gg-load">
      <path d={`M${x} ${y1} L${x} ${y2 - 8}`} stroke={ghost ? GG.steelDark : GG.compression} strokeWidth="4" strokeDasharray={ghost ? "4 4" : undefined} />
      <path d={`M${x - 7} ${y2 - 9} L${x} ${y2} L${x + 7} ${y2 - 9} Z`} fill={ghost ? GG.steelDark : GG.compression} />
      {!ghost && label && <text x={right ? x - 9 : x + 9} y={top ? y1 + 12 : y2 - 2} textAnchor={right ? "end" : "start"} className="gg-svg-load gg-halo">{kN} kN</text>}
    </g>
  );
}
const j0 = (_t: Truss, id: string) => id;

// ---------------------------------------------------------------- Hill Climb Day

/** Lookout Hill in profile: a gentle start, the steep part, the summit flag. The kart sits where `at` says (0…1). */
export function HillScene({ w = 400, h = 236, at = 0.48, stalled = true, kartTone = GG.yellow }: { w?: number; h?: number; at?: number; stalled?: boolean; kartTone?: string }) {
  const ground = (x: number) => {
    // flat → steep → summit plateau
    const u = x / w;
    if (u < 0.25) return h - 40;
    if (u < 0.82) return h - 40 - ((u - 0.25) / 0.57) ** 1.4 * (h - 110);
    return 70;
  };
  const pts = Array.from({ length: 41 }, (_, i) => (i * w) / 40);
  const path = `M0 ${h} ${pts.map((x) => `L${x.toFixed(1)} ${ground(x).toFixed(1)}`).join(" ")} L${w} ${h} Z`;
  const kx = at * w, ky = ground(kx);
  const slope = Math.atan2(ground(kx + 4) - ground(kx - 4), 8);
  return (
    <g>
      <rect width={w} height={h} rx="12" fill={GG.sky} />
      <path d={path} fill={GG.grass} {...S} strokeWidth="3" />
      <path d={`M${(0.25 * w).toFixed(0)} ${h - 36} L${(0.82 * w).toFixed(0)} 74`} stroke={GG.hill} strokeWidth="3" strokeDasharray="4 6" opacity="0.7" />
      {/* summit flag */}
      <g transform={`translate(${w * 0.9} 70)`}><path d="M0 0 V-40" stroke={INK} strokeWidth="3" /><path d="M0 -40 L24 -32 L0 -24 Z" fill={GG.yellow} {...S} strokeWidth="2.5" /></g>
      <g transform={`translate(${kx.toFixed(1)} ${ky.toFixed(1)}) rotate(${((slope * 180) / Math.PI).toFixed(1)})`}>
        <Kart tone={kartTone} />
        {stalled && <path d="M-26 0 L-36 0 L-26 -10 Z" fill={GG.woodDeep} {...S} strokeWidth="2" />}
      </g>
    </g>
  );
}
/** A pedal kart carrying sandbags and the Pedal-Bot (never a passenger). Drawn with its wheels on y = 0. */
export function Kart({ tone = GG.yellow }: { tone?: string }) {
  return (
    <g>
      <rect x="-24" y="-24" width="48" height="12" rx="5" fill={tone} {...S} strokeWidth="2.5" />
      <rect x="-20" y="-36" width="14" height="12" rx="3" fill={GG.wood} {...S} strokeWidth="2" />
      <PedalBot x={6} y={-24} />
      <circle cx="-15" cy="-8" r="8" fill={GG.navyDeep} {...S} strokeWidth="2.5" />
      <circle cx="16" cy="-8" r="8" fill={GG.navyDeep} {...S} strokeWidth="2.5" />
    </g>
  );
}
/** Toggle's Pedal-Bot: a small boxy robot that pedals the same way every run. */
export function PedalBot({ x = 0, y = 0, s = 1 }: { x?: number; y?: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-8" y="-22" width="16" height="14" rx="3" fill={GG.navyLight} {...S} strokeWidth="2" />
      <circle cx="-3" cy="-16" r="2" fill="#fff" /><circle cx="3" cy="-16" r="2" fill="#fff" />
      <path d="M0 -22 V-27" stroke={INK} strokeWidth="2" /><circle cx="0" cy="-28" r="2.2" fill={GG.yellow} stroke={INK} strokeWidth="1.5" />
      <rect x="-6" y="-8" width="12" height="8" rx="2" fill={GG.steel} {...S} strokeWidth="2" />
    </g>
  );
}

// ---------------------------------------------------------------- scene, sticker, icons

export function GarageBackground() {
  return (
    <svg className="gg-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="900" fill="#D9DFE6" />
      {/* the garage roof truss (the one the team checks) */}
      <g opacity="0.9">
        <path d="M0 150 L800 30 L1600 150" fill="none" stroke={GG.navyDeep} strokeWidth="16" strokeLinejoin="round" />
        <path d="M0 150 H1600" stroke={GG.navyDeep} strokeWidth="12" />
        {[200, 400, 600, 1000, 1200, 1400].map((x) => <path key={x} d={`M${x} 150 L${x < 800 ? x + 100 : x - 100} ${150 - (x < 800 ? (x + 100) : (1700 - x)) * 0.15}`} stroke={GG.navy} strokeWidth="8" />)}
        <path d="M800 30 V150" stroke={GG.navy} strokeWidth="9" />
      </g>
      {/* pegboard wall with tools and spare gears */}
      <rect x="80" y="210" width="620" height="360" rx="10" fill="#C9B793" {...S} strokeWidth="5" />
      {Array.from({ length: 12 * 7 }, (_, i) => <circle key={i} cx={110 + (i % 12) * 50} cy={240 + Math.floor(i / 12) * 48} r="4" fill="#A8946C" />)}
      <g transform="translate(220 330)"><path d={gearPath(18, 6)} fill={GG.steel} {...S} strokeWidth="4" /><circle r="16" fill="#fff" {...S} strokeWidth="4" /></g>
      <g transform="translate(330 430)"><path d={gearPath(12, 6)} fill={GG.yellow} {...S} strokeWidth="4" /><circle r="12" fill="#fff" {...S} strokeWidth="4" /></g>
      <path d="M480 270 L470 470 M520 270 L530 470" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <rect x="455" y="250" width="90" height="30" rx="8" fill={GG.yellow} {...S} strokeWidth="4" />
      <path d="M600 280 V480" stroke={GG.steelDark} strokeWidth="14" strokeLinecap="round" /><circle cx="600" cy="270" r="18" fill="none" stroke={GG.steelDark} strokeWidth="10" />
      {/* test sheet on a clipboard */}
      <g transform="translate(1160 230)">
        <rect width="270" height="330" rx="12" fill={GG.woodDeep} {...S} strokeWidth="5" />
        <rect x="22" y="40" width="226" height="270" fill="#fff" {...S} strokeWidth="4" />
        {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M42 ${80 + i * 30} H228`} stroke={GG.grid} strokeWidth="4" />)}
        <rect x="100" y="16" width="70" height="34" rx="8" fill={GG.steel} {...S} strokeWidth="4" />
      </g>
      {/* floor, workbench and a kart */}
      <rect x="0" y="640" width="1600" height="260" fill="#9AA7B4" />
      <rect x="0" y="640" width="1600" height="20" fill={GG.navyDeep} />
      <path d="M0 760 H1600" stroke="#8B97A3" strokeWidth="6" strokeDasharray="60 40" />
      <g transform="translate(800 720) scale(4.2)"><Kart /></g>
    </svg>
  );
}

/** Sticker "Gear Garage": two meshed gears (one striped like Brix's ruler tail) and a little summit flag. */
export function GearGarageSticker() {
  // module 4.2: the pair spans x 37–163 at y 120, inside the navy disc (r 78), clear of the flag above
  const left = layoutTrain([16, 12], 4.2, 37.4, 120, ["", ""]);
  return (
    <svg className="gg-sticker" viewBox="0 0 200 200" role="img" aria-label="Gear Garage sticker: two meshed gears, one striped like Brix's ruler tail, and a little summit flag">
      <circle cx="100" cy="100" r="92" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="78" fill={GG.navy} stroke={INK} strokeWidth="4" />
      {left.map((g, i) => (
        <g key={i} transform={`translate(${g.x} ${g.y}) rotate(${((g.phase * 180) / Math.PI).toFixed(1)})`}>
          <path d={gearPath(g.teeth, 4.2)} fill={i === 0 ? GG.tail : GG.yellow} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
          {i === 0 && [-20, -10, 0, 10, 20].map((y) => <path key={y} d={`M-14 ${y} H${y % 20 === 0 ? 2 : -4}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />)}
          <circle r="9" fill="#fff" stroke={INK} strokeWidth="3" />
        </g>
      ))}
      <g transform="translate(100 54)"><path d="M0 22 L20 -6 L40 22 Z" fill={GG.grass} stroke={INK} strokeWidth="3" strokeLinejoin="round" /><path d="M20 -6 V-24" stroke={INK} strokeWidth="3" /><path d="M20 -24 L36 -18 L20 -12 Z" fill={GG.yellow} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /></g>
    </svg>
  );
}
export function NoBasket() {
  return <span className="gg-nobasket" aria-hidden="true" />;
}
/** Prompt icons per inner game (objectKind), drawn for a small square. */
export function GgObject({ kind }: { kind: string }) {
  switch (kind) {
    case "truss": return <svg viewBox="0 0 64 64" className="gg-icon" aria-hidden="true"><path d="M6 48 L32 14 L58 48 Z M32 14 V48" fill="none" stroke={GG.navy} strokeWidth="5" strokeLinejoin="round" /></svg>;
    case "track": return <svg viewBox="0 0 64 64" className="gg-icon" aria-hidden="true"><rect x="10" y="6" width="44" height="54" rx="6" fill="#fff" stroke={INK} strokeWidth="4" />{[22, 32, 42].map((y) => <path key={y} d={`M18 ${y} H46`} stroke={GG.navy} strokeWidth="4" />)}</svg>;
    case "review": return <svg viewBox="0 0 64 64" className="gg-icon" aria-hidden="true"><rect x="6" y="10" width="52" height="44" rx="5" fill="#fff" stroke={INK} strokeWidth="4" /><path d="M6 24 H58 M6 38 H58 M24 10 V54 M41 10 V54" stroke={GG.navy} strokeWidth="3" /></svg>;
    case "climb": return <svg viewBox="0 0 64 64" className="gg-icon" aria-hidden="true"><path d="M2 58 L40 18 L62 18 V58 Z" fill={GG.grass} stroke={INK} strokeWidth="4" strokeLinejoin="round" /><path d="M50 18 V2 L62 7 L50 12" fill={GG.yellow} stroke={INK} strokeWidth="3" /></svg>;
    default: return <svg viewBox="-34 -34 68 68" className="gg-icon" aria-hidden="true"><path d={gearPath(12, 4.4)} fill={GG.steel} stroke={INK} strokeWidth="3" /><circle r="8" fill="#fff" stroke={INK} strokeWidth="3" /></svg>;
  }
}
export function BrixMascot({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) {
  return <Brix state={state === "celebrating" ? "encouraging" : state} talking={talking} size={size ?? "100%"} />;
}
