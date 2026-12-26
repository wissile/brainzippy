import { useEffect, useRef, useSyncExternalStore } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { PlateArt, SnackArt } from "./art";
import { SNACK_NAME } from "./bank";
import { nOf, shareFriends, snackOf } from "./generator";
import { ReadyButton, ResultBadge, useButtonInTray } from "./parts";
import { Critter } from "./Scenes";
import { focusSel, gridFor, plateStore, rescueFocus, useCommon, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Share the Snack: n friends on the picnic blanket, each with an empty plate, and a pile of n + 2 slices. Each tap on a
 * slice puts it on the next empty plate (the one-to-one match is drawn); slices past the last plate land on the
 * blanket beside the plates, where no friend sits. Take back (or Backspace) returns the last slice to the pile. Ready
 * checks how many slices are out.
 *  - first miss: too few → the empty plates get a ring; too many → the slices with no friend get a ✗; the child fixes it
 *  - second miss (model): Rumble puts one slice on each plate, counting along; the child presses the glowing Ready
 */
export function SnackBoard({ st, act, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  const n = nOf(ex);
  const pile = ex.params?.pile ?? n + 2;
  const snack = snackOf(ex);
  const friends = shareFriends(ex);
  const { reducedMotion, canAct, celebrate, speaking } = useCommon(st);
  const inTray = useButtonInTray();
  const root = useRef<HTMLDivElement>(null);
  const c = useSyncExternalStore(plateStore.subscribe, plateStore.get, plateStore.get);
  const placed = c.exId === ex.id ? c.count : 0;
  const model = typeof st.model === "number" ? st.model : null;
  const shown = model !== null ? (st.phase === "feedback" ? Math.max(0, Math.min(model, alongIndex + 1)) : model) : placed;
  const live = canAct && model === null;
  const setCount = (count: number) => plateStore.set({ exId: ex.id, count });
  useEffect(() => {
    if (plateStore.get().exId !== ex.id) setCount(0);
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (model !== null && st.phase === "answering" && placed !== model) setCount(model);
  }, [model, st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  usePublish(ex.id, placed > 0 ? placed : null);
  useFocusOnLoad(st, () => root.current, '[data-testid="slice"]');
  useReadyCue(placed > 0, live, st.attempts, speaking, say, { line: "sd.check", delayMs: 2600, key: String(placed) });

  const add = (keyboard: boolean) => {
    if (!live || placed >= pile) return;
    busy?.();
    audio.play("drop", { gain: 0.6 });
    setCount(placed + 1);
    if (keyboard) window.setTimeout(() => rescueFocus(root.current, '[data-testid="slice"]', '[data-testid="undo"]', '[data-testid="done"]'), 0);
  };
  const takeBack = (keyboard: boolean) => {
    if (!live || placed <= 0) return;
    busy?.();
    audio.play("pickup", { gain: 0.5 });
    setCount(placed - 1);
    if (keyboard && placed - 1 <= 0) window.setTimeout(() => focusSel(root.current, '[data-testid="slice"]'), 0);
  };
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

  const [pileRef, pileBox] = useSize<HTMLDivElement>();
  const [plateRef, plateBox] = useSize<HTMLDivElement>();
  const cells = pile + 1 + (inTray ? 0 : 2);
  const grid = gridFor(cells, pileBox.w - 12, pileBox.h - 12, 96, 8, 64, 4);
  const cols = !inTray && grid.cols < 2 ? 2 : grid.cols;
  const missed = st.hintStage >= 1 && model === null && st.phase === "answering";
  const left = pile - shown;
  const extra = Math.max(0, shown - n);
  const seat = Math.max(40, Math.min(140, Math.floor((plateBox.w - 16) / (n + 1)), Math.floor(plateBox.h * 0.8)));
  const one = SNACK_NAME[snack].one;
  return (
    <div ref={root} className={`sd-board mode-snack ${inTray ? "" : "ready-on-board"} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sd-board" data-form="share" data-count={shown}>
      <div className="sd-scene sd-blanket" ref={plateRef} data-sd-idle="">
        <div className="sd-plates" data-testid="plates" data-n={n} data-on={Math.min(shown, n)} data-extra={extra} style={{ ["--seat" as string]: `${seat}px` }}>
          {friends.map((f, i) => {
            const on = i < shown;
            const ring = missed && !on && shown < n;
            return (
              <span key={f} className={`sd-seat ${on ? "is-on" : ""} ${ring ? "is-ring" : ""} ${model !== null && on ? "is-model" : ""}`} data-testid="plate" data-on={on ? "true" : "false"} aria-hidden="true">
                <Critter friend={f} face={celebrate ? "happy" : "content"} pose={celebrate ? "up" : "relaxed"} />
                <span className="sd-plate"><PlateArt />{on && <span className="sd-plate-snack"><SnackArt snack={snack} /></span>}</span>
                {model !== null && st.phase === "feedback" && i === alongIndex && <span className="sd-count-badge">{`${i + 1}`}</span>}
              </span>
            );
          })}
          <span className={`sd-extras ${extra ? "has-extra" : ""}`} aria-hidden="true">
            {Array.from({ length: extra }, (_, i) => (
              <span key={i} className="sd-extra" data-testid="extra">
                <SnackArt snack={snack} />
                {missed && <ResultBadge ok={false} />}
              </span>
            ))}
          </span>
        </div>
        <p className="sr-only" aria-live="polite">{`${shown === 1 ? `1 ${one}` : `${shown} ${SNACK_NAME[snack].many}`} out for ${n} friends${extra ? `; ${extra} with no friend` : ""}.`}</p>
      </div>
      <div className="sd-bench sd-pile" ref={pileRef}>
        <div className="sd-pilegrid" role="group" aria-label={`The pile of ${SNACK_NAME[snack].many}`} style={{ gridTemplateColumns: `repeat(${cols}, ${grid.cell}px)` }}>
          {Array.from({ length: pile }, (_, i) => {
            if (i >= left) return <span key={i} className="sd-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            return (
              <button
                key={i}
                type="button"
                className="sd-slice"
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="slice"
                data-value={i}
                aria-disabled={!live}
                tabIndex={live ? 0 : -1}
                aria-label={`A ${one}. Give it to the next friend`}
                onClick={(e) => add(e.detail === 0)}
              >
                <SnackArt snack={snack} />
              </button>
            );
          })}
          <button
            type="button"
            className="sd-undo"
            style={{ width: grid.cell, height: grid.cell }}
            data-testid="undo"
            aria-label={`Take a ${one} back to the pile`}
            aria-disabled={!live || placed <= 0}
            tabIndex={live && placed > 0 ? 0 : -1}
            onClick={(e) => takeBack(e.detail === 0)}
          >
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 14 L8 24 L18 34 M8 24 L30 24 Q40 24 40 34" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {!inTray && (
            <span className="sd-ready-cell" style={{ gridColumn: "span 2", height: grid.cell }}>
              <ReadyButton st={st} act={act} compact />
            </span>
          )}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
