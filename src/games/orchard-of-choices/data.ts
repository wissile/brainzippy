import type { Kind } from "./logic";

/**
 * Budge's Orchard of Choices — authored data (DATA only; reviewed by a human before publication, see
 * docs/worlds/orchard-of-choices.md "Review flags"). Nothing here is random at play time: every season is pre-written,
 * and the generator only deals these stories, items and phrases out without repeats.
 */

// ---------------------------------------------------------------- orchard stories (10 seasons, baskets per plot)

export interface Story {
  /** Shown as "Story {n}". */
  n: number;
  pear: readonly number[];
  apple: readonly number[];
  cherry: readonly number[];
  /** The frost season (0-based) and the kind it hits hard, or null. */
  frost: number | null;
  hit: Kind | null;
}
/**
 * 18 stories (spec ≥ 16), 8 with a frost (spec ≥ 6). Steady Pear grows a little almost every season (a 1-basket dip in
 * 4 stories, so no tree is a sure thing); Middle Apple grows moderately with 1–3 dips; Bumpy Cherry swings widely with 2–4 losing seasons. Bumpy Cherry ends with the
 * highest total in 11 stories and BELOW Steady Pear in 5 (stories 8, 10, 14, 16 and 18), so "the bumpiest wins" is not
 * always true either (unit-tested). Totals differ by at least 3 baskets and ups-and-downs gaps by at least 3.
 */
export const STORIES: readonly Story[] = [
  { n: 1, pear: [3, 4, 2, 4, 2, 2, 3, 4, 2, 4], apple: [6, 4, -3, 6, 7, 7, 2, 5, 6, 4], cherry: [14, 6, 7, 9, 11, 8, -6, -5, 12, 13], frost: null, hit: null },
  { n: 2, pear: [3, 3, 3, 3, 3, -1, 4, 4, 3, 3], apple: [3, -2, 7, 2, 4, -1, 7, 7, 4, 7], cherry: [12, 11, 5, 12, -4, -3, 14, 13, -8, -2], frost: null, hit: null },
  { n: 3, pear: [4, 2, 2, 4, 4, 4, 4, 2, 4, 4], apple: [3, -3, 4, 4, -3, 7, -3, 6, 5, 2], cherry: [9, 11, 6, 10, 9, -2, 12, -7, 14, 9], frost: null, hit: null },
  { n: 4, pear: [4, 4, 3, 4, 3, 3, 4, 4, 2, 2], apple: [-3, 4, 2, -1, 5, 6, 6, 5, 2, 4], cherry: [9, 9, -4, -7, 9, 5, 9, 14, 12, 7], frost: null, hit: null },
  { n: 5, pear: [4, 2, -1, 2, 4, 4, 3, 4, 2, 2], apple: [5, 4, 5, 2, 7, 7, 4, -2, 4, 4], cherry: [13, 9, 9, 10, 14, 6, 12, -5, -3, -8], frost: null, hit: null },
  { n: 6, pear: [3, 4, 4, 2, 4, 4, 4, 2, 2, 2], apple: [-2, 4, 3, 5, 4, 4, 3, 6, 2, 6], cherry: [12, -6, 14, 13, -4, 9, 14, 5, 6, 12], frost: null, hit: null },
  { n: 7, pear: [4, 2, 2, 2, 2, 4, 3, 2, 3, 3], apple: [4, 4, 3, -2, 2, 7, 5, 4, 6, -2], cherry: [11, -4, 7, -8, 8, 12, 8, -7, 14, 11], frost: null, hit: null },
  { n: 8, pear: [3, 3, 3, 4, 3, 2, 2, 4, 3, 4], apple: [5, 5, 4, -2, -2, 6, 5, -3, 3, 4], cherry: [-8, -6, -6, 5, 9, 7, 5, 7, 11, -8], frost: null, hit: null },
  { n: 9, pear: [2, 4, 2, 2, 3, 2, 4, 3, -1, 2], apple: [5, 5, 7, 4, 6, 2, -1, 5, 2, 5], cherry: [6, 6, -2, 9, 9, 5, 12, -6, 5, -8], frost: null, hit: null },
  { n: 10, pear: [3, 3, 4, 3, 3, 2, 4, 3, 4, 3], apple: [6, 2, 4, -1, -2, 6, 2, 2, 4, 2], cherry: [-3, 14, 6, 6, -5, -6, 6, 10, -5, 5], frost: null, hit: null },
  { n: 11, pear: [4, 3, 3, 4, 3, 3, 3, 4, 3, 3], apple: [4, 2, 6, 5, -2, -2, 6, 2, 2, 7], cherry: [12, 13, -7, 8, -15, 8, 14, -8, 11, 12], frost: 4, hit: "cherry" },
  { n: 12, pear: [2, 4, 3, 2, 2, 4, 4, 3, 3, 2], apple: [4, 5, 4, 4, 7, 7, 5, -3, 5, -1], cherry: [5, 10, -3, -3, 12, 14, 11, -14, 12, 11], frost: 7, hit: "cherry" },
  { n: 13, pear: [2, 4, 3, 3, -1, 4, 4, 4, 3, 2], apple: [6, 2, 3, 3, -1, 5, 4, 2, -3, 2], cherry: [13, -7, 14, -7, 10, 7, 11, -5, -15, 13], frost: 8, hit: "cherry" },
  { n: 14, pear: [2, 4, 4, 2, 4, 4, 3, 2, 4, 3], apple: [4, -3, 4, -1, 5, 4, 3, 7, 2, -3], cherry: [5, 11, 7, -15, -7, 11, -3, 10, 8, -2], frost: 3, hit: "cherry" },
  { n: 15, pear: [4, 2, 2, 3, 2, 4, 4, 4, 4, 3], apple: [5, 6, 3, 7, -1, 7, 4, 4, -3, 7], cherry: [14, 6, 6, 14, -15, -4, 14, 8, -2, -6], frost: 4, hit: "cherry" },
  { n: 16, pear: [3, 2, 2, 2, 4, 3, 3, 4, 4, 4], apple: [-3, 2, 5, 2, -3, 3, -3, 7, 5, 4], cherry: [14, 12, 5, 11, -5, 6, -13, 6, -7, -5], frost: 6, hit: "cherry" },
  { n: 17, pear: [4, 3, 2, 2, 4, 4, 3, 2, 2, 3], apple: [2, 4, 7, 4, 7, 3, 5, -8, 7, 3], cherry: [-6, 9, 14, 14, 6, -8, 5, -4, 7, 13], frost: 7, hit: "apple" },
  { n: 18, pear: [4, 3, 4, 2, 4, 2, 4, 3, 3, 3], apple: [3, 5, -2, -7, 4, 6, -3, 3, 3, 4], cherry: [-8, 7, -8, -2, 7, 5, -4, 13, 5, 14], frost: 3, hit: "apple" },
];
export const seasonsOf = (s: Story): Readonly<Record<Kind, readonly number[]>> => ({ pear: s.pear, apple: s.apple, cherry: s.cherry });

