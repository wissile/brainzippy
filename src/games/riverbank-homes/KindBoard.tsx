import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { KindArt, KindSceneArt } from "./art";
import { KIND_LABEL, kindOf, sceneOf } from "./generator";
import { focusSoon, gridFor, useAfterMiss, useCommon, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Gentle Explorer: what Ripple found (eggs in a nest, a lifted log, tadpoles, a bee, a wrapper) and three picture ideas.
 * Pre-readers can't read the ideas, so tapping a picture picks it AND says it aloud ("Take an egg home."), with its
 * words under the picture for grown-ups; Ready checks the picked idea. After a miss the tried idea is greyed out (with a
 * small cross). The idea is spoken through the runner's `say`, so the runner's prompt never talks over it.
 */
export function KindBoard({ st, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("kind needs a choice answer");
  const { options, correct } = ex.answer;
  const scene = sceneOf(ex);
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 200, 12, 96);
  const [sel, setSel] = useState<string | null>(null);
  const model = typeof st.model === "string" ? st.model : null;
  const act2 = canAct && !locked;
  useAfterMiss(st, () => {
    setSel(null);
    focusSoon(() => rootRef.current, '[data-testid="choice"]:not([aria-disabled="true"])', '[data-testid="done"]');
  });
  usePublish(ex.id, model ?? sel);
  useReadyCue(sel !== null && !model && canAct, speaking);
  const pick = (id: string, line?: string) => {
    if (!act2 || st.eliminated.includes(id)) return;
    busy?.();
    setSel(id);
    audio.play("pickup", { gain: 0.5 });
    // the runner's say(): captioned, and its prompt / first-time explanation wait instead of cutting the idea off
    if (line) void (say ? say(line) : audio.speak(line));
  };
  const label = (id: string) => KIND_LABEL[scene][id] ?? id;
  return (
    <div ref={rootRef} className={`rh-board mode-kind ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rh-board" data-mode="kind" data-scene={scene}>
      <div className="rh-scene rh-kindscene" role="img" aria-label={`What Ripple found: ${ex.prompt?.text ?? ""}`} data-rh-idle="">
        <span className="rh-subject"><KindSceneArt scene={scene} /></span>
      </div>
      <div className="rh-bench" ref={benchRef}>
        <div className="rh-grid" role="group" aria-label="Ideas: tap one to hear it, then press Ready" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const k = kindOf(o.art);
            const on = (model ?? sel) === o.id;
            const out = st.eliminated.includes(o.id);
            const isModel = model === o.id;
            return (
              <button
                key={o.id}
                type="button"
                className={`rh-pick rh-item rh-idea ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${isModel ? "is-model" : ""} ${celebrate && o.id === correct ? "is-right" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || out}
                tabIndex={out || !act2 ? -1 : 0}
                aria-label={`${label(o.id)}${on ? ", picked" : ""}${out ? ", tried already" : ""}${isModel ? ". This one glows" : ""}. ${on ? "Now press Ready" : "Press to pick it and hear it"}`}
                onClick={() => pick(o.id, o.say)}
              >
                <KindArt scene={k.scene} id={k.id} />
                <span className="rh-idea-words" aria-hidden="true">{label(o.id)}</span>
                {on && !out && <span className="rh-tick" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{sel ? `Picked: ${label(sel)}.` : ""}</p>
    </div>
  );
}
