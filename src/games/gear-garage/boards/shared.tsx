import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption, AnswerValue, Exercise } from "../../../engine/types";
import type { ExerciseState } from "../../../engine/session";
import type { BoardProps } from "../../../game/boards";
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
    const onPointer = () => (kb.current = false);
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
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find((x) => x.getAttribute("aria-disabled") !== "true" && x.tabIndex >= 0);
      if (e) return e.focus({ preventScroll: true });
    }
  }, 40);

/** After a miss (and at the model), keyboard focus goes to a control that answers Enter sensibly, never a disabled one. */
export function useFocusAfterMiss(st: ExerciseState, selectors: readonly string[]) {
  const kb = useKeyboardFlag();
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !kb.current) return;
    focusFirstSoon(selectors);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** The status chip: the Hill Climb Day checklist, one check per solved item this round (the story's goal). */
function ChecklistBadge({ progress }: { progress: BoardProps["progress"] }) {
  const pr = progress ?? { done: 0, total: 8 };
  const done = Math.min(pr.total, pr.done);
  return (
    <span className="gg-badge" data-testid="gg-status" role="img" aria-label={`Hill Climb Day checklist: ${done} of ${pr.total} checks done this round`}>
      <span className="gg-badge-dots" aria-hidden="true">
        {Array.from({ length: pr.total }, (_, i) => <span key={i} className={`gg-badge-dot ${i < done ? "is-on" : ""}`}>{i < done ? "✓" : ""}</span>)}
      </span>
      <span className="gg-badge-text">{done}/{pr.total} checks</span>
    </span>
  );
}

/** The last input's modality, kept across boards (a board's own useKeyboardFlag starts over when a new board mounts). */
let lastInputKeyboard = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) lastInputKeyboard = true; }, true);
  window.addEventListener("pointerdown", () => { lastInputKeyboard = false; }, true);
}
/**
 * A new board for a keyboard user: when focus has nowhere to be (it fell to the page after Start, or the last board's
 * confirmed control unmounted), it goes to the board's first usable control once the board accepts answers.
 */
function useFocusNewBoard(id: string) {
  useEffect(() => {
    let tries = 0;
    let t = 0;
    const tick = () => {
      const a = document.activeElement as HTMLElement | null;
      const lost = !a || a === document.body || !document.contains(a);
      if (!lastInputKeyboard || !lost || tries++ > 80) return;
      const board = document.querySelector('[data-testid="gg-board"]');
      const first = Array.from(board?.querySelectorAll<HTMLElement>('button, [role="slider"], [tabindex="0"]') ?? []).find((e) => e.getAttribute("aria-disabled") !== "true" && e.tabIndex >= 0 && !e.closest('[aria-hidden="true"]') && e.getClientRects().length > 0);
      if (first) first.focus({ preventScroll: true });
      else t = window.setTimeout(tick, 150);
    };
    t = window.setTimeout(tick, 80);
    return () => window.clearTimeout(t);
  }, [id]);
}

