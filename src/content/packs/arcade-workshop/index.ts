import type { ContentPack } from "../../types";

/**
 * Toggle's Arcade Workshop (ages 12–14), the last stop of the Coding journey (Code Garden, host Toggle). Plan:
 * JOURNEYS_PLAN §2 C3 · curriculum docs/curriculum/computer-science.md (spec skills) · world doc docs/worlds/arcade-workshop.md.
 * Comet Catch, the arcade prizes and every number are fictional. The Prize Sorter is a tiny in-browser nearest-neighbour
 * model over game items only: no generative AI, no network calls, no people.
 *
 * Declares three topics (`cs.game`, `cs.ai`, `cs.text`; not registered before) and four skills: the spec skills
 * cs.game.events, cs.game.nested and cs.ai.examples as written in computer-science.md, plus one new one,
 * cs.text.bridge (blocks → Python, the hand-off to the Teen Lab Python Workbench, TEEN_TRACK §4.1).
 * Shared ids: firefly-festival (ages 10–12, same journey) may also declare cs.game.* or cs.ai.*; the main agent keeps
 * one declaration at integration (lowest-age pack).
 * Prerequisites chain inside this world only (events → nested → bridge; ai.examples has none). computer-science.md lists
 * cs.var.counter and cs.cond.if-else before cs.game.events and cs.data.encode before cs.ai.examples; none of them is
 * registered yet (firefly-festival will teach them), and a prerequisite no world teaches would keep this world shut in
 * the daily planner. Like Coaster Park, this teen world takes no outside prerequisite, so a new 13-year-old can play it
 * on day one (unit-tested: the daily plan opens it, and the Coding path starts here at 13). The plan's
 * "→ prereq cs.var.counter, cs.cond.if-else" links can be added at integration: both end by age 12, so they are
 * assumed by age for a 12–14 child and lock nothing.
 */
const pack: ContentPack = {
  id: "arcade-workshop",
  title: "Toggle's Arcade Workshop (coding, ages 12–14)",
  topics: [
    { id: "cs.game", subject: "cs", title: "Visual programming and game creation", description: "Events, score variables, win and lose conditions, nested loops and compound conditions in games, checked with playtests." },
    { id: "cs.ai", subject: "cs", title: "AI fundamentals (concepts)", description: "Some AI learns patterns from examples; lopsided examples make it wrong; testing and fixing a simple sorter." },
    { id: "cs.text", subject: "cs", title: "From blocks to text code", description: "Reading and ordering Python lines that match block scripts, and predicting what short programs print." },
  ],
  skills: [
    {
      id: "cs.game.events",
      title: "Game events and rules",
      topic: "cs.game",
      ages: [11, 13],
      prerequisites: [],
      objective: "Use events, a score variable and win and lose conditions in a game, and check each event script with a playtest.",
    },
    {
      id: "cs.game.nested",
      title: "Nested loops and compound conditions",
      topic: "cs.game",
      ages: [11, 13],
      prerequisites: ["cs.game.events"],
      objective: "Combine nested loops (the inner block runs outer × inner times) and compound conditions with and, or and not.",
    },
    {
      id: "cs.text.bridge",
      title: "Blocks to Python",
      topic: "cs.text",
      ages: [12, 14],
      prerequisites: ["cs.game.nested"],
      objective: "Translate a block script into Python lines (indentation, colons, == for comparing) and predict what a short Python program prints.",
    },
    {
      id: "cs.ai.examples",
      title: "AI learns from examples",
      topic: "cs.ai",
      ages: [10, 14],
      prerequisites: [],
      objective: "Explain that some AI learns patterns from examples and can be wrong: predict a nearest-neighbour sorter, test it, and fix lopsided examples.",
    },
  ],
  worlds: [
    {
      id: "arcade-workshop",
      subject: "cs",
      topic: "cs.game",
      skills: ["cs.game.events", "cs.game.nested", "cs.text.bridge", "cs.ai.examples"],
      ages: [12, 14],
      maxLevel: 8,
      title: "Toggle's Arcade Workshop",
      gameType: "coding and game design game",
      blurb: "Design, test and tune games with Toggle, from event scripts to Python and a prize-sorting machine.",
      parentDescription:
        "A game-design workshop with five inner games. Children trace a score variable through a game's events and check event scripts against playtests, work out how many tiles nested loops place, decide which cases open a door with and, or and not, put Python lines in order to match a block script and predict what short Python programs print, and teach a prize sorter that learns patterns from examples, test it on new prizes and fix its lopsided examples. Every round ends with Playtest Night: one test fails and they choose the smallest fix. The game, the prizes and the numbers are fictional. The sorter is a small nearest-neighbour model that runs in the browser on game items only; there is no generative AI and nothing is sent anywhere. Every Python output is checked against real Python 3. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["toggle", "hoot", "fenn"],
      load: () => import("../../../games/arcade-workshop/ArcadeWorkshop"),
      loadDefinition: () => import("../../../games/arcade-workshop/definition").then((m) => m.arcadeWorkshop),
      voice: "src/games/arcade-workshop/voice.json",
    },
  ],
};

export default pack;
