# Snug's Two-Sides Bridge (`two-sides-bridge`)

Ages 6–9 · library `sel` (Calm Cove) · third stop of "Understand feelings with Snug" (after Feelings Garden 4–7, before Treehouse Talks 9–12) · prefix `tb` · host Snug, helper Hoot · Zuzu and Gloop on the two banks; Bobbo, Puff and Rumble in the scenes. Plan: `docs/curriculum/social-emotional.md` J2 (world), J5 (registry), J6 (safety rules, which override everything here). Code: `src/games/two-sides-bridge/`, pack `src/content/packs/two-sides-bridge/`.

**Skill practice through stories, not therapy or assessment.** Nothing here diagnoses, scores or measures a child's feelings; every learning and engagement claim is a design hypothesis (D-020).

## Objective
"Child can name finer feelings (proud, excited, disappointed, frustrated, nervous, lonely), including two at once, show that two friends can feel differently about the same event and that a joke can feel different to each friend, choose what might help each friend, tell what listening looks like and ask a good follow-up question, choose a real sorry and what it's missing, and sort problems into 'I can try first', 'ask for help' and 'tell a trusted grown-up right away', including telling another grown-up if the first can't help." (J2.1)

| Skill | Declared in | Ages | Prerequisites | Inner game | Levels |
|---|---|---|---|---|---|
| `sel.feel.more` | library-sel | 6–8 | (library-sel: `feel.body`; J5 asks for `feel.basic`) | Feeling Words, Plank Day | 0–11 |
| `sel.persp.two-sides` | library-sel | 6–10 | `feel.more` | Two Sides, the joke that hurt | 1–11 |
| `sel.kind.notice` | library-sel | 5–9 | `feel.basic` | Bridge Opening (finale) | 2–11 |
| `sel.talk.listen` | **here** (topic `sel.talk`, here) | 6–11 | — | Good Listener | 3–11 |
| `sel.talk.apology` | **here** | 6–10 | `kind.notice` | A Real Sorry | 5–11 |
| `sel.help.ask` | **here** (topic `sel.help`, here) | 6–12 | — | Help Signal | 7–11 |

`maxLevel 11`, so the mastery level Lm = 5; every skill has items at L5–11 (`tests/unit/skill-mastery-coverage.test.ts`).

## Story (all voiced, all captioned)
Zuzu lives on one bank of Wobble Creek and Gloop on the other. The same things happen to both of them, but they don't always feel the same. Each time we understand a friend, a plank goes on the bridge (the strip above the board: one plank per solved item, progress only, never a timer). At the end they meet in the middle. `between` lines (items 2, 4, 6) are about the bridge and true at every level. The outro's second line is chosen from the forms the round actually solved (`logic.outroLine`): Help Signal → "You knew when to ask for help."; a sorry and a listening item → "You listened, and found a real sorry."; a sorry only → "You found a real sorry, one that helps fix things."; listening only → "You found what good listening looks like."; two sides or the finale → "You saw how each side might feel."; otherwise "You found the right words for friends' feelings."

