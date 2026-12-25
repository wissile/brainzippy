# Curriculum Framework

## Structure
Subject → Strand → **Skill** (id, objective, prerequisites, exercise types, difficulty bands, mastery criteria) → Exercises (data).

## Mathematics · Number sense · Counting (ages 4–6) — implemented
| Skill id | Objective | Prerequisites | Exercise types | Difficulty bands |
|---|---|---|---|---|
| `math.count.one-to-one` | Touch each object exactly once while saying one number per object | rote counting to 5 | tap-count | 1: 1–3 |
| `math.count.cardinality` | Know the last number counted tells how many | one-to-one | tap-count + "how many?" | 2: 4–5 · 3: 6–7 · 4: 8–10 |
| `math.count.subitize` | Recognise 1–5 at a glance; use ten-frame structure for 6–9 | one-to-one | choose-count (scatter, ten-frame) | 1–4 |
| `math.count.make-set` | Count out N from a larger group and stop ("give me N") | cardinality | make-set | 1: 2–3 of 5 · 2: 4 of 7 · 3: 5 of 8 · 4: 7 of 10 |

Content: 20 exercises (8 at level 1 so a struggling child can complete a full round on easy items; 4 at each of levels 2–4).

## Mastery criteria
- **Milestone 1 (implemented, per round):** progression rules R1–R6 (GAME_ENGINE.md). Tallies per skill (attempts, first-try, completed) are stored anonymously.
- **Phase 4 (planned, evidence-informed):** a skill is *mastered* when, across ≥2 separate sessions, ≥4 of the last 5 items are correct with at most one hint, using varied objects (Vlach & Sandhofer 2012 on varied/spaced practice). Each session opens with 1–2 review items from earlier skills (retrieval practice; evidence in young children still emerging — treat as hypothesis).
- Speed is never used as a mastery signal.

## Instructional design rules
- Demonstrate → do together → do alone: tutorial pointer on the first exercise; count-along hints model the strategy; modelled answer still requires the child's tap (errorless).
- Feedback is richest early in a skill; fade it as accuracy rises (Phase 4; Fyfe & Rittle-Johnson 2015).
- Distractors are ±1 of the target (plausible counting errors).
- Language: ≤12 words, concrete nouns, one instruction per line.

## Milestone 2 games
| Game | Skill id | Objective | Levels |
|---|---|---|---|
| Glow Cave Hops (5–7) | `math.add.number-line` | Addition as moving forward on an evenly spaced number line; counting on | L1 0–5, 1–2 hops · L2 0–10, 2–4 · L3 0–10, 3–6 · L4 0–20, 4–9 |
| Sky Balloon Race (6–8) | `math.add.within-20` | Add within 20 by counting on from the larger number and making ten | L1 ≤5 · L2 ≤10 · L3 bridging ten · L4 ≤20 |
| Cookie Kitchen (7–9) | `math.div.share-equally` | Share a quantity equally into groups (early division) by dealing one at a time | L1 2 groups ≤8 · L2 2–3 ≤12 · L3 3–4 ≤16 · L4 4–5 ≤20 |

## Maths journey worlds: Bubble Bath, Bobbo's Bakery, Lighthouse Night
Topics (new ones declared): `math.measure` Measuring and comparing (in the bubble-bath pack) · `math.geom` Geometry and measure, `math.solve` Problem solving (both in packs/library-math). Lighthouse Night is still on its branch; the topics below are its topics after integration (skill ids unchanged).

Mastery uses the Phase 4 rule above (still a hypothesis) and counts only items from the level shown upward (0-based world levels), so the scaffolded early forms never count towards mastery. No answer is timed.

