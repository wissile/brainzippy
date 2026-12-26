# BrainZippy journeys plan: new worlds so every journey covers ages 3–14 (D-042)

Owner: curriculum-designer (proposal, 2026-11-27). Status: **plan only, nothing built.** Learning rules and engagement claims are design
hypotheses (D-020), not validated outcomes. Standards are "aligned with" and must be re-checked in educational-content-validation.
Sources read: `/home/claude/review/JOURNEY_BRIEF.md`, CLAUDE.md, `docs/curriculum/{science,computer-science,nature,geography,money,
social-emotional,engineering,cyber,CHARACTERS,ROADMAP,TEEN_TRACK}.md`, the 8 existing worlds' docs/packs, `docs/GAME_AUTHORING.md`,
`src/engine/types.ts`, `src/analytics/schema.ts`, `docs/worlds/busy-airport.md` (the Pilot pattern this plan copies).

## 0. Summary

| Journey (library) | 3–5 | 5–8 | existing | 9–12 | 12–14 | New |
|---|---|---|---|---|---|---|
| Science (`sci`, Dabble) | splash-lab 3–5 | wonder-fair 5–8 | rocket-lab 8–12 | — | coaster-park 12–14 | 3 |
| Coding (`cs`, Toggle) | toybox-robots 3–5 | — | garden-path 5–10 | firefly-festival 10–12 | arcade-workshop 12–14 | 3 |
| Nature (`nature`, Ripple) | riverbank-homes 3–5 | rock-pool-rangers 5–8 | reef-rescue 8–12 | — | rewild-valley 11–14 | 3 |
| Geography (`geo`, Yonder) | picnic-map 3–5 | — | postcard-trip 5–9 | balloon-atlas 9–12 | globe-workshop 12–14 | 3 |
| Money (`money`, Budge) | pretend-shop 3–5 | three-jars 5–8 | lemonade-stand 7–10 | month-planner 9–12 | orchard-of-choices 12–14 | 4 |
| Feelings (`sel`, Snug) | sandcastle-day 3–5 | feelings-garden 4–7 (existing) · two-sides-bridge 6–9 | — | treehouse-talks 9–12 | summit-camp 12–14 | 4 |
| Engineering (`engr`, Brix) | block-yard 3–5 | playground-build 5–8 | budget-bridge 8–12 | — | rover-workshop 12–14 | 3 |
| Online safety (`cyber`, Fenn) | ask-first-treehouse 3–5 | secret-keeper-club 5–8 | message-mystery 7–11 | — | byteberry-newsroom 11–14 | 3 |

**26 new worlds.** Every journey then has a world containing each age band's middle age (4, 7, 10, 13), which is where a path starts
(D-034/D-036), and every adjacent pair overlaps by at least one year so hand-off never jumps a year.
All 26 ids were checked: none exists in `src/games/` (or in `EXERCISE_PREFIX`). Proposed analytics prefixes avoid the 23 in use
(`ca gc sb ck rl gp mm bb pc ls rr sh fg bi pp ss st pb wg lp cr ba fp`).

### Order (readiness)
Science → Coding → Nature → Geography → **Engineering** → Money → Feelings → Online safety. I moved Engineering up: 3 worlds, no external
expert gate, reusable build/test boards. Money and Feelings need 4 worlds each and specialist gates (financial educator for 12–14;
SEL specialist/school counsellor); Online safety needs a child-safety specialist for every new world. Within each journey build the
**3–5 world first** (it is the most visible gap and the lowest content risk), then the oldest world, then the middle one.

