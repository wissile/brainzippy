import type { BoardProps } from "../../../game/boards";
import { EnvelopeIcon, MP } from "../art";
import { PLAN_NAME, fitsOf } from "../generator";
import { ENVELOPES, ENVELOPE_JOB, fmt, modeOf, sumOf } from "../logic";
import { Bars, Method, ModelSteps, MoneyKeypad, Options, Stage, flags } from "./shared";

const TONE = [MP.cream, "#E4F1EF", "#F8E3D7", "#E8EEF8", "#EEF6EE"] as const;

/**
 * Envelope Planner (money.budget.plan).
 *   fits  three plans as one envelope table (a real table: envelopes are rows, plans are columns) and the pay; which
 *         plan fits? After a first miss the chosen plan's total bar grows beside the pay bar (numbers as text).
 *   left  pay, Save first (one tenth), then Home, Food and Boat as envelope cards; how much is left for Fun? After a
 *         first miss a subtraction ledger lays the envelopes out under the pay (no result filled in).
 */
export function EnvelopesBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const P = (k: string) => ex.params?.[k] ?? 0;
  if (modeOf(ex) === "fits") {
    const x = fitsOf(ex);
    const rows = x.save ? [0, 1, 2, 3, 4] : [1, 2, 3, 4];
    const picked = typeof st.lastAnswer === "string" && st.lastAnswer.startsWith("p") ? Number(st.lastAnswer.slice(1)) : -1;
    const showBar = f.hinted && !f.reveal && picked >= 0 && picked !== x.right;
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub="Which plan fits?"
        scene={
          <div className="mp-sheet">
            <table className="mp-table mp-plans" data-testid="mp-plans">
              <caption>Pay this month: <b>{fmt(x.pay)}</b> <small>(game numbers)</small></caption>
              <thead>
                <tr><th scope="col">Envelope</th>{PLAN_NAME.map((n) => <th key={n} scope="col">{n}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((k) => (
                  <tr key={k}>
                    <th scope="row">{ENVELOPES[k]}</th>
                    {x.plans.map((pl, j) => <td key={j} className="mp-num">{fmt(pl[k]!)}</td>)}
                  </tr>
                ))}
                {f.reveal && (
                  <tr className="mp-totalrow">
                    <th scope="row">Total</th>
                    {x.plans.map((pl, j) => <td key={j} className="mp-num"><b>{fmt(sumOf(pl))}</b> <span className="mp-totmark">{sumOf(pl) <= x.pay ? "✓" : "✗"}</span><span className="sr-only">{sumOf(pl) <= x.pay ? " fits" : " more than the pay"}</span></td>)}
                  </tr>
                )}
              </tbody>
            </table>
            {showBar && (
              <Bars
                testid="mp-totalbar"
                max={Math.max(x.pay, sumOf(x.plans[picked]!))}
                rows={[
                  { label: "Pay", value: x.pay, tone: "pay" },
                  { label: `${PLAN_NAME[picked]} total`, value: sumOf(x.plans[picked]!), tone: "over", mark: "✗ more than the pay" },
                ]}
              />
            )}
          </div>
        }
        panel={<>
          <p className="mp-qcard">A plan fits when its envelopes add up to no more than the pay.</p>
          <Method ex={ex} st={st} say={say} />
          {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Choose" cols={3} />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const pay = P("pay"), s = P("s");
  const envs: [string, number | null, number][] = [["Save", s, 0], ["Home", P("home"), 1], ["Food", P("food"), 2], ["Boat", P("boat"), 3], ["Fun", null, 4]];
  const fun = pay - s - P("home") - P("food") - P("boat");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Savings first"
      scene={
        <div className="mp-sheet">
          <p className="mp-paybar" data-testid="mp-pay">Pay this month: <b>{fmt(pay)}</b> <small>(game numbers)</small></p>
          <ul className="mp-envs" data-testid="mp-envs">
            {envs.map(([name, v, k]) => (
              <li key={name} className={`mp-env ${name === "Save" ? "is-first" : ""} ${v === null ? "is-ask" : ""}`} style={{ "--tone": TONE[k] } as React.CSSProperties}>
                <EnvelopeIcon tone={TONE[k]} />
                <span className="mp-env-name">{name}{name === "Save" && <span className="mp-env-first"> · first</span>}</span>
                <span className="mp-env-amt">{v === null ? (f.reveal ? fmt(fun) : "?") : fmt(v)}</span>
                <span className="sr-only">, for {ENVELOPE_JOB[name as keyof typeof ENVELOPE_JOB]}</span>
              </li>
            ))}
          </ul>
          {f.hinted && !f.reveal && (
            <table className="mp-table mp-ledger" data-testid="mp-ledger">
              <caption>Take each envelope from the pay</caption>
              <tbody>
                <tr><th scope="row">Pay</th><td className="mp-num">{fmt(pay)}</td></tr>
                {envs.slice(0, 4).map(([name, v]) => <tr key={name}><th scope="row">{`− ${name}`}</th><td className="mp-num">{fmt(v!)}</td></tr>)}
                <tr className="mp-totalrow"><th scope="row">= Fun</th><td className="mp-num">?</td></tr>
              </tbody>
            </table>
          )}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} say={say} />
        <MoneyKeypad st={st} act={act} busy={busy} label="Type what is left for Fun in dollars" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
