import type { BoardProps } from "../../game/boards";
import { TownBuilding } from "./art";
import { modeOf } from "./generator";
import { usesReady } from "./logic";
import { BothBoard } from "./BothBoard";
import { EveryBoard } from "./EveryBoard";
import { PickBoard } from "./PickBoard";
import { ReadyButton } from "./parts";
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

/**
 * The tray: Ready for the build-up kinds (stack, sort, every); one-pick kinds answer on the board. A train car of
 * several rows has its Ready on the board itself (beside the rows), so the empty tray gives its height to the rows
 * and three rows of 64 px parts fit a phone on its side.
 */
export function BlockTray(props: BoardProps) {
  const ex = props.st.exercise;
  if (!usesReady(ex) || modeOf(ex) === "train") return <div className="choice-tray placeholder" aria-hidden="true" />;
  return (
    <div className="choice-tray bl-tray">
      <ReadyButton st={props.st} act={props.act} />
    </div>
  );
}
