import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { CHART, RV, chartX, chartY, trend } from "../art";
import { NORMAL_MONTHS, YEARS, decadeMean, modeOf, p, tenths, yearSeries } from "../logic";
import { DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";
import { SortBoard } from "./Sort";

/**
 * Climate Station (nature.climate.weather-vs-climate): the valley's weather station and its 30-year record.
 * Every record is EXAMPLE DATA shaped like a real station's (labelled on the chart and in descriptions).
 *   wvc     sort notes: weather / climate (match; Sort board)
 *   normal  which measurement describes the climate: the 30-year normal (choice; a timeline 1991–2020)
 *   mean    the 30-year average from three decade averages (keypad, °C)
 *   cold    one extreme day against the 30-year trend (choice; the trend line on the chart)
 *   rise    how much warmer the last decade's average was than the first's (keypad, °C)
 */
const W = 400, H = 236;

export function ClimateBoard(props: BoardProps) {
  const { st, act, alongIndex, busy, progress } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "wvc") return <SortBoard {...props} />;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const hot = p(ex, "hot") === 1;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "normal" ? "Climate normal" : mode === "cold" ? "One day or the trend?" : mode === "mean" ? "30-year average" : "Decade averages"}
      scene={mode === "normal" ? <Timeline st={st} reveal={reveal} /> : <Record st={st} reveal={reveal} />}
      panel={<>
        {mode === "cold" && <DataCard title="Station note" rows={[[hot ? "Hottest day in 10 years" : "Coldest day in 10 years", hot ? "33 °C" : "−9 °C"]]} note="Example data" />}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label={mode === "normal" ? "Measurement" : "Answer"} />
        ) : (
          <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="°C" maxLen={4} label="Temperature keypad" /></>
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The example record: yearly averages 1991–2020, decade averages (given for mean and rise), the trend (cold). */
function Record({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const d = [p(ex, "d1"), p(ex, "d2"), p(ex, "d3")];
  const xs = yearSeries(d[0]!, d[1]!, d[2]!, p(ex, "ns"));
  const [a0, b] = trend(xs);
  const showDecades = mode === "mean" || mode === "rise" || (mode === "cold" && reveal);
  const showTrend = mode === "cold";
  const mean30 = (d[0]! + d[1]! + d[2]!) / 3;
  const aria = `Line chart, example data: the valley's yearly average temperature from 1991 to 2020, between ${tenths(Math.min(...xs))} and ${tenths(Math.max(...xs))} degrees Celsius.${showDecades ? ` Decade averages: ${d.map((v, i) => `${1991 + i * 10} to ${2000 + i * 10}, ${tenths(v)} degrees`).join("; ")}.` : ""}${showTrend ? " A trend line rises across the 30 years." : ""}${mode === "mean" && reveal ? ` The 30-year average is ${(mean30 / 10).toFixed(1)} degrees.` : ""}`;
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.96" />
      <text x="10" y="17" className="rv-svg-small rv-halo">Yearly average °C · example data</text>
      {/* axes and grid */}
      {[80, 90, 100, 110].map((t) => (
        <g key={t}>
          <path d={`M${CHART.x0} ${chartY(t)} H${CHART.x1}`} stroke={RV.grid} strokeWidth="1.2" />
          <text x={CHART.x0 - 6} y={chartY(t) + 5} textAnchor="end" className="rv-svg-tick">{t / 10}</text>
        </g>
      ))}
      <path d={`M${CHART.x0} ${CHART.y0} V${CHART.y1} H${CHART.x1}`} stroke={INK} strokeWidth="1.8" fill="none" />
      {[0, 9, 19, 29].map((i) => <text key={i} x={chartX(i)} y={CHART.y1 + 18} textAnchor="middle" className="rv-svg-tick">{YEARS[i]}</text>)}
      {[10, 20].map((i) => <path key={i} d={`M${(chartX(i - 1) + chartX(i)) / 2} ${CHART.y0} V${CHART.y1}`} stroke={RV.contour} strokeWidth="1" strokeDasharray="3 4" />)}
      {/* the yearly averages */}
      <path d={xs.map((v, i) => `${i ? "L" : "M"}${chartX(i).toFixed(1)} ${chartY(v).toFixed(1)}`).join(" ")} stroke={RV.cool} strokeWidth="1.6" fill="none" opacity="0.7" />
      {xs.map((v, i) => <circle key={i} cx={chartX(i)} cy={chartY(v)} r="2.8" fill={RV.cool} stroke={INK} strokeWidth="0.8" />)}
      {showTrend && <path d={`M${chartX(0)} ${chartY(a0)} L${chartX(29)} ${chartY(a0 + 29 * b)}`} stroke={RV.red} strokeWidth="2.6" strokeDasharray="8 5" />}
      {showDecades && d.map((v, k) => {
        const x0 = chartX(k * 10) - 4, x1 = chartX(k * 10 + 9) + 4;
        return (
          <g key={k} className={`rv-decade ${mode === "rise" && reveal && k !== 1 ? "is-model" : ""}`}>
            <path d={`M${x0} ${chartY(v)} H${x1}`} stroke={RV.warm} strokeWidth="4" />
            <text x={(x0 + x1) / 2} y={chartY(decadeMean(xs, k)) + 24} textAnchor="middle" className="rv-svg-strong rv-halo">{tenths(v)}</text>
          </g>
        );
      })}
      {mode === "mean" && reveal && (
        <g>
          <path d={`M${CHART.x0} ${chartY(mean30)} H${CHART.x1}`} stroke={RV.deep} strokeWidth="2.5" strokeDasharray="10 5" />
          <path d="M266 12 H288" stroke={RV.deep} strokeWidth="2.5" strokeDasharray="6 3" />
          <text x={CHART.x1} y="17" textAnchor="end" className="rv-svg-strong rv-halo">30-yr {(mean30 / 10).toFixed(1)}</text>
        </g>
      )}
    </svg>
  );
}

/** A timeline 1991–2020 marking one day, one year, three years and the 30-year normal (revealed once found). */
function Timeline({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const mo = NORMAL_MONTHS[p(st.exercise, "mo")] ?? "July";
  const x = (yr: number) => 30 + ((yr - 1991) * 340) / 30;
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`A timeline from 1991 to 2020 of the station's ${mo === "year" ? "" : `${mo} `}temperature records${reveal ? ", with the whole 30 years marked as the climate normal" : ""}. Example data.`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <text x="12" y="24" className="rv-svg-small rv-halo">Station records{mo === "year" ? "" : ` · ${mo}`} · example data</text>
      <rect x={x(1991)} y="96" width={x(2021) - x(1991)} height="30" rx="6" fill={reveal ? RV.seafoam : "#fff"} stroke={INK} strokeWidth="2" />
      {Array.from({ length: 31 }, (_, i) => <path key={i} d={`M${x(1991 + i)} 96 v${i % 10 === 9 || i === 0 || i === 30 ? 30 : 8}`} stroke={INK} strokeWidth="1" />)}
      {[1991, 2001, 2011, 2020].map((yr) => <text key={yr} x={x(yr) + (yr === 2020 ? x(2021) - x(2020) : 0) / 2} y="146" textAnchor="middle" className="rv-svg-tick">{yr}</text>)}
      {/* last 3 years and one day, as short markers */}
      <path d={`M${x(2018)} 86 H${x(2021)}`} stroke={RV.slate} strokeWidth="4" />
      <text x={x(2019.5)} y="78" textAnchor="middle" className="rv-svg-tick">3 yrs</text>
      <circle cx={x(2020.5)} cy="176" r="5" fill={RV.red} stroke={INK} strokeWidth="1.2" />
      <text x={x(2020.5) - 10} y="182" textAnchor="end" className="rv-svg-tick">one day</text>
      {reveal && <text x="200" y="210" textAnchor="middle" className="rv-svg-strong rv-halo">30 years = the climate normal</text>}
    </svg>
  );
}
