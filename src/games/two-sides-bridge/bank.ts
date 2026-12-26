/**
 * Snug's Two-Sides Bridge — the authored scenario bank (DATA only, pure). Spec: docs/curriculum/social-emotional.md J2;
 * safety rules J6.1 (strict). Pedagogy and the review flags: docs/worlds/two-sides-bridge.md.
 *
 * Everything happens at Wobble Creek, the club hut, the fair or the camp: never at home or in a family. Every scenario is
 * an everyday, low-stakes event (rain on kite day, a tower bumped by accident, a tangled kite string). Feelings are
 * "might feel": the drawn face and what happened are clues, never proof. Each feeling item lists the feelings it accepts
 * and the feelings its clues CONTRADICT (`contra`); every other feeling is simply never offered with it, so a reasonable
 * feeling can never be marked as a miss (J0 answer rules 1–2).
 *
 * Words on cards name actions, never their value ("Tell a different grown-up", not "Good idea"). Quoted distractor cards (a
 * dismissal, a "sorry, but…") are the only place a less kind sentence appears; a neutral card-reader voice (the narrator)
 * reads them, never Snug or Hoot.
 */
import { FRIEND_NAME, FRIEND_PRONOUN, type FaceId, type FriendId, type Pose, type PropId } from "../feelings-garden/bank";

export { FRIEND_NAME };
export type { FriendId };
export const FRIENDS: readonly FriendId[] = ["zuzu", "gloop", "bobbo", "puff", "hoot", "rumble"];

// ---------------------------------------------------------------- feelings

export const FEELS = ["happy", "sad", "angry", "proud", "excited", "disappointed", "frustrated", "nervous", "lonely"] as const;
export type Feel = (typeof FEELS)[number];
export const FEEL_WORD: Record<Feel, string> = {
  happy: "Happy", sad: "Sad", angry: "Angry", proud: "Proud", excited: "Excited", disappointed: "Disappointed",
  frustrated: "Frustrated", nervous: "Nervous", lonely: "Lonely",
};
/** The finer words taught at level 0 and the three added at level 4 (J2.3). Happy and sad are known by age (feel.basic). */
export const FIRST_WORDS: readonly Feel[] = ["proud", "excited", "disappointed"];
export const MORE_WORDS: readonly Feel[] = ["frustrated", "nervous", "lonely"];
/** Faces and poses for a feeling (the critter's colour never changes; the body shows it). */
export const POSE_OF: Record<Feel, Pose> = {
  happy: "relaxed", sad: "droop", angry: "fists", proud: "hips", excited: "up", disappointed: "droop", frustrated: "head", nervous: "fidget", lonely: "hug",
};
export const isFeel = (s: string): s is Feel => (FEELS as readonly string[]).includes(s);

// ---------------------------------------------------------------- pictures

/**
 * Scene pictures: Feelings Garden's original props (art reused from src/games/feelings-garden/art.tsx) plus this world's
 * own (drawn in ./art.tsx).
 */
export const TB_PROPS = [
  "plank", "puddle", "closed", "tree-kite", "shelf", "zip", "glue", "hurt", "lost", "unkind", "glass", "climb", "busy",
  "hut", "wall", "goose", "pair", "lantern", "stones", "shade", "wheel", "train", "chair", "clay", "hat", "poster",
  "paperkite", "story", "stop", "cheer", "partner", "low", "watch", "shh", "tell", "together", "broken",
] as const;
export type TbProp = (typeof TB_PROPS)[number];
export type Pic = PropId | TbProp;

// ---------------------------------------------------------------- Feeling Words · name

export type NameSet = "tutorial" | "plank" | "first" | "more";
export interface NameSc {
  id: string;
  set: NameSet;
  friend: FriendId;
  prop: Pic;
  face: FaceId;
  pose: Pose;
  /** accepted feelings, first = the modelled one */
  accepted: readonly Feel[];
  /** feelings the drawn clues contradict: the only distractors ever offered */
  contra: readonly Feel[];
  /** spoken and shown: what happened + the question (≤ 14 words) */
  say: string;
  /** the worked model (second miss): names the clue and the fitting feeling */
  model: string;
  /** what the drawn scene shows, for screen readers */
  a11y: string;
  /**
   * The situation clue the first-miss hint asks about (by the fitting feeling, unless the scene needs another):
   * "done" (did it on their own), "managed" (just managed something), "next" (about to do it), "worry" (something
   * worrying is happening).
   */
  cue?: "done" | "managed" | "next" | "worry";
}
const nm = (set: NameSet, id: string, friend: FriendId, prop: Pic, accepted: Feel[], contra: Feel[], say: string, model: string, a11y: string, face?: FaceId): NameSc => ({
  id, set, friend, prop, face: face ?? accepted[0]!, pose: POSE_OF[(face as Feel | undefined) ?? accepted[0]!] ?? "relaxed", accepted, contra, say, model, a11y,
});

/** The guided first exercise (level 0 only): one proud friend, the three new words. */
export const TUTORIAL: NameSc = nm("tutorial", "kite", "puff", "paperkite", ["proud"], ["disappointed", "sad"],
  "Puff made her own kite, and it flies! How might she feel?",
  "Puff made it herself and it works. She might feel proud.",
  "Puff stands tall with her hands on her hips and a big smile. Her own paper kite flies above her.");

/** Plank Day: the level-0 finale (each friend lays, carries or waits for a plank of the new bridge). */
export const PLANK: readonly NameSc[] = [
  nm("plank", "first", "zuzu", "plank", ["proud"], ["disappointed", "sad"], "Zuzu laid the first plank herself! How might she feel?", "Zuzu did it herself. She might feel proud.", "Zuzu stands tall by the new plank with her hands on her hips, smiling."),
  nm("plank", "fit", "gloop", "plank", ["proud"], ["disappointed", "sad"], "Gloop's plank fits just right. He measured it himself! How might he feel?", "Gloop measured it himself, and it fits. He might feel proud.", "Gloop stands tall by a plank that fits the bridge, hands on his hips."),
  nm("plank", "soon", "puff", "plank", ["excited"], ["disappointed", "sad"], "Tomorrow Puff gets to carry the next plank! How might she feel?", "Something fun is coming tomorrow. Puff might feel excited.", "Puff bounces with her arms up beside a pile of planks."),
  nm("plank", "next", "hoot", "plank", ["excited"], ["disappointed", "sad"], "Hoot is next to hammer a plank. He can't wait! How might he feel?", "Hoot can't wait for his turn. He might feel excited.", "Hoot bounces with his wings up beside the bridge."),
  nm("plank", "short", "rumble", "plank", ["disappointed"], ["proud", "excited"], "Rumble's plank is too short. He hoped it would reach. How might he feel?", "Rumble hoped it would fit, and it didn't. He might feel disappointed.", "Rumble's shoulders droop beside a plank that doesn't reach across."),
  nm("plank", "gone", "bobbo", "plank", ["disappointed"], ["proud", "excited"], "Bobbo wanted to lay a plank, but they're all gone. How might he feel?", "Bobbo hoped for a turn, and it didn't happen. He might feel disappointed.", "Bobbo's shoulders droop beside an empty plank pile."),
];

