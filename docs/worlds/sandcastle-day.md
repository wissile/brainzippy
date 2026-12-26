# Snug's Sandcastle Day (`sandcastle-day`)

Ages 3–5 · Social and emotional skills library (`sel`, "Calm Cove"), **first stop of the Feelings journey** ("Understand feelings with Snug") · host **Snug** (prompts, card names, praise, the worked model) · helper **Rumble** (every explanation and first-miss clue) · friends: the whole Critter Crew (Bobbo, Zuzu, Gloop, Hoot, Rumble, Puff) · music `calm-cove` · voice and analytics prefix `sd`.
Code: `src/games/sandcastle-day/`. Registry: `src/content/packs/sandcastle-day/`. Spec: `docs/curriculum/social-emotional.md` §J1 (journey plan J0, registry J5, safety J6). Hands off to Snug's Feelings Garden (4–7).

**What this world is not.** Skill practice through stories. It is not therapy, counselling or assessment; it never asks the child about their own feelings, family or life, collects nothing beyond our own option ids, and never scores a feeling (J6.1).

## Objective
"Child can read how a friend might feel from a clear face in a clear scene, find whose turn is next in a line, choose a friendly way to join a game, give one snack to each friend, pick a calm and safe idea for a cross friend, say no kindly, share one special thing by taking turns or playing together, and invite a friend who is on their own."

| Skill | Status | Inner games | Levels | Aligned with (plan J1.1; see sources) |
|---|---|---|---|---|
| `sel.feel.basic` | existing (library-sel); J5 widens to 3–6 | Feeling Faces (feel, who), Castle Photo · smiles (L0–5) | 0–9 | CASEL self-/social awareness (F1); Head Start ELOF P-SE 6 (F3) |
| `sel.friend.share` | **declared here**, 3–7, no prerequisite (topic `sel.friend` declared here) | Whose Turn?, Share the Snack, one special thing | 1–9 | CASEL relationship skills (F1); ELOF P-SE 4 (F3) |
| `sel.friend.join` | **declared here**, 3–7, no prerequisite | Can I Play? (join, no thanks), Castle Photo · include (L6+) | 2–9 | CASEL relationship skills (F1); ELOF P-SE 3 (F3) |
| `sel.calm.strategy` | existing (library-sel); J5 widens to 3–8 | Wave Breaths | 5–9 | CASEL self-management (F1); ELOF P-SE 8 (F3) |

`maxLevel 9`, so the mastery level Lm = 4; every skill has items at levels 4–9 (unit-tested).

## Story (all voiced, all captioned)
It's Sandcastle Day at Calm Cove. Snug's friends are building one big sandcastle together, with one swing, one big bucket and lots of friends. Each solved item adds a tower to the castle bar at the top (progress, never a timer). Between items: "two towers now" (2), "taller, one tower at a time" (4), "nearly time for the castle photo" (6) — true at every level, because every finale is a photo. The outro's second line is chosen from the forms the child actually solved: the newest one decides (faces / turns and sharing / playing together / calm ideas). Sticker: **Sandcastle Friend** (a round sandcastle, two towers shaped like Snug's ears, a shell flag).

## Inner games
| Game · form | Board | Answer |
|---|---|---|
| Feeling Faces · feel | a friend with one clear face (smile and arms up; tear and droop; frown and tight fists; wide eyes and hands by the face) beside what happened; "How might Puff feel?"; 3 face cards | `choice`: the drawn face; distractors are only faces the drawn face contradicts; each scenario's `excluded` list keeps feelings that could also fit off the screen |
| Feeling Faces · who | three friend cards, each friend drawn with a different face; "Who looks sad?" | `choice` of friends; exactly one shows the asked face |
| Whose Turn? | a line of 2–4 friends on stepping stones up to the rope swing (the front stone has a flag); the friend who just had a go walks off waving (✓) | `choice` of 3 friends: the flag-stone friend; distractors the friend who just had a turn and one still waiting behind |
| Can I Play? · join | two friends playing (digging, building, shells, catch, a moat, a toy boat), a third nearby | `choice` (+ `also`): "Ask: Can I play?" / "Ask: Can I help?" vs grab it, knock it down, push in |
| Can I Play? · no thanks (L7) | a friend making something alone, another asking to play | "No thanks, later!" / "Build next to me?" vs "Go away!", knock the bucket |
| Share the Snack (L3) | n friends with empty plates; a pile of n + 2 slices (watermelon, apple, cracker, orange); tap a slice → it lands on the next empty plate; take back (or Backspace); **Ready** | `number` n (interaction `choose`; see deviations) |
| Share · one special thing (L8) | two friends and one big shell / kite / spade / bucket / ball / boat | take turns / play together vs keep it all day, snatch it |
| Wave Breaths (L5) | a cross friend (frown, fists) after a small upset; an optional breathing shell | 1–2 of slow breaths / calm stone / tell a grown-up vs kick the castle, throw sand |
| Castle Photo (finale) | L0–5: Snug and three friends all smiling in the photo frame, "How might the friends feel?"; L6+: three friends in the frame, one sitting by a rock on their own, "What could we do?" | smiles: happy; include: 1–2 of "Ask: Want to join?", "Go and sit with them", "Wave: Come and play!", "Save them a spot" vs take the photo now, build it higher, pick up shells |

