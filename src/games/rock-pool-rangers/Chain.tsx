import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { AnimalArt } from "./art";
import { Ghost, fitGrid, focusSel, modelSlice, undoStore, useAfterMiss, useCommon, useDrag, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Who Eats Whom — build a food chain, food first. The spaces are joined by arrows that point from the food to the eater
 * (energy goes from the food to the eater); "food" sits under the first space and "eater" under the last. Tap a card to
 * put it in the next space (or drag it to a space; keyboard: Enter). Undo (in the tray) takes the last card back; tapping
 * a filled space takes that card back. Ready checks. First miss: right spaces keep a tick. Second miss: the chain builds
 * itself, one card at a time, and Ready glows.
 */
const ARROW = 26;
export function ChainBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("Chain needs a sequence answer");
  const { pieces, order } = ex.answer;
  const n = order.length;
  const { reducedMotion, speaking, canAct, celebrate, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [rowRef, row] = useSize<HTMLDivElement>();
  const [poolRef, pool] = useSize<HTMLDivElement>();
  // tall, narrow boxes (phones in portrait) stack the chain from the top (food) down (the last eater)
  const vertical = row.h > row.w * 1.15;
  const slotFor = (arrow: number) => Math.max(64, Math.floor(vertical
    ? Math.min(row.w - 24, (row.h - 12 - n * 20 - (n - 1) * (arrow + 4)) / n, 150)
    : Math.min((row.w - 16 - arrow * (n - 1) - 6 * (n - 1) * 2) / n, row.h - 34, 150)));
  // the arrows grow with the spaces (a tablet's 150 px spaces get ~45 px arrows), never under 26 px
  const grown = Math.max(ARROW, Math.min(52, Math.round(slotFor(ARROW) * 0.3)));
  // bigger arrows only where the row still fits them beside 64 px spaces
  const fits = (a: number) => vertical || n * slotFor(a) + (n - 1) * (a + 12) <= row.w - 8;
  const arrow = fits(grown) ? grown : ARROW;
  const slot = slotFor(arrow);
  const pieceGrid = fitGrid(pieces.length, pool.w - 16, pool.h - 12, 0.9, 10, 150);
  const [placed, setPlaced] = useState<(string | null)[]>(() => Array(n).fill(null));
  const [okLocked, setOkLocked] = useState<number[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const visible = modelSlice(order, alongIndex, st.phase);
  const shown: (string | null)[] = model ? order.map((id) => (visible.includes(id) ? id : null)) : placed;
  const act2 = canAct && !locked;
  const put = (id: string, at?: number, keyboard = false) => {
    if (!act2 || placed.includes(id)) return;
    const s = at !== undefined && placed[at] === null ? at : placed.indexOf(null);
    if (s < 0) return;
    busy?.();
    setPlaced(placed.map((v, i) => (i === s ? id : v)));
    audio.play("drop", { gain: 0.55 });
    const say = pieces.find((p) => p.id === id)?.say;
    if (say) void audio.speak(say);
    if (keyboard) window.setTimeout(() => focusSel(rootRef.current, '[data-testid="piece"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
  };
  const undo = () => {
    if (!act2) return;
    const last = placed.map((v, i) => (v && !okLocked.includes(i) ? i : -1)).filter((i) => i >= 0).pop();
    if (last === undefined) return;
    busy?.();
    setPlaced(placed.map((v, i) => (i === last ? null : v)));
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("slot:")) put(id, Number(target.slice(5)));
  }, busy);
  useAfterMiss(st, (parts) => {
    const keep = Array.from({ length: n }, (_, i) => i).filter((i) => parts[String(i)]);
    setOkLocked(keep);
    setPlaced((p) => p.map((v, i) => (keep.includes(i) ? v : null)));
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("rp-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="piece"]:not([aria-disabled="true"])');
    }, 40);
  });
  const canUndo = act2 && placed.some((v, i) => v && !okLocked.includes(i));
  const undoRef = useRef(undo);
  undoRef.current = undo;
  useEffect(() => {
    undoStore.set({ exId: ex.id, can: canUndo, run: () => undoRef.current() });
  }, [ex.id, canUndo]);
  useEffect(() => () => undoStore.set({ exId: "", can: false, run: () => undefined }), []);
  const complete = shown.every((v) => v !== null);
  usePublish(ex.id, model ? model : complete ? (placed as string[]) : null);
  useReadyCue(complete && !model && canAct, speaking);
  const dragged = drag ? pieces.find((p) => p.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`rp-board mode-chain ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode="chain">
      <div className="rp-chain-row" ref={rowRef}>
        <div className={`rp-slots ${vertical ? "is-vertical" : ""}`} role="group" aria-label="Food chain: each arrow points from the food to the eater">
          {shown.map((id, i) => {
            const piece = pieces.find((p) => p.id === id);
            const isNext = !model && id === null && shown.indexOf(null) === i;
            return (
              <span key={i} className="rp-link">
                {i > 0 && (
                  <svg className={`rp-arrow ${celebrate || (model && id) ? "is-lit" : ""}`} viewBox="0 0 26 20" style={{ width: arrow, height: Math.round((arrow * 20) / 26) }} aria-hidden="true">
                    <path d="M2 10 H20 M14 4 L22 10 L14 16" fill="none" stroke="#2B2140" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                <span className="rp-slot-col">
                  <button
                    type="button"
                    className={`rp-slot ${id ? "is-filled" : ""} ${isNext ? "is-next" : ""} ${hot === `slot:${i}` ? "hot" : ""} ${okLocked.includes(i) ? "is-ok" : ""} ${model && id ? "is-shown" : ""} ${celebrate ? "is-right" : ""}`}
                    style={{ width: slot, height: slot }}
                    data-testid="slot"
                    data-value={id ?? ""}
                    data-rp-drop={`slot:${i}`}
                    aria-disabled={!act2 || !id || okLocked.includes(i)}
                    tabIndex={act2 && id && !okLocked.includes(i) ? 0 : -1}
                    aria-label={`Space ${i + 1} of ${n}${i === 0 ? ", the food" : i === n - 1 ? ", the last eater" : ""}: ${piece ? `${piece.text}${okLocked.includes(i) ? ", checked: right" : ". Press to take it back"}` : "empty"}`}
                    onClick={() => {
                      if (!act2 || !id || okLocked.includes(i)) return;
                      busy?.();
                      setPlaced(placed.map((v, k) => (k === i ? null : v)));
                    }}
                  >
                    {piece && <AnimalArt art={piece.art} />}
                  </button>
                  <span className="rp-slot-tag" aria-hidden="true">{i === 0 ? "food" : i === n - 1 ? "eater" : ""}</span>
                </span>
              </span>
            );
          })}
        </div>
      </div>
      <div className="rp-pool" ref={poolRef} data-rp-idle="">
        <div className="rp-pool-grid" role="group" aria-label="Cards for the food chain" style={{ gridTemplateColumns: `repeat(${pieceGrid.cols}, ${pieceGrid.cw}px)` }}>
          {pieces.map((p, i) => {
            if (shown.includes(p.id)) return <span key={p.id} className="rp-slot-ring" style={{ width: pieceGrid.cw, height: pieceGrid.ch }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && !placed.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`rp-card rp-piece ${drag?.id === p.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: pieceGrid.cw, height: pieceGrid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="piece"
                data-value={p.id}
                aria-disabled={!act2}
                aria-label={`${p.text}. Press to put it in the next space`}
                onPointerDown={(e) => start(e, p.id)}
                onClick={(e) => {
                  if (ignoreClick(e)) return;
                  put(p.id, undefined, e.detail === 0);
                }}
              >
                <span className="rp-card-pic"><AnimalArt art={p.art} /></span>
                <span className="rp-card-text" aria-hidden="true">{p.text}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{shown.map((id, i) => `Space ${i + 1}: ${pieces.find((p) => p.id === id)?.text ?? "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} w={pieceGrid.cw} h={pieceGrid.ch}>{dragged && <AnimalArt art={dragged.art} />}</Ghost>
    </div>
  );
}
