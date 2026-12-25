import { Rumble } from "../../characters/Crew";
import { Fenn } from "../../characters/library";
import type { Exercise, MascotState } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BudgeMascot, NoBasket, OcObject, OrchardBackground, OrchardPlannerSticker } from "./art";
import { OrchardBoard, OrchardTray } from "./Board";
import { orchardOfChoices } from "./definition";
import { explainFor, explainKey, hintFor, modelLineFor, modelSteps, praiseFor } from "./hints";
import { ocStory } from "./story";
import voice from "./voice.json";

/** Restrained motion for ages 12–14: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
const lines = voice.lines as Record<string, { text: string; speaker?: string }>;
/**
 * Two helpers, picked by who speaks the line (voice.json): Rumble explains growth, borrowing, the orchard and the club;
 * Fenn explains offers. Budge is the mascot on screen, so she never also pops in as a helper (as in Gear Garage).
 */
let helperWho: "rumble" | "fenn" = "rumble";
const pickHelper = (line: string) => {
  helperWho = lines[line]?.speaker === "fenn" ? "fenn" : "rumble";
  return line;
};
const Helper = ({ state, ...p }: MascotProps) => (helperWho === "fenn" ? <Fenn state={calm(state)} {...p} /> : <Rumble state={calm(state)} {...p} />);

const skin: GameSkin = {
  intro: {
    line: "oc.intro",
    text: "Welcome to the orchard. We're making a ten-year plan, and I'd like a planning partner.",
    backLine: "oc.back",
    backText: "Welcome back. The orchard chart is waiting for its next season.",
  },
  Background: () => <OrchardBackground />,
  ObjectArt: OcObject,
  Basket: NoBasket,
  Sticker: OrchardPlannerSticker,
  Mascot: BudgeMascot,
  Board: OrchardBoard,
  Tray: OrchardTray,
  music: "market-square",
  story: ocStory,
  helper: {
    Character: Helper,
    get name() { return helperWho === "fenn" ? "Fenn" : "Rumble"; },
    explainLine: "oc.help.compound",
    hintLine: "oc.help.compound",
    explainFor: (ex: Exercise) => pickHelper(explainFor(ex)),
    explainKey,
    hintFor: (s: ExerciseState) => pickHelper(hintFor(s)),
  },
  praise: ["oc.praise.compound"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "oc.retry", "hint.countAlong": "oc.retry", "hint.model": "oc.retry", "hint.show": "oc.retry", "hint.modelTap": "oc.model" },
  hintVoiceFor: (ex, id) => (id === "hint.show" || id === "hint.model" || id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: '[data-testid="oc-display"]',
  idle: { line: "oc.idle", target: "[data-oc-idle]" },
};

/** Budge's Orchard of Choices — compound growth, borrowing, credit records, risk and spreading out, insurance and too-good offers; ages 12–14. */
export default function OrchardOfChoices() {
  return <GameRunner game={orchardOfChoices} skin={skin} />;
}
