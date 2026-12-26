import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { BinFigure } from "../art";
import { ADULT_ROLES, BINS, BIN_SHORT, BIN_TEXT, type Bin } from "../data";
import { CheckButton, HintCard, ModelCard, Stage, flags, focusFirstSoon, optionItems, useDrag, useReadCards, useSubmit } from "../shared";

/**
 * The Summit Debrief (finale, levels 6–11): 3–4 problem cards, each sorted into one of three bins: Sort it out alone,
 * Talk it over with a friend, Tell a trusted adult. Drawn as a sorting grid: one row per card (the text wraps, never
 * truncated) and one column per bin, so the three bins (and "Tell a trusted adult") are always on screen, at every size.
 * Press a cell, or drag a card's text onto a bin's column. First miss: cards that fit lock with ✓; the others clear and
 * show "look again". Second miss: every card goes to its bin (glowing); the learner presses Check.
 */
export function DebriefBoard({ st, act, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const a = ex.answer.kind === "match" ? ex.answer : null;
  const cards = a?.items ?? [];
  const [pick, setPick] = useState<Record<string, Bin>>({});
  const parts = st.check?.parts ?? {};
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, Bin>) : null;
  const locked = (c: string) => !!model || (st.attempts > 0 && parts[c] === true && pick[c] !== undefined);
  useReadCards(st, [...optionItems(cards), ...optionItems(a?.targets ?? [])]);
  useEffect(() => setPick({}), [ex.id]);
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (model) {
      setPick({ ...model });
      focusFirstSoon(['[data-testid="done"]']);
      return;
    }
    setPick((pk) => Object.fromEntries(Object.entries(pk).filter(([c]) => parts[c] === true)));
    focusFirstSoon(['.sc-cell:not([aria-disabled="true"])']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (c: string, b: Bin) => {
    if (!f.canAct || locked(c)) return;
    busy?.();
    audio.play("tap", { gain: 0.4 });
    const next = { ...pick, [c]: b };
    setPick(next);
    if (cards.every((x) => next[x.id])) focusFirstSoon(['[data-testid="done"]']);
  };
  const drag = useDrag((c, target) => target.startsWith("bin:") && put(c, target.slice(4) as Bin), f.canAct && !model);
  const ready = cards.every((c) => !!pick[c.id]);
  return (
    <Stage
      st={st}
      progress={progress}
      sub={`${cards.length} problems`}
      scene={
        <div className="sc-sheet sc-sort" role="group" aria-label="Problem cards and bins" data-sc-idle="true">
          <div className="sc-sort-head" aria-hidden="true">
            <span className="sc-sort-corner">Problem</span>
            {BINS.map((b) => (
              <span key={b} className={`sc-binhead bin-${b}`} data-drop={`bin:${b}`} data-testid={`sc-bin-${b}`}>
                <BinFigure bin={b} />
                <span className="sc-binhead-long">{BIN_TEXT[b]}</span>
                <span className="sc-binhead-short">{BIN_SHORT[b]}</span>
              </span>
            ))}
          </div>
          {cards.map((c) => {
            const chosen = pick[c.id];
            const ok = locked(c.id) && !model;
            const again = st.attempts > 0 && parts[c.id] === false && !chosen && !model;
            return (
              <div key={c.id} className={`sc-sort-row ${ok || (f.solved && chosen) ? "is-right" : ""} ${again ? "is-missed" : ""}`} role="group" aria-label={c.text ?? ""} data-testid="sc-problem" data-value={c.id}>
                <span className="sc-problem" {...(!locked(c.id) && f.canAct ? drag.handlers(c.id) : {})} style={drag.style(c.id)}>
                  <span className="sc-card-mark" aria-hidden="true">{ok || (f.solved && chosen) ? "✓" : again ? "✗" : ""}</span>
                  <span className="sc-card-text">{again ? `${c.text} (look again)` : c.text}</span>
                </span>
                {BINS.map((b) => {
                  const on = chosen === b;
                  const dis = !f.canAct || locked(c.id);
                  const isModel = !!model && model[c.id] === b;
                  return (
                    <button
                      key={b}
                      type="button"
                      className={`sc-cell bin-${b} ${on ? "is-on" : ""} ${isModel ? "is-model" : ""}`}
                      data-testid="sc-cell"
                      data-value={`${c.id}:${b}`}
                      data-drop={`bin:${b}`}
                      aria-pressed={on}
                      aria-label={`${BIN_TEXT[b]}${b === "adult" ? ` (${ADULT_ROLES})` : ""}: ${c.text}${on ? " (chosen)" : ""}${isModel ? " (worked answer)" : ""}`}
                      aria-disabled={dis}
                      tabIndex={dis ? -1 : undefined}
                      onClick={() => !dis && put(c.id, b)}
                    >
                      <span className="sc-cell-mark" aria-hidden="true">{on ? "●" : "○"}</span>
                      <span className="sc-cell-text" aria-hidden="true">{BIN_SHORT[b]}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <p className="sc-adults" data-testid="sc-adults">{`Trusted adults: ${ADULT_ROLES}.`}</p>
        </div>
      }
      panel={<>
        <HintCard st={st} />
        <ModelCard st={st} />
        <CheckButton st={st} ready={ready} onPress={() => submit({ ...pick })} label={`Check the debrief: ${Object.keys(pick).length} of ${cards.length} problems sorted`} />
      </>}
    />
  );
}
