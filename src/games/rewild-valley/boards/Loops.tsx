import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { RV, SpeciesGlyph } from "../art";
import { HEAT_CASES, LOOPS, TENTH_CHAINS, fmtNum, modeOf, org, p, passOn } from "../logic";
import { DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";
import { SortBoard } from "./Sort";

/**
 * Loops & Flows (nature.ecosystem.cycles): matter cycles; energy flows through and leaves as heat.
 *   sortcf   sort cards: matter cycles / energy flows (match; Sort board)
 *   heat     where most of an animal's food energy ends up (choice; heat lines appear once found)
 *   missing  the step that closes a carbon or nitrogen loop (choice; the gap fills once found)
 *   tenth    about a tenth passes to the next level: one or two steps (keypad, kJ; example numbers)
 */
const W = 400, H = 236;

export function LoopsBoard(props: BoardProps) {
  const { st, act, alongIndex, busy, progress } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "sortcf") return <SortBoard {...props} />;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const ch = TENTH_CHAINS[p(ex, "ci")] ?? TENTH_CHAINS[0];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "heat" ? "Where does the energy go?" : mode === "missing" ? "Close the loop" : "Energy pyramid"}
      scene={mode === "heat" ? <HeatScene st={st} reveal={reveal} /> : mode === "missing" ? <LoopScene st={st} reveal={reveal} /> : <Pyramid st={st} reveal={reveal} />}
      panel={<>
        {mode === "tenth" && <DataCard title="Survey card" rows={[[ch.producer, `${fmtNum(p(ex, "e"))} kJ`], ["Passes up each step", "about 1/10"]]} note="Example numbers; real transfers vary" />}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label={mode === "heat" ? "Where it ends up" : "Missing step"} />
        ) : (
          <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="kJ" label="Energy keypad" /></>
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** Sun → plant → food → eater, with heat leaving each living step once found. */
function HeatScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const hc = HEAT_CASES[p(st.exercise, "c")] ?? HEAT_CASES[0];
  const food = org(hc.food)!, eater = org(hc.eater)!;
  const plant = food.role === "producer" ? null : org(food.eats[0] as string);
  const steps = [plant, food, eater].filter((x): x is NonNullable<typeof x> => !!x);
  const xs = steps.length === 3 ? [150, 250, 350] : [190, 320];
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Energy flow: sunlight, then ${steps.map((s) => s.name.toLowerCase()).join(", then ")}.${reveal ? " Wavy heat lines leave every living step: most of the energy leaves as heat." : " What happens to most of the energy at the last step is unknown."}`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <text x="12" y="24" className="rv-svg-small rv-halo">Energy flow</text>
      <g transform="translate(52 140)">
        <circle r="26" fill={RV.gold} stroke={INK} strokeWidth="2.5" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <path key={d} d="M0 -32 V-40" stroke={INK} strokeWidth="2.5" transform={`rotate(${d})`} />)}
        <text y="66" textAnchor="middle" className="rv-svg-strong rv-halo">Sun</text>
      </g>
      {steps.map((s, i) => (
        <g key={s.id} transform={`translate(${xs[i]} 140)`}>
          <circle r="30" fill="#fff" stroke={INK} strokeWidth="2.5" />
          <g transform="translate(-24 -24) scale(1.2)"><SpeciesGlyph id={s.id} /></g>
          <text y="56" textAnchor="middle" className="rv-svg-small rv-halo">{SHORT_NAME[s.id] ?? s.name}</text>
          {(reveal || i < steps.length - 1) && (
            <g>
              <path d="M-8 -38 q6 -8 0 -16 q-6 -8 0 -16 M8 -38 q6 -8 0 -16 q-6 -8 0 -16" stroke={RV.red} strokeWidth="2.5" fill="none" />
              {i === steps.length - 1 && <text x="0" y="-80" textAnchor="middle" className="rv-svg-strong rv-halo">heat</text>}
            </g>
          )}
          {!reveal && i === steps.length - 1 && (
            <g><circle cx="0" cy="-58" r="15" fill={RV.gold} stroke={INK} strokeWidth="2" /><text y="-52" textAnchor="middle" className="rv-svg-strong">?</text></g>
          )}
        </g>
      ))}
      {[52, ...xs].slice(0, -1).map((x0, i) => {
        const x1 = xs[i]!;
        return <g key={i}><path d={`M${x0 + 32} 140 H${x1 - 38}`} stroke={RV.warm} strokeWidth="4" /><path d={`M${x1 - 40} 132 L${x1 - 32} 140 L${x1 - 40} 148 Z`} fill={RV.warm} /></g>;
      })}
    </svg>
  );
}
const SHORT_NAME: Record<string, string> = { grass: "Grass", oak: "Oak", algae: "Algae", vole: "Vole", caterpillar: "Caterpillar", bluetit: "Blue tit", mayfly: "Mayfly", trout: "Trout", kestrel: "Kestrel" };

/** The loop: four boxes and a gap; the decomposer step fills the gap once found. */
function LoopScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const lp = LOOPS[p(st.exercise, "l")] ?? LOOPS[0];
  const POS: readonly [number, number][] = [[200, 40], [322, 108], [270, 196], [130, 196], [78, 108]];
  const boxes: (readonly string[])[] = [...lp.boxes, reveal ? ["Decomposers", "break down"] : ["?"]];
  // ring order: path[0] top, then clockwise; the gap (index 4) sits between the last path box and the first
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${lp.element} loop${lp.id === "carbon" ? " (one route; animals breathe out carbon dioxide too)" : ""}: ${lp.path.join(", then ")}, then ${reveal ? "decomposers break them down" : "a missing step"}, then back to ${lp.path[0]!.toLowerCase()}.`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <defs><marker id="rv-loop-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill={RV.meadowDeep} /></marker></defs>
      <text x="12" y="22" className="rv-svg-small rv-halo">{lp.element} loop{lp.id === "carbon" ? " · one route" : ""}</text>
      {POS.map(([x, y], i) => {
        const [x2, y2] = POS[(i + 1) % POS.length]!;
        const dx = x2 - x, dy = y2 - y, len = Math.hypot(dx, dy);
        const ux = dx / len, uy = dy / len;
        const sx = x + ux * 58, sy = y + uy * 26, ex2 = x2 - ux * 60, ey2 = y2 - uy * 28;
        return <path key={`a${i}`} d={`M${sx} ${sy} L${ex2} ${ey2}`} stroke={RV.meadowDeep} strokeWidth="3.5" markerEnd="url(#rv-loop-arrow)" />;
      })}
      {boxes.map((lines, i) => {
        const [x, y] = POS[i]!;
        const gap = i === 4;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect x="-62" y="-24" width="124" height="48" rx="10" fill={gap ? (reveal ? "#FFE7D1" : RV.gold) : "#fff"} stroke={INK} strokeWidth={gap ? 2.5 : 1.8} strokeDasharray={gap && !reveal ? "5 3" : undefined} />
            {lines.map((t, k) => <text key={k} y={lines.length === 1 ? 6 : k === 0 ? -4 : 14} textAnchor="middle" className="rv-svg-box">{t}</text>)}
          </g>
        );
      })}
    </svg>
  );
}
/** The energy pyramid: producers, then one or two levels; values appear once found. */
function Pyramid({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const ch = TENTH_CHAINS[p(ex, "ci")] ?? TENTH_CHAINS[0];
  const e = p(ex, "e"), steps = p(ex, "steps", 1);
  const rows = [
    { name: ch.producer, value: `${fmtNum(e)} kJ`, w: 320 },
    { name: cap(ch.level1), value: steps === 1 ? (reveal ? `${fmtNum(passOn(e, 1))} kJ` : "? kJ") : reveal ? `${fmtNum(passOn(e, 1))} kJ` : "…", w: 220 },
    ...(steps === 2 ? [{ name: cap(ch.level2), value: reveal ? `${fmtNum(passOn(e, 2))} kJ` : "? kJ", w: 150 }] : []),
  ];
  // rows 68 apart with 46-high boxes: a 22-unit gap between rows holds the "passes on" label, clear of every outline (M3)
  const y0 = 200, step = 68, bh = 46;
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Energy pyramid (example numbers): ${rows.map((r) => `${r.name}, ${r.value.replace("?", "unknown").replace("…", "not shown")}`).join("; ")}. About one tenth passes up each step; most leaves as heat.`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <text x="12" y="22" className="rv-svg-small rv-halo">Energy pyramid · example numbers</text>
      {rows.map((r, i) => {
        const y = y0 - i * step;
        return (
          <g key={r.name}>
            <rect x={200 - r.w / 2} y={y - bh / 2} width={r.w} height={bh} rx="6" fill={i === 0 ? RV.meadow : i === 1 ? "#F2D2A8" : "#F0B9A0"} stroke={INK} strokeWidth="2" />
            <text x="200" y={y - 5} textAnchor="middle" className="rv-svg-box">{r.name}</text>
            <text x="200" y={y + 16} textAnchor="middle" className="rv-svg-strong">{r.value}</text>
            {i > 0 && <text x="200" y={y + step / 2 + 5} textAnchor="middle" className="rv-svg-small rv-halo" data-testid="rv-pass">×1/10 ↑ passes on</text>}
          </g>
        );
      })}
    </svg>
  );
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
