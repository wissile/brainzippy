import { useEffect, useRef, useState } from "react";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { AnimalArt, FamilyHomeArt } from "./art";
import { ANIMAL_NAME, BABIES_WORD, BABY_OF, FAMILY_HOME, familyOf } from "./generator";
import { numberLine } from "./logic";
import { Pick, useMissFocus } from "./parts";
import { focusSel, gridFor, useAfterMiss, useCommon, useSize } from "./shared";

/**
 * Family Roll Call (finale): the family is home. Tap each baby to count it (it hops, shows its number, and the number
 * is said and captioned), then tap how many in the tray (RollTray): three numbers in counting order, each with its dots
 * (the tray row keeps the whole board for the babies, so seven 64 px babies fit even on a phone on its side). A counted
 * baby is no longer a Tab stop: keyboard focus moves on to the next baby, then to the numbers. After a miss the
 * counting starts again; the worked model counts the babies one by one (each number said and captioned), and only then
 * does the right number glow.
 */
const DOTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 50], [70, 50]],
  3: [[25, 50], [50, 50], [75, 50]],
  4: [[32, 32], [68, 32], [32, 68], [68, 68]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
  7: [[30, 24], [70, 24], [30, 50], [50, 50], [70, 50], [30, 76], [70, 76]],
  8: [[30, 22], [70, 22], [30, 41], [70, 41], [30, 59], [70, 59], [30, 78], [70, 78]],
  9: [[25, 25], [50, 25], [75, 25], [25, 50], [50, 50], [75, 50], [25, 75], [50, 75], [75, 75]],
};
export const Dots = ({ n }: { n: number }) => (
  <svg viewBox="0 0 100 100" className="rh-dots" aria-hidden="true">
    {(DOTS[n] ?? []).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#2B2140" />)}
  </svg>
);

export function RollBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "number") throw new Error("roll needs a number answer");
  const n = ex.answer.value;
  const family = familyOf(ex);
  const baby = BABY_OF[family];
  const { reducedMotion, canAct, celebrate } = useCommon(st);
  const root = useMissFocus(st, '[data-testid="baby"]');
  const [counted, setCounted] = useState<number[]>([]);
  const [fieldRef, field] = useSize<HTMLDivElement>();
  const grid = gridFor(n, field.w - 8, field.h - 8, 120, 8);
  useAfterMiss(st, () => setCounted([]));
  const modelOn = st.model !== null || (st.phase === "feedback" && alongIndex >= 0 && st.hintStage === 2);
  const numberOf = (i: number): number | null => {
    if (modelOn && alongIndex >= 0) return i <= alongIndex ? i + 1 : null;
    if (modelOn && st.model !== null && st.phase === "answering") return i + 1;
    const k = counted.indexOf(i);
    return k >= 0 ? k + 1 : null;
  };
  const speakNumber = (k: number) => void (say ? say(numberLine(k)) : audio.speak(numberLine(k)));
  // the worked model: say (and caption) each number as the runner walks through the babies
  const saidAlong = useRef(-1);
  useEffect(() => {
    if (st.phase !== "feedback" || alongIndex < 0 || alongIndex === saidAlong.current) return;
    saidAlong.current = alongIndex;
    speakNumber(alongIndex + 1);
  }, [alongIndex, st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (alongIndex < 0) saidAlong.current = -1;
  }, [alongIndex]);
  const tap = (i: number, keyboard: boolean) => {
    if (!canAct || st.model !== null || counted.includes(i)) return;
    busy?.();
    const next = [...counted, i];
    setCounted(next);
    audio.play("count", { gain: 0.6 });
    speakNumber(next.length);
    // keyboard: the counted baby stops being a Tab stop, so focus moves on (next baby, then the numbers)
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="baby"][data-counted="false"]', '.rh-numbers [data-testid="choice"]'), 0);
  };
  const babyName = ANIMAL_NAME[baby];
  return (
    <div ref={root} className={`rh-board mode-roll ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rh-board" data-mode="roll" data-family={family}>
      <div className="rh-scene rh-rollscene">
        <span className="rh-famhome-bg" aria-hidden="true"><FamilyHomeArt family={family} /></span>
        <span className="rh-grownup" role="img" aria-label={`The grown-up ${ANIMAL_NAME[family]} at the ${FAMILY_HOME[family]}`}><AnimalArt animal={family} /></span>
        <div className="rh-babies" ref={fieldRef} data-rh-idle="">
          <div className="rh-grid" role="group" aria-label={`The ${BABIES_WORD[family]}: tap each one to count`} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
            {Array.from({ length: n }, (_, i) => {
              const num = numberOf(i);
              return (
                <button
                  key={i}
                  type="button"
                  className={`rh-baby ${num !== null ? "is-counted" : ""} ${modelOn && num !== null ? "is-model" : ""}`}
                  style={{ width: grid.cell, height: grid.cell }}
                  data-testid="baby"
                  data-counted={num !== null}
                  aria-disabled={!canAct || st.model !== null || num !== null}
                  tabIndex={!canAct || st.model !== null || num !== null ? -1 : 0}
                  aria-label={num !== null ? `${babyName[0]!.toUpperCase()}${babyName.slice(1)}, counted: ${num}` : `${babyName[0]!.toUpperCase()}${babyName.slice(1)}. Press to count it`}
                  onClick={(e) => tap(i, e.detail === 0)}
                >
                  <AnimalArt animal={baby} />
                  {num !== null && <span className="rh-count" aria-hidden="true">{num}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{counted.length ? `Counted ${counted.length}.` : ""}</p>
    </div>
  );
}

/**
 * The roll call's answer row, in the tray under the board: three numbers in counting order, each with its dots. The
 * modelled number glows only once the worked count has finished (not while the babies are still being counted).
 */
export function RollTray({ st, act }: BoardProps) {
  const { reducedMotion } = useApp();
  const ex = st.exercise;
  if (ex.answer.kind !== "number") return <div className="choice-tray placeholder" aria-hidden="true" />;
  const choices = ex.answer.choices ?? [ex.answer.value];
  return (
    <div className={`choice-tray rh-numbers ${reducedMotion ? "still" : ""}`} role="group" aria-label={`How many ${BABIES_WORD[familyOf(ex)]}?`}>
      {choices.map((c) => (
        <Pick key={c} st={st} act={act} id={c} className="rh-num" label={`${c} ${c === 1 ? "baby" : "babies"}`} modelOn={st.phase === "answering"}>
          <span className="rh-num-digit" aria-hidden="true">{c}</span>
          <Dots n={c} />
        </Pick>
      ))}
    </div>
  );
}
