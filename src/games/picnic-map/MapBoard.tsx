import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { LandmarkArt, MapGround, ThingArt } from "./art";
import { LM_NAME, MAP_SPOTS, lmOf, mapQuad, startViewOf, thingOf } from "./generator";
import { clueVars } from "./logic";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, useFocusOnLoad, usePublish, useReadyCue, useSize, useView, viewStore } from "./shared";

/**
 * Picnic Map (finale): the child makes the park map. The map shows three or four park places (tree, pond, slide,
 * sandpit, picnic table); the found picnic things wait on the bench. Tapping a thing picks it up AND says its clue
 * ("The ball goes next to the pond.") through the runner's `say` (captioned, never talked over); then tap the place
 * (or drag the thing there; keyboard: Enter, Enter). One place is a spare, so the last thing is never placed by
 * elimination. The tray's switch flips the map between Yonder's view from the ground and Zephy's view from up high;
 * a finished map is always shown from up high. Places are ≥ 64 px, one per quarter of the map, never overlapping.
 */
export function MapBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("map needs a match answer");
  const { items, targets } = ex.answer;
  const view = useView(ex.id, startViewOf(ex));
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [mapRef, map] = useSize<HTMLDivElement>();
  const spot = Math.max(64, Math.min(160, Math.round(Math.min(map.w, map.h) * 0.38)));
  const [shelfRef, shelf] = useSize<HTMLDivElement>();
  const grid = gridFor(items.length, shelf.w - 12, shelf.h - 12, 140, 10);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(items.map((it) => it.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const act2 = canAct && !locked;
  // the finished map is Zephy's map
  useEffect(() => {
    if (celebrate && viewStore.get().view !== "sky") viewStore.set({ exId: ex.id, view: "sky" });
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

  const thingName = (id: string) => thingOf(items.find((x) => x.id === id)?.art);
  const place = (id: string, target: string, keyboard = false) => {
    if (!act2 || okLocked.includes(id)) return;
    busy?.();
    setAssign((a) => ({ ...a, [id]: target }));
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => {
        const now = document.activeElement;
        if (!now || now === document.body || !now.isConnected || now.getAttribute("data-testid") === "place") focusSel(rootRef.current, '[data-testid="toy"]:not([aria-disabled="true"])', '[data-testid="done"]');
      }, 0);
    }
  };
  const takeBack = (target: string) => {
    if (!act2) return;
    const last = Object.keys(assign).filter((id) => assign[id] === target && !okLocked.includes(id)).pop();
    if (!last) return;
    busy?.();
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
  };
  const dragId = useRef<string | null>(null);
  const sayClue = (id: string) => {
    const vars = clueVars(ex, id);
    if (vars) void (say ? say("pm.clue", vars) : audio.speak("pm.clue", vars));
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("place:")) place(id, target.slice(6));
  }, () => {
    // a drag that starts also says the clue (a child who drags never taps)
    busy?.();
    if (dragId.current) sayClue(dragId.current);
  });
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => parts[k])));
    focusSoon(() => rootRef.current, '[data-testid="toy"]', '[data-testid="done"]');
  });
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="toy"]');
  const complete = items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model && canAct, speaking, say);
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`pm-board mode-map ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode="map" data-view={view}>
      <div className="pm-scene pm-map pm-bigmap" data-testid="picnic-map" data-view={view}>
        <MapGround view={view} />
        <div className="pm-map-spots" ref={mapRef} role="group" aria-label={view === "sky" ? "The park map, from up high" : "The park, from the ground"}>
          {targets.map((t) => {
            const lm = lmOf(t.art);
            // one per quarter; in a short, wide map (a phone on its side) the quarters become one row, in the same order
            const q = mapQuad(ex, lm);
            const row = map.h < spot * 2 + 16 && map.w >= spot * 4 + 40;
            const [x, y] = row ? [12.5 + q * 25, 50] : MAP_SPOTS[q]!;
            const left = Math.max(spot / 2, Math.min(map.w - spot / 2, (x / 100) * map.w));
            const top = Math.max(spot / 2, Math.min(map.h - spot / 2, (y / 100) * map.h));
            const inside = items.filter((it) => shown[it.id] === t.id);
            const canTakeBack = act2 && inside.some((it) => !okLocked.includes(it.id));
            const live = act2 && (!!selected || canTakeBack);
            return (
              <button
                key={t.id}
                type="button"
                className={`pm-place pm-mapspot ${hot === `place:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate && inside.length ? "is-right" : ""}`}
                style={{ width: spot, height: spot, left: left - spot / 2, top: top - spot / 2 }}
                data-testid="place"
                data-value={t.id}
                data-pm-drop={`place:${t.id}`}
                aria-disabled={!act2}
                tabIndex={live ? 0 : -1}
                aria-label={`Next to the ${LM_NAME[lm]}, ${inside.length ? `with the ${inside.map((it) => `${thingName(it.id)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", ")}` : "empty"}.${selected && act2 ? " Press to put it here" : canTakeBack ? " Press to take the last one back" : ""}`}
                onClick={(e) => {
                  if (ignoreClick(e)) return;
                  if (selected) place(selected, t.id, e.detail === 0);
                  else takeBack(t.id);
                }}
              >
                <span className="pm-mapspot-art" aria-hidden="true"><LandmarkArt lm={lm} view={view} /></span>
                <span className="pm-mapspot-in" aria-hidden="true">
                  {inside.map((it) => (
                    <span key={it.id} className={`pm-chip ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="posted" data-value={it.id}>
                      <ThingArt thing={thingOf(it.art)} />
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pm-bench" ref={shelfRef}>
        <div className="pm-grid" role="group" aria-label="Found picnic things: tap one to hear where it goes" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="pm-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            const name = thingName(it.id);
            return (
              <button
                key={it.id}
                type="button"
                className={`pm-item pm-toy ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="toy"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-pm-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={selected === it.id ? `The ${name}, picked up. Now choose its place on the map` : `The ${name}${back ? ", came back to try again" : ""}. Press to pick it up and hear where it goes`}
                onPointerDown={(e) => {
                  dragId.current = it.id;
                  start(e, it.id);
                }}
                onClick={(e) => {
                  if (ignoreClick(e) || !act2) return;
                  window.clearTimeout(nextFocus.current);
                  busy?.();
                  const picking = selected !== it.id;
                  setSelected(picking ? it.id : null);
                  audio.play("pickup", { gain: 0.5 });
                  if (picking) sayClue(it.id);
                  if (e.detail === 0) focusSel(rootRef.current, '[data-testid="place"]');
                }}
              >
                <ThingArt thing={name} />
                <span className="pm-ear" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `Next to the ${LM_NAME[lmOf(t.art)]}: ${items.filter((it) => shown[it.id] === t.id).map((it) => thingName(it.id)).join(", ") || "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} size={grid.cell}>{dragged && <ThingArt thing={thingOf(dragged.art)} />}</Ghost>
    </div>
  );
}

