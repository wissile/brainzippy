import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { CompassRose } from "../../postcard-trip/art";
import { AFRICA, GREENLAND, GW, MERC_VIEW, MapThumb, MercatorMap, Peel, mercRingPath } from "../art";
import { AREA, millions, ratioPair } from "../data";
import { MAP, MERC_H, mercLat, mercX, mercY, modeOf, moveOnSphere, p } from "../logic";
import { DataCard, Direction, Keypad, MapFrame, Method, ModelSteps, Options, Stage, at, flags } from "./shared";

/**
 * Map Peel (geo.projection.distortion).
 *   peel      the orange-peel map: a Flatten slider opens the globe's 12 strips onto the table (gaps open toward the
 *             poles); or a Mercator map with circles of equal real size (they grow toward the poles); choice.
 *   truesize  hands-on: a Mercator map where Greenland looks about as big as Africa, with Greenland's true-size outline
 *             that keeps its real size wherever it goes (a rigid rotation on the sphere, drawn in Mercator): drag it, use
 *             the arrow keys or Move onto Africa; choice.
 *   ratio     the same table with the real areas: about how many Greenlands cover Africa, Brazil or Australia (keypad).
 *   mapjob    a job card; choose a globe, a Mercator map or an equal-area map (pictures on the options).
 */
const W = MAP.w, H = MERC_H;
const G0: readonly [number, number] = [-41, 72];

export function PeelBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "truesize": case "ratio": return <TrueSizeBoard {...props} />;
    case "mapjob": return <MapJobBoard {...props} />;
    default: return <PeelOrMercator {...props} />;
  }
}

