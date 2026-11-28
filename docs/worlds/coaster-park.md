# Dabble's Coaster Park (`coaster-park`)

Ages 12–14 · Science library (`sci`, island Fizz Lab, journey host **Dabble**), the last stop of the Science journey (splash-lab → wonder-fair → rocket-lab → coaster-park) · world host **Dabble** (the park's chief scientist) · helper **Brix** (ride engineer; brings the data, explains the method) · cameo **Zephy** (test rider, between-line and outro) · music `parade` (existing loop; no new loop added) · analytics prefix `cp`.
Code: `src/games/coaster-park/`. Registry: `src/content/packs/coaster-park/`. Spec: JOURNEYS_PLAN §1 S3 and `docs/curriculum/science.md` (spec skills `sci.energy.kinetic`, `sci.energy.potential`, `sci.chem.particles`, `sci.chem.change`).

## Story
**Thrill Ridge Park** (fictional) opens next week, and every ride must pass Dabble's physics review first. Intro (4 beats, park at dusk): the new coaster on the hill · Dabble: every ride needs a physics check · Brix introduces himself ("I'll bring the data. You check the science.") · "Ready, inspector?". Between lines at 2 (Zephy, test rider), 4 (park lights coming on), 6 (the sign-off is next). Every round ends with the **Opening Sign-off**. Outro (3 beats): the test car clears every crest · "Thrill Ridge Park passes its physics review. Thank you, inspector." · the **Ride Inspector** badge. Calm mascot states only (celebrating → encouraging), no confetti.

## Objective and skills
"Review a theme park's rides with physics and chemistry."

| Skill (id) | Status | Topic | Ages | Inner game(s) | Child can… | Standard (aligned with) |
|---|---|---|---|---|---|---|
| `sci.energy.potential` | spec | `sci.energy` (new topic) | 11–14 | Energy Coaster, Opening Sign-off | GPE = m × g × h; predict whether a car clears a crest (with friction losses); the heavier car reaches the same height; KE in a dip = GPE lost; order hills | MS-PS3-2 |
| `sci.energy.kinetic` | spec | `sci.energy` | 11–14 | Mass vs Speed Dial | KE = ½ × m × v²; doubling speed → ×4; dial settings that hit a target multiple; KE after a change | MS-PS3-1 |
| `sci.force.interactions` | new | `sci.force` | 12–14 | Bumper Cars | equal and opposite pushes in a collision; the lighter car's speed changes more; a = F ÷ m | MS-PS2-1 |
| `sci.energy.conserve` | new | `sci.energy` | 12–14 | Brake Zone | energy stores (GPE, KE, thermal, elastic); energy in = energy out; bar charts keep the total; % friction loss | MS-PS3-5 (context) |
| `sci.chem.change` | spec | `sci.chem` (new topic) | 11–14 | Candy-Floss Lab | chemical vs physical change from evidence; conservation of mass in closed / open containers; gas has mass | MS-PS1-2 (and MS-PS1-5 context) |
| `sci.chem.particles` | spec | `sci.chem` | 10–13 | Candy-Floss Lab | particle pictures: dissolving, liquids, gases, expansion when heated | MS-PS1-4 |

Prerequisites chain inside the world only: kinetic → potential → conserve; particles → change. science.md puts `sci.force.net` (Rocket Lab, ages 11–14) before `sci.energy.kinetic`, but the daily planner only treats a skill as known by age when its range ends by the band's start (12), so that link kept the world shut for a new 12–14 child until Rocket Lab reached level 4 (content review). Like Lighthouse Night, this teen world takes no outside prerequisite; Bumper Cars re-teaches a = F ÷ m. Unit-tested: a new 13-year-old's daily plan opens Coaster Park, the Science path starts there at 13, and the path plan puts it on a learning stop. `sci.matter.reversible` → `sci.chem.particles` (science.md) can be added at integration (wonder-fair registers it; ages 6–8, so it is assumed by age and locks nothing).

## The round: one ride review
Eight items: seven from the inner games unlocked so far (mixed by the engine's variety rule across numeric, choice, match, set and sequence answers), then the **Opening Sign-off**, an engine `closer` (R5a) that always ends the round (unit-tested over 8 seeds × 9 levels × 3 paces). `stepUpAfter` is 3, so an all-first-try round climbs at most two bands: it meets at most two inner games beyond its level's own, and still reaches level + 3 for the path skip rule (unit-tested). Brix explains each inner game the first time it appears in a round **and** each idea that is new at the item's level (`helper.explainKey`, D-044), so nothing ever arrives unexplained (unit-tested by simulating rounds).

## Levels (0-based; the screen shows level + 1)
Each level adds at most three new ideas and at most one new inner game, uses every new idea, and only practises ideas already introduced (unit-tested against `IDEAS` in generator.ts). No mode fills more than 4 of the 7 slots at level 0, 3 after.

| Lv | Label (generator.ts) | New ideas | Slots (7) | Finale |
|---|---|---|---|---|
| 0 | Energy Coaster: GPE = mgh; can the car clear the crest? | GPE (tutorial: 500 kg at 40 m, pointing hand on the ride card) · clear the crest (no friction) · sign-off | pe ×3, clear ×4 | 2 hills |
| 1 | Mass vs Speed Dial opens: KE = ½mv²; the dial | KE · the dial (targets ×2, ×4, ×9) | ke ×2, dial ×2, pe, clear ×2 | 2 hills |
| 2 | Bumper Cars opens: equal and opposite pushes; whose speed changes more; three hills | push · after · 3 hills | push ×2, after, ke, clear, dial, pe | 3 hills |
| 3 | Brake Zone opens: energy stores; the energy budget; friction losses on the coaster | stores (3) · budget · friction (10/20/25 %) | stores ×2, budget, clear (friction), push, dial, after | 3 hills |
| 4 | Candy-Floss Lab opens: chemical or physical; mass in a closed jar; the heavier car | change (4 options) · jar · heavier car | change ×2, jar, heavy, budget, ke, clear (friction) | 3 hills |
| 5 | KE after a change; acceleration from a push; particle pictures | scale (×2, ×½, mass ×2) · accel · particles | scale, accel, particles, stores, jar, dial (×4, ×8, ×9, ×12, ×18), heavy | 3 hills |
| 6 | Energy bar charts; evidence tables; a hill that can't fit the ride | bars · evidence · decoy hill | bars, evidence, scale (+×3), accel, particles, budget, clear (friction) | 3 hills + decoy |
| 7 | Percentage friction loss; gas has mass; kinetic energy in the dip | loss · gas · drop | loss, gas, drop, evidence, bars, push, change (5 options) | 3 hills + decoy |
| 8 | Elastic energy joins the stores; four hills; everything mixed | elastic store · 4 hills | stores (4 with elastic), drop, loss, scale, accel, gas, particles | 4 hills + decoy |

Number ranges: car masses 200–600 kg (×100) and heights 10–60 m (×5) so GPE is a whole number of kJ (20–360 kJ); KE items 40–200 kg at 3–10 m/s (whole joules); scale items start at 400–3 200 J (multiples of 400, so ×½ speed stays whole); bumper masses 150–300 kg, speeds 0–4 m/s, accelerations 2–6 m/s²; budgets 60–240 kJ; friction 10–25 % of 200–600 kJ (whole kJ); jar 250–400 g + 10–40 g; sealed bottle 200–300 g + 5–15 g. Sign-off: start 50–100 m, friction 10/15/20 % of the starting energy per section; hill k lies in [T(k+1), T(k)) where T(k) = start × (1 − k × loss), so **only tallest-first works** (brute-force unit-tested over every permutation); the decoy lies in [T(1), start), so ignoring friction would wrongly include it. No timers anywhere.

## Inner games and why this interaction
- **Energy Coaster.** A side-view track profile drawn to scale against a height axis (m). The ride card shows the givens; **energy bars** (GPE / KE / heat, % of the starting energy) stay hidden until the answer is found or modelled, then show what the car has at the crest or in the dip — predict first, then see the data. GPE and the dip are keypads (kJ, decimal point always available so a 9.8-based answer can be typed); "clear the crest" and "the heavier car" are choices.
- **Mass vs Speed Dial.** A launch test track. KE and "KE after a change" are keypads (J). **The dial** is a real manipulation: mass ×1–×4 and speed ×1–×3 steppers, then **Test**; the KE bar shows the multiple only after a test, so turning dials until a number appears doesn't work. Several settings can be right (×4: mass ×4 or speed ×2; `choice.also`). A tested wrong setting can't be tested again (the note says so).
- **Bumper Cars.** The rink from above, masses and speeds on the cars' tags. After the answer, equal and opposite force arrows appear at the contact point. Acceleration items sometimes give the force as the *asked car's* push on the other, so the third-law step is needed.
- **Brake Zone.** Energy stores: tap a ride-moment card then a store bin (or drag; keyboard: Enter on a card moves focus to the bins). Budget and loss: an energy-flow picture (in → brake fins + sound/air, or heat + what's left). Bar charts: choose the "after" chart; the "before" chart is the scene.
- **Candy-Floss Lab.** Tick every chemical change (set); an evidence table (HTML table with row headers) then the supported conclusion; particle pictures as answer options; a scale with an open beaker or a sealed bottle (readouts before/after). Only descriptions of changes: nobody is asked to heat, mix or taste anything.
- **Opening Sign-off.** Hill cards and crest slots: tap a card to place it on the next empty crest (tap a crest to take it off), drag a card onto a crest, or use the keyboard (Enter places; focus moves to the next card, then Test run). The track redraws with the hills as placed; after the answer, the energy-height line before each crest appears.

## Misconceptions → first-miss hints (Brix)
Every typical wrong answer is *submittable* (keypads accept up to 6 digits and 2 decimals; every dial setting, card and order can be submitted) and maps to its own line (`diagnose()` in hints.ts; unit-tested for every generated item and by line text). Anything else falls back to the method explanation; keypad misses that aren't typical also show "too high / too low". The method card (`methodFor`) appears with the first miss.

| Game | Wrong answer | Misconception → hint |
|---|---|---|
| GPE | m × h (J or kJ) · joules not kJ · ½ m g h | forgot g · kJ = J ÷ 1000 · the half belongs to KE. **m × 9.8 × h is accepted as right** (numeric `also`); Dabble's praise and a board note say the cards round g to 10 |
| Clear the crest | "rolls back" when it clears (with or without friction) · "clears" when friction stops it · "clears" a higher crest · "just reaches" with energy to spare · anything when it exactly reaches | **energy gets used up** (friction only takes its share) · ignored friction · can't climb above the start · the last two ask the child to compare the reachable height with the crest, without naming the outcome |
| Heavier car | higher · lower | **heavier has more energy, so goes higher** / heavier is harder to lift — the mass cancels |
| KE in the dip | full height · dip height · halved · no g | use the drop in height (the g = 9.8 answer is accepted as right) |
| KE | m v² · ½ m v · ½ m² v · m v | **forgot the ½** · didn't square · **squared the mass** · "squared" means times two |
| Dial | speed treated like mass (a × b = target) · mass squared · ×1 ×1 · too much / too little | **mass and speed matter equally** → speed counts twice |
| KE after a change | linear in speed · mass squared · unchanged | |
| Who pushes harder | the heavier car · the faster car · the other (lighter / parked) car | **the bigger car pushes harder**; forces come in equal pairs |
| Whose speed changes more | the same · the heavier car | equal force ≠ equal change; less mass, bigger change |
| a = F ÷ m | F ÷ other mass · m ÷ F · F ÷ (sum of masses) · F | |
| Stores | by the moment's true store (GPE / KE / thermal / elastic) | moving vs still and high; warmth = thermal |
| Budget / loss | 0 · the whole · added · the known part · the loss only · E − % as kJ · no loss | **energy is used up** / disappears |
| Bar charts | total shrinks · total grows | energy is never used up / can't come from nowhere |
| Chemical? | ticked colouring · dissolving / damp floss · melting / setting · missed a chemical change | **any colour change is a reaction** · **dissolving is chemical** · state changes are physical |
| Evidence | per scenario: "only melted", "just hotter", "the colour changed", "sugar destroyed", "sugar disappeared", "just air", "only dissolved" | each points at the row that contradicts it |
| Jar | dissolve: the jar without the sugar (or lower) · one part · subtracted · higher; sealed bottle (reads vinegar + soda before): the vinegar only (or lower) · the soda only · higher | **dissolved sugar is gone** · **gas has no mass** · nothing came in |
| Particles | sugar vanished · undissolved lump · bigger particles · far apart for a liquid · rows for a gas · far apart for a hot solid | **particles expand when heated** · dissolved sugar is gone |
| Gas | matter destroyed · gas weighs nothing (open) · less / more (sealed) | **gas has no mass** |
| Sign-off | decoy placed · any other order | the hill that can't fit (work out the energy height) · tallest first |

Second miss: the worked model on the board (`modelSteps`, one line per runner step) with the answer filled in to confirm (keypad digits, dials set, cards sorted, ticks set, hills placed, option pulsing); diagrams show the revealed value (energy bars, can-reach line, force arrows, scale reading, energy-height line). Praise names the process ("You wrote the formula, then put in each number."), never speed or ability.

## Accuracy notes
- **g = 10 N/kg, rounded from 9.8**, as in Rocket Lab; stated on every ride card, in every GPE/dip description and in the parent copy. An answer worked with g = 9.8 is **accepted as right** (GPE and KE in the dip, via the engine's numeric `also` list); the praise line and a board note say the cards round g to 10. The worked model keeps g = 10.
- KE = ½ m v², GPE = m g h (h above the ride's lowest point), standard KS3/GCSE and MS-PS3 relationships. Calculating with them is towards the top of 12–14 (UK Y9 / US grade 8; quantitative KE is often met in GCSE); the world scaffolds with the ride card and the method card.
- **Friction** is a stated, made-up percentage of the car's *starting* energy per section ("simplified, made-up rate" on the card and in descriptions). Real friction depends on the track; the model only shows that energy is transferred to heat, never destroyed.
- "Just reaches the top with no speed left" is the ideal no-friction limit when the crest equals the start height; the hint calls it an exact comparison.
- Heavier car: same height and speed **with no friction** (mass cancels); stated on the card.
- Third law: the two forces in a collision are equal in size and opposite in direction whatever the masses or speeds; a = F ÷ m during the push.
- Energy stores follow the UK KS3 stores model (gravitational potential, kinetic, thermal, elastic potential); sound is described as spreading out and warming the air (a transfer), with "sound and warming the air" kept together in budgets.
- **Caramelising is a chemical change** (new substances: brown colour and caramel smell, and it can't be turned back into sugar). Dissolving, mixing a dye, melting and setting are physical. Sugar melting is avoided as an example (sucrose starts to decompose as it melts).
- Baking soda + vinegar makes carbon dioxide and cools slightly (endothermic): both in the evidence table. The sealed-bottle item uses a rigid bottle with the soda in a cup inside, so nothing escapes and no balloon buoyancy confuses the reading; the scale reads vinegar + soda **before** the fizz and the same after (conservation of mass). The dissolving jar is open: the sugar is added from beside the scale, and nothing escapes.
- Particles never grow; heating makes them move more and sit slightly further apart (expansion).
- **No real heating, cooking or mixing instructions**: changes are described as observed at the stall ("left too long", "in the cleaning bucket"); unit-tested for imperative wording.
- Thrill Ridge Park, its rides and all numbers are fictional; no real parks, rides or brands are imitated.
- Objectives (grown-up text) are constant per mode and contain no numbers (unit-tested); screen-reader descriptions carry the givens but never the hidden answer (unit-tested).

## Accessibility
Every diagram's text alternative is built from the item's numbers (and the revealed value once found). Controls that are disabled at the moment (store bins before a card is picked, empty crest slots, checked-out options, model-state cards) leave the Tab order. After a miss focus goes to an enabled control (Done, Check, the first option or tick still available). Store chips wrap instead of truncating, and nothing clips their focus rings. In the worked model, struck-out options and ticks give way so every model step stays on screen. On phones held sideways (short landscape) the method card is hidden: the diagnosed hint is captioned in the prompt bar there, and the card would push controls off screen. Under reduced motion the model highlight keeps a static amber ring. Diagram text is at least 15 viewBox units (≥ 12 px at the smallest diagram). Keypad: after a miss, keyboard focus goes to Done; Enter on a focused digit key submits. Choice: after a miss focus goes to the pulsing model option or the first option still available; eliminated options say "(checked: not this one)" in their accessible name. Dial: steppers are buttons; focus goes to speed + after a miss. Sort: Enter on a card selects it (`aria-pressed`) and moves focus to the store bins; Enter on a bin places it and moves to the next card, then Check. Sign-off: Enter on a card places it and moves focus to the next card, then Test run. Evidence uses a real table with row headers. On phones (narrow or short screens) the sorted store bins are the worked model, so the step list is hidden there; store chips show a short label (the full moment is in the accessible name). All motion (big wheel, clouds, car runs, pulses) has a reduced-motion path (checked by e2e). Labels carry a paper halo; the sign-off hill labels sit above both the crest and its energy-height dash.

## Review flags
1. **Topics**: `sci.energy` and `sci.chem` are declared in this world's pack (neither existed). If wonder-fair or splash-lab also declare them, keep one copy at integration (the registry rejects duplicates).
2. `sci.matter.reversible` → `sci.chem.particles` (science.md) is left out until a world registers it.
3. `sci.force.net` was dropped as a prerequisite (see Objective and skills) so a new 12–14 child can start here; science.md still lists it.
4. Content review (curriculum-designer): KE/GPE calculations at 12–14; the friction model; UK "stores" vocabulary for US learners.
5. Music `parade` was chosen as the brightest existing loop; a dedicated "fairground" loop would fit better (audio-designer).
6. Voice: 155 lines in `voice.json` (speakers dabble, brix, zephy, narrator); 145 rendered, the 10 in flag 8 still to render (the clip-coverage unit test fails for exactly those).
7. g = 9.8 answers are accepted through a new generic engine field, `also?: number[]` on numeric answers (src/engine/types.ts, validation.ts, unit-tested in tests/unit/validation.test.ts); D-number to be assigned.
8. Ten lines added in the review round need rendering: cp.help.peGpe, cp.help.dropGpe, cp.hint.pe.halfGpe, cp.hint.drop.dipGpe, cp.hint.clear.exactQ, cp.hint.clear.spareQ, cp.hint.clear.usedUpF, cp.hint.evid.caramel.melted, cp.praise.calcPlaced, cp.praise.g98 (nine retired lines and their clips were removed).
