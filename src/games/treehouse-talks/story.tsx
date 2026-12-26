import { Bobbo } from "../../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { CouncilChairSticker, TreehouseBg, TreehouseOutside } from "./art";
import { outroLine } from "./hints";
import { roundStore } from "./shared";

/**
 * "The Treehouse Council" (§J3.2). Bobbo wants the treehouse for a puppet show and Zuzu wants it for her word club; Snug
 * starts a council with the player as its chair, and other friends bring their own cases. Older register: calm states
 * (celebrating → encouraging). The between lines are true at every level (they name cases, not forms), and outro2 is
 * chosen from the forms solved this round (the Month Planner and Three Jars reviews).
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const outside = (children: React.ReactNode, full = false) => <div className="scene tt-scene-story"><TreehouseOutside full={full} />{children}</div>;
const inside = (children: React.ReactNode) => <div className="scene tt-scene-story"><TreehouseBg />{children}</div>;

export const ttIntro: StoryBeat[] = [
  {
    line: "tt.story.intro1",
    camera: "wide",
    holdMs: 2600,
    scene: () => outside(<>
      <Actor x={26} y={94} w={20} enter="left"><Bobbo state="talking" size="100%" /></Actor>
      <Actor x={76} y={94} w={18} enter="right"><Zuzu state="talking" size="100%" /></Actor>
    </>),
  },
  {
    line: "tt.story.intro2",
    camera: "shake",
    scene: () => outside(<>
      <Actor x={26} y={94} w={20}><Bobbo state="retry" size="100%" /></Actor>
      <Actor x={76} y={94} w={18}><Zuzu state="retry" size="100%" /></Actor>
    </>),
  },
  {
    line: "tt.story.intro3",
    camera: "close",
    scene: ({ speaking }) => inside(<>
      <Actor x={50} y={94} w={26}><Snug state="greeting" talking={speaking} size="100%" /></Actor>
      <Actor x={20} y={94} w={16}><Rumble state="greeting" size="100%" /></Actor>
      <Actor x={80} y={94} w={15}><Hoot state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "tt.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => inside(<>
      <Actor x={14} y={94} w={14}><Gloop state="encouraging" size="100%" /></Actor>
      <Actor x={36} y={94} w={15}><Bobbo state="encouraging" size="100%" /></Actor>
      <Actor x={58} y={94} w={22}><Snug state="encouraging" talking={speaking} size="100%" /></Actor>
      <Actor x={86} y={94} w={14}><Puff state="encouraging" size="100%" /></Actor>
    </>),
  },
];

export const ttOutro: StoryBeat[] = [
  { line: "tt.story.outro1", camera: "rise", holdMs: 2400, scene: () => outside(<>
    <Actor x={24} y={94} w={18}><Bobbo state={calm("celebrating")} size="100%" /></Actor>
    <Actor x={78} y={94} w={16}><Zuzu state={calm("celebrating")} size="100%" /></Actor>
  </>, true) },
  {
    // names the newest kind of case solved this round (never one the round didn't have)
    get line() {
      return outroLine(roundStore.get().modes);
    },
    camera: "close",
    scene: ({ speaking }) => inside(<>
      <Actor x={22} y={94} w={16}><Rumble state="encouraging" size="100%" /></Actor>
      <Actor x={52} y={94} w={24}><Snug state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={80} y={94} w={15}><Gloop state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "tt.story.outro3", camera: "zoom-in", scene: () => inside(<Actor x={50} y={78} w={32} enter="drop"><CouncilChairSticker /></Actor>) },
];

/** Lines between cases (after the praise of items 2, 4 and 6): true at every level. */
export const ttBetween: Record<number, { line: string }> = {
  2: { line: "tt.story.between2" },
  4: { line: "tt.story.between4" },
  6: { line: "tt.story.between6" },
};

export const ttStory = { intro: ttIntro, outro: ttOutro, between: ttBetween };