// ---------------------------------------------------------------- credit record items (concept; CFPB M9)

export interface ConceptItem {
  q: string;
  /** Future items only: which stories the wording fits (the generator shows a story that makes the question true). */
  fit?: "cherryTop" | "appleTop" | "pearTop" | "frost" | "noFrost" | "any";
  /** The right option first in data (the generator shuffles); each wrong option names its diagnosed hint key. */
  right: string;
  wrong: readonly { text: string; hint: string }[];
}
/**
 * Twelve items, framed as "when you're an adult" where it matters (two on the cost of borrowing: lenders use scores
 * "to set your interest rate", M9). Checked against the CFPB's "What is a credit score?"
 * ("a prediction of your credit behavior, such as how likely you are to pay back a loan on time", based on your credit
 * reports; bill-paying history is one factor; M9). No scoring company, score numbers or real lenders appear.
 */
export const RECORD_ITEMS: readonly ConceptItem[] = [
  { q: "What does a credit score try to predict?", right: "How likely someone is to pay back on time", wrong: [{ text: "How much money they have saved", hint: "score" }, { text: "How many things they have bought", hint: "score" }] },
  { q: "Which habit builds a good credit record?", right: "Paying bills on time, every month", wrong: [{ text: "Paying late, then paying extra later", hint: "habit" }, { text: "Borrowing as much as a lender offers", hint: "afford" }] },
  { q: "What does a credit record show?", right: "How someone has paid back what they borrowed", wrong: [{ text: "How much someone earns each month", hint: "report" }, { text: "What someone likes to buy", hint: "report" }] },
  { q: "When you're an adult, what can a late payment on a loan do?", right: "Count against your credit record", wrong: [{ text: "Nothing, once it is paid", hint: "habit" }, { text: "Make the loan cost less", hint: "habit" }] },
  { q: "Who might look at a credit record before lending money?", right: "A lender deciding whether to lend", wrong: [{ text: "Nobody: credit records are never used", hint: "report" }, { text: "Only the person's friends", hint: "report" }] },
  { q: "Why does a lender care about a credit score?", right: "It helps them guess whether a loan will be paid back", wrong: [{ text: "It shows how much is in the borrower's savings", hint: "score" }, { text: "It shows where the borrower likes to shop", hint: "score" }] },
  { q: "Which of these is part of a credit record?", right: "Whether bills were paid on time", wrong: [{ text: "A person's school grades", hint: "report" }, { text: "A list of a person's friends", hint: "report" }] },
  { q: "Budge's cousin made every loan payment on time for two years. What does her credit record show?", right: "A history of paying on time", wrong: [{ text: "Nothing: on-time payments aren't recorded", hint: "habit" }, { text: "How much she has in savings", hint: "report" }] },
  { q: "Is a credit score a measure of how good a person is?", right: "No: it's a prediction about paying back what is borrowed", wrong: [{ text: "Yes: a higher score means a better person", hint: "score" }, { text: "Yes: it measures how rich someone is", hint: "score" }] },
  { q: "Which choice helps keep a good credit record?", right: "Borrowing only what you can pay back on time", wrong: [{ text: "Borrowing the most a lender will give", hint: "afford" }, { text: "Missing a payment and paying it next year", hint: "habit" }] },
  { q: "When you're an adult, how can a record of paying on time help?", right: "Lenders may offer a lower interest rate", wrong: [{ text: "Borrowing becomes free", hint: "rate" }, { text: "You never need to pay back", hint: "rate" }] },
  { q: "Two adults borrow the same amount. One has a record of late payments. What might happen?", right: "That borrower may be offered a higher interest rate", wrong: [{ text: "Both always pay exactly the same", hint: "rate" }, { text: "The late payer pays less", hint: "rate" }] },
];

