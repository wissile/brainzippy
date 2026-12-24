import { Dabble } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BrixMascot, GarageBackground, GearGarageSticker, GgObject, NoBasket } from "./art";
import { GearGarageBoard, GearGarageTray } from "./Board";
import { gearGarage } from "./definition";
import { explainFor, explainKey, hintFor, modelLineFor, modelSteps, praiseFor } from "./hints";
import { ggStory } from "./story";

/** Restrained motion for ages 12–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
/** Dabble is the helper for every bench (she runs the tests), so two Brixes never share the screen (as in Budget Bridge). */
const Helper = ({ state, ...p }: MascotProps) => <Dabble state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "gg.intro",
    text: "Welcome to my Gear Garage. Hill Climb Day is coming, and the karts need an engineer.",
    backLine: "gg.back",
    backText: "Welcome back. The gear bench is ready, and Dabble has fresh test data.",
  },
  Background: () => <GarageBackground />,
  ObjectArt: GgObject,
  Basket: NoBasket,
  Sticker: GearGarageSticker,
  Mascot: BrixMascot,
  Board: GearGarageBoard,
  Tray: GearGarageTray,
  music: "build-yard",
  story: ggStory,
  helper: { Character: Helper, name: "Dabble", explainLine: "gg.help.direction", hintLine: "gg.help.direction", explainFor, explainKey, hintFor },
  praise: ["gg.praise.mesh"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "gg.retry", "hint.countAlong": "gg.retry", "hint.model": "gg.model", "hint.show": "gg.model", "hint.modelTap": "gg.model" },
  hintVoiceFor: (ex, id) => (id === "hint.show" || id === "hint.model" || id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: '[data-testid="gg-diagram"]',
  idle: { line: "gg.idle", target: "[data-gg-idle]" },
};

/** Brix's Gear Garage — gears, truss forces, fair tests and test data, and a decision matrix; ages 12–14 (the oldest Engineering stop). */
export default function GearGarage() {
  return <GameRunner game={gearGarage} skin={skin} />;
}
