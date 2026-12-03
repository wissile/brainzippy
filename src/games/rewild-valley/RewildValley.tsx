import { Dabble, Ripple } from "../../characters/library";
import type { Exercise, MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { useEffect } from "react";
import { NoBasket, RewilderSticker, RvObject, ValleyBackground, valleyStore } from "./art";
import { RewildValleyBoard, RewildValleyTray } from "./Board";
import { rewildValley } from "./definition";
import { explainFor, explainKey, hintFor, modelSteps, praiseFor } from "./hints";
import { rvStory } from "./story";

/** Restrained motion for ages 11–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Host = ({ state, ...p }: MascotProps) => <Ripple state={calm(state)} {...p} />;
const Helper = ({ state, ...p }: MascotProps) => <Dabble state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "rv.intro",
    text: "Welcome to Hollow Brook. The village wants this valley wild again, and I'd love your help.",
    backLine: "rv.back",
    backText: "Welcome back, ranger. The valley is waiting for its next season.",
  },
  Background: () => <ValleyBackground />,
  ObjectArt: RvObject,
  Basket: NoBasket,
  Sticker: RewilderSticker,
  Mascot: Host,
  Board: RewildValleyBoard,
  Tray: RewildValleyTray,
  music: "wild-shore",
  story: rvStory,
  helper: { Character: Helper, name: "Dabble", explainLine: "rv.help.roles", hintLine: "rv.help.roles", explainFor, explainKey, hintFor },
  praise: ["rv.praise.roles"],
  praiseFor: (ex: Exercise) => praiseFor(ex),
  hintVoice: { "retry.1": "rv.retry", "hint.countAlong": "rv.retry", "hint.model": "rv.model", "hint.show": "rv.model", "hint.modelTap": "rv.model" },
  alongSteps: (ex: Exercise) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: ".rv-mcard",
  idle: { line: "rv.idle", target: "[data-rv-idle]" },
};

/** Ripple's Rewild Valley — Hollow Brook's five-year rewilding plan; ages 11–14 (the oldest stop of the Nature journey). */
export default function RewildValley() {
  useEffect(() => valleyStore.set(0, rewildValley.progression.roundLength), []); // a new visit starts with the grey valley
  return <GameRunner game={rewildValley} skin={skin} />;
}
