import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { BinIcon, ThingArt } from "./art";
import { THING_NAME, thingOf } from "./generator";
import { cap } from "./parts";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Roll or Stack · sort: carry each thing to its bin, by drag, by tap-tap (tap the thing, then the bin) or by keyboard
 * (Enter on the thing, Enter on the bin), then press Ready. Rollers go with the wavy arrow, stackers with the two
 * blocks. Tapping a bin with nothing picked up takes its last thing back. After a miss the right ones stay (✓) and the
 * others come back to the bench; the worked model carries each thing to its bin in turn.
 */
const nameOf = (art: string | undefined) => THING_NAME[thingOf(art)];
const binName = (id: string) => (id === "rollers" ? "the Rollers bin, with the wavy arrow" : "the Stackers bin, with two blocks");

export function SortBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("sort needs a match answer");
  const { items, targets } = ex.answer;
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [shelfRef, shelf] = useSize<HTMLDivElement>();
  const grid = gridFor(items.length, shelf.w - 12, shelf.h - 12, 140, 10);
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
  useReadyCue(complete, !model && canAct, st.attempts, speaking, say, { line: "bl.check" });
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`bl-board mode-sort ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="bl-board" data-mode="sort">
      <div className="bl-places" role="group" aria-label="Two bins: Rollers and Stackers">
        {targets.map((t) => {
          const inside = items.filter((it) => shown[it.id] === t.id);
          const canTakeBack = act2 && inside.some((it) => !okLocked.includes(it.id));
          const live = act2 && (!!selected || canTakeBack);
          return (
            <button
              key={t.id}
              type="button"
              className={`bl-place is-${t.id} ${hot === `place:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
              data-testid="place"
              data-value={t.id}
              data-bl-drop={`place:${t.id}`}
              aria-disabled={!act2}
              tabIndex={live ? 0 : -1}
              aria-label={`${cap(binName(t.id))}, ${inside.length ? `with the ${inside.map((it) => `${nameOf(it.art)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", the ")}` : "empty"}.${selected && act2 ? " Press to put it here" : canTakeBack ? " Press to take the last one back" : ""}`}
              onClick={(e) => {
                if (ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="bl-place-head" aria-hidden="true">
                <span className="bl-place-icon"><BinIcon bin={t.id === "rollers" ? "rollers" : "stackers"} /></span>
                <span className="bl-place-word">{t.text}</span>
              </span>
              <span className="bl-place-in" aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`bl-chip ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="posted" data-value={it.id}>
                    <ThingArt thing={thingOf(it.art)} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="bl-bench" ref={shelfRef}>
        <div className="bl-grid" role="group" aria-label="Things to sort" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="bl-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            return (
              <button
                key={it.id}
                type="button"
                className={`bl-pick bl-item bl-toy ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="toy"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-bl-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={selected === it.id ? `The ${nameOf(it.art)}, picked up. Now choose its bin` : `The ${nameOf(it.art)}${back ? ", came back to try again" : ""}. Press to pick it up`}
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
                <ThingArt thing={thingOf(it.art)} />
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${cap(binName(t.id))}: ${items.filter((it) => shown[it.id] === t.id).map((it) => nameOf(it.art)).join(", ") || "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} size={grid.cell}>{dragged && <ThingArt thing={thingOf(dragged.art)} />}</Ghost>
    </div>
  );
}
