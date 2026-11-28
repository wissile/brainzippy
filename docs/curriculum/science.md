# Science experiments and physics library (`sci`)

Ages 3–14 (library `sci` widened from 5–14 for Splash Lab). **Host:** Dabble (new; a round coral-red newt-monster in oversized safety goggles whose head-frill puffs up when an idea arrives, see `CHARACTERS.md`). Helpers and cameos: Rumble (measures forces with a spring scale; Wonder Fair), Gloop (wet and squishy things; Splash Lab), Bobbo and Zuzu (cameos), Brix (ride engineer) and Zephy (test rider) in Coaster Park.
**Aligned with:** Next Generation Science Standards (NGSS) performance expectations (nextgenscience.org). Codes in the skills table are published NGSS PEs; `5-PS2-1` was checked on nextgenscience.org (2026-11-17), the rest are re-checked during content validation. "Context" means the skill uses part of the PE, not all of it.

## 0. Science journey ladder (built)
Path "Experiment like a scientist with Dabble" (live: every age 3–14 has a world).

| Stop | World | Ages | Levels (0-based) | Skills | Doc |
|---|---|---|---|---|---|
| 1 | Dabble's Splash Lab | 3–5 | 0–7 | `sci.matter.float`, `sci.force.push-pull`, `sci.matter.properties`, `sci.matter.heat` | `docs/worlds/splash-lab.md` |
| 2 | Dabble's Wonder Fair | 5–8 | 0–8 | `sci.force.push-pull`, `sci.wave.sound`, `sci.wave.light`, `sci.matter.reversible`, `sci.elec.magnet-materials` | `docs/worlds/wonder-fair.md` |
| 3 | Dabble's Rocket Lab | 8–12 | 0–8 | `sci.force.balanced`, `sci.force.weight-mass`, `sci.force.net` | §4, `docs/worlds/rocket-lab.md` |
| 4 | Dabble's Coaster Park | 12–14 | 0–8 | `sci.energy.potential`, `sci.energy.kinetic`, `sci.force.interactions`, `sci.energy.conserve`, `sci.chem.change`, `sci.chem.particles` | `docs/worlds/coaster-park.md` |

**Prerequisite decisions (registry differs from the §2 "Prereqs" column on purpose):**
- `sci.force.push-pull` → `sci.force.balanced` is **deliberately not added**: it would gate Rocket Lab for children who start the path at 8+.
- Coaster Park's `sci.force.net` → `sci.energy.kinetic` is **dropped**: it must not block a child who starts the path at 12–14 (the planner treats a skill as known by age only when its range ends by 12; Bumper Cars re-teaches a = F ÷ m; unit-tested, see packs/coaster-park). Inside the world: kinetic → potential → conserve; particles → change.
- `sci.matter.properties` → `sci.matter.reversible` and `sci.matter.reversible` → `sci.chem.particles` are not linked in the registry yet.
- `sci.elec.magnet-materials` should become a prerequisite of `sci.elec.magnet` once a world teaches poles.

**House rule:** all experiments are **virtual**. The game never instructs children to handle heat, flames, electricity from outlets, or chemicals. Optional "try with a grown-up" cards (parent page only) use kitchen-safe materials and say "with adult supervision".

## 1. Topics by age band

Each topic id is declared once, in the pack shown ("—" = not registered yet).

| Ages | Topic id | Topic | Declared in | Status |
|---|---|---|---|---|
| 3–8 | `sci.force` | Pushes and pulls; stronger push, bigger change; heavier needs a bigger push | library-sci | built (Splash Lab, Wonder Fair) |
| 3–8 | `sci.matter` | Floating and sinking; materials for a job; sunshine melts ice; reversible changes | splash-lab | built (Splash Lab, Wonder Fair) |
| 5–8 | `sci.life` | Plant and animal needs; life cycles | — | planned |
| 5–8 | `sci.wave` | Sound is vibration, pitch (extension); shadows and materials that let light through | wonder-fair | built (Wonder Fair) |
| 7–9 | `sci.elec` | Which materials magnets pull | wonder-fair | built (Wonder Fair) |
| 8–11 | `sci.force` | Balanced and unbalanced forces; gravity pulls down | library-sci | built (Rocket Lab; gravity planned) |
| 8–11 | `sci.energy` | Energy moves as motion, sound, light, heat, electric current | coaster-park | planned |
| 8–11 | `sci.elec` | Simple circuits; conductors and insulators; magnet poles | wonder-fair | planned |
| 8–11 | `sci.life` | Body structures and functions; food chains (see `nature.md`) | — | planned |
| 10–14 | `sci.force` | Net force, mass and acceleration; forces in collisions (12–14) | library-sci | built (Rocket Lab, Coaster Park) |
| 11–14 | `sci.energy` | Kinetic and potential energy; conservation of energy | coaster-park | built (Coaster Park) |
| 10–14 | `sci.chem` | Particles, states of matter, chemical vs physical change | coaster-park | built (Coaster Park, 12–14) |
| 11–14 | `sci.life` | Cells and their parts | — | planned |

