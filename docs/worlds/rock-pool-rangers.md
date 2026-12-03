# Ripple's Rock Pool Rangers (`rock-pool-rangers`)

Ages 5–8 · Nature library (`nature`, "Wild Shore"), **second stop of the Nature journey** (after Riverbank Homes 3–5, before Reef Rescue 8–12) · host **Ripple**, helper **Dabble** (with her magnifier; explains each inner game and every first miss), cameo **Yonder** (a hermit crab who "knows every pool") · music `wild-shore` (journey theme, D-050; the journey has no B variant) · analytics prefix `rp`.
Code: `src/games/rock-pool-rangers/`. Registry: `src/content/packs/rock-pool-rangers/`. Plan: JOURNEYS_PLAN §3 "N2".

## Objective
"Child can observe and sort rock-pool animals by their features (shell or no shell; legs, arms or neither; fish or not), explain how shore animals stay wet when the tide goes out and that the tide comes back in, count how many kinds of animals live in a pool rather than how many animals, build a simple food chain with arrows from food to eater, and choose the kind and safe things to do at a rock pool."

| Skill | Status (pack) | Inner game | Levels (0-based) | Aligned with (re-check in validation) |
|---|---|---|---|---|
| `nature.ocean.pool` (new topic `nature.ocean`) | spec, registered here, ages widened 6–9 → 5–9 | Field Guide Sort, Is It a Fish? | 0–7 | 2-LS4-1 (context: observe the variety of life in a habitat), 4-LS1-1 (context: structures) |
| `nature.habitat.needs` | existing (library-nature) | Tide Clock: stay wet | 2–7 | K-ESS3-1 (context: animals live where their needs are met) |
| `nature.ocean.tides` (topic `nature.ocean`) | **new** (ages 6–9) | Tide Clock: what the tide does | 5–7 | 1-ESS1-1 (context: patterns that can be predicted); tide timing is simplified (labelled) |
| `nature.diversity.habitats` (new topic `nature.diversity`) | spec, registered here, ages widened 6–8 → 5–8 | Pool Count | 3–7 | 2-LS4-1 |
| `nature.web.chain` | existing (library-nature), intro | Who Eats Whom | 4–7 (a 7–8 stretch) | 5-LS2-1 (context; the chain is an intro, no sun link) |
| `nature.conserve.care` (new topic `nature.conserve`) | **new** (ages 3–8), shared with riverbank-homes | Ranger's Promise | 0–7 | K-ESS3-3 (context: reduce human impact) |

Prerequisites: `nature.ocean.pool` → `nature.habitat.needs`, `nature.diversity.habitats` → `nature.habitat.needs` (both inside this world; `nature.web.chain` → `nature.habitat.needs` is inside too). A new child aged 5–8 can play the world on day one (unit-tested with the daily planner).

## Story (all voiced, all captioned)
Intro: "The tide is out! Little rock pools are full of life." · "But Ripple's field guide is empty. Not one drawing yet!" · "Dabble brought her magnifier. Yonder the hermit crab knows every pool!" · Ripple: "Rock pools are for exploring with a grown-up. Let's be Rangers!" Between items (after 2, 4, 6): "Two new pages! The tide line has moved a little." · Yonder: "Psst! Empty shells are homes for hermit crabs like me." · "The tide is turning. One more pool, then the Ranger's Promise!" Outro: "The tide is coming back in. Time to step back from the pools." · Ripple, over the guide with this round's drawings: "Look at all the drawings in your field guide!" · "You kept the Ranger's Promise. Here's your **Rock Pool Ranger** badge!"

**Field guide.** Every solved item draws one page (an original drawing, the name and one fact) that pops up on the board while the praise plays; the strip above the board counts the pages, and the outro shows them. Facts are printed and announced to screen readers; they are not voiced (see Flagged). **Tide line.** The strip's tide line is a progress bar: the sea creeps in one step per solved item and never moves on its own. **No answer is ever timed.**

## Five inner games and the finale
Every item names its form in `params.mode` (and `variety`, so the round picker tells forms apart). Index 0–6 of each band rotate through the level's forms (the newest first); index 7 is the Ranger's Promise (`closer: true`, R5a), so **every round ends with the promise**.

