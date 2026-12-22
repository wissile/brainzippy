/**
 * Brix's Playground Build — the world's data and its checkers. PURE (no React, no DOM): the generator, the boards,
 * the hints and the unit tests all read the same tables, so what is drawn, what is said and what is right agree.
 *
 *  - PROBLEMS: 15 playground scenes, each with one problem (Wish List) and one fix (Test Day, levels 0–1).
 *  - PROJECTS: 6 things to build. A plan is a set of countable, drawn attributes; a rule is a predicate over one
 *    attribute ("must" = criterion, "must not" / "only" = constraint). Every rule states only what a plan shows.
 *  - The seesaw: torque = weight × distance (OpenStax 9.3). Game weights are hidden from the child: a rider is 4 game
 *    units and a brick is 3. Every pick-one is solved here (`seesawRight`), with a margin of at least 1 unit.
 *  - Ramps, slides, pulleys and wheels: the ideal (frictionless) models in docs/worlds/playground-build.md.
 * All numbers are game numbers, chosen to teach a trade-off, not real engineering data.
 */

// ---------------------------------------------------------------- Wish List: the problem scenes

export type ProblemId =
  | "hot" | "seats" | "rain" | "shade" | "step" | "bucket" | "pond" | "gate"
  | "wobble" | "bar" | "steep" | "seesaw" | "mud" | "bikes" | "toys"
  | "trash" | "tunnel" | "gap" | "swingseat";
export interface Problem {
  /** The problem in a child's words (lower case; the card capitalises it). */
  phrase: string;
  /** The fix that solves it (Test Day, levels 0–1). */
  fix: FixId;
  /**
   * Things this scene draws, or problems a child could mix it up with. Two problems that share a group are never in one
   * item: a distractor card never names something drawn in the scene, and a distractor fix never also solves it.
   */
  groups: readonly string[];
  /** What the scene shows, for screen readers (only what is drawn). */
  shows: string;
}
export const PROBLEMS: Record<ProblemId, Problem> = {
  hot: { phrase: "the bench is too hot", fix: "roof", groups: ["bench", "sun", "roof"], shows: "A bench in the hot sun, with heat waves rising off it. Puff stands beside it, fanning herself." },
  seats: { phrase: "there aren't enough seats", fix: "longbench", groups: ["bench"], shows: "A short bench with two seats. Puff and Bobbo sit on it, and Rumble stands with nowhere to sit." },
  rain: { phrase: "rain fills the sandbox", fix: "cover", groups: ["sandbox", "roof"], shows: "A rain cloud over the sandbox. The sandbox is full of water." },
  shade: { phrase: "there's no shade at the sandbox", fix: "umbrella", groups: ["sandbox", "sun"], shows: "The sandbox in the hot sun, with no shade anywhere. Bobbo sits in the sand, feeling hot." },
  step: { phrase: "wagons can't get up the step", fix: "ramp", groups: ["slope", "up"], shows: "A wagon stuck at the bottom of a tall step up to the deck. Puff tugs the handle." },
  bucket: { phrase: "the bucket is too heavy to carry up", fix: "pulley", groups: ["slope", "bucket"], shows: "The treehouse up high with a ladder. Bobbo stands at the bottom with a big, heavy bucket of sand." },
  pond: { phrase: "the ball rolls into the pond", fix: "fence", groups: ["fence", "ball"], shows: "A grassy slope down to a pond. A ball floats in the pond." },
  gate: { phrase: "the gate won't stay shut", fix: "latch", groups: ["fence"], shows: "The playground gate swinging open in the wind." },
  wobble: { phrase: "the bridge wobbles", fix: "braces", groups: ["wobble"], shows: "A little bridge between two decks, with wobble lines. Bobbo holds the rail and waits." },
  bar: { phrase: "the first bar is too high", fix: "lowstep", groups: ["up"], shows: "A climbing frame whose first bar is up high. Puff stretches up but can't reach it." },
  steep: { phrase: "the slide is too steep for little ones", fix: "gentle", groups: ["slope"], shows: "A very steep slide. Bobbo peeks over the top, not sure." },
  seesaw: { phrase: "the seesaw is stuck down", fix: "crateoff", groups: ["seesaw"], shows: "A seesaw with a big crate on its right end. That end is stuck down on the ground, and the other end is up in the air." },
  mud: { phrase: "the path is muddy", fix: "stones", groups: ["path"], shows: "A path with big mud puddles and muddy footprints. Bobbo stands on the path among the puddles." },
  bikes: { phrase: "the bikes fall over", fix: "rack", groups: ["store", "fence"], shows: "Two bikes lying on their sides on the ground." },
  toys: { phrase: "the toys are all over the grass", fix: "toybox", groups: ["store", "bucket", "ball"], shows: "Balls, a sand pail and shovels scattered all over the grass." },
  trash: { phrase: "the trash can is too full", fix: "bigbin", groups: ["trash", "store"], shows: "A small trash can, so full that litter spills out onto the grass." },
  tunnel: { phrase: "the tunnel is too dark", fix: "windows", groups: ["tunnel"], shows: "A long tube tunnel, dark inside. Puff looks in from one end." },
  gap: { phrase: "the fence has a gap", fix: "board", groups: ["fence"], shows: "The playground fence with one board missing, leaving a gap." },
  swingseat: { phrase: "a swing seat is broken", fix: "newseat", groups: ["swing"], shows: "A swing frame. One swing is fine; the other seat hangs down from one chain." },
};
export const PROBLEM_IDS = Object.keys(PROBLEMS) as ProblemId[];

