import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { GateArt, Visitor } from "../art";
import { counterSpecOf } from "../generator";
import { traceRowsShown } from "../hints";
import { counterProgram, runCounter, stmtText, type VarName } from "../logic";
import { ActionButton, focusSel, useAfterMiss, useCommon, useMissFocus } from "./shared";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

/**
 * Gate Counter — the scripts, the gate and how many times it opened; type what the variable holds now (keypad or the
 * keyboard's digits), then Check. Any whole number 0–99 can be checked (typical mistakes reach the diagnosis). The
 * worked model writes the trace table row by row: the values after the start and after each opening.
 */
export function CounterBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const spec = counterSpecOf(ex);
  const prog = counterProgram(spec);
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  const [dir, setDir] = useState<"too-high" | "too-low" | null>(null);
  const modelValue = locked && typeof st.model === "number" ? st.model : null;
  const value = modelValue !== null ? String(modelValue) : typed;
  const editable = canAct && !locked;
  useAfterMiss(st, () => setDir(st.check?.reason === "too-high" ? "too-high" : st.check?.reason === "too-low" ? "too-low" : null));
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])', '[data-testid="key-back"]');
  const press = (d: string) => {
    if (!editable) return;
    busy?.();
    setDir(null);
    audio.play("tap", { gain: 0.45 });
    setTyped((t) => (t.length >= 2 ? t : t === "0" ? d : t + d));
  };
  const back = () => {
    if (!editable) return;
    busy?.();
    setDir(null);
    setTyped((t) => t.slice(0, -1));
  };
  // the keyboard's digits and Backspace type too (Enter presses the focused button as usual)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const vars: VarName[] = spec.kind === "reset" ? ["visitors", "lanterns"] : spec.kind === "formula" ? ["visitors", "total"] : ["visitors"];
  const history = runCounter(prog, spec.opens);
  const steps = Math.min(7, spec.opens + 1);
  const rows = locked ? (st.phase === "feedback" ? traceRowsShown(spec.opens, alongIndex, steps) : spec.opens + 1) : 0;
  // long traces: the table shows the start, the last openings and an ellipsis (it never grows past the board)
  const shownRows = history.slice(0, rows).map((h, i) => ({ h, i }));
  const tableRows = shownRows.length > 6 ? [...shownRows.slice(0, 2), null, ...shownRows.slice(-3)] : shownRows;
  return (
    <div ref={root} className={`ff-split mode-counter ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-counter">
      <div className="ff-scene ff-counter-scene">
        <div className="ff-scripts" aria-hidden="true">
          <span className="ff-hatline">when the show starts</span>
          {prog.start.map((s, i) => <span key={`s${i}`} className="ff-line">{stmtText(s)}</span>)}
          <span className="ff-hatline">when the gate opens</span>
          {prog.gate.map((s, i) => <span key={`g${i}`} className="ff-line">{stmtText(s)}</span>)}
        </div>
        {rows > 0 ? (
          <table className="ff-trace" aria-label="Trace table">
            <thead><tr><th scope="col">after</th>{vars.map((v) => <th key={v} scope="col">{v}</th>)}</tr></thead>
            <tbody>
              {tableRows.map((r, j) =>
                r === null ? <tr key={`gap${j}`}><td colSpan={vars.length + 1}>…</td></tr> : (
                  <tr key={r.i} className={r.i === spec.opens ? "is-last" : ""}><th scope="row">{r.i === 0 ? "start" : `open ${r.i}`}</th>{vars.map((v) => <td key={v}>{r.h[v] ?? 0}</td>)}</tr>
                ),
              )}
            </tbody>
          </table>
        ) : (
          <div className="ff-gate">
            <span className="ff-gate-pic"><GateArt open={celebrate} /></span>
            <span className="ff-gate-count"><b>{spec.opens}</b> {spec.opens === 1 ? "opening" : "openings"}</span>
            <span className="ff-visitors" aria-hidden="true">{Array.from({ length: spec.opens }, (_, i) => <span key={i} className="ff-visitor-slot"><Visitor i={i} /></span>)}</span>
          </div>
        )}
      </div>
      <div className="ff-code ff-keypad-side">
        <div className={`ff-display ${dir ? `is-${dir}` : ""} ${modelValue !== null ? "is-model-value" : ""}`} data-testid="display" aria-live="polite" aria-label={`${spec.ask} = ${value || "nothing typed yet"}${dir ? (dir === "too-high" ? ", too high" : ", too low") : ""}`}>
          <span className="ff-display-var">{spec.ask} =</span>
          <span className="ff-display-val">{value || "?"}</span>
          {dir && <span className="ff-display-dir">{dir === "too-high" ? "too high" : "too low"}</span>}
        </div>
        <div className="ff-keypad" role="group" aria-label="Number keys">
          {KEYS.map((k) => (
            <button key={k} type="button" className={`ff-key ${k === "0" ? "is-zero" : ""}`} data-testid="key" data-value={k} {...(k === "1" ? { "data-ff-idle": "" } : {})} aria-disabled={!editable} tabIndex={editable ? 0 : -1} aria-label={`Type ${k}`} onClick={() => press(k)}>{k}</button>
          ))}
          <button type="button" className="ff-key is-back" data-testid="key-back" aria-disabled={!editable || !typed} tabIndex={editable && typed ? 0 : -1} aria-label="Delete the last digit" onClick={() => { back(); if (typed.length <= 1) window.setTimeout(() => focusSel(root.current, '[data-testid="key"]'), 0); }}>⌫</button>
        </div>
        <div className="ff-actions">
          <ActionButton kind="check" enabled={canAct && value !== ""} glow={modelValue !== null && canAct} right={celebrate} onPress={() => act({ type: "SUBMIT", value: Number(value) })} />
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      {rows > 0 && <p className="sr-only">{`Trace: ${history.map((h, i) => `${i === 0 ? "start" : `after opening ${i}`}: ${vars.map((v) => `${v} ${h[v] ?? 0}`).join(", ")}`).join("; ")}.`}</p>}
    </div>
  );
}
