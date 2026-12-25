import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, SKILL, TJ_AGES, TJ_MAX_LEVEL, TUTORIAL_SEED, generateThreeJars, valueExercise } from "./generator";

/**
 * Budge's Three Jars — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored (built
 * once from a fixed seed, so it is the same for every child). Second stop of the Money journey (ages 5–8, after
 * Pretend Shop 3–5, before Lemonade Stand 7–10). Six inner games on Budge's burrow shelf (Coin Detective, Count the
 * Jar, Toy Fair, Packing Time, Split the Jars) and the Goal Chart finale. Pedagogy, level table and review notes:
 * docs/worlds/three-jars.md; plan: docs/curriculum/money.md J2, J5.
 * Skills (registered in packs/three-jars unless noted):
 *   money.coins.value       Coin Detective: name each coin's value; a smaller coin can be worth more    (new)
 *   money.coins.count       Count the Jar: count a collection by value, worth-the-most first          (new)
 *   money.spend.afford      Toy Fair: enough, exactly enough, not enough, and how much more             (new)
 *   money.spend.needs-wants Packing Time: needs for a trip and fun extras                              (pretend-shop; shared)
 *   money.save.jars         Split the Jars: Save, Spend and Share by a picture plan                     (spec, ages 5–8)
 *   money.save.goal         Goal Chart: whole weeks to a saving goal, a head start, two savers          (spec, ages 5–8)
 */
const tutorialItem = valueExercise(0, createRng(TUTORIAL_SEED), 0, undefined, true);
// the tutorial: one penny (emblem face) and the cards 1¢, 5¢, 10¢; the pointing hand rests on 1¢
export const threeJarsTutorial: Exercise = { ...tutorialItem, difficulty: 1, seed: 25 };

export const threeJars: GameDefinition = {
  id: "three-jars",
  title: "Budge's Three Jars",
  mascot: "budge",
  ages: TJ_AGES,
  skillIds: [SKILL.value, SKILL.count, SKILL.afford, SKILL.needs, SKILL.jars, SKILL.goal],
  learningObjective:
    "Name each US coin's value and see that a smaller coin can be worth more, count a collection of coins by value (by ones, fives, tens and twenty-fives, starting with the coins worth the most), compare the money in a jar with a price (enough, exactly enough, not enough, and how much more), sort what a trip needs from fun extras, split money into Save, Spend and Share jars by a picture plan, and count the weeks to a saving goal.",
  // stepUpAfter 3: an all-first-try round climbs at most two bands; each form is explained the first time it appears
  progression: { roundLength: BAND, maxLevel: TJ_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [threeJarsTutorial],
  generate: generateThreeJars,
  achievement: { id: "jar-planner", title: "Jar Planner" },
};
