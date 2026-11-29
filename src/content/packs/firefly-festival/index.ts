import type { ContentPack } from "../../types";

/**
 * Toggle's Firefly Festival (ages 10–12): the middle stop of the Coding journey (Code Garden, host Toggle; helper
 * Fenn, cameo Rumble). Plan: JOURNEYS_PLAN §2 C2 · curriculum docs/curriculum/computer-science.md §2 (spec skills,
 * CSTA codes) · world doc docs/worlds/firefly-festival.md.
 *
 * Declares the topics `cs.cond`, `cs.data` and `cs.var` and the five spec skills as written in computer-science.md
 * (ids, ages, objectives): cs.cond.events, cs.cond.if-else, cs.debug.test, cs.data.encode, cs.var.counter. The world
 * also practises cs.loop.repeat and cs.loop.debug (packs/library-cs).
 * Prerequisites: cs.cond.events → cs.loop.debug (JOURNEYS_PLAN), cs.cond.if-else → cs.cond.events,
 * cs.debug.test → cs.cond.if-else, cs.var.counter → cs.loop.repeat. Every one of them is taught in THIS world
 * (cs.loop.debug by the Firefly Dance "fix" items), so the daily planner never keeps the world shut for a child who
 * starts here at 10–12 (unit-tested: a new 9–11 and 12–14 child's plan opens it; the path starts here at 11 and 12).
 * Shared ids: this pack is the single declaration of the `cs.cond`, `cs.data` and `cs.var` topics and of
 * cs.var.counter / cs.cond.if-else (Arcade Workshop, 12–14, declares only cs.game, cs.ai and cs.text). Arcade
 * Workshop's planned prerequisites (cs.var.counter, cs.cond.if-else → cs.game.events) can point here at integration.
 * Metadata only — game code and data load lazily.
 */
const pack: ContentPack = {
  id: "firefly-festival",
  title: "Coding: Toggle's Firefly Festival (ages 10–12)",
  topics: [
    { id: "cs.cond", subject: "cs", title: "Conditionals and events", description: "Scripts that start when an event happens, and if / else rules that choose one action from a sensed value." },
    { id: "cs.data", subject: "cs", title: "Representing data", description: "Numbers and symbols that encode pictures, and decoding them back." },
    { id: "cs.var", subject: "cs", title: "Variables", description: "Variables that count, keep score, reset and store a value." },
  ],
  skills: [
    { id: "cs.cond.events", title: "Events start scripts", topic: "cs.cond", ages: [7, 9], prerequisites: ["cs.loop.debug"], objective: "Start actions when an event happens, and predict which scripts run and in what order." },
    { id: "cs.cond.if-else", title: "If and else", topic: "cs.cond", ages: [8, 10], prerequisites: ["cs.cond.events"], objective: "Choose actions with if / else (and else-if) on a sensed value, knowing that exactly one branch runs." },
    { id: "cs.debug.test", title: "Tests that catch bugs", topic: "cs.debug", ages: [9, 10], prerequisites: ["cs.cond.if-else"], objective: "Pick test cases that reveal a bug, and check a fix against every test." },
    { id: "cs.data.encode", title: "Pictures as numbers", topic: "cs.data", ages: [7, 10], prerequisites: [], objective: "Represent a picture with numbers (1s and 0s, run-length codes) and decode it back." },
    { id: "cs.var.counter", title: "Counting with a variable", topic: "cs.var", ages: [10, 12], prerequisites: ["cs.loop.repeat"], objective: "Use a variable to count, reset and keep a value, and trace what it holds." },
  ],
  worlds: [
    {
      id: "firefly-festival",
      subject: "cs",
      topic: "cs.cond",
      skills: ["cs.loop.repeat", "cs.loop.debug", "cs.cond.events", "cs.cond.if-else", "cs.debug.test", "cs.data.encode", "cs.var.counter"],
      ages: [10, 12],
      maxLevel: 8,
      title: "Toggle's Firefly Festival",
      gameType: "coding game",
      blurb: "Program the fireflies, the fruit sorter, the lanterns and the gate counter for Toggle's night festival!",
      parentDescription:
        "Five block-coding puzzles at a night festival for 10- to 12-year-olds. Children set and build repeat blocks so a firefly's blinks match a cue card, and fix a dance with a wrong count or block; predict which event scripts run when something happens (and in what order), then put event hats on fireflies so a show plays; trace and build if / else and else-if rules that sort fruit by colour or weight; light pixel lanterns from rows of 1s and 0s and from run-length codes, and write a row's code; and trace a gate counter that counts, resets and stores values. Each round ends with Bug Patrol: choose the test that catches a bug in the fruit sorter, or the fix that passes every test. Every program really runs on screen, so any program that works is accepted. Answers are never timed; a first miss gets a hint about the likely mix-up and a second miss shows a worked example. No typing of real code and no internet are needed.",
      characters: ["toggle", "fenn", "rumble"],
      load: () => import("../../../games/firefly-festival/FireflyFestival"),
      loadDefinition: () => import("../../../games/firefly-festival/definition").then((m) => m.fireflyFestival),
      voice: "src/games/firefly-festival/voice.json",
    },
  ],
};

export default pack;
