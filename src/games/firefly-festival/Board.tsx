import type { BoardProps } from "../../game/boards";
import { CounterBoard } from "./boards/Counter";
import { DanceBoard, PickDanceBoard } from "./boards/Dance";
import { ListenBoard, OrderBoard, WireBoard } from "./boards/Events";
import { DecodeBoard, EncodeBoard } from "./boards/Lanterns";
import { PatrolBoard, RouteBoard, RulesBoard } from "./boards/Sorter";
import { GAME_TITLE, formOf, gameOf } from "./generator";
import "./firefly-festival.css";

/**
 * Toggle's Firefly Festival play board: a tab names the inner game; the board holds the scene (where the program
 * performs) and the code (blocks, answers, keypad) with its Run / Check button, so the screen's tray row is not used.
 */
export function FestivalBoard(props: BoardProps) {
  const form = formOf(props.st.exercise);
  const game = gameOf(props.st.exercise);
  return (
    <div className={`ff-stage game-${game}`} data-testid="ff-board" data-mode={form} data-game={game}>
      <div className="ff-tab" data-testid="game-tab"><span className="ff-tab-dot" aria-hidden="true" />{GAME_TITLE[game]}</div>
      <div className="ff-frame">
        {form === "count" || form === "build" || form === "fix" ? <DanceBoard {...props} />
          : form === "predict" || form === "show" ? <PickDanceBoard {...props} />
          : form === "listen" ? <ListenBoard {...props} />
          : form === "order" ? <OrderBoard {...props} />
          : form === "wire" ? <WireBoard {...props} />
          : form === "route" || form === "elif" ? <RouteBoard {...props} />
          : form === "rules" ? <RulesBoard {...props} />
          : form === "ptest" || form === "pfix" ? <PatrolBoard {...props} />
          : form === "decode" || form === "rle" ? <DecodeBoard {...props} />
          : form === "encode" ? <EncodeBoard {...props} />
          : <CounterBoard {...props} />}
      </div>
    </div>
  );
}
/** The tray row is collapsed in this world (every control lives on the board). */
export const FestivalTray = () => <div className="ff-tray-empty" aria-hidden="true" />;
