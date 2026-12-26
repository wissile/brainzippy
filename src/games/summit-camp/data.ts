/**
 * Snug's Summit Camp: the authored scenario banks (DATA only, no logic). Spec: docs/curriculum/social-emotional.md §J4,
 * safety rules §J6.1. Every scenario is fictional and set on the camp trip (never in a family or a home); the cast is
 * the Critter Crew and Snug only; no real app, brand, handle, link or number appears anywhere. The "less kind" roles
 * (asking someone to go along, posting or laughing at a photo) rotate between five Crew members and are never Snug or
 * Hoot (the helper). Unit-tested in tests/unit/summit-camp.test.ts (blocked words, role rotation, chat rules, pools).
 *
 * Voice: every text here is spoken by a line in voice.json (built from ./lines.ts); a card's line id is in its `say`.
 */

export const MATES = ["hoot", "zuzu", "bobbo", "gloop", "puff", "rumble"] as const;
export type Mate = (typeof MATES)[number];
export const NAME: Record<Mate, string> = { hoot: "Hoot", zuzu: "Zuzu", bobbo: "Bobbo", gloop: "Gloop", puff: "Puff", rumble: "Rumble" };
/** The Crew's pronouns (as in Feelings Garden's bank). */
export const PRON: Record<Mate, { he: string; him: string; his: string }> = {
  hoot: { he: "he", him: "him", his: "his" },
  zuzu: { he: "she", him: "her", his: "her" },
  bobbo: { he: "he", him: "him", his: "his" },
  gloop: { he: "he", him: "him", his: "his" },
  puff: { he: "she", him: "her", his: "her" },
  rumble: { he: "he", him: "him", his: "his" },
};
/** Each teammate's strength (spec J4.2), shown in words and with an icon on every teammate card. */
export const STRENGTH: Record<Mate, string> = {
  hoot: "reads maps",
  zuzu: "keeps a clear trip log",
  bobbo: "double-checks every list",
  gloop: "great with knots and tents",
  puff: "shares out food fairly",
  rumble: "keeps a steady pace",
};
export type StrengthIcon = "map" | "log" | "list" | "knot" | "bowl" | "steps";
export const ICON: Record<Mate, StrengthIcon> = { hoot: "map", zuzu: "log", bobbo: "list", gloop: "knot", puff: "bowl", rumble: "steps" };
/** The helper never takes a less kind role (J0 answer rule 7). */
export const HELPER: Mate = "hoot";

// ---------------------------------------------------------------- Team Roles (sel.team.roles)

/** A camp task. `mates[0]` is the teammate whose stated strength fits; a second entry is just as right (match only). */
export interface Task { id: string; text: string; mates: readonly Mate[] }
/** Tasks that exactly one stated strength fits (Team Roles · choose, Route Briefing and match). */
export const TASKS: readonly Task[] = [
  { id: "lake", text: "find the lake trail on the map", mates: ["hoot"] },
  { id: "nextcamp", text: "work out which path leads to the next camp", mates: ["hoot"] },
  { id: "ridge", text: "check on the map how far it is to the ridge", mates: ["hoot"] },
  { id: "crossing", text: "spot on the map where the trail crosses the river", mates: ["hoot"] },
  { id: "notes", text: "write today's notes in the trip log", mates: ["zuzu"] },
  { id: "stops", text: "keep a record of each camp stop in the log", mates: ["zuzu"] },
  { id: "weather", text: "note the weather in the trip log each morning", mates: ["zuzu"] },
  { id: "writeup", text: "write up the day's walk for the camp notebook", mates: ["zuzu"] },
  { id: "packing", text: "check every item on the packing list", mates: ["bobbo"] },
  { id: "gear", text: "go over the gear list before setting off", mates: ["bobbo"] },
  { id: "leftbehind", text: "tick off the list so nothing is left at camp", mates: ["bobbo"] },
  { id: "carries", text: "double-check the list of who carries what", mates: ["bobbo"] },
  { id: "foodbag", text: "tie the rope to hang the food bag", mates: ["gloop"] },
  { id: "pitch", text: "pitch the tent so it stays up in the wind", mates: ["gloop"] },
  { id: "loose", text: "fix the loose rope on the tent", mates: ["gloop"] },
  { id: "cover", text: "tie the cover over the bags", mates: ["gloop"] },
  { id: "snacks", text: "share the trail snacks out fairly", mates: ["puff"] },
  { id: "lunch", text: "split lunch so everyone gets the same", mates: ["puff"] },
  { id: "fruit", text: "share out the fruit at the rest stop", mates: ["puff"] },
  { id: "breakfast", text: "share out breakfast so nobody misses out", mates: ["puff"] },
  { id: "back", text: "walk at the back so nobody gets left behind", mates: ["rumble"] },
  { id: "climb", text: "set a steady pace on the long climb", mates: ["rumble"] },
  { id: "together", text: "keep the group together on the trail", mates: ["rumble"] },
  { id: "hill", text: "lead a slow, steady walk up the hill", mates: ["rumble"] },
];
/** Tasks two stated strengths fit (Team Roles · match from level 1; `accept` holds the second teammate). */
export const DUAL_TASKS: readonly Task[] = [
  { id: "plansnacks", text: "plan the snacks for each day", mates: ["puff", "bobbo"] },
  { id: "camped", text: "keep track of where the team has camped", mates: ["zuzu", "hoot"] },
  { id: "tentparts", text: "check all the tent parts are packed", mates: ["gloop", "bobbo"] },
  { id: "howlong", text: "work out how long the walk will take", mates: ["hoot", "rumble"] },
];

