import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption, AnswerValue, Exercise } from "../../../engine/types";
import type { ExerciseState } from "../../../engine/session";
import type { BoardProps } from "../../../game/boards";
import { methodFor, modelSteps } from "../hints";
import { GAME_TITLE, type Game, gameOf, indentOf, modeOf } from "../logic";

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

/** Phones on their side (the stage is ≤ ~380 px tall): some boards move the worked steps into the scene column. */
export const SHORT_LANDSCAPE = "(orientation: landscape) and (max-height: 480px)";

/** True when focus sits on Check / Done / Run or on a control a miss just disabled (a reset or a greyed-out option). */
export const focusOnDone = () => {
  const e = document.activeElement as HTMLElement | null;
  return e?.dataset.testid === "done" || e?.getAttribute("aria-disabled") === "true";
};

/** Focus an element (keyboard users only), after React has painted. */
export const focusSoon = (sel: string) =>
  window.setTimeout(() => (document.querySelector(sel) as HTMLElement | null)?.focus({ preventScroll: true }), 40);

/** Focus the first enabled element matching one of `sels`, in order (keyboard users only), after React has painted. */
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
    if (st.phase !== "answering" || st.attempts === 0 || !(kb.current || focusOnDone())) return;
    focusSoon(selector);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** The stage: inner-game tab, the scene (picture) and the panel (controls). */
