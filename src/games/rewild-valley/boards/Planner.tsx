import { useEffect, useState } from "react";
import type { BoardProps } from "../../../game/boards";
import { ValleyMap } from "../art";
import { checklist } from "../hints";
import { RULE_TEXT, planCost, planSpec } from "../logic";
import { CheckButton, Method, ModelSteps, Stage, Ticks, flags, focusFirstSoon, useKeyboardFlag, useSubmit, useValley } from "./shared";

/**
 * Valley Planner (nature.conserve.solutions), the round's finale (an engine closer): tick this season's work on the
 * survey map within a fictional budget; the biodiversity check tests every rule (water where it collects, native plants
 * only, a path that keeps habitats whole, a corridor, shelter, a free stream) and the budget. Exactly one plan passes
 * (brute-force checked). Chosen features are drawn on the map as they are ticked; after a miss the checklist shows which
 * rules the last plan broke; the model ticks the passing plan and every rule shows a tick.
 */
export function PlannerBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const spec = planSpec(ex);
  const v = useValley(progress);
  const [ticked, setTicked] = useState<string[]>([]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    if (kb.current) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const cost = planCost(spec, shown);
  const over = cost > spec.budget;
  const last = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : null;
  const rules = model ? checklist(ex, model) : st.hintStage >= 1 && last ? checklist(ex, last) : null;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Biodiversity check"
      extra={{ cost, budget: spec.budget }}
      scene={
        <div className="rv-planmap" data-testid="rv-diagram">
          <svg className="rv-diagram is-map" viewBox="0 0 400 236" role="img" aria-label={`Survey map of the valley with the planned work drawn on it: ${shown.length ? shown.map((o) => a.kind === "set" ? a.options.find((x) => x.id === o)?.text : o).join("; ") : "nothing ticked yet"}.`}>
            <ValleyMap stage={v.stage} returned={v.returned} plan={shown} idPrefix="plan" />
          </svg>
          {rules && (
            // compact (QA 9): the rules that failed, then one line for the rest, so the drawn plan stays visible
            <ul className="rv-checklist" data-testid="rv-checklist" aria-label={model ? "Biodiversity check for the worked plan" : "Biodiversity check for your last plan"}>
              {rules.filter((r) => !r.ok).map((r) => (
                <li key={r.rule} className="is-bad"><span aria-hidden="true">✗</span> {RULE_TEXT[r.rule]}<span className="sr-only">: fails</span></li>
              ))}
              {rules.some((r) => r.ok) && (
                <li className="is-ok"><span aria-hidden="true">✓</span> {rules.every((r) => r.ok) ? `All ${rules.length} rules pass` : rules.filter((r) => r.ok).length === 1 ? "1 other rule passes" : `${rules.filter((r) => r.ok).length} other rules pass`}<span className="sr-only">: {rules.filter((r) => r.ok).map((r) => RULE_TEXT[r.rule]).join("; ")}</span></li>
              )}
            </ul>
          )}
        </div>
      }
      panel={<>
        <p className={`rv-budget ${over ? "is-over" : ""}`} data-testid="rv-budget" aria-live="polite">
          <span>Budget <b>{spec.budget}</b> credits (fictional)</span>
          <span>Ticked: <b>{cost}</b>{over ? " · over budget" : ""}</span>
        </p>
        <Method ex={ex} st={st} />
        <div className="rv-tickwrap is-plan">
          {a.kind === "set" && <Ticks st={st} options={a.options} ticked={ticked} setTicked={setTicked} label="Valley work: tick your plan" outLabel="breaks a rule or the budget" extra={(o) => `${spec.costs[o.id]} cr`} />}
          <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `Run the biodiversity check on ${shown.length} items` : "Run the check: tick at least one item first"} text="Run check" onPress={() => submit(shown)} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
