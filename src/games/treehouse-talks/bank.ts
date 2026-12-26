/**
 * Snug's Treehouse Talks — the authored scenario bank (DATA only, no logic). Spec: docs/curriculum/social-emotional.md
 * §J3; pedagogy and review flags: docs/worlds/treehouse-talks.md. Every text here is shown on a card and spoken on demand:
 * catalogue.ts turns each one into a voice line (tt.sc.* scenes, tt.card.* cards) and a unit test keeps voice.json equal.
 *
 * Safety (J6.1): Critter Crew only; no family or home setting (a club, the treehouse, the creek, a camp, a fair, the
 * club garden); no money, costs, school, brands or apps; nothing asks about the player. Feelings are never judged: the
 * child only picks words for a named friend. Insult and blame cards are mild, about behaviour, never about looks, body,
 * family or background, and none uses a blocked word (unit-tested). Rumble (the helper) never plays a less kind part.
 * Cards are at most 14 words; scene lines at most 18 (unit-tested).
 */
export type Friend = "bobbo" | "zuzu" | "gloop" | "hoot" | "rumble" | "puff";
export const FRIENDS: readonly Friend[] = ["bobbo", "zuzu", "gloop", "hoot", "rumble", "puff"];
export const NAME: Record<Friend, string> = { bobbo: "Bobbo", zuzu: "Zuzu", gloop: "Gloop", hoot: "Hoot", rumble: "Rumble", puff: "Puff" };

/** I-Statement · calm: a plain I-statement against sarcasm and a threat. `other` is the friend whose action started it. */
export interface CalmScene { id: string; speaker: Friend; other: Friend; scene: string; right: string; sarcasm: string; threat: string }
export const CALM: readonly CalmScene[] = [
  { id: "paint", speaker: "zuzu", other: "puff", scene: "At the art table, Puff uses up the blue paint before Zuzu's turn.", right: "I feel frustrated when the blue runs out. Can we save some next time?", sarcasm: "Wow, Puff. Thanks so much for leaving me no blue.", threat: "Use up the paint again and you're not painting with us." },
  { id: "cards", speaker: "zuzu", other: "bobbo", scene: "Bobbo puts the word club's cards back in a jumbled pile again.", right: "I feel upset when the cards get jumbled. Can we sort them after?", sarcasm: "Great job, Bobbo. Really great sorting.", threat: "Mix them up once more and you're out of the club." },
  { id: "ball", speaker: "puff", other: "hoot", scene: "At the creek, Hoot starts the ball game while Puff is still on her way.", right: "I feel left out when the game starts without me. Please wait for me?", sarcasm: "Oh sure, Hoot, just start without me. That's fine.", threat: "Start without me again and I'll take the ball away." },
  { id: "rocket", speaker: "hoot", other: "puff", scene: "Puff moves the model rocket parts that Hoot had laid out in order.", right: "I feel worried when the parts get moved. Can we ask before moving them?", sarcasm: "Nice one, Puff. Now I get to start all over.", threat: "Touch my parts again and you can't help with the rocket." },
  { id: "tune", speaker: "gloop", other: "zuzu", scene: "At band practice, Zuzu plays very loudly while Gloop is trying to tune.", right: "I feel stressed when it's loud while I tune. Can you wait a minute?", sarcasm: "Wow, Zuzu, so loud. I can totally hear myself tune.", threat: "Play that loud again and you're out of the band." },
  { id: "seeds", speaker: "bobbo", other: "hoot", scene: "In the club garden, Hoot waters Bobbo's seed tray until it floods.", right: "I feel upset when my seeds get too much water. Can I water them?", sarcasm: "Thanks, Hoot. My seeds just love swimming.", threat: "Water my tray again and you're not in the garden club." },
  { id: "kite", speaker: "puff", other: "bobbo", scene: "At the fair, Bobbo forgets to bring back the kite Puff lent him.", right: "I feel disappointed when my kite isn't returned. Can you bring it tomorrow?", sarcasm: "Oh, great memory, Bobbo. Really amazing.", threat: "Forget it again and I'll never lend you anything." },
  { id: "seat", speaker: "zuzu", other: "puff", scene: "On the camp bus, Puff sits in the window seat Zuzu had saved.", right: "I feel annoyed when my saved seat gets taken. Can we swap halfway?", sarcasm: "Sure, Puff, take my seat. I love the aisle.", threat: "Take my seat again and you can sit somewhere else all week." },
  { id: "puzzle", speaker: "hoot", other: "gloop", scene: "Gloop finishes the club puzzle while Hoot is away getting the snacks.", right: "I feel let down when it's done without me. Can we do the next together?", sarcasm: "Great, Gloop. So glad I got to help with that.", threat: "Do that again and you can't do puzzles with us." },
  { id: "swing", speaker: "gloop", other: "bobbo", scene: "Bobbo has been on the rope swing a long time while Gloop waits.", right: "I feel impatient when I wait a long time. Can I have the next turn?", sarcasm: "Take your time, Bobbo. I just love waiting.", threat: "Get off now or you're never on this swing again." },
  { id: "title", speaker: "puff", other: "gloop", scene: "Gloop writes over the club poster title that Puff had just finished.", right: "I feel upset when my lettering gets covered. Can we plan who writes where?", sarcasm: "Lovely, Gloop. My title looks so much better now.", threat: "Write on my part again and you're off the poster team." },
  { id: "boat", speaker: "bobbo", other: "zuzu", scene: "At the creek, Zuzu sails Bobbo's paper boat without asking first.", right: "I feel surprised when my boat gets used without asking. Can you ask first?", sarcasm: "Oh good, Zuzu. I didn't want to sail it anyway.", threat: "Take my boat again and I won't share anything with you." },
];

