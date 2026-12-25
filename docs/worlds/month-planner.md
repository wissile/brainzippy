# Budge's Month Planner (`month-planner`)

Ages 9–12 · Money library (`money`, island Market Square, journey host **Budge**), the fourth stop of the Money journey (pretend-shop → three-jars → lemonade-stand → month-planner → orchard-of-choices) · world host **Budge** (on screen as the mascot) · helpers by line (§J3.5): **Budge** for pay, budgets and prices, **Brix** for the storm (he fixes the hut's window), **Hoot** for interest and banks (he keeps the seed bank) · music `market-square` · analytics prefix `bu`.
Code: `src/games/month-planner/`. Registry: `src/content/packs/month-planner/`. Spec: `docs/curriculum/money.md` §J0, §J3, §J5, §J6.

## Story
Budge has a summer job at the **Seaside Hut**, Market Square's visitor hut, and she is paid once a month. On payday she plans the whole month: home, food, the boat fare to visit friends, fun, and her telescope fund. A storm cracks one pane of the hut's window (never a person or a home harmed) and Brix fixes it. Hoot keeps the island's seed bank, a little round building with a leaf sign (fictional: no bank name or logo). Intro (4 beats, the spec's lines): payday at the hut (narrator) · Budge's list of jobs for the money, with the envelopes dropping in · Hoot beside the seed bank · Budge: "Let's make a plan that lasts until the next payday!". Between lines at 2 (Budge: "Every dollar has a job."), 4 (Brix: "A storm is coming! Is there money for surprises?") and 6 (Budge: "Nearly the end of the month."); they play every round. Every round ends on the **Month-End Review**. Outro (3 beats, the spec's lines): payday again · Budge names what the child did (with Hoot and Brix) · the **Month Planner** sticker (an envelope tucked into a calendar page, with a tiny telescope on the flap). Calm mascot states only (celebrating → encouraging), no confetti. Work is ordinary and positive; nobody goes without, nobody is in debt, and fun extras are never "bad".

**The month fills across the round.** The status chip is the month's plan, one ✓ per solved item ("3/8 jobs"; `data-stage` rises 0 → 7, e2e). It sits beside the inner-game tab in its own row, never over words.

**One Budge on screen.** When a line's speaker is Budge, the helper drawn is Budge and the host mascot steps aside (its place is kept, empty) until the helper leaves; the helper's accessible name follows the speaker ("Budge explains", "Brix explains", "Hoot explains").

## Objective and skills
"Work out pay from hours × rate and take-home pay after deductions, build a monthly budget that pays savings first and never plans more than the pay, compare unit prices (and see through a sale that isn't better value), use an emergency fund for a surprise cost, name the opportunity cost of a choice, compute simple interest, and explain why savings in an insured bank or credit union are protected up to a limit."

| Skill (id) | Status | Topic | Ages | Inner game | Prerequisites | Aligned with |
|---|---|---|---|---|---|---|
| `money.earn.wages` | spec, declared here (new topic `money.earn`) | money.earn | 9–12 | Payday; the "enough?" finale (levels 0–1) | none (§J5 dropped `math.mult.arrays`) | NSPFE Earning Income, gr. 4–8 |
| `money.budget.plan` | spec, declared here (new topic `money.budget`) | money.budget | 9–12 | Envelope Planner, Storm Surprise, Opportunity Cost, Month-End Review | `money.earn.wages`, `money.spend.needs-wants` (pretend-shop, 4–9) | NSPFE Spending, gr. 4–8 |
| `money.spend.compare` | spec, declared here | money.spend | 9–12 | Best Buy | none | NSPFE Spending, gr. 4–8; CCSS 6.RP.A.3b context |
| `money.save.simple-interest` | spec, declared here | money.save | 10–12 | Seed Bank (interest, total, who pays) | none | 6.RP.A.3c, 7.RP.A.3; NSPFE Saving, gr. 8 |
| `money.save.banks` | spec, declared here | money.save | 10–12 | Seed Bank (deposit insurance); "where does the leftover go?" | `money.save.goal` (three-jars, 5–8) | NSPFE Saving, gr. 8; FDIC (M1), NCUA (M2) |