/** Concept pools (each dealt without repeats in a round). Future items name a story they fit. */
export const FUTURE_ITEMS: readonly ConceptItem[] = [
  { fit: "cherryTop", q: "Bumpy Cherry grew the most in these ten seasons. Will it grow the most in the next ten?", right: "Not necessarily: past seasons don't promise future ones", wrong: [{ text: "Yes, always: it grew the most before", hint: "past" }, { text: "No, never: it had bad seasons", hint: "past" }] },
  { fit: "appleTop", q: "Middle Apple ended highest in this story. Does that promise it will end highest next time?", right: "No: the next ten seasons could go differently", wrong: [{ text: "Yes: it won this time, so it will win again", hint: "past" }, { text: "Yes, if Budge plants more apples", hint: "past" }] },
  { fit: "pearTop", q: "Steady Pear ended highest in this story. Should Budge expect Pear to end highest every time?", right: "No: past seasons don't promise future ones", wrong: [{ text: "Yes: steady always wins", hint: "past" }, { text: "Yes: Cherry will always end lowest", hint: "past" }] },
  { fit: "frost", q: "A frost came in this story. Will a frost come in the same season next time?", right: "Not necessarily: a past frost doesn't tell us when the next one comes", wrong: [{ text: "Yes: frosts always come back in the same season", hint: "past" }, { text: "No: a frost can never happen twice", hint: "past" }] },
  { fit: "any", q: "Bumpy Cherry lost baskets in some seasons here. Will it lose in those same seasons next time?", right: "Not necessarily: past seasons don't promise future ones", wrong: [{ text: "Yes: it will lose in exactly those seasons", hint: "past" }, { text: "No: it can never lose again", hint: "past" }] },
  { fit: "any", q: "Bobbo says, \"Steady Pear never had a big loss here, so it never will.\" Is he right?", right: "No: one story can't promise the future", wrong: [{ text: "Yes: what happened before always happens again", hint: "past" }, { text: "Yes: steady trees can't have bad seasons", hint: "past" }] },
  { fit: "cherryTop", q: "Cherry had the highest total here. Is planting only Cherry a sure way to the most fruit?", right: "No: its bad seasons could hit harder next time", wrong: [{ text: "Yes: it will have the highest total again", hint: "past" }, { text: "Yes: bumpy trees always win in the end", hint: "past" }] },
  { fit: "noFrost", q: "There was no frost in this story. Does that promise no frost next time?", right: "No: this story can't promise the next ten seasons", wrong: [{ text: "Yes: no frost before means no frost later", hint: "past" }, { text: "Yes, if the orchard stays the same", hint: "past" }] },
];
export const WHY_ITEMS: readonly ConceptItem[] = [
  { q: "Why does planting a mix of trees help?", right: "If one kind has a bad season, the others can still grow", wrong: [{ text: "A mix always grows the most", hint: "mix" }, { text: "A mix can never lose", hint: "mix" }] },
  { q: "What does spreading plots across three kinds of tree do?", right: "It lowers the damage from one bad season", wrong: [{ text: "It means the orchard can't have a bad season", hint: "mix" }, { text: "It makes every season the best season", hint: "mix" }] },
  { q: "A frost hits Bumpy Cherry hard. Why does a mixed orchard still have some fruit?", right: "Its Pear and Apple plots can still grow", wrong: [{ text: "Mixed orchards never get frost", hint: "mix" }, { text: "Cherry trees grow back the same day", hint: "basket" }] },
  { q: "Is a mixed orchard sure to beat a one-kind orchard every time?", right: "No: a mix lowers the damage, but it doesn't always grow the most", wrong: [{ text: "Yes: a mix always grows the most", hint: "mix" }, { text: "Yes: a mix can never lose", hint: "mix" }] },
  { q: "Rumble's orchard is all one kind. What is the risk?", right: "One bad season for that kind hits every plot", wrong: [{ text: "There's no risk with one kind", hint: "basket" }, { text: "One kind always grows the most", hint: "basket" }] },
  { q: "Budge's mix lost baskets in one season. Did spreading out fail?", right: "No: a mix can still lose; it lowers the damage, not all risk", wrong: [{ text: "Yes: a mix should never lose", hint: "mix" }, { text: "Yes: she should plant only one kind", hint: "basket" }] },
  { q: "Why might Budge keep some Cherry in her mix?", right: "Cherry can grow a lot, and the other trees soften its bad seasons", wrong: [{ text: "Cherry never has bad seasons", hint: "mix" }, { text: "Cherry is a sure thing", hint: "mix" }] },
  { q: "What does \"don't put all your eggs in one basket\" mean for the orchard?", right: "Plant more than one kind, so one bad season can't hit every plot", wrong: [{ text: "Plant only the tree that grew most last time", hint: "basket" }, { text: "Don't plant any trees at all", hint: "basket" }] },
];
export const WASTED_ITEMS: readonly ConceptItem[] = [
  { q: "No shelter broke this year. Was the club's premium wasted?", right: "No: every family was protected all year", wrong: [{ text: "Yes: it bought nothing", hint: "wasted" }, { text: "Yes: only families with damage should pay", hint: "wasted" }] },
  { q: "The storms missed the village this year. Should the families ask for their premiums back?", right: "No: the premium paid for protection all year", wrong: [{ text: "Yes: nothing happened, so it was wasted", hint: "wasted" }, { text: "Yes: only the families with damage should pay", hint: "wasted" }] },
  { q: "Budge paid her premium and her shelter was fine all year. What did her premium pay for?", right: "Protection, if a storm had come", wrong: [{ text: "Nothing at all", hint: "wasted" }, { text: "A new shelter for Budge", hint: "wasted" }] },
  { q: "Why does each family pay a small premium every year, even in calm years?", right: "So the club can pay in the rare years when storms break shelters", wrong: [{ text: "To buy each family a gift", hint: "wasted" }, { text: "Because only calm years cost money", hint: "wasted" }] },
  { q: "Rumble's shelter broke and the club paid. Did the families with no damage waste their premiums?", right: "No: everyone shared the risk, so no one paid a big cost alone", wrong: [{ text: "Yes: only Rumble got anything", hint: "wasted" }, { text: "Yes: they should get their money back", hint: "wasted" }] },
  { q: "Why join the Umbrella Club before a storm, not after?", right: "The club covers members who joined before the storm", wrong: [{ text: "You can join after a storm and still be paid for it", hint: "before" }, { text: "Storms never break members' shelters", hint: "wasted" }] },
];
/** "What should Budge do?" (Too-Good Offer · act): the three options rotate wording and order. */
export const ACT_ITEMS: readonly { q: string; right: string; reply: string; test: string }[] = [
  { q: "A message promises a guaranteed big harvest. What should Budge do?", right: "Don't reply or pay. Show a trusted adult", reply: "Reply and ask for proof", test: "Pay a little to test it" },
  { q: "A message says Budge must decide today. What should Budge do?", right: "Stop, don't answer, and tell a trusted adult", reply: "Ask for more time", test: "Join with just a few coins" },
  { q: "A message says to keep a deal secret. What should Budge do?", right: "Tell a trusted adult and don't reply", reply: "Reply to check it's real", test: "Try it once with a little money" },
  { q: "A message says everyone in the village has joined a harvest deal. What should Budge do?", right: "Don't reply. Tell a trusted adult", reply: "Reply to ask who has joined", test: "Join so she doesn't miss out" },
  { q: "Someone Budge has never met offers her a special deal. What should Budge do?", right: "Don't answer or share details. Show a trusted adult", reply: "Answer to find out more", test: "Send a little money to see if it's real" },
  { q: "A message asks Budge to pay with a gift card. What should Budge do?", right: "Don't pay or reply. Tell a trusted adult", reply: "Ask if a different card would do", test: "Pay a little first to check" },
];
/** The red-flag phrase each "act" item shows on Budge's notice board (index into FLAG_PHRASES). */
export const ACT_PHRASE: readonly number[] = [6, 2, 4, 3, 7, 5];

