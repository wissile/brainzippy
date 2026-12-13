import { Gloop } from "../../characters/Crew";
import { Yonder } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { GlobeMakerSticker, GwObject, NoBasket, WorkshopBackground } from "./art";
import { GlobeWorkshopBoard, GlobeWorkshopTray } from "./Board";
import { globeWorkshop } from "./definition";
import { explainFor, explainKey, hintFor, modelLineFor, modelSteps, praiseFor } from "./hints";
import { gwStory } from "./story";

/** Restrained motion for ages 12–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const Host = ({ state, ...p }: MascotProps) => <Yonder state={calm(state)} {...p} />;
const Helper = ({ state, ...p }: MascotProps) => <Gloop state={calm(state)} {...p} />;

const skin: GameSkin = {
  intro: {
    line: "gw.intro",
    text: "Welcome to my Globe Workshop. The island school needs a flat world map, and I'd love your help.",
    backLine: "gw.back",
    backText: "Welcome back. The globe's spinning and the World Desk is ready.",
  },
  Background: () => <WorkshopBackground />,
  ObjectArt: GwObject,
  Basket: NoBasket,
  Sticker: GlobeMakerSticker,
  Mascot: Host,
  Board: GlobeWorkshopBoard,
  Tray: GlobeWorkshopTray,
  music: "postcard-port",
  story: gwStory,
  helper: { Character: Helper, name: "Gloop", explainLine: "gw.help.plot", hintLine: "gw.help.plot", explainFor, explainKey, hintFor },
  praise: ["gw.praise.plot"],
  // praise depends on the state: the worked model, a fix after a hint, or the method on a first try
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "gw.retry", "hint.countAlong": "gw.retry", "hint.model": "gw.model", "hint.show": "gw.model", "hint.modelTap": "gw.model" },
  hintVoiceFor: (ex, id) => (id === "hint.show" || id === "hint.model" || id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: '[data-testid="gw-flag"]',
  idle: { line: "gw.idle", target: "[data-gw-idle]" },
};

/** Yonder's Globe Workshop — coordinates, time zones, projections, migration and trade; ages 12–14 (the oldest Geography stop). */
export default function GlobeWorkshop() {
  return <GameRunner game={globeWorkshop} skin={skin} />;
}