/** I-Statement · pick: an I-statement against a "you always / you never" blame and name-calling (both start with "You"). */
export interface PickScene { id: string; speaker: Friend; other: Friend; scene: string; right: string; blame: string; names: string }
export const PICK: readonly PickScene[] = [
  { id: "glue", speaker: "gloop", other: "puff", scene: "Puff borrowed the club glue, and it came back empty.", right: "I feel annoyed when the glue comes back empty. Can we tell each other?", blame: "You always use everything up, Puff!", names: "You're so careless, Puff." },
  { id: "map", speaker: "rumble", other: "puff", scene: "Puff folds the camp trail map in a hurry, and it tears.", right: "I feel upset when the map tears. Can we fold it slowly together?", blame: "You never take care of anything, Puff!", names: "You're hopeless, Puff." },
  { id: "lines", speaker: "zuzu", other: "hoot", scene: "At play rehearsal, Hoot keeps saying Zuzu's lines before she can.", right: "I feel frustrated when my lines get said for me. Can I say them?", blame: "You always steal my lines, Hoot!", names: "You're such a show-off, Hoot." },
  { id: "tent", speaker: "puff", other: "zuzu", scene: "At camp, Zuzu leaves the tent door open, and bugs get in.", right: "I feel uncomfortable when bugs get in. Can we keep the door zipped?", blame: "You never zip anything, Zuzu!", names: "You're so lazy, Zuzu." },
  { id: "points", speaker: "hoot", other: "gloop", scene: "Gloop forgets to write down the team's points at the club quiz.", right: "I feel worried when the points aren't written down. Can we keep score together?", blame: "You always forget the important stuff, Gloop!", names: "You're a total slacker, Gloop." },
  { id: "snack", speaker: "bobbo", other: "puff", scene: "Puff hands out the club snacks and skips Bobbo by mistake.", right: "I feel left out when I'm skipped. Could I have one too?", blame: "You always forget about me, Puff!", names: "You're so selfish, Puff." },
  { id: "bike", speaker: "gloop", other: "zuzu", scene: "Zuzu leaves the club's shared bike out in the rain.", right: "I feel worried when the bike gets wet. Can we put it under cover?", blame: "You never put things away, Zuzu!", names: "You're so messy, Zuzu." },
  { id: "sprouts", speaker: "puff", other: "hoot", scene: "In the club garden, Hoot pulls up Puff's sprouts, thinking they're weeds.", right: "I feel sad when my sprouts get pulled. Can we mark them with sticks?", blame: "You always ruin my stuff, Hoot!", names: "You're such a pest, Hoot." },
  { id: "count", speaker: "rumble", other: "bobbo", scene: "At band practice, Bobbo starts the song before Rumble has counted everyone in.", right: "I feel confused when we start early. Can we wait for the count?", blame: "You always rush ahead, Bobbo!", names: "You're such a know-it-all, Bobbo." },
  { id: "knot", speaker: "zuzu", other: "gloop", scene: "Gloop ties the treehouse rope in a knot nobody can undo.", right: "I feel stuck when the knot won't come out. Can we tie it a simpler way?", blame: "You always make things harder, Gloop!", names: "You're such a pain, Gloop." },
  { id: "notes", speaker: "hoot", other: "zuzu", scene: "Zuzu borrows Hoot's club notes and can't remember where she put them.", right: "I feel worried when my notes go missing. Can we look for them together?", blame: "You never look after my things, Zuzu!", names: "You're so annoying, Zuzu." },
  { id: "shells", speaker: "gloop", other: "hoot", scene: "Hoot sorts Gloop's shell collection into new piles without asking.", right: "I feel upset when my shells get moved. Can you ask me first?", blame: "You always mess with my stuff, Hoot!", names: "You're so nosy, Hoot." },
];

/** The guided first item (level 0): an I-statement pick about the treehouse itself. */
export const TUTORIAL: PickScene = {
  id: "tutorial", speaker: "zuzu", other: "bobbo", scene: "The treehouse is so loud that Zuzu's word club can't hear the story.",
  right: "I feel frustrated when it's too loud to hear. Can we take turns?", blame: "You always ruin our club time, Bobbo!", names: "You're so noisy, Bobbo.",
};

/** Council Opening (finale, levels 0–3): Bobbo (puppet show) and Zuzu (word club) open the council with an I-statement. */
export const OPENING: readonly PickScene[] = [
  { id: "space", speaker: "bobbo", other: "zuzu", scene: "The word club set up their table where Bobbo's puppet stage goes.", right: "I feel worried when the stage space fills up. Can we find room for both?", blame: "You always take over the treehouse, Zuzu!", names: "You're so bossy, Zuzu." },
  { id: "loud", speaker: "zuzu", other: "bobbo", scene: "Bobbo's puppet practice is loud while the word club is reading.", right: "I feel frustrated when it's loud during reading. Can we plan quiet times?", blame: "You never think about anyone else, Bobbo!", names: "You're such a noisy pest, Bobbo." },
  { id: "box", speaker: "bobbo", other: "zuzu", scene: "Zuzu put the puppet box outside to make room for the club chairs.", right: "I feel upset when my puppets are moved outside. Can we ask first?", blame: "You always push my things out, Zuzu!", names: "You're so rude, Zuzu." },
  { id: "curtain", speaker: "zuzu", other: "bobbo", scene: "Bobbo hung the stage curtain over the club's word board.", right: "I feel annoyed when the word board is covered. Can we hang it elsewhere?", blame: "You never ask before you change things, Bobbo!", names: "You're such a show-off, Bobbo." },
  { id: "late", speaker: "bobbo", other: "zuzu", scene: "The word club stayed past their time, so Bobbo's rehearsal couldn't start.", right: "I feel disappointed when rehearsal can't start. Can we agree on end times?", blame: "You always stay too long, Zuzu!", names: "You're so selfish, Zuzu." },
  { id: "weekend", speaker: "zuzu", other: "bobbo", scene: "Bobbo booked the whole weekend for his show without asking the club.", right: "I feel left out when plans are made without me. Can we plan together?", blame: "You always grab the whole weekend, Bobbo!", names: "You're so greedy, Bobbo." },
  { id: "props", speaker: "bobbo", other: "zuzu", scene: "The word club packed the puppet props into a box Bobbo can't find.", right: "I feel stressed when I can't find my props. Can we label the boxes?", blame: "You never put things back where they go, Zuzu!", names: "You're so careless, Zuzu." },
  { id: "window", speaker: "zuzu", other: "bobbo", scene: "Bobbo's stage blocks the window the word club reads by.", right: "I feel frustrated when it's too dark to read. Can we move the stage?", blame: "You always block everything, Bobbo!", names: "You're such a pain, Bobbo." },
  { id: "early", speaker: "bobbo", other: "zuzu", scene: "The word club came in early and talked during Bobbo's practice.", right: "I feel distracted when there's talking during practice. Can you come in quietly?", blame: "You always interrupt me, Zuzu!", names: "You're so annoying, Zuzu." },
  { id: "paper", speaker: "zuzu", other: "bobbo", scene: "Bobbo used the club's paper to make tickets for his puppet show.", right: "I feel upset when our club paper is used up. Can we share it fairly?", blame: "You always take our things, Bobbo!", names: "You're so sneaky, Bobbo." },
  { id: "month", speaker: "bobbo", other: "zuzu", scene: "Zuzu said the puppet show could wait until next month.", right: "I feel hurt when my show is pushed back. Can we talk about dates?", blame: "You never care about my show, Zuzu!", names: "You're so unfair, Zuzu." },
  { id: "week", speaker: "zuzu", other: "bobbo", scene: "Bobbo told the others the word club was finished for the week.", right: "I feel confused when plans change without me. Can we check together first?", blame: "You always decide for everyone, Bobbo!", names: "You're so bossy, Bobbo." },
];

