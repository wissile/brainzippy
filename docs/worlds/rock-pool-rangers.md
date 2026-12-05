# Ripple's Rock Pool Rangers (`rock-pool-rangers`)

Ages 5–8 · Nature library (`nature`, "Wild Shore"), **second stop of the Nature journey** (after Riverbank Homes 3–5, before Reef Rescue 8–12) · host **Ripple**, helper **Dabble** (with her magnifier; explains each inner game and every first miss), cameo **Yonder** (a hermit crab who "knows every pool") · music `wild-shore` (journey theme, D-050; the journey has no B variant) · analytics prefix `rp`.
Code: `src/games/rock-pool-rangers/`. Registry: `src/content/packs/rock-pool-rangers/`. Plan: JOURNEYS_PLAN §3 "N2".

## Objective
"Child can observe and sort rock-pool animals by their features (shell or no shell; legs, arms or neither; fish or not), explain how shore animals stay wet when the tide goes out and that the tide comes back in, count how many kinds of animals live in a pool rather than how many animals, build a simple food chain with arrows from food to eater, and choose the kind and safe things to do at a rock pool."

| Skill | Status (pack) | Inner game | Levels (0-based) | Aligned with (re-check in validation) |
|---|---|---|---|---|
| `nature.ocean.pool` (new topic `nature.ocean`) | spec, registered here, ages widened 6–9 → 5–9 | Field Guide Sort, Is It a Fish? | 0–7 | 2-LS4-1 (context: observe the variety of life in a habitat), 4-LS1-1 (context: structures) |
| `nature.habitat.needs` | existing (library-nature) | Tide Clock: stay wet (pick 2–4; match 5, 7) | 2–7 | K-ESS3-1 (context: animals live where their needs are met) |
| `nature.ocean.tides` (topic `nature.ocean`) | **new** (ages 6–9) | Tide Clock: what the tide does | 5–7 | 1-ESS1-1 (context: patterns that can be predicted); tide timing is simplified (labelled) |
| `nature.diversity.habitats` (new topic `nature.diversity`) | spec, registered here, ages widened 6–8 → 5–8 | Pool Count | 3–7 | 2-LS4-1 |
| `nature.web.food-eater` (topic `nature.web`) | **new** (ages 5–8): tell the food from the eater; a 3–4 link chain from food to eater | Who Eats Whom | 4–7 | 5-LS2-1 (context; an intro, no sun link) |
| `nature.conserve.care` (new topic `nature.conserve`) | **new** (ages 3–8), shared with riverbank-homes (same title "Gentle explorer", ages and prerequisites) | Ranger's Promise | 0–7 | K-ESS3-3 (context: reduce human impact) |

Prerequisites: `nature.ocean.pool` → `nature.habitat.needs`, `nature.diversity.habitats` → `nature.habitat.needs` (both inside this world); `nature.web.food-eater` has none. Who Eats Whom used to credit `nature.web.chain` (registered 7–10, "sun to top predator"); it now credits the intro skill `nature.web.food-eater`, and the main agent makes that a prerequisite of `nature.web.chain` at integration (library-nature is not edited here). A new child aged 5–8 can play the world on day one (unit-tested with the daily planner).

## Story (all voiced, all captioned)
Intro: "The tide is out! Little rock pools are full of life." · "But Ripple's field guide is empty. Not one drawing yet!" · "Dabble brought her magnifier. Yonder the hermit crab knows every pool!" · Ripple: "Rock pools are for exploring with a grown-up. Let's be Rangers!" Between items (after 2, 4, 6): "Your field guide is filling up! The tide line has moved a little." (it used to say "Two new pages!", which was false when the second item drew a page already drawn) · Yonder: "Psst! Empty shells are homes for hermit crabs like me." · "The tide is turning. One more pool, then the Ranger's Promise!" Outro: "The tide is coming back in. Time to step back from the pools." · Ripple, over this round's pages: "Look at all the drawings in your field guide! Tap one to hear it." · Ripple reads the fact of the newest page (the promise's page, shown big with its fact) · "You kept the Ranger's Promise. Here's your **Rock Pool Ranger** badge!"

