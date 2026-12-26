import { Bobbo } from "../../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { SnugMascot, SummitBackground, SummitSticker } from "./art";
import { outroLine } from "./logic";
import { roundStore } from "./shared";

/**
 * "Three days, six teammates, one summit" (J4.2): a team expedition from Calm Cove to the lookout summit above it.
 * Snug leads; the whole Crew is the team, each with a strength. Calm register for teens: no celebrating bounces
 * (encouraging instead). Between lines are level-neutral (camp, ridge, last stretch); the outro's second line is built
 * from the forms solved this round, so it never claims something the round didn't do.
 */
const camp = (children: React.ReactNode, full = false) => <div className="scene sc-scene-story"><SummitBackground full={full} />{children}</div>;
const Team = ({ y = 94, w = 12 }: { y?: number; w?: number }) => (
  <>
    <Actor x={18} y={y} w={w}><Hoot state="encouraging" size="100%" /></Actor>
    <Actor x={31} y={y} w={w}><Zuzu state="idle" size="100%" /></Actor>
    <Actor x={44} y={y} w={w}><Bobbo state="idle" size="100%" /></Actor>
    <Actor x={57} y={y} w={w}><Gloop state="idle" size="100%" /></Actor>
    <Actor x={70} y={y} w={w}><Puff state="idle" size="100%" /></Actor>
    <Actor x={83} y={y} w={w}><Rumble state="idle" size="100%" /></Actor>
  </>
);

export const scIntro: StoryBeat[] = [
  { line: "sc.story.intro1", camera: "wide", holdMs: 2400, scene: () => camp(null) },
  { line: "sc.story.intro2", camera: "pan-right", scene: () => camp(<Team />) },
  { line: "sc.story.intro3", camera: "rise", scene: () => camp(<Team y={96} w={10} />, true) },
  { line: "sc.story.intro4", camera: "close", scene: ({ speaking }) => camp(<Actor x={50} y={94} w={24}><SnugMascot state="greeting" talking={speaking} size="100%" /></Actor>) },
];

export const scOutro: StoryBeat[] = [
  { line: "sc.story.outro1", camera: "rise", holdMs: 2400, scene: () => camp(<Team y={60} w={9} />, true) },
  {
    // built from the forms solved this round (Three Jars review M5)
    get line() {
      return outroLine(roundStore.get().forms);
    },
    camera: "close",
    scene: ({ speaking }) => camp(<Actor x={50} y={94} w={24}><SnugMascot state="encouraging" talking={speaking} size="100%" /></Actor>, true),
  },
  { line: "sc.story.outro3", camera: "zoom-in", scene: () => camp(<Actor x={50} y={78} w={30} enter="drop"><SummitSticker /></Actor>, true) },
];

/** Lines between items (after items 2, 4 and 6): the trip's days, true at every level. */
export const scBetween: Record<number, { line: string }> = {
  2: { line: "sc.story.between2" },
  4: { line: "sc.story.between4" },
  6: { line: "sc.story.between6" },
};

export const scStory = { intro: scIntro, outro: scOutro, between: scBetween };
