import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { CompassRose } from "../../postcard-trip/art";
import { CityPin, Flag, Globe, GlobeStand, GridLabels, GridMap } from "../art";
import { cityAt, shownLat } from "../data";
import { MAP, MAP_H, PLOT_LATS, PLOT_LONS, fmtCoord, fmtLat, idLat, idLon, latId, lonId, modeOf, mx, my, p, sayLat, sayLon } from "../logic";
import { Direction, Keypad, MapFrame, Method, ModelSteps, Options, Stage, at, flags, focusSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Coordinate Dive (geo.coord.latlong), on the gridded world map (plate carrée, 10° grid, labelled every 30°):
 *   pair      read a city pin's coordinates (choice: right · swapped · N/S flipped · E/W flipped)
 *   plot      hands-on: move the survey flag from 0°, 0° to the coordinates by dragging it (it snaps to the 10° grid),
 *             with the compass buttons (10° a press) or the arrow keys, then Drop flag (match: latitude → value,
 *             longitude → value). A first miss locks the axis that was right; the model moves the flag.
 *   span      degrees of latitude between two cities (keypad, ±2°; km from level 7)
 *   meridian  how latitude and longitude lines run, on a globe you can spin (drag or the spin buttons)
 */
const W = MAP.w;
const H = MAP_H;
const GRID_LABEL = "World map with a grid of latitude and longitude lines every 10 degrees, labelled every 30 degrees; the equator and the prime meridian are red.";

export function DiveBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "plot": return <PlotBoard {...props} />;
    case "span": return <SpanBoard {...props} />;
    case "meridian": return <MeridianBoard {...props} />;
    default: return <PairBoard {...props} />;
  }
}

function PairBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const c = cityAt(p(ex, "c"));
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Read the pin"
      scene={<MapFrame w={W} h={H} label={`${GRID_LABEL} A pin marks ${c.name}.${reveal ? ` It is at ${fmtCoord(Math.round(c.lat), Math.round(c.lon))}.` : ""}`} svg={<>
        <GridMap id="pair" />
        <CityPin c={c} label={c.name} tone="brass" big />
        <GridLabels />
      </>} />}
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Coordinates" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

