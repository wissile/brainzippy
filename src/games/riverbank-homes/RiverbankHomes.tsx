import { useState } from "react";
import { Hoot } from "../../characters/Crew";
import { Ripple } from "../../characters/library/Ripple";
import type { Exercise } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, RiverBackground, RiverIcon, RiverbankHelperSticker } from "./art";
import { RiverBoard, RiverTray, usesReady } from "./Board";
import { riverbankHomes } from "./definition";
import { modeOf } from "./generator";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { riverBetween, riverIntro, riverOutro } from "./story";

/** Ripple's Riverbank Homes — help the animal families home along one riverbank, in five inner games. Ages 3–5, first stop of the Nature journey. */
const skin: GameSkin = {
  intro: { line: "rh.ready", text: "Hi, I'm Ripple! Let's help the animals get home!", backLine: "rh.back", backText: "Welcome back to the river! Ready to float along?" },
  numberKeys: false,
  Background: RiverBackground,
  ObjectArt: RiverIcon,
  Basket: NoBasket,
  Sticker: RiverbankHelperSticker,
  Mascot: Ripple,
  Board: RiverBoard,
  Tray: RiverTray,
  music: "wild-shore",
  story: { intro: riverIntro, outro: riverOutro, between: riverBetween },
  // Hoot explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Hoot, name: "Hoot", explainLine: "rh.help.home", explainFor, explainKey: innerGameKey, hintLine: "rh.retry", hintFor },
  praise: ["rh.praise.home.1"],
  praiseFor,
  hintVoice: { "retry.1": "rh.retry", "hint.show": "rh.hint.show", "hint.modelTap": "rh.hint.yourTurn", "hint.countAlong": "rh.hint.countAlong", "hint.model": "rh.hint.countAlong" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? (modeOf(ex) === "roll" ? "rh.hint.rollTap" : usesReady(ex) ? "rh.hint.readyTap" : "rh.hint.yourTurn") : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-rh-tutorial]",
  idle: { line: "rh.idle", target: "[data-rh-idle]", lineFor: idleFor },
};

export default function RiverbankHomes() {
  useState(() => resetStores());
  return <GameRunner game={riverbankHomes} skin={skin} />;
}