/** Levels 0–3: the answer is proud, excited or disappointed; 3 cards. */
export const NAME_FIRST: readonly NameSc[] = [
  nm("first", "puzzle", "hoot", "puzzle", ["proud"], ["disappointed", "sad"], "Hoot finished the big puzzle all by himself. How might he feel?", "Hoot worked hard and finished. He might feel proud.", "A finished puzzle. Hoot stands tall with his wings on his hips, smiling."),
  nm("first", "laces", "gloop", "shoelace", ["proud"], ["disappointed", "sad"], "Gloop tied his own shoelaces for the very first time! How might he feel?", "Gloop did it on his own. He might feel proud.", "A tied shoe. Gloop stands tall with his hands on his hips, smiling."),
  { ...nm("first", "swim", "puff", "pool", ["proud"], ["disappointed", "sad"], "Puff swam all the way across the club pool! How might she feel?", "Puff kept going and did it. She might feel proud.", "A pool. Puff stands tall with her hands on her hips, smiling."), cue: "managed" },
  { ...nm("first", "song", "bobbo", "music", ["proud"], ["disappointed", "sad"], "Bobbo played his new song with no mistakes. How might he feel?", "Bobbo practiced and did it. He might feel proud.", "Music notes. Bobbo stands tall with his hands on his hips, smiling."), cue: "managed" },
  nm("first", "boat", "rumble", "boat", ["proud"], ["disappointed", "sad"], "Rumble folded a paper boat himself, and it floats! How might he feel?", "Rumble made it himself, and it works. He might feel proud.", "A paper boat on the water. Rumble stands tall with his hands on his hips."),
  { ...nm("first", "paint", "zuzu", "drawing", ["proud"], ["disappointed", "sad"], "Zuzu finished a big painting for the club wall. How might she feel?", "Zuzu worked on it and finished. She might feel proud.", "A finished painting. Zuzu stands tall with her hands on her hips, smiling."), cue: "managed" },
  nm("first", "fair", "bobbo", "fair", ["excited"], ["disappointed", "sad", "proud"], "The creek fair is tomorrow! Bobbo can't wait. How might he feel?", "Something fun is coming. Bobbo might feel excited.", "The big wheel at the fair. Bobbo bounces with his arms up."),
  nm("first", "invite", "puff", "invite", ["excited"], ["disappointed", "sad"], "Puff is invited to the club party on Saturday! How might she feel?", "A party is coming soon. Puff might feel excited.", "A party invitation. Puff bounces with her arms up."),
  nm("first", "camp", "hoot", "suitcase", ["excited"], ["disappointed", "sad", "proud"], "Hoot packs his bag. The camp trip is tomorrow! How might he feel?", "Something fun is coming tomorrow. Hoot might feel excited.", "A packed bag. Hoot bounces with his wings up."),
  nm("first", "lanterns", "gloop", "lantern", ["excited"], ["disappointed", "sad", "proud"], "Tonight there's a lantern show by the creek! How might Gloop feel?", "Something fun is coming tonight. Gloop might feel excited.", "A glowing lantern at night. Gloop bounces with his arms up."),
  nm("first", "slide", "rumble", "slide", ["excited"], ["disappointed", "sad", "proud"], "The new water slide opens in five minutes! How might Rumble feel?", "Something fun is about to start. Rumble might feel excited.", "A slide. Rumble bounces with his arms up."),
  nm("first", "bake", "zuzu", "cupcake", ["excited"], ["disappointed", "sad"], "Soon the club bakes cupcakes, and Zuzu gets to help! How might she feel?", "Something fun is coming soon. Zuzu might feel excited.", "A cupcake. Zuzu bounces with her arms up."),
  nm("first", "rain", "zuzu", "rain", ["disappointed"], ["proud", "excited", "happy"], "Rain! Kite day is off. Zuzu wanted her kite. How might she feel?", "Zuzu hoped to fly her kite, and she can't. She might feel disappointed.", "Rain clouds. Zuzu's shoulders droop and her eyes look down."),
  nm("first", "pool", "gloop", "closed", ["disappointed"], ["proud", "excited", "happy"], "The pool is closed today. Gloop wanted to swim. How might he feel?", "Gloop hoped to swim, and he can't. He might feel disappointed.", "A closed sign on a rope. Gloop's shoulders droop."),
  nm("first", "cupcakes", "bobbo", "cupcake", ["disappointed"], ["proud", "excited", "happy"], "The cupcakes ran out just before Bobbo's turn. How might he feel?", "Bobbo hoped for one, and they ran out. He might feel disappointed.", "An empty cupcake plate. Bobbo's shoulders droop."),
  nm("first", "later", "rumble", "fair", ["disappointed"], ["proud", "happy"], "The fair moved to next week, but Rumble wanted today. How might he feel?", "Rumble hoped to go today. He might feel disappointed.", "The big wheel, closed. Rumble's shoulders droop."),
  nm("first", "show", "puff", "stage", ["disappointed"], ["proud", "excited", "happy"], "The puppet show is canceled. Puff waited all week. How might she feel?", "Puff hoped to see the show. She might feel disappointed.", "An empty stage with the curtain closed. Puff's shoulders droop."),
  nm("first", "turn", "hoot", "closed", ["disappointed"], ["proud", "excited", "happy"], "The slide is closed for fixing. Hoot wanted a turn. How might he feel?", "Hoot hoped for a turn, and it's closed. He might feel disappointed.", "A closed sign on a rope by the slide. Hoot's shoulders droop."),
];

