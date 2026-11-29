import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { predictKindOf, programOf } from "../hints";
import { blockSpeech, modeOf, p, predictSnippet, program } from "../logic";
import { CheckButton, CodeCard, CodeLine, Method, ModelSteps, Options, Stage, flags, focusOnDone, focusSoon, indentWords, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Blocks to Python (cs.text.bridge): from a block script to real Python 3 (outputs golden-tested in CPython).
 *   parsons  each block row has a slot; place the matching Python line in it (tap, drag or keyboard). One line card
 *            is a distractor carrying a misconception (= for ==, a missing colon, a lost indent, range(n + 1)).
 *   predict  read a short program, choose what it prints (three outputs, two from named misconceptions)
 */
export function PythonBoard(props: BoardProps) {
  return modeOf(props.st.exercise) === "parsons" ? <ParsonsBoard {...props} /> : <PredictBoard {...props} />;
}

const speakCode = (code: readonly string[]) => code.map((l, i) => `line ${i + 1}, ${indentWords(l)}${l.trim()}`).join(". ");

function PredictBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const sn = predictSnippet(predictKindOf(ex), p(ex, "a"), p(ex, "b"), p(ex, "q"));
  return (
    <Stage
      ex={ex}
      sub="What does it print?"
      scene={<div className="aw-pyscene" data-testid="aw-diagram"><CodeCard title="Python 3" rows={sn.code.map((text) => ({ text }))} label={`Python program. ${speakCode(sn.code)}.`} /></div>}
      panel={<>
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Output" mono />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ParsonsBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const pr = program(programOf(ex), p(ex, "x"), p(ex, "y"));
  const n = pr.lines.length;
  const pieces = a.kind === "sequence" ? a.pieces : [];
  const [slots, setSlots] = useState<(string | null)[]>(() => Array(n).fill(null));
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : slots;
  const parts = st.hintStage >= 1 && f.canAct && !model ? st.check?.parts ?? {} : {};

  // after a miss: keep the lines that were right, return the rest to the tray (the eliminated distractor stays greyed)
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const ok = st.check?.parts ?? {};
    setSlots((s) => s.map((id, i) => (id && ok[String(i)] && !st.eliminated.includes(id) ? id : null)));
    // keyboard users, or anyone whose focus sits on Run (disabled until every slot is filled again)
    if (kb.current || focusOnDone()) focusSoon(model ? '[data-testid="done"]' : '[data-testid="aw-card"]:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const textOf = (id: string) => pieces.find((x) => x.id === id)?.text ?? "";
  const inTray = pieces.filter((x) => !shown.includes(x.id));
  const full = shown.every((x) => x !== null);
  const place = (id: string, at?: number) => {
    if (!f.canAct || model || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setSlots((s) => {
      const next = s.map((x) => (x === id ? null : x));
      const i = at ?? next.findIndex((x) => x === null);
      if (i < 0) return s;
      next[i] = id;
      return next;
    });
  };
  const unplace = (i: number) => {
    if (!f.canAct || model || !slots[i]) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setSlots((s) => s.map((x, j) => (j === i ? null : x)));
  };
  const drag = useDrag((id, target) => {
    const m = /^slot-(\d)$/.exec(target);
    if (m) place(id, Number(m[1]));
  }, f.canAct && !model);

  return (
    <Stage
      ex={ex}
      sub="Blocks → Python"
      scene={
        <div className="aw-bridge" role="group" aria-label="Block script and Python slots, in order" data-testid="aw-diagram">
          <div className="aw-bridge-head" aria-hidden="true"><span>Blocks</span><span>Python 3</span></div>
          <ol className="aw-bridge-rows">
            {pr.blocks.map((b, i) => {
              const id = shown[i] ?? null;
              const mark = id && parts[String(i)] !== undefined ? (parts[String(i)] ? "is-ok" : "") : "";
              return (
                <li key={i} className="aw-bridge-row">
                  <span className="aw-block aw-bridge-block" style={{ "--depth": depthOf(pr.lines[i]!) } as React.CSSProperties}>{b}</span>
                  <button
                    type="button"
                    className={`aw-slot ${id ? "is-full" : ""} ${mark} ${model && f.canAct ? "is-model" : ""}`}
                    data-testid="aw-slot"
                    data-value={String(i)}
                    data-drop={`slot-${i}`}
                    aria-label={id ? `Python line for block ${i + 1} (${blockSpeech(pr, i)}): ${indentWords(textOf(id))}${textOf(id).trim()}${mark ? " (checked: right)" : ""}. Press to take it out` : `Python line for block ${i + 1} (${blockSpeech(pr, i)}): empty`}
                    aria-disabled={!f.canAct || !id || !!model} tabIndex={!f.canAct || !id || !!model ? -1 : undefined}
                    onClick={() => unplace(i)}
                  >
                    {id ? <CodeLine text={textOf(id)} /> : <span className="aw-slot-empty">line {i + 1}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="aw-tray" role="group" aria-label="Python line cards" data-aw-idle="true">
          {inTray.length === 0 && <p className="aw-tray-empty">Every slot has a line</p>}
          {inTray.map((x) => {
            const out = st.eliminated.includes(x.id);
            return (
              <button
                key={x.id}
                type="button"
                className={`aw-linecard ${out ? "is-out" : ""} ${drag.dragging === x.id ? "is-drag" : ""}`}
                style={drag.style(x.id)}
                data-testid="aw-card"
                data-value={x.id}
                aria-label={`Place the line ${indentWords(x.text ?? "")}${(x.text ?? "").trim()} in the next empty slot${out ? " (checked: this line doesn't belong)" : ""}`}
                aria-disabled={!f.canAct || out || !!model || full} tabIndex={!f.canAct || out || !!model || full ? -1 : undefined}
                {...drag.handlers(x.id)}
                onClick={() => {
                  if (drag.wasDrag() || out || full) return;
                  place(x.id);
                  if (kb.current) window.setTimeout(() => {
                    const next = document.querySelector<HTMLElement>('[data-testid="aw-card"]:not([aria-disabled="true"])');
                    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
                  }, 40);
                }}
              >
                <CodeLine text={x.text ?? ""} />
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Run the Python program" : "Run: fill every slot first"} text="Run" onPress={() => submit(shown as string[])} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
const depthOf = (line: string) => Math.floor((line.length - line.trimStart().length) / 4);
