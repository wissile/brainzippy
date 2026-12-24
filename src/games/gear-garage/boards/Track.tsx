import type { BoardProps } from "../../../game/boards";
import { FAULTS, PART_TESTS, combineBest } from "../generator";
import { DESIGN_NAMES, TEST_VARS, VAR_HEAD, VAR_VALUES, modeOf, p, sum } from "../logic";
import { Direction, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Test Track (engr.test.fair, engr.test.data). Example test data, labelled; the Pedal-Bot pedals every run the same way.
 * Every table is a real HTML table with headers (the scene IS the data, so no picture needs a text twin).
 *   fair     three test plans (two runs each); which one changes only the tested variable? (choice)
 *   trials   why repeat, why the Pedal-Bot, what to do after two different runs (choice)
 *   mean     three trials → the mean (keypad)
 *   rerun    a log with a fault note: which trial to re-run (choice), then the new mean (keypad)
 *   drop     a surprising trial with no fault: drop it? (choice)
 *   combine  three single-part tests → the kart that combines the best parts (choice)
 */
const DATA = "Example test data.";
const VAR_SHORT: Record<string, string> = { tires: "Tires", sprocket: "Rear", sandbags: "Bags", hill: "Hill", rider: "Pedal" };
const MEASURE_SHORT = ["Climb (m)", "Weight (kg)", "Stop (m)"] as const;
const SHORT: Record<string, string> = { "24 teeth": "24", "28 teeth": "28", "32 teeth": "32", "Pedal-Bot": "Bot" };
const cell = (v: string) => <><span className="gg-long">{v}</span><span className="gg-short" aria-hidden="true">{SHORT[v] ?? v}</span></>;

export function TrackBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "fair": return <FairBoard {...props} />;
    case "trials": return <TrialsBoard {...props} />;
    case "combine": return <CombineBoard {...props} />;
    default: return <LogBoard {...props} />;
  }
}

function FairBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const x = TEST_VARS[p(ex, "x")]!;
  const val = (k: number, r: number, vi: number) => VAR_VALUES[TEST_VARS[vi]!][p(ex, `r${k}${r}${vi}`)]!;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Fair test"
      scene={
        <div className="gg-sheet gg-plans" data-gg-scroll="false">
          {[0, 1, 2].map((k) => (
            <table key={k} className={`gg-table gg-plan ${reveal && p(ex, `k${k}`) === 0 ? "is-fair" : ""}`} data-testid="gg-plan">
              <caption>Plan {k + 1}{reveal && p(ex, `k${k}`) === 0 ? " ✓ fair" : ""}</caption>
              <thead><tr><th scope="col"><span className="sr-only">Variable</span></th><th scope="col">Run 1</th><th scope="col">Run 2</th></tr></thead>
              <tbody>
                {TEST_VARS.map((v, vi) => {
                  const a = val(k, 0, vi), b = val(k, 1, vi);
                  const diff = a !== b;
                  return (
                    <tr key={v} className={`${v === x ? "is-tested" : ""} ${f.hinted && diff ? "is-diff" : ""}`}>
                      <th scope="row"><span className="gg-long">{VAR_HEAD[v]}</span><span className="gg-short" aria-hidden="true">{VAR_SHORT[v]}</span></th>
                      <td>{cell(a)}</td>
                      <td>{cell(b)}{f.hinted && diff && <span className="gg-diffmark"> ≠<span className="sr-only"> (changed)</span></span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ))}
        </div>
      }
      panel={<>
        <p className="gg-qcard">Testing: <b>{VAR_HEAD[x].toLowerCase()}</b>. {DATA}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="The fair plan is" cols={3} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function TrialsBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Reliable tests"
      scene={
        <div className="gg-sheet gg-clip">
          <p className="gg-clip-head">Dabble's test rules</p>
          <ul className="gg-clip-list">
            <li>Change one thing at a time.</li>
            <li>Same hill, same sandbags, same start line.</li>
          </ul>
          <p className="gg-clip-q">{ex.prompt?.text}</p>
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

/** mean, rerun, drop: the trial log. */
function LogBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const t = [p(ex, "t0"), p(ex, "t1"), p(ex, "t2")];
  const fault = mode === "rerun" ? p(ex, "f") : -1;
  const rerunMean = mode === "rerun" && p(ex, "v") === 1;
  const reveal = f.solved || f.modelOn;
  const hi = mode === "drop" ? p(ex, "h") : -1;
  const keypad = ex.answer.kind === "numeric";
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "mean" ? "The mean" : mode === "drop" ? "A surprise" : "A faulty trial"}
      scene={
        <div className="gg-sheet">
          <table className="gg-table gg-log" data-testid="gg-log">
            <caption>Trial log · Lookout Hill · {DATA.toLowerCase().replace(".", "")}</caption>
            <thead><tr><th scope="col">Trial</th><th scope="col">Climb (m)</th><th scope="col">Note</th></tr></thead>
            <tbody>
              {t.map((x, i) => (
                <tr key={i} className={`${i === fault && (f.hinted || rerunMean) ? "is-flag" : ""} ${i === hi ? "is-high" : ""}`}>
                  <th scope="row">{i + 1}</th>
                  <td className="gg-num">{rerunMean && i === fault ? <><s>{x}</s> → <b>{p(ex, "x")}</b><span className="sr-only"> (re-run)</span></> : x}</td>
                  <td>{i === fault ? FAULTS[p(ex, "note")]!.text : "—"}</td>
                </tr>
              ))}
              {reveal && keypad && (
                <tr className="gg-meanrow"><th scope="row">Mean</th><td className="gg-num">{rerunMean ? (sum(t) - t[fault]! + p(ex, "x")) / 3 : sum(t) / 3}</td><td>✓</td></tr>
              )}
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <Direction st={st} />
        {keypad ? <Keypad st={st} act={act} busy={busy} unit="m" label="Type the mean in meters" /> : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={mode === "drop" ? "Drop it?" : "Re-run"} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function CombineBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const vals = [0, 1, 2].map((i) => [0, 1, 2].map((d) => p(ex, `v${i}${d}`)));
  const best = combineBest({ vals });
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Combine the best"
      scene={
        <div className="gg-sheet gg-plans">
          {PART_TESTS.map((pt, i) => (
            <table key={pt.part} className="gg-table gg-part">
              <caption>{pt.title} <small>({pt.better === "high" ? "higher" : "lower"} is better)</small></caption>
              <thead><tr><th scope="col">Kart</th><th scope="col"><span className="gg-long">{pt.measure.replace(/ \(.*\)/, "")} <small>{pt.measure.match(/\(.*\)/)?.[0]}</small></span><span className="gg-short" aria-hidden="true">{MEASURE_SHORT[i]}</span></th></tr></thead>
              <tbody>
                {DESIGN_NAMES.map((n, d) => (
                  <tr key={n} className={reveal && best[i] === d ? "is-best" : ""}>
                    <th scope="row">{n}</th>
                    <td className="gg-num">{vals[i]![d]}{reveal && best[i] === d && <span className="gg-bestmark"> ✓<span className="sr-only"> best</span></span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      }
      panel={<>
        <p className="gg-qcard">Each test changed one part and kept the rest the same. {DATA}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Build the kart with" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
