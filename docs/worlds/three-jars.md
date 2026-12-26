# Budge's Three Jars (`three-jars`)

Ages 5–8 · Money library (`money`, "Market Square"), **second stop of the Money journey** ("Learn about money with Budge": Pretend Shop 3–5 → **Three Jars 5–8** → Lemonade Stand 7–10 → Month Planner 9–12 → Orchard of Choices 12–14) · world host **Budge** (mascot) · helpers who pop in to explain and after a first miss: **Puff** (coins and counting), **Budge** (buying and needs; Bobbo then stands in the mascot spot, so there are never two Budges) and **Rumble** (jars and goals) · **Bobbo** is the saver · music `market-square` · analytics prefix `tj`.
Code: `src/games/three-jars/`. Registry: `src/content/packs/three-jars/`. Plan: `docs/curriculum/money.md` J0, J2, J5, J6. Content review: 2026-12-25 (curriculum-designer; fixes listed below).

## Objective
"Child can name each US coin's value and see that a smaller coin can be worth more, count a collection by its value (by ones, fives, tens and twenty-fives, starting with the coins worth the most), compare the money in a jar with a price (enough, exactly enough, not enough, and how much more), sort what a trip needs from fun extras, split money into Save, Spend and Share jars by a picture plan, and count the weeks to a saving goal."

