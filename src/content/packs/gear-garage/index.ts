import type { ContentPack } from "../../types";

/**
 * Brix's Gear Garage (ages 12–14), the oldest stop of the Engineering journey (Build Yard, host Brix). Plan:
 * docs/curriculum/engineering.md §J3 (world) and §J4 (registry) · world doc docs/worlds/gear-garage.md.
 * Gears are ideal (no friction); pedal pushes, climb distances, scores, prices and sprocket rules are game numbers; truss
 * loads are example loads. Every answer is exact and solver-checked (tests/unit/gear-garage.test.ts).
 *
 * Declares (§J4, "Declared in: gear-garage") two new topics, engr.mech and engr.test, and five new skills. Outside
 * prerequisites end at age 12 or below, so a new 12–14 child can play on day one (unit-tested with the daily planner):
 *   engr.mech.gears     → math.mult.arrays (packs/bakery, ages 7–10)
 *   engr.struct.forces  → engr.struct.triangle (packs/library-engr, Budget Bridge, ages 8–12)
 *   engr.test.fair      → engr.design.iterate (packs/library-engr, Budget Bridge, ages 8–12 today; §J4 widens it to 5–12)
 *   engr.test.data      → engr.test.fair (inside this world)
 *   engr.design.matrix  → engr.design.compare (§J4: declared by packs/playground-build, ages 5–8). Playground Build is
 *     built on its own branch; until it is merged, this link is left out so the registry check passes. Integration:
 *     add "engr.design.compare" here once packs/playground-build is in (reported to the main agent).
 * The library engr's ages stay [7, 14] here (the main agent widens them to [3, 14], §J4); 12–14 is inside either.
 */
const pack: ContentPack = {
  id: "gear-garage",
  title: "Brix's Gear Garage (engineering, ages 12–14)",
  topics: [
    { id: "engr.mech", subject: "engr", title: "Mechanisms", description: "Gears, chains and sprockets: direction, speed and turning force from tooth counts." },
    { id: "engr.test", subject: "engr", title: "Testing and data", description: "Fair tests, repeated trials, the mean, re-running faulty trials and combining the best results." },
  ],
  skills: [
    {
      id: "engr.mech.gears",
      title: "Gears and ratios",
      topic: "engr.mech",
      ages: [11, 14],
      prerequisites: ["math.mult.arrays"],
      objective: "Predict the direction and speed of gear and chain trains from tooth counts, including idlers and two-stage trains, and explain the trade-off between speed and turning force.",
    },
    {
      id: "engr.struct.forces",
      title: "Tension and compression",
      topic: "engr.struct",
      ages: [12, 14],
      prerequisites: ["engr.struct.triangle"],
      objective: "Label truss members as in tension, in compression or carrying no force, and work out member forces in a 3-4-5 truss from joint equilibrium.",
    },
    {
      id: "engr.test.fair",
      title: "Fair tests",
      topic: "engr.test",
      ages: [11, 14],
      prerequisites: ["engr.design.iterate"],
      objective: "Plan a fair test that changes one variable and keeps the others the same, and explain why repeated trials make a result more reliable.",
    },
    {
      id: "engr.test.data",
      title: "Reading test data",
      topic: "engr.test",
      ages: [12, 14],
      prerequisites: ["engr.test.fair"],
      objective: "Find the mean of repeated trials, re-run a trial with a logged fault (and a surprising one before dropping it), and combine the best-performing parts from single-part tests.",
    },
    {
      id: "engr.design.matrix",
      title: "Decision matrix",
      topic: "engr.design",
      ages: [12, 14],
      prerequisites: [],
      objective: "Choose between designs with a weighted decision matrix in which any constraint failure rules a design out.",
    },
  ],
  worlds: [
    {
      id: "gear-garage",
      subject: "engr",
      topic: "engr.mech",
      skills: ["engr.mech.gears", "engr.struct.forces", "engr.test.fair", "engr.test.data", "engr.design.matrix"],
      ages: [12, 14],
      maxLevel: 7,
      title: "Brix's Gear Garage",
      gameType: "engineering game",
      blurb: "Get the karts ready for Hill Climb Day: gear them, check the roof truss, test fairly and choose with evidence.",
      parentDescription:
        "An engineering world with four benches in Brix's garage and a finale. On the Gear Bench, children predict which way gears turn (counting the meshes), how many times a driven gear turns from tooth counts, how idler gears, two-stage compound gears and chains work, and why a lower gear trades speed for turning force. At the Roof Truss they label members as in tension, in compression or carrying no force, find zero-force members and work out the force in a rafter, using the cut test and joint balance. On the Test Track they choose fair test plans, find the mean of repeated trials, re-run a faulty trial (and re-run a surprising one rather than dropping it) and combine the best parts from single-part tests. In the Design Review they work out weighted totals and choose a design with a decision matrix, ruling out any design that breaks a constraint. Every round ends on Hill Climb Day, choosing the rear sprocket that meets every rule. Gears are ideal (no friction), truss loads are example loads, and pedal pushes, distances, scores and prices are game numbers; real karts and roofs are designed by engineers using real measurements. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["brix", "dabble", "toggle"],
      load: () => import("../../../games/gear-garage/GearGarage"),
      loadDefinition: () => import("../../../games/gear-garage/definition").then((m) => m.gearGarage),
      voice: "src/games/gear-garage/voice.json",
    },
  ],
};

export default pack;
