import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { useMediaQuery } from "../../../game/useMediaQuery";
import { DoorArt } from "../art";
import { opOf } from "../hints";
import { CASES, type Case, caseText, caseVals, evalOp, exprText, modeOf, p } from "../logic";
import { CheckButton, Method, ModelSteps, Options, SHORT_LANDSCAPE, Stage, flags, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Logic Doors (cs.game.nested): compound conditions on two game variables.
 *   cases  set each of the four input cases to Open or Shut (match), then Check
 *   cond   a truth table → choose the condition that matches it (choice)
 */
export function DoorsBoard(props: BoardProps) {
  const ex = props.st.exercise;
  return modeOf(ex) === "cases" ? <CasesBoard {...props} /> : <CondBoard {...props} />;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function CasesBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const [set, setSet] = useState<Record<string, string>>({});
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : set;
  const op = opOf(ex), inp = p(ex, "inp");
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    // every row goes back to unset and no row is marked: each row has only two settings, so marking the wrong ones
    // would hand over the answer; the child redoes the table with the diagnosed hint (and/or/not) instead
    setSet({});
    // keyboard users, or anyone whose focus sits on Check (disabled until every row is set again)
    if (kb.current || (document.activeElement as HTMLElement | null)?.dataset.testid === "done") focusFirstSoon(model ? ['[data-testid="done"]'] : ['[data-testid="aw-case"]:not([aria-disabled="true"])', '[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (id: string, t: string) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setSet((s) => ({ ...s, [id]: t }));
  };
  const full = items.every((it) => shown[it.id]);
  // short landscape: the four rows and Check fill the panel, so the worked steps go beside the door rule instead
  const short = useMediaQuery(SHORT_LANDSCAPE);
  const steps = <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />;
  const openNow = (shown["c-tt"] ?? "") === "open";
  return (
    <Stage
      ex={ex}
      sub="Door cases"
      scene={
        <div className="aw-doorscene" data-testid="aw-diagram">
          <DoorArt open={f.solved && openNow} />
          <figure className="aw-rule" role="img" aria-label={`Door rule: open if ${exprText(op, inp).replace(/_/g, " ")}.`}>
            <figcaption>Door rule</figcaption>
            <code><span className="aw-kw">if</span> {exprText(op, inp)}<span className="aw-kw">:</span></code>
            <code className="aw-rule-then">    open the door</code>
          </figure>
          {short && steps}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="aw-cases" role="group" aria-label="Door cases" data-aw-idle="true">
          {items.map((it) => {
            const v = shown[it.id];
            return (
              <div key={it.id} className={`aw-case ${model && f.canAct ? "is-model" : ""}`}>
                <span className="aw-case-text">{it.text}</span>
                <span className="aw-case-btns">
                  {(["open", "shut"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`aw-toggle is-${t} ${v === t ? "is-on" : ""}`}
                      data-testid="aw-case"
                      data-value={`${it.id}:${t}`}
                      aria-pressed={v === t}
                      aria-label={`${it.text}: ${t}${v === t && model && f.canAct ? " (worked example)" : ""}`}
                      aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
                      onClick={() => choose(it.id, t)}
                    >
                      {cap(t)}
                    </button>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the door cases" : "Check: set every case first"} text="Check" onPress={() => submit(shown)} />
        {!short && steps}
      </>}
    />
  );
}

function CondBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const op = opOf(ex), inp = p(ex, "inp");
  const v = (c: Case) => caseVals(c);
  return (
    <Stage
      ex={ex}
      sub="Truth table"
      scene={
        <div className="aw-table" data-testid="aw-diagram">
          <table>
            <caption>When does the door open?</caption>
            <thead><tr><th scope="col">Case</th><th scope="col">Door</th></tr></thead>
            <tbody>
              {CASES.map((c) => (
                <tr key={c} className={evalOp(op, ...v(c)) ? "is-open" : ""}>
                  <th scope="row">{cap(caseText(c, inp))}</th>
                  <td>{evalOp(op, ...v(c)) ? "open" : "shut"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Condition" mono />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