/** Say It Back: the speaker's words (voiced by the speaker), a paraphrase, an argument and a change of subject. */
export interface BackScene { id: string; speaker: Friend; listener: Friend; quote: string; para: string; argue: string; subject: string }
export const BACK: readonly BackScene[] = [
  { id: "quiet", speaker: "zuzu", listener: "bobbo", quote: "The word club needs somewhere quiet. We can't hear each other read.", para: "So the club needs a quiet place to hear each other?", argue: "But my puppet show matters more than reading.", subject: "Did you see the new puppet I made?" },
  { id: "drum", speaker: "gloop", listener: "puff", quote: "I keep losing my place when the drum starts early.", para: "So the early drum makes you lose your place?", argue: "But I like starting early. It sounds better.", subject: "Want to hear the new song I wrote?" },
  { id: "water", speaker: "hoot", listener: "zuzu", quote: "I carried the camp water all morning. I'd like a rest now.", para: "So you've carried water all morning and need a rest?", argue: "But I carried firewood, and that's much harder.", subject: "What should we name the campfire?" },
  { id: "rules", speaker: "puff", listener: "gloop", quote: "The new game rules confuse me. I'd like to go over them again.", para: "So you'd like to go over the rules again?", argue: "But the rules are easy. Everyone else gets them.", subject: "Look, a dragonfly by the creek!" },
  { id: "ladder", speaker: "bobbo", listener: "hoot", quote: "I keep ending up holding the ladder. I'd like a turn building too.", para: "So you'd like a turn building, not just holding the ladder?", argue: "But you're the best at holding the ladder.", subject: "Did anyone bring the lemonade?" },
  { id: "seedlings", speaker: "zuzu", listener: "rumble", quote: "Someone keeps stepping on our seedlings. I worry they won't grow.", para: "So you're worried the seedlings keep getting stepped on?", argue: "But there's no other path to the shed.", subject: "My tomatoes are the biggest this year." },
  { id: "launch", speaker: "gloop", listener: "zuzu", quote: "The rocket test started before I got there. I wanted to see the launch.", para: "So you missed the launch and wanted to see it?", argue: "But we couldn't wait all day for you.", subject: "We should paint the next rocket red." },
  { id: "banner", speaker: "puff", listener: "bobbo", quote: "I made most of the club banner. I'd like my name on it too.", para: "So you'd like your name on the banner you helped make?", argue: "But I came up with the idea, so it's mine.", subject: "Are we having the picnic on Friday?" },
  { id: "once", speaker: "hoot", listener: "gloop", quote: "When everyone talks at once, I can't follow what's going on.", para: "So it's hard to follow when everyone talks at once?", argue: "But talking all at once is more fun.", subject: "Have you finished your model yet?" },
  { id: "hike", speaker: "rumble", listener: "puff", quote: "The hike went too fast for me. I'd like more stops next time.", para: "So you'd like more stops on the next hike?", argue: "But stopping takes forever.", subject: "I found a cool rock on the trail." },
  { id: "mural", speaker: "bobbo", listener: "zuzu", quote: "My half of the mural got painted over. I'm upset about it.", para: "So you're upset that your half got painted over?", argue: "But my design looked better there.", subject: "We're out of yellow paint, by the way." },
  { id: "game", speaker: "zuzu", listener: "hoot", quote: "I never get to pick the board game. I'd like to choose this time.", para: "So you'd like to choose the game this time?", argue: "But my games are the most fun.", subject: "What time does the club end today?" },
];

/**
 * Talk-It-Out cases (next step · order). Two friends disagree; `steps` are the five poster steps acted out for the case:
 * 1 cool down · 2 say what you need · 3 say back · 4 think of ideas together · 5 choose one and try it. Step 5 always
 * picks an idea that step 4 listed (so "order" is forced: problem → ideas → choose).
 */
