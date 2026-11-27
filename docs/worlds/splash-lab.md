# Dabble's Splash Lab (`splash-lab`)

Ages 3–5 · Science library (`sci`, "Fizz Lab"), **first stop of the Science journey** ("Experiment like a scientist with Dabble") · world host **Dabble**, helper **Gloop** (wobbly, curious about wet and squishy things), cameo **Bobbo** (worried his boats will sink) · music `island` · analytics prefix `sl`.
Code: `src/games/splash-lab/`. Registry: `src/content/packs/splash-lab/`. Hands off to wonder-fair (pushes and materials at 5–8).

## Objective
"Child can predict and then test whether solid things float or sink, using what they are made of (not their size); see that a harder push makes the same boat go farther; choose a material that keeps rain out; and see that ice melts faster in sunshine than in shade, in the order frozen → dripping → puddle."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `sci.matter.float` | **new** (topic `sci.matter`, new in this pack) | Sink or Float (guess, spot, tubs), Parade Check float form | 0–7 | early-years science practice (predict, test, observe); no NGSS K PE covers floating, so this is a pre-K/K exploration skill |
| `sci.force.push-pull` | **spec** from docs/curriculum/science.md, registered here | Push the Boat (race, flag) | 1–7 | K-PS2-1 (different strengths of push, effect on motion) |
| `sci.matter.properties` | **spec**, registered here | Rain Hat Shop (hat, hats), Parade Check two-part form | 2–7 | 2-PS1-1 context (classify materials by an observable property: waterproof) |
| `sci.matter.heat` | **new** | Sunny Ice Pops (sun, melt) | 3–7 | K-PS3-1 (sunlight warms Earth's surface: compare sun and shade) |

Both spec skills are listed in the spec at ages 5–7; they are registered at 3–7 because this world is the first to teach them (the curriculum doc should be updated at integration). No prerequisites (nothing earlier teaches them; a prerequisite no world teaches would lock the journey's first stop in the daily planner). **Integration flag:** wonder-fair (5–8) may also want to register `sci.matter`, `sci.force.push-pull` and `sci.matter.properties`; only one pack may declare each id.

## Story (all voiced, all captioned)
Intro: "Splash! Welcome to Dabble's Splash Lab." · "Bobbo's boats are in the Puddle Parade today." · "But will they float? Will Bobbo stay dry in the rain?" · "Let's test it! Guess first, then splash and see." Between items (after 2, 4, 6): every test teaches us something new · the parade boats are lining up · nearly time for the Puddle Parade. Outro: "The Puddle Parade begins, and every boat floats!" · "Pitter-patter, here comes the rain. Bobbo stays nice and dry." · "You guessed, tested and looked closely. Here's your **Splash Scientist** sticker!" (a water drop wearing safety goggles).

## The experiment loop
Every item is a small experiment: **guess → test → see**. Whatever the child answers, the board runs the test (the thing drops into the tank, the boats glide, the rain falls on the hat, time passes in the sun, the boat is launched) and the result **stays on screen** while Gloop's hint plays. A wrong guess is a surprise, and Dabble's goggles fog up for a moment ("a surprise helps us learn"). The answer is never timed.

## Four inner games and the finale
Every exercise names its kind in `params.mode`. Index 0–6 of each band rotate through the level's kinds (the newest first); index 7 is the Parade Check (`closer: true`), so every round ends with it. Gloop explains each kind the first time it appears in a round (`helper.explainKey = innerGameKey`, D-044); the reversed questions ("which sinks?", "which stays frozen longer?") count as their own kind and are explained again.

| Game · kind | Scene | Interaction | Answer | Why |
|---|---|---|---|---|
| **Sink or Float · guess** | a thing hangs over the test tank | tap **Floats** (a ball on the water line) or **Sinks** (a ball on the bottom); the thing drops in | `choice`; the two outcome buttons keep their place (like Yes/No), the answer is float about half the time (unit-tested 30–70 % per level) | prediction before observation is the core of science at this age |
| **Sink or Float · spot** | 2–3 things on the bench beside the tank | tap the one that floats (from level 4 also "which sinks?"); it drops in | `choice`, options shuffled | contrasts things of different sizes and materials side by side |
| **Sink or Float · tubs** | a float tub and a sink tub (picture signs) | drag a thing onto a tub, or tap thing then tub (keyboard: Enter, Enter); tap a tub to take its last thing back; **Ready** | `match` thing → tub | sorting several things makes the rule (made of, not size) visible |
| **Push the Boat · race** | two identical boats in two lanes, a soft-push arrow and a hard-push arrow | tap the boat that will go farther; both boats glide and leave a trail | `choice` (which lane gets the hard push is random) | K-PS2-1: same object, different push strengths |
| **Push the Boat · flag** | one boat, a flag near / (in the middle) / far | tap a push (soft, (middle), hard: an arrow with 1–3 chevrons + word); the boat goes as far as that push sends it | `choice`; the buttons stay ordered soft → hard (a scale) and the flag moves, so the right button does (unit-tested every slot) | matching push strength to a distance; a too-soft push stops short, a too-hard one overshoots |
| **Rain Hat Shop · hat** | Bobbo under a little rain cloud; hats on the shop bench | tap a hat: it goes on Bobbo and the rain tests it (runs off, or soaks/drips and goes soggy) | `choice`, exactly one waterproof hat | picking a material for a job (2-PS1-1 context) |
| **Rain Hat Shop · hats** | four hats under the cloud | tap every hat that keeps him dry (1 or 2 do), then **Ready**; the rain tests the picks | `set` | "all that work" asks the child to judge each material, not just find one |
| **Sunny Ice Pops · sun** | two ice pops: one in sunshine, one under an umbrella (side random) | tap which melts first (from level 6 also "which stays frozen longer?"); time passes: the sunny one becomes a puddle, the shady one is still frozen | `choice` | K-PS3-1: sunlight warms things; the reversed question checks the idea, not the word "sun" |
| **Sunny Ice Pops · melt** | three spaces (first → next → last) and three mixed pictures | tap pictures into the spaces; **Undo** (arrow) takes the last one back; **Ready** | `sequence` | ordering a change over time (frozen → dripping → puddle) |
| **Parade Check** (finale) | the parade stream; boats on the bank (under a rain cloud from level 3) | tap the boat to launch; a stone boat sinks, a paper roof goes soggy | `choice` | brings the round together: levels 0–2 "which floats?" (wood / stone); levels 3–7 "floats **and** keeps Bobbo dry" (hull wood/stone × roof plastic/paper), 4 boats at level 7 |

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3, unit-tested from generated items) | Sink or Float | Push the Boat | Rain Hat Shop | Sunny Ice Pops | Finale |
|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand) · guess · spot | guess · spot 2 "floats?" · familiar things | — | — | — | which floats (2) |
| 1 | Push the Boat (race) | same | race | — | — | which floats (2) |
| 2 | Rain Hat Shop (2 hats) · big things (log, rock) and feather | + big log, big rock | race | hat 2 | — | which floats (2) |
| 3 | Ice Pops (melts first) · 3 hats · two-part finale | same | race | hat 3 | sun: melts first | floats and dry (3) |
| 4 | tubs (3 things) · flag (2 pushes) · "which sinks?" | tubs 3 · spot both ways | race · flag 2 | hat 3 | sun | floats and dry (3) |
| 5 | melt order · tap-all hats · spot with 3 things | tubs 3 · spot 3 | flag 2 | hat 3 · hats 4 | sun · melt | floats and dry (3) |
| 6 | flag with 3 pushes · "stays frozen longer" · 4 things in the tubs | tubs 4 | race · flag 3 | hats 4 | sun both ways · melt | floats and dry (3) |
| 7 | shiny-paper trap · 4-boat finale | tubs 4 · spot 3 | flag 3 | hat 3 · hats 4, each with shiny paper | sun both ways · melt | floats and dry (4) |