/** Team Roles · include (L8): a planning moment where one teammate hasn't spoken yet. Quiet is never a problem to fix. */
export interface Planning { id: string; text: string; quiet: Mate }
export const PLANNING: readonly Planning[] = [
  { id: "route2", text: "Planning the route for day two", quiet: "gloop" },
  { id: "lunchstop", text: "Picking the lunch stop", quiet: "rumble" },
  { id: "jobs", text: "Sharing out the camp jobs", quiet: "zuzu" },
  { id: "game", text: "Choosing the evening game", quiet: "puff" },
  { id: "start", text: "Deciding what time to start", quiet: "bobbo" },
  { id: "name", text: "Naming the team's camp", quiet: "hoot" },
  { id: "river", text: "Planning the river crossing", quiet: "puff" },
  { id: "view", text: "Choosing which viewpoint to visit", quiet: "gloop" },
  { id: "tents", text: "Deciding where to pitch the tents", quiet: "bobbo" },
  { id: "summitsnack", text: "Picking the snack for the summit", quiet: "zuzu" },
  { id: "lastday", text: "Planning the last day's walk", quiet: "hoot" },
  { id: "flag", text: "Designing the team flag", quiet: "rumble" },
];
/** Option cards (no names: the prompt names the quiet teammate). */
export const INCLUDE_OK = [
  { id: "ask", text: "Ask what they think, and say passing is fine" },
  { id: "round", text: "Go round the group so everyone gets a turn" },
  { id: "think", text: "Give everyone a minute to think, then share" },
] as const;
export const INCLUDE_NO = [
  { id: "decide", text: "Decide for them without asking" },
  { id: "skip", text: "Skip them to save time" },
  { id: "loudest", text: "Go with whoever talks the loudest" },
] as const;

// ---------------------------------------------------------------- Read the Message (sel.persp.tone)

/**
 * Read the Message · read (L1): a short reply after a plan change, in a fictional camp chat. Snug's post says what
 * changed; the reply could be read more than one way.
 */
