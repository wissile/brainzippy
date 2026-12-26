import {
  ANOTHERS, ANOTHER_GIVEUP, ANOTHER_RIGHT, ANOTHER_SECRET, ASKS, BLAME, CARDS, FEELS, FEEL_WORD, FRIEND_NAME, HELPS, JOKES, LAMP_TEXT, LISTENS, LISTEN_TEXT,
  NAME_FIRST, NAME_MORE, PLANK, SIDES_FIRST, SIDES_MORE, SORRIES, SORRY_RUN_SAY, STOP_IDEA, STORIES, TOPICS, TUTORIAL, WHATEVER, type FriendId, type ListenPic,
} from "./bank";

/**
 * Every line this world speaks (prefix `tb.`), built from the bank so the words on screen and the words spoken are the
 * same text. src/games/two-sides-bridge/voice.json is this catalogue, written out (tests/unit/two-sides-bridge.test.ts
 * checks they match). Speakers: Snug (host: prompts, praise, the worked model, card names), Hoot (helper: explanations
 * and first-miss hints), and the narrator for the quoted less kind distractor cards. `{one}` is the friend (or the two friends) the item is about, from the `objects` table.
 */
export interface Line { text: string; speaker?: string; vary?: Record<string, string[]> }
const SNUG = "snug";
const HOOT = "hoot";
/** The quoted less kind distractor cards are read by the neutral card-reader voice, never by Snug or Hoot. */
const CARD = "narrator";

const FR: readonly FriendId[] = ["zuzu", "gloop", "bobbo", "puff", "hoot", "rumble"];
const one = (f: FriendId) => `tb-${f}`;

/** The two-friend kinds the bank uses (Two Sides and the joke: praise names both). */
function pairKinds(): string[] {
  return [...new Set([...SIDES_FIRST, ...SIDES_MORE, ...JOKES, ...HELPS].map((s) => `tb-${s.a.friend}-${s.b.friend}`))].sort();
}

