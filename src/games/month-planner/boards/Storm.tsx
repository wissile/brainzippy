import type { BoardProps } from "../../../game/boards";
import { StormWindow, ThingIcon } from "../art";
import { ENVELOPE_JOB, fmt, modeOf, thingName } from "../logic";
import { Bars, Method, ModelSteps, MoneyKeypad, Options, Stage, flags } from "./shared";

/**
 * Storm Surprise (money.budget.plan; Brix fixes the window). The storm cracks one pane of the hut's window: never a
 * person or a home harmed.
 *   fund   which envelope pays? Emergency, Food or Save, each with its job (a real table). An option can be tapped,
 *          chosen by keyboard, or dragged onto the repair bill.
 *   short  the fund is less than the repair: how much more? After a first miss the repair and fund bars show the gap.
 */
export function StormBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const P = (k: string) => ex.params?.[k] ?? 0;
  const rp = P("rp"), em = P("em");
  const bill = (
    <div className="mp-bill" data-drop="bill" data-testid="mp-bill">
      <StormWindow fixed={f.solved} />
      <p className="mp-bill-tag">Window repair: <b>{fmt(rp)}</b>{f.solved && <span className="mp-fixed"> ✓ fixed</span>}</p>
    </div>
  );
  if (modeOf(ex) === "fund") {
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub="Which envelope pays?"
        scene={
          <div className="mp-sheet mp-sheet-storm">
            {bill}
            <table className="mp-table mp-jobs" data-testid="mp-jobs">
              <caption>Envelopes and their jobs <small>(game numbers)</small></caption>
              <thead><tr><th scope="col">Envelope</th><th scope="col">Holds</th><th scope="col">Its job</th></tr></thead>
              <tbody>
                <tr><th scope="row">Emergency</th><td className="mp-num">{fmt(em)}</td><td>{ENVELOPE_JOB.Emergency}</td></tr>
                <tr><th scope="row">Food</th><td className="mp-num">{fmt(P("fo"))}</td><td>{ENVELOPE_JOB.Food}</td></tr>
                <tr><th scope="row">Save</th><td className="mp-num">{fmt(P("sv"))}</td><td>{ENVELOPE_JOB.Save}</td></tr>
              </tbody>
            </table>
          </div>
        }
        panel={<>
          <Method ex={ex} st={st} say={say} />
          {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Pay from" dropTarget="bill" />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="How much more?"
      scene={
        <div className="mp-sheet mp-sheet-storm">
          {bill}
          <table className="mp-table mp-card-table" data-testid="mp-gapcard">
            <caption>The repair and the fund <small>(game numbers)</small></caption>
            <tbody>
              <tr><th scope="row">Window repair</th><td className="mp-num">{fmt(rp)}</td></tr>
              <tr><th scope="row">Emergency fund</th><td className="mp-num">{fmt(em)}</td></tr>
              <tr className="mp-totalrow"><th scope="row">More needed</th><td className="mp-num">{f.reveal ? fmt(rp - em) : "?"}</td></tr>
            </tbody>
          </table>
          {f.solved && <p className="mp-endnote" data-testid="mp-covered">{`Budge covers the ${fmt(rp - em)} more from her Fun envelope this month.`}</p>}
          {f.hinted && !f.reveal && (
            <Bars testid="mp-gapbars" max={rp} caption="The gap is the part of the repair the fund doesn't reach." rows={[{ label: "Repair", value: rp, tone: "over" }, { label: "Fund", value: em, tone: "pay", mark: "+ ? more" }]} />
          )}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} say={say} />
        <MoneyKeypad st={st} act={act} busy={busy} label="Type how much more the repair needs, in dollars" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/**
 * Opportunity Cost (money.budget.plan). The Fun envelope holds exactly the price of one thing; two things cost that
 * much; Budge chooses one. Marked with words ("▲ Budge's choice", not a ✓, which means "correct" elsewhere), never colour alone.
 */
export function ChoiceBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const P = (k: string) => ex.params?.[k] ?? 0;
  const price = P("pr");
  const things = [P("a"), P("b")];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="What is given up?"
      scene={
        <div className="mp-sheet mp-sheet-choice">
          <p className="mp-paybar" data-testid="mp-fun">Fun envelope: <b>{fmt(price)}</b> <small>(game prices)</small></p>
          <ul className="mp-things" data-testid="mp-things">
            {things.map((t, i) => (
              <li key={t} className={`mp-thingcard ${i === 0 ? "is-chosen" : ""}`}>
                <ThingIcon thing={t} />
                <span className="mp-thing-name">{`The ${thingName(t)}`}</span>
                <span className="mp-tag">{fmt(price)}</span>
                {i === 0 && <span className="mp-chosen">▲ Budge's choice</span>}
              </li>
            ))}
          </ul>
        </div>
      }
      panel={<>
        <p className="mp-qcard">The opportunity cost is the next-best thing given up.</p>
        <Method ex={ex} st={st} say={say} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Opportunity cost" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
