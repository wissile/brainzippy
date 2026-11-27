import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { IcePop, SunArt, UmbrellaArt } from "./art";
import { meltOf, sunQ, type MeltStep } from "./generator";
import { Pick, Surprise, useMissFocus } from "./parts";
import { focusSel, gridFor, modelSlice, rescueFocus, useAfterMiss, useCommon, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Sunny Ice Pops — two ice pops on a warm day.
 *  sun:  one in the sunshine, one in the shade of a big umbrella (which side is random). Which melts first / which
 *        stays frozen longer? Tap one. Any answer lets time pass: the sunny one melts into a puddle while the shady
 *        one is still frozen (both would melt in the end on a warm day; the test shows which goes first).
 *  melt: three pictures of one ice pop in the sun, mixed up: frozen, dripping, puddle. Tap them into the spaces
 *        first → next → last (Undo takes one back), then Ready. First miss keeps right spaces (✓); the model fills them.
 */
const STEP_WORD: Record<MeltStep, string> = { frozen: "frozen hard", drip: "dripping", puddle: "a puddle with the stick in it" };
const SLOT_WORD = ["First", "Next", "Last"] as const;

export function SunBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("sun needs a choice answer");
  const p = ex.params ?? {};
  const q = sunQ(ex);
  const flavour = p.fl ?? 0;
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const later = st.lastAnswer !== null; // time has passed
  return (
    <div ref={root} className={`sl-board mode-sun ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="sun" data-q={q} data-later={later}>
      <div className="sl-sunrow" role="group" aria-label={q === "first" ? "Which ice pop will melt first?" : "Which ice pop will stay frozen longer?"} data-sl-idle="">
        {ex.answer.options.map((o) => {
          const sunny = o.id === "sun";
          const step: MeltStep = later && sunny ? "puddle" : "frozen";
          return (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className={`sl-spot ${sunny ? "is-sunny" : "is-shady"}`}
              label={`The ice pop in the ${sunny ? "sunshine" : "shade, under the umbrella"}. Choose it`}
              tested={later ? (sunny ? "it melted into a puddle" : "it is still frozen") : undefined}
            >
              <span className="sl-spot-sky" aria-hidden="true">{sunny ? <SunArt /> : <UmbrellaArt />}</span>
              <span className="sl-spot-pop" aria-hidden="true" data-testid="pop" data-step={step}><IcePop step={step} flavour={flavour} /></span>
            </Pick>
          );
        })}
        <Surprise st={st} />
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{later ? "Time passes. The ice pop in the sun melted into a puddle. The one in the shade is still frozen." : ""}</p>
    </div>
  );
}

export function MeltBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("melt needs a sequence answer");
  const { pieces, order } = ex.answer;
  const flavour = ex.params?.fl ?? 0;
  const count = order.length;
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [slotsRef, slotsBox] = useSize<HTMLDivElement>();
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const slotCell = Math.max(64, Math.floor(Math.min((slotsBox.w - 16 - 30 * (count - 1)) / count, slotsBox.h - 34, 180)));
  const grid = gridFor(count, pool.w - 16 - 84, pool.h - 12, 160, 10);
  const [placed, setPlaced] = useState<(string | null)[]>(() => Array.from({ length: count }, () => null));
  const [history, setHistory] = useState<number[]>([]);
  const [okSlots, setOkSlots] = useState<number[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown: (string | null)[] = model ? order.map((id, i) => (modelSlice(order, alongIndex, st.phase).includes(id) ? model[i] ?? null : null)) : placed;
  const act2 = canAct && !locked;

  const put = (id: string, keyboard = false) => {
    if (!act2) return;
    const target = placed.findIndex((v) => v === null);
    if (target < 0) return;
    busy?.();
    setPlaced((pl) => pl.map((v, i) => (i === target ? id : v)));
    setHistory((h) => [...h, target]);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) window.setTimeout(() => rescueFocus(rootRef.current, '[data-testid="piece"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
  };
  const takeBack = (slot: number) => {
    if (!act2 || okSlots.includes(slot) || placed[slot] === null) return;
    busy?.();
    setPlaced((pl) => pl.map((v, i) => (i === slot ? null : v)));
    setHistory((h) => h.filter((s) => s !== slot));
    audio.play("pickup", { gain: 0.5 });
  };
  const canUndo = act2 && history.some((s) => !okSlots.includes(s) && placed[s] !== null);
  const undo = () => {
    const last = [...history].reverse().find((s) => !okSlots.includes(s) && placed[s] !== null);
    if (last !== undefined) takeBack(last);
  };
  useAfterMiss(st, (parts) => {
    const ok = placed.map((_, i) => i).filter((i) => parts[String(i)]);
    setOkSlots(ok);
    setPlaced((pl) => pl.map((v, i) => (ok.includes(i) ? v : null)));
    setHistory((h) => h.filter((s) => ok.includes(s)));
    window.setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body || rootRef.current?.contains(a) || a.closest(".tray")) focusSel(rootRef.current, '[data-testid="piece"]:not([aria-disabled="true"])', '[data-testid="done"]');
    }, 0);
  });
  const complete = shown.every((v) => v !== null);
  usePublish(ex.id, model ? model : complete ? (placed as string[]) : null);
  useReadyCue(complete && !model && canAct, speaking);
  const nextSlot = shown.findIndex((v) => v === null);
  return (
    <div ref={rootRef} className={`sl-board mode-melt ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="melt">
      <div className="sl-strip" ref={slotsRef}>
        <div className="sl-slots" role="group" aria-label="First, next, last">
          {shown.map((id, i) => {
            const pc = id ? pieces.find((x) => x.id === id) : undefined;
            const isOk = okSlots.includes(i);
            return (
              <span key={i} className="sl-slot-wrap">
                <button
                  type="button"
                  className={`sl-slot ${pc ? "is-filled" : ""} ${isOk ? "is-ok" : ""} ${model && pc ? "is-model" : ""} ${i === nextSlot && !locked ? "is-next" : ""} ${celebrate ? "is-right" : ""}`}
                  style={{ width: slotCell, height: slotCell }}
                  data-testid="slot"
                  data-value={id ?? ""}
                  aria-disabled={!act2 || !pc || isOk}
                  tabIndex={act2 && pc && !isOk ? 0 : -1}
                  aria-label={pc ? `${SLOT_WORD[i]}: the ice pop ${STEP_WORD[meltOf(pc.art)]}${isOk ? ", checked" : ". Press to take it back"}` : `${SLOT_WORD[i]}: empty space`}
                  onClick={() => takeBack(i)}
                >
                  {pc ? <IcePop step={meltOf(pc.art)} flavour={flavour} /> : <span className="sl-slot-num" aria-hidden="true">{i + 1}</span>}
                </button>
                {i < count - 1 && <svg className="sl-next-arrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 15 H22 M15 7 L23 15 L15 23" fill="none" stroke="#2B2140" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </span>
            );
          })}
        </div>
      </div>
      <div className="sl-bench sl-pool" ref={poolRef} data-sl-idle="">
        <div className="sl-grid" role="group" aria-label="Ice pop pictures" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {pieces.map((pc, i) => {
            if (shown.includes(pc.id)) return <span key={pc.id} className="sl-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            return (
              <button
                key={pc.id}
                type="button"
                className={`sl-item sl-piece ${st.hintStage >= 1 && !model ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell, animationDelay: `${i * 80}ms` }}
                data-testid="piece"
                data-value={pc.id}
                aria-disabled={!act2}
                aria-label={`The ice pop ${STEP_WORD[meltOf(pc.art)]}. Press to put it in the next space`}
                onClick={(e) => put(pc.id, e.detail === 0)}
              >
                <IcePop step={meltOf(pc.art)} flavour={flavour} />
              </button>
            );
          })}
        </div>
        <button type="button" className="sl-tool sl-undo" data-testid="undo" tabIndex={canUndo ? 0 : -1} aria-disabled={!canUndo} aria-label="Undo: take the last picture back" onClick={undo}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 12 L8 22 L18 32 M9 22 H30 Q40 22 40 31 Q40 40 30 40 H22" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{shown.map((id, i) => `${SLOT_WORD[i]}: ${id ? STEP_WORD[meltOf(pieces.find((x) => x.id === id)?.art)] : "empty"}.`).join(" ")}</p>
    </div>
  );
}
