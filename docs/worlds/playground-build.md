# Brix's Playground Build (`playground-build`)

Ages 5–8 · Engineering library (`engr`, "Build Yard"), **second stop of the Engineering journey** ("Build like an engineer with Brix": Block Builders 3–5 → **Playground Build 5–8** → Budget Bridge 8–12 → Gear Garage 12–14) · world host **Brix** (mascot), helper **Rumble** (measuring tape; pops in to explain and after a first miss), cameos **Puff** and **Bobbo** (the wish list; riders on the seesaw) · music `build-yard` · analytics prefix `pg`.
Code: `src/games/playground-build/`. Registry: `src/content/packs/playground-build/`. Plan: `docs/curriculum/engineering.md` J0, J2, J4, J5.

## Objective
"Child can say what problem a design must solve, check a plan against a must / must-not list, compare plans and tested builds to find strengths and weak points, and fix only the part that failed; and can use simple machines: sit farther from the pivot to lift, choose a gentler ramp for a smaller push (over a longer way), pull down on a pulley rope to lift, and put heavy things on wheels."

| Skill | Status | Inner game · forms | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `engr.design.problem` | shared; **declared in block-builders** (temporary stub here, see Integration) | Wish List · problem; named fix (Test Day, levels 0–1) | 0–7 (problem at every level) | K-2-ETS1-1 |
| `engr.design.criteria` | existing (library-engr), **widened 7–10 → 5–10, prerequisites → none** | Wish List · rules, tap every rule | 2–7 | K-2-ETS1-1, 3-5-ETS1-1 (criteria and constraints, in child words "must" / "must not" / "only") |
| `engr.design.compare` | **new**, 5–8, prerequisite `design.criteria` | Plan Picker · pick, test, weak point | 3–7 | K-2-ETS1-3 (compare strengths and weaknesses of two tested objects) |
| `engr.design.iterate` | existing (library-engr), **widened 8–12 → 5–12, prerequisites → `design.criteria`** | Test Day (finale, by the rules) | 2–7 | 3-5-ETS1-3 (context) |
| `engr.machine.lever` | **new**, 5–8 (topic `engr.machine`, block-builders) | Seesaw · down, lift, pivot, balance | 1–7 | concept 2 "Lever Lift" in child form |
| `engr.machine.ramp-pulley` | **new**, 5–8 | Machine Yard · ramp, slide, pulley, two ropes | 3–7 | concept 3 in child form; the pulley direction items fit K-PS2-2 as context (a design changes the direction of a pull) |
| `engr.machine.wheel` | **new**, 5–8, prerequisite `engr.machine.roll-slide` (block-builders, 3–6) | Machine Yard · wheels / rollers | 5–7 | K-2-ETS1-2 (context: the shape of an object helps it work). Not K-PS2-2: its assessment boundary excludes friction |

2-PS1-2 is not claimed: the cover's material rule (plastic / net / paper) is a stated criterion the child checks, not a materials test the child analyses.

Day one (unit-tested with the daily planner): a new 6–8 child is planned into this world (roll-slide ends at 6, so the 6–8 band assumes it by age). A 3–5 child meets it only after roll-slide is practised (Block Builders on the trail).

