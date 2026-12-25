import { useEffect, useRef, useSyncExternalStore } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { CoinArt, ToyArt } from "./art";
import { TOY_NAME, nOf, toyOfEx } from "./generator";
import { DotTag, PayButton, ResultBadge, swallowHold, useButtonInTray } from "./parts";
import { counterStore, focusSel, gridFor, rescueFocus, useCommon, useFocusOnLoad, useSize } from "./shared";

/**
 * Penny Pay: a friend brings a toy with a dot tag; the counter has one place beside each dot. Each tap on a penny in
 * the purse moves one penny onto the counter, onto the next dot (the dot gets a ring), so the one-to-one match is drawn.
 * Pennies past the last dot sit in the "no dot" corner of the counter. Take back (or Backspace) moves the last penny
 * back to the purse. The green Pay button (tray) submits how many are on the counter.
 *  - first miss: too few → the dots still without a penny pulse with a ring; too many → the pennies with no dot get a ✗;
 *    the child fixes it (nothing moves by itself)
 *  - second miss (model): Puff puts one penny on each dot, counting aloud; the child presses the glowing Pay
 * The counter count lives in `counterStore`, so the tray's Pay always submits what is drawn.
 */
export function PayBoard({ st, act, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  const n = nOf(ex);
  const purse = ex.params?.purse ?? n + 3;
  const toy = toyOfEx(ex);
  const { reducedMotion, canAct, celebrate } = useCommon(st);
  const inTray = useButtonInTray();
  const root = useRef<HTMLDivElement>(null);
  const c = useSyncExternalStore(counterStore.subscribe, counterStore.get, counterStore.get);
  const placed = c.exId === ex.id ? c.count : 0;
  const model = typeof st.model === "number" ? st.model : null;
  // the worked model: pennies appear one per dot while Puff counts (alongIndex), then stay
  const shown = model !== null ? (st.phase === "feedback" ? Math.max(0, Math.min(model, alongIndex + 1)) : model) : placed;
  const live = canAct && model === null;
  const setCount = (count: number) => counterStore.set({ exId: ex.id, count, undo: 0 });
  useEffect(() => {
    if (counterStore.get().exId !== ex.id) setCount(0);
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (model !== null && st.phase === "answering" && placed !== model) setCount(model);
  }, [model, st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusOnLoad(st, () => root.current, '[data-testid="penny"]');

  const add = (keyboard: boolean) => {
    if (!live || placed >= purse) return;
    busy?.();
    audio.play("drop", { gain: 0.6 });
    setCount(placed + 1);
    if (keyboard) window.setTimeout(() => rescueFocus(root.current, '[data-testid="penny"]', '[data-testid="undo"]', '[data-testid="done"]'), 0);
  };
  const takeBack = (keyboard: boolean) => {
    if (!live || placed <= 0) return;
    busy?.();
    audio.play("pickup", { gain: 0.5 });
    setCount(placed - 1);
    if (keyboard && placed - 1 <= 0) window.setTimeout(() => focusSel(root.current, '[data-testid="penny"]'), 0);
  };
  // Backspace takes the last penny back (keyboard users), as the spec asks
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Backspace" || !live) return;
      const a = document.activeElement as HTMLElement | null;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return;
      e.preventDefault();
      takeBack(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [purseRef, purseBox] = useSize<HTMLDivElement>();
  // on short landscape screens Pay sits in the purse grid, two cells wide, after the pennies (QA H1)
  const fit = gridFor(purse + (inTray ? 0 : 2), purseBox.w - 10, purseBox.h - 10, 92, inTray ? 6 : 4);
  const grid = !inTray && fit.cols < 2 ? { cols: 2, cell: fit.cell } : fit;
  const missed = st.hintStage >= 1 && model === null && st.phase === "answering";
  const left = purse - shown;
  const extra = Math.max(0, shown - n);
  const dotsLabel = n === 1 ? "1 dot" : `${n} dots`;
  return (
    <div ref={root} className={`ps-board mode-pay ${inTray ? "" : "pay-in-purse"} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode="pay" data-count={shown}>
      <div className="ps-scene ps-counter-scene">
        <div className="ps-pay-toy">
          <span className="ps-pay-toyart" aria-hidden="true"><ToyArt toy={toy} /></span>
          <button
            type="button"
            className="ps-tagbtn"
            data-testid="tag"
            aria-label={`The ${TOY_NAME[toy]}'s price tag: ${dotsLabel}. Hear it`}
            onClick={() => {
              busy?.();
              void say?.(n === 1 ? "ps.tag.one" : "ps.tag", n === 1 ? {} : { n });
            }}
          >
            <DotTag n={n} />
          </button>
          <button
            type="button"
            className="ps-undo"
            data-testid="undo"
            aria-label="Take a penny back to the purse"
            aria-disabled={!live || placed <= 0}
            tabIndex={live && placed > 0 ? 0 : -1}
            onClick={(e) => takeBack(e.detail === 0)}
          >
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 14 L8 24 L18 34 M8 24 L30 24 Q40 24 40 34" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <div className="ps-counter" data-testid="counter" data-dots={n} data-on={Math.min(shown, n)} data-extra={extra} data-ps-idle="">
          <div className="ps-spots">
            {Array.from({ length: n }, (_, i) => {
              const on = i < shown;
              const ring = missed && !on && shown < n;
              const isModel = model !== null && on;
              return (
                <span key={i} className={`ps-spot ${on ? "is-on" : ""} ${ring ? "is-ring" : ""} ${isModel ? "is-model" : ""}`} data-testid="spot" data-on={on ? "true" : "false"} aria-hidden="true">
                  <span className="ps-spot-dot" />
                  {on && <span className="ps-spot-penny"><CoinArt coin="penny" /></span>}
                  {model !== null && st.phase === "feedback" && i === alongIndex && <span className="ps-count-badge">{i + 1}</span>}
                </span>
              );
            })}
          </div>
          {purse > n && (
            <div className={`ps-nodot ${extra ? "has-extra" : ""}`} aria-hidden="true">
              {Array.from({ length: extra }, (_, i) => (
                <span key={i} className={`ps-spot is-on is-extra ${missed ? "is-bad" : ""}`} data-testid="extra">
                  <span className="ps-spot-penny"><CoinArt coin="penny" /></span>
                  {missed && <ResultBadge ok={false} />}
                </span>
              ))}
            </div>
          )}

        </div>
        <p className="sr-only" aria-live="polite">{`${shown === 1 ? "1 penny" : `${shown} pennies`} on the counter for ${dotsLabel}${extra ? `, ${extra === 1 ? "1 penny has" : `${extra} pennies have`} no dot` : ""}.`}</p>
      </div>
      <div className="ps-bench ps-purse" ref={purseRef}>
        <div className="ps-grid" role="group" aria-label="The purse of play pennies" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {Array.from({ length: purse }, (_, i) => {
            if (i >= left) return <span key={i} className="ps-slot-ring is-round" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            return (
              <button
                key={i}
                type="button"
                className="ps-penny"
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="penny"
                data-value={i}
                {...(ex.tutorial && i === 0 ? { "data-ps-tutorial": "" } : {})}
                aria-disabled={!live}
                tabIndex={live ? 0 : -1}
                aria-label="Penny. Put it on the counter"
                onClick={(e) => {
                  if (swallowHold(String(i))) return;
                  add(e.detail === 0);
                }}
              >
                <CoinArt coin="penny" />
              </button>
            );
          })}
          {!inTray && (
            <span className="ps-purse-pay" style={{ gridColumn: "span 2", height: grid.cell }}>
              <PayButton st={st} act={act} />
            </span>
          )}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
