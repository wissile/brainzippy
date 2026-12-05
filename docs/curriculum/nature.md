# Nature, oceans and environmental science library (`nature`)

Ages 3–14 (the library `nature` in `packs/library-nature` has `ages: [3, 14]`; its path "Discover nature with Ripple" is live, D-055). **Host:** Ripple (new; a round seafoam-green sea-otter-monster with a kelp-leaf hat and a shell she carries everywhere, see `CHARACTERS.md`). Cameos: Hoot (forest; helper in Riverbank Homes), Pico (oceans of the world), Dabble (science; helper in Rock Pool Rangers, Reef Rescue and Rewild Valley), Rumble (slow, patient observer), Yonder (hermit crab, Rock Pool Rangers), Brix (Rewild Valley).
**Aligned with:** NGSS life science and earth-and-human-activity performance expectations (nextgenscience.org): K-LS1-1, K-ESS3-1, K-ESS3-3, 1-LS3-1, 1-ESS1-1, 2-LS4-1, 3-LS4-3, 3-LS4-4, 4-LS1-1, 5-PS3-1, 5-LS2-1, 5-ESS3-1, MS-LS2-1 … MS-LS2-5, MS-ESS2-4, MS-ESS3-3, and MS-ESS3-5 (Rewild Valley only *supports* it, by reading regional temperature records). `MS-LS2-*` and `MS-ESS3-*` were checked on nextgenscience.org (2026-11-17); others are re-checked during validation. Reef facts follow NOAA (https://oceanservice.noaa.gov/facts/coral_bleach.html).

**Tone rule:** facts first, hopeful agency always. Environmental problems are presented with what people are doing to help, never as doom.

## 1. Topics by age band

Ages of a declared topic are the span of its registered skills; each topic is declared exactly once, in the pack named. Topics marked *planned* are not declared in any pack yet.

| Ages | Topic id | Topic | Declared in |
|---|---|---|---|
| 3–8 | `nature.habitat` | Animal homes (3–5); what living things need (3–8) | `packs/library-nature` |
| 3–6 | `nature.life` | Life cycles and young: babies and their grown-ups, babies that change as they grow (tadpole, caterpillar) | `packs/riverbank-homes` |
| 3–8 | `nature.diversity` | Many kinds of life in one place: awake by day or by night (3–6); counting kinds, not animals, and comparing places (5–8) | `packs/riverbank-homes` |
| 3–14 | `nature.conserve` | Caring for nature: gentle, safe exploring (3–8); evaluating solutions that reduce human impact (9–14) | `packs/riverbank-homes` |
| 5–9 | `nature.ocean` (shore) | Rock pools, shore animals and their features, the tides | `packs/rock-pool-rangers` |
| 5–13 | `nature.web` | Food and eater (5–8); food chains from the sun (7–10); decomposers (8–11); changes ripple through a web (9–13) | `packs/library-nature` |
| 7–10 | `nature.water` | The water cycle | *planned* |
| 8–12 | `nature.adapt` | Adaptations; survive well, less well, not at all | *planned* |
| 8–12 | `nature.reef` | Coral reefs: corals, partners, bleaching, restoration | `packs/library-nature` |
| 8–12 | `nature.ocean` (zones) | Ocean zones, currents (simple) | same topic as the shore row; zone skills *planned* |
| 10–14 | `nature.climate` | Weather vs climate and reading long temperature records (10–13); causes of warming (12–14, *planned*) | `packs/rewild-valley` |
| 11–14 | `nature.ecosystem` | Cycling of matter and flow of energy (11–14); population changes (no skill yet) | `packs/rewild-valley` |

## 2. Skills

For a **registered** skill the pack is the source of truth: the Ages and Prereqs cells copy its `ages` and `prerequisites` exactly, and the cell names the declaring pack and the worlds that teach it. Rows marked *planned* are not registered. "Lowest-level / highest-level example" is how the skill is checked at the ends of its range (level detail: `docs/worlds/*.md`). Prereqs drop the `nature.` prefix.

| skill_id | Objective (child can…) | Ages | Prereqs | Misconceptions targeted | Lowest-level example | Highest-level example | Aligned with |
|---|---|---|---|---|---|---|---|
| `nature.habitat.homes` | match an animal to the home that keeps it safe and meets its needs (nest, burrow, pond, hive, tree hole, log) | 3–5 (registered in riverbank-homes; taught by Riverbank Homes) | — | animals choose homes for fun | tutorial: where does the frog live? (2 homes) | match 3 animals to 4 homes, one home spare (no placing the last one by elimination) | K-ESS3-1 |
| `nature.habitat.needs` | match animals and plants to the food and habitat that meet their needs (food, light, the right ground, shelter) | 3–8 (registered in library-nature, widened from 5–7; taught by Riverbank Homes, Rock Pool Rangers and Reef Rescue) | — (the spec's soft `sci.life.needs` is not linked) | all animals eat the same food; plants eat food like we do; shore animals don't need to stay wet; deep open water "is ocean, so fine" | Riverbank: what does the rabbit eat? (3 foods) | Reef Rescue: 3 species to the 4 reef zones that meet their needs; Rock Pool Rangers: match 3 animals to their own way of staying wet | K-LS1-1 (context, Riverbank Homes); K-ESS3-1 (context, Rock Pool Rangers); 3-LS4-3 (Reef Rescue) |
| `nature.life.young` | match baby animals to their grown-ups by shared features, including babies that change a lot as they grow (tadpole to frog, caterpillar to butterfly) | 3–6 (registered in riverbank-homes; taught by Riverbank Homes 3–5) | — | babies look like small grown-ups (tadpole → trout, caterpillar → beetle) | duckling → duck (3 grown-ups) | 3 babies, at least one that changes, plus a spare look-alike grown-up | 1-LS3-1 (context) |
| `nature.diversity.daynight` | tell which animals are awake in the day and which are awake at night | 3–6 (registered in riverbank-homes; taught by Riverbank Homes 3–5) | — | owls and bats are awake by day | who's awake at night? (3 animals) | sort 4 animals to the sunny side or the moonlit side | none at K (no K performance expectation covers it; an early-years observation skill) |
| `nature.conserve.care` ("Gentle explorer") | choose the gentle way to explore nature: look, don't take; put things back the way you found them; keep litter out of rivers and the sea; explore with a grown-up and stay safe | 3–8 (registered once, in riverbank-homes, D-055; taught by Riverbank Homes 3–5 and Rock Pool Rangers 5–8) | — | taking an egg or an animal home helps it; empty shells are rubbish; exploring alone is fine; a jellyfish on the sand is safe to touch | Riverbank: pick the gentle idea of 3 (eggs stay in the nest) | Rock Pool Rangers: sort 5 shore actions into Do / Don't, one safety card every time | K-ESS3-3 (context) |
| `nature.diversity.habitats` | count how many different kinds of living things share a place (not how many living things), and compare two places | 5–8 (registered in rock-pool-rangers, widened from 6–8; taught by Rock Pool Rangers) | habitat.needs | more animals means more kinds | how many kinds in one rock pool (2–3 kinds) | two pools: the one with more animals has fewer kinds, or the same number | 2-LS4-1 |
| `nature.ocean.pool` | observe and sort rock-pool animals by their features: shell or no shell; legs, arms or neither; fish or not a fish | 5–9 (registered in rock-pool-rangers, widened from 6–9; taught by Rock Pool Rangers) | habitat.needs | sea stars and jellyfish are fish; anything in the sea is a fish; hard means shelled; arms are legs | which one has a shell? (3 animals) | find every fish among 6 animals; legs / arms / neither | 2-LS4-1 (context), 4-LS1-1 (context) |
| `nature.ocean.tides` | describe the tides: the sea goes out and comes back in, about twice a day (simplified), covering the rock pools again | 6–9 (registered in rock-pool-rangers; taught by Rock Pool Rangers) | — | the sea goes away for good; the tide comes once a year | what will the sea do next? | how often does the tide come in? | 1-ESS1-1 (context: predictable patterns) |
| `nature.web.food-eater` | tell the food from the eater, and order a simple 3- or 4-link food chain from the food to the eater (no sun link yet) | 5–8 (registered in rock-pool-rangers; taught by Rock Pool Rangers; a prerequisite of `web.chain`) | — | the arrow points from the eater to its food (reversed); hunters eat seaweed | what does the periwinkle eat? (3 pictures) | seaweed → periwinkle → shore crab → gull | 5-LS2-1 (context; an intro) |
| `nature.water.cycle` | order evaporation, condensation, precipitation, collection | 7–10 (*planned*) | sci.matter.reversible | clouds are smoke/cotton; water is "used up" | puddle → cloud | follow one droplet through 5 stages with gravity and sun | MS-ESS2-4 (simplified), 5-ESS2-1 (context) |
| `nature.web.chain` | build a food chain from the sun to a top predator, with arrows showing energy moving from food to eater | 7–10 (registered in library-nature; taught by Reef Rescue) | habitat.needs, web.food-eater | arrows point to the eater's food (reversed); a grazer as top predator; a shark eats algae | sun → algae → grazer | sun → algae → small fish → reef shark | 5-PS3-1; 5-LS2-1 (context) |
| `nature.web.decomposers` | sort producers, consumers and decomposers, draw energy arrows from food to eater, and explain that decomposers return the matter in dead things to the soil | 8–11 (registered in rewild-valley; taught only by Rewild Valley 11–14 so far) | web.chain | dead things just disappear; fungi are plants; arrows point from eater to food; decomposers feed on living things | tutorial: sort oak, vole, fungus into producer / consumer / decomposer | energy arrows with a decomposer among the eaters (its source is dead matter) | 5-LS2-1 |
| `nature.web.change` | predict how removing or returning a species (such as algae-eating grazers) changes the rest of the ecosystem | 9–13 (registered in library-nature; taught by Reef Rescue and Rewild Valley) | web.chain | only the eaten animal is affected; the change stops after one link | Reef Rescue: pick every algae eater when algae smother the coral | Rewild Valley: two arrows away in a simplified food web | MS-LS2-1, MS-LS2-4 |
| `nature.adapt.match` | match adaptations to environments and predict survival | 8–12 (*planned*) | habitat.needs | animals adapt on purpose within their lifetime | thick fur → cold | which animals survive if the pond dries | 3-LS4-3, 4-LS1-1 |
| `nature.reef.coral` | explain that corals are animals with tiny algae partners that make food and give them colour | 8–12 (registered in library-nature; taught by Reef Rescue) | web.chain | coral is a rock or a plant | coral is a… (animal) | what each partner gives the other | MS-LS2-2 (interactions), 5-LS2-1 |
| `nature.reef.bleaching` | explain bleaching (water that stays too warm makes corals push out their algae and turn white and weak) and read a temperature chart to find the riskiest weeks | 9–12 (registered in library-nature; taught by Reef Rescue) | reef.coral | bleached coral is dead; bleaching is from bleach | order the cause chain | read a temperature chart to find the riskiest warm spell | MS-LS2-4, MS-ESS3-5 (context) |
| `nature.reef.restore` | choose actions that help reefs recover and plan where new coral can grow | 9–12 (registered in library-nature; taught by Reef Rescue) | reef.bleaching | nothing can help; touching coral helps it; anchors are harmless | help vs harm sort | plant 4 coral pieces on an 8-spot frame by the rules | MS-LS2-5, MS-ESS3-3 |
| `nature.ocean.zones` | match ocean zones to light and animal adaptations | 9–12 (*planned*) | adapt.match | the deep sea is empty | sunlight vs midnight zone | adaptations for the twilight zone | 4-LS1-1 |
| `nature.conserve.solutions` | evaluate a habitat plan against biodiversity rules (water, native plants, corridors, shelter, paths that keep habitats whole) within a budget | 9–14 (registered in rewild-valley; taught by Rewild Valley 11–14) | web.change | any planting helps (invasive species); clearing dead wood helps; a straight channel is fine habitat; a fence or a road hedgerow is a corridor | Valley Planner: 3 needs (water, native plants, path) and their bad options within a fictional budget | 6 needs, a harder bad option and a tempting extra over budget; exactly one plan passes | MS-LS2-5, MS-ESS3-3 (Rewild Valley); 3-LS4-4, 5-ESS3-1 (*planned*, younger end) |
| `nature.climate.weather-vs-climate` | tell weather (days) from climate (30-year averages), work with decade averages on a long temperature record, and explain why one extreme day doesn't overturn a long-term trend | 10–13 (registered in rewild-valley; taught by Rewild Valley 11–14) | — | one cold day disproves warming (or one hot day proves it); a few years or one year is climate | sort 4 station notes into weather / climate | how much warmer: the change between decade averages on an example 30-year record; one extreme day against the trend | supports MS-ESS3-5 (reading regional temperature records) |
| `nature.climate.causes` | ask evidence-based questions about why global temperatures rose over the past century | 12–14 (*planned*) | climate.weather-vs-climate | the ozone hole causes warming; warming is only natural cycles | greenhouse model (blanket analogy, labelled) | match evidence to questions | MS-ESS3-5 |
| `nature.ecosystem.cycles` | model an ecosystem in which matter cycles (decomposers return carbon and nutrients) while energy flows through and leaves as heat, with only about a tenth passing to each next level | 11–14 (registered in rewild-valley; taught by Rewild Valley) | web.decomposers | energy is recycled like matter; all the energy passes on; atoms are made or destroyed | sort 4 statements: matter cycles / energy flows through / both | a tenth of a tenth (two steps, example kJ); close a carbon or nitrogen loop with the decomposer step | MS-LS2-3 |

## Built worlds (the Nature journey)

The path "Discover nature with Ripple" (library `nature`, ages 3–14, live since D-055) runs through four built worlds. The §3 concepts below are the plan they came from; concepts not listed here stay in the backlog.

| Order | World (pack · doc) | Ages | Built from (§3) | Skills it teaches |
|---|---|---|---|---|
| 1 | Ripple's Riverbank Homes (`packs/riverbank-homes` · `docs/worlds/riverbank-homes.md`) | 3–5 | a new concept (journeys plan N1); it takes the animals-to-homes idea of concept 2 down to ages 3–5, but concept 2 itself (5–7) is not built | `habitat.homes`, `life.young`, `habitat.needs`, `diversity.daynight`, `conserve.care`, plus `math.count.one-to-one` and `math.count.cardinality` (Family Roll Call) |
| 2 | Ripple's Rock Pool Rangers (`packs/rock-pool-rangers` · `docs/worlds/rock-pool-rangers.md`) | 5–8 | concept 6 "Tide Pool Explorer" (6–9) | `ocean.pool`, `habitat.needs`, `ocean.tides`, `diversity.habitats`, `web.food-eater`, `conserve.care` |
| 3 | Ripple's Reef Rescue (`packs/library-nature` · `docs/worlds/reef-rescue.md`) | 8–12 | concept 1 and §4 | `habitat.needs`, `web.chain`, `reef.coral`, `reef.bleaching`, `reef.restore`, `web.change` |
| 4 | Ripple's Rewild Valley (`packs/rewild-valley` · `docs/worlds/rewild-valley.md`) | 11–14 | concept 8 "Rewild the Meadow" (9–14) plus the weather-and-records part of concept 7 "Weather or Climate Lab" (10–14) | `web.decomposers`, `web.change`, `ecosystem.cycles`, `climate.weather-vs-climate`, `conserve.solutions` |

**Cross-world prerequisites.** `web.food-eater` (Rock Pool Rangers, 5–8) is a prerequisite of `web.chain` (Reef Rescue, 7–10). Rewild Valley's only outside prerequisite is `web.chain` (via `web.decomposers` → `web.chain`; `web.change` → `web.chain` is also Reef Rescue's own): the daily planner assumes it by age for a 12–14 child (its range ends at 10), so a new 13- or 14-year-old can play Rewild Valley on day one (unit-tested, see the world doc). Every other prerequisite stays inside the world that teaches it.

**Standards and review.** Rewild Valley's climate work only *supports* MS-ESS3-5 (reading regional temperature records; all records are labelled example data); the "causes of warming" part (`climate.causes`) is not built. Every science claim in Rewild Valley is flagged for review by a science educator or ecologist before publishing (`docs/worlds/rewild-valley.md`, "Accuracy notes" and review flag 1). Rock Pool Rangers' tide wording and Reef Rescue's NOAA facts carry their own review flags in their world docs.

**Backlog.** Concept 2 Habitat Homes (5–7), 3 Food Web Weaver (8–12; `web.decomposers` is taught only at 11–14 for now), 4 Droplet's Big Trip (`water.cycle`), 5 Ocean Zones Dive (`ocean.zones`), 9 Adaptation Designer (`adapt.match`); from concept 7, the greenhouse model and "what people are doing" levels (`climate.causes`); concept 8's "compare 2 designs" and "monitor and improve" levels; Rock Pool Rangers' "peek under" inner game (lift seaweed or a rock to find animals).

## 3. World concepts (prioritised)

### 1. Ripple's Reef Rescue — **first world** (ages 8–12) · built
- **Host:** Ripple · **Helper:** Dabble (science explainer) · **Scene:** a coral reef off Monster Island, pale in places after a hot summer.
- **Hook:** Part of Ripple's reef has turned white after a hot summer, and she needs a helper to bring it back to life.
- **Interaction:** drag creatures into food chains, sort help/harm cards, plant coral fragments on a restoration frame, read a temperature chart. **Answer kind:** sequence / choice / set-matching.
- **Levels:** see §4 (9 levels).
- **Hints:** Dabble's zoom lens shows tiny algae inside a coral polyp. **A11y:** all creatures named; chart as table.

### 2. Habitat Homes (ages 5–7)
- **Host:** Ripple · **Cameo:** Hoot · **Scene:** a picture map with forest, pond, desert, ocean and snow.
- **Hook:** Animals got mixed up at the island fair and need to get home.
- **Interaction:** drag animals to habitats. **Answer kind:** set-matching.
- **Levels:**
  1. fish vs bird
  2. 3 habitats
  3. 5 habitats
  4. why: food, water, shelter
  5. one animal, two possible homes
  6. a habitat change: where do they go?

### 3. Food Web Weaver (ages 8–12)
- **Host:** Ripple · **Cameo:** Hoot · **Scene:** a forest web woven from glowing threads.
- **Hook:** Hoot's forest web of who-eats-whom is tangled, and it must be rewoven.
- **Interaction:** draw arrows from food to eater; remove a species and predict. **Answer kind:** sequence / set-matching.
- **Levels:**
  1. 3-link chain
  2. arrow means "gives energy to"
  3. producers vs consumers
  4. decomposers
  5. web with 2 paths
  6. remove grazers
  7. two-step effects
  8. matter loops vs energy flow

### 4. Droplet's Big Trip (water cycle) (ages 7–10)
- **Host:** Ripple · **Cameo:** Rumble (naps in a cloud) · **Scene:** ocean, sky, mountain and river.
- **Hook:** A tiny droplet wants to travel the world and come home again.
- **Interaction:** steer the droplet through stages by choosing the process. **Answer kind:** sequence.
- **Levels:**
  1. evaporate
  2. condense
  3. rain/snow
  4. collect in rivers
  5. groundwater
  6. plants release water
  7. full cycle from any start

### 5. Ocean Zones Dive (ages 9–12)
- **Host:** Ripple · **Cameo:** Pico · **Scene:** a bathysphere descending through ocean layers.
- **Hook:** Ripple has always wondered who lives below the light, so she and Pico dive.
- **Interaction:** place animals in zones; match adaptations. **Answer kind:** set-matching.
- **Levels:**
  1. sunlight zone
  2. twilight
  3. midnight
  4. light and colour fade
  5. glowing animals (bioluminescence)
  6. pressure and cold
  7. food falls from above

### 6. Tide Pool Explorer (ages 6–9) · built as Rock Pool Rangers (5–8)
- **Host:** Ripple · **Scene:** rocky shore at low tide.
- **Hook:** At low tide, little pools hold surprises, and Ripple's field guide is empty.
- **Interaction:** observe with a magnifier; sort by features. **Answer kind:** set-matching.
- **Levels:**
  1. shell or no shell
  2. legs, arms, none
  3. how it eats
  4. sea star is not a fish
  5. why look, don't take
  6. tide in vs out

### 7. Weather or Climate Lab (ages 10–14) · weather-and-records part built in Rewild Valley (11–14); levels 6–7 backlog
- **Host:** Ripple · **Cameo:** Zephy · **Scene:** an island weather station with records.
- **Hook:** The island's 100-year weather diary was found in the lighthouse attic.
- **Interaction:** read charts; classify statements; match evidence. **Answer kind:** choice / set-matching / numeric-tolerance (reading values).
- **Levels:**
  1. today's weather vs average
  2. read a bar chart
  3. one cold day doesn't change climate
  4. 30-year averages
  5. trend line
  6. greenhouse blanket model (labelled analogy)
  7. what people are doing (renewable energy, efficiency)
- Data shown are clearly sourced or clearly labelled as illustrative.

### 8. Rewild the Meadow (ages 9–14) · built as Rewild Valley (11–14); levels 6–7 backlog
- **Host:** Ripple · **Cameo:** Brix · **Scene:** an old car park that the village wants to turn back into meadow and stream.
- **Hook:** The village has voted to turn a car park into a home for wildlife.
- **Interaction:** place plants, ponds, paths within a budget; check biodiversity score (rule-based). **Answer kind:** set-matching (rule check).
- **Levels:**
  1. native plants
  2. water source
  3. shelter
  4. connect habitats
  5. paths that don't split habitat
  6. compare 2 designs
  7. monitor and improve

### 9. Adaptation Designer (ages 8–11)
- **Host:** Ripple · **Cameo:** Gloop · **Scene:** a "design an animal" lab.
- **Hook:** Gloop wants to imagine creatures for new planets, built from real adaptations.
- **Interaction:** choose body features for an environment; test survival. **Answer kind:** set-matching.
- **Levels:**
  1. cold
  2. hot desert
  3. dark deep sea
  4. predators
  5. two pressures
  6. environment changes: who survives well, less well, not at all

## 4. First world to build: **Ripple's Reef Rescue**

Built (the original spec, kept as written); what changed in the build is listed under "Deviations from the spec" in `docs/worlds/reef-rescue.md`.

**Why first:** the owner's example; reefs connect food webs, partnerships, human impact and solutions in one place; it produces a vivid restoration arc (white → colourful) that rewards learning visibly.

### 4.1 Objective and skills
"Child can explain how a reef food chain works, what corals need, why reefs bleach, and which actions help them recover." L0–L1 `nature.habitat.needs` (Lm 1); L2–L3 `nature.web.chain` (Lm 3); L4 `nature.reef.coral` (Lm 4); L5 `nature.reef.bleaching` (Lm 5); L6–L7 `nature.reef.restore` / `nature.web.change` (Lm 6); L8 `nature.reef.restore` (Lm 8); L9 `nature.reef.bleaching` data (Lm 9).

### 4.2 Story
| Beat | Line (`rr.`) |
|---|---|
| intro1 | "Ripple lives in the kelp beside a bright coral reef." |
| intro2 | "But after a very hot summer, part of the reef turned white." |
| intro3 | "The coral isn't gone. It's weak, and it needs help to recover." |
| intro4 | "Let's learn how the reef works and help it bloom again!" |
| between2 | "Look! The fish are coming back to the reef." |
| between4 | "Corals have tiny partners living inside them." |
| between6 | "Time to plant new coral pieces on the reef frame." |
| outro1 | "The reef is full of colour again!" |
| outro2 | "You learned how the reef works and chose ways to help." |
| outro3 | "Here's your Reef Guardian shell!" |

### 4.3 Board
- A side-view reef scene with zones (shallow reef, sandy patch, seagrass). Coral patches show their state: colourful, pale, white.
- Creature cards (original art): parrotfish, surgeonfish, sea urchin, green sea turtle, reef shark, small damselfish, sea cucumber, algae, seagrass. Avoid clownfish (strongly associated with a famous film) to keep art clearly original.
- Modes: **chain** (drag cards into an ordered chain with arrows "gives energy to"), **choice** (tap a card), **sort** (Help / Harm bins), **plant** (drag coral fragments onto frame slots), **chart** (tap a bar on a weekly temperature chart).
- Each correct step brings colour back to one reef patch (state persists through the round, so the reef visibly recovers).

### 4.4 Generator rules (seeded; facts from an authored, reviewed fact table)
| Level | Item | Answer | Validation | Distractor / misconception |
|---|---|---|---|---|
| 0 tutorial | "Parrotfish eats…" | choice (algae) | equality | pointing hand |
| 1 | who eats what (6 facts: parrotfish→algae, surgeonfish→algae, urchin→algae, turtle→seagrass, shark→fish, sea cucumber→sand detritus) | choice of 3 | equality | a food from another animal |
| 2 | 3-link chain: sun → algae → grazer | sequence | exact | reversed arrows (eater before food) |
| 3 | 4-link chain: sun → algae → small fish → reef shark | sequence | exact | grazer placed as top predator |
| 4 | "Coral is a…" (animal) then "Its tiny algae partners give it…" (food and colour) | choice + choice | equality | rock, plant |
| 5 | bleaching cause chain: water gets too warm → coral pushes out its algae → coral turns white → coral is hungry and weak (can recover if water cools) | sequence (4) | exact | "bleach chemicals" card |
| 6 | sort 6 cards: help (less pollution washing into the sea, protecting grazing fish, careful boating/anchoring, coral nurseries, cooler water) vs harm (very warm water, runoff pollution, overfishing grazers, anchors dropped on coral) | set-matching | accepted sets | "touching coral helps it" |
| 7 | algae smothering coral: which animals to protect/return? | set (choose all grazers from 5) | accepted set | top predator only |
| 8 | plant 4 coral fragments on a frame with 8 slots: rule = shallow (light), not in shade of an overhang, not covered by algae, not on sand that shifts | set-matching | rule check | deep dark slots |
| 9 | 12-week sea-temperature bar chart (illustrative values) with a dashed "usual summer high" line: "When was the coral most at risk?" (longest run above the line) / "How many weeks above?" | choice / number | equality | the single hottest week vs the longest run |

Constraints: L1 round covers ≥4 different animals; L6 round has ≥2 help and ≥2 harm cards; L9 charts have a unique longest run, distinct from the hottest single week in ≥50% of items.

### 4.5 Hint ladder
- **First miss:** the wrong card floats back; Dabble's zoom bubble shows the relevant clue (a parrotfish nibbling algae; algae inside a coral polyp; a thermometer over the reef); concept line plays.
- **Second miss (model):** cards move into place one by one with arrows drawn and narrated; the child taps to confirm (errorless).

### 4.6 Helper explanations (Dabble)
- `rr.help.chain` "Arrows show where the energy goes: from the food to the eater."
- `rr.help.sun` "Every food chain starts with the sun. Algae and seagrass use sunlight to make food."
- `rr.help.coral` "Coral is an animal! Tiny algae live inside it and share the food they make."
- `rr.help.bleach` "When water stays too warm, coral pushes out its algae and turns white. If the water cools, it can recover."
- `rr.help.grazers` "Fish and urchins that eat algae keep it from covering the coral."
- `rr.help.plant` "New coral needs sunlight and a clean, steady place to grow."
- `rr.help.chart` "Look for weeks above the dashed line. Many warm weeks in a row are the hardest for coral."

### 4.7 Voice lines (prefix `rr.`; ≈46 ids)
Prompts: `rr.prompt.eats` "What does the {animal} eat?" · `rr.prompt.chain` "Build the food chain, starting with the sun." · `rr.prompt.coral` "What is coral?" · `rr.prompt.partner` "What do the tiny algae give the coral?" · `rr.prompt.bleach` "Put the story of the white coral in order." · `rr.prompt.sort` "Does this help the reef or harm it?" · `rr.prompt.grazers` "Which animals keep the algae in check?" · `rr.prompt.plant` "Plant the coral pieces where they'll grow best." · `rr.prompt.chart` "When was the reef most at risk?"
Praise: `rr.praise.1` "Your arrows follow the energy!" · `rr.praise.2` "Yes, coral is an animal with tiny partners." · `rr.praise.3` "You chose actions that really help." · `rr.praise.4` "You read the chart carefully."
Retry: `rr.retry.1` "Let's take a closer look." · Idle: `rr.idle` "Drag a creature into place."
Story 10, helper 7. Variables: animal (9). **Estimate ≈ 46 ids, ≈ 70 clips.**

### 4.8 Reward
Sticker **"Reef Guardian"**: a round shell badge with a coral sprig and Ripple's kelp-leaf hat.

### 4.9 Accessibility
Creatures and slots are buttons with names; chart available as a table ("week 5: 30 °C, above usual high"); reef colour states also shown with icons (healthy / pale / white) so colour isn't the only cue; reduced motion: no swimming loops.

## 5. Accuracy notes
- Coral facts follow NOAA: corals are animals; symbiotic algae (zooxanthellae) live in their tissues and provide food and colour; heat stress causes corals to expel the algae and turn white; bleached corals are not dead but are under stress and more vulnerable, and can recover if conditions improve.
- Food-chain facts in the authored table are checked by a marine-science educator (e.g. green sea turtles graze seagrass and algae; parrotfish and surgeonfish graze algae).
- Temperature charts in L9 are labelled "example data" unless sourced (if real, cite NOAA Coral Reef Watch and the date).
- Climate content: Rewild Valley *supports* MS-ESS3-5 (reading regional temperature records: weather vs climate, 30-year normals, decade averages, one extreme day vs the trend) with labelled example data; full alignment with MS-ESS3-5's evidence for the rise in global temperatures would need `nature.climate.causes` (not built). Factual, age-appropriate, with solutions. Rewild Valley's science claims (food-web table, decomposers, "about a tenth", climate wording, climate-action line) are **flagged for review by a science educator or ecologist** and publishing waits for it (`docs/worlds/rewild-valley.md`).

## 6. Age-appropriateness and safety
- Hopeful framing: every problem shown is paired with real actions people take (nurseries, protected areas, cleaner water).
- No dead or suffering animals depicted; white coral is shown as "pale and tired", recovering with help.
- No guilt messages aimed at children or families; actions are framed as what communities and scientists do, with small things kids can do.
- Tide-pool and nature content teaches "look, don't take" and staying safe near water with grown-ups.
