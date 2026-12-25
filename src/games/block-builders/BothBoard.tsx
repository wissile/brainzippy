import { useEffect, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { CardArt, FRIEND_AT, FixArt, FriendArt, ProblemProps } from "./art";
import { CARD_WORD, FIX_NAME, cardOf, fixOf, friendOf, problemOf } from "./generator";
import { Pick, ResultBadge, cap, useMissFocus, useReadOut } from "./parts";
import { nameLineOf } from "./PickBoard";
import { focusSoon, gridFor, useCommon, useSize } from "./shared";

/**
 * Fix-It Friends · both: one item in two steps on the same scene. Step 1: "What's the problem?" (three problem
 * cards). A right card is checked on the board and step 2 appears ("Now, which build fixes it?", said through the
 * runner's `say`); a wrong card is a real miss (the answer so far is submitted), so it is hinted before step 2 appears.
 * Step 2: three or four builds; the pick submits both steps. The worked model glows the card, then the build.
 */
export function BothBoard({ st, act, say, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("both needs a sequence answer");
  const { pieces, order } = ex.answer;
  const { reducedMotion, celebrate, canAct, speaking } = useCommon(st);
  const root = useMissFocus(st);
  const [card, setCard] = useState<string | null>(null);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const cards = pieces.filter((p) => p.id.startsWith("c"));
  const fixes = pieces.filter((p) => p.id.startsWith("x"));
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  // step 2 once the right card is chosen (or kept after a miss on the build, or during the model once the card is tapped)
  const last = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : [];
  useEffect(() => {
    if (last[0] === order[0] && !card) setCard(order[0]!);
  }, [st.feedback?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = celebrate || card ? 2 : 1;
  const list = step === 1 ? cards : fixes;
  const reading = useReadOut(st, cards.map((c) => c.id), (id) => nameLineOf(cards.find((c) => c.id === id)?.art), speaking, say, step === 1);
  const hear = (art: string | undefined) => (say && nameLineOf(art) ? () => void say(nameLineOf(art)!) : undefined);
  // the step numbers stand in the bench's left edge: leave them room
  const grid = gridFor(list.length, bench.w - 16 - 2 * 44, bench.h - 16, 190, 12);
  useEffect(() => {
    if (step === 2 && canAct) focusSoon(() => root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = problemOf(ex);
  const at = FRIEND_AT[p];
  const fixedNow = celebrate;
  const pickCard = (id: string) => {
    busy?.();
    if (id !== order[0]) {
      act({ type: "SUBMIT", value: [id] });
      return;
    }
    audio.play("correct", { gain: 0.4 });
    setCard(id);
    void say?.("bl.prompt.fix");
  };
  return (
    <div ref={root} className={`bl-board mode-pick mode-both step-${step} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="bl-board" data-mode="both" data-step={step}>
      <div className="bl-scene" data-bl-idle="">
        <div className={`bl-stage is-both ${fixedNow ? "res-ok" : ""}`} data-testid="stage" data-result={fixedNow ? "ok" : "none"}>
          <svg viewBox="0 0 200 150" className="bl-art bl-problem" aria-hidden="true">
            <ProblemProps p={p} fixed={fixedNow} />
          </svg>
          <span className="bl-friend" style={{ left: `${at.x}%`, bottom: `${at.b}%`, width: `${at.w}%` }} aria-hidden="true">
            <FriendArt friend={friendOf(ex)} state={fixedNow ? "celebrating" : step === 2 ? "encouraging" : "idle"} />
          </span>
          {step === 2 && (
            <span className="bl-chosen-card" data-testid="chosen-card" aria-hidden="true">
              <CardArt p={p} />
              <span className="bl-card-word">{CARD_WORD[p]}</span>
            </span>
          )}
          {fixedNow && <ResultBadge ok word="Fixed!" />}
        </div>
      </div>
      <div className="bl-bench" ref={benchRef}>
        <div className="bl-step-label" aria-hidden="true"><span className={step === 1 ? "is-now" : "is-done"}>1</span><span className={step === 2 ? "is-now" : ""}>2</span></div>
        <div className="bl-grid" role="group" aria-label={step === 1 ? "Step 1, problem cards: what's the problem?" : "Step 2, builds: which one fixes it?"} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {list.map((o) =>
            step === 1 ? (
              <Pick
                key={o.id}
                st={st}
                act={act}
                id={o.id}
                className="bl-item is-card"
                style={{ width: grid.cell, height: grid.cell }}
                label={`Problem card: ${CARD_WORD[cardOf(o.art)].toLowerCase()}. Choose it`}
                onPick={() => pickCard(o.id)}
                onHold={hear(o.art)}
                reading={reading === o.id}
                model={!!model && o.id === order[0]}
              >
                <span className="bl-item-pic"><CardArt p={cardOf(o.art)} /></span>
                <span className="bl-card-word">{o.text}</span>
              </Pick>
            ) : (
              <Pick
                key={o.id}
                st={st}
                act={act}
                id={o.id}
                className="bl-item"
                style={{ width: grid.cell, height: grid.cell }}
                label={`${cap(FIX_NAME[fixOf(o.art)])}. Build it`}
                onHold={hear(o.art)}
                onPick={() => {
                  busy?.();
                  act({ type: "SUBMIT", value: [card ?? order[0]!, o.id] });
                }}
                model={!!model && o.id === order[1]}
              >
                <span className="bl-item-pic"><FixArt f={fixOf(o.art)} /></span>
              </Pick>
            ),
          )}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{step === 2 ? `Yes, the problem is: ${CARD_WORD[p].toLowerCase()}. Now, which build fixes it?` : ""}{celebrate ? " Fixed!" : ""}</p>
    </div>
  );
}
