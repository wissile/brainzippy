/**
 * Snug's Sandcastle Day — the authored scenario bank (DATA only, pure). Spec: docs/curriculum/social-emotional.md §J1.
 * Pedagogy, sources and the items flagged for early-years review: docs/worlds/sandcastle-day.md.
 *
 * Everything happens on the beach at Calm Cove; small, everyday upsets only (a tipped bucket, a wave that washes a
 * tower away, a kite stuck in a tree, waiting for the swing). Nothing frightening, no family or home settings, no
 * grown-ups except Snug (the grown-up at the cove) and a generic grown-up on the "Tell a grown-up" card.
 *
 * Every scenario is tagged: who is in it, the drawn face or the friends' roles, and an `excluded` list of feelings
 * that could also fit what happened, so they are never offered (answer rule 1). Feeling distractors are only faces
 * the drawn face contradicts (rule 2). Idea cards name actions, never their value (rule 4).
 */
import type { FriendId, Pose } from "../feelings-garden/bank";

export type { FriendId, Pose };
export const FRIENDS = ["bobbo", "zuzu", "gloop", "hoot", "rumble", "puff"] as const satisfies readonly FriendId[];
export const FRIEND_NAME: Record<FriendId, string> = { bobbo: "Bobbo", zuzu: "Zuzu", gloop: "Gloop", hoot: "Hoot", rumble: "Rumble", puff: "Puff" };
export const PRONOUN: Record<FriendId, { he: string; him: string; his: string }> = {
  bobbo: { he: "he", him: "him", his: "his" },
  zuzu: { he: "she", him: "her", his: "her" },
  gloop: { he: "he", him: "him", his: "his" },
  hoot: { he: "he", him: "him", his: "his" },
  rumble: { he: "he", him: "him", his: "his" },
  puff: { he: "she", him: "her", his: "her" },
};
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- feelings

/** The four feelings of this world (L0–3: happy and sad are the answers; L4+: angry and scared too). */
export const FEELS = ["happy", "sad", "angry", "scared"] as const;
export type Feel = (typeof FEELS)[number];
/** The first two are the early answers; the others are taught at ANGRY_LEVEL. */
export const EARLY: readonly Feel[] = ["happy", "sad"];
/** The body language drawn with each face (shapes, never colour): smile and arms up, a tear and droop, frown and fists, wide eyes and hands by the face. */
export const POSE_OF: Record<Feel, Pose> = { happy: "up", sad: "droop", angry: "fists", scared: "face" };
/** The clue each face shows (hints and praise name only the clue of the face that is drawn). */
export const CLUE: Record<Feel, string> = { happy: "a big smile", sad: "a tear", angry: "a frown and tight fists", scared: "wide eyes" };

// ---------------------------------------------------------------- scene props (art.tsx draws each)

export const PROPS = [
  "swing", "shell", "kite", "tower", "towerDown", "bucket", "bucketTipped", "ball", "ballSea", "starfish", "crab", "wave",
  "seagull", "cave", "bee", "boat", "boatAway", "kiteTree", "spade", "shellBroken", "flag", "rockpool", "drawing", "jelly", "moat", "tangle",
] as const;
export type PropId = (typeof PROPS)[number];

// ---------------------------------------------------------------- Feeling Faces · feel

