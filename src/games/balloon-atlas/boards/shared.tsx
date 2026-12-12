import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption, AnswerValue, Exercise } from "../../../engine/types";
import type { ExerciseState } from "../../../engine/session";
import type { BoardProps } from "../../../game/boards";
import { MONTH_TEXT, REAL_COURSES, RIVERS, landmarkById } from "../data";
import { PageThumb, atlasStore, useAtlasPages } from "../art";
import { methodFor, modelSteps } from "../hints";
import { GAME_TITLE, type Game, atlasPlaceOf, cap, courseOf, gameOf, layoutOf, modeOf, monthOf, penpalOf, riverOf, tripOf, clueOf } from "../logic";
import { loadState } from "../../../services/storage";
import { buildRound } from "../../../engine/round";
import { balloonAtlas } from "../definition";

/** Board state flags shared by every inner game. */
export function flags(st: ExerciseState) {
  const canAct = st.phase === "answering";
  const fb = st.feedback;
  const solved = st.phase === "solved" || (st.phase === "feedback" && !!fb?.correct);
  const wrongNow = st.phase === "feedback" && fb?.correct === false;
  return { canAct, solved, wrongNow, hinted: st.hintStage >= 1, modelOn: st.hintStage === 2 };
}

/** Submit through the engine (only while answering). */
export function useSubmit({ st, act, busy }: Pick<BoardProps, "st" | "act" | "busy">) {
  return (value: AnswerValue) => {
    if (st.phase !== "answering") return;
    busy?.();
    act({ type: "SUBMIT", value });
  };
}

/** True while the last input came from the keyboard (focus is only moved for keyboard users). */
export function useKeyboardFlag() {
  const kb = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) kb.current = true;
    };
    const onPointer = () => {
      kb.current = false;
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, []);
  return kb;
}

/** Focus the first enabled element matching one of `sels`, in order, after React has painted. */
export const focusFirstSoon = (sels: readonly string[]) =>
  window.setTimeout(() => {
    for (const s of sels) {
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find((x) => x.getAttribute("aria-disabled") !== "true");
      if (e) return e.focus({ preventScroll: true });
    }
  }, 40);

/** After a miss, keyboard focus goes to a control that answers Enter sensibly (never a disabled one). */
export function useFocusAfterMiss(st: ExerciseState, selectors: readonly string[]) {
  const kb = useKeyboardFlag();
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !kb.current) return;
    focusFirstSoon(selectors);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

const TRIP_LABEL: Record<string, string> = {
  sahara: "Sahara Desert", arabian: "Arabian Desert", amazon: "Amazon rainforest", congo: "Congo rainforest", borneo: "Borneo rainforest", queensland: "Queensland rainforest",
  arcticwinter: "Arctic tundra in January", antarctic: "Antarctica in July", gobi: "Gobi Desert", kilimanjaro: "Top of Kilimanjaro", arcticsummer: "Arctic tundra in July",
};
const PENPAL_LABEL: Record<string, string> = {
  tonlesap: "Stilt houses, Cambodia", morocco: "Earth walls, Morocco", shirakawa: "Steep roofs, Japan", cyclades: "White houses, Greece", yazd: "Wind towers, Iran",
  lapland: "Warm homes, Finland", amsterdam: "Homes on piles, Netherlands", bangladesh: "Homes on mounds, Bangladesh", florida: "Storm shutters, Florida",
  utqiagvik: "Homes on posts, Alaska", mekong: "Rice, Vietnam", oman: "Dates, Oman", norway: "Fish, Norway", andes: "Quinoa, Bolivia", quebec: "Maple syrup, Canada",
  kenya: "Tea, Kenya", ghana: "Cocoa, Ghana", andalusia: "Olives, Spain", pampas: "Cattle, Argentina", kerala: "Coconuts, India",
};
/** The atlas page an item fills once it's solved (thumbnail key + label). */
export function pageOf(ex: Exercise): { key: string; label: string } {
  const a = ex.answer;
  switch (modeOf(ex)) {
    case "pack": case "leave": return { key: `biome:${tripOf(ex).biome}`, label: TRIP_LABEL[tripOf(ex).id] ?? cap(tripOf(ex).place.replace(/^the /, "")) };
    case "rainforest": return { key: "biome:rainforest", label: "Rainforests of the world" };
    case "landform": return { key: `landform:${layoutOf(ex)}`, label: "Landforms from the basket" };
    case "riverseq": {
      const c = REAL_COURSES[courseOf(ex)];
      const name = c ? RIVERS.find((r) => r.id === c.river)?.name.replace(/^the /, "") : null;
      return { key: "river", label: name ? `The ${name}, start to sea` : "A river, start to sea" };
    }
    case "riverdir": return { key: `river:${riverOf(ex).id}`, label: `${cap(riverOf(ex).name.replace(/^the /, ""))} River` };
    case "continent": case "country": return { key: `lm:${a.kind === "match" ? a.items[0]?.id : ""}`, label: a.kind === "match" ? `${landmarkById(a.items[0]!.id).name.replace(/^The /, "")} and more` : "Landmarks" };
    case "home": case "food": return { key: `home:${penpalOf(ex).scene}`, label: PENPAL_LABEL[penpalOf(ex).id] ?? "A pen pal's letter" };
    case "fit": return { key: `home:${clueOf(ex).home}`, label: "A home that fits its place" };
    case "fair": return { key: `home:${penpalOf(ex).scene}`, label: "A fair sentence" };
    case "atlas": return { key: `atlas:${atlasPlaceOf(ex).id}`, label: `${cap(atlasPlaceOf(ex).name.split(",")[0]!.replace(/^a /, ""))}, ${MONTH_TEXT[monthOf(ex)]}` };
  }
}

