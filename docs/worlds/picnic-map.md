# Yonder's Picnic Map (`picnic-map`)

Ages 3–5 · Geography library (`geo`, "Postcard Port"), **first stop of the Geography journey** ("Explore the world with Yonder") · world host **Yonder** (mascot), helper **Zephy** (flies overhead: the bird's-eye view), cameo **Bobbo** (lost his picnic things) · music `postcard-port` (journey theme, D-050) · analytics prefix `pm`.
Code: `src/games/picnic-map/`. Registry: `src/content/packs/picnic-map/`. Hands off to postcard-trip (5–9): positions, views and picture routes → compass directions, map keys and grid references. Nothing here teaches compass words, keys or grids, so the two worlds don't overlap.

## Objective
"Child can use position words (on, under, next to, behind, in front of) to find and place things; match things seen from the ground to how they look from up high; follow a route on a picture map in order; tell where things travel (land, water, sky, or more than one); choose clothes for the weather; and place things on a park map from spoken clues."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `geo.map.position` | **new** (topic `geo.map`, library-geo) | Where's the Basket? (put, which) | 0–7 | NGS 1 context (spatial words before maps); Head Start ELOF "spatial relationships" (pre-K) |
| `geo.map.view` | **new** (`geo.map`) | Bird's-Eye Match (view, views); Picnic Map finale | 1–7 (finale 0–7) | NGS 1 (maps represent places from above) |
| `geo.map.route` | **new** (`geo.map`) | Picture Path (path) | 3–7 | NGS 2 (mental maps, routes) |
| `geo.world.land-water` | **new** (topic `geo.world`, library-geo) | Land, Water, Sky (go, sort, places) | 2–7 | NGS 4 context (physical features: land and water) |
| `geo.place.weather` | **new** (topic `geo.place`, declared in this pack) | Weather Wardrobe (dress, wardrobe) | 4–7 | NGS 4 / 15 context (physical characteristics of places affect people); K-ESS2-1 context (weather) |

No prerequisites: nothing earlier in the journey teaches these skills, so a new 3–5 (or 4–6) child is planned into this world on day one (unit-tested with the daily planner).
**Integration flags:** library `geo` ages are still [5, 14], so `checkRegistry()` reports "world picnic-map: ages 3–5 must sit inside library geo ages 5–14" until the main agent widens the library (journeys plan pre-work 1); my unit test tolerates exactly that one problem. The `geo.place` topic is declared here (lowest-age world); balloon-atlas will reference it.

## Story (all voiced, all captioned)
Intro: "It's picnic day in Puddle Park! Bobbo packed a big basket." · "Then whoosh! The wind blew his picnic things all over the park." · "Zephy flies high above the park. From up there, she can see everything!" (the same tree and slide shown from the ground and from the sky) · "Let's find Bobbo's picnic things, and make a map of the park!". Between items (after 2, 4, 6): back on the blanket it goes · Zephy spots more picnic things from up high · nearly everything is back. Outro: every picnic thing is back on the blanket · "you made a map of the park, just like Zephy sees it" · "You listened, looked and found each one. Here's your **Picnic Map Maker** sticker!" (a folded park map with a pond, a tree, a basket and a path). Puddle Park is made up; nobody is hurt; nothing asks where the child lives.

## The picnic blanket (progress)
A checked blanket strip runs above every board with one place per item of the round, each showing a faded outline of a picnic thing (basket, apple, sandwich, cup, ball, kite, teddy, cake). Every solved item brings one thing back to its place, drawn in full with a small tick (never colour alone). Decorative (aria-hidden, with an sr-only "Bobbo's picnic blanket: 3 of 8 picnic things back"), never a control. e2e checks one place fills per solved item in every played round.

## The view switch
Yonder sees the park from the ground; Zephy sees it from up high. Every park landmark (tree, pond, slide, picnic table, sandpit, bridge) is drawn twice in the same box, side view and top view, so a map can flip without anything moving (e2e checks the places' boxes are identical after a flip). In **Picture Path** and the **Picnic Map** the tray holds a real button (≥ 84 px) beside Ready: its picture is the view you see now (a tree from the side with an eye at ground level, or the same tree from the top with a wing above it), its name says the view, and each press says "Zephy's view, from up high!" / "Yonder's view, from the ground!" through the runner's `say` (captioned, never talked over). It flips the map and the path cards together. In **Bird's-Eye Match** the child doesn't get the switch (it would give the answer); instead a right answer, and the worked model, flip the landmark from the ground view to the sky view in front of the child.

## Five inner games and the finale
Every exercise names its kind in `params.mode` and its variety key (R5) is the mode. Index 0–6 of each band rotate through the level's kinds (the newest first); index 7 is the Picnic Map (`closer: true`). Zephy explains each kind the first time it appears in a round (`helper.explainKey = innerGameKey`, D-044); behind / in front of counts as its own kind.

| Game · kind | Scene | Interaction | Answer | Why |
|---|---|---|---|---|
| **Where's the Basket? · put** | Bobbo holding the thing; a table or bench from the side with 2–3 dashed places (on top, underneath, beside) | tap the place the word says ("Put the teddy under the bench!"); the thing appears there | `choice` | the gentlest form: one word, direct placing; the tutorial |
| **Where's the Basket? · which** | the spot and the thing Bobbo looks for | tap the picture that shows it ("Find the ball behind the bush!"): 2–3 pictures of the same spot with the thing in different places | `choice` | reading a position from a picture; behind / in front of only with the tree and the bush, where one thing can hide another |
| **Bird's-Eye Match · view** | a landmark from the ground | tap how it looks from up high: the right top view, another landmark's top view, and its own side view again (the trap) | `choice` | the side-view trap targets "a top view looks like a side view" |
| **Bird's-Eye Match · views** | 2–3 landmarks from the ground; their top views plus one spare top view | match (drag, tap-tap, keyboard), Ready | `match` | several at once; the spare stops elimination |
| **Picture Path · path** | Zephy's map: footprints from Bobbo past 2–3 landmarks to the lost thing; from level 6 one landmark off the footprints | tap the landmark cards in the order Bobbo passes them (each goes into the next numbered footprint slot; tap a slot to take it back), Ready; the switch flips map and cards | `sequence` (with a distractor from level 6) | reading a route in order, by landmarks, never left / right |
| **Land, Water, Sky · go** | a traveller (car, bus, train, bike, boat, sailboat, plane, hot-air balloon, kite, fish) | tap land, water or sky | `choice` | one-place things only |
| **Land, Water, Sky · sort** | four one-place travellers; land, water and sky | match, Ready (a place may hold two, or none) | `match` | sorting makes the rule visible; an empty place is a spare |
| **Land, Water, Sky · places** | a duck, penguin or frog (or a fish or car) | tap every place it can go, Ready | `set` | "anything with wings goes in the sky only": a penguin has wings but can't fly; a duck walks, swims and flies |
| **Weather Wardrobe · dress** | Bobbo in the park in sun, rain, snow or (from level 6) cold wind | tap what helps (3 things) | `choice` | one weather, one need |
| **Weather Wardrobe · wardrobe** | the same | tap everything that helps (2 right, 2 not), Ready | `set` | checking each item against the weather |
| **Picnic Map** (finale) | the park map with 3–4 places (tree, pond, slide, sandpit, picnic table), one per quarter; 2–3 found things on the bench | tap a thing: it is picked up and its clue is said ("The ball goes next to the pond."); tap its place (or drag; keyboard Enter, Enter); one place is a spare; Ready; the finished map is shown from up high | `match` | the child makes the map; brings the round together |

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3, unit-tested from generated items) | Where's the Basket? | Bird's-Eye | Picture Path | Land, Water, Sky | Weather | Picnic Map |
|---|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand: put the basket on the table) · put 2 · which 2 (on, under); after the tutorial one more put, then the first picture | put 2 · which 2 | — | — | — | — | 2 things + 1 spare, ground view first |
| 1 | Bird's-Eye (one thing) · next to (3 places / pictures) | put 3 · which 3 | view 3 | — | — | — | 2 + 1, ground first |
| 2 | Land, Water, Sky (one thing) | put 3 · which 3 | view 3 | — | go 3 | — | 2 + 1, sky first |
| 3 | Picture Path (2 stops) · behind / in front of (tree, bush; one per round) | put 3 · which (+ depth) | view 3 | path 2 | go 3 | — | 3 + 1 |
| 4 | Weather Wardrobe (one thing: sun, rain, snow) · Bird's-Eye match | which | views 2 + 1 | path 2 | go 3 | dress 3 | 3 + 1 |
| 5 | wardrobe (tap all) · sort 4 · path with 3 stops | which | view 3 | path 3 | go · sort 4 | dress · wardrobe | 3 + 1 |
| 6 | every place (duck, penguin, frog; a winged animal first) · a landmark off the footprints · cold and windy (one per round) | which | views 2 + 1 | path 3 + 1 | sort · places | dress · wardrobe (+ wind) | 3 + 1 |
| 7 | Bird's-Eye match of 3 | put 3 | views 3 + 1 | path 3 + 1 | sort · places | dress · wardrobe | 3 + 1 |

