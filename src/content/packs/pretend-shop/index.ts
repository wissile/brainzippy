import type { ContentPack } from "../../types";

/**
 * Budge's Pretend Shop (ages 3–5): the first stop of the Money journey ("Learn about money with Budge", Market Square).
 * Host Budge (packs/library-hosts), helper Puff, customers Bobbo, Zuzu, Gloop, Hoot and Rumble (core-math). Metadata
 * only. Pedagogy: docs/worlds/pretend-shop.md; spec: docs/curriculum/money.md §J1 (registry plan §J5).
 *
 * Declared here (§J5: each topic and skill once, in the lowest-age pack that uses it):
 *  - topics `money.spend` "Spending choices" and `money.save` "Saving and interest";
 *  - skills `money.coins.identify`, `money.coins.exchange`, `money.save.wait` and `money.spend.needs-wants`
 *    (Three Jars lists the last again without redeclaring it).
 * Reused, not redeclared: topic `money.coins` (library-money).
 * No prerequisites: this is the journey's first stop, so the daily planner never locks it.
 *
 * Integration (main agent): library `money` is ages 7–14 until §J5 widens it to 3–14; until then checkRegistry reports
 * "world pretend-shop: ages 3–5 must sit inside library money ages 7–14".
 */
const pack: ContentPack = {
  id: "pretend-shop",
  title: "Money: Budge's Pretend Shop (ages 3–5)",
  topics: [
    { id: "money.spend", subject: "money", title: "Spending choices", description: "Paying for things, telling when there is enough, needs and fun extras, and comparing prices." },
    { id: "money.save", subject: "money", title: "Saving and interest", description: "Saving a little at a time, saving goals, save-spend-share jars, and later simple and compound interest and banks." },
  ],
  skills: [
    {
      id: "money.coins.identify",
      title: "Telling coins apart",
      topic: "money.coins",
      ages: [3, 6],
      prerequisites: [],
      objective: "Tell the four US coins apart by color, size and edge, and name the penny, nickel, dime and quarter.",
    },
    {
      id: "money.coins.exchange",
      title: "Paying for things",
      topic: "money.spend",
      ages: [3, 6],
      prerequisites: [],
      objective: "Give one play penny for each dot on a price tag, count a small set of pennies, and tell when there are enough pennies for a toy.",
    },
    {
      id: "money.save.wait",
      title: "Saving a little at a time",
      topic: "money.save",
      ages: [3, 6],
      prerequisites: [],
      objective: "See that saving one penny each day fills a jar, and count the days until it is full.",
    },
    {
      id: "money.spend.needs-wants",
      title: "Needs and fun extras",
      topic: "money.spend",
      ages: [4, 9],
      prerequisites: [],
      objective: "Pick what we need for a situation, and sort needs from fun extras, knowing that fun extras are fine too.",
    },
  ],
  worlds: [
    {
      id: "pretend-shop",
      subject: "money",
      topic: "money.spend",
      skills: ["money.coins.exchange", "money.coins.identify", "money.save.wait", "money.spend.needs-wants"],
      ages: [3, 5],
      maxLevel: 7,
      title: "Budge's Pretend Shop",
      gameType: "early money game",
      blurb: "Help Budge run her pretend toy shop, one penny for each dot!",
      parentDescription:
        "Budge opens a pretend toy shop on Market Square, and every toy has a price tag with dots. Small games for 3- to 5-year-olds: pay one play penny for each dot; tell which toy a friend has enough pennies for; sort and name the four US coins by color, size and edge (the on-screen coins are original designs drawn at their real relative sizes, not copies of real coins); count the days until a saving jar is full; and pick what we need for a situation, with fun extras treated as fine. Each round ends with Closing Time, counting the pennies from the cash register. Everything is spoken and picture-based, nothing is timed, and a wrong answer gets a clue, then a worked answer. Game numbers: real prices vary, and there is no real money or buying. " +
        "Real coins are a choking hazard for young children (the American Academy of Pediatrics lists coins among household choking hazards). Play with the on-screen coins, or supervise closely if you use real ones. " +
        "These are play pennies. The US Mint made its last circulating penny in November 2025, but pennies are still legal tender and prices can still be in cents. " +
        "Try this together: look at real coins side by side and compare their size, color and edge; a grown-up holds the coins and puts them away afterwards.",
      characters: ["budge", "puff", "bobbo", "zuzu", "gloop", "hoot", "rumble"],
      load: () => import("../../../games/pretend-shop/PretendShop"),
      loadDefinition: () => import("../../../games/pretend-shop/definition").then((m) => m.pretendShop),
      voice: "src/games/pretend-shop/voice.json",
    },
  ],
};

export default pack;
