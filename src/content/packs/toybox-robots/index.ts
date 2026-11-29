import type { ContentPack } from "../../types";

/**
 * Toggle's Toybox Robots (ages 3–5): the first stop of the Coding journey ("Learn to code with Toggle", Code Garden).
 * Host Toggle (packs/library-hosts), helper Puff, cameo Bobbo. Metadata only. Pedagogy: docs/worlds/toybox-robots.md.
 *
 * Skills:
 *  - `cs.seq.order`, `cs.seq.follow`: spec skills from docs/curriculum/computer-science.md that no world registered yet
 *    (library-cs notes cs.seq.follow "gets its own skill id when a world teaches it on its own"). Registered with the
 *    spec's objective; their age range starts at 3 because this world starts there.
 *  - `cs.io.cause` (new topic `cs.io`, inputs and outputs) and `cs.debug.spot` (new, under the existing `cs.debug`):
 *    early-years skills. `cs.debug.spot` is the pre-reader step before `cs.debug.sequence`; the plan listed
 *    `cs.debug.sequence` itself, but it is rated 6–8 and requires `cs.seq.build`, which only Garden Path (5–10) teaches,
 *    so a 3-year-old's daily plan would lock this world (no cross-world gates).
 *  - Reused: `math.pattern.repeat` (math-pattern-parade) for the robot dance, and `cs.seq.build` (library-cs, Garden
 *    Path's skill) for the Party Run finale, so a child's progress carries straight into Garden Path.
 * No prerequisites anywhere: nothing earlier teaches these, and a prerequisite outside the world would lock the
 * journey's first stop. Shared ids: a later sibling world (e.g. firefly-festival) may also want `cs.io`; keep one
 * declaration (this lowest-age pack) at integration.
 */
const pack: ContentPack = {
  id: "toybox-robots",
  title: "Computer science: Toggle's Toybox Robots (ages 3–5)",
  topics: [
    {
      id: "cs.io",
      subject: "cs",
      title: "Inputs and outputs",
      description: "Machines respond to inputs: pressing a button, tapping or sensing makes a device do something, the same way every time.",
    },
  ],
  skills: [
    {
      id: "cs.seq.order",
      title: "Put steps in order",
      topic: "cs.seq",
      ages: [3, 6],
      prerequisites: [],
      objective: "Put the steps of an everyday task in a working order.",
    },
    {
      id: "cs.seq.follow",
      title: "Follow step-by-step instructions",
      topic: "cs.seq",
      ages: [3, 7],
      prerequisites: [],
      objective: "Trace a given list of steps and predict where it ends.",
    },
    {
      id: "cs.io.cause",
      title: "Buttons make things happen",
      topic: "cs.io",
      ages: [3, 5],
      prerequisites: [],
      objective: "Tell which input (a button) makes a machine do which output (a move), and predict the move a button makes.",
    },
    {
      id: "cs.debug.spot",
      title: "Spot the silly step",
      topic: "cs.debug",
      ages: [3, 6],
      prerequisites: [],
      objective: "Compare what a robot did with what was wanted, and find the picture step that does not belong or is in the wrong place.",
    },
  ],
  worlds: [
    {
      id: "toybox-robots",
      subject: "cs",
      topic: "cs.seq",
      skills: ["cs.seq.order", "cs.seq.follow", "math.pattern.repeat", "cs.io.cause", "cs.debug.spot", "cs.seq.build"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Toggle's Toybox Robots",
      gameType: "early coding game",
      blurb: "Make picture cards for Toggle's toy robots and get Bobbo's party ready!",
      parentDescription:
        "Five small coding games in one toybox for 3- to 5-year-olds, with no typing and no reading. Toggle's wind-up robots do exactly what the picture cards say. Children put picture steps in order (two-card items include one card that is not in the picture) so a robot builds an ice cream, a sandwich, a tower or a cake from the bottom up; follow arrow cards to say where a robot will stop on a rug (one card, one hop); continue a robot's repeating dance; use a picture chart to find which remote button makes the robot spin, wave or beep; and spot the silly card in a robot's steps. Each round ends with a finale: first the child orders the cards for Bobbo's cake, then (from level 2) a party run with arrow cards that take the cake to Bobbo, later around toy blocks. A wrong answer is acted out by the robot (a silly stack, a hop the wrong way), followed by a hint and then a worked answer; nothing is timed. Directions are shown with arrows and pictures, not with left/right words. The arrow cards are the same idea children meet next in Toggle's Garden Path.",
      characters: ["toggle", "puff", "bobbo"],
      load: () => import("../../../games/toybox-robots/ToyboxRobots"),
      loadDefinition: () => import("../../../games/toybox-robots/definition").then((m) => m.toyboxRobots),
      voice: "src/games/toybox-robots/voice.json",
    },
  ],
};

export default pack;