## Inner games
| Game · form | Board | Answer | Notes |
|---|---|---|---|
| Feeling Words · name | friend (face + body pose) and a scene bubble; 3 cards (L0–3), 4 (L4+) | `choice` (+ `also`) | Accepted and **contradicted** feelings are authored per scenario (`accepted`, `contra`); nothing else is ever offered. Mixed feelings (nervous and excited; lonely and disappointed) show both fitting cards and accept either. "Lonely" only when the friend wants company; two scenarios show a friend alone and smiling (accepted: happy; lonely offered against it). |
| Feeling Words · which | friend and the asked feeling; 3 story cards | `choice` | Exactly one story fits. An "excited" question never shows a proud story (finishing something can feel exciting), so it shows two disappointed ones. |
| Two Sides | the event in the middle; each friend with a thought bubble of what they wanted; 4–6 feeling cards | `match` + `accept` | The two accepted sets never overlap and every card fits at most one friend; spares fit neither. Tap a card, then a friend (or drag); it checks when both friends have one. |
| Two Sides · the joke (L8) | one friend laughing, one looking down; cards happy, sad, angry | `match` + `accept` | Joker {happy}; other {sad, angry}. Jokes are only about something a friend made (a drawing, a song, a boat…), never looks, body, family or background. The joker role rotates through all six friends (2 each). |
| Bridge Opening (finale, L2+) | both friends' feelings shown (face + word chip) and their thought bubbles; 3 idea cards | `match` | Each idea fits what one friend wanted; the spare is always "Tell them to stop feeling that way" (never fits). The prompt says "Bring each friend an idea that fits what they wanted", so the other friend's idea is unambiguously not it. Idea cards never name a friend or use him/her. |
| Plank Day (finale, L0) | a Feeling Words item about laying a plank | `choice` | 6 scenarios (proud ×2, excited ×2, disappointed ×2). |
| Good Listener · picture (L3) | the talker with a speech bubble; 3 picture cards of the listener | `choice` | Right: turned to the friend and nodding, waiting, or **squeezing a stone** (a friend who fidgets is listening). Not: both talking at once; playing ball facing away. **Never eye contact.** |
| Good Listener · ask (L6) | talker and listener; 3 question cards | `choice` | One on-topic question; a change of topic; a dismissal ("Kites are boring." — quoted distractor). |
| A Real Sorry · pick (L5) | the accident, the friend who did it, the other friend | `choice` | "Sorry I … . Can I help …?" vs "Sorry, but …" vs "Sorry!" and running off. The "but" cards are written long so length never gives the answer away (test). |
| A Real Sorry · missing (L11) | the friend's partial sorry in a speech bubble | `choice` | 8 sorries miss the fix, 4 miss what happened; distractors "But you put it in my way." and "Whatever." |
| Help Signal · sort (L7, L9) | lighthouse lamps ("I can try first", "Ask for help", from L9 "Tell a trusted grown-up right away"); 3–4 problem cards; **Ready** | `match` + `accept` | Hurt, lost, unsafe or repeated unkindness → only "right away". Two lamps (L7–8): try-only and ask-only cards (a both-lamp card would be free). Three lamps: at least one right-away card, sometimes a card both small-problem lamps take. |
| Help Signal · keep telling (L10) | the problem, the friend, a busy grown-up | `choice` | "Tell another trusted grown-up" (3 wordings) vs keeping it secret vs giving up. A grown-up is never shown too busy for someone hurt. |

## Levels (screen shows level + 1; one new idea each)
| Lv | New idea | Slots 0–6 (newest first) | Finale |
|---|---|---|---|
| 0 | tutorial: proud, excited, disappointed | which name which which name which which | Plank Day |
| 1 | the same event, two different feelings | sides name which sides name sides which | a Two Sides item |
| 2 | what could help each friend | sides name sides which name sides name | Bridge Opening |
| 3 | what listening looks like | listen sides name listen sides name listen | Bridge Opening |
| 4 | three more words (frustrated, nervous, lonely), a fourth card | name listen sides name listen sides name | Bridge Opening |
| 5 | a real sorry | sorry name listen sorry sides name sorry | Bridge Opening |
| 6 | a good follow-up question | ask sorry sides ask name listen ask | Bridge Opening |
| 7 | small problems: try first or ask for help | sort ask sorry sort name sides sort | Bridge Opening |
| 8 | a joke can feel different to each friend | joke sort name joke ask sorry joke | Bridge Opening |
| 9 | hurt, lost or unsafe: tell a trusted grown-up right away | sort joke ask sort name sorry sort | Bridge Opening |
| 10 | if the first grown-up can't help, tell another | another sort sides another name ask another | Bridge Opening |
| 11 | review; what's missing from a sorry | missing (sort\|another) joke missing name (listen\|ask) (sorry\|sides) | Bridge Opening |

Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. A level's new form holds slot 0 of its band, so it is served first (the variety key is the form itself in every band, so a child stepping down through several bands still meets at most four of one form); Hoot explains each inner game (and the fourth card, and the third lamp) the first time it appears in a round. **No repeats in a round:** one round plan per round seed deals every bank least-recently-used, level by level; Two Sides and the finale share event themes, both Good Listener forms share topics, both sorry forms share accidents (unit-tested over 12 levels × 40 seeds × 5 play patterns, with the at-most-4-of-one-form rule).

**Bank size:** 1 tutorial, 6 Plank Day, 18 + 19 Feeling Words, 15 stories, 12 + 10 Two Sides, 12 jokes, 14 finales, 12 listening, 12 questions, 12 accidents (two forms), 30 Help Signal cards, 12 keep-telling items: 185 authored scenarios.

