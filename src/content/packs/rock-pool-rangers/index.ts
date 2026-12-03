import type { ContentPack } from "../../types";

/**
 * Ripple's Rock Pool Rangers (ages 5–8): the second stop of the Nature journey (Wild Shore, host Ripple; helper Dabble,
 * cameo Yonder the hermit crab). The library and the topics `nature.habitat` and `nature.web` live in
 * packs/library-nature; this pack adds the topics `nature.ocean`, `nature.diversity` and `nature.conserve`, the spec
 * skills `nature.ocean.pool` (widened to 5–9) and `nature.diversity.habitats` (widened to 5–8), and the new skills
 * `nature.ocean.tides` and `nature.conserve.care`. It reuses `nature.habitat.needs` and `nature.web.chain` (library-nature).
 * Prerequisites only inside this world: `nature.ocean.pool` and `nature.diversity.habitats` need `nature.habitat.needs`,
 * which this world itself teaches (Tide Clock), as does `nature.web.chain`'s own prerequisite; so a new 5- to 8-year-old
 * can play it on day one (unit-tested).
 * Shared ids (JOURNEYS_PLAN §9.6): `nature.conserve.care` and the `nature.conserve` topic are also planned for
 * riverbank-homes (3–5), and `nature.conserve` for rewild-valley (11–14). Keep exactly one declaration at integration
 * (the lower-age pack: riverbank-homes, with ages 3–8) and drop them here.
 * Metadata only — game code and data load lazily. Pedagogy: docs/worlds/rock-pool-rangers.md.
 */
const pack: ContentPack = {
  id: "rock-pool-rangers",
  title: "Nature: Ripple's Rock Pool Rangers (ages 5–8)",
  topics: [
    { id: "nature.ocean", subject: "nature", title: "Oceans and the shore", description: "Rock pools and the animals in them, salt water, the tides, and later ocean zones and currents." },
    { id: "nature.diversity", subject: "nature", title: "Many kinds of life", description: "How many different kinds of living things share one place, and comparing habitats." },
    { id: "nature.conserve", subject: "nature", title: "Caring for nature", description: "Kind, safe ways to explore nature, human impact, and what people do to help." },
  ],
  skills: [
    {
      id: "nature.ocean.pool",
      title: "Rock-pool animals and their features",
      topic: "nature.ocean",
      ages: [5, 9],
      prerequisites: ["nature.habitat.needs"],
      objective: "Observe and sort rock-pool animals by their features: shell or no shell; legs, arms or neither; fish or not a fish.",
    },
    {
      id: "nature.ocean.tides",
      title: "The tides",
      topic: "nature.ocean",
      ages: [6, 9],
      prerequisites: [],
      objective: "Describe the tides: the sea goes out and comes back in, about twice a day (simplified), covering the rock pools again.",
    },
    {
      id: "nature.diversity.habitats",
      title: "How many kinds live here?",
      topic: "nature.diversity",
      ages: [5, 8],
      prerequisites: ["nature.habitat.needs"],
      objective: "Count how many different kinds of living things share a place (not how many living things), and compare two places.",
    },
    {
      id: "nature.conserve.care",
      title: "Look, don't take",
      topic: "nature.conserve",
      ages: [3, 8],
      prerequisites: [],
      objective: "Choose kind and safe ways to explore nature: look and put back, leave homes and empty shells, and explore with a grown-up.",
    },
  ],
  worlds: [
    {
      id: "rock-pool-rangers",
      subject: "nature",
      topic: "nature.ocean",
      skills: ["nature.ocean.pool", "nature.habitat.needs", "nature.ocean.tides", "nature.diversity.habitats", "nature.web.chain", "nature.conserve.care"],
      ages: [5, 8],
      maxLevel: 7,
      title: "Ripple's Rock Pool Rangers",
      gameType: "rock pool nature game",
      blurb: "Help Ripple fill her field guide at the rock pools before the tide comes back!",
      parentDescription:
        "Five games at a rocky shore for 5- to 8-year-olds. Children sort rock-pool animals by their features (shell or no shell; legs, arms or neither), pick out the real fish (sea stars and jellyfish are not fish), choose how animals such as crabs, anemones and limpets stay wet when the tide goes out and what the tide does next, count how many kinds of animals live in a pool rather than how many animals, and build simple food chains with arrows from food to eater. Each round ends with the Ranger's Promise: sorting shore actions into dos and don'ts, such as putting rocks back the way you found them, leaving empty shells for hermit crabs and only exploring with a grown-up. Answers are never timed, and hints explain the idea before showing the answer. Real rock pools are slippery and tides come in: always go with a grown-up and check the tide times.",
      characters: ["ripple", "dabble", "yonder"],
      load: () => import("../../../games/rock-pool-rangers/RockPoolRangers"),
      loadDefinition: () => import("../../../games/rock-pool-rangers/definition").then((m) => m.rockPoolRangers),
      voice: "src/games/rock-pool-rangers/voice.json",
    },
  ],
};

export default pack;
