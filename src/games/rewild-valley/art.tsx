import { useSyncExternalStore } from "react";
import { INK } from "../../characters/palette";
import { type FoodId, type OrgId, foodsOf, org } from "./logic";

/**
 * Ripple's Rewild Valley — original SVG art in a survey-map style: a paper map sheet with contour lines, a grid, a north
 * arrow and a scale bar; the valley rewilds as the round goes on (grey tarmac and a straight concrete channel fade into
 * meadow, wood and a winding stream, and survey pins mark returning species). Data overlays (web pills, energy bars, the
 * example temperature record) sit on top of the map. Flat fills with the Critter Crew ink outline; a calm palette for
 * ages 11–14 (paper, moss, slate, Ripple's seafoam as the accent). Hollow Brook is fictional; no real maps or brands.
 */
export const RV = {
  paper: "#F6F2E4",
  paperDeep: "#EAE2CA",
  grid: "#DCD2B6",
  contour: "#B79E77",
  ink: INK,
  tarmac: "#8D9092",
  bay: "#E6E5DE",
  concrete: "#A9ACAA",
  bare: "#CBC6B8",
  water: "#79B4D6",
  waterDeep: "#2F6E99",
  meadow: "#BBD98E",
  meadowDeep: "#6FA552",
  wood: "#4E8D4D",
  woodDeep: "#2F6B3A",
  hedge: "#3F7F3A",
  seafoam: "#8EE3C8",
  deep: "#1C6B53",
  slate: "#33495E",
  warm: "#C4621A",
  cool: "#2F6FC4",
  red: "#B23A30",
  gold: "#FFD43B",
  flower: "#E7A3C4",
  flower2: "#F5D04C",
} as const;
const S = { stroke: INK, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

// ------------------------------------------------------------------------------------------------ round progress store
/** The round's progress, shared with the full-screen background (set by the board; pure UI state, never saved). */
let progress = { done: 0, total: 8 };
const listeners = new Set<() => void>();
export const valleyStore = {
  set(done: number, total: number) {
    if (progress.done === done && progress.total === total) return;
    progress = { done, total };
    for (const l of listeners) l();
  },
  get: () => progress,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};
export const useValleyProgress = () => useSyncExternalStore(valleyStore.subscribe, valleyStore.get, valleyStore.get);

/** Species that return to the valley, one per solved item (survey pins on the map). Order is illustrative. */
export const RETURNS: readonly { id: OrgId | "bee" | "dragonfly" | "otter"; x: number; y: number; name: string }[] = [
  { id: "bee", x: 300, y: 168, name: "bees" },
  { id: "grasshopper", x: 345, y: 200, name: "grasshoppers" },
  { id: "dragonfly", x: 92, y: 196, name: "dragonflies" },
  { id: "frog", x: 58, y: 214, name: "frogs" },
  { id: "vole", x: 262, y: 206, name: "voles" },
  { id: "kestrel", x: 318, y: 120, name: "a kestrel" },
  { id: "trout", x: 168, y: 150, name: "trout" },
  { id: "heron", x: 130, y: 205, name: "a heron" },
];

// ------------------------------------------------------------------------------------------------ the valley map
const MEANDER = "M262 -4 C230 30 284 56 236 84 C196 108 230 132 186 150 C146 166 162 188 118 200 C86 210 70 222 40 240";
const CHANNEL = "M262 -4 L40 240";
const TREES: readonly [number, number, number][] = [
  [40, 46, 13], [70, 34, 12], [98, 52, 14], [58, 72, 13], [124, 30, 11], [30, 96, 12], [88, 86, 12], [118, 74, 11],
  [146, 56, 12], [20, 30, 10], [150, 92, 10], [64, 110, 11], [110, 112, 10], [172, 40, 10],
];

/**
 * The survey map of Hollow Brook (400 × 236 viewBox). `stage` 0 = car park and concrete channel, 1 = rewilded;
 * `returned` survey pins mark species that came back; `plan` draws the Valley Planner's chosen features.
 */
export function ValleyMap({ stage, returned = 0, plan, idPrefix = "vm", decor = true }: { stage: number; returned?: number; plan?: readonly string[]; idPrefix?: string; decor?: boolean }) {
  const s = Math.max(0, Math.min(1, stage));
  const nTrees = 6 + Math.round(s * (TREES.length - 6));
  const has = (id: string) => !!plan?.includes(id);
  return (
    <g className="rv-map">
      <defs>
        <pattern id={`${idPrefix}-grid`} width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0 V50 H0" fill="none" stroke={RV.grid} strokeWidth="1" />
        </pattern>
        <pattern id={`${idPrefix}-stipple`} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.3" fill={RV.meadowDeep} />
          <circle cx="9" cy="9" r="1.1" fill={RV.meadowDeep} />
        </pattern>
      </defs>
      <rect width="400" height="236" fill={RV.paper} />
      {/* ground: bare grey → meadow green */}
      <rect width="400" height="236" fill={RV.bare} opacity={1 - s} />
      <rect width="400" height="236" fill={RV.meadow} opacity={s} />
      <rect width="400" height="236" fill={`url(#${idPrefix}-stipple)`} opacity={s * 0.6} />
      <rect width="400" height="236" fill={`url(#${idPrefix}-grid)`} />
      {/* contours: the wooded hill (top left) and the dry hilltop (top right) */}
      <g fill="none" stroke={RV.contour} strokeWidth="1.4">
        <path d="M-4 150 C40 120 140 140 200 96 C230 70 220 20 214 -4" />
        <path d="M-4 120 C40 96 120 112 170 76 C190 60 186 20 180 -4" />
        <path d="M-4 86 C30 70 96 84 136 56 C150 44 148 16 144 -4" />
        <path d="M300 -4 C300 30 330 60 404 70" />
        <path d="M326 -4 C328 18 352 38 404 42" />
        <path d="M352 -4 C356 8 372 18 404 18" />
      </g>
      {/* the old car park (bottom right): tarmac and bays fade as it rewilds */}
      <g opacity={1 - s}>
        <rect x="222" y="150" width="166" height="78" fill={RV.tarmac} stroke={INK} strokeWidth="2" />
        {[240, 262, 284, 306, 328, 350, 372].map((x) => <path key={x} d={`M${x} 152 V172 M${x} 206 V226`} stroke={RV.bay} strokeWidth="2" />)}
      </g>
      {/* wildflowers where the car park was */}
      <g opacity={s}>
        {[[240, 166], [262, 186], [290, 160], [314, 190], [338, 170], [362, 196], [252, 214], [304, 214], [372, 160], [330, 214]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="3.2" fill={i % 2 ? RV.flower : RV.flower2} stroke={INK} strokeWidth="1" />
        ))}
      </g>
      {/* hedgerows grow along the field edges */}
      <path d="M210 140 H396" stroke={RV.hedge} strokeWidth="5" strokeDasharray="2 5" strokeLinecap="round" opacity={s} />
      {/* the wood */}
      <g>
        {TREES.slice(0, nTrees).map(([x, y, r], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={r} fill={i < 6 ? RV.wood : RV.meadowDeep} stroke={INK} strokeWidth="1.6" />
            <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.3} fill="#fff" opacity="0.18" />
          </g>
        ))}
      </g>
      {/* the stream: a straight concrete channel that fades while the winding stream appears */}
      <path d={CHANNEL} stroke={RV.concrete} strokeWidth="12" fill="none" opacity={1 - s} />
      <path d={CHANNEL} stroke={RV.waterDeep} strokeWidth="4" fill="none" opacity={(1 - s) * 0.8} />
      <path d={MEANDER} stroke={RV.waterDeep} strokeWidth="9" fill="none" strokeLinecap="round" opacity={s} />
      <path d={MEANDER} stroke={RV.water} strokeWidth="5" fill="none" strokeLinecap="round" opacity={s} />
      {/* the road along the bottom edge and the village gate */}
      <path d="M-4 232 H404" stroke="#6F6A60" strokeWidth="6" />
      {plan && <PlanFeatures has={has} />}
      {/* survey pins for returning species */}
      {RETURNS.slice(0, returned).map((r) => (
        <g key={r.id} transform={`translate(${r.x} ${r.y})`}>
          <g className="rv-pin">
            <path d="M0 0 L-6 -10 A9 9 0 1 1 6 -10 Z" fill={RV.seafoam} stroke={INK} strokeWidth="1.6" />
            <g transform="translate(-7 -26) scale(0.35)"><SpeciesGlyph id={r.id} /></g>
          </g>
        </g>
      ))}
      {/* north arrow and scale bar */}
      {decor && <g>
      <g transform="translate(378 22)">
        <path d="M0 -14 L7 8 L0 3 L-7 8 Z" fill={RV.slate} stroke={INK} strokeWidth="1.2" />
      </g>
      <g transform="translate(300 12)">
        <rect width="40" height="5" fill={RV.slate} />
        <rect x="20" width="20" height="5" fill="#fff" stroke={RV.slate} strokeWidth="1" />
      </g>
      </g>}
    </g>
  );
}

