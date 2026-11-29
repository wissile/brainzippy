import { useState } from "react";
import { Gloop } from "../../characters/Crew";
import { Dabble } from "../../characters/library/Dabble";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { LabBackground, LabIcon, NoBasket, SplashScientistSticker } from "./art";
import { LabBoard, LabTray } from "./Board";
import { splashLab } from "./definition";
import { alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { labBetween, labIntro, labOutro } from "./story";

/** Dabble's Splash Lab — guess, test and see, in four inner games around one test tank. Ages 3–5, first stop of the Science journey. */
const skin: GameSkin = {
  intro: { line: "sl.ready", text: "Hi, I'm Dabble! Let's test things with water!", backLine: "sl.back", backText: "Welcome back to the Splash Lab! Ready to test?" },
  numberKeys: false,
  Background: LabBackground,
  ObjectArt: LabIcon,
  Basket: NoBasket,
  Sticker: SplashScientistSticker,
  Mascot: Dabble,
  Board: LabBoard,
  Tray: LabTray,
  music: "fizz-lab-a",
  story: { intro: labIntro, outro: labOutro, between: labBetween },
  // Gloop explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Gloop, name: "Gloop", explainLine: "sl.help.guess", explainFor, explainKey: innerGameKey, hintLine: "sl.retry", hintFor },
  praise: ["sl.praise.guess.1"],
  praiseFor,
  hintVoice: { "retry.1": "sl.retry", "hint.show": "sl.hint.show", "hint.modelTap": "sl.hint.yourTurn" },
  alongSteps: alongStepsFor,
  alongSay: () => null,
  tutorialTarget: "[data-sl-tutorial]",
  idle: { line: "sl.idle", target: "[data-sl-idle]", lineFor: idleFor },
};

export default function SplashLab() {
  useState(() => resetStores());
  return <GameRunner game={splashLab} skin={skin} />;
}
