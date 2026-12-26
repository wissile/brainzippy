import type { ContentPack } from "../../types";

/**
 * Snug's Two-Sides Bridge (ages 6–9): the third stop of the Feelings journey ("Understand feelings with Snug", Calm
 * Cove), after Feelings Garden (4–7) and before Treehouse Talks (9–12). Host Snug (packs/library-hosts), helper Hoot,
 * with Zuzu and Gloop on the two banks of Wobble Creek and Bobbo, Puff and Rumble in the scenes (core-math). Metadata
 * only: game code and data load lazily. Pedagogy: docs/worlds/two-sides-bridge.md; plan:
 * docs/curriculum/social-emotional.md J2, registry plan J5, safety rules J6.
 *
 * Declared here (J5: each topic and skill once, in the lowest-age pack that uses it):
 *  - topics `sel.talk` "Talking and listening" and `sel.help` "Getting help";
 *  - skills `sel.talk.listen` (ages 6–11; Treehouse Talks lists it again), `sel.talk.apology` (6–10, after
 *    `sel.kind.notice`) and `sel.help.ask` (6–12; Summit Camp's `sel.help.peer` builds on it).
 * Reused, not redeclared: `sel.feel.more`, `sel.persp.two-sides`, `sel.kind.notice` (library-sel).
 *
 * Integration (main agent, J5): library-sel's `sel.feel.more` should take `sel.feel.basic` as its prerequisite instead
 * of `sel.feel.body` (body clues end at 7, which would lock this world for a new 6- or 7-year-old on day one).
 */
const pack: ContentPack = {
  id: "two-sides-bridge",
  title: "Feelings: Snug's Two-Sides Bridge (ages 6–9)",
  topics: [
    { id: "sel.talk", subject: "sel", title: "Talking and listening", description: "Showing you are listening, asking a good follow-up question, and giving a real apology (CASEL: relationship skills)." },
    { id: "sel.help", subject: "sel", title: "Getting help", description: "Knowing which problems to try first, when to ask for help, and when to tell a trusted grown-up right away (CASEL: relationship skills)." },
  ],
  skills: [
    {
      id: "sel.talk.listen",
      title: "Listening",
      topic: "sel.talk",
      ages: [6, 11],
      prerequisites: [],
      objective: "Tell what listening looks like (paying attention and letting the friend finish; eye contact is never required) and choose a follow-up question that helps a friend tell more.",
    },
    {
      id: "sel.talk.apology",
      title: "A real sorry",
      topic: "sel.talk",
      ages: [6, 10],
      prerequisites: ["sel.kind.notice"],
      objective: "Choose a real apology that says sorry, says what happened and offers to make it right, and find the part a sorry is missing.",
    },
    {
      id: "sel.help.ask",
      title: "When and whom to ask for help",
      topic: "sel.help",
      ages: [6, 12],
      prerequisites: [],
      objective: "Sort problems into ones to try first, ones to ask for help with, and ones to tell a trusted grown-up right away (someone hurt, lost or unsafe), and tell another grown-up if the first one can't help.",
    },
  ],
  worlds: [
    {
      id: "two-sides-bridge",
      subject: "sel",
      topic: "sel.persp",
      skills: ["sel.feel.more", "sel.persp.two-sides", "sel.kind.notice", "sel.talk.listen", "sel.talk.apology", "sel.help.ask"],
      ages: [6, 9],
      maxLevel: 11,
      title: "Snug's Two-Sides Bridge",
      gameType: "feelings game",
      blurb: "Help Snug build a bridge across Wobble Creek by understanding how each friend feels!",
      parentDescription:
        "Zuzu and Gloop live on opposite banks of Wobble Creek, and every time a child understands how a friend might feel, Snug and Hoot lay a plank of the bridge. Short, everyday stories at the creek, the club hut, the fair and the camp (never at home) practise finer feeling words (proud, excited, disappointed, then frustrated, nervous and lonely, and two feelings at once), how the same event can feel different to two friends, a joke that felt different to each friend, what could help each friend, what listening looks like and a good follow-up question, a real sorry (one useful way: say sorry, say what happened and try to make it right), and when to try first, ask for help, or tell a trusted grown-up right away (one useful way to sort problems), and to tell another grown-up if the first one can't help. Several feelings are accepted where they fit, and a choice that doesn't fit gets a gentle question, never a wrong sound. Everything is spoken and captioned, and nothing is timed. It practices feeling words, seeing both sides, listening, apologizing and asking for help through stories; it is not therapy or assessment. Try this together: talk about which grown-ups your child could go to for help, and that if one grown-up can't help, they can tell another.",
      characters: ["snug", "hoot", "zuzu", "gloop", "bobbo", "puff", "rumble"],
      load: () => import("../../../games/two-sides-bridge/TwoSidesBridge"),
      loadDefinition: () => import("../../../games/two-sides-bridge/definition").then((m) => m.twoSidesBridge),
      voice: "src/games/two-sides-bridge/voice.json",
    },
  ],
};

export default pack;