export interface TalkCase { id: string; a: Friend; b: Friend; scene: string; steps: readonly [string, string, string, string, string] }
export const TALK: readonly TalkCase[] = [
  { id: "drum", a: "puff", b: "gloop", scene: "Puff and Gloop both want the club drum for practice, and it's getting loud.", steps: ["Puff and Gloop each take three slow breaths first.", "Gloop says: I need the drum to practise my solo for Friday.", "Puff says back: So you need practice time before Friday?", "They list ideas: take turns, share the time, or borrow a second drum.", "They choose taking turns, ten minutes each, and try it now."] },
  { id: "bench", a: "hoot", b: "zuzu", scene: "Hoot and Zuzu both want the sunny bench at camp for reading.", steps: ["Hoot and Zuzu take a short break to cool down first.", "Zuzu says: I need good light to read my small-print book.", "Hoot says back: So the small print needs good light?", "They list ideas: share the bench, swap after lunch, or find another spot.", "They choose sharing the bench and try it this afternoon."] },
  { id: "game", a: "bobbo", b: "puff", scene: "Bobbo and Puff both want to choose the game at the creek.", steps: ["Bobbo and Puff count slowly to ten to calm down.", "Puff says: I need a game everyone can play, not just two of us.", "Bobbo says back: So you'd like a game for everyone?", "They list ideas: tag, a relay race, or taking turns to choose.", "They choose a relay race for everyone and start it."] },
  { id: "glue", a: "gloop", b: "hoot", scene: "Gloop and Hoot both need the glue to finish their model rockets.", steps: ["Gloop and Hoot step back and take some deep breaths.", "Hoot says: I need the glue first, so my fins have time to dry.", "Gloop says back: So your fins need time to dry?", "They list ideas: Hoot goes first, they share it, or ask Snug for more.", "They choose letting Hoot go first, then Gloop, and try it."] },
  { id: "corner", a: "zuzu", b: "bobbo", scene: "Zuzu and Bobbo both want the sunny corner of the club garden.", steps: ["Zuzu and Bobbo pause and take a few slow breaths.", "Bobbo says: I need sun for my sunflowers to grow tall.", "Zuzu says back: So your sunflowers need the sunny spot?", "They list ideas: split the corner, swap next season, or plant together.", "They choose splitting the corner in half and try it."] },
  { id: "song", a: "puff", b: "zuzu", scene: "Puff and Zuzu both want their own song played first at band practice.", steps: ["Puff and Zuzu take a quiet minute to cool down.", "Zuzu says: I'd like to sing first, before my voice gets tired.", "Puff says back: So you'd like to sing before you get tired?", "They list ideas: Zuzu first, take turns each week, or play both songs short.", "They choose Zuzu first this week, Puff next week, and try it."] },
  { id: "tent", a: "hoot", b: "bobbo", scene: "Hoot and Bobbo both want the tent spot under the big tree at camp.", steps: ["Hoot and Bobbo walk a little apart and breathe slowly.", "Hoot says: I need shade, because the morning sun wakes me early.", "Bobbo says back: So you'd like shade to sleep longer?", "They list ideas: share the spot, swap nights, or find another shady tree.", "They choose sharing the big spot and set up both tents."] },
  { id: "color", a: "gloop", b: "zuzu", scene: "Gloop and Zuzu can't agree on the colors for the club mural.", steps: ["Gloop and Zuzu each take five slow breaths first.", "Gloop says: I'd like blue, so it matches the creek outside.", "Zuzu says back: So blue would match the creek?", "They list ideas: blue sky with green hills, one color each half, or a vote.", "They choose blue sky with green hills and start painting."] },
  { id: "boat", a: "puff", b: "hoot", scene: "Puff and Hoot both want to race the one paper boat at the creek.", steps: ["Puff and Hoot take a break and calm down first.", "Puff says: I'd like a turn, because I folded the boat.", "Hoot says back: So you'd like a turn since you made it?", "They list ideas: take turns, fold a second boat, or race it together.", "They choose folding a second boat, then race both."] },
  { id: "shelf", a: "bobbo", b: "gloop", scene: "Bobbo and Gloop both want the top shelf in the treehouse.", steps: ["Bobbo and Gloop take a few deep breaths to cool down.", "Bobbo says: I need a high shelf to keep my puppets safe.", "Gloop says back: So the puppets need a safe, high place?", "They list ideas: share the shelf, build another one, or swap each month.", "They choose building a second shelf and start it together."] },
  { id: "rope", a: "zuzu", b: "puff", scene: "Zuzu and Puff both want the long jump rope at the fair.", steps: ["Zuzu and Puff pause and count slowly to five.", "Puff says: I need the long rope to practise a group jump.", "Zuzu says back: So you're practising a group jump?", "They list ideas: jump together, take turns, or use the short rope too.", "They choose jumping together and invite others to join."] },
  { id: "trail", a: "hoot", b: "gloop", scene: "Hoot and Gloop disagree about which trail the camp group should take.", steps: ["Hoot and Gloop stop and take three slow breaths.", "Gloop says: I'd like the creek trail, so we can see the frogs.", "Hoot says back: So you want to see the frogs by the creek?", "They list ideas: creek trail today, hill trail tomorrow, or ask the group.", "They choose the creek trail today and the hill trail tomorrow."] },
  { id: "table", a: "zuzu", b: "bobbo", scene: "Zuzu and Bobbo both want the big table for their club projects.", steps: ["Zuzu and Bobbo take a short walk to cool down.", "Zuzu says: I need the big table to spread out my map.", "Bobbo says back: So your map needs lots of room?", "They list ideas: share the table, use it at different times, or add a table.", "They choose different times and write them on the club calendar."] },
  { id: "stall", a: "puff", b: "gloop", scene: "Puff and Gloop disagree about which stall to visit first at the fair.", steps: ["Puff and Gloop sit down and breathe slowly for a minute.", "Puff says: I'd like the art stall first, before it gets busy.", "Gloop says back: So the art stall gets busy later?", "They list ideas: art stall first, split up and meet, or flip a coin.", "They choose the art stall first, then the games, and go."] },
  { id: "sweep", a: "hoot", b: "puff", scene: "Hoot and Puff both want the same clean-up job after the club fair.", steps: ["Hoot and Puff take a quiet break to calm down.", "Hoot says: I'd like to sweep, because lifting tires my wings.", "Puff says back: So sweeping is easier on your wings?", "They list ideas: Hoot sweeps, swap halfway, or both sweep together.", "They choose Hoot sweeping and Puff stacking chairs, and start."] },
];
/** Talk-It-Out distractors: never steps of the poster, so no defensible out-of-order step is ever marked "not yet". */
export const NOT_STEPS: readonly string[] = [
  "Whoever shouts the loudest gets to decide.",
  "They stop talking to each other for good.",
  "Each one gets other friends to take their side.",
  "One of them grabs it and runs off.",
  "They both say the whole thing is the other one's fault.",
  "They keep arguing until somebody gives up.",
];

/** I-Statement Builder: three right tiles, one per slot (I feel… · when… · I'd like…). Distractor tiles are shared pools. */
export interface BuildScene { id: string; speaker: Friend; other: Friend; scene: string; feel: string; when: string; like: string }
export const BUILD: readonly BuildScene[] = [
  { id: "paint", speaker: "zuzu", other: "gloop", scene: "Zuzu wants to tell Gloop about the paint running out before her turn.", feel: "frustrated", when: "the paint runs out before my turn", like: "us to take turns with the paint" },
  { id: "cards", speaker: "hoot", other: "bobbo", scene: "Hoot wants to tell Bobbo about the game cards ending up on the floor.", feel: "annoyed", when: "the cards end up on the floor", like: "us to put them back in the box" },
  { id: "count", speaker: "gloop", other: "puff", scene: "Gloop wants to tell Puff about the song starting before he's ready.", feel: "rushed", when: "the song starts before I'm ready", like: "a count of three before we start" },
  { id: "front", speaker: "puff", other: "zuzu", scene: "Puff wants to tell Zuzu about the front seat on the camp canoe.", feel: "disappointed", when: "the front seat is taken every time", like: "to sit at the front on the way back" },
  { id: "bridge", speaker: "bobbo", other: "hoot", scene: "Bobbo wants to tell Hoot about his model bridge being moved.", feel: "worried", when: "my bridge gets moved before the glue dries", like: "us to leave it on the shelf to dry" },
  { id: "plans", speaker: "zuzu", other: "puff", scene: "Zuzu wants to tell Puff about the club plans changing at the last minute.", feel: "confused", when: "the plan changes at the last minute", like: "to hear about changes earlier" },
  { id: "gate", speaker: "hoot", other: "gloop", scene: "Hoot wants to tell Gloop about the garden gate being left open.", feel: "upset", when: "the gate is left open and rabbits get in", like: "us to check the gate before we leave" },
  { id: "scope", speaker: "gloop", other: "zuzu", scene: "Gloop wants to tell Zuzu about waiting a long time for the camp telescope.", feel: "impatient", when: "I wait a long time for the telescope", like: "us to use a timer for turns" },
  { id: "story", speaker: "puff", other: "bobbo", scene: "Puff wants to tell Bobbo about being interrupted during her club story.", feel: "frustrated", when: "my story gets interrupted", like: "to finish before others jump in" },
  { id: "packing", speaker: "bobbo", other: "zuzu", scene: "Bobbo wants to tell Zuzu about the tent being packed without him.", feel: "left out", when: "the tent gets packed without me", like: "to help pack it next time" },
  { id: "pot", speaker: "zuzu", other: "hoot", scene: "Zuzu wants to tell Hoot about her clay pot getting knocked off the table.", feel: "sad", when: "my clay pot gets knocked off the table", like: "us to keep the pots on the low shelf" },
  { id: "hike", speaker: "gloop", other: "bobbo", scene: "Gloop wants to tell Bobbo about falling behind on the camp hike.", feel: "worried", when: "the group walks on without me", like: "us to wait at each trail sign" },
];
/** Builder distractors: a blame disguised as a feeling, a judgement of the person, and a demand (one of each per item). */
export const DISGUISED: readonly string[] = ["like you're lazy", "like you never listen", "like you're bossy", "like you don't care", "like you're showing off", "like you do it on purpose"];
export const JUDGED: readonly string[] = ["you're selfish", "you're rude", "you're careless", "you're a slowpoke", "you're a know-it-all", "you're so annoying"];
export const DEMANDS: readonly string[] = ["you to give it to me right now", "you to stop it this second", "you to do what I say", "you to hand it over now", "you to fix it right now", "you to move, now"];

