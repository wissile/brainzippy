import { useEffect, useRef } from "react";
import type { BoardProps } from "../../game/boards";
import { CastleArt } from "./art";
import { formOf } from "./generator";
import { ReadyButton, useButtonInTray } from "./parts";
import { PickBoard } from "./PickBoard";
import { playedStore } from "./shared";
import { SnackBoard } from "./SnackBoard";
import "./sandcastle-day.css";

/**
 * The friends' shared sandcastle (round progress): one new tower for every solved item, never a timer. Decorative
 * (aria-hidden) with a short sr-only line; never a control. Towers are shapes (built vs a dashed outline), not colours.
 */
export function CastleBar({ done, total }: { done: number; total: number }) {
  const n = Math.max(1, total);
  const at = Math.min(done, n);
  return (
    <div className="sd-castle" data-testid="castle" data-done={at} data-total={n}>
      <CastleArt towers={at} total={n} />
      <span className="sr-only">{`The sandcastle: ${at} of ${n} towers built.`}</span>
    </div>
  );
}

/** The play board: the castle, then the inner game named by `params.mode`. */
export function SdBoard(props: BoardProps) {
  const ex = props.st.exercise;
  const form = formOf(ex);
  const total = props.progress?.total ?? 8;
  const solved = props.st.phase === "solved" || (props.st.phase === "feedback" && !!props.st.feedback?.correct);
  const done = (props.progress?.done ?? 0) + (props.st.phase === "feedback" && props.st.feedback?.correct ? 1 : 0);
  // the outro's second line is chosen from the forms actually solved this round
  const noted = useRef("");
  useEffect(() => {
    if (!solved || noted.current === ex.id) return;
    noted.current = ex.id;
    playedStore.set({ forms: [...playedStore.get().forms, form] });
  }, [solved, ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="sd-wrap" data-form={form}>
      <CastleBar done={done} total={total} />
      <div className="sd-play">{form === "share" ? <SnackBoard {...props} /> : <PickBoard {...props} />}</div>
    </div>
  );
}

/** The tray: the green Ready for Share the Snack (on the board on short landscape screens); one-pick items answer on the board. */
export function SdTray(props: BoardProps) {
  const inTray = useButtonInTray();
  if (!inTray || formOf(props.st.exercise) !== "share") return <div className="choice-tray placeholder" aria-hidden="true" />;
  return <div className="choice-tray sd-tray"><ReadyButton st={props.st} act={props.act} /></div>;
}