export type FixId =
  | "roof" | "longbench" | "cover" | "umbrella" | "ramp" | "pulley" | "fence" | "latch"
  | "braces" | "lowstep" | "gentle" | "crateoff" | "stones" | "rack" | "toybox"
  | "bigbin" | "windows" | "board" | "newseat";
/** Fix cards (Test Day, levels 0–1): the words on the card, and what it does (Brix reads them aloud). */
export const FIXES: Record<FixId, { text: string; problem: ProblemId }> = {
  roof: { text: "A shade roof", problem: "hot" },
  longbench: { text: "A longer bench", problem: "seats" },
  cover: { text: "A sandbox cover", problem: "rain" },
  umbrella: { text: "A sun umbrella", problem: "shade" },
  ramp: { text: "A ramp", problem: "step" },
  pulley: { text: "A pulley", problem: "bucket" },
  fence: { text: "A low fence", problem: "pond" },
  latch: { text: "A latch", problem: "gate" },
  braces: { text: "Strong braces", problem: "wobble" },
  lowstep: { text: "A low step", problem: "bar" },
  gentle: { text: "A gentler slide", problem: "steep" },
  crateoff: { text: "Take the crate off", problem: "seesaw" },
  stones: { text: "Stepping stones", problem: "mud" },
  rack: { text: "A bike rack", problem: "bikes" },
  toybox: { text: "A toy box", problem: "toys" },
  bigbin: { text: "A bigger trash can", problem: "trash" },
  windows: { text: "Windows in the tunnel", problem: "tunnel" },
  board: { text: "A new fence board", problem: "gap" },
  newseat: { text: "A new swing seat", problem: "swingseat" },
};
export const FIX_IDS = Object.keys(FIXES) as FixId[];
/** Two problems clash when they share a group (never in one item together). */
export const clash = (a: ProblemId, b: ProblemId): boolean => a === b || PROBLEMS[a].groups.some((g) => PROBLEMS[b].groups.includes(g));
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- projects, plans and rules

