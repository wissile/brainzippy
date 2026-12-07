import type { Exercise, GameDefinition } from "../../engine/types";
import { createRng } from "../../engine/rng";
import { BAND, PM_AGES, PM_MAX_LEVEL, SKILL, generatePicnicMap, tutorialPut } from "./generator";

/**
 * Yonder's Picnic Map — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored
 * (put the basket on the picnic table: two spots, on top or underneath). First stop of the Geography journey (ages
 * 3–5). Five inner games in one fictional park (Where's the Basket?, Bird's-Eye Match, Picture Path, Land Water Sky,
 * Weather Wardrobe) and the Picnic Map finale. Pedagogy and level table: docs/worlds/picnic-map.md. Skills (all new,
 * registered in packs/picnic-map):
 *   geo.map.position       on, under, next to, behind, in front of (no left / right)
 *   geo.map.view           a bird's-eye view: things seen from the ground and from up high; reading a park map
 *   geo.map.route          follow a route on a picture map and order the places it passes
 *   geo.world.land-water   things that travel on land, on water or in the sky (some go to more than one)
 *   geo.place.weather      what to wear for sun, rain, snow and cold wind
 */
// its own variety key, so the round selector serves one more `put` next (the same interaction) before the first picture pick
export const picnicTutorial: Exercise = { ...tutorialPut(createRng(20261207)), tutorial: true, difficulty: 1, seed: 17, variety: "tutorial" };

export const picnicMap: GameDefinition = {
  id: "picnic-map",
  title: "Yonder's Picnic Map",
  mascot: "yonder",
  ages: PM_AGES,
  skillIds: [SKILL.position, SKILL.view, SKILL.route, SKILL.landWater, SKILL.weather],
  learningObjective:
    "Use position words (on, under, next to, behind, in front of) to find and place things; match things seen from the ground to how they look from up high; follow a route on a picture map in order; tell where things travel (land, water, sky, or more than one); choose clothes for the weather; and place things on a park map from spoken clues.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Zephy (skin.helper.explainKey).
  progression: { roundLength: BAND, maxLevel: PM_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [picnicTutorial],
  generate: generatePicnicMap,
  achievement: { id: "picnic-map-maker", title: "Picnic Map Maker" },
};