## Story (all voiced, all captioned)
Intro: "The old playground is worn out, and Puff and Bobbo have made a wish list." · "Brix says engineers start with the problem, not the hammer." · "Rumble will help us measure and test." · "Let's plan it, test it and make it better!". Between items (after 2, 4, 6): "The plans are taking shape!" · "Rumble checks the measurements. Looking good!" · "Nearly time for Test Day!". Outro: "The new playground is open!" (the pieces built this round) · "You planned it, tested it and fixed the weak part, just like an engineer." · "Here's your **Playground Planner** sticker!" (Brix's clipboard with a seesaw sketch and a big ✓). Nobody is ever in danger: tests use crates and sandbags, and a failing test simply stops.

## The new playground (progress)
A strip above every board holds eight dashed slots; each solved item builds one playground piece (bench, slide, swing, seesaw, sandbox, ramp, shade roof, bridge), drawn with a solid border. It moves only when an item is solved, never on a timer. Decorative (aria-hidden) with an sr-only "New playground: 3 of 8 pieces built". The outro shows the pieces built.

## Five inner games and the finale
- **Wish List · problem** — a playground scene (19 scenes) and three word cards (read aloud by Brix): the scene's problem and two problems that are not drawn. Cards show only a neutral picture of their thing (a bench, a sandbox), never the trouble, so a card is read, not matched by picture.
- **Wish List · rules** — a plan (blueprint sketch with its plank pile and its number) and its list of three rules; "Which rule does this plan break?" (exactly one). Levels 6–7: four rules, "Tap every rule this plan breaks" (1 or 2, never 0 or all), then Ready.
- **Plan Picker · pick** — the list and three plans; exactly one follows every rule, each other breaks one rule (a different one). From level 5 the plan that breaks the plank limit is the biggest, fanciest one (flags, the most seats).
- **Plan Picker · test** — builds A and B with 2 (level 5) or 3 (levels 6–7) picture tests marked ✓/✗; "Which one did better?" A, B or They did the same (in the tray). One passed every test, the other failed one; at level 7 about a quarter of items have matching rows.
- **Plan Picker · weak point** — one build with its row of three tests (✓/✗) on the board, exactly one ✗. The options are the build's **parts** (the seats, the legs, the back …): the weak point is the part the failed test checks. (Projects whose three tests check three different parts: bench, deck bridge, ramp, sandbox cover, swing frame.)
- **Seesaw** — Rumble's tape marks seats 1, 2, 3 each side of the middle. *down*: Puff and Bobbo (levels 1–2), then two equal crates (level 3+); at level 7 sometimes the seats are equal and "It stays level" is right. *lift*: a big sand crate (3 bricks, drawn bigger than a rider) at seat 1 on one side; "Where can {rider} lift the crate most easily?" (seat 3, farthest out); at level 7 half the items ask "Where is lifting the crate hardest?" (seat 1). The answer follows from distance alone, which is drawn; the tested card still shows the plank tip (seat 3 lifts it, seats 1–2 don't). *pivot*: a plank 6 long with the crate at one end and the rider pushing at the other; the log at spot 1 (by the crate), 2 or 3 (halfway along). "Where should the log go to make the lift easiest?" (spot 1); level 7 sometimes "hardest?" (spot 3). *balance* (level 7): where does the small crate balance the big one. Each card shows the seesaw with the rider at that seat; the tested card tips. The rider, small crate or log can also be dragged onto a card (pointer only; a tap does the same).
- **Machine Yard** — *ramp*: three ramps up to the same deck (lengths 3, 4, 6); "smallest push?" (the longest), at level 7 also "shortest way up?" (the shortest). Tested, each shows a push meter (hands and a number, "about"). *slide*: three slides from the same deck, angles ≥ 10° apart; "first to the bottom?" (the steepest), level 7 also "slowest?". *pulley*: "How do you lift the bucket?" pull the rope down / push it up / let go; level 7 also "{who} pulls down. Which way does the bucket go?". *two ropes* (level 7): one rope / two ropes / the same pull. *wheels* (level 5): drag / round wheels / square wheels, for a sandbox, toy chest, planter or brick crate; level 7: drag / round logs / square posts.
- **Named fix** (levels 0–1; also mid-round): "{Problem}. Which fix helps?" (the problem's fix and two fixes for other problems); credited to `engr.design.problem` (problem → solution, K-2-ETS1-1). Only the round's last item says "Test Day!".
- **Test Day** (finale, `closer`) — levels 0–1: the named fix, with "Test Day!". Levels 2–7: a build and its list (always with the plank limit) with Rumble's ✓/✗ marks, one rule ✗; three fixes: fix that part (passes every rule) · start over with a new plan (always breaks the plank limit) · change a part that already passed (the ✗ stays).

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3, modifiers included) | The band's seven slots | Test Day |
|---|---|---|---|
| 0 | tutorial; problem; named fix | problem fixn problem fixn problem fixn problem | "Test Day!" named problem → fix |
| 1 | seesaw: which side goes down | down problem fixn down problem down down | "Test Day!" named problem → fix |
| 2 | rules (3); Test Day by the rules | rules down problem rules down down rules | rule ✗ → fix |
| 3 | pick; ramp | pick ramp rules problem pick ramp down | rule ✗ → fix |
| 4 | lift; pulley; the fancy-plan trap | lift pulley pick ramp problem rules lift | rule ✗ → fix |
| 5 | test (2 tests a build); wheels; pivot | test wheels pivot problem pick pulley lift | rule ✗ → fix |
| 6 | weak point; slide; tap every rule (4-rule lists come with it, on Test Day too) | weak slide rulesSet problem pivot ramp wheels | 4-rule lists |
| 7 | balance; two ropes; "the other way round" | balance ropes down test problem [lift · pivot · ramp · pulley · slide · wheels] [rulesSet · pick] | 4-rule lists |

