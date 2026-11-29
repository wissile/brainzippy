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
  // the worked model's value is the right answer: never show it with the last miss's "too high / too low"
  const shownDir = modelValue !== null ? null : dir;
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
  // long traces: the table shows the start, an ellipsis and the last openings, so it never grows past the board. Roomy
  // scenes keep the first 2 + last 3 rows (of > 6); short ones (CSS: .ff-hide-t) the start + last 2 rows (of > 3).
  const shownRows = history.slice(0, rows).map((h, i) => ({ h, i }));
  const n = shownRows.length;
  const hideN = (i: number) => n > 6 && i >= 2 && i < n - 3;
  const hideT = (i: number) => n > 3 && i >= 1 && i < n - 2;
  return (
    <div ref={root} className={`ff-split mode-counter ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-counter">
      <div className="ff-scene ff-counter-scene">
        <div className="ff-scripts" aria-hidden="true" data-ff-idle="">
          <span className="ff-hatline">when the show starts</span>
          {prog.start.map((s, i) => <span key={`s${i}`} className="ff-line">{stmtText(s)}</span>)}
          <span className="ff-hatline">when the gate opens</span>
          {prog.gate.map((s, i) => <span key={`g${i}`} className="ff-line">{stmtText(s)}</span>)}
        </div>
        {rows > 0 ? (
          <table className="ff-trace" aria-label="Trace table">
            <thead><tr><th scope="col">after</th>{vars.map((v) => <th key={v} scope="col">{v}</th>)}</tr></thead>
            <tbody>
              {shownRows.map((r) => [
                <tr key={r.i} className={`${r.i === spec.opens ? "is-last" : ""} ${hideN(r.i) ? "ff-hide-n" : ""} ${hideT(r.i) ? "ff-hide-t" : ""}`}>
                  <th scope="row">{r.i === 0 ? "start" : `open ${r.i}`}</th>{vars.map((v) => <td key={v}>{r.h[v] ?? 0}</td>)}
                </tr>,
                r.i === 0 && n > 3 ? <tr key="gapT" className="ff-gap-t"><td colSpan={vars.length + 1}>…</td></tr> : null,
                r.i === 1 && n > 6 ? <tr key="gapN" className="ff-gap-n"><td colSpan={vars.length + 1}>…</td></tr> : null,
              ])}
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
        <div className={`ff-display ${shownDir ? `is-${shownDir}` : ""} ${modelValue !== null ? "is-model-value" : ""}`} data-testid="display" aria-live="polite" aria-label={`${spec.ask} = ${value || "nothing typed yet"}${shownDir ? (shownDir === "too-high" ? ", too high" : ", too low") : ""}`}>
          <span className="ff-display-var">{spec.ask} =</span>
          <span className="ff-display-val">{value || "?"}</span>
          {shownDir && <span className="ff-display-dir">{shownDir === "too-high" ? "too high" : "too low"}</span>}
        </div>
        <div className="ff-keypad" role="group" aria-label="Number keys">
          {KEYS.map((k) => (
            <button key={k} type="button" className={`ff-key ${k === "0" ? "is-zero" : ""}`} data-testid="key" data-value={k} aria-disabled={!editable} tabIndex={editable ? 0 : -1} aria-label={`Type ${k}`} onClick={() => press(k)}>{k}</button>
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
