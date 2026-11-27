import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { IconHand } from "../../ui/icons";
import { FloatSinkPic, Tank, ThingArt } from "./art";
import { THINGS, guessThing, spotQ, thingOf, type Thing } from "./generator";
import { Pick, Surprise, useMissFocus, useTestedPicks } from "./parts";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Sink or Float — three item kinds around Dabble's test tank.
 *  guess: one thing hangs over the tank; guess Floats or Sinks. Any answer drops it in, so the child sees what really
 *         happens (a wrong guess is a surprise, and the result stays in the tank while the hint plays).
 *  spot:  2–3 things on the bench: which one floats (later: sinks)? The picked thing is dropped in and stays there.
 *  tubs:  sort 3–4 things into the float tub and the sink tub (match), by drag, tap-tap or keyboard, then Ready.
 */
export const RESULT = (t: Thing) => (THINGS[t].floats ? "it floats on top" : "it sinks to the bottom");

/** Things in the tank: hanging above (not tested yet), floating at the surface, or resting on the bottom. */
interface Drop { thing: Thing; at: "hover" | "in"; x: number; key: string }
export function TankScene({ drops, splash, label }: { drops: Drop[]; splash?: string; label: string }) {
  return (
    <div className="sl-tankbox" role="img" aria-label={label}>
      <span className="sl-tank"><Tank /></span>
      {drops.map((d) => (
        <span
          key={d.key}
          className={`sl-drop is-${d.at === "hover" ? "hover" : THINGS[d.thing].floats ? "float" : "sink"} size-${THINGS[d.thing].size}`}
          style={{ left: `${d.x}%` } as React.CSSProperties}
          data-testid="tank-thing"
          data-thing={d.thing}
          data-at={d.at === "hover" ? "hover" : THINGS[d.thing].floats ? "float" : "sink"}
        >
          <ThingArt thing={d.thing} />
          {splash === d.key && <span className="sl-splash" aria-hidden="true" />}
        </span>
      ))}
    </div>
  );
}

const testedNow = (st: BoardProps["st"]) => st.phase === "feedback";

export function GuessBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const thing = guessThing(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const tested = st.lastAnswer !== null;
  const t = THINGS[thing];
  return (
    <div ref={root} className={`sl-board mode-guess ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="guess" data-tested={tested}>
      <div className="sl-scene" data-sl-idle="">
        <TankScene drops={[{ thing, at: tested ? "in" : "hover", x: 50, key: "t" }]} splash={testedNow(st) ? "t" : undefined} label={tested ? `The ${t.name} in the tank: ${RESULT(thing)}.` : `${/^[aeiou]/.test(t.name) ? "An" : "A"} ${t.name} hangs over the tank of water.`} />
        <Surprise st={st} />
      </div>
      <div className="sl-choices" role="group" aria-label={`Will the ${t.name} float or sink?`}>
        {(["float", "sink"] as const).map((k) => (
          <Pick
            key={k}
            st={st}
            act={act}
            id={k}
            className="sl-fs"
            label={k === "float" ? "Floats: it stays on top of the water" : "Sinks: it goes down to the bottom"}
            attrs={ex.tutorial && ex.answer.kind === "choice" && ex.answer.correct === k ? { "data-sl-tutorial": "" } : {}}
          >
            <FloatSinkPic kind={k} />
            <span className="sl-word">{k === "float" ? "Floats" : "Sinks"}</span>
          </Pick>
        ))}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? `Splash! The ${t.name} ${t.floats ? "floats on top" : "sinks to the bottom"}.` : ""}</p>
    </div>
  );
}

export function SpotBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("spot needs a choice answer");
  const { options } = ex.answer;
  const q = spotQ(ex);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 12, bench.h - 12, 170, 10);
  // tested = every option picked so far (eliminated wrong picks, and the right one once chosen)
  const picked = useTestedPicks(st);
  const tested = options.filter((o) => picked.includes(o.id));
  const drops: Drop[] = options.map((o, i) => ({ thing: thingOf(o.art), at: "in" as const, x: ((i + 0.5) / options.length) * 100, key: o.id })).filter((d) => tested.some((o) => o.id === d.key));
  const last = st.lastAnswer !== null ? thingOf(options.find((o) => o.id === st.lastAnswer)?.art) : null;
  return (
    <div ref={root} className={`sl-board mode-spot ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="spot" data-q={q}>
      <div className="sl-bench" ref={benchRef} data-sl-idle="">
        <div className="sl-grid" role="group" aria-label={`Which one ${q}s?`} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const th = thingOf(o.art);
            const done = tested.some((x) => x.id === o.id);
            return (
              <Pick key={o.id} st={st} act={act} id={o.id} className="sl-item" label={`${THINGS[th].name[0]!.toUpperCase()}${THINGS[th].name.slice(1)}. Choose it and drop it in`} tested={done ? `tested: ${RESULT(th)}` : undefined} style={{ width: grid.cell, height: grid.cell }}>
                <ThingArt thing={th} />
              </Pick>
            );
          })}
        </div>
      </div>
      <div className="sl-scene">
        <TankScene drops={drops} splash={testedNow(st) && typeof st.lastAnswer === "string" ? st.lastAnswer : undefined} label={drops.length ? `In the tank: ${drops.map((d) => `the ${THINGS[d.thing].name}, ${RESULT(d.thing)}`).join("; ")}.` : "The tank of water, empty."} />
        <Surprise st={st} />
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{last ? `Splash! The ${THINGS[last].name} ${THINGS[last].floats ? "floats on top" : "sinks to the bottom"}.` : ""}</p>
    </div>
  );
}

