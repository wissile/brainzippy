import type { BoardProps } from "../../../game/boards";
import { CreditUnionHouse, InterestPlant, JarArt, SeedBankHouse } from "../art";
import { BANK_ITEMS, INTEREST_MODEL, TEN_PERCENT } from "../generator";
import { fmt, modeOf, simpleInterest } from "../logic";
import { Method, ModelSteps, MoneyKeypad, Note, Options, Stage, flags } from "./shared";

/**
 * Seed Bank (Hoot). Simplified model: simple interest, paid once a year; rates are game rates.
 *   interest / total  the seed bank card and a year-by-year interest table (a real table). After a first miss year 1's
 *                     row fills in; the model fills every year (and the total). One new leaf per year of interest.
 *   payer / bank      concept items beside the seed bank (an insured bank in the game; no real institution is named).
 */
export function SeedBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const P = (k: string) => ex.params?.[k] ?? 0;
  if (mode === "payer" || mode === "bank") {
    const item = mode === "bank" ? BANK_ITEMS[P("q")] : undefined;
    const scene = item?.scene ?? "bank";
    const bank = <svg className="mp-bank-art" viewBox="-120 -200 240 213" aria-hidden="true"><SeedBankHouse /></svg>;
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub={mode === "payer" ? "Who pays interest?" : "Deposit insurance"}
        scene={
          <div className={`mp-sheet mp-sheet-bank scene-${scene}`} data-scene={scene}>
            <div className="mp-bank-row">
              {scene === "cu" ? <svg className="mp-bank-art" viewBox="-120 -200 240 213" aria-hidden="true"><CreditUnionHouse /></svg> : scene === "jar" ? <JarArt empty /> : scene === "jarbank" ? <><JarArt />{bank}</> : bank}
            </div>
            {scene === "accounts" && (
              <table className="mp-table mp-card-table" data-testid="mp-accounts">
                <caption>Budge's accounts at one insured bank</caption>
                <tbody><tr><th scope="row">Savings</th><td className="mp-num">$300.00</td></tr><tr><th scope="row">Checking</th><td className="mp-num">$100.00</td></tr></tbody>
              </table>
            )}
            <Note testid="mp-banknote">{scene === "cu" ? "A federally insured credit union (in the game)." : scene === "jar" ? "A jar of cash at home." : scene === "jarbank" ? "A jar at home, and Hoot's seed bank: an insured bank in the game." : "Hoot's seed bank is an insured bank in the game."}</Note>
          </div>
        }
        panel={<>
          <Method ex={ex} st={st} say={say} />
          {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Choose" />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const Pp = P("P"), r = P("r"), t = P("t");
  const y = simpleInterest(Pp, r, 1);
  const rows = f.reveal ? t : f.hinted ? 1 : 0;
  const oneYear = t === 1;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "interest" ? "Simple interest" : "Total after interest"}
      scene={
        <div className="mp-sheet mp-sheet-seed">
          <InterestPlant years={t} shown={rows} />
          <div className="mp-seedcards">
            <table className="mp-table mp-card-table" data-testid="mp-seedcard">
              <caption>Seed bank card</caption>
              <tbody>
                <tr><th scope="row"><span className="mp-long">Money saved</span><span className="mp-short" aria-hidden="true">Saved</span></th><td className="mp-num">{fmt(Pp)}</td></tr>
                <tr><th scope="row">Rate</th><td className="mp-num">{`${r}% a year`}</td></tr>
                <tr><th scope="row">Years</th><td className="mp-num">{t}</td></tr>
              </tbody>
            </table>
            <table className="mp-table mp-years" data-testid="mp-years">
              <caption>Interest each year</caption>
              <thead><tr><th scope="col">Year</th><th scope="col">Interest</th></tr></thead>
              <tbody>
                {Array.from({ length: t }, (_, i) => (
                  <tr key={i} data-shown={i < rows ? "on" : "off"}>
                    <th scope="row">{`Year ${i + 1}`}</th>
                    {/* with one year, year 1's interest is the answer: the first miss shows the working (on its own line below), the model the value */}
                    <td className="mp-num">{i < rows && !(oneYear && !f.reveal) ? fmt(y) : "?"}</td>
                  </tr>
                ))}
                {mode === "total" && <tr className="mp-totalrow"><th scope="row">Total</th><td className="mp-num">{f.reveal ? fmt(Pp + y * t) : "?"}</td></tr>}
              </tbody>
            </table>
          </div>
          {oneYear && f.hinted && !f.reveal && <p className="mp-working" data-testid="mp-working">{`Year 1: ${fmt(Pp)} × ${r} ÷ 100 = ?`}</p>}
          <Note testid="mp-simplified">{INTEREST_MODEL} {r === 10 ? TEN_PERCENT : "Game rate; real rates vary."}</Note>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} say={say} />
        <MoneyKeypad st={st} act={act} busy={busy} label={mode === "interest" ? "Type the interest in dollars" : "Type the total in dollars"} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