/** The atlas chip: how many pages this trip has filled (one per solved landing), with the newest page. */
function AtlasChip({ progress }: { progress: BoardProps["progress"] }) {
  const list = useAtlasPages();
  const done = progress?.done ?? 0;
  const total = progress?.total ?? 8;
  const last = list[list.length - 1];
  return (
    <span className="ya-chip" data-testid="ya-atlas" data-pages={done} role="img" aria-label={`Atlas: ${done} of ${total} pages filled this trip`}>
      <span className="ya-chip-pages" aria-hidden="true">{last ? <PageThumb k={last.key} /> : <PageThumb k="empty" />}</span>
      <span className="ya-chip-text">Atlas {done}/{total}</span>
    </span>
  );
}

/** The stage: inner-game tab, the landing scene and the panel (controls). Records the atlas page once solved. */
export function Stage({ ex, st, progress, scene, panel, sub, extra }: { ex: Exercise; st: ExerciseState; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  const game: Game = gameOf(ex);
  const mode = modeOf(ex);
  const f = flags(st);
  useEffect(() => {
    const done = progress?.done ?? 0;
    if (done === 0 && !f.solved) return atlasStore.reset();
    // a resumed round: rebuild the pages already filled from the saved round (QA 6); nothing personal is read
    if (atlasStore.get().length >= done) return;
    const r = loadState().round;
    if (!r || r.gameId !== balloonAtlas.id || r.level === undefined || r.seed === undefined) return;
    const all = buildRound(balloonAtlas, { level: r.level, seed: r.seed }).exercises;
    for (const res of r.progression.results) {
      const e = all.find((x) => x.id === res.exerciseId);
      if (e && e.id !== ex.id) { const pg = pageOf(e); atlasStore.add(e.id, pg.key, pg.label); }
    }
  }, [progress?.done]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!f.solved) return;
    const pg = pageOf(ex);
    atlasStore.add(ex.id, pg.key, pg.label);
  }, [f.solved, ex]);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, val]) => [`data-${k}`, val]));
  return (
    <div className={`ya-stage game-${game} mode-${mode}`} data-testid="ya-board" data-mode={mode} data-game={game} data-stage={progress?.done ?? 0} {...data}>
      <div className="ya-tabrow">
        <div className={`ya-tab tab-${game}`}>
          <span className="ya-tab-dot" aria-hidden="true" />
          <span className="ya-tab-title">{GAME_TITLE[game]}</span>
          {sub && <span className="ya-tab-sub">{sub}</span>}
        </div>
        <AtlasChip progress={progress} />
      </div>
      <div className="ya-layout">
        <section className="ya-scene" aria-label="The view from the balloon">
          {scene}
          <p className="sr-only" data-testid="ya-scene-text">{ex.a11yDescription}</p>
        </section>
        <section className="ya-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** The method card shown after a first miss (kept until the model replaces it). */
export function Method({ ex, st }: { ex: Exercise; st: ExerciseState }) {
  if (st.hintStage < 1) return null;
  return <p className="ya-method" data-testid="ya-method">{methodFor(ex)}</p>;
}

/** Worked model (second miss): one step per runner step, then all of them while the child confirms. */
export function ModelSteps({ ex, st, alongIndex }: { ex: Exercise; st: ExerciseState; alongIndex: number }) {
  const f = flags(st);
  const steps = modelSteps(ex);
  if (!(st.hintStage >= 2 && steps.length > 0)) return null;
  const upTo = alongIndex >= 0 ? alongIndex : f.canAct || f.solved ? steps.length - 1 : -1;
  return (
    <div className="ya-model" data-testid="model-steps">
      <p className="ya-model-title">How Ripple works it out</p>
      <ol>
        {steps.map((s, i) => (
          <li key={i} className={i <= upTo ? "is-on" : ""} aria-hidden={i > upTo}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

/** Answer options (choice): tap or Enter/Space. State is in the text and the accessible name, never colour alone. */
export function Options({ st, act, busy, options, label = "Choose", icon, cols }: Pick<BoardProps, "st" | "act" | "busy"> & { options: readonly AnswerOption[]; label?: string; icon?: (o: AnswerOption) => React.ReactNode; cols?: number }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  useFocusAfterMiss(st, ['.ya-opt.is-model', '.ya-opt:not([aria-disabled="true"])']);
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`ya-options n-${options.length} ${cols ? `cols-${cols}` : ""} ${icon ? "has-icons" : ""}`} role="group" aria-label={label} data-ya-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && st.model === o.id && f.canAct;
        const cls = ["ya-opt", f.solved && picked && right.includes(o.id) ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (checked: not this one)" : f.solved && picked ? " (correct)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-disabled={!f.canAct || out}
            tabIndex={!f.canAct || out ? -1 : undefined}
            onClick={() => {
              if (!f.canAct || out) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            {icon && <span className="ya-opt-icon" aria-hidden="true">{icon(o)}</span>}
            <span className="ya-opt-text">{o.text}</span>
            {out && <span className="ya-mark" aria-hidden="true">✗ tried</span>}
            {f.solved && picked && <span className="ya-mark is-ok" aria-hidden="true">✓</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The check button for multi-part answers. */
export function CheckButton({ st, ready, onPress, label, text = "Check" }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string; text?: string }) {
  const f = flags(st);
  return (
    <button
      type="button"
      className={`ya-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${f.modelOn && f.canAct ? "is-model" : ""}`}
      data-testid="done"
      aria-label={label}
      aria-disabled={!f.canAct || !ready}
      tabIndex={!f.canAct || !ready ? -1 : undefined}
      onClick={() => {
        if (!f.canAct || !ready) return;
        audio.play("tap", { gain: 0.4 });
        onPress();
      }}
    >
      {text}
    </button>
  );
}

/**
 * Tick boxes for set answers. First miss: the first wrong pick is greyed out (engine) and says "✗ tried", the right
 * picks say "✓ right", any other wrong pick still ticked shows ✗ and is struck through; second miss: the model's ticks
 * show and only Check stays. State is always in text and the accessible name as well as colour.
 */
export function Ticks({ st, options, ticked, setTicked, label, icon }: {
  st: ExerciseState; options: readonly AnswerOption[]; ticked: string[]; setTicked: (f: (t: string[]) => string[]) => void; label: string; icon?: (o: AnswerOption) => React.ReactNode;
}) {
  const f = flags(st);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  return (
    <div className={`ya-ticks n-${options.length}`} role="group" aria-label={label} data-ya-idle="true">
      {options.map((o) => {
        const on = shown.includes(o.id);
        const out = st.eliminated.includes(o.id);
        const ok = parts[o.id] === true && on;
        const bad = parts[o.id] === false && on && !out;
        const cls = ["ya-tick", on ? "is-on" : "", out ? "is-out" : "", ok ? "is-ok" : "", bad ? "is-bad" : "", model && f.canAct && on ? "is-model" : "", f.solved && on ? "is-right" : ""].join(" ");
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-pressed={on}
            aria-label={`${o.text}${out ? " (checked: no use, tried)" : ok ? " (checked: right)" : bad ? " (checked: no use)" : ""}`}
            aria-disabled={!f.canAct || out || !!model}
            tabIndex={!f.canAct || out || !!model ? -1 : undefined}
            onClick={() => {
              if (!f.canAct || model || out) return;
              audio.play("tap", { gain: 0.3 });
              setTicked((t) => (t.includes(o.id) ? t.filter((x) => x !== o.id) : [...t, o.id]));
            }}
          >
            <span className="ya-tick-box" aria-hidden="true">{bad || out ? "✗" : on ? "✓" : ""}</span>
            {icon && <span className="ya-tick-icon" aria-hidden="true">{icon(o)}</span>}
            <span className="ya-tick-text">{o.text}</span>
            {ok && <span className="ya-mark is-ok" aria-hidden="true">✓ right</span>}
            {out && <span className="ya-mark" aria-hidden="true">tried</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Pointer drag for cards (tap and keyboard alternatives always exist). Calls onDrop with the element under the
 * pointer that carries `data-drop`, if any. A short move (< 8 px) counts as a tap, handled by onClick instead.
 */
export function useDrag(onDrop: (cardId: string, target: string) => void, enabled: boolean) {
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const start = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const onPointerDown = (id: string) => (e: React.PointerEvent<HTMLElement>) => {
    if (!enabled || e.button !== 0) return;
    start.current = { id, x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 8) return;
    s.moved = true;
    setDrag({ id: s.id, dx, dy });
  };
  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const s = start.current;
    start.current = null;
    if (!s || !s.moved) return;
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
    setDrag(null);
    const el = e.currentTarget as HTMLElement;
    const prev = el.style.pointerEvents;
    el.style.pointerEvents = "none";
    const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-drop]");
    el.style.pointerEvents = prev;
    if (hit?.dataset.drop) onDrop(s.id, hit.dataset.drop);
  };
  const onPointerCancel = () => {
    start.current = null;
    setDrag(null);
  };
  const handlers = (id: string) => ({ onPointerDown: onPointerDown(id), onPointerMove, onPointerUp, onPointerCancel });
  const style = (id: string): React.CSSProperties | undefined => (drag?.id === id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 5, position: "relative" } : undefined);
  return { handlers, style, dragging: drag?.id ?? null, wasDrag: () => suppressClick.current };
}

/**
 * Match state for "put each card on a target" boards (Landform Lookout, Landmark Stickers): one card per target, a
 * card dropped on a taken target sends the other card back. First miss: right placements stay (✓, locked), the rest
 * go back; second miss: the model's placements show and only Check stays.
 */
export function useMatch(st: ExerciseState) {
  const f = flags(st);
  const kb = useKeyboardFlag();
  const a = st.exercise.answer;
  const items = a.kind === "match" ? a.items : [];
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : placed;
  const ok = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => right[id])));
    setSel(null);
    if (kb.current) focusFirstSoon(model ? ['[data-testid="done"]'] : ['[data-testid="ya-card"]:not([data-placed])', '[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = (id: string) => !!ok[id] && !!placed[id];
  const assign = (id: string, target: string) => {
    if (!f.canAct || model || locked(id)) return;
    const holder = Object.entries(placed).find(([k, t]) => t === target && k !== id)?.[0];
    if (holder && locked(holder)) return;
    audio.play("drop", { gain: 0.35 });
    setPlaced((pl) => {
      const next = { ...pl, [id]: target };
      if (holder) delete next[holder];
      return next;
    });
    setSel(null);
  };
  const full = items.every((it) => shown[it.id]);
  const focusNext = (justPlaced: string) =>
    window.setTimeout(() => {
      const free = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="ya-card"]')).find((e) => e.dataset.value !== justPlaced && !e.dataset.placed && e.getAttribute("aria-disabled") !== "true");
      (free ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
    }, 40);
  return { f, kb, items, placed, shown, sel, setSel, model, ok, locked, assign, full, focusNext };
}
