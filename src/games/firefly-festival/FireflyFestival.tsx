import { Fenn, Toggle } from "../../characters/library";
import type { Exercise, MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { FestivalBackground, FestivalCoderSticker, FfIcon, NoBasket } from "./art";
import { FestivalBoard, FestivalTray } from "./Board";
import { fireflyFestival } from "./definition";
import { alongStepsFor, explainFor, explainKey, hintFor, idleFor, modelTapFor, praiseFor } from "./hints";
import { resetShow, ffStory } from "./story";
import { useState } from "react";

/** Ages 10–12: calm celebrations (a nod, not a bounce). */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Host = ({ state, ...p }: MascotProps) => <Toggle state={calm(state)} {...p} />;
const Helper = ({ state, ...p }: MascotProps) => <Fenn state={calm(state)} {...p} />;

/** Toggle's Firefly Festival — five coding inner games at a night festival. Ages 10–12, middle stop of the Coding journey. */
const skin: GameSkin = {
  intro: { line: "ff.ready", text: "Hi, I'm Toggle! Will you help me code the Firefly Festival?", backLine: "ff.back", backText: "Welcome back! The festival code is waiting for you." },
  numberKeys: false,
  Background: FestivalBackground,
  ObjectArt: FfIcon,
  Basket: NoBasket,
  Sticker: FestivalCoderSticker,
  Mascot: Host,
  Board: FestivalBoard,
  Tray: FestivalTray,
  music: "code-garden-a",
  story: ffStory,
  // Fenn explains each form the first time it appears in a round (explainKey), and diagnoses the first miss (hintFor)
  helper: { Character: Helper, name: "Fenn", explainLine: "ff.help.count", explainFor, explainKey, hintLine: "ff.retry", hintFor },
  praise: ["ff.praise.trace"],
  praiseFor,
  hintVoice: { "retry.1": "ff.retry", "hint.show": "ff.hint.show", "hint.model": "ff.hint.show", "hint.countAlong": "ff.retry", "hint.modelTap": "ff.model.pick" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: () => null,
  tutorialTarget: "[data-ff-tutorial]",
  idle: { line: "ff.idle.pick", target: "[data-ff-idle]", lineFor: idleFor },
};

export default function FireflyFestival() {
  useState(() => resetShow());
  return <GameRunner game={fireflyFestival} skin={skin} />;
}
