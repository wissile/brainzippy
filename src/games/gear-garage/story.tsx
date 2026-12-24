import { Dabble, Toggle } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BrixMascot, GarageBackground, GearGarageSticker, HillScene, PedalBot } from "./art";

/**
 * "Hill Climb Day" — Brix's garage team gets the karts ready: gears that can climb, a roof truss checked before the kart
 * hoist hangs from it, fair tests on the test hill, and a final choice made with a decision matrix. The day is about
 * every kart reaching the top (a flag each), not beating other karts. Dabble runs the tests; Toggle's Pedal-Bot pedals.
 * Older register: calm states only (celebrating → encouraging); between lines play every round, so none claims a
 * one-off event the outro repeats.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const room = (children: React.ReactNode) => <div className="scene gg-scene-story"><GarageBackground />{children}</div>;
const hill = (children: React.ReactNode, at = 0.5, stalled = false) => (
  // a wide hill drawn whole (meet) at the bottom of a sky-colored scene, so the kart and the summit flag are never cropped
  <div className="scene gg-scene-story gg-scene-hill"><svg className="gg-bg" viewBox="0 0 760 236" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><HillScene w={760} at={at} stalled={stalled} /></svg>{children}</div>
);

export const ggIntro: StoryBeat[] = [
  { line: "gg.story.intro1", camera: "wide", holdMs: 2600, scene: () => hill(null, 0.86) },
  { line: "gg.story.intro2", camera: "pan-right", scene: ({ speaking }) => room(<Actor x={68} y={92} w={22}><BrixMascot state="greeting" talking={speaking} size="100%" /></Actor>) },
  {
    line: "gg.story.intro3",
    camera: "close",
    scene: ({ speaking }) => room(<>
      <Actor x={30} y={92} w={20}><Dabble state="greeting" talking={speaking} size="100%" /></Actor>
      <Actor x={56} y={92} w={16}><Toggle state="encouraging" size="100%" /></Actor>
      <Actor x={78} y={84} w={16}><svg viewBox="-20 -34 40 36" aria-hidden="true"><PedalBot s={1} /></svg></Actor>
    </>),
  },
  {
    line: "gg.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => room(<>
      <Actor x={30} y={92} w={20}><Dabble state="encouraging" size="100%" /></Actor>
      <Actor x={68} y={92} w={22}><BrixMascot state="encouraging" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const ggOutro: StoryBeat[] = [
  { line: "gg.story.outro1", camera: "rise", holdMs: 2400, scene: () => hill(null, 0.86) },
  {
    line: "gg.story.outro2",
    camera: "close",
    scene: ({ speaking }) => room(<>
      <Actor x={24} y={92} w={18}><Dabble state="encouraging" size="100%" /></Actor>
      <Actor x={50} y={92} w={22}><BrixMascot state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={77} y={92} w={18}><Toggle state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "gg.story.outro3", camera: "zoom-in", scene: () => room(<Actor x={50} y={78} w={32} enter="drop"><GearGarageSticker /></Actor>) },
];

export const ggBetween = {
  2: { line: "gg.story.between2" },
  4: { line: "gg.story.between4" },
  6: { line: "gg.story.between6" },
};

export const ggStory = { intro: ggIntro, outro: ggOutro, between: ggBetween };
