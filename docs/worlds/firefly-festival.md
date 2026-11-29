# Toggle's Firefly Festival (`firefly-festival`, ages 10–12, prefix `ff`)

The middle stop of the Coding journey ("Learn to code with Toggle": Toybox Robots 3–5 → Garden Path 5–10 → **Firefly
Festival 10–12** → Arcade Workshop 12–14). Library `cs` (Code Garden), host Toggle, helper Fenn (a debugging fox with a
magnifier), cameo Rumble (owner of the fruit stall). Plan: `JOURNEYS_PLAN.md` §2 C2. Status: built, awaiting review.

## Story
Tonight is the Firefly Festival in the Code Garden. The fireflies, Rumble's fruit sorter and the gate counter all run on
Toggle's code, and Fenn hunts bugs ("the code kind!"). One fact line: *fireflies are beetles, not flies; they make their
own light to signal to each other* (`ff.story.3`; the art draws a beetle: wing covers, an orange shield behind the head,
a glowing tail lantern). Between items: lanterns glow, visitors queue, "one last check". The outro is a **light show**:
every dance the child got running this round blinks again in the night sky (`story.tsx` `showReel`), then the
**Festival Coder** sticker.

## How programs are checked (every answer is run)
`logic.ts` holds five tiny block languages and their interpreters: Dance (`repeat n [body]` of yellow / green / dark
beats), Events (one script per firefly: a hat + "light up"), Sorter (`if / else-if / else` on colour or weight), Lanterns
(binary rows, run-length rows that start with a dark run) and Counter (`set`, `change by`, `if v = k` on gate events).
The generator computes every answer by running the intended program. For built programs (count, build, fix, wire, rules)
the answer is a `match` of the run's **trace** (each beat · each cue step · each test fruit) plus the **program** itself
(program items accept every value). The board runs the child's program on screen (beats blink, fireflies light, fruit
drop into crates) and submits trace + program, so *any program that performs right passes*, a wrong run is always
submittable (match answers grey nothing out), and the diagnosis reads the program the child really built. No engine
change was needed.

## Inner games (five + finale)
| Game | Forms | Interaction | Skill |
|---|---|---|---|
| Firefly Dance | `count` set the repeat count (− / +) · `predict` which pattern will this program make (3 strips) · `build` fill the body slots (tap / drag Yellow, Green, Dark) and the count · `fix` one bug in Toggle's program (count or a body block) | match (run) / choice | `cs.loop.repeat`; `fix` → `cs.loop.debug` |
| When Tapped | `listen` something happens → tap every firefly that lights (set, 3 fireflies) · `order` two events → in what order do they light (3 options) · `wire` put event hats on 2–3 fireflies so the show follows the cue card (tap a hat then a firefly, or drag) | set / choice / match (run) | `cs.cond.events` |
| Fruit Sorter | `route` if / else rule + one fruit → which crate (Left, Right, *Both crates*) · `elif` if / else-if / else, three crates · `rules` fill the rule slots for the goal card and run 4 test fruit (else-if rules at level 8) | choice / match (run) | `cs.cond.if-else` |
| Pixel Lanterns | `decode` light a 4×4 (level 8: 5×5) lantern from rows of 1s and 0s · `rle` light a 5×5 lantern from run-length codes · `encode` which code makes row n (3–4 options) | set / choice | `cs.data.encode` |
| Gate Counter | `tally` set + change by 1 or 2 · `reset` if visitors = k: lanterns + 1, visitors back to 0 · `formula` total set from visitors, then visitors changes (keypad 0–99) | number | `cs.var.counter` |
| Finale | `show` (levels 0–2, Opening Show) which of three programs makes the cue card's dance · `ptest` Bug Patrol: the sorter passes 3 of 4 tests — which test catches the bug (or *None: it works*) · `pfix` which of three fixes passes every test (the right fix is the one that sorts **every** fruit like the goal card; the other two each fail a test) | choice | `show` → `cs.loop.repeat`; `ptest`, `pfix` → `cs.debug.test` |