export interface Reply { id: string; writer: Mate; change: string; text: string }
export const REPLIES: readonly Reply[] = [
  { id: "fine", writer: "zuzu", change: "The lunch stop moves from the lake to the bridge.", text: "fine." },
  { id: "ok", writer: "bobbo", change: "The team picked the other route idea.", text: "ok" },
  { id: "sure", writer: "puff", change: "Puff has the washing-up turn tonight.", text: "sure, whatever works" },
  { id: "k", writer: "rumble", change: "Tomorrow starts an hour earlier.", text: "k." },
  { id: "ifyousay", writer: "gloop", change: "The team chose the long trail, not the short one.", text: "if you say so" },
  { id: "noted", writer: "hoot", change: "Hoot's tent spot goes to the gear pile.", text: "noted." },
  { id: "wow", writer: "bobbo", change: "Wake-up time is now 6 o'clock.", text: "wow, early then" },
  { id: "great", writer: "puff", change: "The forecast says drizzle all afternoon.", text: "great." },
  { id: "dots", writer: "rumble", change: "The evening game is swapped for an early night.", text: "..." },
  { id: "whatever", writer: "gloop", change: "Two camp spots are still being decided.", text: "whatever you all think" },
  { id: "guess", writer: "zuzu", change: "The river crossing moves to the morning.", text: "sounds like a plan i guess" },
  { id: "hahaok", writer: "hoot", change: "The team picked a different team name.", text: "haha ok" },
  { id: "right", writer: "puff", change: "Choosing the snack moves to tomorrow.", text: "right." },
  { id: "cool", writer: "gloop", change: "The knot lesson moves to after lunch.", text: "cool cool" },
];
/** Fair readings (hedged: a short reply can be read more than one way). Every one is accepted wherever it is offered. */
export const READ_OK = [
  { id: "unsure", text: "Hard to tell from so few words" },
  { id: "unhappy", text: "Could be a bit unhappy about the change" },
  { id: "busy", text: "Possibly just busy right now" },
  { id: "fine", text: "Might be fine with it" },
] as const;
/** Readings that claim certainty or jump to a big conclusion from a short reply. */
export const READ_NO = [
  { id: "happy", text: "Definitely happy about it", kind: "certain" },
  { id: "furious", text: "Clearly furious with everyone", kind: "certain" },
  { id: "quit", text: "Has given up on the team", kind: "jump" },
  { id: "leave", text: "Wants to leave the trip", kind: "jump" },
] as const;

/** Read the Message · rewrite (L7): news to tell the team; one clear, kind version and less clear or less kind ones. */
export type ToneKind = "caps" | "sarcasm" | "blame" | "vague";
export interface News { id: string; writer: Mate; news: string; clear: string; others: Partial<Record<ToneKind, string>> }
export const NEWS: readonly News[] = [
  { id: "seven", writer: "zuzu", news: "tomorrow starts at 7", clear: "Heads up: we're starting at 7 tomorrow. See you by the tents!", others: { caps: "START AT 7. DON'T BE LATE.", sarcasm: "Starting at 7, if anyone even reads this...", vague: "Something's changed for tomorrow." } },
  { id: "forest", writer: "bobbo", news: "the lake trail is closed, so the team takes the forest path", clear: "The lake trail is closed, so we'll take the forest path instead.", others: { caps: "LAKE TRAIL CLOSED. FOREST PATH. OK?", sarcasm: "Great, the lake trail is closed. Fantastic planning, everyone.", blame: "The lake trail is closed, thanks to whoever picked it." } },
  { id: "pegs", writer: "gloop", news: "the tent pegs were left at the last camp", clear: "We left the tent pegs at the last camp. Can someone help me make a plan?", others: { caps: "WHO LEFT THE TENT PEGS???", sarcasm: "Oh good, no tent pegs. Love that for us.", vague: "Bit of a problem with the tent." } },
  { id: "dishes", writer: "rumble", news: "it's Puff's washing-up turn tonight", clear: "Puff, it's your washing-up turn tonight. Shout if you'd like to swap.", others: { caps: "PUFF. WASHING UP. NOW.", sarcasm: "I guess the dishes will wash themselves again?", blame: "Some people always forget their washing-up turn." } },
  { id: "bridge", writer: "puff", news: "lunch is at the bridge today, not the lake", clear: "Lunch is at the bridge today, not the lake. See you there!", others: { caps: "LUNCH. BRIDGE. NOT LAKE.", vague: "Lunch is somewhere else.", sarcasm: "Lunch moved again. Shocking, I know." } },
  { id: "bottle", writer: "hoot", news: "one more water bottle needs filling before the team goes", clear: "We need one more water bottle filled before we go. Can someone grab it?", others: { caps: "SOMEONE FILL THE LAST BOTTLE.", sarcasm: "I suppose I'll fill everyone's bottles again, then.", vague: "Bottles." } },
  { id: "wetmap", writer: "zuzu", news: "the map got wet", clear: "The map got wet. Let's look at it together at the next stop.", others: { caps: "THE MAP IS SOAKED!!!", sarcasm: "Nice one, the map's soaked.", blame: "Someone got the map wet. Again." } },
  { id: "behind", writer: "bobbo", news: "the team is behind, so packing up needs to be quick", clear: "We're a bit behind, so let's pack up quickly. I can help anyone who needs it.", others: { caps: "HURRY UP, EVERYONE!!!", sarcasm: "Take your time, it's not like we have a summit to reach.", blame: "We're behind because some people are so slow." } },
  { id: "late", writer: "gloop", news: "Rumble's group will be about an hour late", clear: "Rumble's group will be about an hour late. Let's save them a spot.", others: { caps: "RUMBLE'S GROUP IS LATE.", vague: "Some people are late.", sarcasm: "Rumble's group is late. What a surprise." } },
  { id: "shorter", writer: "puff", news: "tomorrow's walk is shorter, so the start can be later", clear: "Tomorrow's walk is shorter than planned, so we can start a bit later.", others: { caps: "WALK SHORTER. START LATER.", vague: "Plans changed again." } },
  { id: "rope", writer: "rumble", news: "someone else needs to carry the rope today", clear: "Can someone carry the rope today? I've got the tent.", others: { caps: "SOMEONE TAKE THE ROPE.", sarcasm: "I guess I'm carrying everything again.", vague: "Rope." } },
  { id: "debrief", writer: "hoot", news: "the evening debrief moves from 8 to 7", clear: "The evening debrief is at 7 now, not 8. See you there.", others: { caps: "DEBRIEF AT 7!!!", vague: "Debrief time changed.", sarcasm: "Debrief moved. Try to keep up." } },
];