| Skill id | Title | Topic | Ages | Prerequisites | World | Mastered on | Main misconceptions |
|---|---|---|---|---|---|---|---|
| `math.count.compare` | More, fewer, the same | `math.counting` | 3–5 | one-to-one | Bubble Bath (3–4), More or Fewer, L2–7 | L6+: includes "same" and the long-line trap | answers "more" to "fewer"; longer line = more (conservation); a row that looks longer when the groups are equal |
| `math.count.sequence` | Numbers in counting order | `math.counting` | 3–5 | none | Bubble Bath, numbered Bubble Parade, L4–7 | L7: numerals 1–5 without dots | pops in reading order (left to right); skips a number |
| `math.measure.order-size` | Ordering by size | `math.measure` | 3–5 | none | Bubble Bath, Size Line, L3–7 | L7: 4 pieces, plain spaces, ≈1.2× size steps | biggest first; ends right, middle swapped (compares with one neighbour only) |
| `math.mult.arrays` | Multiplication with arrays | `math.division` | 7–10 | div.share-equally | Bobbo's Bakery (9–11), Tray Arrays, L0–9 | L3+: facts to 12 × 12, plus build | adds rows and row length; counts one row or column; swaps rows and columns; neighbouring fact |
| `math.div.missing-factor` | Division as a missing factor | `math.division` | 8–11 | mult.arrays | Bakery, Tray Arrays (missing), L1–9 | L1+, both "n rows" and "rows of n" | subtracts, adds or multiplies the known factor; off by one |
| `math.geom.area-perimeter` | Area and perimeter | `math.geom` | 8–11 | mult.arrays | Bakery, Tray Builder, L2–9 | L5+: no grid, missing side, L-shapes | area/perimeter swapped; adds two sides; counts only edge tiles; L-shape notch not removed |
| `math.frac.of-amount` | A fraction of an amount | `math.frac` | 9–11 | mult.arrays, frac.unit-on-line | Bakery, Batch Fractions, L4–9 | L5+: no boxes drawn | takes one group only; divides by the numerator; no division; gives the remaining part |
| `math.solve.bar-model` | Word problems with bar models | `math.solve` | 9–12 | mult.arrays | Bakery, Bar-Model Orders + Order Sheet, L6–9 | L8+: whole unknown, "how many more", inverse comparison | one step only; adds everything (keyword reading); "times as many" read as "more"; total instead of difference |
| `math.geom.angles` | Angle facts | `math.geom` | 11–14 | shape.attributes | Lighthouse Night (12–14), Beam Angles, L0–8 | L7+: parallel lines, "which fact?", isosceles | full turn vs straight line; vertically opposite vs neighbour; equal vs supplementary on parallels; isosceles not halved |
| `math.geom.bearings` | Three-figure bearings | `math.geom` | 12–14 | geom.angles | Lighthouse, Beam Angles (compass, dial), L3–8 | L3+, both bearing and back bearing | gives the marked angle; measures anticlockwise (360 − b); back bearing as same or 180 − b |
| `math.geom.pythagoras` | Pythagoras' theorem | `math.geom` | 13–14 | geom.angles | Lighthouse, Ladder & Tower, L3–8 | L7+: shorter side, 1 d.p., converse | adds sides; forgets the square root; adds squares for a shorter side; truncates instead of rounding; triangle inequality used as the converse |
| `math.solve.scale-ratio` | Scale and ratio | `math.solve` | 11–14 | div.share-equally | Lighthouse, Chart Scale, L1–8 | L8+: 1 : n, sharing, 1 cm : 3/5 km | divides by the scale; mixed units or wrong zeros in 1 : n; gives one part, the other share or total ÷ one ratio number |
| `math.alg.linear-graphs` | Coordinates and straight-line graphs | `math.algebra` | 12–14 | alg.one-step | Lighthouse, Ship Paths, L2–8 | L8+: four quadrants, y = mx + c, crossing and parallel lines | plots (y, x); run ÷ rise; sign errors; x-intercept or −c for the y-intercept; m and c swapped |

Reused, not new: Bubble Bath also teaches `math.shape.name`, `math.count.subitize`, `math.count.one-to-one`; the Bakery also teaches `math.frac.equivalent`, `math.frac.compare`. Every prerequisite is taught by some world (Bubble Bath keeps its prerequisites inside the world), so the daily planner never locks these worlds. Level detail, hint lines and accuracy notes: `docs/worlds/{bubble-bath,bakery,lighthouse-night}.md`.

