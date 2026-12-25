import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import type { AnswerValue } from "../../engine/types";
import type { BoardProps } from "../../game/boards";

/**
 * Shared pieces for the inner-game boards (adapted from Block Builders and Picnic Map): a tiny external store (what the tray's
 * Ready submits), pointer drag with tap / keyboard alternatives, sizing, and the "after a miss" hook.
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
export interface ReadyState {
  exId: string;
  /** What Ready submits, or null when there is nothing to check yet. */
  value: AnswerValue | null;
}
export const readyStore = store<ReadyState>({ exId: "", value: null });
/**
 * Counting boards (a friend's purse, Closing Time): how many pennies the child has touched, so the first-miss clue can
 * tell "not every penny touched yet" from "every penny touched, but another number picked" (logic.hintFor).
 */
export const touchStore = store<{ exId: string; touched: number }>({ exId: "", touched: 0 });
/** Penny Pay: how many pennies are on the counter (the tray's Pay and Take-back buttons read it; the board writes it). */
export const counterStore = store<{ exId: string; count: number; undo: number }>({ exId: "", count: 0, undo: 0 });
/** Fresh stores for a fresh world mount (the tray is not remounted per exercise; the boards are). */
export const resetStores = () => {
  readyStore.set({ exId: "", value: null });
  touchStore.set({ exId: "", touched: 0 });
  counterStore.set({ exId: "", count: 0, undo: 0 });
};

