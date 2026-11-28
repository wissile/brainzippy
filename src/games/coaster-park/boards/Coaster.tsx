import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { CP, CoasterCar } from "../art";
import { clearOutcome, energyHeight, fmtNum, modeOf, p, peKJ, threshold, dropKJ } from "../logic";
import { CheckButton, DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Energy Coaster (sci.energy.potential): a side-view track profile drawn to scale with a height axis. The car's
 * energy bars (GPE, KE, heat) appear once the answer is found or modelled — predict first, then see the data.
 *   pe     keypad: GPE = m × g × h (kJ)
 *   clear  choice: clears / just reaches / rolls back (later with a stated friction loss)
 *   heavy  choice: a heavier car reaches the same height and speed (no friction)
 *   drop   keypad: KE in the dip = GPE lost (kJ)
 * Opening Sign-off (the finale) is in this file too: place hill cards on the track so the car clears every crest.
 */
const W = 400, H = 236, GY = 206, TOP = 30;
const scaleFor = (hmax: number) => (GY - TOP) / hmax;
const niceMax = (h: number) => Math.max(40, Math.ceil((h + 14) / 10) * 10);

/** Height axis with a tick every 10 m (labels haloed, left of the plot). */
function Axis({ hmax }: { hmax: number }) {
  const k = scaleFor(hmax);
  const step = hmax > 80 ? 20 : 10;
  return (
    <g>
      <path d={`M40 ${GY} V${TOP - 8}`} stroke={INK} strokeWidth="2" />
      {Array.from({ length: Math.floor(hmax / step) + 1 }, (_, i) => i * step).map((h) => (
        <g key={h}>
          <path d={`M36 ${GY - h * k} H44`} stroke={INK} strokeWidth="2" />
          <path d={`M44 ${GY - h * k} H${W - 8}`} stroke="#C9D3DE" strokeWidth="1" />
          <text x="32" y={GY - h * k} className="cp-svg-tick" textAnchor="end" dominantBaseline="central">{h}</text>
        </g>
      ))}
      <text x="8" y={TOP - 14} className="cp-svg-tick">m</text>
      <path d={`M0 ${GY} H${W}`} stroke={INK} strokeWidth="3" />
    </g>
  );
}

/**
 * Where the smooth segment from (x0, h0) to (x1, h1) (trackPath's cubic, control points at the mid x) reaches height h:
 * height(t) = h0 + (h1 − h0)(3t² − 2t³); t found by bisection, then x(t) from the same cubic.
 */
export function xAtHeight(x0: number, h0: number, x1: number, h1: number, h: number): number {
  const s = (t: number) => 3 * t * t - 2 * t * t * t;
  const want = (h - h0) / (h1 - h0);
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (s(mid) < want) lo = mid;
    else hi = mid;
  }
  const t = (lo + hi) / 2, mx = (x0 + x1) / 2;
  return x0 * (1 - t) ** 3 + 3 * mx * (1 - t) ** 2 * t + 3 * mx * (1 - t) * t * t + x1 * t ** 3;
}
/** Left edge of the energy-bar box (tracks end before it). */
const EBX = 290;

