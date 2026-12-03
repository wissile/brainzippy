# Ripple's Riverbank Homes (`riverbank-homes`)

Ages 3–5 · Nature library (`nature`, "Wild Shore"), **first stop of the Nature journey** ("Discover nature with Ripple") · world host **Ripple** (mascot), helper **Hoot** (woodland storyteller), cameo **Rumble** (slow, patient watcher, in the story) · music `wild-shore` (journey theme, D-050) · analytics prefix `rh`.
Code: `src/games/riverbank-homes/`. Registry: `src/content/packs/riverbank-homes/`. Hands off to rock-pool-rangers (needs and homes → observe and classify on the shore, 5–8).

## Objective
"Child can match riverbank animals to homes that meet their needs, babies to their grown-ups (including babies that change as they grow), animals to the food they eat, and animals to the time they are awake; choose what a plant needs; choose the gentle way to explore (look, don't take); and count a family by touching each one once."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `nature.habitat.homes` | **new** (topic `nature.habitat`, library-nature) | Home Sweet Home (home, homes) | 0–7 | K-ESS3-1 (relationship between the needs of animals and the places they live) |
| `nature.life.young` | **new** (topic `nature.life`, new in this pack) | Who's My Grown-Up? (grown, families) | 1–7 | 1-LS3-1 context (young animals are like, but not exactly like, their parents) |
| `nature.habitat.needs` | existing (library-nature) | Snack Time (snack, plant) | 2–7 | K-LS1-1 context (what animals and plants need to survive) |
| `nature.diversity.daynight` | **new** (topic `nature.diversity`, spec topic declared here) | Day or Night (awake, sort) | 3–7 | early-years observation; no K PE covers diurnal/nocturnal, so this is a pre-K/K exploration skill |
| `nature.conserve.care` | **new** (topic `nature.conserve`, spec topic declared here) | Gentle Explorer (kind) | 4–7 | K-ESS3-3 context (choose ways to reduce human impact on living things) |
| `math.count.one-to-one`, `math.count.cardinality` | existing (core-math) | Family Roll Call (finale) | 0–7 | K.CC.B.4 (one-to-one, the last number tells how many) |

No prerequisites are added. `math.count.cardinality` needs `math.count.one-to-one`; the world lists both (the roll call is touch-each-once counting), so the daily planner never locks it for a new child (unit-tested: a new 3–5 or 4–6 child gets it on day one).
**Integration flags:** library `nature` ages are still [5, 14], so `checkRegistry()` reports "world riverbank-homes: ages 3–5 must sit inside library nature ages 5–14" until the main agent widens the library (journeys plan pre-work 1). `nature.conserve.care`, and possibly `nature.diversity`, are also wanted by rock-pool-rangers; per the plan the lower-age pack (this one) keeps the declaration.