export type ProjectId = "bench" | "roof" | "bridge" | "ramp" | "cover" | "swing";
export type Kind = "seats" | "wobble" | "planks" | "back" | "shade" | "block" | "reach" | "rails" | "steep" | "rain" | "wind" | "handle" | "fit" | "baby";
/** A plan or a build: its drawn attributes (counts and yes/no), plus `fancy` (flags and trim) and `paint` (colour). */
export type Attrs = Record<string, number>;
export interface RuleDef {
  kind: Kind;
  /** The attribute the rule checks (one rule, one attribute: so a plan can break exactly the rules we choose). */
  attr: string;
  /** Values that pass and fail, given the rule's number (n = friends or swings, k = planks). */
  pass: (p: number) => readonly number[];
  fail: (p: number) => readonly number[];
  /** The rule has a number: n (at least n) or k (at most k planks). */
  param?: "n" | "k";
  /** The picture test for this rule (Plan Picker · test and weak point), or null for planks (they are counted, not tested). */
  test: string | null;
  /** Test Day: what fixing this part does, and a change to this part when it already passed (the ✗ stays elsewhere). */
  fix: { text: string; planks: number };
  other: { text: string };
  /** The part this rule is about, for "what is the weak point?" (null: not a separate part to point at). */
  part: string | null;
}
const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const PLANKS: RuleDef = {
  kind: "planks", attr: "planks", param: "k", pass: (k) => range(4, k), fail: (k) => range(k + 1, k + 2), test: null,
  fix: { text: "Use fewer planks", planks: 0 }, other: { text: "Paint the planks" }, part: "The planks",
};
export interface Project { name: string; rules: readonly RuleDef[]; base: Attrs; nRange?: readonly number[] }
/**
 * The six projects (J2.3). `base` is a plan that follows every rule; `rules` are the project's four rules (levels 2–5
 * list three of them, levels 6–7 all four). A number in a rule (n friends, k planks) comes from the item.
 */
