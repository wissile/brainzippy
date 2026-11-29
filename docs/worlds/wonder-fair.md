# Dabble's Wonder Fair (`wonder-fair`)

Ages 5–8 · Science library (`sci`, "Fizz Lab"), **second stop of the Science journey** (after Splash Lab 3–5, before Rocket Lab 8–12) · host **Dabble**, helper **Rumble** (does the pushes, explains each stall), cameo **Zuzu** (plays the drums) · music `fizz-lab-b` (journey theme, D-050) · analytics prefix `wf`.
Code: `src/games/wonder-fair/`. Registry: `src/content/packs/wonder-fair/`. Plan: JOURNEYS_PLAN §1 "S2".

## Objective
"Child can predict and test everyday science: a bigger push or a higher ramp makes a bigger change and a heavier thing needs a bigger push; sound comes from something shaking, and size, thickness, length and tightness change how high it sounds; a shadow forms where light is blocked, on the far side from the light, and materials let all, some or no light through; melting and freezing can be undone but cooking can't; magnets pull iron and steel but not every metal; and, in the finale, find the one change that made the difference between two tests."

| Skill | Status (pack) | Stall | Levels (0-based) | Aligned with (re-check in validation) |
|---|---|---|---|---|
| `sci.force.push-pull` (topic `sci.force`) | spec, registered here | Ramp Racers | 0–8 | K-PS2-1 (pushes of different strength or direction) |
| `sci.wave.sound` (new topic `sci.wave`) | spec, registered here, ages widened to 5–8 | Drum & String Stall | 1–8 | 1-PS4-1 (vibrating materials make sound); pitch is an extension (labelled) |
| `sci.wave.light` (topic `sci.wave`) | **new** (ages 6–8) | Shadow Theatre | 2–8 | 1-PS4-3 (materials in the path of a beam of light) |
| `sci.matter.reversible` (new topic `sci.matter`) | spec, registered here | Ice-Lolly Freezer | 3–8 | 2-PS1-4 (some changes can be reversed, some cannot) |
| `sci.elec.magnet-materials` (new topic `sci.elec`) | **new** (ages 7–9); narrower than the curriculum's `sci.elec.magnet` (attraction and repulsion), which stays free for a poles world and should list this one as a prerequisite | Magnet Fishing | 5–8 (a 7–8 stretch) | 3-PS2-3 context (which objects a magnet attracts) |

The Golden Ticket credits the skill of the stall its two tests come from. Prerequisites: none (see "Integration notes").

## Story (all voiced, all captioned)
Intro: "Toot toot! Dabble's Wonder Fair has rolled onto the island." · "But the stalls are dark. Each one needs a science puzzle solved." · "Rumble rolled in the ramps. Zuzu brought her biggest drum!" · "Predict, test and watch. Let's light up the fair!" Between items (after 2, 4, 6): a stall lights up · half the fair is glowing · one more, then the Golden Ticket. Outro: "Every stall is glowing. The Wonder Fair is open!" · "You predicted, tested and looked closely, just like a scientist." · "Here's your **Golden Ticket** sticker!"

## Five stalls and the finale
Every item names its form in `params.mode`. Ramp Racers lanes carry number badges (they stack or sit side by side). The stall's striped awning (name on it) sits in a reserved strip above the board, never over it (hidden on short boards). Index 0–6 of each band rotate through the level's forms (the newest first); index 7 is the Golden Ticket (`closer: true`, R5a), so **every round ends with the ticket**. Each stall is **predict → test → watch**: after a right answer (and as the worked model after a second miss) the test runs on the board.