## Misconceptions → first-miss line (Hoot; chosen by the pair shown / picked)
| Pick | Line |
|---|---|
| a feeling on the other side of the face (a smile vs a frown) | `tb.hint.up` "Look at {friend}'s face. It's a big smile! What happened?" / `tb.hint.down` "… It isn't smiling. What happened?" |
| a feeling on the same side | the fitting feeling's situation clue, as a question: done all on their own (proud), coming soon (excited), hoped for and didn't happen (disappointed), keeps not working (frustrated), about to do (nervous), wants someone to be with (lonely) |
| "lonely" for a friend alone and smiling | `tb.hint.lonely` "Being alone isn't always lonely. Look at {friend}'s smile." |
| a mixed pair | `tb.hint.cue.next` "What is {friend} about to do? How might that feel?" |
| which: another story | the asked feeling's clue ("something a friend did themselves", "something fun coming soon", "something hoped for that didn't happen") |
| Two Sides: the other friend's feeling | `tb.hint.sides` "Look at each friend's thought bubble. What did each one want?"; a spare → `tb.hint.look` |
| joke: "happy" for the friend looking down | `tb.hint.joke` (impact, never blame); sad or angry for the joker → `tb.hint.joke.laugh` |
| finale: the stop card / the other friend's idea | `tb.hint.stop` "Feelings can't be switched off…" / `tb.hint.wanted` |
| listening: talking at once / facing away | `tb.hint.over` / `tb.hint.away` |
| question: change of topic / dismissal | `tb.hint.topic` / `tb.hint.dismiss` |
| sorry: "Sorry!" and run / "Sorry, but…" | `tb.hint.sorry.more` / `tb.hint.sorry.but` "After 'but', is it still a sorry?" |
| missing: blame / "Whatever." | `tb.hint.sorry.but` / `tb.hint.whatever` |
| Help Signal (safety first) | a right-away card elsewhere → `tb.hint.now` "…a grown-up needs to know right away. That's not tattling."; right away for a small problem → `tb.hint.try`; ask on a try-only card → `tb.hint.self`; try on an ask-only card → `tb.hint.reach` |
| keep telling: keep it / give up | `tb.hint.secret` / `tb.hint.another` |

**Second miss:** Snug: "Let's look together." Then the board says the scenario's model line (the clue and the fitting feeling or idea) and what to press; every fitting card glows (box-shadow) and only fitting moves are possible (errorless). Safety models add "If the first grown-up can't help, tell another. Keep telling." and "You won't be in trouble for telling." (J6.1 rule 8).

**Praise** (`praiseFor(ex, state)`, Snug): names the friend ("Yes! You read what happened to Zuzu.", "Zuzu and Gloop feel different things. You looked at both sides!", "Gloop is paying attention. That's listening!"); with two fitting feelings, it adds the one the child didn't pick ("Yes, and maybe excited too. Two feelings at once!"); after a hint, "You looked again, and found one that fits." Never ability words.

## Accessibility
- Every prompt, scenario and card is spoken and captioned; cards have a word plus a face or picture; Snug reads the cards after the prompt (pre-readers), and again after "Hear it again". Card names are also spoken on keyboard focus and when a card is picked up. No press-and-hold.
- Pick-one boards: a tap chooses. Two-friend boards and Help Signal: tap-tap, drag, or keyboard (Tab to a card, Enter, focus moves to a friend or lamp, Enter). Focus moves programmatically **only for keyboard users** (the `tb-kbd` class follows the last input); a mouse or touch miss never moves focus. Used cards leave the Tab order.
- `sr-only` scene descriptions give each friend's thought bubble and feeling in words.
- Targets ≥ 64 px (the band starts at 6); text ≥ 12 px; DejaVu Sans checked in the six-viewport sweep.
- No state by colour alone: ✓ and ✗ marks, a dashed empty slot with "?".
- Reduced motion: clouds, water, plank drop-in, clue pulse and model glow all stop; the glow stays as a still box-shadow; the focus outline is never replaced.
- Miss sound: a single soft, neutral note (`skin.missSfx`), never the engine's wrong-answer sound.

