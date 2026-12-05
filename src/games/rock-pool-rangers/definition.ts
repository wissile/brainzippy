import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, RP_AGES, RP_MAX_LEVEL, SKILL, TUTORIAL_SEED, generateRockPoolRangers, shell1Exercise } from "./generator";

/**
 * Ripple's Rock Pool Rangers — DATA only. Items are generated per round (./generator.ts); the guided tutorial is
 * authored (built once from a fixed seed, so it is the same for every child). Second stop of the Nature journey
 * (ages 5–8, after Riverbank Homes 3–5, before Reef Rescue 8–12). Five inner games on a rocky shore at low tide (Field
 * Guide Sort, Is It a Fish?, Tide Clock, Pool Count, Who Eats Whom) and the Ranger's Promise finale.
 * Pedagogy, level table and review notes: docs/worlds/rock-pool-rangers.md.
 * Skills (registered in packs/rock-pool-rangers unless noted):
 *   nature.ocean.pool          Field Guide Sort, Is It a Fish?: sort shore animals by features       (spec, 2-LS4-1 context, 4-LS1-1)
 *   nature.habitat.needs       Tide Clock "stay wet" (pick, and the match from level 5): water at low tide (existing, library-nature)
 *   nature.ocean.tides         Tide Clock: the sea goes out and comes back, about twice a day        (new)
 *   nature.diversity.habitats  Pool Count: count kinds, not animals; compare two pools               (spec, 2-LS4-1)
 *   nature.web.food-eater      Who Eats Whom: tell the food from the eater; a 3–4 link chain          (new, ages 5–8; intro to
 *                              food → eater                                                           nature.web.chain)
 *   nature.conserve.care       Ranger's Promise: kind and safe things to do at a rock pool           (new; shared with riverbank-homes)
 */
const tutorialItem = shell1Exercise(0, createRng(TUTORIAL_SEED), 0, true);
// the tutorial: one shelled animal among two without a shell; the pointing hand rests on the shelled one
export const rangersTutorial: Exercise = { ...tutorialItem, difficulty: 1, seed: 17 };

export const rockPoolRangers: GameDefinition = {
  id: "rock-pool-rangers",
  title: "Ripple's Rock Pool Rangers",
  mascot: "ripple",
  ages: RP_AGES,
  skillIds: [SKILL.pool, SKILL.needs, SKILL.tides, SKILL.kinds, SKILL.foodEater, SKILL.care],
  learningObjective:
    "Observe and sort rock-pool animals by their features (shell or no shell; legs, arms or neither; fish or not), explain how shore animals stay wet when the tide goes out and that the tide comes back in, count how many kinds of animals live in a pool rather than how many animals, build a simple food chain with arrows from food to eater, and choose the kind and safe things to do at a rock pool.",
  // stepUpAfter 3: an all-first-try 8-item round climbs at most two bands (after items 3 and 6), so at most two new
  // inner games arrive mid-round, each explained by Dabble (skin.helper.explainKey); a round still reaches level + 3.
  progression: { roundLength: BAND, maxLevel: RP_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [rangersTutorial],
  generate: generateRockPoolRangers,
  achievement: { id: "rock-pool-ranger", title: "Rock Pool Ranger" },
};
