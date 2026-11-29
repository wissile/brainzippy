import { Brix, Dabble } from "../../characters/library";
import type { Exercise, MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { CpObject, InspectorSticker, NoBasket, ParkBackground } from "./art";
import { CoasterParkBoard, CoasterParkTray } from "./Board";
import { coasterPark } from "./definition";
import { submitted } from "./boards/submitted";
import { explainFor, explainKey, hintFor, modelSteps, praiseFor, usedAlso } from "./hints";
import { cpStory } from "./story";

/** Restrained motion for ages 12–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Host = ({ state, ...p }: MascotProps) => <Dabble state={calm(state)} {...p} />;
const Helper = ({ state, ...p }: MascotProps) => <Brix state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "cp.intro",
    text: "Welcome to Thrill Ridge Park. Every ride needs our physics check before opening day.",
    backLine: "cp.back",
    backText: "Welcome back, inspector. The rides are waiting for your sign-off.",
  },
  Background: () => <ParkBackground />,
  ObjectArt: CpObject,
  Basket: NoBasket,
  Sticker: InspectorSticker,
  Mascot: Host,
  Board: CoasterParkBoard,
  Tray: CoasterParkTray,
  music: "fizz-lab-b",
  story: cpStory,
  helper: { Character: Helper, name: "Brix", explainLine: "cp.help.peGpe", hintLine: "cp.help.peGpe", explainFor, explainKey, hintFor },
  praise: ["cp.praise.calc"],
  // an answer worked with g = 9.8 is right too; Dabble says so and that the cards round g to 10
  praiseFor: (ex: Exercise) => (usedAlso(ex, submitted.get(ex.id)) ? ["cp.praise.g98"] : praiseFor(ex)),
  hintVoice: { "retry.1": "cp.retry", "hint.countAlong": "cp.retry", "hint.model": "cp.model", "hint.show": "cp.model", "hint.modelTap": "cp.model" },
  alongSteps: (ex: Exercise) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: ".cp-card",
  idle: { line: "cp.idle", target: "[data-cp-idle]" },
};

/** Dabble's Coaster Park — Thrill Ridge Park's physics review; ages 12–14 (the last stop of the Science journey). */
export default function CoasterPark() {
  return <GameRunner game={coasterPark} skin={skin} />;
}