## Science journey worlds: Splash Lab, Wonder Fair, Coaster Park
Path "Experiment like a scientist with Dabble" (library `sci`, now ages 3–14): Splash Lab (3–5) → Wonder Fair (5–8) → Rocket Lab (8–12) → Coaster Park (12–14). New topics: `sci.matter` (packs/splash-lab), `sci.wave` and `sci.elec` (packs/wonder-fair), `sci.energy` and `sci.chem` (packs/coaster-park); `sci.force` stays in packs/library-sci. Skill table and NGSS alignment: `docs/curriculum/science.md`.

Mastery uses the Phase 4 rule above (still a hypothesis) and counts only items from the level shown upward (0-based world levels). These levels are proposals taken from each world's level table; check them against the engine before relying on them. No answer is timed.

| Skill id | Title | Topic | Ages | Prerequisites | World | Mastered on | Main misconceptions |
|---|---|---|---|---|---|---|---|
| `sci.matter.float` | Floating and sinking | `sci.matter` | 3–6 | none | Splash Lab (3–5), Sink or Float + Parade Check, L0–7 | L4+: tubs, "which sinks?" both ways | big things sink; small things float; not yet reasoning from "made of" |
| `sci.force.push-pull` | Pushes and pulls | `sci.force` | 3–8 | none | Splash Lab, Push the Boat, L1–7 · Wonder Fair (5–8), Ramp Racers, L0–8 | Splash L6+: flag with 3 pushes · Fair L6+: "which needs the bigger push?" | a soft push goes just as far; harder is always better; heavy things roll farther by themselves; "the same" |
| `sci.matter.properties` | Materials for a job | `sci.matter` | 3–7 | none | Splash Lab, Rain Hat Shop + Parade Check, L2–7 | L5+: tap every dry hat, two-part finale | paper and wool keep rain out; straw has no gaps; shiny means waterproof (L7); checks only one property in the finale |
| `sci.matter.heat` | Sunshine warms things | `sci.matter` | 3–6 | none | Splash Lab, Sunny Ice Pops, L3–7 | L6+: "stays frozen longer", melt order | ice melts the same anywhere; melt order backwards or middle swapped |
| `sci.wave.sound` | Sound is vibration | `sci.wave` | 5–8 | none | Wonder Fair, Drum & String Stall, L1–8 | L7+: "which is lower?", tightness, L8 traps | sound comes from the ear or the hand; louder = higher; short chime = low; big = sounding |
| `sci.wave.light` | Light and shadows | `sci.wave` | 6–8 | none | Wonder Fair, Shadow Theatre, L2–8 | L5+: shadow side, light screens | a shadow is a coloured reflection; shadow on the torch side; "no shadow"; clear vs see-through-a-bit vs no light |
| `sci.matter.reversible` | Changes that can be undone | `sci.matter` | 6–8 | none (`matter.properties` not linked yet) | Wonder Fair, Ice-Lolly Freezer, L3–8 | L7+: refreeze, "which can't?" | melted is gone; cooking can be undone |
| `sci.elec.magnet-materials` | What magnets pull | `sci.elec` | 7–9 | none | Wonder Fair, Magnet Fishing, L5–8 (7–8 stretch) | L6+: pick them all | magnets pull every metal; magnets pull non-metals; stops at one |
| `sci.energy.potential` | Gravitational potential energy | `sci.energy` | 11–14 | energy.kinetic | Coaster Park (12–14), Energy Coaster + Opening Sign-off, L0–8 | L3+: friction losses (decoy hill L6+) | forgot g; ½ m g h; energy gets used up; heavier car goes higher |
| `sci.energy.kinetic` | Kinetic energy | `sci.energy` | 11–14 | none (`force.net` dropped) | Coaster Park, Mass vs Speed Dial, L1–8 | L5+: KE after a change | forgot ½; didn't square; squared the mass; mass and speed matter equally |
| `sci.force.interactions` | Forces in collisions | `sci.force` | 12–14 | none | Coaster Park, Bumper Cars, L2–8 | L5+: a = F ÷ m with the third-law step | the bigger car pushes harder; equal force = equal speed change |
| `sci.energy.conserve` | Conservation of energy | `sci.energy` | 12–14 | energy.potential | Coaster Park, Brake Zone, L3–8 | L6+: bar charts, % loss (L7), elastic store (L8) | energy is used up or disappears; the total grows |
| `sci.chem.particles` | Particle model | `sci.chem` | 10–13 | none (`matter.reversible` not linked yet) | Coaster Park, Candy-Floss Lab, L5–8 | L5+ | particles expand when heated; dissolved sugar is gone; far apart for a liquid |
| `sci.chem.change` | Chemical and physical change | `sci.chem` | 11–14 | chem.particles | Coaster Park, Candy-Floss Lab, L4–8 | L6+: evidence tables, gas has mass (L7) | any colour change is a reaction; dissolving is chemical; gas has no mass |