/** Publish what Ready would submit for this exercise (null = not ready). */
export function usePublish(exId: string, value: AnswerValue | null) {
  const key = JSON.stringify(value);
  useEffect(() => {
    readyStore.set({ exId, value });
  }, [exId, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => readyStore.set({ exId: "", value: null }), []);
}

export function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 400, h: 300 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize((s) => (Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/**
 * Largest square cell for `n` items in a w×h zone; never below `min` (the 64 px tap target for under-7s). When no
 * arrangement fits `min` both ways, the one that overflows least is chosen (so a narrow phone gets 4 × 3 pennies rather
 * than 5 × 2 spilling off the side).
 */
export function gridFor(n: number, w: number, h: number, max = 140, gap = 8, min = 64): { cols: number; cell: number } {
  let best = { cols: 1, cell: 0 };
  let leastOver = { cols: 1, over: Infinity };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const cell = Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows, max);
    if (cell >= best.cell - 0.5) best = { cols, cell };
    const over = Math.max(min * cols + gap * (cols - 1) - w, min * rows + gap * (rows - 1) - h, 0);
    // overflowing sideways is worse than downwards (the bench can't scroll either way, but width also pushes off screen)
    const score = Math.max(min * cols + gap * (cols - 1) - w, 0) * 2 + Math.max(min * rows + gap * (rows - 1) - h, 0);
    if (over > 0 && score < leastOver.over) leastOver = { cols, over: score };
  }
  if (best.cell >= min - 0.5) return { cols: best.cols, cell: Math.floor(best.cell) };
  return { cols: leastOver.cols, cell: min };
}

export interface Drag {
  id: string;
  x: number;
  y: number;
  sx: number;
  sy: number;
  active: boolean;
}
const dropAt = (x: number, y: number): string | null =>
  (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-ps-drop]")?.dataset.psDrop ?? null;

/** Pointer drag. A press without movement is a tap (handled by onClick); clicks right after a drag are ignored. */
export function useDrag(canAct: boolean, onDrop: (id: string, target: string | null) => void, busy?: () => void) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const ref = useRef<Drag | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const suppress = useRef(-Infinity);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = ref.current;
      if (!d) return;
      const active = d.active || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 10;
      if (active && !d.active) {
        audio.play("pickup", { gain: 0.5 });
        busy?.();
      }
      const next = { ...d, x: e.clientX, y: e.clientY, active };
      ref.current = next;
      setDrag(next);
      setHot(active ? dropAt(e.clientX, e.clientY) : null);
    };
    const up = (e: PointerEvent) => {
      const d = ref.current;
      if (d?.active) {
        suppress.current = e.timeStamp;
        dropRef.current(d.id, dropAt(e.clientX, e.clientY));
      }
      ref.current = null;
      setDrag(null);
      setHot(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [drag !== null]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = (e: React.PointerEvent, id: string) => {
    if (!canAct || e.button !== 0) return;
    const d = { id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, active: false };
    ref.current = d;
    setDrag(d);
  };
  const ignoreClick = (e: React.MouseEvent) => e.timeStamp - suppress.current < 80;
  return { drag: drag?.active ? drag : null, hot, start, ignoreClick };
}

/** The thing being dragged, under the finger. Portalled to <body> so no container or transform can offset it. */
export const Ghost = ({ drag, children, size }: { drag: Drag | null; children: React.ReactNode; size: number }) =>
  drag
    ? createPortal(
        <div className="ps-ghost" style={{ left: drag.x, top: drag.y, width: size, height: size }} aria-hidden="true">
          {children}
        </div>,
        document.body,
      )
    : null;

/** Focus the first enabled element (not aria-disabled) matching any of the selectors, in order; returns whether one was found. */
export function focusSel(root: HTMLElement | null, ...sels: string[]): boolean {
  for (const sel of sels) {
    const all = [...Array.from(root?.querySelectorAll<HTMLElement>(sel) ?? []), ...Array.from(document.querySelectorAll<HTMLElement>(sel))];
    const el = all.find((e) => e.getAttribute("aria-disabled") !== "true");
    if (el) {
      el.focus({ preventScroll: true });
      return true;
    }
  }
  return false;
}

/**
 * Keyboard flow after a miss: once the board has re-rendered (things back on the bench, Ready enabled), move focus to
 * the first enabled match. Retries for a few frames, because the board's state and the tray's Ready update in
 * different renders. Only acts if focus was inside the board / tray (or lost), so mouse and touch users are unaffected.
 */
export function focusSoon(root: () => HTMLElement | null, ...sels: string[]) {
  const a = document.activeElement as HTMLElement | null;
  const inside = !a || a === document.body || !!root()?.contains(a) || !!a.closest(".tray");
  if (!inside) return;
  // keep watching for ~0.5 s even while focus looks fine: the control under focus (e.g. Ready) may turn disabled a render
  // or two later, once the board publishes that nothing is ready to check
  let frames = 0;
  const step = () => {
    const now = document.activeElement as HTMLElement | null;
    const stuck = !now || now === document.body || !now.isConnected || now.getAttribute("aria-disabled") === "true" || now.tabIndex < 0;
    if (stuck && focusSel(root(), ...sels)) return;
    if (++frames < 30) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Keyboard flow after the pressed control disappears: move focus on, but only if focus was really lost. */
export function rescueFocus(root: HTMLElement | null, ...sels: string[]): boolean {
  const a = document.activeElement as HTMLElement | null;
  if (a && a !== document.body && a.isConnected) return false;
  return focusSel(root, ...sels);
}

/** After a wrong answer: run `prune(parts)` once when the board is back in "answering". */
export function useAfterMiss(st: BoardProps["st"], prune: (parts: Readonly<Record<string, boolean>>) => void) {
  const seen = useRef(0);
  useEffect(() => {
    const fb = st.feedback;
    if (st.phase !== "answering" || !fb || fb.correct || seen.current === fb.seq) return;
    seen.current = fb.seq;
    prune(st.check?.parts ?? {});
  }, [st.phase, st.feedback?.seq]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Items revealed so far by the worked example (all of them once it has finished). */
export const modelSlice = <T,>(items: readonly T[], alongIndex: number, phase: string): readonly T[] =>
  phase === "feedback" && alongIndex >= 0 ? items.slice(0, alongIndex + 1) : phase === "feedback" ? [] : items;

export function useCommon(st: BoardProps["st"]) {
  const { reducedMotion, speaking } = useApp();
  const canAct = st.phase === "answering";
  const celebrate = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const wrong = st.phase === "feedback" && st.feedback?.correct === false;
  const locked = st.model !== null; // modelled answer showing: only the glowing control is live
  return { reducedMotion, speaking, canAct, celebrate, wrong, locked };
}

/**
 * The pre-reader cue to press the green button, said once per item the first time it applies. It is never dropped: if
 * something is speaking (a clue the child just asked for, a hint), it waits until the speech has ended. With `delayMs`
 * it waits for a pause with no new picks (`key` changes on every pick), so tap-every-one items don't nudge a child to
 * check after the first pick.
 *
 * `complete` is the board's own state (all places filled), `active` whether Ready can be pressed now. Each press of
 * Ready (`attempt` changes) disarms the cue until the board has been incomplete again and is completed anew: after a
 * miss the board is pruned, so the cue never speaks for the stale answer while Ready is disabled or the tray was
 * cleared (QA M1).
 */
export function useReadyCue(complete: boolean, active: boolean, attempt: number, speaking: boolean, say?: BoardProps["say"], opts: { line?: string; delayMs?: number; key?: string } = {}) {
  const said = useRef(false);
  const armed = useRef(true);
  const lastAttempt = useRef(attempt);
  const line = opts.line ?? "ps.check";
  useEffect(() => {
    if (attempt !== lastAttempt.current) {
      lastAttempt.current = attempt;
      armed.current = false;
    }
    if (!complete) armed.current = true;
    if (!complete || !active || !armed.current || said.current || speaking) return;
    const go = () => {
      if (said.current) return;
      said.current = true;
      void (say ? say(line) : audio.speak(line));
    };
    if (!opts.delayMs) {
      go();
      return;
    }
    const t = window.setTimeout(go, opts.delayMs);
    return () => window.clearTimeout(t);
  }, [complete, active, attempt, speaking, opts.key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Keyboard flow when an item loads: the runner focuses a `choice` button, but built-up items (match, path, map) have
 * none, so after Ready the focus would stay on the now-disabled Ready (or be lost). Once the board answers, move focus
 * to its first control. Only when focus was inside the board / tray or lost (focusSoon), so mouse and touch users are
 * unaffected.
 */
export function useFocusOnLoad(st: BoardProps["st"], root: () => HTMLElement | null, ...sels: string[]) {
  const done = useRef("");
  useEffect(() => {
    if (st.phase !== "answering" || done.current === st.exercise.id) return;
    done.current = st.exercise.id;
    focusSoon(root, ...sels);
  }, [st.phase, st.exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps
}