## 2. Skills

| skill_id | Objective (child can…) | Ages | Prereqs | Misconceptions targeted | Lowest-level example | Highest-level example | Aligned with |
|---|---|---|---|---|---|---|---|
| `sci.matter.float` (**new**, Splash Lab) | predict, then test, whether a solid thing floats or sinks from what it is made of, not its size | 3–6 | — | big things sink; small things float; light things float | will the wooden block float? | 4 things into float / sink tubs incl. a big log and a small key | none (early-years predict–test practice; no NGSS K PE) |
| `sci.force.push-pull` (Splash Lab, Wonder Fair) | predict that a stronger push or pull makes a bigger change in motion, and a heavier thing needs a bigger push | 3–8 | — | heavier things roll farther on their own; a soft push goes just as far; harder is always better | soft vs hard push on a boat | which wagon needs the bigger push to reach the flag | K-PS2-1 |
| `sci.matter.properties` (Splash Lab) | sort materials by properties (hard, bendy, waterproof) and pick one for a job | 3–7 | — | shiny means waterproof; paper or wool keeps rain out | which hat keeps Bobbo dry (2 hats) | raft that floats **and** a roof that keeps rain out (4 rafts) | 2-PS1-1 (context) |
| `sci.matter.heat` (**new**, Splash Lab) | observe that sunlight warms things: ice melts faster in sun than shade; frozen → dripping → puddle | 3–6 | — | ice melts the same anywhere | which ice pop melts first? | which stays frozen longer; order the melting | K-PS3-1 |
| `sci.matter.reversible` (Wonder Fair) | tell reversible changes (melting, freezing) from ones that can't be undone (cooking) | 6–8 | matter.properties (not linked yet, §0) | melted ice is gone; cooking is reversible | ice ↔ water | refreeze a melted lolly; "which can't change back?" | 2-PS1-4 |
| `sci.wave.sound` (Wonder Fair) | link sound to vibration; predict higher or lower sounds from size, thickness, length, tightness | 5–8 | — | sound comes from the ear; louder = higher | which instrument is shaking? | hard pluck on the lower band; 4 chimes low → high | 1-PS4-1 (pitch is a labelled extension) |
| `sci.wave.light` (**new**, Wonder Fair) | predict a shadow's shape and side from the light; sort materials by all, some or no light through | 6–8 | — | a shadow is a reflection; shadow falls on the torch side | which is the puppet's shadow? | 4 materials into see-through / some light / no light | 1-PS4-3 |
| `sci.elec.magnet-materials` (**new**, Wonder Fair) | predict which objects a magnet pulls: iron or steel, not every metal | 7–9 | — | magnets attract all metals | steel clip vs aluminium can vs wood | pick every iron/steel thing out of 6 | 3-PS2-3 (context) |
| `sci.life.needs` | name what plants and animals need to live and grow | 5–7 | — | plants eat soil; plants need food from people | water + light for a seedling | where plants get material to grow (air and water) | K-LS1-1, 5-LS1-1 |
| `sci.life.cycles` | order life cycle stages | 6–9 | life.needs | baby animals look like small adults (frog, butterfly) | seed → sprout → flower | frog cycle with 5 stages | 3-LS1-1 |
| `sci.life.body` | match body structures to their functions | 7–10 | life.needs | the heart thinks; bones are not alive | heart pumps blood | bones + muscles move a limb (pair) | 4-LS1-1 |
| `sci.force.balanced` (Rocket Lab) | predict motion from balanced or unbalanced forces | 8–10 | — (force.push-pull deliberately not linked, §0) | balanced forces mean slow motion; no force means no motion | tug-of-war arrows | rocket on pad: thrust vs weight | 3-PS2-1 |
| `sci.force.gravity` | explain that gravity pulls objects down toward Earth's centre | 8–10 | force.balanced | gravity needs air; things fall "down" the same direction everywhere on Earth | ball drops | people on the other side of Earth | 5-PS2-1 |
| `sci.force.weight-mass` (Rocket Lab) | tell mass from weight; weight = mass × gravity strength | 9–12 | force.gravity, math.mult.arrays | mass changes on the Moon; weight and mass are the same thing | 10 kg on Earth weighs about 100 N (g ≈ 10) | same rocket's weight on the Moon | MS-PS2-2 (context), 5-PS2-1 |
| `sci.force.net` (Rocket Lab) | predict acceleration from net force and mass | 11–14 | force.weight-mass | heavier objects speed up faster with the same push | bigger net force → faster speed-up | rank 3 rockets by acceleration | MS-PS2-2 |
| `sci.force.interactions` (**new**, Coaster Park) | explain equal and opposite forces in a collision (third law) and use a = F ÷ m to predict the lighter object's speed changes more | 12–14 | — | the bigger car pushes harder; equal force means equal speed change | who pushes harder in a bump? | acceleration from the other car's push | MS-PS2-1 |
| `sci.energy.transfer` | trace energy moving as motion, sound, light, heat and electric current | 8–11 | — | energy is used up and disappears; energy is a substance | battery → bulb → light | design path: motion → electricity → light | 4-PS3-2, 4-PS3-4 |
| `sci.elec.circuit` | build a complete circuit and pick conductors | 8–11 | energy.transfer | one wire is enough; all metals equally conduct (simplified out); electricity is "used up" in the bulb | close the gap | find why 1 of 2 bulbs is dark | 4-PS3-2 |
| `sci.elec.magnet` | predict magnetic attraction and repulsion | 8–10 | elec.magnet-materials (once a poles world exists) | magnets attract all metals | N–S attract | which objects a magnet picks up | 3-PS2-3, 3-PS2-4 |
| `sci.energy.kinetic` (Coaster Park) | relate kinetic energy to mass and speed (KE = ½ m v²) | 11–14 | — (force.net dropped, §0) | speed and mass matter equally; forgot the ½ | KE of a test car | dial settings for ×9 KE; KE after halving speed | MS-PS3-1 |
| `sci.energy.potential` (Coaster Park) | relate stored energy to height (GPE = m g h, g = 10 N/kg) | 11–14 | energy.kinetic | energy gets used up; a heavier car climbs higher | GPE of a car at 40 m | order 4 hills with friction losses, decoy hill | MS-PS3-2 |
| `sci.energy.conserve` (**new**, Coaster Park) | track energy through stores and transfers: the total stays the same; friction transfers it as heat | 12–14 | energy.potential | energy is used up or disappears | sort ride moments into stores | % friction loss; elastic store | MS-PS3-5 (context) |
| `sci.chem.particles` (Coaster Park) | model solids, liquids, gases and solutions as particles that move but never grow or vanish | 10–13 | — (matter.reversible not linked yet, §0) | particles expand when heated; dissolved sugar is gone | solid vs liquid particle pictures | heating speeds particles up | MS-PS1-4 |
| `sci.chem.change` (Coaster Park) | use evidence (gas, colour, temperature, new substance) to tell chemical from physical change; conservation of mass | 11–14 | chem.particles | dissolving is a chemical change; any colour change means reaction; gas has no mass | caramelising vs dissolving | evidence table; sealed bottle reads the same after the fizz | MS-PS1-2 (MS-PS1-5 context) |
| `sci.life.cells` | identify cell parts and their functions | 11–14 | life.body | cells are flat; only animals have cells | label nucleus | plant vs animal cell parts | MS-LS1-1, MS-LS1-2 |