**Level 7, "the other way round"** is one idea met in several places: the answer can be the other end, or neither. Half the machine items ask the reversed question (the shortest way up, the slowest slide, the hardest seat or log spot, which way the bucket goes when you pull down), and "the same" / "stays level" can be right. Two smaller changes ride along because they ask nothing new: wheels become round logs and square posts (still "round rolls"), and builds have three tests instead of two (one more mark to read). The level's last two slots take turns from round to round (chosen by the round seed), so every machine idea and both plan checks are still met at the top level, and lift and pivot each have their right answer in two places.

Shared conventions (J0): rounds of 8, `stepUpAfter 3`, `stepDownAtAttempts 3`; slots 0–6 rotate the level's forms, newest first; slot 7 is Test Day. A level's new forms share the variety key "new". At most 4 items of one form per round, and Rumble explains each form the first time it appears (both unit-tested on simulated first-try, second-try, struggling and mixed rounds).
**No repeats in a round:** every bank (the 19 scenes shared by problem and named-fix items, the seesaw setups, ramp and slide sets, pulley pictures, wheel things) is shuffled once per round and each (level, slot) takes its own place in it; the tutorial's scene is dealt last and no slot reaches it, so it never comes back (and no slot always shows the same scene). A turn-taking slot keeps a place in the bank of every form it can hold. Unit-tested: no identical item, scene or setup in any simulated round (8 levels × 80 seeds × 5 play patterns).

## Models (every number is a game number)
- **Seesaw** (torque = weight × distance, S4). Hidden game weights: Puff and Bobbo 4 units each, a brick 3 units. *down*: margin ≥ 4 (riders) or ≥ 3 (crates). *lift*: a crate of 3 bricks at seat 1 (torque 9); seat 3 gives 12 (lifts), seat 2 gives 8 (no; margin 1). (The 1-brick crate at seat 3 was dropped: it looked lighter than a rider yet outweighed seat 2.) *pivot*: crate 9 units at the end; log at 1 → 4 × 5 = 20 > 9; at 2 → 16 + P ≤ 17 < 18 for any plank weight P from 0 to 1; at 3 → 12 < 27. *balance*: 2 bricks at 1 ↔ 1 at 2; 3 at 1 ↔ 1 at 3; 3 at 2 ↔ 2 at 3. Plank weight is ignored on the centred seesaw.
- **Ramps**: deck height 2, lengths 3, 4, 6; ideal push = 12 × 2 ÷ L = 8, 6, 4, shown as 4, 3, 2 hands and labelled "about" (wheeled wagons have a little friction) (S4, S5).
- **Slides**: same height, three angles ≥ 10° apart (sets 25/38/52, 28/40/55, 24/36/50). Derived: t = √(2h / (g sinθ (sinθ − μ cosθ))), which falls as θ grows for any μ below tan 24° ≈ 0.45 (unit-tested for μ = 0, 0.2, 0.35).
- **Pulley**: a fixed pulley turns the pull around; ropes only pull (S5; "tension only" is standard mechanics, flagged). Two supporting ropes: about half the pull for twice the rope (ideal mechanical advantage = number of supporting ropes, S4).
- **Wheels**: rolling instead of rubbing along the ground needs a smaller pull (S11). Meter: drag and square wheels 3 hands, round wheels or logs 1 hand (game numbers).

