import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { modeOf } from "./generator";
import { HatBoard, HatsBoard } from "./RainHat";
import { MeltBoard, SunBoard } from "./IcePops";
import { ParadeBoard } from "./Parade";
import { FlagBoard, RaceBoard } from "./PushBoat";
import { GuessBoard, SpotBoard, TubsBoard } from "./SinkFloat";
import { readyStore } from "./shared";
import "./splash-lab.css";

/** Dabble's Splash Lab play board: one lab, four inner games and the finale. Each exercise names its kind in `params.mode`. */
export function LabBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  return (
    <div className="sl-wrap" data-mode={mode}>
      {mode === "guess" ? <GuessBoard {...props} />
        : mode === "spot" ? <SpotBoard {...props} />
        : mode === "tubs" ? <TubsBoard {...props} />
        : mode === "race" ? <RaceBoard {...props} />
        : mode === "flag" ? <FlagBoard {...props} />
        : mode === "hat" ? <HatBoard {...props} />
        : mode === "hats" ? <HatsBoard {...props} />
        : mode === "sun" ? <SunBoard {...props} />
        : mode === "melt" ? <MeltBoard {...props} />
        : <ParadeBoard {...props} />}
    </div>
  );
}

/** Does this exercise answer with the Ready button (built up first) rather than one direct pick? */
export const usesReady = (ex: BoardProps["st"]["exercise"]): boolean => {
  const m = modeOf(ex);
  return m === "tubs" || m === "hats" || m === "melt";
};

/** The tray: Ready for the build-up kinds (tubs, tap-all hats, melt order); every other kind answers on the board. */
export function LabTray({ st, act }: BoardProps) {
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  if (!usesReady(ex)) return <div className="choice-tray placeholder" aria-hidden="true" />;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn sl-ready ${st.model !== null && st.phase === "answering" ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={st.model !== null && st.phase === "answering" ? "Ready! Check my work. This button glows: press it" : "Ready! Check my work"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="sl-ready-word">Ready!</span>
      </button>
    </div>
  );
}