Prerequisites are deliberately local so the daily planner never locks a journey stop: `sci.force.push-pull` → `sci.force.balanced` is **not** added (it would gate Rocket Lab for a child who starts the path at 8+), and Coaster Park drops science.md's `sci.force.net` → `sci.energy.kinetic` so a child who starts at 12–14 is not blocked (Bumper Cars re-teaches a = F ÷ m; unit-tested per the pack). Level detail, hint lines and accuracy notes: `docs/worlds/{splash-lab,wonder-fair,coaster-park}.md`.

## Coding journey worlds: Toybox Robots, Firefly Festival, Arcade Workshop
Path "Learn to code with Toggle" (library `cs`, ages 3–14): Toybox Robots (3–5) → Garden Path (5–10) → Firefly Festival (10–12) → Arcade Workshop (12–14). Toybox Robots and Arcade Workshop are merged; Firefly Festival is still on its branch (rows below describe it after integration, skill ids unchanged). New topics: `cs.io` (packs/toybox-robots), `cs.cond`, `cs.data`, `cs.var` (packs/firefly-festival), `cs.game`, `cs.ai`, `cs.text` (packs/arcade-workshop). Skill table, CSTA alignment and the planned → built map: `docs/curriculum/computer-science.md` §7.

Mastery uses the Phase 4 rule above (still a hypothesis) and counts only items from the level shown upward (0-based world levels). These levels are proposals taken from each world's level table; check them against the engine before relying on them. No answer is timed.

