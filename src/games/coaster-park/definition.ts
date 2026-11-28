import { createRng } from "../../engine/rng";
import type { Exercise, GameDefinition } from "../../engine/types";
import { BAND, CP_AGES, CP_MAX_LEVEL, SKILL, generateCoasterPark, peItem } from "./generator";

/**
 * Dabble's Coaster Park — DATA only. Items are generated per round (./generator.ts); the guided tutorial is authored.
 * The last stop of the Science journey (Fizz Lab, host Dabble). Thrill Ridge Park and every number are fictional.
 * Pedagogy, level table and accuracy notes: docs/worlds/coaster-park.md.
 *   sci.energy.potential   Energy Coaster (GPE = mgh, clearing crests, the heavier car, KE in the dip) and the finale
 *   sci.energy.kinetic     Mass vs Speed Dial (KE = ½mv², the dial, KE after a change)
 *   sci.force.interactions Bumper Cars (equal and opposite pushes, whose speed changes more, a = F ÷ m)
 *   sci.energy.conserve    Brake Zone (energy stores, budgets, bar charts, friction losses)
 *   sci.chem.change        Candy-Floss Lab (chemical vs physical, evidence, conservation of mass, gas has mass)
 *   sci.chem.particles     Candy-Floss Lab (particle pictures)
 */
export const cpTutorial: Exercise = { ...peItem(createRng(11), "cp-tutorial-pe", 11, true), difficulty: 1 };

export const coasterPark: GameDefinition = {
  id: "coaster-park",
  title: "Dabble's Coaster Park",
  mascot: "dabble",
  ages: CP_AGES,
  skillIds: [SKILL.potential, SKILL.kinetic, SKILL.interactions, SKILL.conserve, SKILL.change, SKILL.particles],
  learningObjective:
    "Review a theme park's rides with physics and chemistry: calculate gravitational potential energy (m × g × h) and kinetic energy (½ × m × v²), predict whether a car clears a crest with friction losses, explain equal and opposite forces in collisions and use a = F ÷ m, track energy through stores and transfers without it being used up, tell chemical from physical changes with evidence and particle models, and use conservation of mass.",
  // stepUpAfter 3: an all-first-try round climbs two bands at most, so at most two new inner games arrive mid-round,
  // each introduced by Brix (skin.helper.explainKey), and the round still reaches level + 3 for the path skip rule.
  progression: { roundLength: BAND, maxLevel: CP_MAX_LEVEL, stepUpAfter: 3, stepDownAtAttempts: 3 },
  exercises: [cpTutorial],
  generate: generateCoasterPark,
  achievement: { id: "ride-inspector", title: "Ride Inspector" },
};
