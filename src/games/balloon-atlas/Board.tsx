import type { BoardProps } from "../../game/boards";
import { AtlasBoard } from "./boards/Atlas";
import { LandformBoard } from "./boards/Landform";
import { PackBoard } from "./boards/Pack";
import { PenPalBoard } from "./boards/PenPal";
import { RiverBoard } from "./boards/River";
import { StickerBoard } from "./boards/Stickers";
import { gameOf } from "./logic";
import "./balloon-atlas.css";

/**
 * Yonder's Balloon Atlas board (skin.Board): five inner games (Backpack Packer, Landform Lookout, River Run, Landmark
 * Stickers, Pen-Pal Table) and the Atlas Page finale. The tray row is hidden: every control lives on the board as a
 * <button> with an action label (gear, cards, spots, steps, pages, options, stickers, Check).
 */
export function BalloonAtlasBoard(props: BoardProps) {
  switch (gameOf(props.st.exercise)) {
    case "pack": return <PackBoard {...props} />;
    case "landform": return <LandformBoard {...props} />;
    case "river": return <RiverBoard {...props} />;
    case "sticker": return <StickerBoard {...props} />;
    case "penpal": return <PenPalBoard {...props} />;
    default: return <AtlasBoard {...props} />;
  }
}

export const BalloonAtlasTray = () => <div className="ya-tray-row" aria-hidden="true" />;
