import type { ContentPack } from "../../types";

/**
 * Ripple's Riverbank Homes (ages 3–5): the first stop of the Nature journey ("Discover nature with Ripple", Wild Shore).
 * Host Ripple (packs/library-hosts), helper Hoot, cameo Rumble (core-math). Metadata only. Pedagogy:
 * docs/worlds/riverbank-homes.md.
 *
 * Topics added here: `nature.life` (new), and the spec topics `nature.diversity` and `nature.conserve` from
 * docs/curriculum/nature.md, which no pack declared yet (this is the lowest-age world to teach them). New skills:
 * `nature.habitat.homes`, `nature.life.young`, `nature.diversity.daynight`, `nature.conserve.care`. Reused:
 * `nature.habitat.needs` (library-nature), `math.count.one-to-one` and `math.count.cardinality` (core-math; the
 * roll call is touch-each-once counting, and listing one-to-one keeps cardinality's prerequisite inside this world,
 * so the daily planner never locks the journey's first stop).
 * No other prerequisites: nothing earlier in the journey teaches these skills.
 *
 * Shared ids (integration): rock-pool-rangers (5–8) also uses `nature.conserve.care` and may want `nature.diversity`;
 * per the journeys plan the lower-age pack (this one) keeps the declaration and the other references it.
 */
const pack: ContentPack = {
  id: "riverbank-homes",
  title: "Nature: Ripple's Riverbank Homes (ages 3–5)",
  topics: [
    { id: "nature.life", subject: "nature", title: "Life cycles and young", description: "Baby animals and their grown-ups, and animals that change as they grow, like tadpoles and caterpillars." },
    { id: "nature.diversity", subject: "nature", title: "Many kinds of life", description: "The many kinds of living things that share one place, how they differ (what they eat, where they live, when they are awake) and comparing habitats." },
    { id: "nature.conserve", subject: "nature", title: "Caring for nature: impact and solutions", description: "From gentle, safe ways to explore (look, don't take; put things back; explore with a grown-up) to the solutions people use to reduce their impact: rewilding, native planting, corridors and protected spaces." },
  ],
  skills: [
    {
      id: "nature.habitat.homes",
      title: "Animal homes",
      topic: "nature.habitat",
      ages: [3, 5],
      prerequisites: [],
      objective: "Match an animal to the home that keeps it safe and meets its needs (nest, burrow, pond, hive, tree hole, log).",
    },
    {
      id: "nature.life.young",
      title: "Babies and grown-ups",
      topic: "nature.life",
      ages: [3, 6],
      prerequisites: [],
      objective: "Match baby animals to their grown-ups by shared features, including babies that change a lot as they grow (tadpole to frog, caterpillar to butterfly).",
    },
    {
      id: "nature.diversity.daynight",
      title: "Awake by day, awake by night",
      topic: "nature.diversity",
      ages: [3, 6],
      prerequisites: [],
      objective: "Tell which animals are awake in the day and which are awake at night.",
    },
    {
      id: "nature.conserve.care",
      title: "Gentle explorer",
      topic: "nature.conserve",
      ages: [3, 8],
      prerequisites: [],
      objective: "Choose the gentle way to explore nature: look, don't take; put things back the way you found them; keep litter out of rivers and the sea; explore with a grown-up and stay safe.",
    },
  ],
  worlds: [
    {
      id: "riverbank-homes",
      subject: "nature",
      topic: "nature.habitat",
      skills: ["nature.habitat.homes", "nature.life.young", "nature.habitat.needs", "nature.diversity.daynight", "nature.conserve.care", "math.count.one-to-one", "math.count.cardinality"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Ripple's Riverbank Homes",
      gameType: "early nature game",
      blurb: "Float down the river with Ripple and help every animal family get home!",
      parentDescription:
        "After a big rain, Ripple floats down a riverbank on her raft, helping animal families get home, and the raft moves one bend downstream with every answer. Five small games for 3- to 5-year-olds: bring each animal to its home (a duck's nest on the ground by the water, a rabbit's burrow, a frog's pond, a honeybee hive, an owl's tree hole, a beetle's log; honeybees live in a hive, but many wild bees nest in the ground or old wood), match babies to their grown-ups (including a tadpole that becomes a frog and a caterpillar that becomes a butterfly), choose what each animal eats and what a flower needs to grow, sort animals awake in the day (like honeybees and kingfishers) from those awake at night (like bats and hedgehogs), and choose the gentle way to explore: look, don't take; put the log back; litter in the bin. Each round ends with a family roll call: tap each baby to count. Everything is spoken and picture-based and nothing is timed; a wrong answer brings a clue, and a second one shows the answer. Simplified for young children (\"plants need sunshine and water\"; plants also need air and soil). Exploring a real riverbank? Stay with a grown-up near water, and watch animals without touching.",
      characters: ["ripple", "hoot", "rumble"],
      load: () => import("../../../games/riverbank-homes/RiverbankHomes"),
      loadDefinition: () => import("../../../games/riverbank-homes/definition").then((m) => m.riverbankHomes),
      voice: "src/games/riverbank-homes/voice.json",
    },
  ],
};

export default pack;