| Inner game · form | Scene | Interaction | Answer | Why this interaction |
|---|---|---|---|---|
| **Field Guide Sort** · shell1 (tutorial) | three animals, one with a shell | tap the picture | `choice` (3) | the gentlest first look: one feature, one tap |
| · shell | 3–4 animal cards; pages "Shell" / "No shell" | drag or tap-tap onto pages; Ready | `match` (2) | sorting by one feature (the plan's "shell / no shell") |
| · legs | 3–4 animal cards; pages "Legs" / "Arms" / "Neither" | drag or tap-tap; Ready | `match` (3) | body plans; legs are seen, never counted |
| **Is It a Fish?** · fish1 | one fish, a sea star or a jellyfish, one more | tap the fish | `choice` (3) | the named misconception, one at a time |
| · fishes | 5–6 animals, 1–2 fish, always a sea star and a jellyfish | tap every fish, then Ready | `set` | the full judgement, with partial-credit marking |
| **Tide Clock** · hide | the tide is out; three pictures of one animal: its own way to stay wet, a hot dry rock (or wide open in the sun), the dry sand | tap a picture | `choice` (3) | needs: water; crabs hide under wet seaweed, blennies stay in a shady pool, anemones close up, limpets clamp down, periwinkles shut their door, mussels shut their shell |
| · tide | "What will the sea do next?" / "How often does the tide come in?" / "What happens to the rock pools?" | tap a picture | `choice` (3) | the sea comes back; about twice a day (simplified); the pools are covered again |
| **Pool Count** · kinds | one pool with N animals of K kinds | a number in the tray (numerals with dots) | `number` (4 choices incl. N) | "kinds" ≠ "animals": the animal count is offered so the slip reaches the diagnosis |
| · compare | two pools: one has more animals but fewer kinds | tap a pool, or "The same" in the tray | `choice` (3) | the plan's trap "more animals means more kinds"; from level 7 the pools can tie on kinds |
| **Who Eats Whom** · eats | the hungry animal; three foods (its food, one of its eaters, one more) | tap a picture | `choice` (3) | food → eater, before arrows |
| · chain | 3–4 spaces joined by arrows; "food" under the first, "eater" under the last | tap (or drag) cards in order; Undo; Ready | `sequence` | arrow direction: energy goes from the food to the eater |
| **Ranger's Promise** (finale) | 3–5 shore actions; boxes "Do" ✓ / "Don't" ✗ | drag or tap-tap; Ready | `match` (2) | the plan's helps / harms, as a child-sized promise; one safety card every time |

Food chains used (food first): seaweed → periwinkle → shore crab (→ gull); plankton → mussel → dog whelk (→ shore crab); plankton → mussel → sea star. "What does it eat?": periwinkle (seaweed; wrong: shore crab = an eater of it, sea star), mussel (plankton; wrong: sea star, dog whelk = both eat mussels), dog whelk (mussel; wrong: shore crab = an eater of it, seaweed).

Promise actions, in opposite pairs (one card per pair per item): explore with a grown-up / on your own; walk slowly on slippery rocks / run on the wet rocks; put rocks back the way you found them / leave a rock upside down; leave empty shells for hermit crabs / take all the empty shells home; look closely, then put animals back / take a crab home in a bucket; take your litter home / pull an anemone off its rock.

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3) | Forms (rotation) | Parameters |
|---|---|---|---|
| 0 | tutorial; shell or no shell (pick, then sort); the Ranger's Promise | shell1 shell | shell 3 cards; promise 3 |
| 1 | Is It a Fish?: fins, gills, a tail; sea stars and jellyfish are not fish | fish1 shell1 shell | |
| 2 | Tide Clock: at low tide animals hide or close up to stay wet | hide fish1 shell hide shell1 | |
| 3 | Pool Count: count kinds, not animals; legs / arms / neither | kinds legs hide fish1 shell | shell 4 cards; kinds 2–3 (≤ 6 animals); legs 3 |
| 4 | Who Eats Whom: what does it eat (food → eater); find every fish | eats fishes kinds legs hide shell | promise 4; fishes 5 (1–2 fish) |
| 5 | food chains with arrows (3 links); the tide comes back, about twice a day | chain tide eats fishes kinds legs hide | kinds 3–4 (≤ 7); legs 4 |
| 6 | two pools: more animals is not more kinds | compare chain tide legs fishes eats kinds | promise 5; fishes 6 (2 fish) |
| 7 | 4-link chains; "the same number of kinds" can be right | chain compare fishes tide legs kinds hide | kinds 3–5 (≤ 8) |

Bigger sets (cards, animals, fish, promise cards) are not counted as new ideas. Level 0's tutorial: three animals, one with a shell; the runner's pointing hand rests on it. **Pacing:** `stepUpAfter` 3, so an all-first-try round climbs at most two bands (after items 3 and 6) and meets at most two new inner games; Dabble explains every form the first time it appears in a round (`helper.explainKey`, D-044). Both are unit-tested, and a first-try round still reaches level + 3 (path U1 rule).

