import { useSyncExternalStore } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { Puff, Rumble } from "../../characters/Crew";
import { Budge } from "../../characters/library";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { BookIcon, BurrowBackground, CoinBody, GlassJar, JarIcon, JarSticker, KiteIcon, PawIcon } from "./art";
import type { JarName } from "./model";
import { saveStore } from "./shared";

/**
 * "Bobbo's three jars" (docs/curriculum/money.md J2.2). Bobbo helped at a market stand all week and earned some coins
 * (work is shown as ordinary and good). He wants a sticker book now, a big kite later, and to help the island's animal
 * shelter (fictional). Budge gives him three see-through jars, Rumble helps him plan and Puff counts coins. The outro
 * shows the Save jar the round filled (one coin per solved item) and the kite flying over Market Square.
 */
const scene = (children: React.ReactNode, extra = "") => <div className={`scene tj-story ${extra}`}><BurrowBackground />{children}</div>;

/** The market stand where Bobbo helped (an awning and a table of fruit). */
const Stall = () => (
  <svg viewBox="0 0 200 160" aria-hidden="true" className="tj-story-stall">
    <path d="M10 40 H190 L176 70 H24 Z" fill="#FF9F43" stroke="#2B2140" strokeWidth="6" strokeLinejoin="round" />
    {[30, 70, 110, 150].map((x) => <path key={x} d={`M${x} 40 L${x + 20} 40 L${x + 16} 70 L${x + 4} 70 Z`} fill="#FFF3D6" />)}
    <path d="M30 70 V150 M170 70 V150" stroke="#2B2140" strokeWidth="6" />
    <rect x="20" y="104" width="160" height="16" rx="5" fill="#C1854B" stroke="#2B2140" strokeWidth="6" />
    {[54, 84, 116, 146].map((x, i) => <circle key={x} cx={x} cy="94" r="11" fill={["#FF6B6B", "#6BCB77", "#FFD43B", "#FF6B6B"][i]} stroke="#2B2140" strokeWidth="4" />)}
  </svg>
);
const Icon = ({ children }: { children: React.ReactNode }) => <span className="tj-story-icon">{children}</span>;
function ShelfJar({ jar, n }: { jar: JarName; n: number }) {
  return (
    <span className="tj-story-jar">
      <GlassJar jar={jar} />
      <span className="tj-story-jar-in">{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 100 100"><CoinBody c={i % 3 === 0 ? 10 : 5} face="emblem" /></svg>)}</span>
      <span className="tj-story-jar-icon"><JarIcon jar={jar} /></span>
    </span>
  );
}
function SavedJar() {
  const s = useSyncExternalStore(saveStore.subscribe, saveStore.get, saveStore.get);
  return <span data-testid="outro-jar" data-done={s.done}><ShelfJar jar="save" n={s.done} /></span>;
}

export const threeJarsIntro: StoryBeat[] = [
  {
    line: "tj.story.intro1",
    camera: "wide",
    sfx: "whoosh",
    scene: () => scene(<>
      <Actor x={58} y={88} w={40}><Stall /></Actor>
      <Actor x={28} y={92} w={22} enter="left"><Bobbo state="celebrating" size="100%" /></Actor>
      <Actor x={44} y={40} w={7} enter="drop"><Icon><svg viewBox="0 0 100 100"><CoinBody c={10} face="emblem" /></svg></Icon></Actor>
      <Actor x={52} y={32} w={8} enter="drop"><Icon><svg viewBox="0 0 100 100"><CoinBody c={5} face="emblem" /></svg></Icon></Actor>
    </>),
  },
  {
    line: "tj.story.intro2",
    camera: "close",
    scene: () => scene(<>
      <Actor x={28} y={92} w={24}><Bobbo state="thinking" size="100%" /></Actor>
      <Actor x={56} y={46} w={13} enter="drop"><Icon><BookIcon /></Icon></Actor>
      <Actor x={72} y={36} w={13} enter="drop"><Icon><KiteIcon /></Icon></Actor>
      <Actor x={88} y={46} w={11} enter="drop"><Icon><PawIcon /></Icon></Actor>
    </>),
  },
  {
    line: "tj.story.intro3",
    camera: "pan-right",
    scene: ({ speaking }) => scene(<>
      <Actor x={24} y={92} w={24}><Budge state="talking" talking={speaking} size="100%" /></Actor>
      <Actor x={50} y={62} w={13} enter="drop"><ShelfJar jar="save" n={0} /></Actor>
      <Actor x={66} y={62} w={13} enter="drop"><ShelfJar jar="spend" n={0} /></Actor>
      <Actor x={82} y={62} w={13} enter="drop"><ShelfJar jar="share" n={0} /></Actor>
    </>),
  },
  {
    line: "tj.story.intro4",
    camera: "zoom-in",
    sfx: "star",
    scene: ({ speaking }) => scene(<>
      <Actor x={26} y={92} w={22}><Budge state="encouraging" talking={speaking} size="100%" /></Actor>
      <Actor x={54} y={92} w={22} enter="right"><Rumble state="greeting" size="100%" /></Actor>
      <Actor x={78} y={92} w={18} enter="right"><Puff state="greeting" size="100%" /></Actor>
      <Spark x={66} y={28} size={5} />
    </>),
  },
];

export const threeJarsOutro: StoryBeat[] = [
  {
    line: "tj.story.outro1",
    camera: "wide",
    sfx: "whoosh",
    scene: () => scene(<>
      <Actor x={64} y={34} w={18} float><Icon><KiteIcon /></Icon></Actor>
      <Actor x={36} y={92} w={24}><Bobbo state="celebrating" size="100%" /></Actor>
      <Spark x={80} y={20} size={6} />
    </>, "is-outside"),
  },
  {
    // "followed the plan for every jar" only after a round that split coins into jars (content review M5)
    get line() {
      return outroLine(saveStore.get().forms);
    },
    camera: "close",
    sfx: "complete",
    scene: ({ speaking }) => scene(<>
      <Actor x={24} y={92} w={24}><Budge state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={52} y={64} w={14}><SavedJar /></Actor>
      <Actor x={68} y={64} w={14}><ShelfJar jar="spend" n={2} /></Actor>
      <Actor x={84} y={64} w={14}><ShelfJar jar="share" n={1} /></Actor>
    </>),
  },
  {
    line: "tj.story.outro3",
    camera: "zoom-in",
    sfx: "achievement",
    scene: ({ speaking }) => scene(<>
      <Actor x={24} y={92} w={22}><Budge state="celebrating" talking={speaking} size="100%" /></Actor>
      <Actor x={58} y={70} w={30} enter="drop"><JarSticker /></Actor>
      <Actor x={86} y={92} w={16}><Bobbo state="celebrating" size="100%" /></Actor>
      <Spark x={44} y={24} size={6} />
    </>),
  },
];

/** The outro's second line, from the forms solved this round. */
export const outroLine = (forms: readonly string[]): string => (forms.some((f) => f === "halves" || f === "plan") ? "tj.story.outro2" : "tj.story.outro2b");

/** Lines between items, spoken by the runner after the praise (items 2, 4 and 6). */
export const threeJarsBetween: Record<number, { line: string }> = {
  2: { line: "tj.story.between2" },
  4: { line: "tj.story.between4" },
  6: { line: "tj.story.between6" },
};
