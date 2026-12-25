import { INK } from "../../characters/palette";
import { KINDS } from "./generator";
import type { Attrs, Kind, ProjectId } from "./model";
import { PAINT, PG } from "./art";

/**
 * Plans and builds of the six projects (viewBox 200 × 140: the drawing above, the plank pile below), the rule icons
 * and the picture-test icons (48 × 48). A plan is a blueprint sketch (paper, grid, blue ink); a build is the same shape
 * in colour. Every count a rule asks about (seats, legs, posts, braces, rails, clips, swings, planks) is drawn so a child
 * can check it by looking; the plank pile also shows its number.
 */
interface Look { fill: string; dark: string; ink: string; accent: string; paint: string }
const lookOf = (plan: boolean, a: Attrs): Look =>
  plan ? { fill: "#FFFFFF", dark: "#DDE8F5", ink: PG.line, accent: "#DDE8F5", paint: "#DDE8F5" } : { fill: PG.plank, dark: PG.woodDark, ink: INK, accent: PAINT[(a.paint ?? 0) % 3]!, paint: "#7FD3FF" };
/** The part changed by Test Day's "change a part that passed" option is painted bright (and gets a brush mark). */
const painted = (a: Attrs, kind: Kind) => (a.painted ?? 0) === KINDS.indexOf(kind) + 1;