/** Levels 4+: three more words (frustrated, nervous, lonely), 4 cards; mixed feelings accepted where both fit. */
export const NAME_MORE: readonly NameSc[] = [
  nm("more", "knot", "puff", "shoelace", ["frustrated"], ["proud", "excited", "lonely"], "Puff's kite string knot won't come undone, again and again. How might she feel?", "It keeps not working. Puff might feel frustrated.", "A tangled knot. Puff holds her head with gritted teeth."),
  nm("more", "tower", "gloop", "tower", ["frustrated"], ["proud", "excited", "lonely"], "Gloop's tower falls every time he adds the top block. How might he feel?", "It keeps falling, again and again. Gloop might feel frustrated.", "A falling block tower. Gloop holds his head with gritted teeth."),
  nm("more", "drip", "hoot", "paint", ["frustrated"], ["proud", "excited", "lonely", "nervous"], "Hoot's paint keeps dripping over his lines. How might he feel?", "It keeps not working. Hoot might feel frustrated.", "Dripping paint. Hoot holds his head with gritted teeth."),
  nm("more", "tip", "rumble", "boat", ["frustrated"], ["proud", "excited", "lonely"], "Rumble's paper boat keeps tipping over in the creek. How might he feel?", "It keeps tipping, again and again. Rumble might feel frustrated.", "A paper boat on its side. Rumble holds his head with gritted teeth."),
  nm("more", "catch", "bobbo", "ball", ["frustrated"], ["proud", "excited", "lonely", "nervous"], "Bobbo tries to catch the ball, but it slips again. How might he feel?", "It keeps slipping. Bobbo might feel frustrated.", "A ball. Bobbo holds his head with gritted teeth."),
  nm("more", "snap", "zuzu", "crayon", ["frustrated"], ["proud", "excited", "lonely"], "Zuzu's crayon keeps snapping when she presses. How might she feel?", "It keeps snapping. Zuzu might feel frustrated.", "A snapped crayon. Zuzu holds her head with gritted teeth."),
  nm("more", "swimclub", "gloop", "pool", ["nervous", "excited"], ["proud", "frustrated", "lonely"], "First day of swim club! Gloop holds the pool's edge. How might he feel?", "Something new is starting. Gloop might feel nervous, and excited too.", "A pool. Gloop holds his hands together and looks to the side.", "nervous"),
  nm("more", "sing", "puff", "stage", ["nervous", "excited"], ["proud", "frustrated", "lonely", "disappointed"], "Puff sings next at the club show. Her hands shake. How might she feel?", "Puff is about to sing. She might feel nervous, and excited too.", "A stage. Puff holds her hands together and looks to the side.", "nervous"),
  nm("more", "tall", "hoot", "slide", ["nervous", "excited"], ["proud", "frustrated", "lonely", "disappointed"], "Hoot is next in line for the very tall slide. How might he feel?", "Hoot is about to try it. He might feel nervous, and excited too.", "A tall slide. Hoot holds his wings together and looks to the side.", "nervous"),
  nm("more", "relay", "zuzu", "medal", ["nervous", "excited"], ["proud", "frustrated", "lonely", "disappointed"], "Zuzu waits her turn to try out for the relay. How might she feel?", "Zuzu is waiting for her turn. She might feel nervous, and excited too.", "A ribbon on a hook. Zuzu holds her hands together and looks to the side.", "nervous"),
  { ...nm("more", "thunder", "rumble", "thunder", ["nervous"], ["proud", "lonely", "frustrated"], "Thunder rumbles on the club walk. Rumble covers his ears. How might he feel?", "Thunder can feel worrying. Rumble might feel nervous.", "A storm cloud far away. Rumble holds his hands together and looks to the side."), cue: "worry" },
  { ...nm("more", "wobble", "bobbo", "plank", ["nervous"], ["proud", "lonely", "disappointed"], "The new plank wobbles under Bobbo's foot. How might he feel?", "A wobbly plank can feel worrying. Bobbo might feel nervous.", "A wobbly plank. Bobbo holds his hands together and looks to the side."), cue: "worry" },
  nm("more", "partner", "hoot", "pair", ["lonely"], ["proud", "excited", "frustrated"], "Everyone has a partner except Hoot. He wants one too. How might he feel?", "Hoot wants a partner and has none. He might feel lonely.", "Friends in pairs far away. Hoot stands alone, hugging himself."),
  nm("more", "bench", "rumble", "ball", ["lonely"], ["proud", "excited", "frustrated"], "Rumble sits alone. He'd like someone to play catch with. How might he feel?", "Rumble wants someone to play with. He might feel lonely.", "A ball on the grass. Rumble sits alone, hugging himself."),
  nm("more", "snack", "puff", "snack", ["lonely"], ["proud", "excited", "frustrated"], "Puff eats her snack alone and watches the others play. How might she feel?", "Puff wants to be with the others. She might feel lonely.", "A snack box. Puff sits alone, hugging herself, looking at friends far away."),
  nm("more", "spot", "zuzu", "game", ["lonely", "disappointed"], ["proud", "excited"], "A game starts, and nobody saves Zuzu a spot. How might she feel?", "Zuzu wanted to play and was left out. She might feel lonely, or disappointed.", "A board game with friends round it. Zuzu stands apart, hugging herself.", "lonely"),
  nm("more", "reader", "gloop", "book", ["happy"], ["lonely", "frustrated", "nervous"], "Gloop reads his book alone under a tree, smiling. How might he feel?", "Gloop is smiling at his book. He might feel happy. Alone isn't always lonely.", "A book. Gloop sits alone, relaxed, with a big smile."),
  nm("more", "doodle", "bobbo", "crayons", ["happy"], ["lonely", "frustrated", "disappointed"], "Bobbo draws by himself and hums a happy tune. How might he feel?", "Bobbo is smiling and humming. He might feel happy. Alone isn't always lonely.", "Crayons. Bobbo sits alone, relaxed, with a big smile."),
  { ...nm("more", "skip", "zuzu", "stones", ["proud"], ["frustrated", "nervous", "lonely"], "Zuzu skipped a stone across the creek, her first time! How might she feel?", "Zuzu kept trying and did it. She might feel proud.", "Flat stones by the creek. Zuzu stands tall with her hands on her hips."), cue: "managed" },
];

// ---------------------------------------------------------------- Feeling Words · which (story cards)

export interface Story { id: string; prop: Pic; feel: "proud" | "excited" | "disappointed"; text: string; model: string }
/** Short story cards (caption ≤ 4 words); exactly one fits the asked feeling on any board (see generator). */
export const STORIES: readonly Story[] = [
  { id: "puzzle", prop: "puzzle", feel: "proud", text: "Finished a hard puzzle", model: "Finishing a hard puzzle could make a friend feel proud." },
  { id: "bike", prop: "bike", feel: "proud", text: "Rode a bike alone", model: "Riding a bike with no help could make a friend feel proud." },
  { id: "laces", prop: "shoelace", feel: "proud", text: "Tied own shoelaces", model: "Tying shoelaces on your own could make a friend feel proud." },
  { id: "painting", prop: "drawing", feel: "proud", text: "Finished a big painting", model: "Finishing a big painting could make a friend feel proud." },
  { id: "plank", prop: "plank", feel: "proud", text: "Laid a plank alone", model: "Laying a plank all alone could make a friend feel proud." },
  { id: "fair", prop: "fair", feel: "excited", text: "Fair day tomorrow", model: "A fair tomorrow could make a friend feel excited." },
  { id: "invite", prop: "invite", feel: "excited", text: "A party invite", model: "A party coming soon could make a friend feel excited." },
  { id: "lanterns", prop: "lantern", feel: "excited", text: "Lantern show tonight", model: "A lantern show tonight could make a friend feel excited." },
  { id: "camp", prop: "suitcase", feel: "excited", text: "Camp trip tomorrow", model: "A camp trip tomorrow could make a friend feel excited." },
  { id: "slide", prop: "slide", feel: "excited", text: "New slide opens soon", model: "A new slide opening soon could make a friend feel excited." },
  { id: "picnic", prop: "picnic", feel: "disappointed", text: "Picnic rained out", model: "A picnic rained out could make a friend feel disappointed." },
  { id: "closed", prop: "closed", feel: "disappointed", text: "Pool closed today", model: "A closed pool could make a friend feel disappointed." },
  { id: "balloon", prop: "balloon", feel: "disappointed", text: "Balloon floated away", model: "A balloon floating away could make a friend feel disappointed." },
  { id: "show", prop: "stage", feel: "disappointed", text: "Show canceled", model: "A canceled show could make a friend feel disappointed." },
  { id: "icecream", prop: "icecream", feel: "disappointed", text: "Ice cream fell", model: "Dropping an ice cream could make a friend feel disappointed." },
  { id: "rained", prop: "rain", feel: "disappointed", text: "Kite day rained out", model: "Kite day rained out could make a friend feel disappointed." },
  { id: "party", prop: "party", feel: "excited", text: "Club party soon", model: "A club party coming soon could make a friend feel excited." },
  { id: "wave", prop: "sandcastle", feel: "disappointed", text: "Wave took the castle", model: "A wave taking the sandcastle could make a friend feel disappointed." },
];

// ---------------------------------------------------------------- Two Sides (and the joke that hurt)

export interface Side {
  friend: FriendId;
  /** the thought bubble: what this friend wanted or likes */
  want: Pic;
  wantText: string;
  face: FaceId;
  pose: Pose;
  accepted: readonly Feel[];
}
export type SidesSet = "first" | "more" | "joke";
export interface SidesSc {
  id: string;
  set: SidesSet;
  /** the event in the middle */
  event: Pic;
  a: Side;
  b: Side;
  /** extra feeling cards the clues contradict for BOTH friends */
  spare: readonly Feel[];
  say: string;
  model: string;
  a11y: string;
}
const side = (friend: FriendId, want: Pic, wantText: string, accepted: Feel[], face?: FaceId): Side => ({
  friend, want, wantText, face: face ?? accepted[0]!, pose: POSE_OF[(face as Feel | undefined) ?? accepted[0]!] ?? "relaxed", accepted,
});
const sd = (set: SidesSet, id: string, event: Pic, a: Side, b: Side, spare: Feel[], say: string, model: string, a11y: string): SidesSc => ({ id, set, event, a, b, spare, say, model, a11y });

