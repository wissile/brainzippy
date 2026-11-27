import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { HatArt, RainCloud } from "./art";
import { HAT_NAME, WATERPROOF, hatOf, type HatMat } from "./generator";
import { Pick, Surprise, useMissFocus, useTestedPicks } from "./parts";
import { focusSel, gridFor, useAfterMiss, useCommon, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Rain Hat Shop — Bobbo needs a hat for the Puddle Parade, and a little rain cloud is the test.
 *  hat:  2–3 hats of different materials; pick the one that keeps Bobbo dry. The picked hat goes on Bobbo and the
 *        rain tests it: rain runs off plastic and rubber; paper (also shiny paper) and wool soak it up; it drips
 *        through the gaps in straw. A soggy hat stays soggy on its button.
 *  hats: four hats, tap every one that keeps him dry (1 or 2 do), then Ready (set). After Ready the rain tests the
 *        picked hats; first miss keeps the right picks (✓) and drops the others; the model lights the dry hats in turn.
 */
const RESULT = (m: HatMat) => (WATERPROOF[m] ? "the rain runs off, Bobbo stays dry" : m === "straw" ? "the rain drips through the gaps" : "it soaks up the rain and goes soggy");
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function RainTest({ mat }: { mat: HatMat | null }) {
  const soggy = mat !== null && !WATERPROOF[mat];
  return (
    <span className="sl-raintest" aria-hidden="true">
      <span className="sl-raincloud"><RainCloud raining={mat !== null} /></span>
      <span className="sl-bobbo">
        <Bobbo state={mat === null ? "idle" : soggy ? "retry" : "celebrating"} size="100%" />
        {mat && <span className="sl-onhead" data-testid="worn-hat" data-mat={mat}><HatArt mat={mat} soggy={soggy} dry={!soggy} /></span>}
      </span>
    </span>
  );
}

export function HatBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("hat needs a choice answer");
  const { options } = ex.answer;
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const picked = useTestedPicks(st);
  const last = picked.at(-1);
  const lastMat = last ? hatOf(options.find((o) => o.id === last)?.art) : null;
  const [shopRef, shop] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, shop.w - 12, shop.h - 12, 170, 10);
  return (
    <div ref={root} className={`sl-board mode-hat ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="hat">
      <div className="sl-scene sl-rainbox" role="img" aria-label={lastMat ? `Bobbo in the ${HAT_NAME[lastMat]} under the rain cloud: ${RESULT(lastMat)}.` : "Bobbo waits under a little rain cloud, with no hat."}>
        <RainTest mat={lastMat} />
        <Surprise st={st} />
      </div>
      <div className="sl-bench" ref={shopRef} data-sl-idle="">
        <div className="sl-grid" role="group" aria-label="Hats in the shop" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const m = hatOf(o.art);
            const tried = picked.includes(o.id);
            return (
              <Pick key={o.id} st={st} act={act} id={o.id} className="sl-item sl-hatbtn" style={{ width: grid.cell, height: grid.cell }} label={`${cap(HAT_NAME[m])}. Try it on Bobbo`} tested={tried ? `tested: ${RESULT(m)}` : undefined}>
                <HatArt mat={m} soggy={tried && !WATERPROOF[m]} />
              </Pick>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{lastMat ? `Pitter-patter! The ${HAT_NAME[lastMat]}: ${RESULT(lastMat)}.` : ""}</p>
    </div>
  );
}

export function HatsBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("hats needs a set answer");
  const { options, correct } = ex.answer;
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [shopRef, shop] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, shop.w - 12, shop.h - 12, 170, 10);
  const [sel, setSel] = useState<string[]>([]);
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  // worked example: the dry hats light up one by one, then stay lit
  const lit = model ? (st.phase === "feedback" && alongIndex >= 0 ? correct.slice(0, alongIndex + 1) : st.phase === "feedback" ? [] : correct) : [];
  const shown = model ? lit : sel;
  const act2 = canAct && !locked;
  // what the rain has tested: the hats picked at the last Ready (shown while the result plays and after a miss)
  const tested = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : [];
  useAfterMiss(st, (parts) => {
    const ok = Object.keys(parts).filter((id) => parts[id]);
    setOkLocked(ok);
    setSel(ok);
    window.setTimeout(() => {
      const a = document.activeElement;
      if (!a || a === document.body || rootRef.current?.contains(a) || a.closest(".tray")) focusSel(rootRef.current, '[data-testid="choice"]:not([aria-disabled="true"]):not(.is-ok)', '[data-testid="done"]');
    }, 0);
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
    <div ref={rootRef} className={`sl-board mode-hats ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="hats">
      <div className="sl-rainstrip" aria-hidden="true">
        <span className="sl-raincloud"><RainCloud raining={tested.length > 0 && st.phase === "feedback"} /></span>
      </div>
      <div className="sl-bench" ref={shopRef} data-sl-idle="">
        <div className="sl-grid" role="group" aria-label="Hats in the shop: choose every hat that keeps Bobbo dry" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const m = hatOf(o.art);
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = okLocked.includes(o.id);
            const wasTested = tested.includes(o.id) && (st.phase === "feedback" || out || ok || celebrate);
            const isModel = !!model && lit.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                className={`sl-pick sl-item sl-hatbtn ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isModel ? "is-model" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || out || ok}
                tabIndex={out || ok || !act2 ? -1 : 0}
                aria-label={`${cap(HAT_NAME[m])}${on ? ", chosen" : ""}${ok ? ", checked: it keeps him dry" : ""}${out ? `, tested: ${RESULT(m)}` : ""}. ${on ? "Press to put it back" : "Press to choose it"}`}
                onClick={() => toggle(o.id)}
              >
                <HatArt mat={m} soggy={wasTested && !WATERPROOF[m]} dry={wasTested && WATERPROOF[m]} />
                {on && !out && !ok && <span className="sl-tick" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested.length && st.phase !== "answering" ? `Pitter-patter! ${tested.map((id) => { const m = hatOf(options.find((o) => o.id === id)?.art); return `The ${HAT_NAME[m]}: ${RESULT(m)}.`; }).join(" ")}` : `${sel.length} ${sel.length === 1 ? "hat" : "hats"} chosen.`}</p>
    </div>
  );
}