## 3. World concepts (prioritised)
Status: **built** = Rocket Lab (1), Push & Pull Playground (2, folded into Splash Lab and Wonder Fair) and Energy Coaster (5, as Coaster Park). Partly covered: Ice, Water, Steam Kitchen (3) and Fizzy Potion Lab (8). Not yet built: 4, 6, 7, 9. Splash Lab and Wonder Fair were not in this list; see §0.

### 1. Dabble's Rocket Lab — **first world** (ages 8–12) — built
- **Host:** Dabble · **Helper:** Rumble (measures with a giant spring scale) · **Scene:** a launch pad on the island's flat hilltop.
- **Hook:** Dabble wants to send a moon-flower seed to the Moon garden, and each rocket needs the right engine to get off the pad.
- **Interaction:** drag engines and cargo onto the rocket; watch force arrows; launch. **Answer kind:** choice / number / sequence.
- **Levels:** see §4 (8 levels).
- **Hints:** force arrows drawn to scale; Rumble weighs the rocket. **A11y:** forces as numbers and arrows.

### 2. Push & Pull Playground (ages 5–7) — built inside other worlds
Not a separate world. Soft vs hard push and "choose the push to stop at a flag" are Splash Lab's **Push the Boat** (3–5); heavy vs light wagon, ramp height and "which needs the bigger push?" are Wonder Fair's **Ramp Racers** (5–8). Still not covered: push vs pull, changing direction with a push.

