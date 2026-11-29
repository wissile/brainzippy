import { useLayoutEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { LanternCell } from "../art";
import { SHAPE_WORD, codeOf, formOf, gridOf, shapeIdOf } from "../generator";
import { cellId, codeText, rleRow } from "../logic";
import { ActionButton, optionState, useAfterMiss, useCommon, useMissFocus } from "./shared";

/** Measure an element (ResizeObserver) so lantern cells can be as big as the space allows, never under 44 px. */
function useBox<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [box, setBox] = useState({ w: 300, h: 300 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setBox((b) => (Math.abs(b.w - r.width) < 1 && Math.abs(b.h - r.height) < 1 ? b : { w: r.width, h: r.height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}
const GAP = 4;
/** Cell size for an n × n grid with a code column of `codeW` px in a w × h box (≥ 44 px, ≤ 72 px). Pure. */
export function cellSize(n: number, w: number, h: number, codeW: number): number {
  const byW = (w - codeW - GAP * n) / n;
  const byH = (h - GAP * (n - 1)) / n;
  return Math.max(44, Math.min(72, Math.floor(Math.min(byW, byH))));
}

/** decode / rle · light the lantern from its codes: tap cells (set), then Check. */
export function DecodeBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const form = formOf(ex);
  const grid = gridOf(ex);
  const n = grid.length;
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [boxRef, box] = useBox<HTMLDivElement>();
  const [picked, setPicked] = useState<string[]>([]);
  const [ok, setOk] = useState<string[]>([]);
  const model = locked && Array.isArray(st.model) ? (st.model as readonly string[]) : null;
  // the worked model lights the lantern row by row (alongIndex = row)
  const shown = model ? model.filter((id) => st.phase !== "feedback" || alongIndex < 0 || Number(id[1]) <= alongIndex) : picked;
  useAfterMiss(st, (parts) => {
    const keep = picked.filter((id) => parts[id]);
    setOk(keep);
    setPicked(keep);
  });
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])', '[data-testid="choice"]:not([aria-disabled="true"])');
  const codes = grid.map((row) => (form === "rle" ? codeText(rleRow(row)) : row));
  const codeW = form === "rle" ? 70 : n === 5 ? 72 : 64;
  // the scene's box includes its 4 px border and 3 px padding on each side (.ff-lantern-scene)
  const size = cellSize(n, box.w - 14, box.h - 14, codeW);
  const toggle = (id: string) => {
    if (!canAct || locked || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.45 });
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <div ref={root} className={`ff-split mode-lantern ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-lantern">
      <div className="ff-scene ff-lantern-scene" ref={boxRef}>
        <div className="ff-grid" role="group" aria-label={`Lantern, ${n} by ${n}`} style={{ gridTemplateColumns: `${codeW}px repeat(${n}, ${size}px)`, gridAutoRows: `${size}px`, gap: GAP }}>
          {grid.map((row, r) => (
            <div key={r} className="ff-grid-row" style={{ display: "contents" }}>
              <span className={`ff-code-cell ${form === "rle" ? "" : "is-binary"} ${model && st.phase === "feedback" && alongIndex === r ? "is-now" : ""}`} aria-hidden="true" {...(r === 0 ? { "data-ff-idle": "" } : {})}>{codes[r]}</span>
              {[...row].map((_, c) => {
                const id = cellId(r, c);
                const on = shown.includes(id);
                const out = st.eliminated.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`ff-cell ${on ? "is-lit" : ""} ${out ? "is-out" : ""} ${model && on && st.phase === "answering" ? "is-model" : ""} ${ok.includes(id) ? "is-ok" : ""}`}
                    data-testid="choice"
                    data-value={id}
                    aria-pressed={on}
                    aria-disabled={!canAct || locked || out}
                    tabIndex={canAct && !locked && !out ? 0 : -1}
                    aria-label={`Row ${r + 1} (code ${form === "rle" ? codes[r] : codes[r]!.split("").join(" ")}), square ${c + 1}: ${on ? "lit" : "dark"}${ok.includes(id) ? ", checked: right" : ""}${out ? ", greyed out" : ""}`}
                    onClick={() => toggle(id)}
                  >
                    <LanternCell lit={on} />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="ff-code ff-lantern-side">
        <span className="ff-code-title">{form === "rle" ? "Run-length code" : "Binary code"}</span>
        <p className="ff-legend">{form === "rle" ? "Each row: dark, lit, dark… The first number is always dark (0 if the row starts lit)." : "1 = lit square · 0 = dark square, left to right."}</p>
        <p className="ff-solved" aria-live="polite">{celebrate ? `It's a ${SHAPE_WORD[shapeIdOf(ex)]}!` : ""}</p>
        <div className="ff-actions">
          <ActionButton kind="check" enabled={canAct && shown.length > 0} glow={!!model && canAct} right={celebrate} onPress={() => act({ type: "SUBMIT", value: [...shown] })} />
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{`${shown.length} squares lit.`}</p>
    </div>
  );
}

/** encode · the picture with one row marked → which run-length code makes that row? (choice) */
export function EncodeBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const grid = gridOf(ex);
  const row = ex.params?.row ?? 0;
  const { canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"]:not([aria-disabled="true"])');
  const options = ex.answer.kind === "choice" ? ex.answer.options : [];
  return (
    <div ref={root} className={`ff-split mode-encode ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-encode">
      <div className="ff-scene ff-lantern-scene">
        <div className="ff-pic" data-ff-idle="" role="img" aria-label={`Lantern picture. Row ${row + 1}: ${[...grid[row]!].map((c) => (c === "1" ? "lit" : "dark")).join(", ")}.`}>
          {grid.map((r, i) => (
            <div key={i} className={`ff-pic-row ${i === row ? "is-marked" : ""}`}>
              <span className="ff-pic-n">{i === row ? `row ${i + 1} →` : ""}</span>
              {[...r].map((c, j) => <span key={j} className="ff-pic-cell"><LanternCell lit={c === "1"} /></span>)}
            </div>
          ))}
        </div>
      </div>
      <div className="ff-code ff-options is-codes" role="group" aria-label="Codes">
        <p className="ff-legend">Codes start with a dark run.</p>
        {options.map((o) => {
          const s = optionState(st, o.id, celebrate);
          return (
            <button
              key={o.id}
              type="button"
              className={`ff-option is-code ${s.cls}`}
              data-testid="choice"
              data-value={o.id}
              aria-disabled={!canAct || s.out}
              tabIndex={canAct && !s.out ? 0 : -1}
              aria-label={`Code ${codeOf(o.art).join(", ")}${s.out ? ", greyed out" : ""}${s.model ? ", this one" : ""}`}
              onClick={() => canAct && !s.out && act({ type: "SUBMIT", value: o.id })}
            >
              <span className="ff-code-text">{o.text}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
