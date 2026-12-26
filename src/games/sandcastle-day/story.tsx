import { useSyncExternalStore } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { Gloop, Hoot, Puff, Rumble, Zuzu } from "../../characters/Crew";
import { Snug } from "../../characters/library";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BeachBg, CastleArt, SandcastleSticker, SwingArt } from "./art";
import type { Form } from "./generator";
import { outroLine } from "./logic";
import { playedStore } from "./shared";

/**
 * "Sandcastle Day at Calm Cove" (docs/curriculum/social-emotional.md J1.2). Snug's friends build one big sandcastle
 * together, but there is one rope swing, one big bucket and lots of friends. Each solved item adds a tower; at the end
 * everyone is in the castle photo. The outro's second line names the newest kind of item the child actually solved.
 */
const scene = (children: React.ReactNode, extra = "") => <div className={`scene sd-story ${extra}`}><BeachBg />{children}</div>;
const Castle = ({ towers }: { towers: number }) => <span className="sd-story-castle"><CastleArt towers={towers} total={8} /></span>;
function BuiltCastle() {
  const s = useSyncExternalStore(playedStore.subscribe, playedStore.get, playedStore.get);
  return <span data-testid="outro-castle" data-done={s.forms.length}><Castle towers={Math.max(1, s.forms.length)} /></span>;
}

export const sandcastleIntro: StoryBeat[] = [
  {
    line: "sd.story.intro1",
    camera: "wide",
    sfx: "whoosh",
    scene: ({ speaking }) => scene(<>
      <Actor x={50} y={92} w={30} enter="right"><Snug state="greeting" talking={speaking} size="100%" /></Actor>
      <Spark x={80} y={22} size={5} />
    </>),
  },
  {
    line: "sd.story.intro2",
    camera: "pan-right",
    scene: () => scene(<>
      <Actor x={50} y={78} w={46} enter="drop"><Castle towers={1} /></Actor>
      <Actor x={18} y={92} w={16}><Gloop state="celebrating" size="100%" /></Actor>
      <Actor x={82} y={92} w={16}><Zuzu state="celebrating" size="100%" /></Actor>
    </>),
  },
  {
    line: "sd.story.intro3",
    camera: "zoom-in",
    scene: () => scene(<>
      <Actor x={30} y={86} w={28} enter="left"><span className="sd-story-swing"><SwingArt /></span></Actor>
      <Actor x={60} y={92} w={14}><Bobbo state="thinking" size="100%" /></Actor>
      <Actor x={74} y={92} w={13}><Hoot state="idle" size="100%" /></Actor>
      <Actor x={88} y={92} w={13}><Puff state="greeting" size="100%" /></Actor>
    </>),
  },
  {
    line: "sd.story.intro4",
    camera: "close",
    sfx: "star",
    scene: ({ speaking }) => scene(<>
      <Actor x={32} y={92} w={26}><Snug state="encouraging" talking={speaking} size="100%" /></Actor>
      <Actor x={68} y={92} w={20} enter="right"><Rumble state="greeting" size="100%" /></Actor>
    </>),
  },
];

export const sandcastleOutro: StoryBeat[] = [
  {
    line: "sd.story.outro1",
    camera: "wide",
    sfx: "complete",
    scene: () => scene(<>
      <Actor x={50} y={70} w={52}><BuiltCastle /></Actor>
      <Actor x={12} y={94} w={12}><Bobbo state="celebrating" size="100%" /></Actor>
      <Actor x={26} y={94} w={11}><Zuzu state="celebrating" size="100%" /></Actor>
      <Actor x={40} y={94} w={11}><Gloop state="celebrating" size="100%" /></Actor>
      <Actor x={60} y={94} w={11}><Hoot state="celebrating" size="100%" /></Actor>
      <Actor x={74} y={94} w={11}><Rumble state="celebrating" size="100%" /></Actor>
      <Actor x={88} y={94} w={11}><Puff state="celebrating" size="100%" /></Actor>
    </>),
  },
  {
    // the newest kind of item the child solved this round (Month Planner / Three Jars review M3, M5)
    get line() {
      return outroLine(playedStore.get().forms as Form[]);
    },
    camera: "close",
    scene: ({ speaking }) => scene(<>
      <Actor x={30} y={92} w={26}><Snug state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={68} y={76} w={34}><BuiltCastle /></Actor>
    </>),
  },
  {
    line: "sd.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) => scene(<>
      <Actor x={22} y={92} w={24}><Snug state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={54} y={72} w={30} enter="drop"><SandcastleSticker /></Actor>
      <Actor x={84} y={92} w={16}><Rumble state="celebrating" size="100%" /></Actor>
      <Spark x={40} y={22} size={6} />
    </>),
  },
];

/** Lines between items, spoken after the praise (items 2, 4 and 6): about the castle, true at every level. */
export const sandcastleBetween: Record<number, { line: string }> = {
  2: { line: "sd.story.between2" },
  4: { line: "sd.story.between4" },
  6: { line: "sd.story.between6" },
};