| Skill id | Title | Topic | Ages | Prerequisites | World | Mastered on | Main misconceptions |
|---|---|---|---|---|---|---|---|
| `cs.seq.order` | Put steps in order | `cs.seq` | 3–6 | none | Toybox Robots (3–5), Getting Ready, L0–7 | L4+: order 4 | start at the top; any order works; uses a card not in the picture |
| `cs.seq.follow` | Follow step-by-step instructions | `cs.seq` | 3–7 | none | Toybox, Robot Hop, L1–7 | L5+: 2-row rug | one arrow moves "all the way"; counts the start square; arrow direction |
| `cs.io.cause` | Buttons make things happen | `cs.io` | 3–5 | none | Toybox, Remote Control, L3–7 | L4+: both "which button?" and "what will it do?" | the robot knows what I mean; reads the wrong chart row |
| `cs.debug.spot` | Spot the silly step | `cs.debug` | 3–6 | none | Toybox, Silly Step, L5–7 | L6+: silly card in 4, swapped cards (L7) | doesn't check against the picture; fixes the end, not the first error |
| `cs.cond.events` | Events start scripts | `cs.cond` | 7–9 | loop.debug | Firefly Festival (10–12), When Tapped, L1–8 | L6+: wiring and event order | events run in screen order; every script runs; a shared hat runs once; "this firefly tapped" hears any tap |
| `cs.cond.if-else` | If and else | `cs.cond` | 8–10 | cond.events | Firefly, Fruit Sorter, L2–8 | L6+: else-if, building rules | `if` runs both branches; the last true rule wins; swapped branches; "100 g or more" vs "more than 100 g" |
| `cs.debug.test` | Tests that catch bugs | `cs.debug` | 9–10 | cond.if-else | Firefly, Bug Patrol finale, L3–8 | L7+: which test and which fix | one passing test proves it works; a fix that breaks another test |
| `cs.data.encode` | Pictures as numbers | `cs.data` | 7–10 | none | Firefly, Pixel Lanterns, L4–8 | L7+: run-length decode and encode | numbers only mean amounts; inverted or mirrored rows; run-length code without the leading 0 |
| `cs.var.counter` | Counting with a variable | `cs.var` | 10–12 | loop.repeat | Firefly, Gate Counter, L3–8 | L7+: value vs formula | a variable stores a formula; the reset never runs; forgot the start value |
| `cs.game.events` | Game events and rules | `cs.game` | 11–13 | none | Arcade Workshop (12–14), Rule Wiring + Playtest Night, L0–8 | L7+: two bugs, all eight bug kinds, 5 tests | rocks run blocks too; "set" ignored by later events; written differently = broken; rewrite everything |
| `cs.game.nested` | Nested loops and compound conditions | `cs.game` | 11–13 | game.events | Arcade, Level Loops + Logic Doors, L1–8 | L6+: `not`, truth table → condition | nested loops add instead of multiply; `and` vs `or`; `not` ignored |
| `cs.text.bridge` | Blocks to Python | `cs.text` | 12–14 | game.nested | Arcade, Blocks to Python, L3–8 | L6+: indentation; L8 nested Python | `range(n)` runs n + 1 times; `=` vs `==`; indentation is cosmetic; missing colon |
| `cs.ai.examples` | AI learns from examples | `cs.ai` | 10–14 | none | Arcade, Prize Sorter, L4–8 | L6+: why lopsided examples fail, choose the fix | AI "knows" the rule; AI is always right; AI thinks like a person; more of the same data fixes bias |

Reused, not new: Toybox also teaches `math.pattern.repeat` (Robot Dance) and `cs.seq.build` (Party Run finale, shared with Garden Path so progress carries over); Firefly also teaches `cs.loop.repeat` and `cs.loop.debug`. Every Firefly prerequisite is taught inside Firefly; Toybox and Arcade take none from outside.

**Cross-world prerequisites (D-046 rule):** one is added only if it can never gate a child who starts the path at that world's ages. Not linked for that reason: `cs.seq.follow` → `cs.seq.build` (ends at 7, would gate a 5-year-old starting Garden Path), `cs.debug.spot` → `cs.debug.sequence`. Arcade's spec links `cs.var.counter`, `cs.cond.if-else` → `cs.game.events` and `cs.data.encode` → `cs.ai.examples` all end by age 12 (assumed by age for 12–14), so they may be linked once Firefly is integrated; none is linked yet. **Placement (D-047):** among equally near worlds the nearest age-range centre wins, so a 9–11 child (placement age 10) starts at Firefly Festival (10–12), not Garden Path (5–10). Level detail, hint lines and accuracy notes: `docs/worlds/{toybox-robots,arcade-workshop}.md`, and `docs/worlds/firefly-festival.md` on the Firefly branch.

## Nature journey worlds: Riverbank Homes, Rock Pool Rangers, Rewild Valley
Path "Discover nature with Ripple" (library `nature`, "Wild Shore", now ages 3–14, live since D-055): Riverbank Homes (3–5) → Rock Pool Rangers (5–8) → Reef Rescue (8–12) → Rewild Valley (11–14). New topics: `nature.life`, `nature.diversity`, `nature.conserve` (packs/riverbank-homes), `nature.ocean` (packs/rock-pool-rangers), `nature.ecosystem`, `nature.climate` (packs/rewild-valley); `nature.habitat`, `nature.web` and `nature.reef` stay in packs/library-nature, which also registers Reef Rescue. Shared ids are declared once, in the lowest-age pack: `nature.conserve.care` (3–8) and the topics `nature.conserve` and `nature.diversity` live in packs/riverbank-homes; `nature.habitat.needs` (library-nature) is widened to 3–8. New skills: `nature.habitat.homes`, `nature.life.young`, `nature.diversity.daynight`, `nature.conserve.care` (Riverbank Homes); `nature.ocean.pool`, `nature.ocean.tides`, `nature.diversity.habitats`, `nature.web.food-eater` (Rock Pool Rangers); `nature.web.decomposers`, `nature.ecosystem.cycles`, `nature.climate.weather-vs-climate`, `nature.conserve.solutions` (Rewild Valley). Skill table (objectives, ages, prerequisites, misconceptions, NGSS) and the planned → built map: `docs/curriculum/nature.md` ("Built worlds"). Mastery uses the Phase 4 rule above (still a hypothesis); no answer is timed.