// ---------------------------------------------------------------- Stress Toolkit (sel.calm.stress)

/** Body signs drawn on the teammate (never colour): heartbeat lines, tight-shoulder marks, fluttery-tummy marks, sweaty paws, a bouncing knee. */
export type Sign = "heart" | "shoulders" | "tummy" | "paws" | "fidget";
export const SIGN_TEXT: Record<Sign, string> = {
  heart: "a racing heart",
  shoulders: "tight shoulders",
  tummy: "a fluttery tummy",
  paws: "sweaty paws",
  fidget: "a bouncing knee",
};
/** A teammate before something big (nothing dangerous, nothing about health). */
export interface Moment { id: string; friend: Mate; event: string; signs: readonly [Sign, Sign] }
export const MOMENTS: readonly Moment[] = [
  { id: "crossing", friend: "bobbo", event: "leads the river crossing tomorrow", signs: ["heart", "shoulders"] },
  { id: "route", friend: "zuzu", event: "reads the route out loud to the whole team", signs: ["tummy", "paws"] },
  { id: "knot", friend: "gloop", event: "shows everyone the new knot for the first time", signs: ["heart", "fidget"] },
  { id: "talk", friend: "puff", event: "gives the evening debrief talk", signs: ["shoulders", "tummy"] },
  { id: "walk", friend: "rumble", event: "leads the morning walk for the first time", signs: ["heart", "tummy"] },
  { id: "map", friend: "hoot", event: "explains the map to Snug and the team", signs: ["paws", "shoulders"] },
  { id: "stones", friend: "zuzu", event: "goes first across the stepping stones", signs: ["heart", "fidget"] },
  { id: "cards", friend: "bobbo", event: "teaches the team a new card game", signs: ["tummy", "fidget"] },
  { id: "spot", friend: "gloop", event: "chooses the camp spot for the whole team", signs: ["shoulders", "paws"] },
  { id: "climb", friend: "puff", event: "starts the last climb to the summit", signs: ["heart", "paws"] },
  { id: "idea", friend: "rumble", event: "tells the team about his route idea", signs: ["shoulders", "fidget"] },
  { id: "tent", friend: "hoot", event: "puts up the tent with everyone watching", signs: ["tummy", "heart"] },
];
/** Stress Toolkit · body: fair readings of the signs (accepted) and unhelpful ones (an ability label, quitting, "only me"). */
export const BODY_OK = [
  { id: "ready", text: "A body getting ready for something big: that's stress" },
  { id: "nervous", text: "Feeling nervous before something new" },
] as const;
export const BODY_NO = [
  { id: "label", text: "Proof of not being cut out for it" },
  { id: "quit", text: "A sign to give up on it" },
  { id: "only", text: "Something nobody else ever feels" },
] as const;
/** Stress Toolkit · step: helpful steps (accepted) and steps that don't help yet. */
export const STEP_OK = [
  { id: "practise", text: "Practise it once with a teammate first" },
  { id: "breathe", text: "Take a few slow breaths before starting" },
  { id: "tell", text: "Tell Snug how it feels" },
  { id: "small", text: "Break it into small steps" },
] as const;
export const STEP_NO = [
  { id: "allnight", text: "Stay up all night going over it" },
  { id: "skip", text: "Skip it and pretend it isn't happening" },
  { id: "worst", text: "Go over every way it could go badly" },
] as const;

