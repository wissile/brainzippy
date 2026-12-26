import { useEffect, useState, useSyncExternalStore } from "react";
import { Hoot } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BridgeSticker, CreekBackground, NoBasket, TbObject } from "./art";
import { TwoSidesBoard, TwoSidesTray } from "./Board";
import { twoSidesBridge } from "./definition";
import { explainFor, hintFor, idleFor, innerGameKey, praiseFor } from "./logic";
import { resetStores } from "./shared";
import { bridgeBetween, bridgeIntro, bridgeOutro } from "./story";

type CharProps = { state: MascotState; talking?: boolean; size?: number | string };
/** While Hoot is on screen explaining, Snug's spot shows Snug listening (never two talkers at once). */
const helperOn = { v: false, subs: new Set<() => void>() };
const setHelperOn = (v: boolean) => {
  helperOn.v = v;
  helperOn.subs.forEach((f) => f());
};
function Helper({ state, talking, size }: CharProps) {
  useEffect(() => {
    setHelperOn(true);
    return () => setHelperOn(false);
  }, []);
  return <Hoot state={state} talking={talking} size={size} />;
}
function Mascot({ state, talking, size }: CharProps) {
  const on = useSyncExternalStore((f) => { helperOn.subs.add(f); return () => void helperOn.subs.delete(f); }, () => helperOn.v, () => helperOn.v);
  return <Snug state={on ? "thinking" : state} talking={talking && !on} size={size ?? "100%"} />;
}

/**
 * Snug's Two-Sides Bridge — finer feeling words, two sides of the same event, listening, a real sorry and when to get
 * help. Ages 6–9. Host Snug (the mascot); Hoot pops in to explain and to ask about a miss.
 */
const skin: GameSkin = {
  intro: { line: "tb.ready", text: "Hi, I'm Snug! Will you help build a bridge across Wobble Creek?", backLine: "tb.back", backText: "Welcome back! The bridge is waiting for more planks." },
  numberKeys: false,
  Background: CreekBackground,
  ObjectArt: TbObject,
  Basket: NoBasket,
  Sticker: BridgeSticker,
  Mascot,
  Board: TwoSidesBoard,
  Tray: TwoSidesTray,
  music: "calm-cove",
  story: { intro: bridgeIntro, outro: bridgeOutro, between: bridgeBetween },
  helper: { Character: Helper, name: "Hoot", explainLine: "tb.help.words", explainFor, explainKey: innerGameKey, hintLine: "tb.hint.sides", hintFor },
  praise: ["tb.praise.which"],
  praiseFor,
  // second miss: "Let's look together." fits every form; the board then says the worked model and what to press
  hintVoice: { "retry.1": "tb.retry", "hint.show": "tb.retry", "hint.model": "tb.retry", "hint.countAlong": "tb.retry" },
  alongSteps: () => 0,
  alongSay: () => null,
  tutorialTarget: '[data-testid="choice"][data-value="proud"]',
  idle: { line: "tb.idle.pick", target: "[data-tb-idle]", lineFor: idleFor },
  // J0: a single soft, neutral note for a miss (never the engine's wrong-answer sound), as in Feelings Garden
  missSfx: { id: "count", rate: 0.89, gain: 0.4 },
};

export default function TwoSidesBridge() {
  useState(() => resetStores());
  return <GameRunner game={twoSidesBridge} skin={skin} />;
}
