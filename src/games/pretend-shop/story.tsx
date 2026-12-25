import { Puff, Gloop, Hoot, Rumble, Zuzu } from "../../characters/Crew";
import { Bobbo } from "../../characters/Bobbo";
import { Budge } from "../../characters/library/Budge";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { CoinArt, ShopBackground, ShopHelperSticker, TillArt, ToyArt } from "./art";
import { DotTag } from "./parts";

/**
 * "Budge's pretend shop" — Budge opens a pretend toy shop on Market Square for the Crew. Every toy has a dot tag, and
 * everyone pays with play pennies, one for each dot. The shelves empty as friends take toys home, and at closing time
 * the pennies in the till are counted. Play money only: nothing is really bought or sold.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene ps-story ${extra}`}>
    <ShopBackground />
    {children}
  </div>
);
const Tagged = ({ toy, n }: { toy: "kite" | "teddy" | "drum" | "ball" | "train"; n: number }) => (
  <span className="ps-story-toy"><ToyArt toy={toy} /><DotTag n={n} /></span>
);

export const shopIntro: StoryBeat[] = [
  {
    line: "ps.story.intro1",
    camera: "rise",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<Actor x={50} y={92} w={30} enter="right"><Budge state="greeting" talking={speaking} size="100%" /></Actor>),
  },
  {
    line: "ps.story.intro2",
    camera: "pan-right",
    scene: () =>
      scene(<>
        <Actor x={30} y={70} w={14} enter="drop"><Tagged toy="kite" n={3} /></Actor>
        <Actor x={50} y={70} w={14} enter="drop"><Tagged toy="teddy" n={5} /></Actor>
        <Actor x={70} y={70} w={14} enter="drop"><Tagged toy="drum" n={2} /></Actor>
      </>),
  },
  {
    line: "ps.story.intro3",
    camera: "zoom-in",
    scene: () =>
      scene(<>
        <Actor x={30} y={90} w={22}><Bobbo state="greeting" size="100%" /></Actor>
        <Actor x={55} y={62} w={10} enter="drop"><span className="ps-story-coin"><CoinArt coin="penny" /></span></Actor>
        <Actor x={66} y={62} w={10} enter="drop"><span className="ps-story-coin"><CoinArt coin="penny" /></span></Actor>
        <Actor x={62} y={84} w={14}><Tagged toy="ball" n={2} /></Actor>
      </>),
  },
  {
    line: "ps.story.intro4",
    camera: "close",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={32} y={92} w={26}><Budge state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={68} y={90} w={20}><Puff state="encouraging" size="100%" /></Actor>
      </>),
  },
];

export const shopOutro: StoryBeat[] = [
  {
    line: "ps.story.outro1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        <Actor x={16} y={92} w={15}><Bobbo state="celebrating" size="100%" /></Actor>
        <Actor x={33} y={92} w={13}><Zuzu state="celebrating" size="100%" /></Actor>
        <Actor x={50} y={92} w={13}><Gloop state="celebrating" size="100%" /></Actor>
        <Actor x={67} y={92} w={13}><Hoot state="celebrating" size="100%" /></Actor>
        <Actor x={84} y={92} w={13}><Rumble state="celebrating" size="100%" /></Actor>
      </>),
  },
  {
    line: "ps.story.outro2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={30} y={92} w={26}><Budge state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={66} y={84} w={18}><span className="ps-story-till"><TillArt /></span></Actor>
        <Actor x={60} y={60} w={8} enter="drop"><span className="ps-story-coin"><CoinArt coin="penny" /></span></Actor>
        <Actor x={72} y={58} w={8} enter="drop"><span className="ps-story-coin"><CoinArt coin="penny" /></span></Actor>
      </>),
  },
  {
    line: "ps.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={24}><Budge state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={52} y={74} w={30} enter="drop"><ShopHelperSticker /></Actor>
        <Actor x={82} y={92} w={18}><Puff state="celebrating" size="100%" /></Actor>
        <Spark x={36} y={22} size={6} />
        <Spark x={70} y={18} size={5} />
      </>),
  },
];

export const shopBetween: Record<number, { line: string }> = {
  2: { line: "ps.story.between2" },
  4: { line: "ps.story.between4" },
  6: { line: "ps.story.between6" },
};
