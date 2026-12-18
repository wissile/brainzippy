import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { TownBuilding } from "./art";
import { modeOf } from "./generator";
import { usesReady } from "./logic";
import { BothBoard } from "./BothBoard";
import { EveryBoard } from "./EveryBoard";
import { PickBoard } from "./PickBoard";
import { readyStore } from "./shared";
import { SortBoard } from "./SortBoard";
import { StackBoard } from "./StackBoard";
import { TrainBoard } from "./TrainBoard";
import "./block-builders.css";

/**
 * Block Town (round progress): one building place per item of the round. Every solved item builds the next building;
 * places still empty are dashed outlines (never colour alone). Decorative (aria-hidden) with a short sr-only line;
 * never a control.
 */
export function BlockTown({ done, total }: { done: number; total: number }) {
  const n = Math.max(1, total);
  const at = Math.min(done, n);
  return (
    <div className="bl-town" data-testid="block-town" data-done={at} data-total={n}>
      <div className="bl-town-row" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`bl-town-slot ${i < at ? "is-built" : ""}`}>
            {i < at && <TownBuilding i={i} />}
          </span>
        ))}
      </div>
      <span className="sr-only">{`Block Town: ${at} of ${n} buildings built.`}</span>
    </div>
  );
}

/** Brix's Block Builders play board: Block Town, then the inner game named by `params.mode`. */
export function BlockBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  const total = props.progress?.total ?? 8;
  // the item being celebrated counts as built already; once "solved" the runner has recorded it (progress.done includes it)
  const solved = (props.progress?.done ?? 0) + (props.st.phase === "feedback" && props.st.feedback?.correct ? 1 : 0);
  return (
    <div className="bl-wrap" data-mode={mode}>
      <BlockTown done={Math.min(solved, total)} total={total} />
      <div className="bl-play">
        {mode === "stack" ? <StackBoard {...props} />
          : mode === "sort" ? <SortBoard {...props} />
          : mode === "every" ? <EveryBoard {...props} />
          : mode === "both" ? <BothBoard {...props} />
          : mode === "train" ? <TrainBoard {...props} />
          : <PickBoard {...props} />}
      </div>
    </div>
  );
}

/** The tray: Ready for the build-up kinds (stack, sort, every, a train car of several rows); one-pick kinds answer on the board. */
export function BlockTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  if (!usesReady(ex)) return <div className="choice-tray placeholder" aria-hidden="true" />;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && st.phase === "answering" && enabled;
  return (
    <div className="choice-tray bl-tray">
      <button
        type="button"
        className={`done-btn bl-ready ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={glow ? "Ready! Test it. This button glows: press it" : "Ready! Test it"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="bl-ready-word">Ready!</span>
      </button>
    </div>
  );
}
