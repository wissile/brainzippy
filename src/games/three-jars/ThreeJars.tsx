import { useEffect, useState, useSyncExternalStore } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { Puff, Rumble } from "../../characters/Crew";
import { Budge } from "../../characters/library";
import type { ExerciseState } from "../../engine/session";
import type { Exercise, MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BurrowBackground, JarSticker, NoBasket, TjIcon } from "./art";
import { ThreeJarsBoard, ThreeJarsTray } from "./Board";
import { threeJars } from "./definition";
import { alongSayFor, alongStepsFor, explainFor, hintFor, idleFor, innerGameKey, modelTapFor, praiseFor, whoSays } from "./logic";
import { helperStore, resetStores } from "./shared";
import { threeJarsBetween, threeJarsIntro, threeJarsOutro } from "./story";

type CharProps = { state: MascotState; talking?: boolean; size?: number | string };
const useHelper = () => useSyncExternalStore(helperStore.subscribe, helperStore.get, helperStore.get);
const NAME = { puff: "Puff", budge: "Budge", rumble: "Rumble" } as const;

/**
 * The helper who pops in is the one whose line it is (Puff for coins and counting, Budge for buying and needs, Rumble
 * for jars and goals), so the voice always matches the character on screen. While it is on screen it marks itself
 * active, and the mascot's own spot shows Bobbo listening instead of a second Budge.
 */
function HelperCharacter({ state, talking, size }: CharProps) {
  const h = useHelper();
  useEffect(() => {
    helperStore.set({ ...helperStore.get(), active: true });
    return () => helperStore.set({ ...helperStore.get(), active: false });
  }, []);
  return h.who === "puff" ? <Puff state={state} talking={talking} size={size} /> : h.who === "budge" ? <Budge state={state} talking={talking} size={size ?? "100%"} /> : <Rumble state={state} talking={talking} size={size} />;
}
function Mascot({ state, talking, size }: CharProps) {
  const h = useHelper();
  if (h.active && h.who === "budge") return <Bobbo state="thinking" size={size ?? "100%"} />;
  return <Budge state={state} talking={talking} size={size ?? "100%"} />;
}
/** Choose the line, then tell the helper who says it. */
const voiced = (line: string) => {
  helperStore.set({ ...helperStore.get(), who: whoSays(line) });
  return line;
};

/**
 * Budge's Three Jars — coin values, counting a jar, enough or not, needs and fun extras, Save / Spend / Share by a
 * plan, and weeks to a saving goal. Ages 5–8. Host Budge (the mascot); Puff, Budge or Rumble pops in to explain.
 */
const skin: GameSkin = {
  intro: { line: "tj.ready", text: "Hi, I'm Budge! Will you help Bobbo plan his three jars?", backLine: "tj.back", backText: "Welcome back! Bobbo's jars are waiting on the shelf." },
  numberKeys: false,
  Background: BurrowBackground,
  ObjectArt: TjIcon,
  Basket: NoBasket,
  Sticker: JarSticker,
  Mascot,
  Board: ThreeJarsBoard,
  Tray: ThreeJarsTray,
  music: "market-square",
  story: { intro: threeJarsIntro, outro: threeJarsOutro, between: threeJarsBetween },
  helper: {
    Character: HelperCharacter,
    get name() {
      return NAME[helperStore.get().who];
    },
    explainLine: "tj.help.value",
    explainFor: (ex: Exercise) => voiced(explainFor(ex)),
    explainKey: innerGameKey,
    hintLine: "tj.hint.show",
    hintFor: (s: ExerciseState) => voiced(hintFor(s)),
  },
  praise: ["tj.praise.match"],
  praiseFor,
  // "Let's look together." fits every form's worked model (content review M5: not "count it" for coins, bags or jars)
  hintVoice: { "retry.1": "tj.hint.show", "hint.show": "tj.hint.show", "hint.model": "tj.hint.show", "hint.modelTap": "tj.model.tap", "hint.countAlong": "tj.hint.show" },
  // the worked model's last line names the control to press: Ready, the glowing card or amount, or the glowing coin
  hintVoiceFor: (ex, id) => (id === "hint.modelTap" ? modelTapFor(ex) : undefined),
  alongSteps: alongStepsFor,
  alongSay: alongSayFor,
  tutorialTarget: "[data-tj-tutorial]",
  idle: { line: "tj.idle", target: "[data-tj-idle]", lineFor: idleFor },
};

export default function ThreeJars() {
  useState(() => resetStores());
  return <GameRunner game={threeJars} skin={skin} />;
}
