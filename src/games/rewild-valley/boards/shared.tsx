import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption, AnswerValue, Exercise } from "../../../engine/types";
import type { ExerciseState } from "../../../engine/session";
import type { BoardProps } from "../../../game/boards";
import { RETURNS, ValleyMap, valleyStore } from "../art";
import { methodFor, modelSteps } from "../hints";
import { GAME_TITLE, type Game, gameOf, modeOf } from "../logic";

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

/** Focus an element (keyboard users only), after React has painted. */
export const focusSoon = (sel: string) =>
  window.setTimeout(() => (document.querySelector(sel) as HTMLElement | null)?.focus({ preventScroll: true }), 40);

/** Focus the first enabled element matching one of `sels`, in order, after React has painted. */
export const focusFirstSoon = (sels: readonly string[]) =>
  window.setTimeout(() => {
    for (const s of sels) {
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find((x) => x.getAttribute("aria-disabled") !== "true");
      if (e) return e.focus({ preventScroll: true });
    }
  }, 40);

/** After a miss, keyboard focus goes to a control that answers Enter sensibly (never a disabled one). */
export function useFocusAfterMiss(st: ExerciseState, selector: string) {
  const kb = useKeyboardFlag();
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !kb.current) return;
    focusSoon(selector);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Round progress → the valley's rewild stage (0 grey … 1 green) and the number of returned species. */
export function useValley(pr: BoardProps["progress"]) {
  const progress = pr ?? { done: 0, total: 8 };
  useEffect(() => valleyStore.set(progress.done, progress.total), [progress.done, progress.total]);
  return { stage: Math.min(1, progress.done / Math.max(1, progress.total)), returned: Math.min(RETURNS.length, progress.done) };
}

/** The status chip: a thumbnail of the valley and how many species have come back this round. */
function ValleyBadge({ progress }: { progress: BoardProps["progress"] }) {
  const v = useValley(progress);
  return (
    <span className="rv-badge" data-testid="rv-status" role="img" aria-label={`Valley survey: ${v.returned} of ${RETURNS.length} returning species recorded this season`}>
      <svg viewBox="0 0 400 236" className="rv-badge-map" aria-hidden="true"><ValleyMap stage={v.stage} returned={v.returned} idPrefix="badge" /></svg>
      <span className="rv-badge-text">{v.returned}/{RETURNS.length} back</span>
    </span>
  );
}

