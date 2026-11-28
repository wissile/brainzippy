import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { ChangeArt, ChangeBinArt, LightBinArt, MaterialArt } from "./art";
import { CHANGES, MATERIALS, changeOf, formOf, materialOf, type LightClass } from "./generator";
import { Ghost, fitGrid, focusSel, modelSlice, useAfterMiss, useCommon, useDrag, usePublish, useReadLabels, useReadyCue, useSize } from "./shared";

/**
 * Sorting into boxes (match item → box), used by two stalls:
 *  screens (Shadow Theatre) · materials → lets light through / some light / no light
 *  sort    (Ice-Lolly Freezer) · change cards → can change back / can't change back
 * Drag a card onto a box, or tap the card then the box (keyboard: Enter, Enter). Tapping a box with nothing picked up
 * takes its last card back. Ready checks. First miss: right cards stay with a tick, wrong ones jump back. Second miss:
 * every card is put in its box for the child, one by one, and Ready glows.
 */
export function SortBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("Sorting needs a match answer");
  const { items, targets } = ex.answer;
  const form = formOf(ex);
  const light = form === "screens";
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [binsRef, binsBox] = useSize<HTMLDivElement>();
  const [poolRef, poolBox] = useSize<HTMLDivElement>();
  const cardAspect = light ? 1.6 : 2; // wide enough for a one-line material label
  // boxes share the row: as wide as there is room for (capped), as tall as the zone (never under 64 px)
  const binW = Math.max(64, Math.min(light ? 230 : 280, Math.floor((binsBox.w - 12 - 10 * (targets.length - 1)) / targets.length)));
  const binGrid = { cols: targets.length, cw: binW, ch: Math.max(64, Math.min(200, Math.floor(binsBox.h - 10))) };
  const cardGrid = fitGrid(items.length, poolBox.w - 12, poolBox.h - 10, cardAspect, 10, 150);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(items.map((it) => it.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const act2 = canAct && !locked;
  // light screens: the material is in the word (clear glass vs plastic wrap), so Dabble reads the labels
  useReadLabels(ex.id, light ? items.map((it) => `wf.name.mat.${materialOf(it.art)}`) : [], !canAct || selected !== null || Object.keys(assign).length > 0 || st.attempts > 0);
  const nameOf = (art: string | undefined) => (light ? MATERIALS[materialOf(art)]?.name : CHANGES[changeOf(art)]?.name) ?? "card";
  const binName = (t: (typeof targets)[number]) => t.text ?? t.id;

  const place = (id: string, bin: string, keyboard = false) => {
    if (!act2 || okLocked.includes(id)) return;
    busy?.();
    setAssign((a) => ({ ...a, [id]: bin }));
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => focusSel(rootRef.current, '[data-testid="card"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
    }
  };
  const takeBack = (bin: string) => {
    if (!act2) return;
    const last = Object.keys(assign).filter((id) => assign[id] === bin && !okLocked.includes(id)).pop();
    if (!last) return;
    busy?.();
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("bin:")) place(id, target.slice(4));
  }, busy);
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => parts[k])));
    setSelected(null);
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("wf-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="card"]:not([aria-disabled="true"])');
    }, 40);
  });
  const complete = items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model && canAct, speaking);
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`wf-board mode-sort-bins mode-${form} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode={form}>
      <div className="wf-bins" ref={binsRef}>
        <div className="wf-bins-grid" role="group" aria-label={light ? "Light boxes" : "Change boxes"} style={{ gridTemplateColumns: `repeat(${binGrid.cols}, ${binGrid.cw}px)` }}>
          {targets.map((t) => {
            const inside = items.filter((it) => shown[it.id] === t.id);
            return (
              <button
                key={t.id}
                type="button"
                className={`wf-bin ${hot === `bin:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
                style={{ width: binGrid.cw, height: binGrid.ch }}
                data-testid="bin"
                data-value={t.id}
                data-wf-drop={`bin:${t.id}`}
                aria-disabled={!act2 || (!selected && !inside.some((it) => !okLocked.includes(it.id)))}
                tabIndex={act2 && (selected || inside.some((it) => !okLocked.includes(it.id))) ? 0 : -1}
                aria-label={`${binName(t)} box: ${inside.length ? inside.map((it) => `${nameOf(it.art)}${okLocked.includes(it.id) ? " (checked: right)" : ""}`).join(", ") : "empty"}. ${selected ? "Press to put the card here" : inside.length ? "Press to take the last card back" : ""}`}
                onClick={(e) => {
                  if (ignoreClick(e)) return;
                  if (selected) place(selected, t.id, e.detail === 0);
                  else takeBack(t.id);
                }}
              >
                <span className="wf-bin-head" aria-hidden="true">
                  {light ? <LightBinArt cls={t.id as LightClass} /> : <ChangeBinArt bin={t.id === "back" ? "back" : "noBack"} />}
                  <span className="wf-bin-word">{binName(t)}</span>
                </span>
                <span className="wf-bin-in" aria-hidden="true" style={{ "--n": Math.max(2, inside.length) } as React.CSSProperties}>
                  {inside.map((it) => (
                    <span key={it.id} className={`wf-chip ${light ? "" : "is-wide"} ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="placed" data-value={it.id}>
                      <SortPic light={light} art={it.art} />
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="wf-pool" ref={poolRef}>
        <div className="wf-pool-grid" role="group" aria-label={light ? "Screens to sort" : "Change cards to sort"} style={{ gridTemplateColumns: `repeat(${cardGrid.cols}, ${cardGrid.cw}px)` }}>
          {items.map((it, i) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="wf-slot-ring" style={{ width: cardGrid.cw, height: cardGrid.ch }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            return (
              <button
                key={it.id}
                type="button"
                className={`wf-card wf-sort-card ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: cardGrid.cw, height: cardGrid.ch, animationDelay: `${i * 80}ms` }}
                data-testid="card"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-wf-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={selected === it.id ? `${nameOf(it.art)}: picked up. Now choose a box` : `${nameOf(it.art)}${back ? ", try another box" : ""}. Press to pick it up`}
                onPointerDown={(e) => start(e, it.id)}
                onClick={(e) => {
                  if (ignoreClick(e) || !act2) return;
                  busy?.();
                  const picking = selected !== it.id;
                  setSelected((s) => (s === it.id ? null : it.id));
                  audio.play("pickup", { gain: 0.5 });
                  if (picking && light) void audio.speak(`wf.name.mat.${materialOf(it.art)}`);
                  if (e.detail === 0) window.setTimeout(() => focusSel(rootRef.current, '[data-testid="bin"]'), 0);
                }}
              >
                <span className="wf-card-pic"><SortPic light={light} art={it.art} /></span>
                <span className="wf-card-text" aria-hidden="true">{light ? MATERIALS[materialOf(it.art)]?.name : it.text}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${binName(t)}: ${items.filter((it) => shown[it.id] === t.id).length}.`).join(" ")}</p>
      <Ghost drag={drag} w={cardGrid.cw} h={cardGrid.ch}>{dragged && <SortPic light={light} art={dragged.art} />}</Ghost>
    </div>
  );
}

const SortPic = ({ light, art }: { light: boolean; art: string | undefined }) => (light ? <MaterialArt art={art} /> : <ChangeArt art={art} />);
