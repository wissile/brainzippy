import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { IconHand } from "../../ui/icons";
import { focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, usePublish, useReadyCue, useSize } from "./shared";

/**
 * The program strip shared by the build kinds (Getting Ready order, the two-gap dance, Party Run): a row of spaces and
 * a tray of cards. Tap a card to put it in the next space; tap a filled space to take it back; the curly arrow (Undo)
 * takes the last one back. Go (in the tray) runs the robot.
 *  - "cards":  every card is one piece and is used once (it leaves the tray when placed).
 *  - "stamps": one button per kind (an arrow, a move); each tap places the next free copy of that kind, so the same
 *              kind can fill several spaces (and "the same move twice" can be tried).
 * After a miss, spaces that were right stay (✓) and the others empty; the worked model fills the spaces one by one.
 */
export interface ProgramProps {
  st: BoardProps["st"];
  alongIndex: number;
  busy?: () => void;
  slots: number;
  kind: "cards" | "stamps";
  /** Fewest cards before Go may run (a short program is a real try, e.g. one hop short of Bobbo). */
  minToGo: number;
  piece: (id: string) => React.ReactNode;
  pieceLabel: (id: string) => string;
  slotWord: (i: number) => string;
  /** Stamps: the kinds to offer, in order (each piece's `text`). */
  stampKinds?: readonly string[];
  /** Show the tutorial hand on the first card. */
  hand?: boolean;
  /** Spaces end in a gap card with this label (dance): drawn between the cards. */
  arrows?: boolean;
  className?: string;
}

