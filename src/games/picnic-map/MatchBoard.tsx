import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { OptionArt } from "./art";
import { GOER_NAME, LM_NAME, PLACE_NAME, goOf, lmOf, modeOf, placeOf } from "./generator";
import { cap } from "./parts";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Match inner games: carry each picture to where it belongs, by drag, by tap-tap (tap the picture, then the place) or
 * by keyboard (Enter on the picture, Enter on the place), then press Ready.
 *  views: park things seen from the ground → how they look from up high (one spare top view: no elimination)
 *  sort:  four travellers → land, water or sky (a place may hold two, or none)
 * Tapping a place with nothing picked up takes its last picture back. After a miss the right ones stay (✓) and the
 * others come back to the bench.
 */
const itemName = (mode: string, art: string | undefined) => (mode === "views" ? `the ${LM_NAME[lmOf(art)]} from the ground` : `the ${GOER_NAME[goOf(art)]}`);
const targetName = (mode: string, t: { id: string; art?: string }) => (mode === "views" ? `the ${LM_NAME[lmOf(t.art)]} from up high` : PLACE_NAME[placeOf(t.art)] === "sky" ? "the sky" : `the ${PLACE_NAME[placeOf(t.art)]}`);

export function MatchBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("match board needs a match answer");
  const { items, targets } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [shelfRef, shelf] = useSize<HTMLDivElement>();
  const grid = gridFor(items.length, shelf.w - 12, shelf.h - 12, 150, 10);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(items.map((it) => it.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const act2 = canAct && !locked;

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
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("place:")) place(id, target.slice(6));
  }, busy);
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
  const groupLabel = mode === "views" ? "From up high: the tops of park things" : "Land, water and sky";
  const benchLabel = mode === "views" ? "From the ground: park things to match" : "Things to sort";
  return (
    <div ref={rootRef} className={`pm-board mode-match mode-${mode} n-${targets.length} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode={mode}>
      <div className="pm-places" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${targets.length}, minmax(0, 1fr))` }}>
        {targets.map((t) => {
          const inside = items.filter((it) => shown[it.id] === t.id);
          const canTakeBack = act2 && inside.some((it) => !okLocked.includes(it.id));
          const live = act2 && (!!selected || canTakeBack);
          const tName = targetName(mode, t);
          return (
            <button
              key={t.id}
              type="button"
              className={`pm-place is-${mode} ${mode === "sort" ? `is-${t.id}` : ""} ${hot === `place:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
              data-testid="place"
              data-value={t.id}
              data-pm-drop={`place:${t.id}`}
              aria-disabled={!act2}
              tabIndex={live ? 0 : -1}
              aria-label={`${cap(tName)}, ${inside.length ? `with ${inside.map((it) => `${itemName(mode, it.art)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", ")}` : "empty"}.${selected && act2 ? " Press to bring it here" : canTakeBack ? " Press to take the last one back" : ""}`}
              onClick={(e) => {
                if (ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="pm-place-art" aria-hidden="true"><OptionArt art={t.art} /></span>
              <span className="pm-place-in" aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`pm-chip ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="posted" data-value={it.id}>
                    <OptionArt art={it.art} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="pm-bench" ref={shelfRef}>
        <div className="pm-grid" role="group" aria-label={benchLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="pm-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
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
                aria-label={selected === it.id ? `${cap(itemName(mode, it.art))}, picked up. Now choose where it goes` : `${cap(itemName(mode, it.art))}${back ? ", came back to try again" : ""}. Press to pick it up`}
                onPointerDown={(e) => start(e, it.id)}
                onClick={(e) => {
                  if (ignoreClick(e) || !act2) return;
                  window.clearTimeout(nextFocus.current);
                  busy?.();
                  setSelected((s) => (s === it.id ? null : it.id));
                  audio.play("pickup", { gain: 0.5 });
                  if (e.detail === 0) focusSel(rootRef.current, '[data-testid="place"]');
                }}
              >
                <OptionArt art={it.art} />
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${cap(targetName(mode, t))}: ${items.filter((it) => shown[it.id] === t.id).map((it) => itemName(mode, it.art)).join(", ") || "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} size={grid.cell}>{dragged && <OptionArt art={dragged.art} />}</Ghost>
    </div>
  );
}
