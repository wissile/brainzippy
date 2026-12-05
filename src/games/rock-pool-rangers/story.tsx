import { useState, useSyncExternalStore } from "react";
import { audio } from "../../audio/AudioEngine";
import { Dabble } from "../../characters/library/Dabble";
import { Ripple } from "../../characters/library/Ripple";
import { Yonder } from "../../characters/library/Yonder";
import { Actor, Spark } from "../../game/scenes";
import type { StoryBeat } from "../../game/story";
import { Creature, GuideBook, GuidePage, GuideSpread, RangerBadge, ShoreBackground } from "./art";
import { GUIDE_FACTS, GUIDE_IDS, nameOf } from "./generator";
import { STORY_BETWEEN, factAfter, guideStore } from "./shared";

/**
 * "Ripple's Rock Pool Rangers" — the tide is out and Ripple's field guide is empty. With Dabble's magnifier and Yonder
 * (a hermit crab who knows every pool), the child becomes a Rock Pool Ranger and fills the guide before the tide comes
 * back. The rule that rock pools are only explored with a grown-up is part of the story. The outro shows the pages drawn
 * this round (each one a button: tap to hear its fact, which is printed under the pages), Ripple reads the fact of the
 * newest page, and she hands over the Rock Pool Ranger badge.
 */
const scene = (children: React.ReactNode, extra = "") => (
  <div className={`scene rp-story ${extra}`}>
    <ShoreBackground />
    {children}
  </div>
);

const pageName = (id: string) => (id === "tide" ? "The tide" : nameOf(id).charAt(0).toUpperCase() + nameOf(id).slice(1));
const useGuide = () => useSyncExternalStore(guideStore.subscribe, guideStore.get, guideStore.get);

/**
 * The outro's field guide: this round's pages as buttons (tap one to hear its fact; the fact is printed below), and how
 * many of the guide's pages this device has collected so far. A tap never advances the story.
 */
function OutroGuide() {
  const g = useGuide();
  const [picked, setPicked] = useState<string | null>(null);
  const shown = picked ?? g.last ?? g.pages.at(-1) ?? null;
  return (
    <div className="rp-outro-guide" data-testid="outro-guide" onClick={(e) => e.stopPropagation()}>
      <p className="rp-outro-count">
        <span className="rp-outro-book" aria-hidden="true"><GuideBook /></span>
        {`Your field guide: ${g.all.length} of ${GUIDE_IDS.length} pages`}
      </p>
      <div className="rp-outro-pages" role="group" aria-label="This round's field guide pages: tap one to hear its fact">
        {g.pages.map((id) => (
          <button
            key={id}
            type="button"
            className={`rp-outro-page ${shown === id ? "is-on" : ""}`}
            data-testid="outro-page"
            data-value={id}
            aria-label={`${pageName(id)}: hear the fact`}
            aria-pressed={shown === id}
            onClick={(e) => {
              e.stopPropagation();
              setPicked(id);
              void audio.speak(`rp.fact.${id}`);
            }}
          >
            <svg viewBox="0 0 100 100" aria-hidden="true"><Creature id={id} /></svg>
            <span className="rp-outro-name" aria-hidden="true">{pageName(id)}</span>
          </button>
        ))}
      </div>
      <p className="rp-outro-fact" aria-live="polite">{shown ? `${pageName(shown)}: ${GUIDE_FACTS[shown] ?? ""}` : ""}</p>
    </div>
  );
}

/** The newest page, big, with its fact (Ripple reads it). */
function NewestPage() {
  const g = useGuide();
  const id = g.last ?? "hermit";
  return <span className="rp-outro-newest" data-testid="outro-newest" data-value={id}><GuidePage id={id} name={pageName(id)} fact={GUIDE_FACTS[id] ?? ""} /></span>;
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
    camera: "wide",
    sfx: "complete",
    // time to tap the pages (a tap on a page never advances the story; a tap anywhere else does)
    holdMs: 9000,
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={16} y={92} w={22}><Ripple state="celebrating" talking={speaking} size="100%" /></Actor>
        <OutroGuide />
      </>, "is-tide-in rp-story-guide"),
  },
  {
    // Ripple reads the fact of the newest page (the line is chosen when the beat plays)
    get line() {
      return `rp.fact.${guideStore.get().last ?? "hermit"}`;
    },
    camera: "wide",
    scene: ({ speaking }) =>
      scene(<>
        <Actor x={20} y={92} w={24}><Ripple state="talking" talking={speaking} size="100%" /></Actor>
        <NewestPage />
      </>, "is-tide-in rp-story-newest"),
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

/**
 * Lines between items, spoken by the runner after the praise has finished: the story lines after items 2, 4 and 6, and
 * otherwise the fact of a page that is new to this round (shared.factAfter). Looked up when the line is due.
 */
export const rangersBetween: Record<number, { line: string }> = new Proxy({} as Record<number, { line: string }>, {
  get(_, key) {
    const n = typeof key === "string" ? Number(key) : NaN;
    if (!Number.isInteger(n)) return undefined;
    const story = STORY_BETWEEN[n];
    if (story) return { line: story };
    const fact = factAfter(n);
    return fact ? { line: fact } : undefined;
  },
});