/** Levels 1–3: happy, sad, proud, excited, disappointed. The two friends' sets never overlap. */
export const SIDES_FIRST: readonly SidesSc[] = [
  sd("first", "rain", "rain", side("zuzu", "kite", "her kite", ["disappointed", "sad"]), side("gloop", "puddle", "jumping in puddles", ["excited", "happy"]), [],
    "Rain on kite day! Zuzu wanted her kite; Gloop loves puddles. How might each feel?",
    "Zuzu wanted her kite: disappointed. Gloop loves puddles: excited!", "Rain falls on the creek."),
  sd("first", "race", "medal", side("puff", "medal", "winning the race", ["proud", "happy", "excited"]), side("hoot", "medal", "winning the race", ["disappointed", "sad"]), [],
    "Puff and Hoot both wanted to win. Puff won! How might each feel?",
    "Puff won, so she might feel proud. Hoot hoped to win: disappointed.", "A race ribbon. Puff is holding it."),
  sd("first", "beach", "beach", side("rumble", "shell", "finding shells", ["happy", "excited"]), side("bobbo", "swing", "the swings", ["disappointed", "sad"]), [],
    "Beach trip! Rumble loves shells; Bobbo wanted the swings. How might each feel?",
    "Rumble loves shells: happy. Bobbo wanted the swings: disappointed.", "A sunny beach."),
  sd("first", "paint", "paint", side("puff", "pool", "swimming", ["disappointed", "sad"]), side("rumble", "paint", "painting", ["excited", "happy"]), [],
    "Painting today, not swimming. Puff wanted to swim; Rumble loves painting. How might each feel?",
    "Puff wanted to swim: disappointed. Rumble loves painting: excited!", "Paint pots on a table at the club hut."),
  sd("first", "tag", "tag", side("hoot", "tag", "playing tag", ["happy", "excited"]), side("zuzu", "crayons", "drawing", ["disappointed", "sad"]), [],
    "Tag, not drawing! Hoot loves tag; Zuzu wanted to draw. How might each feel?",
    "Hoot loves tag: happy. Zuzu wanted to draw: disappointed.", "Friends running in a game of tag."),
  sd("first", "cake", "cake", side("rumble", "medal", "the cake ribbon", ["proud", "happy", "excited"]), side("gloop", "medal", "the cake ribbon", ["disappointed", "sad"]), [],
    "Rumble and Gloop baked cakes. Rumble's cake got the ribbon. How might each feel?",
    "Rumble's cake won: proud. Gloop hoped for the ribbon: disappointed.", "Two cakes on a table. A ribbon is on Rumble's cake."),
  sd("first", "wind", "wind", side("bobbo", "kite", "flying his kite", ["happy", "excited"]), side("puff", "drawing", "drawing outside", ["disappointed", "sad"]), [],
    "Windy day! Bobbo wanted his kite; Puff wanted to draw outside. How might each feel?",
    "Bobbo's kite can fly: happy. Puff's paper blows away: disappointed.", "Wind blowing a paper across the grass."),
  sd("first", "songs", "music", side("gloop", "music", "singing", ["happy", "excited"]), side("hoot", "story", "story time", ["disappointed", "sad"]), [],
    "Songs today, not stories. Gloop loves singing; Hoot wanted a story. How might each feel?",
    "Gloop loves singing: happy. Hoot wanted a story: disappointed.", "Music notes in the club hut."),
  sd("first", "low", "stones", side("zuzu", "boat", "sailing her boat", ["disappointed", "sad"]), side("bobbo", "stones", "finding creek stones", ["excited", "happy"]), [],
    "The creek is low. Zuzu wanted to sail; Bobbo loves stones. How might each feel?",
    "Zuzu can't sail: disappointed. Bobbo can find stones: excited!", "A low creek with stones showing."),
  sd("first", "tug", "pair", side("hoot", "medal", "winning tug-of-war", ["proud", "happy", "excited"]), side("puff", "medal", "winning tug-of-war", ["disappointed", "sad"]), [],
    "Hoot's team won tug-of-war; Puff's team wanted to win. How might each feel?",
    "Hoot's team won: proud. Puff hoped to win: disappointed.", "A rope on the grass after a tug-of-war."),
  sd("first", "sun", "beach", side("gloop", "shade", "a cool, shady spot", ["disappointed", "sad"]), side("puff", "pool", "splashing in the pool", ["happy", "excited"]), [],
    "Hot sun, no shade! Gloop wanted shade; Puff loves splashing. How might each feel?",
    "Gloop wanted shade: disappointed. Puff loves splashing: happy!", "A hot sun over the creek."),
  sd("first", "wet", "game", side("rumble", "game", "board games", ["happy", "excited"]), side("zuzu", "ball", "playing ball outside", ["disappointed", "sad"]), [],
    "Games inside. Rumble loves them; Zuzu wanted to play ball outside. How might each feel?",
    "Rumble loves board games: happy. Zuzu wanted to play ball: disappointed.", "A board game on a table in the club hut."),
];

