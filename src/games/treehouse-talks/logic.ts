import type { Exercise } from "../../engine/types";
import type { Friend } from "./bank";

/**
 * Snug's Treehouse Talks — pure logic shared by the generator, hints, boards and tests (no React).
 * Inner games and their modes (each item's mode is `params.m`, an index into MODES):
 *   istate   I-Statement Builder   calm · pick · build                 (sel.talk.i-statement)
 *   back     Say It Back           back                                (sel.talk.listen)
 *   talk     Talk-It-Out Steps     next · order                        (sel.conflict.steps)
 *   fair     Fair Idea             fair                                (sel.conflict.steps)
 *   stuck    Stuck Board           stuck · plan                        (sel.persist.strategy)
 *   cross    Crossroads            who · when                          (sel.decide.consequence)
 *   council  the finale            opening (levels 0–3) · council (4+) (sel.talk.i-statement / sel.conflict.steps)
 */
export const MODES = ["calm", "pick", "build", "back", "next", "order", "fair", "stuck", "plan", "who", "when", "opening", "council"] as const;
export type Mode = (typeof MODES)[number];
export type Game = "istate" | "back" | "talk" | "fair" | "stuck" | "cross" | "council";
export const GAME_OF: Record<Mode, Game> = {
  calm: "istate", pick: "istate", build: "istate", back: "back", next: "talk", order: "talk", fair: "fair",
  stuck: "stuck", plan: "stuck", who: "cross", when: "cross", opening: "council", council: "council",
};
export const GAME_TITLE: Record<Game, string> = {
  istate: "I-Statement Builder", back: "Say It Back", talk: "Talk-It-Out Steps", fair: "Fair Idea", stuck: "Stuck Board", cross: "Crossroads", council: "Treehouse Council",
};
/** The tab's second line: what this form asks (never the answer). */
export const MODE_SUB: Record<Mode, string> = {
  calm: "Calm and clear", pick: "Say it without blaming", build: "Build it in three parts", back: "Show you heard",
  next: "The next step", order: "Steps in order", fair: "Meet both needs", stuck: "Try a new way", plan: "Plan the steps",
  who: "Who it affects", when: "Now or later", opening: "Council opening", council: "Council decision",
};
export const p = (ex: Pick<Exercise, "params">, k: string, d = 0) => ex.params?.[k] ?? d;
export const modeOf = (ex: Pick<Exercise, "params">): Mode => MODES[p(ex, "m")] ?? "pick";
export const gameOf = (ex: Pick<Exercise, "params">): Game => GAME_OF[modeOf(ex)];

/** The Council poster (a common classroom model, J6.2 item 8; flagged for the SEL reviewer). */
export const POSTER: readonly { n: number; label: string; short: string }[] = [
  { n: 1, label: "Cool down", short: "Cool down" },
  { n: 2, label: "Say what you need", short: "Say needs" },
  { n: 3, label: "Say back what you heard", short: "Say back" },
  { n: 4, label: "Think of ideas together", short: "Ideas" },
  { n: 5, label: "Choose a fair idea and try it", short: "Choose" },
];

/** The builder's three labelled slots. */
export const SLOTS = ["I feel…", "when…", "I'd like…"] as const;

/** Crossroads bins. */
export const WHO_BINS = ["self", "others"] as const;
export const WHEN_BINS = ["now", "later"] as const;
export const WHEN_LABEL: Record<(typeof WHEN_BINS)[number], string> = { now: "Now (today)", later: "Later (another day)" };

/** Object kinds: the friend a line names ({one}), or a pair ({one} and {many}). The prompt icon never shows them. */
export const kindOf = (f: Friend) => `tt-${f}`;
export const pairKind = (a: Friend, b: Friend) => `tt-pair-${a}-${b}`;

/** Which needs an idea meets (Fair Idea and the Council): "a", "b", both, or none. */
export type Meets = "both" | "a" | "b" | "none";
export const meetsList = (m: Meets): ("a" | "b")[] => (m === "both" ? ["a", "b"] : m === "none" ? [] : [m]);
/** The needs solver: accepted = every idea that meets every need. */
export const acceptedIdeas = (ideas: readonly { id: string; meets: Meets }[]): string[] => ideas.filter((i) => meetsList(i.meets).length === 2).map((i) => i.id);

/** Words in a line (for the length rules). */
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
