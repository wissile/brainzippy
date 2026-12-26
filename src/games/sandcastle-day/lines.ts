import {
  CALM_SCENARIOS, CLUE, FEELS, FEEL_SCENARIOS, FRIENDS, FRIEND_NAME, IDEAS, IDEA_IDS, JOIN_SCENARIOS, NO_SCENARIOS, PRONOUN, SPECIAL_SCENARIOS,
  cap, calmText, joinText, noText, specialText, type Feel, type FriendId,
} from "./bank";

/**
 * Every spoken line of Snug's Sandcastle Day, built from the same tables the generator uses (so a prompt pill and its
 * spoken line can never drift apart). voice.json is this function's output, checked by tests/unit/sandcastle-day.test.ts
 * (run it with SD_WRITE_VOICE=1 to rewrite voice.json after a change, then re-render the changed clips).
 * Speakers: Snug (host: prompts, names, praise, the worked model), Rumble (helper: explanations and first-miss clues),
 * the narrator (story). Lines that name a friend have one id per friend: the runner passes only numbers to helper and
 * praise lines.
 */
export interface Line { text: string; speaker?: string; vary?: Record<string, (string | number)[]> }
export function buildLines(): Record<string, Line> {
  const L: Record<string, Line> = {};
  const snug = (id: string, text: string, vary?: Line["vary"]) => void (L[id] = { text, speaker: "snug", ...(vary ? { vary } : {}) });
  const rumble = (id: string, text: string) => void (L[id] = { text, speaker: "rumble" });
  const narr = (id: string, text: string) => void (L[id] = { text });
  const N = (f: FriendId) => FRIEND_NAME[f];
  const P = (f: FriendId) => PRONOUN[f];

  // ---------- intro card and story
  snug("sd.ready", "Hi, I'm Snug! It's Sandcastle Day. Will you help my friends play together?");
  snug("sd.back", "Welcome back to the beach! The friends are building again.");
  narr("sd.story.intro1", "It's Sandcastle Day at Calm Cove!");
  narr("sd.story.intro2", "Snug's friends are building one big sandcastle together.");
  narr("sd.story.intro3", "There's one swing, one big bucket and lots of friends.");
  snug("sd.story.intro4", "Can you help everyone play together?");
  snug("sd.story.between2", "Look, the castle has two towers now!");
  snug("sd.story.between4", "The castle is getting taller, one tower at a time.");
  snug("sd.story.between6", "Nearly time for the castle photo!");
  narr("sd.story.outro1", "The sandcastle is finished!");
  snug("sd.story.outro2.faces", "You looked closely at friends' faces.");
  snug("sd.story.outro2.turns", "You helped friends take turns and share.");
  snug("sd.story.outro2.play", "You found friendly ways to play together.");
  snug("sd.story.outro2.calm", "You found calm, safe ideas for big feelings.");
  snug("sd.story.outro3", "Here's your Sandcastle Friend sticker!");

  // ---------- prompts
  snug("sd.prompt.tutorial", "Puff is on the swing. Tap the face that shows how Puff might feel.");
  for (const s of FEEL_SCENARIOS) snug(`sd.p.feel.${s.id}`, s.text);
  for (const f of FEELS) snug(`sd.prompt.who.${f}`, `Who looks ${f}?`);
  snug("sd.prompt.turn", "Whose turn is next on the swing?");
  for (const s of JOIN_SCENARIOS) snug(`sd.p.join.${s.id}`, joinText(s));
  for (const s of NO_SCENARIOS) snug(`sd.p.no.${s.id}`, noText(s));
  for (const s of SPECIAL_SCENARIOS) snug(`sd.p.special.${s.id}`, specialText(s));
  for (const s of CALM_SCENARIOS) snug(`sd.p.calm.${s.id}`, calmText(s));
  snug("sd.prompt.share", "There are {n} friends. Give one slice to each friend!", { n: [2, 3, 4, 5] });
  snug("sd.prompt.photo", "Snap! Here's the castle photo. How might the friends feel?");
  for (const f of FRIENDS) snug(`sd.prompt.include.${f}`, `Photo time! ${N(f)} is on ${P(f).his} own. What could we do?`);

  // ---------- names (the read-out and press-and-hold)
  for (const f of FEELS) snug(`sd.name.${f}`, `${cap(f)}.`);
  for (const f of FRIENDS) snug(`sd.name.${f}`, `${N(f)}.`);
  for (const i of IDEA_IDS) snug(`sd.idea.${i}`, IDEAS[i].say);

  // ---------- Rumble explains each kind of item the first time it appears in a round
  rumble("sd.help.faces", "Faces give us clues. Look at the eyes and the mouth.");
  rumble("sd.help.faces4", "Faces can show angry or scared too. Look at eyebrows, eyes and hands.");
  rumble("sd.help.turn", "Taking turns: the friend at the front goes next.");
  rumble("sd.help.join", "To join a game, we can ask: Can I play?");
  rumble("sd.help.share", "Sharing fairly: one for each friend.");
  rumble("sd.help.calm", "When we feel angry, slow breaths can help. In... and out.");
  rumble("sd.help.include", "When a friend is on their own, we can ask them to join.");
  rumble("sd.help.no", "It's OK to say no. We can say it kindly.");
  rumble("sd.help.special", "When there's only one, we can take turns, or play together.");

  // ---------- first-miss clues (Rumble): the clue of the face that is drawn, or a question about the other friend
  const lookAt: Record<Feel, (n: string) => string> = {
    happy: (n) => `Look at ${n}'s mouth. It's a big smile!`,
    sad: (n) => `Look at ${n}'s eyes. Can you see a tear?`,
    angry: (n) => `Look at ${n}'s eyebrows and tight fists.`,
    scared: (n) => `Look at ${n}'s wide eyes and hands up.`,
  };
  for (const f of FRIENDS) {
    for (const e of FEELS) rumble(`sd.hint.face.${e}.${f}`, lookAt[e](N(f)));
    rumble(`sd.hint.okay.${f}`, `All feelings are OK. What does ${N(f)}'s face show?`);
    for (const pf of FEELS) for (const a of FEELS) if (pf !== a) rumble(`sd.hint.who.${f}.${pf}.${a}`, `${N(f)} has ${CLUE[pf]}. Who has ${CLUE[a]}?`);
    rumble(`sd.hint.turn.again.${f}`, `${N(f)} just had a turn. Who's waiting on the flag?`);
    rumble(`sd.hint.turn.back.${f}`, `${N(f)} is still waiting behind. Who's at the front, on the flag?`);
    rumble(`sd.hint.join.${f}`, `Hmm. How might the friends feel if ${N(f)} did that? What could ${N(f)} say?`);
    rumble(`sd.hint.no.${f}`, `It's OK to say no. How might ${N(f)} feel? Is there a kind way?`);
    rumble(`sd.hint.calm.${f}`, `Big angry feelings are OK. What could ${N(f)} do that's safe?`);
    rumble(`sd.hint.include.${f}`, `Hmm. ${N(f)} is on ${P(f).his} own. How might ${N(f)} feel? What could we do?`);
  }
  rumble("sd.hint.special", "Then only one friend gets to play. How could both friends have fun?");
  rumble("sd.hint.fewer", "Some friends have no slice yet. One for each friend!");
  rumble("sd.hint.more", "That's more slices than friends. One for each friend, then stop!");
  rumble("sd.hint.photo", "Look at the friends' mouths. Big smiles!");

  // ---------- the worked model (Snug): "Let's look together", then the clue and a fitting choice
  snug("sd.retry", "Let's look together.");
  for (const s of FEEL_SCENARIOS) snug(`sd.model.feel.${s.id}`, s.model);
  for (const f of FRIENDS) {
    for (const e of FEELS) snug(`sd.model.who.${f}.${e}`, `${N(f)} has ${CLUE[e]}. ${cap(P(f).he)} might feel ${e}.`);
    snug(`sd.model.turn.${f}`, `${N(f)} is on the flag stone, so it's ${N(f)}'s turn.`);
    snug(`sd.model.join.ask.${f}`, `${N(f)} can ask: Can I play?`);
    snug(`sd.model.join.help.${f}`, `${N(f)} can ask: Can I help?`);
    snug(`sd.model.no.later.${f}`, `${N(f)} can say: No thanks, maybe later!`);
    snug(`sd.model.no.nextto.${f}`, `${N(f)} can say: Not now. Want to build next to me?`);
    snug(`sd.model.calm.breathe.${f}`, `${N(f)} can take slow breaths. That's safe, and it can help.`);
    snug(`sd.model.calm.stone.${f}`, `${N(f)} can squeeze a calm stone. That's safe, and it can help.`);
    snug(`sd.model.calm.tell.${f}`, `${N(f)} can tell a grown-up. A grown-up can help.`);
    snug(`sd.model.include.invite.${f}`, `We can ask ${N(f)}: Want to join?`);
    snug(`sd.model.include.sitwith.${f}`, `We can go and sit with ${N(f)}.`);
    snug(`sd.model.include.wave.${f}`, `We can wave to ${N(f)}: Come and play!`);
    snug(`sd.model.include.spot.${f}`, `We can save ${N(f)} a spot in the photo.`);
  }
  snug("sd.model.special.turns", "They can take turns: one goes first, then the other.");
  snug("sd.model.special.together", "They can play with it together.");
  snug("sd.model.share", "One slice for each friend. Now tap Ready!");
  snug("sd.model.photo", "Everyone has a big smile. They might feel happy.");

  // ---------- praise (Snug): the clue the child read, who waited, the idea they chose
  const saw: Record<Feel, (n: string) => string> = {
    happy: (n) => `You saw ${n}'s big smile!`,
    sad: (n) => `You saw ${n}'s tear!`,
    angry: (n) => `You saw ${n}'s frown and tight fists!`,
    scared: (n) => `You saw ${n}'s wide eyes!`,
  };
  for (const f of FRIENDS) {
    for (const e of FEELS) snug(`sd.praise.face.${e}.${f}`, saw[e](N(f)));
    snug(`sd.praise.turn.${f}`, `${N(f)} waited on the flag. Now it's ${N(f)}'s turn!`);
    snug(`sd.praise.join.${f}`, `${N(f)} asked. Now they can play together!`);
    snug(`sd.praise.calm.breathe.${f}`, `Slow breaths can help ${N(f)} feel calm.`);
    snug(`sd.praise.calm.stone.${f}`, `Squeezing a calm stone can help ${N(f)} feel calm.`);
    snug(`sd.praise.calm.tell.${f}`, `A grown-up can help ${N(f)} feel calm.`);
    snug(`sd.praise.include.${f}`, `Now ${N(f)} is in the photo too!`);
  }
  snug("sd.praise.photo", "You saw all the big smiles!");
  snug("sd.praise.no.later", "No thanks, maybe later: a kind way to say no.");
  snug("sd.praise.no.nextto", "Building side by side: a kind way to say no.");
  snug("sd.praise.special.turns", "Taking turns: everyone gets a go!");
  snug("sd.praise.special.together", "Playing together: both friends have fun!");
  snug("sd.praise.share", "{n} friends, {n} slices. One each!", { n: [2, 3, 4, 5] });
  snug("sd.praise.model", "We looked together, and you found one that fits!");

  // ---------- other
  snug("sd.idle", "Hold a card to hear it. Tap one to choose it.");
  snug("sd.idle.share", "Tap a slice to give it to a friend. Then tap Ready.");
  snug("sd.check", "All done? Tap Ready!");
  rumble("sd.breathe.in", "Breathe in slowly, like a wave coming in.");
  rumble("sd.breathe.out", "And out, like the wave going back.");
  return L;
}