export interface FeelScenario {
  id: string;
  friend: FriendId;
  face: Feel;
  prop: PropId;
  /** The prompt: what happened, then the question (spoken and in the prompt pill). */
  text: string;
  /** The worked model (second miss): the clue, then a fitting feeling. */
  model: string;
  /** Feelings that could also fit what happened: never offered with this scenario. */
  excluded: readonly Feel[];
  /** What the scene shows, for screen readers. */
  scene: string;
}
const fs = (id: string, friend: FriendId, face: Feel, prop: PropId, what: string, excluded: readonly Feel[], scene: string): FeelScenario => {
  const n = FRIEND_NAME[friend];
  const p = PRONOUN[friend];
  const clue = { happy: `${n} has a big smile`, sad: `${n} has a tear`, angry: `${n} has a frown and tight fists`, scared: `${n} has wide eyes, hands up by ${p.his} face` }[face];
  return { id, friend, face, prop, text: `${what} How might ${n} feel?`, model: `${clue}. ${cap(p.he)} might feel ${face}.`, excluded, scene };
};
export const FEEL_SCENARIOS: readonly FeelScenario[] = [
  // happy (from level 0): the third card is angry or scared, contradicted by the big smile
  fs("swing", "puff", "happy", "swing", "Puff is on the swing.", ["scared"], "Puff swings on the rope swing, smiling, arms up."),
  fs("shell", "bobbo", "happy", "shell", "Bobbo found a big shell.", [], "Bobbo holds up a big spiral shell, smiling."),
  fs("kite", "zuzu", "happy", "kite", "Zuzu's kite flies up high.", [], "Zuzu's kite flies high in the sky; Zuzu is smiling, arms up."),
  fs("tower", "gloop", "happy", "tower", "Gloop built a tall tower.", [], "Gloop stands by a tall sand tower with a flag, smiling."),
  fs("starfish", "hoot", "happy", "starfish", "Hoot spots a starfish on the sand.", [], "Hoot looks at a starfish on the sand, smiling."),
  fs("rockpool", "rumble", "happy", "rockpool", "Rumble splashes in the rock pool.", [], "Rumble splashes in a little rock pool, smiling, arms up."),
  fs("ball", "puff", "happy", "ball", "Puff catches the beach ball.", [], "Puff has just caught a beach ball, smiling."),
  fs("boat", "zuzu", "happy", "boat", "Zuzu's toy boat floats in the pool.", [], "Zuzu's toy boat floats in a rock pool; Zuzu is smiling."),
  fs("bucket", "hoot", "happy", "bucket", "Hoot fills his bucket to the top.", [], "Hoot stands by a bucket full of sand, smiling."),
  fs("flag", "rumble", "happy", "flag", "Rumble puts a flag on the castle.", [], "Rumble puts a little flag on top of a sandcastle, smiling."),
  fs("kite2", "bobbo", "happy", "kite", "Bobbo's kite swoops up and up.", [], "Bobbo's kite swoops in the sky; Bobbo is smiling, arms up."),
  // sad (from level 0): angry could also fit a spoiled game, so it is never offered; the third card is scared
  fs("tipped", "bobbo", "sad", "bucketTipped", "Bobbo's bucket tipped over.", ["angry"], "Bobbo's bucket lies on its side with the sand spilled; Bobbo has a tear."),
  fs("washed", "zuzu", "sad", "towerDown", "A wave washed Zuzu's tower away.", ["angry"], "Zuzu's tower is a flat heap of wet sand; Zuzu has a tear."),
  fs("stuck", "gloop", "sad", "kiteTree", "Gloop's kite is stuck in the tree.", ["angry"], "Gloop's kite hangs in a tree; Gloop looks up with a tear."),
  fs("floated", "hoot", "sad", "ballSea", "Hoot's ball floated out to sea.", ["angry"], "Hoot's ball bobs far away on the waves; Hoot has a tear."),
  fs("broke", "rumble", "sad", "shellBroken", "Rumble's best shell broke in two.", ["angry"], "Rumble looks at a shell broken in two; Rumble has a tear."),
  fs("drifted", "puff", "sad", "boatAway", "Puff's toy boat drifted away.", ["angry"], "Puff's toy boat drifts far out on the water; Puff has a tear."),
  fs("drawing", "gloop", "sad", "drawing", "A wave washed away Gloop's sand drawing.", ["angry"], "Gloop looks at wet, smooth sand where his drawing was; Gloop has a tear."),
  fs("flagsea", "hoot", "sad", "flag", "The wind blew Hoot's flag into the sea.", ["angry"], "Hoot's little flag floats on the water; Hoot has a tear."),
  fs("spade", "rumble", "sad", "spade", "Rumble can't find his spade.", ["angry"], "Rumble looks at the sand where his spade was; Rumble has a tear."),
  fs("lostshell", "zuzu", "sad", "shell", "Zuzu's shell fell in the deep sand.", ["angry"], "Zuzu looks for a shell lost in the sand; Zuzu has a tear."),
  // angry (from level 4): something keeps going wrong; sad could also fit, so it is never offered
  fs("knocked", "gloop", "angry", "towerDown", "The ball knocked Gloop's tower down again.", ["sad"], "Gloop stands by his knocked-down tower, frowning, fists tight."),
  fs("tangle", "zuzu", "angry", "tangle", "Zuzu's kite string is all tangled up.", ["sad"], "Zuzu holds a tangled kite string, frowning, fists tight."),
  fs("flagover", "hoot", "angry", "flag", "The wind keeps knocking Hoot's flag over.", ["sad"], "Hoot's flag has fallen over again; Hoot is frowning, fists tight."),
  fs("moat", "rumble", "angry", "moat", "Sand keeps falling into Rumble's moat.", ["sad"], "Sand slides into Rumble's moat; Rumble is frowning, fists tight."),
  fs("tipping", "puff", "angry", "bucketTipped", "Puff's bucket keeps tipping over.", ["sad"], "Puff's bucket has tipped over again; Puff is frowning, fists tight."),
  fs("stuckspade", "bobbo", "angry", "spade", "Bobbo's spade keeps getting stuck.", ["sad"], "Bobbo's spade is stuck in hard sand; Bobbo is frowning, fists tight."),
  fs("kitedown", "gloop", "angry", "kite", "Gloop's kite keeps crashing down.", ["sad"], "Gloop's kite lies on the sand again; Gloop is frowning, fists tight."),
  fs("splashed", "zuzu", "angry", "drawing", "A big splash keeps wiping Zuzu's drawing.", ["sad"], "Water runs over Zuzu's sand drawing; Zuzu is frowning, fists tight."),
  // scared (from level 4): a sudden surprise up close; nothing frightening happens
  fs("crab", "zuzu", "scared", "crab", "A crab scuttles near Zuzu's toes.", [], "A crab scuttles close to Zuzu; Zuzu has wide eyes, hands up."),
  fs("wave", "hoot", "scared", "wave", "A big wave rushes up to Hoot.", [], "A big wave rushes towards Hoot; Hoot has wide eyes, hands up."),
  fs("seagull", "bobbo", "scared", "seagull", "A loud seagull squawks behind Bobbo.", [], "A seagull squawks just behind Bobbo; Bobbo has wide eyes, hands up."),
  fs("cave", "puff", "scared", "cave", "Puff peeks into the dark cave.", [], "Puff peeks into a dark cave in the rocks; Puff has wide eyes, hands up."),
  fs("bee", "rumble", "scared", "bee", "A bee buzzes around Rumble.", [], "A bee buzzes near Rumble; Rumble has wide eyes, hands up."),
  fs("jelly", "gloop", "scared", "jelly", "Gloop sees a jellyfish on the sand.", [], "A jellyfish lies on the sand in front of Gloop; Gloop has wide eyes, hands up."),
  fs("crab2", "puff", "scared", "crab", "A crab pops out by Puff's bucket.", [], "A crab pops out next to Puff; Puff has wide eyes, hands up."),
  fs("wave2", "rumble", "scared", "wave", "A huge wave splashes up near Rumble.", [], "A big wave splashes up near Rumble; Rumble has wide eyes, hands up."),
];
/** The guided tutorial (level 0, the pointing hand): Puff on the swing; happy, sad and angry. */
export const TUTORIAL_FEEL = "swing";

