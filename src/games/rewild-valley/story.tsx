import { Brix, Dabble, Ripple } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { RewilderSticker, ValleyBackground } from "./art";

/**
 * "Hollow Brook's five-year plan" (fictional valley and village) — the village voted to turn an old car park and a
 * straightened stream back into a wild valley. Ripple leads the plan, Dabble brings the survey data and explains the
 * science, and Brix's crew lifts the tarmac. Older register: calm states only. The valley is grey in the intro and
 * rewilded in the outro.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const valley = (stage: number, children: React.ReactNode) => <div className="scene rv-scene-story"><ValleyBackground story={stage} />{children}</div>;

export const rvIntro: StoryBeat[] = [
  { line: "rv.story.intro1", camera: "wide", holdMs: 2600, scene: () => valley(0, null) },
  { line: "rv.story.intro2", camera: "pan-right", scene: ({ speaking }) => valley(0, <Actor x={64} y={90} w={24}><Ripple state="thinking" talking={speaking} size="100%" /></Actor>) },
  {
    line: "rv.story.intro3",
    camera: "close",
    scene: ({ speaking }) => valley(0.1, <>
      <Actor x={30} y={90} w={22}><Ripple state="encouraging" size="100%" /></Actor>
      <Actor x={70} y={90} w={22}><Brix state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
  {
    line: "rv.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => valley(0.15, <>
      <Actor x={34} y={90} w={22}><Ripple state="greeting" size="100%" /></Actor>
      <Actor x={66} y={90} w={22}><Dabble state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const rvOutro: StoryBeat[] = [
  { line: "rv.story.outro1", camera: "rise", holdMs: 2400, scene: () => valley(1, null) },
  {
    line: "rv.story.outro2",
    camera: "close",
    scene: ({ speaking }) => valley(1, <>
      <Actor x={28} y={90} w={22}><Dabble state="encouraging" size="100%" /></Actor>
      <Actor x={52} y={90} w={22}><Ripple state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={76} y={90} w={20}><Brix state="encouraging" size="100%" /></Actor>
    </>),
  },
  {
    // climate action (M5): what the rewilded valley does for the climate, in plain, hopeful words
    line: "rv.story.outroClimate",
    camera: "pan-right",
    scene: ({ speaking }) => valley(1, <Actor x={64} y={90} w={22}><Dabble state="encouraging" talking={speaking} size="100%" /></Actor>),
  },
  { line: "rv.story.outro3", camera: "zoom-in", scene: () => valley(1, <Actor x={50} y={78} w={32} enter="drop"><RewilderSticker /></Actor>) },
];

export const rvBetween = {
  2: { line: "rv.story.between2" },
  4: { line: "rv.story.between4" },
  6: { line: "rv.story.between6" },
};

export const rvStory = { intro: rvIntro, outro: rvOutro, between: rvBetween };
