import type { ContentPack } from "../../types";

/**
 * Dabble's Splash Lab (ages 3–5): the first stop of the Science journey ("Experiment like a scientist with Dabble",
 * Fizz Lab). Host Dabble (packs/library-hosts), helper Gloop, cameo Bobbo. The `sci` library only had `sci.force`, so
 * this pack adds the `sci.matter` topic, the two spec skills from docs/curriculum/science.md that this world is the
 * first to teach (`sci.force.push-pull`, `sci.matter.properties`, registered with the spec's objective; their age
 * range starts at 3 because this world starts there) and two new early-years skills (`sci.matter.float`,
 * `sci.matter.heat`). No prerequisites: nothing earlier teaches them, and a prerequisite no world teaches would lock
 * the journey's first stop in the daily planner. Metadata only. Pedagogy: docs/worlds/splash-lab.md.
 */
const pack: ContentPack = {
  id: "splash-lab",
  title: "Science: Dabble's Splash Lab (ages 3–5)",
  topics: [
    {
      id: "sci.matter",
      subject: "sci",
      title: "Materials and matter",
      description: "What things are made of and what that means: floating and sinking, waterproof materials, melting and freezing, changes that can and can't be undone, and later particles and changes of state.",
    },
  ],
  skills: [
    {
      id: "sci.matter.float",
      title: "Floating and sinking",
      topic: "sci.matter",
      ages: [3, 6],
      prerequisites: [],
      objective: "Predict, then test, whether a solid object floats or sinks in water, using what it is made of rather than its size.",
    },
    {
      id: "sci.force.push-pull",
      title: "Pushes and pulls",
      topic: "sci.force",
      ages: [3, 8],
      prerequisites: [],
      objective: "Predict that a stronger push or pull makes a bigger change in motion, and that a heavier object needs a bigger push to move the same distance.",
    },
    {
      id: "sci.matter.properties",
      title: "Materials for a job",
      topic: "sci.matter",
      ages: [3, 7],
      prerequisites: [],
      objective: "Sort materials by properties (hard, bendy, waterproof) and pick one for a job.",
    },
    {
      id: "sci.matter.heat",
      title: "Sunshine warms things",
      topic: "sci.matter",
      ages: [3, 6],
      prerequisites: [],
      objective: "Observe that sunlight warms things: ice melts faster in the sun than in the shade, and melting goes from frozen to dripping to a puddle.",
    },
  ],
  worlds: [
    {
      id: "splash-lab",
      subject: "sci",
      topic: "sci.matter",
      skills: ["sci.matter.float", "sci.force.push-pull", "sci.matter.properties", "sci.matter.heat"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Dabble's Splash Lab",
      gameType: "early science game",
      blurb: "Guess, splash and see with Dabble: will it float? Which push wins? Which hat keeps Bobbo dry?",
      parentDescription:
        "Four small experiments in one water lab for 3- to 5-year-olds. Children guess whether a thing will float or sink, then watch it drop into the tank, and later sort things into a float tub and a sink tub (including a big log that floats and small things that sink); predict which of two toy boats goes farther with a soft or a hard push, and pick the push that stops a boat at a flag; choose a rain hat made of a material that keeps Bobbo dry and test it under a rain cloud; and say which ice pop melts first, in the sun or the shade, then put melting in order. The round ends with a parade check: a boat that floats and has a roof that keeps the rain out. Everything is spoken and picture-based, nothing is timed, and a wrong guess simply shows what really happens, followed by a hint and then a worked answer. The game uses only solid everyday things in plain water, and \"it's made of wood, and wood floats\" is a simplification (density comes later). Trying it at home? Water play needs a grown-up right there the whole time.",
      characters: ["dabble", "gloop", "bobbo"],
      load: () => import("../../../games/splash-lab/SplashLab"),
      loadDefinition: () => import("../../../games/splash-lab/definition").then((m) => m.splashLab),
      voice: "src/games/splash-lab/voice.json",
    },
  ],
};

export default pack;