## Misconceptions → diagnosed first-miss hint (Rumble)
| Wrong answer | Misconception | Line |
|---|---|---|
| a card not in the scene | guessing / jumping to a solution | `pg.hint.card.<scene>` "That's not in this picture. Look at the wagon and the tall step!" (names only what is drawn) |
| a fix for another problem | — | `pg.hint.fixn.<scene>` "That won't help here. What keeps the gate shut?" |
| a rule the plan follows | not checking each rule | `pg.hint.rule.<project>.<rule>` "Count the legs: it has 4. Which rule doesn't it follow?" (true for the plan) |
| tap every rule: a broken rule left out | — | `pg.hint.rules.missed` |
| a plan that breaks a rule | the biggest or fanciest plan is best | `pg.hint.pick.<project>.<rule>` · trap: `pg.hint.fancy` "Bigger isn't better if it breaks a rule. Count the planks!" |
| the build with a ✗ / "the same" / A or B when the rows match | ignoring the test result | `pg.hint.test` · `pg.hint.same` · `pg.hint.alike` |
| a part whose test passed, as the weak point | — | `pg.hint.weak` "That part passed its test. Which part does the cross test?" |
| seesaw down: the nearer side or "level" / a side when seats are equal | where you sit doesn't matter | `pg.hint.far` · `pg.hint.equal` |
| lift (easiest): seat 1 / seat 2 · (hardest): seat 2 or 3 | close to the middle is easier | `pg.hint.lift.near` · `pg.hint.lift.mid` · `pg.hint.lift.hard` |
| pivot (easiest): spot 3 / spot 2 · (hardest): spot 1 or 2 | the log must be in the middle | `pg.hint.pivot.middle` · `pg.hint.pivot.mid` · `pg.hint.pivot.hard` |
| balance: too near / too far | — | `pg.hint.balance.near` · `pg.hint.balance.far` (only where "twice as heavy, half as far" is true: 2 bricks at seat 1) |
| ramp: a steeper ramp / reversed: a gentler one | the shortest ramp is easiest | `pg.hint.ramp` · `pg.hint.ramp.way` |
| slide: a gentler one / slowest: a steeper one | — | `pg.hint.slide` · `pg.hint.slide.slow` |
| pulley: push / let go / bucket down or stays | ropes can push | `pg.hint.push` · `pg.hint.letgo` · `pg.hint.over` |
| two ropes: one / the same | — | `pg.hint.ropes` |
| wheels: drag / square (logs: drag / posts) | — | `pg.hint.drag` · `pg.hint.square` · `pg.hint.drag.logs` · `pg.hint.posts` |
| Test Day: start over / paint a part | failure means start over | `pg.hint.restart` · `pg.hint.other` "Paint doesn't change the test. Fix what the cross is about." |

**Hint ladder.** First miss: the test runs on the chosen card and stays visible (the seesaw tips, the meter fills, the rule gets its ✗, the card shows a round ✓/✗ badge in its corner, with the words in its accessible name); the card greys out (its picture pales, its test evidence stays at full strength) and leaves the Tab order; Rumble says the diagnosed line. Second miss: Brix: "Let's measure it with Rumble's tape", the tape lights the seats or spots one by one (tap every rule: each broken rule is picked in turn), every card shows its result, and the right card glows; Brix says what was measured ("Seat 3 is farthest from the middle. Tap it!") and the child taps it (errorless).
**Praise** names the round's state: the scene ("You spotted it: rain fills the sandbox!"), the fix, the rider ("Puff sat farthest from the middle, and up went the crate!"), the balance pair, the ramp; after a miss, "You used the hint and tested it again!". Never ability or speed (unit-tested).

## Accuracy and safety notes
- True and taught: farther from the pivot gives more turning effect (S4); a gentler ramp needs a smaller push over a longer distance (S4, S5); a fixed pulley changes the direction of the pull and two supporting ropes halve the ideal pull (S4, S5); wheels reduce the force needed compared with dragging (S11).
- Derived, not quoted: the slide timing (above), the seesaw and pivot numbers (hand-worked above and unit-tested).
- Game numbers: all weights, pushes, plank counts and meter hands. The parent card says "game numbers … real playgrounds are designed by engineers using real measurements".
- Simplifications for the parent card: plank weight ignored on the seesaw; real pulleys lose some force to friction; one fixed pulley doesn't make a load lighter, it turns the pull around (Carolina; OpenStax 9.3); "must not wobble: 4 legs" is a rule of this game's list, not a claim that three legs always wobble.
- Safety: nobody rides a failing build; tests use crates and sandbags; Puff and Bobbo "are the same weight" and no line comments on a body.

