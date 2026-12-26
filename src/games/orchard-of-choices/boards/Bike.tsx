import type { BoardProps } from "../../../game/boards";
import { BikeArt, NotebookArt } from "../art";
import { LOAN_NOTE, impliedApr, plansWalks } from "../generator";
import { fmt, fmtD, fmtW, modeOf, p } from "../logic";
import { Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Pay-Later Bike (money.credit.borrow, money.credit.record). Simplified monthly model, labelled on every board.
 *   cost       borrowed, monthly payment, months → what borrowing costs (keypad)
 *   month      balance and APR → this month's interest (keypad)
 *   plans      two payment plans side by side → which costs less in total (choice)
 *   plansMore  the same table → how much more interest the slower plan pays (keypad)
 *   grows      a payment below the month's interest → what happens to the balance (choice)
 *   record     credit-record concept items, "when you're an adult" (choice)
 */
export function BikeBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  if (mode === "plans" || mode === "plansMore") return <PlansBoard {...props} />;
  if (mode === "record") return <RecordBoard {...props} />;
  return <LoanBoard {...props} />;
}

function LoanBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const B = p(ex, "B");
  const rows: [string, string][] =
    mode === "cost" ? [["Borrowed", fmtW(B)], ["Payment", `${fmtW(p(ex, "M"))} a month`], ["Months", String(p(ex, "n"))]]
      : mode === "month" ? [["Balance this month", fmtW(B)], ["APR (yearly rate)", `${p(ex, "apr")}%`]]
        : [["Balance", fmtW(B)], ["APR (yearly rate)", `${p(ex, "apr")}%`], ["Payment", `${fmtW(p(ex, "pay"))} a month`]];
  const n = p(ex, "n"), M = p(ex, "M");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "cost" ? "The cost of borrowing" : mode === "month" ? "One month's interest" : "Payment vs interest"}
      scene={
        <div className="oc-sheet oc-loan">
          <div className="oc-bikeart"><BikeArt /></div>
          <table className="oc-table oc-statement" data-testid="oc-table">
            <caption>{mode === "cost" ? "Pay-later card · game numbers" : "Bike-loan statement · game numbers"}</caption>
            <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td className="oc-num">{v}</td></tr>)}</tbody>
          </table>
          {mode === "cost" && <p className="oc-foot">{`That works out to about ${Math.round(impliedApr(B, M, n))}% APR (game numbers).`}</p>}
          {mode === "cost" && (
            <p className={`oc-chips ${f.hinted ? "is-flag" : ""}`} data-testid="oc-chips" role="img" aria-label={`${n} payments of ${fmtW(M)}`}>
              {Array.from({ length: n }, (_, i) => <span key={i} className="oc-chip" aria-hidden="true">{fmtW(M)}</span>)}
            </p>
          )}
        </div>
      }
      panel={<>
        <p className="oc-qcard">{LOAN_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric"
          ? <Keypad st={st} act={act} busy={busy} unit="$" label={mode === "cost" ? "Type the cost of borrowing in dollars and cents" : "Type this month's interest in dollars and cents"} />
          : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="The balance" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function PlansBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const x = { B: p(ex, "B"), apr: p(ex, "apr"), fast: p(ex, "fast"), slow: p(ex, "slow") };
  const w = plansWalks(x);
  const aFast = p(ex, "aFast") === 1;
  const cols = aFast ? [{ pay: x.fast, w: w.fast }, { pay: x.slow, w: w.slow }] : [{ pay: x.slow, w: w.slow }, { pay: x.fast, w: w.fast }];
  const mark = (row: "total" | "interest") => f.hinted && ((mode === "plans" && row === "total") || (mode === "plansMore" && row === "interest")) ? "is-flag" : "";
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "plans" ? "Two payment plans" : "The slower plan"}
      scene={
        <div className="oc-sheet">
          <table className="oc-table oc-plans" data-testid="oc-table">
            <caption>{`${fmtW(x.B)} bike loan at ${x.apr}% APR · worked out month by month`}</caption>
            <thead><tr><th scope="col"><span className="sr-only">Row</span></th><th scope="col">Plan A</th><th scope="col">Plan B</th></tr></thead>
            <tbody>
              <tr><th scope="row">Pays a month</th>{cols.map((c, i) => <td key={i} className="oc-num">{fmtW(c.pay)}</td>)}</tr>
              <tr><th scope="row">Months to pay off</th>{cols.map((c, i) => <td key={i} className="oc-num">{c.w.months}</td>)}</tr>
              <tr className={mark("interest")}><th scope="row">Interest paid</th>{cols.map((c, i) => <td key={i} className="oc-num">{fmt(c.w.interest)}</td>)}</tr>
              <tr className={mark("total")}><th scope="row">Total paid</th>{cols.map((c, i) => <td key={i} className="oc-num">{fmtD(c.w.paid)}</td>)}</tr>
            </tbody>
          </table>
          <p className="oc-foot">Each month: interest on the balance is added, then the payment is taken off. The last payment is whatever is left.</p>
        </div>
      }
      panel={<>
        <p className="oc-qcard">{LOAN_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric"
          ? <Keypad st={st} act={act} busy={busy} unit="$" label="Type how much more interest the slower plan pays, in dollars and cents" />
          : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Costs less in total" cols={3} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function RecordBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="A credit record"
      scene={
        <div className="oc-sheet oc-clip">
          <div className="oc-noteart"><NotebookArt /></div>
          <p className="oc-clip-head">When you're an adult</p>
          <p className="oc-clip-q">{ex.prompt?.text}</p>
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
