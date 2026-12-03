import type { ContentPack } from "../../types";

/**
 * Ripple's Rewild Valley (ages 11–14), the oldest stop of the Nature journey (Wild Shore, host Ripple). Plan:
 * JOURNEYS_PLAN §3 N3 · curriculum docs/curriculum/nature.md (spec skills) · world doc docs/worlds/rewild-valley.md.
 * Hollow Brook is fictional; climate records are example data; the planner's budget is fictional.
 *
 * Reuses `nature.web.change` (library-nature, taught by Reef Rescue too) and registers four spec skills from nature.md
 * as written: nature.web.decomposers, nature.ecosystem.cycles, nature.climate.weather-vs-climate and
 * nature.conserve.solutions, with three new topics (nature.ecosystem, nature.climate, nature.conserve).
 *
 * Prerequisites: decomposers → cycles inside this world; nature.web.decomposers → nature.web.chain and
 * nature.web.change → nature.web.chain point at Reef Rescue's skill (ages 7–10), which the daily planner assumes by age
 * for a 12–14 child, so a new 13- or 14-year-old can play this world on day one (unit-tested). nature.conserve.solutions
 * → nature.web.change (as nature.md says) is inside this world. weather-vs-climate has no prerequisite.
 *
 * Shared ids (integration): the topic `nature.conserve` may also be declared by riverbank-homes / rock-pool-rangers
 * (JOURNEYS_PLAN N1/N2 use nature.conserve.care). Keep one declaration, in the lowest-age pack, at integration.
 */
const pack: ContentPack = {
  id: "rewild-valley",
  title: "Ripple's Rewild Valley (nature, ages 11–14)",
  topics: [
    { id: "nature.ecosystem", subject: "nature", title: "Ecosystems: matter and energy", description: "How matter cycles and energy flows through an ecosystem, and how populations change." },
    { id: "nature.climate", subject: "nature", title: "Weather and climate", description: "Weather from day to day, climate as a 30-year average, and reading long temperature records." },
    { id: "nature.conserve", subject: "nature", title: "Conservation and solutions", description: "Human impact on habitats and the solutions people use: rewilding, native planting, corridors and protected spaces." },
  ],
  skills: [
    {
      id: "nature.web.decomposers",
      title: "Decomposers and energy arrows",
      topic: "nature.web",
      ages: [8, 11],
      prerequisites: ["nature.web.chain"],
      objective: "Sort producers, consumers and decomposers, draw energy arrows from food to eater, and explain that decomposers return the matter in dead things to the soil.",
    },
    {
      id: "nature.ecosystem.cycles",
      title: "Matter cycles, energy flows",
      topic: "nature.ecosystem",
      ages: [11, 14],
      prerequisites: ["nature.web.decomposers"],
      objective: "Model an ecosystem in which matter cycles (decomposers return carbon and nutrients) while energy flows through and leaves as heat, with only about a tenth passing to each next level.",
    },
    {
      id: "nature.climate.weather-vs-climate",
      title: "Weather and climate",
      topic: "nature.climate",
      ages: [10, 13],
      prerequisites: [],
      objective: "Tell weather (days) from climate (30-year averages), work with decade averages on a long temperature record, and explain why one extreme day doesn't overturn a long-term trend.",
    },
    {
      id: "nature.conserve.solutions",
      title: "Solutions for habitats",
      topic: "nature.conserve",
      ages: [9, 14],
      prerequisites: ["nature.web.change"],
      objective: "Evaluate a habitat plan against biodiversity rules (water, native plants, corridors, shelter, paths that keep habitats whole) within a budget.",
    },
  ],
  worlds: [
    {
      id: "rewild-valley",
      subject: "nature",
      topic: "nature.ecosystem",
      skills: ["nature.web.decomposers", "nature.web.change", "nature.ecosystem.cycles", "nature.climate.weather-vs-climate", "nature.conserve.solutions"],
      ages: [11, 14],
      maxLevel: 7,
      title: "Ripple's Rewild Valley",
      gameType: "ecology and climate planning game",
      blurb: "Help Ripple turn an old car park and a concrete stream back into a wild valley.",
      parentDescription:
        "An ecology and climate world with five inner games set in a fictional valley that is being rewilded. Children sort producers, consumers and decomposers and draw energy arrows from food to eater, predict how a species leaving or returning changes a simplified food web one and two links away, sort statements about matter (which cycles) and energy (which flows through and leaves as heat) and use the rule of thumb that about a tenth of the energy passes to each next level, tell weather from climate and work with decade averages on an example 30-year temperature record (made-up data shaped like a real one), and finish every round by planning habitat work within a fictional budget that must pass a biodiversity check: native plants rather than invasive ones, a pond where water collects, a corridor, shelter and paths that keep habitats whole. Wrong answers get a hint that names the likely mix-up, then a worked example.",
      characters: ["ripple", "dabble", "brix"],
      load: () => import("../../../games/rewild-valley/RewildValley"),
      loadDefinition: () => import("../../../games/rewild-valley/definition").then((m) => m.rewildValley),
      voice: "src/games/rewild-valley/voice.json",
    },
  ],
};

export default pack;
