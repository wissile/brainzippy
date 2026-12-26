import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { PLAN_OFFERS } from "../data";
import {
  BIKE_POOL, MIXES, MIX_POOL, ROW_TITLE, type Row, SAVE_POOL, STORM_POOL, bikeValues, mixMiss, mixStats, rowOptionText, rowOrder, rowsOf, saveValues, stormValues,
} from "../generator";
import { planMiss, rowModel } from "../hints";
import { fmt, fmtW, p, signed } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, flags, focusFirstSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * The Ten-Year Plan (the finale, an engine closer): one row per job, each with exactly one right option by its stated
 * rule (savings → reach the goal; bike → meet the deadline at the lowest total cost; mix → meet the goal and stay above
 * the floor; storm → stay above the floor with the premium in budget; offer → keep the plan safe). The row list is the
 * plan board (each row shows its choice); the open row's card has its numbers (a bar chart with its numbers written on
 * it for savings). Choosing moves to the next open row. Check submits every row (`match`). First miss: right rows lock
 * with ✓; a row that misses its rule shows ✗ and its own result, and the hint is about that row. Second miss: the
 * worked plan fills every row; the learner presses Check.
 */
export function PlanBoard(props: BoardProps) {
  return props.st.exercise.answer.kind === "choice" ? <OneRowPlan {...props} /> : <RowsPlan {...props} />;
}

