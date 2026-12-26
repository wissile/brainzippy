import { useState } from "react";
import { Hoot } from "../../characters/Crew";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { NoBasket, ScObject, SnugMascot, SummitBackground, SummitSticker } from "./art";
import { SummitBoard, SummitTray } from "./Board";
import { summitCamp } from "./definition";
import { explainFor, explainKey, hintFor, idleFor, modelLineFor, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { scStory } from "./story";

/** Calm motion for ages 12–14: an encouraging nod instead of a bouncing celebration. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const Helper = ({ state, talking, size }: { state: MascotState; talking?: boolean; size?: number | string }) => <Hoot state={calm(state)} talking={talking} size={size} />;

/**
 * Snug's Summit Camp — teamwork, reading messages, everyday stress, plans and setbacks, saying no to pressure, and
 * knowing when to get a trusted adult, on a fictional three-day camping trip. Ages 12–14. Host Snug (trip leader);
 * Hoot runs the evening debrief and is the helper who explains each idea and the first-miss hints.
 */
const skin: GameSkin = {
  intro: { line: "sc.intro", text: "Hi, I'm Snug, the trip leader. Ready to help the team plan the climb?", backLine: "sc.back", backText: "Welcome back. The team is packed and ready for the next stretch." },
  Background: () => <SummitBackground />,
  ObjectArt: ScObject,
  Basket: NoBasket,
  Sticker: SummitSticker,
  Mascot: SnugMascot,
  Board: SummitBoard,
  Tray: SummitTray,
  music: "calm-cove",
  story: scStory,
  helper: {
    Character: Helper,
    name: "Hoot",
    explainLine: "sc.help.team",
    hintLine: "sc.hint.look",
    explainFor,
    explainKey,
    hintFor,
  },
  praise: ["sc.praise.team"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  // the second miss: "Let's think it through." (form-neutral), then the item's worked model
  hintVoice: { "retry.1": "sc.retry", "hint.show": "sc.retry", "hint.model": "sc.retry", "hint.countAlong": "sc.retry", "hint.modelTap": "sc.model.team" },
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: () => 0,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: "[data-sc-tutorial]",
  idle: { line: "sc.idle.pick", target: "[data-sc-idle]", lineFor: idleFor },
  // J0: a single soft, neutral note on a miss (as Feelings Garden), never the engine's retry sound
  missSfx: { id: "count", rate: 0.89, gain: 0.4 },
};

export default function SummitCamp() {
  useState(() => resetStores());
  return <GameRunner game={summitCamp} skin={skin} />;
}
