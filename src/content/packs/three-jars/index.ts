import type { ContentPack } from "../../types";

/**
 * Budge's Three Jars (ages 5–8): the second stop of the Money journey ("Learn about money with Budge", Market Square).
 * Host Budge (packs/library-hosts), helper Rumble, with Puff (counts coins) and Bobbo (saves, core-math). Metadata only —
 * game code and data load lazily. Pedagogy: docs/worlds/three-jars.md; plan: docs/curriculum/money.md J2, J5.
 *
 * Skills declared here (J5): `money.coins.value`, `money.coins.count`, `money.spend.afford`, `money.save.jars` (spec,
 * ages 5–8) and `money.save.goal` (spec, ages 5–8). Reused: `money.spend.needs-wants` (pretend-shop). Topic
 * `money.coins` is library-money's; `money.spend` and `money.save` are declared in pretend-shop (the lowest-age pack).
 *
 * TEMPORARY STUBS (integration: delete this block once packs/pretend-shop is merged). Pretend Shop, built in parallel on
 * another branch, declares the topics `money.spend` and `money.save` and the skills `money.coins.identify`,
 * `money.coins.exchange`, `money.save.wait` and `money.spend.needs-wants` (the prerequisites of this world's skills, and
 * the needs skill it shares). They are declared here only so this branch's registry checks pass on their own; ids,
 * topics, ages and prerequisites match J5 exactly.
 */
const STUB_TOPICS: ContentPack["topics"] = [
  { id: "money.spend", subject: "money", title: "Spending choices", description: "Paying for things, needs and fun extras, and whether there is enough money." },
  { id: "money.save", subject: "money", title: "Saving and interest", description: "Saving a little at a time, saving goals, and Save, Spend and Share jars." },
];
const STUB_SKILLS: ContentPack["skills"] = [
  { id: "money.coins.identify", title: "Telling coins apart", topic: "money.coins", ages: [3, 6], prerequisites: [], objective: "Tell the four US coins apart by color, size and edge, and name them." },
  { id: "money.coins.exchange", title: "Paying for things", topic: "money.spend", ages: [3, 6], prerequisites: [], objective: "Give one play penny for each dot on a price tag, and tell when there are enough pennies for a toy." },
  { id: "money.save.wait", title: "Saving a little at a time", topic: "money.save", ages: [3, 6], prerequisites: [], objective: "See that saving one penny at a time fills a jar, and count the days until it is full." },
  { id: "money.spend.needs-wants", title: "Needs and fun extras", topic: "money.spend", ages: [4, 9], prerequisites: [], objective: "Pick what we need for a situation and sort needs from fun extras, with fun extras treated as fine." },
];

const pack: ContentPack = {
  id: "three-jars",
  title: "Money: Budge's Three Jars (ages 5–8)",
  topics: [...(STUB_TOPICS ?? [])],
  skills: [
    ...(STUB_SKILLS ?? []),
    {
      id: "money.coins.value",
      title: "Coin values",
      topic: "money.coins",
      ages: [5, 8],
      prerequisites: ["money.coins.identify"],
      objective: "Name the value of each US coin (penny 1¢, nickel 5¢, dime 10¢, quarter 25¢) and see that a smaller coin can be worth more.",
    },
    {
      id: "money.coins.count",
      title: "Counting coins",
      topic: "money.coins",
      ages: [5, 8],
      prerequisites: ["money.coins.value"],
      objective: "Count a collection of coins by value, skip-counting by ones, fives, tens and twenty-fives, starting with the coins worth the most.",
    },
    {
      id: "money.spend.afford",
      title: "Is there enough?",
      topic: "money.spend",
      ages: [5, 8],
      prerequisites: ["money.coins.exchange"],
      objective: "Compare the money in a jar with a price: enough with some left, exactly enough or not enough, and how much more is needed.",
    },
    {
      id: "money.save.jars",
      title: "Save, spend, share",
      topic: "money.save",
      ages: [5, 8],
      prerequisites: ["money.coins.value"],
      objective: "Split money into Save, Spend and Share jars by a picture plan, in halves and in unequal parts.",
    },
    {
      id: "money.save.goal",
      title: "Saving for a goal",
      topic: "money.save",
      ages: [5, 8],
      prerequisites: ["money.save.wait"],
      objective: "Count the weeks to a saving goal on a chart when the same amount is saved each week, including a head start, and compare two savers.",
    },
  ],
  worlds: [
    {
      id: "three-jars",
      subject: "money",
      topic: "money.save",
      skills: ["money.coins.value", "money.coins.count", "money.spend.afford", "money.spend.needs-wants", "money.save.jars", "money.save.goal"],
      ages: [5, 8],
      maxLevel: 16,
      title: "Budge's Three Jars",
      gameType: "money game",
      blurb: "Help Bobbo count his coins and fill his Save, Spend and Share jars with Budge!",
      parentDescription:
        "Bobbo helped at a market stand and earned some coins, and Budge gives him three jars: Save, Spend and Share. Six small games for 5- to 8-year-olds: tell what each US coin is worth (the small dime is worth more than the bigger nickel); count a jar of coins by value, starting with the coins worth the most; check whether there is enough money for a toy, exactly enough or not enough, and how much more is needed; sort what a trip needs from fun extras (fun extras are fine, they just come after the needs); split coins into Save, Spend and Share jars by a picture plan; and count the weeks on a chart until Bobbo can buy his kite. The coins are drawn with the real coins' relative sizes, colors and edges, but with our own pictures, so compare them with real coins together. Everything is spoken and captioned, and nothing is timed; a wrong answer brings a hint about that mistake, and a second shows the answer. Game numbers: real prices and allowances vary. No real money, purchases or product recommendations.",
      characters: ["budge", "rumble", "puff", "bobbo"],
      load: () => import("../../../games/three-jars/ThreeJars"),
      loadDefinition: () => import("../../../games/three-jars/definition").then((m) => m.threeJars),
      voice: "src/games/three-jars/voice.json",
    },
  ],
};

export default pack;
