# Budge's Orchard of Choices (`orchard-of-choices`)

Ages 12–14 · Money library (`money`, island Market Square, journey host **Budge**), the oldest stop of the Money journey (pretend-shop → three-jars → lemonade-stand → month-planner → orchard-of-choices) · world host **Budge** (on screen as the mascot) · helpers **Rumble** (growth, borrowing, the orchard and the club) and **Fenn** (offers only) · music `market-square` (the journey theme) · analytics prefix `oc`.
Code: `src/games/orchard-of-choices/`. Registry: `src/content/packs/orchard-of-choices/`. Spec: `docs/curriculum/money.md` §J0, §J4, §J5, §J6. Built 2026-12-25.

## Story
Budge is planning the village orchard for the next ten years, and the learner is her planning partner. Four jobs fill one ten-year chart: grow the orchard fund (compound interest), pay for a delivery bike (borrowing and its cost), choose a tree mix (risk, return and spreading out) and join a storm club (insurance), and turn down a stranger's "guaranteed" offer (tell a trusted adult). Intro (4 beats, the spec's lines): the orchard (narrator) · Budge: "a fund to grow, a delivery bike to pay for, and storms to plan for" · Rumble and Fenn (narrator) · Budge: "Let's make a ten-year plan, with the numbers to back it up." Between lines at 2, 4 and 6 claim no one-off event. Every round ends on the **Ten-Year Plan**. Outro (3 beats): the orchard full of fruit · Budge names what the learner did · the **Orchard Planner** sticker (a young tree growing out of the top bar of a small bar chart, a leaf-shaped coin at its foot, no currency symbol). Calm mascot states only (celebrating → encouraging), no confetti.

Trees are a **metaphor** for kinds of saving and investing. No real product, ticker, fund, company, bank, app, payment brand or cryptocurrency appears in any string or picture (a unit test checks every generated string, option, model step, voice line and data phrase against a deny-list). Every season is **pre-written** (18 authored stories in `data.ts`); nothing is random at play time, and every outcome is explained.

**The plan's checks fill across the round.** The status chip counts the Ten-Year Plan's checks, one ✓ per solved item ("3/8 checks"; `data-stage` rises 0 → 7, e2e).