**Field guide.** Every solved item draws one page (an original drawing, the name and one fact) that pops up on the board.
- **Facts are voiced** (`rp.fact.*`, 17 lines, Ripple). After the praise has finished (never over it), Ripple reads the fact of a page that is new to this round, unless a story line is due after that item (2, 4, 6); the last item's page is read in the outro. The runner speaks it as the "between" line (`story.between`, looked up when due), so the next item waits for it.
- The pop-up has a **speaker button** (64 px; live once the praise is over) to hear the fact again; it goes to a corner of the board where it covers no control. Screen readers get "New field guide page: …" after the praise, with the fact when it is not being read aloud (it is captioned when it is).
- **The outro's pages are buttons**: a tap reads that page's fact and prints it under the pages; a tap on a page never moves the story on.
- **The guide is kept on the device** (`localStorage` key `bz.rp.guide`: `{ v: 1, pages: ["limpet", …] }`, page ids only, no personal data, never sent). The strip counts this round's pages; screen readers also hear "N of 17 in your guide", and the outro shows it. The key is trusted only once this world has a stored level (set when a round completes), so a parent's "delete everything on this device" also empties the guide.

**Tide line.** The strip's tide line is a progress bar: the sea (a deep blue with an ink edge, 3.5:1 against the sand) creeps in one step per solved item and never moves on its own. **No answer is ever timed.**

## Five inner games and the finale
Every item names its form in `params.mode` (and `variety`, so the round picker tells forms apart). Index 0–6 of each band rotate through the level's forms (the newest first); index 7 is the Ranger's Promise (`closer: true`, R5a), so **every round ends with the promise**.

