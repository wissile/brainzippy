import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconPlay } from "../../ui/icons";
import { modeOf } from "./generator";
import { FirstBoard, OrderBoard } from "./GettingReady";
import { HopBoard } from "./RobotHop";
import { Dance2Board, DanceBoard } from "./RobotDance";
import { PredictBoard, RemoteBoard } from "./RemoteControl";
import { SillyBoard } from "./SillyStep";
import { PartyBoard } from "./PartyRun";
import { usesGo } from "./logic";
import { readyStore } from "./shared";
import "./toybox-robots.css";

/** Toggle's Toybox Robots play board: one toybox, five inner games and the finale. Each exercise names its kind in `params.mode`. */
export function ToyBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  return (
    <div className="tr-wrap" data-mode={mode}>
      {mode === "first" ? <FirstBoard {...props} />
        : mode === "order" ? <OrderBoard {...props} />
        : mode === "hop" ? <HopBoard {...props} />
        : mode === "dance" ? <DanceBoard {...props} />
        : mode === "dance2" ? <Dance2Board {...props} />
        : mode === "remote" ? <RemoteBoard {...props} />
        : mode === "predict" ? <PredictBoard {...props} />
        : mode === "silly" || mode === "swap" ? <SillyBoard {...props} />
        : <PartyBoard {...props} />}
    </div>
  );
}

/** The tray: Go for the kinds where the child builds a program first; every other kind answers with one tap on the board. */
export function ToyTray({ st, act }: BoardProps) {
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  if (!usesGo(ex)) return <div className="choice-tray placeholder" aria-hidden="true" />;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && st.phase === "answering";
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn tr-go ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={glow ? "Go! Run the robot. This button glows: press it" : "Go! Run the robot with these cards"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconPlay />
        <span className="tr-go-word">Go!</span>
      </button>
    </div>
  );
}
