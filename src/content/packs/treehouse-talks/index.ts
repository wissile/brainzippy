import type { ContentPack } from "../../types";

/**
 * Snug's Treehouse Talks (ages 9–12), the 9–12 stop of the Feelings journey (Calm Cove, host Snug). Plan:
 * docs/curriculum/social-emotional.md §J3 (world) and §J5 (registry) · world doc docs/worlds/treehouse-talks.md.
 * Skill practice through stories with the Critter Crew; not therapy or assessment.
 *
 * Declares (§J5, "Declared in: treehouse-talks") three new topics, sel.conflict, sel.persist and sel.decide, and four
 * skills. Outside prerequisites end at age 8, so a new 9-, 10- or 11-year-old can play on day one (unit-tested):
 *   sel.talk.i-statement    → sel.feel.more (library-sel, 6–8)
 *   sel.conflict.steps      → sel.talk.i-statement (this world), sel.calm.strategy (library-sel, 4–8; 3–8 after J5)
 *   sel.persist.strategy    → sel.calm.strategy
 *   sel.decide.consequence  → none (J5: sel.persp.two-sides deliberately not linked)
 * It also lists sel.talk.listen (declared by packs/two-sides-bridge, J5) in its skills.
 */
const pack: ContentPack = {
  id: "treehouse-talks",
  title: "Snug's Treehouse Talks (feelings, ages 9–12)",
  topics: [
    { id: "sel.conflict", subject: "sel", title: "Solving disagreements", description: "Talk-it-out steps and fair ideas that meet both people's needs (CASEL: relationship skills, responsible decision-making)." },
    { id: "sel.persist", subject: "sel", title: "Keeping going", description: "Strategies for when something is hard: change the way, not the goal (CASEL: self-management)." },
    { id: "sel.decide", subject: "sel", title: "Thinking through choices", description: "Who a choice affects, and when (CASEL: responsible decision-making)." },
    // ---- TEMPORARY STUB (remove at integration): declared by packs/two-sides-bridge per J5; here only so this
    // branch's registry checks pass on its own. Exact J5 id, title and ages.
    { id: "sel.talk", subject: "sel", title: "Talking and listening", description: "Listening, I-statements and saying sorry (CASEL: relationship skills)." },
    // ---- end TEMPORARY STUB
  ],
  skills: [
    {
      id: "sel.talk.i-statement",
      title: "I-statements",
      topic: "sel.talk",
      ages: [8, 12],
      prerequisites: ["sel.feel.more"],
      objective: "Tell an I-statement from blaming, name-calling, sarcasm and threats, and build one from a feeling word, what happened and a request.",
    },
    {
      id: "sel.conflict.steps",
      title: "Talk-it-out steps",
      topic: "sel.conflict",
      ages: [9, 12],
      prerequisites: ["sel.talk.i-statement", "sel.calm.strategy"],
      objective: "Use the talk-it-out steps (cool down, say what you need, say back what you heard, think of ideas together, choose a fair one) and pick an idea that meets both people's needs.",
    },
    {
      id: "sel.persist.strategy",
      title: "Strategies when stuck",
      topic: "sel.persist",
      ages: [8, 14],
      prerequisites: ["sel.calm.strategy"],
      objective: "When the same way keeps not working, choose a new strategy (break it into parts, try a different way, ask how someone else did it, take a short break), and plan a project's steps in an order that works.",
    },
    {
      id: "sel.decide.consequence",
      title: "Consequences for me and others",
      topic: "sel.decide",
      ages: [9, 12],
      prerequisites: [],
      objective: "Sort the consequences of an everyday choice by who they affect (the chooser or others) and when (today or another day).",
    },
    // ---- TEMPORARY STUB (remove at integration): declared by packs/two-sides-bridge per J5 (ages 6–11, no prerequisite).
    {
      id: "sel.talk.listen",
      title: "Listening",
      topic: "sel.talk",
      ages: [6, 11],
      prerequisites: [],
      objective: "Show listening by waiting, asking a follow-up question and saying back what someone said.",
    },
    // ---- end TEMPORARY STUB
  ],
  worlds: [
    {
      id: "treehouse-talks",
      subject: "sel",
      topic: "sel.conflict",
      skills: ["sel.talk.i-statement", "sel.talk.listen", "sel.conflict.steps", "sel.persist.strategy", "sel.decide.consequence"],
      ages: [9, 12],
      maxLevel: 9,
      title: "Snug's Treehouse Talks",
      gameType: "feelings game",
      blurb: "Chair the Treehouse Council with Snug: help friends say what they need, listen, and find fair ideas.",
      parentDescription:
        "Bobbo wants the treehouse for a puppet show and Zuzu wants it for her word club, so Snug starts a Treehouse Council and your child is the chair. Through short, everyday stories with the Critter Crew (a shared bike, band practice, a club garden, a camp trail) children practise choosing an I-statement instead of blame, sarcasm or a threat, and build one from a feeling, what happened and a request. They pick the words that show a friend was heard, follow a five-step talk-it-out poster, and choose ideas that meet both friends' needs. Later cases ask what to try when a project keeps going wrong, how to plan a project's steps, and who a choice affects, today and on another day. The steps are a common classroom model, not the only right way. A less helpful choice gets a gentle question, then a worked example. It practises I-statements, listening, talk-it-out steps, strategies for when something's hard and thinking about consequences through stories; it is not therapy or assessment. One thing to try together: take turns saying back what the other person said before answering.",
      characters: ["snug", "rumble", "bobbo", "zuzu", "gloop", "hoot", "puff"],
      load: () => import("../../../games/treehouse-talks/TreehouseTalks"),
      loadDefinition: () => import("../../../games/treehouse-talks/definition").then((m) => m.treehouseTalks),
      voice: "src/games/treehouse-talks/voice.json",
    },
  ],
};

export default pack;
