import { useEffect, useMemo, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import { Gloop, Hoot, Rumble, Zuzu } from "../../characters/Crew";
import { Bobbo } from "../../characters/Bobbo";
import type { MascotState } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { CoinArt, PurseArt, TillArt } from "./art";
import { FRIEND_NAME, friendOf, layoutOf, modeOf, nOf, type Friend } from "./generator";
import { countPlacement } from "./layout";
import { NumberFace, Pick, useMissFocus } from "./parts";
import { focusSel, gridFor, touchStore, useCommon, useFocusOnLoad, useSize } from "./shared";

/**
 * Counting pennies: a friend's open purse (level 0) and Closing Time (the finale: the till tipped onto the counter).
 * Touch each penny once: it gets a ring and its number (1, 2, 3…), says the number, and leaves the Tab order. Then
 * choose one of three number cards (numeral and dots). The cards can be chosen at any time; the first-miss clue tells
 * "not every penny touched yet" from "every penny touched, the last number tells how many" (touchStore → logic.hintFor).
 * Second miss: Puff touches each penny in turn, counting aloud, and the right card glows.
 * Layouts: in a row (levels 0–4), two rows (5–6), scattered over the counter (7).
 */
export const FRIEND_ART: Record<Friend, (p: { size?: number | string; state?: MascotState }) => React.JSX.Element> = {
  bobbo: ({ size, state = "idle" }) => <Bobbo state={state} size={size} />,
  zuzu: (p) => <Zuzu {...p} />,
  gloop: (p) => <Gloop {...p} />,
  hoot: (p) => <Hoot {...p} />,
  rumble: (p) => <Rumble {...p} />,
};

export function CountBoard({ st, act, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "number" || !ex.answer.choices) throw new Error("count needs number cards");
  const choices = ex.answer.choices;
  const n = nOf(ex);
  const mode = modeOf(ex);
  const layout = layoutOf(ex);
  const friend = friendOf(ex);
  const { reducedMotion, canAct, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const [order, setOrder] = useState<number[]>([]);
  useEffect(() => setOrder([]), [ex.id]);
  useEffect(() => touchStore.set({ exId: ex.id, touched: order.length }), [ex.id, order.length]);
  useFocusOnLoad(st, () => root.current, '[data-testid="count"]', '[data-testid="choice"]');
  const modelling = st.model !== null;
  const counting = modelling && st.phase === "feedback";
  const cardsOn = !modelling || st.phase === "answering";
  const [fieldRef, field] = useSize<HTMLDivElement>();
  const [cardsRef, cards] = useSize<HTMLDivElement>();
  const cardGrid = gridFor(3, cards.w - 16, cards.h - 16, 150, 12);

  // where each penny sits: its own cell of a grid sized from the real field, so pennies never overlap; reading order (QA H3, M3)
  const place = useMemo(() => countPlacement(n, layout, field.w, field.h, ex.seed), [n, layout, field.w, field.h, ex.seed]);
  const size = place.size;
  // keyboard: the runner focuses the first number card on load; on a counting board the first thing to do is touch a
  // penny, so focus moves to the first penny (only when focus is on one of this board's cards, i.e. a keyboard user; QA M2)
  const startFocus = useRef("");
  useEffect(() => {
    if (st.phase !== "answering" || startFocus.current === ex.id) return;
    startFocus.current = ex.id;
    // only the runner's own automatic focus is redirected: once the child presses a key or the pointer (e.g. Tabs onto a
    // card on purpose), nothing moves focus any more
    let acted = false;
    const stop = () => { acted = true; };
    window.addEventListener("keydown", stop, true);
    window.addEventListener("pointerdown", stop, true);
    const timers = [90, 250, 600, 1200].map((ms) => window.setTimeout(() => {
      const a = document.activeElement as HTMLElement | null;
      if (acted || !a || a.dataset.testid !== "choice" || !root.current?.contains(a) || order.length) return;
      root.current.querySelector<HTMLElement>('[data-testid="count"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    }, ms));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("keydown", stop, true);
      window.removeEventListener("pointerdown", stop, true);
    };
  }, [ex.id, st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const touch = (i: number, keyboard: boolean) => {
    if (!canAct || modelling || order.includes(i)) return;
    busy?.();
    const k = order.length + 1;
    setOrder((o) => [...o, i]);
    audio.play("count", { gain: 0.6 });
    audio.sayNumber(k);
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="count"]:not([aria-disabled="true"])', '[data-testid="choice"]'), 0);
  };
  const scene = mode === "purse"
    ? `${FRIEND_NAME[friend]}'s purse is open on the counter.`
    : "Closing time: the pennies from the cash register are tipped onto the counter.";
  const Friend = FRIEND_ART[friend];
  return (
    <div ref={root} className={`ps-board mode-count is-${mode} layout-${layout} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode={mode} data-touched={order.length}>
      <div className={`ps-scene ps-count-scene ${mode === "purse" ? "is-purse" : "is-till"}`}>
        {mode === "purse" ? (
          <>
            <span className="ps-count-friend" aria-hidden="true"><Friend size="100%" state={celebrate ? "celebrating" : "idle"} /></span>
          </>
        ) : (
          <span className="ps-count-till" aria-hidden="true"><TillArt /></span>
        )}
        <div className="ps-count-field" ref={fieldRef} data-ps-idle="">
          {mode === "purse" && <span className="ps-count-purse" aria-hidden="true"><PurseArt /></span>}
          {place.spots.map((p, i) => {
            const k = order.indexOf(i);
            const modelK = counting ? (i <= alongIndex ? i + 1 : 0) : modelling ? i + 1 : 0;
            const num = modelling ? modelK : k >= 0 ? k + 1 : 0;
            const done = k >= 0 || modelling;
            return (
              <button
                key={i}
                type="button"
                className={`ps-countpenny ${done ? "is-touched" : ""} ${modelling && modelK ? "is-model" : ""}`}
                style={{ left: p.x, top: p.y, width: size, height: size }}
                data-testid="count"
                data-value={i}
                data-touched={done ? "true" : "false"}
                aria-disabled={!canAct || done}
                tabIndex={canAct && !done ? 0 : -1}
                aria-label={done ? `Penny ${num || ""}, counted` : "Penny. Touch it to count it"}
                onClick={(e) => touch(i, e.detail === 0)}
              >
                <CoinArt coin="penny" />
                {num > 0 && <span className="ps-count-badge" aria-hidden="true">{num}</span>}
              </button>
            );
          })}
        </div>
        <p className="sr-only" aria-live="polite">{order.length ? `${order.length} counted.` : ""}</p>
      </div>
      <div className="ps-bench ps-cards" ref={cardsRef}>
        <div className="ps-grid is-cards" style={{ gridTemplateColumns: `repeat(${cardGrid.cols}, ${cardGrid.cell}px)`, ["--card" as string]: `${cardGrid.cell}px` }} role="group" aria-label="How many pennies? Number cards">
          {choices.map((c) => (
            <Pick
              key={c}
              st={st}
              act={act}
              id={c}
              className="ps-card" style={{ width: cardGrid.cell, height: cardGrid.cell }}
              label={`${c}. Choose ${c}`}
              modelOn={cardsOn}
              onHold={say ? () => void say(`number.${c}`) : undefined}
            >
              <NumberFace n={c} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{`${scene} ${ex.a11yDescription}`}</p>
    </div>
  );
}
