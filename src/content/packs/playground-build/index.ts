import type { ContentPack } from "../../types";

/**
 * Brix's Playground Build (ages 5–8): the second stop of the Engineering journey ("Build like an engineer with Brix",
 * Build Yard). Host Brix (packs/library-hosts), helper Rumble, cameos Puff and Bobbo (core-math). Metadata only — game
 * code and data load lazily. Pedagogy: docs/worlds/playground-build.md; plan: docs/curriculum/engineering.md J2, J4.
 *
 * Skills declared here (J4): `engr.design.compare`, `engr.machine.lever`, `engr.machine.ramp-pulley`,
 * `engr.machine.wheel`. Reused: `engr.design.criteria` and `engr.design.iterate` (library-engr, widened in J4 to 5–10
 * and 5–12) and `engr.design.problem` (block-builders). Topic `engr.machine` is declared in block-builders (the
 * lowest-age pack); this world reuses it.
 *
 * TEMPORARY STUBS (integration: delete this block once packs/block-builders is merged). Block Builders, built in
 * parallel on another branch, declares the topic `engr.machine` and the skills `engr.design.problem` and
 * `engr.machine.roll-slide` (the prerequisite of `engr.machine.wheel`). They are declared here only so this branch's
 * registry checks pass on their own; the values match J4 exactly.
 */
const STUB_TOPICS: ContentPack["topics"] = [
  { id: "engr.machine", subject: "engr", title: "Simple machines", description: "Rolling, sliding and stacking, levers and seesaws, ramps, pulleys and wheels." },
];
const STUB_SKILLS: ContentPack["skills"] = [
  { id: "engr.design.problem", title: "What's the problem?", topic: "engr.design", ages: [3, 8], prerequisites: [], objective: "Say what problem a design must solve: who needs help, and what is wrong." },
  { id: "engr.machine.roll-slide", title: "Roll, stack or slide", topic: "engr.machine", ages: [3, 6], prerequisites: [], objective: "Predict whether a shape rolls, stacks or slides." },
];

const pack: ContentPack = {
  id: "playground-build",
  title: "Engineering: Brix's Playground Build (ages 5–8)",
  topics: [...(STUB_TOPICS ?? [])],
  skills: [
    ...(STUB_SKILLS ?? []),
    {
      id: "engr.design.compare",
      title: "Compare designs",
      topic: "engr.design",
      ages: [5, 8],
      prerequisites: ["engr.design.criteria"],
      objective: "Compare plans against a list of rules, and compare tested builds by their results to find strengths and weak points.",
    },
    {
      id: "engr.machine.lever",
      title: "Levers and seesaws",
      topic: "engr.machine",
      ages: [5, 8],
      prerequisites: [],
      objective: "Predict how a seesaw tips and where to sit or put the pivot to lift a load: farther from the pivot gives a bigger push.",
    },
    {
      id: "engr.machine.ramp-pulley",
      title: "Ramps and pulleys",
      topic: "engr.machine",
      ages: [5, 8],
      prerequisites: [],
      objective: "Choose a gentler ramp for a smaller push (over a longer way), say which slide is quickest, and pull down on a pulley rope to lift a load.",
    },
    {
      id: "engr.machine.wheel",
      title: "Wheels make it easier",
      topic: "engr.machine",
      ages: [5, 8],
      prerequisites: ["engr.machine.roll-slide"],
      objective: "Put heavy things on round wheels or rollers: they roll instead of rubbing along the ground.",
    },
  ],
  worlds: [
    {
      id: "playground-build",
      subject: "engr",
      topic: "engr.design",
      skills: ["engr.design.problem", "engr.design.criteria", "engr.design.compare", "engr.design.iterate", "engr.machine.lever", "engr.machine.ramp-pulley", "engr.machine.wheel"],
      ages: [5, 8],
      maxLevel: 7,
      title: "Brix's Playground Build",
      gameType: "engineering design game",
      blurb: "Plan a new playground with Brix, test it with Rumble, and fix the weak part!",
      parentDescription:
        "The old playground is worn out, and Puff and Bobbo have made a wish list. Five small games for 5- to 8-year-olds: say what the problem is in a picture (the bench is too hot, rain fills the sandbox); check a plan against a short list of rules (\"must seat 3 friends\", \"no more than 7 planks\") and find the rule it breaks; pick the plan that follows every rule (the biggest, fanciest plan is not always the one) and read test results to see which build did better and which part is the weak point; predict seesaws (sitting farther from the middle pushes down more, and a log closer to a load makes it easier to lift); and compare ramps, slides, pulleys and wheels (one fixed pulley doesn't make a bucket lighter: it lets you pull down instead of carrying the bucket up a ladder). Each round ends on Test Day: one part failed, so fix just that part instead of starting over. Everything is spoken and captioned, and nothing is timed; a wrong answer brings a hint about that mistake, and a second shows the answer. All weights, pushes and plank counts are game numbers chosen to show an idea; real playgrounds are designed by engineers using real measurements.",
      characters: ["brix", "rumble", "puff", "bobbo"],
      load: () => import("../../../games/playground-build/PlaygroundBuild"),
      loadDefinition: () => import("../../../games/playground-build/definition").then((m) => m.playgroundBuild),
      voice: "src/games/playground-build/voice.json",
    },
  ],
};

export default pack;
