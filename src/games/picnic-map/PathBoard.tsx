import { useEffect, useRef, useState } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { LandmarkArt, MapGround, Footprints, ThingArt } from "./art";
import { LM_NAME, lmOf, pathPlan, pathThingOf, startViewOf } from "./generator";
import { cap } from "./parts";
import { focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useFocusOnLoad, usePublish, useReadyCue, useSize, useView } from "./shared";

/**
 * Picture Path: Zephy's map of a corner of the park. Footprints run from Bobbo past two or three landmarks to the lost
 * thing; from level 6 one more landmark sits away from the footprints. Tap the landmark cards in the order Bobbo
 * passes them (each goes into the next numbered footprint slot; tap a filled slot to take it back), then Ready. The
 * tray's switch flips the map AND the cards between Zephy's view from up high and Yonder's view from the ground, so the
 * cards always look like the map. After a miss the right slots stay (✓), the others come back, and a landmark off the
 * path is greyed out.
 */
const DOTS = (n: number) => Array.from({ length: n }, (_, i) => <i key={i} />);

export function PathBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("path needs a sequence answer");
  const { order, pieces } = ex.answer;
  const plan = pathPlan(ex);
  const thing = pathThingOf(ex);
  const view = useView(ex.id, startViewOf(ex));
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [cardsRef, cardsBox] = useSize<HTMLDivElement>();
  const grid = gridFor(pieces.length, cardsBox.w - 12, cardsBox.h - 12, 130, 10);
  const [slots, setSlots] = useState<(string | null)[]>(() => order.map(() => null));
  const [okLocked, setOkLocked] = useState<number[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shownSlots: (string | null)[] = model ? order.map((_, i) => (modelSlice(order, alongIndex, st.phase).length > i ? model[i]! : null)) : slots;
  const act2 = canAct && !locked;
  const lmOfPiece = (id: string) => lmOf(pieces.find((p) => p.id === id)?.art);

  const put = (id: string, keyboard: boolean) => {
    if (!act2 || st.eliminated.includes(id) || slots.includes(id)) return;
    const i = slots.indexOf(null);
    if (i < 0) return;
    busy?.();
    setSlots((s) => s.map((x, k) => (k === i ? id : x)));
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => focusSel(rootRef.current, '[data-testid="card"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
    }
  };
  const takeBack = (i: number) => {
    if (!act2 || okLocked.includes(i) || !slots[i]) return;
    busy?.();
    setSlots((s) => s.map((x, k) => (k === i ? null : x)));
    audio.play("pickup", { gain: 0.5 });
  };
  useAfterMiss(st, (parts) => {
    const ok = order.map((_, i) => i).filter((i) => parts[String(i)]);
    setOkLocked(ok);
    setSlots((s) => s.map((x, i) => (ok.includes(i) ? x : null)));
    focusSoon(() => rootRef.current, '[data-testid="card"]:not([aria-disabled="true"])', '[data-testid="done"]');
  });
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="card"]');
  const complete = slots.every((x) => x !== null);
  usePublish(ex.id, model ? model : complete ? (slots as string[]) : null);
  useReadyCue(complete && !model && canAct, speaking, say);
  const firstFree = pieces.find((p) => !shownSlots.includes(p.id) && !st.eliminated.includes(p.id))?.id;
  const mapLabel = `${view === "sky" ? "Zephy's map, from up high" : "Yonder's view of the park, from the ground"}. The footprints start at Bobbo and go past ${plan.stops.map((s) => `the ${LM_NAME[s.lm]}`).join(", then ")}, to the ${thing}.${plan.off ? ` The ${LM_NAME[plan.off.lm]} is away from the footprints.` : ""}`;
  return (
    <div ref={rootRef} className={`pm-board mode-path ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode="path" data-view={view}>
      <div className="pm-scene pm-map" role="img" aria-label={mapLabel} data-testid="path-map" data-view={view}>
        <MapGround view={view} />
        <Footprints route={plan.route} />
        {[...plan.stops, ...(plan.off ? [plan.off] : [])].map((s) => (
          <span key={s.lm} className="pm-map-lm" style={{ left: `${s.at[0]}%`, top: `${s.at[1]}%` }} aria-hidden="true" data-lm={s.lm}>
            <LandmarkArt lm={s.lm} view={view} />
          </span>
        ))}
        <span className="pm-map-bobbo" style={{ left: `${plan.layout.start[0]}%`, top: `${plan.layout.start[1]}%` }} aria-hidden="true"><Bobbo state="idle" size="100%" /></span>
        <span className={`pm-map-thing ${celebrate ? "is-found" : ""}`} style={{ left: `${plan.layout.end[0]}%`, top: `${plan.layout.end[1]}%` }} aria-hidden="true"><ThingArt thing={thing} /></span>
      </div>
      <div className="pm-bench pm-pathbench">
        <div className="pm-slots" role="group" aria-label="The footprints, in order">
          {shownSlots.map((id, i) => {
            const ok = okLocked.includes(i);
            const canBack = act2 && !!id && !ok;
            return (
              <button
                key={i}
                type="button"
                className={`pm-slot ${id ? "is-full" : ""} ${ok ? "is-ok" : ""} ${model && id ? "is-model" : ""}`}
                data-testid="slot"
                data-value={i}
                aria-disabled={!canBack}
                tabIndex={canBack ? 0 : -1}
                aria-label={`Step ${i + 1}: ${id ? `the ${LM_NAME[lmOfPiece(id)]}${ok ? " (checked)" : ""}` : "empty"}.${canBack ? " Press to take it back" : ""}`}
                onClick={() => takeBack(i)}
              >
                <span className="pm-slot-num" aria-hidden="true">{i + 1}<span className="pm-slot-dots">{DOTS(i + 1)}</span></span>
                {id && <span className="pm-slot-card" aria-hidden="true"><LandmarkArt lm={lmOfPiece(id)} view={view} /></span>}
              </button>
            );
          })}
        </div>
        <div className="pm-cards" ref={cardsRef}>
          <div className="pm-grid" role="group" aria-label="Landmark cards: tap them in the order Bobbo passes them" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
            {pieces.map((p) => {
              if (shownSlots.includes(p.id)) return <span key={p.id} className="pm-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
              const out = st.eliminated.includes(p.id);
              const lm = lmOf(p.art);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pm-pick pm-item pm-card ${out ? "is-out" : ""}`}
                  style={{ width: grid.cell, height: grid.cell }}
                  data-testid="card"
                  data-value={p.id}
                  {...(p.id === firstFree ? { "data-pm-idle": "" } : {})}
                  aria-disabled={!act2 || out}
                  tabIndex={!act2 || out ? -1 : 0}
                  aria-label={`${cap(`the ${LM_NAME[lm]}`)}${out ? ", not on the footprints: tried already" : ""}. Press to put it next`}
                  onClick={(e) => put(p.id, e.detail === 0)}
                >
                  <LandmarkArt lm={lm} view={view} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{`Steps: ${shownSlots.map((id, i) => `${i + 1}, ${id ? `the ${LM_NAME[lmOfPiece(id)]}` : "empty"}`).join("; ")}.`}</p>
    </div>
  );
}