**Cross-world prerequisites (D-046 rule).** The intro skill `nature.web.food-eater` (Rock Pool Rangers, 5–8) is a prerequisite of `nature.web.chain` (Reef Rescue, 7–10). Rewild Valley's only outside prerequisite is `nature.web.chain` (`nature.web.decomposers` → `nature.web.chain`), which the daily planner assumes by age for a 12–14 child (its range ends at 10), so a new 13- or 14-year-old can play Rewild Valley on day one; an 11-year-old meets it after Reef Rescue's food chains. All other prerequisites stay inside the world that teaches them (Riverbank Homes takes none; Rock Pool Rangers teaches `nature.habitat.needs` itself). Rewild Valley's climate work only supports MS-ESS3-5 (reading regional temperature records, example data) and its science claims are flagged for expert review before publishing. Level detail, hint lines and accuracy notes: `docs/worlds/{riverbank-homes,rock-pool-rangers,reef-rescue,rewild-valley}.md`.

## Geography journey worlds: Picnic Map, Balloon Atlas, Globe Workshop
The path "Explore the world with Yonder" (library `geo`, "Postcard Port", now ages 3–14, live since D-056) runs Picnic Map (3–5) → Postcard Trip (5–9) → Balloon Atlas (9–12) → Globe Workshop (12–14).

**Topics.** `geo.map` and `geo.world` stay in packs/library-geo, which also registers Postcard Trip and its six skills. New topics: `geo.place` (packs/picnic-map); `geo.physical` and `geo.culture` (packs/balloon-atlas); `geo.coord`, `geo.projection` and `geo.human` (packs/globe-workshop). Shared ids are declared once, in the lowest-age pack. The topic `geo.place` covers Picnic Map's `geo.place.weather` (3–6) and Balloon Atlas's `geo.place.landmarks` (7–12), and is declared in packs/picnic-map. `geo.world.equator` and `geo.world.continents` stay in packs/library-geo. Balloon Atlas (the Atlas Page, and Landmark Stickers at levels 3–4) and Globe Workshop reuse them without redeclaring.

**New skills:**
- Picnic Map: `geo.map.position`, `geo.map.view`, `geo.map.route`, `geo.world.land-water`, `geo.place.weather`.
- Balloon Atlas: `geo.physical.landforms`, `geo.physical.biomes`, `geo.place.landmarks`, `geo.culture.daily-life`.
- Globe Workshop: `geo.coord.latlong`, `geo.coord.timezones`, `geo.projection.distortion`, `geo.human.migration`, `geo.human.trade`.

The skill table (objectives, ages, prerequisites, misconceptions, National Geography Standards) and the planned → built map are in `docs/curriculum/geography.md` ("Built worlds").

**Mastery.** Mastery uses the Phase 4 rule above (still a hypothesis). The daily planner (D-025) also lets a world unlock a prerequisite once the world reaches its mastery level, floor(maxLevel / 2), counting levels from 0: level 3 in Picnic Map, Balloon Atlas and Globe Workshop (maxLevel 7), level 4 in Postcard Trip (maxLevel 9). No answer is timed.