/** Levels 0–1: the plan has one row (savings), a plain pick-one. */
function OneRowPlan({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const miss = st.attempts > 0 && !f.modelOn && typeof st.lastAnswer === "string" ? st.lastAnswer : null;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Savings row"
      extra={{ open: "save" }}
      scene={
        <div className="oc-sheet oc-planwrap" data-drop="row">
          <RowCard ex={ex} row="save" />
        </div>
      }
      panel={<>
        <p className="oc-qcard" data-testid="oc-rule"><b>{`${ROW_TITLE.save}:`}</b> {RULE.save}</p>
        {miss && f.hinted && <p className="oc-rowresult" data-testid="oc-rowresult"><b aria-hidden="true">✗ </b>{rowResult(ex, "save", miss)}</p>}
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Savings plan" dropTarget="row" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function RowsPlan({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const rows = rowsOf(ex);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Row>(rows[0]!);
  const [out, setOut] = useState<Record<string, string[]>>({});
  const parts = st.check?.parts ?? {};
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const locked = (row: Row) => !!model || (st.attempts > 0 && parts[row] === true);
  useEffect(() => { setPick({}); setOut({}); setOpen(rowsOf(ex)[0]!); }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // after a miss: wrong rows lose their pick (ruled out with ✗) and the first of them opens; at the model every row fills
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (model) {
      setPick({ ...model });
      setOpen(rows[0]!);
      if (kb.current) focusFirstSoon(['[data-testid="done"]']);
      return;
    }
    const last = (st.lastAnswer ?? {}) as Record<string, string>;
    const wrong = rows.filter((r) => parts[r] === false);
    setOut((o) => ({ ...o, ...Object.fromEntries(wrong.map((r) => [r, [...(o[r] ?? []), last[r]!].filter(Boolean)])) }));
    setPick((pk) => Object.fromEntries(Object.entries(pk).filter(([r]) => !wrong.includes(r as Row))));
    if (wrong[0]) setOpen(wrong[0]);
    if (kb.current) focusFirstSoon(['.oc-rowopt:not([aria-disabled="true"])']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (row: Row, id: string) => {
    if (!f.canAct || locked(row) || out[row]?.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.4 });
    const next = { ...pick, [row]: id };
    setPick(next);
    const after = rows.find((r) => !next[r]);
    if (after) {
      setOpen(after);
      if (kb.current) focusFirstSoon([`[data-row="${after}"] .oc-rowopt:not([aria-disabled="true"])`]);
    } else if (kb.current) focusFirstSoon(['[data-testid="done"]']);
  };
  // optional drag: drop an option on the open row's card to choose it (tap and keyboard always work)
  const drag = useDrag((id, target) => target === "row" && choose(id.split(".")[0] as Row, id), f.canAct);
  const ready = rows.every((r) => !!pick[r]);
  const miss = st.attempts > 0 && !model ? planMiss(ex, st.lastAnswer) : null;
  const shown = rows.includes(open) ? open : rows[0]!;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`${rows.length} row${rows.length === 1 ? "" : "s"}`}
      extra={{ open: shown }}
      scene={
        <div className="oc-sheet oc-planwrap">
          {rows.length > 1 && (
            <div className="oc-rowtabs" role="group" aria-label="The plan's rows">
              {rows.map((r) => {
                const ok = st.attempts > 0 && parts[r] === true;
                const bad = st.attempts > 0 && parts[r] === false && !pick[r];
                const chosen = pick[r] ? rowOptionText(ex, r, pick[r]!.split(".")[1]!) : "";
                return (
                  <button
                    key={r}
                    type="button"
                    className={`oc-rowtab ${r === shown ? "is-open" : ""} ${ok || (f.solved && pick[r]) ? "is-right" : ""} ${bad ? "is-missed" : ""}`}
                    data-testid="oc-row"
                    data-value={r}
                    aria-pressed={r === shown}
                    aria-label={`${ROW_TITLE[r]} row: ${chosen ? `${chosen} chosen` : "nothing chosen yet"}${ok ? " (checks out)" : bad ? " (choose again)" : ""}. Open this row`}
                    onClick={() => { audio.play("tap", { gain: 0.3 }); setOpen(r); }}
                  >
                    <span className="oc-rowtab-mark" aria-hidden="true">{ok || (f.solved && pick[r]) ? "✓" : bad ? "✗" : pick[r] ? "●" : "○"}</span>
                    <span className="oc-rowtab-text oc-long" aria-hidden="true">{ROW_TITLE[r]}</span>
                    <span className="oc-rowtab-text oc-short" aria-hidden="true">{ROW_SHORT[r]}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="oc-dropzone" data-drop="row" data-testid="oc-dropzone"><RowCard ex={ex} row={shown} /></div>
        </div>
      }
      panel={<>
        <p className="oc-qcard" data-testid="oc-rule"><span className="oc-txt-l"><b>{`${ROW_TITLE[shown]}:`}</b> {RULE[shown]}</span><span className="oc-txt-s"><b>{`${ROW_TITLE[shown]}:`}</b> {RULE_SHORT[shown]}</span></p>
        {miss && miss.row === shown && <p className="oc-rowresult" data-testid="oc-rowresult"><b aria-hidden="true">✗ </b>{rowResult(ex, miss.row, (st.lastAnswer as Record<string, string>)[miss.row]!)}</p>}
        <Method ex={ex} st={st} />
        <div className="oc-options" role="group" aria-label={`${ROW_TITLE[shown]} row`} data-row={shown} data-oc-idle="true">
          {rowOrder(ex, shown).map((o) => {
            const id = `${shown}.${o}`;
            const isOut = !!out[shown]?.includes(id);
            const on = pick[shown] === id;
            const dis = !f.canAct || locked(shown) || isOut;
            const isModel = !!model && model[shown] === id;
            return (
              <button
                key={id}
                type="button"
                className={`oc-opt oc-rowopt ${on ? "is-on" : ""} ${isOut ? "is-out" : ""} ${isModel ? "is-model" : ""} ${(locked(shown) || f.solved) && on ? "is-right" : ""}`}
                data-testid="oc-rowopt"
                data-value={id}
                aria-pressed={on}
                aria-label={`${ROW_TITLE[shown]}: ${rowOptionText(ex, shown, o)}${isOut ? " (checked: not this one)" : on ? " (chosen)" : ""}`}
                aria-disabled={dis} tabIndex={dis ? -1 : undefined}
                {...(!dis ? drag.handlers(id) : {})}
                style={drag.style(id)}
                onClick={() => !drag.wasDrag() && choose(shown, id)}
              >
                <span className="oc-opt-mark" aria-hidden="true">{isOut ? "✗" : on ? "●" : "○"}</span>
                <span className="oc-opt-text">{rowOptionText(ex, shown, o)}</span>
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={ready} onPress={() => submit({ ...pick })} label={`Check the plan: ${rows.filter((r) => pick[r]).length} of ${rows.length} rows chosen`} text="Check the plan" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** Short tab labels for small boards (the button's aria-label always has the full row name). */
const ROW_SHORT: Record<Row, string> = { save: "Save", bike: "Bike", mix: "Mix", storm: "Storm", offer: "Offer" };
const RULE: Record<Row, string> = {
  save: "reach the goal by year 10.",
  bike: "meet the deadline at the lowest total cost.",
  mix: "reach the goal in the middle story, and never lose more than the limit in one season, in any story.",
  storm: "after the storm year's premium and the repair, stay at or above the floor, with the premium inside the budget.",
  offer: "keep the plan safe.",
};
/** The same rules, shorter, for small boards (the same conditions; only the wording is tighter). */
const RULE_SHORT: Record<Row, string> = {
  ...RULE,
  mix: "reach the goal (middle story); never lose more than the limit in a season, in any story.",
  storm: "after the premium and the repair, stay at or above the floor; premium within budget.",
};
/** What the chosen (wrong) option does, in the row's own terms (the "result on the chart"). */
function rowResult(ex: BoardProps["st"]["exercise"], row: Row, id: string): string {
  const o = id.split(".")[1] ?? "";
  const P = (k: string) => p(ex, k);
  switch (row) {
    case "save": { const x = SAVE_POOL[P("sv")]!, v = saveValues(x); return `${o === "late" ? "Starting in year 5" : "The jar"} ends at ${fmt(o === "late" ? v.late : v.jar)}: short of the ${fmtW(x.G)} goal.`; }
    case "bike": {
      const x = BIKE_POOL[P("bk")]!, v = bikeValues(x);
      if (o === "save") return `Saving reaches the price in month ${v.saveMonth}, after the month-${x.d} deadline.`;
      return v.saveMonth <= x.d ? `Saving first meets the deadline and costs only ${fmtW(x.X)}.` : `This way costs ${fmt(o === "borrow" ? v.borrowTotal : v.laterTotal)}; the other way costs less.`;
    }
    case "mix": {
      const x = MIX_POOL[P("mx")]!, i = x.mixes[Number(o)]!, st = mixStats(x, i), mm = mixMiss(x, i);
      if (mm?.rule === "limit") { const j = ["sunny", "middle", "frost"].indexOf(mm.story); return `In the ${mm.story} story it loses ${-st.worst[j]!} baskets in one season: more than the ${x.limit}-basket limit.`; }
      return `Its middle-story total is ${st.total}: short of the ${x.goal}-basket goal.`;
    }
    case "storm": { const x = STORM_POOL[P("sr")]!, v = stormValues(x); return o === "deluxe" ? `${fmtW(x.p2)} a year is more than the ${fmtW(x.b)} budget.` : `The repair leaves ${fmtW(v.no)}: below the ${fmtW(x.L)} floor.`; }
    case "offer": return "The offer is flagged: replying or paying puts the plan at risk.";
  }
}

/** A year-10 bar's height. The goal line's top edge sits exactly at the goal; a bar that reaches the goal is never drawn
 *  under that edge, and one that falls short always stops a clear 5 px below the line (never hidden inside it), so a
 *  near miss never looks like a reach and a narrow reach never looks like a miss. */
function barHeight(val: number, goal: number, max: number): string {
  const v = (val / max) * 100, g = (goal / max) * 100;
  return val >= goal ? `max(${v}%, ${g}%)` : `min(${v}%, calc(${g}% - 5px))`;
}

function RowCard({ ex, row }: { ex: BoardProps["st"]["exercise"]; row: Row }) {
  const P = (k: string) => p(ex, k);
  switch (row) {
    case "save": {
      const x = SAVE_POOL[P("sv")]!, v = saveValues(x);
      const max = Math.max(v.now, x.G) * 1.08;
      const bars: [string, number][] = [["Start now", v.now], ["Start in year 5", v.late], ["Jar (0%)", v.jar]];
      return (
        <div className="oc-rowcard" data-testid="oc-rowcard">
          <p className="oc-rowcard-head">{`Fund ${fmtW(x.F)} · goal ${fmtW(x.G)} by year 10 · ${x.r}% a year, rounded to the cent each year`}</p>
          <div className="oc-barchart" aria-hidden="true">
            {/* the goal line and the bars are measured in the same box (.oc-barplot, no padding), so a bar that reaches
                the goal touches the line; each value is written under its bar, so no label crosses the line */}
            <div className="oc-barplot" data-testid="oc-barplot">
              <span className="oc-goal" style={{ bottom: `calc(${(x.G / max) * 100}% - 3px)` }}><span>{`Goal ${fmtW(x.G)}`}</span></span>
              {bars.map(([k, val]) => <span key={k} className="oc-barcol"><span className="oc-barfill" style={{ height: barHeight(val, x.G, max) }} /><span className="oc-barlab">{k}<b className="oc-barval">{fmt(val)}</b></span></span>)}
            </div>
          </div>
          <table className="sr-only"><caption>Year-10 balances</caption><tbody>{bars.map(([k, val]) => <tr key={k}><th scope="row">{k}</th><td>{fmt(val)}</td></tr>)}<tr><th scope="row">Goal</th><td>{fmtW(x.G)}</td></tr></tbody></table>
        </div>
      );
    }
    case "bike": {
      const x = BIKE_POOL[P("bk")]!, v = bikeValues(x);
      return (
        <div className="oc-rowcard" data-testid="oc-rowcard">
          <table className="oc-table oc-statement">
            <caption>{`Bike ${fmtW(x.X)} · needed by month ${x.d}`}</caption>
            <tbody>
              <tr><th scope="row">Save first</th><td>{`${fmtW(x.S)} a month → has ${fmtW(x.X)} in month ${v.saveMonth}; no interest`}</td></tr>
              <tr><th scope="row">Borrow now</th><td>{`${x.apr}% APR, ${fmtW(x.M)} a month → ${fmt(v.borrowTotal)} in all`}</td></tr>
              <tr><th scope="row">Pay later</th><td>{`${fmtW(x.X)} + ${fmtW(x.fee)} fee → ${fmt(v.laterTotal)}`}</td></tr>
            </tbody>
          </table>
        </div>
      );
    }
    case "mix": {
      const x = MIX_POOL[P("mx")]!;
      return (
        <div className="oc-rowcard" data-testid="oc-rowcard">
          <table className="oc-table oc-mixtable oc-wideonly">
            <caption>{`Goal: total ≥ ${x.goal} (middle story) · limit: lose no more than ${x.limit} in a season`}</caption>
            <thead><tr><th scope="col">Mix</th><th scope="col">Total (middle)</th><th scope="col">Worst season: sunny</th><th scope="col">middle</th><th scope="col">frost</th></tr></thead>
            <tbody>
              {x.mixes.map((i) => { const s = mixStats(x, i); return <tr key={i}><th scope="row">{MIXES[i]!.name}</th><td className="oc-num">{s.total}</td>{s.worst.map((l, j) => <td key={j} className="oc-num">{signed(l)}</td>)}</tr>; })}
            </tbody>
          </table>
          {/* small boards: one short card per mix (the same numbers), so all three mixes always show */}
          <div className="oc-compact" data-testid="oc-mixcards">
            <p className="oc-rowcard-head">{`Goal: total ≥ ${x.goal} (middle story) · limit: lose ≤ ${x.limit} in a season · worst season in the sunny / middle / frost story (${x.sunny}, ${x.middle}, ${x.frost} ❄; pre-written)`}</p>
            <ul className="oc-mixcards">
              {x.mixes.map((i) => { const s = mixStats(x, i); return <li key={i}><b>{MIXES[i]!.name}</b> <span>{`total ${s.total} · worst: ${s.worst.map(signed).join(" / ")}`}</span></li>; })}
            </ul>
          </div>
          <p className="oc-foot oc-wideonly">{`Baskets per season for three plots; worst seasons are sunny / middle / frost. Stories ${x.sunny} (sunny), ${x.middle} (middle) and ${x.frost} (frost ❄), pre-written.`}</p>
        </div>
      );
    }
    case "storm": {
      const x = STORM_POOL[P("sr")]!;
      return (
        <div className="oc-rowcard" data-testid="oc-rowcard">
          <table className="oc-table oc-statement oc-wideonly">
            <caption>{`Storm story · repair ${fmtW(x.R)} · fund ${fmtW(x.F)} · floor ${fmtW(x.L)}`}</caption>
            <tbody>
              <tr><th scope="row">Premium budget</th><td>{`${fmtW(x.b)} for the storm year`}</td></tr>
              <tr><th scope="row">Join</th><td>{`${fmtW(x.p)} for the year, deductible ${fmtW(x.D)}`}</td></tr>
              <tr><th scope="row">Deluxe club</th><td>{`${fmtW(x.p2)} for the year, deductible ${fmtW(x.D2)}`}</td></tr>
              <tr><th scope="row">Don't join</th><td>Budge pays the whole repair</td></tr>
            </tbody>
          </table>
          <div className="oc-compact oc-stormcard" data-testid="oc-stormcard">
            <p className="oc-rowcard-head">{`Repair ${fmtW(x.R)} · fund ${fmtW(x.F)} · floor ${fmtW(x.L)} · budget ${fmtW(x.b)}`}</p>
            <ul className="oc-mixcards">
              <li><b>Join:</b> {`${fmtW(x.p)} for the year, deductible ${fmtW(x.D)}`}</li>
              <li><b>Deluxe:</b> {`${fmtW(x.p2)} for the year, deductible ${fmtW(x.D2)}`}</li>
              <li><b>Don't join:</b> Budge pays the whole repair</li>
            </ul>
          </div>
        </div>
      );
    }
    case "offer":
      return (
        <div className="oc-rowcard oc-message" data-testid="oc-rowcard">
          <p className="oc-message-head">A message · made up for practice</p>
          <p className="oc-phrase is-static">{PLAN_OFFERS[P("of")]!}</p>
        </div>
      );
  }
}
export { rowModel };
