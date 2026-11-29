import { useState } from "react";
import { Rumble } from "../../characters/Crew";
import { Dabble } from "../../characters/library/Dabble";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { FairBackground, FairIcon, GoldenTicketSticker, NoBasket } from "./art";
import { FairBoard, FairTray } from "./Board";
import { wonderFair } from "./definition";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { fairBetween, fairIntro, fairOutro } from "./story";

const DabbleMascot = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Dabble state={state} talking={talking} size={size} />;

/** Dabble's Wonder Fair — five stalls and a Golden Ticket at a travelling fair. Ages 5–8, second stop of the Science journey. */
const skin: GameSkin = {
  intro: { line: "wf.ready", text: "Hi, I'm Dabble! Will you help me open my Wonder Fair?", backLine: "wf.back", backText: "Welcome back! The fair is waiting for you." },
  numberKeys: false,
  Background: FairBackground,
  ObjectArt: FairIcon,
  Basket: NoBasket,
  Sticker: GoldenTicketSticker,
  Mascot: DabbleMascot,
  Board: FairBoard,
  Tray: FairTray,
  music: "fizz-lab-b",
  story: { intro: fairIntro, outro: fairOutro, between: fairBetween },
  // Rumble explains each form the first time it appears in a round (explainKey), not only on the round's first item
  helper: { Character: Rumble, name: "Rumble", explainLine: "wf.help.push", explainFor, explainKey: innerGameKey, hintLine: "wf.retry", hintFor },
  praise: ["wf.praise.test"],
  praiseFor,
  hintVoice: { "retry.1": "wf.retry", "hint.show": "wf.hint.show", "hint.modelTap": "wf.hint.yourTurn" },
  // the worked model's last line names the control to press: Fish, Ready, or the glowing picture
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-wf-tutorial]",
  idle: { line: "wf.idle", target: "[data-wf-idle]", lineFor: idleFor },
};

export default function WonderFair() {
  useState(() => resetStores());
  return <GameRunner game={wonderFair} skin={skin} />;
}