Outside prerequisites end at age 9 or below, so the daily planner assumes them for the 9–11 band: a new 9-, 10- or 11-year-old can open the world on day one (unit-tested).

**TEMPORARY stub (main agent: remove at integration).** The topics `money.spend` and `money.save` belong to `packs/pretend-shop`, and the skills `money.spend.needs-wants` (4–9) and `money.save.goal` (5–8) to `packs/pretend-shop` and `packs/three-jars` (§J5). Those packs are built in parallel, so `packs/month-planner/index.ts` carries a clearly marked TEMPORARY block declaring the same ids, ages and topics, only so this branch's registry resolves. Once those packs merge, delete the block (otherwise `checkRegistry()` reports duplicate ids).

## The round: a month at the Seaside Hut
`roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. Items 0–6 of each level come from the inner games unlocked so far, newest form first; item 7 is the **Month-End Review** (`closer: true`), so every round ends on the calendar. At most 4 items of one form per round at any pace (unit-tested at 1, 2 and 3 attempts). A helper explains each inner game the first time it appears in a round and each idea new at the item's level (`explainKey` = game + new idea). No timers anywhere; speed is never evidence.

## Levels (0-based; the screen shows level + 1)
| Lv | Label (in code) | New idea | Slots 0–6 | Finale |
|---|---|---|---|---|
| 0 | Payday: hours times the pay for one hour; is the pay enough for the month? | tutorial: hours × rate | gross ×4, enough ×3 | enough? |
| 1 | Take-home pay: deductions come out of the pay | take-home pay | take-home ×3, gross ×2, enough ×2 | enough? |
| 2 | Envelope Planner opens: a plan can't spend more than the pay | a plan can't spend more than the pay | fits ×3, take-home ×3, fix ×1 | fix one envelope |
| 3 | Savings first: the Save envelope gets $1 of every $10; leftover money is still Budge's | savings first (+ the leftover row) | left ×3, fits (with Save) ×2, take-home ×2 | leftover |
| 4 | Best Buy opens: the price for one (2 sizes) | unit price (2 sizes) | unit (2) ×3, left ×3, leftover ×1 | fix |
| 5 | A sale that isn't a better deal; 3 sizes on the shelf | a sale that isn't better (3 sizes) | sale ×3, unit (3) ×2, left ×2 | fix |
| 6 | Storm Surprise: the emergency fund | the emergency fund | fund ×2, short ×2, sale ×2, left ×1 | + a surprise |
| 7 | Opportunity cost: what Budge gives up | opportunity cost | opportunity cost ×3, unit (3) ×2, left ×2 | + a surprise |
| 8 | Seed Bank opens: simple interest | simple interest | interest (10 %, 1 year) ×1, total ×1, who pays ×1, interest ×1, left, sale, fund | + a surprise |
| 9 | Insured banks and credit unions | insured banks and credit unions | bank ×2, interest, take-home, left, unit (3), short | + where the leftover goes |

Notes against the §J3.4 table: level 0 has 7 slots for only two forms, so "enough?" fills three of them (≤ 4 of a form); level 8's seven slots can't hold all eight listed forms, so its Payday gross item is left out (interest is the new idea, and a Seed Bank item is kept in four slots); level 9 likewise keeps two bank items plus the "where" finale and draws one item each from Payday, Envelope Planner, Best Buy and Storm Surprise.

## Board and model (every number exact and solver-checked)
All money is **integer cents** in data, generators, solvers and validation. Typed answers are dollars on an on-screen keypad (digits, a decimal point for cents, delete, Done; physical keys too; a "= 45¢" helper below $1); the board submits dollars and the engine checks them to the cent (a cent off is rejected, unit-tested). Analytics receive wrong typed answers in dollars (≤ 4 digits, 2 decimals; unit-tested with `answerDim`). Amounts show as ¢ below $1 and $x.yy from $1, never as a bare number (unit-tested over every prompt, option and model step).
- **Payday · gross:** a time card (hours 2–12, rate $5–$15, whole dollars, gross ≤ $180) and the hours drawn as rows; after a first miss (and in the tutorial) every hour's row gets its dollar chip. Diagnosed: h + r, (h − 1)·r, (h + 1)·r (all differ from h·r).
- **Payday · take-home:** a pay slip with taxes and other deductions as one amount D, whole dollars, 10–20 % of the pay, labelled "Simplified model: taxes and other deductions are one amount here. Real deductions depend on many rules." Diagnosed: the gross, g + D, and D itself.
- **Envelope Planner · fits:** three plans in one real table (envelopes as rows), pay $150–$400. Exactly one totals ≤ the pay (equal in 40–60 % of items); the others are over by $5–$40, each raising one envelope and lowering another, so no plan is bigger everywhere and adding is needed. An over plan has the most Fun in 80 % of items, and the fitting plan's Fun sits in the middle in 60 %, so neither "most fun" nor "least fun" finds it. After a first miss the chosen plan's total bar grows beside the pay bar (numbers as text, the over bar striped).
- **Envelope Planner · left:** pay (a multiple of $10), Save = pay ÷ 10 first, Home, Food, Boat; left for Fun $5–$60. After a first miss a ledger lists pay − each envelope = Fun ? (on phones it takes the envelope cards' place). Diagnosed: savings forgotten, the planned total, one envelope missed (all different numbers).
- **Best Buy · unit:** 2 sizes (level 4, with "They cost the same for one" as the third option) or 3, countable items only (apples, pencils, bread rolls, juice cups, pears, notebooks), counts {2, 3, 4, 5, 6, 8, 10, 12} × 20–99¢ each, so every price for one is exact. A unique lowest price for one, ≥ 5¢ below the next; the best pack is spread evenly over the sizes, so the biggest pack isn't best in ≥ 50 % of items, and with 3 sizes the lowest tag isn't best in ≥ 50 %. After a first miss the "price for one" fills in under the chosen pack only.
- **Best Buy · sale:** "Sale! k for X" beside "Regular price: u each", k 2–6, X ÷ k whole cents; sale better, regular better and the same about a third each (≥ 5¢ apart when they differ). After a first miss the sale's price for one fills in.
- **Storm Surprise · fund:** the repair R and three envelopes with their jobs (Emergency ≥ R, Food for food this month, Save for the telescope). Emergency is the one right answer by the stated jobs. An option can be tapped, chosen by keyboard, or dragged onto the repair bill.
- **Storm Surprise · short:** E < R, R − E $5–$50. Diagnosed: R, E and R + E.
- **Opportunity Cost:** the Fun envelope holds exactly P, two unbranded things each cost P, Budge chooses one ("✓ Budge chooses this", a word, not colour). Options: the other thing ✓ · the chosen one · "Nothing: she still has money" (never true because F = P).
- **Seed Bank · interest / total:** I = P × r × t ÷ 100 with P $100–$1,000 in $100 steps, r 2–5 % a year, t 2–4 years (whole dollars). The first level-8 item is 10 % for one year, labelled "10% is a game rate chosen for easy numbers; real rates vary." Every Seed Bank card says "Simplified model: simple interest, paid once a year." The year table fills year 1 after a first miss and every year at the model; one leaf grows per year. Example (spec): $400 at 5 % for 3 years → $60, $460 in all. Diagnosed: one year's interest, the total, and P × r × t (÷ 100 forgotten); for the total: the interest alone and one year's total.
- **Seed Bank · who pays:** a fixed item, at most once per round: the bank pays Budge ✓ · Budge pays the bank · nobody.
- **Seed Bank · banks (concept):** a pool of 10 items checked against M1/M2 wording: an insured bank closes ($300) · which is NOT protected (cash in a jar) · an insured credit union ($200) · up to a limit · which earns interest (jar vs seed-bank account) · still Budge's after a deposit · why people use insured banks and credit unions · savings $300 + checking $100 at one insured bank (all $400 protected: one depositor, single ownership category, far under the limit) · an insured credit union closes ($150) · a lost jar is not deposit insurance's job. Every amount is under $1,000, so the child-facing words are "protected, up to a limit". No real institution is named; FDIC and NCUA are named only in the helper line `bu.help.banks` and in the parent card's sources (here). Investments are not mentioned (that belongs to Orchard).
- **Month-End Review (calendar solver):** the month is 4 weeks with the same spending each week (Home, Food, Boat, Fun); the money for the weeks is the pay minus the envelopes set aside first (Save; Emergency from level 6). `walkMonth` pays each week from the balance and reports the first week the money runs out. A change "works" only if all four weeks are covered and the rules hold (no more than the pay; savings first; savings stay saved). Spec example (unit-tested): $400 pay, $40 savings, $100 a week runs out in week 4; Fun $15 → $5 works ($360); → $10 still runs out ($380); using the $40 breaks Rule 3.
  - *enough?* (levels 0–1): pay against 4 equal weeks: enough with some left / exactly enough / not enough, balanced.
  - *fix* (2–5): exactly one change works; "too small" still runs out (in week {w}, spoken); the third is spending more on the other want (level 2) or using the Save envelope (level 3+, which would cover the gap, so it fails only by the rule). No change ever touches Home or Food.
  - *leftover* (3–4): every week covered, $5–$40 left: still Budge's ✓ · it disappears · it goes back to the shop.
  - *surprise* (6–8): the plan fits; a window repair in week 2–4 would make it run out; paying from the Emergency envelope keeps every week covered; using the savings breaks Rule 3; a $5 cut on fun that week is too small.
  - *where* (9): the leftover goes into seed-bank savings (protected and earning interest) ✓ · a jar under the bed · spend it now before it "disappears".
  - After a miss the calendar walks the chosen change; at the model it walks the right one. The calendar is a list with words and ✓/✗ ("Week 3 · Spends $95.00 · ✓ $75.00 left"; "Needs $100.00 · ✗ only $60.00").

## Misconceptions → first-miss hints
Every misconception line of §J3.5 (`bu.hint.add`, `hour`, `gross`, `deduct`, `over`, `savefirst`, `spent`, `leftover`, `bigger`, `tag`, `sale`, `food`, `goal`, `gap`, `chosen`, `nothing`, `years`, `total`, `percent`, `addback`, `payer`, `insured`, `jar`, `short`, `rule`), plus `donly` (typed the deductions), `missed` (an envelope missed), `unit` (a middle pack chosen), `regular` / `same` (the sale), `nobody` (interest from nowhere), `cu`, `limit`, `stillhers`, `accounts` (the bank pool), `more` (level-2 fix) and `weeks` (enough?). No hint says "wrong", none states a number (except the spec's "5% of $100 is $5" example), and none fits a wrong option (unit-tested: every wrong option of every item is diagnosed). The second miss shows the worked steps one at a time ("How Budge works it out"), and the child types the number the working ends on (filled in; only Done stays) or taps the glowing option, labelled "(worked answer)" while it can be pressed.

## Voice
120 ids in `src/games/month-planner/voice.json` (`bu.`), 122 clips (`bu.hint.short` varies {w} 2–4): story 10, intro/back 2, prompts 32 (10 bank items voiced in full with amounts in words; other prompts are generic and the amounts are on screen and in captions), help 13, hints 37, praise 25 (8 spec lines, 10 per-form, the worked-model line and 7 "fixed it" lines by inner game), retry, idle and two model lines. Speakers: budge, hoot, brix, narrator. Rendered with `scripts/gen_voice.py --only bu.` (Kokoro).

## Accessibility
Targets ≥ 44 px; text ≥ 12 px at every viewport, tables and calendar included, at the start, after a miss and with the model (e2e). Plans, shelves, slips, the seed-bank card, the year table and the weekly spending are real HTML tables with headers; the calendar strip is a list. Bars carry their numbers as text; the over bar is striped as well as coloured. Every scene has an `sr-only` text alternative with the givens and never the answer (unit-tested). Keyboard: Tab and Enter everywhere; Enter on a focused keypad key types it and never submits; every new board focuses its first usable control for keyboard users; after a miss focus goes to Done or the first open option. No drag is required (drag is an extra for the storm bill and the calendar). Results show ✓/✗ and words. Reduced motion: no loops or transforms on the board; tables, bars and the calendar are drawn in their end states. Nothing is timed.

## Accuracy notes
- **Game numbers.** Every price, wage, deduction, rate and repair cost is a game number; the parent card says "Game numbers: real prices, pay and interest rates vary." Hours and rates are not real wage levels.
- **Simplified models (labelled on screen and in the parent card):** "deductions" stand in for taxes and other withholding as one amount; simple interest is paid once a year; the seed bank is "an insured bank in the game".
- **Deposit insurance (M1, M2).** FDIC: deposits at an FDIC-insured bank are insured "to at least $250,000 per depositor, per ownership category" at each insured bank, and insured deposits are protected if the bank closes; stocks, bonds, mutual funds and crypto assets are not covered (not used here). NCUA: share insurance at federally insured credit unions is $250,000. Cash kept at home is not deposit insurance's job. Child-facing words: "protected, up to a limit"; every scenario amount is under $1,000.
- **Interest.** Simple interest I = P·r·t (7.RP.A.3); interest on savings is paid by the bank to the saver (M3, M6 describe interest earned on savings).
- **Not claimed:** no efficacy claims; no real interest rates, wages or prices; no tax rules; no named institutions except FDIC and NCUA in one helper line and in these sources.
- **Re-check yearly:** the FDIC and NCUA limits and wording.

### Sources (all accessed 2026-12-25)
- M1 FDIC, "Understanding Deposit Insurance" (last updated 2024-04-01), https://www.fdic.gov/resources/deposit-insurance/understanding-deposit-insurance — "at least $250,000 per depositor, per ownership category"; protected if the bank closes.
- M2 NCUA, "Share Insurance Coverage" (modified 2026-11-25), https://ncua.gov/consumers/share-insurance-coverage — $250,000 at federally insured credit unions.
- M3 Investor.gov, "What is compound interest?" (teachers' resources), https://www.investor.gov/additional-resources/information/youth/teachers-classroom-resources/what-compound-interest
- M6 CFPB, "What is interest?" (last reviewed 2026-11-20), https://www.consumerfinance.gov/ask-cfpb/what-is-interest-en-1683/
- M11 Jump$tart Coalition, "Presentation on New Standards 2021" (NSPFE: six standards, benchmarks at grades 4, 8 and 12), https://www.jumpstart.org/wp-content/uploads/2023/04/Presentation-on-New-Standards-2021.pdf
- M18 CCSS 7.RP.3 (California Department of Education), https://www2.cde.ca.gov/cacs/id/web/481 ; 6.RP.A.3c (Smithsonian Learning Lab), https://learninglab.si.edu/standards/CCSS.Math.Content.6.RP.A.3c/308
(Source numbers follow `docs/curriculum/money.md` §J6; they were read for the journey plan on 2026-12-25 and not re-fetched by this build.)

## Review flags
Publication waits for these; building could proceed.
- **A qualified financial educator, for all of this world:** wages and the "deductions" wording; the budget rules (no more than the pay, savings first as one tenth, savings stay saved); unit price and the "Sale!" items; the emergency fund; opportunity cost; simple interest (the 10 % game rate, once-a-year payment); every deposit-insurance item and the `bu.help.banks` wording (in particular "still Budge's: she can take it out", savings + checking at one bank, and "protected, up to a limit"); NSPFE benchmark numbers for each skill.
- **Legal counsel:** naming FDIC and NCUA in a child-facing helper line; the "Sale!" wording; calling the fictional seed bank "an insured bank in the game".
- **Family-sensitivity check:** work is shown as ordinary and positive; no scene shows going without, debt or money as a measure of a person (unit-tested word list); "Not enough: the plan needs a change" is framed as planning.

## Integration notes (for the main agent)
- Shared edits made here (append-only, as allowed): `src/analytics/schema.ts` → `"month-planner": "bu"`; the new pack folder `src/content/packs/month-planner/` (the registry picks it up by glob).
- Remove the TEMPORARY stub block in `packs/month-planner/index.ts` once pretend-shop and three-jars merge (see above).
- Still for the main agent (§J5): the library's ages (`[7, 14]` → `[3, 14]`, not needed for this 9–12 world), the e2e LIVE/FOG lists, the Market Square island trail stop, the JOURNEYS_PLAN §6 id (`budget-island` → `month-planner`), and a DECISIONS entry when the journey goes live.