/** Levels 4+: two friends, and a finer feeling (nervous, frustrated, lonely) on one side. */
export const SIDES_MORE: readonly SidesSc[] = [
  sd("more", "goose", "goose", side("bobbo", "goose", "watching birds", ["excited", "happy"]), side("hoot", "goose", "the goose, stepping back", ["nervous"]), ["proud", "lonely"],
    "A goose waddles up. Bobbo loves birds; Hoot steps back. How might each feel?",
    "Bobbo loves birds: excited. Hoot steps back: he might feel nervous.", "A big goose on the creek path."),
  sd("more", "stage", "stage", side("puff", "music", "singing on stage", ["excited", "happy"]), side("rumble", "stage", "going on stage, with wobbly knees", ["nervous"]), ["proud", "lonely"],
    "Show time! Puff loves the stage; Rumble's knees wobble. How might each feel?",
    "Puff loves the stage: excited. Rumble's knees wobble: he might feel nervous.", "A stage with a curtain at the club hut."),
  sd("more", "pairs", "pair", side("zuzu", "partner", "a partner", ["happy", "excited"]), side("gloop", "partner", "a partner", ["lonely", "sad"]), ["proud", "frustrated"],
    "Boat race pairs! Zuzu has a partner; Gloop doesn't. How might each feel?",
    "Zuzu has a partner: happy. Gloop wants one too: lonely.", "Paper boats lined up for a race."),
  sd("more", "climb", "wall", side("hoot", "wall", "climbing high", ["excited", "happy"]), side("bobbo", "wall", "the tall wall, holding the rail", ["nervous"]), ["proud", "lonely"],
    "Climbing wall! Hoot loves it; Bobbo grips the rail. How might each feel?",
    "Hoot loves climbing: excited. Bobbo grips the rail: he might feel nervous.", "A tall climbing wall."),
  sd("more", "windy", "wind", side("puff", "kite", "flying her kite", ["happy", "excited"]), side("rumble", "drawing", "drawing outside", ["frustrated"]), ["proud", "lonely"],
    "Wind again! Puff's kite flies. Rumble's paper keeps blowing away. How might each feel?",
    "Puff's kite flies: happy. Rumble's paper keeps blowing away: frustrated.", "Wind blowing a paper across the grass."),
  sd("more", "storm", "thunder", side("gloop", "thunder", "watching storms", ["excited"]), side("puff", "thunder", "the thunder, with her ears covered", ["nervous"]), ["proud", "lonely"],
    "Thunder! Gloop loves storms; Puff covers her ears. How might each feel?",
    "Gloop loves storms: excited. Puff covers her ears: she might feel nervous.", "A storm cloud over the creek path."),
  sd("more", "newhut", "hut", side("zuzu", "hut", "exploring new places", ["excited", "happy"]), side("hoot", "chair", "the old hut", ["sad", "disappointed"]), ["proud", "frustrated"],
    "New hut! Zuzu loves new places; Hoot misses the old one. How might each feel?",
    "Zuzu loves new places: excited. Hoot liked the old hut: sad.", "A new club hut by the creek."),
  sd("more", "knots", "shoelace", side("bobbo", "medal", "tying knots", ["proud", "happy"]), side("gloop", "kite", "flying his kite", ["frustrated"]), ["lonely", "nervous"],
    "Kite strings tangled. Bobbo untied his; Gloop's won't budge. How might each feel?",
    "Bobbo did it: proud. Gloop's knot won't budge: frustrated.", "Two tangled kite strings."),
  sd("more", "wheel", "wheel", side("rumble", "wheel", "the big wheel", ["excited", "happy"]), side("zuzu", "wheel", "the big wheel, with shaky hands", ["nervous"]), ["proud", "lonely"],
    "The big wheel! Rumble loves it; Zuzu's hands shake. How might each feel?",
    "Rumble loves the big wheel: excited. Zuzu's hands shake: she might feel nervous.", "The big wheel at the fair."),
  sd("more", "lanterns", "lantern", side("puff", "lantern", "the lantern walk", ["excited", "happy"]), side("bobbo", "partner", "someone to walk with", ["lonely", "sad"]), ["proud", "frustrated"],
    "Lantern walk! Puff walks with friends; Bobbo walks alone, wanting company. How might each feel?",
    "Puff walks with friends: excited. Bobbo wants company: lonely.", "Lanterns along the creek path at dusk."),
];

/**
 * Level 8+: a joke that felt different to each friend. The joker laughed ({happy}); the other friend's face shows hurt
 * ({sad, angry}). The joke is never about anyone's looks, body, family or background: only something they made. The
 * joker role rotates through all six friends; the hint is about impact, never blame.
 */
const jk = (id: string, joker: FriendId, other: FriendId, thing: Pic, made: string, say: string, model: string): SidesSc =>
  sd("joke", id, thing, side(joker, thing, `the joke about ${made}`, ["happy"]), side(other, thing, made, ["sad", "angry"], "sad"), [], say, model, `${made.replace(/^./, (s) => s.toUpperCase())}.`);
export const JOKES: readonly SidesSc[] = [
  jk("drawing", "puff", "rumble", "drawing", "Rumble's drawing", "Puff joked about Rumble's drawing and laughed. Rumble didn't. How might each feel?", "Puff laughed: she might feel happy. Rumble looks down: sad, or angry."),
  jk("song", "hoot", "zuzu", "music", "Zuzu's song", "Hoot joked about Zuzu's song and laughed. Zuzu didn't. How might each feel?", "Hoot laughed: he might feel happy. Zuzu looks down: sad, or angry."),
  jk("boat", "gloop", "bobbo", "boat", "Bobbo's boat", "Gloop joked about Bobbo's boat and laughed. Bobbo didn't. How might each feel?", "Gloop laughed: he might feel happy. Bobbo looks down: sad, or angry."),
  jk("tower", "zuzu", "gloop", "blocks", "Gloop's tower", "Zuzu joked about Gloop's tower and laughed. Gloop didn't. How might each feel?", "Zuzu laughed: she might feel happy. Gloop looks down: sad, or angry."),
  jk("kite", "bobbo", "puff", "paperkite", "Puff's kite", "Bobbo joked about Puff's kite and laughed. Puff didn't. How might each feel?", "Bobbo laughed: he might feel happy. Puff looks down: sad, or angry."),
  jk("castle", "rumble", "hoot", "sandcastle", "Hoot's sandcastle", "Rumble joked about Hoot's sandcastle and laughed. Hoot didn't. How might each feel?", "Rumble laughed: he might feel happy. Hoot looks down: sad, or angry."),
  jk("clay", "puff", "gloop", "clay", "Gloop's clay frog", "Puff joked about Gloop's clay frog and laughed. Gloop didn't. How might each feel?", "Puff laughed: she might feel happy. Gloop looks down: sad, or angry."),
  jk("hat", "hoot", "bobbo", "hat", "Bobbo's paper hat", "Hoot joked about Bobbo's paper hat and laughed. Bobbo didn't. How might each feel?", "Hoot laughed: he might feel happy. Bobbo looks down: sad, or angry."),
  jk("poster", "gloop", "puff", "poster", "Puff's club poster", "Gloop joked about Puff's club poster and laughed. Puff didn't. How might each feel?", "Gloop laughed: he might feel happy. Puff looks down: sad, or angry."),
  jk("cake", "zuzu", "rumble", "cake", "Rumble's cake", "Zuzu joked about Rumble's cake and laughed. Rumble didn't. How might each feel?", "Zuzu laughed: she might feel happy. Rumble looks down: sad, or angry."),
  jk("paint", "bobbo", "zuzu", "paint", "Zuzu's painting", "Bobbo joked about Zuzu's painting and laughed. Zuzu didn't. How might each feel?", "Bobbo laughed: he might feel happy. Zuzu looks down: sad, or angry."),
  jk("lantern", "rumble", "hoot", "lantern", "Hoot's lantern", "Rumble joked about Hoot's lantern and laughed. Hoot didn't. How might each feel?", "Rumble laughed: he might feel happy. Hoot looks down: sad, or angry."),
];

// ---------------------------------------------------------------- Bridge Opening (finale): what could help each friend