### 3. Ice, Water, Steam Kitchen (ages 6–9) — partly covered
Reversible changes and "melted is not gone" are built in Wonder Fair's **Ice-Lolly Freezer**; particle pictures in Coaster Park's **Candy-Floss Lab** (12–14). Still planned: water ↔ steam, same mass after melting, state at a temperature.
- **Host:** Dabble · **Cameo:** Gloop (squishes between states) · **Scene:** a monster kitchen with a fridge and a (cartoon, unlit) stove dial.
- **Hook:** Gloop's jelly lake keeps freezing and melting, and the party needs it just right.
- **Interaction:** slide a temperature dial; sort changes. **Answer kind:** choice / set-matching.
- **Levels:**
  1. melt vs freeze
  2. water ↔ steam
  3. reversible sort
  4. cooking can't be undone
  5. particle pictures
  6. same mass after melting
  7. predict state at a temperature
- **Hints:** particle zoom bubble.

### 4. Circuit Glowworms (ages 8–11)
- **Host:** Dabble · **Cameo:** Loopi · **Scene:** a dark cave where glowworms light only in complete circuits.
- **Hook:** The cave party is dark, and the glowworms need complete circuits to shine.
- **Interaction:** drag wires, batteries, switches; test materials. **Answer kind:** set-matching (rule check: closed loop through bulb and battery).
- **Levels:**
  1. close one gap
  2. conductor vs insulator
  3. switch on/off
  4. two bulbs in series
  5. parallel (one stays lit)
  6. find the broken part
  7. motor and buzzer
- Battery voltages are toy-level; never mains electricity.

### 5. Energy Coaster (ages 10–14) — built as Dabble's Coaster Park (12–14)
Narrowed to 12–14 and widened in scope: Energy Coaster, Mass vs Speed Dial, Bumper Cars, Brake Zone, Candy-Floss Lab and the Opening Sign-off (order hills so the car clears every crest). Levels, number ranges and hints: `docs/worlds/coaster-park.md`. Not built: the loop needing extra height.

### 6. Seed to Sprout Greenhouse (ages 5–8)
- **Host:** Dabble · **Cameo:** Hoot · **Scene:** greenhouse with pots.
- **Hook:** Hoot's seeds won't sprout, and each pot is missing something different.
- **Interaction:** give water, light, warmth; order life cycle cards. **Answer kind:** set-matching / sequence.
- **Levels:**
  1. water
  2. light
  3. too much water
  4. seed life cycle
  5. butterfly cycle
  6. frog cycle
  7. plants make their own food from light, air and water (5-LS1-1 idea, simplified)

### 7. Body Builders (ages 7–10)
- **Host:** Dabble · **Cameo:** Rumble · **Scene:** a friendly X-ray "see-through" mirror.
- **Hook:** Rumble wants to know how he can hop, breathe and see, so Dabble builds a model.
- **Interaction:** drag organs/bones to the model; match to functions. **Answer kind:** set-matching.
- **Levels:**
  1. external parts
  2. bones support
  3. muscles move bones
  4. heart pumps
  5. lungs breathe
  6. senses
  7. systems working together
- Body drawings are simple and non-graphic; no medical advice.

### 8. Fizzy Potion Lab (ages 10–13) — partly covered
Physical vs chemical, gas as evidence, the colour-change caveat, dissolving is physical, evidence tables and mass in a closed container are built in Coaster Park's **Candy-Floss Lab** (12–14). A 10–11 world for `sci.chem.*` is still open.
- **Host:** Dabble · **Scene:** a virtual lab bench with labelled, harmless pretend substances.
- **Hook:** Dabble's potions sometimes make new substances and sometimes just mix, and the lab book needs evidence.
- **Interaction:** mix virtual substances; record evidence in a table. **Answer kind:** set-matching / choice.
- **Levels:**
  1. physical vs chemical
  2. gas bubbles as evidence
  3. colour change caveat
  4. temperature change
  5. dissolving is physical
  6. properties before/after
  7. mass conserved in a closed jar
