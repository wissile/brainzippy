import type { ContentPack } from "../../types";

/**
 * Snug's Sandcastle Day (ages 3–5): the first stop of the Feelings journey ("Understand feelings with Snug", library
 * `sel`, Calm Cove). Host Snug (packs/library-hosts), helper Rumble, with the whole Critter Crew as the friends. Metadata
 * only — game code and data load lazily. Pedagogy: docs/worlds/sandcastle-day.md; plan: docs/curriculum/social-emotional.md
 * J1, J5 and J6 (safety rules).
 *
 * Declared here (J5: the lowest-age pack that uses them): topic `sel.friend`, skills `sel.friend.share` and
 * `sel.friend.join` (ages 3–7, no prerequisites). Reused from library-sel: `sel.feel.basic` and `sel.calm.strategy`
 * (J5 widens them to 3–6 and 3–8 and the library to 3–14; until the main agent makes that change, checkRegistry reports
 * "world sandcastle-day: ages 3–5 must sit inside library sel ages 4–12").
 */
const pack: ContentPack = {
  id: "sandcastle-day",
  title: "Feelings: Snug's Sandcastle Day (ages 3–5)",
  topics: [
    { id: "sel.friend", subject: "sel", title: "Friendship skills", description: "Taking turns, sharing fairly, joining in and including others (CASEL: relationship skills)." },
  ],
  skills: [
    {
      id: "sel.friend.share",
      title: "Taking turns and sharing",
      topic: "sel.friend",
      ages: [3, 7],
      prerequisites: [],
      objective: "Find whose turn is next in a line, give one snack to each friend, and share one special thing by taking turns or playing together.",
    },
    {
      id: "sel.friend.join",
      title: "Joining in and including",
      topic: "sel.friend",
      ages: [3, 7],
      prerequisites: [],
      objective: "Choose a friendly way to join a game (ask, don't grab), say no kindly, and invite a friend who is on their own.",
    },
  ],
  worlds: [
    {
      id: "sandcastle-day",
      subject: "sel",
      topic: "sel.friend",
      skills: ["sel.feel.basic", "sel.friend.share", "sel.friend.join", "sel.calm.strategy"],
      ages: [3, 5],
      maxLevel: 9,
      title: "Snug's Sandcastle Day",
      gameType: "friendship game",
      blurb: "Help Snug's friends take turns, share and play together at the beach!",
      parentDescription:
        "It's Sandcastle Day at Calm Cove, and Snug's friends are building one big sandcastle together, with one swing, one big bucket and lots of friends. Short beach stories for 3- to 5-year-olds: read how a friend might feel from a clear face (happy and sad first, then angry and scared), find whose turn is next on the swing, choose a friendly way to join a game, give one snack to each friend, pick a calm and safe idea for a cross friend (an optional breathing shell is there to try), say no kindly, share one special thing by taking turns or playing together, and invite a friend who is on their own into the castle photo. Everything is spoken and captioned, every card can be heard before choosing, and nothing is timed; a first miss brings a gentle clue about that choice, and a second shows the answer to finish together. This world practises taking turns, sharing, joining in and calm-down ideas through stories. It is not therapy or assessment. Try this together: take turns with one toy, and name how the other person might feel.",
      characters: ["snug", "rumble", "puff", "bobbo", "zuzu", "gloop", "hoot"],
      load: () => import("../../../games/sandcastle-day/SandcastleDay"),
      loadDefinition: () => import("../../../games/sandcastle-day/definition").then((m) => m.sandcastleDay),
      voice: "src/games/sandcastle-day/voice.json",
    },
  ],
};

export default pack;