/** Valley Planner features on the map. */
function PlanFeatures({ has }: { has: (id: string) => boolean }) {
  const pts = (xs: number[][]) => xs as [number, number][];
  return (
    <g className="rv-plan-features">
      {has("native-good") && pts([[236, 160], [258, 178], [280, 156], [300, 182], [326, 162], [350, 186], [372, 168], [246, 206], [290, 204], [338, 208]]).map(([x, y], i) => (
        <g key={`n${i}`}><circle cx={x} cy={y} r="5" fill={i % 2 ? RV.flower : RV.flower2} stroke={INK} strokeWidth="1.4" /><circle cx={x} cy={y} r="1.6" fill={INK} /></g>
      ))}
      {has("native-bad") && pts([[250, 170], [276, 190], [302, 166], [330, 192], [356, 172], [268, 210], [320, 212]]).map(([x, y], i) => (
        <circle key={`b${i}`} cx={x} cy={y} r="11" fill="#5C6B3A" stroke={INK} strokeWidth="1.6" opacity="0.9" />
      ))}
      {has("water-good") && <ellipse cx="78" cy="208" rx="30" ry="14" fill={RV.water} stroke={INK} strokeWidth="2" />}
      {has("water-bad") && <g><ellipse cx="350" cy="40" rx="24" ry="11" fill="#D9D2BE" stroke={INK} strokeWidth="2" strokeDasharray="4 3" /><path d="M336 40 h28" stroke={RV.contour} strokeWidth="2" /></g>}
      {has("path-good") && <path d="M6 136 C60 126 120 132 168 112 C196 98 198 60 196 4" stroke="#7A5A36" strokeWidth="3" strokeDasharray="7 5" fill="none" />}
      {has("path-bad") && <path d="M6 70 C50 66 100 76 160 58 C180 52 190 40 200 30" stroke={RV.red} strokeWidth="3.5" strokeDasharray="7 5" fill="none" />}
      {has("corridor-good") && <path d="M150 104 C190 128 214 146 250 150" stroke={RV.hedge} strokeWidth="8" strokeLinecap="round" strokeDasharray="3 6" fill="none" />}
      {has("corridor-bad") && <path d="M210 226 H396" stroke={RV.hedge} strokeWidth="7" strokeLinecap="round" strokeDasharray="3 6" />}
      {has("shelter-good") && pts([[48, 84], [104, 64], [74, 120]]).map(([x, y], i) => (
        <g key={`s${i}`}><rect x={x - 9} y={y - 4} width="18" height="7" rx="3" fill="#8A6239" stroke={INK} strokeWidth="1.3" /><rect x={x - 6} y={y - 10} width="12" height="6" rx="2" fill="#8A6239" stroke={INK} strokeWidth="1.3" /></g>
      ))}
      {has("shelter-bad") && pts([[48, 84], [104, 64], [74, 120]]).map(([x, y], i) => <path key={`x${i}`} d={`M${x - 6} ${y - 6} l12 12 M${x + 6} ${y - 6} l-12 12`} stroke={RV.red} strokeWidth="3" />)}
      {has("stream-good") && <path d={MEANDER} stroke={RV.water} strokeWidth="11" fill="none" strokeLinecap="round" opacity="0.85" />}
      {has("stream-bad") && <path d={CHANNEL} stroke={RV.concrete} strokeWidth="16" fill="none" />}
      {has("extra-cafe") && <g transform="translate(372 206)"><rect x="-12" y="-10" width="24" height="18" fill="#E9D3B0" stroke={INK} strokeWidth="1.6" /><path d="M-14 -10 L0 -20 L14 -10 Z" fill={RV.red} stroke={INK} strokeWidth="1.6" /></g>}
      {has("extra-parking") && <rect x="300" y="196" width="88" height="32" fill={RV.tarmac} stroke={INK} strokeWidth="2" />}
      {has("extra-feeders") && pts([[150, 124], [186, 102]]).map(([x, y], i) => <g key={`f${i}`}><path d={`M${x} ${y} v14`} stroke={INK} strokeWidth="2" /><rect x={x - 5} y={y - 8} width="10" height="9" fill={RV.gold} stroke={INK} strokeWidth="1.4" /></g>)}
    </g>
  );
}