- No real-world mixing instructions; no named hazardous chemicals.

### 9. Cell City (ages 11–14)
- **Host:** Dabble · **Scene:** a city map that is a cell.
- **Hook:** Cell City's power plant, library and walls need the right buildings, just like a cell's parts.
- **Interaction:** place parts; compare plant and animal cells. **Answer kind:** set-matching.
- **Levels:**
  1. nucleus
  2. membrane
  3. mitochondria
  4. cell wall
  5. chloroplasts
  6. plant vs animal
  7. what happens if a part fails
- Analogy labelled as analogy.

## 4. First world to build: **Dabble's Rocket Lab**

**Why first:** the owner's example; forces are central to the physics strand (3-PS2-1 → 5-PS2-1 → MS-PS2-2), the build-and-launch interaction is dramatic and rewarding, and numbers stay small.

### 4.1 Objective and skills
"Child can predict whether a rocket lifts off by comparing thrust with weight, and explain how mass and gravity change that." L0–L3 `sci.force.balanced` (Lm 2); L4–L5 `sci.force.weight-mass` (Lm 5); L6–L8 `sci.force.net` (Lm 6).

### 4.2 Story
| Beat | Line (`rl.`) |
|---|---|
| intro1 | "Dabble found a moon-flower seed. It only grows in the Moon garden!" |
| intro2 | "So Dabble is building rockets. Lots of rockets." |
| intro3 | "A rocket needs a push up that beats the pull down." |
| intro4 | "Help Dabble pick engines and launch the seed!" |
| between2 | "Liftoff! Rumble had to hold his hat." |
| between4 | "Now Dabble wants to carry more cargo." |
| between6 | "Next stop: launching from the Moon itself!" |
| outro1 | "The moon-flower seed landed in the Moon garden!" |
| outro2 | "You compared the push up with the pull down every time." |
| outro3 | "Here's your Launch Patch!" |

### 4.3 Board
- A rocket on a pad, side view. Two arrows from its centre: **thrust** (up, flame-orange) and **weight** (down, deep blue), lengths exactly proportional to their values; numbers on each arrow.
- Engine shelf (3 engines with thrust labels) and cargo crates (fixed weight each). Drag or tap to attach; keyboard: Tab + Enter.
- **Launch** button. If thrust > weight: rocket rises (speed-up shown by spacing of exhaust puffs). If thrust = weight: rocket rumbles but stays ("balanced"). If thrust < weight: engine puffs and the rocket stays on the pad, no explosion ever.
- L4+: a planet switch (Earth / Moon) and a mass label in kg.

### 4.4 Model and units
- L0–L3: game force units ("pushes"), integers 1–20.
- L4+: newtons. **Weight = mass × g** with `g_Earth = 10 N/kg` (labelled "rounded from 9.8") and `g_Moon = 1.6 N/kg`. Masses are multiples of 5 kg so Moon weights are whole numbers.
- L6+: net force `F = T − W`; acceleration `a = F / m` (m/s²), drag ignored and labelled "no air resistance in this lab".

### 4.5 Generator rules (seeded)
| Level | Item | Values | Answer | Distractor rule (misconception) |
|---|---|---|---|---|
| 0 tutorial | lift off? | T = 6, W = 3 | choice yes/no | pointing hand |
| 1 | lift off? | W 2–10, T = W ± (2…5) | choice | no distractor beyond yes/no; arrows differ clearly |
| 2 | pick the engine that lifts the rocket | W 4–15; engines {W − k, **W**, W + j} (k, j 1–4), shuffled | choice | the equal engine (balanced = "goes up slowly"); the weaker engine |
| 3 | most cargo crates while still lifting | rocket W0 4–8, crate c ∈ {1, 2, 3}, T fixed 10–20; answer n = max with W0 + n·c < T | number | n where W0 + n·c = T (balanced counted as lift) |
| 4 | weight from mass, then engine | m ∈ {5,10,…,40} kg on Earth → W = 10m; engines {W − 10k, W + 10j, W} | number (weight) then choice | weight = mass (forgetting g) |
| 5 | Moon launch | same m; Moon W = 1.6m; ask "mass on the Moon?" (number = m) then pick the smallest engine that lifts | number + choice | mass changes on the Moon; using the Earth engine size |
| 6 | rank 3 rockets by acceleration | T and m chosen so a ∈ {1…6} m/s², all different, at least one pair where the heavier rocket has a bigger thrust but a smaller acceleration | sequence | "biggest engine is fastest"; "heaviest is fastest" |
| 7 | fuel burns: mass drops from m to m − Δ with same thrust | compute new net force and say faster / slower / same speed-up | number + choice | "same thrust means same acceleration" |
| 8 | mission planner | pre-computed lookup table (engine × fuel) → apogee band; budget limit | set-matching (rule: reaches target band and cost ≤ budget) | biggest engine always best (over budget) |

