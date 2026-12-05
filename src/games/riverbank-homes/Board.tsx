import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { modeOf } from "./generator";
import { KindBoard } from "./KindBoard";
import { MatchBoard } from "./MatchBoard";
import { PickBoard } from "./PickBoard";
import { PlantBoard } from "./PlantBoard";
import { RiverTrail } from "./River";
import { RollBoard, RollTray } from "./RollBoard";
import { readyStore } from "./shared";
import "./riverbank-homes.css";

/** Ripple's Riverbank Homes play board: the river journey strip, then the inner game named by `params.mode`. */
export function RiverBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  const total = props.progress?.total ?? 8;
  // the raft moves one bend per solved item: the item being celebrated counts as solved already. Once the phase is
  // "solved" the runner has recorded the result (progress.done includes it), so it must not be counted twice (the raft
  // used to jump one bend ahead during the between-items story line)
  const solved = (props.progress?.done ?? 0) + (props.st.phase === "feedback" && props.st.feedback?.correct ? 1 : 0);
  return (
    <div className="rh-wrap" data-mode={mode}>
      <RiverTrail done={Math.min(solved, total)} total={total} />
      <div className="rh-play">
        {mode === "home" || mode === "grown" || mode === "snack" || mode === "awake" ? <PickBoard {...props} />
          : mode === "homes" || mode === "families" || mode === "sort" ? <MatchBoard {...props} />
          : mode === "plant" ? <PlantBoard {...props} />
          : mode === "kind" ? <KindBoard {...props} />
          : <RollBoard {...props} />}
      </div>
    </div>
  );
}

/** Does this exercise answer with the Ready button (built up first) rather than one direct pick? */
export const usesReady = (ex: BoardProps["st"]["exercise"]): boolean => {
  const m = modeOf(ex);
  return m === "homes" || m === "families" || m === "sort" || m === "plant" || m === "kind";
};

/** The tray: Ready for the build-up kinds; every other kind answers on the board. */
export function RiverTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  if (modeOf(ex) === "roll") return <RollTray {...props} />;
  if (!usesReady(ex)) return <div className="choice-tray placeholder" aria-hidden="true" />;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && st.phase === "answering";
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn rh-ready ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={glow ? "Ready! Check my answer. This button glows: press it" : "Ready! Check my answer"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="rh-ready-word">Ready!</span>
      </button>
    </div>
  );
}