| Stall · form | Scene | Interaction | Answer | Why this interaction |
|---|---|---|---|---|
| **Ramp Racers** · push | 2–3 lanes; same wagon, Rumble's push arrows short / medium / long | tap the lane | `choice` | K-PS2-1's core comparison; arrow length = push size, so it is visual |
| · ramp | same car on ramps of three heights | tap the lane | `choice` | a higher start gives more speed at the bottom |
| · mass | the same push; empty wagon, one sandbag, three sandbags | tap the lane | `choice` | targets "heavy things roll farther by themselves" |
| · needs | every wagon must reach the flag; push arrows hidden (?) | which needs the bigger push? | `choice` | the plan's "heavier wagon needs a bigger push", asked directly |
| **Drum & String Stall** · vibrate | drum, rubber band on a box, bell; one shakes (wiggle lines, wobble) | which is making a sound? | `choice` | 1-PS4-1: sound ↔ vibration, seen not heard |
| · source | Zuzu plays an instrument; the shaking part vs Zuzu's ear | where does the sound start? | `choice` (2) | targets "sound comes from the ear" |
| · pitch | two drums (small / big), bands (thin / thick, tight / loose) or chimes (short / long) | which makes the higher (lower) sound? | `choice` (2) | pitch shown by size / thickness / length / tightness; once tested, notes are drawn high or low and two optional tones play |
| · chimes | 3–4 hanging chimes; a rack labelled low → high | tap (or drag) them in order; Undo (arrow) takes one back; Ready | `sequence` | seriation by length = pitch order |
| **Shadow Theatre** · shadow | torch, puppet (bunny, cat, bird, fish), blank screen | which is the shadow? dark same shape / coloured mirror picture / another puppet's shape | `choice` (3) | targets "a shadow is a reflection" and shape |
| · side | wall seen from the front, puppet in the middle, torch at left or right | tap the wall left or right of the puppet | `choice` (2) | light travels in straight lines: the shadow is on the far side |
| · screens | 3–4 materials; boxes "see-through / some light / no light" (beam pictures) | drag or tap-tap into boxes; Ready | `match` (3 bins) | 1-PS4-3's three-way classification with clear-cut examples |
| **Ice-Lolly Freezer** · undo | change cards before → after (ice → water, juice → lolly, chocolate → melted, butter → melted, water → ice; bread → toast, egg → cooked, batter → cake, kernels → popcorn) | which can (from L7 also: can't) be changed back? | `choice` (2–3) | 2-PS1-4 |
| · sort | 4 change cards; boxes "can change back / can't change back" | drag or tap-tap; Ready | `match` (2 bins) | same idea, all at once |
| · refreeze | a melted lolly going back in the freezer, or melted chocolate cooling | what happens? set again / still runny / all gone | `choice` (3) | targets "melted ice is gone" |
| **Magnet Fishing** · magnet | three things, one iron/steel, one aluminium or copper, one non-metal; material on each label | which will the magnet pick up? | `choice` (3) | targets "magnets attract all metals" |
| · fishing | 5–6 things (2–3 iron/steel, 1–2 other metals) | tap all, then Fish | `set` | the full judgement, with partial-credit marking |
| **Golden Ticket** (finale) | two tests tagged 1 and 2 (stacked, or side by side on wide short boards) from an unlocked stall, results drawn; the prompt names the test by its tag | which change made the difference? picture chips in the tray | `choice` (3) | fair-test reasoning: from L5 the colours differ too, so the child must use what the stall taught, not spot a difference |

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3) | Forms (rotation) | Parameters |
|---|---|---|---|
| 0 | tutorial; push size; ramp height (+ the ticket) | push ramp | 2 lanes (extremes); ticket: push / ramp, one difference |
| 1 | Drum Stall: what is shaking; where sound starts | vibrate source push ramp | 3 instruments |
| 2 | Shadow Theatre: shadow shape; the same push on heavier wagons | shadow mass vibrate push source ramp | |
| 3 | Freezer: can it change back?; pitch from size and length | undo pitch shadow ramp mass vibrate push | **3 lanes**; undo 3 cards |
| 4 | shadow side; freezer sorting (4 cards); pitch from thickness | side sort pitch undo shadow mass source | ticket + drum, freezer, shadow |
| 5 | Magnet Fishing (pick one); light screens (3); ticket with a second, irrelevant difference (colour) | magnet screens side pitch sort push vibrate | ticket colours differ too |
| 6 | magnet: pick them all (5 things); chimes low → high (3); which wagon needs the bigger push | fishing chimes needs screens magnet pitch undo | ticket + magnet |
| 7 | refreeze ("melted is not gone"); reverse questions (which is **lower**, which **can't**); pitch from tightness | refreeze pitch undo fishing chimes side needs | |
| 8 | traps: a hard pluck on the lower band ("louder = higher"); a big still instrument beside a small sounding one | pitch vibrate chimes fishing screens sort refreeze | 4 chimes, 6 things, 4 screens |

Bigger sets (lanes, cards, things) are not counted as new ideas. Level 0's tutorial: two identical wagons, a soft and a hard push; the runner's pointing hand rests on the hard-push lane; once answered, the wagons roll. **Pacing:** `stepUpAfter` 3, so an all-first-try round climbs at most two bands (after items 3 and 6) and meets at most two new stalls; Rumble explains every form the first time it appears in a round (`helper.explainKey`, D-044). Both are unit-tested, and a first-try round still reaches level + 3 (path U1 rule). **No answer is ever timed.**

## Misconceptions → diagnosed first-miss hint (Rumble) → board help
The first miss gets a line chosen from the wrong answer (`logic.ts`, unit-tested on the hint *text*); the board greys the wrong pick (or keeps right cards with a tick and sends wrong ones back). The second miss runs the test as a worked model (wagons roll, notes appear, the shadow appears, the magnet lifts the steel things, cards go to their boxes, the cause pulses in both tickets), then a line naming the control to press: "Press the glowing one" (pictures), "Press Ready to check" (chimes, sorting) or "Press Fish to test it" (errorless). After a miss, praise is about using the hint ("You used the hint and tested it…"), never "you compared…".

**No two-answer items (review S1).** Every pick-one item has at least three answers, so a first miss always leaves a real choice and the worked model can be reached. Where a test compares two things, the third answer is the misconception itself, answered in the tray and never right: "The same" (two lanes: a soft push, a low ramp or a load makes no difference), "Same sound" (pitch), "No shadow" (shadow side). Zuzu's hand is the third picture in *source*; *vibrate* shows three instruments and *undo* three cards at every level. Every plausible wrong answer is submittable.

| Form | Wrong answer | Misconception | Hint |
|---|---|---|---|
| push | a smaller push | "a soft push goes just as far" | "A bigger push makes a bigger change. Find the biggest push arrow." |
| ramp | a lower ramp | height doesn't matter | "A higher ramp gives the car more speed, so it rolls farther." |
| mass | a loaded wagon | heavier things roll farther by themselves | "Heavy wagons don't roll farther by themselves. The same push moves them less." |
| needs | a lighter wagon | weight doesn't change the push needed | "A heavier wagon is harder to move. It needs a bigger push." |
| vibrate | a still instrument · (L8) the big still one | sound without vibration; big = sounding | "That one is still. Sound comes from something shaking…" · "Big things only make a sound when they shake…" |
| source | Zuzu's ear | sound comes from the ear | "Ears hear sounds, but they don't make them. What is shaking?" |
| pitch | the other one | per property and question (8 lines), e.g. thick/higher | "Thin bands shake faster, so they sound higher." · lower: "Thick bands shake more slowly, so they sound lower." |
| pitch (L8) | the hard-plucked lower band | louder = higher | "A hard pluck makes a sound louder, not higher. Look at the bands." |
| chimes | short → long · middle swapped · other | short = low; neighbour-only comparison | "Long chimes sound low. Start with the longest one." · "Check the middle…" · "Lowest first! Find the longest chime…" |
| shadow | the coloured mirror · another shape | a shadow is a reflection; shape changes | "A shadow isn't a picture. It's dark, where the light is blocked." · "A shadow has the same shape as the thing blocking the light." |
| side | the torch side | shadow next to the light | "The puppet blocks the light, so its shadow falls on the far side." |
| screens | by the first misplaced card's true box | clear ≠ through; translucent ≠ opaque | "Clear things, like glass…" · "Tissue, wax paper and frosted glass let some light through…" · "Card, wood, books and metal block the light." |
| undo / sort | toast, egg, cake or popcorn as "can change back" · melting as "can't" | cooking is reversible; melted is gone | "Toasting, baking and popping make something new. They can't change back." (simplification: "cooking" here = toasting, baking, frying, popping) · "Melting and freezing can be changed back…" |
| push · ramp · mass (2 lanes) | "The same" | a soft push / a low ramp / a load makes no difference | "A bigger push makes a bigger change, so they won't go the same." · "A higher ramp gives more speed…" · "The same push moves a heavy wagon less…" |
| pitch | "Same sound" | how it is made doesn't change the sound | one line per property, e.g. "Different sizes make different sounds. Compare the drums again!" |
| side | "No shadow" | no shadow indoors / from a torch | "The puppet blocks the light, so there is always a shadow. Which side?" |
| source | Zuzu's hand | the hand makes the sound | "The hand starts it moving, but the sound comes from what shakes." |
| refreeze | all gone · still runny (juice / chocolate: 4 lines) | melted ice is gone | "Melted juice isn't gone. It's still there, just runny." · "In the cold freezer, runny juice freezes hard again." |
| magnet / fishing | aluminium or copper · a non-metal · (set) a steel thing left out | magnets attract all metals | "Magnets pull iron and steel, not every metal…" · "Magnets don't pull wood, plastic, glass or rubber…" · "Nearly! Find every iron or steel thing, then fish again." (only when every pick was right, so they stay picked and Fish stays live) |
| ticket | colour when colours differ · something that is the same | any difference is the cause | "The colours are different, but colour doesn't change the result." · "Look again. That's the same in both tests…" |

**Golden Ticket wording (review S2).** Levels 0–4 change one thing: "Scientists change one thing at a time. Find what's different!" and praise "…That's a fair test!". From level 5 two things differ (the cause and colour), so the explanation is "Two things are different. Which one really changes the result?" and the praise "You worked out which change mattered. Colour didn't!"; neither calls it a fair test. A ticket's stall is always one the child has met (review S3): shadow, drum and freezer tests from level 4, magnets from level 6 (unit-tested by simulating first-try, second-try and struggling rounds).

## Accuracy and safety notes
- **Ramps and pushes:** distances are illustrative (labelled nowhere as measurements). Mass is compared only with a push on flat ground, never on a ramp release (where light and heavy cars roll about the same, ignoring friction). Two-lane items use the extremes (soft vs hard, empty vs three sandbags) so outcomes are clear-cut.
- **Sound:** "higher pitch = smaller / thinner / shorter / tighter" holds for the same kind of instrument and material; we only compare like with like. "Thin bands shake faster" is the reason given; loudness = how hard it is hit or plucked (bigger wiggles), kept separate from pitch. The game is fully playable muted: vibration is drawn (wiggle lines, several band lines), pitch is shown by the object and, once tested, by notes drawn high or low; the two optional tones only add to it.
- **Light:** clear-cut materials only: clear glass, clear plastic wrap, clear plastic bottle (through); tissue paper, wax paper, frosted glass (some); cardboard, wooden board, book, metal tray (none). A clear puppet makes "hardly any shadow" (not "no shadow"). Shadows: same shape, dark, no colour, on the far side from the light.
- **Reversible changes:** melted chocolate sets again when cooled, "in a new shape" (labelled in the picture's description); cooking examples are pictures of results only, never instructions (no heat, flames or kitchen steps in the game).
- **Magnets:** iron and steel things only as "pulled" (steel paper clip, steel nut, iron nail, steel bolt, steel safety pin; **no spoon**: stainless-steel cutlery is often not magnetic); aluminium (can, foil) and copper (wire) as metals that are not; wood, plastic, glass, rubber. **No coins** (many coins aren't attracted, which would confuse the Money journey) and no keys (often brass). Materials are on labels because they can't be told apart by eye, and Dabble reads the labels aloud once the prompt and explanation are over (and again when a thing is picked), so pre-readers can answer; captions show them when muted. "Magnets pull iron and steel" is a simplification (nickel and cobalt are left out).
- **Golden Ticket:** the magnet ticket tags its clips "steel" / "aluminium" (a material can't be seen); every other cause is visible.
- **Parent card (grown-ups page / parentDescription):** all experiments are on screen; small magnets are a swallowing hazard, so real magnet play needs a grown-up right there.

## Accessibility
Tap, keyboard (Tab + Enter; picking a card moves focus to the boxes, placing moves to the next card or Ready; after a miss focus moves off a greyed-out card; Enter works in the worked model) and drag (chimes, sorting) with tap-tap alternatives. Every control is a `<button>` with an action-describing `aria-label` that carries its state ("greyed out", "checked: right", "glowing: press this one"); diagrams' labels carry the givens (push sizes, ramp heights, loads, materials); hidden results appear in labels and the always-mounted live region only after the test. Targets ≥ 64 px. Reduced motion: no wobble, rolling or pulsing; the model gets a dashed outline; results jump to their end state.

## Changes from the plan (JOURNEYS_PLAN §1 S2)
- **Drum Stall:** the plan's "match sound → source" needs hearing, so it would not be playable muted. It became *where does the sound start* (shaking part vs ear, the plan's "sound comes from the ear" misconception) and a **chimes low → high** sequence (pitch by length, all visual).
- **Ramp Racers:** added *needs* ("which needs the bigger push?") as its own form, and kept mass comparisons on flat ground only (accuracy, above).
- **Golden Ticket:** "result plus why" became a fair-test choice: two drawn tests and picture "reason" chips; from level 5 an irrelevant difference (colour) is added so it is not spot-the-difference.
- **Unlocks:** Magnet Fishing arrives at level 5 (screen "Level 6"), which satisfies both "L5 +Magnet" and "L6+ only" in the plan; the finale runs at every level (a closer is needed in every band), with Ramp Racers tests until the Drum Stall and Freezer join it at level 3.
- **Level 8** added for the two traps (loud pluck, big still instrument), so no level carries more than three new ideas.

## Integration notes (main agent)
- `sci.force.push-pull` → prerequisite of `sci.force.balanced` (rocket-lab), as planned.
- `sci.matter.properties` (Splash Lab, if it registers it) → prerequisite of `sci.matter.reversible` (curriculum table).
- Shared ids: this pack declares `sci.force.push-pull` and the `sci.matter` topic. If Splash Lab merges first with the same ids, keep one declaration (plan §9.6: the lower-age pack) and drop them here.
- Voice: ~110 `wf.*` ids (~135 clips with variants) to render with Kokoro.

## Flagged for review
1. Magnets are taught from level 5 as a 7–8 stretch, under the new `sci.elec.magnet-materials` (7–9); the science educator should confirm.
2. Pitch (size/thickness/length/tightness) goes beyond 1-PS4-1 and is labelled an extension; `sci.wave.sound` is registered 5–8.
3. Shared runner change: `GameSkin.praiseFor(ex, st?)` gets the exercise state (praise after a miss), and an optional `hintVoiceFor(ex, id)` lets a world name the control in the model line. Both optional and backward-compatible.
4. Engagement claims are hypotheses; no child testing has been done.
