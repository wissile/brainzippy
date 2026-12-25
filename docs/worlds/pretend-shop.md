# Budge's Pretend Shop (`pretend-shop`)

Ages 3–5 · Money library (`money`, "Market Square"), **first stop of the Money journey** ("Learn about money with Budge") · world host **Budge** (mascot; prompts, praise and the model's words) · helper **Puff** (every explanation and first-miss clue) · customers **Bobbo, Zuzu, Gloop, Hoot, Rumble** · music `market-square` (journey theme, D-050) · voice and analytics prefix `ps`.
Code: `src/games/pretend-shop/`. Registry: `src/content/packs/pretend-shop/`. Spec: `docs/curriculum/money.md` §J1 (journey plan J0, registry J5, accuracy J6). Hands off to Three Jars (5–8): coin values, counting coins, "is there enough?", jars and goals.

## Objective
"Child can give one play penny for each dot on a price tag, tell when there are enough pennies for a toy, tell the four US coins apart by colour, size and edge and name them, see that saving one penny at a time fills a jar, and pick what we need for a situation (with fun extras treated as fine)."

| Skill | Status | Inner game | Levels (0-based) | Aligned with |
|---|---|---|---|---|
| `money.coins.exchange` "Paying for things" (3–6) | **new**, declared here (topic **`money.spend`**, new, declared here) | Penny Pay (pay, a friend's purse); What Can We Buy?; Closing Time | 0–7 | TEKS K.9(D) context (M17); counting out a set |
| `money.coins.identify` "Telling coins apart" (3–6) | **new**, declared here (topic `money.coins`, library-money, reused) | Coin Sort (sort, name) | 1–7 | TEKS K.4 (M17) |
| `money.save.wait` "Saving a little at a time" (3–6) | **new**, declared here (topic **`money.save`**, new, declared here) | Saving Jar | 3–7 | CFPB building blocks, ages 3–5: executive function (M10) |
| `money.spend.needs-wants` "Needs and fun extras" (4–9) | **spec**, declared here (Three Jars reuses it without redeclaring) | Picnic Packing (need, pack) | 5–7 | TEKS K.9(D) (M17); NSPFE Spending gr. 4 (M11) |

No prerequisites: this is the journey's first stop, so a new 3–5 (or 4–6) child is planned into this world on day one (unit-tested with the daily planner). **Pennies only for paying:** nickels, dimes and quarters appear only in Coin Sort, to be told apart and named; their values wait for Three Jars, so a 4-year-old never meets "this one coin is five".

## Story (all voiced, all captioned)
Intro: "Budge is opening a pretend shop on Market Square!" · "The shelves are full of toys, and every toy has dots on its tag." · "Friends pay with play pennies: one penny for each dot." · "Can you help Budge run the shop?" Between items (after 2, 4, 6): "Ding! The first friends are taking their toys home." · "The shelves are getting emptier." · "Nearly closing time!" Outro: "The shop is closed. What a busy day!" · "You counted every penny carefully, one for each dot." · "Here's your Shop Helper sticker!" (a striped shop awning over one big copper penny with an acorn emblem, and Budge's pencil). Play money only: nothing is really bought or sold.

## The shop shelf (progress)
A strip above every board with eight toys. Every solved item, a friend takes one home: its place shows a dashed outline and a tick (never colour alone). Decorative (aria-hidden, sr-only "Budge's shelf: 3 of 8 toys taken home"), never a control. e2e checks one toy per solved item.

## House coins
Only the **emblem face** is drawn in this world (§J0): penny an acorn, nickel a shell, dime a star, quarter a sun; no numeral, portrait, building, eagle, shield, torch, flag or any other US Mint motif. What carries over to real coins is physical only: the colour family (penny copper, the others silver), the edge (penny and nickel plain, dime and quarter reeded) and the **relative size**, from the US Mint diameters (M12): dime 17.91 mm < penny 19.05 < nickel 21.21 < quarter 24.26. The dime is never drawn under 64 px, so the penny is ≈ 68, the nickel ≈ 76 and the quarter ≈ 87 px (unit-tested); on a board every coin shares one scale (the till's outlines too). Labels and hold-to-hear lines describe how a coin looks ("Coin 2: tiny, silver, ridged edge"), never its name, so they don't give the answer. Coin colour is always paired with size and edge.

## Six inner games
Every exercise names its kind in `params.mode`, and its variety key (R5) is the mode. Index 0–6 of each band rotate through the level's kinds (the newest first); index 7 is Closing Time (`closer: true`). Puff explains each kind the first time it appears in a round (`helper.explainKey = innerGameKey`, D-044); two-coin and four-coin sorts and names are their own kinds. All items are `interaction: "choose"`; boards speak through `BoardProps.say`.

| Game · kind | Board | Interaction | Answer |
|---|---|---|---|
| **Penny Pay · pay** | the toy with its dot tag (the tag is a button that says "This tag has 3 dots."), the counter with one place beside each dot, a "no dot" corner, Take back; the purse of n + 3 pennies (≤ 10) | tap a penny: one penny moves onto the next dot (Enter does the same; Backspace or Take back returns the last); the green **Pay** submits the count | `number` n (make-set: exactly one count is right) |
| **Penny Pay · purse** (level 0) | a friend's open purse with 3–5 pennies in a row | touch each penny (it gets a ring and its number, says the number, leaves the Tab order), then one of 3 number cards | `number` + 3 cards (tap-count) |
| **Coin Sort · sort** | Budge's till: one place per coin kind, each with the dashed outline of its coin at size and colour, smallest first; the coins below | tap a coin then its place, drag, or Enter / Enter; places take many coins (no last-coin giveaway); the green Ready | `match` coin → place |
| **Coin Sort · name** | three coins on Budge's felt tray at their real relative sizes | "Which one is the penny?" tap one | `choice` (3) |
| **What Can We Buy?** | the friend and their open purse with k pennies; 3 toys with dot tags | "Zuzu has 4 pennies. Which toy can Zuzu buy?" tap one | `choice` (3) |
| **Saving Jar** | the jar with m penny spaces (f full, the rest dotted circles) and a star on the lid | "Budge saves one penny each day. How many more days until the jar is full?" 3 number cards; once answered the jar fills one penny a day with a sun for each day (reduced motion: full at once) | `number` + 3 cards |
| **Picnic Packing · need** | Bobbo in the situation (scene + sr-only description) | "It's raining at the picnic. What do we need to stay dry?" 3 things: the need + 2 fun extras | `choice` (3) |
| **Picnic Packing · pack** (level 7) | bags **Need it** (a backpack) and **Fun extra** (a party bag with a party popper), each labelled | 4 things for one situation (1 need + 3 extras), or rain-and-mud (raincoat, rain boots + 2 extras); the green Ready | `match` thing → bag |
| **Closing Time** (finale) | the till tipped onto the counter | touch each penny, then one of 3 number cards | `number` + 3 cards |

Number cards show the numeral and its dots (dice layout up to 5, a five-frame from 6) and are always in ascending order; which of the three is right varies (they are n − 2…n, n − 1…n + 1 or n…n + 2, never below 1).

## Levels (screen shows level + 1)
| Lv | New idea (one) | Penny Pay | Coin Sort | What Can We Buy? | Saving Jar | Picnic Packing | Closing Time |
|---|---|---|---|---|---|---|---|
| 0 | tutorial (pointing hand): one penny per dot | pay 1–3 · purse 3–5 | — | — | — | — | 3–5 in a row |
| 1 | coins look different | 1–5 | sort penny / quarter (4) | — | — | — | 3–5 |
| 2 | enough pennies to buy | 1–5 | sort (4) | k 2–5 | — | — | 3–7 |
| 3 | saving fills a jar | 1–5 | sort (5) | k 2–5 | m 3–5 | — | 3–7 |
| 4 | coin names | 1–5 | name penny / quarter | k 2–5 | m 3–6 | — | 3–7 |
| 5 | what we need | 1–5 | sort (5) · name | k 2–5 | m 3–6 | need | 5–10 in two rows |
| 6 | nickel and dime (four kinds) | 1–5 | sort 4 kinds (5) · name 4 | k 2–5 | m 3–6 | need | 5–10 in two rows |
| 7 | review; every form at its hardest | 1–8 | sort 4 kinds (6) · name 4 | k 2–5 | m 3–6 | need · pack | 5–10 scattered |

Progression: `roundLength 8, stepUpAfter 3, stepDownAtAttempts 3`. Unit-tested over every level × 20 seeds and three play patterns (all first try, all second try, alternating first and third try): ≤ 4 items of one form per round, Closing Time last, and each kind explained the first time it appears. Each level brings at most one new inner game (its kind first) and one new idea (four coins is one idea met in both coin forms at level 6).

**Deviations from §J1.4, and why:**
- **Level 0 adds "a friend's purse"** (count 3–5 pennies in a row, the same counting as Closing Time). With Penny Pay alone, a child who stays at level 0 would meet 7 Penny Pay items in a round (the convention is ≤ 4 of one form). It keeps level 0 to "Penny Pay at 1–3 and counting at 3–5".
- **Coin Sort · sort is not at level 4** (the spec table lists only *name* there) and returns at level 5 as "sort · name".
- **Penny Pay's first miss leaves the pennies where they are** (the spec has extra pennies "slide off back to the purse"): pennies past the last dot sit in the counter's "no dot" corner from the start, and after a miss they get a ✗; empty dots pulse with a ring. The child takes the extra back or adds the missing penny. Sliding them back would hand the child the answer on the first miss.
- **What Can We Buy?'s first miss** keeps the tried toy greyed with ✗ and lines the purse's pennies up against that toy's dots in the scene ("✗ not enough"), rather than drawing that on the tag itself (the tag stays readable).
- **One helper on screen.** The spec gives a few explanations and clues to Budge (buying and needs). Budge is the mascot, always on screen, so a second Budge popping in would be confusing. Puff says every explanation and first-miss clue; Budge says prompts, praise and the model's words ("To stay dry in the rain, we need a raincoat. Tap the glowing one!").
- **Situations kept safe for 3–5** (review lesson "no scene that models unsafe behaviour"): "bath time" became **muddy paws at the sink → soap** (no child alone in a bathtub); the scraped knee has **a grown-up's hand** reaching in to help; the dark room is **a tent** with the moon outside (no candles, no flames); bedtime is **at the sink → toothbrush**.
- **Sunny**: the party hat and the toy crown are also kept away from "shade our eyes" (the spec excludes only toy sunglasses), so no hat but the sun hat is ever offered. Dark: the glitter jar is never offered (some glow). Thirsty and hungry: the pool of extras has nothing to eat or drink.
- **Hint lines carry no item words** (the runner passes only numbers to helper lines), so `ps.hint.enough` says "more dots than there are pennies in the purse" without the friend's name, and the fun-extra clue says "That's a fun extra" without naming it (the 12 situation lines name the job).
- **Sort hints by board.** The two-coin sort (levels 1–5) has its own penny and quarter lines that never mention the nickel or dime (not on that board); the four-coin lines and the *name* lines follow §J1.5.

## Generator rules (seeded) and the checker
- Pools: 16 toys; 12 situations, each with ≥ 9 allowed fun extras (unit-tested); 13 jar setups (m 3–6, f ≥ 1, m − f ≤ 4; level 3 uses the 9 with m ≤ 5); every coin sequence with each kind at least once.
- **No repeats.** Every pool is shuffled once per round (`band.round`) and each level starts at its own offset; jars are dealt level by level from one round-wide list (≤ 7 in all eight bands), so no jar appears twice in a round. Unit-tested, 50 seeds × 8 levels: within a band every toy on screen (paid for, bought or on a buy shelf), coin asked, sequence, jar and situation is different; in a played round (three patterns) no toy paid for or bought, jar, situation or item repeats. Each level yields ≥ 16 distinct items. The tutorial's ball is never paid for or bought again at levels 0–2.
- Penny Pay: n 1–3 (L0), 1–5 (L1–6), 1–8 (L7); the purse holds n + 3, at most 10; no amount more than twice in a band.
- What Can We Buy?: k 2–5; exactly one toy costs ≤ k (exactly k in ≥ 1/3 of items: unit-tested over 400 seeds × levels); the other two cost k + 1 to k + 3, both different.
- Coin Sort · name: the confusable coin is always an option (dime for the penny, nickel for the quarter, quarter for the nickel, penny for the dime); levels 4–5 ask the penny or the quarter.
- Saving Jar: the cards are m − f, f and m; when f = m − f, the missing card is (m − f) ± 1 (e.g. 4 spaces, 2 full → 2, 3, 4).
- **The checker** (`logic.rightAnswers`) works each answer out from what is drawn (the tag's dots and the purse, the purse's k and the toys' tags, the coins' kinds, the jar's spaces, the situation's job including every extra that could also do it), not from the answer key. Unit test: every item at every level, 50 seeds, has exactly one right answer and it is the key; every typical wrong answer fails validation; every pick-one has exactly 3 options.

## Misconceptions → first-miss clues (Puff; diagnosed from the wrong answer; text unit-tested)
| Game | Wrong answer | Puff says |
|---|---|---|
| Penny Pay | fewer than n | "Some dots have no penny yet. One penny for each dot!" |
| Penny Pay | more than n | "That's more pennies than dots. One penny for each dot, then stop!" |
| What Can We Buy? | a dearer toy | "That toy has more dots than there are pennies in the purse. Find a toy with a penny for every dot." |
| name | (asked penny) | "The penny is copper, a warm brown. The dime is silver, and it's the tiniest coin." |
| name | (asked quarter) | "The quarter is the biggest coin, with little ridges on its edge. The nickel's edge is smooth." |
| name | (asked nickel) | "The nickel is silver with a smooth edge. It's bigger than a penny, and smaller than a quarter." |
| name | (asked dime) | "The dime is the tiniest coin. It's silver, with ridges on its edge." |
| sort (2 kinds) | a coin in the other place | "The penny is copper, a warm brown, and smaller than the quarter. Find its place in the till!" / "The quarter is big and silver, with ridges on its edge. Find its place in the till!" |
| sort (4 kinds) | the first misplaced coin | "The penny is the only copper coin…", "The quarter is the biggest coin, with ridges on its edge.", the nickel and dime lines |
| Saving Jar | f | "Those spaces already have pennies. Count the empty spaces!" |
| Saving Jar | m | "That's every space. Some are full already. How many are empty?" |
| Saving Jar | off by one | "Let's touch each empty space once." |
| need | a fun extra | "That's a fun extra, and fun extras are nice! But in the rain, what keeps us dry?" (12, one per situation) |
| pack | a need in the party bag | "Something we need is in the fun-extra bag. Which one keeps us dry in the rain? It goes in the backpack." (13) |
| pack | an extra in the backpack | "A fun extra is in the backpack. Fun extras are nice, and they go in the party bag!" |
| purse / Closing Time | not every penny touched | "Let's touch each penny (in the till) once. The last number we say tells how many!" |
| purse / Closing Time | every penny touched, another number | "You touched every penny (in the till). The number on the last one tells how many!" |

Each hint line belongs to one inner game (unit-tested); no line anywhere says "wrong", "oops" or "mistake", and no line calls a fun extra bad (unit-tested).
**Second miss (model, errorless):** Budge says "Watch Puff show you. Then you try!"; in Penny Pay a penny lands on each dot while the numbers are counted aloud, then "Your turn! Tap the green Pay button." (Pay glows and is the only way on); in counting and the jar each penny or empty space gets its number in turn, then the right card glows ("Your turn! Tap the glowing card."); in the sorts each coin or thing goes to its place in turn and Ready glows; in *need* "To stay dry in the rain, we need a raincoat. Tap the glowing one!"; in *name* "This is the penny: copper brown. Tap the glowing one!". With the model showing only the glowing control is pressable or in the Tab order; "glowing" is only ever said of a control that can be pressed. **Praise** names what the child did and uses the round's state: "One penny for each dot. Just right!", "Just enough! You checked there was a penny for every dot." vs "…with some left over!", "Yes, the penny! You spotted the copper brown.", "You thought about the job! A raincoat keeps us dry in the rain.", "One penny a day. You counted the days!"; after the model, "You watched Puff show you, then you did it yourself!". Never ability or speed (unit-tested).

## Accessibility
Pre-readers: every prompt, explanation, clue and praise is spoken and captioned. **Every option can be heard:** after the prompt (and any explanation) Budge reads the toys ("A kite." then "This tag has 4 dots.") and the things ("A raincoat.") aloud while each gets a blue ring, again after a miss for those still in play (never over other speech, never with the model showing); **press and hold** any toy, thing, bag, coin or number card for 0.5 s to hear it without choosing it (coins say how they look, number cards their number); the price tag in Penny Pay is a button that says its dots. Every control is a `<button>` with an action name and a `data-testid` ("Penny. Put it on the counter", "Pay with 3 pennies", "Take a penny back to the purse", "Coin 2: tiny, silver, ridged edge. Press to pick it up", "A place for big silver coins with a ridged edge, empty.", "The kite, 4 dots on its tag. Choose it"), with state in the name ("tried already", "picked up", "came back to try again", "This one glows: press it"). Targets ≥ 64 px everywhere (coins too: the dime is the smallest at ≥ 64 px), the top bar's Music and Sound ≥ 44 px. Results are ✓ / ✗ glyphs (a round badge hanging over the card's corner, never over its picture, tag or number; e2e-checked) and words ("not enough"), never colour alone; "tried already" is grey and ✗. Used, placed and counted things leave the Tab order (placed pennies are dashed rings in the purse); after a miss focus moves off the greyed answer to one that still works (or Ready); every board puts keyboard focus on its first usable control when it loads (e2e-checked through a whole keyboard round). Enter on a penny moves one penny and never pays; Backspace takes the last penny back. Everything works by tap and by keyboard; the sorts also by drag, with tap-tap and keyboard alternatives. Every scene has an sr-only description (the item's `a11yDescription`, which also gives the situation) and a polite live region. Reduced motion: no loops (clouds, rain, the model's halo, the empty-dot ring); pennies, the jar and the till jump to their end states; the model is a dashed gold outline. Visible text ≥ 12 px at every viewport (tags 14–16 px, number cards ≥ 26 px, bag words 15 px). The e2e sweep checks six viewports (390×844, 360×780, 915×412, 863×360, 1024×1366, 1280×800) in every form at the start, with Puff's clue, after it and with the model, in the app font and with DejaVu Sans forced (the font CI falls back to): controls on screen, ≥ 64 px and uncovered at five points, text ≥ 12 px, no badge over words, no page overflow.

## Parent card (the world's `parentDescription`)
What the world practises and how, then, as §J1.10 asks: "Real coins are a choking hazard for young children (the American Academy of Pediatrics lists coins among household choking hazards). Play with the on-screen coins, or supervise closely if you use real ones." · "These are play pennies. The US Mint made its last circulating penny in November 2025, but pennies are still legal tender and prices can still be in cents." · "Try this together: look at real coins side by side and compare their size, color and edge." · "Game numbers: real prices vary, and there is no real money or buying." (unit-tested).

## Accuracy notes and sources
- **True and taught:** coin sizes, colours and edges (M12); the penny is still legal tender after circulating production ended on 2025-11-12, and prices can still be in cents (M13); coin names and needs vs wants are kindergarten expectations in one state's standards (TEKS K.4, K.9(D), M17); saving as planning and self-control for ages 3–5 (CFPB building blocks, M10); coins are a household choking hazard (M19).
- **Game numbers:** every price, purse and jar is a game number; tags are dots with a numeral and no money symbol. Toy size is never linked to price.
- **Not claimed:** no efficacy claims; no real prices; no brands, products, shops or banks.
- **US English** throughout (color, flashlight, bandage, rain boots, pajamas; unit-tested against common UK spellings).
- Sources (from `docs/curriculum/money.md` §J6, accessed 2026-12-25 by the plan's author; this build could not re-fetch them, because usmint.gov is not reachable from this session, so the figures are as the plan records them):
  - M10 CFPB, youth financial education, "Learn" (building blocks; ages 3–5; modified 2024-12-12), https://www.consumerfinance.gov/consumer-tools/educator-tools/youth-financial-education/learn/
  - M11 Jump$tart Coalition, "Presentation on New Standards 2021", https://www.jumpstart.org/wp-content/uploads/2023/04/Presentation-on-New-Standards-2021.pdf
  - M12 US Mint, "Coin Specifications" (diameters, edges), https://usmint.gov/learn/coin-specifications
  - M13 US Mint press release, 2025-11-12, final production of the circulating one-cent coin ("the penny remains legal tender"), https://www.usmint.gov/news/press-releases/united-states-mint-hosts-historic-ceremonial-strike-for-final-production-of-the-circulating-one-cent-coin
  - M14 18 U.S.C. § 504; M15 18 U.S.C. § 489; M16 15 U.S.C. § 2101 (Hobby Protection Act) (Cornell LII), as listed in §J6
  - M17 Texas TEKS mathematics, kindergarten, 19 TAC § 111.2(b)(4), (b)(9) (Cornell LII), https://www.law.cornell.edu/regulations/texas/19-Tex-Admin-Code-SS-111-2
  - M19 American Academy of Pediatrics, HealthyChildren.org, "Choking Prevention" (coins among household choking hazards; updated 2026-02-27), https://healthychildren.org/English/health-issues/injuries-emergencies/Pages/Choking-Prevention.aspx

## Review flags (publication waits for these; building can proceed)
- **Shared files (main agent):** library `money` ages `[7, 14]` → `[3, 14]` (until then `checkRegistry` reports "world pretend-shop: ages 3–5 must sit inside library money ages 7–14", so the global registry tests that expect no problems fail); the path stays `live: false, soon: true` until the journey is complete; the e2e LIVE/FOG lists; the Market Square island art (a trail stop for this world); a DECISIONS entry when the journey goes live. Touched here: `src/analytics/schema.ts` (one `EXERCISE_PREFIX` line, `ps`).
- **Legal counsel:** how closely the house coins may resemble US coins (true relative sizes, colours and edges, original emblems, no numeral on the emblem face) under 18 U.S.C. § 489 and the Hobby Protection Act (M15, M16); any physical merchandise showing the sticker's penny is reviewed separately.
- **An early-years reviewer, for all of Pretend Shop:** coin identification at 3–4 (the emblem art may not transfer to real coins); the 12 situation cards and fun extras (nothing that reads as a need, no shaming; e.g. whether a pillow is "needed" to sleep and a teddy is not); the saving-jar counting; the choking-hazard card's wording; keeping the penny after the end of production (recommendation: keep it as the 1¢ counting unit and re-check yearly).
- **Family-sensitivity check:** no scene shows going without; fun extras are never "bad"; what a friend can't buy today is shown as "not enough pennies", never as a lack.
- **Playtest hypotheses (not evidence):** whether 3-year-olds use the counter's dot places one-to-one without prompting; whether "How many more days?" is understood as counting empty spaces; whether the read-out pace suits pre-readers.
- **Re-check yearly:** the penny's status and any rounding rules for cash (M13).