## Level table (rotation of the 7 regular slots; slot 8 is the finale)
| Lv | forms | new ideas | parameters |
|---|---|---|---|
| 0 | `count` `predict` · finale `show` | tutorial (pointing hand on +), set the count, read a program, the Opening Show | bodies [Y D], [G D]; repeat 2–4 |
| 1 | `build` `listen` `count` `listen` `predict` `listen` `build` · finale `show` | build the body; When Tapped: listen | 2-block bodies; 3 fireflies, distinct hats |
| 2 | `route` `build` `listen` `predict` `route` `count` `listen` · finale `show` | Fruit Sorter: route (if / else) | 2–3-block bodies; conditions: colour, over 100 g |
| 3 | `tally` `route` `listen` `build` `tally` `route` `predict` · finale `ptest` | Gate Counter: tally; Bug Patrol: which test; two scripts may share a hat (every odd listen slot) | repeat 2–5; + over 50 / 150 g; 3–7 openings |
| 4 | `decode` `wire` `tally` `route` `build` `listen` `decode` · finale `ptest` | Pixel Lanterns (binary 4×4); wire hats; "100 g or more" vs "more than 100 g" (boundary bugs) | wire: 2 fireflies, 2 cues; 4–9 openings |
| 5 | `rules` `reset` `fix` `decode` `wire` `route` `tally` · finale `ptest` | build if / else rules; reset with if; fix a dance | reset k = 3–5 |
| 6 | `rle` `elif` `order` `rules` `reset` `fix` `wire` · finale `ptest` | run-length decode; else-if routing; event order | 5×5 run-length lanterns; 3 crates |
| 7 | `encode` `formula` `rle` `elif` `order` `reset` `rules` · finale `ptest` `pfix` | encode a row; value vs formula; Bug Patrol fix | formula: + b or × 2 / × 3, 1–3 openings |
| 8 | `decode` `wire` `rules` `formula` `encode` `order` `fix` · finale `ptest` `pfix` | else-if rules (and rule-order bugs in Bug Patrol); more pieces: 5×5 binary lanterns, three-firefly wiring | repeat 3–5 |

`stepUpAfter: 3`: an all-first-try round climbs at most two bands, so at most two new inner games arrive mid-round
(unit-tested), and Fenn explains every form the first time it appears in a round **with that form's own line**
(`helper.explainKey` is the form; else-if rules are their own idea). When an item uses "100 g or more" (route, else-if,
rules, Bug Patrol), the form's line has an edge variant (`ff.help.<form>.ormore`) that also explains it (unit-tested
over 20 seeds × 9 levels). `IDEAS` in the generator lists each level's new ideas (tested). ≤ 4 items of one inner game per round from level 1; level 0 is one inner game with two item types.

## Skills and standards (aligned with; codes copied from `docs/curriculum/computer-science.md` §2)
| skill | ages | objective (child can…) | aligned with |
|---|---|---|---|
| `cs.loop.repeat` | 7–9 | use repeat N to shorten a program | 1A-AP-10, E2-ALG-PS-01, E2-PRO-PD-04 |
| `cs.loop.debug` | 8–10 | fix wrong repeat counts and bodies | E2-PRO-TR-07, 1A-AP-14, 1B-AP-15 |
| `cs.cond.events` | 7–9 | start actions when an event happens | E2-ALG-PS-01, 1B-AP-10 |
| `cs.cond.if-else` | 8–10 | choose actions with if/else on a sensed value | E3-ALG-PS-01, 1B-AP-10 |
| `cs.debug.test` | 9–10 | pick test cases that reveal a bug | 1B-AP-15, MS-ALG-PS-03 |
| `cs.data.encode` | 7–10 | represent a picture with numbers and decode it back | 1A-AP-09 |
| `cs.var.counter` | 10–12 | use a variable to count or keep score | E5-ALG-PS-01, 2-AP-11, MS-ALG-PS-01 |

The spec skills are registered as written (ids, ages) in `packs/firefly-festival`. Several are rated below 10–12 in the
curriculum; at this world they are practised at a 10–12 level (two-event order, else-if, boundary tests, run-length
codes, value vs formula). Prerequisites: `cs.cond.events` → `cs.loop.debug` (plan), `cs.cond.if-else` → events,
`cs.debug.test` → if-else, `cs.var.counter` → `cs.loop.repeat`; all of them are taught in this world, so nothing outside
gates a child who starts here (unit-tested: a new 9–11 and 12–14 child's day opens the world; the path starts here at
11 and 12).

