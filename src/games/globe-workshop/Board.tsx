import type { BoardProps } from "../../game/boards";
import { DeskBoard } from "./boards/Desk";
import { DiveBoard } from "./boards/Dive";
import { MoveBoard } from "./boards/Move";
import { PeelBoard } from "./boards/Peel";
import { TradeBoard } from "./boards/Trade";
import { ZoneBoard } from "./boards/Zone";
import { gameOf } from "./logic";
import "./globe-workshop.css";

/**
 * Yonder's Globe Workshop board (skin.Board): five inner games (Coordinate Dive, Time-Zone Call, Map Peel, Why People
 * Move, Trade Web) and the World Desk finale. The tray row is hidden: every control lives on the board as a <button>
 * (or a slider) with an action label.
 */
export function GlobeWorkshopBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "dive": return <DiveBoard {...props} />;
    case "zone": return <ZoneBoard {...props} />;
    case "peel": return <PeelBoard {...props} />;
    case "move": return <MoveBoard {...props} />;
    case "trade": return <TradeBoard {...props} />;
    default: return <DeskBoard {...props} />;
  }
}

export const GlobeWorkshopTray = () => <div className="gw-tray-row" aria-hidden="true" />;
