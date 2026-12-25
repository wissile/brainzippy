import type { BoardProps } from "../../game/boards";
import { ToyArt } from "./art";
import { CountBoard } from "./CountBoard";
import { TOY_NAME, modeOf, type Toy } from "./generator";
import { JarBoard } from "./JarBoard";
import { PayBoard } from "./PayBoard";
import { PayButton, ReadyButton, useButtonInTray } from "./parts";
import { PickBoard } from "./PickBoard";
import { SortBoard } from "./SortBoard";
import "./pretend-shop.css";

/**
 * Budge's shop shelf (round progress): eight toys on the shelf at the start of a round; every solved item, a friend
 * takes one home and its place shows a little "taken home" tick on a dashed outline (never colour alone). Decorative
 * (aria-hidden) with a short sr-only line; never a control.
 */
const SHELF: readonly Toy[] = ["teddy", "drum", "kite", "train", "ball", "boat", "top", "blocks"];
export function ShopShelf({ done, total }: { done: number; total: number }) {
  const n = Math.max(1, total);
  const at = Math.min(done, n);
  return (
    <div className="ps-shelf" data-testid="shelf" data-done={at} data-total={n}>
      <div className="ps-shelf-row" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => {
          const toy = SHELF[i % SHELF.length]!;
          const gone = i < at;
          return (
            <span key={i} className={`ps-shelf-slot ${gone ? "is-gone" : ""}`} data-toy={toy}>
              {!gone && <ToyArt toy={toy} />}
              {gone && <span className="ps-shelf-tick" />}
            </span>
          );
        })}
      </div>
      <span className="sr-only">{`Budge's shelf: ${at} of ${n} toys taken home${at ? `, last the ${TOY_NAME[SHELF[(at - 1) % SHELF.length]!]}` : ""}.`}</span>
    </div>
  );
}

/** The play board: the shelf, then the inner game named by `params.mode`. */
export function ShopBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  const total = props.progress?.total ?? 8;
  // the item being celebrated counts as taken home already; once "solved" the runner has recorded it
  const done = (props.progress?.done ?? 0) + (props.st.phase === "feedback" && props.st.feedback?.correct ? 1 : 0);
  return (
    <div className="ps-wrap" data-mode={mode}>
      <ShopShelf done={done} total={total} />
      <div className="ps-play">
        {mode === "pay" ? <PayBoard {...props} />
          : mode === "purse" || mode === "count" ? <CountBoard {...props} />
          : mode === "jar" ? <JarBoard {...props} />
          : mode === "sort" || mode === "pack" ? <SortBoard {...props} />
          : <PickBoard {...props} />}
      </div>
    </div>
  );
}

/** The tray: Pay for Penny Pay, the green Ready for the sorts; one-pick and number-card kinds answer on the board. */
export function ShopTray(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  const inTray = useButtonInTray();
  if (!inTray) return <div className="choice-tray placeholder" aria-hidden="true" />;
  if (mode === "pay") return <div className="choice-tray ps-tray"><PayButton st={props.st} act={props.act} /></div>;
  if (mode === "sort" || mode === "pack") return <div className="choice-tray ps-tray"><ReadyButton st={props.st} act={props.act} /></div>;
  return <div className="choice-tray placeholder" aria-hidden="true" />;
}