## Misconceptions → diagnosed first-miss hint (Dabble) → board help
The first miss gets a line chosen from the wrong answer (`logic.ts`, unit-tested on the hint *text*, and every hint line is reachable); the board greys the wrong pick (or keeps right cards with a tick and sends wrong ones back). The second miss shows the worked model on the board (the right picture glows; cards go to their pages one by one; the chain builds itself; the fish shine; one of each kind lights up with a number while Ripple counts 1, 2, 3 …), then a line naming the control to press ("Now you press the glowing one." / "Now you press Ready."). After a miss, praise is about using the hint ("You used the hint and tried again. That's how Rangers learn!").

Every pick-one item has three answers (Pool Count has four numbers), so a first miss always leaves a real choice. Every plausible wrong answer is submittable.

| Form | Wrong answer | Misconception | Hint |
|---|---|---|---|
| shell1 / shell | sea star · brittle star | hard means shelled | "A sea star feels hard, but it has no shell to hide in." · "A brittle star has thin arms, but no shell to hide in." |
| | sea anemone · blenny or goby | — | "A sea anemone is soft all over. It has no shell." · "Fish have scales and fins, not a shell." |
| shell (sort) | a shelled animal on "No shell" | — | "That one hides in a hard shell. Look for the shell!" |
| legs | by the first misplaced card's true page | arms are legs; every animal has legs | "Crabs and prawns walk on legs. Look for the legs!" · "Sea stars have arms that spread out from the middle, not legs." · "Sea snails glide on one foot, and fish swim with fins. Neither!" |
| fish1 / fishes | sea star · jellyfish | **sea stars and jellyfish are fish** | "A sea star has no fins or gills, so it is not a fish." · "Its name says fish, but a jellyfish has no fins or bones." |
| | crab · anemone · prawn | anything in the sea is a fish | one line each ("A crab walks on legs. Fish swim with fins and a tail." …) |
| fishes | right picks, one fish missing | — | "Nearly! Find every animal with fins and a tail, then press Ready." (only when every pick was right, so they stay picked and Ready stays live) |
| hide | hot dry rock · wide open in the sun · dry sand | animals don't need to stay wet | "The hot sun would dry it out. It needs to stay wet!" · "Wide open, it would dry out. How can it keep water in?" · "The dry sand is far from the water. It needs to stay wet!" |
| tide | stays away · dries up · once a year · never · stay dry · wash away | the sea goes away for good | six lines, e.g. "The sea always comes back. The tide goes out, then comes in again." · "Much more often than that! The tide turns every few hours." |
| kinds | the number of animals · another number | **more animals means more kinds** (counting animals, not kinds) | "You counted every animal. Count each kind only once!" · "Find one of each kind, then count the kinds." |
| compare | the pool with more animals · "The same" · a pool when they tie | more animals means more kinds | "That pool has more animals, but lots are the same kind. Count the kinds." · "Count the kinds in each pool. Are they really the same?" · "… Does one really have more?" |
| eats | an eater of the animal · seaweed for a hunter · another animal | **arrows point from eater to food** (reversed) | "The crab eats the periwinkle! What does the periwinkle eat?" (one line per pair) · "Dog whelks are hunters. They don't eat seaweed." · "Periwinkles don't hunt sea stars. They graze on something green." |
| chain | eater first · food first but the rest out of order · other | reversed arrows | "The arrow points to the eater. Start with the food, not the hunter." · "Good start! Now, who eats the first one?" · "Start with the seaweed. It makes food from sunlight." / "Start with the plankton, the tiny food in the water." |
| promise | the first misplaced card | **empty shells are rubbish**; taking animals home helps; exploring alone is fine | one reason per action, e.g. "Empty shells are homes for hermit crabs. Leave them on the shore." · "Rock pools are only for exploring with a grown-up." · "Animals live under rocks. A rock left upside down dries them out." |

