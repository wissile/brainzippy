# Toggle's Toybox Robots (`toybox-robots`)

Ages 3–5 · Computer science library (`cs`, "Code Garden"), **first stop of the Coding journey** ("Learn to code with Toggle") · world host **Toggle**, helper **Puff** (counts every card and hop), cameo **Bobbo** (birthday boy) · music `code-garden-a` (journey theme, D-050) · analytics prefix `tr`.
Code: `src/games/toybox-robots/`. Registry: `src/content/packs/toybox-robots/`. Hands off to **Garden Path** (5–10): the same lime arrow cards, now on a 5×5 grid (`cs.seq.build` is shared, so progress carries over).

## Objective
"Child can give a robot exact step-by-step picture instructions: put steps in an order that builds a finished picture, follow arrow cards one hop at a time, continue a repeating dance, see that each remote button makes the same move every time, spot a silly step, and build a short arrow program that reaches a goal."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `cs.seq.order` | **spec** (docs/curriculum/computer-science.md), registered here at 3–6 | Getting Ready (first, order) | 0–7 | CSTA EK-ALG-PS-01 (precise ordered steps), 1A-AP-08 context |
| `cs.seq.follow` | **spec**, registered here at 3–7 | Robot Hop | 1–7 | EK-ALG-PS-01 |
| `math.pattern.repeat` | existing (math-pattern-parade) | Robot Dance | 2–7 | K pattern work (repeating AB, AAB, ABB, ABC) |
| `cs.io.cause` | **new** (new topic `cs.io`, inputs and outputs) | Remote Control | 3–7 | early-years computing systems: devices respond to inputs (pre-K/K exploration; no code claimed) |
| `cs.debug.spot` | **new** (topic `cs.debug`) | Silly Step | 5–7 | pre-reader step before `cs.debug.sequence` (1A-AP-14 context) |
| `cs.seq.build` | existing (library-cs, Garden Path) | Party Run (finale) | 0–7 | E1-PRO-PD-04, 1A-AP-10 context |

Both spec skills are listed at 5–6 / 5–7 in the spec; they are registered from 3 because this world starts there (update the curriculum doc at integration). **No prerequisites** anywhere (nothing earlier teaches these; a prerequisite outside the world would lock the journey's first stop). **Why not `cs.debug.sequence` for Silly Step** (the plan's choice): it is rated 6–8 and requires `cs.seq.build`, which only Garden Path teaches, so a new 3-year-old's daily plan would lock this world (no cross-world gates, unit-tested with `dayWorlds` for bands 3–5 and 4–6). `cs.debug.spot` is its early-years step; Garden Path's level 5 then teaches `cs.debug.sequence`.

## Story (all voiced, all captioned)
Intro: "Welcome to Toggle's toybox! These wind-up robots love to help." · "Today is Bobbo's birthday party!" · "But the robots do exactly what the cards say. Nothing more!" (a robot has stacked the cone on top of the ice cream) · "Let's make picture cards for them, one step at a time." Between items (after 2, 4, 6): the robots are getting the party ready · Bobbo can smell the cake · nearly party time. Outro: the robot carries the cake to Bobbo · "The robots dance, just like the cards say!" · "You planned every step. Here's your **Robot Coder** sticker!" (the robot holding up an arrow card on a cog badge).

## The robot loop
The child is the programmer. Whatever the child answers, a robot **acts it out exactly**: a silly stack (the cherry under the ice cream), the wrong dance move, the wrong remote button's move, a hop the wrong way with the cake. Misfires are funny and gentle: a bump into a toy block or the rug's edge makes the robot sit down with a puzzled look; nothing crashes, falls apart or makes a failure sound. The result stays on screen while Puff's hint plays. Prediction items (Robot Hop, "what will it do?") do **not** run the robot on a miss, so the second try is still the child's own thinking; the worked model then runs it.

