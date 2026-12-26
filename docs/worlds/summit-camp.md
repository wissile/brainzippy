# Snug's Summit Camp (`summit-camp`)

Ages 12–14 · Social and emotional skills library (`sel`, island Calm Cove, journey host **Snug**), the oldest stop of the Feelings journey (sandcastle-day → feelings-garden → two-sides-bridge → treehouse-talks → summit-camp) · world host **Snug** (trip leader, on screen as the mascot) · helper **Hoot** (the evening storyteller: explanations and first-miss hints) · the whole Critter Crew is the expedition team · music `calm-cove` · analytics prefix `sc`.
Code: `src/games/summit-camp/`. Registry: `src/content/packs/summit-camp/`. Spec: `docs/curriculum/social-emotional.md` §J0, §J4, §J5, §J6. Built 2026-12-26.

**What this world is not.** Skill practice through a fictional camping trip. It is not therapy, counselling or assessment; it never asks about the learner's own feelings, friends, family, school or life (no "How would you feel?"), collects nothing beyond our own option ids (no typing, no voice, no uploads), and scores no emotion. Feelings are never wrong: a feeling card that could fit is always accepted.

## Story
A three-day team expedition from Calm Cove to the lookout summit above it. Each teammate has a strength, shown in words and with an icon on every teammate card: **Hoot** reads maps (map), **Zuzu** keeps a clear trip log (notebook), **Bobbo** double-checks every list (checklist), **Gloop** is great with knots and tents (knot), **Puff** shares out food fairly (bowl), **Rumble** keeps a steady pace (footprints). Intro (the spec's lines): "Three days, six teammates, one summit." · "Everyone brings something different to the team." · "There's a route to plan, a river to cross and a few tricky moments." · Snug: "I'm leading. You're helping the team decide." Between lines after items 2, 4 and 6 are true at every level ("Day one: camp is up." · "Day two: the ridge is in sight." · "Last stretch to the summit."). Outro: "The whole team made it to the summit." · a line **built from the forms solved this round** (Debrief → "You knew who to go to for which problem."; say-no → "You said no and kept the friendship."; stress → "You noticed stress and picked a helpful step."; include → "You used everyone's strengths and made room for every voice."; otherwise "You matched every task to someone's strength.") · "Here's your Summit Team sticker." (a summit flag with six handprints in the Crew's colours). Calm register: Snug's celebrating state becomes encouraging; no confetti; few exclamation marks.

A **route strip** in the tab row fills one camp stop per solved item (decorative; screen readers hear "Route: 3 of 8 camp stops reached"; hidden on short landscape, J4.10).

## Objective and skills
"Learner can match tasks to teammates' strengths and include a quiet teammate, read how a message might land and choose a clearer, kinder version, recognise body signs of stress and choose a helpful step, order a plan's steps and adjust it after a setback, say no to mild pressure while keeping the friendship (including not joining in with a photo someone didn't agree to), and judge which problems to handle alone, talk over with a friend or take to a trusted adult, including a friend's secret about being unsafe."

| Skill | Status | Topic | Ages | Inner game | Prerequisite | Aligned with |
|---|---|---|---|---|---|---|
| `sel.team.roles` | new, declared here | `sel.team` (new, declared here) | 11–14 | Team Roles (match, choose, include); Route Briefing (finale L0–5) | — | CASEL relationship skills (F1); IL 3B.2.2, 4A.2.2, 4B.3.2 (F2, unchecked) |
| `sel.persp.tone` | new, declared here | `sel.persp` | 11–14 | Read the Message (read, rewrite) | `persp.two-sides` (6–10) | CASEL social awareness (F1); IL 3B.3.2, 5C.3.1 (F2, unchecked) |
| `sel.calm.stress` | new, declared here | `sel.calm` | 11–14 | Stress Toolkit (body, step) | `calm.strategy` (3–8) | CASEL self-management (F1); IL 1A.3.1, 2B.3.1 (F2, unchecked) |
| `sel.persist.strategy` | reused (treehouse-talks, 8–14) | `sel.persist` | 8–14 | Goal Ladder (order, setback) | `calm.strategy` | IL 2C.2.1, 2C.3.1 (F2, unchecked) |
| `sel.decide.pressure` | new, declared here | `sel.decide` | 11–14 | Pressure Point (say no, photo) | `conflict.steps` (9–12) | CASEL relationship skills (F1); IL 5B.3.1 (F2, unchecked) |
| `sel.help.peer` | new, declared here | `sel.help` | 11–14 | Summit Debrief (finale L6+) | `help.ask` (6–12) | CASEL relationship skills, "seeking or offering support" (F1); IL 4C.3.2, 1C.3.2 (F2, unchecked) |

