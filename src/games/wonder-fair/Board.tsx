import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { FreezerBoard } from "./Freezer";
import { STALL_OF, STALL_TITLE, formOf, type Stall } from "./generator";
import { TicketBoard, TicketChips } from "./GoldenTicket";
import { IconFish } from "./icons";
import { FishingBoard, MagnetBoard } from "./MagnetFishing";
import { RampBoard } from "./RampRacers";
import { ShadowBoard, SideBoard } from "./ShadowTheatre";
import { SortBoard } from "./SortBins";
import { ChimesBoard, SoundBoard } from "./DrumStall";
import { readyStore } from "./shared";
import "./wonder-fair.css";

/**
 * Dabble's Wonder Fair play board: one fair, five stalls and the Golden Ticket. Each exercise names its form in
 * `params.mode`; the stall's striped awning (a reserved strip above the board, never over it) says which stall this is.
 */
export function FairBoard(props: BoardProps) {
  const form = formOf(props.st.exercise);
  const stall = STALL_OF[form];
  return (
    <div className={`wf-wrap stall-${stall}`} data-stall={stall}>
      <div className="wf-awning" aria-hidden="true" data-testid="stall-sign">
        <span className="wf-awning-word">{STALL_TITLE[stall]}</span>
      </div>
      <div className="wf-stage-area">
        {form === "push" || form === "ramp" || form === "mass" || form === "needs" ? <RampBoard {...props} />
          : form === "vibrate" || form === "source" || form === "pitch" ? <SoundBoard {...props} />
          : form === "chimes" ? <ChimesBoard {...props} />
          : form === "shadow" ? <ShadowBoard {...props} />
          : form === "side" ? <SideBoard {...props} />
          : form === "screens" || form === "sort" ? <SortBoard {...props} />
          : form === "undo" || form === "refreeze" ? <FreezerBoard {...props} />
          : form === "magnet" ? <MagnetBoard {...props} />
          : form === "fishing" ? <FishingBoard {...props} />
          : <TicketBoard {...props} />}
      </div>
    </div>
  );
}

/** Stalls whose answer is built up first and then checked with the tray's button. */
const BUILDS: readonly string[] = ["chimes", "screens", "sort", "fishing"];
export const usesReady = (ex: BoardProps["st"]["exercise"]): boolean => BUILDS.includes(formOf(ex));
export const stallOfExercise = (ex: BoardProps["st"]["exercise"]): Stall => STALL_OF[formOf(ex)];

/** The tray: the Golden Ticket's reason chips; Ready (sorting, chimes) or Fish (magnet fishing); else nothing. */
export function FairTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const form = formOf(ex);
  if (form === "ticket") return <TicketChips {...props} />;
  if (!usesReady(ex)) return <div className="choice-tray placeholder wf-tray-empty" aria-hidden="true" />;
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const fish = form === "fishing";
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn wf-ready ${fish ? "is-fish" : ""} ${st.model !== null && st.phase === "answering" ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={fish ? "Fish! Test which things the magnet picks up" : "Ready! Check my work"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        {fish ? <IconFish /> : <IconCheck />}
        <span className="wf-ready-word">{fish ? "Fish!" : "Ready!"}</span>
      </button>
    </div>
  );
}
