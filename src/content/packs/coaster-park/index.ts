import type { ContentPack } from "../../types";

/**
 * Dabble's Coaster Park (ages 12–14), the last stop of the Science journey (Fizz Lab, host Dabble). Plan:
 * JOURNEYS_PLAN §1 S3 · curriculum docs/curriculum/science.md (spec skills) · world doc docs/worlds/coaster-park.md.
 * Thrill Ridge Park and every ride and number in it are fictional.
 *
 * Declares the `sci.energy` and `sci.chem` topics (not registered before) and six skills: the four spec skills
 * sci.energy.kinetic, sci.energy.potential, sci.chem.particles and sci.chem.change as written in science.md, plus two
 * new ones (sci.force.interactions, sci.energy.conserve). Prerequisites chain inside this world only
 * (kinetic → potential → conserve; particles → change). science.md lists sci.force.net (Rocket Lab, ages 11–14) before
 * sci.energy.kinetic, but that skill isn't assumed by age for 12–14, so the daily planner would keep this world shut for
 * a new 12–14 child until Rocket Lab reached level 4. Like Lighthouse Night, this teen world takes no prerequisite
 * that doesn't end by age 12; the a = F ÷ m step is re-taught in Bumper Cars (unit-tested: a new 13-year-old's
 * plan and Science path offer Coaster Park).
 * science.md lists sci.matter.reversible → sci.chem.particles; that skill isn't registered yet, so the link is left
 * for integration (a prerequisite no world teaches would lock this world in the daily planner).
 */
const pack: ContentPack = {
  id: "coaster-park",
  title: "Dabble's Coaster Park (science, ages 12–14)",
  topics: [
    { id: "sci.energy", subject: "sci", title: "Energy", description: "Kinetic and gravitational potential energy, energy stores and transfers, conservation of energy." },
    { id: "sci.chem", subject: "sci", title: "Matter and chemistry", description: "Particle models of solids, liquids, gases and mixtures; chemical and physical change; conservation of mass." },
  ],
  skills: [
    {
      id: "sci.energy.kinetic",
      title: "Kinetic energy",
      topic: "sci.energy",
      ages: [11, 14],
      prerequisites: [],
      objective: "Relate kinetic energy to mass and speed with KE = ½ × m × v²: doubling the mass doubles it, doubling the speed makes it four times bigger.",
    },
    {
      id: "sci.energy.potential",
      title: "Gravitational potential energy",
      topic: "sci.energy",
      ages: [11, 14],
      prerequisites: ["sci.energy.kinetic"],
      objective: "Relate stored energy to height with GPE = m × g × h (g rounded to 10 N/kg), and predict how high a coaster car can climb when energy changes between height and movement, with and without friction.",
    },
    {
      id: "sci.force.interactions",
      title: "Forces in collisions",
      topic: "sci.force",
      ages: [12, 14],
      prerequisites: [],
      objective: "Explain that in a collision the two objects push on each other with equal and opposite forces (Newton's third law), and use a = F ÷ m to predict that the lighter object's speed changes more.",
    },
    {
      id: "sci.energy.conserve",
      title: "Conservation of energy",
      topic: "sci.energy",
      ages: [12, 14],
      prerequisites: ["sci.energy.potential"],
      objective: "Track energy through stores (gravitational potential, kinetic, thermal, elastic) and transfers: the total stays the same, and friction transfers energy to the surroundings as heat rather than using it up.",
    },
    {
      id: "sci.chem.particles",
      title: "Particle model",
      topic: "sci.chem",
      ages: [10, 13],
      prerequisites: [],
      objective: "Model solids, liquids, gases and solutions as particles: they move, spread out or pack together, but never grow, shrink or vanish.",
    },
    {
      id: "sci.chem.change",
      title: "Chemical and physical change",
      topic: "sci.chem",
      ages: [11, 14],
      prerequisites: ["sci.chem.particles"],
      objective: "Use evidence (gas, new colour and smell together, can't be undone, a new substance) to tell chemical from physical change, and use conservation of mass in closed and open containers.",
    },
  ],
  worlds: [
    {
      id: "coaster-park",
      subject: "sci",
      topic: "sci.energy",
      skills: ["sci.energy.potential", "sci.energy.kinetic", "sci.force.interactions", "sci.energy.conserve", "sci.chem.change", "sci.chem.particles"],
      ages: [12, 14],
      maxLevel: 8,
      title: "Dabble's Coaster Park",
      gameType: "physics and chemistry review game",
      blurb: "Help Dabble check every ride at Thrill Ridge Park with energy, forces and chemistry before opening day.",
      parentDescription:
        "A physics review of a fictional theme park with five inner games. Children calculate gravitational potential energy (m × g × h) and kinetic energy (½ × m × v²), predict whether a coaster car clears the next crest with friction losses, set mass and speed dials to multiply kinetic energy, explain equal and opposite forces in bumper-car collisions, follow energy through stores in the brake zone without it being used up, and tell chemical from physical changes at the candy-floss stall with evidence tables, particle pictures and conservation of mass. Every round ends with ordering the coaster's hills so the car clears every crest. The physics is simplified and labelled: g rounded to 10 N/kg and made-up friction rates. Nobody is asked to heat or mix anything. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["dabble", "brix", "zephy"],
      load: () => import("../../../games/coaster-park/CoasterPark"),
      loadDefinition: () => import("../../../games/coaster-park/definition").then((m) => m.coasterPark),
      voice: "src/games/coaster-park/voice.json",
    },
  ],
};

export default pack;