// ---------------------------------------------------------------- idea cards

/**
 * Idea cards. `fits` is the job the idea does (which prompts it answers); `null` = an idea that doesn't help yet
 * (shown kindly, never shamed). `text` is the card's label (one to four short words); `say` is its spoken name.
 */
export type IdeaJob = "join" | "no" | "special" | "calm" | "include";
export interface Idea { text: string; say: string; job: IdeaJob; fits: boolean; pic: string }
export const IDEAS = {
  // Can I Play? · join
  ask: { text: "Ask: Can I play?", say: "Ask: Can I play?", job: "join", fits: true, pic: "ask" },
  help: { text: "Ask: Can I help?", say: "Ask: Can I help?", job: "join", fits: true, pic: "help" },
  grab: { text: "Grab it", say: "Grab their things.", job: "join", fits: false, pic: "grab" },
  knock: { text: "Knock it down", say: "Knock it down.", job: "join", fits: false, pic: "knock" },
  pushin: { text: "Push in", say: "Push in.", job: "join", fits: false, pic: "pushin" },
  // Can I Play? · no thanks
  later: { text: "No thanks, later!", say: "Say: No thanks, maybe later!", job: "no", fits: true, pic: "later" },
  nextto: { text: "Build next to me?", say: "Say: Not now. Want to build next to me?", job: "no", fits: true, pic: "nextto" },
  goaway: { text: "Go away!", say: "Say: Go away!", job: "no", fits: false, pic: "goaway" },
  knockbucket: { text: "Knock the bucket", say: "Knock over their bucket.", job: "no", fits: false, pic: "knockbucket" },
  // Share · one special thing
  turns: { text: "Take turns", say: "Take turns.", job: "special", fits: true, pic: "turns" },
  together: { text: "Play together", say: "Play together.", job: "special", fits: true, pic: "together" },
  keep: { text: "Keep it all day", say: "One friend keeps it all day.", job: "special", fits: false, pic: "keep" },
  snatch: { text: "Snatch it", say: "Snatch it.", job: "special", fits: false, pic: "snatch" },
  // Wave Breaths
  breathe: { text: "Slow breaths", say: "Take slow breaths.", job: "calm", fits: true, pic: "breathe" },
  stone: { text: "Calm stone", say: "Squeeze a calm stone.", job: "calm", fits: true, pic: "stone" },
  tell: { text: "Tell a grown-up", say: "Tell a grown-up.", job: "calm", fits: true, pic: "tell" },
  kick: { text: "Kick the castle", say: "Kick the castle.", job: "calm", fits: false, pic: "kick" },
  throw: { text: "Throw sand", say: "Throw sand.", job: "calm", fits: false, pic: "throw" },
  // Castle Photo · include
  invite: { text: "Ask: Want to join?", say: "Ask: Want to join?", job: "include", fits: true, pic: "invite" },
  sitwith: { text: "Go and sit with them", say: "Go and sit with them.", job: "include", fits: true, pic: "sitwith" },
  wave: { text: "Wave: Come and play!", say: "Wave and say: Come and play!", job: "include", fits: true, pic: "waveover" },
  spot: { text: "Save them a spot", say: "Save them a spot in the photo.", job: "include", fits: true, pic: "spot" },
  without: { text: "Take the photo now", say: "Take the photo without them.", job: "include", fits: false, pic: "without" },
  higher: { text: "Build it higher", say: "Build the castle higher.", job: "include", fits: false, pic: "higher" },
  shells: { text: "Pick up shells", say: "Go and pick up shells.", job: "include", fits: false, pic: "pickshells" },
} as const satisfies Record<string, Idea>;
export type IdeaId = keyof typeof IDEAS;
export const IDEA_IDS = Object.keys(IDEAS) as IdeaId[];
export const isIdea = (id: string): id is IdeaId => id in IDEAS;
export const ideasFor = (job: IdeaJob, fits: boolean): IdeaId[] => IDEA_IDS.filter((i) => IDEAS[i].job === job && IDEAS[i].fits === fits);

