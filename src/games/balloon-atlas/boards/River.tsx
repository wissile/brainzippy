import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { STAGE_SHORT, type RiverStage } from "../data";
import { RIVER_SLOT_AT, RiverMap, RiverScene } from "../art";
import { courseOf, modeOf, riverOf } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, flags, focusFirstSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/** River Run: the course of a typical river (sequence) or which way a real river flows (choice). */
export function RiverBoard(props: BoardProps) {
  return modeOf(props.st.exercise) === "riverseq" ? <RiverSeq {...props} /> : <RiverDir {...props} />;
}

/**
 * Source to mouth: four steps along the river on the scene. Tap (or Enter) a card to put it on the next empty step,
 * or drag it onto a step; tap a filled step to take its card back. First miss: right steps stay (✓), the others
 * empty, and the impossible card (from level 6) is greyed out; second miss: the steps fill in order.
 */
function RiverSeq({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const pieces = a.kind === "sequence" ? a.pieces : [];
  const n = a.kind === "sequence" ? a.order.length : 4;
  const [slots, setSlots] = useState<(string | null)[]>(() => Array(n).fill(null));
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown: (string | null)[] = model && f.canAct ? model.map((x, i) => (alongIndex < 0 || i <= alongIndex ? x : null)) : slots;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  const lockedSlot = (i: number) => parts[String(i)] === true && !!slots[i];
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    setSlots((s) => s.map((x, i) => (right[String(i)] ? x : null)));
    if (kb.current) focusFirstSoon(model ? ['[data-testid="done"]'] : ['[data-testid="ya-card"]:not([aria-disabled="true"])', '[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = (id: string, at?: number) => {
    if (!f.canAct || model || st.eliminated.includes(id)) return;
    setSlots((s) => {
      const next = s.map((x) => (x === id ? null : x));
      const i = at ?? next.findIndex((x) => x === null);
      if (i < 0 || lockedSlot(i)) return s;
      next[i] = id;
      return next;
    });
    audio.play("drop", { gain: 0.35 });
    busy?.();
  };
  const takeBack = (i: number) => {
    if (!f.canAct || model || !slots[i] || lockedSlot(i)) return;
    audio.play("tap", { gain: 0.3 });
    setSlots((s) => s.map((x, j) => (j === i ? null : x)));
  };
  const drag = useDrag((id, target) => target.startsWith("step-") && place(id, Number(target.slice(5))), f.canAct && !model);
  const full = shown.every((x) => x);
  const textOf = (id: string) => pieces.find((p) => p.id === id)?.text ?? id;
  const real = courseOf(ex) >= 0;
  const short = (id: string) => (id === "uphill" ? "Uphill" : real ? (textOf(id).split(",")[0] ?? "").replace(/^The /, "").slice(0, 18) : STAGE_SHORT[id as RiverStage] ?? id);
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={real ? "A real river" : "Downhill to the sea"}
      scene={
        <div className="ya-mapwrap" data-testid="ya-diagram">
          <RiverScene />
          {RIVER_SLOT_AT.slice(0, n).map(([x, y], i) => {
            const id = shown[i];
            const ok = lockedSlot(i);
            return (
              <button
                key={i}
                type="button"
                className={`ya-spot ya-step ${id ? "is-filled" : ""} ${ok ? "is-ok" : ""} ${model && f.canAct && id ? "is-model" : ""}`}
                style={{ left: `${(x / 400) * 100}%`, top: `${(y / 236) * 100}%` }}
                data-testid="ya-step"
                data-value={String(i)}
                data-drop={`step-${i}`}
                aria-label={`Step ${i + 1} of ${n}: ${id ? `${textOf(id)}${ok ? " (checked: right)" : ". Press to take it back"}` : "empty"}`}
                aria-disabled={!f.canAct || !!model || !slots[i] || ok}
                tabIndex={!f.canAct || !!model || !slots[i] || ok ? -1 : undefined}
                onClick={() => takeBack(i)}
              >
                <span className="ya-spot-letter">{i + 1}{ok && <span className="ya-spot-mark" aria-hidden="true">✓</span>}</span>
                {id && <span className="ya-spot-name">{short(id)}</span>}
              </button>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className={`ya-cards n-${pieces.length}`} role="group" aria-label="River cards" data-ya-idle="true">
          {pieces.map((pc) => {
            const at = shown.indexOf(pc.id);
            const out = st.eliminated.includes(pc.id);
            const off = !f.canAct || !!model || out || (at >= 0 && lockedSlot(at));
            return (
              <button
                key={pc.id}
                type="button"
                className={`ya-card ${at >= 0 ? "is-placed" : ""} ${out ? "is-out" : ""} ${drag.dragging === pc.id ? "is-drag" : ""} ${at >= 0 && lockedSlot(at) ? "is-ok" : ""}`}
                style={drag.style(pc.id)}
                data-testid="ya-card"
                data-value={pc.id}
                data-placed={at >= 0 ? String(at) : undefined}
                aria-label={`${pc.text}${out ? " (checked: can't happen)" : at >= 0 ? `. On step ${at + 1}` : ". Put it on the next step"}`}
                aria-disabled={off}
                tabIndex={off ? -1 : undefined}
                {...drag.handlers(pc.id)}
                onClick={() => {
                  if (drag.wasDrag() || off) return;
                  if (at >= 0) return takeBack(at);
                  place(pc.id);
                  if (kb.current) window.setTimeout(() => {
                    const next = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="ya-card"]')).find((e) => !e.dataset.placed && e.getAttribute("aria-disabled") !== "true");
                    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
                  }, 40);
                }}
              >
                <span className="ya-card-text">{pc.text}</span>
                {at >= 0 && <span className="ya-card-where" aria-hidden="true">{lockedSlot(at) ? "✓ " : ""}Step {at + 1}</span>}
                {out && <span className="ya-card-where is-out" aria-hidden="true">✗ can't happen</span>}
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the river" : "Check: fill every step first"} onPress={() => submit(shown as string[])} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function RiverDir({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const r = riverOf(ex);
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={`${r.name.replace(/^the /, "The ")}`}
      scene={<div className="ya-mapbox"><RiverMap flows={r.flows} high={r.high} sea={r.sea} name={r.name} arrows={f.modelOn || f.solved} /></div>}
      panel={<>
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label={`${r.name.replace(/^the /, "The ")} flows`} cols={3} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
