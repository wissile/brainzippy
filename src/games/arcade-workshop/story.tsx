import { Hoot } from "../../characters/Crew";
import { Fenn, Toggle } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { EngineerSticker, WorkshopBackground } from "./art";

/**
 * "Playtest Night" — the island arcade is dark, so Toggle's workshop designs, tests and tunes new games; Hoot runs
 * the playtests and checks the prize sorter's mistakes; Fenn drops in about fair play. Older register: calm states.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const shop = (children: React.ReactNode, lit = false) => <div className="scene aw-scene-story"><WorkshopBackground lit={lit} />{children}</div>;

export const awIntro: StoryBeat[] = [
  { line: "aw.story.intro1", camera: "wide", holdMs: 2600, scene: () => shop(null) },
  { line: "aw.story.intro2", camera: "pan-right", scene: ({ speaking }) => shop(<Actor x={64} y={92} w={24}><Toggle state="thinking" talking={speaking} size="100%" /></Actor>) },
  {
    line: "aw.story.intro3",
    camera: "close",
    scene: ({ speaking }) => shop(<>
      <Actor x={30} y={92} w={22}><Toggle state="encouraging" size="100%" /></Actor>
      <Actor x={70} y={92} w={20}><Hoot state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
  { line: "aw.story.intro4", camera: "zoom-in", scene: ({ speaking }) => shop(<Actor x={50} y={90} w={30}><Toggle state="greeting" talking={speaking} size="100%" /></Actor>) },
];

export const awOutro: StoryBeat[] = [
  { line: "aw.story.outro1", camera: "rise", holdMs: 2400, scene: () => shop(null, true) },
  {
    line: "aw.story.outro2",
    camera: "close",
    scene: ({ speaking }) => shop(<>
      <Actor x={28} y={92} w={22}><Toggle state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={52} y={92} w={18}><Fenn state="encouraging" size="100%" /></Actor>
      <Actor x={76} y={92} w={18}><Hoot state="encouraging" size="100%" /></Actor>
    </>, true),
  },
  { line: "aw.story.outro3", camera: "zoom-in", scene: () => shop(<Actor x={50} y={78} w={32} enter="drop"><EngineerSticker /></Actor>, true) },
];

export const awBetween = {
  2: { line: "aw.story.between2" },
  4: { line: "aw.story.between4" },
  6: { line: "aw.story.between6" },
};

export const awStory = { intro: awIntro, outro: awOutro, between: awBetween };