// ---------------------------------------------------------------- Can I Play? · join

export type Activity = "dig" | "tower" | "shells" | "ball" | "moat" | "boat";
export const ACTIVITY: Record<Activity, { doing: string; prop: PropId; thing: string }> = {
  dig: { doing: "are digging a big hole", prop: "spade", thing: "spades" },
  tower: { doing: "are building a tower", prop: "tower", thing: "bucket" },
  shells: { doing: "are lining up shells", prop: "shell", thing: "shells" },
  ball: { doing: "are playing catch", prop: "ball", thing: "ball" },
  moat: { doing: "are digging a moat", prop: "moat", thing: "spades" },
  boat: { doing: "are sailing a toy boat", prop: "boat", thing: "boat" },
};
export interface JoinScenario { id: string; joiner: FriendId; players: readonly [FriendId, FriendId]; activity: Activity }
const js = (id: string, joiner: FriendId, a: FriendId, b: FriendId, activity: Activity): JoinScenario => ({ id, joiner, players: [a, b], activity });
export const JOIN_SCENARIOS: readonly JoinScenario[] = [
  js("dig1", "bobbo", "zuzu", "hoot", "dig"),
  js("tower1", "zuzu", "gloop", "puff", "tower"),
  js("shells1", "gloop", "rumble", "bobbo", "shells"),
  js("ball1", "hoot", "puff", "zuzu", "ball"),
  js("moat1", "rumble", "bobbo", "gloop", "moat"),
  js("boat1", "puff", "hoot", "rumble", "boat"),
  js("dig2", "gloop", "puff", "bobbo", "dig"),
  js("tower2", "hoot", "zuzu", "rumble", "tower"),
  js("shells2", "puff", "gloop", "hoot", "shells"),
  js("ball2", "rumble", "bobbo", "zuzu", "ball"),
  js("moat2", "zuzu", "hoot", "puff", "moat"),
  js("boat2", "bobbo", "rumble", "gloop", "boat"),
  js("tower3", "rumble", "puff", "hoot", "tower"),
  js("dig3", "puff", "gloop", "zuzu", "dig"),
];
export const joinText = (s: JoinScenario) => `${FRIEND_NAME[s.players[0]]} and ${FRIEND_NAME[s.players[1]]} ${ACTIVITY[s.activity].doing}. How could ${FRIEND_NAME[s.joiner]} join in?`;