export function TubsBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("tubs needs a match answer");
  const { items, targets } = ex.answer;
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

  const place = (id: string, tub: string, keyboard = false) => {
    if (!act2 || okLocked.includes(id)) return;
    busy?.();
    setAssign((a) => ({ ...a, [id]: tub }));
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => {
        const now = document.activeElement;
        if (!now || now === document.body || !now.isConnected || now.getAttribute("data-testid") === "tub") focusSel(rootRef.current, '[data-testid="toy"]:not([aria-disabled="true"])', '[data-testid="done"]');
      }, 0);
    }
  };
  const takeBack = (tub: string) => {
    if (!act2) return;
    const last = Object.keys(assign).filter((id) => assign[id] === tub && !okLocked.includes(id)).pop();
    if (!last) return;
    busy?.();
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("tub:")) place(id, target.slice(4));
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
  const nameOf = (art: string | undefined) => THINGS[thingOf(art)].name;
  return (
    <div ref={rootRef} className={`sl-board mode-tubs ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="tubs">
      <div className="sl-tubs" role="group" aria-label="The float tub and the sink tub">
        {targets.map((t) => {
          const inside = items.filter((it) => shown[it.id] === t.id);
          const kind = t.id as "float" | "sink";
          // a tub only takes a thing back if one in it is not already checked (✓ things stay put)
          const canTakeBack = act2 && inside.some((it) => !okLocked.includes(it.id));
          const live = act2 && (!!selected || canTakeBack);
          return (
            <button
              key={t.id}
              type="button"
              className={`sl-tub is-${kind} ${hot === `tub:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
              data-testid="tub"
              data-value={t.id}
              data-sl-drop={`tub:${t.id}`}
              aria-disabled={!act2}
              tabIndex={live ? 0 : -1}
              aria-label={`The ${kind} tub, ${inside.length ? `with ${inside.map((it) => `${nameOf(it.art)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", ")}` : "empty"}.${selected && act2 ? " Press to put the thing here" : canTakeBack ? " Press to take the last one back" : ""}`}
              onClick={(e) => {
                if (ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="sl-tub-sign" aria-hidden="true"><FloatSinkPic kind={kind} /></span>
              <span className={`sl-tub-water is-${kind}`} aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`sl-chip ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} data-testid="posted" data-value={it.id}>
                    <ThingArt thing={thingOf(it.art)} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="sl-bench" ref={shelfRef}>
        <div className="sl-grid" role="group" aria-label="Things to sort" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            if (shown[it.id] !== undefined) return <span key={it.id} className="sl-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            return (
              <button
                key={it.id}
                type="button"
                className={`sl-item sl-toy ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="toy"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-sl-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={selected === it.id ? `${nameOf(it.art)} picked up. Now choose a tub` : `${nameOf(it.art)}${back ? ", came back to try again" : ""}. Press to pick it up`}
                onPointerDown={(e) => start(e, it.id)}
                onClick={(e) => {
                  if (ignoreClick(e) || !act2) return;
                  window.clearTimeout(nextFocus.current);
                  busy?.();
                  setSelected((s) => (s === it.id ? null : it.id));
                  audio.play("pickup", { gain: 0.5 });
                  if (e.detail === 0) focusSel(rootRef.current, '[data-testid="tub"]');
                }}
              >
                <ThingArt thing={thingOf(it.art)} />
                {ex.tutorial && it.id === firstFree && <span className="sl-tut-hand"><IconHand /></span>}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${t.id} tub: ${items.filter((it) => shown[it.id] === t.id).length}.`).join(" ")}</p>
      <Ghost drag={drag} size={grid.cell}>{dragged && <ThingArt thing={thingOf(dragged.art)} />}</Ghost>
    </div>
  );
}