Progression: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3` (D-019 R0 between rounds). An all-first-try round climbs at most two bands (needed by the path U1 rule), so at most two new inner games arrive mid-round, each explained (unit-tested over every level × 20 seeds, together with ≤ 4 items of one kind per round and the finale last).

## Misconceptions → first-miss hints (diagnosed from the wrong answer; text unit-tested)
| Game | Wrong answer | Misconception | Gloop says |
|---|---|---|---|
| Sink or Float | big log called a sinker | "big things sink" | "Big things can float too! This log is wood, and wood floats." |
| Sink or Float | key / pebble / marble called a floater | "small things float" | "Small things can sink too! A key is metal, and metal sinks." (pebble: stone, marble: glass) |
| Sink or Float | anything else (spoon, rock, block, apple, leaf, cork, feather) | not yet using "made of" | a line per thing: "This spoon is made of metal. Metal sinks to the bottom." · "Surprise! Apples float. A surprise helps us learn!" |
| Push the Boat · race | the soft-push boat | "a soft push goes just as far" | "A soft push goes a little way. A hard push goes farther!" |
| Push the Boat · flag | weaker push than needed | — | "Too soft! The boat stopped before the flag. Try a harder push." (a harder push is always still available: tested) |
| Push the Boat · flag | stronger push than needed | "harder is always better" | "Too hard! The boat zoomed past the flag. Try a softer push." |
| Rain Hat Shop | paper / wool | material soaks water | "Paper soaks up rain and goes soggy…" · "Rain soaks right into wool…" |
| Rain Hat Shop | straw | gaps let water through | "Rain drips through the gaps in straw. Find a hat with no gaps." |
| Rain Hat Shop | shiny sparkly paper (level 7) | "shiny means waterproof" | "Shiny doesn't mean waterproof! Sparkly paper still gets soggy." |
| Rain Hat Shop · hats | a dry hat missed, no wrong pick | stopped at one | "One more hat keeps the rain out. Look again!" |
| Ice Pops · sun | shade, for "melts first" | "ice melts the same anywhere" | "Sunshine is warm. Which ice pop is in the warm sun?" |
| Ice Pops · sun | sun, for "stays frozen longer" | same, reversed | "Shade is cooler than sunshine. Which ice pop is in the shade?" |
| Ice Pops · melt | puddle → drip → frozen | backwards | "Ice pops start frozen and hard. Which one is still frozen?" |
| Ice Pops · melt | frozen, puddle, drip | middle swapped | "First it drips a little. Then it makes a puddle." |
| Ice Pops · melt | other starts | where to begin | "What comes first? Find the hard, frozen ice pop." |
| Parade Check | stone boat (float form, or stone + plastic roof) | ignored the hull | "Stone sinks! Which boat is made of wood?" / "That roof keeps Bobbo dry, but stone sinks! Find a wooden boat." |
| Parade Check | wood + paper roof | checked only one thing | "That boat floats, but a paper roof gets soggy. Find a plastic roof!" |
| Parade Check | stone + paper | neither | "Stone sinks, and paper gets soggy. Find wood and plastic!" |

Each hint line belongs to one inner game only (unit-tested). Second miss: the answer glows (halo pulse, never a size change) and Dabble says "Watch Dabble's test. Then you try!"; tubs post each thing for the child, tap-all hats light each dry hat, melt fills each space; then Ready glows ("Your turn! Press the glowing one."). Two-option kinds (guess, spot with 2, race, sun, hat with 2, float finale) cannot reach a second miss: the first miss greys the wrong one and the test result is already on screen. Praise names the process only ("You guessed, then tested", "You checked two things").

## Accuracy and safety notes
- **Only solid things with clear-cut results in plain fresh water:** floaters wooden block, big wooden log, apple, leaf, cork, feather; sinkers metal spoon, metal key, little pebble, glass marble, big rock. Left out on purpose: rubber duck and balls (float because they are hollow, which would teach "rubber floats"), paper clips and coins (can float on surface tension), salt water, anything hollow. The parade boats are drawn as solid wooden or solid stone blocks (no hollow hulls).
- **"It's made of wood, and wood floats" is a labelled simplification** (density comes later, in wonder-fair / coaster-park). The game never says "light things float" or "heavy things sink" (unit-tested).
- Pushes: same boat, same calm water; the boat stops because the water slows it (not stated). Distances are relative (no units).
- Rain hats: plastic and rubber keep rain out; paper (also shiny paper) and wool soak it up; straw lets it through its gaps.
- Ice: on a warm day both ice pops melt in the end; the test shows which goes first. The shady one is drawn still frozen at the moment the sunny one is a puddle (simplified).
- **Virtual only** (science house rule): no heat, no handling of anything hot. **Grown-ups:** the parent description ends "Trying it at home? Water play needs a grown-up right there the whole time." (Public game-page copy in src/site/content/games.ts is not part of this branch; add the same safety line there at integration.)

## Accessibility
Pre-readers: every prompt, explanation, hint and praise is spoken and captioned; answers are pictures (outcome pictograms, things, arrows with chevrons, hats, pops, boats) with a short word under the outcome/push buttons for grown-ups. Targets ≥ 64 px (e2e-checked at five viewports in every kind, at the start, during the helper, after it and with the model). Real `<button>`s with action names; test results are in the buttons' accessible names ("tested: it sinks to the bottom") and in an always-mounted polite live region; no hidden answer in sr-only text before a test. Keyboard: Enter/Space everywhere; tubs move focus to the first tub after a pick-up; after a miss focus moves off the greyed answer to one that still works (or Ready); Enter works on the glowing model. Drag only in tubs, with tap-tap and keyboard alternatives. Reduced motion: no loops, things jump straight to their test position, the model is a dashed gold outline (not the focus ring). Icon-only Undo is named in Gloop's explanation and the idle line.

## Review flags
- Library `sci` ages are still [5, 14]: the registry test fails ("splash-lab 3–5 outside library sci") until the library is widened at integration.
- Clip coverage: the 92 `sl.*` lines (102 clips: the guess prompt has 11 variants) need Kokoro rendering.
- Possible id collision with wonder-fair (`sci.matter`, `sci.force.push-pull`, `sci.matter.properties`).
- Not built from the plan: "the tub fills with tested toys through the round" (the round's stars already show progress; a per-round shelf of tested things would be a nice follow-up).
- Playtest hypotheses (not evidence): whether 3-year-olds read the float/sink pictograms without help; whether the 2-push flag at level 4 is too easy after the race.
