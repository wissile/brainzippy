import { Gloop } from "../../characters/Crew";
import { Budge, Yonder, Zephy } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { GlobeMakerSticker, Peel, WorkshopBackground } from "./art";

/**
 * "The island school's flat map" — the school asked Yonder's workshop for a flat world map. Gloop tries to peel the
 * globe and press it flat (it splits), and Yonder turns that into the day's question: where does every flat map
 * stretch the truth? Zephy flies the pen-pal letters (between beats, outro); Budge's trade crates arrive in the
 * outro. Older register: calm states only (celebrating → encouraging); between lines play every round, so none claims
 * a one-off event the outro repeats.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const room = (children: React.ReactNode) => <div className="scene gw-scene-story"><WorkshopBackground />{children}</div>;

export const gwIntro: StoryBeat[] = [
  { line: "gw.story.intro1", camera: "wide", holdMs: 2600, scene: () => room(null) },
  { line: "gw.story.intro2", camera: "pan-right", scene: ({ speaking }) => room(<Actor x={70} y={92} w={22}><Yonder state="greeting" talking={speaking} size="100%" /></Actor>) },
  {
    line: "gw.story.intro3",
    camera: "close",
    scene: ({ speaking }) => room(<>
      <Actor x={30} y={92} w={20}><Gloop state="thinking" talking={speaking} size="100%" /></Actor>
      <Actor x={64} y={80} w={34}><svg viewBox="0 0 400 236" aria-hidden="true"><Peel t={0.85} /></svg></Actor>
    </>),
  },
  {
    line: "gw.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => room(<>
      <Actor x={30} y={92} w={20}><Gloop state="encouraging" size="100%" /></Actor>
      <Actor x={68} y={92} w={22}><Yonder state="encouraging" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const gwOutro: StoryBeat[] = [
  { line: "gw.story.outro1", camera: "rise", holdMs: 2400, scene: () => room(null) },
  {
    line: "gw.story.outro2",
    camera: "close",
    scene: ({ speaking }) => room(<>
      <Actor x={24} y={92} w={18}><Gloop state="encouraging" size="100%" /></Actor>
      <Actor x={50} y={92} w={22}><Yonder state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={77} y={92} w={18}><Budge state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "gw.story.outro3", camera: "pan-right", scene: ({ speaking }) => room(<Actor x={62} y={70} w={24} float><Zephy state="encouraging" talking={speaking} size="100%" /></Actor>) },
  { line: "gw.story.outro4", camera: "zoom-in", scene: () => room(<Actor x={50} y={78} w={32} enter="drop"><GlobeMakerSticker /></Actor>) },
];

export const gwBetween = {
  2: { line: "gw.story.between2" },
  4: { line: "gw.story.between4" },
  6: { line: "gw.story.between6" },
};

export const gwStory = { intro: gwIntro, outro: gwOutro, between: gwBetween };