**"Simplified model" on every board.** The tab row carries a "Simplified model" chip on every viewport (screen readers hear the spec's full sentence: "Simplified model. Real accounts, loans, investments and insurance have more terms, fees and rules."). Each game adds its own simplification: loans ("Simplified: interest is charged once a month on the month's starting balance. Real cards usually use a daily rate."), the club ("Simplified: real premiums also pay for running the insurer."), and the orchard ("Trees stand for kinds of saving and investing. Every season is pre-written: a story, not a forecast."). Every rate, price, premium and harvest is a game number ("Game numbers." in every money item's text alternative).

## Objective and skills
"Learner can compute compound growth year by year and compare it with simple interest, explain why starting early matters, work out the total cost of borrowing and one month's interest on a balance (simplified), show from a table that paying only a small amount takes longer and costs more, say what a credit score predicts, compare steady and bumpy growth and explain why a mix lowers the risk (with no promise against losses), work out an insurance pool's premium and what a claim pays after a deductible, and spot the red flags of a too-good offer and tell a trusted adult."

| Skill (id) | Status | Topic | Ages | Inner game | Prerequisites | Aligned with |
|---|---|---|---|---|---|---|
| `money.save.compound` | spec, declared here | `money.save` (pretend-shop; stub here, see Integration) | 12–14 | Growing Leaves; Ten-Year Plan | `money.save.simple-interest` (Month Planner, 10–12) | NSPFE Saving, gr. 8; enrichment beyond CCSS 7.RP.A.3 (simple interest only); investor.gov and CFPB examples (M3, M6) |
| `money.credit.borrow` | spec, declared here | `money.credit` (new, declared here) | 12–14 | Pay-Later Bike | `money.save.simple-interest` | NSPFE Managing Credit, gr. 8; CFPB definitions (M7, M8) |
| `money.credit.record` | new, declared here | `money.credit` | 12–14 | Pay-Later Bike · record | `money.credit.borrow` | NSPFE Managing Credit, gr. 8; CFPB (M9) |
| `money.invest.risk-return` | spec, declared here | `money.invest` (new, declared here) | 12–14 | Orchard Mix | `money.save.compound` | NSPFE Investing, gr. 8; investor.gov (M4) |
| `money.risk.insurance` | spec, declared here | `money.risk` (new, declared here) | 12–14 | Umbrella Club | `money.budget.plan` (Month Planner, 9–12) | NSPFE Managing Risk, gr. 8; NAIC definitions (M20) |
| `money.risk.scams` | spec, declared here | `money.risk` | 12–14 | Too-Good Offer | `cyber.scam.clues` (library-cyber, 7–11) | NSPFE Managing Risk, gr. 8; investor.gov red flags (M21); cyber library |

Every outside prerequisite ends at age 12 or below, so the daily planner assumes it for a 12–14 child: a new 12-, 13- or 14-year-old can open this world on day one (unit-tested with `dayWorlds`). Every skill has items at or above the world's mastery level (Lm = 5).

## The round: one planning session
Eight items: seven from the inner games unlocked so far (each item's `variety` is its inner game), then the **Ten-Year Plan**, an engine `closer` (R5a) that always ends the round (unit-tested over 8 seeds × 12 levels × 3 paces). At most 4 items of one mode per round; `stepUpAfter` is 3, so an all-first-try round reaches level + 3. The helper explains each inner game the first time it appears in a round **and** each idea new at the item's level (`helper.explainKey`, D-044; unit-tested by simulating rounds). Items 0–6 rotate through the level's forms, newest first. Nothing is timed; speed is never used as evidence.

**No repeats.** Every slot draws from a fixed pool (exact funds, compare items, early/late pairs, loans, month statements, payment-plan pairs, growing balances, record items, stories, frost stories, clubs, claims, offer cards, finale rows). A round deals one shuffle of each pool (`band.round`, the same in every band), and each slot's ordinal in the level table picks from it; every pool is at least as large as the slots that draw from it (unit-tested).

## Levels (0-based; the screen shows level + 1)
One new idea per level (unit-tested against `IDEAS`); slots only practise ideas already introduced.

| Lv | Label (generator.ts) | New idea | Slots (7) | Ten-Year Plan |
|---|---|---|---|---|
| 0 | Growing Leaves: one year's interest, then interest earns interest in year 2 | compound (tutorial: one year's interest on $100 at 10%) | interest (y1, y2 ×2), year (y1, y2 ×3) | savings |
| 1 | Starting early: the same deposit five years sooner ends with more | early | early ×2, earlyMore ×2, compare ×2, year (y3) | savings |
| 2 | Pay-Later Bike opens: borrowing costs money | borrow | cost ×3, compare, early, earlyMore, year | + bike |
| 3 | One month's interest from the APR (the APR divided by 12) | apr | month ×3, cost ×2, earlyMore, early | + bike |
| 4 | A small payment takes longer and costs more | minimum | plans ×2, plansMore, month ×2, year ×2 | + bike |
| 5 | A credit record: paying back on time | record | record ×3, plans, plansMore, compare ×2 | + bike |
| 6 | Orchard Mix opens: steady and bumpy trees, and the past is no promise | risk | bumpy (ups and downs, total, gap), future, plans, early, earlyMore | + mix |
| 7 | Spreading out: a mix drops less when one kind has a frost | spread | frost ×3, why, bumpy (gap), record, year | + mix |
| 8 | Umbrella Club opens: sharing a risk, the premium | premium | premium ×3, wasted, frost, plans, compare | + storm |
| 9 | The deductible and the claim | claim | claim ×3, premium, bumpy (total), month, earlyMore | + storm |
| 10 | Too-Good Offer opens: red flags, and tell a trusted adult | flags | flags ×2, act, claim, frost, cost, year | + offer |
| 11 | Review: every form at its hardest, with all five rows of the plan | hardest | grows ×2, claim (repair ≤ deductible), flags, plansMore, frost, compare | all five rows |

## Inner games
**Growing Leaves** (`money.save.compound`). Yearly compounding only: Bₙ = Bₙ₋₁ × (100 + r) / 100, r ∈ {2, 4, 5, 10} % (game rates). *interest* (one year's interest on the year's starting balance), *year* (the balance after year t ≤ 3), *compare* (simple and compound side by side: how much more by year t; difference ≥ $1), *early* (Rumble deposits D at year 0, Bobbo the same D at year 5; the table is shown to year 5: who will have more at year 10?), *earlyMore* (the full ten-year table: how much more?; difference ≥ $10). **Exactness filter:** a fund is used only if every yearly balance to year 3 is exact to the cent (5 % needs a multiple of $80, 10 % a multiple of $10; unit-tested). Long tables (early/late, the finale) round half up to the cent each year, stated on the table. First miss: the asked row highlights; from year 2 the interest splits into "on the start + on interest earned so far".

**Pay-Later Bike** (`money.credit.borrow`, `money.credit.record`). *cost* (borrow B, pay M a month for n months: n·M − B; B $100–$600, n 3–12), *month* (B × APR ÷ 1200, exact cents), *plans* / *plansMore* (two payment plans for one balance, walked month by month: interest = round half up(B × APR ÷ 12), then B = B + interest − payment, the last payment whatever remains; the bigger payment always costs less, by ≥ $5 of interest), *grows* (L11: a payment below the month's interest; the balance grows), *record* (10 concept items, "when you're an adult"). The definitions follow the CFPB (interest, APR, minimum payments, credit score).

**Orchard Mix** (`money.invest.risk-return`). Three kinds, told apart by shape and fruit, never colour alone: **Steady Pear** (small growth every season, never a drop), **Middle Apple** (moderate growth, 1–3 dips), **Bumpy Cherry** (big swings, 2–4 losing seasons). 18 pre-written 10-season stories, 8 with a frost: Bumpy Cherry has the highest total in 11 and ends **below** Steady Pear in 5 (stories 8, 10, 14, 16, 18). *bumpy* v0 which tree had the biggest ups and downs, v1 which had the highest total (totals hidden until solved), v2 one tree's gap (best − worst, typed in baskets: a loss subtracted adds); *future* (the past is no promise); *frost* (Rumble's three plots are all the kind the frost hits; Budge has one of each; the mix drops less, by ≥ 5 baskets); *why* (a mix lowers the damage but can still lose). The season chart is a real HTML table with a small up/down bar beside every number (down bars hatched); first miss marks each tree's best ▲ and worst ▼.

**Umbrella Club** (`money.risk.insurance`). *premium* (n ∈ {10, 20, 25, 40} families share k broken shelters a year at C each: k·C ÷ n, whole dollars), *wasted* (a calm year: the premium bought protection), *claim* (the club pays R − D; from L11 also R ≤ D: $0).

**Too-Good Offer** (`money.risk.scams`, Fenn). *flags*: a made-up message card of 5 phrases (2–3 red flags of different kinds, the rest ordinary), each a toggle button (`aria-pressed`), then Check. *act*: what should Budge do? Don't reply or pay; show a trusted adult ✓ · reply to ask for proof · pay a little to test it (three wordings).

**Ten-Year Plan** (finale). One row per job, each with exactly one right option by its stated rule (solver over the pre-written data, unit-tested): **Savings** (start now / start in year 5 / a jar; only "start now" reaches the goal, margins ≥ $10), **Delivery bike** (save first / borrow now / pay later with a fee; "meet the deadline at the lowest total cost"; 8 rows of each answer), **Tree mix** (three mixes; "meet the goal in the middle story and never fall below the floor in the sunny, middle and frost stories"), **Storm club** (join within the premium budget / a deluxe club over budget / don't join and fall below the floor), **Offer** (don't reply; tell a trusted adult ✓). Levels 0–1 have one row (a pick-one); from level 2 the rows are a `match`, checked together: right rows lock with ✓, a row that misses its rule shows ✗ with its own result (the fund falls short, the bike costs more or arrives late, the mix dips below the floor, the storm empties the fund, the offer is flagged), and the hint is about that row.

## Hints, praise and models
- **First miss:** a diagnosed line (Rumble, or Fenn for offers) names the likely mix-up without the answer and never fits another wrong option; the wrong option greys out with ✗; the board shows the check (row highlight, interest split, plan table row, best/worst marks, family shares, claim split, dotted underline on missed flags). The method card states the method. No hint says "wrong".
- **Second miss (modelled answer):** the working appears one step at a time, ending at the answer; the keypad fills with it and Done glows ("(worked answer)" on the pressable control); for flags each red flag glows and the learner taps each one, then Check; for the plan every row fills and the learner presses Check.
- **Praise** names the process and uses the round's state (worked model, a fix after a hint, or the item's own process), never ability or speed.
- **Typed money** is entered as dollars and cents on an on-screen keypad (≥ 44 px keys) or the keyboard; the board converts to cents, so answers are checked to the exact cent; the answer value is dollars, so a wrong typed answer reaches analytics as ≤ 4 digits and 2 decimals (`answerDim`; unit-tested). Enter on a focused key types that key; it never submits.