export function Stage({ ex, scene, panel, sub, extra }: { ex: Exercise; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  const game: Game = gameOf(ex);
  const mode = modeOf(ex);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, v]) => [`data-${k}`, v]));
  return (
    <div className={`aw-stage game-${game} mode-${mode}`} data-testid="aw-board" data-mode={mode} data-game={game} {...data}>
      <div className={`aw-tab tab-${game}`}>
        <span className="aw-tab-dot" aria-hidden="true" />
        <span className="aw-tab-title">{GAME_TITLE[game]}</span>
        {sub && <span className="aw-tab-sub">{sub}</span>}
      </div>
      <div className="aw-layout">
        <section className="aw-scene" aria-label="Picture">{scene}</section>
        <section className="aw-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** A code line with its indent drawn as guides (4 spaces = one step), so indentation is visible, not just spacing. */
export function CodeLine({ text, mono = true }: { text: string; mono?: boolean }) {
  const depth = indentOf(text);
  return (
    <span className={`aw-line ${mono ? "is-mono" : ""}`} style={{ "--depth": depth } as React.CSSProperties}>
      {Array.from({ length: depth }, (_, i) => <span key={i} className="aw-indent" aria-hidden="true" />)}
      <span className="aw-line-text">{text.trimStart()}</span>
    </span>
  );
}
/** Spoken form of a code line's indent (screen readers don't announce leading spaces). */
export const indentWords = (text: string) => ["", "indented once: ", "indented twice: ", "indented three times: "][indentOf(text)] ?? "";

/** A code card: Python lines (monospace) or block rows (each with a depth), with optional highlight per row. */
export function CodeCard({ title, rows, label, kind = "python", mark }: { title: string; rows: readonly { text: string; depth?: number }[]; label: string; kind?: "python" | "blocks"; mark?: (i: number) => string | undefined }) {
  return (
    <figure className={`aw-code is-${kind}`} role="img" aria-label={label} data-testid="aw-code">
      <figcaption className="aw-code-title">{title}</figcaption>
      <ol className="aw-code-rows">
        {rows.map((r, i) => (
          <li key={i} className={`aw-code-row ${mark?.(i) ?? ""}`}>
            {kind === "python" && <span className="aw-ln" aria-hidden="true">{i + 1}</span>}
            {kind === "blocks"
              ? <span className="aw-block" style={{ "--depth": r.depth ?? 0 } as React.CSSProperties}>{r.text}</span>
              : <CodeLine text={r.text} />}
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** A small data card (givens): label/value rows. */
export function DataCard({ rows, title, note }: { rows: readonly (readonly [string, string])[]; title?: string; note?: string }) {
  return (
    <div className="aw-card">
      {title && <p className="aw-card-title">{title}</p>}
      <dl>
        {rows.map(([k, v]) => (
          <div key={k} className="aw-card-row"><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {note && <p className="aw-card-note">{note}</p>}
    </div>
  );
}

/** The method card shown after a first miss (kept while the model shows). */
export function Method({ ex, st }: { ex: Exercise; st: ExerciseState }) {
  if (st.hintStage < 1) return null;
  return <p className="aw-method" data-testid="aw-method">{methodFor(ex)}</p>;
}

/** Worked model (second miss): one step per runner step, then all of them while the child confirms. */
export function ModelSteps({ ex, st, alongIndex }: { ex: Exercise; st: ExerciseState; alongIndex: number }) {
  const f = flags(st);
  const steps = modelSteps(ex);
  if (!(st.hintStage >= 2 && steps.length > 0)) return null;
  const upTo = alongIndex >= 0 ? alongIndex : f.canAct || f.solved ? steps.length - 1 : -1;
  return (
    <div className="aw-model" data-testid="model-steps">
      <p className="aw-model-title">How Hoot works it out</p>
      <ol>
        {steps.map((s, i) => (
          <li key={i} className={i <= upTo ? "is-on" : ""} aria-hidden={i > upTo}>{s}</li>
        ))}
      </ol>
    </div>
  );
}

/** Answer options (choice): tap or Enter/Space; text and optional picture (bars, particles). */
export function Options({ st, act, busy, options, label = "Choose", art, mono = false }: Pick<BoardProps, "st" | "act" | "busy"> & { options: readonly AnswerOption[]; label?: string; art?: (key: string) => React.ReactNode; mono?: boolean }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  useFocusAfterMiss(st, '.aw-opt.is-model, .aw-opt:not([aria-disabled="true"])');
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`aw-options ${art ? "has-art" : ""} ${mono ? "is-mono" : ""} n-${options.length}`} role="group" aria-label={label} data-aw-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && st.model === o.id && f.canAct;
        const cls = ["aw-opt", f.solved && picked && right.includes(o.id) ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (checked: not this one)" : f.solved && picked ? " (correct)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${(o.text ?? "").replace(/\n/g, ", then ")}${state}`}
            aria-disabled={!f.canAct || out} tabIndex={!f.canAct || out ? -1 : undefined}
            onClick={() => {
              if (!f.canAct || out) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            {art && o.art && <span className="aw-opt-art">{art(o.art)}</span>}
            <span className="aw-opt-text">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The check / test button for multi-part answers (dial, sort, tick, order). */
export function CheckButton({ st, ready, onPress, label, text }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string; text: string }) {
  const f = flags(st);
  return (
    <button
      type="button"
      className={`aw-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${f.modelOn && f.canAct ? "is-model" : ""}`}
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
 * Keypad answers (numeric, whole numbers): digits, delete, Done; physical keys work too. Every typical wrong answer
 * can be typed (the first-miss hint diagnoses it), 0 included. First miss: the entry clears and focus goes to Done;
 * second miss: the modelled answer is filled in and only Done stays, to confirm.
 */
export function Keypad({ st, act, busy, unit, maxLen = 4, label }: Pick<BoardProps, "st" | "act" | "busy"> & { unit: string; maxLen?: number; label: string }) {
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
      if (e.length >= maxLen) return e;
      return (e + k).replace(/^0+(?=\d)/, "");
    });
  };
  const done = () => {
    if (!f.canAct) return;
    const s = entryRef.current;
    const v = modelValue ?? (s === "" ? NaN : Number(s));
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

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "back"];
  const keyLabel = (k: string) => (k === "back" ? "Delete the last digit" : `Type ${k}`);
  const shown = entry;
  return (
    <div className="aw-keyblock">
      <div className={`aw-display ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${modelValue !== null && f.canAct ? "is-model" : ""}`} data-testid="aw-display" aria-live="polite" aria-label={`Your answer: ${entry || "empty"} ${unit}`}>
        <span className="aw-display-num">{shown || "–"}</span>
        <span className="aw-display-unit">{unit}</span>
      </div>
      <div className={`aw-keypad ${modelValue !== null ? "is-model-on" : ""}`} role="group" aria-label={label} data-aw-idle="true">
        {keys.map((k) => (
          <button key={k} type="button" className={`aw-key ${k === "back" ? "is-sym" : ""}`} data-testid="key" data-value={k} aria-label={keyLabel(k)} aria-disabled={!f.canAct || modelValue !== null} tabIndex={!f.canAct || modelValue !== null ? -1 : undefined} onClick={() => press(k)}>
            {k === "back" ? "⌫" : k}
          </button>
        ))}
        <button
          type="button"
          className={`aw-key is-done ${modelValue !== null && f.canAct ? "is-model" : ""}`}
          data-testid="done"
          aria-label={entry ? `Done: ${entry} ${unit}` : "Done (nothing typed yet)"}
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
  return <p className="aw-note" data-testid="aw-direction">{r === "too-high" ? "Your last answer was too high." : "Your last answer was too low."}</p>;
}

/**
 * Pointer drag for cards (tap and keyboard alternatives always exist). Calls onDrop with the element under the
 * pointer that carries `data-drop`, if any. A short move (< 8 px) counts as a tap, handled by onClick instead.
 */
export function useDrag(onDrop: (cardId: string, target: string) => void, enabled: boolean) {
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; dx: number; dy: number } | null>(null);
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
    setDrag({ id: s.id, x: e.clientX, y: e.clientY, dx, dy });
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
  /** Props for a draggable card. */
  const handlers = (id: string) => ({ onPointerDown: onPointerDown(id), onPointerMove, onPointerUp, onPointerCancel });
  const style = (id: string): React.CSSProperties | undefined => (drag?.id === id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 5, position: "relative" } : undefined);
  return { handlers, style, dragging: drag?.id ?? null, wasDrag: () => suppressClick.current };
}

/**
 * Tick list (set answers): tick options, then Check. After a miss, ticks that were right stay and get "is-ok"; the
 * first wrong tick is greyed out (engine `eliminated`). The model ticks exactly the right options. Focus after a
 * miss: Check if something is still ticked, else the first option still available (never a disabled control).
 */
export function Ticks({ st, act, busy, options, label, checkLabel, outText = "checked: not this one" }: Pick<BoardProps, "st" | "act" | "busy"> & { options: readonly AnswerOption[]; label: string; checkLabel: string; outText?: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [ticked, setTicked] = useState<string[]>([]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    if (kb.current || focusOnDone()) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => {
    if (!f.canAct || model || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  };
  return (
    <div className="aw-tickwrap">
      <div className="aw-ticks" role="group" aria-label={label} data-aw-idle="true">
        {options.map((o) => {
          const on = shown.includes(o.id);
          const out = st.eliminated.includes(o.id);
          const ok = parts[o.id] === true && on;
          const cls = ["aw-tick", on ? "is-on" : "", out ? "is-out" : "", ok ? "is-ok" : "", model && f.canAct && on ? "is-model" : "", f.solved && on ? "is-right" : ""].join(" ");
          return (
            <button
              key={o.id}
              type="button"
              className={cls}
              data-testid="choice"
              data-value={o.id}
              aria-pressed={on}
              aria-label={`${label}: ${o.text}${out ? ` (${outText})` : ok ? " (checked: right)" : ""}`}
              aria-disabled={!f.canAct || out || !!model} tabIndex={!f.canAct || out || !!model ? -1 : undefined}
              onClick={() => toggle(o.id)}
            >
              <span className="aw-tick-box" aria-hidden="true">{on ? "✓" : ""}</span>
              <span className="aw-tick-text">{o.text}</span>
            </button>
          );
        })}
      </div>
      <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `${checkLabel}: ${shown.length} ticked` : "Check: tick at least one first"} text="Check" onPress={() => submit(shown)} />
    </div>
  );
}
