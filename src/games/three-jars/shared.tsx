import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import type { AnswerValue } from "../../engine/types";
import type { BoardProps } from "../../game/boards";

/**
 * Shared pieces for the Three Jars boards (adapted from Playground Build, same project): a tiny external store (what
 * the tray's Ready submits; the build progress), pointer drag with tap and keyboard alternatives, sizing, focus helpers,
 * the "after a miss" hook and label reading for pre-readers.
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
 * Bobbo's Save jar, coin by coin: one coin per solved item this round (a progress strip, never a timer). The outro
 * shows the jar the round filled.
 */
export interface SaveState { done: number; lastEx: string; /** forms solved this round (the outro's words match them) */ forms: readonly string[] }
export const saveStore = store<SaveState>({ done: 0, lastEx: "", forms: [] });
export const addSaved = (exId: string, form = "") => {
  const b = saveStore.get();
  if (b.lastEx !== exId) saveStore.set({ done: Math.min(8, b.done + 1), lastEx: exId, forms: [...b.forms, form] });
};
/** Who is helping right now (the helper on screen matches the voice), and whether the helper is showing. */
export type HelperWho = "puff" | "budge" | "rumble";
export const helperStore = store<{ who: HelperWho; active: boolean }>({ who: "rumble", active: false });
/** Fresh stores for a fresh world mount (the tray is not remounted per exercise; the boards are). */
export const resetStores = () => {
  readyStore.set({ exId: "", value: null });
  saveStore.set({ done: 0, lastEx: "", forms: [] });
  helperStore.set({ who: "rumble", active: false });
};

/** A word card's reading: its line, and the option it belongs to (none: always read, e.g. the rule list). */
export interface ReadItem {
  id?: string;
  line: string;
  vars?: Record<string, string | number>;
}
/** The cards worth hearing again: not greyed out, and with the worked model showing, only the glowing one(s). */
export function stillInPlay(items: readonly ReadItem[], eliminated: readonly unknown[], model: unknown): ReadItem[] {
  const modelIds = Array.isArray(model) ? (model as unknown[]) : typeof model === "string" ? [model] : null;
  return items.filter((l) => l.id === undefined || (!eliminated.includes(l.id) && (!modelIds || modelIds.includes(l.id))));
}

/**
 * Budge reads word cards aloud once the prompt and the helper's explanation are over (pre-readers). Captions show them when
 * muted too. Never blocks play: a press stops the reading; the runner's own lines interrupt it. "Hear it again" (the
 * runner's replay button) says the prompt, then reads the cards still in play again, at any time while answering (also
 * after a miss and with the worked model), so a pre-reader who missed a card can always hear it.
 */