## Changes from the plan (J2) and why
1. **Pick-one items answer on a tap** (as in the Money worlds) rather than tap-to-hear then bring; pre-readers hear every card from Snug's reading and from keyboard focus. Two-friend and Help Signal boards keep tap-to-pick-up (which speaks the card).
2. **Level 0 slots** are `which name which which name which which` so the tutorial (a name item) and Plank Day keep the round at ≤ 4 of one form.
3. **"Which" asks for excited never sit beside a proud story** (finishing something can feel exciting too); the plan didn't say.
4. **Finale prompt** reads "Bring each friend an idea that fits what they wanted" (not "What could help each friend?"), so the other friend's idea is unambiguously not it (J0 answer rule 3).
5. **"Angry" is a card only in the joke** (J2.4 lists it for the joke's hurt friend; it is not one of J2.3's card words).
6. **Three extra outro lines** (`.listen`, `.sorry` besides `.talk`) so the outro never says "You listened" after a round with a sorry but no listening.
7. **Hint and praise lines name the friend through `{one}`** (the exercise's `objectKind` is `tb-<friend>`, mapped in the catalogue's `objects`), Feelings Garden's pattern, because the runner passes only number params to those lines. The prompt pill's icon is always a neutral plank.
8. **Help Signal "both" cards** appear only with three lamps (with two, a card both lamps take would be free).
9. **A Real Sorry · missing** uses 3 cards with one right part (the plan allowed `also` for two fixes; one is clearer).
10. Line length: prompts ≤ 15 words (the plan says ≤ 14; a few two-friend prompts need 15), other lines ≤ 19.

## Sources
The plan's sources (`social-emotional.md` J6.4, F1–F9), accessed by the journey planner on 2026-12-26. **I could not re-fetch them from this machine on 2026-12-26** (the network policy here blocks those hosts), so no quote here is newly verified; the world uses them only as the plan does:
- F1 CASEL, "What Is the CASEL Framework?" — competency names cited in the skills table.
- F2 ISBE *Social and Emotional Learning Standards* chart — context only; benchmark codes need a hand check against the PDF.
- F4 StopBullying.gov kids' page — "talk to an adult you trust"; the joke and repeated-unkindness items follow it (tell a trusted grown-up; never fight back).
- F5 NSPCC Learning, "safe adults" — flagged (see below), not adopted.
- F6 Nationwide Children's Hospital, "Safe Adults at School" — "keep telling", more than one trusted adult (read as a paraphrase by the planner).
- F7 Barrett et al. (2019) — faces are clues, not proof: every item says "might feel", shows the situation and accepts several feelings where they fit.
The three-part sorry and the try / ask / right-away lamps are common classroom teaching models, presented as "one useful way", not research findings (J6.2 item 8).

## Integration notes (main agent; shared files)
- `packs/library-sel`: `sel.feel.more` prerequisite `feel.body` → `feel.basic` (J0 change 5; otherwise a new 6- or 7-year-old finds the bridge locked); ages `[3, 14]` once all four worlds exist.
- Pack registry: `packs/two-sides-bridge` is picked up by the glob (no index edit needed). `EXERCISE_PREFIX` has `"two-sides-bridge": "tb"` (appended here).
- Calm Cove trail stop, `paths.test.ts` A2 (`sel` 6–8 → `two-sides-bridge`), islands, landing art: J5 checklist.
- Music: `music: "calm-cove"` (no `-b` variant used).
- House phrase: "trusted grown-up" (as in the cyber worlds), pending the child-safety specialist's call on "safe grown-up" (F5).

## Flagged for review (publication waits for these; play can proceed)
- **Child-safety specialist:** every Help Signal card and its lamp; the wording "hurt, lost or unsafe"; "Someone asked Zuzu to keep an unsafe secret" and "Someone keeps calling Gloop names" (keep telling); "trusted" vs "safe" grown-up (F5).
- **SEL educator / child psychologist:** every `accepted` / `contra` list (especially proud scenarios offering "sad" and "disappointed" but never "excited"; excited scenarios offering "proud"); the lonely rule items; the three-part sorry; the joke items (never shaming the joker); whether a dismissal card ("Kites are boring.") is an acceptable distractor; the try-first vs ask-for-help split (asking for help is never wrong in life; the lamp teaches trying small things first).
- **Inclusion / neurodiversity:** the listening pictures (no eye-contact cue; the friend squeezing a stone is listening; is "plays ball, facing away" fair as not listening?).
- **Family sensitivity:** no family or home settings (the only "home" is the help card "Tell a grown-up at home"); foods are neutral (cupcakes, cake, a snack box).