## Accessibility
Every control is a `<button>` with an action `aria-label` and a `data-testid`; tables are real HTML tables with headers; the savings chart has an `sr-only` data table; best/worst marks reach screen readers after a miss (never before); every item's `a11yDescription` carries the givens but never the hidden answer (unit-tested). No state by colour alone (✓/✗/●/○/⚑ glyphs, words, hatching, dotted underlines). Text ≥ 12 px at every viewport (HTML text, no scaled SVG labels). Reduced motion turns off every loop. Fully playable by keyboard, without drag, and muted with captions (e2e).

## Deviations from the spec (for the main agent)
1. **Helpers.** J4.5/J4.7 give credit and insurance lines to Budge. Budge is the on-screen mascot, so her helper pop-in would put two Budges on screen (the Gear Garage rule); Rumble speaks those lines instead (Budge, the host, is present throughout, CHARACTERS §4). Fenn speaks only the offer lines.
2. **Two-part items split.** "Who has more? then how much more?" and "Which plan? then how much more interest?" are two items each (`early`/`earlyMore`, `plans`/`plansMore`), so every item has exactly one answer.
3. **Bumpy v2 (gap).** Added a typed "best − worst" item so the ups-and-downs idea is computed, not only guessed from the tree's name.
4. **L0** has two forms (one year's interest, then the balance), so no form fills more than 4 slots.
5. **Rounding.** The spec's "$500 at 4 % is $740.12 by year 10" rounds once at the end; with the stated per-year rounding the table shows $740.13 (year 5: $608.33 either way). Both are unit-tested; margins are ≥ $10, so rounding never decides an answer.
6. **Plan tables.** Payment plans are shown as the solver's totals (months, interest, total paid), not month-by-month rows, so they fit phones.

## Integration (shared files; main agent)
- **TEMPORARY stub** in `src/content/packs/orchard-of-choices/index.ts`, clearly marked: topics `money.save` and `money.budget`, skills `money.save.simple-interest` (10–12) and `money.budget.plan` (9–12). Remove the stub block when `packs/pretend-shop` (topic `money.save`) and `packs/month-planner` (topic `money.budget`, both skills) are merged; nothing else changes.
- Added (append-only): `"orchard-of-choices": "oc"` in `EXERCISE_PREFIX` (`src/analytics/schema.ts`).
- Not changed (main agent): the library's ages (`[7, 14]` already contains 12–14), the path's live flag, the island art, DECISIONS, the e2e LIVE/FOG lists.

## Sources (all accessed 2026-12-25; numbered as in money.md J6)
- M3 Investor.gov, "What is compound interest?" ($100 at 5 %: $105, then $110.25), https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest
- M4 Investor.gov / SEC, *Saving and Investing: A Roadmap to Your Financial Security* (compound interest; "all investments involve taking on risk"; diversification can't guarantee against losses), https://www.investor.gov/sites/investorgov/files/2019-02/Saving-and-Investing.pdf
- M5 Investor.gov, Compound Interest Calculator (yearly to daily compounding; this world uses yearly only), https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator
- M6 CFPB, "What is interest?" ($1,000 at 5 %: $1,050, then $1,102.50; last reviewed 2026-11-20), https://www.consumerfinance.gov/ask-cfpb/what-is-interest-en-1683/
- M7 CFPB, "What is a credit card interest rate? What does APR mean?" (APR = the cost of borrowing on a yearly basis; last reviewed 2026-11-20), https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-card-interest-rate-what-does-apr-mean-en-44/
- M8 CFPB building block activity, "Understanding minimum payments" (grades 6–8; paying more each month means less paid over time), https://files.consumerfinance.gov/f/documents/cfpb_building_block_activities_understanding-minimum-payments_guide.pdf
- M9 CFPB, "What is a credit score?" (a prediction of credit behavior; bill-paying history is one factor; last reviewed 2026-09-02), https://www.consumerfinance.gov/ask-cfpb/what-is-a-credit-score-en-315/
- M11 Jump$tart Coalition, "Presentation on New Standards 2021" (NSPFE: six standards, benchmarks at grades 4, 8, 12), https://www.jumpstart.org/wp-content/uploads/2023/04/Presentation-on-New-Standards-2021.pdf
- M18 CCSS 7.RP.3 (simple interest), https://www2.cde.ca.gov/cacs/id/web/481
- M20 NAIC, "How Does Insurance Work?" (premium, deductible, claim), https://content.naic.org/consumer/how-does-insurance-work
- M21 Investor.gov, "Protect Your Money: How to Avoid Investment Scams" (red flags: guaranteed high returns with little or no risk, pressure to act now, "everyone is buying it", unsolicited contact, unusual payment), https://www.investor.gov/protect-your-investments/fraud/protect-your-money
- Formulas (standard; unit-tested): simple I = P·r·t; yearly compound B = P(1 + r)ᵗ; monthly rate = APR ÷ 12 (the simplified model); premium = k·C ÷ n; claim = max(0, R − D).

These source facts were taken from the spec's J6 notes (money.md), which record the pages as accessed on 2026-12-25; this build did not re-fetch them. Re-check yearly: the CFPB and investor.gov wording.

## Review flags
Publication waits for these; building could proceed.
- **A qualified financial educator** — every concept in this world: the compound tables and the per-year rounding rule; start early vs late (and that it never reads as a guarantee); the cost of borrowing; the monthly-rate simplification and its label; the payment-plan tables; the ten credit-record items (wording "when you're an adult", "a prediction, not a measure of a person"); the steady/bumpy stories and the "no promise" wording; diversification ("lowers the damage, can still lose"); the premium model and its label; deductibles and the R ≤ D case; every scam phrase; the finale rules ("meet the deadline at the lowest total cost", the goal-and-floor rule, the storm rule); and the NSPFE benchmark numbers (the 2021 PDF couldn't be fetched, M11).
- **A child-safety specialist** (as for the cyber worlds) — the 12 red-flag and 12 ordinary phrases, the 16 offer cards, the three "act" wordings and the finale's three offers: check that no phrase works as instructions that could be misused (no scheme, contact or payment details; "Pay with a gift card to join" and "Send your savings to someone you've never met" name unusual payment as a red flag, per investor.gov, and are the closest to instructions), that every offer ends in "tell a trusted adult", and that the learner never types.
- **Legal counsel** — the "pay later" and "deluxe club" wording; naming APR; any later naming of FDIC/NCUA (this world names neither); the coin-shaped leaf on the sticker for physical merchandise.
- **A family-sensitivity check** — no scene shows going without, debt stress, or money as a measure of a person (record item 9 says so explicitly); borrowing is shown as a choice with a cost, not as failure.
