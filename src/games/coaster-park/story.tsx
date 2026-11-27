import { Brix, Dabble, Zephy } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { CoasterCar, InspectorSticker, ParkBackground } from "./art";

/**
 * "Opening Day at Thrill Ridge Park" (fictional park) — Dabble, the park's chief scientist, and Brix, the ride
 * engineer, review every ride before it opens; Zephy is the test rider. Older register: calm states only.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const park = (children: React.ReactNode, dusk = false) => <div className="scene cp-scene-story"><ParkBackground dusk={dusk} />{children}</div>;
const car = <svg viewBox="0 0 80 44" aria-hidden="true"><CoasterCar /></svg>;

export const cpIntro: StoryBeat[] = [
  { line: "cp.story.intro1", camera: "wide", holdMs: 2600, scene: () => park(<Actor x={50} y={60} w={14}>{car}</Actor>, true) },
  { line: "cp.story.intro2", camera: "pan-right", scene: ({ speaking }) => park(<Actor x={66} y={90} w={24}><Dabble state="thinking" talking={speaking} size="100%" /></Actor>) },
  {
    line: "cp.story.intro3",
    camera: "close",
    scene: ({ speaking }) => park(<>
      <Actor x={30} y={90} w={22}><Dabble state="encouraging" size="100%" /></Actor>
      <Actor x={70} y={90} w={22}><Brix state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
  { line: "cp.story.intro4", camera: "zoom-in", scene: ({ speaking }) => park(<Actor x={50} y={88} w={30}><Dabble state="greeting" talking={speaking} size="100%" /></Actor>) },
];

export const cpOutro: StoryBeat[] = [
  { line: "cp.story.outro1", camera: "rise", holdMs: 2400, scene: () => park(<Actor x={40} y={62} w={16} enter="left">{car}</Actor>, true) },
  {
    line: "cp.story.outro2",
    camera: "close",
    scene: ({ speaking }) => park(<>
      <Actor x={28} y={90} w={22}><Dabble state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={52} y={90} w={20}><Zephy state="encouraging" size="100%" /></Actor>
      <Actor x={76} y={90} w={20}><Brix state="encouraging" size="100%" /></Actor>
    </>, true),
  },
  { line: "cp.story.outro3", camera: "zoom-in", scene: () => park(<Actor x={50} y={78} w={32} enter="drop"><InspectorSticker /></Actor>, true) },
];

export const cpBetween = {
  2: { line: "cp.story.between2" },
  4: { line: "cp.story.between4" },
  6: { line: "cp.story.between6" },
};

export const cpStory = { intro: cpIntro, outro: cpOutro, between: cpBetween };