/** The stage: inner-game tab, the scene (diagram or tables) and the panel (controls). */
export function Stage({ ex, progress, scene, panel, sub, extra }: { ex: Exercise; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  useFocusNewBoard(ex.id);
  const game: Game = gameOf(ex);
  const mode = modeOf(ex);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, val]) => [`data-${k}`, val]));
  return (
    <div className={`gg-stage game-${game} mode-${mode}`} data-testid="gg-board" data-mode={mode} data-game={game} data-stage={progress?.done ?? 0} {...data}>
      <div className="gg-tabrow">
        <div className={`gg-tab tab-${game}`}>
          <span className="gg-tab-dot" aria-hidden="true" />
          <span className="gg-tab-title">{GAME_TITLE[game]}</span>
          {sub && <span className="gg-tab-sub">{sub}</span>}
        </div>
        <ChecklistBadge progress={progress} />
      </div>
      <div className="gg-layout">
        <section className="gg-scene" aria-label={GAME_TITLE[game]}>
          {/* the item's text alternative (givens only, never the answer; unit-tested), read before the diagram */}
          <p className="sr-only" data-testid="gg-a11y">{ex.a11yDescription}</p>
          {scene}
        </section>
        <section className="gg-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** A small data card (givens): label/value rows. */
export function DataCard({ rows, title, note }: { rows: readonly (readonly [string, string])[]; title?: string; note?: string }) {
  return (
    <div className="gg-card">
      {title && <p className="gg-card-title">{title}</p>}
      {rows.length > 0 && (
        <dl>
          {rows.map(([k, v]) => <div key={k} className="gg-card-row"><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {note && <p className="gg-card-note">{note}</p>}
    </div>
  );
}

/**
 * The method card shown after a first miss. A keypad miss that wasn't a named misconception leads with "too high" or
 * "too low" in the same card (one box, so the diagram keeps its room on phones).
 */
export function Method({ ex, st, lead }: { ex: Exercise; st: ExerciseState; lead?: { text: string; testid: string } }) {
  if (st.hintStage < 1) return null;
  const r = st.check?.reason;
  const dir = st.hintStage === 1 && st.phase === "answering" && (r === "too-high" || r === "too-low") ? (r === "too-high" ? "Your last answer was too high." : "Your last answer was too low.") : "";
  return (
    <p className="gg-method" data-testid="gg-method">
      {dir && <><b className="gg-dir" data-testid="gg-direction">{dir}</b> </>}
      {lead && <><b className="gg-dir" data-testid={lead.testid}>{lead.text}</b> </>}
      {methodFor(ex)}
    </p>
  );
}

/** Worked model (second miss): one step per runner step, then all of them while the child confirms. */
export function ModelSteps({ ex, st, alongIndex }: { ex: Exercise; st: ExerciseState; alongIndex: number }) {
  const f = flags(st);
  const steps = modelSteps(ex);
  if (!(st.hintStage >= 2 && steps.length > 0)) return null;
  const upTo = alongIndex >= 0 ? alongIndex : f.canAct || f.solved ? steps.length - 1 : -1;
  return (
    <div className="gg-model" data-testid="model-steps">
      <p className="gg-model-title">How Dabble works it out</p>
      <ol>
        {steps.map((s, i) => <li key={i} className={i <= upTo ? "is-on" : ""} aria-hidden={i > upTo}>{s}</li>)}
      </ol>
    </div>
  );
}

/** Answer options (choice): tap or Enter/Space. A ruled-out option shows ✗ and a struck-through label, not colour alone. */
export function Options({ st, act, busy, options, label = "Choose", cols, dropTarget }: Pick<BoardProps, "st" | "act" | "busy"> & { options: readonly AnswerOption[]; label?: string; cols?: number; dropTarget?: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  // optional drag (tap and keyboard always work): drop an option on the scene's `data-drop` target to choose it
  const drag = useDrag((id, target) => {
    if (target !== dropTarget || !f.canAct || st.eliminated.includes(id)) return;
    audio.play("drop", { gain: 0.4 });
    submit(id);
  }, !!dropTarget && f.canAct);
  useFocusAfterMiss(st, ['.gg-opt.is-model', '.gg-opt:not([aria-disabled="true"])']);
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`gg-options n-${options.length} ${cols ? `cols-${cols}` : ""}`} role="group" aria-label={label} data-gg-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && st.model === o.id && f.canAct;
        const ok = f.solved && picked && right.includes(o.id);
        const cls = ["gg-opt", ok ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (checked: not this one)" : ok ? " (correct)" : isModel ? " (worked answer)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-disabled={!f.canAct || out} tabIndex={!f.canAct || out ? -1 : undefined}
            {...(dropTarget && !out ? drag.handlers(o.id) : {})}
            style={drag.style(o.id)}
            onClick={() => {
              if (!f.canAct || out || drag.wasDrag()) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="gg-opt-mark" aria-hidden="true">{out ? "✗" : ok ? "✓" : ""}</span>
            <span className="gg-opt-text">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * A diagram frame that keeps a fixed aspect ratio inside the scene, with an SVG filling it and HTML controls laid over
 * it at viewBox coordinates (`at(x, y)` → CSS left/top in %), so controls on a diagram are real <button>s.
 */
export function Frame({ w, h, children, svg, label, className = "" }: { w: number; h: number; svg: React.ReactNode; label: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={`gg-frame ${className}`} style={{ "--ar": `${w} / ${h}`, "--arn": w / h } as React.CSSProperties}>
      <svg className="gg-diagram" viewBox={`0 0 ${w} ${h.toFixed(1)}`} role="img" aria-label={label} data-testid="gg-diagram">{svg}</svg>
      {children}
    </div>
  );
}
export const at = (x: number, y: number, w: number, h: number): React.CSSProperties => ({ left: `${(x / w) * 100}%`, top: `${(y / h) * 100}%` });

/** The check button for multi-part answers. */
export function CheckButton({ st, ready, onPress, label, text }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string; text: string }) {
  const f = flags(st);
  return (
    <button
      type="button"
      className={`gg-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${f.modelOn && f.canAct ? "is-model" : ""}`}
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
 * Pointer drag for options (tap and keyboard alternatives always exist). Calls onDrop with the `data-drop` value of the
 * element under the pointer, if any. A short move (< 8 px) counts as a tap, handled by onClick instead.
 */
export function useDrag(onDrop: (id: string, target: string) => void, enabled: boolean) {
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const start = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const suppress = useRef(false);
  const handlers = (id: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled || e.button !== 0) return;
      start.current = { id, x: e.clientX, y: e.clientY, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const s0 = start.current;
      if (!s0) return;
      const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
      if (!s0.moved && Math.hypot(dx, dy) < 8) return;
      s0.moved = true;
      setDrag({ id: s0.id, dx, dy });
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const s0 = start.current;
      start.current = null;
      if (!s0 || !s0.moved) return;
      suppress.current = true;
      window.setTimeout(() => (suppress.current = false), 0);
      setDrag(null);
      const el = e.currentTarget;
      const prev = el.style.pointerEvents;
      el.style.pointerEvents = "none";
      const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-drop]");
      el.style.pointerEvents = prev;
      if (hit?.dataset.drop) onDrop(s0.id, hit.dataset.drop);
    },
    onPointerCancel: () => {
      start.current = null;
      setDrag(null);
    },
  });
  const style = (id: string): React.CSSProperties | undefined => (drag?.id === id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 5, position: "relative", touchAction: "none" } : undefined);
  return { handlers, style, wasDrag: () => suppress.current };
}

/** "3/2" → 1.5, "1.5" → 1.5, "" → NaN. */
export function parseEntry(s: string): number {
  if (s.includes("/")) {
    const [a, b] = s.split("/");
    const x = Number(a), y = Number(b);
    return a && b && y !== 0 ? x / y : NaN;
  }
  return s === "" || s === "." ? NaN : Number(s);
}

/**
 * Keypad answers (numeric): digits, decimal point (and a fraction bar where a half may be typed as 3/2), delete, Done;
 * physical keys work too. Every typical wrong answer can be typed (the first-miss hint diagnoses it). First miss: the
 * entry clears and focus goes to Done; second miss: the modelled answer is filled in and only Done stays, to confirm.
 */
export function Keypad({ st, act, busy, unit, maxLen = 6, label, fraction = false }: Pick<BoardProps, "st" | "act" | "busy"> & { unit: string; maxLen?: number; label: string; fraction?: boolean }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [entry, setEntry] = useState("");
  const entryRef = useRef(entry);
  entryRef.current = entry;
  const modelValue = f.modelOn && typeof st.model === "number" ? st.model : null;
  useEffect(() => setEntry(""), [st.exercise.id]);
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setEntry(modelValue !== null ? String(Math.round(modelValue * 100) / 100) : "");
    if (kb.current) focusFirstSoon(['[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const press = (k: string) => {
    if (!f.canAct || modelValue !== null) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setEntry((e) => {
      if (k === "back") return e.slice(0, -1);
      if (k === "/") return !fraction || e.includes("/") || e.includes(".") || e === "" ? e : `${e}/`;
      if (k === ".") return e.includes(".") || e.includes("/") ? e : `${e === "" ? "0" : e}.`;
      const digits = e.replace(/[./]/g, "");
      if (digits.length >= maxLen) return e;
      if (e.includes(".") && e.split(".")[1]!.length >= 2) return e;
      return (e + k).replace(/^0+(?=\d)/, "");
    });
  };
  const done = () => {
    if (!f.canAct) return;
    const v = modelValue ?? parseEntry(entryRef.current);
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
      else if (e.key === "/" && fraction) press("/");
      else if (e.key === "Backspace") press("back");
      // Enter on a focused button presses that button (a digit key types its digit; Done submits); Enter with no button
      // focused submits the entry.
      else if (e.key === "Enter" && tgt?.tagName !== "BUTTON") {
        e.preventDefault();
        done();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", fraction ? "/" : null, "back"].filter((k): k is string => k !== null);
  const keyLabel = (k: string) => (k === "back" ? "Delete the last digit" : k === "." ? "Type a decimal point" : k === "/" ? "Type a fraction bar" : `Type ${k}`);
  return (
    <div className="gg-keyblock">
      <div className={`gg-display ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${modelValue !== null && f.canAct ? "is-model" : ""}`} data-testid="gg-display" aria-live="polite" aria-label={`Your answer: ${entry || "empty"} ${unit}`}>
        <span className="gg-display-num">{entry || "–"}</span>
        {unit && <span className="gg-display-unit">{unit}</span>}
      </div>
      <div className={`gg-keypad ${fraction ? "has-frac" : ""} ${modelValue !== null ? "is-model-on" : ""}`} role="group" aria-label={label} data-gg-idle="true">
        {keys.map((k) => (
          <button key={k} type="button" className={`gg-key ${k === "back" || k === "." || k === "/" ? "is-sym" : ""}`} data-testid="key" data-value={k} aria-label={keyLabel(k)} aria-disabled={!f.canAct || modelValue !== null} tabIndex={!f.canAct || modelValue !== null ? -1 : undefined} onClick={() => press(k)}>
            {k === "back" ? "⌫" : k}
          </button>
        ))}
        <button
          type="button"
          className={`gg-key is-done ${modelValue !== null && f.canAct ? "is-model" : ""}`}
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