// ---------------------------------------------------------------- Too-Good Offer phrases (investor.gov red flags, M21)

/**
 * Red-flag phrases follow investor.gov's list (guaranteed high returns with little or no risk; pressure to act now;
 * "everyone's joining"; a stranger making contact out of nowhere; unusual ways to pay) plus the cyber library's
 * "keep it secret". Neutral phrases are plainly ordinary. Child-safety rules (spec J4.3e): no phrase says how a scheme
 * works, how to contact anyone or how to pay; no links, numbers to call or handles; no real payment brand or
 * cryptocurrency; the learner never types; the only actions taught are don't reply, don't pay, don't share details,
 * and tell a trusted adult.
 */
export const FLAG_PHRASES: readonly { text: string; kind: "promise" | "rush" | "crowd" | "stranger" | "pay" | "secret" }[] = [
  { text: "Guaranteed to double your savings!", kind: "promise" },
  { text: "No risk at all, I promise.", kind: "promise" },
  { text: "Only today. Decide right now!", kind: "rush" },
  { text: "Everyone's joining. Don't miss out!", kind: "crowd" },
  { text: "Keep this a secret, even from your family.", kind: "secret" },
  { text: "Pay with a gift card to join.", kind: "pay" },
  { text: "Guaranteed 50% more harvest every month!", kind: "promise" },
  { text: "We've never met, but I picked you for a special deal.", kind: "stranger" },
  { text: "Act fast before it's gone!", kind: "rush" },
  { text: "Your money will grow with zero chance of loss.", kind: "promise" },
  { text: "Don't ask anyone else about this.", kind: "secret" },
  { text: "Send your savings to someone you've never met.", kind: "pay" },
];
export const NEUTRAL_PHRASES: readonly string[] = [
  "Hi Budge!",
  "The orchard club meets on Tuesday.",
  "Our pears are nearly ripe.",
  "The weather was sunny this week.",
  "We planted two new rows of trees.",
  "Thanks for the apple pie recipe.",
  "The village market opens at nine.",
  "The cherry blossoms are out.",
  "I hope your week is going well.",
  "Our fence needs a new coat of paint.",
  "The pond is full after the rain.",
  "The bees are busy in the clover.",
];
/** The finale's offer row: a stranger's "guaranteed 50 % harvest" (three wordings). */
export const PLAN_OFFERS: readonly string[] = [
  "A stranger's message: “Guaranteed 50% more harvest every month! Only today!”",
  "A stranger's message: “Double your orchard fund, no risk. Keep it secret!”",
  "A stranger's message: “Everyone's joining my sure-thing harvest plan. Don't miss out!”",
];
