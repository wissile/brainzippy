import type { BoardProps } from "../../../game/boards";
import { SAVERS, earlyTable } from "../generator";
import { fmtD, fmtW, growExact, modeOf, p, simpleExact } from "../logic";
import { Cell, DataCard, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Growing Leaves (money.save.compound). Every table is a real HTML table with headers; the asked cells show "?".
 *   interest   one year's interest on the year's starting balance (keypad)
 *   year       the balance at the end of year t ≤ 3 (keypad)
 *   compare    simple and compound side by side: how much more by year t (keypad)
 *   early      Rumble from year 0, Bobbo from year 5, table to year 5: who has more at year 10? (choice)
 *   earlyMore  the full ten-year table (rounded to the cent each year): how much more? (keypad)
 * First miss: the asked row highlights; for year 2+ the interest splits into "on the start + on last year's interest".
 */
export function LeavesBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  if (mode === "compare") return <CompareBoard {...props} />;
  if (mode === "early" || mode === "earlyMore") return <EarlyBoard {...props} />;
  return <YearBoard {...props} />;
}

function YearBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const P = p(ex, "P"), r = p(ex, "r"), t = p(ex, "t", 1);
  const B = growExact(P, r, t)!;
  const reveal = f.solved || f.modelOn;
  const split = f.hinted && t >= 2;
  const I = (y: number) => B[y]! - B[y - 1]!;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "interest" ? `Interest in year ${t}` : `Balance after year ${t}`}
      scene={
        <div className="oc-sheet">
          <table className="oc-table oc-years" data-testid="oc-table">
            <caption>{`Budge's orchard fund · ${r}% a year, added once a year`}</caption>
            <thead><tr><th scope="col">Year</th><th scope="col">Start</th><th scope="col">Interest</th><th scope="col">End</th></tr></thead>
            <tbody>
              {Array.from({ length: t }, (_, i) => {
                const y = i + 1, asked = y === t;
                return (
                  <tr key={y} className={asked && f.hinted ? "is-flag" : ""}>
                    <th scope="row">{y}{asked && <span className="oc-askmark" aria-hidden="true"> ▸</span>}</th>
                    <td className="oc-num">{fmtD(B[i]!)}</td>
                    <Cell cents={I(y)} ask={asked && !reveal} />
                    {asked && mode === "interest" ? <td className="oc-num">{reveal ? fmtD(B[y]!) : "—"}</td> : <Cell cents={B[y]!} ask={asked && !reveal} />}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {split && (
            <p className="oc-split" data-testid="oc-split">
              {`Year ${t}'s interest = ${r}% of ${fmtD(P)} (the start) + ${r}% of ${fmtD(B[t - 1]! - P)} (interest earned so far).`}
            </p>
          )}
        </div>
      }
      panel={<>
        <DataCard rows={[["Starts with", fmtW(P)], ["Rate", `${r}% a year (game rate)`]]} note="Interest is added once a year, then it earns interest too." />
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric" && <Keypad st={st} act={act} busy={busy} unit="$" label={mode === "interest" ? `Type year ${t}'s interest in dollars and cents` : `Type the balance after year ${t} in dollars and cents`} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function CompareBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const P = p(ex, "P"), r = p(ex, "r"), t = p(ex, "t", 2);
  const B = growExact(P, r, t)!;
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`Simple or compound, year ${t}`}
      scene={
        <div className="oc-sheet">
          <table className="oc-table oc-years" data-testid="oc-table">
            <caption>{`${fmtW(P)} at ${r}% a year · two ways`}</caption>
            <thead><tr><th scope="col">Year</th><th scope="col">Simple</th><th scope="col">Compound</th></tr></thead>
            <tbody>
              {Array.from({ length: t + 1 }, (_, y) => (
                <tr key={y} className={y === t && f.hinted ? "is-flag" : ""}>
                  <th scope="row">{y}{y === t && <span className="oc-askmark" aria-hidden="true"> ▸</span>}</th>
                  <Cell cents={simpleExact(P, r, y)!} ask={y === t && !reveal} />
                  <Cell cents={B[y]!} ask={y === t && !reveal} />
                </tr>
              ))}
            </tbody>
          </table>
          <p className="oc-foot">{`Simple: interest on ${fmtW(P)} only. Compound: interest on the whole balance, each year.`}</p>
        </div>
      }
      panel={<>
        <DataCard rows={[["Starts with", fmtW(P)], ["Rate", `${r}% a year (game rate)`]]} />
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric" && <Keypad st={st} act={act} busy={busy} unit="$" label="Type how much more compound interest earns, in dollars and cents" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function EarlyBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const e = { D: p(ex, "D"), r: p(ex, "r") };
  const t = earlyTable(e);
  const reveal = f.solved || f.modelOn;
  const hidden = (y: number) => mode === "early" && y > 5 && !reveal;
  const [first, late] = SAVERS[p(ex, "sw")]!;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Starting early"
      scene={
        <div className="oc-sheet">
          <table className="oc-table oc-early" data-testid="oc-table">
            <caption>{`${fmtW(e.D)} each · ${e.r}% a year · rounded to the cent`}</caption>
            <thead><tr><th scope="col">Year</th><th scope="col">{first}</th><th scope="col">{late}</th></tr></thead>
            <tbody>
              {t.rumble.map((rv, y) => (
                <tr key={y} className={`${y === 5 && f.hinted ? "is-flag" : ""} ${y === 10 && (f.hinted || reveal) && mode === "earlyMore" ? "is-flag" : ""}`}>
                  <th scope="row">{y}</th>
                  <Cell cents={rv} ask={hidden(y)} />
                  {t.bobbo[y] === null ? <td className="oc-num oc-dim">—<span className="sr-only"> not started</span></td> : <Cell cents={t.bobbo[y]!} ask={hidden(y)} />}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <DataCard rows={[[`${first} puts in`, `${fmtW(e.D)} at year 0`], [`${late} puts in`, `${fmtW(e.D)} at year 5`], ["Rate", `${e.r}% a year (game rate)`]]} />
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric"
          ? <Keypad st={st} act={act} busy={busy} unit="$" label={`Type how much more ${first} has at year 10, in dollars and cents`} />
          : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="At year 10" cols={3} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
