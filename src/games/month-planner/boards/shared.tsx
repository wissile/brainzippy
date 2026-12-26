import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption, AnswerValue, Exercise } from "../../../engine/types";
import type { ExerciseState } from "../../../engine/session";
import type { BoardProps } from "../../../game/boards";
import { hintFor, methodFor, modelSteps } from "../hints";
import { GAME_TITLE, type Game, fmt, gameOf, modeOf, toCents } from "../logic";

/** Board state flags shared by every inner game. */
export function flags(st: ExerciseState) {
  const canAct = st.phase === "answering";
  const fb = st.feedback;
  const solved = st.phase === "solved" || (st.phase === "feedback" && !!fb?.correct);
  const wrongNow = st.phase === "feedback" && fb?.correct === false;
  return { canAct, solved, wrongNow, hinted: st.hintStage >= 1, modelOn: st.hintStage === 2, reveal: solved || st.hintStage === 2 };
}

/** Submit through the engine (only while answering). */
export function useSubmit({ st, act, busy }: Pick<BoardProps, "st" | "act" | "busy">) {
  return (value: AnswerValue) => {
    if (st.phase !== "answering") return;
    busy?.();
    act({ type: "SUBMIT", value });
  };
}

/** The last input's modality, kept across boards (a board's own flag would start over when a new board mounts). */
let lastInputKeyboard = false;
const isNavKey = (k: string) => k === "Tab" || k === "Enter" || k === " " || k.startsWith("Arrow");
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { if (isNavKey(e.key)) lastInputKeyboard = true; }, true);
  window.addEventListener("pointerdown", () => { lastInputKeyboard = false; }, true);
}
/** True while the last input came from the keyboard (focus is only moved for keyboard users). */
export function useKeyboardFlag() {
  const kb = useRef(lastInputKeyboard);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (isNavKey(e.key)) kb.current = true; };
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
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find((x) => x.getAttribute("aria-disabled") !== "true" && x.tabIndex >= 0 && x.getClientRects().length > 0);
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
      const board = document.querySelector('[data-testid="mp-board"]');
      const first = Array.from(board?.querySelectorAll<HTMLElement>("button") ?? []).find((e) => e.getAttribute("aria-disabled") !== "true" && e.tabIndex >= 0 && !e.closest('[aria-hidden="true"]') && e.getClientRects().length > 0);
      if (first) first.focus({ preventScroll: true });
      else t = window.setTimeout(tick, 150);
    };
    t = window.setTimeout(tick, 80);
    return () => window.clearTimeout(t);
  }, [id]);
}

/** The status chip: the month's plan, one tick per solved item this round (the story's goal: a plan that lasts). */
function MonthBadge({ progress }: { progress: BoardProps["progress"] }) {
  const pr = progress ?? { done: 0, total: 8 };
  const done = Math.min(pr.total, pr.done);
  return (
    <span className="mp-badge" data-testid="mp-status" role="img" aria-label={`Month plan: ${done} of ${pr.total} jobs done this round`}>
      <span className="mp-badge-dots" aria-hidden="true">
        {Array.from({ length: pr.total }, (_, i) => <span key={i} className={`mp-badge-dot ${i < done ? "is-on" : ""}`}>{i < done ? "✓" : ""}</span>)}
      </span>
      <span className="mp-badge-text">{`${done}/${pr.total} jobs`}</span>
    </span>
  );
}