**Cross-world prerequisites (D-046 rule).** An outside prerequisite is linked only if it can never gate a child who starts the path at that world's ages.
- Picnic Map takes none.
- Postcard Trip keeps all its prerequisites inside the world. `geo.map.route` → `geo.map.directions` is not linked, as the Picnic Map content review advised.
- The planner counts a prerequisite as inside a world when that world also teaches it. Balloon Atlas practises `geo.world.equator` and `geo.world.continents` itself, so its one outside prerequisite is `geo.map.key` (5–8, via `geo.physical.landforms`). The planner assumes it by age for a 9–11 or 12–14 child; this is unit-tested for 12–14.
- Globe Workshop's outside prerequisites are `geo.world.equator` (7–10, via `geo.coord.latlong`) and `geo.world.continents` (6–9, via `geo.human.migration` and `geo.human.trade`). Both are assumed by age for 12–14.
- Not linked: `geo.culture.daily-life` → `geo.human.migration`, because Balloon Atlas registers daily life for 7–13 and the link would lock a new 12-year-old (unit-tested). Also not linked: the spec's `math.add.within-100` and `geo.country.capitals`, which are not registered.

Unit tests show that a new child can play on day one: Picnic Map for bands 3–5 and 4–6, Balloon Atlas for 12–14, Globe Workshop for 12–14. Placement (D-047) starts 3–5 at Picnic Map, 6–8 at Postcard Trip, 9–11 at Balloon Atlas and 12–14 at Globe Workshop.

**Standards and review.** The National Geography Standards alignments come from the world docs and are not efficacy claims (D-020). Several claims are still flagged for human and expert review, and the world docs say publication waits for them:
- cultural lines;
- Indigenous names and land and landmark ownership;
- UNESCO references;
- definitions and other facts used in answers;
- migration history.

Globe Workshop's independent QA review reported and its findings were fixed before release (D-056). Level detail, hint lines and accuracy notes: `docs/worlds/{picnic-map,postcard-trip,balloon-atlas,globe-workshop}.md`.

## Engineering journey worlds: Block Builders, Playground Build, Gear Garage
The path "Build like an engineer with Brix" (library `engr`, "Build Yard", now ages 3–14, live since D-057) runs Block Builders (3–5) → Playground Build (5–8) → Budget Bridge (8–12) → Gear Garage (12–14).

**Topics.** `engr.struct` and `engr.design` stay in packs/library-engr, which also registers Budget Bridge and its skills. New topics: `engr.machine` (packs/block-builders); `engr.mech` and `engr.test` (packs/gear-garage). Shared ids are declared once, in the lowest-age pack: Block Builders declares `engr.design.problem` and `engr.machine.roll-slide`, which Playground Build reuses.

**Skills per world.**
- Block Builders: `engr.struct.stable`, `engr.machine.roll-slide`, `sci.matter.properties` (splash-lab), `engr.design.problem`.
- Playground Build: `engr.design.problem`, `engr.design.criteria`, `engr.design.compare`, `engr.design.iterate`, `engr.machine.lever`, `engr.machine.ramp-pulley`, `engr.machine.wheel`.
- Gear Garage: `engr.mech.gears`, `engr.struct.forces`, `engr.test.fair`, `engr.test.data`, `engr.design.matrix`.

The skill table (objectives, ages, prerequisites, misconceptions, standards) is in `docs/curriculum/engineering.md` ("Journey plan: ages 3–14", J4).

**Prerequisites and day one (D-046, D-047).**
- `engr.design.criteria` is 5–10 with no prerequisite and `engr.design.iterate` 5–12 needing only criteria, so a new 6–8 child can open Playground Build.
- Playground Build's one outside prerequisite is `engr.machine.roll-slide` (3–6, via `engr.machine.wheel`), assumed by age for 6–8. Gear Garage's outside prerequisites (`math.mult.arrays`, `engr.struct.triangle`, `engr.design.iterate`, `engr.design.compare`) all end at 12 or below.
- Not linked: `sci.force.push-pull` → `engr.machine.lever`, and `engr.design.problem` → `engr.design.criteria`.

**Mastery.** Block Builders' levels 5–7 give one design-problem item per round (fix, fix, both), so `engr.design.problem` is practised at its mastery level in every late round; `tests/unit/skill-mastery-coverage.test.ts` checks that every skill a world lists has items at or above its mastery level (twelve older worlds are listed as known gaps there, to be fixed world by world).

