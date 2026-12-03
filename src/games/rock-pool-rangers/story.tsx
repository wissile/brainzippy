import { useSyncExternalStore } from "react";
import { Dabble } from "../../characters/library/Dabble";
import { Ripple } from "../../characters/library/Ripple";
import { Yonder } from "../../characters/library/Yonder";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { GuideBook, GuideSpread, RangerBadge, ShoreBackground } from "./art";
import { guideStore } from "./shared";

/**
 * "Ripple's Rock Pool Rangers" — the tide is out and Ripple's field guide is empty. With Dabble's magnifier and Yonder
 * (a hermit crab who knows every pool), the child becomes a Rock Pool Ranger and fills the guide before the tide comes
 * back. The rule that rock pools are only explored with a grown-up is part of the story. The outro shows the pages drawn
 * this round and hands over the Rock Pool Ranger badge.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene rp-story ${extra}`}>
    <ShoreBackground />
    {children}
  </div>
);

/** The pages drawn this round (the outro shows them). */
function FilledGuide() {
  const g = useSyncExternalStore(guideStore.subscribe, guideStore.get, guideStore.get);
  return <GuideSpread pages={g.pages} />;
}

export const rangersIntro: StoryBeat[] = [
  {
    line: "rp.story.1",
    camera: "pan-right",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<Actor x={50} y={92} w={30}><Ripple state="greeting" talking={speaking} size="100%" /></Actor>),
  },
  {
    line: "rp.story.2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={36} y={92} w={28}><Ripple state="thinking" talking={speaking} size="100%" /></Actor>
        <Actor x={70} y={58} w={28} enter="drop"><span className="rp-story-book"><GuideSpread pages={[]} /></span></Actor>
      </>),
  },
  {
    line: "rp.story.3",
    camera: "wide",
    scene: () =>
      scene(<>
        <Actor x={28} y={92} w={24} enter="left"><Dabble state="encouraging" size="100%" /></Actor>
        <Actor x={72} y={92} w={24} enter="right"><Yonder state="greeting" size="100%" /></Actor>
      </>),
  },
  {
    line: "rp.story.4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={40} y={92} w={30}><Ripple state="encouraging" talking={speaking} size="100%" /></Actor>
        <Actor x={74} y={46} w={14} enter="drop"><span className="rp-story-icon"><GuideBook /></span></Actor>
        <Spark x={64} y={28} size={5} />
        <Spark x={86} y={32} size={4} />
      </>),
  },
];

export const rangersOutro: StoryBeat[] = [
  {
    line: "rp.story.end1",
    camera: "wide",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<Actor x={50} y={92} w={28}><Ripple state="talking" talking={speaking} size="100%" /></Actor>, "is-tide-in"),
  },
  {
    line: "rp.story.end2",
    camera: "close",
    sfx: "complete",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={24}><Ripple state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={64} y={66} w={44} enter="drop"><span className="rp-story-book"><FilledGuide /></span></Actor>
      </>, "is-tide-in"),
  },
  {
    line: "rp.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={24}><Ripple state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={58} y={70} w={30} enter="drop"><RangerBadge /></Actor>
        <Actor x={86} y={92} w={16}><Yonder state="celebrating" size="100%" /></Actor>
        <Spark x={40} y={22} size={6} />
        <Spark x={78} y={24} size={5} />
      </>, "is-tide-in"),
  },
];

export const rangersBetween: Record<number, { line: string }> = {
  2: { line: "rp.story.mid1" },
  4: { line: "rp.yonder.home" },
  6: { line: "rp.story.mid3" },
};
