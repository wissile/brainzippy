import { useState } from "react";
import { Rumble } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import type { Exercise } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BeachBg, NoBasket, SandcastleSticker, SdObject } from "./art";
import { SdBoard, SdTray } from "./Board";
import { sandcastleDay } from "./definition";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, modelLineFor, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { sandcastleBetween, sandcastleIntro, sandcastleOutro } from "./story";

/**
 * Snug's Sandcastle Day — feelings on faces, taking turns, joining in, sharing, calm ideas and including a friend, on the
 * beach at Calm Cove. Ages 3–5, first stop of the Feelings journey. Host Snug (prompts, names, praise, the worked
 * model); helper Rumble (every explanation and first-miss clue). Friends: the whole Critter Crew. Music: Calm Cove.
 */
const skin: GameSkin = {
  intro: { line: "sd.ready", text: "Hi, I'm Snug! It's Sandcastle Day. Will you help my friends play together?", backLine: "sd.back", backText: "Welcome back to the beach! The friends are building again." },
  numberKeys: false,
  Background: BeachBg,
  ObjectArt: SdObject,
  Basket: NoBasket,
  Sticker: SandcastleSticker,
  Mascot: Snug,
  Board: SdBoard,
  Tray: SdTray,
  music: "calm-cove",
  story: { intro: sandcastleIntro, outro: sandcastleOutro, between: sandcastleBetween },
  helper: { Character: Rumble, name: "Rumble", explainLine: "sd.help.faces", explainFor, explainKey: innerGameKey, hintLine: "sd.retry", hintFor },
  praise: ["sd.praise.model"],
  praiseFor,
  // second miss: Snug's "Let's look together", then the worked model's own line (it names the clue and a fitting choice)
  hintVoice: { "retry.1": "sd.retry", "hint.show": "sd.retry", "hint.model": "sd.retry", "hint.countAlong": "sd.retry", "hint.modelTap": "sd.retry" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: '[data-testid="choice"][data-value="happy"]',
  idle: { line: "sd.idle", target: "[data-sd-idle]", lineFor: idleFor },
  // J0: no "wrong" sound in this journey — a single soft, neutral note
  missSfx: { id: "count", rate: 0.89, gain: 0.4 },
};

export default function SandcastleDay() {
  useState(() => resetStores());
  return <GameRunner game={sandcastleDay} skin={skin} />;
}
