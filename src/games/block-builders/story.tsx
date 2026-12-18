import { Gloop } from "../../characters/Crew";
import { Brix } from "../../characters/library/Brix";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BlockBuilderSticker, Engine, PieceArt, TownBuilding, TrainCar, YardBackground } from "./art";

/**
 * "Train Day in Block Town" — the toy train is coming to Block Town (made up: big, soft foam blocks on a play mat in
 * Brix's yard), and nothing is built yet. Brix loves building, Gloop loves shapes; they build it, test it and make it
 * strong. Nothing falls on anyone: friends never stand near a test, and a falling tower tumbles onto the soft mat.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene bl-story ${extra}`}>
    <YardBackground />
    {children}
  </div>
);
const Train = () => (
  <span className="bl-story-train"><span className="bl-engine"><Engine /></span><span className="bl-car-wrap"><TrainCar wheel="round" roof="plastic" cargo={["M", "S"]} /></span></span>
);

export const blockIntro: StoryBeat[] = [
  {
    line: "bl.story.intro1",
    camera: "rise",
    sfx: "whoosh",
    scene: () => scene(<Actor x={60} y={84} w={44} enter="right"><Train /></Actor>),
  },
  {
    line: "bl.story.intro2",
    camera: "pan-right",
    scene: () =>
      scene(<>
        {[0, 1, 2].map((i) => <Actor key={i} x={28 + i * 20} y={86} w={12} enter="drop"><span className="bl-story-empty"><TownBuilding i={i} /></span></Actor>)}
        <Actor x={20} y={92} w={10}><PieceArt p="L" u={26} /></Actor>
        <Actor x={82} y={92} w={10}><PieceArt p="M" u={30} /></Actor>
      </>),
  },
  {
    line: "bl.story.intro3",
    camera: "zoom-in",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={34} y={90} w={26}><Brix state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={66} y={90} w={22}><Gloop state="greeting" size="100%" /></Actor>
      </>),
  },
  {
    line: "bl.story.intro4",
    camera: "close",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={30} y={90} w={26}><Brix state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={60} y={88} w={14} enter="drop"><PieceArt p="L" u={26} /></Actor>
        <Actor x={60} y={64} w={10} enter="drop"><PieceArt p="M" u={30} /></Actor>
        <Actor x={80} y={90} w={18}><Gloop state="encouraging" size="100%" /></Actor>
      </>),
  },
];

export const blockOutro: StoryBeat[] = [
  {
    line: "bl.story.outro1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        {[0, 1, 2, 3, 4, 5].map((i) => <Actor key={i} x={12 + i * 15} y={60} w={11}><TownBuilding i={i} /></Actor>)}
        <Actor x={50} y={90} w={44} enter="left"><Train /></Actor>
      </>),
  },
  {
    line: "bl.story.outro2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={36} y={90} w={26}><Brix state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={68} y={90} w={22}><Gloop state="celebrating" size="100%" /></Actor>
      </>),
  },
  {
    line: "bl.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={24}><Brix state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={52} y={72} w={30} enter="drop"><BlockBuilderSticker /></Actor>
        <Actor x={82} y={92} w={18}><Gloop state="celebrating" size="100%" /></Actor>
        <Spark x={36} y={22} size={6} />
        <Spark x={70} y={18} size={5} />
      </>),
  },
];

export const blockBetween: Record<number, { line: string }> = {
  2: { line: "bl.story.between2" },
  4: { line: "bl.story.between4" },
  6: { line: "bl.story.between6" },
};