// ---------------------------------------------------------------- Can I Play? · no thanks

export type Making = "tower" | "shells" | "drawing" | "moat";
export const MAKING: Record<Making, { noun: string; prop: PropId }> = {
  tower: { noun: "tower", prop: "tower" },
  shells: { noun: "shell pattern", prop: "shell" },
  drawing: { noun: "sand drawing", prop: "drawing" },
  moat: { noun: "moat", prop: "moat" },
};
export interface NoScenario { id: string; builder: FriendId; asker: FriendId; making: Making }
const ns = (id: string, builder: FriendId, asker: FriendId, making: Making): NoScenario => ({ id, builder, asker, making });
export const NO_SCENARIOS: readonly NoScenario[] = [
  ns("no1", "gloop", "puff", "tower"),
  ns("no2", "zuzu", "bobbo", "shells"),
  ns("no3", "hoot", "rumble", "drawing"),
  ns("no4", "rumble", "zuzu", "moat"),
  ns("no5", "puff", "hoot", "tower"),
  ns("no6", "bobbo", "gloop", "drawing"),
  ns("no7", "gloop", "zuzu", "shells"),
  ns("no8", "hoot", "puff", "moat"),
  ns("no9", "zuzu", "rumble", "tower"),
  ns("no10", "puff", "bobbo", "shells"),
  ns("no11", "rumble", "hoot", "drawing"),
  ns("no12", "bobbo", "gloop", "moat"),
];
export const noText = (s: NoScenario) => `${FRIEND_NAME[s.asker]} asks to play. ${FRIEND_NAME[s.builder]} wants time alone. How can ${FRIEND_NAME[s.builder]} say no kindly?`;

// ---------------------------------------------------------------- Share · one special thing

