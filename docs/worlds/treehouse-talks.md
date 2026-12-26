# Snug's Treehouse Talks (`treehouse-talks`)

Ages 9–12 · library `sel` (Calm Cove, host Snug) · helper Rumble · voice/analytics prefix `tt` · sticker "Council Chair".
Spec: `docs/curriculum/social-emotional.md` §J3 (world), §J5 (registry), §J6 (safety, strict). Code: `src/games/treehouse-talks/`,
pack `src/content/packs/treehouse-talks/`, tests `tests/unit/treehouse-talks.test.ts`, `e2e/treehouse-talks.spec.ts`.

**What it is not.** Skill practice through stories with the Critter Crew. It is not therapy, counselling or assessment, it
never asks the player about their own feelings, family, friends, school or life, it collects nothing but our own option ids,
and it makes no claims about outcomes. The house models below (the five-step poster, the three-slot I-statement) are one
useful way, not the only right way.

## Story
Bobbo wants the treehouse for a puppet show and Zuzu wants it for her word club, and it's getting loud. Snug starts a
Treehouse Council and the player is its chair. Other friends bring their own small cases (a shared drum, a camp bench, a
club garden, a trail choice). Every round ends with the council's finale: Council Opening (levels 0–3, an I-statement about
the treehouse) or Council Decision (levels 4–9, the idea that meets both Bobbo's and Zuzu's needs). Outro: "The treehouse has
room for the show and the club!", then one line chosen from the forms solved this round (choices > stuck > steps > talk).

## Objective and skills
| Skill | Status | Forms | Levels |
|---|---|---|---|
| `sel.talk.i-statement` (8–12, ← `feel.more`) | declared here | I-Statement · calm, · pick, · build; Council Opening | 0–9 |
| `sel.talk.listen` (6–11) | declared by two-sides-bridge (TEMPORARY STUB here) | Say It Back | 1–9 |
| `sel.conflict.steps` (9–12, ← `talk.i-statement`, `calm.strategy`) | declared here | Talk-It-Out · next, · order; Fair Idea; Council Decision | 2–9 |
| `sel.persist.strategy` (8–14, ← `calm.strategy`) | declared here | Stuck Board · strategy, · plan | 5–9 |
| `sel.decide.consequence` (9–12, no prerequisite) | declared here | Crossroads · who, · when | 6–9 |

New topics declared here: `sel.conflict`, `sel.persist`, `sel.decide` (`sel.talk` is a TEMPORARY STUB; two-sides-bridge declares it).
Outside prerequisites end by age 8, so a new 9-, 10- or 11-year-old can open the world on day one (unit-tested with the daily planner).