/**
 * Fair Idea (levels 4–6): another council case. Each friend's need is a short line; ideas are tagged by the needs they
 * meet: `both` meets both, `onlyA` / `onlyB` meet one, `none` meets neither (the solver re-derives the answer).
 */
export interface FairCase { id: string; a: Friend; b: Friend; scene: string; needA: string; needB: string; both: string; onlyA: string; onlyB: string; none: string }
export const FAIR: readonly FairCase[] = [
  { id: "room", a: "hoot", b: "puff", scene: "Hoot and Puff both want the club room this week.", needA: "quiet to read, in the afternoons", needB: "space to drum, before Friday's show", both: "Puff drums in the mornings; Hoot reads there in the afternoons.", onlyA: "Hoot gets the room all week because he asked first.", onlyB: "Puff drums there all day, since her show is soon.", none: "Nobody uses the room until after Friday." },
  { id: "bike", a: "gloop", b: "zuzu", scene: "Gloop and Zuzu both want the club's shared bike on Saturday.", needA: "the bike for the race, Saturday morning", needB: "the bike to drop off club flyers, Saturday afternoon", both: "Gloop rides in the morning race; Zuzu takes it in the afternoon.", onlyA: "Gloop keeps the bike all Saturday because he's faster.", onlyB: "Zuzu has it all day, since the flyers matter most.", none: "The bike stays locked up all weekend." },
  { id: "table", a: "bobbo", b: "hoot", scene: "Bobbo and Hoot both want the art table today.", needA: "a big space to build his card castle", needB: "a clear corner to write the club cards", both: "Bobbo builds on the big end; Hoot writes at the corner.", onlyA: "Bobbo spreads his castle over the whole table.", onlyB: "Hoot clears the table, and the castle waits.", none: "Nobody uses the table today." },
  { id: "plot", a: "zuzu", b: "puff", scene: "Zuzu and Puff both want the club garden plot this season.", needA: "sunny soil for her tomato seedlings", needB: "a patch by the tap to grow mint", both: "Zuzu plants in the sunny middle; Puff grows mint by the tap.", onlyA: "Zuzu fills the whole plot with tomatoes.", onlyB: "Puff fills the plot with mint, from the tap to the fence.", none: "They leave the plot empty this season." },
  { id: "scope", a: "gloop", b: "hoot", scene: "Gloop and Hoot both want the camp telescope tonight.", needA: "the telescope at sunset, to see the first star", needB: "the telescope at midnight, to see the moon", both: "Gloop looks at sunset; Hoot looks at midnight.", onlyA: "Gloop keeps the telescope all night.", onlyB: "Hoot takes the telescope for the whole night, from sunset on.", none: "The telescope stays packed in its case." },
  { id: "stage", a: "puff", b: "gloop", scene: "Puff and Gloop both want the fair stage on Saturday.", needA: "the stage at noon for her dance club", needB: "the stage at three o'clock to tell jokes", both: "Puff's dance club goes on at noon; Gloop's jokes at three.", onlyA: "Puff's club keeps the stage all afternoon.", onlyB: "Gloop's jokes take the stage all day.", none: "The fair stage stays closed this year." },
  { id: "field", a: "zuzu", b: "bobbo", scene: "Zuzu and Bobbo both want the club field after lunch.", needA: "the goal end to practise kicking", needB: "open space to fly his kite", both: "Zuzu practises at the goal end; Bobbo flies his kite at the far end.", onlyA: "Zuzu uses the whole field, so Bobbo waits on the bench.", onlyB: "Bobbo's kite gets the whole field, and kicking practice stops.", none: "Nobody plays on the field today." },
  { id: "tune", a: "hoot", b: "gloop", scene: "Hoot and Gloop both want band practice time for the same show.", needA: "time to practise the tune", needB: "time to practise the beat", both: "They practise together: Hoot plays the tune, and Gloop adds the beat.", onlyA: "Hoot practises the tune alone, and the beat is left out.", onlyB: "Gloop practises the beat, and the tune waits.", none: "They skip practice this week." },
  { id: "shelf", a: "puff", b: "zuzu", scene: "Puff and Zuzu both want the club bookshelf.", needA: "a shelf for her comic swap on Monday", needB: "shelves for the word club's books all week", both: "The books go on the top shelves; the comic swap uses the bottom one.", onlyA: "The comic swap takes every shelf, and the books go in boxes.", onlyB: "The word club's books fill every shelf.", none: "The bookshelf is taken down." },
  { id: "chores", a: "bobbo", b: "gloop", scene: "Bobbo and Gloop are picking their camp jobs for the day.", needA: "a job that's done before the canoe trip at four", needB: "a job near the fire, to keep warm", both: "Gloop looks after the fire; Bobbo sweeps the cabin before four.", onlyA: "Bobbo takes the quickest job, and Gloop sweeps far from the fire.", onlyB: "Gloop takes the fire job, and Bobbo washes pots until five.", none: "Bobbo washes pots until five, and Gloop fetches water from the creek." },
  { id: "wall", a: "hoot", b: "zuzu", scene: "Hoot and Zuzu both want to paint the club wall on Saturday.", needA: "a quiet morning to paint carefully", needB: "the wall all afternoon to paint big letters", both: "Hoot paints in the quiet morning; Zuzu paints letters all afternoon.", onlyA: "Hoot paints all day, so there's no time for letters.", onlyB: "Zuzu starts at breakfast and paints until dark.", none: "The wall stays blank this week." },
  { id: "pad", a: "puff", b: "hoot", scene: "Puff and Hoot both want the rocket launch pad on Sunday.", needA: "an early launch, before the wind picks up at noon", needB: "an hour to set up his two-stage rocket", both: "Puff launches first, early; then Hoot sets up his rocket.", onlyA: "Puff launches at ten and keeps the pad all day.", onlyB: "Hoot sets up first, and Puff waits until the afternoon wind.", none: "The launch is called off for everyone." },
];

