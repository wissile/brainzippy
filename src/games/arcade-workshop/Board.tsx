import type { BoardProps } from "../../game/boards";
import { DoorsBoard } from "./boards/Doors";
import { LoopsBoard } from "./boards/Loops";
import { PythonBoard } from "./boards/Python";
import { ScriptBoard } from "./boards/Script";
import { SorterBoard } from "./boards/Sorter";
import { gameOf } from "./logic";
import "./arcade-workshop.css";

/**
 * Toggle's Arcade Workshop board (skin.Board): five inner games (Rule Wiring, Level Loops, Logic Doors, Blocks to
 * Python, Prize Sorter) and the Playtest Night finale. The tray row is hidden: every control lives on the board as a
 * <button> with an action label (keypads, ticks, toggles, line cards, slots, prize cards, shelves, options).
 */
export function ArcadeWorkshopBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "loops":
      return <LoopsBoard {...props} />;
    case "doors":
      return <DoorsBoard {...props} />;
    case "python":
      return <PythonBoard {...props} />;
    case "sorter":
      return <SorterBoard {...props} />;
    default:
      return <ScriptBoard {...props} />;
  }
}

export const ArcadeWorkshopTray = () => <div className="aw-tray-row" aria-hidden="true" />;