## Accessibility
Targets ≥ 64 px everywhere (ages 5–8); every control is a `<button>` with an action label and a `data-testid`; tapping and the keyboard (Tab, Enter) do everything, drag is an optional extra on the seesaw (the token is pointer-only and aria-hidden; its card does the same). Rules are spoken, written and drawn as icons; plans have counts drawn, the plank pile has its number, and every item has an sr-only description ("A plan for a bench: 3 seats, 4 legs, a back, 7 planks"). Test results are ✓/✗ glyphs with words (never colour alone). Word cards are read aloud by Brix after the prompt and captioned while muted; "Hear it again" says the prompt and then reads the cards still in play again (after a miss: not the greyed-out ones; with the model: the glowing one), so a pre-reader can always re-hear a card. Only a card that can be pressed is in the Tab order; in "tap every rule" with the model the rules are "picked for you" and Ready is the control that says "glowing: press this one". A tap-every card's "picked" mark is a square box at its top right; its result, once tested, is a round ✓/✗ at its bottom right. Every item's sr-only description comes before its cards, and the cards' group points at it (`aria-describedby`). Reduced motion: no loops; the seesaw, the lever and the bucket jump to their end positions; the model glow stands still and its border turns dashed gold (the outline stays free for the solid ink focus ring). Text ≥ 12 px at every viewport (e2e; SVG labels measured at their on-screen scale). The e2e layout sweep checks six viewports (390×844, 360×780, 915×412, 863×360, 1024×1366, 1280×800) in every form at the start, with Rumble's hint, after it and with the model, once in the app font and again with DejaVu Sans forced (the font CI falls back to): controls on screen, ≥ 64 px and uncovered at five points, and no words cut off or spilling out of their card.

## Review fixes (content review, 2026-12-22)
All 5 HIGH and 10 MEDIUM items, and all 14 LOW items, are fixed (file paths in the commit):
- H1 the seesaw scene's crate sits on the low end; H2 the two-rope picture has exactly two ropes holding the moving pulley (and a hand on the pull end); H3 the swing rule says "big swings" (a baby seat is not counted); H4 lift and pivot ask where the lift is easiest (or, at level 7, hardest), with a big crate only; H5 a problem item at levels 3–7, plus a generic test that every listed skill has items at or above its world's mastery level (the gaps it found in twelve older worlds are listed in the test for the main agent).
- M1 clash groups (toys ↔ bucket and ball; the bench-in-the-sun ↔ rain fixes share "roof"; bikes ↔ fences); M2 "No more than {k} planks"; M3 the "paint" hint is true for every case; M4 "Paint the seats"; M5 weak point options are parts; M6 level-7 reversed questions; M7 modifiers moved (table above); M8 "middle" means only the pivot ("halfway along", "seat 2"); M9 named fixes credit `engr.design.problem`; M10 "Test Day!" only on the finale.
- LOW: L1 no level-2 slot always shows the tutorial scene; L2 every machine idea at level 7; L3 "Farther out is better!"; L4 "Three bricks at seat 1, one brick at seat 3"; L5 "shortest way up"; L6 rule praise names the broken rule; L7 the longer-bench icon has four seats; L8 bench legs drawn apart; L9 "shovels"; L10 Bobbo carries the bucket, waits on the bridge and peeks down the slide, Puff tugs the wagon and reaches for the bar; L11 shorter pivot hint; L12 the `engr.design.criteria` objective is no longer Budget Bridge-specific; L13 the parent card says one fixed pulley doesn't make the bucket lighter; L14 the standards notes above.

