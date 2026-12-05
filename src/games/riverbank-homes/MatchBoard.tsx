import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { OptionArt } from "./art";
import { ANIMAL_NAME, HOME_NAME, animalOf, homeOf, modeOf } from "./generator";
import { cap } from "./parts";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Match inner games: carry each animal (or baby) to where it belongs, by drag, by tap-tap (tap the animal, then the
 * place) or by keyboard (Enter on the animal, Enter on the place), then press Ready.
 *  homes:    lost animals → their homes (one home each)          (Home Sweet Home)
 *  families: babies → their grown-ups (one grown-up each)         (Who's My Grown-Up?)
 *  sort:     animals → the sunny day side or the moonlit night side (Day or Night)
 * Tapping a place with nothing picked up takes its last animal back. After a miss, the right ones stay (✓) and the
 * others come back to the bank.
 */
const nameOf = (art: string | undefined) => ANIMAL_NAME[animalOf(art)];
const targetName = (mode: string, t: { id: string; art?: string }) =>
  mode === "homes" ? `the ${HOME_NAME[homeOf(t.art)]}` : mode === "sort" ? (t.id === "day" ? "the sunny day side" : "the moonlit night side") : `the grown-up ${ANIMAL_NAME[animalOf(t.art)]}`;

export function MatchBoard({ st, alongIndex, busy }: BoardProps) {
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
  const complete = items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model && canAct, speaking);
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;
  const groupLabel = mode === "homes" ? "Homes on the riverbank" : mode === "sort" ? "Day side and night side" : "Grown-ups waiting";
  const benchLabel = mode === "families" ? "Babies to bring" : "Animals to bring";
  return (
    <div ref={rootRef} className={`rh-board mode-match mode-${mode} n-${targets.length} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rh-board" data-mode={mode}>
      <div className="rh-places" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${targets.length}, minmax(0, 1fr))` }}>
        {targets.map((t) => {
          const inside = items.filter((it) => shown[it.id] === t.id);
          const canTakeBack = act2 && inside.some((it) => !okLocked.includes(it.id));
          const live = act2 && (!!selected || canTakeBack);
          const tName = targetName(mode, t);
          return (
            <button
              key={t.id}
              type="button"
              className={`rh-place is-${mode} ${mode === "sort" ? `is-${t.id}` : ""} ${hot === `place:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
              data-testid="place"
              data-value={t.id}
              data-rh-drop={`place:${t.id}`}
              aria-disabled={!act2}
              tabIndex={live ? 0 : -1}
              aria-label={`${cap(tName)}, ${inside.length ? `with ${inside.map((it) => `the ${nameOf(it.art)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", ")}` : "empty"}.${selected && act2 ? " Press to bring it here" : canTakeBack ? " Press to take the last one back" : ""}`}
              onClick={(e) => {
                if (ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="rh-place-art" aria-hidden="true"><OptionArt art={t.art} /></span>
              <span className="rh-place-in" aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`rh-chip ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="posted" data-value={it.id}>
                    <OptionArt art={it.art} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="rh-bench" ref={shelfRef}>
        <div className="rh-grid" role="group" aria-label={benchLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="rh-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            return (
              <button
                key={it.id}
                type="button"
                className={`rh-item rh-toy ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="toy"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-rh-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={selected === it.id ? `The ${nameOf(it.art)}, picked up. Now choose where it goes` : `The ${nameOf(it.art)}${back ? ", came back to try again" : ""}. Press to pick it up`}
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
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${cap(targetName(mode, t))}: ${items.filter((it) => shown[it.id] === t.id).map((it) => nameOf(it.art)).join(", ") || "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} size={grid.cell}>{dragged && <OptionArt art={dragged.art} />}</Ghost>
    </div>
  );
}