Constraints (levels × 50 seeds): integers everywhere except Moon weights (multiples of 8 N for m multiples of 5 kg); no ties in rankings; L2 always contains exactly one engine that lifts; L3 answer ≥ 1.

### 4.6 Hint ladder
- **First miss:** Rumble hangs the rocket on his spring scale ("This rocket weighs 12 pushes"), the two arrows pulse side by side, and the wrong choice greys out.
- **Second miss (model):** arrows slide next to each other to compare lengths; the longer one is labelled "wins"; the correct engine glows; the child taps it (errorless) and launches.

### 4.7 Helper explanations (Rumble)
- `rl.help.start` "The engine pushes up. Gravity pulls down. The bigger one wins."
- `rl.help.balanced` "Equal pushes cancel out. The rocket stays still."
- `rl.help.mass` "Mass is how much stuff. Weight is how hard gravity pulls on it."
- `rl.help.moon` "The Moon pulls more gently, so the same rocket weighs less there. Its mass stays the same."
- `rl.help.net` "Take the pull from the push. What's left speeds the rocket up."
- `rl.help.fuel` "Burning fuel makes the rocket lighter, so the same push speeds it up more."

### 4.8 Voice lines (prefix `rl.`; ≈42 ids)
Prompts: `rl.prompt.liftoff` "Will this rocket lift off?" · `rl.prompt.engine` "Pick an engine that can lift this rocket." · `rl.prompt.cargo` "How many crates can we add and still lift off?" · `rl.prompt.weight` "This rocket has a mass of {m} kilograms. What does it weigh on Earth?" · `rl.prompt.moon` "We're on the Moon now. What's the rocket's mass here?" · `rl.prompt.rank` "Which rocket speeds up fastest? Put them in order." · `rl.prompt.fuel` "The fuel is burning. What happens to the speed-up?" · `rl.prompt.mission` "Reach the target height without going over budget."
Praise: `rl.praise.1` "You compared the push and the pull!" · `rl.praise.2` "Balanced forces, no liftoff. Great noticing." · `rl.praise.3` "Same mass, less weight on the Moon. Exactly." · `rl.praise.4` "You worked out the leftover push."
Retry: `rl.retry.1` "Let's weigh it first." · Idle: `rl.idle` "Drag an engine onto the rocket."
Story 10, helper 6. Variables: `m` (5–40 kg, 8 values), numbers 1–400 used in prompts are shown on screen, not spoken individually. **Estimate ≈ 42 ids, ≈ 60 clips.**

### 4.9 Reward
Sticker **"Launch Patch"**: a round mission patch with Dabble's goggles and a moon-flower.

### 4.10 Accessibility
Arrow values are text; launch outcome announced ("The rocket stays on the pad: the push and pull are equal"); reduced motion shows start and end positions only; colour of arrows backed by labels "push up" / "pull down".

## 5. Accuracy notes
- Physics simplifications are labelled in the UI: g rounded to 10 N/kg; no air resistance; constant thrust.
- Moon surface gravity ≈ 1.6 N/kg (1.62 m/s²); Earth ≈ 9.8 N/kg. Check against a NASA fact sheet during validation.
- "Balanced forces" means no change in motion (an object at rest stays at rest), not "slow movement".
- Avoid "there is no gravity in space": astronauts float because they are in free fall. This appears only in band D notes.
- A science educator reviews each world before release.

## 6. Age-appropriateness and safety
- No explosions, injuries or failures shown as disasters; failed launches just stay on the pad.
- No real-world experiment instructions for children; parent cards say "with adult supervision" and use only kitchen-safe materials.
- Body content is anatomical and non-graphic, with no diagnosis or health advice.
