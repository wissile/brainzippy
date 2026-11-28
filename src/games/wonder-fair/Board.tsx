import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { FreezerBoard } from "./Freezer";
import { NONE, STALL_OF, STALL_TITLE, formOf, isTrayOption, type Stall } from "./generator";
import { TicketBoard, TicketChips } from "./GoldenTicket";
import { IconFish, IconUndo } from "./icons";
import { FishingBoard, MagnetBoard } from "./MagnetFishing";
import { RampBoard } from "./RampRacers";
import { ShadowBoard, SideBoard } from "./ShadowTheatre";
import { SortBoard } from "./SortBins";
import { ChimesBoard, SoundBoard } from "./DrumStall";
import { readyStore, undoStore, useCommon, useMissFocus } from "./shared";
import { useRef } from "react";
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

/**
 * A third answer in the tray, for tests that compare two things: "The same" (two lanes), "They sound the same" (pitch),
 * "No shadow" (shadow side). Never right; it keeps a real second choice after a first miss (content review S1).
 */
function TrayOption({ st, act, id }: BoardProps & { id: string }) {
  const { canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const ex = st.exercise;
  const opt = ex.answer.kind === "choice" ? ex.answer.options.find((o) => o.id === id) : undefined;
  if (!opt) return null;
  const out = st.eliminated.includes(id);
  const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === id;
  const none = id === NONE;
  const word = none ? "No shadow" : formOf(ex) === "pitch" ? "Same sound" : "The same";
  return (
    <div ref={root} className="choice-tray wf-same-tray">
      <button
        type="button"
        className={`choice wf-chip-btn wf-same ${out ? "is-out" : ""} ${isWrong ? "is-wrong" : ""} ${celebrate && st.lastAnswer === id ? "is-right" : ""}`}
        data-testid="choice"
        data-value={id}
        aria-disabled={!canAct || out}
        tabIndex={out ? -1 : 0}
        aria-label={`${opt.text ?? word}${out ? ", greyed out" : ""}`}
        onClick={() => canAct && !out && act({ type: "SUBMIT", value: id })}
      >
        <svg viewBox="0 0 64 40" className="wf-reason-art" aria-hidden="true">
          {none ? (
            <g fill="none" stroke="#2b2140" strokeWidth="4" strokeLinecap="round"><circle cx="32" cy="20" r="15" /><path d="M21 31 L43 9" /></g>
          ) : (
            <g fill="#2b2140"><rect x="12" y="10" width="40" height="7" rx="3.5" /><rect x="12" y="23" width="40" height="7" rx="3.5" /></g>
          )}
        </svg>
        <span className="wf-chip-word">{word}</span>
      </button>
    </div>
  );
}

/** The tray: the Golden Ticket's reason chips; a third answer; Ready (+ Undo for chimes) or Fish; else nothing. */
export function FairTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const undo = useSyncExternalStore(undoStore.subscribe, undoStore.get, undoStore.get);
  const ex = st.exercise;
  const form = formOf(ex);
  if (form === "ticket") return <TicketChips {...props} />;
  const trayOpt = ex.answer.kind === "choice" ? ex.answer.options.find((o) => isTrayOption(o.id)) : undefined;
  if (trayOpt) return <TrayOption {...props} id={trayOpt.id} />;
  if (!usesReady(ex)) return <div className="choice-tray placeholder wf-tray-empty" aria-hidden="true" />;
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const fish = form === "fishing";
  const undoLive = form === "chimes" && undo.exId === ex.id && undo.can;
  return (
    <div className="choice-tray">
      {form === "chimes" && (
        <button
          type="button"
          className="wf-tool wf-undo"
          data-testid="undo"
          aria-disabled={!undoLive}
          tabIndex={undoLive ? 0 : -1}
          aria-label="Undo: take the last chime back"
          onClick={() => undoLive && undo.run()}
        >
          <IconUndo />
        </button>
      )}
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