// ------------------------------------------------------------------------------------------------ species glyphs (40 × 40)
/** Simple, original silhouettes in a 40 × 40 box for organisms and the returning species. */
export function SpeciesGlyph({ id }: { id: FoodId | "bee" | "dragonfly" | "otter" | "earthworm" }) {
  const sw = 2.2;
  switch (id) {
    case "oak": return <g><rect x="17" y="22" width="6" height="14" fill="#7A5A36" {...S} strokeWidth={sw} /><circle cx="20" cy="16" r="13" fill={RV.wood} {...S} strokeWidth={sw} /></g>;
    case "grass": return <g fill="none" stroke={RV.meadowDeep} strokeWidth="3.4" strokeLinecap="round"><path d="M10 36 Q12 18 6 6" /><path d="M20 36 V6" /><path d="M30 36 Q28 18 34 8" /><path d="M15 36 Q18 22 14 14" /></g>;
    case "algae": return <g><ellipse cx="20" cy="28" rx="16" ry="9" fill="#8C8C80" {...S} strokeWidth={sw} /><path d="M8 24 Q20 16 32 24" stroke="#4E9A3E" strokeWidth="4" fill="none" /></g>;
    case "bramble": return <g><path d="M20 4 C34 10 34 30 20 36 C6 30 6 10 20 4 Z" fill={RV.meadowDeep} {...S} strokeWidth={sw} /><circle cx="30" cy="30" r="5" fill="#4A2A5E" {...S} strokeWidth={1.6} /></g>;
    case "vole": return <g><ellipse cx="21" cy="24" rx="14" ry="10" fill="#9A7652" {...S} strokeWidth={sw} /><circle cx="11" cy="17" r="4" fill="#9A7652" {...S} strokeWidth={1.6} /><circle cx="9" cy="23" r="1.5" fill={INK} /></g>;
    case "grasshopper": return <g><ellipse cx="20" cy="22" rx="14" ry="5" fill="#7DB54A" {...S} strokeWidth={sw} /><path d="M14 22 L8 34 M24 22 L32 34 L36 30" fill="none" {...S} strokeWidth={sw} /></g>;
    case "caterpillar": return <g>{[8, 16, 24, 32].map((x) => <circle key={x} cx={x} cy={24} r="5.5" fill="#9CC95A" {...S} strokeWidth={1.8} />)}<circle cx="33" cy="22" r="1.4" fill={INK} /></g>;
    case "bluetit": return <g><ellipse cx="20" cy="22" rx="12" ry="11" fill={RV.flower2} {...S} strokeWidth={sw} /><path d="M10 16 Q20 4 30 16 Z" fill="#3F7FD0" {...S} strokeWidth={1.8} /><path d="M30 20 l6 2 l-6 2" fill="#333" /></g>;
    case "kestrel": return <g><path d="M2 18 L20 12 L38 18 L20 22 Z" fill="#B7713A" {...S} strokeWidth={sw} /><ellipse cx="20" cy="22" rx="5" ry="10" fill="#C98A4E" {...S} strokeWidth={1.8} /></g>;
    case "mayfly": return <g><ellipse cx="18" cy="20" rx="10" ry="5" fill="#8A7A5A" {...S} strokeWidth={sw} /><path d="M28 20 L38 14 M28 20 L38 20 M28 20 L38 26" stroke={INK} strokeWidth="1.6" /></g>;
    case "trout": return <g><path d="M4 20 Q18 6 32 20 Q18 34 4 20 Z" fill="#B48A5A" {...S} strokeWidth={sw} /><path d="M32 20 L38 13 V27 Z" fill="#B48A5A" {...S} strokeWidth={1.8} /><circle cx="14" cy="18" r="1.5" fill={RV.red} /><circle cx="20" cy="22" r="1.5" fill={RV.red} /></g>;
    case "frog": return <g><ellipse cx="20" cy="24" rx="14" ry="10" fill="#6FAE4C" {...S} strokeWidth={sw} /><circle cx="13" cy="15" r="4.5" fill="#6FAE4C" {...S} strokeWidth={1.8} /><circle cx="27" cy="15" r="4.5" fill="#6FAE4C" {...S} strokeWidth={1.8} /></g>;
    case "heron": return <g><path d="M20 38 V24" stroke={INK} strokeWidth="2" /><ellipse cx="20" cy="20" rx="8" ry="6" fill="#A3AEB8" {...S} strokeWidth={sw} /><path d="M24 16 Q28 6 22 4 L36 6" fill="none" {...S} strokeWidth={sw} /></g>;
    case "fungus": return <g><path d="M6 14 H34 Q32 22 20 22 Q8 22 6 14 Z" fill="#D9A45A" {...S} strokeWidth={sw} /><path d="M10 26 H30 Q28 33 20 33 Q12 33 10 26 Z" fill="#C88E44" {...S} strokeWidth={sw} /></g>;
    case "bacteria": return <g fill="#C57FB0" {...S} strokeWidth={1.8}><rect x="6" y="10" width="16" height="7" rx="3.5" /><rect x="18" y="22" width="16" height="7" rx="3.5" /><rect x="4" y="26" width="10" height="7" rx="3.5" /></g>;
    case "earthworm": return <path d="M4 26 C10 14 16 34 22 22 C28 10 32 26 37 18" stroke="#C47A6A" strokeWidth="5" fill="none" strokeLinecap="round" />;
    case "leaves": return <g><path d="M8 30 C8 14 22 10 26 8 C26 22 18 32 8 30 Z" fill="#C98A3A" {...S} strokeWidth={sw} /><path d="M22 34 C20 22 30 18 36 18 C36 28 30 34 22 34 Z" fill="#A86A2A" {...S} strokeWidth={sw} /></g>;
    case "log": return <g><rect x="4" y="16" width="30" height="12" rx="6" fill="#8A6239" {...S} strokeWidth={sw} /><ellipse cx="34" cy="22" rx="4" ry="6" fill="#C8A272" {...S} strokeWidth={1.8} /></g>;
    case "bee": return <g><ellipse cx="20" cy="22" rx="11" ry="8" fill={RV.gold} {...S} strokeWidth={sw} /><path d="M17 15 V29 M23 15 V29" stroke={INK} strokeWidth="2.4" /><ellipse cx="16" cy="12" rx="6" ry="4" fill="#fff" {...S} strokeWidth={1.4} /></g>;
    case "dragonfly": return <g><path d="M20 6 V36" stroke="#2F6FC4" strokeWidth="4" strokeLinecap="round" /><ellipse cx="11" cy="14" rx="9" ry="3.5" fill="#CFE6F6" {...S} strokeWidth={1.4} /><ellipse cx="29" cy="14" rx="9" ry="3.5" fill="#CFE6F6" {...S} strokeWidth={1.4} /></g>;
    case "otter": return <g><ellipse cx="20" cy="24" rx="15" ry="8" fill="#7A5A3A" {...S} strokeWidth={sw} /><circle cx="8" cy="20" r="5" fill="#7A5A3A" {...S} strokeWidth={1.8} /></g>;
  }
}