/**
 * Council Decision (finale, levels 4–9): Bobbo's puppet show and Zuzu's word club, with needs that change from case to
 * case, so the idea that meets both changes too. `near` is an idea that meets neither need as written.
 */
export interface CouncilCase { id: string; needB: string; needZ: string; both: string; near: string }
export const COUNCIL: readonly CouncilCase[] = [
  { id: "sat", needB: "a big space for the stage, on Saturday", needZ: "a quiet room on Tuesday and Thursday afternoons", both: "Club on Tuesday and Thursday afternoons; show on Saturday.", near: "Show on Tuesday; club on Saturday." },
  { id: "fri", needB: "the room on Friday evening for the show", needZ: "the room on Monday and Wednesday for club", both: "Club on Monday and Wednesday; the show on Friday evening.", near: "The show on Monday; club on Friday evening." },
  { id: "aft", needB: "practice time every afternoon this week", needZ: "a quiet Saturday morning for the word quiz", both: "Bobbo practises in the afternoons; the quiz is on Saturday morning.", near: "The quiz every afternoon; practice on Saturday morning." },
  { id: "corner", needB: "to leave the stage set up in one corner", needZ: "the big table in the middle for club games", both: "The stage stays in the corner; the club table goes in the middle.", near: "The stage goes in the middle, and the table is folded away." },
  { id: "thu", needB: "the whole room for a full rehearsal on Thursday", needZ: "the room on Monday, Tuesday and Wednesday afternoons", both: "Club from Monday to Wednesday; the full rehearsal on Thursday.", near: "Rehearsal on Monday; club on Thursday." },
  { id: "dark", needB: "a dark room in the evening for shadow puppets", needZ: "daylight by the window in the morning to read", both: "The club reads by the window in the morning; shadow show in the evening.", near: "Shadow show in the morning; reading in the evening." },
  { id: "sun", needB: "the room on Sunday afternoon for the show", needZ: "the room on Sunday morning for the word quiz", both: "Word quiz on Sunday morning; puppet show on Sunday afternoon.", near: "Puppet show on Sunday morning; quiz on Sunday afternoon." },
  { id: "store", needB: "a place to store the puppet box", needZ: "a shelf for the club's word games", both: "The puppet box goes under the bench; the word games go on the shelf.", near: "The puppet box goes on the shelf, and the word games go outside." },
  { id: "wed", needB: "the room for one hour on Wednesday", needZ: "the room on every other day this week", both: "Bobbo has one hour on Wednesday; the club has the other days.", near: "Bobbo has every day but Wednesday; the club has Wednesday." },
  { id: "wknd", needB: "the room on Saturday and Sunday for two shows", needZ: "the room on Tuesday afternoons", both: "Shows on the weekend; club on Tuesday afternoons.", near: "Shows on Tuesday; club on the weekend." },
  { id: "door", needB: "the floor space near the door for the stage", needZ: "the window seat for reading", both: "The stage goes by the door; readers sit at the window seat.", near: "The stage goes at the window seat; readers sit by the door." },
  { id: "mon", needB: "the room on Monday to build the stage", needZ: "the room on Friday for the club party", both: "Bobbo builds on Monday; the club party is on Friday.", near: "Bobbo builds on Friday; the party is on Monday." },
];
/** The council's one-sided ideas (each meets one friend's need only); never "flip a coin" or "vote" (both fair). */
export const COUNCIL_ONLY_B = "Bobbo gets the treehouse because he asked first.";
export const COUNCIL_ONLY_Z = "Zuzu gets the treehouse because her club is older.";