/** Track through (x, height) points with smooth curves; returns the path. */
function trackPath(pts: readonly [number, number][], k: number) {
  const y = (h: number) => GY - h * k;
  let d = `M${pts[0]![0]} ${y(pts[0]![1])}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, h0] = pts[i - 1]!, [x1, h1] = pts[i]!;
    const mx = (x0 + x1) / 2;
    d += ` C${mx} ${y(h0)} ${mx} ${y(h1)} ${x1} ${y(h1)}`;
  }
  return d;
}
function Track({ d }: { d: string }) {
  return (
    <g>
      <path d={d} fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d={d} fill="none" stroke={CP.coral} strokeWidth="3.5" strokeLinecap="round" />
    </g>
  );
}
/** The car sitting on the track at (x, height). */
function Car({ x, h, k, cls = "", label }: { x: number; h: number; k: number; cls?: string; label?: string }) {
  return (
    <g className={`cp-car ${cls}`} style={{ transform: `translate(${x - 20}px, ${GY - h * k - 24}px)` }}>
      <g transform="scale(0.5)"><CoasterCar /></g>
      {label && <text x="20" y="-6" className="cp-svg-strong cp-halo" textAnchor="middle">{label}</text>}
    </g>
  );
}
/** A dashed level line with a haloed label at the right end. */
function Level({ h, k, cls = "", x0 = 44, x1 = W - 70 }: { h: number; k: number; cls?: string; x0?: number; x1?: number }) {
  return (
    <g className={`cp-level ${cls}`}>
      <path d={`M${x0} ${GY - h * k} H${x1}`} />
    </g>
  );
}
/** Legend for the dashed level lines, under the ground line (so labels never sit on the track). */
function Legend({ items }: { items: readonly { text: string; model?: boolean }[] }) {
  let x = 48;
  return (
    <g className="cp-legend">
      {items.map((it) => {
        const x0 = x;
        x += 30 + it.text.length * 8.4;
        return (
          <g key={it.text} className={`cp-level ${it.model ? "is-model" : ""}`}>
            <path d={`M${x0} 224 H${x0 + 18}`} />
            <text x={x0 + 22} y="224" className="cp-svg-small cp-halo" dominantBaseline="central">{it.text}</text>
          </g>
        );
      })}
    </g>
  );
}

/** Mini energy bars (percent of the starting energy), one row each: GPE, KE, heat. Box 106 × 96 from x. */
function EnergyBars({ x, title, pct, show }: { x: number; title: string; pct: readonly [number, number, number]; show: boolean }) {
  const cols = [CP.gpe, CP.ke, CP.thermal];
  const names = ["GPE", "KE", "Heat"];
  const bx = 46, bw = 52;
  return (
    <g transform={`translate(${x} 28)`} className="cp-ebars">
      <rect x="0" y="0" width="106" height="98" rx="6" fill="#fff" stroke={INK} strokeWidth="1.5" opacity="0.95" />
      <text x="53" y="17" textAnchor="middle" className="cp-svg-mini cp-halo">{title}</text>
      {pct.map((v, i) => (
        <g key={i} transform={`translate(0 ${36 + i * 22})`}>
          <text x="6" y="0" className="cp-svg-mini cp-halo" dominantBaseline="central">{names[i]}</text>
          <rect x={bx} y="-7" width={bw} height="14" fill="#EEF1F6" stroke="#9AA5B4" strokeWidth="1" />
          {show && v > 0 && <rect x={bx} y="-7" width={(v / 100) * bw} height="14" fill={cols[i]} stroke={INK} strokeWidth="1" />}
        </g>
      ))}
      {!show && <text x={bx + bw / 2} y="60" textAnchor="middle" className="cp-svg-strong cp-halo">?</text>}
    </g>
  );
}

export function CoasterBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const g = "g = 10 N/kg (rounded from 9.8)";
  const card =
    mode === "pe" ? <DataCard title="Ride card" rows={[["Mass, m", `${p(ex, "mass")} kg`], ["Height, h", `${p(ex, "h")} m`], ["g", "10 N/kg"]]} note="GPE = m × g × h · g rounded from 9.8 · 1 kJ = 1000 J" />
      : mode === "drop" ? <DataCard title="Ride card" rows={[["Mass, m", `${p(ex, "mass")} kg`], ["Start (at rest)", `${p(ex, "h1")} m`], ["Bottom of dip", `${p(ex, "h2")} m`]]} note={`No friction · ${g}`} />
        : mode === "clear" ? <DataCard title="Ride card" rows={[["Start (at rest)", `${p(ex, "h1")} m`], ["Next crest", `${p(ex, "h2")} m`], ["Friction", p(ex, "loss") ? `${p(ex, "loss")}% → heat` : "none"]]} note={p(ex, "loss") ? "Friction rate: simplified and made up" : undefined} />
          : <DataCard title="Ride card" rows={[["Lighter car", `${p(ex, "m1")} kg`], ["Heavier car", `${p(ex, "m2")} kg`], ["Start (at rest)", `${p(ex, "h")} m`]]} note="No friction" />;
  return (
    <Stage
      ex={ex}
      sub={mode === "pe" ? "Gravitational potential energy" : mode === "drop" ? "Into the dip" : mode === "heavy" ? "A heavier car" : "Next crest"}
      scene={<CoasterScene st={st} reveal={reveal} />}
      panel={<>
        {card}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? <Options st={st} act={act} busy={busy} options={a.options} label="Prediction" /> : <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="kJ" label="Energy keypad" /></>}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function CoasterScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "pe") {
    const h = p(ex, "h"), mass = p(ex, "mass");
    const hmax = niceMax(h), k = scaleFor(hmax);
    const d = trackPath([[50, 0], [140, h], [220, 4], [282, 0]], k);
    return (
      <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Track profile: a ${mass} kilogram car at the top of a ${h} metre lift hill. Height axis in metres.${reveal ? ` Its gravitational potential energy: ${fmtNum(peKJ(mass, h))} kilojoules.` : ""}`} data-testid="cp-diagram">
        <Axis hmax={hmax} />
        <Track d={d} />
        <path d={`M140 ${GY - h * k} H256`} className="cp-dim" />
        <path d={`M250 ${GY} V${GY - h * k}`} className="cp-dim" />
        <text x="244" y={GY - (h * k) / 2} className="cp-svg-strong cp-halo" textAnchor="end" dominantBaseline="central">h = {h} m</text>
        <Car x={140} h={h} k={k} label={`${mass} kg`} />
        <EnergyBars x={EBX} title={reveal ? `${fmtNum(peKJ(mass, h))} kJ` : "At the top"} pct={[100, 0, 0]} show={reveal} />
      </svg>
    );
  }
  if (mode === "drop") {
    const h1 = p(ex, "h1"), h2 = p(ex, "h2"), mass = p(ex, "mass");
    const hmax = niceMax(h1), k = scaleFor(hmax);
    const d = trackPath([[50, 0], [110, h1], [195, h2], [258, h1 * 0.6], [282, h1 * 0.5]], k);
    const pk = ((h1 - h2) / h1) * 100;
    return (
      <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Track profile: a ${mass} kilogram car released from rest at ${h1} metres; the bottom of the dip is ${h2} metres above the ground. No friction.${reveal ? ` Kinetic energy in the dip: ${fmtNum(dropKJ(mass, h1, h2))} kilojoules.` : ""}`} data-testid="cp-diagram">
        <Axis hmax={hmax} />
        <Level h={h1} k={k} x0={44} x1={240} />
        <Level h={h2} k={k} x0={150} x1={240} />
        <Legend items={[{ text: `start ${h1} m` }, { text: `dip ${h2} m` }, ...(reveal ? [{ text: `drop ${h1 - h2} m`, model: true }] : [])]} />
        <Track d={d} />
        {reveal && <path d={`M222 ${GY - h2 * k} V${GY - h1 * k}`} className="cp-dim is-model" />}
        <Car x={110} h={h1} k={k} cls={reveal ? "to-dip" : ""} label={`${mass} kg`} />
        <EnergyBars x={EBX} title="In the dip" pct={[100 - pk, pk, 0]} show={reveal} />
      </svg>
    );
  }
  if (mode === "heavy") {
    const h = p(ex, "h"), m1 = p(ex, "m1"), m2 = p(ex, "m2");
    const hmax = niceMax(h), k = scaleFor(hmax);
    const d = trackPath([[50, 0], [110, h], [200, 4], [290, h], [330, h * 0.7], [360, 2]], k);
    return (
      <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Two runs: Run 1, a ${m1} kilogram car, and Run 2, a ${m2} kilogram car, both released from rest at ${h} metres. No friction.${reveal ? ` Both can climb back to just under ${h} metres and are equally fast at the bottom.` : ""}`} data-testid="cp-diagram">
        <Axis hmax={hmax} />
        <Level h={h} k={k} x0={44} x1={W - 10} cls={reveal ? "is-model" : ""} />
        <Legend items={[{ text: reveal ? `both cars: up to just under ${h} m` : `start ${h} m`, model: reveal }]} />
        <Track d={d} />
        <Car x={110} h={h} k={k} label={`Run 1: ${m1} kg`} />
        <Car x={290} h={h} k={k} label={`Run 2: ${m2} kg`} cls="is-heavy" />
      </svg>
    );
  }
  // clear
  const h1 = p(ex, "h1"), h2 = p(ex, "h2"), loss = p(ex, "loss");
  const e = energyHeight(h1, loss);
  const out = clearOutcome(h1, h2, loss);
  const hmax = niceMax(Math.max(h1, h2)), k = scaleFor(hmax);
  const d = trackPath([[50, 0], [100, h1], [160, 3], [230, h2], [282, 2]], k);
  // rolls back: the car turns round exactly where the track reaches its energy height (on the climb to the crest)
  const endH = out === "rolls" ? e : h2;
  const endX = out === "rolls" ? xAtHeight(160, 3, 230, h2, e) : 230;
  const ke = out === "clears" ? Math.round(((e - h2) / h1) * 100) : 0;
  const gpeAt = out === "rolls" ? 100 - loss : Math.round((h2 / h1) * 100);
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Track profile: the car is released from rest at the top of a ${h1} metre lift hill; the next crest is ${h2} metres.${loss ? ` Friction turns ${loss} percent of the starting energy into heat.` : " No friction."}${reveal ? ` The car can reach ${fmtNum(e)} metres.` : ""}`} data-testid="cp-diagram">
      <Axis hmax={hmax} />
      <Level h={h2} k={k} x0={190} x1={284} />
      {reveal && <Level h={e} k={k} x0={60} x1={284} cls="is-model" />}
      <Legend items={[{ text: `crest ${h2} m` }, ...(reveal ? [{ text: `can reach ${fmtNum(e)} m`, model: true }] : [])]} />
      <Track d={d} />
      <Car x={reveal ? endX : 100} h={reveal ? endH : h1} k={k} cls="is-run" />
      <EnergyBars x={EBX} title={reveal ? (out === "rolls" ? "Highest point" : "At the crest") : "Start: GPE"} pct={reveal ? [gpeAt, ke, loss] : [100, 0, 0]} show />
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ Opening Sign-off
/** The finale board: hill cards (tray) → crest slots on the track → Test run. Tap, keyboard or drag. */
export function SignoffBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const n = p(ex, "n");
  const pieces = a.kind === "sequence" ? a.pieces : [];
  const [slots, setSlots] = useState<(string | null)[]>(() => Array(n).fill(null));
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : slots;

  // after a miss: keep the crests that were right, return the rest to the tray (the eliminated decoy leaves for good)
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const parts = st.check?.parts ?? {};
    setSlots((s) => s.map((id, i) => (id && parts[String(i)] && !st.eliminated.includes(id) ? id : null)));
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="cp-card"]:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const textOf = (id: string) => pieces.find((x) => x.id === id)?.text ?? "";
  const heightOf = (id: string) => Number(textOf(id).replace(/\D/g, ""));
  const inTray = pieces.filter((x) => !shown.includes(x.id));
  const place = (id: string, at?: number) => {
    if (!f.canAct || model || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setSlots((s) => {
      const next = s.map((x) => (x === id ? null : x));
      const i = at ?? next.findIndex((x) => x === null);
      if (i < 0) return s;
      next[i] = id;
      return next;
    });
  };
  const unplace = (i: number) => {
    if (!f.canAct || model || !slots[i]) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setSlots((s) => s.map((x, j) => (j === i ? null : x)));
  };
  const drag = useDrag((id, target) => {
    const m = /^slot-(\d)$/.exec(target);
    if (m) place(id, Number(m[1]));
  }, f.canAct && !model);
  const full = shown.every((x) => x !== null);
  const parts = st.hintStage >= 1 && f.canAct && !model ? st.check?.parts ?? {} : {};

  return (
    <Stage
      ex={ex}
      sub={`${n} hills${p(ex, "dec") ? " · one won't fit" : ""}`}
      scene={<SignoffScene st={st} hills={shown.map((id) => (id ? heightOf(id) : null))} reveal={f.solved || f.modelOn} />}
      panel={<>
        <DataCard title="Sign-off card" rows={[["Start (at rest)", `${p(ex, "h0")} m`], ["Friction", `${p(ex, "loss")}% / section`]]} note="Friction rate: simplified and made up" />
        <Method ex={ex} st={st} />
        <div className="cp-tray" role="group" aria-label="Hill cards" data-cp-idle="true">
          {inTray.length === 0 && <p className="cp-tray-empty">All hills placed</p>}
          {inTray.map((x) => {
            const out = st.eliminated.includes(x.id);
            return (
              <button
                key={x.id}
                type="button"
                className={`cp-hillcard ${out ? "is-out" : ""} ${drag.dragging === x.id ? "is-drag" : ""}`}
                style={drag.style(x.id)}
                data-testid="cp-card"
                data-value={x.id}
                aria-label={`Place the ${x.text} hill on the next empty crest${out ? " (checked: this hill can't fit)" : ""}`}
                aria-disabled={!f.canAct || out || !!model || full} tabIndex={!f.canAct || out || !!model || full ? -1 : undefined}
                {...drag.handlers(x.id)}
                onClick={() => {
                  if (drag.wasDrag() || out || full) return;
                  place(x.id);
                  if (kb.current) window.setTimeout(() => {
                    const next = document.querySelector<HTMLElement>('[data-testid="cp-card"]:not([aria-disabled="true"])');
                    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
                  }, 40);
                }}
              >
                {x.text}
              </button>
            );
          })}
        </div>
        <div className="cp-slots" role="group" aria-label="Crests on the track, in ride order">
          {shown.map((id, i) => {
            const mark = id && parts[String(i)] !== undefined ? (parts[String(i)] ? "is-ok" : "") : "";
            return (
              <button
                key={i}
                type="button"
                className={`cp-slot ${id ? "is-full" : ""} ${mark} ${model && f.canAct ? "is-model" : ""}`}
                data-testid="cp-slot"
                data-value={String(i)}
                data-drop={`slot-${i}`}
                aria-label={id ? `Crest ${i + 1}: ${textOf(id)}${mark ? " (checked: right)" : ""}. Press to take it off` : `Crest ${i + 1}: empty`}
                aria-disabled={!f.canAct || !id || !!model} tabIndex={!f.canAct || !id || !!model ? -1 : undefined}
                onClick={() => unplace(i)}
              >
                <span className="cp-slot-n">{i + 1}</span>
                <span className="cp-slot-h">{id ? textOf(id) : "—"}</span>
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? `Test run: ${shown.map((id) => textOf(id!)).join(", ")}` : "Test run: place every crest first"} text="Test run" onPress={() => submit(shown as string[])} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function SignoffScene({ st, hills, reveal }: { st: ExerciseState; hills: (number | null)[]; reveal: boolean }) {
  const ex = st.exercise;
  const h0 = p(ex, "h0"), loss = p(ex, "loss"), n = p(ex, "n");
  const hmax = niceMax(h0), k = scaleFor(hmax);
  const x0 = 70, span = (W - 20 - x0 - 30) / n;
  const xs = Array.from({ length: n }, (_, i) => x0 + 30 + span * (i + 0.6));
  const ghost = Math.round(h0 * 0.35);
  const pts: [number, number][] = [[46, 0], [x0, h0]];
  xs.forEach((x, i) => {
    pts.push([x - span / 2, 3], [x, hills[i] ?? ghost]);
  });
  pts.push([W - 14, 2]);
  const d = trackPath(pts, k);
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Opening sign-off track: the car starts from rest at ${h0} metres. Crests in ride order: ${hills.map((h, i) => `crest ${i + 1} ${h === null ? "empty" : `${h} metres`}`).join(", ")}. Friction turns ${loss} percent of the starting energy into heat on each section.${reveal ? ` The car can reach ${xs.map((_, i) => `${fmtNum(threshold(h0, loss, i + 1))}`).join(", ")} metres before each crest.` : ""}`} data-testid="cp-diagram">
      <Axis hmax={hmax} />
      <Track d={d} />
      {xs.map((x, i) => (
        <g key={i}>
          {hills[i] === null ? (
            <text x={x} y={GY - ghost * k - 9} className="cp-svg-small cp-halo" textAnchor="middle">{i + 1}?</text>
          ) : (
            // above the crest, and above the energy-height dash once it shows, so the label never sits on a line
            <text x={x} y={GY - Math.max(hills[i]!, reveal ? threshold(h0, loss, i + 1) : 0) * k - 9} className="cp-svg-strong cp-halo" textAnchor="middle">{hills[i]} m</text>
          )}
          {reveal && <path d={`M${x - span / 2 - 8} ${GY - threshold(h0, loss, i + 1) * k} H${x + 14}`} className="cp-level-line is-model" />}
        </g>
      ))}
      <text x={x0} y={GY - h0 * k - 30} className="cp-svg-strong cp-halo" textAnchor="middle">{h0} m</text>
      <Car x={x0} h={h0} k={k} cls={reveal && st.phase !== "answering" ? "is-signed" : ""} />
    </svg>
  );
}
