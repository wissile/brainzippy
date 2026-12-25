import { useState } from "react";
import { Gloop } from "../../characters/Crew";
import type { Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BlockBuilderSticker, BlockIcon, BrixMascot, NoBasket, YardBackground } from "./art";
import { BlockBoard, BlockTray } from "./Board";
import { blockBuilders } from "./definition";
import { modeOf } from "./generator";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, praiseFor, usesReady } from "./logic";
import { resetStores } from "./shared";
import { blockBetween, blockIntro, blockOutro } from "./story";

/**
 * Brix's Block Builders — build Block Town from big, soft foam blocks before the toy train arrives, in four inner
 * games and the Train Day finale. Ages 3–5, first stop of the Engineering journey. Host Brix (on screen as the
 * mascot); helper Gloop (pops in to explain and to give the clue after a first miss). Every helper line is Gloop's.
 */
/** A wrong pick is first tested on screen (the tower tumbles onto the mat, the roof soaks...): the clue waits for it. */
const TESTED = new Set(["pick", "bottom", "steady", "stack", "rolls", "slide", "job", "every", "fix", "train"]);
const missDelay = (s: ExerciseState) => {
  if (!TESTED.has(modeOf(s.exercise))) return 0;
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  return still ? 500 : 1400;
};

const skin: GameSkin = {
  intro: { line: "bl.ready", text: "Hi, I'm Brix! Let's build Block Town for the toy train!", backLine: "bl.back", backText: "Welcome back to Block Town! Ready to build some more?" },
  numberKeys: false,
  Background: YardBackground,
  ObjectArt: BlockIcon,
  Basket: NoBasket,
  Sticker: BlockBuilderSticker,
  Mascot: BrixMascot,
  Board: BlockBoard,
  Tray: BlockTray,
  music: "build-yard",
  story: { intro: blockIntro, outro: blockOutro, between: blockBetween },
  // Gloop explains each kind of item the first time it appears in a round (explainKey), and diagnoses a first miss
  helper: { Character: Gloop, name: "Gloop", explainLine: "bl.help.tower", explainFor, explainKey: innerGameKey, hintLine: "bl.retry", hintFor },
  praise: ["bl.praise.pick.L"],
  praiseFor,
  hintVoice: { "retry.1": "bl.retry", "hint.show": "bl.hint.show", "hint.modelTap": "bl.hint.yourTurn", "hint.countAlong": "bl.hint.show", "hint.model": "bl.hint.show" },
  hintVoiceFor: (ex: Exercise, id: string) => (id === "hint.modelTap" ? (modeOf(ex) === "stack" ? "bl.hint.stackTap" : usesReady(ex) ? "bl.hint.readyTap" : "bl.hint.yourTurn") : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  missDelay,
  tutorialTarget: "[data-bl-tutorial]",
  idle: { line: "bl.idle", target: "[data-bl-idle]", lineFor: idleFor },
};

export default function BlockBuilders() {
  useState(() => resetStores());
  return <GameRunner game={blockBuilders} skin={skin} />;
}