Progression: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3` (D-019 R0 between rounds). An all-first-try round climbs at most two bands, so at most two new inner games arrive mid-round, each explained (unit-tested over every level × 20 seeds, together with ≤ 4 items of one kind per round and the finale last). The band plan (`bandPlan(level, band.seed)`) gives each kind its questions without replacement (no question twice in a round, and put / which ask different position words before repeating one); level 0 never re-asks the tutorial's question. The tutorial has its own variety key, so the selector serves the tutorial, then one more put, then the first picture pick (unit-tested over 50 seeds). Two-choice items are level 0 only (their first miss leaves the right one).

## Misconceptions → first-miss hints (diagnosed from the wrong answer; text unit-tested)
| Game | Wrong answer | Misconception | Zephy says |
|---|---|---|---|
| Where's the Basket? | the picture / place for another word | position words mixed up | the line names what was picked, then the target word: "That one is underneath. On means on top. Which picture shows that?" · put: "That spot is beside it. Under means below it. Which spot is underneath?" (one line per target × picked, 18 lines) |
| Where's the Basket? | in front of for behind (or back) | "behind depends on where you stand" | "That one is in front of it, covering part of it. Behind depends on where you stand: from here, behind means partly hidden, peeking out." · next to on the tree / bush: "…not hiding it, and not hidden" (fits only the beside picture) |
| Bird's-Eye | its own side view again | "a top view looks like a side view" | "That's the slide from the ground. From up high, it looks long and thin, with little steps at one end." |
| Bird's-Eye | another landmark's top view (or a wrong match) | not yet picturing the top | the subject's top described: tree "a big round circle of green leaves. You can't see the trunk!", pond "a big blue puddle with lily pads", slide, picnic table "a brown box with a seat on each side", sandpit "a yellow square with a wooden edge", bridge "brown planks across the blue water" (each line names only its own landmark; the table and bridge never meet in one item) |
| Picture Path | a landmark off the footprints | taking the nearest or any landmark | "The footprints don't go past the pond. Follow them from Bobbo, step by step." (the card is greyed out with a cross) |
| Picture Path | the order turned round | starting from the lost thing | "We start at Bobbo, not at the end. Which place do the footprints reach first?" |
| Picture Path | another order | — | "Put your finger on Bobbo and follow the footprints, step by step. What comes first?" |
| Land, Water, Sky · go / sort | a wrong place, per thing | — | a strategy question about how it moves: "Does a car float, fly, or drive along a road? Where are the roads?" · "A boat floats. Where can it float?" · "Hot air lifts a hot-air balloon up, up, up! Where does it go?" |
| Land, Water, Sky · places | the sky for a penguin or frog | "anything with wings goes in the sky only" / "everything jumps up" | "A penguin has wings, but it can't fly! Where can it swim and waddle?" · "A frog hops and swims, but it can't fly." |
| Land, Water, Sky · places | only the sky for a duck (or one place for a penguin / frog) | wings → sky only | "A duck can fly. Can it swim, too? Can it waddle?" · "Penguins swim, and they waddle too. Is there another place?" |
| Land, Water, Sky · places | every right place plus a wrong one | — | "…so the sky is out. Now press the green button!" (only when Ready is all that's left) |
| Weather Wardrobe | a wrong thing, per weather × thing (13 lines) | clothes don't depend on weather | "Sunglasses are for sunny days. What keeps the rain off?" · "Brr! Toes get cold in sandals. What keeps Bobbo warm?" · "A sun hat could blow away in the wind! What keeps Bobbo cosy?" |
| Weather Wardrobe · wardrobe | all right + one wrong / one right only | — | "Nearly! One of those doesn't fit the weather, so it's out now. Press the green button!" / "One more! What else keeps Bobbo dry?" |
| Picnic Map | a thing next to the wrong place | top-view symbols not yet recognised | "Tap the picnic thing to hear its clue again. The pond is the blue water with lily pads." (true in both views; names only that place) |

Each hint line belongs to one inner game only (unit-tested). Praise names only what the child did: after the worked model "You watched Zephy show you, then you did it yourself!"; otherwise one line per kind ("You followed the footprints in order!", "You found every place it can go!", "You put each thing in its place on the map!"), never ability or speed. Second miss: the answer glows (halo pulse, never a size change); Yonder says "Watch Zephy show you. Then you try!"; match kinds carry each thing to its place one by one, sets light the right ones one by one, the path fills each footprint slot in order; then "Your turn! Press the glowing one." (Ready kinds: "…the glowing green button").

## Accuracy and safety notes
- **Puddle Park is made up**; the game never asks where the child lives, never uses location, and the parent copy says so.
- **No left or right** for 3–4-year-olds: positions use landmarks and position words only (unit-tested on every `pm.` line, prompt and description).
- **Position pictures**: behind = drawn before the trunk / bush so it hides part of the thing; in front of = drawn after, a little bigger (closer) and covering part of the spot; next to = beside it, touching nothing. "Under the tree" (under the branches is also next to the trunk) and "on the bush" are never asked. Behind and in front of are from the child's viewpoint, and the hint says so.
- **Top views** are simplified drawings: from above only the tree's crown shows; the picnic table shows its top and two seats; the table and the bridge (both brown planks from above) never appear together.
- **"Where it goes" means where it travels** (a labelled simplification: planes also roll along runways, a hot-air balloon lands in a field). One-place things only in single questions and the sort; the animals that go to more than one place (duck: land, water, sky; penguin and frog: land and water) only in "tap every place", so no item has two defensible answers. A snail and a deer were left out (pond snails live in water; deer swim).
- **Weather clothes** come from one table where nothing is both right and wrong for a weather; anything arguable is never shown with that weather (no jacket in the rain, no sunglasses in the snow, no umbrella in the wind; unit-tested).
- **Picture Path** maps are a corner of the park seen from above with a footprint trail; the route is given by the map (and in the map's accessible name).

## Accessibility
Pre-readers: every prompt, explanation, hint, praise, clue and switch press is spoken and captioned; answers are pictures (position scenes, landmarks in two views, travellers, land/water/sky panels with different shapes as well as colours, clothes, picnic things); path slots show a numeral with dots. Play targets ≥ 64 px (the view switch ≥ 84 px) and the top bar's Music and Sound ≥ 44 px, e2e-checked at five viewports (390×844, 915×412, 863×360, 1024×1366, 1280×800) in every inner game at the start, after a view switch, during the helper, after it and with the model, with `elementFromPoint` at each control's centre and four inner points. Real `<button>`s with action names; state in the name ("chosen", "tried already", "checked", "Step 2: the pond", "picked up"); always-mounted polite live regions; no hidden answer in sr-only text. "Tried already" is a grey picture **and** a small ink cross (never colour alone); chosen pictures get a tick. Words the child triggers (a map clue, a switch press, the "press the green button" cue) go through the runner's `say`, so the runner's prompt and first-time explanation never cut them off. Keyboard: Enter/Space everywhere; a placed path card or map thing leaves the bench and the Tab order (focus moves to the next one, then Ready); match kinds move focus to the first place after a pick-up; after a miss focus moves off the greyed answer to one that still works (or Ready); Enter works on the glowing model. Drag only in match kinds and the map, always with tap-tap and keyboard alternatives (a drag also says the map clue). Reduced motion: no loops (cloud drift, rain, snow, gusts, the bobbing held thing, halo), the landmark flip is instant, the model is a dashed gold outline (not the focus ring).

## Review flags
- Library `geo` ages are [5, 14]: the registry test fails ("picnic-map 3–5 outside library geo") until the library is widened at integration; my own unit test tolerates exactly that one problem. The geo path is not marked live.
- Clip coverage: every `pm.*` line (including prompt variants, 20 clue variants and the switch lines) needs Kokoro rendering; the clip-coverage unit test fails for them until then.
- Shared files touched: `src/analytics/schema.ts` (one `EXERCISE_PREFIX` line). No runner, engine or shared CSS changes (the runner's `say` hook already exists).
- Possible later prerequisite (integration): postcard-trip's `geo.map.directions` could list `geo.map.route`.
- Playtest hypotheses (not evidence): whether 3-year-olds use the view switch unprompted; whether behind / in front of pictures read clearly at 64–100 px; whether the finale's tap-to-hear clue is remembered while carrying the thing.
