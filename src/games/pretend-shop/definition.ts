import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, PS_AGES, PS_MAX_LEVEL, SKILL, generatePretendShop, tutorialPay } from "./generator";

/**
 * Budge's Pretend Shop — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored (a
 * ball with 2 dots: put 2 play pennies on the counter, then tap Pay). First stop of the Money journey (ages 3–5). Six
 * inner games in Budge's shop on Market Square (Penny Pay, Coin Sort, What Can We Buy?, Saving Jar, Picnic Packing)
 * and the Closing Time finale. Pedagogy and level table: docs/worlds/pretend-shop.md; spec: docs/curriculum/money.md
 * §J1. Skills (all declared in packs/pretend-shop, the lowest-age pack of the journey):
 *   money.coins.exchange     give one play penny for each dot on a price tag; tell when there are enough pennies
 *   money.coins.identify     tell the four US coins apart by color, size and edge, and name them
 *   money.save.wait          saving one penny at a time fills a jar
 *   money.spend.needs-wants  pick what we need for a situation (fun extras are fine too)
 */
// its own variety key, so the round selector serves the level's other kinds next
export const shopTutorial: Exercise = { ...tutorialPay(createRng(20261225)), tutorial: true, difficulty: 1, seed: 29, variety: "tutorial" };

export const pretendShop: GameDefinition = {
  id: "pretend-shop",
  title: "Budge's Pretend Shop",
  mascot: "budge",
  ages: PS_AGES,
  skillIds: [SKILL.exchange, SKILL.identify, SKILL.wait, SKILL.needs],
  learningObjective:
    "Give one play penny for each dot on a price tag, tell when there are enough pennies for a toy, tell the four US coins apart by color, size and edge and name them, see that saving one penny at a time fills a jar, and pick what we need for a situation (with fun extras treated as fine).",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Puff (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: PS_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [shopTutorial],
  generate: generatePretendShop,
  achievement: { id: "shop-helper", title: "Shop Helper" },
};