// ------------------------------------------------------------------------------------------------ the food web model
/** Pill positions of the model web (400 × 236). Producers at the bottom, top predators at the top. */
export const WEB_POS: Readonly<Record<OrgId, readonly [number, number]>> = {
  oak: [56, 206], caterpillar: [56, 146], bluetit: [56, 86],
  grass: [158, 206], vole: [158, 146], kestrel: [158, 86],
  grasshopper: [258, 146], frog: [258, 86], heron: [300, 28],
  algae: [350, 206], mayfly: [350, 146], trout: [350, 86],
  bramble: [0, 0], fungus: [0, 0], bacteria: [0, 0],
};
const SHORT: Partial<Record<OrgId, string>> = { oak: "Oak leaves", grass: "Grass", algae: "Algae", vole: "Vole", grasshopper: "Grasshopper", caterpillar: "Caterpillar", bluetit: "Blue tit", kestrel: "Kestrel", mayfly: "Mayfly", trout: "Trout", frog: "Frog", heron: "Heron" };
export const WEB_NODES: readonly OrgId[] = ["oak", "caterpillar", "bluetit", "grass", "vole", "kestrel", "grasshopper", "frog", "heron", "algae", "mayfly", "trout"];
const PILL_H = 24;
/** The model web as text for screen readers (the diagram's givens). */
export const webDiagramAria = () => `Food web model of the valley; arrows show energy moving from food to eater: ${WEB_NODES.flatMap((e) => foodsOf(e).map((f) => `${org(f)!.name} to ${org(e)!.name}`)).join("; ")}.`;
const pillW = (id: OrgId) => Math.max(52, (SHORT[id] ?? id).length * 8.6 + 16);

