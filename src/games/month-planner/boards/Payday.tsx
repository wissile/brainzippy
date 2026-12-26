import type { BoardProps } from "../../../game/boards";
import { DEDUCTIONS_MODEL } from "../generator";
import { fmt, modeOf } from "../logic";
import { Method, ModelSteps, MoneyKeypad, Note, Stage, flags } from "./shared";

/**
 * Payday (money.earn.wages). Real HTML tables carry the givens.
 *   hours     the time card with every hour drawn as a row carrying its dollar chip (level 0 and the tutorial)
 *   gross     the time card; the hours are drawn as rows, and after a first miss each row gets its dollar chip.
 *   takehome  the pay slip: pay before deductions, then taxes and other deductions as one amount (simplified model).
 *             After a first miss the slip shows that the pay splits into take-home pay and deductions.
 */
export function PaydayBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const P = (k: string) => ex.params?.[k] ?? 0;
  if (modeOf(ex) !== "takehome") {
    const h = P("h"), r = P("r");
    // "hours" draws each hour's pay as a chip from the start; "gross" shows them after a first miss
    const chips = modeOf(ex) === "hours" || f.hinted || f.reveal;
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub="Hours × pay for one hour"
        scene={
          <div className="mp-sheet mp-sheet-pay">
            <table className="mp-table mp-card-table" data-testid="mp-timecard">
              <caption>Time card · Seaside Hut <small>(game numbers)</small></caption>
              <tbody>
                <tr><th scope="row">Hours worked</th><td className="mp-num">{h}</td></tr>
                <tr><th scope="row">Pay for one hour</th><td className="mp-num">{fmt(r)}</td></tr>
                <tr className="mp-totalrow"><th scope="row">Pay</th><td className="mp-num">{f.reveal ? fmt(h * r) : "?"}</td></tr>
              </tbody>
            </table>
            <div className={`mp-hours n-${h} ${chips ? "has-chips" : ""}`} data-testid="mp-hours" data-chips={chips ? "on" : "off"} aria-hidden="true">
              {Array.from({ length: h }, (_, i) => (
                <span key={i} className="mp-hour">
                  <span className="mp-hour-n">{`Hour ${i + 1}`}</span>
                  {chips && <span className="mp-chip">{fmt(r)}</span>}
                </span>
              ))}
            </div>
          </div>
        }
        panel={<>
          <Method ex={ex} st={st} say={say} />
          <MoneyKeypad st={st} act={act} busy={busy} label="Type Budge's pay in dollars" />
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const g = P("g"), d = P("d");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Take-home pay"
      scene={
        <div className="mp-sheet mp-sheet-pay">
          <table className="mp-table mp-card-table mp-slip" data-testid="mp-slip">
            <caption>Pay slip <small>(simplified, game numbers)</small></caption>
            <tbody>
              <tr><th scope="row">Pay before deductions</th><td className="mp-num">{fmt(g)}</td></tr>
              <tr><th scope="row">Taxes and other deductions</th><td className="mp-num">{`− ${fmt(d)}`}</td></tr>
              <tr className="mp-totalrow"><th scope="row">Take-home pay</th><td className="mp-num">{f.reveal ? fmt(g - d) : "?"}</td></tr>
            </tbody>
          </table>
          {f.hinted && !f.reveal && (
            <div className="mp-split" data-testid="mp-split">
              <span className="mp-split-whole">{`${fmt(g)} =`}</span>
              <span className="mp-split-part is-take">take-home ?</span>
              <span className="mp-split-plus" aria-hidden="true">+</span>
              <span className="mp-split-part is-out">{`deductions ${fmt(d)}`}</span>
            </div>
          )}
          <Note testid="mp-simplified">{DEDUCTIONS_MODEL}</Note>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} say={say} />
        <MoneyKeypad st={st} act={act} busy={busy} label="Type the take-home pay in dollars" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
