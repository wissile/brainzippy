import { useState } from "react";
import { Rumble } from "../../characters/Crew";
import { Brix } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, PlannerSticker, PlaygroundBackground } from "./art";
import { PlaygroundBoard, PlaygroundTray } from "./Board";
import { playgroundBuild } from "./definition";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { playgroundBetween, playgroundIntro, playgroundOutro } from "./story";

const BrixMascot = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Brix state={state} talking={talking} size={size ?? "100%"} />;
const RumbleHelper = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Rumble state={state} talking={talking} size={size} />;
const ObjectArt = () => <span aria-hidden="true" />;

/**
 * Brix's Playground Build — plan, compare, test and fix a new playground; seesaws, ramps, slides, pulleys and wheels.
 * Ages 5–8. Host Brix (the mascot), helper Rumble (pops in to explain and after a first miss, with his measuring tape).
 * Every helper line is Rumble's voice, so the voice always matches the character on screen.
 */
const skin: GameSkin = {
  intro: { line: "pg.ready", text: "Hi, I'm Brix! Let's plan a new playground, test it, and make it better!", backLine: "pg.back", backText: "Welcome back, engineer! The playground lot is waiting." },
  numberKeys: false,
  Background: PlaygroundBackground,
  ObjectArt,
  Basket: NoBasket,
  Sticker: PlannerSticker,
  Mascot: BrixMascot,
  Board: PlaygroundBoard,
  Tray: PlaygroundTray,
  music: "build-yard",
  story: { intro: playgroundIntro, outro: playgroundOutro, between: playgroundBetween },
  helper: { Character: RumbleHelper, name: "Rumble", explainLine: "pg.help.problem", explainFor, explainKey: innerGameKey, hintLine: "pg.retry", hintFor },
  praise: ["pg.praise.pick"],
  praiseFor,
  hintVoice: { "retry.1": "pg.retry", "hint.show": "pg.hint.show", "hint.model": "pg.hint.show", "hint.modelTap": "pg.hint.yourTurn", "hint.countAlong": "pg.retry" },
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-pg-tutorial]",
  idle: { line: "pg.idle", target: "[data-pg-idle]", lineFor: idleFor },
};

export default function PlaygroundBuild() {
  useState(() => resetStores());
  return <GameRunner game={playgroundBuild} skin={skin} />;
}
