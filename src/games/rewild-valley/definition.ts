import { createRng } from "../../engine/rng";
import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, RV_AGES, RV_MAX_LEVEL, SKILL, generateRewildValley, rolesItem } from "./generator";

/**
 * Ripple's Rewild Valley — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The oldest stop of the Nature journey (Wild Shore, host Ripple). Hollow Brook is fictional; climate records are
 * example data; the planner's budget is fictional. Pedagogy, level table and accuracy notes: docs/worlds/rewild-valley.md.
 *   nature.web.decomposers              Web Weaver (producers, consumers, decomposers; energy arrows; dead matter)
 *   nature.web.change                   Ripple Effects (one and two arrows away; direct links)
 *   nature.ecosystem.cycles             Loops & Flows (matter cycles, energy flows and leaves as heat; about a tenth passes on)
 *   nature.climate.weather-vs-climate   Climate Station (weather or climate; 30-year normals; one day vs the trend)
 *   nature.conserve.solutions           Valley Planner (the finale: a rewilding plan that passes a biodiversity check)
 */
export const rvTutorial: Exercise = { ...rolesItem(createRng(13), 3, "rv-tutorial-roles", 13, ["oak", "vole", "fungus"]), difficulty: 1 };

export const rewildValley: GameDefinition = {
  id: "rewild-valley",
  title: "Ripple's Rewild Valley",
  mascot: "ripple",
  ages: RV_AGES,
  skillIds: [SKILL.decomposers, SKILL.change, SKILL.cycles, SKILL.climate, SKILL.solutions],
  learningObjective:
    "Rewild a valley with ecology and climate science: sort producers, consumers and decomposers and draw energy arrows from food to eater, predict how a species leaving or returning changes a food web one and two links away, tell matter that cycles from energy that flows through and leaves as heat, tell weather from climate using 30-year averages and long-term trends, and plan habitat work that meets biodiversity rules within a budget.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Dabble (skin.helper.explainKey), and the round still reaches level + 3 for the path skip rule.
  progression: { roundLength: BAND, maxLevel: RV_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [rvTutorial],
  generate: generateRewildValley,
  achievement: { id: "valley-rewilder", title: "Valley Rewilder" },
};
