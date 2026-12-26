import type { ContentPack } from "../../types";

/**
 * Snug's Summit Camp (ages 12–14): the oldest stop of the Feelings journey ("Understand feelings with Snug", Calm Cove,
 * library-sel). Host Snug (packs/library-hosts), helper Hoot, the whole Critter Crew as the expedition team. Metadata
 * only; game code and data load lazily. Plan: docs/curriculum/social-emotional.md §J4 (world), §J5 (registry), §J6
 * (safety rules) · world doc docs/worlds/summit-camp.md. Skill practice through a fictional camping trip: not therapy
 * or assessment, and nothing asks about the learner's own life.
 *
 * Declares (§J5, "Declared in: summit-camp") the topic `sel.team` and five skills. Reused: `sel.persist.strategy`
 * (declared in treehouse-talks, widened to 8–14). Outside prerequisites all end at age 12 or below, so a new 12–14 child
 * can play on day one: persp.two-sides (6–10), calm.strategy (3–8), conflict.steps (9–12), help.ask (6–12).
 */
const pack: ContentPack = {
  id: "summit-camp",
  title: "Feelings: Snug's Summit Camp (ages 12–14)",
  topics: [
    { id: "sel.team", subject: "sel", title: "Teamwork", description: "Using everyone's strengths and making room for every voice (CASEL: relationship skills)." },
    // ---- TEMPORARY STUB (remove when packs/two-sides-bridge and packs/treehouse-talks merge; they declare these, §J5) ----
    { id: "sel.help", subject: "sel", title: "Getting help", description: "Knowing when and whom to ask for help (CASEL: self-management, relationship skills)." },
    { id: "sel.persist", subject: "sel", title: "Keeping going", description: "Strategies when something is hard (CASEL: self-management)." },
    { id: "sel.decide", subject: "sel", title: "Thinking through choices", description: "Consequences for self and others, and fair choices (CASEL: responsible decision-making)." },
    { id: "sel.conflict", subject: "sel", title: "Solving disagreements", description: "Talk-it-out steps for a disagreement (CASEL: relationship skills, responsible decision-making)." },
    // ---- END TEMPORARY STUB ----
  ],
  skills: [
    {
      id: "sel.team.roles",
      title: "Team roles and strengths",
      topic: "sel.team",
      ages: [11, 14],
      prerequisites: [],
      objective: "Match tasks to teammates' stated strengths, and make room for a quiet teammate without putting them on the spot.",
    },
    {
      id: "sel.persp.tone",
      title: "How a message might land",
      topic: "sel.persp",
      ages: [11, 14],
      prerequisites: ["sel.persp.two-sides"],
      objective: "See that a short message can be read more than one way, and choose a clear, kind version of a message.",
    },
    {
      id: "sel.calm.stress",
      title: "Handling everyday stress",
      topic: "sel.calm",
      ages: [11, 14],
      prerequisites: ["sel.calm.strategy"],
      objective: "Recognise body signs of everyday stress as the body getting ready for something big, and choose a helpful step.",
    },
    {
      id: "sel.decide.pressure",
      title: "Saying no to pressure",
      topic: "sel.decide",
      ages: [11, 14],
      prerequisites: ["sel.conflict.steps"],
      objective: "Say no to mild pressure while keeping the friendship, and not join in with a photo someone didn't agree to.",
    },
    {
      id: "sel.help.peer",
      title: "Helping a friend get help",
      topic: "sel.help",
      ages: [11, 14],
      prerequisites: ["sel.help.ask"],
      objective: "Judge which problems to sort out alone, talk over with a friend or take to a trusted adult, and help a friend whose secret is about being unsafe get to a trusted adult.",
    },
    // ---- TEMPORARY STUB (remove when packs/two-sides-bridge and packs/treehouse-talks merge; they declare these, §J5) ----
    {
      id: "sel.help.ask",
      title: "When and whom to ask for help",
      topic: "sel.help",
      ages: [6, 12],
      prerequisites: [],
      objective: "Recognise when to ask a trusted adult for help and how.",
    },
    {
      id: "sel.conflict.steps",
      title: "Talk-it-out steps",
      topic: "sel.conflict",
      ages: [9, 12],
      prerequisites: [],
      objective: "Use steps to solve a disagreement: calm, tell, listen, ideas, choose.",
    },
    {
      id: "sel.persist.strategy",
      title: "Strategies when stuck",
      topic: "sel.persist",
      ages: [8, 14],
      prerequisites: ["sel.calm.strategy"],
      objective: "Pick a strategy when stuck (break it up, try another way, ask), and plan the steps of a bigger task.",
    },
    // ---- END TEMPORARY STUB ----
  ],
  worlds: [
    {
      id: "summit-camp",
      subject: "sel",
      topic: "sel.team",
      skills: ["sel.team.roles", "sel.persp.tone", "sel.calm.stress", "sel.persist.strategy", "sel.decide.pressure", "sel.help.peer"],
      ages: [12, 14],
      maxLevel: 11,
      title: "Snug's Summit Camp",
      gameType: "feelings and teamwork game",
      blurb: "Plan a three-day climb with Snug and the Crew: share the jobs, read the camp chat, and get the whole team to the summit.",
      parentDescription:
        "A fictional three-day camping trip with Snug and the Critter Crew, for 12- to 14-year-olds. It practises teamwork (matching jobs to strengths and making room for a quiet teammate), reading how a short message might land and choosing a clearer, kinder one, noticing body signs of everyday stress and picking a helpful step, planning in order and changing a plan safely after a setback, saying no to mild pressure while keeping the friendship (including not joining in with a photo someone didn't agree to), and knowing which problems to sort out alone, talk over with a friend, or take to a trusted adult. A friend's secret about being unsafe always goes to a trusted adult. The chat is a made-up picture: nothing can be typed or sent, and there are no real apps. A first miss brings a hint about that choice; a second shows the answer. This world practises these skills through stories; it is not therapy or assessment, and it never asks about your child's own feelings or life. If you're worried about your child, talk to their doctor or school counselor.",
      characters: ["snug", "hoot", "zuzu", "bobbo", "gloop", "puff", "rumble"],
      load: () => import("../../../games/summit-camp/SummitCamp"),
      loadDefinition: () => import("../../../games/summit-camp/definition").then((m) => m.summitCamp),
      voice: "src/games/summit-camp/voice.json",
    },
  ],
};

export default pack;