## Accuracy and safety notes
- **"Sea star", never "starfish"** (unit-tested over every line, prompt, description and fact). "Jellyfish" is kept (the common word) and taught as "not a fish".
- **Sea anemones are animals** (their page says so; they are never sorted as plants and never in the legs sort, since tentacles are neither legs nor arms).
- **Crab legs are never counted** (the 8 vs 10 trap): crabs and prawns go on the "Legs" page only; no line asks "how many legs" (unit-tested).
- **Ambiguous animals are left out of a sort**: crabs, prawns (hard skin) and hermit crabs (a borrowed shell) never appear in "shell / no shell"; jellyfish never appear in any sort.
- **Tides "about twice a day"** is a simplification (most coasts have two high tides a day, about 12 h 25 min apart; some have one). The skill objective says "simplified"; the hint for "once a year" says "the tide turns every few hours"; the explanation never gives the "how often" answer away.
- **Safety**: rock pools only with a grown-up, rocks are slippery (walk, don't run), put rocks back the way you found them, look then put animals back, never pull anemones off. Every promise item has a safety card; the story says it in the intro. The parent card says real rock pools need a grown-up and a check of the tide times.
- **Empty shells are homes for hermit crabs** (Yonder's line, a promise card and its hint).
- **Food-chain arrows go from food to eater** (energy goes from the food to the eater); the slots are labelled "food" and "eater". Facts: periwinkles graze seaweed; shore crabs eat periwinkles and dog whelks; gulls eat shore crabs; mussels sieve plankton; dog whelks and sea stars eat mussels. Seaweed is described as making its food from sunlight ("like plants" is avoided; seaweeds are algae).
- **Stay-wet behaviours**: shore crabs shelter under wet seaweed and rocks; blennies stay in pools or damp crevices; beadlet anemones retract into a jelly-like blob; limpets clamp down, sealing water under the shell; periwinkles close their door (operculum); mussels close their shells.
- Species are from a temperate north-Atlantic rocky shore; no dead or hurt animals are shown.

## Accessibility
Tap, keyboard (Tab + Enter; picking a card moves focus to the pages, placing moves to the next card or Ready; after a miss focus moves off a greyed-out card; Enter works in the worked model) and drag (sorting, chain) with tap-tap alternatives. Every control is a `<button>` with an action-describing `aria-label` that carries its state ("greyed out", "checked: right", "glowing: press this one"); pictures' labels carry the givens (animal names, the pool's contents); the right answer appears in labels and the always-mounted live regions only after it is found. Pre-readers hear: animal names when a card is picked or placed; the page and box names, the promise cards' words and the Tide Clock picture labels read once the prompt and explanation are over (any press stops the reading). Targets ≥ 64 px (the top bar's Music, Sound and Hear-it-again ≥ 44 px). Layout: on phones in portrait the food chain stacks from the food (top) down to the last eater; on very short boards (a phone on its side) the sorting cards wait in a deck and only the next card is shown, with a "+N" badge and "N more cards after this one" in its label, so no card is ever off screen. Reduced motion: no wave drift, swim, pop-in or pulsing; the model gets a dashed outline; the tide line jumps.

## Changes from the plan (JOURNEYS_PLAN §3 N2)
- **Tide Clock** has two forms: "stay wet" credits the existing `nature.habitat.needs` (it is about needs, and it keeps the world's prerequisites inside the world); "what the tide does" credits the new `nature.ocean.tides`.
- **Pool Count** uses a number answer for "how many kinds" (with interaction `choose`, so the first miss is diagnosed) and a choice for two pools; the plan's `choose-count` would have counted along on the first miss.
- **Who Eats Whom** adds "What does it eat?" before the chain, so the arrow idea arrives in two steps; chains start with seaweed or plankton, not the sun (an intro; Reef Rescue adds the sun).
- **Ranger's Promise** boxes are "Do" / "Don't" (the plan's helps / harms), so safety cards ("Explore the rocks on your own") fit without calling them "harms".
- Levels: 8 (0–7).

## Integration notes (main agent)
- Shared ids: `nature.conserve.care` and the topic `nature.conserve` are also planned for riverbank-homes (3–5); keep one declaration (the lower-age pack) and drop it here. `nature.conserve` is also planned for rewild-valley.
- `World.handoff`: chains (levels 5–7) are a 7–8 stretch; the main agent may set a handoff to Reef Rescue.
- Voice: 163 `rp.*` ids (no `vary` combinations beyond the hide/eats prompts: 2 + 4 + 3 = 9 variants) to render with Kokoro; speakers ripple, dabble, yonder and the narrator.

## Flagged for review
1. Field-guide facts are printed and announced to screen readers, but not voiced (the runner moves on after praise; a voiced fact would be cut off). A runner hook to speak a line after praise would fix it.
2. Tide timing "about twice a day" is labelled a simplification in the objective and this doc; a science educator should confirm the wording.
3. `nature.web.chain` is registered 7–10 and taught here from level 4 ("what does it eat") and level 5 (chains): a stretch for 7–8.
4. Engagement claims are hypotheses; no child testing has been done.