export interface Idea { id: string; pic: Pic; text: string }
export interface HelpSide { friend: FriendId; want: Pic; wantText: string; feel: Feel; idea: Idea }
export interface HelpSc { id: string; event: Pic; a: HelpSide; b: HelpSide; say: string; model: string; a11y: string }
/** The spare idea card on every finale board: it never fits (feelings aren't stopped on request). */
export const STOP_IDEA: Idea = { id: "stop", pic: "stop", text: "Tell them to stop feeling that way" };
const hs = (friend: FriendId, want: Pic, wantText: string, feel: Feel, id: string, pic: Pic, text: string): HelpSide => ({ friend, want, wantText, feel, idea: { id, pic, text } });
export const HELPS: readonly HelpSc[] = [
  { id: "rain", event: "rain", a: hs("zuzu", "kite", "her kite", "disappointed", "paperkite", "paperkite", "Make a paper kite together"), b: hs("gloop", "puddle", "puddles", "excited", "puddles", "together", "Jump in puddles together"),
    say: "Rain on kite day. Bring each friend an idea that fits what they wanted.", model: "Zuzu wanted a kite: make a paper kite. Gloop loves puddles: jump in them!", a11y: "Rain on the creek." },
  { id: "swim", event: "paint", a: hs("puff", "pool", "swimming", "disappointed", "swimplan", "together", "Plan a swim for tomorrow"), b: hs("rumble", "paint", "painting", "excited", "painttogether", "paint", "Paint a picture together"),
    say: "Painting, not swimming. Bring each friend an idea that fits what they wanted.", model: "Puff wanted to swim: plan a swim. Rumble loves painting: paint together!", a11y: "Paint pots at the club hut." },
  { id: "windy", event: "wind", a: hs("hoot", "drawing", "drawing", "frustrated", "holdpaper", "drawing", "Hold the paper down"), b: hs("bobbo", "kite", "his kite", "happy", "flykite", "together", "Fly the kite together"),
    say: "Windy day! Bring each friend an idea that fits what they wanted.", model: "Hoot wanted to draw: hold the paper down. Bobbo wanted his kite: fly it!", a11y: "Wind blowing across the grass." },
  // the next five: both thought bubbles show the same thing, so the feeling decides what could help (M6)
  { id: "goose", event: "goose", a: hs("gloop", "goose", "watching the goose", "excited", "watchgoose", "watch", "Watch the goose together"), b: hs("zuzu", "goose", "the goose, from far back", "nervous", "staybyzuzu", "low", "Stand back together"),
    say: "A goose waddles by. Bring each friend an idea that fits how they feel.", model: "Gloop is excited: watch the goose together. Zuzu is nervous: stand back together.", a11y: "A big goose on the path." },
  { id: "show", event: "music", a: hs("puff", "stage", "the stage", "excited", "clap", "cheer", "Clap for the song"), b: hs("hoot", "stage", "the stage", "nervous", "curtain", "together", "Help pull the curtain"),
    say: "Show time! Bring each friend an idea that fits how they feel.", model: "Puff is excited to sing: clap for her. Hoot is nervous: help with the curtain.", a11y: "A stage with a curtain." },
  { id: "race", event: "pair", a: hs("rumble", "boat", "racing his boat", "happy", "cheerboat", "cheer", "Cheer for the boat"), b: hs("bobbo", "partner", "a partner", "lonely", "bepartner", "partner", "Ask to be partners"),
    say: "Boat race! Bring each friend an idea that fits what they wanted.", model: "Rumble is racing his boat: cheer for it. Bobbo wants a partner: ask him!", a11y: "Paper boats lined up for a race." },
  { id: "creek", event: "stones", a: hs("zuzu", "stones", "finding stones", "excited", "stonehunt", "stones", "Look for stones together"), b: hs("gloop", "boat", "sailing his boat", "disappointed", "puddleboat", "puddle", "Sail boats in a puddle"),
    say: "The creek is low. Bring each friend an idea that fits what they wanted.", model: "Zuzu loves stones: hunt for stones. Gloop wanted to sail: try a puddle!", a11y: "A low creek with stones showing." },
  { id: "tag", event: "tag", a: hs("hoot", "tag", "playing tag", "happy", "playtag", "tag", "Play tag together"), b: hs("puff", "crayons", "drawing", "disappointed", "drawlater", "together", "Draw together after tag"),
    say: "Tag time! Bring each friend an idea that fits what they wanted.", model: "Hoot loves tag: play with him. Puff wanted to draw: draw together after.", a11y: "Friends playing tag." },
  { id: "wall", event: "wall", a: hs("zuzu", "wall", "the climbing wall", "excited", "cheerclimb", "cheer", "Cheer during the climb"), b: hs("rumble", "wall", "the climbing wall", "nervous", "lowsteps", "low", "Play on the low steps"),
    say: "Climbing wall! Bring each friend an idea that fits how they feel.", model: "Zuzu is excited: cheer her climb. Rumble is nervous: try the low steps.", a11y: "A tall climbing wall with low steps beside it." },
  { id: "storm", event: "thunder", a: hs("bobbo", "thunder", "the storm", "excited", "clouds", "watch", "Watch the clouds from the hut"), b: hs("puff", "thunder", "the storm", "nervous", "walkback", "hut", "Walk back to the hut together"),
    say: "Thunder! Bring each friend an idea that fits how they feel.", model: "Bobbo is excited: watch the clouds. Puff is nervous: walk her back to the hut.", a11y: "A storm cloud over the path." },
  { id: "newhut", event: "hut", a: hs("gloop", "hut", "exploring new places", "excited", "explore", "together", "Explore the new hut together"), b: hs("hoot", "chair", "the old hut", "sad", "oldchair", "chair", "Bring the old chair along"),
    say: "A new hut! Bring each friend an idea that fits what they wanted.", model: "Gloop loves new places: explore together. Hoot misses the old hut: bring his chair.", a11y: "A new club hut." },
  { id: "songs", event: "music", a: hs("rumble", "music", "singing", "happy", "singalong", "music", "Sing along together"), b: hs("zuzu", "story", "a story", "disappointed", "readstory", "together", "Read a story after"),
    say: "Song time! Bring each friend an idea that fits what they wanted.", model: "Rumble loves singing: sing along. Zuzu wanted a story: read one after.", a11y: "Music notes in the hut." },
  { id: "hot", event: "beach", a: hs("puff", "shade", "a shady spot", "disappointed", "shaderead", "shade", "Find some shade together"), b: hs("bobbo", "pool", "splashing", "happy", "splash", "together", "Splash in the pool together"),
    say: "A very hot day! Bring each friend an idea that fits what they wanted.", model: "Puff wants shade: find some together. Bobbo loves splashing: splash with him!", a11y: "A hot sun over the creek." },
  { id: "fair", event: "wheel", a: hs("hoot", "wheel", "the big wheel", "excited", "ride", "wheel", "Ride the big wheel together"), b: hs("gloop", "wheel", "the big wheel", "nervous", "train", "train", "Ride the little train together"),
    say: "At the fair! Bring each friend an idea that fits how they feel.", model: "Hoot is excited: ride the big wheel. Gloop is nervous: ride the little train.", a11y: "The big wheel and a little train at the fair." },
];

// ---------------------------------------------------------------- Good Listener

export type ListenPic = "nod" | "wait" | "fidget" | "over" | "away";
export const LISTEN_RIGHT: readonly ListenPic[] = ["nod", "wait", "fidget"];
/** Picture card captions (generic, spoken): actions, never their value. No card uses eye contact as the cue (J6.1 rule 5). */
export const LISTEN_TEXT: Record<ListenPic, string> = {
  nod: "Nods and lets them finish",
  wait: "Waits quietly for them to finish",
  fidget: "Squeezes a stone and lets them finish",
  over: "Talks at the same time",
  away: "Runs off to play ball",
};
export interface ListenSc { id: string; talker: FriendId; listener: FriendId; thing: Pic; right: ListenPic; say: string; model: string }
const ls = (id: string, talker: FriendId, listener: FriendId, thing: Pic, right: ListenPic, about: string): ListenSc => ({
  id, talker, listener, thing, right,
  say: `${FRIEND_NAME[talker]} is telling ${FRIEND_NAME[listener]} about ${about}. Which picture shows ${FRIEND_NAME[listener]} listening?`,
  model: right === "fidget"
    ? `${FRIEND_NAME[listener]} squeezes a stone and lets ${FRIEND_NAME[talker]} finish. That's listening.`
    : `${FRIEND_NAME[listener]} pays attention and lets ${FRIEND_NAME[talker]} finish. That's listening.`,
});
export const LISTENS: readonly ListenSc[] = [
  ls("kite", "zuzu", "gloop", "kite", "nod", "her kite"),
  ls("shell", "puff", "hoot", "shell", "wait", "a shell"),
  ls("song", "bobbo", "rumble", "music", "fidget", "his song"),
  ls("dream", "gloop", "zuzu", "rainbow", "nod", "a rainbow"),
  ls("boat", "rumble", "puff", "boat", "wait", "his boat"),
  ls("camp", "hoot", "bobbo", "suitcase", "fidget", "the camp trip"),
  ls("puzzle", "zuzu", "rumble", "puzzle", "wait", "a puzzle"),
  ls("goose", "bobbo", "gloop", "goose", "nod", "a goose"),
  ls("cake", "puff", "zuzu", "cake", "fidget", "her cake"),
  ls("bike", "rumble", "hoot", "bike", "nod", "his bike"),
  ls("stones", "gloop", "puff", "stones", "fidget", "creek stones"),
  ls("lantern", "hoot", "rumble", "lantern", "wait", "his lantern"),
];