export const PROJECTS: Record<ProjectId, Project> = {
  bench: {
    name: "bench",
    nRange: [2, 3, 4],
    base: { seats: 4, legs: 4, planks: 6, back: 1 },
    rules: [
      { kind: "seats", attr: "seats", param: "n", pass: (n) => range(n, 5), fail: (n) => [n - 1], test: "sit", fix: { text: "Add a seat", planks: 0 }, other: { text: "Paint the seats" }, part: "The seats" },
      { kind: "wobble", attr: "legs", pass: () => [4], fail: () => [2], test: "push", fix: { text: "Add 2 legs", planks: 0 }, other: { text: "Paint the legs" }, part: "The legs" },
      PLANKS,
      { kind: "back", attr: "back", pass: () => [1], fail: () => [0], test: "lean", fix: { text: "Add a back", planks: 1 }, other: { text: "Paint the back" }, part: "The back" },
    ],
  },
  roof: {
    name: "shade roof",
    base: { shades: 1, block: 0, posts: 4, planks: 6 },
    rules: [
      { kind: "shade", attr: "shades", pass: () => [1], fail: () => [0], test: "sun", fix: { text: "Move the roof over the bench", planks: 0 }, other: { text: "Paint the roof" }, part: null },
      { kind: "block", attr: "block", pass: () => [0], fail: () => [1], test: "slide", fix: { text: "Move the roof off the slide", planks: 0 }, other: { text: "Paint the roof" }, part: null },
      PLANKS,
      { kind: "wobble", attr: "posts", pass: () => [4], fail: () => [2], test: "push", fix: { text: "Add 2 posts", planks: 0 }, other: { text: "Paint the posts" }, part: "The posts" },
    ],
  },
  bridge: {
    name: "deck bridge",
    base: { reach: 1, rails: 2, braces: 2, planks: 6 },
    rules: [
      { kind: "reach", attr: "reach", pass: () => [1], fail: () => [0], test: "reach", fix: { text: "Make it longer", planks: 1 }, other: { text: "Paint the bridge" }, part: "Its length" },
      { kind: "rails", attr: "rails", pass: () => [2], fail: () => [1], test: "rail", fix: { text: "Add the other rail", planks: 0 }, other: { text: "Paint the rails" }, part: "The rails" },
      PLANKS,
      { kind: "wobble", attr: "braces", pass: () => [2], fail: () => [0], test: "push", fix: { text: "Add 2 braces", planks: 0 }, other: { text: "Paint the braces" }, part: "The braces" },
    ],
  },
  ramp: {
    name: "ramp to the deck",
    base: { reach: 1, run: 3, rail: 1, planks: 6 },
    rules: [
      { kind: "reach", attr: "reach", pass: () => [1], fail: () => [0], test: "reach", fix: { text: "Make it reach the deck", planks: 1 }, other: { text: "Paint the ramp" }, part: "Its length" },
      { kind: "steep", attr: "run", pass: () => [3, 4], fail: () => [2], test: "wagon", fix: { text: "Make it longer and gentler", planks: 1 }, other: { text: "Paint the ramp" }, part: "Its slope" },
      { kind: "rails", attr: "rail", pass: () => [1], fail: () => [0], test: "rail", fix: { text: "Add a rail", planks: 0 }, other: { text: "Paint the rail" }, part: "The rail" },
      PLANKS,
    ],
  },
  cover: {
    name: "sandbox cover",
    base: { material: 0, clips: 2, handle: 1, fits: 1, planks: 0 },
    rules: [
      // material: 0 plastic sheet (keeps rain out), 1 net (holes), 2 paper (soaks through)
      { kind: "rain", attr: "material", pass: () => [0], fail: () => [1, 2], test: "rain", fix: { text: "Use a plastic sheet", planks: 0 }, other: { text: "Paint the cover" }, part: "The sheet" },
      { kind: "wind", attr: "clips", pass: () => [2], fail: () => [0, 1], test: "wind", fix: { text: "Add clips", planks: 0 }, other: { text: "Paint the clips" }, part: "The clips" },
      { kind: "handle", attr: "handle", pass: () => [1], fail: () => [0], test: "lift", fix: { text: "Add a handle", planks: 0 }, other: { text: "Paint the handle" }, part: "The handle" },
      { kind: "fit", attr: "fits", pass: () => [1], fail: () => [0], test: "fit", fix: { text: "Make it bigger", planks: 0 }, other: { text: "Paint the cover" }, part: null },
    ],
  },
  swing: {
    name: "swing frame",
    nRange: [2, 3],
    base: { swings: 3, braces: 2, planks: 6, baby: 1 },
    rules: [
      { kind: "seats", attr: "swings", param: "n", pass: (n) => range(n, 3), fail: (n) => [n - 1], test: "swing", fix: { text: "Hang another big swing", planks: 0 }, other: { text: "Paint the swings" }, part: "The big swings" },
      { kind: "wobble", attr: "braces", pass: () => [2], fail: () => [0, 1], test: "push", fix: { text: "Add braces", planks: 0 }, other: { text: "Paint the braces" }, part: "The braces" },
      PLANKS,
      { kind: "baby", attr: "baby", pass: () => [1], fail: () => [0], test: "baby", fix: { text: "Hang a baby seat", planks: 0 }, other: { text: "Paint the baby seat" }, part: "The baby seat" },
    ],
  },
};
export const PROJECT_IDS = Object.keys(PROJECTS) as ProjectId[];
/** Projects whose list can hold the plank limit (Test Day's "start over", Plan Picker's fancy trap). */
export const PLANK_PROJECTS = PROJECT_IDS.filter((p) => PROJECTS[p].rules.some((r) => r.kind === "planks"));
export const ruleOf = (pj: ProjectId, kind: Kind): RuleDef => PROJECTS[pj].rules.find((r) => r.kind === kind)!;

