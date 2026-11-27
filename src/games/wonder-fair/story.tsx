import { Rumble, Zuzu } from "../../characters/Crew";
import { Dabble } from "../../characters/library/Dabble";
import { INK } from "../../characters/palette";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { FairBackground, FairIcon, GoldenTicketSticker, InstrumentArt, LaneArt, WF, wagonFill } from "./art";

/**
 * "Dabble's Wonder Fair" — the travelling fair rolls onto the island, but every stall stays dark until someone
 * figures out its science. The child predicts, tests and watches; stall by stall the fair lights up, and the outro
 * opens the fair and hands over the Golden Ticket sticker.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene wf-story ${extra}`}>
    <FairBackground />
    {children}
  </div>
);

/** Dabble's fair wagon: a little caravan with a striped roof and a star sign. */
function FairWagon() {
  return (
    <svg viewBox="0 0 220 150" aria-hidden="true">
      <defs><clipPath id="wf-roof"><path d="M20 54 Q110 0 200 54 Z" /></clipPath></defs>
      <path d="M20 54 Q110 0 200 54 Z" fill="#fff" />
      <g clipPath="url(#wf-roof)">{[36, 76, 116, 156].map((x) => <rect key={x} x={x} y="0" width="20" height="60" fill={WF.red} />)}</g>
      <path d="M20 54 Q110 0 200 54 Z" fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      <rect x="26" y="54" width="168" height="62" rx="10" fill={WF.yellow} stroke={INK} strokeWidth="6" />
      <rect x="48" y="66" width="40" height="34" rx="6" fill="#BDEBFF" stroke={INK} strokeWidth="5" />
      <rect x="132" y="66" width="44" height="50" rx="6" fill={WF.teal} stroke={INK} strokeWidth="5" />
      <path d="M110 70 L114 80 L124 80 L116 86 L119 96 L110 90 L101 96 L104 86 L96 80 L106 80 Z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="62" cy="124" r="18" fill={INK} /><circle cx="160" cy="124" r="18" fill={INK} />
      <circle cx="62" cy="124" r="7" fill="#fff" /><circle cx="160" cy="124" r="7" fill="#fff" />
    </svg>
  );
}

const Lane = () => (
  <span className="wf-story-lane"><LaneArt form="ramp" rank={2} colour={wagonFill(1)} rolled={false} dist={0.84} /></span>
);

export const fairIntro: StoryBeat[] = [
  {
    line: "wf.story.1",
    camera: "pan-right",
    sfx: "whoosh",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={58} y={86} w={46} enter="left"><FairWagon /></Actor>
        <Actor x={20} y={92} w={26}><Dabble state="greeting" talking={speaking} size="100%" /></Actor>
      </>),
  },
  {
    line: "wf.story.2",
    camera: "wide",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={50} y={92} w={28}><Dabble state="thinking" talking={speaking} size="100%" /></Actor>
        <Actor x={80} y={36} w={9} float><span className="wf-story-q">?</span></Actor>
      </>, "is-dark"),
  },
  {
    line: "wf.story.3",
    camera: "zoom-in",
    scene: () =>
      scene(<>
        <Actor x={26} y={92} w={22} enter="left"><Rumble state="encouraging" size="100%" /></Actor>
        <Actor x={30} y={62} w={30}><Lane /></Actor>
        <Actor x={74} y={92} w={22} enter="right"><Zuzu state="celebrating" size="100%" /></Actor>
        <Actor x={74} y={58} w={14} float><InstrumentArt art="inst~drum~1~1" /></Actor>
      </>),
  },
  {
    line: "wf.story.4",
    camera: "close",
    sfx: "star",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={36} y={92} w={30}><Dabble state="encouraging" talking={speaking} size="100%" /></Actor>
        <Actor x={70} y={44} w={18} enter="drop"><FairIcon kind="ticket" /></Actor>
        <Spark x={62} y={28} size={5} />
        <Spark x={82} y={34} size={4} />
      </>),
  },
];

export const fairOutro: StoryBeat[] = [
  {
    line: "wf.story.end1",
    camera: "wide",
    sfx: "complete",
    scene: () =>
      scene(<>
        <Actor x={50} y={92} w={28}><Dabble state="celebrating" size="100%" /></Actor>
        <Spark x={24} y={30} size={6} /><Spark x={50} y={20} size={5} /><Spark x={78} y={30} size={6} />
      </>, "is-lit"),
  },
  {
    line: "wf.story.end2",
    camera: "close",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={22}><Rumble state="celebrating" size="100%" /></Actor>
        <Actor x={50} y={92} w={26}><Dabble state="encouraging" talking={speaking} size="100%" /></Actor>
        <Actor x={78} y={92} w={22}><Zuzu state="celebrating" size="100%" /></Actor>
      </>, "is-lit"),
  },
  {
    line: "wf.story.end3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={22} y={92} w={24}><Dabble state="celebrating" talking={speaking} size="100%" /></Actor>
        <Actor x={58} y={70} w={32} enter="drop"><GoldenTicketSticker /></Actor>
        <Spark x={40} y={22} size={6} />
        <Spark x={80} y={24} size={5} />
      </>, "is-lit"),
  },
];

export const fairBetween: Record<number, { line: string }> = {
  2: { line: "wf.story.mid1" },
  4: { line: "wf.story.mid2" },
  6: { line: "wf.story.mid3" },
};
