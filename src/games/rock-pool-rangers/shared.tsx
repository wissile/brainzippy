import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import type { AnswerValue } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { loadState } from "../../services/storage";
import { BAND, GUIDE_FACTS } from "./generator";

/**
 * Shared pieces for the rock-pool boards (adapted from Dabble's Wonder Fair, same project): a tiny external store (what the tray's Ready / Fish button submits), pointer
 * drag with tap and keyboard alternatives, sizing, focus helpers and the "after a miss" hook.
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
/** Chimes: the tray's Undo button (it sits beside Ready, inside the frame on every screen). */
export interface UndoState { exId: string; can: boolean; run: () => void }
export const undoStore = store<UndoState>({ exId: "", can: false, run: () => undefined });
/**
 * The field guide: pages drawn this round (one per solved item, in order; a page already drawn is not drawn twice).
 * The board adds a page when an item is solved; the strip shows how many; the outro shows the drawings.
 * `lastNew`: the last solved item drew a page not yet in this round's guide (then Ripple reads its fact after the
 * praise, see factAfter). `all`: every page ever drawn on this device (kept in localStorage, see below).
 */
export interface GuideState { pages: readonly string[]; last: string | null; lastEx: string; lastNew: boolean; all: readonly string[] }
const emptyGuide = (all: readonly string[] = []): GuideState => ({ pages: [], last: null, lastEx: "", lastNew: false, all });
export const guideStore = store<GuideState>(emptyGuide());
export function addPage(exId: string, page: string) {
  const g = guideStore.get();
  if (g.lastEx === exId) return;
  const isNew = !g.pages.includes(page);
  const all = g.all.includes(page) ? g.all : [...g.all, page];
  guideStore.set({ pages: isNew ? [...g.pages, page] : g.pages, last: page, lastEx: exId, lastNew: isNew, all });
  if (all !== g.all) saveCollection(all);
}
/** A new round starts with an empty page list; the device's collection stays. */
export const newRoundGuide = () => guideStore.set(emptyGuide(guideStore.get().all));

/**
 * The device's field-guide collection: the ids of the pages drawn so far (e.g. ["limpet", "tide"]), nothing else, in
 * localStorage only (no personal data, never sent anywhere). It is trusted only once this world has a stored level
 * (set when a round completes), so a parent's "delete everything on this device" (which clears the app state) also
 * empties the guide: the stale key is ignored and then overwritten.
 */
export const GUIDE_KEY = "bz.rp.guide";
const WORLD_ID = "rock-pool-rangers";
export function loadCollection(): string[] {
  try {
    if (loadState().progress.levels?.[WORLD_ID] === undefined) return [];
    const raw = JSON.parse(localStorage.getItem(GUIDE_KEY) ?? "null") as { pages?: unknown } | null;
    const pages = Array.isArray(raw?.pages) ? raw.pages : [];
    return [...new Set(pages.filter((p): p is string => typeof p === "string" && p in GUIDE_FACTS))];
  } catch {
    return [];
  }
}
function saveCollection(all: readonly string[]) {
  try {
    localStorage.setItem(GUIDE_KEY, JSON.stringify({ v: 1, pages: all }));
  } catch {
    /* storage full or blocked: the guide still works for this visit */
  }
}

/** Story lines between items (after 2, 4 and 6 solved): the runner speaks them after the praise. */
export const STORY_BETWEEN: Readonly<Record<number, string>> = { 2: "rp.story.mid1", 4: "rp.yonder.home", 6: "rp.story.mid3" };
/**
 * After the praise for item `n` (results so far), Ripple reads the fact of the page just drawn when it is new to this
 * round, unless a story line is due (2, 4, 6) or the round is over (its last page is read in the outro). Never during
 * the praise: the runner speaks this line only after the praise has finished (story.between).
 */
export function factAfter(n: number, g: GuideState = guideStore.get()): string | null {
  if (n <= 0 || n >= BAND || STORY_BETWEEN[n] || !g.lastNew || !g.last) return null;
  return `rp.fact.${g.last}`;
}

/** Fresh stores for a fresh world mount (the tray is not remounted per exercise; the boards are). */
export const resetStores = () => {
  readyStore.set({ exId: "", value: null });
  undoStore.set({ exId: "", can: false, run: () => undefined });
  guideStore.set(emptyGuide(loadCollection()));
};

/**
 * Ripple reads picture labels aloud once the prompt and Dabble's explanation are over (pre-readers: the Tide Clock
 * pictures and the Ranger's Promise cards carry words). Captions show them when muted too.
 * Never blocks play: a press stops the reading; the runner's own lines interrupt it.
 */
export function useReadLabels(exId: string, lines: readonly string[], stop: boolean) {
  const { speaking } = useApp();
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  const stopRef = useRef(stop);
  stopRef.current = stop;
  useEffect(() => {
    let alive = true;
    let quietSince = Date.now();
    const started = Date.now();
    const id = window.setInterval(() => {
      if (speakingRef.current) quietSince = Date.now();
      if (!alive || stopRef.current) return window.clearInterval(id);
      if (Date.now() - started < 1500 || Date.now() - quietSince < 1100) return;
      window.clearInterval(id);
      void (async () => {
        for (const line of lines) {
          if (!alive || stopRef.current) return;
          await audio.speak(line);
        }
      })();
    }, 200);
    return () => {
      alive = false;
      window.clearInterval(id);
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
  (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>("[data-rp-drop]")?.dataset.rpDrop ?? null;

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
        <div className="rp-ghost" style={{ left: drag.x, top: drag.y, width: w, height: h }} aria-hidden="true">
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
      if (lost && !document.documentElement.classList.contains("rp-kbd")) return;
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

/** Say "All done? Press the green button" once, the first time everything is placed (pre-readers need the cue). */
export function useReadyCue(ready: boolean, speaking: boolean, line = "rp.check") {
  const said = useRef(false);
  useEffect(() => {
    if (!ready || said.current) return;
    said.current = true;
    if (!speaking) void audio.speak(line);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Track keyboard vs pointer on <html> (class rp-kbd) so focus is only moved for keyboard users. */
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow")) document.documentElement.classList.add("rp-kbd");
  }, true);
  window.addEventListener("pointerdown", () => document.documentElement.classList.remove("rp-kbd"), true);
}