export interface AskSc { id: string; talker: FriendId; listener: FriendId; thing: Pic; about: string; good: readonly string[]; dismiss: string; topic: string; say: string }
/** Changes of topic (questions, but not about what the friend is telling). */
export const TOPICS: readonly string[] = ["Want to see my rock?", "Can we play tag now?", "Where is my hat?", "Is it snack time yet?", "Do you want to race?", "Can I go first on the swing?"];
const ak = (id: string, talker: FriendId, listener: FriendId, thing: Pic, about: string, good: string[], dismiss: string, topic: number): AskSc => ({
  id, talker, listener, thing, about, good, dismiss, topic: TOPICS[topic]!,
  say: `${FRIEND_NAME[talker]} tells ${FRIEND_NAME[listener]} about ${about}. What could ${FRIEND_NAME[listener]} ask to hear more?`,
});
export const ASKS: readonly AskSc[] = [
  ak("kite", "zuzu", "gloop", "kite", "her kite", ["What color is your kite?", "How high did it fly?"], "Kites are boring.", 0),
  ak("shell", "puff", "hoot", "shell", "a shell she found", ["Where did you find it?"], "Shells are boring.", 1),
  ak("song", "bobbo", "rumble", "music", "his new song", ["What is your song about?", "Can you hum a bit?"], "I don't like songs.", 2),
  ak("boat", "rumble", "puff", "boat", "his paper boat", ["How did you fold it?"], "Boats are silly.", 3),
  ak("camp", "hoot", "bobbo", "suitcase", "the camp trip", ["What did you do at camp?", "Where did you sleep?"], "Camp sounds boring.", 4),
  ak("puzzle", "zuzu", "rumble", "puzzle", "her puzzle", ["What picture does it make?"], "Puzzles are too easy.", 5),
  ak("goose", "bobbo", "gloop", "goose", "a goose he saw", ["What did the goose do?", "How big was it?"], "Geese are boring.", 0),
  ak("cake", "puff", "zuzu", "cake", "the cake she baked", ["What kind of cake is it?"], "I don't care about cake.", 1),
  ak("bike", "rumble", "hoot", "bike", "his bike ride", ["Where did you ride?", "Was it fast?"], "Bikes are boring.", 2),
  ak("stones", "gloop", "puff", "stones", "his creek stones", ["Which stone is your favorite?"], "Stones are just rocks.", 3),
  ak("lantern", "hoot", "rumble", "lantern", "his lantern", ["How did you make it?", "Does it glow?"], "Lanterns are silly.", 4),
  ak("fair", "zuzu", "bobbo", "fair", "the fair", ["What rides did you go on?"], "The fair is boring.", 5),
];

// ---------------------------------------------------------------- A Real Sorry

export interface SorrySc {
  id: string;
  bumper: FriendId;
  other: FriendId;
  event: Pic;
  /** the three parts: what happened (in a sorry), and a way to make it right */
  what: string;
  fix: string;
  but: string;
  /** "fix": the partial sorry has sorry + what happened (the fix is missing); "what": it has sorry + the fix */
  missing: "fix" | "what";
  say: string;
  sayMissing: string;
  model: string;
  modelMissing: string;
  a11y: string;
}
const sr = (id: string, bumper: FriendId, other: FriendId, event: Pic, happened: string, what: string, fix: string, but: string, missing: "fix" | "what", a11y: string): SorrySc => {
  const B = FRIEND_NAME[bumper];
  const O = FRIEND_NAME[other];
  return {
    id, bumper, other, event, what, fix, but, missing, a11y,
    say: `${B} ${happened} by accident. Which is a real sorry?`,
    sayMissing: missing === "fix" ? `${B} says: "Sorry I ${what}." What could ${B} add?` : `${B} says: "Sorry! ${fix}" What could ${B} add?`,
    model: `That sorry says what happened, and offers to make it right. ${O} might feel better.`,
    modelMissing: missing === "fix" ? `${B} said sorry and what happened. Now: a way to make it right.` : `${B} said sorry and offered help. Now: say what happened.`,
  };
};
export const SORRIES: readonly SorrySc[] = [
  sr("tower", "gloop", "zuzu", "tower", "bumped Zuzu's tower", "bumped your tower", "Can I help build it again?", "but your tower was right in the way of my feet.", "fix", "A block tower knocked over."),
  sr("paint", "zuzu", "hoot", "paint", "spilled paint on Hoot's drawing", "spilled paint on your drawing", "Can I help you make a new one?", "but your drawing was too close to me.", "fix", "Paint spilled on a drawing."),
  sr("castle", "bobbo", "puff", "sandcastle", "stepped on Puff's sandcastle", "stepped on your castle", "Can I help you fix it?", "but you built it right in the middle of the path.", "fix", "A squashed sandcastle."),
  sr("splash", "puff", "rumble", "puddle", "splashed mud on Rumble's picture", "splashed mud on your picture", "Can I help you wipe it off?", "but you were standing too close.", "what", "A muddy picture by a puddle."),
  sr("book", "hoot", "gloop", "book", "tore a page of Gloop's book", "tore your book's page", "Can I help tape it?", "but that old page was already loose and falling out anyway.", "fix", "A book with a torn page."),
  sr("kite", "rumble", "bobbo", "kite", "bent Bobbo's kite", "bent your kite", "Can I help you fix it?", "but it was a wobbly kite anyway.", "what", "A bent kite."),
  sr("poster", "gloop", "puff", "poster", "spilled juice on Puff's poster", "spilled juice on your poster", "Can I help you dry it?", "but your poster was on my table where I always sit.", "fix", "Juice spilled on a club poster."),
  sr("crayon", "zuzu", "bobbo", "crayon", "snapped Bobbo's crayon", "snapped your crayon", "You can use mine.", "but it was only a short little crayon anyway.", "what", "A snapped crayon."),
  sr("boat", "bobbo", "hoot", "boat", "squashed Hoot's paper boat", "squashed your boat", "Can I help fold a new one?", "but you left it on the bench.", "fix", "A squashed paper boat."),
  sr("shell", "puff", "zuzu", "shell", "bumped Zuzu, and her shell fell", "bumped you", "Can I help find your shell?", "but you stopped walking much too fast in front of me.", "what", "A shell on the ground."),
  sr("clay", "hoot", "rumble", "clay", "knocked Rumble's clay frog off the table", "knocked your frog off", "Can I help make it again?", "but it was too near the edge.", "fix", "A squashed clay frog."),
  sr("hat", "rumble", "gloop", "hat", "sat on Gloop's paper hat", "sat on your hat", "Can I help make a new one?", "but you put it on my seat, so it's your fault.", "fix", "A squashed paper hat."),
];
/** The "Sorry!" that runs off (card text and its spoken caption). */
export const SORRY_RUN = "Sorry!";
export const SORRY_RUN_SAY = "Says Sorry! and runs off.";
/** A Real Sorry · missing: the two less helpful additions (quoted distractor cards). */
export const BLAME = "But you put it in my way.";
export const WHATEVER = "Whatever.";