## Five inner games and the finale
Every exercise names its kind in `params.mode`. Index 0–6 of each band rotate through the level's kinds (the newest first); index 7 is the Party Run (`closer: true`). Puff explains each kind the first time it appears in a round (`helper.explainKey = innerGameKey`, D-044); new forms count as their own kind (mixed arrows, the 2-row rug, each Party Run form).

| Game · kind | Scene | Interaction | Answer | Why |
|---|---|---|---|---|
| **Getting Ready · first** | the finished picture pinned up; three picture cards | tap the card the robot does first; it goes on the table (the right one builds the whole picture) | `choice` of 3, shuffled (never the sandwich: two breads) | "bottom first" is visible in the picture, not a household rule |
| **Getting Ready · order** | the picture, the robot's table, 2–4 spaces (1 → 2 → 3 → 4) | tap cards into the spaces (tap a space or the curly arrow to take one back), **Go**; the robot stacks exactly that | `sequence`; two bread slices are interchangeable; **2-card items deal 3 cards (one decoy not in the picture) at random**, so the bottom card can be anywhere and a miss still leaves a real choice | ordering steps to reach a goal; a wrong order makes a silly stack |
| **Robot Hop** | arrow cards (numbered) above a rug | tap the square where the robot will stop; the right square makes it hop card by card (the card it follows lights up) | `choice` of every square except the start | tracing a program; "one card, one hop" |
| **Robot Dance · next** | the robot on a stage; the dance as a row of move cards and a "?" | tap one of three moves; the robot dances the row, then the move picked | `choice` of 3 (the last move again is always on offer when wrong) | repeating patterns; after a miss the repeating groups are coloured |
| **Robot Dance · two gaps** | the row ends in two gaps | tap moves into both spaces (stamps: the same move can go in both), **Go** | `sequence` | continuing a pattern by more than one step |
| **Remote Control · which button?** | the robot (a thought bubble shows the move asked for, as a picture) and Toggle's chart (button → arrow → move); the remote | press a button; the robot does that button's move | `choice` of 3 buttons; remote and chart list the buttons in different orders | input → output, the same every time; reading a key |
| **Remote Control · what will it do?** | the chart, Bobbo's paw on one button | tap the move; the right one makes Bobbo press and the robot move | `choice` of 3 moves | predicting an output from an input |
| **Silly Step · silly card** | the picture, the robot's silly result, its 3–4 cards | tap the card that doesn't belong; it flips to the right card and the robot rebuilds | `choice` (the silly card's position is uniform) | debugging: compare what happened with what was wanted |
| **Silly Step · swapped cards** | four cards, two neighbours swapped (tower or cake only: the sandwich's two breads look alike) | tap either swapped card; they swap back | `choice` with `also` (either card is right) | finding where a program first goes wrong |
| **Bobbo's cake** (finale, level 0 only) | the cake picture | put plate, cake, candle in order, **Go** | `sequence` (closer) | keeps level 0 one inner game: no arrow cards before Robot Hop teaches them |
| **Party Run** (finale, levels 1–7) | a 3 × 3 rug: the robot with the cake, Bobbo, toy blocks; on Bobbo's square the two stand side by side and a success hands the cake over | form 1: tap the arrow pointing to Bobbo; forms 2–4: tap arrow stamps into the spaces (room for one more than needed), **Go** | form 1 `choice` of 4 arrows; forms 2–4 `sequence`, exactly one program of that length works (unit-tested) | building a program to a goal, then around obstacles |

## Levels (screen shows level + 1)
| Lv | New ideas (≤ 3, unit-tested from generated items) | Getting Ready | Robot Hop | Robot Dance | Remote | Silly Step | Party Run |
|---|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand) · first card · order 2 (with a decoy) | first 3 · order 2 | — | — | — | — | Bobbo's cake (order 3) |
| 1 | Robot Hop · 1-card finale (arrows just taught) | first · order 2 | strip of 4, 1–2 cards one way | — | — | — | 1 card (4 arrows) |
| 2 | Robot Dance (AB) · order 3 | first · order 3 | strip of 4 | next, AB | — | — | 1 card |
| 3 | Remote (which button?) · strip of 5 with mixed arrows (counted as one idea: same rug kind, one square longer) · 2-card finale | order 3 | strip of 5, 2 cards one way or 3 turning back | AB | which button | — | 2 cards in a line |
| 4 | "what will it do?" · AAB/ABB · order 4 | order 3–4 | strip of 5 | AB, AAB, ABB | both | — | 2 cards in a line |
| 5 | Silly Step (3 cards) · 2-row rug · a toy block in the finale | order 3–4 | 2 rows of 4, 2 cards | AB, AAB, ABB | both | silly card in 3 | 2 cards around a block |
| 6 | two gaps · ABC · silly card in 4 | order 3–4 | 2 rows of 4 | + ABC, two gaps | both | silly card in 4 | 2 cards around a block |
| 7 | swapped cards · 3 hop cards · 3-card finale | order 3–4 | 2 rows of 4, 3 cards | all | both | silly · swapped | 3 cards around 1–2 blocks |

Progression: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. An all-first-try round climbs at most two bands, so at most two new inner games arrive mid-round, each explained (unit-tested over every level × 20 seeds with ≤ 4 items of one kind per round and the finale last). A band plan (`bandPlan`) varies what the robot builds: no routine twice in a row, and level 0 never repeats the tutorial's ice cream.

## Misconceptions → first-miss hints (diagnosed from the wrong answer; text unit-tested)
| Game | Wrong answer | Misconception | Puff says |
|---|---|---|---|
| Getting Ready · first | the top piece | start at the top | "That one goes on last, at the very top! What goes at the bottom?" |
| | a middle piece | — | "Something goes under that one. What is at the very bottom?" |
| Getting Ready · order | the decoy card used | not checking against the picture | "That card isn't in the picture! Use only the picture's cards." |
| | the stack upside down | build from the top | "Oops, upside down! The robot builds from the bottom up." |
| | wrong first card | any order works | "What is at the very bottom of the picture? That card goes first." |
| | right first, then out of place | any order works | "Good start! Look at the picture again. What goes on next?" |
| Robot Hop | one card early | skipped a card / counted the start | "One card, one hop! Count a hop for every card." |
| | the end of the rug | one arrow moves "all the way" | "One arrow card is just one hop, not all the way!" |
| | the mirror square | arrow direction | "Look at each arrow. Which way does it point?" |
| | anything else | — | "Follow the cards one at a time, one hop for each." |
| Robot Dance · next | the last move again | copy the last item | "Not the same move again! The dance repeats. What comes after?" |
| | a move not in the dance | — | "That move isn't in this dance. Use the dance's own moves!" |
| | a dance move out of turn | — | "Say the dance from the start, one move at a time." |
| Robot Dance · two gaps | last move again / swapped / first wrong / second wrong | copy the last item | "Not the last move again! Say the dance from the start." / "Good moves, but the wrong way round!…" / "Say the dance from the start. What comes next?" (true for AB, AAB, ABB and ABC) / "Good first move!…" |
| Remote · which button | another button (the robot just did its move) | the robot knows what I mean | "Oops! That button makes the robot jump. Look at the chart!" (one line per move) |
| Remote · what will it do | another button's move | reading the wrong row | "That move belongs to the heart button. Find the star on the chart!" (six lines) |
| Silly Step · silly | any card that belongs | not checking against the picture | "That card is in the picture! Find the one that isn't." (one line: distance to the silly card is not a misconception) |
| Silly Step · swapped | a card before / after the swap | fixing the end, not the first error | "That part works! Look further along the cards." / "Look earlier. Where does the robot first go wrong?" |
| Party Run · 1 card | another arrow | — | "Bobbo isn't that way! Which arrow points to Bobbo?" |
| Party Run · program | bump into a block / the edge / too few / too many / another way | one card goes all the way; order doesn't matter | "Bonk! A toy block is in the way. Go around it." / "Oops, that's the edge of the rug! Look where Bobbo is." / "Almost! The robot stopped before Bobbo. It needs more hops." / "Too far! The robot hopped past Bobbo. Count the hops." / "The robot went another way. Which way is Bobbo?" |

Second miss: the worked model on the board (cards fill the spaces one by one, or the robot hops along with numbered footprints, or the right button/card glows), then "Your turn! Press Go" / "Press the glowing one". After a model the praise is "You watched carefully, then did it yourself!" (no praise for steps the child didn't take).

## Accuracy and age notes
- Says **"steps"** and "cards", never "algorithm" (unit-tested). "Program" is used only in grown-up text.
- **Directions are arrows and pictures only**: no left/right words are spoken or shown (unit-tested over every voice line and prompt). Screen-reader labels do describe arrows ("arrow pointing right"), because a blind player needs words; this is the only place the words appear.
- Absolute arrows only (the robot hops the way the arrow points, without turning), as in Garden Path; relative turns come much later (CS curriculum §5).
- Getting Ready routines are stacks shown as a **finished picture**, so the order is decided by what the child sees (bottom first), not by a household convention (no "socks before shoes" ambiguity about who wears what). The cake's order (plate, cake, icing, candle) matches the picture.
- Remote Control: each button always makes the same move (deterministic input → output). The chart is the robot's "instructions"; no claim about how real remotes work inside.
- No claims about screens, coding or brain training in the parent description (unit-tested for "proven", "guarantee", "brain").

## Review flags
- Library `cs` is `[5, 14]`: registry tests fail with "toybox-robots 3–5 outside library cs" until the main agent widens it (expected).
- Clip coverage fails for the 101 new `tr.` lines (≈110 clips with variants) until they are rendered; speakers: `toggle` (prompts, praise, idle), `puff` (help, hints), narrator (story).
- `cs.io` topic and `cs.debug.spot` are new ids; `cs.seq.order` / `cs.seq.follow` are first registered here (a later sibling world must not redeclare them).
- No drag interaction anywhere: every card is placed with a tap (or Enter), which is also the pre-reader-friendly default; drag could be added to the program strip later.
- The robot is new prop art (a sky-blue tin wind-up toy), not a registered character; creative-director review welcome.

## Review fixes (2026-11-29)
Content review: swap items leave out the sandwich (no wrong card looks like a swapped one; unit-tested); 2-card order items deal a decoy at random (bottom card in all three places, unit-tested; new hint `tr.hint.order.decoy`); level 0's finale is "make Bobbo's cake" and Party Run starts at level 1, after Robot Hop; dance two-gap hints say "from the start" (`tr.hint.dance2.restart`, `tr.hint.dance2.notAgain`); one Silly Step hint (`tr.hint.silly.inPicture`); no plate among the ice cream's silly cards; the asked move is shown as a picture in the Remote; move cards carry a symbol badge (clap, spin, wave, jump, beep) so they differ by shape; parent text "no typing and no reading".
QA review: Puff's hint waits until the robot has acted a miss out (new optional skin hook `missDelay`, GameRunner, default 0; act-outs shortened: the dance replays only its last repeat); on Bobbo's square the robot and Bobbo stand side by side and the cake is handed over; hop arrow cards are 64 px beside the rug on short screens; chart pictures larger (no 260 px cap, wider chart column); program spaces sit low in their row on wide screens (Puff appears top right); dimmed choices leave the Tab order while Puff talks; remote buttons get a white/gold focus ring; footprints sit above the robot and the robot steps aside on a footprinted square; disabled tray cards look dimmed; the order model clears the last silly stack; hop square names capitalised.
Obsolete voice ids (clips can be deleted): `tr.hint.dance2.first`, `tr.hint.dance2.copyLast`, `tr.hint.silly.near`, `tr.hint.silly.needed`.