export type Special = "shell" | "kite" | "spade" | "bucket" | "ball" | "boat";
export const SPECIAL: Record<Special, { only: string; prop: PropId }> = {
  shell: { only: "one big shell", prop: "shell" },
  kite: { only: "one kite", prop: "kite" },
  spade: { only: "one red spade", prop: "spade" },
  bucket: { only: "one big bucket", prop: "bucket" },
  ball: { only: "one beach ball", prop: "ball" },
  boat: { only: "one toy boat", prop: "boat" },
};
export interface SpecialScenario { id: string; a: FriendId; b: FriendId; thing: Special }
const ss = (id: string, a: FriendId, b: FriendId, thing: Special): SpecialScenario => ({ id, a, b, thing });
export const SPECIAL_SCENARIOS: readonly SpecialScenario[] = [
  ss("sp1", "zuzu", "puff", "shell"),
  ss("sp2", "bobbo", "hoot", "kite"),
  ss("sp3", "gloop", "rumble", "spade"),
  ss("sp4", "puff", "bobbo", "bucket"),
  ss("sp5", "hoot", "zuzu", "ball"),
  ss("sp6", "rumble", "gloop", "boat"),
  ss("sp7", "bobbo", "zuzu", "shell"),
  ss("sp8", "puff", "gloop", "kite"),
  ss("sp9", "hoot", "rumble", "spade"),
  ss("sp10", "zuzu", "gloop", "bucket"),
  ss("sp11", "rumble", "puff", "ball"),
  ss("sp12", "bobbo", "hoot", "boat"),
];
export const specialText = (s: SpecialScenario) => `Only ${SPECIAL[s.thing].only}! ${FRIEND_NAME[s.a]} and ${FRIEND_NAME[s.b]} both want it. What could they do?`;

// ---------------------------------------------------------------- Wave Breaths

export interface CalmScenario { id: string; friend: FriendId; prop: PropId; upset: string; scene: string }
const cs = (id: string, friend: FriendId, prop: PropId, upset: string, scene: string): CalmScenario => ({ id, friend, prop, upset, scene });
export const CALM_SCENARIOS: readonly CalmScenario[] = [
  cs("c1", "hoot", "towerDown", "a wave knocked his tower", "Hoot's tower is a flat heap of sand"),
  cs("c2", "zuzu", "tangle", "her kite string is tangled", "Zuzu holds a tangled kite string"),
  cs("c3", "bobbo", "bucketTipped", "his bucket tipped over again", "Bobbo's bucket lies tipped over"),
  cs("c4", "gloop", "moat", "sand fell into his moat", "Sand has slid into Gloop's moat"),
  cs("c5", "puff", "kiteTree", "her kite got stuck", "Puff's kite hangs in a tree"),
  cs("c6", "rumble", "spade", "his spade got stuck", "Rumble's spade is stuck in hard sand"),
  cs("c7", "zuzu", "towerDown", "her tower fell over", "Zuzu's tower has fallen over"),
  cs("c8", "hoot", "flag", "the wind took his flag", "Hoot's flag has blown over"),
  cs("c9", "bobbo", "drawing", "a wave wiped his drawing", "Water has run over Bobbo's sand drawing"),
  cs("c10", "puff", "ballSea", "her ball rolled away", "Puff's ball bobs out on the waves"),
  cs("c11", "gloop", "kite", "his kite crashed again", "Gloop's kite lies on the sand"),
  cs("c12", "rumble", "bucketTipped", "his bucket spilled", "Rumble's bucket lies tipped over"),
  cs("c13", "zuzu", "shellBroken", "her shell cracked", "Zuzu holds a cracked shell"),
  cs("c14", "hoot", "moat", "his moat caved in", "Hoot's moat has caved in"),
];
export const calmText = (s: CalmScenario) => `${FRIEND_NAME[s.friend]} feels angry: ${s.upset}. What could help ${PRONOUN[s.friend].him} feel calm?`;

// ---------------------------------------------------------------- Share the Snack

export const SNACKS = ["melon", "apple", "cracker", "orange"] as const;
export type Snack = (typeof SNACKS)[number];
export const SNACK_NAME: Record<Snack, { one: string; many: string }> = {
  melon: { one: "watermelon slice", many: "watermelon slices" },
  apple: { one: "apple slice", many: "apple slices" },
  cracker: { one: "cracker", many: "crackers" },
  orange: { one: "orange slice", many: "orange slices" },
};