## Misconceptions → first-miss hints (Fenn; second miss = worked model on the board)
| misconception | detected from | hint (line id) |
|---|---|---|
| repeat 3 runs 4 times / one round short | a working body with count n ± 1 (count, build, fix), or that option (predict, show) | `ff.hint.count.extra`, `.short`, `ff.hint.predict.extra`, `ff.hint.show.extra` |
| the count is the number of beats | count = every beat on the card | `ff.hint.count.beats` |
| only the first block repeats | the "first block × n, rest once" pattern | `ff.hint.predict.first` |
| fixing the wrong part | count changed when the body was the bug (and back) | `ff.hint.fix.fixcount`, `.fixbody` |
| events run in screen order / every script runs | picked the top firefly or all of them; the screen-order option; "show starts" hats everywhere | `ff.hint.listen.top`, `.all`, `ff.hint.order.screen`, `.all`, `ff.hint.wire.start` |
| a shared hat runs once | left out the second firefly with that hat | `ff.hint.listen.missed` |
| "when this firefly is tapped" hears any tap | tap hat on a firefly that answers another event | `ff.hint.wire.tapme` |
| `if` runs both branches | "Both crates" | `ff.hint.route.both` |
| the last true rule wins | else-if crate when the first rule also holds | `ff.hint.elif.lastmatch` |
| swapped / identical branches; rule order | rule program read from the submission | `ff.hint.rules.swap`, `.same`, `.order` |
| one passing test proves it works | "None: it works"; a fix that breaks another test | `ff.hint.ptest.nobug`, `ff.hint.pfix.breaks` |
| numbers only mean amounts | lit cells = inverted, mirrored, packed from the left, every row full; codes = count only, no leading 0 | `ff.hint.decode.*`, `ff.hint.rle.*`, `ff.hint.encode.*` |
| a variable stores a formula | total recomputed with the new visitors | `ff.hint.formula.formula` |
| the reset never runs / forgot the start value | typed n (no reset), the other variable, k; step × n; for lantern questions: every opening counted as a lantern, or 0 | `ff.hint.reset.*` (lantern questions: `ff.hint.reset.lanterns.atk`, `.lanterns.noreset`), `ff.hint.tally.*`, `ff.hint.formula.start` |

Hints are written per form (the dance's count hints are shared by count / build / fix only, where the − / + buttons exist
in every case) and unit-tested by their text. Praise names the step taken ("You traced the tests and found the one that
fails"); after a miss: "…ran it again" (programs) or "…checked it again" (other items); after the worked model: "You
followed the worked example step by step".

## Accuracy notes
- Fireflies are beetles (family Lampyridae) that make light with a chemical reaction in the abdomen; the story says so
  and the art draws a beetle. The festival's blink "dances" are fictional programs, not real firefly signals.
- Fruit weights are rounded typical values for one piece, tagged on every fruit (cherry 10 g … mango 200 g); real fruit
  vary. Lemon = exactly 100 g so boundary tests ("more than" vs "or more") are clear-cut.
- Run-length codes always start with a dark run (0 when the row starts lit): stated on every lantern board, also on short
  landscape screens.
- Beats are never colour alone: yellow = star, green = diamond, dark = ring (cue card, run strip, pattern options, blocks).
- "Set" stores the value at that moment: true of the block languages children meet (and of Python assignment).
- Event scripts: every script whose hat matches runs; their order on screen does not matter (as in block editors).
  Simplification: the fireflies that answer one event are shown lighting at the same moment.
- CSTA codes only from `computer-science.md` §2 (re-checked; a unit test compares this table with it).

## Accessibility and layout
Every control is a real `<button>` with an action-describing label (state in the name: "Marked: lights up", "checked:
right", "greyed out"); diagrams have aria-labels carrying the givens (cue card beats, rules, test fruit, codes, scripts);
live regions are always mounted. Keyboard: every inner game is playable with Tab + Enter; picking a hat moves focus to the
fireflies; after a miss focus goes to Run / Check or the glowing model control, never a digit key; digits and Backspace
also type on the counter. Drag (blocks → body slots, hats → fireflies) always has tap-tap and keyboard alternatives.
Reduced motion: runs complete at once, no halos or twinkles. Targets ≥ 44 px (ages 10–12). Layout: scene and code stack in
tall boxes and sit side by side in wide ones; tight heights hide titles and the firefly sky.

## Review flags
- Path placement: fixed in the engine (D-047, centre tie-break), so a 10-year-old now starts the Coding path here.
- Spec skill ages (events 7–9, if-else 8–10, test 9–10) are older than the curriculum ratings; the plan keeps them.
- Clips: 160 voice ids, 202 clips. Rendered (6db6bdf) except the 12 ids added after review: `ff.help.{route,elif,rules,rules.elif,ptest,pfix}.ormore`,
  `ff.hint.reset.lanterns.atk`, `ff.hint.reset.lanterns.noreset`, `ff.hint.formula.start`, `ff.hint.ptest.nobug` (replaces `.none`), `ff.praise.checked`,
  `ff.praise.model`. `ff.help.ormore` and `ff.hint.ptest.none` were removed.
- Shared ids: this pack is the single declaration of `cs.cond`, `cs.data`, `cs.var` and their skills (Arcade Workshop declares
  none of them); its planned prerequisites can point here.