## Story (all voiced, all captioned)
Intro: "Ripple floats along a quiet, winding river." · "Last night, a big rain splashed all along the riverbank." · "Now some animals can't find their homes or their families!" · "Let's float down the river and help everyone get home." (Hoot greets, Rumble watches.) Between items (after 2, 4, 6): around the bend we go · a family is waving from their home · nearly at the end of the river. Outro: "Every animal family is home again!" (four families at their homes) · "Rumble watched it all, slowly and quietly. What a kind trip!" · "You looked closely and helped each one. Here's your **Riverbank Helper** sticker!" (Ripple's leaf-sail raft on a round river badge with a duckling riding along). The lost animals are only puzzled; nobody is hurt.

## The river journey
A slim river strip runs above every board: one bend per item of the round, each bend with a little home. Ripple's raft floats one bend downstream as soon as an item is solved, and the home at each passed bend lights up and waves (the family is home). It is decorative (aria-hidden, with an sr-only "Ripple's raft: bend 3 of 8") and never a control, so it can never cover one. e2e checks the raft moves one bend per solved item in every played round.

## Five inner games and the finale
Every exercise names its kind in `params.mode` and its variety key (R5) is the mode, so the selector tells kinds apart. Index 0–6 of each band rotate through the level's kinds (the newest first); index 7 is the Family Roll Call (`closer: true`). Hoot explains each kind the first time it appears in a round (`helper.explainKey = innerGameKey`, D-044); babies that change as they grow and the day question count as their own kind and are explained when first met.

| Game · kind | Scene | Interaction | Answer | Why |
|---|---|---|---|---|
| **Home Sweet Home · home** | a lost animal | tap its home (2 homes at level 0, then 3); the animal joins its home in the scene | `choice`, shuffled | one animal, one need: the first habitat idea |
| **Home Sweet Home · homes** | 2–4 animals, the same number of homes | drag an animal onto a home, or tap animal then home (keyboard: Enter, Enter); tap a home to take its last animal back; **Ready** | `match` animal → home | several at once makes the child check each animal's need |
| **Who's My Grown-Up? · grown** | a baby animal | tap the grown-up it becomes (3 grown-ups) | `choice` | look-alikes first (duckling, owlet, fox cub, baby rabbit), then babies that change (tadpole, caterpillar), each with its look-alike trap (trout, beetle) |
| **Who's My Grown-Up? · families** | 2–3 babies, their grown-ups | match each baby to its grown-up, Ready | `match` | always at least one changer, so the "babies look like small grown-ups" idea is tested |
| **Snack Time · snack** | a hungry animal | tap what it eats (3 foods) | `choice`, one right food | animals don't all eat the same thing |
| **Snack Time · plant** | a droopy flower | tap every thing it needs (sunshine, water; a cookie, and a ball at level 7), Ready; the flower blooms | `set` | plants need things too, and they don't eat food like we do |
| **Day or Night · awake** | the sky with the moon (or, from level 6, the sun) | tap the one animal awake then | `choice` | owls and bats are awake at night |
| **Day or Night · sort** | a sunny day side and a moonlit night side | match 3–4 animals, Ready | `match` | sorting several makes the rule visible |
| **Gentle Explorer · kind** | what Ripple found (eggs in a nest, a lifted log, tadpoles, a bee on flowers, a snack wrapper) | tap a picture: it is picked and **said aloud** ("Take an egg home."), its words under it for grown-ups; **Ready** checks | `choice` via Ready (3 ideas) | pre-readers can't read the ideas, so picking one speaks it; Ready keeps the tap-to-hear from counting as an answer |
| **Family Roll Call** (finale) | a family at its home (duck and ducklings at the nest, rabbit and baby rabbits at the burrow, fox and cubs at the den, this owl and owlets at the tree hole) | tap each baby to count (it shows its number, the number is said), then tap how many in the tray under the board: three numbers in counting order, each with its dots (the tray row leaves the whole board to the babies, so seven 64 px babies fit on a phone on its side) | `number` with 3 choices | one-to-one counting and cardinality; brings the round's families home |

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3, unit-tested from generated items) | Home Sweet Home | Grown-Up | Snack Time | Day or Night | Gentle Explorer | Roll call |
|---|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand: where does the frog live?) · home (2) · homes (2) | home 2 (duck, rabbit, frog, bee) · homes 2 | — | — | — | — | 2–3 |
| 1 | Who's My Grown-Up (look-alikes) · home with 3 homes (+ owl, beetle) | home 3 · homes 2 | grown 3 | — | — | — | 2–4 |
| 2 | Snack Time · homes with 3 | home 3 · homes 3 | grown 3 | snack 3 | — | — | 2–4 |
| 3 | Day or Night (who's awake at night?) · babies that change | home 3 · homes 3 | + tadpole, caterpillar (one per round) | snack 3 | awake (night) 3 | — | 3–5 |
| 4 | Gentle Explorer · what plants need | homes 3 | grown 3 | snack · plant 3 | awake 3 | kind 3 | 3–5 |
| 5 | sort by sun / moon · babies → grown-ups (families 2) | homes 3 | families 2 | snack · plant 3 | awake · sort 3 | kind 3 | 3–6 |
| 6 | homes with 4 · sort 4 · who's awake in the sunshine | homes 4 | grown · families 2 | snack | awake (both) · sort 4 | kind 3 | 4–6 |
| 7 | families of 3 · plant with 4 things (ball) | homes 4 | families 3 | snack · plant 4 | awake · sort 4 | kind 3 | 4–7 |

Progression: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3` (D-019 R0 between rounds). An all-first-try round climbs at most two bands, so at most two new inner games arrive mid-round, each explained (unit-tested over every level × 20 seeds, together with ≤ 4 items of one kind per round and the finale last). The band plan (`bandPlan(level, band.seed)`) gives each kind its subjects without replacement, so no animal, baby, eater or scene is asked twice in one kind in a round, and level 0 never re-asks the tutorial's frog (unit-tested).

## Misconceptions → first-miss hints (diagnosed from the wrong answer; text unit-tested)
| Game | Wrong answer | Misconception | Hoot says |
|---|---|---|---|
| Home Sweet Home | any wrong home, for the animal concerned (in `homes`, the first animal in a wrong home) | "animals choose homes for fun" | a clue naming the need, ending in a question: "A frog needs water to keep its skin wet. Which home has water?" · "A rabbit digs a tunnel under the ground to stay safe. Which home is under the ground?" · "This owl rests high up in a tree, safe and dry. Which home is up in a tree?" · duck (cosy bed of grass by the water), bee (honeycomb), beetle (dark, damp, something to hide under) |
| Grown-Up | the trout for a tadpole | "babies look like small grown-ups" (it looks like a fish) | "A tadpole looks like a little fish, but it isn't one! It grows four legs and hops." |
| Grown-Up | the beetle for a caterpillar | same (a crawly bug) | "A caterpillar isn't a beetle! One day it has big, colourful wings." |
| Grown-Up | other wrong grown-up | not yet comparing features | look-alikes: "Look at the duckling's flat beak and webbed feet. Which grown-up has them too?" (owlet: round face, big eyes; cub: pointy ears, bushy tail; baby rabbit: long ears, fluffy tail); changers: how it changes |
| Snack Time | any wrong food, per animal | "all animals eat the same food" | rabbit/caterpillar: plants, not bugs, find something green · frog/bat: catches little bugs, find a bug · bee/butterfly: sweet nectar from something colourful that grows · fox: "Foxes eat lots of things, like berries and beetles. Can you find one?" |
| Snack Time · plant | a cookie (or ball), not both needs yet | "plants eat food like we do" | "Plants don't eat cookies! A plant needs things from the sky." / "A ball can't help a flower grow. What comes from the sky?" |
| Snack Time · plant | both needs and a cookie / ball | — | "…so the cookie is out. Now press Ready!" (only when Ready is all that's left) |
| Snack Time · plant | one need only | stopped at one | "One more! A flower needs two things here." |
| Day or Night | the animal picked or misplaced | "owls and bats are awake by day" | "This owl sleeps in the day. At night it flies, with big eyes and sharp ears." · "Bats sleep in the day, hanging upside down. They fly at night." · bee, butterfly, dragonfly: need (warm) sunshine, rest at night |
| Gentle Explorer | take an egg home | "taking an egg home helps it" | "The eggs need their mum to keep them warm. Eggs stay in the nest." |
| Gentle Explorer | every other tempting idea | — | its own line: touch the eggs (could scare the duck away), leave the log rolled over / take the beetles home (their dark, damp home), tadpoles in a jar ("we watch, but we don't take") or stones (scare them), catch the bee ("a scared bee might sting") or pick the flowers (bees need them), litter in the river or on the grass ("Where can litter go?") |
| Roll call | a number bigger than the count | counted one twice | "Hmm, that's too many. Tap each baby just once as you count." |
| Roll call | smaller | missed one | "I think we missed one! Tap each baby as you count." (the counting starts again after a miss) |

Each hint line belongs to one inner game only (unit-tested). Second miss: the answer glows (halo pulse, never a size change) and Ripple says "Watch Ripple show you. Then you try!"; match kinds carry each animal to its place one by one, plant lights sunshine then water, the roll call counts each baby aloud; then "Your turn! Press the glowing one." (Ready kinds: "…the glowing green button"; roll call: "That's five! Press five."). Two-option items (home at level 0 only) cannot reach a second miss: the first miss greys the wrong home and leaves the right one.

## Accuracy and safety notes
- **One temperate riverbank** (works for Europe and North America): duck (a brown female mallard-type duck), frog, rabbit, honeybee, barn owl, insect-eating bat, red fox, beetle, butterfly, dragonfly, trout, and their young.
- **"This owl"**: every behaviour line about the owl says "this owl" (the grown-up is drawn as a barn owl, which hunts at night; some owls hunt by day). Unit-tested on every `rh.` line that mentions an owl's behaviour.
- **Homes** (each animal's answer): a duck's nest of grass by the water, a rabbit's burrow, a frog's pond, a honeybee colony's honeycomb (drawn as a wild comb hanging from a branch), this owl's tree hole, a beetle's log. Animals with a second true home never meet it in one item: ducks also live on ponds, frogs also shelter under logs, wild honeybees also nest in hollow trees (unit-tested). The fox's den appears only as the roll-call backdrop.
- **Food**: rabbit grass; bee and butterfly flower nectar; frog a fly; this bat a moth (temperate bats eat insects; the bat never meets flowers or berries, which some tropical bats eat); caterpillar a leaf; **fox: berries or a beetle** (an omnivore; one per item, never both, and nothing the fox might also eat is offered as wrong). **No prey is shown anywhere**: the owl is left out of Snack Time, and the only animal food is insects (as approved).
- **Babies**: duckling, owlet, fox cub (drawn brown-orange: real cubs start dark brown), baby rabbit, tadpole → frog, caterpillar → butterfly.
- **Day or night**: only clear-cut animals (bee, butterfly, dragonfly by day; this owl and bats at night). Ducks, foxes, frogs and moths are left out because many are active by day and night.
- **"Plants need sunshine and water"** is a labelled simplification (plants also need air and soil), said in the parent description.
- **No hurt or dead animals**; the lost animals are only puzzled. **Look, don't take**: eggs stay in the nest; tadpoles stay in the pond; logs go back; a scared bee might sting (safety); litter in the bin. The parent description ends "Exploring a real riverbank? Stay with a grown-up near water, and watch animals without touching." (Public game-page copy in src/site/content/games.ts is not part of this branch; add the same line there at integration.)

## Accessibility
Pre-readers: every prompt, explanation, hint, praise and Gentle Explorer idea is spoken and captioned; answers are pictures (animals, homes, foods, sunshine/water, sun/moon places, small action scenes, numerals with dots); Gentle Explorer ideas also show their words (≥ 13 px) for grown-ups. Play targets ≥ 64 px (Gentle Explorer cards ≥ 96 px) and the top bar's Music and Sound ≥ 44 px — e2e-checked at five viewports (390×844, 915×412, 863×360, 1024×1366, 1280×800) in every inner game at the start, during the helper, after it and with the model, with `elementFromPoint` at each control's centre. Real `<button>`s with action names; state in the name ("picked", "tried already", "checked", "counted: 3", "This one glows"); always-mounted polite live regions; no hidden answer in sr-only text. Keyboard: Enter/Space everywhere; match kinds move focus to the first place after a pick-up and back to the next animal (or Ready) after placing; after a miss focus moves off the greyed answer to one that still works (or Ready); Enter works on the glowing model. Drag only in match kinds, always with tap-tap and keyboard alternatives. Reduced motion: no loops (river drift, reeds, rain, halo), the raft jumps to its bend, the model is a dashed gold outline (not the focus ring).

## Review flags
- Library `nature` ages are [5, 14]: the registry test fails ("riverbank-homes 3–5 outside library nature") until the library is widened at integration; my own unit test tolerates exactly that one problem.
- Clip coverage: every `rh.*` line (including prompt variants, Gentle Explorer ideas and "That's {n}! Press {n}." for 1–7) needs Kokoro rendering; the clip-coverage unit test fails for them until then.
- Possible id collision with rock-pool-rangers (`nature.conserve`, `nature.conserve.care`, `nature.diversity`).
- Music: the Nature journey has only `wild-shore` (no `-b` variant yet); this world and reef-rescue both use it. If a B variant is added, alternate in age order.
- The plan names the finale interaction `tap-count`; it is built as `choose` + `number` with a custom board (tap each baby to count, then pick the number), because the engine's tap-count flow speaks the core "How many {snacks}?" line, whose object names are core-only. The child experience is the same.
- Playtest hypotheses (not evidence): whether 3-year-olds understand tap-to-hear then Ready in Gentle Explorer; whether the match kinds at level 0 (2 animals) are a gentle enough second step after the tutorial.
