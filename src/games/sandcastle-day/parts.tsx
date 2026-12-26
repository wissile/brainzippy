import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { useMediaQuery } from "../../game/useMediaQuery";
import { IconCheck } from "../../ui/icons";
import { focusSoon, readyStore, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Sandcastle Day boards (adapted from Pretend Shop's): the answer card (every hint state in
 * its class and accessible name; press and hold — or hold Space — to hear its name), the read-out of the options for
 * pre-readers, the keyboard rescue after a miss, the ✓ / ✗ badge (a glyph, never colour alone) and the green Ready.
 */

/**
 * A press held for HOLD_MS says the name instead of choosing (the click that ends the hold is swallowed). The keyboard
 * has the same gesture: hold Space on a focused card to hear it; a short Space press or Enter chooses as usual. After a
 * hold the card gets a short blue "heard" ring. 700 ms: young children's ordinary presses can be slow.
 */
export const HOLD_MS = 700;
let holdTimer: number | null = null;
let heldBy: string | null = null;
let spaceDown: string | null = null;
const clearHold = () => {
  if (holdTimer !== null) window.clearTimeout(holdTimer);
  holdTimer = null;
};
const heard = (el: HTMLElement | null) => {
  if (!el) return;
  el.classList.add("is-heard");
  window.setTimeout(() => el.classList.remove("is-heard"), 1200);
};
export function holdHandlers(id: string, onHold?: () => void) {
  if (!onHold) return {};
  const start = (el: HTMLElement | null) => {
    heldBy = null;
    clearHold();
    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      heldBy = id;
      heard(el);
      onHold();
    }, HOLD_MS);
  };
  return {
    onPointerDown: (e?: React.PointerEvent<HTMLElement>) => start((e?.currentTarget as HTMLElement | undefined) ?? null),
    onPointerUp: clearHold,
    onPointerLeave: clearHold,
    onPointerCancel: clearHold,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== " " || e.repeat) {
        if (e.key === " ") e.preventDefault(); // auto-repeat while held: no extra activations
        return;
      }
      spaceDown = id;
      start(e.currentTarget);
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== " ") return;
      if (spaceDown === id) clearHold();
      spaceDown = null;
    },
  };
}
/** True (once) when this click ends a hold on `id`: the press said the name, so it doesn't choose. */
export function swallowHold(id: string): boolean {
  const h = heldBy === id;
  heldBy = null;
  return h;
}

/**
 * The options read aloud for pre-readers: once the prompt (and any first-time explanation) has been said and the board
 * has been quiet for a moment, Snug says each option's name while it gets a ring. Again after each miss, for the options
 * still in play. Never over other speech, never once the child has chosen, never with the model showing.
 */
export function useReadOut(st: BoardProps["st"], ids: readonly string[], lineOf: (id: string) => string | undefined, speaking: boolean, say?: BoardProps["say"], enabled = true) {
  const [reading, setReading] = useState<string | null>(null);
  const doneFor = useRef(-1);
  const heardSpeech = useRef(false);
  const live = useRef(true);
  const ok = enabled && !!say && st.phase === "answering" && st.model === null;
  const cur = useRef({ ok, attempts: st.attempts, eliminated: st.eliminated });
  cur.current = { ok, attempts: st.attempts, eliminated: st.eliminated };
  useEffect(() => () => void (live.current = false), []);
  useEffect(() => {
    if (speaking) heardSpeech.current = true;
    if (!ok || speaking || !heardSpeech.current || doneFor.current === st.attempts) return;
    const t = window.setTimeout(() => {
      const at = st.attempts;
      doneFor.current = at;
      heardSpeech.current = false;
      void (async () => {
        for (const id of ids) {
          const c = cur.current;
          if (!live.current || !c.ok || c.attempts !== at) break;
          if (c.eliminated.includes(id)) continue;
          const line = lineOf(id);
          if (!line) continue;
          setReading(id);
          await say!(line);
        }
        if (live.current) setReading(null);
      })();
    }, 800);
    return () => window.clearTimeout(t);
  }, [ok, speaking, st.attempts]); // eslint-disable-line react-hooks/exhaustive-deps
  return ok ? reading : null;
}