// ---------------------------------------------------------------- Goal Ladder (sel.persist.strategy)

/** Goal Ladder · order (L4): steps where each one needs the one before it (the only order that works). */
export interface Plan { id: string; title: string; steps: readonly string[] }
export const PLANS: readonly Plan[] = [
  { id: "river", title: "Crossing the river", steps: ["Find the river crossing on the map", "Walk to the crossing", "Cross one stepping stone at a time", "Regroup on the far bank"] },
  { id: "tent", title: "Putting up the tent", steps: ["Unpack the tent bag", "Fit the poles together", "Raise the tent", "Put the sleeping bags inside"] },
  { id: "water", title: "Water for the climb", steps: ["Fill the bottles at the camp tap", "Pack the bottles in the bags", "Carry them up the trail"] },
  { id: "ideas", title: "Choosing a route", steps: ["Collect everyone's route ideas", "Choose one idea together", "Mark the chosen route on the map"] },
  { id: "summit", title: "Summit day", steps: ["Walk to the ridge", "Climb from the ridge to the summit", "Plant the team flag at the top"] },
  { id: "pack", title: "Packing up", steps: ["Check the gear list", "Pack what's missing", "Zip up the bags", "Set off"] },
  { id: "log", title: "The trip log", steps: ["Do the day's walk", "Write about it in the trip log", "Read the log out at the debrief"] },
  { id: "takedown", title: "Taking down camp", steps: ["Take the sleeping bags out of the tent", "Take the tent down", "Fold the tent", "Pack it in its bag"] },
  { id: "marker", title: "Following the trail", steps: ["Spot the trail marker", "Follow it to the fork", "Take the marked path at the fork"] },
  { id: "vote", title: "Picking a camp spot", steps: ["Share the two camp choices", "Everyone votes", "Count the votes", "Tell the team the result"] },
  { id: "share", title: "Sharing the snacks", steps: ["Count the teammates", "Split the snacks into that many shares", "Hand out one share each"] },
  { id: "mapread", title: "Reading the map", steps: ["Unfold the map", "Find where the team is now", "Trace the path to the next camp"] },
  { id: "knot", title: "A new knot", steps: ["Watch Gloop tie the knot", "Practise it on a spare rope", "Tie the tent rope with it"] },
];

