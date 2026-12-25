# Budge's Three Jars (`three-jars`)

Ages 5–8 · Money library (`money`, "Market Square"), **second stop of the Money journey** ("Learn about money with Budge": Pretend Shop 3–5 → **Three Jars 5–8** → Lemonade Stand 7–10 → Month Planner 9–12 → Orchard of Choices 12–14) · world host **Budge** (mascot) · helpers who pop in to explain and after a first miss: **Puff** (coins and counting), **Budge** (buying and needs; Bobbo then stands in the mascot spot, so there are never two Budges) and **Rumble** (jars and goals) · **Bobbo** is the saver · music `market-square` · analytics prefix `tj`.
Code: `src/games/three-jars/`. Registry: `src/content/packs/three-jars/`. Plan: `docs/curriculum/money.md` J0, J2, J5, J6.

## Objective
"Child can name each US coin's value and see that a smaller coin can be worth more, count a collection by its value (by ones, fives, tens and twenty-fives, biggest coins first), compare the money in a jar with a price (enough, exactly enough, not enough, and how much more), sort what a trip needs from fun extras, split money into Save, Spend and Share jars by a picture plan, and count the weeks to a saving goal."

| Skill | Status | Inner game · forms | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `money.coins.value` | **new**, 5–8, prerequisite `money.coins.identify` | Coin Detective · value, most / least, match | 0–9 | TEKS 1.4(A) (M17) |
| `money.coins.count` | **new**, 5–8, prerequisite `money.coins.value` | Count the Jar · one kind, mixed | 2–9 | TEKS 1.4(C) (M17); CCSS 2.MD.8 (M18) |
| `money.spend.afford` | **new**, 5–8 (topic `money.spend`), prerequisite `money.coins.exchange` | Toy Fair · buy, enough, how much more | 3–9 | NSPFE Spending, gr. 4 (M11) |
| `money.spend.needs-wants` | spec; **declared in pretend-shop** (temporary stub here, see Integration) | Camping Trip | 4–9 | TEKS K.9(D) (M17); NSPFE Spending, gr. 4 |
| `money.save.jars` | spec, **5–8** (spec 7–9), prerequisite `money.coins.value` | Split the Jars · halves, plan | 5–9 | TEKS 1.9(C) (M17); NSPFE Saving, gr. 4 |
| `money.save.goal` | spec, **5–8** (spec 7–10), prerequisite `money.save.wait` | Goal Chart (finale) | 0–9 | NSPFE Saving, gr. 4 |

Every skill has items at or above the world's mastery level (Lm = 4), so each can be mastered here (skill-mastery-coverage test).
Day one (unit-tested with the daily planner): a new 6–8 child is planned into this world (its outside prerequisites, `coins.identify`, `coins.exchange` and `save.wait`, all end at 6, so the 6–8 band assumes them by age). A 3–5 child meets it once Pretend Shop's skills are practised.

## Story (all voiced, all captioned)
Intro: "Bobbo helped at the market stall all week, and he earned some coins!" · "He wants a sticker book now, a big kite later, and to help the animal shelter." · "Budge has an idea: three jars. Save, Spend and Share!" · "Rumble will help us plan, one coin at a time." Between items (after 2, 4, 6): "Clink! The coins are adding up." (Puff) · "The Save jar is getting fuller." (Rumble) · "The kite is almost in reach!" (Bobbo). Outro: "Bobbo's kite flies over Market Square!" · "You counted coin values and followed the plan for every jar." (the Save jar the round filled, beside the Spend and Share jars) · "Here's your **Jar Planner** sticker!" (three little jars with kite, book and paw icons, the Save jar fullest, a star-emblem dime on top). The money is earned at a market stall (J0 change 8): work is ordinary and good, and no family is assumed to give birthday money. The animal shelter is fictional.

## Bobbo's Save jar (progress)
A strip above every board holds eight dashed coin spaces; each solved item drops one coin in. It moves only when an item is solved, never on a timer. Decorative (aria-hidden) with an sr-only "Bobbo's Save jar: 3 of 8 coins saved this round". The outro shows the jar.