// ---------------------------------------------------------------- Help Signal

export type Lamp = "try" | "ask" | "now";
export const LAMP_TEXT: Record<Lamp, string> = { try: "Try it first", ask: "Ask for help", now: "Tell a trusted grown-up right away" };
export type CardLevel = "try" | "ask" | "both" | "now";
export interface SignalCard { id: string; level: CardLevel; friend: FriendId; pic: Pic; text: string }
/**
 * Situation cards. "try": a small thing a friend can do alone; "ask": something they can't do safely alone (too high,
 * too heavy, over the fence); "both": try first or ask, both fit; "now": someone hurt, lost or unsafe, or someone who
 * keeps being unkind: only "Tell a trusted grown-up right away" fits. Non-graphic wording only (J6.1 rule 8).
 */
export const CARDS: readonly SignalCard[] = [
  { id: "pencil", level: "try", friend: "gloop", pic: "crayon", text: "Gloop dropped his pencil." },
  { id: "shoe", level: "try", friend: "zuzu", pic: "shoelace", text: "Zuzu's shoe slipped off." },
  { id: "paper", level: "try", friend: "puff", pic: "letter", text: "Puff's paper fell on the floor." },
  { id: "blocks", level: "try", friend: "hoot", pic: "blocks", text: "Hoot's little tower fell over." },
  { id: "cap", level: "try", friend: "rumble", pic: "hat", text: "Rumble's cap fell off." },
  { id: "page", level: "try", friend: "bobbo", pic: "book", text: "Bobbo's bookmark fell out of his book." },
  { id: "crayons", level: "try", friend: "zuzu", pic: "crayons", text: "Zuzu's crayons rolled off the table." },
  { id: "drip", level: "try", friend: "gloop", pic: "puddle", text: "Gloop spilled a little water." },
  { id: "tree", level: "ask", friend: "puff", pic: "tree-kite", text: "Puff's kite is stuck high in a tree." },
  { id: "shelf", level: "ask", friend: "gloop", pic: "shelf", text: "Gloop can't reach the paint on the top shelf." },
  { id: "fence", level: "ask", friend: "hoot", pic: "ball", text: "Hoot's ball went over the club fence." },
  { id: "table", level: "ask", friend: "bobbo", pic: "game", text: "Bobbo needs to move the big, heavy table." },
  { id: "shed", level: "ask", friend: "rumble", pic: "ball", text: "Rumble's ball rolled under the heavy shed." },
  { id: "roof", level: "ask", friend: "zuzu", pic: "hut", text: "Zuzu's ball is stuck on the hut roof." },
  { id: "jar", level: "both", friend: "hoot", pic: "glue", text: "Hoot can't open the glue jar." },
  { id: "zip", level: "both", friend: "puff", pic: "zip", text: "Puff's coat zip is stuck." },
  { id: "puzzle", level: "both", friend: "rumble", pic: "puzzle", text: "Rumble's puzzle is very tricky." },
  { id: "knot", level: "both", friend: "bobbo", pic: "shoelace", text: "Bobbo's lace has a tight knot." },
  { id: "string", level: "both", friend: "zuzu", pic: "kite", text: "Zuzu's kite string is tangled." },
  { id: "strap", level: "both", friend: "rumble", pic: "suitcase", text: "Rumble's bag strap snapped off." },
  { id: "lid", level: "both", friend: "gloop", pic: "snack", text: "Gloop can't open his snack box." },
  { id: "fell", level: "now", friend: "gloop", pic: "hurt", text: "Gloop fell. He's hurt and can't get up." },
  { id: "lostfair", level: "now", friend: "hoot", pic: "lost", text: "Puff sees that Hoot is lost at the fair." },
  { id: "unkind", level: "now", friend: "bobbo", pic: "unkind", text: "Someone keeps being unkind to Bobbo at the club." },
  { id: "glass", level: "now", friend: "hoot", pic: "glass", text: "Hoot found broken glass on the path." },
  { id: "frame", level: "now", friend: "zuzu", pic: "climb", text: "Zuzu is stuck up high and feels unsafe." },
  { id: "push", level: "now", friend: "rumble", pic: "unkind", text: "Someone keeps pushing Rumble in line." },
  { id: "lostpath", level: "now", friend: "rumble", pic: "lost", text: "Gloop sees that Rumble is lost on the creek path." },
  { id: "take", level: "now", friend: "puff", pic: "unkind", text: "Someone keeps taking Puff's things." },
  { id: "hurtcamp", level: "now", friend: "rumble", pic: "hurt", text: "Rumble is hurt at camp and can't get up." },
  { id: "unsafe", level: "now", friend: "zuzu", pic: "unkind", text: "Someone made Zuzu feel unsafe." },
];
/** Which lamps a card accepts. */
export function lampsFor(level: CardLevel, threeLamps = true): Lamp[] {
  if (level === "both") return ["try", "ask"];
  // asking a grown-up for help with a too-high or too-heavy problem is never a mistake: with the third lamp it fits too
  if (level === "ask") return threeLamps ? ["ask", "now"] : ["ask"];
  return [level];
}

export interface AnotherSc { id: string; friend: FriendId; pic: Pic; problem: string; say: string; a11y: string }
/**
 * Help Signal · keep telling: a friend told one grown-up, who was too busy to help. The problems are repeated unkindness
 * or something unsafe (never an injury: a grown-up is never shown too busy for someone hurt). The problem sentence is on
 * screen; the prompt says it too.
 */
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const an = (id: string, friend: FriendId, pic: Pic, problem: string): AnotherSc => ({
  id, friend, pic, problem,
  say: `${problem} ${cap(FRIEND_PRONOUN[friend].he)} told a busy grown-up. What could ${FRIEND_PRONOUN[friend].he} do?`,
  a11y: `${problem} ${FRIEND_NAME[friend]} told a grown-up, but the grown-up is busy carrying boxes.`,
});
export const ANOTHERS: readonly AnotherSc[] = [
  an("unkind", "bobbo", "unkind", "Someone keeps being unkind to Bobbo."),
  an("push", "rumble", "unkind", "Someone keeps pushing Rumble."),
  an("take", "puff", "unkind", "Someone keeps taking Puff's things."),
  an("glass", "hoot", "glass", "Hoot saw broken glass."),
  an("unsafe", "zuzu", "unkind", "Someone made Zuzu feel unsafe."),
  an("names", "gloop", "unkind", "Someone keeps calling Gloop names."),
  an("fence", "puff", "broken", "Puff saw a broken railing."),
  an("bump", "hoot", "unkind", "Someone keeps bumping Hoot on purpose."),
  an("hide", "zuzu", "unkind", "Someone keeps hiding Zuzu's bag."),
  an("leftout", "rumble", "unkind", "Someone keeps leaving Rumble out."),
  an("frame", "gloop", "broken", "Gloop saw a broken jungle gym."),
  an("scare", "bobbo", "unkind", "Someone keeps scaring Bobbo."),
];
/** The right card has three wordings (all "tell another trusted grown-up"); the two that don't help yet have two each. */
export const ANOTHER_RIGHT: readonly string[] = ["Tell another trusted grown-up", "Tell a different grown-up", "Tell another grown-up nearby"];
export const ANOTHER_SECRET: readonly string[] = ["Keep it to yourself", "Keep it a secret"];
export const ANOTHER_GIVEUP: readonly string[] = ["Give up and stop trying", "Stop telling anyone"];
