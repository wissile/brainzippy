import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { MessageArt } from "../art";
import { ACT_PHRASE, FLAG_PHRASES } from "../data";
import { cardOf, phraseText } from "../generator";
import { modeOf, p } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, flags, useFocusAfterMiss, useSubmit } from "./shared";

/**
 * Too-Good Offer (money.risk.scams; Fenn). Offer cards are short, made-up text: no links, numbers to call, handles,
 * payment brands or cryptocurrency, and no phrase says how a scheme works, how to contact anyone or how to pay. The
 * learner never types. The only actions taught: don't reply, don't pay, don't share details, tell a trusted adult.
 *   flags  each phrase is a toggle button (aria-pressed) "Mark as a red flag"; Check submits the set
 *   act    what should Budge do? (choice)
 * First miss: a phrase marked by mistake is shown ✗ "ordinary" and unmarked; flags still missed get a dotted underline
 * (not colour alone). Second miss: every flag glows; the learner taps each one, then Check.
 */
export function OfferBoard(props: BoardProps) {
  return modeOf(props.st.exercise) === "flags" ? <FlagsBoard {...props} /> : <ActBoard {...props} />;
}

function FlagsBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const card = cardOf(ex);
  const a = ex.answer.kind === "set" ? ex.answer : null;
  const [on, setOn] = useState<string[]>([]);
  useEffect(() => setOn([]), [ex.id]);
  // after a miss: drop phrases ruled out (marked by mistake); keep the right ones the learner marked
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setOn((xs) => xs.filter((x) => !st.eliminated.includes(x) && a?.correct.includes(x)));
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusAfterMiss(st, ['.oc-phrase.is-model[aria-pressed="false"]', '.oc-phrase:not([aria-disabled="true"])']);
  const lastPick = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : [];
  const toggle = (id: string) => {
    if (!f.canAct || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setOn((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  };
  const all = a?.correct ?? [];
  const ready = on.length > 0 && (!f.modelOn || all.every((x) => on.includes(x)));
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Spot the red flags"
      scene={
        <div className="oc-sheet oc-offer">
          <div className="oc-message" data-testid="oc-message">
            <p className="oc-message-head"><span className="oc-msgicon"><MessageArt /></span><span className="oc-txt-l">A message for Budge · made up for practice</span><span className="oc-txt-s">A made-up message, for practice</span></p>
            <div className="oc-phrases" role="group" aria-label="The message, part by part" data-oc-idle="true">
              {card.phrases.map((x, j) => {
                const id = `p${j}`;
                const out = st.eliminated.includes(id);
                const pressed = on.includes(id);
                const missed = f.hinted && !f.modelOn && x.flag && !pressed && lastPick.length > 0;
                const isModel = f.modelOn && x.flag && f.canAct;
                const solvedFlag = f.solved && x.flag;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`oc-phrase ${pressed ? "is-on" : ""} ${out ? "is-out" : ""} ${missed ? "is-missed" : ""} ${isModel ? "is-model" : ""} ${solvedFlag ? "is-right" : ""}`}
                    data-testid="oc-phrase"
                    data-value={id}
                    aria-pressed={pressed}
                    aria-label={`Part ${j + 1}: “${phraseText(x)}”. ${out ? "Checked: ordinary, not a red flag" : pressed ? "Marked as a red flag" : "Mark as a red flag"}${isModel ? " (worked answer)" : ""}${missed ? " (look again)" : ""}`}
                    aria-disabled={!f.canAct || out || (f.modelOn && !x.flag)} tabIndex={!f.canAct || out || (f.modelOn && !x.flag) ? -1 : undefined}
                    onClick={() => !(f.modelOn && !x.flag) && toggle(id)}
                  >
                    <span className="oc-phrase-mark" aria-hidden="true">{out ? "✗" : pressed || solvedFlag ? "⚑" : ""}</span>
                    <span className="oc-phrase-text">{phraseText(x)}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {f.hinted && <p className="oc-foot"><span className="oc-txt-l">⚑ marks a red flag. ✗ means ordinary. A dotted line means: look at this part again.</span><span className="oc-txt-s">⚑ red flag · ✗ ordinary · dotted line: look again</span></p>}
        </div>
      }
      panel={<>
        <p className="oc-qcard oc-safety" data-testid="oc-safety">Never reply to, pay or share details with an offer like this. Tell a trusted adult.</p>
        <Method ex={ex} st={st} />
        <CheckButton st={st} ready={ready} onPress={() => submit(on)} label={`Check the red flags: ${on.length} marked`} text="Check" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ActBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const v = p(ex, "v");
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="A too-good offer"
      scene={
        <div className="oc-sheet oc-offer">
          <div className="oc-message" data-testid="oc-message">
            <p className="oc-message-head"><span className="oc-msgicon"><MessageArt /></span><span className="oc-txt-l">A message for Budge · made up for practice</span><span className="oc-txt-s">A made-up message, for practice</span></p>
            <p className="oc-phrase is-static">{FLAG_PHRASES[ACT_PHRASE[v] ?? 0]!.text}</p>
          </div>
        </div>
      }
      panel={<>
        {/* the safety card comes after the answer (or with the hint), so the header never gives the answer away */}
        {(f.solved || f.hinted) && <p className="oc-qcard oc-safety" data-testid="oc-safety">Never reply to, pay or share details with an offer like this. Tell a trusted adult.</p>}
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Budge should" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
