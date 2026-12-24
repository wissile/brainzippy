import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { JobScene, MaterialArt } from "./art";
import { JOB_NAME, JOB_SHORT, MATERIAL_NAME, jobOf, materialOf } from "./generator";
import { materialResult } from "./logic";
import { ResultBadge, cap, holdHandlers, swallowHold } from "./parts";
import { focusSoon, gridFor, useAfterMiss, useCommon, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Right Stuff · every: tap every material that does the job (two of the four do), then Ready. A chosen one gets a tick
 * (never colour alone). After a miss the right picks stay (✓, checked) and the wrong one is greyed out with a cross,
 * with its test result; the worked model lights the right ones one by one.
 */
export function EveryBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("every needs a set answer");
  const { options, correct } = ex.answer;
  const job = jobOf(ex);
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
    focusSoon(() => rootRef.current, '[data-testid="choice"]:not(.is-ok):not(.is-out)', '[data-testid="done"]');
  });
  usePublish(ex.id, model ? model : sel.length ? sel : null);
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="choice"]');
  // "tap every one": after a pause with no new picks, a cue that doesn't imply "done" (one pick may not be all of them)
  useReadyCue(sel.length > 0, !model && canAct, st.attempts, speaking, say, { line: "bl.check.set", delayMs: 3500, key: sel.join() });
  const toggle = (id: string) => {
    if (!act2 || okLocked.includes(id) || st.eliminated.includes(id)) return;
    busy?.();
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    audio.play("pickup", { gain: 0.5 });
  };
  // the last wrong pick's test stays on the scene (the roof soaks, the pillow squishes...)
  const out = options.find((o) => st.eliminated.includes(o.id) && !model);
  const outRes = out ? materialResult(job, materialOf(out.art)) : null;
  return (
    <div ref={rootRef} className={`bl-board mode-pick mode-every ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="bl-board" data-mode="every">
      <div className="bl-scene" data-bl-idle="" role="img" aria-label={`Block Town needs a ${JOB_NAME[job]}.${outRes && out ? ` The ${MATERIAL_NAME[materialOf(out.art)]} was tried: ${outRes.word}` : ""}`}>
        <div className={`bl-stage is-job ${celebrate ? "res-ok" : outRes ? "res-bad" : ""}`} data-testid="stage" data-result={celebrate ? "ok" : outRes ? "bad" : "none"}>
          <JobScene job={job} m={celebrate ? materialOf(options.find((o) => correct.includes(o.id))?.art) : out ? materialOf(out.art) : null} result={celebrate ? "works" : outRes ? (outRes.anim === "works" ? "works" : outRes.anim === "soaks" ? "soaks" : outRes.anim === "squish" ? "squish" : outRes.anim === "hard" ? "hard" : outRes.anim === "flops" ? "flops" : "snaps") : "none"} />
          {(celebrate || outRes) && <ResultBadge ok={celebrate} word={celebrate ? "Works!" : outRes!.word} />}
        </div>
      </div>
      <div className="bl-bench" ref={benchRef}>
        <div className="bl-grid" role="group" aria-label={`Things: choose every one that makes a good ${JOB_SHORT[job]}`} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const on = shown.includes(o.id);
            const isOut = st.eliminated.includes(o.id) && !model;
            const ok = okLocked.includes(o.id);
            const isModel = !!model && lit.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                className={`bl-pick bl-item ${on ? "is-on" : ""} ${isOut ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isModel ? "is-model" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || isOut || ok}
                tabIndex={isOut || ok || !act2 ? -1 : 0}
                aria-label={`${cap(`the ${MATERIAL_NAME[materialOf(o.art)]}`)}${on ? ", chosen" : ""}${ok ? ", checked: it works" : ""}${isOut ? ", tried already" : ""}${model ? (isModel ? ". Gloop shows it: this one works. Press Ready" : "") : `. ${on ? "Press to put it back" : "Press to choose it"}`}`}
                {...holdHandlers(o.id, say ? () => void say(`bl.name.mat.${materialOf(o.art)}`) : undefined)}
                onClick={() => {
                  if (!swallowHold(o.id)) toggle(o.id);
                }}
              >
                <MaterialArt m={materialOf(o.art)} />
                {on && !isOut && !ok && <span className="bl-tick" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? "Yes! Every one works." : outRes && out ? `The ${MATERIAL_NAME[materialOf(out.art)]} was tried: ${outRes.word}. ${sel.length} chosen.` : `${sel.length} chosen.`}</p>
    </div>
  );
}
