import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { PieceArt, StackShape, WobbleBoard } from "./art";
import { PIECE, pieceOf, stackColor, towerHeight, towerWidth, type Piece } from "./generator";
import { towerResult } from "./logic";
import { ResultBadge } from "./parts";
import { focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Tower Stack · stack: tap the blocks one by one; each goes on top of the tower on the Wobble Board, from the bottom
 * up (Undo takes the top one back), then Ready tests it: the board tips, and the tower stays up or tumbles onto the
 * soft mat. After a miss the right blocks at the bottom stay (✓) and the rest come back to the bench. The worked
 * model shows dashed ghost blocks biggest-first, and the next block to tap glows (errorless).
 */
const BOARD_TOP = 110;

export function StackBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("stack needs a sequence answer");
  const { order, pieces } = ex.answer;
  const theme = stackColor(ex);
  const { reducedMotion, speaking, canAct, celebrate, wrong } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(pieces.length + 1, bench.w - 12, bench.h - 12, 150, 10);
  const [placed, setPlaced] = useState<string[]>([]);
  const [okCount, setOkCount] = useState(0);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const pieceAt = (id: string): Piece => pieceOf(pieces.find((p) => p.id === id)?.art);
  // the worked model: during the hint the ghosts fill one by one; then the child taps each block (only the next one is live)
  const modelShown = model ? modelSlice(order, alongIndex, st.phase) : [];
  const nextModel = model && st.phase === "answering" ? order[placed.length] : undefined;
  const act2 = canAct;
  const put = (id: string, keyboard: boolean) => {
    if (!act2 || placed.includes(id) || placed.length >= order.length) return;
    if (model && id !== nextModel) return;
    busy?.();
    setPlaced((s) => [...s, id]);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => focusSel(rootRef.current, '[data-testid="block"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
    }
  };
  const undo = () => {
    if (!act2 || placed.length <= okCount) return;
    busy?.();
    setPlaced((s) => s.slice(0, -1));
    audio.play("pickup", { gain: 0.5 });
  };
  useAfterMiss(st, (parts) => {
    // keep only the right blocks at the bottom (a block can't float above an empty place)
    let ok = 0;
    while (ok < order.length && parts[String(ok)]) ok++;
    setOkCount(ok);
    setPlaced((s) => s.slice(0, ok));
    focusSoon(() => rootRef.current, '[data-testid="block"]:not([aria-disabled="true"])', '[data-testid="done"]');
  });
  useEffect(() => {
    // the model arrives: start again from the right blocks at the bottom, which already follow the model
    if (model && st.phase === "answering") setPlaced((s) => s.filter((id, i) => order[i] === id));
  }, [model !== null, st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="block"]');
  const complete = placed.length === order.length;
  usePublish(ex.id, complete ? placed : null);
  useReadyCue(complete, canAct && !model, st.attempts, speaking, say, { line: "bl.check" });

  // what stands on the board: the tower that was just checked while its test plays (a miss), the right tower when
  // it is solved, else what has been placed; during the worked model, only the right blocks at the bottom
  const fb = st.phase === "feedback" ? st.feedback : null;
  const submitted = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : [];
  const prefix = (ids: readonly string[]) => {
    let k = 0;
    while (k < ids.length && ids[k] === order[k]) k++;
    return ids.slice(0, k);
  };
  const testingMiss = !!fb && !fb.correct && alongIndex < 0;
  const showIds = celebrate ? [...order] : testingMiss ? submitted : fb && !fb.correct ? prefix(submitted) : placed;
  const tower = showIds.map(pieceAt);
  const all = order.map(pieceAt);
  const u = Math.min(92 / towerHeight(all), 120 / towerWidth(all), 20);
  const res = (celebrate || testingMiss) && tower.length ? towerResult(tower) : null;
  const state = res ? (res.ok ? "stays" : "falls") : "idle";
  const w0 = tower.length ? PIECE[tower[0]!].w * u : 0;
  const ghost = model ? modelShown.map(pieceAt) : [];
  const nextY = BOARD_TOP - towerHeight(tower) * u;
  const firstFree = pieces.find((p) => !placed.includes(p.id) && (!nextModel || p.id === nextModel))?.id;
  return (
    <div ref={rootRef} className={`bl-board mode-stack ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="bl-board" data-mode="stack">
      <div className="bl-scene" data-bl-idle="" role="img" aria-label={`The Wobble Board. ${tower.length ? `The tower, from the bottom: ${tower.map((p) => `the ${PIECE[p].name}`).join(", ")}.` : "Nothing on it yet."}${res ? (res.ok ? " It stays up!" : " It falls onto the soft mat.") : ""}`}>
        <div className={`bl-stage is-stack ${res ? (res.ok ? "res-ok" : "res-bad") : ""}`} data-testid="stage" data-result={res ? (res.ok ? "ok" : "bad") : "none"} data-count={tower.length}>
          <WobbleBoard state={state} tip={`${100 + w0 / 2}px ${BOARD_TOP}px`}>
            {ghost.length > 0 && <StackShape t={ghost} cx={100} y={BOARD_TOP} u={u} ghost />}
            <StackShape t={tower} cx={100} y={BOARD_TOP} u={u} theme={theme} />
            {!res && !complete && !model && <path d={`M${100 - 1.2 * u} ${nextY - 4} H${100 + 1.2 * u}`} stroke="#9a6e00" strokeWidth="4" strokeDasharray="7 6" strokeLinecap="round" className="bl-next" />}
          </WobbleBoard>
          {res && <ResultBadge ok={res.ok} word={res.word} />}
          <span className="bl-count" aria-hidden="true">
            {order.map((_, i) => <i key={i} className={i < placed.length ? "is-on" : ""} />)}
          </span>
        </div>
      </div>
      <div className="bl-bench" ref={benchRef}>
        <div className="bl-grid" role="group" aria-label="Blocks: tap them from the bottom up" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {pieces.map((p) => {
            if (placed.includes(p.id)) return <span key={p.id} className="bl-slot-ring" style={{ width: grid.cell, height: grid.cell }} aria-hidden="true" />;
            const piece = pieceOf(p.art);
            const off = !act2 || (!!nextModel && p.id !== nextModel) || complete;
            const glow = !!nextModel && p.id === nextModel;
            return (
              <button
                key={p.id}
                type="button"
                className={`bl-pick bl-item bl-block ${glow ? "is-model" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="block"
                data-value={p.id}
                {...(p.id === firstFree ? { "data-bl-idle": "" } : {})}
                aria-disabled={off}
                tabIndex={off ? -1 : 0}
                aria-label={`The ${PIECE[piece].name}${glow ? ". This one glows: press it" : ""}. Put it on the tower`}
                onClick={(e) => put(p.id, e.detail === 0)}
              >
                <PieceArt p={piece} u={20} theme={theme} />
              </button>
            );
          })}
          <button
            type="button"
            className="bl-pick bl-item bl-undo"
            style={{ width: grid.cell, height: grid.cell }}
            data-testid="undo"
            aria-disabled={!act2 || placed.length <= okCount}
            tabIndex={!act2 || placed.length <= okCount ? -1 : 0}
            aria-label="Undo: take the top block back"
            onClick={undo}
          >
            <svg viewBox="0 0 100 100" className="bl-art" aria-hidden="true">
              <path d="M30 40 H62 Q80 40 80 58 Q80 76 62 76 H40" fill="none" stroke="#2b2140" strokeWidth="9" strokeLinecap="round" />
              <path d="M42 24 L24 40 L42 56" fill="none" stroke="#2b2140" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{res ? `The tower ${res.ok ? "stays up" : "falls onto the soft mat"}. ${res.word}` : `${placed.length} of ${order.length} blocks on the tower.`}</p>
    </div>
  );
}
