import { useState } from "react";
import { Rumble } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { CouncilChairSticker, NoBasket, TreehouseBg, TtObject } from "./art";
import { TreehouseBoard, TreehouseTray } from "./Board";
import { treehouseTalks } from "./definition";
import { explainFor, explainKey, hintFor, idleLineFor, modelLineFor, praiseFor } from "./hints";
import { resetRound } from "./shared";
import { ttStory } from "./story";

/** Older register (ages 9–12): calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const SnugMascot = ({ state, ...p }: MascotProps) => <Snug state={calm(state)} {...p} />;
const RumbleHelper = ({ state, ...p }: MascotProps) => <Rumble state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "tt.intro",
    text: "Hi, I'm Snug. Will you chair the Treehouse Council with me?",
    backLine: "tt.back",
    backText: "Welcome back. The council has new cases waiting.",
  },
  Background: () => <TreehouseBg />,
  ObjectArt: TtObject,
  Basket: NoBasket,
  Sticker: CouncilChairSticker,
  Mascot: SnugMascot,
  Board: TreehouseBoard,
  Tray: TreehouseTray,
  music: "calm-cove",
  story: ttStory,
  helper: { Character: RumbleHelper, name: "Rumble", explainLine: "tt.help.i", hintLine: "tt.help.i", explainFor, explainKey, hintFor },
  praise: ["tt.praise.i"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  // second miss: Snug's "Let's look together.", then the model line for the item (hint.modelTap)
  hintVoice: { "retry.1": "tt.retry", "hint.show": "tt.retry", "hint.model": "tt.retry", "hint.modelTap": "tt.model.fair" },
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: () => 0,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: "[data-tt-idle]",
  idle: { line: "tt.idle.choose", target: "[data-tt-idle]", lineFor: idleLineFor },
  // J0: a single soft, neutral note for a miss, never the engine's wrong-answer sound (as in Feelings Garden)
  missSfx: { id: "count", rate: 0.89, gain: 0.4 },
};

/** Snug's Treehouse Talks — I-statements, listening, talk-it-out steps, strategies when stuck and consequences; ages 9–12. */
export default function TreehouseTalks() {
  useState(() => resetRound());
  return <GameRunner game={treehouseTalks} skin={skin} />;
}
