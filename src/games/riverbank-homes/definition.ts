import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, RH_AGES, RH_LEVELS, RH_MAX_LEVEL, SKILL, TUTORIAL_ANIMAL, generateRiverbankHomes, homeExercise } from "./generator";

/**
 * Ripple's Riverbank Homes — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (built once from a fixed seed so it is the same for every child): where does the frog live, the burrow or the pond?
 * First stop of the Nature journey (ages 3–5). Five inner games along one riverbank (Home Sweet Home, Who's My
 * Grown-Up?, Snack Time, Day or Night, Gentle Explorer) and the Family Roll Call finale. Pedagogy and level table:
 * docs/worlds/riverbank-homes.md. Skills (registered in packs/riverbank-homes unless noted):
 *   nature.habitat.homes      match an animal to the home that meets its needs                 (new, K-ESS3-1)
 *   nature.life.young         match babies, including ones that change, to their grown-ups      (new, 1-LS3-1 context)
 *   nature.habitat.needs      what animals eat and what plants need                             (existing, library-nature)
 *   nature.diversity.daynight who is awake in the day and who at night                          (new)
 *   nature.conserve.care      look, don't take; put things back; litter in the bin              (new, K-ESS3-3 context)
 *   math.count.cardinality    count the family home: the last number tells how many            (existing, core-math)
 */
const tutorialItem = homeExercise(0, createRng(20261203), 0, RH_LEVELS[0]!.home, undefined, TUTORIAL_ANIMAL);
// its own variety key, so the round selector serves a single `home` item next (one more animal, one at a time) before
// the first match, instead of alternating straight to `homes`
export const riverTutorial: Exercise = { ...tutorialItem, tutorial: true, difficulty: 1, seed: 11, variety: "tutorial" };

export const riverbankHomes: GameDefinition = {
  id: "riverbank-homes",
  title: "Ripple's Riverbank Homes",
  mascot: "ripple",
  ages: RH_AGES,
  skillIds: [SKILL.homes, SKILL.young, SKILL.needs, SKILL.daynight, SKILL.care, "math.count.one-to-one", SKILL.count],
  learningObjective:
    "Match riverbank animals to homes that meet their needs, babies to their grown-ups (including babies that change as they grow), animals to the food they eat, and animals to the time they are awake; choose what plants need; choose the gentle way to explore (look, don't take); and count a family by touching each one once.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Hoot (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: RH_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [riverTutorial],
  generate: generateRiverbankHomes,
  achievement: { id: "riverbank-helper", title: "Riverbank Helper" },
};
