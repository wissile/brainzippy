import { useSyncExternalStore } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { Puff, Rumble } from "../../characters/Crew";
import { Brix } from "../../characters/library";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { PlannerSticker, PlaygroundBackground } from "./art";
import { NewPlayground } from "./pieces";
import { buildStore } from "./shared";

/**
 * "The worn-out playground" (docs/curriculum/engineering.md J2.2). Puff and Bobbo's wish list, Brix's rule that
 * engineers start with the problem, Rumble's measuring tape, and the new playground opening at the end (the pieces
 * built this round). Nobody is ever in danger: tests use sandbags and crates, and a failing test simply stops.
 */
const scene = (children: React.ReactNode, extra = "") => <div className={`scene pg-story ${extra}`}><PlaygroundBackground />{children}</div>;
const WishList = () => (
  <svg viewBox="0 0 120 150" aria-hidden="true" className="pg-story-list">
    <rect x="4" y="4" width="112" height="142" rx="10" fill="#FFFDF6" stroke="#2B2140" strokeWidth="6" />
    {[34, 62, 90, 118].map((y, i) => <g key={y}><rect x="18" y={y - 9} width="14" height="14" rx="3" fill="#fff" stroke="#2B2140" strokeWidth="3" /><path d={`M40 ${y} H${96 - i * 8}`} stroke="#2F5D9A" strokeWidth="6" strokeLinecap="round" /></g>)}
  </svg>
);
function BuiltPlayground() {
  const b = useSyncExternalStore(buildStore.subscribe, buildStore.get, buildStore.get);
  return <span className="pg-story-new" data-testid="outro-playground" data-done={b.done}><NewPlayground done={b.done} /></span>;
}

export const playgroundIntro: StoryBeat[] = [
  {
    line: "pg.story.intro1",
    camera: "wide",
    sfx: "whoosh",
    scene: () => scene(<>
      <Actor x={30} y={92} w={22} enter="left"><Puff state="greeting" size="100%" /></Actor>
      <Actor x={52} y={66} w={16} enter="drop"><span className="pg-story-icon"><WishList /></span></Actor>
      <Actor x={72} y={92} w={20} enter="right"><Bobbo state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "pg.story.intro2",
    camera: "close",
    scene: ({ speaking }) => scene(<Actor x={50} y={92} w={30}><Brix state="thinking" talking={speaking} size="100%" /></Actor>),
  },
  {
    line: "pg.story.intro3",
    camera: "pan-right",
    scene: ({ speaking }) => scene(<>
      <Actor x={34} y={92} w={26}><Brix state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={70} y={92} w={26} enter="right"><Rumble state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "pg.story.intro4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) => scene(<>
      <Actor x={44} y={92} w={28}><Brix state="encouraging" talking={speaking} size="100%" /></Actor>
      <Spark x={66} y={30} size={5} />
      <Spark x={84} y={36} size={4} />
    </>),
  },
];

export const playgroundOutro: StoryBeat[] = [
  {
    line: "pg.story.outro1",
    camera: "wide",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<>
      <Actor x={54} y={90} w={56}><BuiltPlayground /></Actor>
      <Actor x={14} y={92} w={18}><Brix state="celebrating" talking={speaking} size="100%" /></Actor>
    </>),
  },
  {
    line: "pg.story.outro2",
    camera: "wide",
    sfx: "complete",
    scene: ({ speaking }) => scene(<>
      <Actor x={30} y={92} w={22}><Brix state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={56} y={92} w={18}><Puff state="celebrating" size="100%" /></Actor>
      <Actor x={78} y={92} w={18}><Bobbo state="celebrating" size="100%" /></Actor>
    </>),
  },
  {
    line: "pg.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) => scene(<>
      <Actor x={24} y={92} w={24}><Brix state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={58} y={70} w={30} enter="drop"><PlannerSticker /></Actor>
      <Actor x={86} y={92} w={16}><Rumble state="celebrating" size="100%" /></Actor>
      <Spark x={40} y={22} size={6} />
    </>),
  },
];

/** Story lines between items (after 2, 4 and 6 solved), spoken by the runner after the praise. */
export const playgroundBetween: Record<number, { line: string }> = {
  2: { line: "pg.story.between2" },
  4: { line: "pg.story.between4" },
  6: { line: "pg.story.between6" },
};
