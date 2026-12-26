# US money and financial literacy library (`money`)

Ages 7–14 today; ages 3–14 once the journey plan below is built (later band T). **Host:** Budge (new; a round, golden-mustard badger with a satchel and a pencil behind one ear, see `CHARACTERS.md`). Cameos: Bobbo (customer), Puff (counts in fives: nickels), Fenn (scam cross-over), Rumble (patient saver).
**Aligned with:** *National Standards for Personal Financial Education* (Council for Economic Education and Jump$tart Coalition, 2021), six standards: **Earning Income, Spending, Saving, Investing, Managing Credit, Managing Risk**, with benchmarks at grades 4, 8 and 12 (full text: https://www.ksde.gov/Portals/0/CSAS/CSAS%20Home/Financial%20Literacy/2021%20National%20Standards%20for%20Personal%20Financial%20Education.pdf). We cite standard area + grade benchmark (e.g. "Spending, gr. 4"); individual benchmark numbers are added after an educator checks them against that PDF. Maths computations also align with CCSS 2.MD.C.8 (coins), 7.RP.A.3 (percent, simple interest). Design is informed by the CFPB's building blocks of financial capability (executive function; financial habits and norms; financial knowledge and decision-making), https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/learn/.

**House rules:** no real money, no purchases, no product, bank, app, brand or crypto recommendations; investing is taught as concepts only; game coins cannot be bought or exchanged; no random-reward or gambling-like mechanics.

## 1. Topics by age band

| Ages | Topic id | Topic | NSPFE area |
|---|---|---|---|
| 7–9 | `money.coins` | Coins, bills, paying and change | Spending (gr. 4) |
| 7–9 | `money.spend` | Needs and wants, choices and trade-offs | Spending (gr. 4) |
| 7–10 | `money.save` | Saving goals; save/spend/share | Saving (gr. 4) |
| 8–11 | `money.biz` | Entrepreneurship: cost, revenue, profit | Earning Income (gr. 4–8) |
| 8–11 | `money.earn` | Ways to earn; wages | Earning Income (gr. 4) |
| 9–12 | `money.budget` | Budgets, opportunity cost, comparing prices | Spending (gr. 4–8) |
| 10–13 | `money.save` | Interest: simple then compound; banks and deposit insurance | Saving (gr. 8) |
| 11–14 | `money.credit` | Borrowing, interest cost, credit cards (concepts) | Managing Credit (gr. 8) |
| 12–14 | `money.invest` | Risk and return, diversification, time (concepts) | Investing (gr. 8) |
| 12–14 | `money.risk` | Insurance as shared risk; scams and fraud | Managing Risk (gr. 8) |

## 2. Skills

| skill_id | Objective (child can…) | Ages | Prereqs | Misconceptions targeted | Lowest-level example | Highest-level example | Aligned with |
|---|---|---|---|---|---|---|---|
| `money.coins.pay` | pay an exact amount with coins | 7–8 | math.money.coins | bigger coin = more value (nickel > dime); counting coins instead of value | pay 7¢ | pay 87¢ with any coins | 2.MD.C.8; Spending gr. 4 |
| `money.coins.change` | make change by counting up | 7–9 | coins.pay | change = price; subtracting digit by digit with errors | change from 20¢ for 15¢ | change from $5 for $3.65 | 2.MD.C.8; Spending gr. 4 |
| `money.spend.needs-wants` | sort items into needs and wants and explain a choice | 7–9 | — | wants are bad; needs are only food | water vs toy | spend a fixed amount on a camping list | Spending gr. 4 |
| `money.spend.compare` | compare prices and unit prices to find better value | 9–11 | math.mult.arrays | bigger package = better deal; cheapest = best | 2 prices, same item | unit price of 3 sizes | Spending gr. 4–8 |
| `money.budget.plan` | build a budget where planned spending ≤ income and name the opportunity cost | 9–12 | spend.needs-wants, math.add.within-100 | budget = spending list; leftover money "disappears" | 3 items in $10 | monthly plan with a surprise cost | Spending gr. 8 |
| `money.save.goal` | find how long it takes to reach a saving goal | 7–10 | math.mult.arrays (soft) | saving means never spending | $2 a week for $10 | goal with a saving rate change midway | Saving gr. 4 |
| `money.save.jars` | split money into save/spend/share by a plan | 7–9 | coins.pay | splitting equally is the only fair split | $1 in halves | 10% share, 40% save of $20 | Saving gr. 4 |
| `money.save.simple-interest` | compute simple interest | 10–12 | math.solve.bar-model (soft) | interest is a fee you pay on savings | 10% of $10 for 1 year | $200 at 3% for 4 years | 7.RP.A.3; Saving gr. 8 |
| `money.save.compound` | explain compound growth and compare with simple interest | 11–14 | save.simple-interest | growth is the same every year; starting late doesn't matter | year 1 vs year 2 interest | two savers starting at different ages | Saving gr. 8; investor.gov |
| `money.save.banks` | explain why people keep savings in insured banks or credit unions | 10–13 | save.goal | money in a bank is spent by the bank and lost; jar is safer | bank vs jar story | what deposit insurance covers (concept) | Saving gr. 8; FDIC |
| `money.earn.wages` | compute earnings from hours × rate and know gross vs net (concept) | 9–12 | math.mult.arrays | net = gross | 3 hours × $5 | taxes withheld reduce take-home pay (concept) | Earning Income gr. 4–8 |
| `money.biz.profit` | compute cost, revenue and profit | 8–11 | coins.pay, math.mult.arrays | revenue = profit; costs only count once a day | revenue of 4 cups at 50¢ | profit or loss on a rainy day | Earning Income gr. 4–8 |
| `money.biz.pricing` | choose a price from a demand table to maximise profit | 10–13 | biz.profit | higher price always earns more | 2 prices compared | 4 prices with cost per cup | Earning Income gr. 8 |
| `money.credit.borrow` | explain borrowing, interest cost and why balances grow | 11–14 | save.simple-interest | borrowing is free money; minimum payment pays it off quickly | borrow $10, pay back $11 | balance after months of minimum payments (simplified) | Managing Credit gr. 8 |
| `money.invest.risk-return` | describe risk and return and why spreading money out reduces risk (concept) | 12–14 | save.compound | high return without risk exists; past results guarantee future | steady vs bumpy line | diversify across 3 orchards (concept game) | Investing gr. 8; investor.gov |
| `money.risk.insurance` | explain insurance as many people sharing the cost of rare events | 12–14 | budget.plan | insurance is wasted if nothing happens | 10 friends share a broken-bike fund | choose a sensible deductible in a story (concept) | Managing Risk gr. 8 |
| `money.risk.scams` | spot "too good to be true" money offers and tell a trusted adult | 9–13 | — | guaranteed big returns exist; sharing account details is fine with "officials" | "Win $1,000 now!" | "guaranteed 50% a month" investment pitch | Managing Risk gr. 8; FTC; cyber library |

## 3. World concepts (prioritised)

### 1. Budge's Lemonade Stand — **first world** (ages 7–10)
- **Host:** Budge · **Helper:** Puff (counts coins in fives) · **Scene:** a lemonade stand by the island beach.
- **Hook:** Budge is saving for a telescope, and her summer lemonade stand is the plan.
- **Interaction:** drag coins to pay and give change; tap tiles to compute cost, revenue and profit. **Answer kind:** set-matching (coins, any valid set) and number/choice.
- **Levels:** see §4 (9 levels).
- **Hints:** count up from the price; build revenue as rows of cups. **A11y:** coin buttons with values; running total shown and spoken.

### 2. Three Jars (ages 7–9)
- **Host:** Budge · **Cameo:** Rumble · **Scene:** Budge's burrow shelf with three jars: Save, Spend, Share.
- **Hook:** Budge's cousin got birthday money and wants to buy a kite, save for a bike and help the animal shelter.
- **Interaction:** drag coins into jars by a plan; read a goal chart. **Answer kind:** set-matching / number.
- **Levels:**
  1. split $1 in halves
  2. split by a picture plan (2 parts save, 1 spend)
  3. 10% share
  4. weeks to reach a goal
  5. goal changes
  6. choose a plan to reach a goal by a date
  7. compare two savers
- **Hints:** jar fill lines show the plan. **A11y:** plan shown as numbers and words.

### 3. Market Day Shopper (ages 8–11)
- **Host:** Budge · **Cameo:** Bobbo (always hungry) · **Scene:** weekend market stalls.
- **Hook:** Bobbo has $10 for a picnic for four friends, and he keeps wanting the giant cake.
- **Interaction:** drag items into a basket with a running budget bar. **Answer kind:** set-matching (rule check: needs covered, total ≤ budget).
- **Levels:**
  1. needs vs wants sort
  2. stay under budget
  3. compare 2 prices
  4. unit price
  5. a "sale" that isn't better value
  6. trade-off: what did you give up?
  7. plan for 4 people
- **Hints:** budget bar turns amber near the limit. **A11y:** total spoken after each change.

### 4. Budget Island (ages 9–12)
- **Host:** Budge · **Scene:** a month on an island hut: income on payday, costs during the month.
- **Hook:** Budge runs the island's hut for a month and has to make the money last until the next payday.
- **Interaction:** drag monthly income into category envelopes; respond to surprise events. **Answer kind:** set-matching (rule check).
- **Levels:**
  1. 3 envelopes
  2. 5 envelopes
  3. savings first
  4. surprise repair (emergency fund)
  5. adjust a category
  6. opportunity cost question
  7. plan a goal over 3 months
- **Hints:** a calendar strip shows when money runs out. **A11y:** envelope amounts in text.

### 5. Seed Bank Interest (ages 10–13)
- **Host:** Budge · **Cameo:** Hoot · **Scene:** a garden where savings seeds sprout interest leaves.
- **Hook:** Hoot's seed bank pays interest in new leaves, and leaves grow leaves of their own.
- **Interaction:** slide rate/years; predict balances; compare simple vs compound plants. **Answer kind:** number / numeric-tolerance (±$0.01 rounding).
- **Levels:**
  1. 10% of a round amount
  2. simple interest for 3 years
  3. compound year 2
  4. compare simple vs compound over 5 years
  5. start early vs start late
  6. rate vs time trade-off
  7. rule of thumb estimate, labelled "estimate"
- **Hints:** a year-by-year table builds row by row. **A11y:** chart has a data table. Numbers checked with the investor.gov compound interest formula.

### 6. The Borrowed Bike (ages 11–14)
- **Host:** Budge · **Cameo:** Fenn · **Scene:** a bike shop with a "pay later" sign.
- **Hook:** A shiny bike can be paid later, but how much will "later" really cost?
- **Interaction:** choose payment plans; watch a balance meter. **Answer kind:** number / choice.
- **Levels:**
  1. borrow and repay with a flat fee
  2. interest per month
  3. minimum payments stretch time
  4. compare save-first vs borrow
  5. credit score as a trust record (concept)
  6. spot a predatory offer (very high fees)
- Simplified monthly interest; labelled "simplified".

### 7. Budge's Craft Fair (ages 10–13)
- **Host:** Budge · **Cameo:** Brix · **Scene:** school craft fair booth.
- **Hook:** Budge and friends make bracelets to raise money for a class trip.
- **Interaction:** set prices, buy supplies, read a customer survey. **Answer kind:** number / choice.
- **Levels:**
  1. cost per bracelet
  2. revenue
  3. profit
  4. fixed vs per-item costs
  5. break-even count
  6. pricing from a survey
  7. reinvest or save the profit
- **Hints:** a profit bar splits into costs and earnings.

### 8. Orchard of Choices (investing concepts) (ages 12–14)
- **Host:** Budge · **Cameo:** Rumble · **Scene:** an orchard where tree types stand for kinds of saving and investing.
- **Hook:** Budge plants an orchard to feed the village in 10 years, and different trees grow in different ways.
- **Interaction:** allocate seedlings among steady, medium and bumpy trees; simulate seasons with **fixed, pre-written** scenarios (no randomness). **Answer kind:** choice / set-matching.
- **Levels:**
  1. steady vs bumpy growth
  2. higher possible growth comes with more ups and downs
  3. one tree type hit by frost → spread out
  4. long time smooths bumps (illustrative, not a guarantee)
  5. fees reduce growth
  6. "guaranteed huge harvest" pitch = warning sign
- Trees are metaphors; real products, tickers and brands are never named.

### 9. Rainy-Day Umbrella Club (insurance) (ages 12–14)
- **Host:** Budge · **Scene:** a village umbrella club pooling coins for storm repairs.
- **Hook:** Storms are rare but costly, so the villagers form a club to share the cost.
- **Interaction:** decide club contributions; resolve storm events. **Answer kind:** number / choice.
- **Levels:**
  1. pool vs alone
  2. premium
  3. claim
  4. deductible
  5. what's covered
  6. choose coverage for a story family

## 4. First world to build: **Budge's Lemonade Stand**

**Why first:** the owner named it; it joins concrete coin skills (7–8) to entrepreneurship (9–10) in one story; coins are the most common US financial-literacy entry point (2.MD.C.8, Spending gr. 4).

### 4.1 Objective and skills
"Child can pay and give change with US coins, and work out cost, revenue and profit for a small business." L0–L3 `money.coins.pay` (Lm 2); L4 `money.coins.change` (Lm 4); L5–L8 `money.biz.profit` (Lm 7); L9 `money.biz.pricing` (Lm 9).

### 4.2 Story
| Beat | Line (`ls.`) |
|---|---|
| intro1 | "Budge has a big dream: a telescope to see the stars." |
| intro2 | "So Budge opens a lemonade stand on the beach!" |
| intro3 | "First she has to buy lemons, and then sell lots of cups." |
| intro4 | "Can you help Budge count the money?" |
| between2 | "The first customers are smiling. Sip, sip!" |
| between4 | "Budge's money jar is filling up." |
| between6 | "Clouds are coming. Will people still buy lemonade?" |
| outro1 | "What a day at the stand!" |
| outro2 | "You counted coins carefully and worked out the profit." |
| outro3 | "Budge is closer to her telescope. Here's your Stand Star!" |

### 4.3 Board
- The stand with a price sign, a customer, a coin tray (penny 1¢, nickel 5¢, dime 10¢, quarter 25¢, $1 note, $5 note) and a "counter" drop zone.
- Coins are stylised with value numerals, distinct sizes (dime smallest, quarter largest of the silver coins) and copper/silver colours, but **not replicas** of US Mint designs; notes are clearly toy-like (see §5).
- Tap a coin → it goes on the counter; tap a counter coin → back. Running total is shown and spoken when it changes (unless muted).
- Business levels: a ledger card with tiles (cups, price, costs). The child answers with a number pad (≥64 px keys) or 3 choice cards, per level.
- All money is integer cents in data and validation.

### 4.4 Generator rules (seeded)
| Level | Item | Values | Answer | Validation | Distractor / misconception |
|---|---|---|---|---|---|
| 0 tutorial | pay | 3¢, pennies only | coins | sum = price | pointing hand |
| 1 | pay for a lemon | 5–20¢ (pennies, nickels, dimes) | coins | sum = price (any set) | tray includes a nickel and a dime of similar size: nickel > dime misconception surfaces as overpay |
| 2 | pay | 21–50¢, + quarters | coins | sum = price | — |
| 3 | pay | 51¢–$1.00 | coins | sum = price; L3 bonus prompt "fewest coins" is optional praise only | — |
| 4 | give change from $1 | price 5–95¢ in 5¢ steps | coins | sum = 100 − price | count-up hint; common errors: giving the price, off by 5¢/10¢ |
| 5 | cost of a batch | 3 ingredients, $0.25–$2.50 each (25¢ steps), total ≤ $5 | 3 choices | equals sum | distractors: sum of two items only; ±25¢ |
| 6 | revenue | cups 2–10 × price ∈ {25¢, 50¢, 75¢, $1} | 3 choices | cups × price | cups + price (adding instead of multiplying); ×1 cup off |
| 7 | profit | revenue (from L6 form) − cost (from L5 form), profit > 0 | number pad | exact | revenue (forgot costs); revenue + cost |
| 8 | profit or loss | rainy day: revenue may be < cost | choice (profit / loss / break even) then number pad | both correct | sign error (cost − revenue labelled profit) |
| 9 | best price | table of 4 prices → cups sold (fictional survey, decreasing), cost per cup fixed | choice | max of (price − cost) × cups; ties never generated | highest price; most cups sold |

Constraints (levels × 50 seeds): every pay item solvable with the tray; change items never need pennies at L4; profit values never negative at L7; L9 demand tables always decreasing with price and have a unique best price that is neither the highest price nor the price with most cups in ≥50% of items (so the misconceptions are tested).

### 4.5 Hint ladder
- **First miss:** coins return; Puff appears with the concept line; the counter shows the gap ("3¢ more").
- **Second miss (model):** coins slide one by one onto the counter while the total is counted aloud ("25, 35, 40, 41, 42"), largest first; the child taps "Pay" (errorless). Business levels: the ledger fills step by step (revenue row of cups, then cost subtracted).

### 4.6 Helper explanations (Puff)
- `ls.help.value` "Count the value, not the number of coins. One dime is worth two nickels."
- `ls.help.big-first` "Start with the biggest coins, then add smaller ones."
- `ls.help.count-up` "To give change, count up from the price to one dollar."
- `ls.help.cost` "Cost is what Budge spends to make the lemonade."
- `ls.help.revenue` "Revenue is all the money from selling: cups times price."
- `ls.help.profit` "Profit is what's left after paying the costs."
- `ls.help.price` "A higher price means fewer cups sold. Find the best mix."

### 4.7 Voice lines (prefix `ls.`; ≈45 ids)
Prompts: `ls.prompt.pay` "A lemon costs {amount}. Pay the farmer!" · `ls.prompt.change` "The customer gives one dollar for a {amount} cup. What change?" · `ls.prompt.cost` "How much does one batch cost?" · `ls.prompt.revenue` "Budge sold {n} cups at {amount}. How much money came in?" · `ls.prompt.profit` "What profit did Budge make?" · `ls.prompt.loss` "Rainy day. Profit or loss?" · `ls.prompt.price` "Which price earns the most profit?"
Praise: `ls.praise.1` "You counted the value of every coin!" · `ls.praise.2` "Counting up gave the right change." · `ls.praise.3` "You remembered to take away the costs." · `ls.praise.4` "You compared every price before choosing."
Retry: `ls.retry.1` "Let's count it together." · Idle: `ls.idle` "Tap a coin to put it on the counter."
Story 10, helper 7. Variables: `amount` (1¢–$5.00 in the values used; ≈160 phrases), `n` 2–10. **Estimate ≈ 45 ids, ≈ 260 clips.**

### 4.8 Reward
Sticker **"Stand Star"**: a round lemon-slice badge with Budge's pencil and a tiny star (original).

### 4.9 Accessibility
Coin buttons labelled by name and value ("quarter, 25 cents"); the total is in a live region; keyboard: Tab across coins, Enter adds, Backspace removes the last coin. Colour is never the only cue (value numerals on coins).

## Journey plan: ages 3–14

The owner wants every island to cover ages 3–14. The path is "Learn about money with Budge" (library `money`, island **Market Square**). Today it has one world, Budge's Lemonade Stand (7–10), and stays `soon`. This plan adds four worlds so that ages 3–14 are covered, in the way the Engineering journey (D-057) was completed. It is a plan, not a build: nothing here is implemented, and every learning claim is a design hypothesis (D-020). Builders follow `docs/agents/JOURNEY_BRIEF.md`. Sources are numbered M1–M21 in J6.

### J0. The journey at a glance

| Trail order | World id | Title | Ages | Voice / analytics prefix | Helper (cameos) | Skills it teaches |
|---|---|---|---|---|---|---|
| 1 | `pretend-shop` | Budge's Pretend Shop | 3–5 | `ps` | Puff (Bobbo, Zuzu, Gloop, Hoot, Rumble as customers) | `money.coins.identify`, `money.coins.exchange`, `money.save.wait`, `money.spend.needs-wants` |
| 2 | `three-jars` | Budge's Three Jars | 5–8 | `tj` | Rumble (Puff counts coins, Bobbo saves) | `money.coins.value`, `money.coins.count`, `money.spend.afford`, `money.spend.needs-wants` (reused), `money.save.jars`, `money.save.goal` |
| 3 | `lemonade-stand` (built) | Budge's Lemonade Stand | 7–10 | `ls` | Puff (Bobbo, Rumble) | `money.coins.pay`, `money.coins.change`, `money.biz.profit`, `money.biz.pricing` |
| 4 | `month-planner` | Budge's Month Planner | 9–12 | `bu` | Hoot (Brix) | `money.earn.wages`, `money.budget.plan`, `money.spend.compare`, `money.save.simple-interest`, `money.save.banks` |
| 5 | `orchard-of-choices` | Budge's Orchard of Choices | 12–14 | `oc` | Rumble (Fenn for offers) | `money.save.compound`, `money.credit.borrow`, `money.credit.record`, `money.invest.risk-return`, `money.risk.insurance`, `money.risk.scams` |

- **Naming checks** (2026-12-25):
  - None of the four ids is a folder among the 42 in `src/games`, or appears anywhere in `src`, `tests` or `e2e`. The three sketch ids appear only in `docs/agents/JOURNEYS_PLAN.md` §6; `month-planner` appears nowhere.
  - `ps`, `tj`, `bu` and `oc` are not values in `EXERCISE_PREFIX` (`src/analytics/schema.ts`, 42 games). No key in any of the 42 `src/games/*/voice.json` files, or in `src/audio/voiceLines.json`, starts with `ps.`, `tj.`, `bu.` or `oc.`. They are not among the prefixes planned in other docs (`by ro fr tb tt sc af sk bn`, Teen Lab `id`).
  - Side finding for the main agent: `EXERCISE_PREFIX` already gives `rl` to both `rhyme-lanterns` and `rocket-lab`. The Worker's prefix check therefore can't tell their exercise ids apart. This is outside this plan.
- **Changes to the JOURNEYS_PLAN §6 sketches** (review findings):
  1. **M3 renamed** from `budget-island` / "Budget Island" to `month-planner` / "Budge's Month Planner". On the ocean map every journey is an island (D-049), so a *world* called "Budget Island" on the island Market Square would read as another journey. It is also one letter from Engineering's "Budget Bridge". The prefix `bu` is kept. If the main agent prefers the sketch id, nothing else in this plan changes.
  2. **M2 widened 5–7 → 5–8.** Counting mixed coins to $1 is grade 2 (CCSS 2.MD.8, M18), and grade-1 coin values are TEKS 1.4 (M17). The world is now centred on the 6–8 band, as Playground Build is.
  3. **M3 widened 10–12 → 9–12.** Earning, budgets and comparing prices are grade-4 benchmarks (NSPFE, M11), and this keeps two years of overlap with Lemonade Stand.
  4. **M4's helper is Rumble, not Fenn.** The helper explains every concept at round start and after a first miss. Fenn's expertise is scams (her own library), so she appears only on the offer levels. A cameo never teaches outside its library without the host present (CHARACTERS §4), and Budge is present throughout.
  5. **Every item now has exactly one right answer.** Four sketch games didn't:
     - M1 "What Can Budge Buy?" with 3 pennies could offer two affordable toys;
     - M1 "Need It or Fun Extra? (both are OK)" had no wrong answer;
     - M2 "Split the Jars" (coins → jars) and M3 "Envelope Planner" (`match`, `numeric`) accept many arrangements;
     - M4 "Ten-Year Plan: … acceptable risk" was undefined.

     Each is recast below, as a total, a context-bound choice or a stated threshold.
  6. **Prerequisites that would lock day-one play were dropped** (D-046). The sketch's `money.biz.profit` → `money.budget.plan` would lock Month Planner for a new 9–11 child, because profit ends at 11. The spec's `math.mult.arrays` → `spend.compare` / `earn.wages` (7–10) would do the same. See J5.
  7. **M4 spans 12 levels (0–11)** so it keeps one new idea per level. "Fees reduce growth" and "a long time smooths the bumps" move to the backlog. The second needs a financial educator's wording, because it is easily heard as a guarantee.
  8. **M2's money is earned, not birthday money.** Bobbo helps at a market stall. Not every family gives birthday money, and earning links to TEKS K.9(A) (M17).
- **Placement (A1/A2, D-047):**
  - 3–5 (age 4) → Pretend Shop.
  - 6–8 (age 7) → Three Jars. Age 7 is inside both Three Jars (centre 6.5, distance 0.5) and Lemonade Stand (centre 8.5, distance 1.5).
  - 9–11 (age 10) → Month Planner (centre 10.5, distance 0.5). Lemonade Stand is 1.5 away.
  - 12–14 (age 13) → Orchard of Choices (centre 13). Month Planner is 1 year away.
- **Trail** (by youngest age): Pretend Shop → Three Jars → Lemonade Stand → Month Planner → Orchard of Choices. Every outside prerequisite a world needs is taught earlier on the trail (J5).
- **Hand-off:** the default (`maxLevel`) for all four. Month Planner's top two levels (simple interest, banks) are a stretch for a 9-year-old, but they carry the ideas Orchard builds on, so the world shouldn't hand forward before them.
- **Concepts used from §3:**
  - Three Jars takes in concept 2 (levels 1–4 and 7 in child form).
  - Month Planner takes in concept 4 (levels 1, 3–6), concept 3's levels 4–5 (unit price, the fake sale) and concept 5's levels 1–2 (simple interest), and adds deposit insurance.
  - Orchard of Choices takes in concept 5's levels 3–5 (compound, start early), concept 6's levels 1–3 and 5 (borrowing, monthly interest, minimum payments, credit record), concept 8's levels 1–3 and 6, and concept 9's levels 1–4.
  - No §3 concept is for children under 7, so Pretend Shop is new.
  - Backlog: concept 3 as its own world, concept 7 (Craft Fair; it overlaps Lemonade Stand), concept 6's level 6 (predatory offers, which goes to Teen Lab T5), fees, the rule of 72 and long-run smoothing.
- **Shared conventions** (as in Block Builders, Playground Build and Gear Garage):
  - Rounds: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. Items 0–6 of each band rotate through the level's forms, newest first. Item 7 is the finale (`closer: true`).
  - At most 4 items of one form per round.
  - The helper explains each form the first time it appears in a round (`helper.explainKey`, D-044).
  - Boards speak through `BoardProps.say`. Praise comes from `praiseFor(ex, state)` and diagnosed hints from `hintVoiceFor(ex, id)` (D-046).
  - Screens show the level + 1.
  - **Pick-one items always have at least 3 options.**
  - **No timers anywhere.** Speed is never used as evidence of understanding.
  - **Pacing:** one new idea per level in all four worlds (the level tables mark it).
- **Money rules for every world:**
  - All amounts are **integer cents** in data, generators, solvers and validation.
  - Up to $1, amounts show as ¢; from $1 they show as $x.yy (2.MD.8 asks for both symbols). In the 3–5 world, prices are dot tags with a numeral and no symbol.
  - Typed answers (from age 9) are entered as dollars and cents. The board converts them to cents for validation. It reports wrong answers to analytics in dollars (≤ 4 digits, 2 decimals), because `answerDim` turns anything longer into "other".
  - Interest is computed exactly, using the rounding rule each item states.
  - Every price, wage, rate and harvest is a **game number**. Each world's parent card says "Game numbers. Real prices, pay and interest rates vary."
- **House coins** (all worlds; Lemonade Stand already follows the first two points):
  - **Real relative sizes.** US Mint diameters (M12) are dime 17.91 mm < penny 19.05 mm < nickel 21.21 mm < quarter 24.26 mm. For under-7s the dime is drawn at ≥ 64 px, so the penny is ≈ 68, the nickel ≈ 76 and the quarter ≈ 87 px.
  - **Real colour family and edge:** the penny is copper; the others are silver. The penny and nickel have plain edges; the dime and quarter have reeded (ridged) edges (M12). These are physical properties, not designs, so they carry over to real coins.
  - **Two faces.** The *emblem face* has an original Market Square emblem and no numeral: penny an acorn, nickel a shell, dime a star, quarter a sun. It never shows a portrait, building, eagle, shield, torch, flag or any other US Mint motif. The *value face* has the numeral and ¢, as in Lemonade Stand.
    - Pretend Shop uses only the emblem face.
    - Three Jars' Coin Detective shows the emblem face and flips the coin to its value face as feedback.
    - Counting, paying and change use the value face.
  - **Toy notes** (Lemonade Stand's lemon note, "PLAY") are the only notes.

### J1. Budge's Pretend Shop (ages 3–5) · `pretend-shop` · prefix `ps`

#### J1.1 Objective and skills
"Child can give one play penny for each dot on a price tag, tell when there are enough pennies for a toy, tell the four US coins apart by colour, size and edge and name them, see that saving one penny at a time fills a jar, and pick what we need for a situation (with fun extras treated as fine)."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `money.coins.exchange` | **new**, declared here (new topic `money.spend`, declared here: the lowest-age pack) | Penny Pay; What Can We Buy?; Closing Time | 0–7 | TEKS K.9(D) context, "income as a source to meet one's wants and needs" (M17); counting out a set (math.count.make-set, not listed) |
| `money.coins.identify` | **new**, declared here (topic `money.coins`, library-money) | Coin Sort | 1–7 | TEKS K.4: "identify U.S. coins by name, including pennies, nickels, dimes, and quarters" (M17) |
| `money.save.wait` | **new**, declared here (new topic `money.save`, declared here) | Saving Jar | 3–7 | CFPB building block for ages 3–5, executive function: planning and self-control (M10) |
| `money.spend.needs-wants` | **spec**, declared here (it is shared with Three Jars, and the lowest-age pack holds it); ages **4–9** (spec 7–9) | Picnic Packing | 5–7 | TEKS K.9(D): "distinguish between wants and needs" (M17); NSPFE Spending, gr. 4 (M11) |

No prerequisites: this is the journey's first stop. There is no NSPFE benchmark below grade 4 (M11), so the alignment for 3–5 is TEKS kindergarten plus the CFPB's developmental model.

**Pennies only for paying.** Children pay only with pennies, one per dot. Nickels, dimes and quarters appear only in Coin Sort, to be told apart and named. Their *values* wait for Three Jars, so a 4-year-old never meets "this one coin is five". This follows the cardinality-first order of the counting skills and avoids the "bigger coin means more" trap before value is taught.

#### J1.2 Story
Budge opens a pretend toy shop on Market Square for the Crew. Every toy has a dot tag, and everyone pays with play pennies. The shelves empty as friends take toys home, and at closing time the pennies in the till are counted.

| Beat | Line (`ps.story.`) |
|---|---|
| intro1 | "Budge is opening a pretend shop on Market Square!" |
| intro2 | "The shelves are full of toys, and every toy has dots on its tag." |
| intro3 | "Friends pay with play pennies: one penny for each dot." |
| intro4 | "Can you help Budge run the shop?" |
| between2 | "Ding! The first friends are taking their toys home." |
| between4 | "The shelves are getting emptier." |
| between6 | "Nearly closing time!" |
| outro1 | "The shop is closed. What a busy day!" |
| outro2 | "You counted every penny carefully, one for each dot." |
| outro3 | "Here's your Shop Helper sticker!" |

#### J1.3 Board and model
- **Scene:** Budge's shop counter with a striped awning, a toy shelf, a till with slots and a customer at the counter. A purse of pennies sits in front of the child. All coins are drawn large (J0), so nothing looks like a tiny real coin to be picked up.
- **Toys** (16, original, no brands or characters): ball, kite, teddy, drum, toy boat, crayons, blocks, puzzle, toy car, yo-yo, bubble wand, picture book, sun hat, toy train, xylophone, spinning top. A toy's size is never linked to its price.
- **Dot tags:**
  - 1–5 dots in dice layout, with the numeral underneath; 6–8 dots as a five-frame plus extras.
  - The tag is a button that speaks its count ("3 dots").
- **Penny Pay model:**
  - The purse holds n + 3 pennies (at most 10).
  - Each tap moves one penny onto the counter, next to the next dot (the dot gets a ring), so one-to-one correspondence is drawn.
  - **Pay** submits the count. The answer is the number n (`make-set`), so exactly one count is right.
- **Saving Jar model:**
  - A jar with m penny spaces (3–6) has f already filled and a star at the top.
  - "Budge saves one penny each day": empty spaces are dotted circles. The answer is m − f (1–4), counted as empty spaces.
  - After the answer, the jar fills one penny per day, with a sun and moon for each day; under reduced motion it jumps to full.
- **Picnic table (need for a situation).** Each situation has exactly one *need* on offer. Fun extras come from a shared pool, and each situation has an **excluded** list of extras that could also meet the need.

| Situation (prompt) | Need | Never offered with it |
|---|---|---|
| rain at the picnic ("stay dry") | raincoat | umbrella hat, any hat |
| cold day ("stay warm") | warm hat | party hat, crown |
| thirsty ("drink") | water bottle | juice box (also a drink) |
| hungry ("eat") | apple | lollipop (also food) |
| sunny ("shade your eyes") | sun hat | toy sunglasses |
| muddy walk ("keep feet dry") | boots | — |
| bath time ("get clean") | soap | bubble wand |
| bedtime ("brush teeth") | toothbrush | — |
| scraped knee ("cover it") | bandage | stickers |
| dark room ("see") | flashlight | glow stick |
| sleepy ("sleep") | pillow | teddy |
| wet hands ("dry them") | towel | — |

  Fun extras (12): balloon, toy car, stickers, bubble wand, party hat, kite, drum, crown, glitter jar, toy boat, spinning top, teddy. Fun extras are drawn as cheerfully as needs; no line ever calls them bad.

#### J1.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer kind | Generator rule |
|---|---|---|---|
| **Penny Pay** | A friend brings a toy with a dot tag; "This toy has {n} dots. Pay {n} pennies!"; tap pennies onto the counter; **Pay** | `make-set` (number) | n ∈ 1–3 (L0), 1–5 (L1–6), 1–8 (L7). The purse holds n + 3. A round has no more than 2 items with the same n |
| **Coin Sort · sort** | 4–8 coins (emblem face) into till slots; each slot shows an outline of its coin at true size and colour; tap a coin, then a slot (or drag); **Ready** | `match` coin → slot | L1–5: penny and quarter (the biggest contrast). From L6: all four. Slots take many coins, so the last coin is never free |
| **Coin Sort · name** | "Which one is the {coin}?" 3 coins | `choice` | L4–5: penny or quarter is asked. From L6, any of the four. The confusable coin is always an option: the dime for the penny (close in size) and the nickel for the quarter (both big and silver) |
| **What Can We Buy?** | A friend's purse shows k pennies; 3 toys with tags; "{friend} has {k} pennies. Which toy can {friend} buy?" | `choice` | k ∈ 2–5. Exactly one toy costs ≤ k, and in ≥ 1/3 of items it costs exactly k. The other two cost k+1 to k+3, both different |
| **Saving Jar** | The jar with empty and full spaces; "How many more days until the jar is full?" 3 numeral-and-dot cards | `choose-count` | m ∈ 3–6, f ∈ 1…m−1. The options are m − f, f (counted the full spaces) and m (counted every space). If two coincide, the missing distractor is (m − f) ± 1, so there are always 3 distinct options |
| **Picnic Packing · need** | The situation scene; "{situation}. What do we need?" 3 things | `choice` | The need, plus 2 fun extras that aren't on its excluded list |
| **Picnic Packing · sort** (L7) | Bins **Need it** (a backpack) and **Fun extra** (a party popper), for one situation; 4 things; **Ready** | `match` thing → bin | 1 need from the table plus 3 extras, or 2 needs from situations that share a scene (rain + muddy walk: raincoat, boots) plus 2 extras |
| **Closing Time** (finale) | The till tipped onto the counter; "Closing time! How many pennies are in the till?" | `tap-count` | 3–5 pennies in a row (L0–1), 3–7 in a row (L2–4), 5–10 in two rows (L5–6), 5–10 scattered (L7). A tapped penny gets a ring and leaves the Tab order |

| Lv | New idea (one) | Penny Pay | Coin Sort | What Can We Buy? | Saving Jar | Picnic Packing | Closing Time |
|---|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand): one penny per dot | 1–3 | — | — | — | — | 3–5 in a row |
| 1 | coins look different | 1–5 | sort: penny / quarter | — | — | — | 3–5 |
| 2 | enough pennies to buy | 1–5 | sort | k 2–5 | — | — | 3–7 |
| 3 | saving fills a jar | 1–5 | sort | k 2–5 | m 3–5 | — | 3–7 |
| 4 | coin names | 1–5 | name: penny / quarter | k 2–5 | m 3–6 | — | 3–7 |
| 5 | what we need | 1–5 | sort · name | k 2–5 | m 3–6 | need | 5–10 in rows |
| 6 | nickel and dime (4 kinds) | 1–5 | sort 4 · name 4 | k 2–5 | m 3–6 | need | 5–10 in rows |
| 7 | review; every form at its hardest | 1–8 | sort 4 · name 4 | k 2–5 | m 3–6 | need · sort | 5–10 scattered |

**Constraints** (unit-tested, levels 0–7 × 50 seeds):
- exactly one right answer, by the checker (make-set count, unique affordable toy, unique need, unique coin);
- every pick-one has 3 options;
- no toy, situation or jar setup repeats in a round. Pools: 16 toys, 12 situations × at least 9 allowed extras, 18 jar setups (m, f), and coin sets per level;
- level 0 uses only Penny Pay at 1–3 and counting at 3–5;
- coins of value above 1¢ never appear in Penny Pay, What Can We Buy? or Closing Time;
- every level yields ≥ 16 distinct items, so a struggling child who steps down never meets a repeat.

#### J1.5 Misconceptions → first-miss lines (Puff, or Budge for buying and needs)

| Wrong answer | Misconception | Line |
|---|---|---|
| Penny Pay: fewer than n | stops counting early | `ps.hint.fewer` "Some dots have no penny yet. One penny for each dot!" |
| Penny Pay: more than n | "more is better" or doesn't stop | `ps.hint.more` "That's more pennies than dots. One penny for each dot, then stop!" |
| a toy that costs more than the purse | "you can always buy more" | `ps.hint.enough` "That toy has more dots than {friend} has pennies. Find a toy with enough pennies for every dot." |
| a dime as the penny | size alone | `ps.hint.penny` "The penny is copper, a warm brown. The dime is silver, and it's the tiniest coin." |
| a nickel as the quarter | big and silver means quarter | `ps.hint.quarter` "The quarter is the biggest coin, with little ridges on its edge. The nickel's edge is smooth." |
| a penny or quarter as the nickel | — | `ps.hint.nickel` "The nickel is silver with a smooth edge. It's bigger than a penny, smaller than a quarter." |
| a nickel or penny as the dime | "small means penny" | `ps.hint.dime` "The dime is the tiniest coin. It's silver, with ridges on its edge." |
| coin in the wrong slot (sort) | — | the matching `ps.hint.{coin}` line for the coin placed |
| Saving Jar: f | counted the full spaces | `ps.hint.full` "Those spaces already have pennies. Count the empty spaces!" |
| Saving Jar: m | counted every space | `ps.hint.all` "That's every space. Some are full already. How many are empty?" |
| Saving Jar: off by one | — | `ps.hint.touch` "Let's touch each empty space once." |
| a fun extra as the need | wants and needs not yet sorted by the situation | `ps.hint.need.{situation}` (12) e.g. "A balloon is a fun extra, and fun extras are nice! But in the rain, what keeps us dry?" (names only the wrong choice and the job) |
| Closing Time: wrong count | — | the engine's tap-count hints (`highlight-last-count`, `count-along`) |

#### J1.6 Hint ladder
- **First miss:** the result plays on the chosen option and stays on screen:
  - Penny Pay: unmatched dots blink with a ring, or extra pennies slide off the counter back to the purse.
  - What Can We Buy?: the tag shows the dots without pennies, labelled "not enough".
  - Coin Sort: the coin and its true slot glow side by side, with their edges magnified.

  The option gets a ✗ and goes grey, and it leaves the Tab order. Focus moves to the first option still active. The diagnosed line plays.
- **Second miss (modelled answer):**
  - Puff counts aloud, placing one penny on each dot, or touches each empty jar space. The child taps **Pay** or the glowing card to finish (errorless).
  - In *sort*, the right slot glows for each coin in turn.
  - In *need*, Budge says the job ("To stay dry, we need a raincoat") and the right card glows.

#### J1.7 Helper explanations (Puff and Budge)
- `ps.help.pay` (Puff) "One penny for each dot. Count them with me!"
- `ps.help.coins` (Puff) "Coins look different. Look at the color, the size and the edge."
- `ps.help.enough` (Budge) "We can buy a toy when we have a penny for every dot."
- `ps.help.save` (Budge) "Saving means keeping a penny each day. Little by little, the jar fills up!"
- `ps.help.need` (Budge) "Some things we need, like a raincoat in the rain. Some things are fun extras. Both can be good!"
- `ps.help.count` (Puff) "Closing time! Let's count the pennies in the till."

#### J1.8 Voice lines (prefix `ps.`; ≈ 75 ids)
- **Prompts:**
  - `ps.prompt.tutorial` "This ball has 2 dots. Put 2 pennies on the counter, then tap Pay!"
  - `ps.prompt.pay` "This toy has {n} dots. Pay {n} pennies!" (n 1–8)
  - `ps.prompt.sort` "Put each coin in its own place in the till."
  - `ps.prompt.name.{coin}` (4) e.g. "Which one is the penny?"
  - `ps.prompt.buy` "{friend} has {k} pennies. Which toy can {friend} buy?" (k 2–5 × 5 friends)
  - `ps.prompt.jar` "Budge saves one penny each day. How many more days until the jar is full?"
  - `ps.prompt.need.{situation}` (12) e.g. "It's raining at the picnic. What do we need to stay dry?"
  - `ps.prompt.picnic.sort` "Need it, or a fun extra? Put each one in a bag."
  - `ps.prompt.count` "Closing time! How many pennies are in the till?"
- **Praise** (uses the round's state):
  - `ps.praise.pay` "One penny for each dot. Just right!"
  - `ps.praise.enough` "You checked there were enough pennies!"
  - `ps.praise.coin` "You looked at the size and the edge!"
  - `ps.praise.save` "One penny a day. You counted the days!"
  - `ps.praise.need` "You thought about what we need!"
  - `ps.praise.count` "You touched each penny once!"
- **Other:** retry `ps.retry` "Let's count it together." · idle `ps.idle` "Tap a penny to put it on the counter."
- **Counts:** story 10 · helper 6 · prompts ≈ 22 · hints ≈ 25 (12 situation lines) · praise 6 · other 2.
- **Variables:** `{n}` 1–8, `{k}` 2–5, `{friend}` (Bobbo, Zuzu, Gloop, Hoot, Rumble).
- **Estimate: ≈ 75 ids, ≈ 110 clips.**

#### J1.9 Reward
Sticker **"Shop Helper"**: a little striped shop awning over one big copper penny with an acorn emblem, and Budge's pencil.

#### J1.10 Accessibility
- No reading needed: every prompt is spoken and captioned, and options are pictures. Dot tags have numerals, and the dots are buttons that speak their count.
- Targets are ≥ 64 px everywhere.
- Every option is a `<button>` with an action label, for example "Penny. Put it on the counter".
- In Coin Sort and *name*, a coin's label describes its look, not its name, so the label doesn't give the answer. For example: "Coin 2: small, silver, ridged edge. Put it in a till slot".
- Each scene has an `sr-only` description, which also gives the situation ("It's raining at the picnic").
- Paying works by tapping; *sort* by tap-tap or drag; everything by keyboard (Tab and Enter; Backspace takes the last penny back).
- Placed pennies and counted pennies leave the Tab order.
- Results show a ✓ or ✗ and a word, never colour alone. Coin colour is always paired with size and edge.
- Reduced motion: pennies, jar and till jump to their end states, and nothing loops.
- **Parent card:**
  - "Real coins are a choking hazard for young children (the American Academy of Pediatrics lists coins among household choking hazards, M19). Play with the on-screen coins, or supervise closely if you use real ones."
  - "These are play pennies. The US Mint made its last circulating penny in November 2025, but pennies are still legal tender and prices can still be in cents (M13)."
  - Suggestion: compare real coins' size, colour and edge together.

### J2. Budge's Three Jars (ages 5–8) · `three-jars` · prefix `tj`

#### J2.1 Objective and skills
"Child can name each US coin's value and see that a smaller coin can be worth more, count a collection by its value (by ones, fives, tens and twenty-fives, biggest coins first), compare the money in a jar with a price (enough, exactly enough, not enough, and how much more), sort what a trip needs from fun extras, split money into Save, Spend and Share jars by a picture plan, and count the weeks to a saving goal."

| Skill | Status | Inner game | Levels | Aligned with |
|---|---|---|---|---|
| `money.coins.value` | **new**, declared here (topic `money.coins`); prerequisite `money.coins.identify` | Coin Detective | 0–9 | TEKS 1.4(A): "identify U.S. coins … by value and describe the relationships among them" (M17) |
| `money.coins.count` | **new**, declared here; prerequisite `money.coins.value` | Count the Jar | 2–9 | TEKS 1.4(C): "count by twos, fives, and tens to determine the value of a collection" (M17); 2.MD.8 (M18) |
| `money.spend.afford` | **new**, declared here (topic `money.spend`, pretend-shop); prerequisite `money.coins.exchange` | Toy Fair | 3–9 | NSPFE Spending, gr. 4 (M11) |
| `money.spend.needs-wants` | spec, declared in pretend-shop (J1); **referenced, not redeclared** | Camping Trip | 4–9 | TEKS K.9(D); NSPFE Spending, gr. 4 |
| `money.save.jars` | **spec**, declared here; ages **5–8** (spec 7–9); prerequisite `money.coins.value` | Split the Jars | 5–9 | TEKS 1.9(C): "distinguish between spending and saving" (M17); NSPFE Saving, gr. 4 |
| `money.save.goal` | **spec**, declared here; ages **5–8** (spec 7–10); prerequisite `money.save.wait` | Goal Chart (finale) | 0–9 | NSPFE Saving, gr. 4 |

#### J2.2 Story
Bobbo helped at a market stall all week and earned some coins. He wants a sticker book now, a big kite later, and to help the island's animal shelter (fictional). Budge gives him three see-through jars: Save, Spend and Share. Rumble, a patient saver, helps him plan, and Puff counts the coins in fives and tens.

| Beat | Line (`tj.story.`) |
|---|---|
| intro1 | "Bobbo helped at the market stall all week, and he earned some coins!" |
| intro2 | "He wants a sticker book now, a big kite later, and to help the animal shelter." |
| intro3 | "Budge has an idea: three jars. Save, Spend and Share!" |
| intro4 | "Rumble will help us plan, one coin at a time." |
| between2 | "Clink! The coins are adding up." |
| between4 | "The Save jar is getting fuller." |
| between6 | "The kite is almost in reach!" |
| outro1 | "Bobbo's kite flies over Market Square!" |
| outro2 | "You counted coin values and followed the plan for every jar." |
| outro3 | "Here's your Jar Planner sticker!" |

#### J2.3 Board and model
- **Scene:** Budge's burrow shelf with three labelled jars: **Save** (a kite icon), **Spend** (a sticker-book icon) and **Share** (a paw icon). Each jar has fill lines. A market table holds the Toy Fair, and a camping corner holds the trip. Coins use the house art (J0).
- **Values:** penny 1¢, nickel 5¢, dime 10¢, quarter 25¢. Coin Detective's coins show the emblem face. After an answer, or in the model, the coin flips to its value face, so the coin itself checks the answer.
- **Counting model:**
  - Coins in a jar are drawn as stacks by kind, biggest value first from L7.
  - The board can show a skip-count track (5, 10, 15 …) that ticks as coins are touched. It appears only as a hint, never before the answer.
  - The value is the sum in cents, and the solver sums integer cents.
- **Toy Fair model:** a jar total T and a price tag p in ¢. The outcome is "enough, with some left" (T > p), "exactly enough" (T = p) or "not enough" (T < p); "how much more" is p − T. A price bar beside the jar shows both lengths after a miss.
- **Jars plan model:**
  - A picture plan shows equal parts as identical tiles: for example, Save ■■, Spend ■, Share ■ means 2 : 1 : 1.
  - The total T is always a whole number of parts, and every part is a whole number of the coins on offer.
  - Each item asks the child to fill **one** named jar. The answer is that jar's total in cents, and any coins making that value are right (as in Lemonade Stand). The other jars fill themselves once it's correct, so the whole plan is seen.
- **Goal model:**
  - The rate R (cents per week) is constant. The goal is G, and the head start S is already saved.
  - The answer is w = (G − S) / R weeks, and the generator keeps only whole values of w in 2–10.
  - The chart has one column per week, with coins stacking. The Spend jar also gets coins every week in the story, so saving never means never spending.
- **Camping Trip table** (trip → needs on offer; fun extras on offer; excluded from both):

| Trip | Needs | Fun extras | Excluded (either way) |
|---|---|---|---|
| camping on a cold night | warm jacket, sleeping bag, water bottle, flashlight | kite, toy guitar, comic book, glow stickers | blanket, snacks |
| a day at the beach | sun hat, water bottle, sunscreen | beach ball, bucket and spade, toy boat | snacks, towel |
| a rainy walk | raincoat, boots | puddle-splash toy duck, bubble wand | umbrella hat |
| a school morning | backpack, lunch box | toy car, sticker sheet | water bottle |
| a picnic in the park | food basket, water bottle, picnic blanket | kite, ball, party hat | — |
| a hike up the hill | walking shoes, water bottle, map | toy binoculars, kazoo | snacks, hat |

#### J2.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer | Generator rule |
|---|---|---|---|
| **Coin Detective · value** | One coin (emblem face); "How much is this coin worth?" 3 value cards | `choice` | Correct value plus 2 others from {1, 5, 10, 25}¢. Whenever the coin is a dime, 5¢ (the bigger nickel's value) is one of the options |
| **Coin Detective · most** | 3 coins; "Which coin is worth the most?" (L9 sometimes "the least") | `choice` | All 3 different. Whenever the dime is right, a bigger coin worth less (nickel or penny) is shown. The quarter is right only from L6, and then a dime is also shown |
| **Coin Detective · match** | 4 coins → 5 value cards (1¢, 5¢, 10¢, 25¢ and a spare 50¢ card that no coin matches); **Ready** | `match` | The spare card means the last coin is never free (JOURNEY_BRIEF) |
| **Count the Jar · same** | n coins of one kind; "How much money is in the jar?" 3 cards | `number` (3 choices) | Pennies 2–10; nickels 2–10 (≤ 50¢); dimes 2–10 (≤ $1, from L6). Options: the value, n (counted coins, if different), and the value ± one coin. All three distinct |
| **Count the Jar · mixed** | Dimes, nickels and pennies (L7), plus quarters (L9) | `number` (3 choices) | ≥ 2 kinds, total ≤ 99¢ (L7–8) or ≤ $1.00 (L9). Options: the value; the number of coins (or every coin counted by the biggest step, if that is distinct); the value ± one coin of a kind present |
| **Toy Fair · buy** | Jar total T; 3 toys with ¢ tags; "Which toy can Bobbo buy with the money in his jar?" | `choice` | Exactly one tag ≤ T; the other two > T and different. In ≥ 1/3 of items the right tag is exactly T. Tags are in 5¢ steps when the jar has no pennies |
| **Toy Fair · enough** (L8) | One toy; "Is there enough for this toy?" enough, with some left / exactly enough / not enough | `choice` | The three outcomes are balanced, about 1/3 each |
| **Toy Fair · more** (L8) | Not enough: "How much more does Bobbo need?" | `number` (3 choices) | p − T ∈ 1–20¢. Options: p − T, p (the whole price) and T (the jar) |
| **Camping Trip** | 4 things into bins **Need for the trip** / **Fun extra**; **Ready** | `match` thing → bin | 2 needs + 2 extras from one trip's row, never an excluded item. A first miss with some right gets a state line ("2 are in the right bag. Check the others") |
| **Split the Jars · halves** (L5) | T in coins; plan Save ■, Spend ■; "Put Save's part in the Save jar" | `number` | An even number (4–10) of one coin kind: pennies or nickels at L5, and dimes too from L6 (T ≤ $1) |
| **Split the Jars · plan** (L9) | Plan 2 : 1 : 1, 1 : 1 : 1 or 3 : 1 : 1 (the Share jar always has one part); the asked jar varies (Save in ≥ 40 % of items) | `number` | T is a whole number of parts, and each part is whole coins. Distractors are diagnosed in J2.5. In every 2 : 1 : 1 and 3 : 1 : 1 item, the equal split (T ÷ jars) is either not whole or differs from the answer |
| **Goal Chart** (finale) | The chart; "Bobbo saves {R} each week. How many weeks until he has {G}?" (L9 also "Who reaches the goal first?" with Rumble's chart beside Bobbo's) | `number` (3 choices) / `choice` | L0–2: one coin a week, goal = 3–6 coins (counting jumps, no values). L3–5: 10¢ a week, G ≤ 60¢. L6–8: $1 a week (toy note), G $3–$10. L9: a head start S, or two savers (unique winner, never a tie). Options: w, w ± 1; with a head start, G ÷ R (the head start ignored) |

| Lv | New idea (one) | Coin Detective | Count the Jar | Toy Fair | Camping Trip | Split the Jars | Goal Chart |
|---|---|---|---|---|---|---|---|
| 0 | tutorial: penny 1¢ and nickel 5¢ | value (penny, nickel) | — | — | — | — | coins, count jumps |
| 1 | the small dime is worth more | value · most | — | — | — | — | coins |
| 2 | count a jar of one coin kind | value · most | pennies, nickels | — | — | — | coins |
| 3 | which toy can he buy | most | same | buy | — | — | 10¢ a week |
| 4 | needs vs fun extras for a trip | most | same | buy | sort | — | 10¢ a week |
| 5 | split in halves | most | same | buy | sort | halves | 10¢ a week |
| 6 | the quarter; dimes to $1 | value · match (4 + spare) | + dimes | buy | sort | halves | $1 a week |
| 7 | count mixed coins, biggest first | match | mixed | buy (mixed jars) | sort | halves | $1 a week |
| 8 | enough, exactly or not, and how much more | match | mixed | enough · more | sort | halves | $1 a week |
| 9 | an unequal plan; head start or two savers | all | mixed + quarters | all | sort | plan | head start · two savers |

**Constraints** (levels 0–9 × 50 seeds):
- every item has exactly one right answer, by the solver (cents sums, the unique affordable tag, part sizes, whole weeks);
- every pick-one has 3 options, and every `number` item's 3 choices are distinct and positive;
- no jar, toy, trip or goal repeats in a round. Pools: ≥ 30 coin collections per counting form, 12 toys, 6 trips × 4 needs × 3–4 extras, ≥ 12 plans per jar form, ≥ 15 goals per finale band;
- level 0 uses only the penny and nickel, and a goal counted in coins;
- quarters never appear before L6, and mixed counts never before L7.

#### J2.5 Misconceptions → first-miss lines (Puff for coins and counting, Budge for buying and needs, Rumble for jars and goals)

| Wrong answer | Misconception | Line |
|---|---|---|
| 5¢ for the dime, or the nickel as "worth the most" | the bigger coin is worth more | `tj.hint.size` "The dime is smaller, but it's worth more! A dime is 10 cents. A nickel is 5 cents." |
| another wrong value for a coin | — | `tj.hint.is.{value}` (4) e.g. "25 cents is the quarter's value, and the quarter is the biggest silver coin. Look at this coin's size and edge." |
| a value card in *match* | — | the matching `tj.hint.is.{value}` line for the coin placed |
| n (the number of coins) | counting coins instead of value | `tj.hint.coins` "That's how many coins there are. Count their value instead." |
| value ± one coin (same kind) | a skip-count slip | `tj.hint.skip.{step}` (5, 10, 25) e.g. "Let's touch each coin as we count by tens." |
| mixed: everything counted by one step | every coin counts the same | `tj.hint.mixed` "Each kind of coin counts differently. Start with the dimes, then switch to fives, then ones." |
| a toy that costs more than the jar | not comparing price and money | `tj.hint.afford` "That toy costs more than the money in the jar. Compare the price with the jar." |
| "not enough" when T ≥ p, or "enough, with some left" when T = p | — | `tj.hint.compare` "Line them up: is the jar more than the price, the same, or less?" |
| "enough" when T < p | — | `tj.hint.short` "Look at the bars: the price is longer than the jar." |
| how much more: p | the price is the gap | `tj.hint.price` "That's the whole price. Bobbo already has some money. Count up from his money to the price." |
| how much more: T | — | `tj.hint.jar` "That's what's in the jar. How much more is needed to reach the price?" |
| a fun extra in **Need** | wants are needs | `tj.hint.fun` "That's a fun extra, and fun extras are fine! Could the trip still work without it?" |
| a need in **Fun extra** | needs are optional | `tj.hint.need` "Could we manage the trip without it? If not, it's a need." |
| one-part amount for a 2- or 3-part jar | equal is the only fair split | `tj.hint.equal` "Look at the plan: Save gets more parts, so it gets more coins." |
| all of T in the asked jar | saving means never spending (or "all of it") | `tj.hint.never` "The plan gives every jar a part. Saving doesn't mean never spending!" |
| another jar's part | — | `tj.hint.which.{jar}` (3) e.g. "That's the Spend jar's part. We're filling the Save jar." |
| weeks ± 1 | counts the start or misses a week | `tj.hint.weeks` "Count the jumps on the chart, one jump for each week." |
| G ÷ R with a head start | ignores what's already saved | `tj.hint.start` "Bobbo already has some saved. Start counting from there!" |
| the slower saver (two savers) | the bigger total goal looks faster | `tj.hint.race` "Count each saver's weeks, then compare." |

#### J2.6 Hint ladder
- **First miss:**
  - Coin Detective: the coin flips to its value face, side by side with the chosen value card, which keeps its ✗.
  - Counting: the skip-count track appears and ticks as each coin is touched.
  - Toy Fair: the price and jar bars appear.
  - Jars: the plan's parts light up one by one.
  - Goal Chart: the weeks' columns get numbers.

  The wrong option greys out with a ✗ and leaves the Tab order. The diagnosed line plays.
- **Second miss (modelled answer):**
  - Puff counts aloud, biggest coin first ("10, 20, 30, 35, 40, 41"), and the child taps the glowing total.
  - Rumble fills each jar part by part and leaves the asked jar's last coin for the child to tap in.
  - In the goal chart, Rumble jumps week by week, and the child taps the last week.

#### J2.7 Helper explanations (Rumble, Puff and Budge)
- `tj.help.value` (Puff) "Every coin has a value. A penny is 1 cent, a nickel 5, a dime 10, a quarter 25."
- `tj.help.size` (Puff) "Size doesn't tell you the value. The tiny dime is worth more than the nickel!"
- `tj.help.count` (Puff) "Count coins by their value: by fives for nickels, by tens for dimes. Biggest coins first."
- `tj.help.afford` (Budge) "Before you buy, compare the price with the money you have."
- `tj.help.need` (Budge) "Needs come first on a trip. Fun extras are great when there's room."
- `tj.help.jars` (Rumble) "Three jars: Save for later, Spend for now, Share to help others. The plan says how much goes in each."
- `tj.help.goal` (Rumble) "A little each week adds up. Count the weeks on the chart."

#### J2.8 Voice lines (prefix `tj.`; ≈ 75 ids)
- **Prompts** (amounts are on screen and in captions; generic voiced lines):
  - `tj.prompt.value` "How much is this coin worth?"
  - `tj.prompt.most` / `.least` "Which coin is worth the most?"
  - `tj.prompt.match` "Put each coin on its value."
  - `tj.prompt.count` "How much money is in the jar?"
  - `tj.prompt.buy` "Which toy can Bobbo buy with the money in his jar?"
  - `tj.prompt.enough` "Is there enough for this toy?"
  - `tj.prompt.more` "How much more does Bobbo need?"
  - `tj.prompt.trip.{trip}` (6) e.g. "Camping on a cold night! Sort: need, or fun extra?"
  - `tj.prompt.jar.{jar}` (3) e.g. "Fill the Save jar with its part of the plan."
  - `tj.prompt.goal` "Bobbo saves the same each week. How many weeks until he reaches his goal?"
  - `tj.prompt.first` "Who reaches their goal first?"
- **Counting voice** for the model and the running total: 1–100 ("…cents", plus "one dollar"). A world can't use another world's clips, because each world's lines live in its own `voice.json`.
- **Praise** (state-based):
  - `tj.praise.size` "You knew the tiny dime is worth more!"
  - `tj.praise.skip` "You counted by their value!"
  - `tj.praise.biggest` "Biggest coins first, then the smaller ones!"
  - `tj.praise.afford` "You compared the price with the jar!"
  - `tj.praise.need` "You thought about what the trip really needs!"
  - `tj.praise.plan` "You followed the plan for every jar!"
  - `tj.praise.weeks` "You counted the weeks one by one!"
- **Other:** retry `tj.retry` "Let's count it together." · idle `tj.idle` "Tap a coin to look closer."
- **Counts:** story 10 · helper 7 · prompts ≈ 20 · hints ≈ 24 · praise 7 · other 2 · counting 1 id with 101 variants.
- **Estimate: ≈ 75 ids, ≈ 190 clips** (about 100 of them counting).

#### J2.9 Reward
Sticker **"Jar Planner"**: three little jars with kite, book and paw icons, the Save jar fullest, and a silver star-emblem dime on top.

#### J2.10 Accessibility
- The world spans 5–8, so targets are ≥ 64 px throughout.
- Prompts are spoken and captioned. Value cards show the numeral and ¢. Plans show tiles, numbers and words ("Save: 2 parts, 20 cents").
- On the emblem face, coin buttons are labelled by look ("Coin: small, silver, ridged edge"); on the value face, by name and value.
- Jar contents have an `sr-only` list by kind ("4 dimes, 2 nickels"). It never gives the total before the answer.
- Bars and charts have a text equivalent ("Price 45 cents. Jar 40 cents").
- Every form works by tap, tap-tap or drag, and by keyboard (Tab, Enter, Backspace).
- Placed coins leave the Tab order.
- Results show ✓/✗ and words.
- Reduced motion: no coin flips (the value face fades in), and jars and charts jump to their end states.

### J3. Budge's Month Planner (ages 9–12) · `month-planner` · prefix `bu`

#### J3.1 Objective and skills
"Learner can work out pay from hours × rate and take-home pay after deductions, build a monthly budget that pays savings first and never plans more than the pay, compare unit prices (and see through a 'sale' that isn't better value), use an emergency fund for a surprise cost, name the opportunity cost of a choice, compute simple interest, and explain why savings in an insured bank or credit union are protected up to a limit."

| Skill | Status | Inner game | Levels | Aligned with |
|---|---|---|---|---|
| `money.earn.wages` | **spec**, declared here (new topic `money.earn`); no outside prerequisite | Payday | 0–9 | NSPFE Earning Income, gr. 4–8 (M11); TEKS K.9(A) context |
| `money.budget.plan` | **spec**, declared here (new topic `money.budget`); prerequisites `money.earn.wages`, `money.spend.needs-wants` | Envelope Planner; Storm Surprise; Month-End Review | 2–9 | NSPFE Spending, gr. 4–8 |
| `money.spend.compare` | **spec**; ages **9–12** (spec 9–11); topic `money.spend` (pretend-shop); no outside prerequisite | Best Buy | 4–9 | NSPFE Spending, gr. 4–8; CCSS 6.RP.A.3b context (unit pricing; wording not re-checked this session) |
| `money.save.simple-interest` | **spec**, ages 10–12, topic `money.save` (pretend-shop); no outside prerequisite | Seed Bank | 8–9 | 6.RP.A.3c (a percent as a rate per 100), 7.RP.A.3 (simple interest) (M18); NSPFE Saving, gr. 8 |
| `money.save.banks` | **spec**; ages **10–12** (spec 10–13); prerequisite `money.save.goal` | Seed Bank · banks | 9 | NSPFE Saving, gr. 8; FDIC (M1), NCUA (M2) |

#### J3.2 Story
Budge has a summer job at the Seaside Hut, Market Square's visitor hut, and she is paid once a month. On payday she plans the whole month: home, food, the boat fare to visit friends, fun, and her telescope fund. Then a storm cracks the hut's window. Hoot keeps the island's seed bank, where savings grow a little every year, and Brix comes to fix the window.

| Beat | Line (`bu.story.`) |
|---|---|
| intro1 | "It's payday at the Seaside Hut, and Budge has a whole month to plan." |
| intro2 | "Home, food, the boat to visit friends, some fun, and her telescope fund." |
| intro3 | "Hoot keeps the seed bank, where savings grow a little every year." |
| intro4 | "Let's make a plan that lasts until the next payday!" |
| between2 | "Every dollar has a job." |
| between4 | "A storm is coming! Is there money for surprises?" |
| between6 | "Nearly the end of the month." |
| outro1 | "Payday again, and the plan worked!" |
| outro2 | "You planned every dollar, compared prices and kept money for surprises." |
| outro3 | "Here's your Month Planner sticker!" |

#### J3.3 Board and model (every number is exact and solver-checked)
- **Scene:** the hut's desk with Budge's envelopes, a four-week calendar strip, a market shelf with price tags, and Hoot's seed bank (a little round building with a leaf sign; fictional, no bank name or logo). The data sits on cards and tables, which suits 9–12.
- **a. Payday.**
  - Gross pay = hours × hourly rate. Hours h ∈ 2–12 and rate r ∈ $5–$15 are whole numbers (game numbers, not real wage levels).
  - Take-home = gross − deductions D. D is a whole-dollar amount of about 10–20 % of gross, labelled **"Simplified model: taxes and other deductions are one amount here. Real deductions depend on many rules."**
- **b. Envelopes.**
  - Pay I ∈ $100–$400 in $10 steps. Envelopes: Save, Home, Food, Boat, Fun and (from L6) Emergency, all in whole dollars.
  - **Rule 1:** planned total ≤ I.
  - **Rule 2 (from L3), savings first:** Save gets one tenth of the pay ("$1 of every $10"; I is a multiple of $10) before the other envelopes.
  - **Rule 3 (finale): savings stay saved.** The month's spending can't take money from the Save envelope.
- **c. Best Buy.**
  - Countable items only (apples, pencils, rolls, juice cups), so units never need converting.
  - A pack = count c ∈ {2, 3, 4, 5, 6, 8, 10, 12} × a per-item price u ∈ 20–99¢, so every unit price is exact.
  - "Sale! k for $X" items compare X ÷ k with the regular per-item price.
- **d. Storm Surprise.** A repair cost R is in whole dollars. The Emergency envelope holds E.
  - With E ≥ R, the question is which envelope pays.
  - With E < R, the question is how much more is needed.
- **e. Opportunity cost.** Two things each cost P, and the Fun envelope holds exactly F = P. Budge chooses one, and the opportunity cost is the other (the next-best thing given up).
- **f. Seed Bank.**
  - Simple interest I = P × r × t ÷ 100, with principal P ∈ $100–$1,000 in $100 steps, rate r ∈ {2, 3, 4, 5} % a year and t ∈ 1–4 years, so I is whole dollars.
  - The first L8 item may use 10 % ("a game rate chosen for easy numbers; real rates vary").
  - The UI says "Simplified model: simple interest, paid once a year."
  - Example: $400 at 5 % for 3 years gives I = $60 and a total of $460.
- **g. Banks (concept).** Deposits at an FDIC-insured bank are insured "to at least $250,000 per depositor, per ownership category" at each bank, and they are protected if the bank closes (M1). Credit union accounts are insured by the NCUA, also up to $250,000 (M2).
  - Every scenario amount is under $1,000, so it is always within coverage, and the child-facing wording is "protected up to a limit".
  - Cash in a jar at home is not deposit insurance's job. Investments are not covered (M1, M4); that point belongs to Orchard.
  - No real bank or credit union is named. The government insurers (FDIC, NCUA) are named only in the helper line and the parent card.
- **h. Month-End Review (calendar solver).** The month is 4 weeks with weekly costs, and the money available is I minus the savings.
  - The solver walks the weeks and reports the first week the money runs out.
  - A change "works" only if all four weeks are covered and Rules 1–3 hold.
  - Example: I = $400, Save $40 first, weekly Home $50 + Food $30 + Boat $5 + Fun $15 = $100. Week 4 runs out ($360 < $400). Cutting Fun to $5 a week works ($360). Cutting it to $10 a week is still short ($380). Using the $40 in savings breaks Rule 3.
  - No option ever cuts food or home: the story never shows going without needs.

#### J3.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer | Generator rule |
|---|---|---|---|
| **Payday · gross** | "Budge worked {h} hours at {r} an hour. How much did she earn?" Hours shown as rows of dollar chips | `number` (keypad) | Gross ≤ $180. The diagnosed wrong values are h + r, (h − 1)·r and (h + 1)·r; none equals h·r (h, r ≥ 2) |
| **Payday · take-home** | "Her pay is {g}. {D} comes out for taxes and other deductions. What does she take home?" | `number` | Answer g − D; diagnosed g and g + D |
| **Envelope Planner · fits** | 3 plans as envelope tables, with pay I; "Which plan fits Budge's pay?" | `choice` | Exactly one plan totals ≤ I (equal to I in about half the items). The other two are over by $5–$40, each through one envelope. In ≥ 50 % of items the over plan has the most Fun, so a "nicest" plan is a trap |
| **Envelope Planner · left** | Pay I, Save = I ÷ 10 first, then Home, Food, Boat; "How much is left for Fun?" | `number` | Left ∈ $5–$60. Diagnosed values: left + Save (savings forgotten), the total planned (Save + Home + Food + Boat), and left + one other envelope (an envelope missed); all different. Example: I $250, Save $25, Home $100, Food $60, Boat $20 → $45 (forgetting savings gives $70) |
| **Envelope Planner · leftover** (finale row, L3+) | "$x is left in Fun at month's end. What happens to it?" | `choice` | It's still Budge's, to save or use next month ✓ · it disappears at the end of the month · it goes back to the shop |
| **Best Buy · unit** | 2 sizes (L4) or 3 (L5); "Which is the better value: the lowest price for one?" | `choice` | A unique lowest unit price, ≥ 5¢ below the next. In ≥ 50 % of items the biggest pack is **not** the best value. With 3 sizes, the lowest tag is never the best value in ≥ 50 % of items. Example: 4 apples for $2.00 (50¢ each) vs 6 for $3.60 (60¢ each) → the 4-pack |
| **Best Buy · sale** (L5) | "Sale! k for {X}" vs "Regular: {u} each"; "Which is the better deal?" sale / regular / the same | `choice` | The three outcomes are balanced about 1/3 each. Example: "3 for $1.50" (50¢ each) vs 45¢ each → regular |
| **Storm Surprise · fund** (L6) | The broken window costs R; "Which envelope should pay for it?" Emergency / Food / Save | `choice` | E ≥ R. Food and Save are planned for other jobs, so Emergency is the one right answer by the stated envelope jobs |
| **Storm Surprise · short** (L6) | E < R; "How much more is needed?" | `number` | R − E ∈ $5–$50; diagnosed R and E |
| **Opportunity cost** (L7) | Fun envelope F = P, two things at P; "Budge chooses the {A}. What is the opportunity cost?" | `choice` | the {B} ✓ · the {A} · nothing, she still has money (never true, because F = P) |
| **Seed Bank · interest** (L8) | "Budge saves {P} at {r} % simple interest a year. How much interest after {t} years?" | `number` | I whole dollars. Diagnosed values: one year's interest (t ≥ 2), the total P + I, and P × r × t (the ÷ 100 forgotten). All different |
| **Seed Bank · total** (L8) | "…How much will she have after {t} years?" | `number` | P + I; diagnosed I |
| **Seed Bank · who pays** (L8) | "Who pays the interest on Budge's savings?" the bank pays Budge ✓ · Budge pays the bank · nobody | `choice` | Fixed item, placed once per round at most |
| **Seed Bank · banks** (L9) | Concept items from a pool of 10, for example: "The island bank (FDIC-insured) closes. Budge had $300 saved there. What happens?" protected by deposit insurance ✓ · she loses it · she gets back half. Or: "Which of these is NOT protected by deposit insurance?" cash in a jar at home ✓ · a savings account · a checking account | `choice` | Every statement is checked against M1/M2 wording. The pool never names a real institution |
| **Month-End Review** (finale) | The calendar strip and envelopes; one row per level band | `choice` (3) | L0–1: pay vs the month's planned costs: enough, with some left / exactly enough / not enough. L2–5: "Which change makes the money last until payday?" (works / too small / breaks "savings stay saved"). L3+ adds the leftover row. L6+: a surprise cost is added, and the right change uses the Emergency envelope. L8–9: + "Where should the leftover go?" Seed Bank ✓ (earns interest, protected) / a jar under the bed / spend it now because it disappears |

| Lv | New idea (one) | Payday | Envelope Planner | Best Buy | Storm Surprise | Seed Bank | Month-End Review |
|---|---|---|---|---|---|---|---|
| 0 | tutorial: hours × rate | gross | — | — | — | — | enough? |
| 1 | take-home after deductions | gross · take-home | — | — | — | — | enough? |
| 2 | a plan can't spend more than the pay | take-home | fits | — | — | — | fix one envelope |
| 3 | savings first | take-home | fits · left | — | — | — | + leftover row |
| 4 | unit price (2 sizes) | — | left | unit (2) | — | — | fix |
| 5 | a sale that isn't better (3 sizes) | — | left | unit (3) · sale | — | — | fix |
| 6 | the emergency fund | — | left | sale | fund · short | — | + surprise |
| 7 | opportunity cost | — | left | unit (3) | opportunity cost | — | + surprise |
| 8 | simple interest | gross | left | sale | fund | interest · total · who pays | + surprise |
| 9 | insured banks and credit unions | take-home | left | all | all | interest · banks | + where the leftover goes |

**Constraints** (levels 0–9 × 50 seeds):
- a solver confirms every answer: cents arithmetic, unique plan fits, a unique lowest unit price with a ≥ 5¢ gap, the calendar walk, and simple interest;
- every `choice` has 3 options;
- every `number` answer is a whole number of dollars (unit prices whole cents) and differs from every diagnosed wrong value;
- no wage, plan, shelf or interest setup repeats in a round. Pools: ≥ 40 wage pairs, ≥ 30 plan triples, ≥ 30 shelves, ≥ 30 interest triples, 10 bank items and ≥ 20 calendars;
- level 0 uses only gross pay and the "enough?" finale;
- no item shows a need going unmet, debt, or anyone being poor. The storm damages a window, never a person or a home.

#### J3.5 Misconceptions → first-miss lines (Budge for pay, budgets and prices; Brix for the storm; Hoot for interest and banks)

| Wrong answer | Misconception | Line |
|---|---|---|
| h + r | adding instead of multiplying | `bu.hint.add` "Each hour earns the same pay. Multiply the hours by the pay for one hour." |
| (h ± 1)·r | — | `bu.hint.hour` "Count the hours again: one rate for every hour worked." |
| take-home = g | take-home = gross | `bu.hint.gross` "That's the pay before deductions. Take out the deductions to find what Budge takes home." |
| g + D | — | `bu.hint.deduct` "Deductions come out of the pay, so take-home pay is less." |
| a plan over the pay | "a budget is a spending list" | `bu.hint.over` "Add up the envelopes. This plan spends more than Budge earns." |
| left + Save | savings forgotten | `bu.hint.savefirst` "Savings come out first. Take them away too." |
| the total planned | — | `bu.hint.spent` "That's how much is planned. How much is left over?" |
| "it disappears" | leftover money vanishes | `bu.hint.leftover` "Money left in an envelope doesn't vanish. It's still Budge's, to save or use next month." |
| the biggest pack | bigger is always better value | `bu.hint.bigger` "Bigger isn't always better value. Find the price for one." |
| the lowest tag | the cheapest tag is best | `bu.hint.tag` "The smallest price tag buys fewer. Compare the price for one." |
| the sale, when it's worse | "a sale is always a deal" | `bu.hint.sale` "A 'Sale!' sign doesn't always mean a better deal. Work out the price for one." |
| Food for the storm | — | `bu.hint.food` (Brix) "The food money is for food this month. Surprises are what the emergency fund is for." |
| Save for the storm | — | `bu.hint.goal` (Brix) "The Save envelope is for Budge's telescope. The emergency fund is for surprises." |
| short: R or E | — | `bu.hint.gap` "How far is the fund from the repair cost? Find the difference." |
| the chosen thing | the cost is what you chose | `bu.hint.chosen` "That's what Budge chose. The opportunity cost is the thing she gave up." |
| "nothing" | choices are free | `bu.hint.nothing` "The Fun money can only be spent once. Choosing one means giving up the other." |
| one year's interest | — | `bu.hint.years` "That's one year's interest. Simple interest is paid every year: multiply by the years." |
| P + I for "interest" | — | `bu.hint.total` "That's what Budge will have in all. How much of it is interest?" |
| P × r × t | percent as a whole number | `bu.hint.percent` "A percent means out of 100. 5 % of $100 is $5." |
| I for "total" | — | `bu.hint.addback` "That's the interest. Add it to what Budge saved." |
| "Budge pays the bank" | interest is a fee on savings | `bu.hint.payer` (Hoot) "On savings, the bank pays Budge interest for keeping her money there." |
| "she loses it" / "half" | money in a bank is lost if it closes | `bu.hint.insured` (Hoot) "Deposits at an insured bank are protected, up to a limit, even if the bank closes." |
| an account as "not protected" | a jar is safer | `bu.hint.jar` (Hoot) "Deposit insurance protects money deposited in insured banks and credit unions. Cash in a jar at home isn't protected by it, and it earns no interest." |
| finale: too small | — | `bu.hint.short` "Check the calendar: the money still runs out in week {w}." |
| finale: uses savings | — | `bu.hint.rule` "Budge's rule is that savings stay saved. Find a change in the spending." |

#### J3.6 Hint ladder
- **First miss:** the diagnosed line plays and the board shows the check:
  - the hours appear as rows of chips;
  - the envelope total bar grows beside the pay bar;
  - a "price for one" row fills in under the chosen pack only;
  - the calendar marks the week the money runs out;
  - the interest table shows year 1.

  The wrong choice greys out with a ✗.
- **Second miss (modelled answer):** the worked steps appear one at a time, for example "$25 savings first → $250 − $25 = $225 → $225 − $100 − $60 − $20 = ?" or "$400 × 5 ÷ 100 = $20 a year → 3 years × $20 = ?". The learner types the number the working ends on, or taps the glowing choice.

#### J3.7 Helper explanations (Budge, Hoot and Brix)
- `bu.help.pay` (Budge) "Pay is hours worked times pay per hour. Deductions come out before the pay arrives."
- `bu.help.budget` (Budge) "A budget is a plan: every dollar gets a job, and the plan can't spend more than the pay."
- `bu.help.save` (Budge) "Pay yourself first: fill the Save envelope before you spend."
- `bu.help.unit` (Budge) "To compare sizes, find the price for one. A big pack is only a good deal if you'll use it all."
- `bu.help.emergency` (Brix) "Surprises happen! An emergency fund is money kept ready for them."
- `bu.help.choice` (Budge) "Money can only be spent once. What you give up is called the opportunity cost."
- `bu.help.interest` (Hoot) "Simple interest pays the same amount every year: the money times the rate times the years."
- `bu.help.banks` (Hoot) "In the US, money deposited in insured banks and credit unions is protected by federal deposit insurance, up to a limit, even if the bank closes. The FDIC insures banks, and the NCUA insures credit unions."

#### J3.8 Voice lines (prefix `bu.`; ≈ 80 ids)
- **Prompts** (amounts on screen and in captions; generic voiced lines): `bu.prompt.gross`, `.takehome`, `.fits`, `.left`, `.leftover`, `.unit`, `.sale`, `.fund`, `.short`, `.choice`, `.interest`, `.total`, `.payer`, `.bank.{item}` (10), `.enough`, `.fix`, `.where`.
- **Praise:**
  - `bu.praise.multiply` "Hours times rate. You set it up right!"
  - `bu.praise.takehome` "You took out the deductions!"
  - `bu.praise.savefirst` "Savings first, then the rest of the plan!"
  - `bu.praise.unit` "You compared the price for one!"
  - `bu.praise.fund` "You used the emergency fund for the surprise."
  - `bu.praise.cost` "You named what was given up."
  - `bu.praise.interest` "Money times rate times years!"
  - `bu.praise.plan` "The plan lasts all month!"
- **Other:** retry `bu.retry` "Let's work through it." · idle `bu.idle` "Tap a card to choose, or use the keypad."
- **Counts:** story 10 · helper 8 · prompts ≈ 27 · hints ≈ 25 · praise 8 · other 2.
- **Variables:** `{w}` 2–4 in `bu.hint.short`.
- **Estimate: ≈ 80 ids, ≈ 85 clips.**

#### J3.9 Reward
Sticker **"Month Planner"**: an envelope tucked into a calendar page, with a tiny telescope sticker on the flap.

#### J3.10 Accessibility
- Targets are ≥ 44 px, and diagram labels are ≥ 12 px.
- Envelope plans, shelves and interest tables are real HTML tables with headers. The calendar strip is a list ("Week 3: $100 spent, $60 left").
- Bars have their numbers as text, and every diagram has an `sr-only` description.
- Number answers use an on-screen keypad as well as the keyboard (dollars and cents, with a ¢ helper below $1).
- Keyboard: Tab and Enter everywhere. No drag is required.
- Results show ✓/✗ and words.
- Reduced motion: envelopes, bars and the calendar jump to their end states.
- Nothing is timed.

### J4. Budge's Orchard of Choices (ages 12–14) · `orchard-of-choices` · prefix `oc`

**Concept.** Budge is planning the village orchard for the next ten years, and the learner is her planning partner. Four jobs fill one ten-year chart:
- grow the orchard fund (compound interest);
- pay for a delivery bike (borrowing and its cost);
- choose a tree mix (risk and return, and spreading out) and join a storm club (insurance);
- turn down a stranger's "guaranteed" offer (scams: tell a trusted adult).

Trees are a **metaphor** for kinds of saving and investing. No real product, ticker, fund, company, bank, app or cryptocurrency is ever named or drawn. Every season is **pre-written**: there is no randomness, and every outcome is explained. The tone is clean and data-first, with Budge as a warm mentor (JOURNEYS_PLAN conventions).

#### J4.1 Objective and skills
"Learner can compute compound growth year by year and compare it with simple interest, explain why starting early matters, work out the total cost of borrowing and one month's interest on a balance (simplified), show from a table that paying only a small minimum takes longer and costs more, say what a credit score predicts, compare steady and bumpy growth and explain why a mix lowers the risk (with no guarantees), work out an insurance pool's premium and what a claim pays after a deductible, and spot the red flags of a too-good offer and tell a trusted adult."

| Skill | Status | Inner game | Levels | Aligned with |
|---|---|---|---|---|
| `money.save.compound` | **spec**; ages **12–14** (spec 11–14); topic `money.save`; prerequisite `money.save.simple-interest` | Growing Leaves; Ten-Year Plan | 0–11 | NSPFE Saving, gr. 8; enrichment beyond CCSS 7.RP.A.3, which names simple interest only (M18); investor.gov and CFPB examples (M3, M6) |
| `money.credit.borrow` | **spec**; ages **12–14** (spec 11–14); new topic `money.credit`, declared here; prerequisite `money.save.simple-interest` | Pay-Later Bike | 2–11 | NSPFE Managing Credit, gr. 8; CFPB definitions (M7, M8) |
| `money.credit.record` | **new**, declared here: "Credit reports and scores (concept)"; prerequisite `money.credit.borrow` | Pay-Later Bike · record | 5–11 | NSPFE Managing Credit, gr. 8; CFPB (M9) |
| `money.invest.risk-return` | **spec**, 12–14; new topic `money.invest`, declared here; prerequisite `money.save.compound` | Orchard Mix | 6–11 | NSPFE Investing, gr. 8; investor.gov (M4) |
| `money.risk.insurance` | **spec**, 12–14; new topic `money.risk`, declared here; prerequisite `money.budget.plan` | Umbrella Club | 8–11 | NSPFE Managing Risk, gr. 8; NAIC definitions (M20) |
| `money.risk.scams` | **spec**; ages **12–14** (spec 9–13; this world alone teaches it); topic `money.risk`; prerequisite `cyber.scam.clues` (library-cyber, 7–11) | Too-Good Offer | 10–11 | NSPFE Managing Risk, gr. 8; investor.gov red flags (M21); cyber library |

Teen Lab's T5 Interest & Loans Desk (TEEN_TRACK §4.5) later reuses `save.simple-interest`, `save.compound` and `credit.borrow` without redeclaring them, and declares its own `money.credit.compare`.

#### J4.2 Story

| Beat | Line (`oc.story.`) |
|---|---|
| intro1 | "Budge is planning the village orchard for the next ten years." |
| intro2 | "There's a fund to grow, a delivery bike to pay for, and storms to plan for." |
| intro3 | "Rumble knows trees take time. Fenn spots offers that are too good to be true." |
| intro4 | "Let's make a ten-year plan, with the numbers to back it up." |
| between2 | "The first seedlings are in." |
| between4 | "The orchard chart is filling in, season by season." |
| between6 | "One last check before the plan is final." |
| outro1 | "Ten years on, the orchard is full of fruit." |
| outro2 | "You checked the numbers, spread the risk and questioned the offer." |
| outro3 | "Here's your Orchard Planner sticker!" |

#### J4.3 Board and model (every number is exact and solver-checked)
Every model carries the label **"Simplified model. Real accounts, loans, investments and insurance have more terms, fees and rules."** Every rate is a game rate.

**a. Growing Leaves (compound interest).** Annual compounding: Bₙ = Bₙ₋₁ × (100 + r) / 100, with r ∈ {2, 4, 5, 10} %. That is the standard A = P(1 + r)ᵗ with one compounding a year. Investor.gov's calculator offers yearly to daily compounding (M5); this world uses only yearly.
- **Exactness:** in the asked rows, the generator keeps only (P, r, t) where P in cents × (100 + r)ᵗ is divisible by 100ᵗ, so every asked balance is exact to the cent. For example, 5 % for 3 years needs P to be a multiple of $80, and 10 % for 3 years a multiple of $10.
- **Worked check:** $400 at 5 % gives $420.00, $441.00 and $463.05. Simple interest over 3 years gives $460.00, so compounding earns $3.05 more.
- **Golden tests:** investor.gov's "$100 at 5 %: $105, then $110.25" (M3) and the CFPB's "$1,000 at 5 %: $1,050, then $1,102.50" (M6) are unit tests.
- **Long tables** (start early vs late, the finale): balances are rounded half-up to the cent each year, stated on the table, and the solver uses the same rule. The learner only reads and subtracts table values, and margins are ≥ $10, so rounding never decides an answer.
- **Level 0's first step is one year of interest** (P × r), so a learner who reached Orchard without Month Planner's interest level still starts from simple interest.

**b. Pay-Later Bike (borrowing; definitions from the CFPB: interest is "a fee charged by a lender, and paid by a borrower, for the use of money"; APR is "the cost of borrowing money on a yearly basis", M8, M7).**
- **Cost of borrowing:** borrow B, then pay M a month for n months. The cost is n × M − B. B is $100–$600, M is whole dollars and n is 3–12.
- **One month's interest:** balance B, APR a ∈ {12, 18, 24} %, monthly rate a ÷ 12 ∈ {1, 1.5, 2} %. Interest = B × a ÷ 1200. B is chosen so this is exact cents (B even when a = 18).
  - The UI says "Simplified: interest is charged once a month on the month's starting balance. Real cards usually use a daily rate."
  - Example: $200 at 18 % APR gives 1.5 % a month = $3.00. The mistake "18 % of $200 this month" gives $36.00.
- **Payment plans:** each month, interest = round half-up(B × monthly rate), then B = B + interest − payment. The last payment is whatever remains. The solver builds both tables.
  - **Worked check:** $300 at 1.5 % a month, paying $50 a month, takes 7 months: interest $4.50, $3.82, $3.12, $2.42, $1.71, $0.98 and $0.25 = $16.80, so $316.80 is paid in all.
  - The same balance at the plan's small payment takes many more months and more interest. The learner reads the totals from the tables.
  - At L11, one plan's payment is below the first month's interest (for example $5 against $6.00 on $300 at 2 %), so its balance grows.
  - CFPB: paying more each month means less paid over time, and high balances can take years to pay off at the minimum (M8).
- **Credit record (concept):** "A credit score is a prediction of your credit behavior", such as how likely you are to repay a loan on time. It is based on your credit reports, and bill-paying history is one of the factors (M9). Items frame this as "when you're an adult". No real scoring company is named, and no score numbers are shown.

**c. Orchard Mix (risk and return).** Three tree kinds:
- **Steady Pear:** small growth every season, never a drop.
- **Middle Apple:** moderate growth with occasional dips.
- **Bumpy Cherry:** big swings, the highest total in most stories, and losing seasons.

Stories are **pre-written** 10-season tables, authored and reviewed, ≥ 16 of them. In ≥ 4 of them Bumpy Cherry ends *below* Steady Pear, so "the bumpiest wins" is not always true either.
- **Spread** = the best season − the worst season.
- **Example:** Pear +3 every season (total 30, spread 0); Cherry +10, −4, +12, −6, +9, +11, −5, +8, +10, −3 (total 42, spread 18).
- **Frost stories:** one season hits one kind hard. For example, a frost gives Cherry −12, Apple −2 and Pear +3 per plot. Three Cherry plots drop 36; one plot of each drops 11.
- **Taught statements, checked against investor.gov (M4):**
  - "All investments involve taking on risk."
  - Spreading money out ("don't put all your eggs in one basket") lowers the damage from one bad season, but "diversification can't guarantee" against losses.
  - Past seasons don't promise future ones.

**d. Umbrella Club (insurance; NAIC definitions: premium, deductible, claim, M20).**
- **Premium:** the club has n ∈ {10, 20, 25, 40} families. It plans for k broken shelters a year, at a repair cost C, from the club's records (pre-written). The premium is k × C ÷ n, a whole number of dollars.
  - The UI says "Simplified: real premiums also pay for running the insurer."
  - Example: 20 families, 1 shelter a year at $400 → $20 each.
- **Claim:** a repair R with a deductible D. The club pays R − D if R > D, and $0 if R ≤ D (the second case from L11).

**e. Too-Good Offer (scams; Fenn).** Offer cards are short fictional messages. Each is built from phrases.
- **Red-flag phrases** follow investor.gov's list (M21):
  - promises of high returns with little or no risk ("guaranteed to double");
  - pressure to act now ("only today");
  - FOMO ("everyone's joining, don't miss out");
  - a stranger making contact out of nowhere;
  - unusual ways to pay ("pay with a gift card", "send money to a stranger");
  - plus cyber's "keep it secret".
- **Neutral phrases** are plainly ordinary ("Hi Budge", "The orchard club meets on Tuesday", "Here's a picture of our pears").
- **Safety rules (child-safety review):**
  - offers never describe how a scheme works, how to contact anyone, or how to pay;
  - no links, numbers or handles appear;
  - no real payment brand appears, and no cryptocurrency;
  - the learner never types anything;
  - the only actions taught are: don't reply, don't pay, don't share details, and tell a trusted adult (as in cyber's `scam.action`).

**f. Ten-Year Plan (finale).** Budge has a fund F and a ten-year goal G for the orchard. The plan board has one row per job, and each row has exactly one right option, by a stated rule:
- **Savings row:** "Which plan reaches G by year 10?" Start now at r %, start in year 5 at r %, or keep it in a jar at 0 %. Only "start now" reaches G (solver; ≥ $10 margin). For example, $500 at 4 % compounded yearly is $740.12 by year 10, against $608.33 when started in year 5, for a goal of $700.
- **Bike row:** "The bike is needed by month 6. How should Budge pay?" Save first, which reaches the price by month 4 at no interest and so is right when the deadline allows; borrow at the given APR; or "pay later" with a fee. The rule shown is "meet the deadline at the lowest total cost". When saving would miss the deadline, the cheapest borrowing option is right.
- **Mix row:** "Which mix meets the goal in the middle story and never falls below {floor} in any of the three stories shown?" Exactly one mix meets both (solver over the pre-written tables).
- **Storm row:** "Join the Umbrella Club?" The right answer is whichever keeps the plan above the floor in the storm story, with the premium inside the budget; solver.
- **Offer row:** a stranger's "guaranteed 50 % harvest". Don't reply; tell a trusted adult ✓ · reply to ask for proof · try it with a little money.

#### J4.4 Inner games, generator and levels (seeded)

| Game · form | Interaction | Answer | Generator rule |
|---|---|---|---|
| **Growing Leaves · year** | A year table with the next row highlighted; "What is the balance after year {t}?" (t ≤ 3) | `number` (cents; keypad in dollars and cents) | Exactness filter (J4.3a). Diagnosed values: the simple-interest value, last year's interest added again, and the interest alone. All differ from the answer by ≥ 1¢ |
| **Growing Leaves · compare** | Simple and compound tables side by side; "How much more does compound interest earn by year {t}?" | `number` | Difference ≥ $1 |
| **Growing Leaves · early** (L1) | Rumble deposits D in year 0, Bobbo the same D in year 5, at the same rate; a 10-year table; "Who has more at year 10?" Rumble / Bobbo / the same, then "How much more?" | `choice` · `number` | The early saver always has more (the solver checks this); difference ≥ $10 |
| **Pay-Later Bike · cost** (L2) | "Budge borrows {B} and pays {M} a month for {n} months. What does borrowing cost?" | `number` | Diagnosed values: n × M (the total paid), B and M |
| **Pay-Later Bike · month** (L3) | "The balance is {B}. The APR is {a} %. In this model, what is this month's interest?" | `number` | Exact cents; diagnosed B × a ÷ 100 (the APR used monthly) and B + interest |
| **Pay-Later Bike · plans** (L4) | Two payment tables; "Which plan costs less in total?" A / B / the same; then "How much more interest does the slower plan pay?" | `choice` · `number` | The plan with the larger payment always costs less (solver); difference ≥ $5. "The same" is always a wrong option |
| **Pay-Later Bike · grows** (L11) | One plan's payment is below the month's interest; "What happens to this balance?" it grows ✓ · it's paid off slowly · it stays the same | `choice` | Payment < round(B × monthly rate) |
| **Pay-Later Bike · record** (L5) | Concept items from a pool of 10, for example "What does a credit score try to predict?" how likely someone is to repay on time ✓ · how much money they have saved · how many things they bought. Or "Which habit builds a good credit record?" paying bills on time every month ✓ · paying late but paying extra later · using as much credit as possible | `choice` | Every statement checked against the CFPB (M9) and by the financial educator |
| **Orchard Mix · bumpy** (L6) | A 10-season table and chart; "Which tree had the biggest ups and downs?" or "…the highest total in this story?" | `choice` | Unique by the solver (spread, total); no ties |
| **Orchard Mix · future** (L6) | "Cherry grew the most in these 10 seasons. Will it grow the most in the next 10?" not necessarily ✓ · yes, always · no, never | `choice` | Fixed concept item, at most once per round |
| **Orchard Mix · spread** (L7) | A frost story: Rumble's plots all one kind; Budge's a mix; "Whose harvest dropped less in the frost season?" Rumble / Budge / the same | `choice` | The mix always drops less in frost stories (solver), by ≥ 5 baskets |
| **Orchard Mix · why** (L7) | "Why does a mix help?" if one kind has a bad season, the others can still grow ✓ · a mix always grows the most · a mix can never lose | `choice` | Fixed concept item |
| **Umbrella Club · premium** (L8) | The club table; "What does each family pay?" | `number` | k × C ÷ n whole; diagnosed C (paying alone) and C × n |
| **Umbrella Club · wasted** (L8) | "No shelter broke this year. Was the premium wasted?" no: everyone was protected all year ✓ · yes, it bought nothing · yes, only families with damage should pay | `choice` | Fixed concept item |
| **Umbrella Club · claim** (L9) | "Repair {R}, deductible {D}. How much does the club pay?" | `number` | L9: R > D. L11: also R ≤ D (answer $0). Diagnosed R, D and R + D |
| **Too-Good Offer · flags** (L10) | An offer card of 5 phrases; "Tap every red flag." **Check** | `set` | 2–3 red flags and the rest neutral; never 0 or all. A first miss with some right gets a state line |
| **Too-Good Offer · act** (L10) | "What should Budge do?" don't reply or pay; tell a trusted adult ✓ · reply to ask for proof · pay a little to test it | `choice` | Fixed; the options rotate |
| **Ten-Year Plan** (finale) | The plan board and the ten-year chart; one row per job | `choice` per row (3) | L0–1: savings row. L2–5: + bike row. L6–7: + mix row. L8–9: + storm row. L10–11: + offer row. A wrong row shows its own result on the chart (the fund falls short, the bike costs more, the mix dips below the floor, the storm empties the fund, the offer is flagged), and the hint is about that row |

| Lv | New idea (one) | Growing Leaves | Pay-Later Bike | Orchard Mix | Umbrella Club | Too-Good Offer | Ten-Year Plan |
|---|---|---|---|---|---|---|---|
| 0 | tutorial: interest earns interest (year 1, then year 2) | year | — | — | — | — | savings |
| 1 | starting early | year · compare · early | — | — | — | — | savings |
| 2 | borrowing costs money | compare · early | cost | — | — | — | + bike |
| 3 | one month's interest from the APR | early | cost · month | — | — | — | + bike |
| 4 | a small payment takes longer and costs more | year | month · plans | — | — | — | + bike |
| 5 | a credit record | compare | plans · record | — | — | — | + bike |
| 6 | steady vs bumpy; the past is no promise | early | plans | bumpy · future | — | — | + mix |
| 7 | spreading out | year | record | bumpy · spread · why | — | — | + mix |
| 8 | sharing a risk: the premium | compare | plans | spread | premium · wasted | — | + storm |
| 9 | the deductible and the claim | early | month | bumpy | premium · claim | — | + storm |
| 10 | red flags; tell a trusted adult | year | cost | spread | claim | flags · act | + offer |
| 11 | review; every form at its hardest | all | all + grows | all | all + R ≤ D | flags · act | all five rows |

**Constraints** (levels 0–11 × 50 seeds):
- a solver confirms every answer: exact compound rows, the stated rounding for long tables, the payment-table walk, scenario spreads and totals, pool shares, claims, the offer's flag set, and every finale row's rule;
- every `choice` has 3 options and exactly one right answer;
- every `number` answer is a whole number of cents and differs from every diagnosed wrong value;
- no rate set, loan, story, club or offer repeats in a round. Pools: ≥ 40 exact compound triples, ≥ 30 loans, ≥ 16 orchard stories (≥ 6 with frost), ≥ 20 clubs, ≥ 12 offer cards built from ≥ 10 flag and ≥ 10 neutral phrases, 10 record items, and ≥ 20 finale boards;
- level 0 starts with one year's simple interest;
- no product, ticker, fund, company, bank, app, payment brand or cryptocurrency appears in any string (a unit test checks every generated string against a deny-list).

#### J4.5 Misconceptions → first-miss lines (Rumble for growth and orchards, Budge for credit and insurance, Fenn for offers)

| Wrong answer | Misconception | Line |
|---|---|---|
| the simple-interest value | growth is the same every year | `oc.hint.same` "Year 2's interest is paid on year 1's interest too, so it's bigger than year 1's." |
| interest on the starting amount again | — | `oc.hint.base` "Work out this year's interest on last year's balance, not on the starting amount." |
| the interest alone | — | `oc.hint.balance` "That's the interest. Add it to last year's balance." |
| "the same" / Bobbo (early vs late) | starting late doesn't matter | `oc.hint.early` "The early saver's money had five more years to grow, and growth builds on growth." |
| cost = n × M | — | `oc.hint.paid` "That's everything paid back. The cost of borrowing is the extra above what was borrowed." |
| cost = B or M | borrowing is free money | `oc.hint.free` "Borrowing costs money: add up every payment, then take away what was borrowed." |
| the APR used for one month | — | `oc.hint.apr` "The APR is a yearly rate. In this model, one month's rate is the APR divided by 12." |
| the small-payment plan as cheaper | the minimum pays it off fast, or a lower payment is cheaper | `oc.hint.minimum` "The smaller payment takes more months, and interest is added every month. Compare the totals." |
| "paid off slowly" / "stays the same" (grows) | — | `oc.hint.grow` "This payment is smaller than the month's interest, so the balance gets bigger." |
| a credit score as savings or spending | — | `oc.hint.score` "A credit score predicts how likely someone is to pay back on time. It isn't about how much money they have." |
| a wrong credit habit | — | `oc.hint.habit` "Paying on time, every time, builds a good record. Late payments count against it." |
| the wrong tree for "ups and downs" | — | `oc.hint.spread` "Look at the gap between the best and worst seasons. A bigger gap means bigger ups and downs." |
| "yes, always" | past results guarantee future ones | `oc.hint.past` "Past seasons don't promise future ones. That's true for real investments too." |
| the one-kind plot for "dropped less" | putting everything in one kind | `oc.hint.basket` "When one kind of tree has a bad season, a mix still has the others." |
| "a mix always grows most" / "can never lose" | spreading out removes risk | `oc.hint.mix` "A mix lowers the damage from one bad season, but it can still lose, and it doesn't always grow the most." |
| premium = C | paying alone | `oc.hint.share` "That's the cost for one family alone. The club shares it among all the families." |
| premium = C × n | — | `oc.hint.divide` "Share the club's yearly cost among the families: divide." |
| "wasted" / "only damaged pay" | insurance is wasted if nothing happens | `oc.hint.wasted` "The premium bought protection all year. Insurance works because everyone pays a little, so no one pays a big cost alone." |
| claim = R | forgot the deductible | `oc.hint.deductible` "Budge pays the deductible first. The club pays the rest." |
| claim = D or R + D | — | `oc.hint.claim` "The club pays the repair cost minus the deductible." |
| claim > 0 when R ≤ D | — | `oc.hint.under` "The repair costs less than the deductible, so Budge pays it all and the club pays nothing." |
| missed flags (some right) | "guaranteed big returns exist" | `oc.hint.flags` (Fenn) "There are more red flags. Look for big promises, a rush, a secret or a strange way to pay." |
| a neutral phrase tapped | — | `oc.hint.neutral` (Fenn) "That part is ordinary. A red flag is a promise, a rush, a secret or a strange way to pay." |
| "ask for proof" / "pay a little" | "a small test is safe" | `oc.hint.reply` (Fenn) "Don't reply and don't pay, not even a little. Show a trusted adult." |
| finale rows | checked one rule only | `oc.hint.goal` "This plan doesn't reach the goal by year 10. Check the chart." · `oc.hint.deadline` · `oc.hint.cost` · `oc.hint.floor` "In the frost story this mix drops below the floor." · `oc.hint.storm` |

#### J4.6 Hint ladder
- **First miss:** the diagnosed line plays and the board shows the check:
  - the table row in question highlights;
  - for compound items, the interest cell splits into "interest on the start + interest on last year's interest";
  - the payment table's interest column sums up;
  - the orchard chart marks the best and worst seasons;
  - the pool splits into family shares;
  - in an offer, the missed flags' phrases get a dotted underline (not colour alone).

  The wrong choice greys out with a ✗.
- **Second miss (modelled answer):** the worked solution appears one step at a time, for example "$441.00 × 5 ÷ 100 = $22.05 → $441.00 + $22.05 = ?" or "12 × $35 = $420 → $420 − $400 = ?". The learner completes the final step: they type the number the working ends on, or tap the glowing choice. For *flags*, each flag is underlined in turn and the learner taps it.

#### J4.7 Helper explanations (Rumble, Budge and Fenn)
- `oc.help.compound` (Rumble) "Compound growth: each year's interest is added on, then it earns interest too. Time does a lot of the work."
- `oc.help.borrow` (Budge) "Borrowing means paying back more than you borrowed. The interest is the price of borrowing."
- `oc.help.minimum` (Budge) "Paying more each month means fewer months and less interest in total."
- `oc.help.record` (Budge) "When you're an adult, a credit record shows how you've paid back what you borrowed. Paying on time, every time, matters."
- `oc.help.risk` (Rumble) "Trees that can grow more also have worse seasons. No tree is a sure thing."
- `oc.help.mix` (Rumble) "Don't plant just one kind. A mix lowers the damage from one bad season, but it can't promise there won't be losses."
- `oc.help.insure` (Budge) "Insurance: many people pay a little, so no one has to pay a big, rare cost alone."
- `oc.help.scam` (Fenn) "Big money with no risk, a rush, a secret, or a strange way to pay: stop, don't reply, and show a trusted adult."

#### J4.8 Voice lines (prefix `oc.`; ≈ 85 ids)
- **Prompts** (generic and voiced; numbers are on screen and in captions, so there are no per-number clips): `oc.prompt.year`, `.compare`, `.early`, `.howmuch`, `.cost`, `.month`, `.plans`, `.grows`, `.record.{item}` (10), `.bumpy`, `.total`, `.future`, `.spread`, `.why`, `.premium`, `.wasted`, `.claim`, `.flags`, `.act`, `.plan.{row}` (5).
- **Praise:**
  - `oc.praise.compound` "You used last year's balance. That's compounding!"
  - `oc.praise.early` "You saw how starting early adds up."
  - `oc.praise.cost` "You found the true cost of borrowing."
  - `oc.praise.minimum` "You compared the totals, not just the payments."
  - `oc.praise.spread` "You compared the ups and downs, not just the total."
  - `oc.praise.mix` "You spread the risk."
  - `oc.praise.claim` "Deductible first, then the club pays the rest."
  - `oc.praise.flags` "You spotted every red flag and chose to tell a trusted adult."
  - `oc.praise.plan` "Every row of the plan checks out."
- **Other:** retry `oc.retry` "Let's check the numbers together." · idle `oc.idle` "Choose a card, or use the keypad."
- **Counts:** story 10 · helper 8 · prompts ≈ 33 · hints ≈ 27 · praise 9 · other 2.
- **Estimate: ≈ 85 ids, ≈ 90 clips.**

#### J4.9 Reward
Sticker **"Orchard Planner"**: a young tree growing out of the top bar of a small bar chart, with a leaf-shaped coin at its foot (no currency symbol).

#### J4.10 Accessibility
- Targets are ≥ 44 px, and diagram labels are ≥ 12 px.
- Every table (year, payment, season and club tables) is a real HTML table with headers. Every chart has a data-table alternative and an `sr-only` summary ("Cherry: best season +12, worst −6, total 42").
- Offer cards are text; each phrase is a toggle `<button>` with `aria-pressed` ("Phrase 3: 'only today'. Mark as a red flag").
- Number answers use an on-screen keypad (dollars and cents) as well as the keyboard.
- Results show ✓/✗ and words; underlines are dotted, so they are not colour alone.
- Reduced motion: trees don't grow or sway, the chart draws at once, and balances jump to their values.
- Nothing is timed.

### J5. Registry plan (main agent; shared files)

**Library.** In `packs/library-money`, set the library `money` to `ages: [7, 14]` → **`[3, 14]`**. Until then `checkRegistry()` rejects Pretend Shop and Three Jars.
- The path stays `live: false, soon: true` until all four worlds are built and reviewed. Then it goes live, as in D-055 to D-057.
- Suggested `pitch` / `description` once live: "Coins, saving, budgets and smart choices with Budge, for ages 3–14", keeping "No real money, purchases or product recommendations".

**Topics** (each declared once, in the lowest-age pack that uses it):

| Topic | Title | Ages after the plan | Declared in |
|---|---|---|---|
| `money.coins` | Coins, paying and change | 3–9 | `packs/library-money` (unchanged) |
| `money.biz` | Running a small business | 8–13 | `packs/library-money` (unchanged) |
| `money.spend` | Spending choices | 3–12 | `packs/pretend-shop` (new) |
| `money.save` | Saving and interest | 3–14 | `packs/pretend-shop` (new) |
| `money.earn` | Earning income | 9–12 | `packs/month-planner` (new) |
| `money.budget` | Budgeting | 9–12 | `packs/month-planner` (new) |
| `money.credit` | Borrowing and credit | 12–14 | `packs/orchard-of-choices` (new) |
| `money.invest` | Risk and return | 12–14 | `packs/orchard-of-choices` (new) |
| `money.risk` | Insurance and scams | 12–14 | `packs/orchard-of-choices` (new) |

**Skills.** "Declared in" is the only pack that declares the id. Other worlds list the id in `skills` without redeclaring it.

| skill_id | Title | Ages | Prerequisites | Declared in | Taught by | Status |
|---|---|---|---|---|---|---|
| `money.coins.identify` | Telling coins apart | 3–6 | — | pretend-shop | Pretend Shop | new |
| `money.coins.exchange` | Paying for things | 3–6 | — | pretend-shop | Pretend Shop | new (topic `money.spend`) |
| `money.save.wait` | Saving a little at a time | 3–6 | — | pretend-shop | Pretend Shop | new |
| `money.spend.needs-wants` | Needs and fun extras | **4–9** (spec 7–9) | — | pretend-shop | Pretend Shop, Three Jars | spec, shared |
| `money.coins.value` | Coin values | 5–8 | `coins.identify` | three-jars | Three Jars | new |
| `money.coins.count` | Counting coins | 5–8 | `coins.value` | three-jars | Three Jars | new |
| `money.spend.afford` | Is there enough? | 5–8 | `coins.exchange` | three-jars | Three Jars | new |
| `money.save.jars` | Save, spend, share | **5–8** (spec 7–9) | `coins.value` (spec: `coins.pay`) | three-jars | Three Jars | spec, changed |
| `money.save.goal` | Saving for a goal | **5–8** (spec 7–10) | `save.wait` (spec: `math.mult.arrays`, soft) | three-jars | Three Jars | spec, changed |
| `money.coins.pay` | Paying with coins | 7–8 | `math.add.within-20` | library-money | Lemonade Stand | existing, **unchanged** |
| `money.coins.change` | Making change | 7–9 | `coins.pay` | library-money | Lemonade Stand | existing, unchanged |
| `money.biz.profit` | Cost, revenue and profit | 8–11 | `coins.pay` | library-money | Lemonade Stand | existing, unchanged |
| `money.biz.pricing` | Choosing a price | 10–13 | `biz.profit` | library-money | Lemonade Stand | existing, unchanged |
| `money.earn.wages` | Earning pay | 9–12 | — (spec: `math.mult.arrays`) | month-planner | Month Planner | spec, changed |
| `money.budget.plan` | Making a budget | 9–12 | `earn.wages`, `spend.needs-wants` | month-planner | Month Planner | spec |
| `money.spend.compare` | Comparing prices | **9–12** (spec 9–11) | — (spec: `math.mult.arrays`) | month-planner | Month Planner | spec, changed |
| `money.save.simple-interest` | Simple interest | 10–12 | — (spec: `math.solve.bar-model`, soft) | month-planner | Month Planner (Teen Lab T5 later) | spec |
| `money.save.banks` | Banks and deposit insurance | **10–12** (spec 10–13) | `save.goal` | month-planner | Month Planner | spec, changed |
| `money.save.compound` | Compound growth | **12–14** (spec 11–14) | `save.simple-interest` | orchard-of-choices | Orchard (Teen Lab T5 later) | spec, changed |
| `money.credit.borrow` | The cost of borrowing | **12–14** (spec 11–14) | `save.simple-interest` | orchard-of-choices | Orchard (Teen Lab T5 later) | spec, changed |
| `money.credit.record` | Credit reports and scores (concept) | 12–14 | `credit.borrow` | orchard-of-choices | Orchard | new |
| `money.invest.risk-return` | Risk, return and spreading out | 12–14 | `save.compound` | orchard-of-choices | Orchard | spec |
| `money.risk.insurance` | Insurance as shared risk | 12–14 | `budget.plan` | orchard-of-choices | Orchard | spec |
| `money.risk.scams` | Too-good offers | **12–14** (spec 9–13) | `cyber.scam.clues` (library-cyber, 7–11) | orchard-of-choices | Orchard | spec, changed |

**Lemonade Stand already declares** (in library-money) `money.coins.pay`, `money.coins.change`, `money.biz.profit` and `money.biz.pricing`, and the topics `money.coins` and `money.biz`. No new pack may redeclare them. Its pack entry, ages and prerequisites stay as they are.

**Deliberately not linked:**
- `money.coins.value` → `money.coins.pay`, suggested in JOURNEYS_PLAN M2. Every 6–8 child who plays Lemonade Stand today would be locked out of it in the daily planner until Three Jars reached its mastery level (value ends at 8 > 6), and today's gate (`math.add.within-20`) already sequences paying after adding. New 6–8 children are placed at Three Jars anyway (D-047), and the trail puts it first.
- `money.biz.profit` → `money.budget.plan`, suggested in JOURNEYS_PLAN M3. Profit (8–11) ends after the 9–11 band starts, so a new 10-year-old placed at Month Planner would find it locked: the D-046 failure.
- `math.mult.arrays` (7–10) → `earn.wages` and `spend.compare`: the same reason for the 9–11 band.
- `money.save.goal` → `money.save.compound`, and any Lemonade Stand skill → an Orchard skill: not needed, and they would lengthen chains for no benefit.

**Cross-world prerequisites (D-046 rule: link one only if it can never gate a child who starts the path at that world's ages).** The daily planner assumes a skill by age when its range ends at or before the band's start (DAILY_LEARNING P2).

| World | Outside prerequisites | Check |
|---|---|---|
| Pretend Shop (3–5) | none | — |
| Three Jars (5–8) | `coins.identify`, `coins.exchange`, `save.wait` (all 3–6) | All end at 6, so the 6–8 band assumes them. A 5-year-old (3–5 band) reaches Three Jars after Pretend Shop on the trail, and placement puts every 3–5 child at Pretend Shop. Unit tests: day one for bands 3–5 (after Pretend Shop) and 6–8 |
| Lemonade Stand (7–10) | `math.add.within-20` (6–8), unchanged | Unchanged for children who already play it |
| Month Planner (9–12) | `spend.needs-wants` (4–9), `save.goal` (5–8) | Both end at ≤ 9, so the 9–11 band assumes them. Unit test: a new 9-, 10- or 11-year-old can play Month Planner on day one |
| Orchard of Choices (12–14) | `save.simple-interest` (10–12), `budget.plan` (9–12), `cyber.scam.clues` (7–11) | All end at ≤ 12, so the 12–14 band assumes them. Unit test (as for Gear Garage): every outside prerequisite of Orchard ends at age 12 or below, and a new 12-, 13- or 14-year-old can play on day one |

**Placement test:** the registry test from D-047 places bands 3–5 · 6–8 · 9–11 · 12–14 at Pretend Shop, Three Jars, Month Planner and Orchard of Choices.

**Other shared edits:**
- one analytics prefix per world in `src/analytics/schema.ts`: `"pretend-shop": "ps"`, `"three-jars": "tj"`, `"month-planner": "bu"`, `"orchard-of-choices": "oc"`;
- the pack registry index;
- the e2e LIVE/FOG lists;
- the Market Square island art (four more trail stops);
- the JOURNEYS_PLAN §6 ids (`budget-island` → `month-planner`) and ages (M2 5–8, M3 9–12);
- a `DECISIONS.md` entry, like D-055 to D-057, when the journey goes live.

### J6. Accuracy notes for the journey (and review flags)
1. **True and taught (sourced):**
   - **Coins:** sizes, colours and edges come from the US Mint specifications (M12). The penny is still legal tender after circulating production ended on 2025-11-12, and prices can still be in cents (M13).
   - **Kindergarten and grade 1:** coin names (TEKS K.4) and needs vs wants (TEKS K.9(D)); coin values and counting collections (TEKS 1.4(A), (C)); spending vs saving (TEKS 1.9(C)) (M17).
   - **Deposit insurance:** FDIC coverage is "at least $250,000 per depositor, per ownership category" at each insured bank, and it protects insured deposits if the bank closes. Stocks, bonds, mutual funds and crypto assets are not covered (M1). NCUA coverage at credit unions is $250,000 (M2).
   - **Interest and credit:** compound interest is interest earned on interest (M3, M4, M6). APR is the yearly cost of borrowing (M7, M8). Paying more each month means less paid over time (M8). A credit score predicts credit behavior, and bill-paying history is one of its factors (M9).
   - **Investing and fraud:** all investments involve risk, and diversification can't guarantee against losses (M4). The scam red flags follow investor.gov's list (M21).
   - **Insurance:** the definitions of premium, deductible and claim are the NAIC's (M20).
2. **Formulas (standard; unit-tested):**
   - simple interest I = P·r·t;
   - yearly compound B = P(1 + r)ᵗ, the n = 1 case of A = P(1 + r/n)ⁿᵗ;
   - monthly rate = APR ÷ 12 (the simplified model);
   - pool premium = k·C ÷ n;
   - claim = max(0, R − D).

   Investor.gov's calculator page lists the compounding choices (yearly to daily), but its formula text did not load in this session (M5). The goldens are therefore the investor.gov and CFPB worked examples (M3, M6) plus hand-worked rows in J4.3. A financial educator confirms them.
3. **Simplified models (labelled on screen and in parent cards):**
   - "deductions" stand in for taxes;
   - simple interest is paid once a year, and compound interest compounds yearly only;
   - card interest is charged monthly on the starting balance (real cards usually use a daily periodic rate);
   - premiums leave out the insurer's costs;
   - trees are a metaphor with pre-written seasons;
   - prices, wages, rates, harvests and club numbers are game numbers.
4. **Coin and note art (counsel):**
   - 18 U.S.C. § 504 governs illustrations of US *obligations and securities*, which includes paper money. It requires black and white (with Treasury exceptions for colour currency illustrations) and a size under three-fourths or over one and a half times the original, and it permits no electronic reproduction without Treasury authorization. It does not mention coins (M14). So the house rule's "§ 504" applies to the **toy notes**, which must not resemble any US note at all.
   - Coin likenesses fall under 18 U.S.C. § 489, which covers making tokens, disks or devices that resemble US coins (M15), and under the Hobby Protection Act, whose imitation numismatic items must be marked "copy" (M16). Both read as rules for **physical** items, but the source pages don't settle that question.
   - Our on-screen house coins copy only physical properties (relative size, colour family, edge) and use original emblems, with no numeral on the emblem face. Counsel confirms that this is acceptable, and that any **physical** merchandise (stickers or toys showing coins) is reviewed separately.
   - The JOURNEYS_PLAN line "18 U.S.C. § 504 counsel check" should read "18 U.S.C. §§ 489 and 504 and the Hobby Protection Act".
5. **Not claimed:**
   - no efficacy claims;
   - no real interest rates, inflation or market returns (investor.gov's historical-return figures are deliberately not used);
   - no claim that a long time horizon guarantees growth;
   - no tax rules;
   - no named institutions except the government insurers FDIC and NCUA, which appear only in a helper line and parent cards.
6. **Re-check yearly:** the FDIC and NCUA limits; the penny's status and any rounding rules for cash; the CFPB and investor.gov wording.

**Review flags (publication waits for these; building can proceed):**
- **A qualified financial educator, for every 10–14 concept**:
  - all of Month Planner: wages and the "deductions" wording, budget rules, savings first, unit price and the sale, the emergency fund, opportunity cost, simple interest, and the bank and deposit-insurance wording;
  - all of Orchard of Choices: compound tables and rounding, start early vs late, cost of borrowing, the monthly-rate simplification, minimum-payment tables, the credit-record items, the steady and bumpy stories and their "no guarantee" wording, diversification, the premium model, deductibles, and every scam phrase;
  - Lemonade Stand's `biz.pricing` (10–13);
  - also: NSPFE benchmark numbers for every row (the 2021 PDF couldn't be fetched this session, M11), and the finale rules ("meet the deadline at the lowest total cost", the floor rule).
- **Legal counsel:**
  - how closely the house coins may resemble US coins (true relative sizes, colours and edges), the toy notes under § 504, and any physical merchandise (§ 489, Hobby Protection Act);
  - naming FDIC and NCUA in child-facing helper lines;
  - the "pay later" and "Sale!" wording.
- **An early-years reviewer, for all of Pretend Shop:**
  - coin identification at 3–4, given that coins may not transfer from the emblem art to real coins;
  - the 12 situation cards and fun extras (no shaming, nothing that reads as a need);
  - the saving-jar counting;
  - the choking-hazard parent card's wording;
  - whether to keep the penny given the end of production (recommendation: keep it as the 1¢ counting unit and re-check yearly).
- **K–2 teachers:** Three Jars' coin counting and the needs / fun-extras trip table.
- **A child-safety specialist** (as for the cyber worlds): Orchard's offer cards and the "tell a trusted adult" action, checking that no phrase works as instructions that could be misused.
- **A family-sensitivity check:**
  - no scene shows going without, debt stress, or money as a measure of a person;
  - earning (Three Jars) and work (Month Planner) are shown as ordinary and positive;
  - fun extras are never "bad".

**Sources** (all accessed 2026-12-25):
- M1 FDIC, "Understanding Deposit Insurance" (last updated 2024-04-01), https://www.fdic.gov/resources/deposit-insurance/understanding-deposit-insurance
- M2 NCUA, "Share Insurance Coverage" (modified 2026-11-25), https://ncua.gov/consumers/share-insurance-coverage
- M3 Investor.gov, "What is compound interest?" (teachers' resources; $100 at 5 %), https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest
- M4 Investor.gov / SEC, *Saving and Investing: A Roadmap to Your Financial Security* (compound interest, risk, diversification, FDIC/NCUA vs securities, warning signs), https://www.investor.gov/sites/investorgov/files/2019-02/Saving-and-Investing.pdf
- M5 Investor.gov, Compound Interest Calculator (compounding frequency options; no formula text loaded), https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator
- M6 CFPB, "What is interest?" (compound interest, $1,000 at 5 %; last reviewed 2026-11-20), https://www.consumerfinance.gov/ask-cfpb/what-is-interest-en-1683/
- M7 CFPB, "What is a credit card interest rate? What does APR mean?" (last reviewed 2026-11-20), https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-card-interest-rate-what-does-apr-mean-en-44/
- M8 CFPB building block activity, "Understanding minimum payments" (grades 6–8, ages 11–14; definitions of minimum payment, APR and interest), https://files.consumerfinance.gov/f/documents/cfpb_building_block_activities_understanding-minimum-payments_guide.pdf
- M9 CFPB, "What is a credit score?" (last reviewed 2026-09-02), https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-score-en-315/
- M10 CFPB, youth financial education, "Learn" (building blocks; ages 3–5, 6–12 and 13–21; modified 2024-12-12), https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/learn/
- M11 Jump$tart Coalition, "Presentation on New Standards 2021" (six standards; benchmarks at grades 4, 8 and 12; numbering such as Spending 4-1a), https://www.jumpstart.org/wp-content/uploads/2023/04/Presentation-on-New-Standards-2021.pdf ; Council for Economic Education, "6 core areas of personal finance", https://www.councilforeconed.org/6-core-areas-of-personal-finance/ . The full KSDE PDF (§ top of this doc) returned an error in this session.
- M12 US Mint, "Coin Specifications" (diameters, edges), https://usmint.gov/learn/coin-specifications
- M13 US Mint press release, 2025-11-12, final production of the circulating one-cent coin ("the penny remains legal tender"), https://www.usmint.gov/news/press-releases/united-states-mint-hosts-historic-ceremonial-strike-for-final-production-of-the-circulating-one-cent-coin
- M14 18 U.S.C. § 504 (Cornell LII), https://www.law.cornell.edu/uscode/text/18/504
- M15 18 U.S.C. § 489 (Cornell LII), https://www.law.cornell.edu/uscode/text/18/489
- M16 15 U.S.C. § 2101, Hobby Protection Act (Cornell LII), https://www.law.cornell.edu/uscode/text/15/2101 . The definition of an "imitation numismatic item" is in § 2106, which wasn't read.
- M17 Texas TEKS mathematics: kindergarten, 19 TAC § 111.2(b)(4), (b)(9) and grade 1, § 111.3(b)(4), (b)(9) (Cornell LII), https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-2 and https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-3 . TEKS is one state's standards, used here because CCSS has no money standard before grade 2.
- M18 CCSS 2.MD.8 (California Department of Education), https://www2.cde.ca.gov/cacs/id/web/325 ; 7.RP.3, https://www2.cde.ca.gov/cacs/id/web/481 ; 6.RP.A.3c (Smithsonian Learning Lab), https://learninglab.si.edu/standards/CCSS.Math.Content.6.RP.A.3c/308
- M19 American Academy of Pediatrics, HealthyChildren.org, "Choking Prevention" (coins listed among household choking hazards; updated 2026-02-27), https://healthychildren.org/English/health-issues/injuries-emergencies/Pages/Choking-Prevention.aspx
- M20 NAIC, "How Does Insurance Work?" (premium, deductible, claim), https://content.naic.org/consumer/how-does-insurance-work
- M21 Investor.gov, "Protect Your Money: How to Avoid Investment Scams" (red flags), https://www.investor.gov/protect-your-investments/fraud/protect-your-money

## 5. Accuracy notes (expert review required for credit, investing, insurance, taxes)
- Primary sources: CFPB youth financial education (building blocks), FDIC (deposit insurance: standard coverage is $250,000 per depositor, per insured bank, per ownership category; https://www.fdic.gov/resources/deposit-insurance), SEC Office of Investor Education (https://www.investor.gov, compound interest calculator: https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator), FTC (scams). Re-check figures yearly.
- A qualified financial educator reviews every item in credit, investing, insurance and tax topics before release; interest maths is unit-tested against the standard formulas.
- Money art: stylised coins and toy notes only. US rules restrict reproducing currency (e.g. 18 U.S.C. § 504 on illustrations of currency); our art is clearly not real currency. Legal counsel confirms before launch.
- Lemonade-stand realism note for grown-ups: real stands may need local permission; the game is a model.
- "Simplified" label on any model that omits fees, taxes or compounding frequency.

## 6. Age-appropriateness and safety
- No real money, purchases or upsells in child areas (PHASE1_BRIEF); game coins are learning objects only and can't be spent on rewards.
- No shaming of wants or of families' money situations; scenarios use small, everyday amounts and never depict poverty as a failure.
- No loot boxes, spins or random prizes; outcomes in simulations are pre-written and explained.
- Investing worlds never name real companies, funds, apps or cryptocurrencies and never imply guaranteed returns.