export interface PickProps {
  st: BoardProps["st"];
  act: BoardProps["act"];
  id: string;
  label: string;
  className?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  /** Press and hold (or hold Space) says this option's name without choosing it. */
  onHold?: () => void;
  /** The read-out is saying this option's name now: it gets a ring. */
  reading?: boolean;
  attrs?: Record<string, string>;
}

/**
 * One answer card. With the worked model showing, every card that fits glows (the engine keeps them; the rest are
 * eliminated) and only those can be pressed.
 */
export function Pick({ st, act, id, label, className = "", children, style, onHold, reading, attrs = {} }: PickProps) {
  const { canAct, celebrate } = useCommon(st);
  const modelling = st.model !== null;
  const out = st.eliminated.includes(id);
  const isRight = celebrate && st.lastAnswer === id;
  const isWrong = st.phase === "feedback" && st.feedback?.correct === false && st.lastAnswer === id;
  const isModel = modelling && !out && canAct;
  const locked = modelling && out;
  const disabled = !canAct || out;
  const state = isModel ? ". This one glows: press it" : out ? ". Tried already" : isRight ? ". Yes!" : "";
  return (
    <button
      type="button"
      className={`sd-pick ${className} ${reading ? "is-reading" : ""} ${out && !locked ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${locked ? "is-locked" : ""}`}
      style={style}
      data-testid="choice"
      data-value={id}
      aria-disabled={disabled}
      tabIndex={out ? -1 : 0}
      aria-label={`${label}${state}`}
      {...holdHandlers(id, onHold)}
      onClick={() => {
        if (swallowHold(id) || disabled) return;
        act({ type: "SUBMIT", value: id });
      }}
      {...attrs}
    >
      {children}
      {((out && !locked) || isWrong) && <ResultBadge ok={false} />}
      {isRight && <ResultBadge ok />}
    </button>
  );
}

/**
 * After a miss, keyboard focus never stays on a card that has just been greyed out: it moves to a glowing model card,
 * else the first card that can still be pressed. Mouse and touch users are unaffected (focusSoon checks the modality).
 */
export function useMissFocus(st: BoardProps["st"], ...fallback: string[]) {
  const root = useRef<HTMLDivElement>(null);
  useAfterMiss(st, () => focusSoon(() => root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out):not(.is-locked)', ...fallback));
  return root;
}

/** The ✓ or ✗ of a tried answer: a round badge in the card's top-right corner, outside its picture and words. */
export function ResultBadge({ ok }: { ok: boolean }) {
  return (
    <span className={`sd-result ${ok ? "is-ok" : "is-bad"}`} data-testid="result" data-ok={ok ? "true" : "false"} aria-hidden="true">
      {ok ? "✓" : "✗"}
    </span>
  );
}

/** The green Ready button (what it submits comes from the board, through the ready store). */
export function ReadyButton({ st, act, compact = false }: Pick<BoardProps, "st" | "act"> & { compact?: boolean }) {
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && enabled;
  return (
    <button
      type="button"
      className={`done-btn sd-ready ${compact ? "is-compact" : ""} ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
      data-testid="done"
      aria-label={glow ? "Ready! Check the plates. This button glows: press it" : "Ready! Check the plates"}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
    >
      <IconCheck />
      <span className="sd-ready-word">Ready!</span>
    </button>
  );
}

/**
 * Where Ready sits. On short landscape screens (phones on their side) the tray is a row of its own under the board,
 * which leaves the board too short; there Ready moves onto the board, beside the slices.
 */
export const BUTTON_IN_TRAY = "(orientation: portrait), (min-height: 521px)";
export const useButtonInTray = () => useMediaQuery(BUTTON_IN_TRAY);
