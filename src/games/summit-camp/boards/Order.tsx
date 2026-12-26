import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { firstEarlyStep } from "../logic";
import { scenario } from "../generator";
import { CheckButton, HintCard, ModelCard, Stage, flags, focusFirstSoon, optionItems, useDrag, useReadCards, useSubmit } from "../shared";

/**
 * Goal Ladder · order: put 3–4 steps in the only order that works (each needs the one before it). Pressing a step card
 * puts it in the next empty rung; pressing a filled rung takes its step back. Drag a step onto a rung works too. First
 * miss: rungs that are right lock with ✓; the other steps go back, and the first one that was too early is marked ✗
 * ("needs a step first"). Second miss: the worked model fills the ladder (glowing); the learner presses Check.
 */
export function OrderBoard({ st, act, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const a = ex.answer.kind === "sequence" ? ex.answer : null;
  const pieces = a?.pieces ?? [];
  const n = a?.order.length ?? 0;
  const [rungs, setRungs] = useState<(string | null)[]>(() => Array.from({ length: n }, () => null));
  const [early, setEarly] = useState<string | null>(null);
  const parts = st.check?.parts ?? {};
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const locked = (i: number) => !!model || (st.attempts > 0 && parts[String(i)] === true && rungs[i] !== null);
  useReadCards(st, optionItems(pieces));
  useEffect(() => { setRungs(Array.from({ length: n }, () => null)); setEarly(null); }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (model) {
      setRungs([...model]);
      setEarly(null);
      focusFirstSoon(['[data-testid="done"]']);
      return;
    }
    setEarly(firstEarlyStep(ex, st.lastAnswer));
    setRungs((r) => r.map((id, i) => (parts[String(i)] === true ? id : null)));
    focusFirstSoon(['.sc-step:not([aria-disabled="true"])']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const place = (id: string, at?: number) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.4 });
    setRungs((r) => {
      const next = r.map((x) => (x === id ? null : x));
      const i = at !== undefined && !locked(at) ? at : next.findIndex((x) => x === null);
      if (i < 0) return r;
      next[i] = id;
      const full = next.every((x) => x !== null);
      focusFirstSoon(full ? ['[data-testid="done"]'] : ['.sc-step:not([aria-disabled="true"])']);
      return next;
    });
    if (id === early) setEarly(null);
  };
  const takeBack = (i: number) => {
    if (!f.canAct || locked(i) || rungs[i] === null) return;
    audio.play("tap", { gain: 0.3 });
    setRungs((r) => r.map((x, k) => (k === i ? null : x)));
  };
  const drag = useDrag((id, target) => target.startsWith("rung:") && place(id, Number(target.slice(5))), f.canAct && !model);
  const pool = pieces.filter((p) => !rungs.includes(p.id));
  const ready = rungs.every((x) => x !== null);
  const text = (id: string) => pieces.find((p) => p.id === id)?.text ?? "";
  const plan = scenario.plan(ex);
  return (
    <Stage
      st={st}
      progress={progress}
      sub={plan.title}
      scene={
        <div className="sc-sheet sc-pool" role="group" aria-label="Steps to place" data-sc-idle="true">
          {pool.length === 0 && <p className="sc-scene-note">Every step is on the ladder.</p>}
          {pool.map((p) => {
            const isEarly = p.id === early && !model;
            const dis = !f.canAct || !!model;
            return (
              <button
                key={p.id}
                type="button"
                className={`sc-step ${isEarly ? "is-early" : ""}`}
                data-testid="sc-step"
                data-value={p.id}
                aria-label={`Step: ${p.text}${isEarly ? " (needs a step first)" : ""}. Put it on the next rung`}
                aria-disabled={dis}
                tabIndex={dis ? -1 : undefined}
                {...(!dis ? drag.handlers(p.id) : {})}
                style={drag.style(p.id)}
                onClick={() => !drag.wasDrag() && place(p.id)}
              >
                <span className="sc-card-mark" aria-hidden="true">{isEarly ? "✗" : "+"}</span>
                <span className="sc-card-text">{isEarly ? `${p.text} (needs a step first)` : p.text}</span>
              </button>
            );
          })}
        </div>
      }
      panel={<>
        <ol className="sc-ladder" aria-label={`${plan.title}: the ladder, first step at the top`}>
          {rungs.map((id, i) => {
            const ok = locked(i) && !model;
            const dis = !f.canAct || locked(i) || id === null;
            return (
              <li key={i} className="sc-rung-li">
                <button
                  type="button"
                  className={`sc-rung ${id ? "is-full" : ""} ${ok || (f.solved && id) ? "is-right" : ""} ${model ? "is-model" : ""}`}
                  data-testid="sc-rung"
                  data-value={String(i)}
                  data-drop={`rung:${i}`}
                  aria-label={`Rung ${i + 1}: ${id ? text(id) : "empty"}${ok ? " (in place)" : ""}${!dis ? ". Take this step back" : ""}`}
                  aria-disabled={dis}
                  tabIndex={dis ? -1 : undefined}
                  onClick={() => takeBack(i)}
                >
                  <span className="sc-rung-num" aria-hidden="true">{ok || (f.solved && id) ? "✓" : `${i + 1}`}</span>
                  <span className="sc-rung-text" aria-hidden="true">{id ? text(id) : "…"}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <HintCard st={st} />
        <ModelCard st={st} />
        <CheckButton st={st} ready={ready} onPress={() => submit(rungs.filter((x): x is string => x !== null))} label={`Check the order: ${rungs.filter(Boolean).length} of ${n} steps placed`} />
      </>}
    />
  );
}
