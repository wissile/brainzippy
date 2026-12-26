import type { BoardProps } from "../../game/boards";
import { ChoiceBoard } from "./boards/Choice";
import { SlotBoard } from "./boards/Slots";
import { SortBoard } from "./boards/Sort";
import { modeOf } from "./logic";
import "./treehouse-talks.css";

/**
 * Snug's Treehouse Talks board (skin.Board): pick-one sentence cards, slot boards (builder, order, plan) and the
 * Crossroads sort. The tray row is hidden: every control lives on the board as a <button> with an action label.
 */
export function TreehouseBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "build": case "order": case "plan": return <SlotBoard {...props} />;
    case "who": case "when": return <SortBoard {...props} />;
    default: return <ChoiceBoard {...props} />;
  }
}

export const TreehouseTray = () => <div className="tt-tray-row" aria-hidden="true" />;