| Skill | Status | Inner game · forms | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `money.coins.value` | **new**, 5–8, prerequisite `money.coins.identify` | Coin Detective · value, most, match | 0–16 | TEKS 1.4(A) (M17) |
| `money.coins.count` | **new**, 5–8, prerequisite `money.coins.value` | Count the Jar · one kind, mixed | 2–16 | TEKS 1.4(C) (M17); CCSS 2.MD.8 (M18) |
| `money.spend.afford` | **new**, 5–8 (topic `money.spend`), prerequisite `money.coins.exchange` | Toy Fair · buy, enough, how much more | 3–16 | NSPFE Spending 4-1c (prioritise spending within limited resources; loose fit) (M11) |
| `money.spend.needs-wants` | spec; **declared in pretend-shop** (temporary stub here, see Integration) | Packing Time | 5–16 | TEKS K.9(D) (primary, M17); NSPFE has no direct grade-4 benchmark for needs and wants |
| `money.save.jars` | spec, **5–8** (spec 7–9), prerequisite `money.coins.value` | Split the Jars · halves, three equal jars, unequal plans | 6–16 | TEKS 1.9(C) (M17); NSPFE Saving 4-1 and 4-1b (saving now to buy later), Spending 4-2 (money can add to someone else's satisfaction: Share) (M11) |
| `money.save.goal` | spec, **5–8** (spec 7–10), prerequisite `money.save.wait` | Goal Chart (finale) | 0–16 | NSPFE Saving 4-2a (map out a savings plan for a future purchase) (M11) |

The NSPFE codes are **grade-4 end points that this 5–8 world builds toward**, not benchmarks it reaches. Every skill has items at or above the world's mastery level (Lm = 8), so each can be mastered here (skill-mastery-coverage test).
Day one (unit-tested with the daily planner): a new 6–8 child is planned into this world (its outside prerequisites, `coins.identify`, `coins.exchange` and `save.wait`, all end at 6, so the 6–8 band assumes them by age). A 3–5 child meets it once Pretend Shop's skills are practised.

## Story (all voiced, all captioned)
Intro: "Bobbo helped at the market stand all week, and he earned some coins!" · "He wants a sticker book now, a big kite later, and to help the animal shelter." · "Budge has an idea: three jars. Save, Spend and Share!" · "Rumble will help us plan, one coin at a time." Between items (after 2, 4, 6): "Clink! The coins are adding up." (Puff) · "The Save jar is getting fuller." (Rumble) · "The kite is almost in reach!" (Bobbo). Outro: "Bobbo's kite flies over Market Square!" · then, from what the round played, "You counted coin values and followed the plan for every jar." (a round with a split) or "You looked closely at the coins and counted the weeks to the kite!" (the Save jar the round filled, beside the Spend and Share jars) · "Here's your **Jar Planner** sticker!" (three little jars with kite, book and paw icons, the Save jar fullest, a star-emblem dime on top). The money is earned at a market stand (J0 change 8): work is ordinary and good, and no family is assumed to give birthday money or an allowance. The animal shelter is fictional.

## Bobbo's Save jar (progress)
A strip above every board holds eight dashed coin spaces; each solved item drops one coin in. It moves only when an item is solved, never on a timer. Decorative (aria-hidden) with an sr-only "Bobbo's Save jar: 3 of 8 coins saved this round". The outro shows the jar.

## House coins
- **Real relative sizes** (US Mint, M12): dime 17.91 mm < penny 19.05 mm < nickel 21.21 mm < quarter 24.26 mm. Every coin is drawn to that scale (`coinPx`: with the dime at 64 px, the penny is 68, the nickel 76 and the quarter 87 px); in a card or a jar the coin takes its true share of the space.
- **Real colour family and edge** (M12): the penny is copper, the others silver; the penny and nickel have smooth (plain) edges; the dime and quarter have ridged (reeded) edges, drawn on the outline itself (content review L5).
- **Two faces.** The *emblem face* has an original Market Square emblem and no numeral: penny an acorn, nickel a shell, dime a star, quarter a sun. It never shows a portrait, building, eagle, shield, torch, flag or motto. The *value face* has the numeral and ¢. Coin Detective shows the emblem face; the coin flips to its value face **only when the answer is right or in the worked model** (content review M1; under reduced motion the value face fades in). Counting, paying and splitting use the value face; the one-penny-a-week chart uses the emblem face (M3).
- **The toy note** ($1 a week on the Goal Chart from level 10) is peach and rounded, says PLAY and has a jar emblem; it resembles no US note. Every money chart draws **one $1 note per dollar** (and one dime per 10¢), so the picture counts true; the two-saver charts share one scale (H2).
- Labels: on the emblem face a coin is labelled by its look ("Coin: tiny, silver, ridged edge, with a star"), so the label never gives the answer; on the value face by name and value ("dime, 10 cents").

## Six inner games (the Goal Chart is the finale)
- **Coin Detective · value** — one coin (emblem face) in Puff's magnifier and three value cards. Before the quarter (level 8) the cards are always 1¢, 5¢ and 10¢ (every order dealt in turn); from level 8 the coin's value plus two others, with 5¢ whenever the coin is a dime. After a first miss, the coin whose value was said appears beside this one at true scale, emblem faces up ("5¢ is this one"), so colour, edge and emblem can be compared; the hint names the one feature that differs (H4).
- **Coin Detective · most** — three different coins. Before level 14 they are the penny, nickel and dime, so the right answer is the small dime with the bigger nickel beside it; from level 14 the quarter appears (always with a dime). J2.4's "the least" variant is left out (one new idea per level).
- **Coin Detective · match** (level 8) — the four coins onto five value cards: 1¢, 5¢, 10¢, 25¢ and a spare 50¢ card that matches no coin, so the last coin is never free. Tap a coin, then a card (or drag); a card holds one coin. Ready checks. Coins checked right stay (✓, value face); the others go back emblem face up until the model.
- **Count the Jar · one kind** — 2–10 pennies or nickels; dimes from level 9. Three amount cards: the value, the number of coins (when different) and the value ± one coin.
- **Count the Jar · mixed** (level 11) — at least two kinds, 3–10 coins, at most 5 pennies, ≤ 99¢ (≤ $1.00 with quarters), stacked starting with the coins worth the most. Cards: the value; the number of coins, or every coin counted by the step of the coin worth the most; the value ± one coin of a kind in the jar.
- **Toy Fair · buy** (level 3) — Bobbo's jar (5–80¢, counted by the child) and three toys with ¢ tags; exactly one tag is at most the jar, the other two above it and different; 40 % of right tags are exactly the jar. Tags move in 5¢ steps when the jar has no pennies. One-kind jars until level 10, mixed from level 11. "Hear it again" reads each toy's name and price.
- **Toy Fair · enough** (level 12) — one toy: "Enough, with some left", "Exactly enough" or "Not enough", each card with a little jar ▸ sign ▸ tag picture; the three outcomes take turns (about 1/3 each).
- **Toy Fair · how much more** (level 13) — never enough: the gap is 1–20¢; the cards are the gap, the whole price and the jar.
- **Packing Time** (level 5; game id `camping`) — a trip picture and four things, two needs and two fun extras from the trip's row, into **Need for the trip** and **Fun extra** bags; excluded things are never offered. Ready checks.

  | Trip | Needs | Fun extras | Excluded (arguable either way) |
  |---|---|---|---|
  | camping on a cold night | warm jacket, sleeping bag, water bottle, flashlight | kite, toy guitar, comic book, glow stickers | blanket, snacks |
  | a day at the beach | sunscreen, water bottle | beach ball, pail and shovel, toy boat | sun hat, snacks, towel |
  | a rainy walk | raincoat, boots | toy duck, bubble wand | umbrella hat |
  | a school morning | backpack, sneakers | toy car, sticker sheet | water bottle, lunch box |
  | a picnic in the park | food basket, water bottle | kite, ball, party hat | picnic blanket |
  | a hike up the hill | walking shoes, water bottle | toy binoculars, kazoo | map, snacks, hat |

  Every need passes the game's own test, "could the trip work without it?" (content review M4). The lunch box is excluded because it assumes a packed lunch.
- **Split the Jars · halves** (level 6) — 4, 6, 8 or 10 coins of one kind and a plan Save ■ Spend ■: fill the named jar (Save or Spend) by tapping or dragging coins into it; Ready checks the jar's total in cents. The other jar fills itself once it's right.
- **Split the Jars · three equal jars** (level 7) — 1 : 1 : 1 with Save, Spend and **Share**; the asked jar takes turns Share, Save, Spend (M6). Pennies or nickels (dimes from level 9), at most 10 coins.
- **Split the Jars · unequal plans** (level 14) — 2 : 1 : 1 or 3 : 1 : 1 (Share always one part); the asked jar is Save in 3 items of every 5. The equal split is never right in these items (it isn't a whole number of coins).
- **Goal Chart** (finale, `closer`) — a column per week, coins (or toy notes) stacking up, a goal line with the kite: "How many weeks until he has …?" with week cards (w − 1, w, w + 1). Levels 0–3: one penny a week, 3–10 pennies (level 0's columns are numbered from the start, so it is plain counting); 4–9: 10¢ a week to 20–60¢; 10–14: $1 a week to $3–$10; 15: a head start ($2–$4 saved, $1 a week; the cards include G ÷ R, the head start ignored); 16: a head start or two savers with the same goal ("Who reaches the goal first?": Bobbo, Rumble or Same week). Each new weekly amount has its own first-appearance explanation (M2).

## Levels (screen shows level + 1; one new idea each, content review M2)
| Lv | New idea | The band's seven slots | Goal Chart |
|---|---|---|---|
| 0 | tutorial: penny 1¢ and nickel 5¢ | value goal value goal value goal value | pennies (numbered) |
| 1 | the small dime is worth more | most value goal most value most value | pennies |
| 2 | count a jar of one coin kind | same value most same most value same | pennies |
| 3 | which toy can he buy | buy same most buy goal same most | pennies |
| 4 | 10¢ a week | goal buy same most goal same buy | 10¢ a week |
| 5 | needs vs fun extras for a trip | sort buy same sort most buy sort | 10¢ a week |
| 6 | split in halves | halves sort buy halves same most halves | 10¢ a week |
| 7 | three equal jars (Share appears) | plan halves sort plan buy same plan | 10¢ a week |
| 8 | the quarter | match value most match sort (halves or plan) value | 10¢ a week |
| 9 | dimes, up to $1 | same buy (halves or plan) same match sort buy | 10¢ a week |
| 10 | $1 a week (the toy note) | goal same match buy goal sort (halves or plan) | $1 a week |
| 11 | count mixed coins, worth-the-most first | mixed match buy mixed sort (halves or plan) mixed | $1 a week |
| 12 | enough, exactly enough or not enough | enough mixed buy enough sort (halves or plan) enough | $1 a week |
| 13 | how much more | more enough mixed more sort match more | $1 a week |
| 14 | unequal plans | plan (value, most or match) mixed plan (buy, enough or more) sort plan | $1 a week |
| 15 | a head start | as level 14 | head start |
| 16 | two savers | as level 14 | head start or two savers |

Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`; slot 7 is always the Goal Chart (`closer`). A level's new forms share the variety key "new", so the round serves one of them first. Each form (and each Goal Chart kind) is explained by its helper the first time it appears in a round; the tutorial's explanation names only the penny and the nickel. At most 4 items of one form in a played round (unit-tested over 5 answer patterns × 30 seeds × 17 levels). The table is unit-tested for exactly one new thing per level.

**No repeats in a round.** A round plan (`roundPlan`, one per round seed) deals every bank level by level, slot by slot, always taking the entry used longest ago: coins and card orders, jars (27 one-kind, 1,000+ mixed), 18 toys, 6 trips, 12 halves set-ups, the plan set-ups and the goals. Unit-tested over 60 seeds × 5 patterns × 17 levels: a played round never repeats an item, a jar, a toy, a trip, a split or a goal. The tutorial's penny and card order comes back last in its bank.

**Pools below J2.4's sizes (content review L7), documented:** goal banks hold 8 penny goals, 5 dime goals and 8 dollar goals (J2.4: ≥ 15 per band), and there are 18 one-kind jars before dimes and 27 after (J2.4: ≥ 30 per counting form). A round plays one finale and at most 4 items of a form, and the round plan never repeats one inside a round, so these pools are enough; daily variety is smaller than the spec asked. Coin Detective has only 2–4 coins, so the same coin can come back in a round, always with a different card order; before level 14 "worth the most" always shows the penny, nickel and dime.

## Models (every number is a game number)
- All money is integer cents in data, generators, solvers and validation. Up to $1 amounts show as ¢ (45¢); from $1 as $x.yy ($3.00).
- Counting: the value is the sum of the coins' cents (`value`); Puff's model counts starting with the coins worth the most (`runningTotals`: 10, 20, 30, 35, 40, 41).
- Toy Fair: jar T and price p; the outcome is T > p (enough, with some left), T = p (exactly enough) or T < p (not enough); how much more is p − T.
- Split: T = parts × k coins of one kind; jar j gets plan[j] × k coins (`split`). The board submits the asked jar's total in cents.
- Goal: rate R, goal G, head start S; w = (G − S) ÷ R, whole weeks 2–10 only. Charts draw one unit per coin, dime or dollar (`chartUnit`, `unitsFor`). Two savers: the one with fewer weeks, or the same week; one always has the bigger head start and the other the bigger weekly amount, so neither alone decides (L3).

## Misconceptions → diagnosed first-miss line
| Wrong answer | Misconception | Line (speaker) |
|---|---|---|
| "worth the most": the nickel over a dime | the bigger coin is worth more | `tj.hint.size` (Puff; the coins are side by side) |
| a coin answered as another coin's value (value cards, or a card in match) | — | `tj.hint.is.{value}.{cue}` (Puff), the cue being the one feature that differs between the coin shown and the coin named: penny vs silver coin → colour (`.copper` / `.silver`); nickel vs dime or quarter → edge (`.smooth` / `.ridged`); dime vs quarter → emblem and size (`.star` / `.sun`). E.g. a penny named 5¢: "5 cents is the nickel's value, and the nickel is silver. This coin is copper." (H4) |
| a coin on the spare 50¢ card | — | `tj.hint.is.50` (Puff) |
| "worth the most": the penny, nickel or dime when another is worth more | — | `tj.hint.most.{1,5,10}` (Puff) |
| the number of coins | counting coins instead of value | `tj.hint.coins` (Puff) |
| the value ± one coin | a skip-count slip | `tj.hint.skip.{1,5,10,25}` (Puff) |
| every coin counted by one step | every coin counts the same | `tj.hint.mixed` "…Start with the coins worth the most, then switch." (Puff) |
| a toy that costs more than the jar | not comparing price and money | `tj.hint.afford` (Budge) |
| "not enough" when T ≥ p, "some left" when T = p, "exactly" when T > p | — | `tj.hint.compare` (Budge) |
| "enough" or "exactly" when T < p | — | `tj.hint.short` (Budge) |
| how much more: the price / the jar | the price is the gap | `tj.hint.price` / `tj.hint.jar` (Budge) |
| a fun extra in Need / a need in Fun extra | wants are needs / needs are optional | `tj.hint.fun` "…fun extras are fine! Could the trip work without it?" / `tj.hint.need` (Budge); then the board says how many are already right ("2 in the right bag. Check the others!") |
| all the coins in the asked jar | "all of it" | `tj.hint.all.save` "…Saving doesn't mean never spending!", `tj.hint.all.spend` "…Some goes in Save, for later!", `tj.hint.all.share` (Rumble; one per jar, H3) |
| one part for Save (2 or 3 parts) | equal is the only fair split | `tj.hint.equal` (Rumble) |
| Save's part in the Spend or Share jar | another jar's part | `tj.hint.which.save` (Rumble) |
| too few / too many otherwise | — | `tj.hint.half.few` / `.many`, `tj.hint.plan.few` / `.many` (Rumble) |
| weeks ± 1 | counts the start or misses a week | `tj.hint.weeks` (Rumble) |
| G ÷ R with a head start | ignores what's already saved | `tj.hint.start` (Rumble) |
| two savers: the one with the bigger head start / the one who saves more each week / "Same week" when one is first / a name when they tie | one feature decides | `tj.hint.race.start` / `.race.rate` / `tj.hint.race` / `tj.hint.race.same` (Rumble, L3) |

No hint says "wrong", and no line calls a want bad, silly or a waste (unit-tested). The helper on screen is the one whose voice speaks the line.

**Hint ladder.** First miss: the wrong option gets a ✗ chip and goes grey, leaves the Tab order, and focus moves to the first live option. Coin Detective · value shows the named coin beside the shown one (no value face, M1); most flips only the coin tried; counting coins become touch buttons and a skip-count track ticks as each is touched; Toy Fair shows the jar and price bars (with their amounts and a text equivalent); the plan's tiles light up one by one; the Goal Chart's columns get week numbers. Second miss (worked model, errorless, introduced with "Let's look together."): the coins flip; Puff counts aloud, the coins worth the most first, and the child taps the glowing total; coins and things go to their cards and bags one by one and Ready glows; Rumble fills the plan part by part and leaves the asked jar's last coin glowing; Rumble jumps week by week and the child taps the glowing week card.

## Accessibility
Targets ≥ 64 px throughout (the world spans 5–8). Prompts are spoken and captioned, and the prompt pill says what the voice says. Budge reads the word and amount cards (and the toys' prices) aloud after the prompt and the explanation, and **Hear it again** reads the cards still in play again at any time. Every control is a `<button>` with an action `aria-label` and a `data-testid`; scenes carry an sr-only description the controls point at (jar contents by kind, never the total before the answer). Every form works by tap, tap-tap or drag, and by keyboard (Tab, Enter; Backspace takes the last coin or thing back); placed things leave the Tab order; a new board focuses its first usable control for keyboard users. Results show ✓/✗ and a word, never colour alone. Reduced motion: no coin flips (the value face fades in), nothing loops, the model glow is a still dashed border.

## Content review fixes (2026-12-25)
- **H1** "Biggest coins first" → "start with the coins worth the most" in the voice (help, hint, praise `tj.praise.worthmost`), objectives, parent copy and this doc. **H2** charts draw one $1 note per dollar (one dime per 10¢), the race charts share one scale; unit test over every race and week. **H3** one "all of it" line per jar; unit test. **H4** coin-identity hints are chosen from the (shown, named) pair by the feature that differs; no lone-coin size cue; unit test over all twelve pairs.
- **M1** the coin flips only when right or in the model; the first miss shows the named coin beside it. **M2** 17 levels with one new idea each (table above), a numbered level-0 chart, per-kind goal explanations, a penny-and-nickel tutorial explanation; J2.4's "least" variant left out. **M3** the one-a-week chart uses pennies, emblem face up. **M4** trip needs tightened (table above). **M5** the outro line follows the round; the second-miss line is "Let's look together." for every form. **M6** three equal jars (Share) at level 7. **M7** alignment codes from the 2021 standards (table above). **M8** pail and shovel, allowance, market stand.
- **L1** toy prices read aloud. **L2** jar ▸ sign ▸ tag pictures on the Enough cards. **L3** no dominated races; diagnosed race hints. **L4** praise reworded ("You looked past the size and found the dime's value!", "You compared what the coins are worth!"). **L5** reeded outline. **L6** Toy Fair · buy jars start at 5¢. **L7** pool sizes documented above. **L8** the one-step distractor that equals value + 10 is diagnosed as one-step (unit test covers every distractor's diagnosis); the dead equal-split branch in `splitMiss` is gone. **L9** "Camping Trip" is now "Packing Time". **L10** `tj.help.halves` ties the halves to the plan. **L11** sources dated by session below; the parent card notes half-dollar and $1 coins.

## QA / accessibility review fixes (2026-12-26)
- **B1** thing pictures fill their cards (grid stretch, svg 100%). **H1** jar coins: the inside pads by the panel's height as well as its width (the glass stretches, so a wide short jar kept almost no room); kind stacks are as wide as their coin, pack into measured rows, and the step between coins shrinks so the tallest stack fits; the front (bottom) coin carries the value; on short landscape screens the bars sit under the toy and the jar keeps the full height. **H2** touch coins pick the column count that fits both ways; the skip track is one line of whole totals (older ones hidden, "…" before them). **H3** keyboard: after a counting miss focus goes to the first touch coin, each touch moves on, after the last coin to the first live amount card.
- **M1** one live announcement per action. **M2** both race charts share columns (an empty "Now" on both), small charts show whole-dollar amounts above each column, the goal tag sits beside the saver's name and the goal line uses the stacks' scale. **M3** after a miss in match / sort / split, focus leaves the disabled Ready for the first live coin or thing. **M4** tray, pools and pile point at the scene description. **M5** "weeks" is ink on a white pill.
- **L1** card words wrap at spaces and shrink on narrow cards. **L2** comparison and equals signs are drawn strokes, not glyphs; a short, narrow card shows only ✓ / ✗ (the word stays in its label) so the picture keeps its room. **L3** running totals sit under the coin (inside the touch button's label slot), never over its numeral. **L4** ✓ inside the chip. **L5** goal tag flips under the line when the line is high. **L6** dead "steps high" text removed. **L7** the value compare text is a non-live note. Also: the jar's total tag is in the top corner (clear of the stacks' "× n"), number-card numerals have line-height 1.35 so their glyph box clears the unit pill, sort cards widen in short pools.

## Changes from the plan (J2) and why
1. **17 levels, not 10** (content review M2): every Goal Chart change and every new coin range gets its own level.
2. **Penny goals 3–10** (J2.4: 3–6 coins): levels 0–3 hold several penny-goal items; with four sizes a round met the same goal twice.
3. **Two savers can finish in the same week** (J2.4: "never a tie"): every pick-one has three options, so the third card is "Same week" and is right in some races.
4. **Toy Fair jars are counted, not labelled**: the jar total appears only with the bars after a miss.
5. **Halves have two jars** (Save and Spend); three equal jars come next, at level 7.
6. **No "least" item** (J2.4 L9 "sometimes the least"): left out to keep one new idea per level.
7. **The first miss in Coin Detective no longer flips the coin** (J2.6): it shows the named coin beside it instead (M1).
8. **The trip table is tighter than J2.3** (M4), and the school row's lunch box is excluded.
9. Prompts carry their amounts in the voice (`tj.prompt.goal.*` with pre-rendered variants), so the pill and the caption match.

## Integration notes (main agent)
- **TEMPORARY stubs** in `packs/three-jars`: topics `money.spend`, `money.save` and skills `money.coins.identify`, `money.coins.exchange`, `money.save.wait`, `money.spend.needs-wants` (values exactly as J5). Delete the block once `packs/pretend-shop` is merged.
- **Library ages**: `packs/library-money` `ages: [7, 14]` → `[3, 14]` (J5) is in its own one-line commit on this branch (needed for `checkRegistry`); Pretend Shop needs the same line.
- Analytics prefix `"three-jars": "tj"` added (append-only).
- J2.3/J2.4/J2.6 in money.md should take the changes above (trip table, 17 levels, no "least", the first-miss comparison).
- Still the main agent's: the e2e LIVE/FOG lists, the Market Square island art (trail stop), the JOURNEYS_PLAN ids and ages, the path going live, `DECISIONS.md`, and `src/site/content/games.ts` copy if the world is published.

## Sources (numbered as in money.md J6)
Checked in the content review session (2026-12-25): M12 diameters and edges (stored copy, retrieval date unknown; they match `model.ts`); M11's full standards PDF, 2021 National Standards for Personal Financial Education, https://www.jumpstart.org/wp-content/uploads/2023/04/2021_Natl_Standards_Downloadable_final.pdf (stored copy retrieved 2026-12-25; grade-4 Spending 4-1c, 4-2 and Saving 4-1, 4-1b, 4-2a used above); the final circulating penny strike on 2025-11-12 (news reports; the M13 press release itself was not read). Cited from the planning session (money.md J6, accessed 2026-12-25) and not re-fetched in either build or review session: M13, M14–M16, M17, M18, M10. The build environment's network does not reach usmint.gov.
- M11 Jump$tart / CEE, 2021 National Standards for Personal Financial Education (above); CEE, "6 core areas of personal finance", https://www.councilforeconed.org/6-core-areas-of-personal-finance/
- M12 US Mint, "Coin Specifications", https://usmint.gov/learn/coin-specifications
- M13 US Mint press release, 2025-11-12, https://www.usmint.gov/news/press-releases/united-states-mint-hosts-historic-ceremonial-strike-for-final-production-of-the-circulating-one-cent-coin
- M14 18 U.S.C. § 504, https://www.law.cornell.edu/uscode/text/18/504 ; M15 18 U.S.C. § 489, https://www.law.cornell.edu/uscode/text/18/489 ; M16 15 U.S.C. § 2101, https://www.law.cornell.edu/uscode/text/15/2101
- M17 Texas TEKS mathematics K (19 TAC § 111.2) and grade 1 (§ 111.3), https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-2 and https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-3
- M18 CCSS 2.MD.8, https://www2.cde.ca.gov/cacs/id/web/325
- M10 CFPB youth financial education, building blocks, https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/learn/

## Flagged for review (publication waits for these; play can proceed)
- **K–2 teachers:** the coin counting (mixed collections up to 10 coins and $1.00), the tightened trip table (boots on a rainy walk; sneakers on a school morning), whether counting the Toy Fair jar is fair at 6, and the level pacing (17 short levels).
- **Legal counsel:** how closely the house coins may resemble US coins (true relative sizes, colours and reeded outline, original emblems, no numeral on the emblem face) under 18 U.S.C. § 489 and the Hobby Protection Act, and the toy note under § 504; any physical merchandise showing the coins (M14–M16).
- **Family-sensitivity check:** Bobbo earns his coins at a market stand; no scene shows going without, debt or money as a measure of a person; fun extras are always "fine" and come after needs.
- **Early-years / K–2 reviewer:** whether the emblem faces and the side-by-side comparison help children tell real coins apart.
- **Educator:** confirm the NSPFE codes above against the full PDF (the review had a paraphrase with short quotes); check TEKS 2.11(A) (saving adds up over time) before citing it for the Goal Chart.
- Re-check yearly: the penny's status and any cash-rounding rules (M13).

Parent card wording (for the main agent's grown-ups copy): "Game numbers. Real prices and allowances vary." · "These are drawn coins with the real coins' sizes, colors and edges, but our own pictures. Compare them with real coins together." · "Half-dollar and $1 coins exist too; this world uses the four everyday coins." · "The US Mint made its last circulating penny in November 2025; pennies are still legal tender (M13)."