function useAnimatedT(target: number, reduced: boolean) {
  const [t, setT] = useState(target);
  useEffect(() => {
    if (reduced) return void setT(target);
    let raf = 0;
    const step = () => setT((v) => {
      const n = v + Math.sign(target - v) * Math.min(0.06, Math.abs(target - v));
      if (Math.abs(n - target) > 0.001) raf = requestAnimationFrame(step);
      return n;
    });
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced]);
  return t;
}
const prefersReduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function PeelOrMercator({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const v = p(ex, "v");
  const f = flags(st);
  const [goal, setGoal] = useState(0);
  useEffect(() => setGoal(f.modelOn ? 1 : 0), [ex.id, f.modelOn]);
  const t = useAnimatedT(goal, prefersReduced());
  const track = useRef<HTMLDivElement | null>(null);
  const fromPointer = (e: React.PointerEvent) => {
    const r = track.current?.getBoundingClientRect();
    if (r) setGoal(Math.max(0, Math.min(1, (e.clientX - r.left - 15) / Math.max(1, r.width - 30))));
  };
  const dragging = useRef(false);
  const mercator = v === 1;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mercator ? "Where it stretches" : "The orange-peel map"}
      scene={mercator
        ? <MapFrame w={W} h={H} label="A Mercator world map with three brass circles of the same real size: at the equator, at 40 degrees north and at 70 degrees north. On the map the circles look bigger the farther north they are." svg={<>
            <MercatorMap circles />
            <text x={mercX(-145) + 16} y={mercY(0) + 5} className="gw-svg-small gw-halo">0°</text>
            <text x={mercX(-145) + 20} y={mercY(40) + 5} className="gw-svg-small gw-halo">40°N</text>
            <text x={mercX(-145) + 40} y={mercY(70) + 5} className="gw-svg-small gw-halo">70°N</text>
            <text x="8" y={H - 8} className="gw-svg-small gw-halo">Each brass circle is the same real size</text>
          </>} />
        : <div className="gw-peelwrap">
            <MapFrame w={400} h={236} label={`The globe's map cut into twelve strips, ${t < 0.15 ? "still wrapped around the globe" : t > 0.85 ? "pressed flat on the table: the strips touch only along the equator, with gaps opening toward the poles" : "part-way flattened"}.`} svg={<>
              <rect width="400" height="236" rx="14" fill={GW.paper} />
              <Peel t={t} />
              <text x="10" y="20" className="gw-svg-small gw-halo">{t > 0.85 ? "Pressed flat: gaps near the poles" : "Gloop's map peel"}</text>
            </>} />
            <div className="gw-flatten">
              <span className="gw-flatten-label" aria-hidden="true">Flatten</span>
              <div
                ref={track}
                className="gw-slider"
                data-testid="gw-slider"
                role="slider"
                tabIndex={0}
                aria-label="Flatten the peel"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(goal * 100)}
                aria-valuetext={`${Math.round(goal * 100)}% flat`}
                onPointerDown={(e) => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); busy?.(); fromPointer(e); }}
                onPointerMove={(e) => dragging.current && fromPointer(e)}
                onPointerUp={() => { dragging.current = false; audio.play("tap", { gain: 0.25 }); }}
                onPointerCancel={() => (dragging.current = false)}
                onKeyDown={(e) => {
                  const d = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1, End: 1, Home: -1 }[e.key];
                  if (d !== undefined) { e.preventDefault(); busy?.(); setGoal((g) => Math.max(0, Math.min(1, g + d))); }
                }}
              >
                <span className="gw-slider-fill" style={{ width: `calc(15px + ${goal} * (100% - 30px))` }} aria-hidden="true" />
                <span className="gw-slider-thumb" style={{ left: `calc(15px + ${goal} * (100% - 30px))` }} aria-hidden="true" />
              </div>
            </div>
          </div>}
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function TrueSizeBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const ratio = modeOf(ex) === "ratio";
  // the comparison place: Africa for "true size"; the item's pair for "how many Greenlands"
  const pair = ratioPair(ratio ? p(ex, "q") : 0);
  const TARGET = pair.at;
  const [pos, setPos] = useState<readonly [number, number]>(G0);
  useEffect(() => setPos(G0), [ex.id]);
  useEffect(() => { if (f.modelOn) setPos(TARGET); }, [f.modelOn]); // eslint-disable-line react-hooks/exhaustive-deps
  const ring = moveOnSphere(GREENLAND, G0, pos);
  const dragging = useRef(false);
  const clamp = (lo: number, la: number): [number, number] => [Math.max(-170, Math.min(170, lo)), Math.max(-50, Math.min(78, la))];
  const fromPointer = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).closest(".gw-mapframe")?.getBoundingClientRect();
    if (!r) return;
    setPos(clamp(((e.clientX - r.left) / r.width) * 360 - 180, mercLat(((e.clientY - r.top) / r.height) * H)));
  };
  const near = Math.hypot(pos[0] - TARGET[0], pos[1] - TARGET[1]) < 12;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={ratio ? "How many Greenlands?" : "True size"}
      scene={
        <MapFrame w={W} h={H} label={`A Mercator world map. ${pair.id === "africa" ? "Greenland and Africa are shaded and look about the same size" : `Greenland${pair.shape ? ` and ${pair.name} are` : " is"} shaded; on this map Greenland looks bigger than ${pair.name}`}. Greenland's true-size outline is ${near ? `on ${pair.name}, where it looks much smaller` : pos[1] > 55 ? "on Greenland" : `at ${Math.round(Math.abs(pos[1]))} degrees ${pos[1] >= 0 ? "north" : "south"}`}.`} svg={<>
          <MercatorMap pick={pair.shape} />
          <path d={mercRingPath(ring)} fill={GW.brassLight} fillOpacity="0.75" stroke={GW.navy} strokeWidth="2" strokeDasharray="4 2" className="gw-trueoutline" />
          <text x={mercX(-20)} y={mercY(66)} className="gw-svg-small gw-halo">Greenland ≈ {millions(AREA.greenland)} M km²</text>
          {pair.id === "africa" && <text x={W - 4} y={mercY(-24)} textAnchor="end" className="gw-svg-small gw-halo">Africa ≈ {millions(AREA.africa)} M km²</text>}
          {pair.id === "brazil" && <><circle cx={mercX(-52)} cy={mercY(-10)} r="2.6" fill={GW.navy} /><text x={mercX(-48)} y={mercY(-24)} className="gw-svg-small gw-halo">Brazil ≈ {millions(pair.area)} M km²</text></>}
          {pair.id === "australia" && <text x={W - 4} y={mercY(-46)} textAnchor="end" className="gw-svg-small gw-halo">Australia ≈ {millions(pair.area)} M km²</text>}
          <text x="8" y={H - 8} className="gw-svg-small gw-halo">Mercator map · dashed: Greenland's true size</text>
        </>}>
          <button
            type="button"
            className="gw-handle"
            data-testid="gw-handle"
            style={at(mercX(pos[0]), mercY(pos[1]), W, H)}
            aria-label={`Greenland's true-size outline, ${near ? "on Africa" : `at ${Math.round(Math.abs(pos[1]))} degrees ${pos[1] >= 0 ? "north" : "south"}`}. Drag it, or use the arrow keys, to move it`}
            onPointerDown={(e) => { if (e.button !== 0) return; dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); busy?.(); }}
            onPointerMove={(e) => dragging.current && fromPointer(e)}
            onPointerUp={(e) => { if (!dragging.current) return; dragging.current = false; fromPointer(e); audio.play("drop", { gain: 0.3 }); }}
            onPointerCancel={() => (dragging.current = false)}
            onKeyDown={(e) => {
              const d = { ArrowUp: [0, 5], ArrowDown: [0, -5], ArrowRight: [5, 0], ArrowLeft: [-5, 0] }[e.key];
              if (d) { e.preventDefault(); busy?.(); setPos((q) => clamp(q[0] + d[0]!, q[1] + d[1]!)); }
            }}
          >
            <span aria-hidden="true">✥</span>
          </button>
        </MapFrame>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="gw-sizerow">
          <DataCard title="Real areas" rows={[[pair.name, `≈ ${millions(pair.area)} million km²`], ["Greenland", `≈ ${millions(AREA.greenland)} million km²`]]} />
          <button type="button" className="gw-movebtn" data-testid="gw-move" aria-label={near ? "Move Greenland's outline back home" : `Move Greenland's true-size outline onto ${pair.name}`} onClick={() => { busy?.(); audio.play("whoosh", { gain: 0.3 }); setPos(near ? G0 : TARGET); }}>
            {near ? "Move back" : `Move onto ${pair.name}`}
          </button>
        </div>
        {ratio ? <>
          <Direction st={st} />
          <Keypad st={st} act={act} busy={busy} unit="Greenlands" maxLen={4} label="Number keypad" />
        </> : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

const JOB = [
  { title: "Fair sizes on a wall poster", icon: "poster" },
  { title: "Steer by one compass bearing", icon: "sail" },
  { title: "The whole Earth, no stretching", icon: "whole" },
  { title: "Shortest route, using string", icon: "string" },
] as const;
function JobIcon({ k }: { k: (typeof JOB)[number]["icon"] }) {
  if (k === "sail") return <g transform="translate(200 108) scale(1.1)"><CompassRose size={120} /></g>;
  if (k === "poster") return <g><rect x="130" y="58" width="140" height="96" rx="6" fill="#fff" stroke={GW.ink} strokeWidth="3" /><path d="M150 84 H250 M150 104 H230 M150 124 H244" stroke={GW.grid} strokeWidth="6" strokeLinecap="round" /><circle cx="200" cy="54" r="5" fill={GW.red} /></g>;
  if (k === "string") return <g><circle cx="140" cy="130" r="7" fill={GW.navy} /><circle cx="262" cy="86" r="7" fill={GW.navy} /><path d="M140 130 C170 70 230 60 262 86" fill="none" stroke={GW.red} strokeWidth="3" strokeDasharray="6 4" /></g>;
  // "the whole Earth, no stretching": a neutral card (a ruler and the three things to keep true), never a picture of the
  // answer, so the job card can't be matched to an option's thumbnail (review M3)
  return (
    <g>
      <rect x="110" y="70" width="180" height="34" rx="4" fill={GW.brassLight} stroke={GW.ink} strokeWidth="2.5" />
      {Array.from({ length: 17 }, (_, i) => <line key={i} x1={118 + i * 10.25} x2={118 + i * 10.25} y1="70" y2={i % 4 === 0 ? 88 : 80} stroke={GW.ink} strokeWidth="1.6" />)}
      <text x="200" y="146" textAnchor="middle" className="gw-svg-strong gw-halo">size · shape · distance</text>
      <text x="200" y="172" textAnchor="middle" className="gw-svg-small gw-halo">all kept true</text>
    </g>
  );
}
function MapJobBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const job = JOB[p(ex, "v")] ?? JOB[0];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Pick a map for a job"
      scene={<MapFrame w={400} h={236} label={`Job card: ${job.title}.`} svg={<>
        <rect width="400" height="236" rx="14" fill={GW.paper} />
        <text x="200" y="28" textAnchor="middle" className="gw-svg-strong gw-halo">Job card</text>
        <JobIcon k={job.icon} />
        <text x="200" y="210" textAnchor="middle" className="gw-svg-small gw-halo">{job.title}</text>
      </>} />}
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Use" art={(o) => <MapThumb kind={o.id as "globe" | "mercator" | "equal"} />} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
export { AFRICA, MERC_VIEW };
