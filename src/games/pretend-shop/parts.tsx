import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { IconCheck } from "../../ui/icons";
import type { BoardProps } from "../../game/boards";
import { useMediaQuery } from "../../game/useMediaQuery";
import { CoinArt } from "./art";
import { counterStore, focusSoon, readyStore, useAfterMiss, useCommon } from "./shared";

/**
 * Building blocks shared by the Pretend Shop boards: the answer button for one-pick items (every hint state in its
 * class and its accessible name, press-and-hold to hear its name), the read-out of the options for pre-readers, the
 * keyboard rescue after a miss, the ✓ / ✗ result badge (a glyph, never colour alone), the green Ready and Pay buttons,
 * dot tags and number cards.
 */
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A press held for HOLD_MS says the name instead of choosing (the click that ends the hold is swallowed). One press at a
 * time. The keyboard has the same gesture (QA M1): hold Space on a focused option to hear it; a short Space press or
 * Enter chooses as usual. After a hold the option gets a short blue "heard" ring, so a child learns the difference.
 * 700 ms (QA L6: young children's ordinary presses can be slow).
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
 * has been quiet for a moment, Budge says each option's name while it gets a ring. Again after each miss, for the options
 * still in play. Never over other speech, never once the child has chosen, never with the model showing. `lines` may give
 * two lines for an option (a toy's name, then its tag's dots).
 */
export function useReadOut(st: BoardProps["st"], ids: readonly string[], linesOf: (id: string) => { line: string; vars?: Record<string, string | number> }[], speaking: boolean, say?: BoardProps["say"], enabled = true) {
  const [reading, setReading] = useState<string | null>(null);
  const doneFor = useRef(-1);
  const heard = useRef(false);
  const live = useRef(true);
  const ok = enabled && !!say && st.phase === "answering" && st.model === null;
  const cur = useRef({ ok, attempts: st.attempts, eliminated: st.eliminated });
  cur.current = { ok, attempts: st.attempts, eliminated: st.eliminated };
  useEffect(() => () => void (live.current = false), []);
  useEffect(() => {
    if (speaking) heard.current = true;
    if (!ok || speaking || !heard.current || doneFor.current === st.attempts) return;
    const t = window.setTimeout(() => {
      const at = st.attempts;
      doneFor.current = at;
      heard.current = false;
      void (async () => {
        for (const id of ids) {
          const c = cur.current;
          if (!live.current || !c.ok || c.attempts !== at) break;
          if (c.eliminated.includes(id)) continue;
          setReading(id);
          for (const l of linesOf(id)) {
            if (!live.current || !cur.current.ok || cur.current.attempts !== at) break;
            await say!(l.line, l.vars);
          }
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
  id: string | number;
  label: string;
  className?: string;
  children: React.ReactNode;
  testid?: string;
  attrs?: Record<string, string>;
  style?: React.CSSProperties;
  /** Press and hold (or a long touch) says this option's name without choosing it. */
  onHold?: () => void;
  /** The read-out is saying this option's name now: it gets a ring. */
  reading?: boolean;
  /** May the modelled answer glow now? (Counting cards wait until the worked count has finished.) Default true. */
  modelOn?: boolean;
}

export function Pick({ st, act, id, label, className = "", children, testid = "choice", attrs = {}, style, onHold, reading, modelOn = true }: PickProps) {
  const { canAct, celebrate } = useCommon(st);
  const out = st.eliminated.includes(id);
  const isRight = celebrate && st.lastAnswer === id;
  const isWrong = st.phase === "feedback" && st.feedback?.correct === false && st.lastAnswer === id;
  const isModel = modelOn && st.model === id && canAct;
  const locked = st.model !== null && !isModel;
  const disabled = !canAct || out || (st.model !== null && st.model !== id);
  const state = isModel ? ". This one glows: press it" : out ? ". Tried already" : isRight ? ". Yes!" : "";
  const key = String(id);
  return (
    <button
      type="button"
      className={`ps-pick ${className} ${reading ? "is-reading" : ""} ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${locked ? "is-locked" : ""}`}
      style={style}
      data-testid={testid}
      data-value={key}
      aria-disabled={disabled}
      tabIndex={out || locked ? -1 : 0}
      aria-label={`${label}${state}`}
      {...holdHandlers(key, onHold)}
      onClick={() => {
        if (swallowHold(key) || disabled) return;
        act({ type: "SUBMIT", value: id });
      }}
      {...attrs}
    >
      {children}
      {(out || isWrong) && <ResultBadge ok={false} />}
      {isRight && <ResultBadge ok />}
    </button>
  );
}

/**
 * After a miss, keyboard focus never stays on an answer that has just been greyed out: it moves to the glowing model,
 * else the first answer that can still be pressed (or a fallback). Mouse/touch users are unaffected.
 */
export function useMissFocus(st: BoardProps["st"], ...fallback: string[]) {
  const root = useRef<HTMLDivElement>(null);
  useAfterMiss(st, () => focusSoon(() => root.current, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out):not(.is-locked)', ...fallback));
  return root;
}

/** The ✓ or ✗ of a tried answer: a round badge in the card's top-right corner, outside its picture and words. */
export function ResultBadge({ ok }: { ok: boolean }) {
  return (
    <span className={`ps-result ${ok ? "is-ok" : "is-bad"}`} data-testid="result" data-ok={ok ? "true" : "false"} aria-hidden="true">
      {ok ? "✓" : "✗"}
    </span>
  );
}

/** The green Ready button (what it submits comes from the board, through the ready store). */
export function ReadyButton({ st, act }: Pick<BoardProps, "st" | "act">) {
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && enabled;
  return (
    <button
      type="button"
      className={`done-btn ps-ready ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
      data-testid="done"
      aria-label={glow ? "Ready! Check my answer. This button glows: press it" : "Ready! Check my answer"}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
    >
      <IconCheck />
      <span className="ps-ready-word">Ready!</span>
    </button>
  );
}

/** Penny Pay's green Pay button: submits how many pennies are on the counter (none: nothing to pay yet). */
export function PayButton({ st, act }: Pick<BoardProps, "st" | "act">) {
  const c = useSyncExternalStore(counterStore.subscribe, counterStore.get, counterStore.get);
  const ex = st.exercise;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const count = c.exId === ex.id ? c.count : 0;
  const modelled = typeof st.model === "number";
  const enabled = st.phase === "answering" && count > 0 && (!modelled || count === st.model);
  const glow = modelled && enabled;
  return (
    <button
      type="button"
      className={`done-btn ps-ready ps-pay ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
      data-testid="done"
      data-count={count}
      aria-label={`Pay with ${count === 1 ? "1 penny" : `${count} pennies`}${glow ? ". This button glows: press it" : ""}`}
      aria-disabled={!enabled}
      tabIndex={enabled ? 0 : -1}
      onClick={() => enabled && act({ type: "SUBMIT", value: count })}
    >
      <span className="ps-pay-coin" aria-hidden="true"><CoinArt coin="penny" /></span>
      <span className="ps-ready-word">Pay</span>
    </button>
  );
}

/** Where the dots of a count of 1–10 sit: dice layout for 1–5 (3×3 grid cells), a five-frame plus extras for 6–10. */
const DICE: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8] };
export function Dots({ n, className = "" }: { n: number; className?: string }) {
  if (n <= 5)
    return (
      <span className={`ps-dots is-dice ${className}`} aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => <i key={i} className={DICE[n]?.includes(i) ? "on" : ""} />)}
      </span>
    );
  return (
    <span className={`ps-dots is-frame ${className}`} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}
    </span>
  );
}

/** A price tag: a string-hole tag with the dots and the numeral underneath (no money symbol for pre-readers). */
export function DotTag({ n, className = "" }: { n: number; className?: string }) {
  return (
    <span className={`ps-tag ${className}`} aria-hidden="true">
      <span className="ps-tag-hole" />
      <Dots n={n} />
      <span className="ps-tag-num">{n}</span>
    </span>
  );
}

/** A number card's face: the numeral and its dots. */
export function NumberFace({ n }: { n: number }) {
  return (
    <span className="ps-numface" aria-hidden="true">
      <span className="ps-num">{n}</span>
      <Dots n={n} className="is-small" />
    </span>
  );
}

/**
 * Where Pay and Ready sit. On short landscape screens (phones on their side) the tray is a row of its own under the
 * board, which leaves the board too short for two rows of coins; there the button moves onto the board, beside the
 * purse or the coins, and the empty tray gives its height to the board (as Block Builders' train car does).
 */
export const BUTTON_IN_TRAY = "(orientation: portrait), (min-height: 521px)";
export const useButtonInTray = () => useMediaQuery(BUTTON_IN_TRAY);