/** Stuck Board: two strategies that change the way (not the goal), a fixed-ability idea and "the same way, faster". */
export interface StuckScene { id: string; friend: Friend; scene: string; ways: readonly [string, string]; fixed: string; same: string }
export const STUCK: readonly StuckScene[] = [
  { id: "kite", friend: "gloop", scene: "Gloop's kite flips over every time. He has tried the same way five times.", ways: ["Try a longer tail, a different way to balance it.", "Ask Hoot how he got his kite to fly steady."], fixed: "Give up: Gloop just isn't a kite person.", same: "Launch it exactly the same way again, but faster." },
  { id: "knot", friend: "puff", scene: "Puff's camp knot keeps slipping. She ties it the same way every time.", ways: ["Break it into steps: loop, wrap, then pull through.", "Take a short break, then try again with fresh eyes."], fixed: "Stop trying: Puff just can't do knots.", same: "Tie it the same way again, only quicker." },
  { id: "song", friend: "bobbo", scene: "Bobbo keeps missing the same hard part of his keyboard song.", ways: ["Practise just the hard part slowly, a few notes at a time.", "Ask Puff to show how she plays that part."], fixed: "Quit: Bobbo just isn't musical.", same: "Play the whole song again from the top, faster." },
  { id: "tower", friend: "zuzu", scene: "Zuzu's craft-stick tower falls at the same spot every time.", ways: ["Try a wider base, a different way to build it.", "Build the bottom part first and test it before going higher."], fixed: "Give up: Zuzu just isn't a builder.", same: "Build it the same way again, but faster." },
  { id: "puzzle", friend: "hoot", scene: "Hoot has tried the same corner of the club puzzle for ages.", ways: ["Sort the pieces by color first, then try again.", "Work on a different part, then come back to the corner."], fixed: "Stop: Hoot just isn't a puzzle person.", same: "Keep trying the same pieces in the same spot, faster." },
  { id: "fins", friend: "gloop", scene: "Gloop's rocket fins keep falling off. He glues them the same way each time.", ways: ["Ask Zuzu how she made her fins stick.", "Take a break while the glue dries, then try again."], fixed: "Give up: Gloop just isn't a rocket person.", same: "Glue them the same way again, and press faster." },
  { id: "poem", friend: "zuzu", scene: "Zuzu has rewritten the same first line of her club poem ten times.", ways: ["Skip to the middle and come back to the first line later.", "Break it up: write the last line first."], fixed: "Stop: Zuzu just isn't a poet.", same: "Write the same first line again, faster." },
  { id: "juggle", friend: "puff", scene: "Puff keeps dropping the balls when she juggles three at once.", ways: ["Practise with two balls first, then add the third.", "Ask Bobbo how he learned to juggle."], fixed: "Quit: Puff just can't juggle.", same: "Throw all three again, faster and higher." },
  { id: "boat", friend: "bobbo", scene: "Bobbo's paper boat sinks every time. He folds it the same way.", ways: ["Try folding it a different way, with a deeper base.", "Take a short break, then look at the folds again."], fixed: "Give up: Bobbo just can't make boats.", same: "Fold it the same way again, only faster." },
  { id: "map", friend: "hoot", scene: "Hoot's camp map keeps running off the edge of the page.", ways: ["Draw the main paths first, then add the small parts.", "Ask Gloop how he fit his map on one page."], fixed: "Stop: Hoot just isn't a map person.", same: "Start the same map again in the same corner." },
  { id: "bridge", friend: "rumble", scene: "Rumble's model bridge sags in the middle every time he tests it.", ways: ["Add a support in the middle, a different way to build it.", "Ask Hoot how his bridge stays straight."], fixed: "Give up: Rumble just isn't a bridge builder.", same: "Build it the same way, but test it faster." },
  { id: "jump", friend: "zuzu", scene: "Zuzu trips on the rope every time she tries the new double jump.", ways: ["Break it into parts: practise the timing, then the jump.", "Take a short break, then try it with a slower rope."], fixed: "Quit: Zuzu just isn't a jumper.", same: "Jump the same way again, as fast as she can." },
];

/**
 * Crossroads: a friend's low-stakes choice and six consequence cards. `who` is whom the card happens to (the chooser,
 * or others); `when` is "now" (today) or "later" (another day, always named: tomorrow, next week…), or "any" when the
 * card names no time (accepted in both bins). Some choices are kind ones: consequences are not all bad.
 */
