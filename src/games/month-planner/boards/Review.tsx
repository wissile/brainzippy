import type { BoardProps } from "../../../game/boards";
import { WEEKLY, calendarFor } from "../hints";
import { MONTH_MODEL, monthOf } from "../generator";
import { fmt, modeOf } from "../logic";
import { Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Month-End Review (the finale, an engine closer). The calendar strip is a list ("Week 3: spends $100.00, $60.00
 * left"), every state in words and ✓/✗, never colour alone. It is walked by the calendar solver (`walkMonth`).
 *   enough    (levels 0–1) pay against 4 equal weeks of planned spending; the walk shows once solved or modelled.
 *   fix       (2–5) the plan runs out; which change makes it last? After a miss the calendar walks the chosen change.
 *   leftover  (3–4) every week covered, money left over: what happens to it?
 *   surprise  (6–8) a window repair in one week; which way of paying keeps the plan working?
 *   where     (9) every week covered; where should the leftover go?
 * An option can be tapped, chosen by keyboard, or dragged onto the calendar.
 */
export function ReviewBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const P = (k: string) => ex.params?.[k] ?? 0;
  const a = ex.answer;
  const right = a.kind === "choice" ? a.correct : "";
  const picked = typeof st.lastAnswer === "string" ? st.lastAnswer : null;
  const changing = mode === "fix" || mode === "surprise";
  const which = changing ? (f.reveal ? right : f.hinted && picked && picked !== right ? picked : null) : null;
  const cal = calendarFor(ex, which);
  const x = monthOf(ex);
  const rp = P("rp"), rw = P("rw");
  const showWalk = (mode !== "enough" || f.reveal) && !cal.rule;
  const changed = mode === "fix" && (which === "works" || (which === "small" && P("once") === 0) || (which === "other" && P("l2") === 1));
  /** The weekly table follows the calendar: a weekly cut lowers its envelope; level 2's "spend more" raises the other want. */
  const weeklyCell = (v: number, i: number) => {
    if (mode !== "fix" || which === null) return v;
    if (which === "works" && i === P("tg")) return v - P("wk");
    if (which === "small" && i === P("tg")) return v - P("sm");
    if (which === "other" && P("l2") === 1 && i === (P("tg") === 2 ? 3 : 2)) return v + P("mo");
    return v;
  };
  const repairOnCalendar = mode === "surprise" && which !== "fund";
  const extraOf = (w: number) => (repairOnCalendar && w === rw ? (which === "small" ? rp - P("cut") : rp) : 0);
  const caption = mode === "enough" ? "Calendar: four weeks to payday" : which === null || cal.rule ? "Calendar: the plan now" : which === right ? "Calendar: with the worked change" : "Calendar: with that change";
  const money = mode === "enough" ? P("pay") : cal.weeks[0]!.start;
  const sub = { enough: "Enough until payday?", fix: "Fix the plan", leftover: "Month's end", surprise: "A surprise cost", where: "Month's end" }[mode as "enough"] ?? "";
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={sub}
      extra={{ runs: cal.runsOut, which: which ?? "now", rule: cal.rule ? "broken" : "kept" }}
      scene={
        <div className="mp-sheet mp-sheet-review" data-drop="calendar">
          <p className="mp-paybar" data-testid="mp-money">
            {mode === "enough" ? <><span>Pay:</span> <b>{fmt(P("pay"))}</b></> : <><span>Pay</span> <b>{fmt(x.pay)}</b>{x.save > 0 && <> <span>· Save</span> <b>{fmt(x.save)}</b> <span>first</span></>}{x.em > 0 && <> <span>· Emergency</span> <b>{fmt(x.em)}</b></>}{(x.save > 0 || x.em > 0) && <> <span>· for the weeks:</span> <b>{fmt(money)}</b></>}</>}
            {" "}<small><span className="mp-long">(game numbers)</span><span className="mp-short" aria-hidden="true">(game numbers; simplified: 4 equal weeks)</span></small>
          </p>
          {mode !== "enough" && (
            <table className="mp-table mp-weekly" data-testid="mp-weekly">
              <caption><span className="mp-long">{`Spending each week${changed ? " (with the change)" : ""}`}</span><span className="mp-short" aria-hidden="true">{`Each week${changed ? " (changed)" : ""}`}</span></caption>
              <thead><tr>{WEEKLY.map((n) => <th key={n} scope="col">{n}</th>)}</tr></thead>
              <tbody><tr>{x.weekly.map((v, i) => <td key={i} className="mp-num">{fmt(weeklyCell(v, i))}</td>)}</tr></tbody>
            </table>
          )}
          {mode === "fix" && which === "small" && P("once") > 0 && <p className="mp-repair" data-testid="mp-once">{`Week 4 only: ${fmt(P("once"))} less`}</p>}
          {cal.rule && <p className="mp-rulebanner" data-testid="mp-rulebanner">✗ That change breaks Budge's rule: savings stay saved.</p>}
          <ol className="mp-cal" data-testid="mp-calendar" aria-label={caption}>
            {cal.weeks.map((w) => {
              const extra = extraOf(w.week);
              const state = !showWalk ? "plan" : w.covered ? "ok" : cal.runsOut === w.week ? "out" : "after";
              return (
                <li key={w.week} className={`mp-week is-${state}`} data-week={w.week} data-state={state}>
                  <span className="mp-week-n">{`Week ${w.week}`}</span>
                  {!showWalk ? <span className="mp-week-l"><span className="mp-week-word">Spends </span>{fmt(mode === "enough" ? P("wk") : w.cost)}{extra > 0 && <><span className="mp-long"> (with the repair)</span><span className="mp-short" aria-hidden="true"> + repair</span></>}</span> : (
                    <>
                      <span className="mp-week-l"><span className="mp-week-word">{state === "ok" ? "Spends" : "Needs"} </span>{fmt(w.cost)}{extra > 0 && <><span className="mp-long"> (with the repair)</span><span className="mp-short" aria-hidden="true"> + repair</span></>}</span>
                      <span className="mp-week-r">{state === "ok" ? `✓ ${w.left === 0 ? "nothing" : fmt(w.left)} left` : state === "out" ? `✗ only ${fmt(w.start)}` : "✗ nothing left"}</span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
          {cal.runsOut === 0 && showWalk && mode !== "enough" && <p className="mp-endnote" data-testid="mp-end">{`Payday again: ${fmt(cal.end)} left over.`}</p>}
          <p className="mp-note mp-monthnote" data-testid="mp-monthmodel"><span className="mp-long">{MONTH_MODEL}</span><span className="mp-short" aria-hidden="true">Simplified: 4 weeks, the same spending each week.</span></p>
          {(mode === "fix" && P("l2") === 0) || mode === "surprise" ? <p className="mp-rules" data-testid="mp-rules"><span className="mp-long">Budge's rules: plan no more than the pay · savings first · savings stay saved{mode === "surprise" ? " · surprises come from the Emergency envelope" : ""}.</span><span className="mp-short" aria-hidden="true">Rules: savings first, and they stay saved{mode === "surprise" ? " · surprises: Emergency" : ""}.</span></p> : null}
          {mode === "surprise" && <p className="mp-repair" data-testid="mp-repair">{`Week ${rw}: window repair ${fmt(rp)}`}</p>}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} say={say} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Choose" dropTarget="calendar" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
