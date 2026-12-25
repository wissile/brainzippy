import type { BoardProps } from "../../../game/boards";
import { hasConstraints, matrixOf } from "../generator";
import { CRIT_NAME, CRIT_SHORT, failsWhy, modeOf, weighted } from "../logic";
import { Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Design Review (engr.design.matrix). A weighted decision matrix as a real HTML table: criteria rows with weights 1–3
 * ("how much the team cares"), scores 1–5 from the tests, and from level 5 two pass/fail constraint rows (cost against
 * the budget in game dollars, width against the track in cm). A design that fails a constraint is out, whatever its total.
 *   total    one design's weighted total (keypad)      pick     which design to build (choice)
 *   weights  climbing's weight goes from 1 to 3: which design wins now? (choice)
 */
export function ReviewBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const reveal = f.solved || f.modelOn;
  const mx = matrixOf(ex, "old");
  const nw = mode === "weights" ? matrixOf(ex, "new") : null;
  const cons = hasConstraints(mx);
  const ask = ex.params?.ask ?? 0;
  const showTotals = reveal;
  const cur = nw ?? mx;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "total" ? "Weighted total" : mode === "weights" ? "New weights" : "Choose a design"}
      scene={
        <div className="gg-sheet">
          <table className="gg-table gg-matrix" data-testid="gg-matrix">
            <caption>Decision matrix · game scores 1–5 from the tests</caption>
            <thead>
              <tr>
                <th scope="col">Criterion</th>
                <th scope="col">Weight<span className="sr-only"> or limit</span></th>
                {mx.designs.map((d, j) => <th key={d.name} scope="col" className={mode === "total" && j === ask ? "is-ask" : ""}>{d.name}{mode === "total" && j === ask && <><span className="gg-ask-mark" aria-hidden="true">▾</span><span className="sr-only"> (the one asked about)</span></>}</th>)}
              </tr>
            </thead>
            <tbody>
              {mx.criteria.map((c, i) => (
                <tr key={c}>
                  <th scope="row"><span className="gg-long">{CRIT_NAME[c]}</span><span className="gg-short" aria-hidden="true">{CRIT_SHORT[c]}</span></th>
                  <td className="gg-num">{nw && nw.weights[i] !== mx.weights[i] ? <><s>{mx.weights[i]}</s> → <b>{nw.weights[i]}</b><span className="sr-only"> (new weight)</span></> : mx.weights[i]}</td>
                  {mx.designs.map((d, j) => <td key={j} className={`gg-num ${mode === "total" && j === ask ? "is-ask" : ""}`}>{d.scores[i]}</td>)}
                </tr>
              ))}
              {cons && (
                <>
                  <tr className="gg-conrow"><th scope="row">Cost</th><td className="gg-num" aria-label={`at most $${mx.budget}`}>≤ ${mx.budget}</td>{mx.designs.map((d, j) => <td key={j} className={`gg-num ${reveal && failsWhy(mx, d) === "cost" ? "is-fail" : ""}`}>${d.cost}{reveal && failsWhy(mx, d) === "cost" && <span>✗<span className="sr-only"> fails</span></span>}</td>)}</tr>
                  <tr className="gg-conrow"><th scope="row">Width (cm)</th><td className="gg-num" aria-label={`at most ${mx.trackWidth} cm, the track`}>≤ {mx.trackWidth}</td>{mx.designs.map((d, j) => <td key={j} className={`gg-num ${reveal && failsWhy(mx, d) === "width" ? "is-fail" : ""}`}>{d.width}{reveal && failsWhy(mx, d) === "width" && <span>✗<span className="sr-only"> fails</span></span>}</td>)}</tr>
                </>
              )}
              {showTotals && (
                <tr className="gg-totalrow"><th scope="row"><span className="gg-long">Weighted total</span><span className="gg-short" aria-hidden="true">Total</span></th><td>—</td>{cur.designs.map((d, j) => <td key={j} className="gg-num"><b>{weighted(cur, d)}</b></td>)}</tr>
              )}
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <p className="gg-qcard">Weighted total = score × weight, added up.{cons ? " Any design that breaks a constraint is out." : ""}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric" ? <Keypad st={st} act={act} busy={busy} unit="points" label="Type the weighted total" /> : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Design" cols={3} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
