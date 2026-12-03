import { useState } from "react";
import { Dabble } from "../../characters/library/Dabble";
import { Ripple } from "../../characters/library/Ripple";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, RangerBadge, RpIcon, ShoreBackground } from "./art";
import { RangersBoard, RangersTray } from "./Board";
import { rockPoolRangers } from "./definition";
import { alongStepsFor, alongSayFor, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { rangersBetween, rangersIntro, rangersOutro } from "./story";

const RippleMascot = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Ripple state={state} talking={talking} size={size} />;
const DabbleHelper = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Dabble state={state} talking={talking} size={size} />;

/** Ripple's Rock Pool Rangers — five inner games on a rocky shore at low tide, and the Ranger's Promise. Ages 5–8. */
const skin: GameSkin = {
  intro: { line: "rp.ready", text: "Hi, I'm Ripple! Will you help me fill my field guide?", backLine: "rp.back", backText: "Welcome back, Ranger! The rock pools are waiting." },
  numberKeys: false,
  Background: ShoreBackground,
  ObjectArt: RpIcon,
  Basket: NoBasket,
  Sticker: RangerBadge,
  Mascot: RippleMascot,
  Board: RangersBoard,
  Tray: RangersTray,
  music: "wild-shore",
  story: { intro: rangersIntro, outro: rangersOutro, between: rangersBetween },
  // Dabble explains each form the first time it appears in a round (explainKey), not only on the round's first item
  helper: { Character: DabbleHelper, name: "Dabble", explainLine: "rp.help.shell1", explainFor, explainKey: innerGameKey, hintLine: "rp.retry", hintFor },
  praise: ["rp.praise.sort"],
  praiseFor,
  hintVoice: { "retry.1": "rp.retry", "hint.show": "rp.hint.show", "hint.model": "rp.hint.show", "hint.modelTap": "rp.hint.yourTurn", "hint.countAlong": "rp.retry" },
  // the worked model's last line names the control to press: Ready, or the glowing picture / number
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-rp-tutorial]",
  idle: { line: "rp.idle", target: "[data-rp-idle]", lineFor: idleFor },
};

export default function RockPoolRangers() {
  useState(() => resetStores());
  return <GameRunner game={rockPoolRangers} skin={skin} />;
}
