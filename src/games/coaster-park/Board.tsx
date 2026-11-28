import type { BoardProps } from "../../game/boards";
import { BrakeBoard } from "./boards/Brake";
import { BumperBoard } from "./boards/Bumper";
import { CoasterBoard, SignoffBoard } from "./boards/Coaster";
import { DialBoard } from "./boards/Dial";
import { FlossBoard } from "./boards/Floss";
import { gameOf } from "./logic";
import "./coaster-park.css";

/**
 * Dabble's Coaster Park board (skin.Board): five inner games (Energy Coaster, Mass vs Speed Dial, Bumper Cars, Brake
 * Zone, Candy-Floss Lab) and the Opening Sign-off finale. The tray row is hidden: every control lives on the board as
 * a <button> with an action label (keypads, options, dials, cards, bins, crest slots).
 */
export function CoasterParkBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "coaster":
      return <CoasterBoard {...props} />;
    case "dial":
      return <DialBoard {...props} />;
    case "bumper":
      return <BumperBoard {...props} />;
    case "brake":
      return <BrakeBoard {...props} />;
    case "floss":
      return <FlossBoard {...props} />;
    default:
      return <SignoffBoard {...props} />;
  }
}

export const CoasterParkTray = () => <div className="cp-tray-row" aria-hidden="true" />;