/** One rule as used in an item: its kind and its number (n friends, k planks), or 0. */
export interface Rule { kind: Kind; p: number }
/** Does a plan follow a rule? (The rule checker the generator and the tests use.) */
export function follows(pj: ProjectId, plan: Attrs, rule: Rule): boolean {
  const def = ruleOf(pj, rule.kind);
  return def.pass(rule.p).includes(plan[def.attr] ?? -99);
}
export const broken = (pj: ProjectId, plan: Attrs, rules: readonly Rule[]): Kind[] => rules.filter((r) => !follows(pj, plan, r)).map((r) => r.kind);

/** The rule's words (and its voice line). */
export function ruleText(pj: ProjectId, r: Rule): string {
  const t = RULE_TEXT[pj][r.kind]!;
  return t.replace("{n}", String(r.p)).replace("{k}", String(r.p));
}
export const RULE_TEXT: Record<ProjectId, Partial<Record<Kind, string>>> = {
  bench: { seats: "Must seat {n} friends", wobble: "Must not wobble: 4 legs", planks: "No more than {k} planks", back: "Must have a back" },
  roof: { shade: "Must shade the bench", block: "Must not block the slide", planks: "No more than {k} planks", wobble: "Must not wobble: 4 posts" },
  bridge: { reach: "Must reach both decks", rails: "Must have rails on both sides", planks: "No more than {k} planks", wobble: "Must not wobble: 2 braces" },
  ramp: { reach: "Must reach the deck", steep: "Must not be too steep", rails: "Must have a rail", planks: "No more than {k} planks" },
  cover: { rain: "Must keep the rain out", wind: "Must not blow away: 2 clips", handle: "Must have a handle", fit: "Must cover the whole sandbox" },
  swing: { seats: "Must hold {n} big swings", wobble: "Must not wobble: 2 braces", planks: "No more than {k} planks", baby: "Must have a baby seat" },
};
/** The voice line of a rule (numbers are pre-rendered variants: n 2–4, k 5–9). */
export const ruleLine = (pj: ProjectId, r: Rule): { line: string; vars: Record<string, number> } => {
  const def = ruleOf(pj, r.kind);
  return { line: `pg.rule.${pj}.${r.kind}`, vars: def.param ? { [def.param]: r.p } : {} };
};
/** What a plan shows, in words (screen readers): "3 seats, 4 legs, 7 planks, a back". */
export function planWords(pj: ProjectId, a: Attrs): string {
  const bits: string[] = [];
  const yes = (v: number | undefined, y: string, n: string) => (v ? y : n);
  switch (pj) {
    case "bench":
      bits.push(`${a.seats} ${a.seats === 1 ? "seat" : "seats"}`, `${a.legs} legs`, yes(a.back, "a back", "no back"));
      break;
    case "roof":
      bits.push(yes(a.shades, "over the bench", "beside the bench, not over it"), yes(a.block, "sticking out over the top of the slide", "clear of the slide"), `${a.posts} posts`);
      break;
    case "bridge":
      bits.push(yes(a.reach, "reaches both decks", "too short: it stops before the second deck"), a.rails === 2 ? "rails on both sides" : a.rails === 1 ? "a rail on one side only" : "no rails", `${a.braces} braces`);
      break;
    case "ramp":
      bits.push(yes(a.reach, "reaches the top of the deck", "too short: it stops below the deck"), a.run === 2 ? "steep: up 1 for every 2 along" : a.run === 3 ? "up 1 for every 3 along, like Rumble's sign" : "gentle: up 1 for every 4 along", yes(a.rail, "a rail", "no rail"));
      break;
    case "cover":
      bits.push(a.material === 0 ? "a plastic sheet" : a.material === 1 ? "a net with holes" : "a paper sheet", `${a.clips} ${a.clips === 1 ? "clip" : "clips"}`, yes(a.handle, "a handle", "no handle"), yes(a.fits, "covers the whole sandbox", "too small: one corner is open"));
      break;
    case "swing":
      bits.push(`${a.swings} ${a.swings === 1 ? "big swing" : "big swings"}`, `${a.braces} ${a.braces === 1 ? "brace" : "braces"}`, yes(a.baby, "a baby seat", "no baby seat"));
      break;
  }
  if (pj !== "cover") bits.push(`${a.planks} planks`);
  if (a.fancy) bits.push("with flags and extra trim");
  return bits.join(", ");
}