export function ProgramBuilder(p: ProgramProps) {
  const { st, alongIndex, busy, slots, kind } = p;
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("program needs a sequence answer");
  const { pieces, order } = ex.answer;
  const { speaking, canAct, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [slotsRef, slotsBox] = useSize<HTMLDivElement>();
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const [placed, setPlaced] = useState<(string | null)[]>(() => Array.from({ length: slots }, () => null));
  const [history, setHistory] = useState<number[]>([]);
  const [okSlots, setOkSlots] = useState<number[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shownModel = model ? modelSlice(order, alongIndex, st.phase) : [];
  const shown: (string | null)[] = model ? Array.from({ length: slots }, (_, i) => (i < order.length && shownModel.includes(order[i]!) ? model[i] ?? null : null)) : placed;
  const act2 = canAct && !locked;
  const textOf = (id: string) => pieces.find((x) => x.id === id)?.text ?? id;

  // sizes: the spaces share the strip; tray buttons fill the pool (never below the 64 px tap target)
  const gap = p.arrows !== false ? 28 : 10;
  const slotCell = Math.max(64, Math.floor(Math.min((slotsBox.w - 12 - gap * (slots - 1)) / slots, slotsBox.h - 12, 132)));
  const trayItems: string[] = kind === "cards" ? pieces.map((x) => x.id) : [...(p.stampKinds ?? [])];
  const grid = gridFor(trayItems.length, pool.w - 12 - 84, pool.h - 12, 124, 10);

  const freeCopy = (k: string) => pieces.find((x) => x.text === k && !placed.includes(x.id) && !st.eliminated.includes(x.id))?.id;
  const put = (id: string | undefined, keyboard = false) => {
    if (!act2 || !id) return;
    const target = placed.findIndex((v) => v === null);
    if (target < 0) return;
    busy?.();
    setPlaced((pl) => pl.map((v, i) => (i === target ? id : v)));
    setHistory((h) => [...h, target]);
    audio.play("drop", { gain: 0.6 });
    // keyboard: if the pressed card left the tray (or the tray is now full and switched off), move on to the next card or Go
    if (keyboard) focusSoon(() => rootRef.current, '[data-testid="piece"]', '[data-testid="done"]');
  };
  const takeBack = (slot: number) => {
    if (!act2 || okSlots.includes(slot) || placed[slot] === null) return;
    busy?.();
    setPlaced((pl) => pl.map((v, i) => (i === slot ? null : v)));
    setHistory((h) => h.filter((s) => s !== slot));
    audio.play("pickup", { gain: 0.5 });
  };
  const canUndo = act2 && history.some((s) => !okSlots.includes(s) && placed[s] !== null);
  const undo = () => {
    const last = [...history].reverse().find((s) => !okSlots.includes(s) && placed[s] !== null);
    if (last !== undefined) takeBack(last);
  };
  useAfterMiss(st, (parts) => {
    const ok = placed.map((_, i) => i).filter((i) => parts[String(i)] && placed[i] !== null);
    setOkSlots(ok);
    setPlaced((pl) => pl.map((v, i) => (ok.includes(i) ? v : null)));
    setHistory((h) => h.filter((s) => ok.includes(s)));
    focusSoon(() => rootRef.current, '[data-testid="piece"]:not([aria-disabled="true"])', '[data-testid="done"]');
  });

  // a program is the filled spaces from the first one on, with no hole in between
  const filled = placed.filter((v) => v !== null) as string[];
  const lastFilled = placed.map((v) => v !== null).lastIndexOf(true);
  const contiguous = placed.slice(0, lastFilled + 1).every((v) => v !== null);
  const canGo = filled.length >= p.minToGo && contiguous;
  usePublish(ex.id, model ? model : canGo ? filled : null);
  useReadyCue(filled.length === slots && p.minToGo === slots && canAct && !model, speaking);
  const nextSlot = shown.findIndex((v) => v === null);
  const firstCard = trayItems.find((k) => (kind === "cards" ? !shown.includes(k) : true));

  return (
    <div ref={rootRef} className={`tr-program ${p.className ?? ""}`}>
      <div className="tr-strip" ref={slotsRef}>
        <div className="tr-slots" role="group" aria-label={`The robot's cards: ${slots} spaces, first to last`}>
          {shown.map((id, i) => {
            const isOk = okSlots.includes(i);
            return (
              <span key={i} className="tr-slot-wrap">
                <button
                  type="button"
                  className={`tr-slot ${id ? "is-filled" : ""} ${isOk ? "is-ok" : ""} ${model && id ? "is-model" : ""} ${i === nextSlot && !locked && act2 ? "is-next" : ""}`}
                  style={{ width: slotCell, height: slotCell }}
                  data-testid="slot"
                  data-value={id ? (kind === "stamps" ? textOf(id) : id) : ""}
                  aria-disabled={!act2 || !id || isOk}
                  tabIndex={act2 && id && !isOk ? 0 : -1}
                  aria-label={id ? `${p.slotWord(i)}: ${p.pieceLabel(id)}${isOk ? ", checked" : ". Press to take it back"}` : `${p.slotWord(i)}: empty space`}
                  onClick={() => takeBack(i)}
                >
                  {id ? p.piece(id) : <span className="tr-slot-num" aria-hidden="true">{i + 1}</span>}
                </button>
                {p.arrows !== false && i < slots - 1 && (
                  <svg className="tr-next-arrow" viewBox="0 0 30 30" aria-hidden="true"><path d="M4 15 H22 M15 7 L23 15 L15 23" fill="none" stroke="#2B2140" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                )}
              </span>
            );
          })}
        </div>
      </div>
      <div className="tr-pool" ref={poolRef} data-tr-idle="">
        <div className="tr-grid" role="group" aria-label={kind === "cards" ? "Picture cards" : "Cards to choose from"} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {trayItems.map((k) => {
            if (kind === "cards" && shown.includes(k)) return <span key={k} className="tr-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const copy = kind === "cards" ? k : freeCopy(k);
            const out = kind === "cards" ? st.eliminated.includes(k) : !pieces.some((x) => x.text === k && !st.eliminated.includes(x.id));
            const off = !act2 || !copy || out || nextSlot < 0;
            return (
              <button
                key={k}
                type="button"
                className={`tr-item tr-card ${out ? "is-out" : ""} ${st.hintStage >= 1 && !model && !out ? "is-back" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="piece"
                data-value={k}
                aria-disabled={off}
                tabIndex={off ? -1 : 0}
                aria-label={`${p.pieceLabel(kind === "cards" ? k : copy ?? pieces.find((x) => x.text === k)!.id)}. ${out ? "Not needed" : "Press to put it in the next space"}`}
                onClick={(e) => !off && put(copy, e.detail === 0)}
              >
                {p.piece(kind === "cards" ? k : pieces.find((x) => x.text === k)!.id)}
                {p.hand && k === firstCard && <span className="tr-tut-hand"><IconHand /></span>}
              </button>
            );
          })}
        </div>
        <button type="button" className="tr-tool tr-undo" data-testid="undo" tabIndex={canUndo ? 0 : -1} aria-disabled={!canUndo} aria-label="Undo: take the last card back" onClick={undo}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 12 L8 22 L18 32 M9 22 H30 Q40 22 40 31 Q40 40 30 40 H22" fill="none" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{shown.map((id, i) => `${p.slotWord(i)}: ${id ? p.pieceLabel(id) : "empty"}.`).join(" ")}</p>
    </div>
  );
}