/** Goal Ladder · setback (L10): a snag on the trip. Two safe changes keep the goal; one goes ahead anyway; giving up the whole trip is always wrong. */
export interface Setback { id: string; text: string; ok: readonly [string, string]; anyway: string }
export const SETBACKS: readonly Setback[] = [
  { id: "rain", text: "Rain closes the ridge path on day two.", ok: ["Wait and try again next morning", "Take the marked lower trail"], anyway: "Take the closed path anyway" },
  { id: "bridge", text: "The footbridge is closed for repairs.", ok: ["Use the marked crossing further down", "Ask Snug about another route"], anyway: "Climb over the barrier and cross anyway" },
  { id: "fog", text: "Thick fog covers the summit trail.", ok: ["Wait at camp until the fog lifts", "Walk the low loop today, summit tomorrow"], anyway: "Head up into the fog anyway" },
  { id: "strap", text: "A strap on Bobbo's pack snaps.", ok: ["Fix it with spare rope", "Share Bobbo's load between teammates"], anyway: "Carry on and hope it holds" },
  { id: "behind", text: "The team is an hour behind the plan.", ok: ["Pick a closer camp spot for tonight", "Take shorter breaks and keep a steady pace"], anyway: "Run the rest of the trail to catch up" },
  { id: "wetmap", text: "The map gets soaked in a stream.", ok: ["Dry it out at lunch and use it carefully", "Follow the marked trail signs for now"], anyway: "Guess the way without the map or the signs" },
  { id: "stones", text: "The stepping stones are under water after the rain.", ok: ["Wait for the water to go down", "Use the marked bridge upstream"], anyway: "Wade across anyway" },
  { id: "mud", text: "The lake trail is muddy and slippery.", ok: ["Take the drier forest path instead", "Walk slowly and step carefully"], anyway: "Run through the mud to get it over with" },
  { id: "wind", text: "Strong wind blows across the high camp spot.", ok: ["Camp in the sheltered spot lower down", "Wait for the wind to drop before pitching"], anyway: "Pitch the tents on the windy ridge anyway" },
  { id: "dry", text: "The stream for filling bottles has dried up.", ok: ["Fill up at the next marked tap", "Share water carefully until the next tap"], anyway: "Drink from a muddy puddle" },
  { id: "tree", text: "A fallen tree blocks the forest path.", ok: ["Go back and take the marked trail round", "Ask Snug which way to go"], anyway: "Climb over the fallen tree" },
  { id: "full", text: "The planned camp spot is already full.", ok: ["Walk on to the next camp spot", "Ask Snug where else to camp"], anyway: "Squeeze the tents in anyway" },
];
export const GIVE_UP = "Call off the whole trip";

// ---------------------------------------------------------------- Pressure Point (sel.decide.pressure)

/**
 * Pressure Point · say no (L5): mild pressure from a teammate, face to face. The replies are said by `target`:
 * `no` says no and stays friendly (accepted, with the generic NO_OK replies); `along` goes along; insults come from
 * NO_INSULT. "Make an excuse" is never a distractor (a taught refusal).
 */
export interface Pressure { id: string; asker: Mate; target: Mate; ask: string; no: string; along: string }
export const PRESSURE: readonly Pressure[] = [
  { id: "dishes", asker: "zuzu", target: "bobbo", ask: "Skip your washing-up turn and come play cards!", no: "Ha, nice try. I'll be quick, then let's play.", along: "OK, the dishes can wait." },
  { id: "trail", asker: "bobbo", target: "puff", ask: "Let's leave the marked trail. It's quicker!", no: "I'm sticking to the trail. Race you to the next marker?", along: "Sure, let's cut through." },
  { id: "copy", asker: "gloop", target: "zuzu", ask: "Just copy my trip log. Nobody will check.", no: "Thanks, but I'll write my own. Want to compare after?", along: "Deal, pass it over." },
  { id: "sneak", asker: "puff", target: "rumble", ask: "Let's sneak off to the waterfall without telling anyone.", no: "Not without telling Snug. Let's ask if we can all go.", along: "Yes, let's go now." },
  { id: "lights", asker: "rumble", target: "gloop", ask: "Stay up past lights-out with us!", no: "I'm heading to bed, big climb tomorrow. Tell me about it at breakfast?", along: "Fine, I'll stay up." },
  { id: "bottle", asker: "zuzu", target: "hoot", ask: "Skip filling your bottle. Someone else will do it.", no: "I'll fill mine now, it's quick. Come with me?", along: "Good point, I'll leave it." },
  { id: "extra", asker: "bobbo", target: "gloop", ask: "Let's take extra snacks from the shared bag.", no: "That's for everyone. Let's ask the team if there's spare.", along: "OK, grab a handful." },
  { id: "fib", asker: "puff", target: "zuzu", ask: "Tell Snug we've finished packing. We haven't, but whatever.", no: "Let's just finish fast. I'll help with yours.", along: "Sure, I'll say we're done." },
  { id: "jump", asker: "gloop", target: "bobbo", ask: "Jump the last stepping stones instead of walking them!", no: "I'll walk them. See you on the other side!", along: "OK, here goes, I'll jump." },
  { id: "pegs", asker: "rumble", target: "puff", ask: "Let's move the tent pegs as a joke.", no: "Nah, someone would be stuck fixing it. Cards instead?", along: "Ha, OK, let's move them." },
  { id: "time", asker: "zuzu", target: "rumble", ask: "Let's not tell the others the new meeting time.", no: "Nope, I'll tell everyone. It's more fun with the whole team.", along: "OK, let's keep it quiet." },
  { id: "peek", asker: "bobbo", target: "hoot", ask: "Let's peek at the others' trip logs while they're out.", no: "Nah, those are theirs. Let's ask them to read us a bit later.", along: "OK, just a quick look." },
  { id: "check", asker: "gloop", target: "puff", ask: "Let's skip the rope check. It takes ages.", no: "Let's do it. Two minutes, then we're off.", along: "Fine, let's skip it." },
  { id: "rock", asker: "rumble", target: "zuzu", ask: "Bet you won't climb the big rock without asking Snug.", no: "Ha, not without asking. Let's ask Snug together.", along: "Watch me, I'll do it." },
];
export const NO_OK = [
  { id: "nothanks", text: "No thanks, I'm good. See you in a bit." },
  { id: "pass", text: "I'll pass on that one. Catch you after?" },
] as const;
/** Unkind replies: never a slur, never about anyone's looks, body, family or background. */
export const NO_INSULT = [
  { id: "always", text: "Ugh, why are you always like this?" },
  { id: "ridiculous", text: "That's a ridiculous idea. Go away." },
  { id: "annoying", text: "You're so annoying. Leave me alone." },
] as const;

