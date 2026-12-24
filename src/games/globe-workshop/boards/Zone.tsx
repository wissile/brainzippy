import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { Dial24, StripMap, type StripCity } from "../art";
import { type CityId, city, cityAt } from "../data";
import { callTimes } from "../generator";
import { fmtTime, fmtUtc, modeOf, p, wrap24 } from "../logic";
import { MapFrame, Method, ModelSteps, Options, Stage, at, flags, focusSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Time-Zone Call (geo.coord.timezones). Standard time only: daylight saving is left out, and every board says so.
 *   clock      hands-on: turn the pen pal's 24-hour dial to their local time (drag the dial, the hour buttons, or the
 *              arrow keys; quarter hours in half- and quarter-hour zones), then Done (numeric).
 *   call       the pen pal's free window is marked on their dial; choose the start time on Yonder's clock (choice).
 *   exception  the ideal 15° strips above the real clocks of six cities (choice).
 */
const DW = 400, DH = 236;
const LEFT = { x: 100, y: 128 }, RIGHT = { x: 300, y: 128 }, R = 78;
/** The call board's clocks sit a little lower and smaller, under three lines of text each. */
const CALL_L = { x: 100, y: 142 }, CALL_R = { x: 300, y: 142 }, CALL_R_DIAL = 70;
const DST = "Standard time · daylight saving left out";

export function ZoneBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "call": return <CallBoard {...props} />;
    case "exception": return <ExceptionBoard {...props} />;
    default: return <ClockBoard {...props} />;
  }
}

function ClockBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const fc = cityAt(p(ex, "f")), tc = cityAt(p(ex, "t")), h = p(ex, "h");
  const half = !!p(ex, "half");
  const step = half ? 0.25 : 1;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [val, setVal] = useState(h);
  useEffect(() => setVal(h), [ex.id, h]);
  const modelValue = f.modelOn && typeof st.model === "number" ? st.model : null;
  const shown = modelValue !== null && f.canAct ? modelValue : val;
  const off = !f.canAct || modelValue !== null;
  // once the clock is set (solved or modelled), a midnight crossing is said on the dial (review LOW 3)
  const sum = h + tc.utc - fc.utc;
  const dayTag = (f.solved || modelValue !== null) && (sum >= 24 || sum < 0) ? (sum >= 24 ? "next day" : "day before") : null;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (kb.current) focusSoon('[data-testid="done"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const nudge = (d: number) => {
    if (off) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setVal((v) => wrap24(Math.round((v + d) / step) * step));
  };
  const dragging = useRef(false);
  const fromPointer = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const ang = Math.atan2(dx, -dy);
    setVal(wrap24(Math.round((((ang / (2 * Math.PI)) * 24 + 24) % 24) / step) * step));
  };
  const btn = (d: number, label: string, text: string) => (
    <button key={text} type="button" className="gw-stepbtn" data-testid="gw-step" data-value={text} aria-label={label} aria-disabled={off} tabIndex={off ? -1 : undefined} onClick={() => nudge(d)}>{text}</button>
  );
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`${fc.name} → ${tc.name}`}
      scene={
        <MapFrame w={DW} h={DH} label={`Two 24-hour clocks. ${fc.name}, ${fmtUtc(fc.utc)}: ${fmtTime(h)}. ${tc.name}, ${fmtUtc(tc.utc)}: set to ${fmtTime(shown)}${dayTag ? `, the ${dayTag}` : ""}. ${DST}.`} svg={<>
          <rect width={DW} height={DH} rx="14" fill="#F7F1E3" />
          <text x={LEFT.x} y="22" textAnchor="middle" className="gw-svg-strong gw-halo">{fc.name}</text>
          <text x={LEFT.x} y="40" textAnchor="middle" className="gw-svg-small gw-halo">{fmtUtc(fc.utc)} · {fmtTime(h)}</text>
          <text x={RIGHT.x} y="22" textAnchor="middle" className="gw-svg-strong gw-halo">{tc.name}</text>
          <text x={RIGHT.x} y="40" textAnchor="middle" className="gw-svg-small gw-halo">{fmtUtc(tc.utc)} · {fmtTime(shown)}</text>
          <g transform={`translate(${LEFT.x} ${LEFT.y})`}><Dial24 value={h} r={R} /></g>
          <g transform={`translate(${RIGHT.x} ${RIGHT.y})`}><Dial24 value={shown} r={R} tone="brass" /></g>
          {/* the hand points into the top half whenever a tag shows (next day: 00–06; day before: 20–23), so the tag never sits on it */}
          {dayTag && <text x={RIGHT.x} y={RIGHT.y + 20} textAnchor="middle" className="gw-svg-tick gw-halo" data-testid="gw-daytag">{dayTag}</text>}
          <text x="200" y={DH - 6} textAnchor="middle" className="gw-svg-tick gw-halo">{DST}</text>
        </>}>
          <div
            className={`gw-dialctl ${modelValue !== null && f.canAct ? "is-model" : ""}`}
            data-testid="gw-dial"
            role="slider"
            tabIndex={off ? -1 : 0}
            aria-label={`${tc.name} clock`}
            aria-valuemin={0}
            aria-valuemax={23.75}
            aria-valuenow={shown}
            aria-valuetext={fmtTime(shown)}
            aria-disabled={off}
            style={{ ...at(RIGHT.x, RIGHT.y, DW, DH), width: `${((2 * R) / DW) * 100}%`, height: `${((2 * R) / DH) * 100}%` }}
            onPointerDown={(e) => {
              if (off || e.button !== 0) return;
              dragging.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              busy?.();
              fromPointer(e);
            }}
            onPointerMove={(e) => dragging.current && fromPointer(e)}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
            onKeyDown={(e) => {
              const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step, PageUp: 1, PageDown: -1 }[e.key];
              if (d !== undefined) {
                e.preventDefault();
                nudge(d);
              }
            }}
          />
        </MapFrame>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="gw-clockrow">
          <div className="gw-steps" role="group" aria-label={`Turn ${tc.name}'s clock`}>
            {btn(-1, "Turn the clock back 1 hour", "−1 h")}
            {half && btn(-0.25, "Turn the clock back 15 minutes", "−15 min")}
            {half && btn(0.25, "Turn the clock forward 15 minutes", "+15 min")}
            {btn(1, "Turn the clock forward 1 hour", "+1 h")}
          </div>
          <span className="gw-time" data-testid="gw-time" aria-live="polite">{tc.name}: <b>{fmtTime(shown)}</b></span>
        </div>
        <button
          type="button"
          className={`gw-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${modelValue !== null && f.canAct ? "is-model" : ""}`}
          data-testid="done"
          aria-label={`Done: ${tc.name} clock at ${fmtTime(shown)}`}
          aria-disabled={!f.canAct} tabIndex={!f.canAct ? -1 : undefined}
          onClick={() => {
            if (!f.canAct) return;
            audio.play("tap", { gain: 0.4 });
            submit(shown);
          }}
        >
          Done
        </button>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function CallBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const fc = cityAt(p(ex, "f")), tc = cityAt(p(ex, "t")), s = p(ex, "s");
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const right = callTimes(s, fc, tc).right;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="When to call"
      scene={<MapFrame w={DW} h={DH} label={`Two 24-hour clocks. ${tc.name}, ${fmtUtc(tc.utc)}: free from ${fmtTime(s)} to ${fmtTime(s + 2)}, marked on the dial. Yonder, visiting ${fc.name}, ${fmtUtc(fc.utc)}.${reveal ? ` For Yonder that is ${fmtTime(right)} to ${fmtTime(right + 2)}.` : ""} ${DST}.`} svg={<>
        <rect width={DW} height={DH} rx="14" fill="#F7F1E3" />
        {/* three short lines per clock (city; who and offset; the window): one long line ran off the picture in the
            fallback font ("free 18:00–20:0", QA 5) */}
        <text x={CALL_L.x} y="18" textAnchor="middle" className="gw-svg-strong gw-halo">{fc.name}</text>
        <text x={CALL_L.x} y="36" textAnchor="middle" className="gw-svg-small gw-halo">Yonder · {fmtUtc(fc.utc)}</text>
        <text x={CALL_L.x} y="54" textAnchor="middle" className="gw-svg-small gw-halo">{reveal ? `call ${fmtTime(right)}–${fmtTime(right + 2)}` : "call at ?"}</text>
        <text x={CALL_R.x} y="18" textAnchor="middle" className="gw-svg-strong gw-halo">{tc.name}</text>
        <text x={CALL_R.x} y="36" textAnchor="middle" className="gw-svg-small gw-halo">{fmtUtc(tc.utc)}</text>
        <text x={CALL_R.x} y="54" textAnchor="middle" className="gw-svg-small gw-halo">free {fmtTime(s)}–{fmtTime(s + 2)}</text>
        <g transform={`translate(${CALL_L.x} ${CALL_L.y})`}><Dial24 value={reveal ? right : null} r={CALL_R_DIAL} window={reveal ? [right, right + 2] : null} /></g>
        <g transform={`translate(${CALL_R.x} ${CALL_R.y})`}><Dial24 value={s} r={CALL_R_DIAL} tone="brass" window={[s, s + 2]} /></g>
        <text x="200" y={DH - 6} textAnchor="middle" className="gw-svg-tick gw-halo">{DST}</text>
      </>} />}
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={`Start the call at, on Yonder's clock in ${fc.name}`} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

const STRIP: readonly CityId[] = ["dubai", "delhi", "kathmandu", "chengdu", "beijing", "tokyo"];
function ExceptionBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const v = p(ex, "v");
  const f = flags(st);
  const cities: StripCity[] = STRIP.map((id) => {
    const c = city(id);
    return { name: c.name, lon: c.lon, utc: fmtUtc(c.utc), china: c.country === "China", mark: (v === 0 && c.country === "China") || (v === 1 && id === "delhi") || (v === 2 && id === "kathmandu") };
  });
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Real time zones"
      scene={<MapFrame w={DW} h={DH} label={`Strip map. Ideal 15-degree strips from 52.5 to 142.5 degrees east, labelled UTC+4 to UTC+9. Real clocks, standard time: ${cities.map((c) => `${c.name}${c.china ? " (China)" : ""}, ${c.lon.toFixed(0)} degrees east, ${c.utc}`).join("; ")}. Daylight saving is left out.`} svg={<StripMap cities={cities} reveal={f.solved || f.modelOn} />} />}
      panel={<>
        <Method ex={ex} st={st} />
        {(v === 1 || v === 2) && <p className="gw-target" data-testid="gw-target">London (UTC+0): <b>12:00</b> → {v === 1 ? "New Delhi (UTC+5:30)" : "Kathmandu (UTC+5:45)"}?</p>}
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