Every pick-one has 3 cards with at least one that doesn't fit and at most two that do. Option labels name actions, never their value. The prompt pill's icon is a neutral object (shell, flag, spade, wave, plate, camera), never a face or idea.

## Levels (screen shows level + 1)
| Lv | New idea (one) | Band slots 0–6 (newest first) | Finale |
|---|---|---|---|
| 0 | tutorial (pointing hand on Puff's swing): faces show feelings (happy, sad) | feel who feel who feel who feel | photo smiles |
| 1 | taking turns: the front of the line goes next | turn feel who turn feel turn who | photo smiles |
| 2 | ask to join, don't grab | join turn feel join who turn join | photo smiles |
| 3 | one for each friend (2–4 friends) | share join turn share feel who share | photo smiles |
| 4 | angry and scared faces are answers too (Rumble explains faces again) | feel share join who turn feel who | photo smiles |
| 5 | a calm, safe idea for a big angry feeling | calm feel share calm join turn calm | photo smiles |
| 6 | invite a friend who is on their own | calm who join share feel turn calm | include |
| 7 | saying no kindly is OK | no calm share no feel join no | include |
| 8 | one special thing: take turns or play together | special no calm special turn feel special | include |
| 9 | review, every form at its hardest: lines of 4, snacks for 5 | turn (feel/who) share (join/no) calm special (feel/who) | include |

Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`; at most 4 items of one form per band; a level's new form shares the variety key `new` so it is served first.

## Generator rules (seeded) and the checker
- A round plan per round seed (`roundPlan`) deals every bank level by level, slot by slot, always taking the entry used longest ago, so no item repeats in a round even when the child steps up or down (unit-tested over 50 seeds and simulated fast / struggling / mixed rounds).
- Banks: 37 Feeling Faces scenarios (21 happy/sad for levels 0–3, 16 angry/scared), 14 join, 12 no-thanks, 12 special, 14 calm (89 authored), plus generated who-sets (20 friend triples × faces), turn lines (1,200 lines) and snacks. Every level yields ≥ 16 distinct items.
- Positions of the right card rotate (none above 40 %); the include finale's friend on their own and fitting ideas rotate (each ≤ 40 % of finales; the photo-smiles finale is always "happy" by design and is excluded from that check).
- `rightAnswers` (logic.ts) reads the answer back from the scenario tags and the drawn faces, not the answer key; the test checks it equals `correct` + `also` for every item, and that the engine agrees.
- Role rotation (answer rule 7): no friend takes the joiner, asker, cross-friend or upset-friend role more than ⌈n / 6⌉ + 1 times per bank; Snug and Rumble never do.

## Misconceptions → first-miss clues (Rumble; chosen by the pair shown / picked; unit-tested)
| Picked | Line |
|---|---|
| a face the drawn face contradicts | `sd.hint.face.{drawn}.{friend}`: "Look at Puff's mouth. It's a big smile!" / "…eyes. Can you see a tear?" / "…eyebrows and tight fists." / "…wide eyes and hands up." |
| happy, for a friend whose face shows a small upset | `sd.hint.okay.{friend}` "All feelings are OK. What does Zuzu's face show?" |
| who: another friend | `sd.hint.who.{picked}.{their face}.{asked}` "Zuzu has wide eyes. Who has a tear?" (clues only: before level 4 the words angry and scared are never said) |
| the friend who just had a turn / one still waiting | `sd.hint.turn.again.{f}` / `sd.hint.turn.back.{f}` |
| grab, knock, push in | `sd.hint.join.{joiner}` "Hmm. How might the friends feel if Bobbo did that? What could Bobbo say?" |
| "Go away!", knock the bucket | `sd.hint.no.{asker}` "It's OK to say no. How might Puff feel? Is there a kind way?" |
| snack: fewer / more | `sd.hint.fewer` (empty plates get a ring) / `sd.hint.more` (slices with no friend get a ✗; the child takes them back) |
| keep it all day, snatch it | `sd.hint.special` |
| kick, throw | `sd.hint.calm.{friend}` "Big angry feelings are OK. What could Hoot do that's safe?" |
| photo: not happy | `sd.hint.photo` "Look at the friends' mouths. Big smiles!" |
| take the photo now, build higher, pick up shells | `sd.hint.include.{friend}` |

**Second miss:** Snug: "Let's look together." Then the model line names the clue and the first fitting choice ("Hoot is on the flag stone, so it's Hoot's turn." · "Bobbo can ask: Can I play?"); every fitting card glows (box-shadow halo; under reduced motion a still dashed ring, so the focus outline stays visible) and only those can be pressed. Share: Rumble puts one slice on each plate, counting along; the child presses the glowing Ready. Praise after the model: "We looked together, and you found one that fits!" Otherwise praise names the round's state: the friend and the clue ("You saw Zuzu's tear!"), who waited ("Hoot waited on the flag…"), the idea chosen ("Slow breaths can help Gloop feel calm."), the count ("3 friends, 3 slices. One each!").

## Accessibility
- Pre-readers: after the prompt Snug reads every card aloud (each gets a blue ring); press and hold a card (700 ms) to hear its name without choosing; on the keyboard, hold Space on a focused card (Enter or a short Space chooses). Every line is captioned, so the world is fully playable muted.
- Targets ≥ 64 px everywhere (cards aim for 96 px+; the slice pile in rows of ≤ 4 at ≥ 64 px). Every control is a `<button>` with an action label and a `data-testid` (`choice`, `slice`, `undo`, `done`, `breath`).
- Keyboard: Tab / Enter everywhere; Backspace takes the last slice back; tried cards leave the Tab order; focus moves only for keyboard users (the runner's modality), to the first live card on load and after a miss, never after a mouse or touch miss.
- ✓ / ✗ glyph badges, never colour alone; feelings shown by shape (tear, steam puffs, sweat drop), never by a friend's colour.
- `sr-only` scene descriptions name who is where and what happened.
- Reduced motion: no waves, no critter motion, towers appear, the breathing shell brightens instead of growing, the model is a still dashed ring.

## Deviations from the plan (and why)
1. **Press-and-hold to hear a card (with a Space-hold keyboard equivalent)** instead of J1.10's tap-tap pattern, as the task asked; plus the automatic read-out on every item. The design-out table's worry (no keyboard equivalent, Pretend Shop M1) is met by Space-hold.
2. **Share the Snack uses `interaction: "choose"` with a number answer** (as Pretend Shop's Penny Pay), not `make-set`: the engine's make-set ladder skips the helper's diagnosed clue and models only on the third miss; this world's ladder is clue on miss 1, model on miss 2.
3. **Too many slices are not slid back automatically** (J1.6): the extras get a ✗ and the child takes them back, so the fix is the child's own.
4. **Lines of 4 and snacks for 5 only at level 9** (J1.4 says L8–9): level 8 already brings "one special thing", and the plan's own rule is one new idea per level.
5. **Prompts are one line each, ≤ 14 words** (combining what happened with the question), e.g. "Puff asks to play. Gloop wants time alone. How can Gloop say no kindly?".
6. **outro2 has a fourth variant** (`.calm`, "You found calm, safe ideas for big feelings.") so a round whose newest form is Wave Breaths isn't described as something else.
7. **between2** says "Look, the castle has two towers now!" (the plan's "first tower" is false after two solved items).
8. **"Who looks sad?"** rather than "Who feels sad?": the faces are clues, not proof (F7).
9. **Include finale** has four fitting ideas (invite, sit with them, wave them over, save them a spot) so no single idea is the answer in more than ~1 in 3 finales.
10. No "watch first, then ask" card at all (neither accepted nor a distractor) until the early-years reviewer decides.

## Parent card (the world's `parentDescription`)
"…This world practises taking turns, sharing, joining in and calm-down ideas through stories. It is not therapy or assessment. Try this together: take turns with one toy, and name how the other person might feel."

## Sources
The plan's sources (social-emotional.md J6.4, accessed by the planner 2026-12-26): F1 CASEL framework page; F3 Head Start ELOF Social and Emotional Development (preschool, last updated 2025-03-05); F2 Illinois SEL standards chart (context only, codes need a hand check); F7 Barrett et al. 2019 (faces are clues, not proof). **Not re-fetched by this builder:** on 2026-12-26 this machine's network policy refused casel.org, headstart.gov, isbe.net and pmc.ncbi.nlm.nih.gov (HTTP 403 from the proxy), so no source was re-read here; the world cites only what the plan already verified and makes no factual claim beyond them. Game facts: none (no numbers, prices or real-world claims; the snack is "one each when everyone is having a snack", a house model).

## Review flags (publication waits for these; building can proceed)
- **Early-years reviewer:** whether "the friend on the flag stone goes next" is clear at 3; angry vs scared faces at 3–5; "Ask: Can I play?" wording, and whether "watch first, then ask" should be added as accepted; saying no kindly at 3–5 and the two kind refusals; whether "Tell a grown-up" is offered too often for small upsets (it is one of three calm ideas); the breathing shell's wording ("Breathe in slowly, like a wave coming in."); the third face card at levels 0–3 is named aloud (e.g. "Angry.") before angry is taught as an answer (spec-sanctioned; check it's fine).
- **SEL educator:** accepted sets for the special-thing and include items (are "keep it all day" and "pick up shells" clearly unhelpful?); "one each" as a fairness model (taught only when everyone is having a snack); "Kick the castle" / "Throw sand" as the unsafe ideas.
- **Family sensitivity:** snacks are watermelon, apple, cracker and orange slices; no family or home settings; no friend's look is a joke.
- **Security-privacy (J6.1 rule 3):** whether `wrong` events (the option a child picked) should be off for feeling items.
- **Plan inconsistency found while building:** J1.10 says "no press-and-hold"; the task asked for press-and-hold with a keyboard equivalent (followed).
