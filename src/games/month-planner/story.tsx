import { Brix } from "../../characters/library";
import { Hoot } from "../../characters/Crew";
import type { MascotState } from "../../engine/types";
import { Actor } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BudgeMascot, EnvelopeShape, HutBackground, MonthPlannerSticker, SeedBankHouse } from "./art";

/**
 * "A month at the Seaside Hut" — Budge has a summer job at Market Square's visitor hut and is paid once a month. On
 * payday she plans the whole month (home, food, the boat to visit friends, fun and her telescope fund); a storm cracks
 * the hut's window (Brix fixes it); Hoot keeps the island's seed bank. Work is ordinary and positive; nobody goes
 * without and there is no debt. Older register: calm states only (celebrating → encouraging); between lines play every
 * round, so none claims a one-off event the outro repeats.
 */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
const hut = (children: React.ReactNode) => <div className="scene mp-scene-story"><HutBackground />{children}</div>;
const envelopes = (
  <svg viewBox="-10 -50 420 150" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`translate(${i * 80} ${i % 2 ? 10 : 0}) rotate(${(i - 2) * 4})`}><EnvelopeShape w={72} h={50} tone={["#FCF1DC", "#E4F1EF", "#F8E3D7", "#E8EEF8", "#EEF6EE"][i]!} open={i === 4} /></g>)}
  </svg>
);

export const mpIntro: StoryBeat[] = [
  { line: "bu.story.intro1", camera: "wide", holdMs: 2600, scene: ({ speaking }) => hut(<Actor x={50} y={92} w={24}><BudgeMascot state="greeting" talking={speaking} size="100%" /></Actor>) },
  {
    line: "bu.story.intro2",
    camera: "pan-right",
    scene: ({ speaking }) => hut(<>
      <Actor x={30} y={92} w={22}><BudgeMascot state="thinking" talking={speaking} size="100%" /></Actor>
      <Actor x={70} y={82} w={34} enter="drop">{envelopes}</Actor>
    </>),
  },
  {
    line: "bu.story.intro3",
    camera: "close",
    scene: ({ speaking }) => hut(<>
      <Actor x={34} y={92} w={20}><Hoot state="greeting" talking={speaking} size="100%" /></Actor>
      <Actor x={70} y={86} w={28}><svg viewBox="-120 -165 240 178" aria-hidden="true"><SeedBankHouse /></svg></Actor>
    </>),
  },
  {
    line: "bu.story.intro4",
    camera: "zoom-in",
    scene: ({ speaking }) => hut(<>
      <Actor x={32} y={92} w={18}><Hoot state="encouraging" size="100%" /></Actor>
      <Actor x={66} y={92} w={22}><BudgeMascot state="encouraging" talking={speaking} size="100%" /></Actor>
    </>),
  },
];

export const mpOutro: StoryBeat[] = [
  { line: "bu.story.outro1", camera: "rise", holdMs: 2400, scene: ({ speaking }) => hut(<Actor x={50} y={92} w={24}><BudgeMascot state="encouraging" talking={speaking} size="100%" /></Actor>) },
  {
    line: "bu.story.outro2",
    camera: "close",
    scene: ({ speaking }) => hut(<>
      <Actor x={22} y={92} w={17}><Hoot state="encouraging" size="100%" /></Actor>
      <Actor x={50} y={92} w={22}><BudgeMascot state={calm("celebrating")} talking={speaking} size="100%" /></Actor>
      <Actor x={78} y={92} w={17}><Brix state="encouraging" size="100%" /></Actor>
    </>),
  },
  { line: "bu.story.outro3", camera: "zoom-in", scene: () => hut(<Actor x={50} y={78} w={32} enter="drop"><MonthPlannerSticker /></Actor>) },
];

/** Between lines (voice + caption over the board). */
export const mpBetween = {
  2: { line: "bu.story.between2" },
  4: { line: "bu.story.between4" },
  6: { line: "bu.story.between6" },
};

export const mpStory = { intro: mpIntro, outro: mpOutro, between: mpBetween };
