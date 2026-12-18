import type { ContentPack } from "../../types";

/**
 * Brix's Block Builders (ages 3–5): the first stop of the Engineering journey ("Build like an engineer with Brix",
 * Build Yard). Host Brix (packs/library-hosts), helper Gloop, friends with problems Bobbo, Puff, Hoot, Rumble and Zuzu
 * (core-math). Metadata only. Pedagogy: docs/worlds/block-builders.md; spec: docs/curriculum/engineering.md §J1.
 *
 * Declared here (docs/curriculum/engineering.md §J4: the lowest-age pack holds a shared declaration):
 *  - topic `engr.machine` "Simple machines" (Playground Build reuses it);
 *  - skills `engr.struct.stable`, `engr.machine.roll-slide` and `engr.design.problem` (Playground Build reuses the last).
 * Reused, not redeclared: topic `engr.struct` (library-engr) and skill `sci.matter.properties` (packs/splash-lab).
 * No prerequisites: this is the journey's first stop, so the daily planner never locks it.
 *
 * Integration (main agent): library `engr` is ages 7–14 until §J4 widens it to 3–14; until then checkRegistry reports
 * "world block-builders: ages 3–5 must sit inside library engr ages 7–14".
 */
const pack: ContentPack = {
  id: "block-builders",
  title: "Engineering: Brix's Block Builders (ages 3–5)",
  topics: [
    { id: "engr.machine", subject: "engr", title: "Simple machines", description: "Rolling, sliding and stacking shapes, wheels, levers, ramps and pulleys: how simple shapes and machines make jobs easier." },
  ],
  skills: [
    {
      id: "engr.struct.stable",
      title: "Towers that stay up",
      topic: "engr.struct",
      ages: [3, 5],
      prerequisites: [],
      objective: "Build and choose towers that stay up when the board wobbles: big, flat and wide pieces at the bottom, small ones on top, nothing round underneath.",
    },
    {
      id: "engr.machine.roll-slide",
      title: "Roll, stack or slide",
      topic: "engr.machine",
      ages: [3, 6],
      prerequisites: [],
      objective: "Tell which shapes roll (curved where they touch) and which have flat sides that stack and slide, including the same can lying down and standing up.",
    },
    {
      id: "engr.design.problem",
      title: "What's the problem?",
      topic: "engr.design",
      ages: [3, 8],
      prerequisites: [],
      objective: "Say what a friend's problem is from the situation, and choose a build that solves it.",
    },
  ],
  worlds: [
    {
      id: "block-builders",
      subject: "engr",
      topic: "engr.struct",
      skills: ["engr.struct.stable", "engr.machine.roll-slide", "sci.matter.properties", "engr.design.problem"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Brix's Block Builders",
      gameType: "early engineering game",
      blurb: "Build Block Town with Brix and Gloop before the toy train arrives!",
      parentDescription:
        "The toy train is coming to Block Town, a made-up town of big, soft foam blocks on a play mat, and nothing is built yet. Four small games for 3- to 5-year-olds: choose and build towers that stay up when Brix's Wobble Board tips a little (big, flat and wide at the bottom, small on top, nothing round underneath); tell which things roll and which have flat sides that stack and slide; pick the right stuff for a job (waterproof for a roof, hard for a wall, soft for a cushion); and say what a friend's problem is, then choose the build that fixes it. Each round ends with Train Day: the child builds the train car and it does a lap of Block Town. Everything is spoken and picture-based and nothing is timed; a wrong answer is tested on screen (a tower tumbles onto the soft mat), a clue follows, and a second miss shows the answer. Simplified for young children: the blocks are one foam material, so bigger means heavier, and the Wobble Board's tilt is a game test, not real engineering data. All building is virtual.",
      characters: ["brix", "gloop", "bobbo", "puff", "hoot", "rumble", "zuzu"],
      load: () => import("../../../games/block-builders/BlockBuilders"),
      loadDefinition: () => import("../../../games/block-builders/definition").then((m) => m.blockBuilders),
      voice: "src/games/block-builders/voice.json",
    },
  ],
};

export default pack;