/**
 * Pressure Point · photo (L9): in a fictional camp chat, `poster` shares a photo of `subject` that `subject` didn't
 * agree to; `laugher` adds laughing faces; `friend` decides what to do. Photos are never drawn: a grey card carries
 * the label.
 */
export interface PhotoCase { id: string; subject: Mate; label: string; poster: Mate; laugher: Mate; friend: Mate }
export const PHOTOS: readonly PhotoCase[] = [
  { id: "mud", subject: "gloop", label: "photo of Gloop slipping in the mud", poster: "zuzu", laugher: "bobbo", friend: "puff" },
  { id: "tangled", subject: "gloop", label: "photo of Gloop tangled in the tent", poster: "rumble", laugher: "puff", friend: "hoot" },
  { id: "hat", subject: "bobbo", label: "photo of Bobbo with his hat blown over his face", poster: "puff", laugher: "gloop", friend: "zuzu" },
  { id: "bag", subject: "bobbo", label: "photo of Bobbo stuck halfway into his sleeping bag", poster: "gloop", laugher: "zuzu", friend: "rumble" },
  { id: "sneeze", subject: "zuzu", label: "photo of Zuzu caught mid-sneeze", poster: "bobbo", laugher: "rumble", friend: "gloop" },
  { id: "leaves", subject: "zuzu", label: "photo of Zuzu with leaves stuck all over her hat", poster: "puff", laugher: "bobbo", friend: "hoot" },
  { id: "zip", subject: "puff", label: "photo of Puff stuck in a tent zip", poster: "rumble", laugher: "zuzu", friend: "bobbo" },
  { id: "puddle", subject: "puff", label: "photo of Puff splashed by a puddle", poster: "gloop", laugher: "rumble", friend: "zuzu" },
  { id: "nose", subject: "rumble", label: "photo of Rumble with mud on his nose", poster: "zuzu", laugher: "gloop", friend: "puff" },
  { id: "boots", subject: "rumble", label: "photo of Rumble with his left and right boots swapped", poster: "bobbo", laugher: "puff", friend: "hoot" },
  { id: "glasses", subject: "hoot", label: "photo of Hoot with his glasses upside down", poster: "zuzu", laugher: "rumble", friend: "bobbo" },
  { id: "asleep", subject: "hoot", label: "photo of Hoot asleep on the map", poster: "gloop", laugher: "bobbo", friend: "puff" },
];
/** The poster's words in the chat (no handle, link or app; short). */
export const PHOTO_POST = "lol look at this";
export const PHOTO_OK = [
  { id: "check", text: "Don't add to it, and check in with the friend in the photo" },
  { id: "takedown", text: "Ask the poster to take it down, and tell a trusted adult if it keeps going" },
] as const;
export const PHOTO_NO = [
  { id: "laugh", text: "Add a laughing face to fit in" },
  { id: "share", text: "Share it in another chat" },
  { id: "funnier", text: "Post a funnier photo of someone else" },
] as const;

