import { Hoot } from "../../characters/Crew";
import { Toggle } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { AwObject, EngineerSticker, NoBasket, WorkshopBackground } from "./art";
import { ArcadeWorkshopBoard, ArcadeWorkshopTray } from "./Board";
import { arcadeWorkshop } from "./definition";
import { explainFor, explainKey, hintFor, modelSteps, praiseFor } from "./hints";
import { awStory } from "./story";

/** Restrained motion for ages 12–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Host = ({ state, ...p }: MascotProps) => <Toggle state={calm(state)} {...p} />;
const Helper = ({ state, ...p }: MascotProps) => <Hoot state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "aw.intro",
    text: "Welcome to the workshop. Tonight we design, test and tune the island arcade's games.",
    backLine: "aw.back",
    backText: "Welcome back. The workbench is ready, and so are tonight's playtests.",
  },
  Background: () => <WorkshopBackground />,
  ObjectArt: AwObject,
  Basket: NoBasket,
  Sticker: EngineerSticker,
  Mascot: Host,
  Board: ArcadeWorkshopBoard,
  Tray: ArcadeWorkshopTray,
  music: "code-garden-b",
  story: awStory,
  helper: { Character: Helper, name: "Hoot", explainLine: "aw.help.trace", hintLine: "aw.help.trace", explainFor, explainKey, hintFor },
  praise: ["aw.praise.trace"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "aw.retry", "hint.countAlong": "aw.retry", "hint.model": "aw.model", "hint.show": "aw.model", "hint.modelTap": "aw.model" },
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: "[data-aw-tutor]",
  idle: { line: "aw.idle", target: "[data-aw-idle]" },
};

/** Toggle's Arcade Workshop — design, test and tune the island arcade's games; ages 12–14 (the last stop of the Coding journey). */
export default function ArcadeWorkshop() {
  return <GameRunner game={arcadeWorkshop} skin={skin} />;
}