| Inner game · form | Scene | Interaction | Answer | Why this interaction |
|---|---|---|---|---|
| **Field Guide Sort** · shell1 (tutorial) | three animals, one with a shell | tap the picture | `choice` (3) | the gentlest first look: one feature, one tap |
| · shell | 3–4 animal cards; pages "Shell" / "No shell" | drag or tap-tap onto pages; Ready | `match` (2) | sorting by one feature (the plan's "shell / no shell") |
| · legs | 3–4 animal cards; pages "Legs" / "Arms" / "Neither" | drag or tap-tap; Ready | `match` (3) | body plans; legs are seen, never counted |
| **Is It a Fish?** · fish1 | one fish, a sea star or a jellyfish, one more | tap the fish | `choice` (3) | the named misconception, one at a time |
| · fishes | 5–6 animals, 1–2 fish, always a sea star and a jellyfish | tap every fish, then Ready | `set` | the full judgement, with partial-credit marking |
| **Tide Clock** · hide | the tide is out; three pictures of one animal: its own way to stay wet, a hot dry rock (or wide open in the sun; the limpet "lifts its shell in the sun"), the dry sand | tap a picture | `choice` (3) | needs: water; crabs hide under wet seaweed, blennies stay in a shady pool, anemones pull in their tentacles, limpets clamp down, periwinkles shut their door, mussels shut their shell |
| · wet (from level 5) | three animal cards; three pages, each a way of staying wet (words + an icon of the way, never the animal) | drag or tap-tap; Ready | `match` (3) | the pick-one form's right picture was always the only one without the sun; here every option is a real way of staying wet, right for exactly one of the three animals |
| · tide | "What will the sea do next?" / "How often does the tide come in?" / "What happens to the rock pools?" | tap a picture | `choice` (3) | the sea comes back; about twice a day (simplified); the pools are covered again |
| **Pool Count** · kinds | one pool with N animals of K kinds | a number in the tray (numerals with dots) | `number` (4 choices incl. N) | "kinds" ≠ "animals": the animal count is offered so the slip reaches the diagnosis |
| · compare | two pools: one has more animals but fewer kinds | tap a pool, or "The same" in the tray | `choice` (3) | the plan's trap "more animals means more kinds"; from level 7 the pools can tie on kinds |
| **Who Eats Whom** · eats | the hungry animal; three foods (its food, one of its eaters, one more) | tap a picture | `choice` (3) | food → eater, before arrows |
| · chain | 3–4 spaces joined by arrows; "food" under the first, "eater" under the last | tap (or drag) cards in order; Undo; Ready | `sequence` | arrow direction: energy goes from the food to the eater |
| **Ranger's Promise** (finale) | 3–5 shore actions; boxes "Do" ✓ / "Don't" ✗ | drag or tap-tap; Ready | `match` (2) | the plan's helps / harms, as a child-sized promise; one safety card every time |

Food chains used (food first): seaweed → periwinkle → shore crab (→ gull); plankton → mussel → dog whelk (→ shore crab); plankton → mussel → sea star. "What does it eat?": periwinkle (seaweed; wrong: shore crab = an eater of it, sea star), mussel (plankton; wrong: sea star, dog whelk = both eat mussels), dog whelk (mussel; wrong: shore crab = an eater of it, seaweed).

Promise actions, in groups that never share a set (one card per group per item): safety — explore with a grown-up / on your own; walk slowly on slippery rocks / run on the wet rocks; **look at a jellyfish without touching / poke a jellyfish**; care — put rocks back the way you found them / leave a rock upside down; leave empty shells for hermit crabs / take all the empty shells home; look closely, then put animals back / take a crab home in a bucket; take your litter home / pull an anemone off its rock / **pull a limpet off its rock**. The promise draws the page of an animal one of its cards is about (a jellyfish card first; else crab, hermit crab, anemone or limpet), so the outro's read-aloud fact fits the promise.

Stay-wet match triples (levels 5 and 7 use different ones): never two animals whose ways a child could swap — the shore crab and the blenny (a crab can sit in a pool, a blenny under seaweed), the mussel and the periwinkle (both "shut" a shell), the mussel and the limpet (a limpet's shell clamps down).

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3) | Forms (the band's 7 slots, in order) | Parameters |
|---|---|---|---|
| 0 | tutorial; shell or no shell (pick, then sort); the Ranger's Promise | shell1 shell shell1 shell shell1 shell shell1 | shell 3 cards (1 shell + 2 soft or spiny); promise 3 |
| 1 | Is It a Fish?: fins, gills, a tail; sea stars and jellyfish are not fish | fish1 shell1 shell fish1 shell shell1 shell | shell 3 cards (2 shells) |
| 2 | Tide Clock: at low tide animals hide or close up to stay wet | hide fish1 shell hide shell1 fish1 shell | stay-wet animals: shore crab, limpet |
| 3 | Pool Count: count kinds, not animals; legs / arms / neither | kinds legs hide fish1 shell kinds legs | shell 4 cards; kinds 2–3 (≤ 6 animals); legs 3; blenny, periwinkle |
| 4 | Who Eats Whom: what does it eat (food → eater); find every fish | eats fishes kinds legs hide shell fish1 | promise 4; fishes 5 (1–2 fish); the periwinkle eats; anemone, mussel |
| 5 | food chains with arrows (3 links); the tide comes back; match each animal to its own way of staying wet | chain tide wet eats fishes kinds legs | kinds 3–4 (≤ 7); legs 4; chains weed3 / whelk3; the mussel eats; "what next?" |
| 6 | two pools: more animals is not more kinds | compare chain tide legs fishes eats kinds | promise 5; fishes 6 (2 fish); chain star3; the dog whelk eats; "how often?" |
| 7 | 4-link chains; "the same number of kinds" can be right | chain compare fishes tide legs kinds wet | kinds 3–5 (≤ 8); chains weed4 / whelk4; "the pools?" |

Bigger sets (cards, animals, fish, promise cards) are not counted as new ideas; the stay-wet match (level 5) is a harder form of level 2's idea, so level 5 has three new forms but two new ideas. Level 0's tutorial: three animals, one with a shell; the runner's pointing hand rests on it.

**Pacing (review fix M5).** `stepUpAfter` 3, so an all-first-try round climbs at most two bands (after items 3 and 6) and still reaches level + 3 (path U1 rule). The forms a level introduces share the R5 variety key `"new"`, so the round picker (least-used kind first) serves one of them first and then forms the child already knows; after a step-up the higher band's own new forms come last. Result (unit-tested over every level × 120 seeds): a first-try round meets at most three forms new at its level or above, and at most one from a level above its start (it was five at levels 3–4). Dabble explains every form the first time it appears in a round (`helper.explainKey`, D-044).

**No repeats in a round (review fix L5).** Items of one form in one band take different animals (a shuffle of the band's shared seed, `GeneratorBand`), and each level draws from its own part of the bank: stay-wet animals per level (above), the hungry animal per level (4 periwinkle, 5 mussel, 6 dog whelk), the tide question per level, the chains per level, the pool's first kind per level, the fish pairs and third animals per level, and the shell mixes per level. Unit-tested: no item (answer and picture) twice, and no stay-wet animal, hungry animal or tide question twice, in first-try, second-try and struggling rounds at every level. The cost is less variety between replays of one level (e.g. level 4 always asks what the periwinkle eats); the option order and the other animals still change.

## Misconceptions → diagnosed first-miss hint (Dabble) → board help
The first miss gets a line chosen from the wrong answer (`logic.ts`, unit-tested on the hint *text*, and every hint line is reachable); the board greys the wrong pick (or keeps right cards with a tick and sends wrong ones back). The second miss shows the worked model on the board (the right picture glows; cards go to their pages one by one; the chain builds itself; the fish shine; one of each kind lights up with a number while Ripple counts 1, 2, 3 …), then a line naming the control to press ("Now you press the glowing one." / "Now you press Ready."). After a miss, praise is about using the hint ("You used the hint and tried again. That's how Rangers learn!").

Every pick-one item has three answers (Pool Count has four numbers), so a first miss always leaves a real choice. Every plausible wrong answer is submittable.

| Form | Wrong answer | Misconception | Hint |
|---|---|---|---|
| shell1 / shell | sea star · brittle star | hard means shelled | "A sea star feels hard, but it has no shell to hide in." · "A brittle star has thin arms, but no shell to hide in." |
| | sea anemone · blenny or goby | — | "A sea anemone is soft all over. It has no shell." · "Fish have scales and fins, not a shell." |
| shell (sort) | a shelled animal on "No shell" | — | "That one hides in a hard shell. Look for the shell!" |
| legs | by the first misplaced card's true page | arms are legs; every animal has legs | "Crabs and prawns walk on legs. Look for the legs!" · "Sea stars have arms that spread out from the middle, not legs." · "Shellfish like mussels and limpets, and fish, have no legs or arms. Neither!" |
| fish1 / fishes | sea star · jellyfish | **sea stars and jellyfish are fish** | "A sea star has no fins or gills, so it is not a fish." · "Its name says fish, but a jellyfish has no fins or bones." |
| | crab · anemone · prawn | anything in the sea is a fish | one line each ("A crab walks on legs. Fish swim with fins and a tail." …) |
| fishes | right picks, one fish missing | — | "Nearly! Find every animal with fins and a tail, then press Ready." (only when every pick was right, so they stay picked and Ready stays live) |
| hide | hot dry rock · wide open in the sun · the limpet lifting its shell · dry sand | animals don't need to stay wet | "The hot sun would dry it out. It needs to stay wet!" · "Wide open, it would dry out. How can it keep water in?" · "With its shell lifted, it would dry out. How can it keep water in?" · "The dry sand is far from the water. It needs to stay wet!" |
| wet | the first animal on a way that is not its own | ways are interchangeable | its body clue, without the answer: "A shore crab can't close up. Where could it hide and stay wet?" · "A blenny is a fish. It needs to stay in water!" · "A sea anemone has no shell to shut. What can it pull in?" · "A limpet has no door. It holds on to its rock very tight." · "Look at the periwinkle's shell. It has a little door!" · "A mussel has two shells that fit together." |
| tide | stays away · dries up · once a year · never · stay dry · wash away | the sea goes away for good | six lines, e.g. "The sea always comes back. The tide goes out, then comes in again." · "Much more often than that! The tide turns every few hours." |
| kinds | the number of animals · another number | **more animals means more kinds** (counting animals, not kinds) | "You counted every animal. Count each kind only once!" · "Find one of each kind, then count the kinds." |
| compare | the pool with more animals · "The same" · a pool when they tie | more animals means more kinds | "That pool has more animals, but lots are the same kind. Count the kinds." · "Count the kinds in each pool. Are they really the same?" · "… Does one really have more?" |
| eats | an eater of the animal · seaweed for a hunter · another animal | **arrows point from eater to food** (reversed) | "The crab eats the periwinkle! What does the periwinkle eat?" (one line per pair) · "Dog whelks are hunters. They don't eat seaweed." · "Periwinkles don't hunt sea stars. They graze on something green." |
| chain | eater first · food first but a later link wrong · other | reversed arrows | "The arrow points to the eater. Start with the food, not the hunter." · the card before the **first wrong link**: "Good start! Now, what eats the seaweed?" / "… who eats the periwinkle?" (it used to always name the first card) · "Start with the seaweed. It makes food from sunlight." / "Start with the plankton, the tiny food in the water." |
| promise | the first misplaced card | **empty shells are rubbish**; taking animals home helps; exploring alone is fine; a jellyfish on the sand is safe to touch | one reason per action, e.g. "Empty shells are homes for hermit crabs. Leave them on the shore." · "Rock pools are only for exploring with a grown-up." · "Animals live under rocks. A rock left upside down dries them out." · "Never touch a jellyfish, even on the sand. It can sting!" · "A limpet holds on tight to its rock. Pulling it off can hurt it." |

## Accuracy and safety notes
- **"Sea star", never "starfish"** (unit-tested over every line, prompt, description and fact). "Jellyfish" is kept (the common word) and taught as "not a fish".
- **Sea anemones are animals** (their page says so; they are never sorted as plants and never in the legs sort, since tentacles are neither legs nor arms).
- **Crab legs are never counted** (the 8 vs 10 trap): crabs and prawns go on the "Legs" page only; no line asks "how many legs" (unit-tested).
- **Ambiguous animals are left out of a sort**: crabs, prawns (hard skin) and hermit crabs (a borrowed shell) never appear in "shell / no shell"; jellyfish never appear in any sort.
- **Tides "about twice a day"** is a simplification (most coasts have two high tides a day, about 12 h 25 min apart; some have one). The skill objective says "simplified"; the hint for "once a year" says "the tide turns every few hours"; the explanation never gives the "how often" answer away, and neither does the tide page's fact, which is now read aloud: "The Moon's pull helps make the tide go out and come back in." (simplified: the Sun's pull matters too).
- **Jellyfish**: "A jellyfish is not a fish. Never touch one: it can sting!" (a stranded jellyfish can still sting); the promise has "Look at a jellyfish without touching" / "Poke a jellyfish".
- **Limpets**: lifting the shell (not "opening wide") is what dries a limpet out; the limpet fact is its homing ("goes back to its very own spot"), so it does not give away the stay-wet answer.
- **Safety**: rock pools only with a grown-up, rocks are slippery (walk, don't run), put rocks back the way you found them, look then put animals back, never pull anemones off. Every promise item has a safety card; the story says it in the intro. The parent card says real rock pools need a grown-up and a check of the tide times.
- **Empty shells are homes for hermit crabs** (Yonder's line, a promise card and its hint).
- **Food-chain arrows go from food to eater** (energy goes from the food to the eater); the slots are labelled "food" and "eater". Facts: periwinkles graze seaweed; shore crabs eat periwinkles and dog whelks; gulls eat shore crabs; mussels sieve plankton; dog whelks and sea stars eat mussels. Seaweed is described as making its food from sunlight ("like plants" is avoided; seaweeds are algae).
- **Stay-wet behaviours**: shore crabs shelter under wet seaweed and rocks; blennies stay in pools or damp crevices; beadlet anemones retract into a jelly-like blob; limpets clamp down, sealing water under the shell; periwinkles close their door (operculum); mussels close their shells.
- Species are from a temperate north-Atlantic rocky shore; no dead or hurt animals are shown.
- **Pictures never give the answer away**: the sort pages show the feature (an empty shell outline, crossed out for "No shell"; a jointed leg; an arm; a plain body), never an animal that is dealt as a card; the prompt icon is Dabble's magnifier for Is It a Fish?, a pool for Pool Count and a chain of arrows for the food chain.
- Periwinkles and dog whelks (two spiral sea snails) are never in the same counting pool.

## Accessibility
Tap, keyboard (Tab + Enter; picking a card moves focus to the pages, placing moves to the next card or Ready; after a miss focus moves off a greyed-out card; Enter works in the worked model) and drag (sorting, chain) with tap-tap alternatives. Every control is a `<button>` with an action-describing `aria-label` that carries its state ("greyed out", "checked: right", "glowing: press this one"); pictures' labels carry the givens (animal names, the pool's contents); the right answer appears in labels and the always-mounted live regions only after it is found. Pre-readers hear: animal names when a card is picked or placed; the page and box names, the promise cards' words and the Tide Clock picture labels read once the prompt and explanation are over (any press stops the reading). Targets ≥ 64 px (the top bar's Music, Sound and Hear-it-again ≥ 44 px). Layout: on phones in portrait the food chain stacks from the food (top) down to the last eater; the chain's arrows grow with the spaces (up to ~45 px on a tablet). **Cards always keep their picture**: when the cards can't all fit with a picture of about 40 px (promise cards: plus two lines of words), they wait in a deck and only the next card is shown, with a "+N" badge and "N more cards after this one" in its label, so no card is ever off screen or words-only. Placed cards inside a page wrap into rows at the largest size that fits, and the worked model names each card as it goes to its page. On short landscape screens (a phone on its side) the tray (Ready, Undo, the numbers, "The same") stands beside the board, so the board gets the height (pools and cards are drawn bigger); the worked model's numbers in a pool are drawn at a fixed 14 px. Reduced motion: no wave drift, swim, pop-in or pulsing; the model (cards, numbers, "The same" and Ready) gets a dashed gold outline; the tide line jumps.

## Changes from the plan (JOURNEYS_PLAN §3 N2)
- **Tide Clock** has two forms: "stay wet" credits the existing `nature.habitat.needs` (it is about needs, and it keeps the world's prerequisites inside the world); "what the tide does" credits the new `nature.ocean.tides`.
- **Pool Count** uses a number answer for "how many kinds" (with interaction `choose`, so the first miss is diagnosed) and a choice for two pools; the plan's `choose-count` would have counted along on the first miss.
- **Who Eats Whom** adds "What does it eat?" before the chain, so the arrow idea arrives in two steps; chains start with seaweed or plankton, not the sun (an intro; Reef Rescue adds the sun).
- **Ranger's Promise** boxes are "Do" / "Don't" (the plan's helps / harms), so safety cards ("Explore the rocks on your own") fit without calling them "harms".
- Levels: 8 (0–7).
- Review fixes (2026-12-05, content and QA reviews): the items above marked M3–M6, L1–L9 and H1, QA M1–M2, L1–L5; plus the field guide kept on the device. Not done: the "peek under" inner game (lift seaweed or a rock to find animals) — not started, for time.

## Integration notes (main agent)
- Shared ids: `nature.conserve.care` and the topic `nature.conserve` are also planned for riverbank-homes (3–5); keep one declaration (the lower-age pack) and drop it here. `nature.conserve` is also planned for rewild-valley.
- `World.handoff`: chains (levels 5–7) are a 7–8 stretch; the main agent may set a handoff to Reef Rescue.
- Voice: 202 `rp.*` ids (`vary` only on the hide/eats prompts: 2 + 4 + 3 = 9 variants), rendered with Kokoro (`scripts/gen_voice.py --only rp.`); speakers ripple, dabble, yonder and the narrator.

## Flagged for review
1. Tide timing "about twice a day" and the tide fact ("The Moon's pull helps make the tide…") are simplifications; a science educator should confirm the wording.
2. `nature.web.food-eater` needs the main agent to add it as a prerequisite of `nature.web.chain` in library-nature at integration.
3. The facts are read through the runner's "between" line (`story.between` looked up per item); a dedicated runner hook ("say after praise") would be cleaner.
4. Engagement claims are hypotheses; no child testing has been done.
