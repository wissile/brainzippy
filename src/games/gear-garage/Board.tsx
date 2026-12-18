import type { BoardProps } from "../../game/boards";
import { ClimbBoard } from "./boards/Climb";
import { GearsBoard } from "./boards/Gears";
import { ReviewBoard } from "./boards/Review";
import { TrackBoard } from "./boards/Track";
import { TrussBoard } from "./boards/Truss";
import { gameOf } from "./logic";
import "./gear-garage.css";

/**
 * Brix's Gear Garage board (skin.Board): four inner games (Gear Bench, Roof Truss, Test Track, Design Review) and the
 * Hill Climb Day finale. The tray row is hidden: every control lives on the board as a <button> with an action label.
 */
export function GearGarageBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "truss": return <TrussBoard {...props} />;
    case "track": return <TrackBoard {...props} />;
    case "review": return <ReviewBoard {...props} />;
    case "climb": return <ClimbBoard {...props} />;
    default: return <GearsBoard {...props} />;
  }
}

export const GearGarageTray = () => <div className="gg-tray-row" aria-hidden="true" />;