## House coins
- **Real relative sizes** (US Mint, M12): dime 17.91 mm < penny 19.05 mm < nickel 21.21 mm < quarter 24.26 mm. Every coin is drawn to that scale (`coinPx`: with the dime at 64 px, the penny is 68, the nickel 76 and the quarter 87 px); in a card or a jar the coin takes its true share of the space, so the quarter always looks biggest and the dime smallest.
- **Real colour family and edge** (M12): the penny is copper, the others silver; the penny and nickel have smooth edges, the dime and quarter ridged (reeded) edges.
- **Two faces.** The *emblem face* has an original Market Square emblem and no numeral: penny an acorn, nickel a shell, dime a star, quarter a sun. It never shows a portrait, building, eagle, shield, torch, flag or motto. The *value face* has the numeral and ¢. Coin Detective shows the emblem face and flips the coin to its value face as feedback (under reduced motion the value face fades in); counting, paying and splitting use the value face.
- **The toy note** ($1 a week on the Goal Chart from level 6) is peach and rounded, says PLAY and has a jar emblem; it resembles no US note.
- Labels: on the emblem face a coin is labelled by its look ("Coin: tiny, silver, ridged edge, with a star"), so the label never gives the answer; on the value face by name and value ("dime, 10 cents").

## Six inner games (the Goal Chart is the finale)
- **Coin Detective · value** — one coin (emblem face) in Puff's magnifier and three value cards. Before level 6 the cards are always 1¢, 5¢ and 10¢ (in every order across a round); from level 6 the coin's value plus two others, with 5¢ whenever the coin is a dime (the size trap).
- **Coin Detective · most / least** — three different coins. Before level 6 they are the penny, nickel and dime, so the right answer is the small dime with the bigger nickel beside it. From level 9 the quarter appears (always with a dime), and half the items ask for the coin worth the least (the dime is always shown, so "smallest = least" is tested).
- **Coin Detective · match** — the four coins onto five value cards: 1¢, 5¢, 10¢, 25¢ and a spare 50¢ card that matches no coin, so the last coin is never free. Tap a coin, then a card (or drag); a card holds one coin. Ready checks.
- **Count the Jar · one kind** — 2–10 pennies, nickels or (from level 6) dimes. Three amount cards: the value, the number of coins (when different) and the value ± one coin.
- **Count the Jar · mixed** (level 7; quarters at level 9) — at least two kinds, 3–10 coins, at most 5 pennies, ≤ 99¢ (≤ $1.00 with quarters), stacked biggest value first. Cards: the value; the number of coins, or every coin counted by the biggest coin's step; the value ± one coin of a kind in the jar.
- **Toy Fair · buy** (level 3) — Bobbo's jar (counted by the child) and three toys with ¢ tags; exactly one tag is at most the jar, the other two above it and different; in ≥ 1/3 of items the right tag is exactly the jar (40 % by the round plan). Tags move in 5¢ steps when the jar has no pennies. One-kind jars until level 6, mixed from level 7.
- **Toy Fair · enough** (level 8) — one toy: "Enough, with some left", "Exactly enough" or "Not enough"; the three outcomes take turns (about 1/3 each).
- **Toy Fair · how much more** (level 8) — never enough: the gap is 1–20¢; the cards are the gap, the whole price and the jar.
- **Camping Trip** (level 4) — a trip picture and four things, two needs and two fun extras from the trip's row (money.md J2.3 table), into **Need for the trip** and **Fun extra** bags; excluded things are never offered. Ready checks.
- **Split the Jars · halves** (level 5) — 4, 6, 8 or 10 coins of one kind (pennies or nickels; dimes from level 6) and a plan Save ■ Spend ■: fill the named jar (Save or Spend) by tapping or dragging coins from the pile into it; Ready checks the jar's total in cents. The other jar fills itself once it's right.
- **Split the Jars · plan** (level 9) — 2 : 1 : 1, 1 : 1 : 1 or 3 : 1 : 1 (Share always one part), one coin kind, at most 10 coins; the asked jar is Save in 3 items of every 5. The equal split is never right in a 2 : 1 : 1 or 3 : 1 : 1 item (it isn't a whole number of coins).
- **Goal Chart** (finale, `closer`) — a column per week, coins (or toy notes) stacking up, a goal line with the kite: "How many weeks until he has …?" with week cards (w − 1, w, w + 1). Levels 0–2: one coin a week, 3–10 coins (counting jumps, no values); 3–5: 10¢ a week to 20–60¢; 6–8: $1 a week to $3–$10; 9: a head start ($2–$4 saved, $1 a week; the cards include G ÷ R, the head start ignored) or two savers with the same goal and different head starts and weekly amounts ("Who reaches the goal first?": Bobbo, Rumble or Same week). The chart's columns stay unnumbered until a miss. The Spend jar fills every week in the story too, so saving never means never spending.

## Levels (screen shows level + 1)
| Lv | New idea (one) | The band's seven slots | Goal Chart |
|---|---|---|---|
| 0 | tutorial: penny 1¢ and nickel 5¢ | value goal value goal value goal value | coins, count jumps |
| 1 | the small dime is worth more | most value goal most value most value | coins |
| 2 | count a jar of one coin kind | same value most same most value same | coins |
| 3 | which toy can he buy | buy same most buy goal same most | 10¢ a week |
| 4 | needs vs fun extras for a trip | sort buy same sort most buy sort | 10¢ a week |
| 5 | split in halves | halves sort buy halves same most halves | 10¢ a week |
| 6 | the quarter; dimes to $1 | match value same buy match halves sort | $1 a week |
| 7 | count mixed coins, biggest first | mixed match buy mixed sort halves mixed | $1 a week |
| 8 | enough, exactly or not, and how much more | enough more mixed sort (halves or match) more enough | $1 a week |
| 9 | an unequal plan; head start or two savers | plan (value, most or match) mixed plan (buy, enough or more) sort plan | head start or two savers |

Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`; slot 7 is always the Goal Chart (`closer`). A level's new forms share the variety key "new", so the round serves one of them first and then forms the child knows. Each form (and each Goal Chart kind) is explained by its helper the first time it appears in a round. At most 4 items of one form in a played round (unit-tested over 5 answer patterns × 30 seeds × 10 levels).

**No repeats in a round.** A round plan (`roundPlan`, one per round seed) deals every bank level by level, slot by slot, always taking the entry used longest ago: coins and card orders, jars (27 one-kind, 1,000+ mixed), 18 toys, 6 trips, 12 halves set-ups, 21 plan set-ups and the goals. Unit-tested over 60 seeds × 5 patterns × 10 levels: a played round never repeats an item, a jar, a toy, a trip, a split or a goal. The tutorial's penny and card order comes back last in its bank. Limits: Coin Detective has only 2–4 coins, so the same coin can come back in a round, always with a different card order; at levels 1–5 "worth the most" always shows the penny, nickel and dime (in different orders), because the spec keeps the quarter for level 6.

## Models (every number is a game number)
- All money is integer cents in data, generators, solvers and validation. Up to $1 amounts show as ¢ (45¢); from $1 as $x.yy ($3.00) (2.MD.8 asks for both symbols).
- Counting: the value is the sum of the coins' cents (`value`); Puff's model counts biggest coin first (`runningTotals`: 10, 20, 30, 35, 40, 41).
- Toy Fair: jar T and price p; the outcome is T > p (enough, with some left), T = p (exactly enough) or T < p (not enough); how much more is p − T.
- Split: T = parts × k coins of one kind; jar j gets plan[j] × k coins (`split`). The board submits the asked jar's total in cents, and any coins making that value are right (one kind, so it is the count of coins).
- Goal: rate R, goal G, head start S; w = (G − S) ÷ R, whole weeks 2–10 only. Two savers: the one with fewer weeks, or the same week.

## Misconceptions → diagnosed first-miss line
| Wrong answer | Misconception | Line (speaker) |
|---|---|---|
| 5¢ for the dime, 10¢ for the nickel, the nickel as "worth the most" over a dime, a dime on the 5¢ card | the bigger coin is worth more | `tj.hint.size` (Puff) |
| another value for a coin (or a card in match) | — | `tj.hint.is.{1,5,10,25}` "…is the penny's value, and the penny is copper. Look at this coin's color." (Puff) |
| a coin on the spare 50¢ card | — | `tj.hint.is.50` (Puff) |
| "worth the most": the penny, nickel or dime when another is worth more | — | `tj.hint.most.{1,5,10}` (Puff) |
| "worth the least": the dime, nickel or quarter | smaller = less | `tj.hint.least.{5,10,25}` (Puff) |
| the number of coins | counting coins instead of value | `tj.hint.coins` (Puff) |
| the value ± one coin | a skip-count slip | `tj.hint.skip.{1,5,10,25}` (Puff) |
| every coin counted by the biggest step | every coin counts the same | `tj.hint.mixed` (Puff) |
| a toy that costs more than the jar | not comparing price and money | `tj.hint.afford` (Budge) |
| "not enough" when T ≥ p, "some left" when T = p, "exactly" when T > p | — | `tj.hint.compare` (Budge) |
| "enough" or "exactly" when T < p | — | `tj.hint.short` (Budge) |
| how much more: the price / the jar | the price is the gap | `tj.hint.price` / `tj.hint.jar` (Budge) |
| a fun extra in Need / a need in Fun extra | wants are needs / needs are optional | `tj.hint.fun` "…fun extras are fine! Could the trip work without it?" / `tj.hint.need` (Budge); then the board says how many are already right ("2 in the right bag. Check the others!") |
| all the coins in the asked jar | saving means never spending (or "all of it") | `tj.hint.never` (Rumble) |
| one part for Save (2 or 3 parts) | equal is the only fair split | `tj.hint.equal` (Rumble) |
| Save's part in the Spend or Share jar | another jar's part | `tj.hint.which.save` (Rumble) |
| too few / too many otherwise | — | `tj.hint.half.few` / `.many`, `tj.hint.plan.few` / `.many` (Rumble) |
| weeks ± 1 | counts the start or misses a week | `tj.hint.weeks` (Rumble) |
| G ÷ R with a head start | ignores what's already saved | `tj.hint.start` (Rumble) |
| the slower saver, or "Same week" when one is first | — | `tj.hint.race` (Rumble) |

No hint says "wrong", and no line calls a want bad, silly or a waste (unit-tested). The helper on screen is the one whose voice speaks the line.

**Hint ladder.** First miss: the wrong option gets a ✗ chip and goes grey, leaves the Tab order, and focus moves to the first live option; Coin Detective's coin flips to its value face beside the ✗ card; counting coins become touch buttons and a skip-count track ticks as each is touched (it appears only after a miss); Toy Fair shows the jar and price bars (with their amounts, and a text equivalent "Price 45 cents. Jar 40 cents."); the split plan's tiles light up one by one; the Goal Chart's columns get week numbers. Second miss (worked model, errorless): Puff counts aloud biggest coin first and the child taps the glowing total; coins and things go to their cards and bags one by one and Ready glows; Rumble fills the plan part by part and leaves the asked jar's last coin glowing for the child to tap in; Rumble jumps week by week and the child taps the glowing week card.

## Accessibility
Targets ≥ 64 px throughout (the world spans 5–8). Prompts are spoken and captioned, and the prompt pill says what the voice says. Budge reads the word and amount cards aloud after the prompt and the explanation (pre-readers), and **Hear it again** reads the cards still in play again at any time, also after a miss and with the model. Every control is a `<button>` with an action `aria-label` and a `data-testid`; scenes carry an sr-only description the controls point at (jar contents by kind, never the total before the answer). Every form works by tap, tap-tap or drag, and by keyboard (Tab, Enter; Backspace takes the last coin or thing back); placed things leave the Tab order; a new board focuses its first usable control for keyboard users. Results show ✓/✗ and a word, never colour alone. Reduced motion: no coin flips (the value face fades in), nothing loops, the model glow is a still dashed border.

## Changes from the plan (J2) and why
1. **Coin-count goals 3–10 coins** (J2.4: 3–6). Levels 0–2 hold seven coin-goal items between them; with only four goal sizes a round that climbs from level 0 met the same goal twice.
2. **Two savers can finish in the same week** (J2.4: "never a tie"). Every pick-one has three options; a two-saver race has only two names, so the third card is "Same week", and it is the right answer in about a quarter of races (otherwise it would be a card that is never right). The two savers always differ in both head start and weekly amount, so neither alone decides.
3. **Toy Fair jars are counted, not labelled**: the jar total appears only with the bars after a miss. Level 7's "buy (mixed jars)" needs the child to count the jar.
4. **Halves have two jars** (Save and Spend): the plan gives every jar it shows a part, which `tj.hint.never` says.
5. `tj.hint.which.spend` / `.share` are not needed: Spend and Share always have one part each, so only Save's part can be "another jar's part".
6. Prompts carry their amounts in the voice (`tj.prompt.goal.*` with pre-rendered variants), so the pill and the caption match.

## Integration notes (main agent)
- **TEMPORARY stubs** in `packs/three-jars`: topics `money.spend`, `money.save` and skills `money.coins.identify`, `money.coins.exchange`, `money.save.wait`, `money.spend.needs-wants` (values exactly as J5). Delete the block once `packs/pretend-shop` is merged.
- **Library ages**: `packs/library-money` `ages: [7, 14]` → `[3, 14]` (J5) is in its own one-line commit on this branch (needed for `checkRegistry`); Pretend Shop needs the same line.
- Analytics prefix `"three-jars": "tj"` added (append-only).
- Still the main agent's: the e2e LIVE/FOG lists, the Market Square island art (trail stop), the JOURNEYS_PLAN ids and ages, the path going live, `DECISIONS.md`, and `src/site/content/games.ts` copy if the world is published.

## Sources (accessed 2026-12-25; numbered as in money.md J6)
- M11 Jump$tart Coalition, "Presentation on New Standards 2021" (NSPFE: six standards, benchmarks at grades 4, 8, 12), https://www.jumpstart.org/wp-content/uploads/2023/04/Presentation-on-New-Standards-2021.pdf ; CEE, "6 core areas of personal finance", https://www.councilforeconed.org/6-core-areas-of-personal-finance/
- M12 US Mint, "Coin Specifications" (diameters, composition, edges), https://usmint.gov/learn/coin-specifications
- M13 US Mint press release, 2025-11-12, final production of the circulating one-cent coin ("the penny remains legal tender"), https://www.usmint.gov/news/press-releases/united-states-mint-hosts-historic-ceremonial-strike-for-final-production-of-the-circulating-one-cent-coin
- M14 18 U.S.C. § 504 (Cornell LII), https://www.law.cornell.edu/uscode/text/18/504 ; M15 18 U.S.C. § 489, https://www.law.cornell.edu/uscode/text/18/489 ; M16 15 U.S.C. § 2101 (Hobby Protection Act), https://www.law.cornell.edu/uscode/text/15/2101
- M17 Texas TEKS mathematics, kindergarten 19 TAC § 111.2(b)(4), (b)(9) and grade 1 § 111.3(b)(4), (b)(9) (Cornell LII), https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-2 and https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-3
- M18 CCSS 2.MD.8 (California Department of Education), https://www2.cde.ca.gov/cacs/id/web/325
- M10 CFPB youth financial education, building blocks (modified 2024-12-12), https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/learn/

These are the sources the money.md J6 plan cites (accessed there on 2026-12-25). They were **not re-fetched while building this world**: the build environment's network does not reach usmint.gov. The coin facts used (four diameters, copper vs silver, smooth vs reeded edges, the penny's legal-tender status) are taken from the plan and should be re-checked against M12 and M13 before publication.

## Flagged for review (publication waits for these; play can proceed)
- **K–2 teachers:** the coin counting (mixed collections up to 10 coins and $1.00 at 5–8), the needs / fun-extras trip table (is a map a need for a hike? walking shoes?), and whether the Toy Fair's counted jars are fair at 6.
- **Legal counsel:** how closely the house coins may resemble US coins (true relative sizes, colours and edges, original emblems, no numeral on the emblem face) under 18 U.S.C. § 489 and the Hobby Protection Act, and the toy note under § 504; any physical merchandise showing the coins (M14–M16).
- **Family-sensitivity check:** Bobbo earns his coins at a market stall (work shown as ordinary and good); no scene shows going without, debt or money as a measure of a person; fun extras are always "fine" and come after needs, never "bad".
- **Early-years / K–2 reviewer:** Coin Detective with a single coin relies on colour, edge and emblem as much as size (true scale is kept across items, but a lone coin's size is hard to judge); confirm the emblem faces help rather than replace learning real coins.
- **NSPFE benchmark numbers** for the Spending and Saving rows (M11's full PDF could not be fetched in the planning session).
- Re-check yearly: the penny's status and any cash-rounding rules (M13).

Parent card wording (for the main agent's grown-ups copy): "Game numbers. Real prices and pocket money vary." · "These are drawn coins with the real coins' sizes, colors and edges, but our own pictures. Compare them with real coins together." · "The US Mint made its last circulating penny in November 2025; pennies are still legal tender (M13)."
