import { Bobbo } from "../../characters/Bobbo";
import { Gloop } from "../../characters/Crew";
import { Dabble } from "../../characters/library/Dabble";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { LabBackground, ParadeBoat, RainCloud, SplashScientistSticker, Tank, ThingArt, ToyBoat } from "./art";

/**
 * "The Puddle Parade" — it is test day at Dabble's Splash Lab, and Bobbo's toy boats are in the Puddle Parade. Will
 * they float? Will Bobbo stay dry in the rain? The child guesses and tests with Dabble and Gloop; the outro is the
 * parade itself (every boat floats, Bobbo stays dry under his roof) and the Splash Scientist sticker.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene sl-story ${extra}`}>
    <LabBackground />
    {children}
  </div>
);

/** The test tank on the bench, with a few things floating and resting on the bottom. */
const BenchTank = () => (
  <span className="sl-story-tank">
    <Tank />
    <span className="sl-story-in is-float" style={{ left: "26%" }}><ThingArt thing="block" /></span>
    <span className="sl-story-in is-float" style={{ left: "52%" }}><ThingArt thing="leaf" /></span>
    <span className="sl-story-in is-sink" style={{ left: "74%" }}><ThingArt thing="pebble" /></span>
  </span>
);
/** The parade stream; `pond` keeps it to the right so the characters stand on the dry floor. */
const Stream = ({ pond = false }: { pond?: boolean }) => <span className={`sl-story-stream ${pond ? "is-pond" : ""}`} aria-hidden="true" />;

export const labIntro: StoryBeat[] = [
  {
    line: "sl.story.1",
    camera: "rise",
    sfx: "whoosh",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={30} y={92} w={30}><Dabble state="greeting" talking={speaking} size="100%" /></Actor>
        <Actor x={68} y={86} w={40}><BenchTank /></Actor>
      </>),
  },
  {
    line: "sl.story.2",
    camera: "pan-right",
    scene: () =>
      scene(<>
        <Stream pond />
        <Actor x={22} y={90} w={26}><Bobbo state="greeting" size="100%" /></Actor>
        {[[56, 86, "red"], [72, 84, "blue"], [88, 86, "yellow"]].map(([x, y, c], i) => (
          <Actor key={i} x={x as number} y={y as number} w={13} enter="right" float><ToyBoat colour={c as "red" | "blue" | "yellow"} /></Actor>
        ))}
      </>),
  },
  {
    line: "sl.story.3",
    camera: "shake",
    scene: () =>
      scene(<>
        <Stream pond />
        <Actor x={30} y={30} w={30} enter="drop"><RainCloud /></Actor>
        <Actor x={26} y={92} w={26}><Bobbo state="thinking" size="100%" /></Actor>
        <Actor x={72} y={88} w={14}><ParadeBoat hull="wood" roof="none" /></Actor>
      </>),
  },
  {
    line: "sl.story.4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={28} y={92} w={28}><Dabble state="encouraging" talking={speaking} size="100%" /></Actor>
        <Actor x={58} y={86} w={34}><BenchTank /></Actor>
        <Actor x={84} y={92} w={18} enter="right"><Gloop state="greeting" size="100%" /></Actor>
      </>),
  },
];

export const labOutro: StoryBeat[] = [
  {
    line: "sl.story.end1b",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        <Stream />
        {[[20, "wood", "plastic"], [46, "wood", "plastic"], [72, "wood", "none"]].map(([x, h, r], i) => (
          <Actor key={i} x={x as number} y={86} w={18} enter="left" float><ParadeBoat hull={h as "wood"} roof={r as "plastic" | "none"} /></Actor>
        ))}
        <Actor x={88} y={92} w={18}><Gloop state="celebrating" size="100%" /></Actor>
      </>),
  },
  {
    line: "sl.story.end2",
    camera: "close",
    scene: () =>
      scene(<>
        <Stream />
        <Actor x={50} y={26} w={30}><RainCloud /></Actor>
        <Actor x={50} y={88} w={30}><span className="sl-story-ride"><ParadeBoat hull="wood" roof="plastic" /><span className="sl-story-rider"><Bobbo state="celebrating" size="100%" /></span></span></Actor>
      </>, "is-rainy"),
  },
  {
    line: "sl.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={20} y={92} w={24}><Dabble state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={50} y={74} w={30} enter="drop"><SplashScientistSticker /></Actor>
        <Actor x={80} y={92} w={20}><Bobbo state="celebrating" size="100%" /></Actor>
        <Spark x={34} y={24} size={6} />
        <Spark x={68} y={20} size={5} />
      </>),
  },
];

export const labBetween: Record<number, { line: string }> = {
  2: { line: "sl.story.mid1" },
  4: { line: "sl.story.mid2" },
  6: { line: "sl.story.mid3" },
};
