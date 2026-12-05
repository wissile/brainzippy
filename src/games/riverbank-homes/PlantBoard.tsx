import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { NeedArt, PlantArt } from "./art";
import { NEED_NAME, PLANT_NEEDS, needOf } from "./generator";
import { cap } from "./parts";
import { focusSoon, gridFor, useAfterMiss, useCommon, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Snack Time, plant: a droopy flower planted in the bank (its stem in a mound of soil on the grass). Tap every thing it needs to grow (sunshine and water; a cookie and,
 * at level 7, a ball are there too), then Ready. A right answer makes the flower stand up and bloom. After a miss the
 * right picks stay (✓) and the wrong one is greyed out.
 */
export function PlantBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("plant needs a set answer");
  const { options, correct } = ex.answer;
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 170, 12);
  const [sel, setSel] = useState<string[]>([]);
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const lit = model ? (st.phase === "feedback" && alongIndex >= 0 ? correct.slice(0, alongIndex + 1) : st.phase === "feedback" ? [] : correct) : [];
  const shown = model ? lit : sel;
  const act2 = canAct && !locked;
  useAfterMiss(st, (parts) => {
    const ok = Object.keys(parts).filter((id) => parts[id]);
    setOkLocked(ok);
    setSel(ok);
    focusSoon(() => rootRef.current, '[data-testid="choice"]:not(.is-ok)', '[data-testid="done"]');
  });
  usePublish(ex.id, model ? model : sel.length ? sel : null);
  useReadyCue(sel.length > 0 && !model && canAct, speaking);
  const toggle = (id: string) => {
    if (!act2 || okLocked.includes(id) || st.eliminated.includes(id)) return;
    busy?.();
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    audio.play("pickup", { gain: 0.5 });
  };
  return (
    <div ref={rootRef} className={`rh-board mode-pick mode-plant ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rh-board" data-mode="plant">
      <div className="rh-scene" role="img" aria-label={celebrate ? "The flower stands up tall and blooms." : "A little flower droops on the riverbank."} data-rh-idle="">
        <span className={`rh-subject rh-flower ${celebrate ? "is-bloom" : "is-droop"}`} data-testid="flower" data-state={celebrate ? "bloom" : "droop"}>
          <PlantArt bloom={celebrate} />
        </span>
      </div>
      <div className="rh-bench" ref={benchRef}>
        <div className="rh-grid" role="group" aria-label="Things for the flower: choose every one it needs to grow" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const n = needOf(o.art);
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = okLocked.includes(o.id);
            const isModel = !!model && lit.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                className={`rh-pick rh-item ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isModel ? "is-model" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="choice"
                data-value={o.id}
                data-need={n}
                aria-pressed={on}
                aria-disabled={!act2 || out || ok}
                tabIndex={out || ok || !act2 ? -1 : 0}
                aria-label={`${cap(NEED_NAME[n])}${on ? ", chosen" : ""}${ok ? ", checked: the flower needs it" : ""}${out ? ", tried already" : ""}. ${on ? "Press to put it back" : "Press to choose it"}`}
                onClick={() => toggle(o.id)}
              >
                <NeedArt need={n} />
                {on && !out && !ok && <span className="rh-tick" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? `The flower blooms with ${PLANT_NEEDS.map((x) => NEED_NAME[x]).join(" and ")}.` : `${sel.length} chosen.`}</p>
    </div>
  );
}
