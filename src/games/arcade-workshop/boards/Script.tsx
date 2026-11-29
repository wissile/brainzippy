import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { EventIcon } from "../art";
import { scriptOf, testsShown } from "../hints";
import { BUGS, BUG_SCRIPT, TEST_TEXT, type Script, type ScriptId, evsOf, modeOf, p, passes, runTrace, scriptRows, scriptSpeech } from "../logic";
import { Direction, Keypad, Method, ModelSteps, Options, Stage, Ticks, flags } from "./shared";

/**
 * Rule Wiring (cs.game.events) and Playtest Night (the finale): Comet Catch's event scripts as block rows.
 *   trace     keypad: the score after a playtest's events (star / rock blocks; later "set score to 0")
 *   rules     tick every playtest the scripts pass (set); each test checks one script
 *   playtest  each script shows its test result; one fails; choose the smallest fix (choice, closer)
 */
export function ScriptBoard(props: BoardProps) {
  const { st, act, alongIndex, busy } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  const a = ex.answer;
  if (mode === "trace") {
    return (
      <Stage
        ex={ex}
        sub={p(ex, "reset") ? "Set or change?" : "Score trace"}
        scene={<TraceScene st={st} />}
        panel={<>
          <Method ex={ex} st={st} />
          <Direction st={st} />
          <Keypad st={st} act={act} busy={busy} unit="points" label="Score keypad" />
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const s = scriptOf(ex);
  if (mode === "rules") {
    return (
      <Stage
        ex={ex}
        sub={`${testsShown(ex).length} playtests`}
        scene={<ScriptCard s={s} />}
        panel={<>
          <Method ex={ex} st={st} />
          {a.kind === "set" && <Ticks st={st} act={act} busy={busy} options={a.options} label="Playtest" checkLabel="Check the ticked playtests" />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  // Playtest Night
  const bug = BUGS[p(ex, "bug")] ?? "setScore";
  const failingTest = BUG_SCRIPT[bug];
  return (
    <Stage
      ex={ex}
      sub="Smallest fix"
      scene={<ScriptCard s={s} results={testsShown(ex)} />}
      panel={<>
        <p className="aw-fail" data-testid="aw-fail"><span className="aw-fail-tag">Fails</span> {TEST_TEXT[failingTest]}</p>
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Fix" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** Comet Catch's scripts: one row per script (event header + its blocks); optional playtest result per script. */
export function ScriptCard({ s, results, only }: { s: Script; results?: readonly ScriptId[]; only?: readonly ScriptId[] }) {
  const rows = scriptRows(s).filter((r) => !only || only.includes(r.id));
  const label = `Comet Catch scripts. ${only ? rows.map((r) => `${r.when}: ${r.blocks.join(", ")}`).join(". ") : scriptSpeech(s)}.${results ? ` Playtests: ${results.map((t) => `${t} test ${passes(s, t) ? "passes" : "fails"}`).join(", ")}.` : ""}`;
  return (
    <figure className="aw-script" role="img" aria-label={label} data-testid="aw-code">
      <figcaption className="aw-code-title">Comet Catch · scripts</figcaption>
      <ol className="aw-script-rows">
        {rows.map((r) => {
          const res = results?.includes(r.id) ? (passes(s, r.id) ? "pass" : "fail") : null;
          return (
            <li key={r.id} className={`aw-script-row ${res === "fail" ? "is-fail" : ""}`}>
              <span className="aw-hat">{r.when}</span>
              <span className="aw-blocks">{r.blocks.map((b) => <span key={b} className="aw-block">{b}</span>)}</span>
              {res && <span className={`aw-res is-${res}`}>{res === "pass" ? "✓ test passes" : "✗ test fails"}</span>}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function TraceScene({ st }: { st: ExerciseState }) {
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const a = p(ex, "a"), b = p(ex, "b"), reset = !!p(ex, "reset");
  const evs = evsOf(p(ex, "ev"), p(ex, "n"));
  const run = runTrace(evs, a, b, reset);
  const rock = reset ? "set score to 0" : `change score by -${b}`;
  return (
    <div className="aw-trace" data-testid="aw-diagram">
      <figure className="aw-script is-small" role="img" aria-label={`Practice version, where rocks cost points. When ship touches star: change score by ${a}. When ship touches rock: ${rock}. The score starts at 0.`}>
        <figcaption className="aw-code-title">Practice version · rocks cost points</figcaption>
        <ol className="aw-script-rows">
          <li className="aw-script-row"><span className="aw-hat">when ship touches star</span><span className="aw-blocks"><span className="aw-block">change score by {a}</span></span></li>
          <li className="aw-script-row"><span className="aw-hat">when ship touches rock</span><span className="aw-blocks"><span className={`aw-block ${reset ? "is-set" : ""}`}>{rock}</span></span></li>
        </ol>
        <p className="aw-script-note">Score starts at 0</p>
      </figure>
      <div className="aw-events" role="img" aria-label={`Playtest events in order: ${evs.join(", ")}.${reveal ? ` Score after each: ${run.join(", ")}.` : ""}`} data-aw-tutor="true">
        <span className="aw-events-title">Playtest</span>
        <ol>
          {evs.map((e, i) => (
            <li key={i} className={`aw-ev is-${e}`}>
              <EventIcon kind={e} />
              <span className="aw-ev-name">{e}</span>
              <span className={`aw-ev-score ${reveal ? "is-on" : ""}`}>{reveal ? run[i] : "·"}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
