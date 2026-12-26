import { Fenn } from "../../characters/library";
import { Rumble } from "../../characters/Crew";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BudgeMascot, OrchardBackground, OrchardPlannerSticker } from "./art";

/**
 * "The Ten-Year Plan" — Budge plans the village orchard for the next ten years with the learner as her planning
 * partner: a fund to grow, a delivery bike to pay for, a tree mix to choose, a storm club to join, and a stranger's
 * "guaranteed" offer to turn down. Rumble (patient saver) explains growth, borrowing, the orchard and the club; Fenn
 * explains offers. Older register: calm states only (celebrating → encouraging); between lines play every round, so
 * none claims a one-off event the outro repeats.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const orchard = (children: React.ReactNode, full = false) => <div className="scene oc-scene-story"><OrchardBackground full={full} />{children}</div>;

export const ocIntro: StoryBeat[] = [
  { line: "oc.story.intro1", camera: "wide", holdMs: 2600, scene: () => orchard(null) },
  { line: "oc.story.intro2", camera: "pan-right", scene: ({ speaking }) => orchard(<Actor x={66} y={94} w={22}><BudgeMascot state="greeting" talking={speaking} size="100%" /></Actor>) },
  {
    line: "oc.story.intro3",
    camera: "close",
    scene: () => orchard(<>
      <Actor x={32} y={94} w={20}><Rumble state="greeting" size="100%" /></Actor>
      <Actor x={68} y={94} w={20}><Fenn state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "oc.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => orchard(<>
      <Actor x={30} y={94} w={18}><Rumble state="encouraging" size="100%" /></Actor>
      <Actor x={66} y={94} w={22}><BudgeMascot state="encouraging" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const ocOutro: StoryBeat[] = [
  { line: "oc.story.outro1", camera: "rise", holdMs: 2400, scene: () => orchard(null, true) },
  {
    line: "oc.story.outro2",
    camera: "close",
    scene: ({ speaking }) => orchard(<>
      <Actor x={24} y={94} w={18}><Rumble state="encouraging" size="100%" /></Actor>
      <Actor x={50} y={94} w={22}><BudgeMascot state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={77} y={94} w={18}><Fenn state="encouraging" size="100%" /></Actor>
    </>, true),
  },
  { line: "oc.story.outro3", camera: "zoom-in", scene: () => orchard(<Actor x={50} y={78} w={32} enter="drop"><OrchardPlannerSticker /></Actor>, true) },
];

export const ocBetween = {
  2: { line: "oc.story.between2" },
  4: { line: "oc.story.between4" },
  6: { line: "oc.story.between6" },
};

export const ocStory = { intro: ocIntro, outro: ocOutro, between: ocBetween };
