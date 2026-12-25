import { useState } from "react";
import { Puff } from "../../characters/Crew";
import type { ExerciseState } from "../../engine/session";
import type { Exercise } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BudgeMascot, NoBasket, ShopBackground, ShopHelperSticker, ShopObject } from "./art";
import { ShopBoard, ShopTray } from "./Board";
import { pretendShop } from "./definition";
import { modeOf } from "./generator";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor } from "./logic";
import { resetStores, touchStore } from "./shared";
import { shopBetween, shopIntro, shopOutro } from "./story";

/**
 * Budge's Pretend Shop — pay one play penny for each dot, tell when there are enough pennies, sort and name the four
 * US coins, watch a saving jar fill and pick what we need, in Budge's pretend toy shop on Market Square. Ages 3–5,
 * first stop of the Money journey. Host Budge (prompts, praise, the model's words); helper Puff (every explanation and
 * first-miss clue). Customers: Bobbo, Zuzu, Gloop, Hoot and Rumble. Music: the journey's Market Square theme.
 */
/** The first-miss clue for counting boards needs to know whether the child touched every penny (the board tells). */
const hint = (s: ExerciseState) => {
  const m = modeOf(s.exercise);
  const t = touchStore.get();
  return hintFor(s, (m === "purse" || m === "count") && t.exId === s.exercise.id ? t.touched : undefined);
};

const skin: GameSkin = {
  intro: { line: "ps.ready", text: "Hi, I'm Budge! Welcome to my pretend shop!", backLine: "ps.back", backText: "Welcome back to the pretend shop! Ready to help?" },
  numberKeys: false,
  Background: ShopBackground,
  ObjectArt: ShopObject,
  Basket: NoBasket,
  Sticker: ShopHelperSticker,
  Mascot: BudgeMascot,
  Board: ShopBoard,
  Tray: ShopTray,
  music: "market-square",
  story: { intro: shopIntro, outro: shopOutro, between: shopBetween },
  // Puff explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Puff, name: "Puff", explainLine: "ps.help.pay", explainFor, explainKey: innerGameKey, hintLine: "ps.retry", hintFor: hint },
  praise: ["ps.praise.pay.1"],
  praiseFor,
  hintVoice: { "retry.1": "ps.retry", "hint.show": "ps.hint.show", "hint.model": "ps.hint.show", "hint.countAlong": "ps.hint.show", "hint.modelTap": "ps.hint.yourTurn" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-ps-tutorial]",
  idle: { line: "ps.idle", target: "[data-ps-idle]", lineFor: idleFor },
};

export default function PretendShop() {
  useState(() => resetStores());
  return <GameRunner game={pretendShop} skin={skin} />;
}