const clampIn = (v: number, xs: readonly number[]) => xs.reduce((b, x) => (Math.abs(x - v) < Math.abs(b - v) ? x : b), xs[0]!);
function PlotBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [pos, setPos] = useState<{ la: number; lo: number }>({ la: 0, lo: 0 });
  useEffect(() => setPos({ la: 0, lo: 0 }), [ex.id]);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  const latLocked = !!parts.lat, lonLocked = !!parts.lon;
  const shown = model && f.canAct ? { la: idLat(model.lat), lo: idLon(model.lon) } : pos;
  const off = !f.canAct || !!model;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (kb.current) focusSoon('[data-testid="done"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = (dla: number, dlo: number) => {
    if (off) return;
    busy?.();
    setPos((q) => ({ la: latLocked ? q.la : clampIn(q.la + dla, PLOT_LATS), lo: lonLocked ? q.lo : clampIn(q.lo + dlo, PLOT_LONS) }));
    audio.play("tap", { gain: 0.3 });
  };
  // drag: the flag follows the pointer and snaps to the nearest 10° grid point inside the map
  const dragging = useRef(false);
  const fromPointer = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).closest(".gw-mapframe")?.getBoundingClientRect();
    if (!r) return;
    const lon = ((e.clientX - r.left) / r.width) * 360 - 180;
    const lat = MAP.top - ((e.clientY - r.top) / r.height) * (MAP.top - MAP.bottom);
    setPos((q) => ({ la: latLocked ? q.la : clampIn(Math.round(lat / 10) * 10, PLOT_LATS), lo: lonLocked ? q.lo : clampIn(Math.round(lon / 10) * 10, PLOT_LONS) }));
  };
  const name = `Survey flag at ${shown.la === 0 ? "the equator" : sayLat(shown.la)}, ${shown.lo === 0 ? "the prime meridian" : sayLon(shown.lo)}. Drag it, or use the arrow keys, to move it 10 degrees at a time`;
  const dirBtn = (d: "n" | "e" | "s" | "w") => {
    const lock = d === "n" || d === "s" ? latLocked : lonLocked;
    const dis = off || lock;
    const word = { n: "north", e: "east", s: "south", w: "west" }[d];
    return (
      <button key={d} type="button" className={`gw-dir dir-${d}`} data-testid="gw-dir" data-value={d} aria-label={`Move the flag 10 degrees ${word}${lock ? " (locked: already right)" : ""}`} aria-disabled={dis} tabIndex={dis ? -1 : undefined}
        onClick={() => !dis && move(d === "n" ? 10 : d === "s" ? -10 : 0, d === "e" ? 10 : d === "w" ? -10 : 0)}>
        <span aria-hidden="true">{d.toUpperCase()}</span>
        {lock && <span className="gw-dir-lock" aria-hidden="true">✓</span>}
      </button>
    );
  };
  const tla = p(ex, "la"), tlo = p(ex, "lo");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`Plot ${fmtCoord(tla, tlo)}`}
      scene={
        <div className="gw-plotwrap">
          <MapFrame w={W} h={H} label={`${GRID_LABEL} The survey flag is at ${fmtCoord(shown.la, shown.lo)}.`} svg={<>
            <GridMap id="plot" />
            {model && f.canAct && <Flag lat={tla} lon={tlo} ghost />}
            <Flag lat={shown.la} lon={shown.lo} />
            <GridLabels />
          </>}>
            <button
              type="button"
              className={`gw-flagbtn ${model && f.canAct ? "is-model" : ""}`}
              data-testid="gw-flag"
              style={at(mx(shown.lo), my(shown.la), W, H)}
              aria-label={name}
              aria-disabled={off} tabIndex={off ? -1 : undefined}
              onPointerDown={(e) => {
                if (off || e.button !== 0) return;
                dragging.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                busy?.();
              }}
              onPointerMove={(e) => dragging.current && fromPointer(e)}
              onPointerUp={(e) => {
                if (!dragging.current) return;
                dragging.current = false;
                fromPointer(e);
                audio.play("drop", { gain: 0.3 });
              }}
              onPointerCancel={() => (dragging.current = false)}
              onKeyDown={(e) => {
                const d = { ArrowUp: [10, 0], ArrowDown: [-10, 0], ArrowRight: [0, 10], ArrowLeft: [0, -10] }[e.key];
                if (d) {
                  e.preventDefault();
                  move(d[0]!, d[1]!);
                }
              }}
            />
          </MapFrame>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <p className="gw-target" data-testid="gw-target">Target: <b>{fmtCoord(tla, tlo)}</b></p>
        <div className="gw-compass" role="group" aria-label="Compass buttons">
          {dirBtn("n")}{dirBtn("w")}
          <span className="gw-compass-rose" aria-hidden="true"><CompassRose /></span>
          {dirBtn("e")}{dirBtn("s")}
        </div>
        <p className="gw-readout" aria-hidden="true">{latLocked || lonLocked ? `${latLocked ? "Latitude ✓" : "Latitude: check again"} · ${lonLocked ? "Longitude ✓" : "Longitude: check again"}` : "Each press: 10°"}</p>
        <button
          type="button"
          className={`gw-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${model && f.canAct ? "is-model" : ""}`}
          data-testid="done"
          aria-label={`Drop flag at ${fmtCoord(shown.la, shown.lo)}`}
          aria-disabled={!f.canAct} tabIndex={!f.canAct ? -1 : undefined}
          onClick={() => {
            if (!f.canAct) return;
            audio.play("drop", { gain: 0.4 });
            submit({ lat: latId(shown.la), lon: lonId(shown.lo) });
          }}
        >
          Drop flag
        </button>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function SpanBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = cityAt(p(ex, "a")), b = cityAt(p(ex, "b"));
  const km = !!p(ex, "km");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={km ? "Degrees to km" : "Degrees apart"}
      scene={<MapFrame w={W} h={H} label={`${GRID_LABEL} ${a.name} is at latitude ${fmtLat(shownLat(a))}; ${b.name} is at latitude ${fmtLat(shownLat(b))}.`} svg={<>
        <GridMap id="span" />
        <line x1={mx(a.lon)} x2={mx(a.lon)} y1={my(a.lat)} y2={my(0)} stroke="#C9952B" strokeWidth="1.6" strokeDasharray="3 2" />
        <line x1={mx(b.lon)} x2={mx(b.lon)} y1={my(b.lat)} y2={my(0)} stroke="#C9952B" strokeWidth="1.6" strokeDasharray="3 2" />
        {/* the lower pin's label goes below it, so the two labels never meet */}
        <CityPin c={a} label={`${a.name} ${fmtLat(shownLat(a))}`} tone="brass" big below={a.lat < b.lat} />
        <CityPin c={b} label={`${b.name} ${fmtLat(shownLat(b))}`} tone="navy" big below={b.lat <= a.lat} />
        <GridLabels lons={[]} />
      </>} />}
      panel={<>
        <Method ex={ex} st={st} />
        {km && <p className="gw-note gw-given">1° of latitude ≈ 111 km</p>}
        <Direction st={st} />
        <Keypad st={st} act={act} busy={busy} unit={km ? "km" : "°"} label={km ? "Kilometres keypad" : "Degrees keypad"} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function MeridianBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const [lon0, setLon0] = useState(-20);
  const drag = useRef<{ x: number; l: number } | null>(null);
  const spin = (d: number) => {
    busy?.();
    audio.play("tap", { gain: 0.25 });
    setLon0((l) => ((l + d + 540) % 360) - 180);
  };
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Lines on the globe"
      scene={
        <div className="gw-globewrap">
          <svg
            className="gw-diagram gw-globe-svg"
            viewBox="-130 -120 260 260"
            role="img"
            aria-label={`A globe on a stand, turned to longitude ${Math.round(lon0)} degrees, with lines of latitude and longitude every 15 degrees.`}
            data-testid="gw-diagram"
            onPointerDown={(e) => { drag.current = { x: e.clientX, l: lon0 }; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); }}
            onPointerMove={(e) => { if (drag.current) setLon0(((drag.current.l - (e.clientX - drag.current.x) * 0.8 + 540) % 360) - 180); }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            <GlobeStand r={95} />
            <Globe lon0={lon0} lat0={25} r={95} />
          </svg>
          <div className="gw-spin" role="group" aria-label="Spin the globe">
            <button type="button" className="gw-spinbtn" data-testid="gw-spin" data-value="west" aria-label="Spin the globe to show places further west" onClick={() => spin(-30)}>◀ Spin</button>
            <button type="button" className="gw-spinbtn" data-testid="gw-spin" data-value="east" aria-label="Spin the globe to show places further east" onClick={() => spin(30)}>Spin ▶</button>
          </div>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
