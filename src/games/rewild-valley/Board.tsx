import type { BoardProps } from "../../game/boards";
import { ClimateBoard } from "./boards/Climate";
import { LoopsBoard } from "./boards/Loops";
import { PlannerBoard } from "./boards/Planner";
import { RippleBoard } from "./boards/Ripple";
import { WebBoard } from "./boards/Web";
import { gameOf } from "./logic";
import "./rewild-valley.css";

/**
 * Ripple's Rewild Valley board (skin.Board): five inner games (Web Weaver, Ripple Effects, Loops & Flows, Climate
 * Station, and the Valley Planner finale). The tray row is hidden: every control lives on the board as a <button> with
 * an action label (cards, bins, options, ticks, keypads, Check).
 */
export function RewildValleyBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "web":
      return <WebBoard {...props} />;
    case "ripple":
      return <RippleBoard {...props} />;
    case "loops":
      return <LoopsBoard {...props} />;
    case "climate":
      return <ClimateBoard {...props} />;
    default:
      return <PlannerBoard {...props} />;
  }
}

export const RewildValleyTray = () => <div className="rv-tray-row" aria-hidden="true" />;
