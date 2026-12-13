import { useState } from "react";
import { Yonder } from "../../characters/library/Yonder";
import { Zephy } from "../../characters/library/Zephy";
import type { Exercise } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, ParkBackground, PicnicIcon, PicnicMapSticker } from "./art";
import { PicnicBoard, PicnicTray } from "./Board";
import { picnicMap } from "./definition";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, praiseFor, usesReady } from "./logic";
import { resetStores } from "./shared";
import { picnicBetween, picnicIntro, picnicOutro } from "./story";

/**
 * Yonder's Picnic Map — find Bobbo's picnic things in Puddle Park (a made-up park) and make a map of it, in five inner
 * games and a map-making finale. Ages 3–5, first stop of the Geography journey. Host Yonder; helper Zephy, who flies
 * overhead and sees the park from up high.
 */
const skin: GameSkin = {
  intro: { line: "pm.ready", text: "Hi, I'm Yonder! Let's help Bobbo find his picnic things!", backLine: "pm.back", backText: "Welcome back to Puddle Park! Ready to find more picnic things?" },
  numberKeys: false,
  Background: ParkBackground,
  ObjectArt: PicnicIcon,
  Basket: NoBasket,
  Sticker: PicnicMapSticker,
  Mascot: Yonder,
  Board: PicnicBoard,
  Tray: PicnicTray,
  music: "postcard-port",
  story: { intro: picnicIntro, outro: picnicOutro, between: picnicBetween },
  // Zephy explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Zephy, name: "Zephy", explainLine: "pm.help.put", explainFor, explainKey: innerGameKey, hintLine: "pm.retry", hintFor },
  praise: ["pm.praise.put.1"],
  praiseFor,
  hintVoice: { "retry.1": "pm.retry", "hint.show": "pm.hint.show", "hint.modelTap": "pm.hint.yourTurn", "hint.countAlong": "pm.hint.show", "hint.model": "pm.hint.show" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? (usesReady(ex) ? "pm.hint.readyTap" : "pm.hint.yourTurn") : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-pm-tutorial]",
  idle: { line: "pm.idle", target: "[data-pm-idle]", lineFor: idleFor },
};

export default function PicnicMap() {
  useState(() => resetStores());
  return <GameRunner game={picnicMap} skin={skin} />;
}