## The round
8 items: 7 cases from the forms unlocked so far (newest first; the engine's variety rule balances forms), then the finale
(an engine `closer`). `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`, `maxLevel 9` (mastery level 4). No timers.
Every scenario is dealt from a per-round shuffle of its pool, and every pool is at least as big as the slots that draw from it
in the whole level table, so no scenario repeats within a round in any band it can reach (unit-tested).

## Levels (0-based; the screen shows level + 1)
| Lv | New idea (one) | Slots 0–6 (newest first) | Finale |
|---|---|---|---|
| 0 | say how you feel without blaming (tutorial) | pick, calm ×3/×3 (+ the tutorial pick) | Council Opening |
| 1 | say back what you heard | back ×3, pick ×2, calm ×2 | Council Opening |
| 2 | cool down first, then say what you need (poster steps 1–2) | next ×3, back ×2, pick, calm | Council Opening |
| 3 | an I-statement has three parts | build ×3, next ×2, back, pick | Council Opening |
| 4 | a fair idea meets both people's needs | fair ×3, build, next, back, pick | Council Decision |
| 5 | when stuck, change the strategy, not the goal | stuck ×3, fair, build, next, back | Council Decision |
| 6 | a choice affects the chooser and others | who ×3, stuck, fair, build, back | Council Decision |
| 7 | the whole talk-it-out poster | order ×2, next (any step), back, who, stuck, build | Council Decision |
| 8 | consequences today and another day | when ×2, order, who, stuck, build, back | Council Decision |
| 9 | plan the steps of a big project | plan ×2, when, back, order, stuck, pick | Council Decision |

Every listed skill has items at levels 4–9 (from its first level), and every level yields ≥ 16 distinct items (unit-tested).

## Forms
- **I-Statement · calm** (choice, 3 cards): a plain I-statement against sarcasm ("Great job, Bobbo. Really great sorting.") and a mild
  threat of leaving someone out ("Mix them up once more and you're out of the club."). 12 scenes.
- **I-Statement · pick** (choice, 3): the I-statement against a "You always / You never" blame and a mild name-call ("You're so
  messy, Zuzu."); both distractors start with "You" so the hint "That starts with 'you'" is literally true. 12 scenes (+ tutorial).
- **Council Opening** (finale 0–3): the same form about the treehouse; 12 scenes, 6 with Bobbo and 6 with Zuzu speaking.
- **Say It Back** (choice, 3): the speaker's words (voiced by the speaker), one paraphrase that keeps the meaning ("So …?"), an
  argument ("But …") and a change of subject. 12 scenes. Listening is never taught as eye contact.
- **Talk-It-Out · next** (choice, 3): the case and the poster with done steps ticked (✓ and "(done)"); the right card acts out the
  next step for this case; the two distractors are never poster steps ("Whoever shouts the loudest gets to decide."), so an
  out-of-order but defensible step is never marked "not yet". Levels 2–6: next step 1 or 2; from 7: any step. 15 cases.
- **Talk-It-Out · order** (sequence, 3 slots First/Next/Last): the case's need → ideas → choice. Forced: step 5 always picks an
  idea that step 4 listed. Same 15 cases (one pool with "next", so a case never appears twice in a round).
- **I-Statement Builder** (sequence, 3 labelled slots I feel… / when… / I'd like…, 6 tiles): one feeling word, one action, one
  request; one disguised blame ("like you're lazy"), one judgement ("you're selfish"), one demand ("you to do what I say").
  12 scenes; distractors from pools of 6 each. Tap a tile → it fills the active slot; press a placed tile or Backspace to take it back.
- **Fair Idea** (choice, 3 at levels 4–5, 4 from 6): another council case with a needs board; ideas are tagged with the needs
  they meet and the solver accepts the one that meets both; distractors meet one side or none; never "flip a coin" or "vote".
- **Council Decision** (finale 4–9): Bobbo's and Zuzu's needs change from case to case (12), so the idea that fits changes; the
  one-sided ideas are fixed ("Bobbo gets the treehouse because he asked first", "Zuzu gets the treehouse because her club is
  older"), and a near-miss swaps the times or places. No option text or position is right in more than 40 % of finale items.
- **Stuck Board · strategy** (choice, 3 at 5–6 with one strategy; 4 from 7 with two, both accepted): break it up, try a
  different way, ask how someone else did it, take a short break; distractors "Give up: Gloop just isn't a kite person" (a
  fixed-ability idea) and "the same way again, faster". 12 scenes.
- **Stuck Board · plan** (sequence, 3–4 steps): only strict dependencies (write the script → practise → perform). 12 projects.
- **Crossroads · who / · when** (match, 4 cards, two bins of several cards each, so the last card is never free): six cards per
  choice, tagged who (the chooser / others) and when ("now" names today, "later" names another day, untimed cards accept both
  bins; at most one untimed card per "when" item). 12 choices, 5 of them kind ones (sharing clay, waiting for a friend,
  helping carry gear, telling a camp leader about a frayed rope, being honest about a late project), so consequences aren't all bad.

## Hints, praise and models
- Helper explanations (Rumble): one per form the first time it appears in a round; the whole-poster "next" from level 7 counts as new.
- First miss (Rumble), chosen by what was shown and what was picked: blame/name-call → "That starts with 'you'…"; sarcasm →
  "Would Bobbo know what Zuzu is really trying to say?"; threat → "That might make … feel pushed. What does … need?"; argument →
  "That's …'s own side. What did … just say?"; new topic → "That's a new topic…"; non-step → "Look at the poster. Which step comes
  next?" (and the poster's next step glows); disguised blame / judgement / demand / mixed-up slots each get their own line;
  one-sided idea → "That works for Hoot. Does it work for Puff too?" (the needs board glows); no-need idea → "Does anyone get
  what they need with that idea?"; fixed-ability → "Hard isn't the same as can't…"; same way → "… tried that way already…";
  a card in the other bin → "Who does it happen to: Puff, or someone else?" / "When does it happen: today, or another day?".
  The picked card is ruled out with ✗ and leaves the Tab order; the hint stays on the board as text (`tt-hint`), so it is still
  there on phones after the caption ends. No line says "wrong".
- Second miss: Snug "Let's look together." and the model line (the poster's next step by number, the three slots, "the
  glowing idea meets both needs"); every fitting card glows (box-shadow), the board's builder/plan makes only the next model
  tile live, and Crossroads places every card; the player finishes it.
- Praise (Snug) from the item's state: the form's own process on a first try ("Said back like that, Zuzu knows they were
  heard."; "That idea works for Hoot and Puff."), "You used the hint and looked again." after one miss, "You followed the model
  all the way through." after the model. Never ability or speed.
- Misses play a single soft neutral note (as in Feelings Garden), never the engine's wrong-answer sound.

## Voice
776 lines (≈ 1,014 clips with the friend variants), every one in `voice.json`, captioned. `voice.json` is generated from
`bank.ts` + `lines.ts` by `catalogue.ts` and a unit test keeps them equal, so a card's words and its clip can't drift. The scene
is said when the board opens (the runner's prompt waits for it); "Hear it again" says the prompt, the scene, the needs and the
cards still in play; a card is read when a keyboard user Tabs onto it. Speakers: Snug (prompts, praise, model), Rumble
(helper, hints), the speaker of each Say It Back quote, the narrator for scenes and cards. Lines ≤ 18 words, cards ≤ 14.

## Accessibility
Every control is a `<button>` with an action label and a `data-testid` (`choice`, `slot`, `tile`, `bin`, `done`). Fully playable
by keyboard, by mouse or touch, muted with captions, and with no drag anywhere. Ruled-out and placed items leave the Tab order;
focus moves only for keyboard users (a new board, a miss, the model), never after a mouse or touch miss. Each case has an
`sr-only` description (givens only, never the right card's words, unit-tested); the poster and needs board have text labels.
State is never colour alone (✓, ✗, "(done)", ↻ with a dotted outline and "look again" in the button label). Targets ≥ 44 px (cards 48–56 px where there is
room); text ≥ 12 px. Short landscape: no tab row, the poster becomes a strip of short steps, the builder puts slots and tiles
side by side, ruled-out cards are hidden. Reduced motion: no loops or transforms; the model glow is a static ring and the
focus outline stays.

## Deviations from the spec (for the main agent)
1. **Fair Idea form (levels 4–6).** J3.4 teaches "a fair idea meets both needs" (L4) only in the finale, i.e. once per round.
   I added a mid-round form with other friends' cases on the same needs board, so the level's one new idea gets three items.
2. **between6** says "Two more cases before the council closes." (spec: "One more case…"): it is spoken after six results, so two remain.
3. **Say It Back** always has exactly one paraphrase (3 cards); the spec allowed 1–2 with `also`. One per item keeps "never two
   paraphrases that change the meaning" trivially true and leaves the argument and the new topic as distractors.
4. **Crossroads · when** bins read "Now (today)" / "Later (another day)", and every "later" card names its day (tomorrow, next week,
   Saturday's play); the spec's "Later means a stated time" made concrete.
5. **No drag.** J3.10 mentions drag for the builder; every control here is tap/keyboard (tap a tile → it fills the active slot;
   press a slot to choose which one is filled next; Backspace takes the last tile back). The brief asks for a no-drag round.
6. **Help lines without "you".** `tt.help.i` is "Start with the feeling…" (spec "Start with how you feel"), `tt.help.back` and
   `tt.help.who` are reworded so no helper line addresses the player's own feelings (J6.1 rule 2).
7. **One name per template slot.** The runner gives a line one object kind, so two-friend lines use `{one}`/`{many}` from a pair kind
   (`tt-pair-zuzu-bobbo`); every pair a line is really used with is pre-rendered (unit-tested).
8. Level 7 keeps Say It Back in rotation and level 8 keeps the builder (every listed skill in rotation to the top level).

## Integration (shared files; main agent)
- `packs/library-sel`: ages `[3, 14]`; `sel.calm.strategy` 3–8; `sel.feel.more` prerequisite → `sel.feel.basic` (J5). Nothing here needs
  them to pass on this branch.
- Remove the TEMPORARY STUB block (topic `sel.talk`, skill `sel.talk.listen`) from `packs/treehouse-talks` when two-sides-bridge lands.
- `EXERCISE_PREFIX`: `"treehouse-talks": "tt"` is appended on this branch (the one shared edit allowed).
- `public/audio/voice/manifest.json` gains the `tt.*` clips (merge with the other builders' manifests).
- The A2 placement test, islands/ocean lists and landing art per J5.

## Sources
Used as in J6.4 (accessed 2026-12-26 by the journey planner). I could not re-fetch them in this session (casel.org is not an
allowed host for this session's network), so nothing here adds a new quotation:
- F1 CASEL, "What Is the CASEL Framework?" — the five competency names cited per skill.
- F2 ISBE *Social and Emotional Learning Standards* chart (July 2026) — context only; benchmark codes in §J3.1 need a hand check
  against the PDF before any parent page cites them.
- F4 StopBullying.gov kids' page — background for keeping leaving-out mild and in Crossroads only.
No real-world facts are stated in the game itself; every scenario is fictional and every model is labelled a common classroom model.

## Review flags
- **SEL educator / child psychologist:** the poster's five steps and their wording; the three-slot I-statement (many programmes use
  "I feel… when… because… I need…"); the sarcasm and threat cards; the name-calling cards (mild, behaviour-only); each Crossroads
  card's who/when tag; "change the strategy, not the goal" (no growth-mindset claims); the fixed-ability distractors.
- **Family sensitivity:** no scenario is set in a family or a home; the borrowed bike is a friend's, with no money implied; snacks
  and berries are neutral foods.
- **Inclusion / neurodiversity:** listening is shown as words (a paraphrase), never eye contact; no friend is labelled.
- **Child safety:** no bullying beyond mild leaving-out (Crossroads "game"), no unsafe situations; the frayed-rope card shows telling
  a camp leader as a kind, ordinary choice.
- **Security-privacy (J6.1 rule 3):** `wrong` events record which of our card ids was picked (e.g. `names`, `sarcasm`); decide
  whether to keep them for this world.