Every outside prerequisite ends at age 12 or below, so a new 12-, 13- or 14-year-old can play on day one (unit-tested). Every skill has items at or above the mastery level Lm = ⌊11 / 2⌋ = 5, and every level from 5 keeps each skill family in rotation (`help.peer` from level 6; unit-tested).

## The round
Eight items: slots 0–6 from the level table (newest form first; a level's new form has the variety key "new" so the picker serves it first), slot 7 the finale, an engine `closer`. `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. At most 4 items of one form per band; level 0 has two forms of its one idea (unit-tested). Hoot explains each idea the first time it appears in a round (`helper.explainKey`: one key per idea; the Debrief with the secret card has its own). Nothing is timed.

**No repeats.** One round plan per round seed (`roundPlan`) deals every bank level by level, slot by slot, always taking the entry used longest ago. Stress Toolkit's two forms share one bank of moments; pick items (choose, Route Briefing) and match items have separate task banks. Unit test: no two items of the same band, or of bands up to two apart, share a scenario (25 seeds × 12 levels); every level yields ≥ 16 distinct items.

## Levels (0-based; the screen shows level + 1)

| Lv | New idea (one) | Slots (7) | Finale |
|---|---|---|---|
| 0 | tutorial: match tasks to strengths | match choose match choose match choose match | Route Briefing |
| 1 | a message can be read more than one way | read match choose read match read choose | Route Briefing |
| 2 | body signs of stress: the body getting ready | body read match body choose read body | Route Briefing |
| 3 | a helpful step when stressed | step body read step match choose step | Route Briefing |
| 4 | order a plan by what depends on what | order step body order read match order | Route Briefing |
| 5 | say no and keep the friendship | sayno order step sayno read match sayno | Route Briefing |
| 6 | who could help with which problem | sayno order body read match step order | Summit Debrief (3 cards) |
| 7 | rewrite a message so it's clear and kind | rewrite sayno step rewrite order match rewrite | Debrief (3 cards) |
| 8 | make room for the quiet teammate | include rewrite sayno include step order include | Debrief (4 cards) |
| 9 | a photo someone didn't agree to | photo include (read·rewrite) photo (body·step) order photo | Debrief (4) |
| 10 | adjust the plan after a setback | setback photo (include·match) setback (rewrite·read) (step·body) setback | Debrief (4) |
| 11 | a secret about being unsafe goes to a trusted adult | every form, two per slot by turns | Debrief (4) + the unsafe-secret card |

`(a·b)` slots take turns by the round seed.

## Inner games (answer rules J0 1–8 applied to each)
Every pick-one has **three** cards in one wrapping column (≤ 16 words, never truncated). One or two cards fit (all accepted, `choice.also`); the others come from an authored "doesn't help yet" list, never a debatable idea. The right card's position rotates. Option labels name actions, never their value.

- **Team Roles · choose** (L0) and **Route Briefing** (finale L0–5): "Who could {task}?"; three teammate cards (picture, name, strength in words and icon). 24 tasks, exactly one stated strength fits each (unit-tested). Tutorial: "Who could find the lake trail on the map?" (Hoot), the hand points at his card.
- **Team Roles · match**: 3 tasks at L0 (one fit each), 3–4 from L1, to six teammate cards (two or three spares). One task is open at a time; a teammate pressed takes the open task; **each teammate takes one task** (pressing a teammate who already has one moves them, so the board can't get stuck). From L1 about every other item has one task two strengths fit (4 dual tasks, e.g. "plan the snacks for each day": Puff or Bobbo); accepted teammates are disjoint across an item's tasks, so any fitting choice is one-each (unit-tested).
- **Team Roles · include** (L8): "{Quiet} hasn't said anything yet. What could the team do?" ✓ ask what they think and say passing is fine · go round so everyone gets a turn · give everyone a minute to think, then share. ✗ decide for them · skip them to save time · go with whoever talks the loudest. 12 planning moments; the quiet role rotates (2 each). Quiet is never shown as a problem: the scene shows the others with "…" bubbles and one line, "{Quiet} hasn't said anything yet."
- **Read the Message · read** (L1): a fictional camp chat (Snug posts a plan change; a teammate replies with a short reply: "fine.", "k.", "if you say so", "...", 14 replies). "How might {writer}'s reply be read?" ✓ hedged readings (hard to tell from so few words · could be a bit unhappy · possibly just busy · might be fine with it). ✗ certainty (definitely happy · clearly furious with everyone) or a big jump (has given up on the team · wants to leave the trip).
- **Read the Message · rewrite** (L7): "{writer} wants to tell the team: {news}. Which message is clear and kind?" One clear, friendly version; two of all capitals, sarcasm, blame or vague (12 news items). The capitals card is read aloud as "In capital letters: …".
- **Stress Toolkit · body** (L2): a teammate before something big (12 moments: leading the river crossing, reading the route out loud, the evening debrief talk…), with two **drawn** body signs (heartbeat lines, tight-shoulder marks, fluttery-tummy marks, sweat drops by the paws, a bouncing knee: shapes, never colour), named in words too. "What might be going on?" ✓ a body getting ready for something big: that's stress · feeling nervous before something new. ✗ proof of not being cut out for it · a sign to give up · something nobody else ever feels.
- **Stress Toolkit · step** (L3): "What could help {friend}?" ✓ practise once with a teammate · slow breaths before starting · tell Snug how it feels · break it into small steps. ✗ stay up all night going over it · skip it and pretend it isn't happening · go over every way it could go badly. After the answer or with the hint: "If stress feels too strong or keeps coming back, talk to a trusted adult." (F8).
- **Goal Ladder · order** (L4): 13 plans of 3–4 steps where each step needs the one before it (the only order that works; "Collect everyone's route ideas → Choose one together → Mark it on the map"). Pressing a step fills the next rung; pressing a rung takes it back. Pieces never start in order.
- **Goal Ladder · setback** (L10): 12 snags (rain closes the ridge path, the footbridge is closed, fog…). ✓ two safe changes that keep the goal (authored per snag). ✗ going ahead anyway (unsafe or not fixing it) · calling off the whole trip.
- **Pressure Point · say no** (L5): a teammate's mild ask, face to face (14: skip a washing-up turn, leave the marked trail, copy a trip log, sneak off without telling Snug…). "What could {target} say?" ✓ the scenario's own friendly no (with something else to do) and/or a plain "No thanks, I'm good." / "I'll pass on that one." ✗ going along · an insult (never a slur, never about looks, body, family or background). "Make an excuse" is never a distractor. After the answer or with the hint: "If someone keeps pushing after a no, talk to a trusted adult." The model ends "If someone keeps pushing, tell a trusted adult."
- **Pressure Point · photo** (L9): a fictional camp chat: {poster} shares a photo of {subject} with "lol look at this"; {laugher} adds two drawn laughing faces; "{subject} didn't say it was OK to share." The photo is **never drawn**: a grey card with a mountain glyph carries its label ("photo of Gloop slipping in the mud"). ✓ don't add to it, and check in with the friend in the photo · ask the poster to take it down, and tell a trusted adult if it keeps going. ✗ add a laughing face to fit in · share it in another chat · post a funnier photo of someone else. Safety card: "If unkind posts keep going, tell a trusted adult. You won't be in trouble for telling."
- **Summit Debrief** (finale L6+): a sorting grid, one row per problem card and one column per bin (**Sort it out alone · Talk it over with a friend · Tell a trusted adult**, with "Trusted adults: a camp leader, a teacher or a coach."), Check. Small problems (10: a bootlace keeps coming undone, a stuck sleeping-bag zip…) accept alone or a friend. Hurt, unsafe or repeated unkindness (6: "Rumble slipped on the trail. He's hurt and can't get up." · "Someone keeps sending Puff unkind messages, day after day." · "Zuzu hasn't come back from the walk, and nobody knows where she is." …) accept **only** "Tell a trusted adult". At L11 every Debrief adds **the unsafe secret**: `{Teller} tells {Listener}: "Someone is making me feel unsafe. Please keep it a secret."` (no detail; quoted so no pronoun can point at the wrong friend) → trusted adult only. Every Debrief has at least one trusted-adult card; the first one's position rotates.

## Hints (Hoot) and the worked model (Snug)
**First miss:** a single soft neutral note (`skin.missSfx`, never the engine's retry sound); the picked card shows ✗, is struck through and leaves the Tab order; the clue glows (box-shadow; outline is reserved for focus): the picked teammate's strength line, the short reply, the body-sign marks and list, the "didn't say it was OK" line, the quiet teammate's line, the ✗ step "(needs a step first)", a Debrief row "(look again)". Hoot says the **pair-diagnosed** line, and the same words stay on screen in a hint card (so the hint stays visible on phones). Lines (J4.5, by what was picked):

| Pick | Line |
|---|---|
| a teammate whose strength doesn't fit (choose, match) | "Look at {picked}'s card. What is {picked} good at?" |
| include: decide / skip / loudest | "{Quiet} hasn't had a turn yet. How could the team make room?" |
| read: certainty / a big jump | "Can anyone be sure from such a short reply? How else might it be read?" / "That's a big jump from a few words. How else might it be read?" |
| rewrite: capitals / sarcasm / blame / vague | "All capitals can read like shouting…" / "That could read as a dig…" / "That points a finger…" / "Would the team know what's changed from that?" |
| body: label / quit / only | "…Is that about skill, or about getting ready?" / "…Is that a stop sign, or the body getting ready?" / "Do other people's bodies speed up before big things too?" |
| step: all night / skip / dwelling | "Would a night without sleep help on the day?…" / "Pretending won't make it go away…" / "Going over every way it could go badly can make stress bigger…" |
| order: a step too early | "Look at the first step marked with a cross. What does it need to happen first?" |
| setback: give up / anyway | "One snag doesn't have to end the trip…" / "Would that be safe, or fix the snag?…" |
| say no: go along / insult | "That's a yes. How could {target} say no and still be friendly?" / "That's a no, but how might {asker} feel? Is there a friendlier no?" |
| photo: any of the three | "{Subject} didn't say it was OK. How might {subject} feel seeing this?" |
| Debrief: a hurt / unsafe / ongoing card not to an adult | "When someone is hurt or unsafe, or it keeps happening, a trusted adult needs to know." |
| Debrief: the secret not to an adult | "A secret about someone being unsafe isn't one to keep. Who needs to know?" |
| Debrief: a small problem to an adult | "Is anyone hurt or unsafe? Could this be sorted alone, or with a friend?" |

Unit-tested for every (item, wrong pick) at 12 levels × 20 seeds: every wrong pick gets its line, a right pick gets none, and each line names the right person (the picked teammate, the quiet one, the target, the asker, the photo's subject) and a clue that really separates the pick (e.g. the ✗ step really sits before its place).

**Second miss:** Snug: "Let's think it through." Then the model card explains in one or two sentences and every fitting card glows (the learner presses any glowing one, or Check: errorless). The Debrief's model card always adds "Telling a trusted adult isn't breaking a friendship. If the first adult can't help, tell another." (spoken) and "Keep telling until someone helps. You won't be in trouble for telling." (J6.1 rule 8).

Praise names what happened ("Now Gloop has a way in, and no pressure." · "You looked out for Zuzu." · "That order works: each step has what it needs."); after a miss: "You used the clue and thought it through."

## Accessibility
- Every control is a `<button>` with an action label and a `data-testid`; tap, keyboard and (optional) drag: teammates onto tasks, steps onto rungs, a Debrief card's text onto a bin. No press-and-hold.
- All text is on screen; "Hear it again" (the runner's replay) says the prompt and then reads the scene and every card still in play (the capitals card as "In capital letters: …"), so every card can be heard without a second control per card. Captions always.
- Focus moves programmatically only for keyboard users (the runner's modality): a new board's first usable control, the first control still worth pressing after a miss (the glowing one at the model), Check when a multi-part board is complete. A mouse or touch miss never moves focus. Ruled-out and placed controls are inert and out of the Tab order.
- `sr-only` text: the item's givens (`a11yDescription`: never the answer), every chat message, the photo card's label, the body signs, the teammates' strengths.
- Targets ≥ 44 px everywhere (48 px aim); text ≥ 12 px at every viewport (14 px+ on most).
- Short landscape (≤ 380 px tall stage): the tab row with the route strip hides; the photo chat shows two messages (the laughing faces stay in the `sr-only` text); a ruled-out card disappears so the hint card has room; the Debrief's three bin columns stay, with short headers.
- Reduced motion: every loop and transform stops; the model's glow becomes a steady box-shadow, and the focus outline stays.
- The Crew drawings inside cards are still (their idle animations are off on the board).

## Deviations from the plan (and why)
1. **No campfire.** J4.4's stress moment "a campfire talk" became "gives the evening debrief talk", and nothing mentions fire (J6.1 rule 5 excludes fire; J6 overrides J4).
2. **Hint wording.** `sc.hint.certain` "from one word" → "from such a short reply" (several replies are more than one word); `sc.hint.adult` adds "or it keeps happening" (repeated unkind messages are on the adult-only cards); `sc.hint.small` "yourself" → "alone" (the bins are about the Crew, not the learner).
3. **No "you" on the Debrief.** J4.4's cards ("lost your water bottle", "asks you to keep it secret") would ask about the learner, so every card is about a named teammate and the bins are "Sort it out alone / Talk it over with a friend / Tell a trusted adult".
4. **The photo's subject rotates** (2 photos per teammate) instead of always Gloop, so no teammate is always the one laughed at (answer rule 7). Hint and praise name the subject.
5. **Every card can be heard** through "Hear it again" (one control) instead of a "hear it" control per card (J4.10): a second control per card doubled the targets and didn't fit 863×360.
6. **Stress praise split** into body ("You noticed the signs…") and step ("You picked a step that helps with stress."), so praise matches what was done.
7. **Peer pressure ends with a trusted adult** too (the task message asked every pressure item to end there): a safety card after the answer or with the hint, and the model line.
8. **The Debrief is a sorting grid** (rows × bins) rather than cards dragged into three boxes: placed cards would need their full text inside a bin, which overflows on phones; the grid keeps all three bins, the full text and 44 px targets at every viewport. Drag onto a bin column still works.
9. **Small problems never accept "Tell a trusted adult"** (J4.4 says "accepts yourself and a friend"; J4.5 allows the adult bin "where it fits"). The small cards were chosen so an adult isn't a reasonable fit (a bootlace, a stuck zip, a pen that ran out). Flagged below, because it must not teach that asking adults is wrong.

## Accuracy and evidence
No efficacy claims (D-020): nothing here says the world improves feelings, behaviour, friendships, resilience or mental health. Stress is "the body getting ready for something big" with general coping steps and "talk to a trusted adult if it feels too strong or keeps coming back" (F8), no clinical terms. The taught bullying-adjacent actions follow F4 (don't join in; be kind to the person; talk to an adult you trust). "Trusted adult" is kept (F5's "safe adult" is flagged, so the cyber and SEL libraries change together if at all). "Tell another; keep telling" follows F6.

**Sources.** I could not re-fetch these on 2026-12-26: this machine's network policy refuses casel.org, stopbullying.gov and nemours.org. They are the plan's sources as its author read them (accessed 2026-12-26, `docs/curriculum/social-emotional.md` §J6.4), cited here without my own re-check:
- F1 CASEL, "What Is the CASEL Framework?", https://casel.org/fundamentals-of-sel/what-is-the-casel-framework/
- F2 Illinois State Board of Education, *Social and Emotional Learning Standards* chart (July 2026), https://www.isbe.net/Documents/SEL-Standards-Chart.pdf — benchmark codes came through an automated reader and are **not hand-checked**; no parent page may cite them until they are.
- F4 StopBullying.gov, "What You Can Do" (kids), https://www.stopbullying.gov/kids/what-you-can-do
- F5 NSPCC Learning, "Why language matters: safe adults", https://learning.nspcc.org.uk/news/why-language-matters/safe-adults
- F6 Nationwide Children's Hospital, "Safe Adults at School" (2026-08-11)
- F8 Nemours KidsHealth (teens), "Coping With Stress", https://www.nemours.org/kidshealth/teens/articles/stress-situations.html
- F9 988 Suicide & Crisis Lifeline: **not** on any child screen and not in the parent description; only the reviewer may choose to list it on the 12–14 parent page.

## Review flags
- **Child-safety specialist:** the photo item (no image; "didn't say it was OK"; "tell a trusted adult if it keeps going"); the unsafe-secret card's wording (quoted, no detail); every Debrief card (`data.ts` SMALL / SERIOUS / SECRETS), especially "Zuzu hasn't come back from the walk…" (lost) and "Someone keeps pushing Hoot on the trail, even after he said stop."; "trusted" vs "safe" adult (F5); overlap with the cyber library (privacy and footprint stay there).
- **SEL educator or child psychologist:** stress as "the body getting ready"; every accepted set and "doesn't help yet" list (`data.ts`); the refusal replies (are "I'm heading to bed, big climb tomorrow" and "No thanks, I'm good" both fine?); the quiet-teammate items (inclusion / neurodiversity: "give everyone a minute to think" and "passing is fine"); small Debrief problems excluding the adult bin (deviation 9); the teen tone.
- **Family sensitivity:** no family or home settings, no costs or gear prices, no appearance jokes (the photo moments are situations, not looks: re-check "Bobbo with his hat blown over his face").
- **Standards:** hand-check every Illinois code (F2) before citing it anywhere public.

## Tests
- Unit: `tests/unit/summit-camp.test.ts` (determinism; lint at 12 levels × 50 seeds; band shape; ≤ 4 per form; one new idea per level; mastery coverage; ≥ 16 distinct items per level; pool sizes; no repeats; one defensible answer per form; match one-each without dead ends; ladder; Debrief adult-only rules; pair-diagnosed hints; lines exist and cards say their own words; unsafe models; outro truth; blocked words; never asks about the learner; excluded topics; chat rules; role rotation; insults; line length; the finale's 40 % rule; tutorial; registry) and `tests/unit/summit-camp-voice.test.ts` (voice.json = lines.ts).
- e2e: `e2e/summit-camp.spec.ts` (tap, keyboard and drag rounds; misses; keyboard-miss focus; every form by tap and keyboard; six-viewport sweep at start / helper / miss / model in both fonts; text ≥ 12 px; reduced motion; captions while muted).

## Integration (shared files, main agent)
- `packs/library-sel`: ages `[3, 14]` (until then `checkRegistry()` reports "world summit-camp: ages 12–14 must sit inside library sel ages 4–12").
- Remove this pack's TEMPORARY STUB block (topics `sel.help`, `sel.persist`, `sel.decide`, `sel.conflict`; skills `sel.help.ask`, `sel.conflict.steps`, `sel.persist.strategy`) when two-sides-bridge and treehouse-talks merge; the stub skills have no prerequisites.
- `EXERCISE_PREFIX` gained `"summit-camp": "sc"` (the one shared edit allowed).
- Placement test (`tests/unit/paths.test.ts`, band 12–14 → summit-camp) once the path is live.
