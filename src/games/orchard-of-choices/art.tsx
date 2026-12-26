import { Budge } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import type { Kind } from "./logic";

/**
 * Budge's Orchard of Choices — original SVG art. Older register (ages 12–14): a calm hillside orchard in leaf greens with
 * Budge's mustard as the accent, ink outline #2B2140, data-first boards. The three tree kinds are told apart by SHAPE
 * and fruit, never colour alone: Steady Pear is tall and narrow with teardrop pears, Middle Apple is round with round
 * apples, Bumpy Cherry is a wide, lumpy cloud with paired cherries on stems. Trees are a metaphor only: no real product,
 * company, fund, bank, app, payment brand or cryptocurrency is ever drawn. Reduced motion stops every sway (CSS).
 */
export const INK = "#2B2140";
export const OC = {
  sky: "#E7F2EA", hill: "#9CCB7A", hillDeep: "#78B05C", grass: "#7FB069", leaf: "#4E9A4B", leafDeep: "#2F6B3A", trunk: "#8A5A35", soil: "#B98B5E",
  mustard: "#E9A93B", mustardDeep: "#7A5310", cream: "#FCF6E6", pear: "#C9D65A", apple: "#E05A47", cherry: "#A8214A", frost: "#CFE6F5", roof: "#C9673F", paper: "#FFFDF6",
} as const;
const S = { stroke: INK, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** One tree of a kind, drawn in a 100 × 120 box with its base at (50, 116). `fruit` 0–1 scales how much fruit shows. */
export function Tree({ kind, fruit = 1, frost = false }: { kind: Kind; fruit?: number; frost?: boolean }) {
  const leaf = frost ? "#A9C7B4" : OC.leaf;
  const n = Math.round(fruit * 6);
  switch (kind) {
    case "pear":
      return (
        <g className="oc-tree tree-pear">
          <rect x="45" y="70" width="10" height="46" fill={OC.trunk} {...S} strokeWidth="4" />
          <path d="M50 8 C72 10 78 40 74 62 C70 82 30 82 26 62 C22 40 28 10 50 8 Z" fill={leaf} {...S} strokeWidth="5" />
          {([[40, 34], [60, 30], [50, 52], [36, 60], [64, 58], [50, 22]] as const).slice(0, n).map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 7} C${x + 5} ${y - 2} ${x + 6} ${y + 6} ${x} ${y + 7} C${x - 6} ${y + 6} ${x - 5} ${y - 2} ${x} ${y - 7} Z`} fill={OC.pear} {...S} strokeWidth="2.5" />
          ))}
        </g>
      );
    case "apple":
      return (
        <g className="oc-tree tree-apple">
          <rect x="44" y="72" width="12" height="44" fill={OC.trunk} {...S} strokeWidth="4" />
          <circle cx="50" cy="46" r="36" fill={leaf} {...S} strokeWidth="5" />
          {([[34, 36], [62, 32], [50, 56], [30, 58], [68, 56], [48, 24]] as const).slice(0, n).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={OC.apple} {...S} strokeWidth="2.5" />)}
        </g>
      );
    case "cherry":
      return (
        <g className="oc-tree tree-cherry">
          <path d="M44 116 L46 74 L36 62 M56 116 L54 74 L64 62" fill="none" stroke={INK} strokeWidth="4" />
          <path d="M44 116 L46 74 H54 L56 116 Z" fill={OC.trunk} {...S} strokeWidth="4" />
          <path d="M12 58 C2 44 14 26 28 30 C30 12 52 8 58 22 C70 10 92 20 86 38 C98 46 92 66 76 64 C70 76 48 74 44 66 C32 74 14 70 12 58 Z" fill={leaf} {...S} strokeWidth="5" />
          {([[30, 44], [56, 36], [72, 50], [42, 58], [20, 54], [64, 24]] as const).slice(0, n).map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x - 4} ${y + 4} Q${x} ${y - 8} ${x + 4} ${y + 4}`} fill="none" stroke={OC.leafDeep} strokeWidth="2" />
              <circle cx={x - 4} cy={y + 6} r="4" fill={OC.cherry} {...S} strokeWidth="2" />
              <circle cx={x + 4} cy={y + 6} r="4" fill={OC.cherry} {...S} strokeWidth="2" />
            </g>
          ))}
        </g>
      );
  }
}
/** A small tree icon for tables and buttons (decorative: the tree's name is always written next to it). */
export function TreeIcon({ kind, frost = false }: { kind: Kind; frost?: boolean }) {
  return <svg className={`oc-treeicon icon-${kind}`} viewBox="0 0 100 120" aria-hidden="true" focusable="false"><Tree kind={kind} fruit={0.5} frost={frost} /></svg>;
}

