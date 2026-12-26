import { useSyncExternalStore } from "react";
import { Gloop, Hoot, Zuzu } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BridgeSticker, CreekBackground, Picture } from "./art";
import { outroLine } from "./logic";
import { plankStore } from "./shared";

/**
 * "Two sides of Wobble Creek" (docs/curriculum/social-emotional.md J2.2). Zuzu lives on one bank and Gloop on the other;
 * the old footbridge is gone. The same things happen to both of them, but they feel differently about them. Each time
 * someone understands how a friend feels, Snug and Hoot lay a plank. At the end Zuzu and Gloop meet in the middle.
 * The outro's second line is chosen from the forms solved this round (no line claims something the round didn't do).
 */
const scene = (children: React.ReactNode, extra = "") => <div className={`scene tb-story ${extra}`}><CreekBackground />{children}</div>;
const Icon = ({ children }: { children: React.ReactNode }) => <span className="tb-story-icon">{children}</span>;

export const bridgeIntro: StoryBeat[] = [
  {
    line: "tb.story.intro1",
    camera: "wide",
    sfx: "whoosh",
    scene: () => scene(<>
      <Actor x={18} y={86} w={18} enter="left"><Zuzu state="greeting" size="100%" /></Actor>
      <Actor x={82} y={86} w={18} enter="right"><Gloop state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "tb.story.intro2",
    camera: "close",
    scene: () => scene(<>
      <Actor x={20} y={86} w={18}><Zuzu state="retry" size="100%" /></Actor>
      <Actor x={50} y={36} w={14} enter="drop"><Icon><Picture id="rain" /></Icon></Actor>
      <Actor x={80} y={86} w={18}><Gloop state="celebrating" size="100%" /></Actor>
    </>),
  },
  {
    line: "tb.story.intro3",
    camera: "pan-right",
    scene: ({ speaking }) => scene(<>
      <Actor x={30} y={88} w={20}><Snug state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={52} y={60} w={16} enter="drop"><Icon><Picture id="plank" /></Icon></Actor>
      <Actor x={74} y={86} w={18} enter="right"><Hoot state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "tb.story.intro4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) => scene(<>
      <Actor x={30} y={88} w={20}><Snug state="encouraging" talking={speaking} size="100%" /></Actor>
      <Actor x={66} y={86} w={18}><Hoot state="encouraging" size="100%" /></Actor>
      <Spark x={50} y={30} size={5} />
    </>),
  },
];

function Planks() {
  const s = useSyncExternalStore(plankStore.subscribe, plankStore.get, plankStore.get);
  return <span data-testid="outro-planks" data-done={s.done} className="tb-story-icon"><Picture id="plank" /></span>;
}

export const bridgeOutro: StoryBeat[] = [
  {
    line: "tb.story.outro1",
    camera: "wide",
    sfx: "whoosh",
    scene: () => scene(<>
      <Actor x={42} y={70} w={16} enter="left"><Zuzu state="celebrating" size="100%" /></Actor>
      <Actor x={58} y={70} w={16} enter="right"><Gloop state="celebrating" size="100%" /></Actor>
      <Spark x={50} y={22} size={6} />
    </>, "is-met"),
  },
  {
    // the line is chosen from the forms solved this round (J0: outro2 is built from the forms actually played)
    get line() {
      return outroLine(plankStore.get().forms);
    },
    camera: "close",
    sfx: "complete",
    scene: ({ speaking }) => scene(<>
      <Actor x={26} y={88} w={20}><Snug state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={56} y={62} w={16}><Planks /></Actor>
      <Actor x={80} y={86} w={16}><Hoot state="celebrating" size="100%" /></Actor>
    </>),
  },
  {
    line: "tb.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) => scene(<>
      <Actor x={24} y={88} w={20}><Snug state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={58} y={68} w={30} enter="drop"><BridgeSticker /></Actor>
      <Spark x={44} y={24} size={6} />
    </>),
  },
];

/** Lines between items, spoken by the runner after the praise (items 2, 4 and 6): about the bridge, true at every level. */
export const bridgeBetween: Record<number, { line: string }> = {
  2: { line: "tb.story.between2" },
  4: { line: "tb.story.between4" },
  6: { line: "tb.story.between6" },
};