export const STATIC: Record<string, Line> = {
  "tb.ready": { text: "Hi, I'm Snug! Will you help build a bridge across Wobble Creek?", speaker: SNUG },
  "tb.back": { text: "Welcome back! The bridge is waiting for more planks.", speaker: SNUG },
  // story (J2.2)
  "tb.story.intro1": { text: "Zuzu lives on this side of Wobble Creek. Gloop lives on that side.", speaker: SNUG },
  "tb.story.intro2": { text: "The same things happen to both of them, but they don't always feel the same.", speaker: SNUG },
  "tb.story.intro3": { text: "Each time we understand a friend, we can add a plank to the bridge.", speaker: SNUG },
  "tb.story.intro4": { text: "Let's build the bridge together!", speaker: SNUG },
  "tb.story.between2": { text: "The first planks are in!", speaker: SNUG },
  "tb.story.between4": { text: "The bridge is reaching across the creek.", speaker: SNUG },
  "tb.story.between6": { text: "Almost to the middle!", speaker: SNUG },
  "tb.story.outro1": { text: "The bridge is finished, and Zuzu and Gloop meet in the middle!", speaker: SNUG },
  "tb.story.outro2.words": { text: "You found the right words for friends' feelings.", speaker: SNUG },
  "tb.story.outro2.sides": { text: "You saw how each side might feel.", speaker: SNUG },
  "tb.story.outro2.talk": { text: "You listened, and found a real sorry.", speaker: SNUG },
  "tb.story.outro2.listen": { text: "You found what good listening looks like.", speaker: SNUG },
  "tb.story.outro2.sorry": { text: "You found a real sorry, one that helps fix things.", speaker: SNUG },
  "tb.story.outro2.help": { text: "You thought about when to ask for help.", speaker: SNUG },
  "tb.story.outro3": { text: "Here's your Bridge Builder sticker!", speaker: SNUG },
  // helper explanations (Hoot, J2.7): the first time each inner game appears in a round
  "tb.help.words": { text: "Some feelings have special names, like proud or disappointed.", speaker: HOOT },
  "tb.help.which": { text: "Different stories can bring different feelings. Listen to each one.", speaker: HOOT },
  "tb.help.more": { text: "Three more feeling words: frustrated, nervous and lonely. Two feelings can come at once.", speaker: HOOT },
  "tb.help.sides": { text: "The same thing can feel different on each side. Look at what each friend wanted.", speaker: HOOT },
  "tb.help.kind": { text: "When we know how a friend feels, we can think of what might help.", speaker: HOOT },
  "tb.help.listen": { text: "Listening means paying attention and letting them finish.", speaker: HOOT },
  "tb.help.ask": { text: "A good question helps a friend tell you more.", speaker: HOOT },
  "tb.help.sorry": { text: "A real sorry says what happened and tries to make it right.", speaker: HOOT },
  "tb.help.missing": { text: "A real sorry has three parts: sorry, what happened, and making it right.", speaker: HOOT },
  "tb.help.signal": { text: "Some problems we can try first. For some, we ask for help.", speaker: HOOT },
  "tb.help.now": { text: "Hurt, lost or unsafe? Tell a trusted grown-up right away. You won't be in trouble for telling.", speaker: HOOT },
  "tb.help.another": { text: "If one grown-up can't help, tell another one. Keep telling. You won't be in trouble for telling.", speaker: HOOT },
  "tb.help.joke": { text: "A joke is fun when everyone enjoys it.", speaker: HOOT },
  // first-miss hints (Hoot, J2.5): each names only the clue that separates the pick from a fitting card
  "tb.hint.up": { text: "Look at {one}'s face. It's a big smile! What happened?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.down": { text: "Look at {one}'s face. It isn't smiling. What happened?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.done": { text: "What did {one} just do, all on their own?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.soon": { text: "What fun thing is coming soon for {one}?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.missed": { text: "What did {one} hope for that didn't happen?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.again": { text: "What keeps not working for {one}, again and again?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.managed": { text: "What did {one} just manage to do?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.worry": { text: "What is happening to {one}? Could it feel worrying?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.next": { text: "What is {one} about to do? How might that feel?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.cue.alone": { text: "Look: does {one} want someone to be with?", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.lonely": { text: "Being alone isn't always lonely. Look at {one}'s smile.", speaker: HOOT, vary: { kind: FR.map(one) } },
  "tb.hint.which.proud": { text: "Which story is about something a friend did themselves?", speaker: HOOT },
  "tb.hint.which.excited": { text: "Which story is about something fun coming soon?", speaker: HOOT },
  "tb.hint.which.disappointed": { text: "Which story is about something hoped for that didn't happen?", speaker: HOOT },
  "tb.hint.sides": { text: "Look at each friend's thought bubble. What did each one want?", speaker: HOOT },
  "tb.hint.look": { text: "Look at each friend's face, and at their thought bubble.", speaker: HOOT },
  "tb.hint.joke": { text: "One friend was laughing. Look at the other friend's face. A joke can feel different to each friend.", speaker: HOOT },
  "tb.hint.joke.laugh": { text: "Look at each face. Who was laughing?", speaker: HOOT },
  "tb.hint.over": { text: "Can {one} hear the story while they're both talking?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.away": { text: "{one} ran off to play. Is {one} paying attention to the story?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.topic": { text: "Would that help {one} tell more about it?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.dismiss": { text: "Hmm. How might {one} feel hearing that? What would help them tell more?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.sorry.more": { text: "That's a start! What could {one} say about what happened, and do to help?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.sorry.but": { text: "Hmm. After 'but', is it still a sorry?", speaker: HOOT },
  "tb.hint.whatever": { text: "How might the other friend feel hearing that? What could help fix it?", speaker: HOOT },
  "tb.hint.whatever.what": { text: "How might the other friend feel hearing that? What could {one} say about what happened?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.now": { text: "Hurt, lost or unsafe? A grown-up needs to know now. That's not tattling. You won't be in trouble.", speaker: HOOT },
  "tb.hint.try": { text: "Telling a grown-up is always OK. Is anyone hurt, lost or unsafe? If not, try it first.", speaker: HOOT },
  "tb.hint.self": { text: "Could they do this one on their own first?", speaker: HOOT },
  "tb.hint.reach": { text: "Can they do this safely on their own? Who could help?", speaker: HOOT },
  "tb.hint.another": { text: "Grown-ups can be busy. Who else could {one} tell? You won't be in trouble for telling.", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.secret": { text: "If it stays a secret, nobody can help. Who else could {one} tell?", speaker: HOOT, vary: { kind: [] } },
  "tb.hint.stop": { text: "Feelings can't be switched off. What could help each friend feel better?", speaker: HOOT },
  "tb.hint.feel": { text: "Look at how each friend feels. What could help each one?", speaker: HOOT },
  "tb.hint.wanted": { text: "Look at each thought bubble. What did each friend want?", speaker: HOOT },
  // second miss (Snug): a form-neutral lead-in, then the board says the worked model and what to press
  "tb.retry": { text: "Let's look together.", speaker: SNUG },
  "tb.model.tap": { text: "Choose a glowing card.", speaker: SNUG },
  "tb.model.bring": { text: "Bring a glowing card to each friend.", speaker: SNUG },
  "tb.model.sort": { text: "Put each card on a glowing lamp, then press Ready.", speaker: SNUG },
  "tb.m.sort.two": { text: "Small problems a friend can do alone: try first. Too high, too heavy or too far: ask for help.", speaker: SNUG },
  "tb.m.sort.now": { text: "Someone hurt, lost or unsafe? Tell a trusted grown-up right away.", speaker: SNUG },
  "tb.m.keep": { text: "If the first grown-up can't help, tell another. Keep telling.", speaker: SNUG },
  "tb.m.trouble": { text: "You won't be in trouble for telling.", speaker: SNUG },
  "tb.m.another": { text: "Tell another trusted grown-up. Keep telling until someone helps.", speaker: SNUG },
  // praise (Snug): process, from what the round did
  "tb.praise.word": { text: "Yes! You noticed what happened to {one}.", speaker: SNUG, vary: { kind: FR.map(one) } },
  "tb.praise.mixed.excited": { text: "Yes, and maybe excited too. Two feelings at once!", speaker: SNUG },
  "tb.praise.mixed.nervous": { text: "Yes, and maybe nervous too. Two feelings at once!", speaker: SNUG },
  "tb.praise.mixed.disappointed": { text: "Yes, and maybe disappointed too. Two feelings at once!", speaker: SNUG },
  "tb.praise.mixed.lonely": { text: "Yes, and maybe lonely too. Two feelings at once!", speaker: SNUG },
  "tb.praise.which": { text: "That story fits the feeling!", speaker: SNUG },
  "tb.praise.sides": { text: "{one} feel different things. You looked at both sides!", speaker: SNUG, vary: { kind: [] } },
  "tb.praise.joke": { text: "The joke felt different to each friend. You noticed!", speaker: SNUG },
  "tb.praise.help": { text: "Each idea fits what that friend wanted!", speaker: SNUG },
  "tb.praise.listen": { text: "{one} is paying attention. That's listening!", speaker: SNUG, vary: { kind: [] } },
  "tb.praise.ask": { text: "That question helps {one} tell more.", speaker: SNUG, vary: { kind: [] } },
  "tb.praise.sorry": { text: "That sorry says what happened and helps fix it.", speaker: SNUG },
  "tb.praise.missing": { text: "Now the sorry has all three parts!", speaker: SNUG },
  "tb.praise.signal": { text: "You thought about who could help.", speaker: SNUG },
  "tb.praise.now": { text: "Telling a grown-up right away is the safe thing to do.", speaker: SNUG },
  "tb.praise.another": { text: "Yes! Keep telling until a grown-up helps.", speaker: SNUG },
  "tb.praise.again": { text: "You looked again, and found one that fits.", speaker: SNUG },
  // idle help (never points at an answer)
  "tb.idle.pick": { text: "Tap a card to choose it. Tap Hear it again to listen.", speaker: SNUG },
  "tb.idle.bring": { text: "Tap a card, then tap a friend.", speaker: SNUG },
  "tb.idle.sort": { text: "Tap a problem card, then tap a lamp.", speaker: SNUG },
  "tb.check": { text: "All placed? Press Ready!", speaker: SNUG },
  "tb.prompt.which": { text: "Which story might make {friend} feel {feeling}?", speaker: SNUG, vary: { friend: FR.map((f) => FRIEND_NAME[f]), feeling: ["proud", "excited", "disappointed"] } },
  "tb.prompt.sort2": { text: "Which lamp fits each problem?", speaker: SNUG },
  "tb.prompt.sort3": { text: "Which lamp fits each problem?", speaker: SNUG },
  "tb.c.run": { text: SORRY_RUN_SAY, speaker: SNUG },
  "tb.c.blame": { text: BLAME, speaker: CARD },
  "tb.c.whatever": { text: WHATEVER, speaker: CARD },
  "tb.c.idea.stop": { text: STOP_IDEA.text, speaker: SNUG },
};

/** Which friends each `{one}` line varies over (filled from the bank: the kinds the forms actually use). */
const ONE_KINDS: Record<string, () => string[]> = {
  "tb.hint.over": () => [...new Set(LISTENS.map((s) => one(s.listener)))].sort(),
  "tb.hint.away": () => [...new Set(LISTENS.map((s) => one(s.listener)))].sort(),
  "tb.praise.listen": () => [...new Set(LISTENS.map((s) => one(s.listener)))].sort(),
  "tb.hint.topic": () => [...new Set(ASKS.map((s) => one(s.talker)))].sort(),
  "tb.hint.dismiss": () => [...new Set(ASKS.map((s) => one(s.talker)))].sort(),
  "tb.praise.ask": () => [...new Set(ASKS.map((s) => one(s.talker)))].sort(),
  "tb.hint.sorry.more": () => [...new Set(SORRIES.map((s) => one(s.bumper)))].sort(),
  "tb.hint.whatever.what": () => [...new Set(SORRIES.filter((s) => s.missing === "what").map((s) => one(s.bumper)))].sort(),
  "tb.hint.another": () => [...new Set(ANOTHERS.map((s) => one(s.friend)))].sort(),
  "tb.hint.secret": () => [...new Set(ANOTHERS.map((s) => one(s.friend)))].sort(),
  "tb.praise.sides": () => [...new Set([...SIDES_FIRST, ...SIDES_MORE].map((s) => `tb-${s.a.friend}-${s.b.friend}`))].sort(),
};

export function catalogue(): { objects: Record<string, { one: string; many: string }>; lines: Record<string, Line> } {
  const lines: Record<string, Line> = {};
  for (const [k, v] of Object.entries(STATIC)) lines[k] = ONE_KINDS[k] ? { ...v, vary: { kind: ONE_KINDS[k]!() } } : v;
  const add = (k: string, text: string, speaker: string = SNUG) => {
    if (lines[k]) throw new Error(`two-sides-bridge: duplicate line ${k}`);
    lines[k] = { text, speaker };
  };
  for (const f of FEELS) add(`tb.f.${f}`, FEEL_WORD[f]);
  add("tb.s.tutorial", TUTORIAL.say);
  add("tb.m.name.tutorial", TUTORIAL.model);
  for (const s of PLANK) { add(`tb.s.plank.${s.id}`, s.say); add(`tb.m.plank.${s.id}`, s.model); }
  for (const s of [...NAME_FIRST, ...NAME_MORE]) { add(`tb.s.name.${s.id}`, s.say); add(`tb.m.name.${s.id}`, s.model); }
  for (const s of STORIES) { add(`tb.c.story.${s.id}`, s.text); add(`tb.m.which.${s.id}`, s.model); }
  for (const s of [...SIDES_FIRST, ...SIDES_MORE]) { add(`tb.s.sides.${s.id}`, s.say); add(`tb.m.sides.${s.id}`, s.model); }
  for (const s of JOKES) { add(`tb.s.joke.${s.id}`, s.say); add(`tb.m.joke.${s.id}`, s.model); }
  for (const s of HELPS) {
    add(`tb.s.help.${s.id}`, s.say);
    add(`tb.m.help.${s.id}`, s.model);
    add(`tb.c.idea.${s.a.idea.id}`, s.a.idea.text);
    add(`tb.c.idea.${s.b.idea.id}`, s.b.idea.text);
  }
  for (const p of Object.keys(LISTEN_TEXT) as ListenPic[]) add(`tb.c.listen.${p}`, LISTEN_TEXT[p]);
  for (const s of LISTENS) { add(`tb.s.listen.${s.id}`, s.say); add(`tb.m.listen.${s.id}`, s.model); }
  TOPICS.forEach((t, i) => add(`tb.c.topic.${i}`, t));
  for (const s of ASKS) {
    add(`tb.s.ask.${s.id}`, s.say);
    s.good.forEach((q, g) => {
      add(`tb.c.ask.${s.id}.${g}`, q);
      add(`tb.m.ask.${s.id}.${g}`, askModel(q, s.about, FRIEND_NAME[s.talker]));
    });
    add(`tb.c.ask.${s.id}.no`, s.dismiss, CARD);
  }
  for (const s of SORRIES) {
    add(`tb.s.sorry.${s.id}`, s.say);
    add(`tb.m.sorry.${s.id}`, s.model);
    add(`tb.c.sorry.${s.id}`, `Sorry I ${s.what}. ${s.fix}`);
    add(`tb.c.but.${s.id}`, `Sorry, ${s.but}`, CARD);
    add(`tb.s.missing.${s.id}`, s.sayMissing);
    add(`tb.m.missing.${s.id}`, s.modelMissing);
    if (s.missing === "fix") add(`tb.c.fix.${s.id}`, s.fix);
    else add(`tb.c.what.${s.id}`, `I ${s.what}.`);
  }
  for (const c of CARDS) add(`tb.c.card.${c.id}`, c.text);
  for (const l of ["try", "ask", "now"] as const) add(`tb.c.lamp.${l}`, LAMP_TEXT[l]);
  for (const s of ANOTHERS) add(`tb.s.another.${s.id}`, s.say);
  ANOTHER_RIGHT.forEach((t, i) => add(`tb.c.another.right.${i}`, t));
  ANOTHER_SECRET.forEach((t, i) => add(`tb.c.another.secret.${i}`, t));
  ANOTHER_GIVEUP.forEach((t, i) => add(`tb.c.another.giveup.${i}`, t));
  const objects: Record<string, { one: string; many: string }> = {};
  for (const f of FR) objects[one(f)] = { one: FRIEND_NAME[f], many: FRIEND_NAME[f] };
  for (const k of pairKinds()) {
    const [, a, b] = k.split("-") as [string, FriendId, FriendId];
    objects[k] = { one: `${FRIEND_NAME[a]} and ${FRIEND_NAME[b]}`, many: `${FRIEND_NAME[a]} and ${FRIEND_NAME[b]}` };
  }
  objects["tb-lamp"] = { one: "lamp", many: "lamps" };
  return { objects, lines };
}
export const askModel = (q: string, about: string, talker: string) => `"${q}" asks about ${about}. It helps ${talker} tell more.`;