/** The stage: inner-game tab, the scene (cards, tables, the calendar) and the panel (controls). */
export function Stage({ ex, progress, scene, panel, sub, extra }: { ex: Exercise; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  useFocusNewBoard(ex.id);
  const game: Game = gameOf(ex);
  const mode = modeOf(ex);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, v]) => [`data-${k}`, v]));
  return (
    <div className={`mp-stage game-${game} mode-${mode}`} data-testid="mp-board" data-mode={mode} data-game={game} data-stage={progress?.done ?? 0} {...data}>
      <div className="mp-tabrow">
        <div className={`mp-tab tab-${game}`}>
          <span className="mp-tab-dot" aria-hidden="true" />
          <span className="mp-tab-title">{GAME_TITLE[game]}</span>
          {sub && <span className="mp-tab-sub">{sub}</span>}
        </div>
        <MonthBadge progress={progress} />
      </div>
      <div className="mp-layout">
        <section className="mp-scene" aria-label={GAME_TITLE[game]}>
          {/* the item's text alternative (givens only, never the answer; unit-tested), read before the scene */}
          <p className="sr-only" data-testid="mp-a11y">{ex.a11yDescription}</p>
          {scene}
        </section>
        <section className="mp-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** A small note card (labels such as "Simplified model" and "Game numbers"). */
export function Note({ children, testid }: { children: React.ReactNode; testid?: string }) {
  return <p className="mp-note" data-testid={testid}>{children}</p>;
}

/**
 * The method card shown after a first miss. A keypad miss that wasn't a named misconception leads with "too high" or
 * "too low" in the same card (one box, so the scene keeps its room on phones).
 */
export function Method({ ex, st, say }: { ex: Exercise; st: ExerciseState; say?: BoardProps["say"] }) {
  if (st.hintStage < 1) return null;
  const r = st.check?.reason;
  const dir = st.hintStage === 1 && st.phase === "answering" && (r === "too-high" || r === "too-low") ? (r === "too-high" ? "Your last answer was too high." : "Your last answer was too low.") : "";
  // the diagnosed first-miss line, so the child can hear (and read in the caption) the hint again after the helper leaves
  const line = hintFor({ exercise: ex, lastAnswer: st.lastAnswer });
  return (
    <div className="mp-method" data-testid="mp-method">
      <p className="mp-method-text">
        {dir && <><b className="mp-dir" data-testid="mp-direction">{dir}</b> </>}
        {methodFor(ex)}
      </p>
      {say && st.phase === "answering" && (
        <button type="button" className="mp-rehint" data-testid="mp-rehint" aria-label="Hear the hint again" onClick={() => { audio.play("tap", { gain: 0.3 }); void say(line); }}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" /><path d="M16 8.5a4.5 4.5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      )}
    </div>
  );
}

/** Worked model (second miss): one step per runner step, then all of them while the child confirms. */
export function ModelSteps({ ex, st, alongIndex }: { ex: Exercise; st: ExerciseState; alongIndex: number }) {
  const f = flags(st);
  const steps = modelSteps(ex);
  if (!(st.hintStage >= 2 && steps.length > 0)) return null;
  const upTo = alongIndex >= 0 ? alongIndex : f.canAct || f.solved ? steps.length - 1 : -1;
  return (
    <div className="mp-model" data-testid="model-steps" id="mp-model-steps">
      <p className="mp-model-title">How Budge works it out</p>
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
  useFocusAfterMiss(st, [".mp-opt.is-model", '.mp-opt:not([aria-disabled="true"])']);
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`mp-options n-${options.length} ${cols ? `cols-${cols}` : ""}`} role="group" aria-label={label} data-mp-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && st.model === o.id && f.canAct;
        const ok = f.solved && picked && right.includes(o.id);
        const cls = ["mp-opt", ok ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const pressable = f.canAct && !out;
        // "(worked answer)" only on the modelled option, and only while it can be pressed
        const state = out ? " (checked: not this one)" : ok ? " (correct)" : isModel && pressable ? " (worked answer)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-describedby={isModel && pressable ? "mp-model-steps" : undefined}
            aria-disabled={!pressable} tabIndex={!pressable ? -1 : undefined}
            {...(dropTarget && !out ? drag.handlers(o.id) : {})}
            style={drag.style(o.id)}
            onClick={() => {
              if (!pressable || drag.wasDrag()) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="mp-opt-mark" aria-hidden="true">{out ? "✗" : ok ? "✓" : ""}</span>
            <span className="mp-opt-text">{o.text}</span>
          </button>
        );
      })}
    </div>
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

/** "45" → 45, "3.6" → 3.6, "" → NaN (dollars). */
export function parseEntry(s: string): number {
  return s === "" || s === "." ? NaN : Number(s);
}
/** The amount an entry stands for, in the house money style ("45¢", "$45.00"), or "" for no entry. */
export function entryAmount(s: string): string {
  const v = parseEntry(s);
  return Number.isFinite(v) ? fmt(toCents(v)) : "";
}

/**
 * Money keypad (numeric, dollars): digits, a decimal point for cents, delete, Done; physical keys work too. Below $1 a
 * ¢ helper shows what the entry means ("0.45" = 45¢). Every typical wrong answer can be typed (the first-miss hint
 * diagnoses it). Enter on a focused key types that key (never submits); Enter with no button focused submits. First
 * miss: the entry clears and focus goes to Done; second miss: the modelled answer is filled in and only Done stays.
 */
export function MoneyKeypad({ st, act, busy, label, maxLen = 6 }: Pick<BoardProps, "st" | "act" | "busy"> & { label: string; maxLen?: number }) {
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
      if (k === ".") return e.includes(".") ? e : `${e === "" ? "0" : e}.`;
      const digits = e.replace(/\./g, "");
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

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"];
  const keyLabel = (k: string) => (k === "back" ? "Delete the last digit" : k === "." ? "Type a decimal point for cents" : `Type ${k}`);
  const amount = entryAmount(entry);
  const v = parseEntry(entry);
  const cents = Number.isFinite(v) && v > 0 && v < 1;
  const isModel = modelValue !== null && f.canAct;
  return (
    <div className="mp-keyblock">
      <div className={`mp-display ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`} data-testid="mp-display" role="status" aria-live="polite">
        <span className="sr-only">Your answer: {amount || "nothing typed yet"}</span>
        <span className="mp-display-sign" aria-hidden="true">$</span>
        <span className="mp-display-num" aria-hidden="true">{entry || "–"}</span>
        {cents && <span className="mp-display-cents" data-testid="mp-cents" aria-hidden="true">= {amount}</span>}
      </div>
      <div className={`mp-keypad ${modelValue !== null ? "is-model-on" : ""}`} role="group" aria-label={label} data-mp-idle="true">
        {keys.map((k) => (
          <button key={k} type="button" className={`mp-key ${k === "back" || k === "." ? "is-sym" : ""}`} data-testid="key" data-value={k} aria-label={keyLabel(k)} aria-disabled={!f.canAct || modelValue !== null} tabIndex={!f.canAct || modelValue !== null ? -1 : undefined} onClick={() => press(k)}>
            {k === "back" ? "⌫" : k}
          </button>
        ))}
        <button
          type="button"
          className={`mp-key is-done ${isModel ? "is-model" : ""}`}
          data-testid="done"
          aria-label={`Done: ${amount || "nothing typed"}${isModel ? " (worked answer)" : ""}`}
          aria-describedby={isModel ? "mp-model-steps" : undefined}
          aria-disabled={!f.canAct} tabIndex={!f.canAct ? -1 : undefined}
          onClick={done}
        >
          Done
        </button>
      </div>
    </div>
  );
}

/** A labelled pair of bars (e.g. the plan's total beside the pay), numbers in text, never colour alone. */
export function Bars({ rows, max, testid, caption }: { rows: readonly { label: string; value: number; tone: string; mark?: string }[]; max: number; testid?: string; caption?: string }) {
  return (
    <div className="mp-bars" data-testid={testid}>
      {caption && <p className="mp-bars-cap">{caption}</p>}
      {rows.map((r) => (
        <div key={r.label} className="mp-bar-row">
          <span className="mp-bar-label">{r.label}</span>
          <span className="mp-bar-track" aria-hidden="true"><span className={`mp-bar-fill tone-${r.tone}`} style={{ width: `${Math.max(2, Math.min(100, (r.value / max) * 100))}%` }} /></span>
          <span className="mp-bar-num">{fmt(r.value)}</span>
          {r.mark && <span className="mp-bar-mark">{r.mark}</span>}
        </div>
      ))}
    </div>
  );
}
