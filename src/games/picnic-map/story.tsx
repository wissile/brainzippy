import { Bobbo } from "../../characters/Bobbo";
import { Yonder } from "../../characters/library/Yonder";
import { Zephy } from "../../characters/library/Zephy";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BlanketCloth, LandmarkArt, ParkBackground, PicnicMapSticker, ThingArt } from "./art";

/**
 * "The Windy Picnic" — it's picnic day in Puddle Park (a made-up park); a gust of wind blows Bobbo's picnic things all
 * over the park. Zephy flies overhead: from up high she sees everything (a beat shows the same tree, pond and slide
 * from the ground and from the sky). Yonder and the child find each thing and make a map. Nobody is hurt; the wind is
 * just a puff.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene pm-story ${extra}`}>
    <ParkBackground />
    {children}
  </div>
);
const Blanket = () => (
  <span className="pm-story-blanket"><BlanketCloth /></span>
);

export const picnicIntro: StoryBeat[] = [
  {
    line: "pm.story.1",
    camera: "rise",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={50} y={92} w={46}><Blanket /></Actor>
        <Actor x={36} y={86} w={24}><Bobbo state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={62} y={86} w={16}><ThingArt thing="basket" /></Actor>
      </>),
  },
  {
    line: "pm.story.2",
    camera: "shake",
    sfx: "whoosh",
    scene: () =>
      scene(<>
        <Actor x={50} y={92} w={46}><Blanket /></Actor>
        <Actor x={36} y={86} w={22}><Bobbo state="retry" size="100%" /></Actor>
        {(["ball", "kite", "teddy", "cup", "apple"] as const).map((t, i) => (
          <Actor key={t} x={20 + i * 16} y={24 + (i % 2) * 16} w={11} enter={i % 2 ? "right" : "left"} float><ThingArt thing={t} /></Actor>
        ))}
      </>, "is-windy"),
  },
  {
    line: "pm.story.3",
    camera: "pan-right",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={72} y={30} w={22} float><Zephy state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={20} y={80} w={14}><span className="pm-story-pair"><LandmarkArt lm="tree" view="ground" /></span></Actor>
        <Actor x={36} y={80} w={14}><span className="pm-story-pair"><LandmarkArt lm="slide" view="ground" /></span></Actor>
        <Actor x={64} y={80} w={14} enter="drop"><span className="pm-story-pair is-sky"><LandmarkArt lm="tree" view="sky" /></span></Actor>
        <Actor x={80} y={80} w={14} enter="drop"><span className="pm-story-pair is-sky"><LandmarkArt lm="slide" view="sky" /></span></Actor>
      </>),
  },
  {
    line: "pm.story.4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={34} y={90} w={26}><Yonder state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={62} y={88} w={20}><Bobbo state="encouraging" size="100%" /></Actor>
        <Actor x={80} y={28} w={18} float><Zephy state="idle" size="100%" /></Actor>
      </>),
  },
];

export const picnicOutro: StoryBeat[] = [
  {
    line: "pm.story.end1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        <Actor x={50} y={92} w={56}><Blanket /></Actor>
        {(["basket", "apple", "sandwich", "cup", "ball", "kite", "teddy", "cake"] as const).map((t, i) => (
          <Actor key={t} x={28 + i * 6.3} y={86 - (i % 2) * 4} w={8}><ThingArt thing={t} /></Actor>
        ))}
        <Actor x={14} y={88} w={18}><Bobbo state="celebrating" size="100%" /></Actor>
      </>),
  },
  {
    line: "pm.story.end2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={30} y={40} w={22} float><Zephy state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={66} y={70} w={34}><span className="pm-story-map"><PicnicMapSticker /></span></Actor>
      </>),
  },
  {
    line: "pm.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={20} y={92} w={24}><Yonder state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={50} y={72} w={30} enter="drop"><PicnicMapSticker /></Actor>
        <Actor x={80} y={92} w={20}><Bobbo state="celebrating" size="100%" /></Actor>
        <Spark x={34} y={22} size={6} />
        <Spark x={68} y={18} size={5} />
      </>),
  },
];

export const picnicBetween: Record<number, { line: string }> = {
  2: { line: "pm.story.mid1" },
  4: { line: "pm.story.mid2" },
  6: { line: "pm.story.mid3" },
};