/**
 * The valley's food web model: pills joined by energy arrows (food → eater). `marks` adds a state to a node:
 * changed (dashed ring and a tag), ask ("?" badge), effect (↑/↓/= badge after the answer), on (highlight).
 */
export function WebDiagram({ marks = {}, linksOn = [], tags = {} }: {
  marks?: Partial<Record<OrgId, "changed" | "ask" | "on" | "dim">>;
  linksOn?: readonly (readonly [OrgId, OrgId])[];
  tags?: Partial<Record<OrgId, string>>;
}) {
  const links = WEB_NODES.flatMap((e) => foodsOf(e).map((f) => [f, e] as const));
  const isOn = (f: OrgId, e: OrgId) => linksOn.some(([a, b]) => a === f && b === e);
  return (
    <g className="rv-web">
      <defs>
        <marker id="rv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={RV.slate} /></marker>
        <marker id="rv-arrow-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={RV.warm} /></marker>
      </defs>
      {links.map(([f, e]) => {
        const [x1, y1] = WEB_POS[f], [x2, y2] = WEB_POS[e];
        const on = isOn(f, e);
        return <line key={`${f}-${e}`} x1={x1} y1={y1 - PILL_H / 2} x2={x2} y2={y2 + PILL_H / 2 + 2} stroke={on ? RV.warm : RV.slate} strokeWidth={on ? 3.5 : 2} markerEnd={`url(#${on ? "rv-arrow-on" : "rv-arrow"})`} />;
      })}
      {WEB_NODES.map((id) => {
        const [x, y] = WEB_POS[id];
        const w = pillW(id);
        const mk = marks[id];
        return (
          <g key={id} transform={`translate(${x} ${y})`} className={`rv-node ${mk ? `is-${mk}` : ""}`} opacity={mk === "dim" ? 0.55 : 1}>
            <rect x={-w / 2} y={-PILL_H / 2} width={w} height={PILL_H} rx="12" fill={mk === "changed" ? "#FFF3C9" : mk === "ask" ? "#E3F4FF" : mk === "on" ? "#FFE7D1" : "#fff"} stroke={INK} strokeWidth={mk === "changed" ? 2.5 : 1.8} strokeDasharray={mk === "changed" ? "5 3" : undefined} />
            <text y="5" textAnchor="middle" className="rv-svg-pill">{SHORT[id]}</text>
            {tags[id] && (
              <g transform={`translate(${w / 2 - 2} ${-PILL_H / 2 - 2})`}>
                {/* light fills under ink text: ≥ 4.5:1 for the 12–13 px badge glyphs (QA 5) */}
                <circle r="10" fill={mk === "changed" ? RV.gold : mk === "ask" ? "#CFE6FF" : "#FFD3AE"} stroke={INK} strokeWidth="1.6" />
                <text y="5" textAnchor="middle" className="rv-svg-badge">{tags[id]}</text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

// ------------------------------------------------------------------------------------------------ the example temperature record
export const CHART = { x0: 52, x1: 388, y0: 20, y1: 196, lo: 75, hi: 115 } as const;
export const chartX = (i: number) => CHART.x0 + 6 + (i * (CHART.x1 - CHART.x0 - 12)) / 29;
export const chartY = (t: number) => CHART.y1 - ((t - CHART.lo) * (CHART.y1 - CHART.y0)) / (CHART.hi - CHART.lo);
/** Least-squares trend of the series (tenths per year index). */
export function trend(xs: readonly number[]): [number, number] {
  const n = xs.length, mx = (n - 1) / 2, my = xs.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  xs.forEach((y, i) => { num += (i - mx) * (y - my); den += (i - mx) ** 2; });
  const b = num / den;
  return [my - b * mx, b];
}

// ------------------------------------------------------------------------------------------------ scene, icons, sticker
/** The full-screen background: the survey sheet with the valley, rewilding with the round. */
export function ValleyBackground({ story }: { story?: number }) {
  const pr = useValleyProgress();
  const stage = story ?? Math.min(1, pr.done / Math.max(1, pr.total));
  return (
    <svg className="scene-bg rv-bg" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <ValleyMap stage={stage} returned={story !== undefined ? Math.round(story * 8) : pr.done} idPrefix="bg" decor={false} />
      <rect width="400" height="236" fill={RV.paper} opacity="0.28" />
    </svg>
  );
}

/** Prompt icons per inner game. */
export function RvObject({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 40 40" className="rv-icon" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill={RV.paper} stroke={INK} strokeWidth="2.5" />
      {kind === "web" && <g stroke={RV.slate} strokeWidth="2.2"><path d="M12 28 L20 18 L28 28 M20 18 V9" /><circle cx="12" cy="28" r="3.5" fill={RV.meadowDeep} /><circle cx="28" cy="28" r="3.5" fill={RV.meadowDeep} /><circle cx="20" cy="18" r="3.5" fill={RV.warm} /><circle cx="20" cy="9" r="3" fill={RV.slate} /></g>}
      {kind === "ripple" && <g fill="none" stroke={RV.cool} strokeWidth="2.4"><circle cx="20" cy="20" r="4" fill={RV.cool} /><circle cx="20" cy="20" r="9" /><circle cx="20" cy="20" r="14" opacity="0.5" /></g>}
      {kind === "loops" && <g fill="none" strokeWidth="2.6"><path d="M12 22 A8 8 0 1 1 20 30" stroke={RV.meadowDeep} /><path d="M20 30 l-4 -3 M20 30 l-3 4" stroke={RV.meadowDeep} /><path d="M26 10 q4 4 0 8 q-4 4 0 8" stroke={RV.warm} /></g>}
      {kind === "climate" && <g><path d="M8 28 L14 24 L20 26 L26 18 L32 14" fill="none" stroke={RV.warm} strokeWidth="2.6" /><path d="M8 32 H32 M8 32 V8" stroke={INK} strokeWidth="1.8" /></g>}
      {kind === "plan" && <g><rect x="9" y="10" width="22" height="20" fill={RV.meadow} stroke={INK} strokeWidth="1.8" /><path d="M9 24 C16 18 22 26 31 16" stroke={RV.waterDeep} strokeWidth="2.4" fill="none" /><circle cx="16" cy="15" r="3" fill={RV.wood} /></g>}
    </svg>
  );
}
export const NoBasket = () => <div className="rv-nobasket" />;

/** The Valley Rewilder badge: a round survey-map badge with a winding stream, an oak leaf and Ripple's kelp leaf. */
export function RewilderSticker() {
  return (
    <svg viewBox="0 0 200 200" className="rv-sticker" role="img" aria-label="Valley Rewilder badge: a round map badge with a winding stream, an oak leaf and a kelp leaf">
      <circle cx="100" cy="100" r="92" fill={RV.seafoam} stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="74" fill={RV.paper} stroke={INK} strokeWidth="4" />
      <clipPath id="rv-sticker-clip"><circle cx="100" cy="100" r="70" /></clipPath>
      <g clipPath="url(#rv-sticker-clip)">
        <path d="M26 128 C70 112 70 150 110 132 C150 114 150 150 176 140 V176 H26 Z" fill={RV.meadow} />
        <path d="M118 28 C96 60 140 74 104 100 C72 122 112 140 78 176" stroke={RV.waterDeep} strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d="M118 28 C96 60 140 74 104 100 C72 122 112 140 78 176" stroke={RV.water} strokeWidth="6" fill="none" strokeLinecap="round" />
        {[[52, 74, 12], [70, 58, 10], [148, 70, 11], [140, 120, 9]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill={RV.wood} stroke={INK} strokeWidth="2.5" />)}
      </g>
      <path d="M54 150 C40 132 52 112 72 110 C76 128 70 146 54 150 Z" fill="#6FA552" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M150 152 C164 132 156 110 136 108 C130 126 134 146 150 152 Z" fill="#3E9B5F" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <path d="M100 18 L106 30 L100 26 L94 30 Z" fill={RV.slate} stroke={INK} strokeWidth="2" />
    </svg>
  );
}
