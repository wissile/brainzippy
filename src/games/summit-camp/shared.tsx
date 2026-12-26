import { useEffect, useRef, useState } from "react";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import { VOICE_LINES, renderLine } from "../../audio/voiceLines";
import type { ExerciseState } from "../../engine/session";
import type { AnswerOption, AnswerValue, Exercise } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { RouteStrip } from "./art";
import { GAME_TITLE, formOf, gameOf } from "./generator";
import { hintFor, modelCardLines, safetyLine } from "./logic";

/**
 * Shared pieces for the Summit Camp boards: a tiny store (forms solved this round, for the outro), the stage (inner-game
 * tab, route strip, scene and panel), sentence cards, the hint, model and safety cards, focus helpers that move focus
 * only for keyboard users, and "Hear it again" reading every card still in play.
 */
function store<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      if (Object.is(v, value)) return;
      value = v;
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}
/** Forms solved this round (the outro's words match them) and the last solved exercise. */
export const roundStore = store<{ forms: readonly string[]; lastEx: string }>({ forms: [], lastEx: "" });
export const resetStores = () => roundStore.set({ forms: [], lastEx: "" });
const addSolved = (exId: string, form: string) => {
  const r = roundStore.get();
  if (r.lastEx !== exId) roundStore.set({ forms: [...r.forms, form], lastEx: exId });
};

/** Board state flags shared by every inner game. */
export function flags(st: ExerciseState) {
  const canAct = st.phase === "answering";
  const fb = st.feedback;
  const solved = st.phase === "solved" || (st.phase === "feedback" && !!fb?.correct);
  const wrongNow = st.phase === "feedback" && fb?.correct === false;
  return { canAct, solved, wrongNow, hinted: st.hintStage >= 1, modelOn: st.hintStage === 2 };
}
export function useSubmit({ st, act, busy }: Pick<BoardProps, "st" | "act" | "busy">) {
  return (value: AnswerValue) => {
    if (st.phase !== "answering") return;
    busy?.();
    act({ type: "SUBMIT", value });
  };
}

// ---------------------------------------------------------------- input modality and focus

/** The last input's modality (focus is moved programmatically only for keyboard users, as the runner does). */
let lastInputKeyboard = false;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) lastInputKeyboard = true; }, true);
  window.addEventListener("pointerdown", () => { lastInputKeyboard = false; }, true);
}
export const keyboardUser = () => lastInputKeyboard;
const usable = (e: HTMLElement) => e.getAttribute("aria-disabled") !== "true" && e.tabIndex >= 0 && !e.closest('[aria-hidden="true"]') && e.getClientRects().length > 0;
/** Focus the first usable element matching one of `sels`, in order, after React has painted (keyboard users only). */
export const focusFirstSoon = (sels: readonly string[]) =>
  window.setTimeout(() => {
    if (!lastInputKeyboard) return;
    for (const s of sels) {
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find(usable);
      if (e) return e.focus({ preventScroll: true });
    }
  }, 40);
