import type { BoardProps } from "../../game/boards";
import { BestBuyBoard } from "./boards/BestBuy";
import { EnvelopesBoard } from "./boards/Envelopes";
import { PaydayBoard } from "./boards/Payday";
import { ReviewBoard } from "./boards/Review";
import { SeedBoard } from "./boards/Seed";
import { ChoiceBoard, StormBoard } from "./boards/Storm";
import { gameOf } from "./logic";
import "./month-planner.css";

/**
 * Budge's Month Planner board (skin.Board): six inner games (Payday, Envelope Planner, Best Buy, Storm Surprise,
 * Opportunity Cost, Seed Bank) and the Month-End Review finale. The tray row is hidden: every control lives on the
 * board as a <button> with an action label.
 */
export function MonthPlannerBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "envelopes": return <EnvelopesBoard {...props} />;
    case "bestbuy": return <BestBuyBoard {...props} />;
    case "storm": return <StormBoard {...props} />;
    case "choice": return <ChoiceBoard {...props} />;
    case "seed": return <SeedBoard {...props} />;
    case "review": return <ReviewBoard {...props} />;
    default: return <PaydayBoard {...props} />;
  }
}

export const MonthPlannerTray = () => <div className="mp-tray-row" aria-hidden="true" />;
