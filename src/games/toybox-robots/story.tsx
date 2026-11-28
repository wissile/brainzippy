import { Bobbo } from "../../characters/Bobbo";
import { Puff } from "../../characters/Crew";
import { Toggle } from "../../characters/library/Toggle";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { ArrowArt, CakeArt, RobotCoderSticker, Robot, StackArt, ToyBackground } from "./art";

/**
 * "Bobbo's Robot Party" — it is Bobbo's birthday, and Toggle's wind-up toy robots will get the party ready. The catch:
 * the robots do EXACTLY what the picture cards say (beat 3 shows a robot that stacked the cone on top of the ice
 * cream). The child makes the cards; the outro is the party (the robot carries the cake to Bobbo, the robots dance)
 * and the Robot Coder sticker.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene tr-story ${extra}`}>
    <ToyBackground />
    {children}
  </div>
);

export const toyIntro: StoryBeat[] = [
  {
    line: "tr.story.1",
    camera: "rise",
    sfx: "whoosh",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={28} y={92} w={30}><Toggle state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={60} y={90} w={16} enter="drop"><Robot pose="wave" /></Actor>
        <Actor x={80} y={90} w={16} enter="drop"><Robot pose="beep" /></Actor>
      </>),
  },
  {
    line: "tr.story.2",
    camera: "pan-right",
    scene: () =>
      scene(<>
        <Actor x={30} y={92} w={26}><Bobbo state="celebrating" size="100%" /></Actor>
        <Actor x={66} y={88} w={24} enter="right"><CakeArt /></Actor>
      </>),
  },
  {
    line: "tr.story.3",
    camera: "shake",
    scene: () =>
      scene(<>
        <Actor x={36} y={90} w={20}><Robot pose="think" /></Actor>
        <Actor x={62} y={90} w={14}><StackArt pieces={["scoop", "cherry", "cone"]} /></Actor>
        <Actor x={84} y={92} w={20}><Bobbo state="thinking" size="100%" /></Actor>
      </>),
  },
  {
    line: "tr.story.4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={26} y={92} w={28}><Toggle state="encouraging" talking={speaking} size="100%" /></Actor>
        <Actor x={52} y={60} w={11} enter="drop"><ArrowArt d="r" /></Actor>
        <Actor x={64} y={56} w={11} enter="drop"><ArrowArt d="u" /></Actor>
        <Actor x={84} y={92} w={18} enter="right"><Puff state="greeting" size="100%" /></Actor>
      </>),
  },
];

export const toyOutro: StoryBeat[] = [
  {
    line: "tr.story.end1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        <Actor x={36} y={90} w={22} enter="left"><Robot pose="carry" holding={<svg x="30" y="52" width="60" height="55"><CakeArt /></svg>} /></Actor>
        <Actor x={72} y={92} w={26}><Bobbo state="celebrating" size="100%" /></Actor>
      </>),
  },
  {
    line: "tr.story.end2",
    camera: "close",
    scene: () =>
      scene(<>
        <Actor x={22} y={90} w={18}><Robot pose="clap" /></Actor>
        <Actor x={42} y={90} w={18}><Robot pose="spin" /></Actor>
        <Actor x={62} y={88} w={18}><Robot pose="jump" /></Actor>
        <Actor x={82} y={90} w={18}><Robot pose="wave" /></Actor>
      </>, "is-party"),
  },
  {
    line: "tr.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={20} y={92} w={24}><Toggle state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={50} y={74} w={30} enter="drop"><RobotCoderSticker /></Actor>
        <Actor x={80} y={92} w={20}><Bobbo state="celebrating" size="100%" /></Actor>
        <Spark x={34} y={24} size={6} />
        <Spark x={68} y={20} size={5} />
      </>),
  },
];

export const toyBetween: Record<number, { line: string }> = {
  2: { line: "tr.story.mid1" },
  4: { line: "tr.story.mid2" },
  6: { line: "tr.story.mid3" },
};
