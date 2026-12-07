import { Ripple } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { useEffect } from "react";
import { AtlasSticker, NoBasket, SkyBackground, YaObject, YonderMascot, atlasStore } from "./art";
import { BalloonAtlasBoard, BalloonAtlasTray } from "./Board";
import { balloonAtlas } from "./definition";
import { explainFor, explainKey, hintFor, modelSteps, praiseFor } from "./hints";
import { yaStory } from "./story";

const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Helper = ({ state, ...p }: MascotProps) => <Ripple state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "ya.intro",
    text: "Hop in! Zephy's balloon is ready, and my atlas has an empty page for every pen pal.",
    backLine: "ya.back",
    backText: "Welcome back, navigator. The balloon is ready for the next landing.",
  },
  Background: () => <SkyBackground />,
  ObjectArt: YaObject,
  Basket: NoBasket,
  Sticker: AtlasSticker,
  Mascot: YonderMascot,
  Board: BalloonAtlasBoard,
  Tray: BalloonAtlasTray,
  music: "postcard-port",
  story: yaStory,
  helper: { Character: Helper, name: "Ripple", explainLine: "ya.help.pack", hintLine: "ya.help.pack", explainFor, explainKey, hintFor },
  praise: ["ya.praise.pack"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "ya.retry", "hint.countAlong": "ya.retry", "hint.model": "ya.model", "hint.show": "ya.model", "hint.modelTap": "ya.model" },
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: '[data-testid="choice"]',
  idle: { line: "ya.idle", target: "[data-ya-idle]" },
};

/** Yonder's Balloon Atlas — a balloon trip to Yonder's pen pals that fills an atlas page by page; ages 9–12. */
export default function BalloonAtlas() {
  useEffect(() => atlasStore.reset(), []); // a new visit starts with an empty atlas
  return <GameRunner game={balloonAtlas} skin={skin} />;
}
