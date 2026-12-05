import { Hoot, Rumble } from "../../characters/Crew";
import { Ripple } from "../../characters/library/Ripple";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { AnimalArt, HomeArt, RainCloud, Raft, RiverBackground, RiverbankHelperSticker } from "./art";

/**
 * "The Big Rain" — a big rain mixed up the riverbank, and some animals can't find their homes or families. Ripple floats
 * downstream on her leaf-sail raft to help; Hoot explains along the way and Rumble watches, slowly and quietly. The outro
 * shows the families home and the Riverbank Helper sticker. No hurt animals: the lost ones are only puzzled.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene rh-story ${extra}`}>
    <RiverBackground />
    {children}
  </div>
);
/** Ripple riding her raft. */
const RippleRaft = ({ speaking = false }: { speaking?: boolean }) => (
  <span className="rh-story-ride">
    <Raft />
    <span className="rh-story-rider"><Ripple state={speaking ? "talking" : "greeting"} talking={speaking} size="100%" /></span>
  </span>
);

export const riverIntro: StoryBeat[] = [
  {
    line: "rh.story.1",
    camera: "rise",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<Actor x={50} y={78} w={34} float><RippleRaft speaking={speaking} /></Actor>),
  },
  {
    line: "rh.story.2",
    camera: "shake",
    scene: () =>
      scene(<>
        <Actor x={32} y={26} w={30} enter="drop"><RainCloud /></Actor>
        <Actor x={70} y={22} w={26} enter="drop"><RainCloud /></Actor>
        <Actor x={50} y={84} w={20}><HomeArt home="nest" /></Actor>
      </>, "is-rainy"),
  },
  {
    line: "rh.story.3",
    camera: "pan-right",
    scene: () =>
      scene(<>
        <Actor x={22} y={86} w={15} enter="left"><AnimalArt animal="duckling" /></Actor>
        <Actor x={44} y={88} w={15}><AnimalArt animal="bunny" /></Actor>
        <Actor x={66} y={86} w={15} enter="right"><AnimalArt animal="frog" /></Actor>
        <Actor x={84} y={60} w={13} float><AnimalArt animal="bee" /></Actor>
      </>),
  },
  {
    line: "rh.story.4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={36} y={80} w={34} float><RippleRaft speaking={speaking} /></Actor>
        <Actor x={76} y={88} w={20} enter="right"><Hoot state="greeting" size="100%" /></Actor>
        <Actor x={10} y={90} w={14}><Rumble state="idle" size="100%" /></Actor>
      </>),
  },
];

export const riverOutro: StoryBeat[] = [
  {
    line: "rh.story.end1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        {([["nest", "duck", 16], ["burrow", "rabbit", 40], ["pond", "frog", 64], ["treehole", "owl", 86]] as const).map(([h, a, x], i) => (
          <Actor key={i} x={x} y={88} w={18}>
            <span className="rh-story-home"><HomeArt home={h} /><span className="rh-story-family"><AnimalArt animal={a} /></span></span>
          </Actor>
        ))}
      </>),
  },
  {
    line: "rh.story.end2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={30} y={90} w={24}><Rumble state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={66} y={80} w={30} float><RippleRaft /></Actor>
      </>),
  },
  {
    line: "rh.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={20} y={92} w={24}><Ripple state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={50} y={72} w={30} enter="drop"><RiverbankHelperSticker /></Actor>
        <Actor x={80} y={92} w={20}><Hoot state="celebrating" size="100%" /></Actor>
        <Spark x={34} y={22} size={6} />
        <Spark x={68} y={18} size={5} />
      </>),
  },
];

export const riverBetween: Record<number, { line: string }> = {
  2: { line: "rh.story.mid1" },
  4: { line: "rh.story.mid2" },
  6: { line: "rh.story.mid3" },
};