**Standards and review.** NGSS K-2-ETS1, 3-5-ETS1 and MS-ETS1 alignments, CCSS-M 6.RP.A (ratios) and 6.SP.B.5c (mean), and the practice "Planning and Carrying Out Investigations" come from the world docs and are not efficacy claims (D-020). Truss work and gear torque are enrichment beyond MS-PS2. Claims still flagged for an engineering educator are listed in D-057. Level detail, hint lines and accuracy notes: `docs/worlds/{block-builders,playground-build,budget-bridge,gear-garage}.md`.

## Money journey worlds: Pretend Shop, Three Jars, Month Planner, Orchard of Choices
The path "Learn about money with Budge" (library `money`, "Market Square", now ages 3–14, live since D-058) runs Pretend Shop (3–5) → Three Jars (5–8) → Lemonade Stand (7–10) → Month Planner (9–12) → Orchard of Choices (12–14).

**Topics.** `money.coins` and `money.biz` stay in packs/library-money, which also registers Lemonade Stand and its skills (unchanged). New topics: `money.spend` and `money.save` (packs/pretend-shop, the lowest-age pack); `money.earn` and `money.budget` (packs/month-planner); `money.credit`, `money.invest` and `money.risk` (packs/orchard-of-choices). Shared ids are declared once, in the lowest-age pack: Pretend Shop declares `money.spend.needs-wants`, which Three Jars reuses.

**Skills per world.**
- Pretend Shop: `money.coins.identify`, `money.coins.exchange`, `money.save.wait`, `money.spend.needs-wants`.
- Three Jars: `money.coins.value`, `money.coins.count`, `money.spend.afford`, `money.spend.needs-wants`, `money.save.jars`, `money.save.goal`.
- Month Planner: `money.earn.wages`, `money.budget.plan`, `money.spend.compare`, `money.save.simple-interest`, `money.save.banks`.
- Orchard of Choices: `money.save.compound`, `money.credit.borrow`, `money.credit.record`, `money.invest.risk-return`, `money.risk.insurance`, `money.risk.scams`.

The skill table (objectives, ages, prerequisites, misconceptions, standards) is in `docs/curriculum/money.md` ("Journey plan: ages 3–14", J5).

**Prerequisites and day one (D-046, D-047).**
- Pretend Shop has no prerequisites. Three Jars' outside prerequisites (`money.coins.identify`, `money.coins.exchange`, `money.save.wait`) end at 6; Month Planner's (`money.spend.needs-wants`, `money.save.goal`) end at 9 or below; Orchard's (`money.save.simple-interest`, `money.budget.plan`, `cyber.scam.clues`) end at 12 or below. So a new child in any band can open its start world on day one.
- Placement: bands 3–5 · 6–8 · 9–11 · 12–14 start at Pretend Shop, Three Jars, Month Planner and Orchard of Choices.

**Pacing.** Three Jars runs 17 levels (spec: 10) so that each level adds one new idea; Month Planner keeps a second, closer-only idea at levels 0 and 3 (rationale in its world doc).

**House rules and review.** Play money only; stylised coins with original emblems or value faces, no portraits, mottoes or "United States" text; no brands, banks, apps, products or crypto; no random rewards; no shaming of wants or families' money; every scam screen ends in "tell a trusted adult". Simplified models are labelled on screen. NSPFE (2021) benchmark alignments in the world docs are targets, not efficacy claims (D-020). Publication still waits for the reviewers listed in D-058 (financial educator, counsel, child-safety specialist, early-years and K–2 reviewers, family sensitivity). Level detail, hint lines and accuracy notes: `docs/worlds/{pretend-shop,three-jars,month-planner,orchard-of-choices}.md`.

## Next skills (Phase 6 candidates)
`math.number.numeral-match`, `math.add.within-5` (Puff/Rumble games), `literacy.letters.recognise` (Zuzu), `shapes.2d.identify` (Gloop).

## Evidence caveat
These rules are informed by the cited research (REFERENCE_RESEARCH.md §4) but BrainZippy's effectiveness has **not** been validated. Do not market learning outcomes until measured.
