import { Hoot } from "../../characters/Crew";
import { Ripple, Yonder, Zephy } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { AtlasSpread, AtlasSticker, BalloonShape, PostcardFan, SkyBackground } from "./art";

/**
 * "Yonder's pen pals live in every kind of place": Hoot brought their letters, Zephy pilots the balloon, Ripple explains
 * the land, rivers and weather, and every landing fills a page of Yonder's atlas. Calm states for ages 9–12.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const sky = (children: React.ReactNode) => <div className="scene ya-scene-story"><SkyBackground balloon={false} />{children}</div>;
const Balloon = ({ x, y, w }: { x: number; y: number; w: number }) => (
  <Actor x={x} y={y} w={w} float><svg viewBox="-110 -130 220 270" className="ya-story-balloon" aria-hidden="true"><BalloonShape /></svg></Actor>
);

export const yaIntro: StoryBeat[] = [
  { line: "ya.story.intro1", camera: "wide", holdMs: 2600, scene: () => sky(<><Balloon x={22} y={58} w={18} /><Actor x={60} y={84} w={66}><PostcardFan /></Actor></>) },
  {
    line: "ya.story.intro2",
    camera: "pan-right",
    scene: ({ speaking }) => sky(<>
      <Actor x={36} y={90} w={24}><Yonder state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={70} y={86} w={18}><Hoot state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "ya.story.intro3",
    camera: "close",
    scene: ({ speaking }) => sky(<>
      <Balloon x={30} y={66} w={24} />
      <Actor x={66} y={90} w={24}><Zephy state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
  {
    line: "ya.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => sky(<>
      <Actor x={34} y={90} w={22}><Yonder state="encouraging" size="100%" /></Actor>
      <Actor x={66} y={90} w={22}><Ripple state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const yaOutro: StoryBeat[] = [
  { line: "ya.story.outro1", camera: "rise", holdMs: 2400, scene: () => sky(<><Balloon x={50} y={44} w={18} /><Actor x={50} y={84} w={84}><AtlasSpread /></Actor></>) },
  {
    line: "ya.story.outro2",
    camera: "close",
    scene: ({ speaking }) => sky(<>
      <Actor x={26} y={90} w={20}><Zephy state="encouraging" size="100%" /></Actor>
      <Actor x={52} y={90} w={22}><Yonder state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={77} y={90} w={18}><Hoot state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "ya.story.outro3", camera: "pan-right", scene: ({ speaking }) => sky(<Actor x={60} y={90} w={22}><Ripple state="encouraging" talking={speaking} size="100%" /></Actor>) },
  { line: "ya.story.outro4", camera: "zoom-in", scene: () => sky(<Actor x={50} y={78} w={32} enter="drop"><AtlasSticker /></Actor>) },
];

export const yaBetween = {
  2: { line: "ya.story.between2" },
  4: { line: "ya.story.between4" },
  6: { line: "ya.story.between6" },
};

export const yaStory = { intro: yaIntro, outro: yaOutro, between: yaBetween };