/** `pileNumber: false` leaves the pile's number out (the card shows it as an HTML tag that never shrinks under 12 px). */
export function ProjectArt({ pj, a, plan, parts = true, pileNumber = true }: { pj: ProjectId; a: Attrs; plan: boolean; parts?: boolean; pileNumber?: boolean }) {
  const L = lookOf(plan, a);
  const showParts = parts && pj !== "cover";
  return (
    <svg viewBox={`0 0 200 ${showParts ? 140 : 116}`} className="pg-art pg-project" aria-hidden="true">
      {plan ? <Paper h={showParts ? 140 : 116} /> : <><rect width="200" height={showParts ? 140 : 116} fill={PG.sky} /><rect y="104" width="200" height="12" fill={PG.grass} /></>}
      <g stroke={L.ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        {pj === "bench" && <BenchPlan a={a} L={L} />}
        {pj === "roof" && <RoofPlan a={a} L={L} />}
        {pj === "bridge" && <BridgePlan a={a} L={L} />}
        {pj === "ramp" && <RampPlan a={a} L={L} plan={plan} />}
        {pj === "cover" && <CoverPlan a={a} L={L} />}
        {pj === "swing" && <SwingPlan a={a} L={L} />}
        {a.fancy ? <Fancy /> : null}
      </g>
      {(a.painted ?? 0) > 0 && <Brush />}
      {showParts && <PlankPile n={a.planks ?? 0} plan={plan} number={pileNumber} />}
    </svg>
  );
}
const Paper = ({ h }: { h: number }) => (
  <g>
    <rect width="200" height={h} fill={PG.paper} />
    <g stroke={PG.grid} strokeWidth="1">
      {Array.from({ length: 11 }, (_, i) => <path key={`v${i}`} d={`M${i * 20} 0 V${h}`} />)}
      {Array.from({ length: Math.ceil(h / 20) + 1 }, (_, i) => <path key={`h${i}`} d={`M0 ${i * 20} H200`} />)}
    </g>
  </g>
);
const Fancy = () => (
  <g strokeWidth="2">
    <path d="M10 8 Q100 26 190 8" fill="none" />
    {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${20 + i * 26} ${12 + Math.sin((i / 6) * Math.PI) * 6} l6 12 l6 -12 Z`} fill={["#FF6B6B", "#FFD43B", "#4D96FF"][i % 3]} />)}
  </g>
);
const Brush = () => (
  <g transform="translate(176 6)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round">
    <rect x="4" y="0" width="8" height="14" rx="2" fill={PG.woodDark} /><path d="M2 14 H14 L12 22 H4 Z" fill="#FF8FB1" />
  </g>
);
/** The plank pile: one drawn plank per plank (two rows when many) and the number. */
export function PlankPile({ n, plan, number = true }: { n: number; plan: boolean; number?: boolean }) {
  return (
    <g>
      <rect x="0" y="116" width="200" height="24" fill={plan ? "#EEF4FB" : "#F7EBD3"} />
      <g stroke={plan ? PG.line : INK} strokeWidth="1.8" fill={plan ? "#fff" : PG.plank}>
        {Array.from({ length: n }, (_, i) => <rect key={i} x={4 + i * 15} y="120" width="12" height="16" rx="2" />)}
      </g>
      {number && <text x="196" y="136" textAnchor="end" className="pg-pile-n" data-planks={n}>{n}</text>}
    </g>
  );
}

function BenchPlan({ a, L }: { a: Attrs; L: Look }) {
  const seats = a.seats ?? 3;
  const x0 = 26, x1 = 174;
  const step = (x1 - x0) / seats;
  const legColor = painted(a, "wobble") ? L.accent : L.dark;
  return (
    <g>
      {(a.back ?? 0) === 1 && <><rect x={x0 + 4} y="40" width="7" height="34" fill={L.dark} /><rect x={x1 - 11} y="40" width="7" height="34" fill={L.dark} /><rect x={x0} y="34" width={x1 - x0} height="14" rx="4" fill={painted(a, "back") ? L.accent : L.fill} /></>}
      {/* legs: two at each end (front and back) for 4; only the left end for 2 */}
      {/* legs drawn apart (a gap between front and back), so four legs count as four */}
      <rect x={x0 + 18} y="80" width="8" height="24" fill={legColor} /><rect x={x0 + 2} y="80" width="8" height="24" fill={legColor} />
      {(a.legs ?? 4) >= 4 && <><rect x={x1 - 26} y="80" width="8" height="24" fill={legColor} /><rect x={x1 - 10} y="80" width="8" height="24" fill={legColor} /></>}
      <rect x={x0 - 4} y="72" width={x1 - x0 + 8} height="10" rx="4" fill={L.fill} />
      {Array.from({ length: seats }, (_, i) => <rect key={i} x={x0 + i * step + 4} y="62" width={step - 8} height="11" rx="5" fill={painted(a, "seats") ? L.accent : L.fill === "#FFFFFF" ? "#EDE7FF" : "#B9A6F5"} />)}
    </g>
  );
}
function RoofPlan({ a, L }: { a: Attrs; L: Look }) {
  const shades = (a.shades ?? 1) === 1, block = (a.block ?? 0) === 1;
  const start = shades ? 52 : block ? 120 : 4;
  const end = block ? 196 : shades ? 124 : 56;
  const postC = painted(a, "wobble") ? L.accent : L.dark;
  return (
    <g>
      {/* the slide on the right: ladder, top platform, top rail, chute */}
      <path d="M140 104 L150 40 M156 104 L166 40" fill="none" />
      <rect x="148" y="38" width="30" height="6" fill={L.fill} />
      <path d="M150 38 V28 H176 V38" fill="none" />
      <path d="M176 42 L196 100" stroke={L.ink} strokeWidth="9" />
      <path d="M176 42 L196 100" stroke={L.fill === "#FFFFFF" ? "#fff" : "#FF8A65"} strokeWidth="5" />
      {/* the bench under the roof's spot */}
      <rect x="62" y="80" width="52" height="8" rx="3" fill={L.fill} /><rect x="66" y="88" width="6" height="16" fill={L.dark} /><rect x="104" y="88" width="6" height="16" fill={L.dark} />
      {/* posts and roof */}
      <rect x={start + 4} y="34" width="6" height="70" fill={postC} />
      <rect x={end - 10} y="34" width="6" height="70" fill={postC} />
      {(a.posts ?? 4) >= 4 && <><rect x={start + 12} y="30" width="6" height="66" fill={postC} opacity="0.85" /><rect x={end - 18} y="30" width="6" height="66" fill={postC} opacity="0.85" /></>}
      <path d={`M${start - 4} 34 L${(start + end) / 2} 16 L${end + 4} 34 Z`} fill={painted(a, "shade") || painted(a, "block") ? L.accent : L.fill === "#FFFFFF" ? "#fff" : "#FF8A65"} />
    </g>
  );
}
function BridgePlan({ a, L }: { a: Attrs; L: Look }) {
  const reach = (a.reach ?? 1) === 1;
  const x1 = reach ? 164 : 130;
  const rails = a.rails ?? 2;
  const railC = painted(a, "rails") ? L.accent : L.ink;
  return (
    <g>
      <rect x="0" y="62" width="40" height="42" fill={L.dark} /><rect x="0" y="56" width="40" height="10" fill={L.fill} />
      <rect x="164" y="62" width="36" height="42" fill={L.dark} /><rect x="164" y="56" width="36" height="10" fill={L.fill} />
      {(a.braces ?? 2) >= 2 && <path d={`M42 70 L${x1 - 4} 100 M${x1 - 4} 70 L42 100`} stroke={painted(a, "wobble") ? L.accent : L.ink} strokeWidth="4" fill="none" />}
      {/* walkway in a 3/4 view: far edge up and right of the near edge */}
      <path d={`M40 66 L${x1} 66 L${x1 + 10} 56 L50 56 Z`} fill={painted(a, "reach") ? L.accent : L.fill} />
      <path d={`M40 66 L${x1} 66 L${x1} 72 L40 72 Z`} fill={L.dark} />
      {/* far rail (back) */}
      {rails >= 1 && <g stroke={railC} fill="none"><path d={`M50 56 V34 M${x1 + 10} 56 V34 M50 34 H${x1 + 10}`} /><path d={`M${(50 + x1 + 10) / 2} 56 V34`} /></g>}
      {/* near rail (front) */}
      {rails >= 2 && <g stroke={railC} fill="none" strokeWidth="3.5"><path d={`M40 66 V42 M${x1} 66 V42 M40 42 H${x1}`} /><path d={`M${(40 + x1) / 2} 66 V42`} /></g>}
    </g>
  );
}
function RampPlan({ a, L, plan }: { a: Attrs; L: Look; plan: boolean }) {
  const u = 17;
  const run = a.run ?? 3;
  const reach = (a.reach ?? 1) === 1;
  const top = 104 - 2 * u;
  const x0 = 160 - 2 * run * u;
  const endX = reach ? 160 : 160 - run * u;
  const endY = reach ? top : 104 - u;
  return (
    <g>
      {!plan && <g stroke={PG.grid} strokeWidth="1">{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${160 - i * u} 104 V${top}`} />)}<path d={`M${160 - 9 * u} ${104 - u} H160 M${160 - 9 * u} ${top} H160`} /></g>}
      <rect x="160" y={top} width="38" height={104 - top} fill={L.dark} />
      <rect x="160" y={top - 6} width="38" height="8" fill={L.fill} />
      <path d={`M${x0} 104 L${endX} ${endY} L${endX} 104 Z`} fill={painted(a, "reach") || painted(a, "steep") ? L.accent : L.fill} />
      {(a.rail ?? 1) === 1 && <path d={`M${x0 + 8} ${104 - 20} L${endX} ${endY - 20} M${x0 + 8} ${104 - 20} V${104 - 4} M${endX} ${endY - 20} V${endY}`} fill="none" stroke={painted(a, "rails") ? L.accent : L.ink} strokeWidth="3.5" />}
      {/* Rumble's gentle-ramp sign (up 1, along 3) */}
      <g transform="translate(6 6)"><RumbleSign /></g>
    </g>
  );
}
/** Rumble's sign: the steepest a ramp may be (up 1 for every 3 along), with his star. */
export function RumbleSign() {
  return (
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <rect x="0" y="0" width="44" height="26" rx="4" fill="#fff" />
      <path d="M5 21 L39 21 L39 9 Z" fill="#A9CBFF" />
      <path d="M8 4 l1.6 3 3.4 .4 -2.5 2.3 .7 3.3 -3.2 -1.7 -3.2 1.7 .7 -3.3 -2.5 -2.3 3.4 -.4 Z" fill={PG.sun} strokeWidth="1.2" />
    </g>
  );
}
function CoverPlan({ a, L }: { a: Attrs; L: Look }) {
  const fits = (a.fits ?? 1) === 1;
  const mat = a.material ?? 0;
  const clips = a.clips ?? 2;
  const right = fits ? 182 : 140, bottom = fits ? 98 : 80;
  const sheet = painted(a, "rain") || painted(a, "fit") ? L.accent : mat === 0 ? (L.fill === "#FFFFFF" ? "#EAF4FF" : "#7FB2FF") : mat === 1 ? "#FFFFFF" : "#F3E6C8";
  return (
    <g>
      <rect x="14" y="26" width="172" height="78" rx="6" fill={L.dark} />
      <rect x="22" y="32" width="156" height="64" rx="4" fill={PG.sand} />
      <rect x="18" y="28" width={right - 18} height={bottom - 28} rx="5" fill={sheet} />
      {mat === 1 && <g stroke={L.ink} strokeWidth="1.5">{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${30 + i * 17} 30 V${bottom - 2}`} />)}{Array.from({ length: 4 }, (_, i) => <path key={i} d={`M20 ${40 + i * 14} H${right - 2}`} />)}</g>}
      {mat === 2 && <g stroke="#C9B48A" strokeWidth="1.5" fill="none"><path d={`M30 44 q20 6 40 0 t40 0 M30 70 q20 6 40 0 t40 0`} /></g>}
      {mat === 0 && <path d="M30 40 L60 34 M34 50 L80 40" stroke="#fff" strokeWidth="3" />}
      {(a.handle ?? 1) === 1 && <path d={`M${(18 + right) / 2 - 16} ${(28 + bottom) / 2} q16 -20 32 0`} fill="none" strokeWidth="5" stroke={painted(a, "handle") ? L.accent : L.ink} />}
      {Array.from({ length: clips }, (_, i) => <rect key={i} x={i === 0 ? 12 : right - 10} y={bottom - 12} width="12" height="16" rx="3" fill={painted(a, "wind") ? L.accent : PG.sun} />)}
    </g>
  );
}
function SwingPlan({ a, L }: { a: Attrs; L: Look }) {
  const swings = a.swings ?? 2;
  const baby = (a.baby ?? 0) === 1;
  const braces = a.braces ?? 2;
  const n = swings + (baby ? 1 : 0);
  const step = 140 / n;
  const braceC = painted(a, "wobble") ? L.accent : L.ink;
  return (
    <g>
      <path d="M14 104 L30 22 L46 104 M154 104 L170 22 L186 104" fill="none" strokeWidth="5" stroke={L.ink} />
      <rect x="22" y="16" width="156" height="10" rx="4" fill={L.fill} />
      {braces >= 1 && <path d="M18 84 L44 84" stroke={braceC} strokeWidth="5" />}
      {braces >= 2 && <path d="M158 84 L184 84" stroke={braceC} strokeWidth="5" />}
      {Array.from({ length: n }, (_, i) => {
        const cx = 30 + step * (i + 0.5);
        const isBaby = baby && i === n - 1;
        const seatC = painted(a, isBaby ? "baby" : "seats") ? L.accent : isBaby ? "#FFB3C7" : L.fill;
        return (
          <g key={i}>
            <path d={`M${cx - 10} 26 V${isBaby ? 70 : 78} M${cx + 10} 26 V${isBaby ? 70 : 78}`} strokeWidth="2" fill="none" />
            {isBaby ? <path d={`M${cx - 13} 68 h26 v10 q-13 10 -26 0 Z`} fill={seatC} /> : <rect x={cx - 13} y="76" width="26" height="7" rx="3" fill={seatC} />}
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- rule icons (48 × 48): what the rule asks about

export function RuleIcon({ pj, kind, p }: { pj: ProjectId; kind: Kind; p: number }) {
  const body = (() => {
    switch (kind) {
      case "seats":
        return pj === "swing"
          ? <g><path d="M6 6 H42" strokeWidth="4" />{[14, 34].map((x) => <g key={x}><path d={`M${x - 5} 6 V30 M${x + 5} 6 V30`} strokeWidth="2" /><rect x={x - 7} y="28" width="14" height="5" rx="2" fill={PG.plank} /></g>)}<Num n={p} /></g>
          : <g>{[10, 24].map((x) => <rect key={x} x={x - 6} y="22" width="13" height="8" rx="4" fill="#B9A6F5" />)}<rect x="2" y="30" width="34" height="6" rx="3" fill={PG.plank} /><Num n={p} /></g>;
      case "wobble":
        return pj === "bench"
          ? <g><rect x="4" y="16" width="34" height="6" rx="3" fill={PG.plank} />{[6, 12, 28, 34].map((x) => <rect key={x} x={x - 1} y="22" width="4" height="18" fill={PG.woodDark} />)}<Num n={4} /></g>
          : pj === "roof"
            ? <g><path d="M2 14 L20 4 L38 14 Z" fill="#FF8A65" />{[6, 12, 28, 34].map((x) => <rect key={x} x={x - 1} y="14" width="4" height="26" fill={PG.woodDark} />)}<Num n={4} /></g>
            : <g><path d="M4 8 H36 M8 8 L4 40 M32 8 L36 40" strokeWidth="3" fill="none" /><path d="M5 30 H13 M27 30 H35" strokeWidth="4" stroke={PG.blue} /><Num n={2} /></g>;
      case "planks":
        return <g><rect x="4" y="12" width="30" height="8" rx="3" fill={PG.plank} /><rect x="4" y="24" width="30" height="8" rx="3" fill={PG.plank} /><Num n={p} /></g>;
      case "back":
        return <g><rect x="6" y="8" width="28" height="8" rx="3" fill={PG.plank} /><rect x="8" y="16" width="4" height="12" fill={PG.woodDark} /><rect x="28" y="16" width="4" height="12" fill={PG.woodDark} /><rect x="4" y="28" width="32" height="6" rx="3" fill={PG.plank} /><rect x="8" y="34" width="4" height="10" fill={PG.woodDark} /><rect x="28" y="34" width="4" height="10" fill={PG.woodDark} /></g>;
      case "shade":
        return <g><circle cx="38" cy="10" r="7" fill={PG.sun} /><path d="M2 20 L18 12 L34 20 Z" fill="#FF8A65" /><rect x="8" y="34" width="20" height="5" rx="2" fill={PG.plank} /><path d="M8 20 V44 M28 20 V44" strokeWidth="2.5" /></g>;
      case "block":
        return <g><path d="M10 44 L14 10 M20 44 L24 10" fill="none" /><path d="M24 12 L42 42" stroke={PG.red} strokeWidth="7" /><path d="M24 12 L42 42" fill="none" /><circle cx="18" cy="6" r="4" fill={PG.ok} /></g>;
      case "reach":
        return <g><rect x="0" y="22" width="10" height="20" fill={PG.woodDark} /><rect x="38" y="22" width="10" height="20" fill={PG.woodDark} /><path d="M12 26 H36 M16 21 L12 26 L16 31 M32 21 L36 26 L32 31" fill="none" strokeWidth="3" /></g>;
      case "rails":
        return pj === "bridge"
          ? <g><path d="M6 36 L36 36 L44 28 L14 28 Z" fill={PG.plank} /><path d="M6 36 V22 H36 V36 M14 28 V12 H44 V28" fill="none" strokeWidth="3" /></g>
          : <g><path d="M4 42 L40 18 L40 42 Z" fill={PG.plank} /><path d="M6 30 L40 8 M6 30 V40 M40 8 V18" fill="none" strokeWidth="3" /></g>;
      case "steep":
        return <g transform="translate(2 10)"><RumbleSign /></g>;
      case "rain":
        return <g><path d="M8 18 q-6 -8 4 -10 q4 -8 14 -4 q10 -4 12 6 q8 2 4 8 Z" fill="#E9EEF6" /><path d="M4 30 Q24 22 44 30 L44 34 L4 34 Z" fill="#7FB2FF" /><path d="M14 24 l-2 4 M24 24 l-2 4 M34 24 l-2 4" stroke={PG.waterDark} strokeWidth="2.5" /></g>;
      case "wind":
        return <g><path d="M4 12 q10 -4 18 0 M4 20 q14 -4 24 0" fill="none" stroke="#7A8CA8" strokeWidth="3" /><rect x="6" y="28" width="10" height="13" rx="2" fill={PG.sun} /><rect x="30" y="28" width="10" height="13" rx="2" fill={PG.sun} /><Num n={2} /></g>;
      case "handle":
        return <g><rect x="4" y="26" width="40" height="14" rx="4" fill="#7FB2FF" /><path d="M14 26 q10 -18 20 0" fill="none" strokeWidth="4" /></g>;
      case "fit":
        return <g><rect x="4" y="10" width="40" height="30" rx="3" fill={PG.sand} /><rect x="4" y="10" width="40" height="30" rx="3" fill="#7FB2FF" opacity="0.85" /><path d="M4 18 V10 H12 M36 10 H44 V18 M44 32 V40 H36 M12 40 H4 V32" fill="none" strokeWidth="3.5" /></g>;
      case "baby":
        return <g><path d="M14 4 V22 M34 4 V22" strokeWidth="2" /><path d="M10 20 h28 v10 q-14 12 -28 0 Z" fill="#FFB3C7" /><path d="M18 24 v6 M24 24 v7 M30 24 v6" strokeWidth="2" /></g>;
    }
  })();
  return <svg viewBox="0 0 48 48" className="pg-icon" aria-hidden="true"><g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">{body}</g></svg>;
}
const Num = ({ n }: { n: number }) => (
  <g>
    <circle cx="36" cy="36" r="12" fill="#fff" />
    <text x="36" y="42.5" textAnchor="middle" className="pg-icon-n" stroke="none">{n}</text>
  </g>
);

// ---------------------------------------------------------------- picture tests (48 × 48)

export function TestIcon({ test }: { test: string }) {
  const body = (() => {
    switch (test) {
      case "sit":
        return <g><rect x="4" y="30" width="40" height="6" rx="3" fill={PG.plank} />{[12, 24, 36].map((x, i) => <circle key={x} cx={x} cy="22" r="6" fill={["#FF8FB1", "#FF9F43", "#4D96FF"][i]} />)}</g>;
      case "push":
        return <g><rect x="22" y="10" width="20" height="30" rx="3" fill={PG.plank} /><path d="M4 26 H16 M12 20 L18 26 L12 32" fill="none" strokeWidth="3.5" /><path d="M44 14 l3 -3 M44 36 l3 3" strokeWidth="2.5" /></g>;
      case "lean":
        return <g><rect x="28" y="6" width="8" height="34" rx="3" fill={PG.plank} /><circle cx="18" cy="22" r="8" fill="#FF9F43" /><path d="M10 36 H40" strokeWidth="4" /></g>;
      case "sun":
        return <g><circle cx="24" cy="18" r="9" fill={PG.sun} /><path d="M24 4 V0 M38 18 H44 M10 18 H4 M34 8 l4 -4 M14 8 l-4 -4" strokeWidth="2.5" /><path d="M6 40 H42" strokeWidth="4" stroke={PG.woodDark} /></g>;
      case "slide":
        return <g><path d="M6 8 H18 V44" fill="none" /><path d="M18 10 L42 42" stroke={PG.red} strokeWidth="7" /><path d="M18 10 L42 42" fill="none" /><circle cx="14" cy="4" r="0" /></g>;
      case "reach":
        return <g><rect x="4" y="28" width="40" height="10" rx="2" fill={PG.sun} />{[10, 18, 26, 34].map((x) => <path key={x} d={`M${x} 28 V33`} strokeWidth="2" />)}<circle cx="10" cy="18" r="7" fill={PG.sun} /><circle cx="10" cy="18" r="2" fill="#fff" /></g>;
      case "rail":
        return <g><path d="M4 18 H44 M10 18 V40 M38 18 V40" fill="none" strokeWidth="3.5" /><path d="M18 14 q6 -8 12 0 v8 h-12 Z" fill="#FF9F43" /></g>;
      case "wagon":
        return <g><path d="M4 40 L40 18" strokeWidth="4" stroke={PG.woodDark} /><rect x="14" y="20" width="16" height="9" rx="2" fill={PG.red} transform="rotate(-31 22 25)" /></g>;
      case "rain":
        return <g><path d="M8 20 h20 v14 h-20 Z" fill="#7A8CA8" /><path d="M28 24 L40 16" strokeWidth="4" /><path d="M36 26 l-2 5 M42 24 l-2 5 M40 32 l-2 5" stroke={PG.waterDark} strokeWidth="2.5" /><path d="M12 20 q6 -10 12 0" fill="none" /></g>;
      case "wind":
        return <g><circle cx="16" cy="22" r="12" fill="#E9EEF6" /><path d="M16 22 L16 12 M16 22 L25 26 M16 22 L7 26" strokeWidth="3" /><path d="M32 16 q6 -2 12 0 M32 26 q6 -2 12 0" fill="none" strokeWidth="2.5" stroke="#7A8CA8" /><path d="M16 34 V44" strokeWidth="3" /></g>;
      case "lift":
        return <g><rect x="8" y="30" width="32" height="10" rx="3" fill="#7FB2FF" /><path d="M18 30 q6 -12 12 0" fill="none" strokeWidth="3" /><path d="M24 4 V16 M18 10 L24 4 L30 10" fill="none" strokeWidth="3" /></g>;
      case "fit":
        return <g><rect x="6" y="10" width="36" height="28" rx="3" fill="#7FB2FF" /><path d="M6 18 V10 H14 M34 10 H42 V18 M42 30 V38 H34 M14 38 H6 V30" fill="none" strokeWidth="3.5" stroke={PG.ok} /></g>;
      case "swing":
        return <g><path d="M4 6 H44" strokeWidth="4" /><path d="M18 6 L28 30 M28 6 L36 28" strokeWidth="2" /><rect x="24" y="28" width="16" height="5" rx="2" fill={PG.plank} transform="rotate(-20 32 30)" /></g>;
      case "baby":
        return <g><path d="M16 6 V22 M32 6 V22" strokeWidth="2" /><path d="M12 20 h24 v9 q-12 10 -24 0 Z" fill="#FFB3C7" /><circle cx="24" cy="18" r="5" fill="#FF8FB1" /></g>;
      default:
        return null;
    }
  })();
  return <svg viewBox="0 0 48 48" className="pg-icon" aria-hidden="true"><g stroke={INK} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">{body}</g></svg>;
}
