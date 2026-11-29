import { useState } from "react";
import { Puff } from "../../characters/Crew";
import { Toggle } from "../../characters/library/Toggle";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, RobotCoderSticker, ToyBackground, ToyIcon } from "./art";
import { ToyBoard, ToyTray } from "./Board";
import { toyboxRobots } from "./definition";
import { actOutMs, alongStepsFor, explainFor, hintFor, hintVoiceFor, idleFor, innerGameKey, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { toyBetween, toyIntro, toyOutro } from "./story";

/** Toggle's Toybox Robots — picture-card coding with wind-up robots, five inner games and a party finale. Ages 3–5, first stop of the Coding journey. */
const skin: GameSkin = {
  intro: { line: "tr.ready", text: "Hi, I'm Toggle! Let's make cards for my toy robots!", backLine: "tr.back", backText: "Welcome back to the toybox! The robots are ready." },
  numberKeys: false,
  Background: ToyBackground,
  ObjectArt: ToyIcon,
  Basket: NoBasket,
  Sticker: RobotCoderSticker,
  Mascot: Toggle,
  Board: ToyBoard,
  Tray: ToyTray,
  music: "code-garden-a",
  story: { intro: toyIntro, outro: toyOutro, between: toyBetween },
  // Puff explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Puff, name: "Puff", explainLine: "tr.help.first", explainFor, explainKey: innerGameKey, hintLine: "tr.retry", hintFor },
  praise: ["tr.praise.order.1"],
  praiseFor,
  hintVoice: { "retry.1": "tr.retry", "hint.show": "tr.hint.show", "hint.modelTap": "tr.hint.yourTurn" },
  hintVoiceFor,
  // the robot acts a wrong answer out first; Puff's hint waits until it has finished
  missDelay: actOutMs,
  alongSteps: alongStepsFor,
  alongSay: () => null,
  tutorialTarget: "[data-tr-tutorial]",
  idle: { line: "tr.idle", target: "[data-tr-idle]", lineFor: idleFor },
};

export default function ToyboxRobots() {
  useState(() => resetStores());
  return <GameRunner game={toyboxRobots} skin={skin} />;
}
