import { useEffect, useState, useSyncExternalStore } from "react";
import { Hoot } from "../../characters/Crew";
import { Brix, Budge } from "../../characters/library";
import type { MascotState } from "../../engine/types";
import { GameRunner, type GameSkin } from "../../game/GameRunner";
import { BudgeMascot, HutBackground, MonthPlannerSticker, MpObject, NoBasket } from "./art";
import { MonthPlannerBoard, MonthPlannerTray } from "./Board";
import { monthPlanner } from "./definition";
import { explainFor, explainKey, hintFor, modelLineFor, modelSteps, praiseFor } from "./hints";
import { mpStory } from "./story";
import voice from "./voice.json";

/**
 * The helper who speaks a line is the line's speaker (docs/curriculum/money.md §J3.5): Budge for pay, budgets and
 * prices, Brix for the storm, Hoot for interest and banks. The runner asks for the line just before it shows the
 * helper, so the choice is made there (`speak`). While Budge herself is the helper, the host mascot steps aside, so
 * two Budges never share the screen.
 */
type Who = "hoot" | "brix" | "budge";
const SPEAKER = voice.lines as Record<string, { speaker?: string }>;
export const helperFor = (line: string | undefined): Who => {
  const s = line ? SPEAKER[line]?.speaker : undefined;
  return s === "brix" || s === "budge" ? s : "hoot";
};
const NAME: Record<Who, string> = { hoot: "Hoot", brix: "Brix", budge: "Budge" };
let next: Who = "hoot";
let active: Who | null = null;
const subs = new Set<() => void>();
const setActive = (w: Who | null) => {
  active = w;
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const speak = (line: string) => {
  next = helperFor(line);
  return line;
};

/** Restrained motion for ages 9–12: calm nods instead of bouncing celebrations. */
const calm = (s: MascotState): MascotState => (s === "celebrating" ? "encouraging" : s);
type MascotProps = { state: MascotState; talking?: boolean; size?: number | string };
function Helper({ state, ...p }: MascotProps) {
  const [who] = useState(next);
  useEffect(() => {
    setActive(who);
    return () => setActive(null);
  }, [who]);
  if (who === "brix") return <Brix state={calm(state)} {...p} />;
  if (who === "budge") return <Budge state={calm(state)} {...p} />;
  return <Hoot state={calm(state)} {...p} />;
}
function Mascot(p: MascotProps) {
  const a = useSyncExternalStore(subscribe, () => active, () => null);
  // Budge is speaking as the helper: keep her place (no layout jump) but draw her only once
  if (a === "budge") return <svg className="critter mp-mascot-away" viewBox="0 0 200 230" aria-hidden="true" />;
  return <BudgeMascot {...p} />;
}

const skin: GameSkin = {
  intro: {
    line: "bu.intro",
    text: "It's payday at the Seaside Hut! Let's plan the whole month together.",
    backLine: "bu.back",
    backText: "Welcome back. The envelopes and the calendar are ready.",
  },
  Background: () => <HutBackground />,
  ObjectArt: MpObject,
  Basket: NoBasket,
  Sticker: MonthPlannerSticker,
  Mascot,
  Board: MonthPlannerBoard,
  Tray: MonthPlannerTray,
  music: "market-square",
  story: mpStory,
  helper: {
    Character: Helper,
    get name() {
      return NAME[next];
    },
    explainLine: "bu.help.hours",
    hintLine: "bu.help.hours",
    explainFor: (ex) => speak(explainFor(ex)),
    explainKey,
    hintFor: (s) => speak(hintFor(s)),
  },
  praise: ["bu.praise.multiply"],
  praiseFor: (ex, st) => praiseFor(ex, st),
  hintVoice: { "retry.1": "bu.retry", "hint.countAlong": "bu.retry", "hint.model": "bu.model", "hint.show": "bu.model", "hint.modelTap": "bu.model" },
  hintVoiceFor: (ex, id) => (id === "hint.show" || id === "hint.model" || id === "hint.modelTap" ? modelLineFor(ex) : undefined),
  alongSteps: (ex) => modelSteps(ex).length,
  alongSay: () => null,
  numberKeys: false,
  tutorialTarget: '[data-testid="mp-hours"]',
  idle: { line: "bu.idle", target: "[data-mp-idle]" },
};

/** Budge's Month Planner — pay, budgets, unit prices, an emergency fund, opportunity cost, simple interest and insured banks; ages 9–12. */
export default function MonthPlanner() {
  return <GameRunner game={monthPlanner} skin={skin} />;
}