## QA review fixes (independent QA, 2026-12-24)
- H1 result badges are a round ✓/✗ inside the card's corner (picture cards: top right; word cards: in the room kept free right of the words), never over words, a meter's number or a plank count; the e2e word check no longer skips them and also checks that no badge covers any text in its card.
- M1 tap every: "picked" is a square box (top right), the result a round badge (bottom right). M2 the model's cards say "picked for you"; Ready says "glowing: press this one". M3 only pressable cards (and "They did the same") are in the Tab order. M4 "Hear it again" re-reads the cards still in play. M5 on tall boards the Plan Picker list takes the height its rules need (never cut off, never under its tag).
- L2 the sticker has a ribbon instead of the word PLANNER (under 12 px on the reward screen). L3 a greyed-out card keeps its test evidence (badge, test chips, plank count) at full strength; only its picture pales. L5 the reduced-motion model mark is a dashed border, so the focus ring shows. L9 the description comes before the cards (`aria-describedby`). Ready has an ink border (3:1 against the tray).
- Left for the main agent (shared code): the story and outro Skip button (48 px, under this age band's 64 px aim) and the reward screen's "You earned a new sticker!" line, which has no bubble on that screen. The QA probe records them under "shared" in its evidence.

## Changes from the plan (J2) and why
- **19 scenes, not 12.** Problem and named-fix items share one bank, and the 18 scene slots of levels 0–7 each take their own place in it, so a round never repeats a scene. Added: muddy path, bikes fall over, toys all over the grass, trash can too full, dark tunnel, gap in the fence, broken swing seat. The tutorial's scene (the wagon at the step) is dealt last and no slot reaches it, so its named-fix lines were dropped (never reachable).
- **Seesaw units.** J2.3 used "Bobbo 2 units, crate 5 units" with crates of 1–3 bricks, which cannot be drawn consistently. One hidden scale for the whole world: rider 4, brick 3. The lift, pivot and balance answers are the plan's (seat 3; spot 1; twice as heavy, half as far) with margins ≥ 1.
- **Down with crates.** Levels 3+ use two equal crates, so the "down" bank has 30 setups (≥ 18). Lift (4 setups), pivot (4) and balance (6) have fewer than 18 physical setups: the lesson ("farther out") allows few distinct configurations on a 3-seat tape. Each round still never repeats one.
- **Each rule list draws from four rules per project** (the plan listed three): bench back, roof posts, bridge braces, ramp planks, cover fit, swing baby seat, so levels 6–7 can show four.
- **Level 6 drops lift** (seven slots): lift is in levels 4–5 and in level 7's turn-taking slot; pivot carries the lever at level 6.
- **Helper voice.** All explanations and hints are Rumble's (the character on screen when they play); Brix says prompts, praise and the model lines.

## Integration notes (main agent)
- **Temporary stubs** in `packs/playground-build/index.ts` (clearly marked): topic `engr.machine`, skills `engr.design.problem` (3–8) and `engr.machine.roll-slide` (3–6), copied from J4. Delete them when block-builders is merged (it declares them; duplicates fail `checkRegistry`).
- Shared edits made on this branch, as the task allowed: `src/analytics/schema.ts` (`"playground-build": "pg"`); `packs/library-engr`: `engr.design.criteria` 5–10 with no prerequisites, `engr.design.iterate` 5–12 with `[criteria]`, and the library's ages 7–14 → **3–14** (J4; needed so `checkRegistry` accepts a 5–8 world; block-builders needs the identical line).
- Still for the main agent: e2e LIVE/FOG lists, Build Yard island art, a DECISIONS entry when the journey goes live. There is no separate pack registry index (packs are found by `import.meta.glob`).

## Sources (accessed 2026-12-18)
- S1 NGSS K-2-ETS1 Engineering Design, https://www.nextgenscience.org/node/1116 (K-2-ETS1-1/2/3 wording).
- S4 OpenStax *Physics*, 9.3 Simple Machines, https://openstax.org/books/physics/pages/9-3-simple-machines — re-read 2026-12-18: lever IMA = effort arm ÷ resistance arm; force over a greater distance; "count the number of ropes supporting the load. That is the IMA."
- S5 TeachEngineering, "Powerful Pulleys", https://www.teachengineering.org/lessons/cub_simple_lesson05 (a pulley changes the direction of a force; trading force for distance) — from the journey plan; not re-read here.
- S10 Smithsonian Learning Lab, 3-5-ETS1, https://learninglab.si.edu/standards/3-5-ETS1/1904 (criteria and constraints wording only).
- Carolina Knowledge Center, "The Problem with Pulleys" (a single fixed pulley has MA 1 and changes direction; two supporting ropes, half the force, twice the rope), https://knowledge.carolina.com/?p=101819 (accessed 2026-12-22, cited by the content review).
- NGSS K-PS2-2 and 2-PS1-2 (standards notes above), https://www.nextgenscience.org/pe/k-ps2-2-motion-and-stability-forces-and-interactions, https://www.nextgenscience.org/pe/2-ps1-2-matter-and-its-interactions (accessed 2026-12-22, cited by the content review).
- S11 Explain that Stuff, "How wheels work", https://explainthatstuff.com/howwheelswork.html — re-read 2026-12-18: "Dragging a load using a wheeled cart is far easier than dragging it on the ground"; rollers from tree trunks.

## Flagged for review
- Engineering educator: the seesaw, pivot and balance numbers; the slide derivation; "ropes only pull"; the two-rope "about half"; the push meter as hands.
- K–2 teachers: the "must / must not / only" wording of the 24 rules; whether "Must not wobble: 4 legs" reads as a list rule and not as a fact about three-legged stools.
- Early-years reviewer: the 15 scenes (each must show its problem clearly and nothing that another card names).