export interface CrossCard { text: string; who: "self" | "others"; when: "now" | "later" | "any" }
export interface CrossScene { id: string; chooser: Friend; choice: string; cards: readonly CrossCard[] }
export const CROSS: readonly CrossScene[] = [
  { id: "poster", chooser: "puff", choice: "Puff skips helping finish the club poster to go to the beach.", cards: [
    { text: "Puff gets a sunny afternoon at the beach today.", who: "self", when: "now" },
    { text: "Next week, Puff feels awkward when the club thanks the poster team.", who: "self", when: "later" },
    { text: "Today, Hoot and Zuzu finish the poster with one less helper.", who: "others", when: "now" },
    { text: "At next week's fair, the club's poster has an unfinished corner.", who: "others", when: "later" },
    { text: "Puff gets to swim in the waves.", who: "self", when: "any" },
    { text: "The others have more work to share.", who: "others", when: "any" },
  ] },
  { id: "bike", chooser: "gloop", choice: "Gloop borrows Bobbo's bike without asking.", cards: [
    { text: "Gloop gets to the creek fast this morning.", who: "self", when: "now" },
    { text: "Later this week, Gloop feels uneasy every time he sees Bobbo.", who: "self", when: "later" },
    { text: "This morning, Bobbo can't find his bike and worries.", who: "others", when: "now" },
    { text: "Tomorrow, Bobbo is late for club because his bike is muddy.", who: "others", when: "later" },
    { text: "Gloop doesn't have to walk.", who: "self", when: "any" },
    { text: "Bobbo has to search for his bike.", who: "others", when: "any" },
  ] },
  { id: "honest", chooser: "zuzu", choice: "Zuzu tells the group the real reason their club project is late.", cards: [
    { text: "Right now, Zuzu feels nervous telling the group.", who: "self", when: "now" },
    { text: "Next week, Zuzu finds it easier to be honest again.", who: "self", when: "later" },
    { text: "Today, Hoot and Puff know what happened and can make a plan.", who: "others", when: "now" },
    { text: "Next week, Hoot can plan his part of the project better.", who: "others", when: "later" },
    { text: "Zuzu feels relieved after saying it.", who: "self", when: "any" },
    { text: "Hoot and Puff aren't surprised by the delay.", who: "others", when: "any" },
  ] },
  { id: "game", chooser: "bobbo", choice: "Bobbo starts a two-player game at the club, leaving Puff out.", cards: [
    { text: "Bobbo gets more turns in the game today.", who: "self", when: "now" },
    { text: "Next week, Bobbo wishes he had asked Puff to play.", who: "self", when: "later" },
    { text: "Right now, Puff sits on her own and feels left out.", who: "others", when: "now" },
    { text: "Tomorrow, Puff is unsure about joining the club game.", who: "others", when: "later" },
    { text: "Bobbo doesn't have to share the cards.", who: "self", when: "any" },
    { text: "Puff misses out on the fun.", who: "others", when: "any" },
  ] },
  { id: "tidy", chooser: "hoot", choice: "Hoot leaves the treehouse untidy to get to the fair early.", cards: [
    { text: "Hoot gets to the fair early this afternoon.", who: "self", when: "now" },
    { text: "Tomorrow, Hoot has to hunt for his marker in the mess.", who: "self", when: "later" },
    { text: "This evening, Gloop has to clear a space before his club meets.", who: "others", when: "now" },
    { text: "Next week, Puff still can't find the club's glue.", who: "others", when: "later" },
    { text: "Hoot gets to see the opening parade.", who: "self", when: "any" },
    { text: "The others find the treehouse messy.", who: "others", when: "any" },
  ] },
  { id: "clay", chooser: "puff", choice: "Puff shares her new clay with the club.", cards: [
    { text: "Puff has less clay for her own pot today.", who: "self", when: "now" },
    { text: "Next week, Puff gets beads from the club in return.", who: "self", when: "later" },
    { text: "Today, Bobbo and Zuzu get to make clay animals.", who: "others", when: "now" },
    { text: "At next month's fair, Bobbo shows his clay animal.", who: "others", when: "later" },
    { text: "Puff feels glad to see everyone making things.", who: "self", when: "any" },
    { text: "Zuzu learns how to roll clay coils.", who: "others", when: "any" },
  ] },
  { id: "promise", chooser: "gloop", choice: "Gloop skips his promised practice with Hoot to watch a puppet show.", cards: [
    { text: "Gloop enjoys the puppet show this evening.", who: "self", when: "now" },
    { text: "Next week, Gloop wishes he had kept his promise.", who: "self", when: "later" },
    { text: "This evening, Hoot practises his lines alone.", who: "others", when: "now" },
    { text: "At Saturday's play, Hoot isn't sure of his lines.", who: "others", when: "later" },
    { text: "Gloop gets to laugh at the puppets.", who: "self", when: "any" },
    { text: "Hoot waits for a while by himself.", who: "others", when: "any" },
  ] },
  { id: "berries", chooser: "bobbo", choice: "Bobbo picks all the ripe strawberries in the shared club garden.", cards: [
    { text: "Bobbo gets a big bowl of strawberries today.", who: "self", when: "now" },
    { text: "Next week, Bobbo has to share the picking with everyone.", who: "self", when: "later" },
    { text: "This afternoon, Zuzu finds no ripe berries left.", who: "others", when: "now" },
    { text: "At next week's club snack, Puff has no berries.", who: "others", when: "later" },
    { text: "Bobbo eats as many as he likes.", who: "self", when: "any" },
    { text: "Zuzu and Puff go without.", who: "others", when: "any" },
  ] },
  { id: "gear", chooser: "zuzu", choice: "Zuzu stays to help Rumble carry the camp gear in before the rain.", cards: [
    { text: "Zuzu misses the start of the campfire songs tonight.", who: "self", when: "now" },
    { text: "Tomorrow, Zuzu gets the best seat by the fire as a thank-you.", who: "self", when: "later" },
    { text: "Right now, Rumble gets the gear in before the rain.", who: "others", when: "now" },
    { text: "Tomorrow, Rumble's tent is dry and ready.", who: "others", when: "later" },
    { text: "Zuzu feels useful.", who: "self", when: "any" },
    { text: "Rumble doesn't have to make two trips.", who: "others", when: "any" },
  ] },
  { id: "rope", chooser: "hoot", choice: "Hoot tells a camp leader that the swing rope looks frayed.", cards: [
    { text: "Right now, Hoot misses his turn on the swing.", who: "self", when: "now" },
    { text: "Next week, Hoot swings on a new, strong rope.", who: "self", when: "later" },
    { text: "Today, the others wait while the leader checks the rope.", who: "others", when: "now" },
    { text: "Next week, Puff and Gloop swing on the new rope too.", who: "others", when: "later" },
    { text: "Hoot feels calm about speaking up.", who: "self", when: "any" },
    { text: "The others keep swinging safely.", who: "others", when: "any" },
  ] },
  { id: "drum", chooser: "gloop", choice: "Gloop plays his drum late at night at camp.", cards: [
    { text: "Gloop gets to practise his new beat tonight.", who: "self", when: "now" },
    { text: "Tomorrow, Gloop is sleepy on the canoe trip.", who: "self", when: "later" },
    { text: "Tonight, Hoot and Puff can't fall asleep.", who: "others", when: "now" },
    { text: "Tomorrow, Puff is too tired to hike far.", who: "others", when: "later" },
    { text: "Gloop has fun drumming.", who: "self", when: "any" },
    { text: "The others hear the drumming.", who: "others", when: "any" },
  ] },
  { id: "wait", chooser: "zuzu", choice: "Zuzu waits for Bobbo before starting the club walk.", cards: [
    { text: "Zuzu starts the walk a little late today.", who: "self", when: "now" },
    { text: "On next week's walk, Zuzu has a walking buddy.", who: "self", when: "later" },
    { text: "Right now, Bobbo doesn't have to walk alone.", who: "others", when: "now" },
    { text: "Next week, Bobbo feels sure he'll be included.", who: "others", when: "later" },
    { text: "Zuzu spends a few minutes waiting.", who: "self", when: "any" },
    { text: "Bobbo feels included.", who: "others", when: "any" },
  ] },
];

/** Stuck Board · plan: a big project whose steps depend strictly on each other (each needs the one before). */
export interface PlanProject { id: string; friend: Friend; title: string; steps: readonly string[] }
export const PLAN: readonly PlanProject[] = [
  { id: "show", friend: "bobbo", title: "Bobbo is putting on a puppet show.", steps: ["Write the script", "Practise the lines", "Perform the show"] },
  { id: "birdhouse", friend: "gloop", title: "Gloop is building a birdhouse.", steps: ["Build the frame", "Add the walls", "Paint the walls"] },
  { id: "sunflower", friend: "puff", title: "Puff is growing a sunflower.", steps: ["Dig a small hole", "Plant the seed", "Watch it sprout"] },
  { id: "paper", friend: "zuzu", title: "Zuzu is making a club newspaper.", steps: ["Ask club members for news", "Write stories from their news", "Print the pages", "Hand out the newspaper"] },
  { id: "rocket", friend: "hoot", title: "Hoot is launching a model rocket.", steps: ["Build the rocket", "Set it on the launch pad", "Launch it", "Find where it landed"] },
  { id: "kite", friend: "rumble", title: "Rumble is making a kite.", steps: ["Tie two sticks into a cross", "Cover the frame with paper", "Fly the kite"] },
  { id: "concert", friend: "puff", title: "Puff is planning a band concert.", steps: ["Pick the songs", "Practise the songs together", "Play the concert"] },
  { id: "map", friend: "hoot", title: "Hoot is making a camp trail map.", steps: ["Walk the trails and take notes", "Draw the map from the notes", "Hang the map at the camp gate"] },
  { id: "pot", friend: "zuzu", title: "Zuzu is making a clay pot.", steps: ["Shape the clay into a pot", "Let the pot dry", "Paint the dry pot"] },
  { id: "stall", friend: "gloop", title: "Gloop is running a games stall at the fair.", steps: ["Plan the game", "Make the game pieces", "Run the game at the fair"] },
  { id: "library", friend: "bobbo", title: "Bobbo is setting up a treehouse library.", steps: ["Collect books from the club", "Sort them by topic", "Put them on the shelves"] },
  { id: "garden", friend: "rumble", title: "Rumble is planting a club herb bed.", steps: ["Clear the weeds", "Rake the soil flat", "Plant the herbs", "Water the new plants"] },
];