/** The stage: inner-game tab, the scene (map + data overlay) and the panel (controls). */
export function Stage({ ex, progress, scene, panel, sub, extra }: { ex: Exercise; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  const game: Game = gameOf(ex);
  const mode = modeOf(ex);
  const v = useValley(progress);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, val]) => [`data-${k}`, val]));
  return (
    <div className={`rv-stage game-${game} mode-${mode}`} data-testid="rv-board" data-mode={mode} data-game={game} data-stage={progress?.done ?? 0} {...data}>
      <div className="rv-tabrow">
        <div className={`rv-tab tab-${game}`}>
          <span className="rv-tab-dot" aria-hidden="true" />
          <span className="rv-tab-title">{GAME_TITLE[game]}</span>
          {sub && <span className="rv-tab-sub">{sub}</span>}
        </div>
        <ValleyBadge progress={progress} />
      </div>
      <div className="rv-layout">
        <section className="rv-scene" aria-label="Survey map">
          <svg className="rv-backdrop" viewBox="0 0 400 236" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <ValleyMap stage={v.stage} returned={v.returned} idPrefix="scene" decor={false} />
          </svg>
          {scene}
        </section>
        <section className="rv-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** A small data card (givens): label/value rows. */
export function DataCard({ rows, title, note }: { rows: readonly (readonly [string, string])[]; title?: string; note?: string }) {
  return (
    <div className="rv-card">
      {title && <p className="rv-card-title">{title}</p>}
      {rows.length > 0 && (
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className="rv-card-row"><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      )}
      {note && <p className="rv-card-note">{note}</p>}
    </div>
  );
}

/** The method card shown after a first miss (kept while the model shows). */
export function Method({ ex, st }: { ex: Exercise; st: ExerciseState }) {
  if (st.hintStage < 1) return null;
  return <p className="rv-method" data-testid="rv-method">{methodFor(ex)}</p>;
}

/** Worked model (second miss): one step per runner step, then all of them while the child confirms. */
export function ModelSteps({ ex, st, alongIndex }: { ex: Exercise; st: ExerciseState; alongIndex: number }) {
  const f = flags(st);
  const steps = modelSteps(ex);
  if (!(st.hintStage >= 2 && steps.length > 0)) return null;
  const upTo = alongIndex >= 0 ? alongIndex : f.canAct || f.solved ? steps.length - 1 : -1;
  return (
    <div className="rv-model" data-testid="model-steps">
      <p className="rv-model-title">How Dabble works it out</p>
      <ol>
        {steps.map((s, i) => (
          <li key={i} className={i <= upTo ? "is-on" : ""} aria-hidden={i > upTo}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

/** Answer options (choice): tap or Enter/Space. */
export function Options({ st, act, busy, options, label = "Choose" }: Pick<BoardProps, "st" | "act" | "busy"> & { options: readonly AnswerOption[]; label?: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  useFocusAfterMiss(st, '.rv-opt.is-model, .rv-opt:not([aria-disabled="true"])');
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`rv-options n-${options.length}`} role="group" aria-label={label} data-rv-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && st.model === o.id && f.canAct;
        const cls = ["rv-opt", f.solved && picked && right.includes(o.id) ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (checked: not this one)" : f.solved && picked ? " (correct)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-disabled={!f.canAct || out} tabIndex={!f.canAct || out ? -1 : undefined}
            onClick={() => {
              if (!f.canAct || out) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="rv-opt-text">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The check button for multi-part answers (sort, tick, plan). */
export function CheckButton({ st, ready, onPress, label, text }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string; text: string }) {
  const f = flags(st);
  return (
    <button
      type="button"
      className={`rv-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${f.modelOn && f.canAct ? "is-model" : ""}`}
      data-testid="done"
      aria-label={label}
      aria-disabled={!f.canAct || !ready} tabIndex={!f.canAct || !ready ? -1 : undefined}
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
 * Keypad answers (numeric): digits, decimal point, delete, Done; physical keys work too. Every typical wrong answer
 * can be typed (the first-miss hint diagnoses it). First miss: the entry clears and focus goes to Done; second miss:
 * the modelled answer is filled in and only Done stays, to confirm.
 */
export function Keypad({ st, act, busy, unit, maxLen = 6, label }: Pick<BoardProps, "st" | "act" | "busy"> & { unit: string; maxLen?: number; label: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [entry, setEntry] = useState("");
  const entryRef = useRef(entry);
  entryRef.current = entry;
  const modelValue = f.modelOn && typeof st.model === "number" ? st.model : null;

  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setEntry(modelValue !== null ? String(Math.round(modelValue * 100) / 100) : "");
    if (kb.current) focusSoon('[data-testid="done"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const press = (k: string) => {
    if (!f.canAct || modelValue !== null) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setEntry((e) => {
      if (k === "back") return e.slice(0, -1);
      if (k === ".") return e.includes(".") ? e : `${e === "" ? "0" : e}.`;
      const digits = e.replace(".", "");
      if (digits.length >= maxLen) return e;
      if (e.includes(".") && e.split(".")[1]!.length >= 2) return e;
      return (e + k).replace(/^0+(?=\d)/, "");
    });
  };
  const done = () => {
    if (!f.canAct) return;
    const s = entryRef.current;
    const v = modelValue ?? (s === "" || s === "." ? NaN : Number(s));
    if (!Number.isFinite(v)) return;
    audio.play("tap", { gain: 0.4 });
    submit(v);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA")) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "." || e.key === ",") press(".");
      else if (e.key === "Backspace") press("back");
      else if (e.key === "Enter" && (tgt?.tagName !== "BUTTON" || tgt.dataset.testid === "key")) {
        // Enter on a focused digit key means "I'm done typing", not "press this key again"
        e.preventDefault();
        done();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];
  const keyLabel = (k: string) => (k === "back" ? "Delete the last digit" : k === "." ? "Type a decimal point" : `Type ${k}`);
  return (
    <div className="rv-keyblock">
      <div className={`rv-display ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${modelValue !== null && f.canAct ? "is-model" : ""}`} data-testid="rv-display" aria-live="polite" aria-label={`Your answer: ${entry || "empty"} ${unit}`}>
        <span className="rv-display-num">{entry || "–"}</span>
        <span className="rv-display-unit">{unit}</span>
      </div>
      <div className={`rv-keypad ${modelValue !== null ? "is-model-on" : ""}`} role="group" aria-label={label} data-rv-idle="true">
        {keys.map((k) => (
          <button key={k} type="button" className={`rv-key ${k === "back" || k === "." ? "is-sym" : ""}`} data-testid="key" data-value={k} aria-label={keyLabel(k)} aria-disabled={!f.canAct || modelValue !== null} tabIndex={!f.canAct || modelValue !== null ? -1 : undefined} onClick={() => press(k)}>
            {k === "back" ? "⌫" : k}
          </button>
        ))}
        <button
          type="button"
          className={`rv-key is-done ${modelValue !== null && f.canAct ? "is-model" : ""}`}
          data-testid="done"
          aria-label={`Done: ${entry || "nothing typed"} ${unit}`}
          aria-disabled={!f.canAct} tabIndex={!f.canAct ? -1 : undefined}
          onClick={done}
        >
          Done
        </button>
      </div>
    </div>
  );
}

/** The note after a keypad miss that wasn't a named misconception: too high or too low. */
export function Direction({ st }: { st: ExerciseState }) {
  const f = flags(st);
  const r = st.check?.reason;
  if (!(st.hintStage === 1 && f.canAct && (r === "too-high" || r === "too-low"))) return null;
  return <p className="rv-note" data-testid="rv-direction">{r === "too-high" ? "Your last answer was too high." : "Your last answer was too low."}</p>;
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
 * Tick boxes for set answers (Ripple Effects "direct", the Valley Planner). First miss: the first wrong pick is greyed
 * out (engine), the right picks show "✓ right" and any other wrong pick still ticked shows ✗ and is struck through (state
 * is never shown by colour alone, QA 3); second miss: the model's ticks show and only Check stays.
 */
export function Ticks({ st, options, ticked, setTicked, label, outLabel, extra }: {
  st: ExerciseState; options: readonly AnswerOption[]; ticked: string[]; setTicked: (f: (t: string[]) => string[]) => void; label: string; outLabel: string;
  extra?: (o: AnswerOption) => string;
}) {
  const f = flags(st);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  return (
    <div className="rv-ticks" role="group" aria-label={label} data-rv-idle="true">
      {options.map((o) => {
        const on = shown.includes(o.id);
        const out = st.eliminated.includes(o.id);
        const ok = parts[o.id] === true && on;
        const bad = parts[o.id] === false && on && !out;
        const cls = ["rv-tick", on ? "is-on" : "", out ? "is-out" : "", ok ? "is-ok" : "", bad ? "is-bad" : "", model && f.canAct && on ? "is-model" : "", f.solved && on ? "is-right" : ""].join(" ");
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-pressed={on}
            aria-label={`${o.text}${extra ? `, ${extra(o).replace(/^1 cr$/, "1 credit").replace(/ cr$/, " credits")}` : ""}${out ? ` (checked: ${outLabel})` : ok ? " (checked: right)" : bad ? ` (checked: ${outLabel})` : ""}`}
            aria-disabled={!f.canAct || out || !!model} tabIndex={!f.canAct || out || !!model ? -1 : undefined}
            onClick={() => {
              if (!f.canAct || model || out) return;
              audio.play("tap", { gain: 0.3 });
              setTicked((t) => (t.includes(o.id) ? t.filter((x) => x !== o.id) : [...t, o.id]));
            }}
          >
            <span className="rv-tick-box" aria-hidden="true">{bad ? "✗" : on ? "✓" : ""}</span>
            <span className="rv-tick-text">{o.text}{ok && !extra && <span className="rv-tick-ok" aria-hidden="true">✓ right</span>}</span>
            {extra && (
              <span className="rv-tick-side" aria-hidden="true">
                <span className="rv-tick-extra">{extra(o)}</span>
                {ok && <span className="rv-tick-ok">✓<span className="rv-ok-word"> right</span></span>}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