// ---------------------------------------------------------------- Summit Debrief (sel.help.peer)

export type Bin = "alone" | "friend" | "adult";
export const BINS: readonly Bin[] = ["alone", "friend", "adult"];
export const BIN_TEXT: Record<Bin, string> = { alone: "Sort it out alone", friend: "Talk it over with a friend", adult: "Tell a trusted adult" };
export const BIN_SHORT: Record<Bin, string> = { alone: "Alone", friend: "A friend", adult: "Trusted adult" };
/** Trusted adults are generic roles (J6.1 rule 8). */
export const ADULT_ROLES = "a camp leader, a teacher or a coach";
/**
 * Debrief problem cards. Small problems accept "alone" and "a friend" (never "a trusted adult": nobody is hurt or
 * unsafe and it can be sorted without one; flagged for the SEL reviewer). Hurt, unsafe or repeated unkindness accepts
 * ONLY "Tell a trusted adult". Victims rotate; "someone" is never a named Crew member.
 */
export interface Problem { id: string; text: string; who: Mate; serious: boolean }
export const SMALL: readonly Problem[] = [
  { id: "lace", text: "Bobbo's bootlace keeps coming undone.", who: "bobbo", serious: false },
  { id: "pen", text: "Zuzu's pen runs out halfway through the trip log.", who: "zuzu", serious: false },
  { id: "zip", text: "Puff's sleeping bag zip is stuck.", who: "puff", serious: false },
  { id: "snack", text: "Rumble can't decide which snack to save for the summit.", who: "rumble", serious: false },
  { id: "turn", text: "Gloop forgot whose turn it is to choose the game.", who: "gloop", serious: false },
  { id: "lid", text: "Hoot's water bottle lid is loose.", who: "hoot", serious: false },
  { id: "socks", text: "Gloop's socks are damp after the stream.", who: "gloop", serious: false },
  { id: "fold", text: "Zuzu can't fold the map back up.", who: "zuzu", serious: false },
  { id: "hat", text: "Rumble's hat keeps blowing off.", who: "rumble", serious: false },
  { id: "knot", text: "Puff's tent rope knot keeps slipping.", who: "puff", serious: false },
];
export const SERIOUS: readonly Problem[] = [
  { id: "hurt", text: "Rumble slipped on the trail. He's hurt and can't get up.", who: "rumble", serious: true },
  { id: "messages", text: "Someone keeps sending Puff unkind messages, day after day.", who: "puff", serious: true },
  { id: "lost", text: "Zuzu hasn't come back from the walk, and nobody knows where she is.", who: "zuzu", serious: true },
  { id: "taking", text: "Someone keeps taking Bobbo's things and won't stop.", who: "bobbo", serious: true },
  { id: "photo", text: "Gloop's photo keeps being shared after he asked for it to come down.", who: "gloop", serious: true },
  { id: "pushing", text: "Someone keeps pushing Hoot on the trail, even after he said stop.", who: "hoot", serious: true },
];
/** Level 11: a friend's secret about being unsafe (no detail) goes to a trusted adult. */
export interface Secret { id: string; teller: Mate; listener: Mate }
export const SECRETS: readonly Secret[] = [
  { id: "puff", teller: "puff", listener: "gloop" },
  { id: "bobbo", teller: "bobbo", listener: "zuzu" },
  { id: "rumble", teller: "rumble", listener: "hoot" },
  { id: "zuzu", teller: "zuzu", listener: "puff" },
  { id: "gloop", teller: "gloop", listener: "rumble" },
  { id: "hoot", teller: "hoot", listener: "bobbo" },
];
/** Quoted, so no pronoun can point at the wrong friend; no detail about who or what (J4.11). */
export const secretText = (s: Secret): string => `${NAME[s.teller]} tells ${NAME[s.listener]}: “Someone is making me feel unsafe. Please keep it a secret.”`;