### Main-agent pre-work (builders may not do this)
1. **Widen library ages to `[3, 14]`** (as done for Pilot in D-042): sci `[5,14]`, cs `[5,14]`, nature `[5,14]`, geo `[5,14]`,
   money `[7,14]`, sel `[4,12]`, engr `[7,14]`, cyber `[7,14]`. `checkRegistry()` rejects a world outside its library's range, so every
   3–5 world (and sel's 12–14) fails registry without this.
2. Cross-world prerequisites: a builder may only list prerequisites that are already registered or in its own pack. The chains below
   (marked "→ prereq") are added at integration once both packs are merged, or the daily planner locks a world.
3. Set `World.handoff` per world (D-036) if the top level is a stretch (noted per world).
4. Voice: ≈26 × 45–60 ids ≈ 1,300 ids and ≈2,500–3,500 clips to render with Kokoro (D-040 keeps Kokoro for now).

### Conventions every world follows (JOURNEY_BRIEF + GAME_AUTHORING)
- One `generator.ts`; each item's inner game is `params.mode` (numeric code) as in busy-airport; rounds rotate unlocked games by index,
  ≤4 items of one kind per round; L0 = tutorial (pointing hand) + one inner game; each level adds ≤2–3 ideas; one `closer: true`
  finale per band (R5a, D-043).
- Interaction is `"choose"` unless a counting interaction (`tap-count`, `choose-count`, `make-set`) is named. `match` and `numeric`
  need a custom board. Several right answers use `choice.also` / `match.accept`.
- First miss → diagnosed hint chosen from the wrong answer (misconceptions below); second miss → worked model, errorless.
  Wrong answers stay submittable. Process praise only. No timers.
- 3–5: everything spoken, picture answers (numerals with dots), ≥64 px. 12–14: clean, data-first, host as warm mentor, not babyish.
- Skill ids: **existing** = registered today; **spec** = defined in `docs/curriculum/<lib>.md` but not registered (register as written);
  **new** = proposed here (needs ages, objective, topic in the world's own pack). New topics go in the world's pack (busy-airport did).

---

## 1. Science — "Experiment like a scientist with Dabble"
Ladder: notice and test (splash-lab) → explain everyday phenomena (wonder-fair) → forces with numbers (rocket-lab) → energy and
matter models (coaster-park). Rumble (spring scale) recurs as the measuring helper from 5 to 12, so the journey feels continuous.

### S1 `splash-lab` · Dabble's Splash Lab · ages 3–5 · prefix `sl`
- **Cast:** host Dabble; helper Gloop (wobbly, curious about squishy and wet things); cameo Bobbo (worries his boats will sink).
- **Story:** It's bath day at the lab, and Bobbo's toy boats must be tested before the Puddle Parade.
- **Inner games:** (1) **Sink or Float** — guess on two picture buttons, then drop the toy in; later sort 3–4 toys into two tubs (`choice` → `match`) · `sci.matter.float` (new, 3–5).
  (2) **Push the Boat** — soft, medium or hard push; which boat reaches the flag (`choice`) · `sci.force.push-pull` (spec; K-PS2-1).
  (3) **Rain Hat Shop** — pick the material that keeps Bobbo dry, then test it under a rain cloud (`choice` → `set` "all that keep dry") · `sci.matter.properties` (spec; 2-PS1-1 context).
  (4) **Sunny Ice Pops** — sun or shade: which melts first; order frozen → melting → puddle (`choice` / `sequence` of 3 pictures) · `sci.matter.heat` (new, 3–5; K-PS3-1).
  Finale (closer) **Parade Check**: pick the boat that floats *and* stays dry (`choice` of 3).
- **Unlocks:** L0 Sink/Float · L1 +Push · L2 +Rain Hat · L3 +Ice Pops · L4–5 sorting and 3-option versions · finale from L2.
- **Misconceptions → hints:** "big things sink, small things float" (giant log floats, tiny pebble sinks → "Big things can float too.
  What is it made of?"); "a soft push goes just as far"; "shiny means waterproof"; "ice melts the same anywhere".
- **Accuracy/safety:** solid objects with clear-cut outcomes in plain water (wood block, apple, cork, rubber duck float; spoon, key,
  pebble, marble sink); no hollow containers or salt-water tricks; never say "light things float" (density comes later; "made of"
  is a labelled simplification). Parent card: water play only with a grown-up right there.
- **Engaging:** guess → splash → see is a real experiment loop; Dabble's goggles fog on surprises ("a surprise is data!"); the tub
  fills with tested toys through the round.
- **Hands off:** pushes and materials → wonder-fair.

### S2 `wonder-fair` · Dabble's Wonder Fair · ages 5–8 · prefix `wf`
- **Cast:** host Dabble; helper Rumble (patient measurer); cameo Zuzu (loves loud drums).
- **Story:** Dabble's travelling fair rolls onto the island, but every stall only works when someone figures out its science.
- **Inner games:** (1) **Ramp Racers** — higher or lower ramp; a heavier wagon needs a bigger push (`choice`) · `sci.force.push-pull` (spec).
  (2) **Drum & String Stall** — what is vibrating; tight vs loose band, high vs low (`choice`, `match` sound → source) · `sci.wave.sound` (spec; 1-PS4-1).
  (3) **Shadow Theatre** — sort screens: lets light through / some / none; where the shadow falls (`match` 3 bins, `choice`) · `sci.wave.light` (new, 6–8; 1-PS4-3).
  (4) **Ice-Lolly Freezer** — can we undo it? melting chocolate, freezing juice vs toast, a cooked egg (`match`) · `sci.matter.reversible` (spec; 2-PS1-4).
  (5) **Magnet Fishing** — which things the magnet picks up (`set`) · `sci.elec.magnet` (spec; 3-PS2-3; L6+ only, rated 7–8).
  Finale (closer) **Golden Ticket**: one stall's result plus "why?" picture reasons (`choice`).
- **Unlocks:** L0 Ramp · L1 +Drum · L2 +Shadow · L3 +Freezer · L5 +Magnet · finale from L2.
- **Misconceptions:** loud = high pitch; sound comes from the ear; a shadow is a reflection; melted ice is gone; magnets attract all
  metals; heavier things roll farther by themselves.
- **Accuracy/safety:** magnet set = steel/iron (paper clip, steel spoon) vs aluminium can, copper wire, wood, plastic; **no coins**
  (US coins aren't attracted, which would confuse the money journey). Higher pitch = tighter/thinner/shorter. Cooled chocolate
  re-sets (shape may change; labelled). Parent card: small magnets are a swallowing hazard.
- **Engaging:** the fair visibly comes alive stall by stall; each stall is predict → test → watch; tickets collect on a strip.
- **Hands off:** "bigger push, bigger change" → rocket-lab's "push up vs pull down". → prereq `sci.force.push-pull` for `sci.force.balanced`.

### S3 `coaster-park` · Dabble's Coaster Park · ages 12–14 · prefix `cp`
- **Cast:** host Dabble (chief scientist); helper Brix (ride engineer); cameo Zephy (test rider).
- **Story:** Thrill Ridge Park (fictional) opens next week, and every ride must pass Dabble's physics review first.
- **Inner games:** (1) **Energy Coaster** — set hill heights; can the car clear the next crest? PE/KE bars (`choice`, `numeric`) · `sci.energy.potential` (spec; MS-PS3-2).
  (2) **Mass vs Speed Dial** — double the mass or double the speed: KE ×2 or ×4 (`choice`, `number`) · `sci.energy.kinetic` (spec; MS-PS3-1).
  (3) **Bumper Cars** — who feels the bigger push in a crash? predict the motion after it (`choice`) · `sci.force.interactions` (new, 12–14; MS-PS2-1).
  (4) **Brake Zone** — where the energy goes: motion → heat and sound; the total stays the same (`match` energy stores) · `sci.energy.conserve` (new, 12–14; MS-PS3-5 context).
  (5) **Candy-Floss Lab** — sugar dissolving vs caramelising; evidence table; mass in a closed jar (`set` evidence, `match`) · `sci.chem.change`, `sci.chem.particles` (spec; MS-PS1-2, MS-PS1-4).
  Finale (closer) **Opening Sign-off**: order the hills so the car (with friction losses) completes the ride (`sequence`).
- **Misconceptions:** energy gets used up; mass and speed matter equally; the bigger car pushes harder; any colour change is a
  reaction; dissolved sugar is gone; gas has no mass.
- **Accuracy:** g = 10 N/kg "rounded from 9.8" (same as rocket-lab); KE = ½mv², PE = mgh; friction loss as a stated % per section
  (simplified, labelled); third-law forces equal on both cars; caramelising labelled a chemical change (new substances). No real
  heating or kitchen instructions.
- **Engaging:** design the ride, run a ghost car with live energy bars, read the data table; mature schematic look.
- **Hands off:** to the Teen Lab science track (HS-PS3). → prereq `sci.force.net` (existing) for `sci.energy.kinetic`.

## 2. Coding — "Learn to code with Toggle"
Ladder: steps and cause/effect with toys → arrow programs on a grid (garden-path) → events, conditions, data, variables
(firefly-festival) → games, logic, AI and a first look at Python (arcade-workshop → Teen Lab Python Workbench). Puff (counts repeats)
helps at 3–5 as in garden-path.

### C1 `toybox-robots` · Toggle's Toybox Robots · ages 3–5 · prefix `tr`
- **Cast:** host Toggle; helper Puff; cameo Bobbo (birthday boy).
- **Story:** Toggle's wind-up robots do exactly what the picture cards say, and Bobbo's party starts soon.
- **Inner games:** (1) **Getting Ready** — put 2–4 picture steps in order (socks before shoes) (`sequence`) · `cs.seq.order` (spec).
  (2) **Robot Hop** — the robot follows 1–3 arrow cards on a short rug: where does it stop? (`choice` of tiles) · `cs.seq.follow` (spec; EK-ALG-PS-01).
  (3) **Robot Dance** — continue a move pattern (clap, spin, clap, …) (`choice` → `sequence` 2 gaps) · `math.pattern.repeat` (existing).
  (4) **Remote Control** — which button makes the robot spin, beep or wave? (`match` button → action) · `cs.io.cause` (new, 3–5; input → output).
  (5) **Silly Step** — one card in a routine is silly (shoes on, then socks): tap it (`choice`) · `cs.debug.sequence` (existing; L5+).
  Finale (closer) **Party Run**: a 2–3 card program that brings the cake to Bobbo (`sequence`).
- **Unlocks:** L0 Getting Ready · L1 +Robot Hop · L2 +Dance · L3 +Remote · L5 +Silly Step · finale from L3.
- **Misconceptions:** any order works; one arrow moves "all the way"; copy the last item of a pattern; the robot knows what I mean.
- **Accuracy:** say "steps", not "algorithm", at this age; directions use pictures and arrows, never left/right words; no claims
  about screens or brain training.
- **Engaging:** the child is the programmer and the robots act out exactly what they were told (funny misfires, never crashes); the
  finale replays the child's robot dances.
- **Hands off:** arrow cards → garden-path's grid programs.

### C2 `firefly-festival` · Toggle's Firefly Festival · ages 10–12 · prefix `ff`
- **Cast:** host Toggle; helper Fenn (magnifier, debugging); cameo Rumble (fruit-stall owner).
- **Story:** Tonight is the Firefly Festival, and the fireflies, the fruit sorter and the gate counter all run on Toggle's code.
- **Inner games:** (1) **Firefly Dance** — match the target blink pattern with repeat blocks, ≤N blocks (`sequence`, by simulation) · `cs.loop.repeat` (existing, review).
  (2) **When Tapped** — give each firefly an event script; predict what two events do (`match`, `choice`) · `cs.cond.events` (spec; 1B-AP-10).
  (3) **Fruit Sorter** — if / else / else-if rules on a sensor; run the test fruit (`sequence` rule slots) · `cs.cond.if-else` (spec).
  (4) **Pixel Lanterns** — decode or encode lantern pictures from number codes and run-length codes (`set` grid cells, `sequence`) · `cs.data.encode` (spec; 1A-AP-09).
  (5) **Gate Counter** — a variable counts visitors and resets; trace its value (`number`) · `cs.var.counter` (spec; 2-AP-11).
  Finale (closer) **Bug Patrol**: the sorter passes 3 of 4 tests; pick the test that reveals the bug, then fix it (`choice`) · `cs.debug.test` (spec; 1B-AP-15).
- **Misconceptions:** `if` runs both branches; events run in screen order; repeat 3 runs 4 times; numbers only mean amounts; a variable
  stores a formula; one passing test proves it works.
- **Accuracy:** CSTA codes only from `computer-science.md` §2 (re-check); fireflies are beetles (a one-line fact in the story).
- **Engaging:** every program performs in the night sky; the round's programs combine into one light show at the outro.
- **Hands off:** events + variables → arcade-workshop. → prereq `cs.loop.debug` (existing) for `cs.cond.events`.

### C3 `arcade-workshop` · Toggle's Arcade Workshop · ages 12–14 · prefix `aw`
- **Cast:** host Toggle (mentor); helper Hoot (checks the sorter's mistakes); cameo Fenn (fair play, AI safety).
- **Story:** The island arcade is empty, so Toggle's workshop designs, tests and tunes mini-games, plus a prize-sorting machine.
- **Inner games:** (1) **Rule Wiring** — events, a score variable, win/lose conditions; a checklist of rule tests (`set` of passing tests) · `cs.game.events` (spec; 2-AP-12).
  (2) **Level Loops** — nested loops lay out a level; how many tiles? which picture? (`number`, `choice`) · `cs.game.nested` (spec).
  (3) **Logic Doors** — `and` / `or` / `not` doors with input cases (`match` case → open/shut) · `cs.game.nested` (spec).
  (4) **Blocks to Python** — order Python lines that match a block script; predict a `print` (`sequence` with 1 distractor line, `choice`) · `cs.text.bridge` (new, 12–14).
  (5) **Prize Sorter AI** — teach a sorter with examples, test it on new items, find the biased examples and pick a fix (`set`, `choice`) · `cs.ai.examples` (spec; MS-ALG-PS-05 context).
  Finale (closer) **Playtest Night**: a game fails one playtest rule; choose the smallest fix (`choice`).
- **Misconceptions:** `and` vs `or`; nested loops add instead of multiply; `=` vs `==`; indentation is cosmetic; AI "knows" or is always
  right; more data always fixes bias.
- **Accuracy:** sorter = a tiny in-browser nearest-neighbour model on game items only; no generative AI or external calls; wording
  "learns patterns from examples". Python outputs golden-tested in real CPython (TEEN_TRACK §3.7).
- **Engaging:** children build something playable and test it the way developers do; the sorter is trained by the child's own examples.
- **Hands off:** Teen Lab Python Workbench (`cs.py.values`). → prereq `cs.var.counter`, `cs.cond.if-else` for `cs.game.events`.

## 3. Nature — "Discover nature with Ripple"
Ladder: animal homes and families (riverbank-homes) → observe and classify on the shore (rock-pool-rangers) → food chains and reef
restoration (reef-rescue) → ecosystems, climate data and rewilding (rewild-valley). The "look, don't take" care thread runs through all four.

### N1 `riverbank-homes` · Ripple's Riverbank Homes · ages 3–5 · prefix `rh`
- **Cast:** host Ripple; helper Hoot (woodland storyteller); cameo Rumble (slow, patient watcher).
- **Story:** A big rain mixed up the riverbank, and Ripple floats downstream helping each animal family get home.
- **Inner games:** (1) **Home Sweet Home** — bring each animal to its home: nest, burrow, pond, hive, log (`match`, 2 → 4 homes) · `nature.habitat.homes` (new, 3–5; K-ESS3-1).
  (2) **Who's My Grown-Up?** — match a baby to its grown-up, including tadpole → frog and caterpillar → butterfly (`match` / `choice`) · `nature.life.young` (new, 3–6; 1-LS3-1 context).
  (3) **Snack Time** — what does it eat? plants need water and sunshine (`choice`) · `nature.habitat.needs` (existing).
  (4) **Day or Night** — sun or moon: who is awake? (`match`) · `nature.diversity.daynight` (new, 3–6).
  (5) **Gentle Explorer** — the kind choice: look, don't take the eggs; put the log back (`choice`) · `nature.conserve.care` (new, 3–8; K-ESS3-3 context).
  Finale (closer) **Family Roll Call**: count the reunited family (`tap-count`) · `math.count.cardinality` (existing).
- **Misconceptions:** all babies look like small grown-ups; animals choose homes for fun; owls and bats are awake by day; taking an
  egg home helps it.
- **Accuracy/safety:** one temperate riverbank (duck, frog, rabbit, bee, barn owl, bat, fox, trout, dragonfly); "this owl" (some owls
  hunt by day); the fox eats berries and beetles (true, omnivore) so no prey is shown; no dead or hurt animals.
- **Engaging:** the river is a journey: each solved item moves Ripple's raft one bend downstream, and families wave from their homes.
- **Hands off:** needs and homes → rock-pool-rangers.

### N2 `rock-pool-rangers` · Ripple's Rock Pool Rangers · ages 5–8 · prefix `rp`
- **Cast:** host Ripple; helper Dabble (magnifier); cameo Yonder (a hermit crab, at home in the pool).
- **Story:** The tide is out and Ripple's field guide is empty: become a Rock Pool Ranger and fill it before the tide returns.
- **Inner games:** (1) **Field Guide Sort** — shell / no shell; legs / arms / none (`match`) · `nature.ocean.pool` (spec; 2-LS4-1, 4-LS1-1 context).
  (2) **Is It a Fish?** — sea star, jellyfish, crab, blenny (`set`) · `nature.ocean.pool` (spec).
  (3) **Tide Clock** — tide out: who closes up or hides to stay wet? (`choice`) · `nature.ocean.tides` (new, 6–9).
  (4) **Pool Count** — which pool has more *kinds*? (`choose-count` kinds, `choice`) · `nature.diversity.habitats` (spec; 2-LS4-1).
  (5) **Who Eats Whom** — seaweed → periwinkle → shore crab (`sequence`) · `nature.web.chain` (existing, intro).
  Finale (closer) **Ranger's Promise**: sort shore actions into helps / harms, including safety with a grown-up (`match`) · `nature.conserve.care` (from N1).
- **Misconceptions:** sea stars and jellyfish are fish; more animals means more kinds; empty shells are "rubbish" (hermit crabs
  need them); arrows point from eater to food.
- **Accuracy/safety:** "sea star" not starfish; sea anemones are animals; crab legs are not counted (avoids the 8 vs 10 trap); tides
  "about twice a day" (simplified); rock pools only with a grown-up, rocks are slippery, put rocks back the way you found them.
- **Engaging:** a real field guide fills with original drawings and one fact each; the tide line creeps in as a progress bar (no timer).
- **Hands off:** food chains → reef-rescue. → prereq `nature.habitat.needs` (existing) for `nature.ocean.pool`.

### N3 `rewild-valley` · Ripple's Rewild Valley · ages 11–14 · prefix `rv`
- **Cast:** host Ripple; helper Dabble; cameo Brix (removes the old car park).
- **Story:** The village voted to turn an old car park and a straightened stream back into a wild valley; Ripple leads the five-year plan.
- **Inner games:** (1) **Web Weaver** — producers, consumers and decomposers; arrows show energy (`match` arrows) · `nature.web.decomposers` (spec; 5-LS2-1).
  (2) **Ripple Effects** — remove or return a species; predict two-step effects (`choice`, `set`) · `nature.web.change` (existing; MS-LS2-4).
  (3) **Loops & Flows** — matter cycles, energy flows through and leaves as heat (`match`) · `nature.ecosystem.cycles` (spec; MS-LS2-3).
  (4) **Climate Station** — weather vs climate; read a 30-year temperature record; trend vs one cold day (`choice`, `numeric`) · `nature.climate.weather-vs-climate` (spec; MS-ESS3-5).
  (5) **Valley Planner** (closer) — place native plants, a pond, a wildlife corridor and paths within a budget; biodiversity rule check (`set`) · `nature.conserve.solutions` (spec; MS-LS2-5).
- **Misconceptions:** energy is recycled like matter; only the eaten animal is affected; one cold day disproves warming; dead things
  just disappear; any planting helps (non-native or invasive plants).
- **Accuracy:** climate data either sourced (NOAA/NASA, with date) or labelled "example data"; climate = 30-year average (WMO normals);
  ecological effects from an authored, reviewed fact table (no over-claimed keystone stories); hopeful framing with real actions.
- **Engaging:** the valley visibly rewilds across the round (grey → green, species return); survey-map look with data overlays.
- **Hands off:** Teen Lab science/geography environment topics. → prereq `nature.web.change` (existing).

## 4. Geography — "Explore the world with Yonder"
Ladder: where things are, close up (picnic-map) → compass, key, grid, continents (postcard-trip) → Earth's places and people
(balloon-atlas) → coordinates, projections and connections (globe-workshop). Zephy flies in every world, so "the view from above" is a thread.

### G1 `picnic-map` · Yonder's Picnic Map · ages 3–5 · prefix `pm`
- **Cast:** host Yonder; helper Zephy (flies overhead: the bird's-eye view); cameo Bobbo (lost his picnic things).
- **Story:** Bobbo lost his picnic things all over the park, and Zephy's view from above can help find them.
- **Inner games:** (1) **Where's the Basket?** — on, under, next to, behind, in front of (`choice` of picture spots) · `geo.map.position` (new, 3–5).
  (2) **Bird's-Eye Match** — match side views to top views: tree, slide, pond, table (`match`) · `geo.map.view` (new, 3–6; NGS 1).
  (3) **Picture Path** — past the tree, over the bridge, to the pond (`sequence` of 2–3 landmark cards) · `geo.map.route` (new, 4–6; NGS 2).
  (4) **Land, Water, Sky** — where does it go? boat, car, plane; fish, deer, bird (`match` 3 bins; the duck accepts water and sky) · `geo.world.land-water` (new, 3–5).
  (5) **Weather Wardrobe** — dress Bobbo for sun, rain, snow or wind (`set`) · `geo.place.weather` (new, 3–6).
  Finale (closer) **Picnic Map**: place 3 found things on the map from spoken clues (`match`).
- **Misconceptions:** a top view looks like a side view; "behind" depends on where you stand; anything with wings goes in the sky only.
- **Accuracy/safety:** fictional park; never asks where the child lives; no left/right words for 3–4-year-olds (landmarks instead).
- **Engaging:** a switch flips between Yonder's ground view and Zephy's sky view; the child finally draws (places) the map themselves.
- **Hands off:** maps and routes → postcard-trip's compass, key and grid.

### G2 `balloon-atlas` · Yonder's Balloon Atlas · ages 9–12 · prefix `ya`
- **Cast:** host Yonder; helper Ripple (biomes, rivers); cameo Zephy (balloon pilot), Hoot (pen-pal letters).
- **Story:** Yonder's pen pals live in every kind of place, so Zephy pilots a hot-air balloon around the world and each landing fills an atlas page.
- **Inner games:** (1) **Backpack Packer** — pack for desert, rainforest, tundra, grassland or mountain: everything needed, nothing useless (`set`) · `geo.physical.biomes` (spec; NGS 8, 15).
  (2) **Landform Lookout** — island, peninsula, delta, valley, plateau from the basket (`match`) · `geo.physical.landforms` (spec; NGS 7).
  (3) **River Run** — source to mouth, always downhill (the Nile flows north) (`sequence`, `choice`) · `geo.physical.landforms` (spec).
  (4) **Landmark Stickers** — landmark → continent → country, balanced across all continents (`match`) · `geo.place.landmarks` (spec; NGS 4, 6).
  (5) **Pen-Pal Table** — why homes and foods fit a place (stilt houses by water, thick walls in hot dry places) (`choice`) · `geo.culture.daily-life` (spec; NGS 6, 10).
  Finale (closer) **Atlas Page**: hemisphere + season + biome ("July in Buenos Aires: which backpack?") (`choice`) · `geo.world.equator` (existing, review).
- **Misconceptions:** rivers flow north to south / "down the map"; deserts are always hot; rainforests are only in one continent;
  landmarks are mostly in Europe and the USA; everyone in a country lives the same way; a peninsula is an island.
- **Accuracy/respect:** one authoritative source for countries/landmarks, re-checked yearly; no disputed places or border landmarks
  (postcard-trip rule); culture lines say "many people in…", written with cultural reviewers; scenes show places, never costumes.
- **Engaging:** a real atlas the child builds; each landing is a postcard-style scene from the balloon basket.
- **Hands off:** places and hemispheres → globe-workshop. → prereq `geo.world.equator` (existing) for `geo.physical.biomes`.

### G3 `globe-workshop` · Yonder's Globe Workshop · ages 12–14 · prefix `gw`
- **Cast:** host Yonder; helper Gloop (tries to flatten the globe); cameo Zephy (flight times), Budge (trade).
- **Story:** The island school needs a flat world map, and in Yonder's workshop you find out why every flat map stretches the truth.
- **Inner games:** (1) **Coordinate Dive** — read and plot latitude and longitude including S and W (`choice` of points; `numeric` ±2°) · `geo.coord.latlong` (spec; NGS 1).
  (2) **Time-Zone Call** — when to call a pen pal (`number` / `choice`) · `geo.coord.timezones` (spec).
  (3) **Map Peel** — the peel won't lie flat; Greenland vs Africa true size; pick a map for a job (`choice`) · `geo.projection.distortion` (spec).
  (4) **Why People Move** — push and pull factors in neutral, historical and fictional stories (`match`) · `geo.human.migration` (spec; NGS 9).
  (5) **Trade Web** — where a fictional bike's parts come from; what if one route closes (`set`, `choice`) · `geo.human.trade` (spec; NGS 11).
  Finale (closer) **World Desk**: plan a pen-pal exchange: place, time difference and route (`choice`).
- **Misconceptions:** latitude and longitude swapped; lines of longitude are parallel; time zones are straight 15° strips; Greenland is
  as big as Africa; people move for one reason; things are made where they're sold.
- **Accuracy:** Africa ≈ 30.3 M km² vs Greenland ≈ 2.2 M km² (verify); real time-zone exceptions named (e.g. India UTC+5:30, China one
  zone; verify); daylight saving left out and labelled; migration neutral and reviewed by a historian and cultural reviewers; no conflict imagery.
- **Engaging:** hands-on map making (peel, stretch, compare overlays); a pen-pal call that only connects at the right local time.
- **Hands off:** Teen Lab geography (projections/GIS layers). → prereq `geo.world.equator` (existing) for `geo.coord.latlong`.

## 5. Engineering — "Build like an engineer with Brix"
Ladder: stack, roll and fix (block-yard) → simple machines and criteria (playground-build) → design under budget (budget-bridge) →
mechanisms, sensors and fair tests (rover-workshop). Every world ends in a test, then an improvement.

### R1 `block-yard` · Brix's Block Yard · ages 3–5 · prefix `by`
- **Cast:** host Brix; helper Gloop (shapes); cameo Bobbo (needs a cart for his apples).
- **Story:** Brix's block yard is building a little play town, and every piece has to stand, roll or work.
- **Inner games:** (1) **Tall Tower** — which tower stands: wide base or top-heavy? then stack 3 blocks (`choice` → `sequence`) · `engr.struct.stable` (new, 3–6).
  (2) **Roll or Slide** — ball and can roll, box slides (`match`) · `engr.machine.roll` (new, 3–6).
  (3) **Right Tool** — scoop sand, paint the fence, carry lots of blocks (`match`) · `engr.tools.match` (new, 3–6).
  (4) **Copy the Plan** — build like the picture card (`match` piece → slot) · `engr.design.plan` (new, 4–6; K-2-ETS1-2).
  (5) **Fix the Cart** — what's missing so it works? a wheel, a handle (`choice`) · `engr.design.problem` (new, 4–6; K-2-ETS1-1).
  Finale (closer) **Opening Day**: choose the build that stands *and* rolls for Bobbo's apples (`choice`).
- **Misconceptions:** taller is stronger; any shape rolls; a bigger tool is always better; one missing part doesn't matter.
- **Accuracy/safety:** "grown-up tools" are only pointed to, never used; no instructions for real tools; stability is shown, not calculated.
- **Engaging:** every build is tested (a gentle wobble, never a crash) and the town grows piece by piece.
- **Hands off:** stable shapes and plans → playground-build.

### R2 `playground-build` · Brix's Playground Build · ages 5–8 · prefix `pg`
- **Cast:** host Brix; helper Rumble (the heavy friend on the seesaw); cameo Puff, Budge.
- **Story:** The island school wants a new playground, and Brix's crew designs and tests every piece before the children arrive.
- **Inner games:** (1) **Seesaw Balance** — the heavier friend sits nearer the middle (`choice`; L6+ weight × distance in game units, `number`) · `engr.machine.lever` (spec).
  (2) **Slide Ramp** — a longer, gentler ramp needs less push to pull the cart up (`choice`) · `engr.machine.ramp-pulley` (spec, intro).
  (3) **Wobbly Frame** — which brace stops the climbing frame wobbling? (`set`) · `engr.struct.triangle` (existing).
  (4) **Material Match** — rope for the swing, rubber for the mats, metal for the slide (`match`) · `sci.matter.properties` (spec, shared with S1).
  (5) **Must and Mustn't** — sort a brief into criteria and constraints (`match`) · `engr.design.criteria` (existing; K-2-ETS1-1).
  Finale (closer) **Test Day**: two designs and their test results: which meets the brief? (`choice`) · `engr.design.compare` (spec; K-2-ETS1-3).
- **Misconceptions:** the pivot must be in the middle; the heavier friend always wins; a longer ramp is harder; squares are strongest;
  the biggest or prettiest design wins.
- **Accuracy:** lever rule in game units, labelled; no real playground-safety advice.
- **Engaging:** children test with Crew friends who react (Rumble flies up on the seesaw); the playground fills as pieces pass.
- **Hands off:** triangles and criteria → budget-bridge. → prereq: add `engr.design.compare` to `engr.design.iterate` (existing) at integration.

### R3 `rover-workshop` · Brix's Rover Workshop · ages 12–14 · prefix `ro`
- **Cast:** host Brix; helper Toggle (sensor code); cameo Dabble (circuits).
- **Story:** Brix's lunch rover has to cross the quarry to the dig team, so the workshop builds its gearbox, sensors and circuits and tests them fairly.
- **Inner games:** (1) **Gearbox** — ratios and turning direction; small drives big = slower but stronger (`number`, `choice`) · `engr.mech.gears` (spec).
  (2) **Sensor Rules** — sense → act rules over 3 test courses; tune a threshold (`sequence`, by simulation) · `engr.robot.sense-act` (spec; MS-ETS1-4).
  (3) **Circuit Bench** — series vs parallel, two switches, find the fault (`set`, `choice`) · `engr.circuit.invent` (spec; 4-PS3-4).
  (4) **Fair Test Lab** — change one variable, read trials, average them (`choice`, `number`) · `engr.test.fair` (spec; MS-ETS1-3).
  (5) **Trade-off Matrix** — weighted criteria scores for 3 designs (`number`, `choice`) · `engr.design.compare` (spec; MS-ETS1-2).
  Finale (closer) **Quarry Run**: pick the gear + rule combination that passes every course within the battery budget (`set`).
- **Misconceptions:** the bigger gear is always faster; touching gears turn the same way; robots "see" like people; a switch adds
  electricity; changing many things at once is faster; one test proves a design.
- **Accuracy:** standard gear-ratio maths unit-tested; toy batteries only, never mains; strengths and battery values are game numbers.
- **Engaging:** data-driven workshop; the rover runs the child's own configuration on three courses.
- **Hands off:** Teen Lab engineering (Ohm's law, trusses). → prereq `engr.design.iterate` (existing) for `engr.test.fair`.

## 6. Money — "Learn about money with Budge"
Built and live since D-058. The detailed spec is `docs/curriculum/money.md` (J0–J6), and each world doc lists where the built world departs from the sketch below.
Ladder: money buys things, play pennies (pretend-shop) → coin values, choices, three jars (three-jars) → pay, change, profit
(lemonade-stand) → budget a month (month-planner) → growth, credit, risk (orchard-of-choices → Teen Lab Interest & Loans Desk).
House rules everywhere: play money, stylised coins (not US Mint replicas; counsel check on 18 U.S.C. §§ 489 and 504 and the Hobby Protection Act), no brands, banks, apps,
products or crypto, no random rewards, no shaming of wants or families' money.

### M1 `pretend-shop` · Budge's Pretend Shop · ages 3–5 · prefix `ps`
- **Cast:** host Budge; helper Puff (counts coins); cameo Bobbo (customer).
- **Story:** Budge opens a pretend toy shop for the Crew, and everyone pays with play pennies.
- **Inner games:** (1) **Coin Sort** — sort play coins by look into the till: penny, nickel, dime, quarter (`match`) · `money.coins.identify` (new, 3–6).
  (2) **Penny Pay** — the tag shows dots and a numeral (1–5): give one penny for each (`make-set`) · `money.coins.exchange` (new, 3–6).
  (3) **What Can Budge Buy?** — 3 pennies in the purse: which toy? (`choice`, dot price tags) · `money.coins.exchange` (new).
  (4) **Saving Jar** — one penny a day: how many days until the jar reaches the star? (`choose-count`) · `money.save.wait` (new, 3–6).
  (5) **Need It or Fun Extra?** — packing for a rainy picnic; both are OK (`match`) · `money.spend.needs-wants` (spec; L6+).
  Finale (closer) **Closing Time**: count the pennies in the till (`tap-count`).
- **Misconceptions:** you can always buy more (the purse runs out); any coins will do; the bigger coin is the one to use; wants are bad.
- **Accuracy/safety:** pennies only for paying (value of other coins waits for M2); parent card: real coins are a choking hazard,
  keep play virtual or supervised.
- **Engaging:** the child runs the till, customers smile and wave, and the shop shelf empties as toys are sold.
- **Hands off:** coins and saving → three-jars.

### M2 `three-jars` · Budge's Three Jars · ages 5–8 · prefix `tj`
- **Cast:** host Budge; helper Rumble (patient saver); cameo Puff (counts in fives and tens), Bobbo (birthday money).
- **Story:** Bobbo got birthday money and wants a kite now, a bike later and to help the island animal shelter (fictional): three jars.
- **Inner games:** (1) **Coin Detective** — name the coin and its value (`choice`, `match`) · `money.coins.value` (new, 5–7).
  (2) **Count the Jar** — skip-count dimes and nickels, up to $1 (`number` with 3 choices) · `money.coins.value`; `money.coins.pay` (existing) at L6+.
  (3) **Toy Fair** — is there enough in the jar? compare price and money (`choice`) · `money.spend.afford` (new, 5–8).
  (4) **Need or Want** — sort for a camping trip (`match`) · `money.spend.needs-wants` (spec).
  (5) **Split the Jars** — save / spend / share by a picture plan (`match` coins → jars) · `money.save.jars` (spec).
  Finale (closer) **Goal Chart**: $1 a week, how many weeks to the bike? (`number`) · `money.save.goal` (spec).
- **Misconceptions:** the bigger coin is worth more (nickel vs dime); counting coins instead of value; saving means never spending;
  wants are bad; equal is the only fair split.
- **Accuracy:** real relative coin sizes (dime smallest); the shelter is fictional; no bank products.
- **Engaging:** three see-through jars fill live; Bobbo's kite and bike appear when goals are met.
- **Hands off:** coin values → lemonade-stand's pay and change. → prereq `money.coins.value` for `money.coins.pay` (replace or add to `math.add.within-20`).

### M3 `month-planner` · Budge's Month Planner (sketched as "Budget Island") · ages 9–12 · prefix `bu`
- **Cast:** host Budge; helper Hoot (seed-bank keeper); cameo Brix (storm repair).
- **Story:** Budge runs the island hut for a month: payday on day 1, bills all month, a storm surprise and a dream to save for.
- **Inner games:** (1) **Payday** — hours × rate; take-home after a flat "deductions" amount (concept) (`number`) · `money.earn.wages` (spec).
  (2) **Envelope Planner** — share income into envelopes, savings first, planned ≤ income (`match`, `numeric`) · `money.budget.plan` (spec).
  (3) **Best Buy** — unit prices; a "sale" that isn't better value (`choice`) · `money.spend.compare` (spec).
  (4) **Storm Surprise** — the emergency fund; what did we give up? (`choice`) · `money.budget.plan` (spec).
  (5) **Seed Bank** — simple interest; why savings sit in an insured bank (concept) (`number`, `choice`) · `money.save.simple-interest`, `money.save.banks` (spec).
  Finale (closer) **Month-End Review**: does the money last to payday? fix one envelope (`choice`).
- **Misconceptions:** the bigger pack is the better deal; a budget is a spending list; leftover money disappears; take-home = gross;
  interest is a fee on savings; money in a bank is lost.
- **Accuracy:** FDIC standard coverage $250,000 per depositor, per insured bank, per ownership category (re-check yearly); taxes only
  as labelled "deductions"; integer cents; fictional prices.
- **Engaging:** a calendar strip shows when money would run out, and each fix pushes that day later.
- **Hands off:** budgets and interest → orchard-of-choices. → prereq `money.biz.profit` (existing) for `money.budget.plan`.

### M4 `orchard-of-choices` · Budge's Orchard of Choices · ages 12–14 · prefix `oc`
- **Cast:** host Budge (mentor); helper Fenn (spots too-good offers); cameo Rumble (patient orchard keeper).
- **Story:** Budge plans the village orchard for the next ten years: growing savings, a pay-later bike, a storm club and a stranger promising a "guaranteed" harvest.
- **Inner games:** (1) **Growing Leaves** — simple vs compound, year by year; start early vs late (`numeric`) · `money.save.compound` (spec).
  (2) **Pay-Later Bike** — total cost of borrowing; minimum payments stretch time (`number`, `choice`) · `money.credit.borrow` (spec).
  (3) **Orchard Mix** — steady vs bumpy trees; spreading out lowers risk; pre-written seasons, no randomness (`choice`, `set`) · `money.invest.risk-return` (spec).
  (4) **Umbrella Club** — sharing rare costs: premium, claim, deductible (`number`, `choice`) · `money.risk.insurance` (spec).
  (5) **Too-Good Offer** — spot the red flags, tell a trusted adult (`set`) · `money.risk.scams` (spec; links cyber).
  Finale (closer) **Ten-Year Plan**: choose the plan that meets the goal with acceptable risk (`choice`).
- **Misconceptions:** growth is the same each year; starting late doesn't matter; borrowing is free; minimum payments clear debt fast;
  high return without risk exists; past results guarantee future ones; insurance is wasted if nothing happens.
- **Accuracy:** **financial-educator gate**; "Simplified model" labels; compound maths unit-tested against investor.gov's formula;
  trees are metaphors, no real products, tickers, funds or crypto.
- **Engaging:** one orchard grows across a decade-long timeline; the child's choices show as trees and a balance chart.
- **Hands off:** Teen Lab Interest & Loans Desk. → prereq `money.save.simple-interest` for `money.save.compound`.

## 7. Feelings — "Understand feelings with Snug"
Planned in detail (2026-12-26): the spec is `docs/curriculum/social-emotional.md`, "Journey plan: ages 3–14" (J0–J6), which supersedes
the sketches below wherever they differ. Changes from the first sketch: E1 renamed `friendship-picnic` → `sandcastle-day` (prefix
`sd`; Geography's live Picnic Map is also a 3–5 picnic world with Bobbo); E2 widened 7–9 → 6–9; Critter Crew-only casts (E4 no longer
uses Zephy, Brix or Fenn); sequences only where the order is forced; no `set` answers for feelings; prerequisite changes so no start
world is locked on day one (`feel.more` needs `feel.basic`, `decide.consequence` needs nothing; new `sel.help.peer` and
`sel.calm.stress` replace `help.ask` and `sel.manage.stress` in E4). Strict SEL safety rules: J6.1 of that doc.
Ladder: play and share kindly (sandcastle-day) → name feelings, kind and calm choices (feelings-garden) → perspective, listening,
apologies, help (two-sides-bridge) → talk it out and decide (treehouse-talks) → teamwork, pressure and stress (summit-camp).
Rules everywhere: skill practice, **not therapy**; never asks children about their own feelings or life; no scoring of emotions; neutral
miss sound; several right answers accepted where they fit; everyday low-stakes scenarios; unsafe situations always route to "tell a
trusted grown-up"; SEL specialist / school counsellor review gate.

### E1 `sandcastle-day` · Snug's Sandcastle Day · ages 3–5 · prefix `sd` (sketched as `friendship-picnic`, `fr`)
- **Cast:** host Snug; helper Rumble (calm, slow); the friends Puff, Bobbo, Zuzu, Gloop, Hoot (the "less kind" role rotates).
- **Story:** It's Sandcastle Day at Calm Cove: one big shared sandcastle, one rope swing, one big bucket and lots of friends who want to play.
- **Inner games:** (1) **Feeling Faces** — 3 clear faces, one fits (`choice`) · `sel.feel.basic` (existing, widened to 3–6).
  (2) **Whose Turn?** — the friend at the front of the line (`choice` of 3 friends) · `sel.friend.share` (spec).
  (3) **Can I Play?** — the friendly way to join: ask, not grab; later, saying no kindly (`choice`, `also`) · `sel.friend.join` (spec).
  (4) **Share the Snack** — one slice for each friend (`make-set`); later, one special thing: take turns or play together (`choice`, `also`) · `sel.friend.share` (spec).
  (5) **Wave Breaths** — an optional breathing shell (never timed or scored), then a calm, safe idea for a cross friend (`choice`, `also`) · `sel.calm.strategy` (existing, widened to 3–8).
  Finale (closer) **Castle Photo**: someone is on their own: what could we do? (`choice`, `also`) · `sel.friend.join` (spec).
- **Misconceptions:** grabbing is how you join; fair always means the same (one special thing → take turns); sharing means giving
  everything away; saying no is always mean ("No thanks, maybe later" is kind); some feelings are bad.
- **Accuracy/safety:** no conflict beyond waiting and sharing; less kind choices get a gentle question, never a "wrong" sound.
- **Engaging:** the sandcastle grows a tower as each problem is solved; the photo at the end includes everyone.
- **Hands off:** basic feelings and kindness → feelings-garden.

### E2 `two-sides-bridge` · Snug's Two-Sides Bridge · ages 6–9 (sketched 7–9) · prefix `tb`
(Spec: Feeling Words (`sel.feel.more`) joins; Quiet Need folds into the Bridge Opening finale (`sel.kind.notice`); A Real Sorry is
"pick the real sorry" / "what's missing?" (`choice`), not a `sequence`; Help Signal adds "keep telling".)
- **Cast:** host Snug; helper Hoot (kind storyteller); cameo Zuzu and Gloop (the friends on each bank).
- **Story:** Zuzu and Gloop live on opposite banks; the same things happen to both, but they feel differently, and each time they understand each other a plank joins the bridge.
- **Inner games:** (1) **Two Sides** — a feeling for each friend about the same event (`match` with `accept`) · `sel.persp.two-sides` (existing).
  (2) **Quiet Need** — spot who needs help in a busy scene, choose a kind act (`set`, `choice`) · `sel.kind.notice` (existing).
  (3) **Good Listener** — the listening picture; a good follow-up question (`choice`) · `sel.talk.listen` (spec).
  (4) **A Real Sorry** — say sorry, name it, make it right (`sequence`) · `sel.talk.apology` (spec).
  (5) **Help Signal** — I can try / ask a friend / tell a trusted grown-up now (`match`) · `sel.help.ask` (spec).
  Finale (closer) **Bridge Opening**: one event, both friends: a feeling and what would help each (`match`).
- **Misconceptions:** if I'm happy everyone is; listening is just being quiet; "sorry" alone fixes everything; telling is tattling;
  asking for help is babyish.
- **Accuracy/safety:** Help Signal reviewed by a child-safety specialist; unsafe items non-graphic ("someone is being hurt" → tell an
  adult right away); trusted adults are generic roles; "if the first grown-up doesn't help, keep telling".
- **Engaging:** the bridge grows plank by plank and the friends finally meet in the middle.
- **Hands off:** perspective and talk skills → treehouse-talks. → prereq `sel.feel.more` (existing) for `sel.talk.apology`.

### E3 `treehouse-talks` · Snug's Treehouse Talks · ages 9–12 · prefix `tt`
(Spec: Calm First folds into the Council poster's first step; Say It Back (`sel.talk.listen`) joins; Talk-It-Out is "what's the next
step?" plus one forced 3-step order; `sel.decide.consequence` has no prerequisite.)
- **Cast:** host Snug; helper Rumble (calm first); cameo Bobbo and Zuzu (both want the treehouse).
- **Story:** Bobbo and Zuzu both want the treehouse for different games and it's getting loud, so the Treehouse Council helps them talk it out.
- **Inner games:** (1) **Calm First** — a calm-down step that fits the place (classroom vs home) (`choice`) · `sel.calm.strategy` (existing, review).
  (2) **I-Statement Builder** — "I feel … when … I need …" from tiles, with a blaming tile (`sequence`) · `sel.talk.i-statement` (spec).
  (3) **Talk-It-Out Steps** — calm, tell, listen, ideas, choose (`sequence`) · `sel.conflict.steps` (spec).
  (4) **Stuck Board** — a hard project: break it up, try another way, ask (`choice`, `also`) · `sel.persist.strategy` (spec).
  (5) **Crossroads** — sort consequences: me / others, now / later (`match`) · `sel.decide.consequence` (spec).
  Finale (closer) **Council Decision**: pick a fair idea that meets both needs (`choice`, `also`).
- **Misconceptions:** someone has to win; the loudest is right; blaming solves problems; if it's hard I'm bad at it; only my
  consequences count.
- **Accuracy:** CASEL competencies named, no outcome claims; no growth-mindset claims (strategies, not beliefs about ability).
- **Engaging:** the child chairs a real meeting; the treehouse shows both games happening by the end.
- **Hands off:** conflict and decision skills → summit-camp. → prereq `sel.persp.two-sides` (existing) for `sel.talk.i-statement`.

### E4 `summit-camp` · Snug's Summit Camp · ages 12–14 · prefix `sc`
- **Cast:** host Snug (trip leader, mentor); helper Hoot (evening debrief); the team is the six Critter Crew members, each with a stated strength (sketch used Zephy, Brix and Fenn, who are library hosts, not Crew).
- **Story:** A three-day team expedition to the island summit: six people with different strengths, a tricky route, a group-chat dilemma and a summit to plan.
- **Inner games:** (1) **Team Roles** — match tasks to strengths; include the quiet member (`match`) · `sel.team.roles` (new, 11–14).
  (2) **Pressure Point** — mild peer pressure (skip your rota turn, share an embarrassing photo in the chat, a shortcut off the marked
  trail): choose a refusal that keeps the friendship (`choice`, `also`) · `sel.decide.pressure` (new, 11–14).
  (3) **Stress Toolkit** — body signs of everyday stress, then a helpful step (`choice`, `also`) · `sel.calm.stress` (new, 11–14; sketched as `sel.manage.stress`).
  (4) **Read the Message** — how might each person read this text? rewrite it kinder (`choice`) · `sel.persp.tone` (new, 11–14).
  (5) **Goal Ladder** — break the summit into steps; plan for a setback (`sequence`) · `sel.persist.strategy` (spec).
  Finale (closer) **Summit Debrief**: who to go to for which problem, including "a friend says someone is making them feel unsafe and asks you to keep it secret → tell a trusted adult now" (`match`, `accept`) · `sel.help.peer` (new, 11–14; `help.ask` ends at 12, so it would be assumed by age).
- **Misconceptions:** going along is the only way to keep friends; stress means something is wrong with you; a text reads the same to
  everyone; asking for help is weak; the leader does everything.
- **Accuracy/safety:** no self-harm, substances, sexual content, dating or bullying beyond mild; parent page lists support resources
  chosen by the reviewer; teen tone (plain, warm, no exclamation flood); **SEL specialist gate**.
- **Engaging:** a route map with camp stops; team members remember the child's earlier choices in later scenes (within the round).
- **Hands off:** Teen Lab (later). → prereq `sel.conflict.steps` for `sel.decide.pressure`.

## 8. Online safety — "Stay safe online with Fenn"
Ladder: ask first and tell (ask-first-treehouse) → private info, passwords, contact, kindness (secret-keeper-club) → trick messages
(message-mystery) → news, images, footprint, accounts and AI (byteberry-newsroom). Rules everywhere: recognition and protective action
only; fictional names and `.example` domains; nothing clickable; "tell a trusted grown-up; you won't be in trouble"; no fear or
stranger-danger framing; **child-safety specialist + cybersecurity educator gate** for every world.

### Y1 `ask-first-treehouse` · Fenn's Ask-First Treehouse · ages 3–5 · prefix `af`
- **Cast:** host Fenn; helper Snug (calm, kind); cameo Bobbo (learning to use the toy tablet).
- **Story:** Fenn's treehouse has a toy tablet called the Magic Window, and a good detective always asks first.
- **Inner games:** (1) **Ask First** — a pop-up says "Play a new game?", "Get more stars?", "Turn on the camera?": ask a grown-up, or OK to do (`choice`) · `cyber.ask.first` (new, 3–6).
  (2) **Treasure Box** — home address, secret code, a photo of your house go in the box; favourite colour is fine to share (`match`) · `cyber.privacy.personal-info` (spec).
  (3) **Uh-Oh Button** — something on the screen feels confusing or yucky: stop, put it down, tell a grown-up (`choice`) · `cyber.help.tell` (new, 3–7).
  (4) **Screen and Play Day** — order Bobbo's day; screen time ends before bedtime (`sequence`) · `cyber.balance.routine` (new, 3–6).
  (5) **Kind Stickers** — send the kind sticker (`choice`) · `cyber.kind.choose` (new, 3–6).
  Finale (closer) **Detective Badge**: who could you tell? pick a trusted grown-up from generic roles (`choice`, `also`).
- **Misconceptions:** you'll get in trouble for telling; tapping "yes" is always fine; private only means passwords; everything on the screen is friendly.
- **Accuracy/safety:** the "yucky" example is mild and non-specific (a pop-up promising free toys), never scary; no real apps, stores or brands.
- **Engaging:** the Magic Window is a toy tablet inside the game; every good choice makes Fenn's ears spring up.
- **Hands off:** asking and private things → secret-keeper-club.

### Y2 `secret-keeper-club` · Fenn's Secret Keeper Club · ages 5–8 · prefix `sk`
- **Cast:** host Fenn; helper Snug (club poster); cameo Brix (fits the clubhouse lock).
- **Story:** Snug's club is making a poster and a clubhouse door, and Fenn shows what goes on the noticeboard, what stays private and what to do when a game chat gets strange.
- **Inner games:** (1) **Poster or Private Box** — sort fact cards (`match`) · `cyber.privacy.personal-info` (spec; 1B-NI-05).
  (2) **Password Door** — who may know your password (a trusted grown-up); the longer phrase is stronger (`choice`) · `cyber.pass.secret`, `cyber.pass.strong` (spec; 1A-NI-04).
  (3) **Photo Clues** — tap what shows where you live or go to school: house number, school badge, street sign (`set`) · `cyber.privacy.personal-info` (spec).
  (4) **Game Friend Asks** — a scripted game message asks your school, a photo, to meet or to keep a secret: stop and tell (`choice`) · `cyber.contact.tell` (spec).
  (5) **Kind Words Board** — an unkind message: don't reply, save, tell, support the friend (`sequence`, `choice`) · `cyber.kind.respond` (spec).
  Finale (closer) **Club Rules**: choose the club's three safety rules (`set`).
- **Misconceptions:** best friends can know your password; online friends are people you know; harmless facts stay harmless together;
  telling is tattling; fighting back fixes it.
- **Accuracy/safety:** contact items use non-graphic wording ("asks you to keep a secret, send a photo or meet up") and always end with
  "you won't be in trouble"; passwords follow CISA (long, unique); the product has no chat, so practice is fictional only.
- **Engaging:** the club poster fills with safe facts while the private box glows; Brix's lock gets stronger as phrases get longer.
- **Hands off:** private info → message-mystery's trick clues. → prereq `cyber.privacy.personal-info` for `cyber.scam.clues`.

### Y3 `byteberry-newsroom` · Fenn's Byteberry Newsroom · ages 11–14 · prefix `bn`
- **Cast:** host Fenn (mentor); helper Hoot (checks sources); cameo Toggle (runs the AI kiosk).
- **Story:** Byteberry Town's newsroom is flooded with rumours, edited photos, a talking AI kiosk and an account-takeover attempt; Fenn's junior editors check every story before the evening bulletin.
- **Inner games:** (1) **Lateral Check** — open other in-game sources; share, don't share or check more (`choice`) · `cyber.media.source` (spec).
  (2) **Photo Desk** — edited or generated image clues; missing AI label; what to do (`set`, `choice`) · `cyber.media.images` (spec).
  (3) **Footprint Trail** — who can see and copy a post; deleting doesn't remove copies; ask before posting others (`choice`) · `cyber.footprint.permanent` (spec; 2-IC-23).
  (4) **Account Shield** — MFA, never share a code, permissions an app needs, a real update vs a fake pop-up (`set`) · `cyber.security.mfa`, `cyber.device.permissions` (spec; CISA).
  (5) **Ask the Kiosk** — scripted AI helper: what not to tell it, check its answer, label generated media (`choice`) · `cyber.ai.safe-use` (spec).
  Finale (closer) **Evening Bulletin**: triage four items: publish, correct or hold (`match`).
- **Misconceptions:** lots of shares means true; looks professional means true; photos are proof; deleting removes every copy; support
  staff may need your code; AI is always right or keeps secrets; apps need every permission.
- **Accuracy/safety:** CISA Secure Our World + FTC guidance current at release (re-check yearly); no attack techniques; the kiosk is
  scripted, no AI model and no child input leaves the device; sextortion stays out (Teen Lab topic, specialist gate).
- **Engaging:** a real editorial desk with a ticking-free bulletin board; the child's calls appear in the evening bulletin at the outro.
- **Hands off:** Teen Lab Account Security Lab. → prereq `cyber.scam.verify` (existing) for `cyber.media.source`.

---

## 9. Risks and open points
1. **Library age ranges** (pre-work 1) block every 3–5 world and sel 12–14 in `checkRegistry()` until widened by the main agent.
2. **Expert gates** before publishing: child-safety specialist (all 3 cyber worlds, E2, E4), SEL specialist (all 4 sel worlds),
   financial educator (M3 bank wording, M4), cultural reviewers and a historian (G2, G3), science educator (S3, N3 climate),
   CS educator (C3 AI wording). Building can proceed; publishing waits.
3. **Prerequisite chains** between new packs can't be declared until both packs merge (pre-work 2); otherwise the planner locks worlds.
4. **Voice load**: ≈1,300 new ids; clip-coverage test fails per world until rendered (expected per brief).
5. **Overlap with Pilot/Maths**: busy-airport already uses sorting and patterns for 3–5; C1 reuses `math.pattern.repeat` but swaps
   sorting for Remote Control to keep worlds distinct. S1/R2 share `sci.matter.properties` across libraries (allowed; one owner pack must declare it).
6. **Skill ownership**: shared spec ids (e.g. `sci.force.push-pull` in S1 and S2, `nature.conserve.care` in N1 and N2,
   `cyber.privacy.personal-info` in Y1 and Y2) must be declared in exactly one pack: the lower-age world's pack; the other world references it.
7. **Engagement claims are hypotheses**; no child testing has been done. Each world's doc should keep a "flagged for review" list.
8. New characters: none. Every cast member above is an existing Critter Crew member or library host (cameo rule: a cameo never
   teaches outside its library without the host present).
