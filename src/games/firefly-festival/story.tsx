import { useEffect, useState } from "react";
import { useApp } from "../../app/AppContext";
import { Rumble } from "../../characters/Crew";
import { Fenn, Toggle } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { FF, FLY_GLOW, FestivalBackground, FestivalCoderSticker, Firefly, FruitArt } from "./art";
import type { Beat } from "./logic";

/**
 * "Tonight is the Firefly Festival" — Toggle's fireflies, Rumble's fruit sorter and the gate counter all run on code,
 * and Fenn hunts bugs (the code kind). Fireflies are beetles (ff.story.3). The outro is a light show: every dance the
 * child got running this round blinks again in the night sky.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const night = (children: React.ReactNode) => <div className="scene ff-story"><FestivalBackground />{children}</div>;

/** The round's working dances (recorded by the dance boards when a dance runs right); replayed in the outro. */
export const showReel: Beat[][] = [];
export const recordShow = (pattern: readonly Beat[]) => {
  if (pattern.length && showReel.length < 6) showReel.push([...pattern]);
};
export const resetShow = () => void (showReel.length = 0);

const DEFAULT_SHOW: Beat[][] = [["Y", "D", "Y", "D"], ["G", "G", "D"], ["Y", "G", "D"]];
/** Fireflies blinking the round's programs, one beat every 420 ms (reduced motion: all glow, no blinking). */
function LightShow() {
  const { reducedMotion } = useApp();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => setT((x) => x + 1), 420);
    return () => window.clearInterval(id);
  }, [reducedMotion]);
  const reel = showReel.length ? showReel : DEFAULT_SHOW;
  const glows = [FLY_GLOW.a, FLY_GLOW.b, FLY_GLOW.c, FF.yellow, FF.green, FLY_GLOW.c];
  return (
    <>
      {reel.map((p, i) => {
        const b = p[t % p.length];
        const lit = reducedMotion || b !== "D";
        const x = 14 + (i * 72) / Math.max(1, reel.length - 1 || 1);
        const y = 22 + ((i * 37) % 30);
        return (
          <Actor key={i} x={reel.length === 1 ? 50 : x} y={y} w={9} float>
            <Firefly glow={b === "G" ? FF.green : glows[i % glows.length]!} lit={lit} />
          </Actor>
        );
      })}
    </>
  );
}

export const ffIntro: StoryBeat[] = [
  {
    line: "ff.story.1",
    camera: "pan-right",
    scene: ({ speaking }) => night(<>
      <Actor x={30} y={90} w={24} enter="left"><Toggle state="greeting" talking={speaking} size="100%" /></Actor>
      <Actor x={66} y={36} w={9} float><Firefly glow={FF.yellow} lit /></Actor>
      <Actor x={80} y={48} w={8} float><Firefly glow={FF.green} lit /></Actor>
    </>),
  },
  {
    line: "ff.story.2",
    camera: "wide",
    scene: ({ speaking }) => night(<>
      <Actor x={22} y={90} w={22}><Toggle state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={62} y={90} w={20}><Rumble state="greeting" size="100%" /></Actor>
      <Actor x={82} y={78} w={10}><FruitArt fruit="apple" /></Actor>
      <Actor x={90} y={82} w={8}><FruitArt fruit="banana" /></Actor>
    </>),
  },
  {
    line: "ff.story.3",
    camera: "close",
    holdMs: 3200,
    scene: ({ speaking }) => night(<>
      <Actor x={50} y={52} w={26} float><Firefly glow={FF.yellow} lit /></Actor>
      <Actor x={18} y={92} w={18}><Toggle state="thinking" talking={speaking} size="100%" /></Actor>
    </>),
  },
  {
    line: "ff.story.4",
    camera: "zoom-in",
    scene: ({ speaking }) => night(<>
      <Actor x={50} y={90} w={26}><Fenn state="greeting" talking={speaking} size="100%" /></Actor>
    </>),
  },
  {
    line: "ff.story.5",
    camera: "rise",
    scene: ({ speaking }) => night(<>
      <Actor x={36} y={90} w={22}><Toggle state="encouraging" talking={speaking} size="100%" /></Actor>
      <Actor x={66} y={90} w={20}><Fenn state="encouraging" size="100%" /></Actor>
    </>),
  },
];

export const ffOutro: StoryBeat[] = [
  { line: "ff.story.end1", camera: "rise", holdMs: 3400, scene: () => night(<LightShow />) },
  {
    line: "ff.story.end2",
    camera: "close",
    scene: ({ speaking }) => night(<>
      <LightShow />
      <Actor x={28} y={92} w={20}><Toggle state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={52} y={92} w={18}><Fenn state="encouraging" size="100%" /></Actor>
      <Actor x={76} y={92} w={18}><Rumble state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "ff.story.end3", camera: "zoom-in", scene: () => night(<Actor x={50} y={74} w={32} enter="drop"><FestivalCoderSticker /></Actor>) },
];

export const ffBetween = {
  2: { line: "ff.story.mid1" },
  4: { line: "ff.story.mid2" },
  6: { line: "ff.story.mid3" },
};

export const ffStory = { intro: ffIntro, outro: ffOutro, between: ffBetween };
