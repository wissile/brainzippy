import type { BoardProps } from "../../game/boards";
import { BikeBoard } from "./boards/Bike";
import { ClubBoard } from "./boards/Club";
import { LeavesBoard } from "./boards/Leaves";
import { MixBoard } from "./boards/Mix";
import { OfferBoard } from "./boards/Offer";
import { PlanBoard } from "./boards/Plan";
import { gameOf } from "./logic";
import "./orchard-of-choices.css";

/**
 * Budge's Orchard of Choices board (skin.Board): five inner games (Growing Leaves, Pay-Later Bike, Orchard Mix,
 * Umbrella Club, Too-Good Offer) and the Ten-Year Plan finale. The tray row is hidden: every control lives on the board
 * as a <button> with an action label.
 */
export function OrchardBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "bike": return <BikeBoard {...props} />;
    case "mix": return <MixBoard {...props} />;
    case "club": return <ClubBoard {...props} />;
    case "offer": return <OfferBoard {...props} />;
    case "plan": return <PlanBoard {...props} />;
    default: return <LeavesBoard {...props} />;
  }
}

export const OrchardTray = () => <div className="oc-tray-row" aria-hidden="true" />;