/** Picture tests: the word on the test chip (and its voice line `pg.say.test.<id>`). */
export const TESTS: Record<string, string> = {
  sit: "Sit test", push: "Push test", lean: "Lean test", sun: "Sun test", slide: "Slide test", reach: "Reach test",
  rail: "Rail test", wagon: "Wagon test", rain: "Rain test", wind: "Wind test", lift: "Lift test", fit: "Fit test",
  swing: "Swing test", baby: "Baby seat test",
};

// ---------------------------------------------------------------- the seesaw (torque = weight × distance)

/** Hidden game weights: Puff and Bobbo weigh the same (4 units); a brick in a sand crate is 3 units. */
export const RIDER_W = 4;
export const BRICK_W = 3;
export type Rider = "puff" | "bobbo";
export const RIDER_NAME: Record<Rider, string> = { puff: "Puff", bobbo: "Bobbo" };
export type Side = "left" | "right";
export const other = (s: Side): Side => (s === "left" ? "right" : "left");
/** A load on a seat: its weight in game units and its seat (1 = next to the middle, 3 = the end). */
export interface Load { w: number; seat: number; side: Side }
/** The turning effect on each side (weight × distance), and which way the plank tips (margin = the difference). */
export function tip(loads: readonly Load[]): { side: Side | "level"; margin: number } {
  const t = (s: Side) => loads.filter((l) => l.side === s).reduce((n, l) => n + l.w * l.seat, 0);
  const d = t("left") - t("right");
  return { side: d > 0 ? "left" : d < 0 ? "right" : "level", margin: Math.abs(d) };
}
/**
 * The off-centre pivot: a plank 6 long, the crate (weight c) at one end, the rider (weight w) pushing at the other, the
 * log at x (1–3) from the crate. The plank's own weight P (0–1 game units) acts at its middle, 3 − x from the log on
 * the rider's side. Lifts only if it lifts for every plank weight in 0–1 (linear in P, so both ends are checked).
 * Returns the smallest margin (lift > 0, no lift < 0).
 */
export function pivotMargin(w: number, c: number, x: number): number {
  const at = (P: number) => w * (6 - x) + P * (3 - x) - c * x;
  return Math.abs(at(0)) < Math.abs(at(1)) ? at(0) : at(1);
}

// ---------------------------------------------------------------- ramps and slides

/** Every deck is 2 high. A wagon of sand is 12 game units; the ideal push up a ramp of length L is 12 × 2 ÷ L. */
export const DECK_H = 2;
export const WAGON_W = 12;
export const RAMP_LENGTHS = [3, 4, 6] as const;
export const pushFor = (len: number): number => (WAGON_W * DECK_H) / len;
/** The push meter shows hands: one hand per 2 units of push (8, 6, 4 → 4, 3, 2 hands). */
export const handsFor = (len: number): number => pushFor(len) / 2;
/**
 * Slides from the same deck height: three angles at least 10° apart. The steepest reaches the bottom first, with or
 * without friction (as long as the slide is steeper than its friction angle): t = √(2h / (g sinθ (sinθ − μ cosθ))).
 */
export const SLIDE_SETS: readonly (readonly [number, number, number])[] = [[25, 38, 52], [28, 40, 55], [24, 36, 50]];
export function slideTime(angleDeg: number, mu = 0.2, h = 2, g = 9.8): number {
  const t = (angleDeg * Math.PI) / 180;
  const a = g * (Math.sin(t) - mu * Math.cos(t));
  return a <= 0 ? Infinity : Math.sqrt((2 * (h / Math.sin(t))) / a);
}
