import type { BoardProps } from "../../game/boards";
import { DebriefBoard } from "./boards/Debrief";
import { MatchBoard } from "./boards/Match";
import { OrderBoard } from "./boards/Order";
import { PickBoard } from "./boards/Pick";
import { formOf } from "./generator";
import "./summit-camp.css";

/**
 * Snug's Summit Camp board (skin.Board): Team Roles · match (tasks to teammates), Goal Ladder · order (the ladder), the
 * Summit Debrief (the sorting grid) and every pick-one item. The tray row is hidden: every control is a <button> on the
 * board with an action label.
 */
export function SummitBoard(props: BoardProps) {
  switch (formOf(props.st.exercise)) {
    case "match": return <MatchBoard {...props} />;
    case "order": return <OrderBoard {...props} />;
    case "debrief": return <DebriefBoard {...props} />;
    default: return <PickBoard {...props} />;
  }
}

export const SummitTray = () => <div className="sc-tray-row" aria-hidden="true" />;
