# Engineering and inventions library (`engr`)

Ages 7–16. **Host:** Brix (new; a round, steel-navy beaver-monster in a safety-yellow hard hat whose flat tail doubles as a measuring ruler, see `CHARACTERS.md`). Cameos: Gloop (shapes), Loopi (robot code), Dabble (science), Budge (budgets).
**Aligned with:** NGSS **Engineering, Technology and Applications of Science (ETS1)**, the engineering design performance expectations:
- K-2-ETS1-1 (define a simple problem), K-2-ETS1-2 (sketch/model a solution), K-2-ETS1-3 (compare two designed objects);
- 3-5-ETS1-1 (define a design problem with criteria and constraints), 3-5-ETS1-2 (generate and compare multiple solutions), 3-5-ETS1-3 (plan fair tests and identify failure points);
- MS-ETS1-1 (criteria and constraints precisely), MS-ETS1-2 (evaluate competing designs systematically), MS-ETS1-3 (analyse test data to combine the best features), MS-ETS1-4 (develop a model for iterative testing);
- HS-ETS1-2 (break a complex problem into smaller solvable problems), for ages 14–16;
- plus engineering-integrated PEs: 4-PS3-4 (device that converts energy), 3-PS2-4 (design problem with magnets), MS-PS2-1 (design using Newton's third law).
Engineering design-cycle wording (ask, imagine, plan, create, test, improve) is a common teaching model; we use our own wording.

**Journey to 3–14:** the "Journey plan: ages 3–14" section (after §4) specifies the three worlds that complete the path (Block Builders 3–5, Playground Build 5–8, Gear Garage 12–14) and the registry changes. Where it differs from §1–§2 (ages, prerequisites), the journey plan wins.

**House rule:** all building is virtual. Structural capacities in games are **game values chosen to teach trade-offs**, not real engineering data, and the UI says so.

## 1. Topics by age band

| Ages | Topic id | Topic |
|---|---|---|
| 7–10 | `engr.design` | Define the problem, criteria and constraints; compare solutions |
| 7–10 | `engr.machine` | Simple machines: lever, ramp, wheel and axle, pulley |
| 8–12 | `engr.struct` | Structures: shapes, triangles, loads, materials, cost |
| 9–13 | `engr.circuit` | Circuits for inventions: switches, buzzers, motors, series/parallel |
| 10–14 | `engr.robot` | Robotics: sensors, actuators, control loops |
| 11–16 | `engr.mech` | Mechanisms: gears and ratios, linkages |
| 12–16 | `engr.test` | Fair tests, data, iteration, failure analysis |
| 14–16 | `engr.struct` · `engr.circuit` | Tension and compression; Ohm's law |

## 2. Skills

| skill_id | Objective (child can…) | Ages | Prereqs | Misconceptions targeted | Lowest-level example | Highest-level example | Aligned with |
|---|---|---|---|---|---|---|---|
| `engr.design.criteria` | state what a design must do (criteria) and limits (constraints) | 7–10 | — | the most expensive design is best; there's one right design | "must hold a car" vs "under $100" sort | write criteria for a new playground | K-2-ETS1-1, 3-5-ETS1-1 |
| `engr.design.compare` | compare two or more designs against criteria | 8–11 | design.criteria | the prettiest or biggest wins | which bridge meets the rules? | score 3 designs on a table | K-2-ETS1-3, 3-5-ETS1-2, MS-ETS1-2 |
| `engr.design.iterate` | use a test result to improve a design | 8–12 | design.compare | failure means start over | fix the sagging span | 3 improvement rounds with data | 3-5-ETS1-3, MS-ETS1-3, MS-ETS1-4 |
| `engr.machine.lever` | predict how fulcrum position changes the force needed | 7–10 | sci.force.push-pull | longer side always harder; fulcrum must be in the middle | move fulcrum closer to the rock | balance 2 loads with distances (3 × 4 = 6 × 2) | 3-5-ETS1-2 (context) |
| `engr.machine.ramp-pulley` | explain that ramps and pulleys trade distance for force | 8–11 | machine.lever | machines reduce work (they reduce force) | ramp vs lift straight up | 2-pulley system halves force, doubles rope | 3-5-ETS1-2 (context) |
| `engr.struct.triangle` | explain why triangles keep shape and strengthen structures | 8–12 | math.shape.name | squares are strongest; thicker always beats shape | square vs triangle frame wobble | add the fewest braces to stop wobble | 3-5-ETS1-2 |
| `engr.struct.span-load` | trade span, material, supports and cost to carry a load | 8–12 | struct.triangle, money.budget.plan (soft) | longer spans are as strong; more material always wins | short plank vs long plank | under-budget bridge for a bus over a river | 3-5-ETS1-1, MS-ETS1-1 |
| `engr.struct.forces` | identify tension and compression in members | 13–16 | struct.span-load | all parts are squeezed | rope vs pillar | label each truss member T/C | HS-ETS1-2 (context), MS-PS2-1 |
| `engr.circuit.invent` | design a working circuit for an invention (switch, buzzer, motor) | 9–13 | sci.elec.circuit | switch adds electricity; one battery per device | doorbell | alarm with 2 switches in parallel | 4-PS3-4 |
| `engr.circuit.ohm` | use V = I × R to choose components | 14–16 | circuit.invent, math.alg.one-step | more resistance = more current | 6 V, 3 Ω → current | pick a resistor for an LED (with a given forward voltage) | HS-ETS1-2 (context) |
| `engr.robot.sense-act` | connect sensors to actions with rules | 10–14 | cs.cond.if-else | robots "see" like people; one sensor knows everything | bump → turn | line-follower with 2 light sensors | MS-ETS1-4, cs E3-ALG-PS-01 |
| `engr.mech.gears` | predict speed and turning force from gear ratios | 11–16 | math.mult.arrays | bigger gear always faster; adjacent gears turn the same way | small drives big: faster or slower? | 3-gear train ratio and direction | MS-ETS1-2 (context) |
| `engr.test.fair` | design a fair test changing one variable | 10–14 | design.iterate | changing many things at once is faster | which test is fair? | plan trials and read results | 3-5-ETS1-3, MS-ETS1-3 |

## 3. World concepts (prioritised)

### 1. Brix's Budget Bridge — **first world** (ages 8–12)
- **Host:** Brix · **Helper:** Budge (keeps the budget) · **Scene:** a river valley on Monster Island where the old bridge washed away.
- **Hook:** The village's bridge washed away in a storm, and Brix has to build a new one that holds the bus without blowing the budget.
- **Interaction:** build on a grid: beams, pillars, triangle braces; load test. **Answer kind:** set-matching (rule checker; any valid build passes).
- **Levels:** see §4 (8 levels).
- **Hints:** load test shows the weakest span; budget bar. **A11y:** piece placement by buttons per grid cell.

### 2. Lever Lift (ages 7–10)
- **Host:** Brix · **Cameo:** Rumble (sleeping on the rock) · **Scene:** a boulder blocking Brix's dam path.
- **Hook:** A huge boulder blocks the dam path, and Brix has only a plank and a log.
- **Interaction:** slide the fulcrum; place weights. **Answer kind:** choice / number.
- **Levels:**
  1. fulcrum nearer the load is easier
  2. find a lifting position
  3. balance equal weights
  4. balance 2:1
  5. distance × weight rule
  6. seesaw for friends of different sizes
  7. design: pick plank length and fulcrum within limits

### 3. Ramp & Pulley Workshop (ages 8–11)
- **Host:** Brix · **Cameo:** Puff · **Scene:** a treehouse that needs supplies lifted.
- **Hook:** Puff's treehouse needs a piano, and it's very heavy.
- **Interaction:** choose ramp lengths and pulley setups; watch force and rope meters. **Answer kind:** choice / number.
- **Levels:**
  1. ramp vs straight lift
  2. longer ramp, less push
  3. fixed pulley changes direction
  4. moving pulley halves force
  5. 2-pulley system
  6. compare designs by force and distance

### 4. Tower Challenge (ages 8–12)
- **Host:** Brix · **Cameo:** Gloop · **Scene:** a windy hill and a pile of straws and connectors.
- **Hook:** The island needs a lookout tower that stands up to the afternoon wind.
- **Interaction:** build with limited pieces; wind test (rule-based). **Answer kind:** set-matching (rule check: height ≥ target, every panel braced, pieces ≤ limit).
- **Levels:**
  1. square wobbles, triangle doesn't
  2. brace a square
  3. wide base
  4. reach a height
  5. fewest pieces
  6. wind from the side
  7. compare 2 designs

### 5. Circuit Doorbell (ages 9–13)
- **Host:** Brix · **Cameo:** Dabble · **Scene:** Brix's lodge door with a broken bell.
- **Hook:** Brix's friends keep knocking and he can't hear them over the waterfall.
- **Interaction:** drag battery, switch, buzzer, light, wires; test. **Answer kind:** set-matching (rule check: closed loop through the switch and buzzer).
- **Levels:**
  1. doorbell loop
  2. light + buzzer
  3. two doors (parallel switches)
  4. series vs parallel lights
  5. motor fan
  6. find the fault
  7. (14+) Ohm's law component choice

### 6. Robo-Rover (ages 10–14)
- **Host:** Brix · **Cameo:** Loopi · **Scene:** a rocky quarry for a rover delivering lunch.
- **Hook:** Brix's rover must deliver lunch across the quarry without bumping into rocks.
- **Interaction:** attach sensors; write sense→act rules (blocks). **Answer kind:** sequence (simulation over test courses).
- **Levels:**
  1. bump → stop
  2. bump → turn
  3. light sensor follow a line
  4. two sensors
  5. stop at the goal colour
  6. pass 3 different test courses
  7. tune a threshold

### 7. Gear Garage (ages 11–16)
- **Host:** Brix · **Scene:** a clock-and-bike workshop.
- **Hook:** Brix is building a bike for steep hills and a clock that keeps time.
- **Interaction:** mesh gears; read ratios and directions. **Answer kind:** number / choice.
- **Levels:**
  1. direction flips
  2. small drives big = slower and stronger
  3. ratio as teeth
  4. 3-gear train
  5. idler gear
  6. bike gears for a hill
  7. clock hands 12:1

### 8. Invention Lab (ages 8–14)
- **Host:** Brix · **Cameo:** any Crew member with a problem · **Scene:** a lab with a whiteboard.
- **Hook:** Friends bring everyday problems (Rumble's alarm doesn't wake him; Bobbo can't reach the apples) and Brix runs the design process.
- **Interaction:** sort criteria/constraints; choose ideas; read test data; improve. **Answer kind:** set-matching / choice.
- **Levels:**
  1. what's the problem?
  2. criteria vs constraints
  3. brainstorm (any ideas accepted)
  4. pick by criteria table
  5. fair test
  6. read test data
  7. improve and retest

## 4. First world to build: **Brix's Budget Bridge**

**Why first:** the owner's example; it practises the full design loop (criteria, constraints, build, test, improve) with a concrete physical model; triangles and budget link to maths and money; the grid-building board is reused by Tower Challenge and Circuit Doorbell.

### 4.1 Objective and skills
"Child can design a bridge that meets a load requirement within a budget, using supports, materials and triangles, and improve it after testing." L0–L2 `engr.struct.span-load` (Lm 2); L3–L4 `engr.struct.triangle` (Lm 4); L5–L6 `engr.design.criteria` / `engr.struct.span-load` (Lm 6); L7–L8 `engr.design.iterate` (Lm 7).

### 4.2 Story
| Beat | Line (`bb.`) |
|---|---|
| intro1 | "Last night a big storm washed the village bridge away!" |
| intro2 | "Now the school bus can't get across the river." |
| intro3 | "Brix is an engineer. Budge holds the budget." |
| intro4 | "Build a bridge that's strong enough, and doesn't cost too much!" |
| between2 | "The scooters are crossing. Next come the cars." |
| between4 | "Triangles! Brix says they're an engineer's best friend." |
| between6 | "The river is deeper here. No pillars in the middle!" |
| outro1 | "The school bus rolls safely across!" |
| outro2 | "You tested, fixed and kept to the budget, just like a real engineer." |
| outro3 | "Here's your Bridge Builder badge!" |

### 4.3 Board and model
- Side view of a gap `G` cells wide (1 cell = 1 "plank length"). Bank tiles at both ends. Cells below the gap are **ground** (pillar allowed) or **deep water** (no pillar).
- Pieces (costs in game dollars):

| Piece | Cost | Rule |
|---|---|---|
| Wood deck (per cell) | $10 | max span 3 cells |
| Steel deck (per cell) | $25 | max span 4 cells |
| Pillar | $30 | only on a ground cell; splits the deck into segments |
| Triangle brace (per cell) | $15 | placed above a deck cell; a segment is "braced" only if every cell in it has a brace |

- **Segment capacity** (load units) for span `s` (cells between supports):

| s | Wood | Steel |
|---|---|---|
| 1 | 4 | 10 |
| 2 | 2 | 6 |
| 3 | 1 | 3 |
| 4 | — | 2 |

  Braced segment capacity = table value × 3. Mixed materials within one segment are not allowed (the board fills a segment with one material).
- **Vehicles (load units):** scooter 1, car 2, van 4, truck 5, bus 8.
- **Validation (rule checker):** deck covers every gap cell; every segment span ≤ material max span; every segment capacity ≥ vehicle load; pillars only on ground; total cost ≤ budget. Any build meeting all rules passes.
- **Load test animation:** the vehicle drives across; each segment shows a sag proportional to load ÷ capacity; segments over capacity bend down and the vehicle stops before them and reverses (no fall, no crash). Reduced motion: colour + icon per segment (OK / too weak).
- Building: tap a cell, then a piece button (or drag a piece). Keyboard: arrow keys move a cursor over cells; number keys 1–4 pick a piece; Delete removes.

### 4.4 Generator (seeded; solver-verified)
For each item: choose `G`, ground/deep pattern, vehicle, then run an exhaustive solver (G ≤ 6: each cell has deck material ∈ {wood, steel}, pillar ∈ {yes, no} if ground, brace ∈ {yes, no}; ≤ 4,096 × pruning) to get the cheapest valid cost `C*`. Set budget `B = round_up_to_5(C* × slack)`.

| Level | G | Ground pattern | Vehicle | Slack | Teaching point |
|---|---|---|---|---|---|
| 0 tutorial | 1 | — | scooter | 2.0 | place one wood deck |
| 1 | 2 | all ground | scooter | 1.6 | a 2-span wood deck holds 2 |
| 2 | 4 | all ground | car | 1.5 | wood can't span 4: add a pillar |
| 3 | 3–4 | all ground | truck | 1.5 | heavier load: steel or more pillars |
| 4 | 4 | all ground | truck | 1.15 | steel everywhere is over budget → wood + triangles (braced 2-span wood = 6) |
| 5 | 5–6 | deep water in the middle 2–3 cells | van/truck | 1.3 | long spans with no middle pillar → braces/steel |
| 6 | 5–6 | mixed | bus | 1.25 | several valid designs; any under budget passes |
| 7 | 4–6 | mixed | truck/bus | — | **improve**: a pre-built failing bridge (one segment too weak) is given; budget = current cost + fix money exactly enough for ≥1 fix |
| 8 | 6 | mixed | bus | 1.1 | tight budget; requires combining pillars, wood and braces |

Constraints (levels × 50 seeds): every item solvable within `B`; at L4 the all-steel design costs > `B`; at L5 no valid design uses a pillar in deep cells; at L7 the given bridge fails exactly one rule and the fix fits the budget.

### 4.5 Misconceptions → feedback
| Observed | Misconception | First-miss response (Budge + Brix) |
|---|---|---|
| Over budget with all steel | "strongest material always best" | `bb.hint.budget` "Strong, but too expensive. Can a cheaper part do the job?" |
| Long unbraced span fails | "a longer plank is just as strong" | `bb.hint.span` "Long spans bend more. Add a support or a triangle." |
| Pillar placed in deep water | "you can build anywhere" | `bb.hint.ground` "Pillars need solid ground, not deep water." |
| Adds braces to only part of a segment | triangles anywhere help | `bb.hint.brace` "Triangles help when they cover the whole span." |
| Rebuilds everything at L7 | "failure means start over" | `bb.hint.improve` "Only one part sagged. Fix that part." |

### 4.6 Hint ladder
- **First miss:** load test plays; the failing segment glows; the matching helper line plays; the budget bar shows money left.
- **Second miss (model):** a ghost of one valid solution (the solver's cheapest) appears cell by cell; the child taps each ghost piece to place it (errorless); then tests.

### 4.7 Helper explanations (Brix and Budge)
- `bb.help.start` (Brix) "A bridge has to be strong enough and cheap enough. Engineers balance both."
- `bb.help.support` (Brix) "Pillars make spans shorter, and shorter spans are stronger."
- `bb.help.triangle` (Brix) "Triangles don't squish out of shape. That makes them super strong."
- `bb.help.material` (Brix) "Steel is stronger than wood, but it costs more."
- `bb.help.budget` (Budge) "This is all the money we have. Let's spend it wisely."
- `bb.help.test` (Brix) "Test it, watch where it sags, then improve that part."

### 4.8 Voice lines (prefix `bb.`; ≈45 ids)
Prompts: `bb.prompt.build` "Build a bridge for the {vehicle}. Budget: {amount}." · `bb.prompt.deep` "The middle is too deep for pillars." · `bb.prompt.improve` "This bridge sagged. Can you fix it?" · `bb.prompt.test` "Ready? Let's test it!"
Test: `bb.test.pass` "It holds! The {vehicle} is across." · `bb.test.sag` "That span is bending. Let's make it stronger."
Praise: `bb.praise.1` "You used triangles to make it strong!" · `bb.praise.2` "Under budget and strong enough!" · `bb.praise.3` "You fixed just the weak part." · `bb.praise.4` "You planned short spans, and they made it stronger."
Retry: `bb.retry.1` "Let's look at where it bent." · Idle: `bb.idle` "Tap a gap to add a piece."
Story 10, helper 6, hints 5. Variables: vehicle (5), amount ($30–$300 in $5 steps, ≈55). **Estimate ≈ 45 ids, ≈ 120 clips.**

### 4.9 Reward
Sticker **"Bridge Builder"**: a round badge with a tiny triangle-truss bridge and Brix's hard hat.

### 4.10 Accessibility
Every grid cell is a button with a label ("Gap cell 3, ground, wood deck, braced"); the budget is a live region; test results also as a text list per segment.

## Journey plan: ages 3–14

The owner wants every island to cover ages 3–14. The path is "Build like an engineer with Brix" (library `engr`, island **Build Yard**). Today it has one world, Budget Bridge (8–12), and stays `soon`. This plan adds three worlds, so ages 3–14 are covered, in the way the Nature (D-055) and Geography (D-056) journeys were completed. It is a plan, not a build: nothing here is implemented, and every learning claim is a design hypothesis (D-020). Builders follow `docs/agents/JOURNEY_BRIEF.md`.

### J0. The journey at a glance

| Trail order | World id | Title | Ages | Voice / analytics prefix | Helper (cameos) | Skills it teaches |
|---|---|---|---|---|---|---|
| 1 | `block-builders` | Brix's Block Builders | 3–5 | `bl` | Gloop (Bobbo, Puff, Hoot, Rumble, Zuzu as friends with problems) | `engr.struct.stable`, `engr.machine.roll-slide`, `sci.matter.properties` (reused), `engr.design.problem` |
| 2 | `playground-build` | Brix's Playground Build | 5–8 | `pg` | Rumble (Puff, Bobbo) | `engr.design.problem`, `engr.design.criteria`, `engr.design.compare`, `engr.design.iterate`, `engr.machine.lever`, `engr.machine.ramp-pulley`, `engr.machine.wheel` |
| 3 | `budget-bridge` (built) | Brix's Budget Bridge | 8–12 | `bb` | Budge | `engr.struct.span-load`, `engr.struct.triangle`, `engr.design.criteria`, `engr.design.iterate` |
| 4 | `gear-garage` | Brix's Gear Garage | 12–14 | `gg` | Dabble (Toggle's Pedal-Bot) | `engr.mech.gears`, `engr.struct.forces`, `engr.test.fair`, `engr.test.data`, `engr.design.matrix` |

- **Naming checks** (2026-12-18):
  - None of the three ids is a folder in `src/games`, or appears anywhere in `src`, `docs`, `tests` or `e2e`.
  - `bl`, `pg` and `gg` are not used as a key prefix in `src/audio/voiceLines.json` or in any of the 37 per-world `src/games/*/voice.json` files. Spoken lines actually live in each world's `voice.json`, which the pack's `voice` field points to.
  - They are also not among the prefixes planned in other docs (`ww`, `wt`, `pw`, `md`, `id`, `gl`) or the shared `bz.` namespace.
  - "Block Builders" is not the island's name ("Build Yard").
- **Placement (A1/A2, D-047):**
  - 3–5 (age 4) → Block Builders.
  - 6–8 (age 7) → Playground Build. 7 is inside 5–8; Budget Bridge is 1 year away.
  - 9–11 (age 10) → Budget Bridge.
  - 12–14 (age 13) → Gear Garage. Its center is 13, and Budget Bridge's top edge is 1 year away.
- **Trail** (by youngest age): Block Builders → Playground Build → Budget Bridge → Gear Garage. Every prerequisite a world needs from another world is taught earlier on the trail (J4).
- **Concepts used from §3:**
  - Playground Build takes in concept 2 Lever Lift (levels 1, 3–4 and 6 in child form), concept 3 Ramp & Pulley Workshop (levels 1–3; level 4 as a 7–8 stretch) and concept 8 Invention Lab (levels 1–2, 4 and 7).
  - Gear Garage takes in concept 7 Gear Garage (levels 1–6) and concept 8's fair test and test data (levels 5–6). It also adds tension and compression (`struct.forces`) and the decision matrix (MS-ETS1-2).
  - No §3 concept is for children under 7, so Block Builders is new.
  - Concepts 4–6 (Tower Challenge, Circuit Doorbell, Robo-Rover) stay in the backlog. So do concept 7's clock level (12:1 hands) and the Ohm's-law work.
- **Shared conventions** (as in Splash Lab, Wonder Fair, Picnic Map and Globe Workshop):
  - Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. Items 0–6 of each band rotate through the level's forms, newest first. Item 7 is the finale (`closer: true`).
  - At most 4 items of one form per round.
  - The helper explains each form the first time it appears in a round (`helper.explainKey`, D-044).
  - Boards speak through `BoardProps.say`.
  - Praise comes from `praiseFor(ex, state)` and diagnosed hints from `hintVoiceFor(ex, id)` (D-046).
  - Screens show the level + 1.
- **Pick-one items always have at least 3 options** (the Wonder Fair review S1 rule), so a first miss still leaves a real choice.

### J1. Brix's Block Builders (ages 3–5) · `block-builders` · prefix `bl`

#### J1.1 Objective and skills
"Child can build a tower that stays up (big, wide blocks at the bottom), tell which shapes roll and which have flat sides that stack and slide, pick a material that suits a job, and say what a friend's problem is and choose the build that fixes it."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `engr.struct.stable` | **new**, declared here (topic `engr.struct`, library-engr) | Tower Stack; Train Day | 0–7 | K-2-ETS1-2 (context: the shape of an object helps it work); early-years block play |
| `engr.machine.roll-slide` | **new**, declared here (new topic `engr.machine`, declared here: the lowest-age pack) | Roll or Stack; Train Day | 1–7 | K-2-ETS1-2 (context); the kindergarten "roll, stack or slide" solid-shapes activity (source S6) |
| `sci.matter.properties` | **existing**, declared in `packs/splash-lab` (3–7); **referenced, not redeclared** | Right Stuff; Train Day | 2–7 | 2-PS1-2 (context: test materials to find the ones best suited for a purpose; source S3) |
| `engr.design.problem` | **new**, declared here (shared with Playground Build; the lowest-age pack holds it) | Fix-It Friends | 3–7 | K-2-ETS1-1 (context: define a simple problem that a new or improved object can solve; source S1) |

No prerequisites: this is the journey's first stop.

**Overlap with Science.** Splash Lab already covers waterproof hats and boat pushes, and Wonder Fair covers ramp height. So Block Builders leaves out ramps and pushes and uses only *building* jobs for materials: roof, wall, cushion, pull-rope and bridge plank. It practises Splash Lab's skill and doesn't redeclare it.

#### J1.2 Story
The toy train is coming to Block Town, and nothing is built yet. Brix and Gloop build it from big, soft foam blocks on a play mat.

| Beat | Line (`bl.`) |
|---|---|
| intro1 | "Choo choo! The toy train is coming to Block Town today." |
| intro2 | "But Block Town isn't built yet!" |
| intro3 | "Brix loves building. Gloop loves shapes." |
| intro4 | "Let's build it, test it, and make it strong!" |
| between2 | "Block Town is growing!" |
| between4 | "Toot toot! The train is getting closer." |
| between6 | "One more build, then the train arrives." |
| outro1 | "Here comes the train, chugging through Block Town!" |
| outro2 | "You built it, tested it and fixed it, just like Brix." |
| outro3 | "Here's your Block Builder sticker!" |

#### J1.3 Board and model
- **Scene:** Brix's yard. Soft foam blocks lie on a cushioned mat, beside a low **Wobble Board** (a test table that tips a little) and a short, steep, shiny toy slide. Friends never stand near a test, so nothing can fall on anyone; a falling tower tumbles onto the soft mat.
- **Pieces** (2D side view, one foam material, so a bigger piece is a heavier piece; mass ∝ area):
  - cubes S, M and L (widths 1, 2 and 3; height = width);
  - a long plank (4 × 1);
  - a ball (diameter 1 or 2);
  - a can (a cylinder 1 wide and 2 tall, drawn standing or lying);
  - a flat box (2 wide, 1 tall).
- **Wobble Board rule (the stability solver).** A tower is a bottom-to-top list of pieces with horizontal offsets (0 in all items). It **stays up** only if all of these hold:
  1. no piece rests on a ball or a lying can (nothing stacks on a curve);
  2. the bottom piece is not a ball or a lying can (round things roll away);
  3. at every contact (the floor and each block-on-block face), the pieces above it pass the tilt test: (half the contact width) ÷ (height above the contact of their combined center of mass) > 0.5.

  The board tips by a game angle whose tangent is 0.5. That is what tipping on a tilted surface means: a block falls when its center of mass passes outside its base (source S9).
  - **Margin:** in every tower drawn as an option, every contact has a ratio ≥ 0.6, or the tower's deciding contact has one ≤ 0.4, so no shown tower sits at the edge. In *stack*, whatever order the child builds is judged by the same solver.
  - **Worked check:** cubes 1, 2 and 3 stacked biggest-first give ratios 0.60, 0.77 and 1.0, so the tower stays. Each of the other five orders fails at some contact (ratios 0.14–0.34).
  - **The test runs for every tower:** the board tips, then levels. A tower that falls tumbles onto the mat.
  - **Reduced motion:** the tower leans 8°, a ✗ and the word "falls" appear, and there is no tumble.
- **Shape table (roll or flat):**
  - *Rollers:* ball, beach ball, orange, a lying can, a lying log, a toy wheel, a round bead jar (lying).
  - *Flat-sided:* cube, flat box, book, brick, plank, a standing can, a wooden block.
  - Flat-sided things stack. On the steep, shiny slide, wide and low flat things **slide**; tall or narrow ones are never used in slide items, because they could tumble.
  - A can is a roller only when it is drawn lying down. It is never asked about without its pose being visible.
  - No cones, eggs or other shapes that roll one way only.
- **Material table** (each job needs one property; options come only from these rows):

| Job (prompt) | Works | Doesn't work (diagnosed) |
|---|---|---|
| roof for the train station (keeps rain out) | plastic sheet, metal tray | paper (soaks), towel (soaks), cardboard (goes soggy) |
| wall for the tunnel (hard and stiff) | wooden block, brick | pillow (squishy), jelly (wobbles), paper (flops) |
| cushion for the train seat (soft) | pillow, sponge | brick (hard), metal tray (hard), wooden block (hard) |
| pull-rope for the wagon (bends without breaking) | rope, ribbon | stick (can't bend), cooked noodle (snaps), paper strip (tears) |
| plank over the puddle (stiff and strong) | wooden plank, thick board | paper (flops), cloth (sags), noodle (snaps) |

- **Problem → fix table (Fix-It Friends).** The 11 problems are friend-neutral (any Crew friend can have one). Each problem has exactly one fix, plus an **excluded** list of fixes that would also partly work; those are never offered as distractors.

| Problem card (icon) | Scene | Fix | Never offered with it |
|---|---|---|---|
| too high | a friend reaching for a top shelf | steady steps (big block, then smaller) | plank (could be a ramp) |
| can't cross | a toy car at a puddle | a plank bridge | stepping blocks |
| gets wet | rain dripping into a toy box | a waterproof lid | roof (same job) |
| too heavy to drag | a friend tugging a crate | wheels | rollers |
| falls over | a tower tipping | a wide block at the bottom | glue (not offered anywhere) |
| rolls away | a ball rolling off the table | a little wall along the edge | box (could hold it) |
| can't get up the step | the toy train at a step | a ramp | steps |
| too sunny | a friend squinting on a bench | a shade roof | umbrella |
| bumpy ride | a wagon with square wheels | round wheels | rollers |
| too hard to sit on | a friend on a brick seat | a soft cushion | blanket |
| sags in the middle | a long plank bridge bending | a block underneath (a pillar) | a thicker plank |

#### J1.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer kind | Generator rule |
|---|---|---|---|
| **Tower Stack · pick** | "Which tower stays up when the board wobbles?" 3 towers (4 at level 6+); tap one; the board tips | `choice` | Exactly one tower stays (solver). Each wrong tower fails for exactly one reason: big on top, a ball or lying can at the bottom, or a narrow bottom under a tall stack. At level 6+ the tallest tower is the one that stays (on a plank), so height alone never decides |
| **Tower Stack · bottom** | "Which one goes at the bottom?" 3 pieces | `choice` | The plank or L cube (passes) vs a ball or lying can (rule 2) vs an S cube under the given stack (fails tilt) |
| **Tower Stack · stack** | Tap 3 (then 4) blocks into ghost spaces from the bottom up; **Undo**; **Ready** | `sequence` | Every block size is different. The solver tries every order (n ≤ 4, so at most 24) and keeps an item only if **exactly one** order passes: the biggest first. This rule keeps "big at the bottom" true for every item |
| **Tower Stack · steady** | A wobbly tower on a small block; "Which bottom keeps it up?" 3 bases | `choice` | Exactly one base passes (the wide plank); the others are a small cube and a ball |
| **Roll or Stack · rolls** | "Which one will roll?" 3 things | `choice` | 1 roller and 2 flat-sided things (from level 2, sometimes the reverse: "Which one can you stack?") |
| **Roll or Stack · slide** | At the top of the steep slide: "Which one slides down without rolling?" 3 things | `choice` | 1 wide, low flat thing and 2 rollers |
| **Roll or Stack · sort** | Bins **Rollers** (a wavy arrow) and **Stackers** (two blocks); tap a thing, then a bin (or drag); **Ready** | `match` thing → bin | 4 things at level 5; 5 at level 6+, including the same can lying (roller) and standing (stacker) |
| **Right Stuff · job** | A job scene; "Which one makes a good {job}?" 3 materials; the test plays (rain, a gentle push, a sit-down, a tug, a toy car crossing) | `choice` | 1 "works" and 2 "doesn't work" from the job's row |
| **Right Stuff · every** | "Tap every one that works", 4 materials; **Ready** | `set` | Exactly 2 work. A first miss with the right ones partly picked gets a state line (as in Splash Lab M1) |
| **Fix-It Friends · problem** | A friend's scene with a spoken story; "What's the problem?" 3 problem cards | `choice` | The scene's card plus 2 cards whose problem isn't drawn in the scene |
| **Fix-It Friends · fix** | "Which build fixes it?" 3 builds | `choice` | The fix plus 2 fixes from other problems, never from the excluded list |
| **Fix-It Friends · both** | The problem step, then the fix step (two screens, one item) | `sequence` of 2 choices | As above; a miss on step 1 is hinted before step 2 appears |
| **Train Day** (finale) | Build the train car, then the train does a lap of Block Town | `choice` per row | Levels 0–1: the lookout tower (as *pick*). From level 2: a wheels row (round disc / square block / triangle). From level 3: + a roof row (the job row "roof"). From level 6: + a cargo row ("which stack rides safely?", a *pick* with 3 towers) |

In the finale, each row has exactly one right part. A wrong row shows its own result during the lap: square wheels go bump-bump and stop, a paper roof goes soggy, or the cargo tips onto the car's padded floor. The hint is about that row.

| Lv | New ideas (≤ 3) | Tower Stack | Roll or Stack | Right Stuff | Fix-It Friends | Train Day |
|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand); towers | pick (3: big-first / big on top / ball at the bottom) | — | — | — | lookout tower |
| 1 | Roll or Stack | pick · bottom | rolls | — | — | lookout tower |
| 2 | Right Stuff · stacking 3 | pick · stack 3 | rolls · "can you stack?" | job: roof, wall | — | wheels |
| 3 | Fix-It (problem) · roof row | stack 3 | rolls both ways | + cushion, plank | problem | wheels + roof |
| 4 | fixes · slide · stack 4 | stack 4 | + slide | + pull-rope | fix | wheels + roof |
| 5 | sort · steady · two-step Fix-It | stack 4 · steady | sort 4 · slide | all five jobs | both | wheels + roof |
| 6 | 4 towers · tap every one · cargo row | pick 4 (tall on a plank stays) | sort 5 (lying / standing can) | every | both, 4 fixes | wheels + roof + cargo |
| 7 | review; every form at its hardest | all | all | job · every | both | three rows |

**Constraints** (unit-tested, levels 0–7 × 50 seeds):
- exactly one right answer, by the solver;
- every pick-one has at least 3 options;
- no thing, job or problem repeats in a round. Pools: 16 shape things, 5 jobs × 2 right × 3 wrong (30 triples), 11 problems × fix distractors (≥ 40 pairs) and ≥ 30 solver-valid towers;
- level 0 uses only the extreme contrasts;
- sequence items have exactly one passing order;
- slide items use only wide, low flat things.

#### J1.5 Misconceptions → first-miss lines (Gloop; diagnosed from the wrong answer)

| Wrong answer | Misconception | Line |
|---|---|---|
| tower with big blocks on top | "big on top is fine" | `bl.hint.bigtop` "Big blocks are heavy. When the board wobbles, big on top tips over. Put the big one at the bottom!" |
| ball or lying can at the bottom | round things are a steady base | `bl.hint.round` "Round things roll away. A flat block makes a steady bottom." |
| narrow bottom under a tall stack | any bottom will do | `bl.hint.narrow` "A thin bottom wobbles. A wide bottom stays up." |
| a wrong stacking order (first wrong block named) | not yet ordering by size | `bl.hint.order` "Start with the biggest block. Then the next biggest." |
| a flat thing for "rolls" | flat things roll | `bl.hint.flat` "Flat sides stop it rolling. Find the round one!" |
| a ball for "can you stack?" | anything stacks | `bl.hint.roundstack` "A ball rolls right off. Flat sides stack." |
| a roller for "slides without rolling" | everything rolls down a slide | `bl.hint.slide` "That one rolls! Find one with a flat bottom. It slides." |
| lying can sorted as a stacker (or standing as a roller) | a thing always does the same | `bl.hint.can` "Lying down, the can rolls. Standing up, it stacks!" |
| paper, towel or cardboard roof | material soaks | `bl.hint.soak.{material}` e.g. "Paper soaks up the rain. A roof needs something waterproof." |
| pillow, jelly or paper wall | soft or floppy things are fine for walls | `bl.hint.soft.{material}` e.g. "A pillow is soft and squishy. A wall needs something hard." |
| brick, metal or wood cushion | — | `bl.hint.hard` "Ouch, too hard to sit on! A cushion needs something soft." |
| stick, noodle or paper rope | stiff or weak is fine for a rope | `bl.hint.stiff` "A stick can't bend around the wagon." · `bl.hint.snap` "A noodle snaps! A rope must bend and stay strong." · `bl.hint.tear` "Paper tears when you pull." |
| paper, cloth or noodle plank | — | `bl.hint.floppy.{material}` e.g. "Paper flops down. A bridge plank needs something stiff and strong." |
| a big soft thing over a small hard one (level 7) | "bigger is stronger" | `bl.hint.big` "Big isn't always strong! A big pillow is still squishy." |
| problem card not in the scene | not yet reading the situation | `bl.hint.card.{card}` (one per card) e.g. "That card says 'too heavy'. Is {friend} lifting anything? Look again!" |
| a fix for another problem | any build helps | `bl.hint.fix.{fix}` (one per fix) e.g. "Wheels help with heavy things. Is that {friend}'s problem?" |

#### J1.6 Hint ladder
- **First miss:** the test plays on the chosen option (the tower tumbles onto the mat, the ball rolls, the rain soaks in), and its result stays on screen. The option gets a ✗ and goes grey, and it leaves the Tab order. Focus moves to the first option still active. The diagnosed line plays.
- **Second miss (modelled answer):** the right option glows (a dashed outline under reduced motion), a pointing hand taps it, and Gloop says the rule. The child taps it to finish (errorless).
  - In *stack*, ghost outlines show the blocks biggest-first, and the child taps each block into its glowing space.
  - In *sort*, the right bin glows for each thing in turn.

#### J1.7 Helper explanations (Gloop and Brix)
- `bl.help.stack` (Gloop) "Big and wide at the bottom, small on top. That's how towers stay up!"
- `bl.help.roll` (Gloop) "Round shapes roll. Flat sides stack, and they slide."
- `bl.help.stuff` (Brix) "Every job needs the right stuff: soft for sitting, hard for walls, waterproof for roofs."
- `bl.help.fix` (Brix) "First, find the problem. Then build something that fixes it!"
- `bl.help.test` (Brix) "Let's test it! If it falls, we fix it."
- `bl.help.train` (Gloop) "The train car needs round wheels, a dry roof and a steady load."

#### J1.8 Voice lines (prefix `bl.`; ≈ 80 ids)
- **Prompts:**
  - `bl.prompt.tower` "Which tower stays up when the board wobbles?"
  - `bl.prompt.bottom` "Which one goes at the bottom?"
  - `bl.prompt.stack` "Stack the blocks so the tower stays up."
  - `bl.prompt.steady` "This tower wobbles. Which bottom keeps it up?"
  - `bl.prompt.rolls` "Which one will roll?"
  - `bl.prompt.stacks` "Which one can you stack?"
  - `bl.prompt.slide` "Which one slides down without rolling?"
  - `bl.prompt.sort` "Rollers here, stackers there!"
  - `bl.prompt.job.{job}` (5) e.g. "Which one makes a good roof?"
  - `bl.prompt.every` "Tap every one that works."
  - `bl.prompt.problem` "What's {friend}'s problem?"
  - `bl.prompt.fix` "Which build fixes it?"
  - `bl.prompt.train.{row}` (4)
- **Test results:** `bl.test.stays` "It stays up!" · `bl.test.falls` "Tumble! It fell on the soft mat." · `bl.test.rolls` · `bl.test.slides`
- **Praise** (uses the round's state): `bl.praise.bottom` "You put the big block at the bottom!" · `bl.praise.round` "You found the round one. Roll away!" · `bl.praise.flat` "Flat sides, so it stacks!" · `bl.praise.job.{job}` (5) e.g. "Waterproof plastic keeps the rain out!" · `bl.praise.fix` "You found the problem and fixed it!" · `bl.praise.train` "Round wheels, a dry roof and a steady load!"
- **Other:** retry `bl.retry` "Let's look again." · idle `bl.idle` "Tap one to try it."
- **Counts:** story 10 · helper 6 · prompts ≈ 20 · tests 4 · praise ≈ 12 · hints ≈ 30 (card and fix lines are one per card or fix).
- **Variables:** `{friend}` (Bobbo, Puff, Hoot, Rumble, Zuzu; 5 renders where used).
- **Estimate: ≈ 80 ids, ≈ 140 clips.**

#### J1.9 Reward
Sticker **"Block Builder"**: a three-block tower, big at the bottom, wearing Brix's yellow hard hat.

#### J1.10 Accessibility
- No reading needed: every prompt is spoken and captioned, and options are pictures. Problem cards have an icon and a one-word label for grown-ups.
- Targets are ≥ 64 px everywhere.
- Every option is a `<button>` with an action label, for example "Tower 2: small block at the bottom, big block on top. Test this tower".
- Each scene has an `sr-only` description, which also gives the friend's problem.
- *stack* works by tapping, *sort* by tap-tap or drag, and everything by keyboard (Tab and Enter).
- Results show a ✓ or ✗ and a word, never colour alone.
- Reduced motion: no tumbling, rolling or train motion; results jump to their end state.

### J2. Brix's Playground Build (ages 5–8) · `playground-build` · prefix `pg`

#### J2.1 Objective and skills
"Child can say what problem a design must solve, check a plan against a must / must-not list, compare plans and tested builds to find strengths and weak points, and fix only the part that failed; and can use simple machines: sit farther from the pivot to lift, choose a gentler ramp for a smaller push (over a longer way), pull down on a pulley rope to lift, and put heavy things on wheels."

| Skill | Status | Inner game | Levels | Aligned with |
|---|---|---|---|---|
| `engr.design.problem` | new, declared in block-builders (J1) | Wish List · problem | 0–7 | K-2-ETS1-1 |
| `engr.design.criteria` | **existing** (library-engr). Widen 7–10 → **5–10**; prerequisites `[span-load]` → `[]` (J4) | Wish List · rules | 2–7 | K-2-ETS1-1, 3-5-ETS1-1 (criteria and constraints, in child words "must" and "must not"; S1, S10) |
| `engr.design.compare` | **new**, declared here | Plan Picker | 3–7 | K-2-ETS1-3 (compare the strengths and weaknesses of two tested objects); 3-5-ETS1-2 (context) |
| `engr.design.iterate` | **existing** (library-engr). Widen 8–12 → **5–12**; prerequisites `[criteria, triangle]` → `[criteria]` (J4) | Test Day (finale) | 0–7 | 3-5-ETS1-3 (context: find aspects of a prototype that can be improved) |
| `engr.machine.lever` | **new**, declared here (topic `engr.machine`, block-builders) | Seesaw | 1–7 | 3-5-ETS1-2 (context); concept 2 Lever Lift in child form |
| `engr.machine.ramp-pulley` | **new**, declared here | Machine Yard · ramp, slide, pulley | 3–7 | concept 3 in child form |
| `engr.machine.wheel` | **new**, declared here; prerequisite `engr.machine.roll-slide` | Machine Yard · wheels | 5–7 | K-2-ETS1-2 (context: the shape of an object helps it work) |

#### J2.2 Story

| Beat | Line (`pg.`) |
|---|---|
| intro1 | "The old playground is worn out, and Puff and Bobbo have made a wish list." |
| intro2 | "Brix says engineers start with the problem, not the hammer." |
| intro3 | "Rumble will help us measure and test." |
| intro4 | "Let's plan it, test it and make it better!" |
| between2 | "The plans are taking shape!" |
| between4 | "Rumble checks the measurements. Looking good!" |
| between6 | "Nearly time for Test Day!" |
| outro1 | "The new playground is open!" |
| outro2 | "You planned it, tested it and fixed the weak part, just like an engineer." |
| outro3 | "Here's your Playground Planner sticker!" |

#### J2.3 Board and model
- **Scene:** a playground lot with Brix's plan board (a clipboard sketch) and Rumble's measuring tape. Everything is drawn as a plan or as a test with sandbags and toy crates. When friends ride the seesaw or the slide, they are never in danger, and a failing test simply stops.
- **Projects and rule predicates (Wish List, Plan Picker, Test Day).** A plan is a set of countable, drawn attributes, and a rule is a predicate over them. Every rule has an icon, words and a spoken line, and it states only what the plan visibly shows.

| Project | Attributes (drawn) | Rule pool ("must" = criterion · "must not" / "only" = constraint) |
|---|---|---|
| bench | seats (cushions drawn, 2–5), legs (2–4), planks (4–10) | must seat {n} friends (seats ≥ n) · must not wobble (legs = 4) · only {k} planks (planks ≤ k) |
| shade roof | covers the bench (yes/no), height vs the slide top, planks | must shade the bench · must not block the slide (roof lower than the slide's top rail, or beside it) · only {k} planks |
| deck bridge | length vs the gap (cells), rails (0–2), planks | must reach both decks · must have rails on both sides · only {k} planks |
| ramp to the deck | reaches the deck, steepness (rise : run of 1:2, 1:3 or 1:4), rails | must reach the deck · must not be steeper than 1:3 (shown with Rumble's gentle-ramp sign) · must have a rail |
| sandbox cover | material (plastic / cloth / paper), clips (0–2), handle | must keep rain out (waterproof) · must not blow away (2 clips) · must have a handle |
| swing frame | seats (1–3), braces (0–2), planks | must hold {n} swings · must not wobble (braces = 2) · only {k} planks |

- **Seesaw model.** A plank sits on a pivot in the middle, with seat marks 1, 2 and 3 on each side (Rumble's tape). Torque is weight × distance (source S4). Game weights are hidden, and children see only friends and crates.
  - **Riders:** Puff and Bobbo ride as two riders of the same weight; the prompt says "Puff and Bobbo are the same weight". No line ever comments on a body.
  - **Crates:** sand crates of 1–3 bricks (the bricks are drawn) stand in for heavier loads.
  - **Plank weight:** ignored. For the off-center pivot form, the generator checks that the answer is the same for any plank weight from 0 to 1 game unit.
  - **down:** two riders of the same weight at different seats. Which side goes down: Puff's side, Bobbo's side, or neither (the seesaw stays level)? At level 7 their seats are sometimes equal, so "stays level" is sometimes right.
  - **lift:** Bobbo (2 units) lifts a crate of 5 at distance 1. Only seat 3 lifts it (2 × 3 = 6 > 5; 2 × 2 = 4 < 5).
  - **pivot:** a 6-long plank, the crate at the left end, Bobbo pushing at the right end, the log at x ∈ {1, 2, 3}. With weight 2 and crate 6, only x = 1 lifts (2·5 = 10 > 6·1). At x = 2, the plank's weight P acts 1 unit from the log on Bobbo's side: 2·4 + P = 8 + P < 12 for P ≤ 1. At x = 3, 6 + 0 < 18.
  - **balance** (level 7): crate of 2 bricks at seat 1. Where does a 1-brick crate balance it? Seat 2 (2 × 1 = 1 × 2).
  - **Margins:** every non-balance item has a torque margin of at least 1 unit, so nothing sits near balance.
- **Ramp model.** The deck height is h = 2 for every ramp. Ramp lengths are L ∈ {3, 4, 6}, all distinct. The ideal push for a wagon of sand is W·h/L, with W = 12 game units, giving 8, 6 and 4. The push meter shows them as 4, 3 and 2 hand icons. Wheeled wagons have small friction, so the UI says "about" (sources S4, S5).
- **Slide model.** Three slides start at the same deck height, with distinct steepness (at least 10° apart). The steepest one gets to the bottom first: its path is shorter and its pull down the slope is bigger. This is true with or without friction (J5, accuracy note 2).
- **Pulley model.** A fixed pulley hangs on the treehouse beam: pull the rope down and the bucket goes up. A rope can only pull, never push. The pulley's direction change is from S5; "ropes only pull" (they carry tension only) is standard mechanics and is flagged for the educator review.
  - **Two ropes** (level 7): the bucket hangs from a moving pulley held by two ropes, so each rope holds about half and the pull is about half, but you pull twice as much rope. The ideal mechanical advantage = the number of supporting ropes (source S4). "About" because the game ignores the pulley's weight and friction.
- **Wheels model.** Dragging rubs along the ground, while wheels roll, so the pull is smaller (source S11). Square wheels bump and stop.

#### J2.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer | Generator rule |
|---|---|---|---|
| **Wish List · problem** | A playground scene with a spoken story; "What's the problem?" 3 problem cards | `choice` | 12 scenes: bench too hot in the sun, sandbox fills with rain, wagons can't get up the step to the deck, bucket too heavy to carry up, not enough seats, ball rolls into the pond, gate won't stay shut, bridge wobbles, first climbing bar too high, slide too steep for little ones, seesaw stuck down, no shade at the sandbox. The cards are the scene's problem plus 2 problems not drawn |
| **Wish List · rules** | A plan, and the list of 3 rules (4 at level 6+) with icons; "Which rule does this plan break?" | `choice` (levels 2–5); level 6+ "Tap every rule it breaks" | Levels 2–5: the plan breaks exactly one rule. Level 6+ `set`: it breaks 1 or 2, never 0 or all. Counts are drawn (seats, planks, rails), so the child can check every rule by looking |
| **Plan Picker · pick** | 3 plans and one list; "Which plan follows every rule?" | `choice` | Exactly one plan passes. Each other plan breaks exactly one rule, a different one each where the pool allows. From level 5 the plan that breaks the plank limit is the biggest or fanciest one (trap) |
| **Plan Picker · test** | Two built versions, A and B, each with 2–3 picture tests (a rain can, a wind fan, 3 friends sitting) marked ✓/✗; "Which one did better?" A / B / "They did the same" | `choice` | One passes every test and the other fails exactly one. At level 7 about a quarter of items are identical, so "the same" is right |
| **Plan Picker · weak point** | One build and its test row; "What is this build's weak point?" its test icons | `choice` | Exactly one ✗ among 3 tests |
| **Seesaw · down / lift / pivot / balance** | Tap a seat mark, a log spot or a side; the seesaw moves | `choice` | Model above. Every item is checked by the torque solver: the answer is unique, with a margin of at least 1 |
| **Machine Yard · ramp** | 3 ramps up to the deck; "Which ramp needs the smallest push?" (level 6+ sometimes "Which is the shortest way up?") | `choice` | Lengths distinct; the answer is the longest ramp (or the shortest, for the reversed question) |
| **Machine Yard · slide** | 3 slides from the same deck; "Which slide gets you to the bottom first?" (level 7 also "Which is slowest?") | `choice` | Same height; angles at least 10° apart |
| **Machine Yard · pulley** | The bucket under the beam; "How do you lift the bucket?" pull the rope down / push the rope up / let go. Level 5+: "Bobbo pulls down. Which way does the bucket go?" up / down / it stays | `choice` | Always 3 options |
| **Machine Yard · two ropes** | Level 7: "Which needs a smaller pull?" one rope / two ropes / the same | `choice` | Answer: two ropes |
| **Machine Yard · wheels** | A heavy sandbox; "Which way is easiest to move it?" drag it / on round wheels / on square wheels (level 6+: drag / on round log rollers / on square posts) | `choice` | Answer: round |
| **Test Day** (finale) | A built project with its list. Rumble's test marks one rule ✗; "Which fix makes it pass?" | `choice` (3) | Options: fix that part (passes every rule); start over with a whole new plan (always breaks the plank limit, so it is wrong, not just slow); change a part that already passed (the ✗ stays). Levels 0–1 (before rules): a named problem and its fix, against two fixes for other problems |

| Lv | New ideas (≤ 3) | Wish List | Plan Picker | Seesaw | Machine Yard | Test Day |
|---|---|---|---|---|---|---|
| 0 | tutorial; problem; simple Test Day | problem | — | — | — | named problem → fix |
| 1 | Seesaw | problem | — | down | — | named problem → fix |
| 2 | rules (3 rules) | problem · rules | — | down | — | rule ✗ → fix |
| 3 | Plan Picker · pick; ramp | rules | pick | down | ramp | rule ✗ → fix |
| 4 | lift; pulley | rules | pick | down · lift | ramp · pulley | rule ✗ → fix |
| 5 | test; wheels; pivot | rules | pick (fancy trap) · test | lift · pivot | pulley both ways · wheels | rule ✗ → fix |
| 6 | weak point; slide; tap every broken rule | rules (set, 4 rules) | test · weak point | lift · pivot | ramp both ways · slide · rollers | 4-rule lists |
| 7 | balance; two ropes; "the same" can be right | rules (set) | all | balance · down with equal seats | all | 4-rule lists |

**Constraints** (levels 0–7 × 50 seeds):
- the solver (rule checker and torque checker) proves exactly one right answer for every item;
- every pick-one has 3 options;
- a round never repeats a scene, project + plan or seesaw setup. Pools: 12 scenes; 6 projects × 3–4 rules × plan variants (≥ 60 plans); ≥ 18 seesaw setups per form; 3 ramp sets × 2 questions;
- "start over" always breaks the plank limit;
- level 0 uses one idea and extreme contrasts.

#### J2.5 Misconceptions → first-miss lines (Rumble or Brix)

| Wrong answer | Misconception | Line |
|---|---|---|
| a problem card not in the scene | jumps to a solution or a guess | `pg.hint.card.{card}` (12) e.g. "Is the bench too hot? Look again: who can't get up to the deck?" (each line names only what is drawn) |
| a rule the plan meets | not checking each rule | `pg.hint.rule.{kind}` (seats, wobble, planks, reach, rails, steep, rain, wind, handle, shade, block) e.g. "Count the seats: there are enough. Which rule doesn't it follow?" |
| a plan that breaks a rule | "the biggest or fanciest plan is best" | `pg.hint.pick.{kind}` e.g. "This plan uses too many planks. Count them!" · trap: `pg.hint.fancy` "Bigger isn't better if it breaks a rule." |
| the build with a ✗ as "did better" | ignoring the test result | `pg.hint.test` "Look at the ✗. Which build passed every test?" |
| "the same" when one has a ✗ | — | `pg.hint.same` "Look closely. One build has a ✗." |
| a passed test as the weak point | — | `pg.hint.weak` "That test got a ✓. Find the ✗." |
| seesaw *down*: the nearer side, or "level" | "where you sit doesn't matter" | `pg.hint.far` "They weigh the same, but one sits farther from the middle. Farther out pushes down more." |
| *lift*: seat 1 (or 2) | "close to the middle is easier" | `pg.hint.lift.near` "Close to the middle is the hardest place to lift from. Slide out to the end!" · `pg.hint.lift.mid` "Closer, but not far enough. Try farther from the middle." |
| *pivot*: log far from the crate | "the log must be in the middle" | `pg.hint.pivot` "Move the log closer to the crate. Then the long side helps you lift." |
| *balance*: seat 1 or 3 | — | `pg.hint.balance.near` "This crate is lighter. It needs to sit farther out." · `pg.hint.balance.far` "Too far! Twice as heavy, half as far: try the middle seat." |
| *ramp*: a steeper ramp | "the shortest ramp is easiest" | `pg.hint.ramp` "A steep ramp needs a big push. A long, gentle ramp needs a smaller push." |
| *ramp* (reversed): a gentler ramp | — | `pg.hint.ramp.way` "The gentle ramp is easy, but it's a long way. Which one is shortest?" |
| *slide*: a gentler slide | — | `pg.hint.slide` "They start at the same height. The steepest slide is quickest." |
| *pulley*: push the rope up / let go | "ropes can push" | `pg.hint.push` "A rope can't push! Ropes only pull." · `pg.hint.letgo` "Let go, and the bucket stays down. Pull the rope down instead." |
| *pulley direction*: down / stays | — | `pg.hint.over` "The rope goes over the wheel. Pull down on this side, and the bucket goes up." |
| *two ropes*: one rope / the same | — | `pg.hint.ropes` "With two ropes, each rope holds part of the bucket. So you pull less." |
| *wheels*: drag / square | — | `pg.hint.drag` "Dragging rubs along the ground. Wheels roll, so it's easier." · `pg.hint.square` "Square wheels bump and stop. Round wheels roll smoothly." |
| Test Day: start over | "failure means start over" | `pg.hint.restart` "Only one part failed. A whole new plan uses too many planks. Fix that part!" |
| Test Day: change a part that passed | — | `pg.hint.other` "That part already passed. Fix the part with the ✗." |

#### J2.6 Hint ladder
- **First miss:** the test runs on the chosen option and stays visible (the seesaw tips, the push meter fills, the bucket stays down, the rule gets its ✗). The option greys out with a ✗ and leaves the Tab order. The diagnosed line plays.
- **Second miss (modelled answer):**
  - Rumble measures out loud, for example "Seat 3 is farthest from the middle." The tape highlights the distances, and for a rule the count is ticked off item by item.
  - The right option then glows, and the child taps it to finish. In *set* forms, each broken rule glows in turn.

#### J2.7 Helper explanations (Brix and Rumble)
- `pg.help.problem` (Brix) "Engineers start with the problem. Who needs help, and what's wrong?"
- `pg.help.rules` (Rumble) "Our list says what the build must do, and what it must not do."
- `pg.help.compare` (Rumble) "Check each plan against the list. The best plan follows every rule."
- `pg.help.lever` (Rumble) "On a seesaw, sitting farther from the middle gives a bigger push down."
- `pg.help.ramp` (Brix) "A long, gentle ramp needs a smaller push, but it's a longer way up."
- `pg.help.pulley` (Brix) "A pulley turns your pull around: pull down, and the bucket goes up."
- `pg.help.wheels` (Brix) "Wheels roll instead of rubbing along, so heavy things are easier to move."
- `pg.help.improve` (Brix) "Test it, find the part that failed, and fix just that part."

#### J2.8 Voice lines (prefix `pg.`; ≈ 95 ids)
- **Prompts:**
  - `pg.prompt.problem` "What's the problem?"
  - `pg.prompt.rules` "Which rule does this plan break?"
  - `pg.prompt.rules.every` "Tap every rule it breaks."
  - `pg.prompt.pick` "Which plan follows every rule?"
  - `pg.prompt.better` "Which one did better?"
  - `pg.prompt.weak` "What is this build's weak point?"
  - `pg.prompt.down` "Puff and Bobbo are the same weight. Which side goes down?"
  - `pg.prompt.lift` "Where should Bobbo sit to lift the crate?"
  - `pg.prompt.pivot` "Where should the log go, so Bobbo can lift the crate?"
  - `pg.prompt.balance` "Where does the small crate balance the big one?"
  - `pg.prompt.ramp` / `.ramp.way`
  - `pg.prompt.slide` / `.slow`
  - `pg.prompt.pulley` / `.pulley.dir`
  - `pg.prompt.ropes`
  - `pg.prompt.wheels`
  - `pg.prompt.fix` "Which fix makes it pass?"
- **Rules:** `pg.rule.{kind}` with `{n}` / `{k}` variants. There are 11 kinds: seats 2–4, planks 5–9.
- **Praise** (state-based):
  - `pg.praise.far` "You sat farthest from the middle, and up it went!"
  - `pg.praise.rule` "You checked every rule!"
  - `pg.praise.gentle` "The long ramp needed only a small push!"
  - `pg.praise.pulley` "You pulled down, and the bucket went up!"
  - `pg.praise.wheels` "Round wheels roll it easily!"
  - `pg.praise.fix` "You fixed just the weak part!"
  - `pg.praise.balance` "Twice as heavy, half as far. Balanced!"
- **Other:** retry `pg.retry` "Let's test it again." · idle `pg.idle` "Tap one to test it."
- **Counts:** story 10 · helper 8 · prompts ≈ 20 · rules ≈ 11 · hints ≈ 40 · praise ≈ 10.
- **Estimate: ≈ 95 ids, ≈ 170 clips** (rule number variants and the 12 problem cards).

#### J2.9 Reward
Sticker **"Playground Planner"**: Brix's clipboard with a seesaw sketch and a big ✓.

#### J2.10 Accessibility
- The world spans 5–8, so targets are ≥ 64 px throughout.
- Rules are spoken, written and shown as icons. Counts are drawn and also given in each plan's `sr-only` description ("Plan B: 3 seats, 4 legs, 7 planks").
- Seat marks, log spots and ramps are buttons, for example "Seat 3, at the end, farthest from the middle".
- Test results are ✓/✗ glyphs with words, and are also a text list.
- The push meter shows icons and a number.
- Keyboard: Tab and Enter work everywhere. No drag is required (tapping a mark moves the seat or log).
- Reduced motion: the seesaw, slide and bucket jump to their end positions, and nothing loops.

### J3. Brix's Gear Garage (ages 12–14) · `gear-garage` · prefix `gg`

**Concept.** It's nearly **Hill Climb Day**: pedal karts climb Lookout Hill, and every kart that reaches the top earns a flag. The day is about meeting a goal, not beating other karts. Brix's garage team must do four jobs:
- choose gears that can climb but aren't too slow on the flat;
- check the garage roof truss before the kart hoist is hung from it;
- run fair tests on the test hill. Toggle's **Pedal-Bot** pedals with exactly the same force every run, which is itself a controlled variable;
- choose the final design with a weighted decision matrix.

This keeps §3's "Gear Garage" (bike gears for a hill) and puts gears, structures, test data and design decisions into one original project. Test karts carry sandbags and the Pedal-Bot, never a passenger. A kart that can't climb stops, and a wheel chock holds it.

#### J3.1 Objective and skills
"Learner can predict the direction and speed of gear and chain trains from tooth counts (including idlers and two-stage trains) and explain the speed–turning-force trade-off; label truss members as in tension, compression or carrying no force and work out member forces in a 3-4-5 truss; plan a fair test, average repeated trials, re-run a trial with a logged fault and combine the best-performing features; and choose between designs with a weighted decision matrix in which any constraint failure rules a design out."

| Skill | Status | Inner game | Levels | Aligned with |
|---|---|---|---|---|
| `engr.mech.gears` | **new**, declared here (new topic `engr.mech`) | Gear Bench; Hill Climb Day | 0–7 | MS-ETS1-4 (context: a model to test and modify a design); concept 7 |
| `engr.struct.forces` | **new**, declared here (topic `engr.struct`, library-engr) | Roof Truss | 1–7 | MS-ETS1-1 (context: relevant science limits a solution); the spec's HS-ETS1-2 is beyond this age |
| `engr.test.fair` | **new**, declared here (new topic `engr.test`) | Test Track · fair, trials | 2–7 | 3-5-ETS1-3 (fair tests, variables controlled); MS-ETS1-3 (context) |
| `engr.test.data` | **new**, declared here | Test Track · mean, rerun, combine | 3–7 | MS-ETS1-3 (analyse test data and combine the best characteristics of several solutions; source S2) |
| `engr.design.matrix` | **new**, declared here | Design Review | 4–7 | MS-ETS1-2 (evaluate competing designs with a systematic process against criteria and constraints; source S2) |

#### J3.2 Story

| Beat | Line (`gg.`) |
|---|---|
| intro1 | "It's nearly Hill Climb Day. Every pedal kart that reaches the top of Lookout Hill earns a flag." |
| intro2 | "Brix's garage has three kart designs, a roof truss to check, and a pile of test data." |
| intro3 | "Dabble runs the tests. Toggle's Pedal-Bot pedals exactly the same way every time." |
| intro4 | "Gear it, test it, and choose with evidence." |
| between2 | "The gear bench is humming." |
| between4 | "Half the test sheet is filled in." |
| between6 | "Last checks before Hill Climb Day." |
| outro1 | "Hill Climb Day! The kart pedals all the way to the top." |
| outro2 | "You worked out the gears, checked the forces and chose with data, like a real engineering team." |
| outro3 | "Here's your Gear Garage sticker!" |

#### J3.3 Board and model (every number is exact and solver-checked)
**a. Gear Bench** (sources S7, S8). Spur gears carry tooth counts from 8 to 60 (all gears have the same tooth size, so meshing gears sit T₁ + T₂ apart). The driver has a crank and an arrow. All math uses exact rationals.
- **Meshed pair:**
  - the direction flips;
  - output turns = input turns × T_in / T_out;
  - ideal turning force (torque) out = torque in × T_out / T_in. "Ideal" means no friction losses, and the UI says so.
- **Gear train in a line (idlers):** output turns = input turns × T_first / T_last. The direction flips once per mesh, so an odd number of meshes flips it and an even number doesn't.
- **Compound:** two gears fixed on one shaft turn together, and the stage ratios multiply.
- **Chain:** sprockets linked by a chain turn the same way, and wheel turns per pedal turn = T_front / T_rear.
- **Hill gearing:** on a hill, a lower gear (a smaller front or a bigger rear sprocket) is easier to pedal (source S13). In the model, wheel torque = pedal torque × T_rear / T_front.
- **Hill Climb Day:**
  - Front sprocket F ∈ {24, 36, 48}. Pedal-Bot torque T_p and the steep section's need T_req are game units.
  - **Climb rule:** T_p × R / F ≥ T_req, where R is the rear sprocket's teeth.
  - **Flat-speed rule:** F / R ≥ r_min (game).
  - Example: F = 24, T_p = 30, T_req = 30 and r_min = 1 need R ≥ 24 and R ≤ 24. Of the options {18, 24, 36}, only R = 24 meets both.

**b. Roof Truss** (sources S14, S15, S16).
- **The model:**
  - A pin-jointed 2D truss with joints on a 3 × 4 grid, so members are 3, 4 or 5 long, or multiples of those.
  - A pin support on the left and a roller on the right.
  - Vertical point loads at joints, as example loads in kN. Members' own weight is ignored, and the UI says "In this model, members are joined by pins and loads sit on the joints."
- **The solver:**
  - It uses the method of joints, solved as a linear system in exact rationals.
  - It keeps only determinate, stable trusses: m + 3 = 2j and a non-singular system.
  - Force > 0 → tension (stretched), < 0 → compression (squeezed), = 0 exactly → no force.
- **Library:**
  - king post (span 6, height 4; 4 joints, 5 members);
  - Pratt and Howe flat trusses of 2–3 panels (panel 3, height 4; for 3 panels, 8 joints and 13 members);
  - a Warren truss (triangles 6 wide and 4 tall).
- **Worked check** (king post: A(0,0) pin, B(6,0) roller, C(3,4) apex, D(3,0)):
  - Load P at C: AC = BC = −5P/8 (compression), AD = DB = +3P/8 (tension), and CD = 0, because D joins two collinear members with no load (source S15).
  - P = 8 kN gives rafters 5 kN C, tie halves 3 kN T and a king post with no force.
  - Moving the hoist load H to D makes CD = +H (tension), with rafters at −5H/8 and ties at +3H/8.
- **Asked members:** at levels 1–4 only members with |F| ≥ 1 kN are asked. Zero-force members are asked from level 5.

**c. Test Track** (example test data, labelled).
- **Test variables:** tires (A/B/C), rear sprocket, sandbags (2/3), hill (Lookout/Mill), rider (Pedal-Bot/Brix).
- **Fair test:** a plan is fair for "does X change the climb distance?" only if X is the only variable that differs between its runs.
- **Trials:** results are whole meters, and every set of 3 trials is generated with a sum divisible by 3, so the mean is a whole number.
- **Rerun:** a trial with a logged fault ("Trial 2: the chain slipped off") is re-run, never just deleted. A surprising result with **no** logged fault is not dropped either: the right move is to re-run the test to check it.
- **Combine:** each single-feature test table varies one part and holds the others the same (a tire test, a frame-weight test, a brake-distance test). The best new kart takes the best part from each table.

**d. Design Review** (game scores).
- **The matrix:** 3 designs × 3–4 criteria (climbs the steep part, light, easy to repair, comfortable). Weights are 1–3 ("how much the team cares"), and scores are 1–5 from the tests.
- **Constraints:** cost ≤ the budget (game dollars), and width ≤ the track's width (cm). These are pass/fail rows.
- **Totals:** total = Σ weight × score. A design that fails any constraint is out, whatever its total.

#### J3.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer | Generator rule |
|---|---|---|---|
| **Gear Bench · direction** | A train of 2–5 meshed gears (or a chain); "Which way does the last gear turn?" clockwise / counterclockwise / it doesn't turn | `choice` | The parity of the meshes, or the same direction for a chain. "It doesn't turn" is never right: no item has a closed loop of meshing gears |
| **Gear Bench · turns** | "The {T_in}-tooth driver turns {n} times. How many times does the {T_out}-tooth gear turn?" | `number` | n × T_in / T_out is a whole number, and differs from the reciprocal mistake n × T_out / T_in |
| **Gear Bench · trade-off** | 3 gear pairs; "Which gives the output gear the most turning force?" (or "the most speed") | `choice` | Exactly one pair has the largest T_out / T_in (or the smallest). No two pairs have the same ratio |
| **Gear Bench · idler** | Driver → idler → output; turns (`number`) or "Does the idler change the speed?" | `number` / `choice` | The idler's tooth count never divides out to the same answer as the right one |
| **Gear Bench · compound** | Two stages on one shared shaft; output turns | `number` | Stage ratios whole or halves; total whole; the "added ratios" mistake gives a different number |
| **Gear Bench · chain** | Front and rear sprockets; wheel turns per pedal turn; then "Which rear sprocket is easiest up the hill?" | `number` · `choice` | T_front / T_rear is whole or a half (entered as 1.5; `also` accepts 3/2) |
| **Roof Truss · one member** | A member glows; "Is it in tension, compression or carrying no force?" | `choice` | Solver sign; levels 1–4 never ask a zero member |
| **Roof Truss · label all** | Every member is a button cycling T / C / 0; **Check** | `set` (all correct) | 5 members (king post) up to 13 (Pratt/Howe). A first miss marks how many are wrong, not which |
| **Roof Truss · zero** | "Which member carries no force?" 3 members | `choice` | Exactly one zero member among the options |
| **Roof Truss · force** | "The apex carries {P} kN. What is the force in each rafter?" | `number` (+ T/C chip) | P ∈ {8, 16, 24, 32}, so 5P/8 is whole |
| **Roof Truss · hoist** | King post truss only: the hoist moves from the apex to the bottom middle; "Which member changes from no force to tension?" | `choice` | The king post, checked by the solver (CD: 0 → +H). Not used on Pratt or Howe trusses, where the middle vertical's change differs (in a 2-panel Pratt it goes from compression to no force) |
| **Test Track · fair** | "Do wide tires help the kart climb?" 3 test plans as tables | `choice` | Exactly one plan changes only the tested variable. Distractors either change 2 variables (the tested one and another) or change only a different variable |
| **Test Track · trials** | "Why run each test three times?" | `choice` | To spot a fluke and get a more reliable result ✓ · to make the kart stronger · so we can keep the biggest number |
| **Test Track · mean** | 3 trial results; "What is the mean climb distance?" | `number` | Sum divisible by 3; the mean differs from the median in at least half the items |
| **Test Track · rerun** | A trial log with one fault note; "Which trial should we re-run?" then "Trial {k} re-ran at {x} m. What's the mean now?" | `choice` · `number` | The noted trial is the low result. At level 7, a separate item shows an unusually high trial with no note: "Should we drop it?" No, re-run to check ✓ · yes, it's too big · yes, it's the highest |
| **Test Track · combine** | 3 single-part test tables; "Which new kart combines the best parts?" | `choice` | The best part in each table comes from a different design. Distractors: every part from the design that won one table, or the worst part in one table |
| **Design Review · total** | The matrix; "What is design {X}'s weighted total?" | `number` | ≤ 60 |
| **Design Review · pick** | "Which design should the team build?" | `choice` | A unique winner, at least 2 points clear. From level 4, the unweighted-sum winner ≠ the weighted winner. From level 5, the top weighted design fails a constraint, so the answer is the best design that passes |
| **Design Review · weights** | "The team now cares 3× about climbing. Which design wins?" | `choice` | The winner changes after the reweighting |
| **Hill Climb Day** (finale) | The chosen kart stalls on the steep section (the log shows where); "Which rear sprocket fixes the climb?" 3 sprockets | `choice` | Levels 0–4: the climb rule only, with exactly one option climbing. Levels 5–6 add the flat-speed rule: one option stalls, one is too slow, one meets both. Level 7 adds a sprocket price against the budget left: exactly one meets all three |

| Lv | New ideas (≤ 3) | Gear Bench | Roof Truss | Test Track | Design Review | Hill Climb Day |
|---|---|---|---|---|---|---|
| 0 | tutorial; direction (2 gears) | direction | — | — | — | climb rule |
| 1 | turns; one member | direction · turns | one member (king post) | — | — | climb rule |
| 2 | trade-off; fair test | turns · trade-off | one member | fair · trials | — | climb rule |
| 3 | idler; label all; mean | idler · direction (5 gears) | label all (king post) | fair · mean | — | climb rule |
| 4 | chain; matrix total and pick; Pratt and Howe | chain · trade-off | one member · label all (Pratt/Howe) | mean | total · pick | climb rule |
| 5 | zero members; rerun; constraints rule out designs | chain · idler | zero · label all | rerun | pick (constraint) | + flat-speed rule |
| 6 | compound; force; combine | compound | force | combine | weights | + flat-speed rule |
| 7 | hoist; drop vs rerun; budget in the finale | all | hoist · force | rerun (no-note trap) · combine | all | + budget |

**Constraints** (levels 0–7 × 50 seeds):
- a solver confirms every answer: exact gear math, truss equilibrium at every joint (residual exactly 0), the plan-fairness check, mean arithmetic, and the matrix with constraints;
- every `choice` has 3 options and exactly one right answer;
- every `number` answer is whole (or a half, where `also` covers equivalent forms) and is not equal to a diagnosed wrong value;
- no gear set, truss + load or data table repeats in a round. Pools: ≥ 40 gear trains, 8 truss shapes × 4 loads × member choices, ≥ 30 data tables, ≥ 30 matrices.

#### J3.5 Misconceptions → first-miss lines (Brix for gears and trusses, Dabble for tests and data)

| Wrong answer | Misconception | Line |
|---|---|---|
| same direction for a meshed pair | "touching gears turn the same way" | `gg.hint.flip` "Meshing teeth push each other the opposite way. Each mesh flips the direction." |
| wrong parity in a longer train | — | `gg.hint.count` "Count the meshes: an odd number flips the direction; an even number brings it back." |
| opposite direction for a chain | "chains flip like gears" | `gg.hint.chain` "The chain wraps around both sprockets, so they turn the same way." |
| n × T_out / T_in (inverted) | "the bigger gear turns more" | `gg.hint.invert` "The bigger gear has more teeth to pass, so it turns fewer times." |
| the small output gear for "most turning force" | "bigger speed = stronger" | `gg.hint.tradeoff` "Speed and turning force trade off. A big driven gear turns slower, with more turning force." |
| idler teeth used in the ratio | "the idler changes the speed" | `gg.hint.idler` "The idler just passes the teeth along. Only the first and last gears set the speed." |
| added stage ratios (compound) | ratios add | `gg.hint.compound` "On a shared shaft, the stages multiply: the first ratio times the second." |
| the smallest rear sprocket for the hill | "the fastest gear climbs best" | `gg.hint.hill` "A small rear sprocket is fast on the flat but hard to push uphill. A bigger one gives the wheel more turning force." |
| C for a tie (or T for a rafter) | "every part is squeezed" | `gg.hint.cut` "Imagine cutting this member. Would the joints spring apart? Then it was holding them together: tension. Would they push together? Compression." |
| T or C for a zero-force member | every member carries load | `gg.hint.zero` "Look at the joint: two members in a straight line, and nothing else pushing there. The third member carries no force." |
| rafter force = P/2 | forgot the slope | `gg.hint.slope` "The rafter is tilted. Only 4/5 of its force holds the load up, so it must be bigger than P/2." |
| rafter force = P | one rafter takes all | `gg.hint.share` "Two rafters share the apex load." |
| a plan that changes 2 variables | "change many things to save time" | `gg.hint.two` "Two things changed, so we can't tell which one made the difference." |
| a plan that changes the wrong variable | — | `gg.hint.wrongvar` "That plan tests the {variable}, not the {tested}." |
| mean entered as the sum or the highest trial | — | `gg.hint.sum` "That's the total. Share it across the 3 trials." · `gg.hint.max` "That's the best trial, not the mean." |
| re-runs the extreme, unnoted trial | dropping data you don't like | `gg.hint.note` "Check the log. Which trial had a fault?" |
| "drop it" for a surprising, unnoted trial | — | `gg.hint.keep` "Don't drop a result just because it surprises you. Re-run the test to check it." |
| all parts from one design | "the winner of one test is best at everything" | `gg.hint.combine` "Each test checked one part. Take the best part from each test." |
| total without weights | — | `gg.hint.weights` "Multiply each score by its weight first, then add." |
| the unweighted winner | ignores priorities | `gg.hint.weighted` "Climbing counts three times as much. Use the weighted totals." |
| a design that fails a constraint | "the highest score always wins" | `gg.hint.constraint` "It scores highest, but it's too wide for the track. A design must pass every constraint." |
| a finale option that stalls / is too slow / is over budget | checked one rule only | `gg.hint.climb` · `gg.hint.flat` "It climbs, but it's too slow on the flat. Check every rule." · `gg.hint.budget` |

#### J3.6 Hint ladder
- **First miss:** the diagnosed line plays and the board shows the check.
  - Gears turn slowly with direction arrows, and a tooth counter counts the teeth passing the mesh.
  - The asked member shows a cut with arrows pulling the joints apart or pushing them together.
  - The table row in question highlights.
  - The wrong choice greys out with a ✗.
- **Second miss (modelled answer):** the worked solution appears one step at a time, for example "24 ÷ 12 = 2 turns per driver turn → 3 driver turns × 2 = ?" or "the joint at A: 4/5 of the rafter's force balances the 4 kN reaction → …".
  - The learner completes the final step: they type the number the working ends on, or tap the glowing choice.
  - For *label all*, the members are labelled one by one with their cut test, and the learner confirms each.

#### J3.7 Helper explanations (Brix and Dabble)
- `gg.help.gears` (Brix) "Meshed gears flip direction. Teeth set the speed: a gear with twice the teeth turns half as fast, with twice the turning force."
- `gg.help.chain` (Brix) "Chained sprockets turn the same way. Wheel turns per pedal turn: front teeth divided by rear teeth."
- `gg.help.truss` (Brix) "Tension stretches a member, and compression squeezes it. Every joint has to balance."
- `gg.help.fair` (Dabble) "A fair test changes one thing and keeps everything else the same."
- `gg.help.data` (Dabble) "Repeat each test, find the mean, and re-run any trial with a logged fault."
- `gg.help.matrix` (Dabble) "Weight what matters most, score each design, and rule out any design that breaks a constraint."

#### J3.8 Voice lines (prefix `gg.`; ≈ 75 ids)
- **Prompts** (generic and voiced; the numbers are on screen and in captions, so there are no per-number clips): `gg.prompt.direction`, `.turns`, `.force`, `.speed`, `.idler`, `.compound`, `.chain`, `.hill`, `.member`, `.label`, `.zero`, `.rafter`, `.hoist`, `.fair`, `.trials`, `.mean`, `.rerun`, `.drop`, `.combine`, `.total`, `.pick`, `.weights`, `.climb`.
- **Praise:**
  - `gg.praise.flip` "You counted the meshes!"
  - `gg.praise.ratio` "Teeth in, teeth out: exactly right."
  - `gg.praise.cut` "You used the cut test to find tension and compression."
  - `gg.praise.fair` "One change at a time. That's a fair test!"
  - `gg.praise.rerun` "You re-ran the faulty trial instead of guessing."
  - `gg.praise.constraint` "You checked the constraints before the scores."
  - `gg.praise.climb` "It climbs and it's quick on the flat!"
- **Other:** test lines `gg.test.climbs`, `gg.test.stalls`, `gg.test.balanced` · retry `gg.retry` · idle `gg.idle`.
- **Counts:** story 10 · helper 6 · prompts ≈ 23 · hints ≈ 26 · praise ≈ 8.
- **Variables:** `{variable}` / `{tested}` (5 test variables).
- **Estimate: ≈ 75 ids, ≈ 100 clips.**

#### J3.9 Reward
Sticker **"Gear Garage"**: two meshed gears, one with Brix's ruler-tail stripes, and a little summit flag.

#### J3.10 Accessibility
- Targets are ≥ 44 px, and diagram labels are ≥ 12 px.
- Every gear diagram has an `sr-only` description, for example "Gear A, 12 teeth, the driver, turning clockwise; meshes with gear B, 36 teeth".
- Each truss member is a button with a label like "Member AC, from the left support up to the apex, sloping. Currently: not labelled". The cut-test arrows are also given as text.
- Tables are real HTML tables with headers.
- Number answers use an on-screen keypad as well as the keyboard.
- Reduced motion: gears don't spin, and direction arrows plus the result text replace the animation. The kart and the hoist jump to their end positions.
- Nothing is timed.

### J4. Registry plan (main agent; shared files)

**Library.** In `packs/library-engr`, set the library `engr` to `ages: [7, 14]` → **`[3, 14]`**. Until then `checkRegistry()` rejects Block Builders and Playground Build. The path stays `live: false, soon: true` until all three worlds are built and reviewed. Then it goes live, as in D-055 and D-056.

**Topics** (each declared once; its ages are the span of its registered skills):

| Topic | Ages after the plan | Declared in |
|---|---|---|
| `engr.struct` | 3–14 | `packs/library-engr` (unchanged) |
| `engr.design` | 3–14 | `packs/library-engr` (unchanged) |
| `engr.machine` "Simple machines" | 3–8 | `packs/block-builders` (lowest-age pack; Playground Build reuses it) |
| `engr.mech` "Mechanisms" | 11–14 | `packs/gear-garage` |
| `engr.test` "Testing and data" | 11–14 | `packs/gear-garage` |

**Skills.** "Declared in" is the only pack that declares the id. Other worlds list the id in `skills` without redeclaring it.

| skill_id | Title | Ages | Prerequisites | Declared in | Taught by | Status |
|---|---|---|---|---|---|---|
| `engr.struct.stable` | Towers that stay up | 3–5 | — | block-builders | Block Builders | new |
| `engr.machine.roll-slide` | Roll, stack or slide | 3–6 | — | block-builders | Block Builders | new; ends at 6, so the 6–8 band assumes it by age |
| `engr.design.problem` | What's the problem? | 3–8 | — | block-builders | Block Builders, Playground Build | new, shared |
| `engr.design.criteria` | Criteria and constraints | **5–10** (was 7–10) | **—** (was `struct.span-load`) | library-engr | Playground Build, Budget Bridge | existing, changed |
| `engr.design.compare` | Compare designs | 5–8 | `design.criteria` | playground-build | Playground Build | new |
| `engr.design.iterate` | Test and improve | **5–12** (was 8–12) | **`design.criteria`** (was `criteria`, `struct.triangle`) | library-engr | Playground Build, Budget Bridge | existing, changed |
| `engr.machine.lever` | Levers and seesaws | 5–8 | — | playground-build | Playground Build | new |
| `engr.machine.ramp-pulley` | Ramps and pulleys | 5–8 | — | playground-build | Playground Build | new |
| `engr.machine.wheel` | Wheels make it easier | 5–8 | `machine.roll-slide` | playground-build | Playground Build | new |
| `engr.struct.span-load` | Span, supports and load | 8–12 | — | library-engr | Budget Bridge | existing, unchanged |
| `engr.struct.triangle` | Triangles make it strong | 8–12 | `struct.span-load` | library-engr | Budget Bridge | existing, unchanged |
| `engr.mech.gears` | Gears and ratios | 11–14 | `math.mult.arrays` (packs/bakery, 7–10) | gear-garage | Gear Garage | new |
| `engr.struct.forces` | Tension and compression | 12–14 | `struct.triangle` | gear-garage | Gear Garage | new |
| `engr.test.fair` | Fair tests | 11–14 | `design.iterate` | gear-garage | Gear Garage | new |
| `engr.test.data` | Reading test data | 12–14 | `test.fair` | gear-garage | Gear Garage | new |
| `engr.design.matrix` | Decision matrix | 12–14 | `design.compare` | gear-garage | Gear Garage | new |
| `sci.matter.properties` | Materials for a job | 3–7 | — | splash-lab (Science) | Splash Lab, **Block Builders** | existing; listed in Block Builders' `skills`, not redeclared |

**Budget Bridge already declares** (in library-engr) `struct.span-load`, `struct.triangle`, `design.criteria` and `design.iterate`. No new pack may redeclare them.

**Why the two Budget Bridge skills change:**
- Playground Build (5–8) teaches `design.criteria` and `design.iterate`. Their current prerequisites, `struct.span-load` and `struct.triangle` (8–12), are taught only by Budget Bridge, which comes later on the trail.
- Left as they are, the prerequisites would fail the paths test "a world never comes before a world that teaches its prerequisite".
- They would also lock Playground Build in the daily planner (P2) for a new 6–8 child: 12 > 6, so those skills aren't assumed by age.
- Inside Budget Bridge, the level order (span-load L0–2, triangle L3–4, criteria L5–6, iterate L7–8) still sequences the skills.
- The ages are widened so the skill ranges match the worlds that teach them (lesson M11 from Geography).

**Changes from §2:**
- lever 7–10 → 5–8 and ramp-pulley 8–11 → 5–8 (widen them again when concepts 2 and 3 are built at their own ages);
- compare 8–11 → 5–8;
- gears 11–16 → 11–14;
- struct.forces 13–16 → 12–14 (its prerequisite is `struct.triangle`, which suits a truss better than `span-load`);
- test.fair 10–14 → 11–14;
- `engr.struct.stable`, `engr.machine.roll-slide`, `engr.machine.wheel`, `engr.design.problem`, `engr.test.data` and `engr.design.matrix` are new.

**Deliberately not linked:**
- the spec's `sci.force.push-pull` → `machine.lever`: its 3–8 range would lock a new 6-year-old, the same reason as in D-046;
- `math.shape.name` → `struct.triangle` and `money.budget.plan` (unchanged, as now);
- `design.problem` → `design.criteria`: that would make `design.problem` (3–8) an outside prerequisite of Budget Bridge for an 8-year-old.

**Cross-world prerequisites (D-046 rule: link one only if it can never gate a child who starts the path at that world's ages).** The daily planner assumes a skill by age when its range ends at or before the band's start (DAILY_LEARNING P2).

| World | Outside prerequisites | Check |
|---|---|---|
| Block Builders (3–5) | none | — |
| Playground Build (5–8) | `machine.roll-slide` (3–6) | The 6–8 band (start 6) assumes it by age. A 3–5 child reaches this world only after Block Builders on the trail, and placement puts every 3–5 child at Block Builders. Unit tests: day one for bands 3–5 (after Block Builders) and 6–8 |
| Budget Bridge (8–12) | none after the change | Unchanged for children who already play it |
| Gear Garage (12–14) | `math.mult.arrays` (7–10), `struct.triangle` (8–12), `design.iterate` (5–12), `design.compare` (5–8) | All end at ≤ 12, so the 12–14 band assumes them. Unit test (as for Globe Workshop): every outside prerequisite of Gear Garage ends at age 12 or below, and a new 12-, 13- or 14-year-old can play on day one |

**Other shared edits:**
- one analytics prefix per world (`bl`, `pg`, `gg`) in `src/analytics/schema.ts`;
- the pack registry index;
- the e2e LIVE/FOG lists;
- the Build Yard island art;
- a `DECISIONS.md` entry, like D-055 and D-056, when the journey goes live.

### J5. Accuracy notes for the journey (and review flags)
1. **True and taught:**
   - **Stability:** a wide base and a low center of mass make a stack harder to tip, and a block falls when its center of mass passes outside its base (S9).
   - **Shapes:** curved surfaces roll, and flat faces stack and slide on a steep, smooth slope.
   - **Materials:** they suit jobs by property (S3).
   - **Lever:** sitting farther from the pivot gives more turning effect (S4).
   - **Ramp:** a gentler ramp needs a smaller push over a longer distance (S4, S5).
   - **Pulley:** a fixed pulley changes the direction of the pull, and two supporting ropes halve the ideal pull (S4, S5). Ropes only pull (tension only): standard, flagged for review.
   - **Wheels:** they reduce the force needed compared with dragging (S11).
   - **Gears:** meshed gears reverse direction, idlers don't change the ratio, compound stages multiply, chained sprockets turn the same way, and a lower gear is easier uphill (S7, S8, S13).
   - **Trusses:** tension lengthens and compression shortens members (S14), and a third member at an unloaded joint where the other two are collinear carries no force (S15, S16).
2. **Derived, not quoted:**
   - **Slides:** a steeper slide of the same height reaches the bottom first.
     - Frictionless: t = √(2h/g) / sin θ, which falls as θ grows.
     - With friction: the net acceleration g(sin θ − μ cos θ) rises with θ, and the path h / sin θ shortens.
   - **Seesaw and truss numbers:** these are hand-worked above.
   - **Flag:** an engineering educator should check these derivations.
3. **Game numbers:**
   - All weights, pushes, pedal torques, climb distances, scores, prices and sprocket rules are game numbers. The UI says "Game numbers. Real karts, playgrounds and roofs are designed by engineers using real measurements."
   - Truss loads are "example loads".
   - The ideal (frictionless) gear and pulley values are labelled "ideal" or "about".
4. **Simplifications to state in parent cards:**
   - Blocks are one foam material, so bigger means heavier.
   - The Wobble Board tilt is a game test angle.
   - Members' own weight is ignored in trusses, and planks' weight on the seesaw.
   - Real cable and pulley systems lose some force to friction.
5. **Human review before publication:**
   - an engineering educator for every model, derivation and rule above;
   - an early-years reviewer for Block Builders' problem cards and pictures;
   - the "must / must not" wording checked with K–2 teachers;
   - a check that no kart scene reads as a race to beat others.

**Sources** (all accessed 2026-12-18):
- S1 NGSS K-2-ETS1 Engineering Design (K-2-ETS1-1/2/3), https://www.nextgenscience.org/node/1116
- S2 NGSS MS-ETS1 Engineering Design (MS-ETS1-1…4), https://www.nextgenscience.org/topic-arrangement/msengineering-design
- S3 NGSS 2-PS1-2, https://www.nextgenscience.org/pe/2-ps1-2-matter-and-its-interactions
- S4 OpenStax *Physics*, 9.3 Simple Machines (lever IMA = effort distance ÷ load distance; inclined planes; pulley IMA = number of supporting ropes), https://openstax.org/books/physics/pages/9-3-simple-machines
- S5 TeachEngineering, "Powerful Pulleys" (a pulley changes the direction of a force; mechanical advantage trades force for distance), https://www.teachengineering.org/lessons/cub_simple_lesson05
- S6 Starfall Kindergarten Math, week 15 ("Predict whether 3-D shapes will roll, stack, or slide"), https://teach.starfall.com/materials/curriculum/teachers-lounge/k-math-week15.pdf
- S7 REV Robotics DUO docs, "Gears – Advanced" (teeth ratios, torque vs speed, idlers set no reduction, compound stages multiply), https://docs.revrobotics.com/duo-build/motion/gears/gears-advanced
- S8 Open Exam Prep, "Gears, Belts, Chains & Rotational Relationships" (chained sprockets turn the same way; speed inverse to teeth). This is a secondary source, so a reviewer should confirm it, https://open-exam-prep.com/study-guides/safrs-firefighter-aptitude/mechanical-reasoning/gears-belts-chains-rotation
- S9 OpenStax *College Physics for AP Courses*, 9.3 Stability (center of gravity over the base; a wider base and a lower center of gravity are more stable), https://openstax.org/books/college-physics-ap-courses/pages/9-3-stability
- S10 Smithsonian Learning Lab, 3-5-ETS1 (3-5-ETS1-1/2/3 wording), https://learninglab.si.edu/standards/3-5-ETS1/1904
- S11 Explain that Stuff, "How wheels work" (wheels reduce friction compared with sliding), https://explainthatstuff.com/howwheelswork.html
- S13 REI Expert Advice, "How to Use Bike Gears" (smallest front chainring and larger rear cogs for climbing), https://www.rei.com/learn/expert-advice/bike-gears-and-shifting.html
- S14 TeachEngineering, "Bridge Types: Tensile & Compressive Forces" (definitions of tension and compression), https://www.teachengineering.org/lessons/view/cub_brid_lesson01_activity1
- S15 Wikipedia, "Zero force member", https://en.wikipedia.org/wiki/Zero_force_member
- S16 Mississippi State University, Virtual Lab for Structural Mechanics, "Zero-force members", https://www.ae.msstate.edu/vlsm/truss/analysis_of_statdet_trusses/zfm.htm

S10 backs only the 3-5-ETS1 wording in J2.1, not a physics claim. There is no S12: the source planned for it (Wikipedia, "Idler gear") redirected and wasn't read, so S7 alone backs the idler claim.

## 5. Accuracy notes
- Capacities, costs and spans are invented teaching values; UI label: "Game numbers. Real bridges are designed by engineers using real measurements."
- Concepts that are true and taught: shorter spans carry more load; supports split spans; triangulated trusses resist deformation; stronger materials usually cost more; designs must meet criteria within constraints.
- Ohm's law and gear ratios use standard formulas; unit-test calculations.
- An engineering educator reviews worlds before release.

## 6. Age-appropriateness and safety
- No collapses with people or animals harmed; failing vehicles stop and reverse.
- Circuits use toy batteries only; a "never play with mains electricity" note appears in parent cards.
- Real-world build suggestions on parent cards use safe household materials (paper, tape, straws) with adult supervision for cutting.