export function OrchardBackground({ full = false }: { full?: boolean }) {
  const rows = [[260, 520, 0.9], [560, 500, 0.85], [860, 530, 0.9], [1160, 505, 0.85], [1420, 525, 0.9]] as const;
  const kinds: Kind[] = ["pear", "apple", "cherry", "apple", "pear"];
  return (
    <svg className="oc-bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1600" height="900" fill={OC.sky} />
      <circle cx="1340" cy="150" r="70" fill="#FFE7A3" />
      {/* the village on the far hill */}
      <path d="M0 470 C260 380 520 420 800 400 C1080 380 1340 330 1600 380 V900 H0 Z" fill={OC.hill} />
      {([[980, 360], [1060, 352], [1150, 344]] as const).map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><rect x="-26" y="-30" width="52" height="34" fill={OC.cream} {...S} strokeWidth="4" /><path d="M-34 -28 L0 -56 L34 -28 Z" fill={OC.roof} {...S} strokeWidth="4" /></g>
      ))}
      <path d="M0 600 C300 520 700 560 1000 540 C1250 524 1450 500 1600 520 V900 H0 Z" fill={OC.hillDeep} />
      {rows.map(([x, y, s], i) => <g key={i} transform={`translate(${x - 50 * s * 1.8} ${y - 120 * s * 1.8}) scale(${s * 1.8})`}><Tree kind={kinds[i]!} fruit={full ? 1 : 0.35} /></g>)}
      <rect x="0" y="700" width="1600" height="200" fill={OC.grass} />
      {/* a low fence along the orchard path */}
      <path d="M0 720 H1600 M0 750 H1600" stroke={OC.trunk} strokeWidth="8" />
      {Array.from({ length: 17 }, (_, i) => <rect key={i} x={20 + i * 100} y="700" width="14" height="70" rx="3" fill={OC.trunk} {...S} strokeWidth="3" />)}
      <path d="M200 900 C420 820 680 820 900 900" fill={OC.soil} opacity="0.55" />
    </svg>
  );
}