export function useReadLabels(st: BoardProps["st"], lines: readonly ReadItem[], stop: boolean) {
  const exId = st.exercise.id;
  const { speaking } = useApp();
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  const stopRef = useRef(stop);
  stopRef.current = stop;
  const stRef = useRef(st);
  stRef.current = st;
  const linesRef = useRef(lines);
  linesRef.current = lines;
  /** One reading at a time: a replay ends the reading before it. */
  const gen = useRef(0);
  useEffect(() => {
    let alive = true;
    let quietSince = Date.now();
    const started = Date.now();
    const mine = gen.current;
    const id = window.setInterval(() => {
      if (speakingRef.current) quietSince = Date.now();
      if (!alive || stopRef.current || gen.current !== mine) return window.clearInterval(id);
      if (Date.now() - started < 1500 || Date.now() - quietSince < 1100) return;
      window.clearInterval(id);
      void (async () => {
        for (const l of linesRef.current) {
          if (!alive || stopRef.current || gen.current !== mine) return;
          await audio.speak(l.line, l.vars);
        }
      })();
    }, 200);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [exId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let timer = 0;
    const answering = () => stRef.current.phase === "answering" && stRef.current.exercise.id === exId;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('[data-testid="replay"]')) return;
      const mine = ++gen.current;
      window.clearInterval(timer);
      const started = Date.now();
      let quietSince = Date.now();
      // the runner says the prompt first (its click handler runs after this one): wait for it to finish
      timer = window.setInterval(() => {
        if (gen.current !== mine || !answering()) return window.clearInterval(timer);
        if (speakingRef.current) quietSince = Date.now();
        if (Date.now() - started < 700 || Date.now() - quietSince < 600) return;
        window.clearInterval(timer);
        void (async () => {
          const s = stRef.current;
          for (const l of stillInPlay(linesRef.current, s.eliminated, s.model)) {
            if (gen.current !== mine || !answering()) return;
            await audio.speak(l.line, l.vars);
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
 * Largest cells of aspect `aspect` (width ÷ height) for `n` items in a w × h zone. Never below `min` px on the short
 * side (the 64 px tap target for under-7s). Pure, so the unit tests can check it.
 */
export function fitGrid(n: number, w: number, h: number, aspect = 1, gap = 10, maxH = 220, min = 64): { cols: number; cw: number; ch: number } {
  let best = { cols: 1, ch: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const byW = (w - gap * (cols - 1)) / cols / aspect;
    const byH = (h - gap * (rows - 1)) / rows;
    const ch = Math.min(byW, byH, maxH);
    if (ch >= best.ch - 0.5) best = { cols, ch };
  }
  let ch = Math.floor(best.ch);
  let cw = Math.floor(ch * aspect);
  // never under the minimum on the short side (rounded up, so 63.9 px can't slip through)
  if (cw < min) { cw = min; ch = Math.max(ch, Math.ceil(min / aspect)); }
  if (ch < min) { ch = min; cw = Math.max(cw, Math.ceil(min * aspect)); }
  return { cols: best.cols, cw, ch };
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
  (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-tj-drop]")?.dataset.tjDrop ?? null;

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
export const Ghost = ({ drag, children, w, h }: { drag: Drag | null; children: React.ReactNode; w: number; h: number }) =>
  drag
    ? createPortal(
        <div className="tj-ghost" style={{ left: drag.x, top: drag.y, width: w, height: h }} aria-hidden="true">
          {children}
        </div>,
        document.body,
      )
    : null;

/** Focus the first element matching any of the selectors (in order); returns whether one was found. */
export function focusSel(root: HTMLElement | null, ...sels: string[]): boolean {
  for (const sel of sels) {
    const el = (root?.querySelector(sel) ?? document.querySelector(sel)) as HTMLElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      return true;
    }
  }
  return false;
}

/** Is a keyboard user driving? (focus is somewhere real, not the body). Used to move focus only for them. */
export const keyboardFocus = (): boolean => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && a !== document.body && a.matches(":focus-visible");
};

/** After a wrong answer: run `prune(parts)` once when the board is back in "answering". */
export function useAfterMiss(st: BoardProps["st"], prune: (parts: Readonly<Record<string, boolean>>) => void) {
  const seen = useRef("");
  useEffect(() => {
    const fb = st.feedback;
    const key = `${st.exercise.id}:${fb?.seq ?? 0}`; // seq counts per exercise; the tray outlives exercises
    if (st.phase !== "answering" || !fb || fb.correct || seen.current === key) return;
    seen.current = key;
    prune(st.check?.parts ?? {});
  }, [st.phase, st.feedback?.seq, st.exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Keyboard flow after a miss: if focus sat on a control that is now greyed out (or was lost), move it to the first
 * control still worth pressing (the glowing one in the worked model). Never to a greyed-out one.
 */
export function useMissFocus(st: BoardProps["st"], root: React.RefObject<HTMLElement | null>, ...sels: string[]) {
  useAfterMiss(st, () => {
    window.setTimeout(() => {
      const a = document.activeElement as HTMLElement | null;
      const lost = !a || a === document.body || !a.isConnected;
      const stale = !!a && (a.getAttribute("aria-disabled") === "true" || a.classList.contains("is-out"));
      if (!lost && !stale) return;
      // only for keyboard users (as the runner does): a programmatic focus after a mouse or touch press shows no ring and
      // would leave a keyboard user who then arrives on that control without the ring they need (CI contrast re-check)
      if (!document.documentElement.classList.contains("tj-kbd")) return;
      focusSel(root.current, ...sels);
    }, 30);
  });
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
  /** The test has been run: show its result (after a right answer, or as the worked model). */
  const tested = celebrate || locked;
  return { reducedMotion, speaking, canAct, celebrate, wrong, locked, tested };
}

/**
 * Say "All done? Press Ready!" once, the first time everything is placed (pre-readers need the cue). A miss disarms it
 * until the child completes the board again, so it never plays stale after a miss (Block Builders review, M1).
 */
export function useReadyCue(complete: boolean, active: boolean, attempt: number, speaking: boolean, say?: BoardProps["say"], line = "tj.check") {
  const said = useRef(false);
  const armed = useRef(true);
  const lastAttempt = useRef(attempt);
  useEffect(() => {
    if (attempt !== lastAttempt.current) {
      lastAttempt.current = attempt;
      armed.current = false;
      said.current = false;
    }
    if (!complete) armed.current = true;
    if (!complete || !active || !armed.current || said.current || speaking) return;
    said.current = true;
    void (say ? say(line) : audio.speak(line));
  }, [complete, active, attempt, speaking]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Track keyboard vs pointer on <html> (class tj-kbd) so focus is only moved for keyboard users. */
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) document.documentElement.classList.add("tj-kbd");
  }, true);
  window.addEventListener("pointerdown", () => document.documentElement.classList.remove("tj-kbd"), true);
}
