import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { AW, GridArt } from "../art";
import { countBlocks } from "../generator";
import { countKindOf } from "../hints";
import { countTotal, modeOf, p } from "../logic";
import { CodeCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Level Loops (cs.game.nested): nested repeat blocks lay out a level.
 *   count  keypad: how many tiles (rows × columns), tiles and torches (one torch per row), or a three-loop tower
 *   grid   choice of three layout pictures: rows × columns, columns × rows (swapped), one long row (loops added)
 * The level preview appears only once the answer is found or modelled (it would show the count).
 */
export function LoopsBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const k = mode === "grid" ? "rc" : countKindOf(ex);
  const blocks = countBlocks(k, p(ex, "r"), p(ex, "c"), p(ex, "d"));
  const label = `Level code: ${blocks.map((b) => `${"inside, ".repeat(b.depth)}${b.text}`).join("; ")}.`;
  return (
    <Stage
      ex={ex}
      sub={mode === "grid" ? "Which layout?" : k === "torch" ? "Tiles and torches" : k === "triple" ? "Tower" : "Count the tiles"}
      scene={
        <div className={`aw-loops ${reveal && mode === "count" ? "has-preview" : ""}`} data-testid="aw-diagram">
          <CodeCard title="Level code · blocks" kind="blocks" rows={blocks} label={label} />
          {mode === "count" && reveal && <Preview st={st} />}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label="Layout" art={(key) => <GridArt id={key} />} />
        ) : (
          <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit={k === "torch" ? "things" : "tiles"} label="Count keypad" /></>
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The level the code builds (worked-model picture): rows of tiles, a torch per row, or the tower's floors. */
function Preview({ st }: { st: ExerciseState }) {
  const ex = st.exercise;
  const k = countKindOf(ex);
  const r = p(ex, "r"), c = p(ex, "c"), d = p(ex, "d");
  const W = 240, H = 150;
  if (k === "triple") {
    const fw = (W - 16 - (r - 1) * 10) / r;
    const s = Math.min((fw - 8) / d, (H - 40) / c, 16);
    return (
      <svg className="aw-preview" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The tower: ${r} floors, each ${c} rows of ${d} tiles, ${countTotal(k, r, c, d)} tiles.`}>
        <rect x="1" y="1" width={W - 2} height={H - 2} rx="10" fill={AW.paper} stroke={INK} strokeWidth="2.5" />
        {Array.from({ length: r }, (_, fl) => {
          const x0 = 8 + fl * (fw + 10);
          return (
            <g key={fl}>
              {Array.from({ length: c }, (_, row) => Array.from({ length: d }, (_, col) => <rect key={`${row}-${col}`} x={x0 + 4 + col * s} y={14 + row * s} width={s - 2} height={s - 2} rx="2" fill={AW.tile} stroke={INK} strokeWidth="1.2" />))}
              <text x={x0 + fw / 2} y={H - 10} className="aw-svg-small aw-halo" textAnchor="middle">floor {fl + 1}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  const cols = c + (k === "torch" ? 1 : 0);
  const s = Math.min((W - 20) / cols, (H - 36) / r, 26);
  const x0 = (W - s * cols) / 2;
  return (
    <svg className="aw-preview" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`The level: ${r} rows of ${c} tiles${k === "torch" ? `, a torch at the end of each row (${r} torches)` : ""}; ${countTotal(k, r, c, d)} in total.`}>
      <rect x="1" y="1" width={W - 2} height={H - 2} rx="10" fill={AW.paper} stroke={INK} strokeWidth="2.5" />
      {Array.from({ length: r }, (_, row) => (
        <g key={row}>
          {Array.from({ length: c }, (_, col) => <rect key={col} x={x0 + col * s + 1} y={10 + row * s + 1} width={s - 2} height={s - 2} rx="3" fill={AW.tile} stroke={INK} strokeWidth="1.5" />)}
          {k === "torch" && <g transform={`translate(${x0 + c * s + s / 2} ${10 + row * s + s / 2})`}><path d={`M0 ${s * 0.38} V${-s * 0.05}`} stroke={INK} strokeWidth="3" /><path d={`M0 ${-s * 0.42} q${s * 0.2} ${s * 0.2} 0 ${s * 0.36} q${-s * 0.2} ${-s * 0.16} 0 ${-s * 0.36}`} fill={AW.torch} stroke={INK} strokeWidth="1.5" /></g>}
        </g>
      ))}
      <text x={W / 2} y={H - 10} className="aw-svg-small aw-halo" textAnchor="middle">{r} rows × {c}{k === "torch" ? ` + ${r} torches` : ""}</text>
    </svg>
  );
}