/** The orchard's delivery bike: a cargo bike with a fruit crate (no brand, no shop). */
export function BikeArt() {
  return (
    <svg className="oc-art" viewBox="0 0 200 120" aria-hidden="true">
      <circle cx="44" cy="88" r="24" fill="#fff" {...S} strokeWidth="5" /><circle cx="156" cy="88" r="24" fill="#fff" {...S} strokeWidth="5" />
      <circle cx="44" cy="88" r="5" fill={INK} /><circle cx="156" cy="88" r="5" fill={INK} />
      <path d="M44 88 L84 88 L120 50 L66 50 Z M120 50 L156 88 M120 50 L114 30 H130" fill="none" stroke={OC.mustardDeep} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M66 50 L60 38 H76" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="132" y="34" width="50" height="28" rx="4" fill={OC.trunk} {...S} strokeWidth="4" />
      {[144, 158, 172].map((x) => <circle key={x} cx={x} cy="32" r="7" fill={OC.apple} {...S} strokeWidth="2.5" />)}
    </svg>
  );
}
/** A village shelter with its umbrella roof (the Umbrella Club). `broken` lifts a roof panel. */
export function ShelterArt({ broken = false }: { broken?: boolean }) {
  return (
    <svg className="oc-art" viewBox="0 0 200 140" aria-hidden="true">
      <path d="M20 70 Q100 0 180 70 Z" fill={OC.mustard} {...S} strokeWidth="5" />
      {broken ? <path d="M100 30 L150 58 L120 74" fill={OC.cream} {...S} strokeWidth="4" /> : <path d="M60 70 Q100 30 140 70" fill="none" stroke={INK} strokeWidth="3" />}
      <path d="M100 30 V130" stroke={INK} strokeWidth="6" />
      <rect x="40" y="96" width="120" height="34" rx="4" fill={OC.cream} {...S} strokeWidth="4" />
      <path d="M10 134 H190" stroke={OC.leafDeep} strokeWidth="6" />
    </svg>
  );
}
/** Budge's notebook (credit records, for when you're an adult): ruled lines with on-time ticks. */
export function NotebookArt() {
  return (
    <svg className="oc-art" viewBox="0 0 160 120" aria-hidden="true">
      <rect x="20" y="10" width="120" height="100" rx="8" fill={OC.paper} {...S} strokeWidth="5" />
      <path d="M20 10 V110" stroke={OC.mustardDeep} strokeWidth="10" />
      {[34, 54, 74, 94].map((y) => <g key={y}><path d={`M44 ${y} H112`} stroke="#C9D3DE" strokeWidth="4" /><path d={`M118 ${y - 2} l4 5 l8 -10`} fill="none" stroke={OC.leafDeep} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /></g>)}
    </svg>
  );
}
/** A message card icon (Too-Good Offer). */
export function MessageArt() {
  return (
    <svg className="oc-art" viewBox="0 0 160 120" aria-hidden="true">
      <rect x="14" y="20" width="132" height="84" rx="10" fill="#fff" {...S} strokeWidth="5" />
      <path d="M14 30 L80 70 L146 30" fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="132" cy="24" r="16" fill={OC.mustard} {...S} strokeWidth="4" /><path d="M132 15 V27 M132 33 V34" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Sticker "Orchard Planner": a young tree growing out of the top bar of a small bar chart, a leaf-shaped coin at its foot (no currency symbol). */
export function OrchardPlannerSticker() {
  return (
    <svg className="oc-sticker" viewBox="0 0 200 200" role="img" aria-label="Orchard Planner sticker: a young tree growing out of the tallest bar of a small bar chart, with a leaf-shaped coin at its foot">
      <circle cx="100" cy="100" r="92" fill="#fff" stroke={INK} strokeWidth="6" />
      <circle cx="100" cy="100" r="78" fill={OC.cream} stroke={INK} strokeWidth="4" />
      <path d="M44 150 H156" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <rect x="52" y="122" width="22" height="28" fill={OC.pear} {...S} strokeWidth="4" />
      <rect x="82" y="108" width="22" height="42" fill={OC.mustard} {...S} strokeWidth="4" />
      <rect x="112" y="92" width="22" height="58" fill={OC.grass} {...S} strokeWidth="4" />
      {/* the sapling from the top of the tallest bar */}
      <path d="M123 92 V62" stroke={OC.trunk} strokeWidth="5" strokeLinecap="round" />
      <path d="M123 66 C108 64 100 50 104 40 C116 40 124 52 123 66 Z" fill={OC.leaf} {...S} strokeWidth="3.5" />
      <path d="M123 72 C136 72 146 60 144 48 C132 48 122 60 123 72 Z" fill={OC.leaf} {...S} strokeWidth="3.5" />
      {/* the leaf-shaped coin */}
      <path d="M146 150 C146 134 158 124 172 124 C172 140 162 150 146 150 Z" fill="#F2C94C" {...S} strokeWidth="3.5" />
      <path d="M150 146 L166 130" stroke={OC.mustardDeep} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
export function NoBasket() {
  return <span className="oc-nobasket" aria-hidden="true" />;
}
/** Prompt icons per inner game (objectKind). */
export function OcObject({ kind }: { kind: string }) {
  switch (kind) {
    case "bike": return <BikeArt />;
    case "club": return <ShelterArt />;
    case "offer": return <MessageArt />;
    case "mix": return <svg viewBox="0 0 100 120" className="oc-art" aria-hidden="true"><Tree kind="cherry" /></svg>;
    case "plan": return <svg viewBox="0 0 100 120" className="oc-art" aria-hidden="true"><Tree kind="apple" /></svg>;
    default: return <svg viewBox="0 0 100 120" className="oc-art" aria-hidden="true"><Tree kind="pear" /></svg>;
  }
}
/** Calm states for ages 12–14 (celebrating → encouraging). */
export function BudgeMascot({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) {
  return <Budge state={state === "celebrating" ? "encouraging" : state} talking={talking} size={size ?? "100%"} />;
}
