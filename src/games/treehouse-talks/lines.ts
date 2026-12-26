/**
 * Snug's Treehouse Talks — every spoken line that is not a scene or a card (those come from bank.ts). catalogue.ts adds
 * each line's `vary` list (the friend kinds it is really used with) and writes voice.json; a unit test keeps them equal.
 * Templates: {one} and {many} are the item's two friends (its object kind, see logic.kindOf / pairKind).
 * Speakers: Snug (host) prompts, praises and models; Rumble (helper) explains and gives the first-miss hint.
 * Rules (unit-tested): ≤ 18 words; no blocked word (J6.1 rule 7); nothing asks about the player's own life or feelings;
 * "you" only for the player's action in the game.
 */
export interface LineDef { text: string; speaker?: string; uses?: Use }
/** Which friend kinds a templated line is used with (catalogue.ts turns this into the line's `vary` list). */
export type Use = "calm" | "pick" | "build" | "back" | "fair" | "stuck" | "plan" | "cross";

export const LINES: Record<string, LineDef> = {
  // ---- intro card and story (J3.2)
  "tt.intro": { text: "Hi, I'm Snug. Will you chair the Treehouse Council with me?", speaker: "snug" },
  "tt.back": { text: "Welcome back. The council has new cases waiting.", speaker: "snug" },
  "tt.story.intro1": { text: "Bobbo wants the treehouse for a puppet show. Zuzu wants it for her word club." },
  "tt.story.intro2": { text: "It's getting loud up there." },
  "tt.story.intro3": { text: "Snug has started a Treehouse Council, and you're the chair." },
  "tt.story.intro4": { text: "Let's help everyone talk it out.", speaker: "snug" },
  "tt.story.between2": { text: "The council's first cases are done.", speaker: "snug" },
  "tt.story.between4": { text: "More friends are bringing cases to the council.", speaker: "snug" },
  "tt.story.between6": { text: "Two more cases before the council closes.", speaker: "snug" },
  "tt.story.outro1": { text: "The treehouse has room for the show and the club!" },
  "tt.story.outro2.talk": { text: "You helped friends say what they need without blaming.", speaker: "snug" },
  "tt.story.outro2.steps": { text: "You followed the steps and found fair ideas.", speaker: "snug" },
  "tt.story.outro2.stuck": { text: "You found ways to keep going when it got hard.", speaker: "snug" },
  "tt.story.outro2.choices": { text: "You thought about who a choice affects.", speaker: "snug" },
  "tt.story.outro3": { text: "Here's your Council Chair sticker!" },

  // ---- prompts (Snug)
  "tt.prompt.calm": { text: "Which one is calm and clear for {one} to say?", speaker: "snug", uses: "calm" },
  "tt.prompt.pick": { text: "Which words help {one} say how they feel, without blaming?", speaker: "snug", uses: "pick" },
  "tt.prompt.build": { text: "Build {one}'s I-statement, one part in each slot.", speaker: "snug", uses: "build" },
  "tt.prompt.back": { text: "What could {many} say to show they heard {one}?", speaker: "snug", uses: "back" },
  "tt.prompt.next": { text: "What's a good next step?", speaker: "snug" },
  "tt.prompt.order": { text: "Put the talk-it-out steps in order.", speaker: "snug" },
  "tt.prompt.fair": { text: "Which idea meets both needs?", speaker: "snug" },
  "tt.prompt.stuck": { text: "What could {one} try?", speaker: "snug", uses: "stuck" },
  "tt.prompt.plan": { text: "Put {one}'s project steps in order.", speaker: "snug", uses: "plan" },
  "tt.prompt.who": { text: "For {one}, or for others? Sort each card.", speaker: "snug", uses: "cross" },
  "tt.prompt.when": { text: "Today, or another day? Sort each card.", speaker: "snug" },
  "tt.sc.council": { text: "Bobbo and Zuzu bring their needs to the council." },

  // ---- helper explanations (Rumble, J3.7): no names (the runner passes no friend to explanations)
  "tt.help.i": { text: "Start with the feeling. 'I feel' is easier to hear than 'You always'.", speaker: "rumble" },
  "tt.help.calm": { text: "Calm and clear means saying the feeling and the need, with no jokes or threats.", speaker: "rumble" },
  "tt.help.parts": { text: "I feel, when, I'd like. Say what happened, not what someone is like.", speaker: "rumble" },
  "tt.help.back": { text: "Saying back what was said shows the speaker they were heard.", speaker: "rumble" },
  "tt.help.poster": { text: "Cool down first. Then each person says what they need.", speaker: "rumble" },
  "tt.help.whole": { text: "The poster has five steps, from cooling down to choosing a fair idea.", speaker: "rumble" },
  "tt.help.fair": { text: "A fair idea meets both people's needs, not just one.", speaker: "rumble" },
  "tt.help.stuck": { text: "When something's hard, change the strategy, not the goal.", speaker: "rumble" },
  "tt.help.who": { text: "A choice can affect the one who makes it, and other people too.", speaker: "rumble" },
  "tt.help.when": { text: "Some things happen now. Some happen later.", speaker: "rumble" },
  "tt.help.plan": { text: "Big projects go in steps. What has to happen first?", speaker: "rumble" },

  // ---- first-miss hints (Rumble, J3.5): chosen by what was shown AND what was picked
  "tt.hint.blame": { text: "That starts with 'you'. How could {one} start with how they feel?", speaker: "rumble", uses: "pick" },
  "tt.hint.sarcasm": { text: "Would {many} know what {one} is really trying to say?", speaker: "rumble", uses: "calm" },
  "tt.hint.threat": { text: "That might make {many} feel pushed. What does {one} need?", speaker: "rumble", uses: "calm" },
  "tt.hint.disguised": { text: "'I feel like you're' is about the other person. Which word is a feeling?", speaker: "rumble" },
  "tt.hint.action": { text: "Say what happened, not what someone is like.", speaker: "rumble" },
  "tt.hint.ask": { text: "That's a demand. What could {one} ask for instead?", speaker: "rumble", uses: "build" },
  "tt.hint.parts": { text: "Each slot has a job: a feeling word, what happened, then a request.", speaker: "rumble" },
  "tt.hint.argue": { text: "That's {many}'s own side. What did {one} just say?", speaker: "rumble", uses: "back" },
  "tt.hint.subject": { text: "That's a new topic. How can {many} show they heard {one} first?", speaker: "rumble", uses: "back" },
  "tt.hint.poster": { text: "Look at the poster. Which step comes next?", speaker: "rumble" },
  "tt.hint.order": { text: "Look at the poster. Ideas come after the need, and choosing comes after ideas.", speaker: "rumble" },
  "tt.hint.fixed": { text: "Hard isn't the same as can't. What could {one} try differently?", speaker: "rumble", uses: "stuck" },
  "tt.hint.same": { text: "{one} tried that way already. What else could {one} try?", speaker: "rumble", uses: "stuck" },
  "tt.hint.who": { text: "Who does it happen to: {one}, or someone else?", speaker: "rumble", uses: "cross" },
  "tt.hint.when": { text: "When does it happen: today, or another day?", speaker: "rumble" },
  "tt.hint.bothA": { text: "That works for {one}. Does it work for {many} too?", speaker: "rumble", uses: "fair" },
  "tt.hint.bothB": { text: "That works for {many}. Does it work for {one} too?", speaker: "rumble", uses: "fair" },
  "tt.hint.none": { text: "Does anyone get what they need with that idea?", speaker: "rumble" },
  "tt.hint.plan": { text: "What has to happen before that step can start?", speaker: "rumble" },

  // ---- second miss: Snug's lead-in, then the worked model (the fitting cards glow; the player finishes it)
  "tt.retry": { text: "Let's look together.", speaker: "snug" },
  "tt.model.i": { text: "{one} can start with 'I feel', then say what happened. The glowing card does that.", speaker: "snug", uses: "pick" },
  "tt.model.calm": { text: "A feeling, what happened, and a kind ask, with no jokes or threats. That's the glowing card.", speaker: "snug" },
  "tt.model.build": { text: "A feeling word, then what happened, then a request. Place the glowing tiles in order.", speaker: "snug" },
  "tt.model.back": { text: "Saying back keeps {one}'s meaning, in new words. The glowing card does that.", speaker: "snug", uses: "back" },
  "tt.model.next.1": { text: "Nothing is ticked yet, so step one comes first: cool down. That's the glowing card.", speaker: "snug" },
  "tt.model.next.2": { text: "Step one is ticked. Next comes step two: say what you need.", speaker: "snug" },
  "tt.model.next.3": { text: "Steps one and two are ticked. Next: say back what you heard.", speaker: "snug" },
  "tt.model.next.4": { text: "Three steps are ticked. Next: think of ideas together.", speaker: "snug" },
  "tt.model.next.5": { text: "Four steps are ticked. Last: choose a fair idea and try it.", speaker: "snug" },
  "tt.model.order": { text: "First say what's needed, then think of ideas, then choose one. Follow the glow.", speaker: "snug" },
  "tt.model.fair": { text: "Check each idea against both needs. The glowing idea meets both.", speaker: "snug" },
  "tt.model.stuck": { text: "{one} tried the same way again and again. The glowing cards change the way.", speaker: "snug", uses: "stuck" },
  "tt.model.plan": { text: "Each step needs the one before it. Place the glowing step next.", speaker: "snug" },
  "tt.model.sort": { text: "Every card is in its place now. Look them over, then press Ready.", speaker: "snug" },

  // ---- praise (Snug): about what the round's item showed, never about ability or speed
  "tt.praise.i": { text: "{one} said how they feel, without blaming.", speaker: "snug", uses: "pick" },
  "tt.praise.calm": { text: "Calm and clear: {many} can hear what {one} needs.", speaker: "snug", uses: "calm" },
  "tt.praise.build": { text: "Feeling, what happened, and a request. That's an I-statement.", speaker: "snug" },
  "tt.praise.back": { text: "Said back like that, {one} knows they were heard.", speaker: "snug", uses: "back" },
  "tt.praise.step": { text: "That's the next step on the poster.", speaker: "snug" },
  "tt.praise.order": { text: "The need, then ideas, then choose one. That order works.", speaker: "snug" },
  "tt.praise.fair": { text: "That idea works for {one} and {many}.", speaker: "snug", uses: "fair" },
  "tt.praise.stuck": { text: "A new strategy. That's how to keep going.", speaker: "snug" },
  "tt.praise.who": { text: "You thought about who each one affects.", speaker: "snug" },
  "tt.praise.when": { text: "You thought about when each one happens.", speaker: "snug" },
  "tt.praise.plan": { text: "Step by step, in an order that works.", speaker: "snug" },
  "tt.praise.fixed": { text: "You used the hint and looked again.", speaker: "snug" },
  "tt.praise.model": { text: "You followed the model all the way through.", speaker: "snug" },

  // ---- idle help (by board)
  "tt.idle.choose": { text: "Read the cards, then choose one. Hear it again reads them aloud.", speaker: "snug" },
  "tt.idle.build": { text: "Tap a tile to fill the glowing slot, then press Check.", speaker: "snug" },
  "tt.idle.order": { text: "Tap the cards in order, then press Check.", speaker: "snug" },
  "tt.idle.sort": { text: "Press a bin for each card, then press Ready.", speaker: "snug" },
};