/** After a miss (and at the model): a keyboard user's focus goes to the first control still worth pressing. */
export function useFocusAfterMiss(st: ExerciseState, selectors: readonly string[]) {
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    focusFirstSoon(selectors);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** A new board for a keyboard user: when focus has nowhere to be, it goes to the board's first usable control. */
function useFocusNewBoard(id: string) {
  useEffect(() => {
    let tries = 0;
    let t = 0;
    const tick = () => {
      const a = document.activeElement as HTMLElement | null;
      const lost = !a || a === document.body || !document.contains(a);
      if (!lastInputKeyboard || !lost || tries++ > 80) return;
      const board = document.querySelector('[data-testid="sc-board"]');
      const first = Array.from(board?.querySelectorAll<HTMLElement>("button") ?? []).find(usable);
      if (first) first.focus({ preventScroll: true });
      else t = window.setTimeout(tick, 150);
    };
    t = window.setTimeout(tick, 80);
    return () => window.clearTimeout(t);
  }, [id]);
}

// ---------------------------------------------------------------- "Hear it again": the prompt, then every card in play

export interface ReadItem { id?: string; line: string }
/** Lines worth hearing again: not ruled out; with the model showing, only the glowing ones (and the scene). */
export function stillInPlay(items: readonly ReadItem[], st: Pick<ExerciseState, "eliminated" | "model" | "exercise">): ReadItem[] {
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : null;
  return items.filter((l) => l.id === undefined || (!st.eliminated.includes(l.id) && (st.model === null || !right || right.includes(l.id))));
}
/**
 * The runner's replay button says the prompt; then this reads the scene and every card still in play, so every card can
 * be heard (J4.10) without one more control per card. A press anywhere else, or a runner line, stops it.
 */
export function useReadCards(st: ExerciseState, items: readonly ReadItem[]) {
  const { speaking } = useApp();
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  const stRef = useRef(st);
  stRef.current = st;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const gen = useRef(0);
  const exId = st.exercise.id;
  useEffect(() => {
    let timer = 0;
    const answering = () => stRef.current.phase === "answering" && stRef.current.exercise.id === exId;
    const onClick = (e: MouseEvent) => {
      const onReplay = !!(e.target as Element | null)?.closest?.('[data-testid="replay"]');
      const mine = ++gen.current;
      window.clearInterval(timer);
      if (!onReplay) return;
      const started = Date.now();
      let quietSince = Date.now();
      timer = window.setInterval(() => {
        if (gen.current !== mine || !answering()) return window.clearInterval(timer);
        if (speakingRef.current) quietSince = Date.now();
        if (Date.now() - started < 700 || Date.now() - quietSince < 600) return;
        window.clearInterval(timer);
        void (async () => {
          for (const l of stillInPlay(itemsRef.current, stRef.current)) {
            if (gen.current !== mine || !answering()) return;
            await audio.speak(l.line);
          }
        })();
      }, 100);
    };
    document.addEventListener("click", onClick);
    return () => {
      gen.current++;
      window.clearInterval(timer);
      document.removeEventListener("click", onClick);
    };
  }, [exId]); // eslint-disable-line react-hooks/exhaustive-deps
}
export const optionItems = (opts: readonly AnswerOption[]): ReadItem[] => opts.map((o) => ({ id: o.id, line: o.say ?? "" })).filter((o) => o.line);
/** A line's on-screen text (the same words the voice says). */
export const lineText = (id: string) => (VOICE_LINES[id] ? renderLine(id) : "");

// ---------------------------------------------------------------- the stage

/** The stage: inner-game tab and route strip, the scene (left / top) and the panel (right / below). */
export function Stage({ st, progress, scene, panel, sub, extra }: { st: ExerciseState; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; sub?: string; extra?: Record<string, string | number> }) {
  const ex = st.exercise;
  useFocusNewBoard(ex.id);
  const f = flags(st);
  const form = formOf(ex);
  useEffect(() => {
    if (f.solved) addSolved(ex.id, form);
  }, [f.solved]); // eslint-disable-line react-hooks/exhaustive-deps
  const game = gameOf(ex);
  const pr = progress ?? { done: 0, total: 8 };
  const done = Math.min(pr.total, pr.done);
  const data = Object.fromEntries(Object.entries(extra ?? {}).map(([k, v]) => [`data-${k}`, v]));
  return (
    <div className={`sc-stage game-${game} form-${form}`} data-testid="sc-board" data-form={form} data-game={game} data-stage={pr.done} data-hint={st.hintStage} {...data}>
      <div className="sc-tabrow">
        <div className={`sc-tab tab-${game}`}>
          <span className="sc-tab-dot" aria-hidden="true" />
          <span className="sc-tab-title">{GAME_TITLE[game]}</span>
          {sub && <span className="sc-tab-sub">{sub}</span>}
        </div>
        <span className="sc-route" data-testid="sc-route" role="img" aria-label={`Route: ${done} of ${pr.total} camp stops reached`}>
          <RouteStrip done={done} total={pr.total} />
        </span>
      </div>
      <div className="sc-layout">
        <section className="sc-scene" aria-label={GAME_TITLE[game]}>
          {/* the item's text alternative (the givens only, never the answer; unit-tested), read before the scene */}
          <p className="sr-only" data-testid="sc-a11y">{ex.a11yDescription}</p>
          {scene}
        </section>
        <section className="sc-panel" aria-label="Your answer">{panel}</section>
      </div>
    </div>
  );
}

/** The first-miss hint, kept on screen after Hoot has said it (so it stays visible on phones). Text = the spoken line. */
export function HintCard({ st }: { st: ExerciseState }) {
  if (st.hintStage !== 1 || !st.lastAnswer) return null;
  return <p className="sc-hint" data-testid="sc-hint"><b className="sc-hint-who">Hoot:</b>{` ${lineText(hintFor(st))}`}</p>;
}
/** The worked model (second miss): Snug's explanation; the fitting cards glow. */
export function ModelCard({ st }: { st: ExerciseState }) {
  if (st.hintStage < 2) return null;
  const lines = modelCardLines(st.exercise);
  return (
    <div className="sc-model" data-testid="sc-model">
      <p className="sc-model-title">Let's think it through</p>
      {lines.map((l) => <p key={l} className={`sc-model-line ${l === "sc.model.adult" || l === "sc.safe.adult" ? "is-adult" : ""}`} data-testid={l === "sc.model.adult" ? "sc-tell-another" : undefined}>{lineText(l)}</p>)}
    </div>
  );
}
/** "Tell a trusted adult": after the item is solved or hinted (so it never gives the answer away), outside any collapsible part. */
export function SafetyCard({ st }: { st: ExerciseState }) {
  const line = safetyLine(st.exercise);
  const f = flags(st);
  if (!line || !(f.solved || f.hinted)) return null;
  return <p className="sc-safe" data-testid="sc-safety">{lineText(line)}</p>;
}
export const safetyItems = (ex: Exercise, st: ExerciseState): ReadItem[] => {
  const l = safetyLine(ex);
  return l && st.hintStage >= 1 ? [{ line: l }] : [];
};

/** Sentence cards (choice): one column, wrapping, never truncated. A ruled-out card shows ✗ and a strike-through. */
export function SentenceCards({ st, act, busy, label, dropTarget }: Pick<BoardProps, "st" | "act" | "busy"> & { label: string; dropTarget?: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const a = st.exercise.answer;
  const drag = useDrag((id, target) => {
    if (target !== dropTarget || !f.canAct || st.eliminated.includes(id)) return;
    audio.play("drop", { gain: 0.4 });
    submit(id);
  }, !!dropTarget && f.canAct);
  useFocusAfterMiss(st, [".sc-card.is-model", '.sc-card:not([aria-disabled="true"])']);
  if (a.kind !== "choice") return null;
  const right = [a.correct, ...(a.also ?? [])];
  return (
    <div className="sc-cards" role="group" aria-label={label} data-sc-idle="true">
      {a.options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && right.includes(o.id) && f.canAct;
        const ok = f.solved && picked;
        const cls = ["sc-card", ok ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (checked: not this one)" : ok ? " (chosen)" : isModel ? " (fits: worked answer)" : "";
        const dis = !f.canAct || out;
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-disabled={dis}
            tabIndex={dis ? -1 : undefined}
            {...(dropTarget && !dis ? drag.handlers(o.id) : {})}
            style={drag.style(o.id)}
            {...(st.exercise.tutorial && o.id === a.correct ? { "data-sc-tutorial": "true" } : {})}
            onClick={() => {
              if (dis || drag.wasDrag()) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="sc-card-mark" aria-hidden="true">{out ? "✗" : ok ? "✓" : isModel ? "▸" : ""}</span>
            <span className="sc-card-text">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Optional pointer drag (tap and keyboard always work): calls onDrop with the `data-drop` value under the pointer. A
 * short move (< 8 px) is a tap, handled by onClick.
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
  return { handlers, style, wasDrag: () => suppress.current, dragging: drag?.id ?? null };
}

/** The Check button for multi-part answers (match, order, Debrief). */
export function CheckButton({ st, ready, onPress, label }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string }) {
  const f = flags(st);
  const model = f.modelOn && f.canAct && ready;
  const dis = !f.canAct || !ready;
  return (
    <button
      type="button"
      className={`sc-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${model ? "is-model" : ""}`}
      data-testid="done"
      aria-label={`${label}${model ? " (worked answer)" : ""}`}
      aria-disabled={dis}
      tabIndex={dis ? -1 : undefined}
      onClick={() => {
        if (dis) return;
        audio.play("tap", { gain: 0.4 });
        onPress();
      }}
    >
      Check
    </button>
  );
}
