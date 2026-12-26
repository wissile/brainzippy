import {
  BINS, BIN_TEXT, BODY_NO, BODY_OK, DUAL_TASKS, GIVE_UP, INCLUDE_NO, INCLUDE_OK, MATES, MOMENTS, NAME, NEWS, NO_INSULT, NO_OK, PHOTO_NO, PHOTO_OK,
  PLANNING, PLANS, PRESSURE, READ_NO, READ_OK, REPLIES, SECRETS, SERIOUS, SETBACKS, SMALL, STEP_NO, STEP_OK, STRENGTH, TASKS, secretText, type Mate,
} from "./data";

/**
 * Every spoken line of Snug's Summit Camp (prefix `sc.`), built from the scenario data so that a card's text and its
 * spoken line can never drift apart. voice.json is generated from this table and a unit test checks they are equal
 * (`SC_WRITE_VOICE=1 npx vitest run tests/unit/summit-camp-voice.test.ts` rewrites it).
 * Speakers: Snug (trip leader: intro, prompts, praise, the worked model), Hoot (helper: explanations and first-miss
 * hints), the narrator (story beats, cards and scenes read by "Hear it again"). Voice direction: calm, plain, warm, no
 * sing-song; lines ≤ 20 words; few exclamation marks (J4).
 */
export interface Line { text: string; speaker?: string }
const snug = (text: string): Line => ({ text, speaker: "snug" });
const hoot = (text: string): Line => ({ text, speaker: "hoot" });
const say = (text: string): Line => ({ text });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "START AT 7. DON'T BE LATE." → "Start at 7. Don't be late." (read aloud as words, not letter by letter). */
const sentenceCase = (s: string) => s.toLowerCase().replace(/\?+|!+/g, (x) => x[0]!).replace(/(^|[.?!]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
/** A typed [key, line] pair (so Object.fromEntries sees tuples). */
const kv = (k: string, l: Line): [string, Line] => [k, l];
const each = <T extends string>(xs: readonly T[], f: (x: T) => [string, Line]) => Object.fromEntries(xs.map(f));

export const LINES: Record<string, Line> = {
  "sc.intro": snug("Hi, I'm Snug, the trip leader. Ready to help the team plan the climb?"),
  "sc.back": snug("Welcome back. The team is packed and ready for the next stretch."),

  // story (J4.2)
  "sc.story.intro1": say("Three days, six teammates, one summit."),
  "sc.story.intro2": say("Everyone brings something different to the team."),
  "sc.story.intro3": say("There's a route to plan, a river to cross and a few tricky moments."),
  "sc.story.intro4": snug("I'm leading. You're helping the team decide."),
  "sc.story.between2": say("Day one: camp is up."),
  "sc.story.between4": say("Day two: the ridge is in sight."),
  "sc.story.between6": say("Last stretch to the summit."),
  "sc.story.outro1": say("The whole team made it to the summit."),
  "sc.story.outro2.team": snug("You matched every task to someone's strength."),
  "sc.story.outro2.include": snug("You used everyone's strengths and made room for every voice."),
  "sc.story.outro2.pressure": snug("You said no and kept the friendship."),
  "sc.story.outro2.stress": snug("You noticed stress and picked a helpful step."),
  "sc.story.outro2.help": snug("You knew who to go to for which problem."),
  "sc.story.outro3": snug("Here's your Summit Team sticker."),

  // prompts (spoken; the on-screen prompt names the teammates)
  "sc.prompt.choose": snug("Who could do this task? Check each teammate's strength."),
  "sc.prompt.route": snug("Route briefing. Who could do this task?"),
  "sc.prompt.match": snug("Match each task to a teammate whose strength fits. One task each."),
  "sc.prompt.include": snug("Someone hasn't spoken yet. What could the team do?"),
  "sc.prompt.read": snug("A short reply. How might it be read?"),
  "sc.prompt.rewrite": snug("Which message is clear and kind?"),
  "sc.prompt.body": snug("Look at the body signs. What might be going on?"),
  "sc.prompt.step": snug("What could help with this stress?"),
  "sc.prompt.order": snug("Put the steps in order. What has to happen first?"),
  "sc.prompt.setback": snug("The plan hit a snag. What could the team do?"),
  "sc.prompt.sayno": snug("What could the friend say back?"),
  "sc.prompt.photo": snug("A photo was shared without an OK. What could the friend do?"),
  "sc.prompt.debrief": snug("Summit debrief. What help does each problem need?"),

  // helper explanations (Hoot, J4.7)
  "sc.help.team": hoot("A good team uses everyone's strengths."),
  "sc.help.include": hoot("Some people think before they speak. Making room means asking, with no pressure."),
  "sc.help.message": hoot("Texts don't carry a tone of voice. The same words can land differently."),
  "sc.help.rewrite": hoot("Clear and kind: say what's happening, plainly, as if face to face."),
  "sc.help.stress": hoot("Before big things, bodies speed up. That's stress, and there are ways to handle it."),
  "sc.help.step": hoot("Some steps help with stress: a practice run, slow breaths, or telling someone how it feels."),
  "sc.help.plan": hoot("Plans go step by step. Some steps need others first."),
  "sc.help.setback": hoot("When a plan hits a snag, the goal can stay. Change the plan, safely."),
  "sc.help.pressure": hoot("It's possible to say no and still be friends. Offering something else helps."),
  "sc.help.photo": hoot("Before sharing a photo of someone, they should say it's OK."),
  "sc.help.debrief": hoot("Some problems can be sorted out. Some need a trusted adult, right away."),
  "sc.help.secret": hoot("Secrets about someone being unsafe are ones to share with a trusted adult."),

  // first-miss hints (Hoot, J4.5), each about the pick
  ...each(MATES, (m) => [`sc.hint.strength.${m}`, hoot(`Look at ${NAME[m]}'s card. What is ${NAME[m]} good at?`)]),
  ...each(MATES, (m) => [`sc.hint.quiet.${m}`, hoot(`${NAME[m]} hasn't had a turn yet. How could the team make room?`)]),
  "sc.hint.certain": hoot("Can anyone be sure from such a short reply? How else might it be read?"),
  "sc.hint.jump": hoot("That's a big jump from a few words. How else might it be read?"),
  "sc.hint.caps": hoot("All capitals can read like shouting. How might that land with someone who's already tired?"),
  "sc.hint.sarcasm": hoot("That could read as a dig. How might it land with someone who's already tired?"),
  "sc.hint.blame": hoot("That points a finger. How might it read to someone who's already tired?"),
  "sc.hint.vague": hoot("Would the team know what's changed from that?"),
  "sc.hint.body.label": hoot("Bodies speed up before big things, for everyone. Is that about skill, or about getting ready?"),
  "sc.hint.body.quit": hoot("Bodies speed up before big things. Is that a stop sign, or the body getting ready?"),
  "sc.hint.body.only": hoot("Do other people's bodies speed up before big things too?"),
  "sc.hint.sleep": hoot("Would a night without sleep help on the day? What could help instead?"),
  "sc.hint.avoid": hoot("Pretending won't make it go away. What could help get ready?"),
  "sc.hint.worst": hoot("Going over every way it could go badly can make stress bigger. What could help?"),
  "sc.hint.depends": hoot("Look at the first step marked with a cross. What does it need to happen first?"),
  "sc.hint.giveup": hoot("One snag doesn't have to end the trip. Is there another way to the goal?"),
  "sc.hint.anyway": hoot("Would that be safe, or fix the snag? What safe change could work?"),
  ...each(MATES, (m) => [`sc.hint.along.${m}`, hoot(`That's a yes. How could ${NAME[m]} say no and still be friendly?`)]),
  ...each(MATES, (m) => [`sc.hint.insult.${m}`, hoot(`That's a no, but how might ${NAME[m]} feel? Is there a friendlier no?`)]),
  ...each(MATES, (m) => [`sc.hint.photo.${m}`, hoot(`${NAME[m]} didn't say it was OK. How might ${NAME[m]} feel seeing this?`)]),
  "sc.hint.adult": hoot("When someone is hurt or unsafe, or it keeps happening, a trusted adult needs to know."),
  "sc.hint.secret": hoot("A secret about someone being unsafe isn't one to keep. Who needs to know?"),
  "sc.hint.small": hoot("Is anyone hurt or unsafe? Could this be sorted alone, or with a friend?"),
  "sc.hint.look": hoot("Look again at the glowing clue. What does it show?"),

  // second miss (Snug, J4.6)
  "sc.retry": snug("Let's think it through."),
  "sc.model.team": snug("Each task goes to a teammate whose strength fits. The glowing cards show who."),
  "sc.model.choose": snug("One teammate's strength fits this task. Their card is glowing."),
  "sc.model.include": snug("Asking with no pressure, or giving everyone a turn, makes room. Those cards glow."),
  "sc.model.read": snug("A short reply can be read more than one way. Checking in is the safe move."),
  "sc.model.rewrite": snug("The glowing message says what's happening, plainly and kindly."),
  "sc.model.body": snug("Body signs before something big are stress: the body getting ready. The glowing card says so."),
  "sc.model.step": snug("Practice, slow breaths and telling someone can all help. The glowing cards show steps like that."),
  "sc.model.order": snug("Each step needs the one before it. The steps are in order now. Press Check."),
  "sc.model.setback": snug("Keep the goal and change the plan safely. The glowing cards do that."),
  "sc.model.sayno": snug("A clear no, said kindly, keeps the friendship. If someone keeps pushing, tell a trusted adult."),
  "sc.model.photo": snug("Don't join in, check on them, and tell a trusted adult if it keeps going."),
  "sc.model.debrief": snug("Small problems can be sorted alone or with a friend. Hurt, unsafe or ongoing goes to a trusted adult."),
  "sc.model.adult": snug("Telling a trusted adult isn't breaking a friendship. If the first adult can't help, tell another."),

  // safety cards (shown after the answer or with the hint; read by "Hear it again")
  "sc.safe.pressure": say("If someone keeps pushing after a no, talk to a trusted adult."),
  "sc.safe.photo": say("If unkind posts keep going, tell a trusted adult. You won't be in trouble for telling."),
  "sc.safe.stress": say("If stress feels too strong or keeps coming back, talk to a trusted adult."),
  "sc.safe.adult": say("Keep telling until someone helps. You won't be in trouble for telling."),

  // praise (Snug, process; J4.8)
  "sc.praise.team": snug("Every task has someone who's good at it."),
  "sc.praise.choose": snug("That task fits that teammate's strength."),
  ...each(MATES, (m) => [`sc.praise.include.${m}`, snug(`Now ${NAME[m]} has a way in, and no pressure.`)]),
  "sc.praise.read": snug("You read it carefully: from a short reply, nobody can be sure."),
  "sc.praise.rewrite": snug("Clear and friendly. That one says what's happening, kindly."),
  "sc.praise.body": snug("You noticed the signs: a body getting ready for something big."),
  "sc.praise.step": snug("You picked a step that helps with stress."),
  "sc.praise.order": snug("That order works: each step has what it needs."),
  "sc.praise.setback": snug("Same goal, new plan."),
  "sc.praise.sayno": snug("That's a clear no that keeps the friendship."),
  ...each(MATES, (m) => [`sc.praise.photo.${m}`, snug(`You looked out for ${NAME[m]}.`)]),
  "sc.praise.debrief": snug("You matched each problem to the help it needs."),
  "sc.praise.secret": snug("You knew that secret needed a trusted adult."),
  "sc.praise.again": snug("You used the clue and thought it through."),

  // idle help
  "sc.idle.pick": snug("Read each card, then pick one that fits."),
  "sc.idle.match": snug("Pick a task, then a teammate whose strength fits."),
  "sc.idle.order": snug("Tap the step that has to happen first."),
  "sc.idle.debrief": snug("For each problem, pick the help it needs, then press Check."),

  // cards and scenes (narrator; read by "Hear it again")
  ...each(MATES, (m) => kv(`sc.mate.${m}`, say(`${NAME[m]}: ${STRENGTH[m]}.`))),
  ...Object.fromEntries([...TASKS, ...DUAL_TASKS].map((t) => kv(`sc.task.${t.id}`, say(`${cap(t.text)}.`)))),
  ...Object.fromEntries(PLANNING.map((p) => kv(`sc.s.planning.${p.id}`, say(`${p.text}.`)))),
  ...Object.fromEntries([...INCLUDE_OK, ...INCLUDE_NO].map((o) => kv(`sc.o.include.${o.id}`, say(`${o.text}.`)))),
  ...Object.fromEntries(REPLIES.map((r) => kv(`sc.s.reply.${r.id}`, say(`Snug posts: ${r.change} ${NAME[r.writer]} replies: ${r.text === "..." ? "dot, dot, dot." : `“${r.text}”`}`)))),
  ...Object.fromEntries([...READ_OK, ...READ_NO].map((o) => kv(`sc.o.read.${o.id}`, say(`${o.text}.`)))),
  ...Object.fromEntries(NEWS.map((n) => kv(`sc.s.news.${n.id}`, say(`${NAME[n.writer]} wants to tell the team: ${n.news}.`)))),
  ...Object.fromEntries(NEWS.flatMap((n) => [
    kv(`sc.o.rewrite.${n.id}.clear`, say(n.clear)),
    ...Object.entries(n.others).map(([k, t]) => kv(`sc.o.rewrite.${n.id}.${k}`, say(k === "caps" ? `In capital letters: ${sentenceCase(t!)}` : t!))),
  ])),
  ...Object.fromEntries(MOMENTS.map((m) => kv(`sc.s.moment.${m.id}`, say(`${NAME[m.friend]} ${m.event}.`)))),
  ...Object.fromEntries([...BODY_OK, ...BODY_NO].map((o) => kv(`sc.o.body.${o.id}`, say(`${o.text}.`)))),
  ...Object.fromEntries([...STEP_OK, ...STEP_NO].map((o) => kv(`sc.o.step.${o.id}`, say(`${o.text}.`)))),
  ...Object.fromEntries(PLANS.flatMap((p) => p.steps.map((s, i) => kv(`sc.o.order.${p.id}.${i}`, say(`${s}.`))))),
  ...Object.fromEntries(SETBACKS.map((s) => kv(`sc.s.setback.${s.id}`, say(s.text)))),
  ...Object.fromEntries(SETBACKS.flatMap((s) => [kv(`sc.o.setback.${s.id}.ok0`, say(`${s.ok[0]}.`)), kv(`sc.o.setback.${s.id}.ok1`, say(`${s.ok[1]}.`)), kv(`sc.o.setback.${s.id}.anyway`, say(`${s.anyway}.`))])),
  "sc.o.setback.giveup": say(`${GIVE_UP}.`),
  ...Object.fromEntries(PRESSURE.map((p) => kv(`sc.s.pressure.${p.id}`, say(`${NAME[p.asker]} says to ${NAME[p.target]}: “${p.ask}”`)))),
  ...Object.fromEntries(PRESSURE.flatMap((p) => [kv(`sc.o.sayno.${p.id}.no`, say(p.no)), kv(`sc.o.sayno.${p.id}.along`, say(p.along))])),
  ...Object.fromEntries([...NO_OK, ...NO_INSULT].map((o) => kv(`sc.o.sayno.${o.id}`, say(o.text)))),
  "sc.s.photo": say("A grey card stands in for the photo. Nobody in the photo said it was OK to share."),
  ...Object.fromEntries([...PHOTO_OK, ...PHOTO_NO].map((o) => kv(`sc.o.photo.${o.id}`, say(`${o.text}.`)))),
  ...Object.fromEntries([...SMALL, ...SERIOUS].map((p) => kv(`sc.o.debrief.${p.serious ? "ser" : "sm"}-${p.id}`, say(p.text)))),
  ...Object.fromEntries(SECRETS.map((s) => kv(`sc.o.debrief.secret-${s.id}`, say(secretText(s))))),
  ...Object.fromEntries(BINS.map((b) => kv(`sc.o.bin.${b}`, say(`${BIN_TEXT[b]}.`)))),
};

/** Lines that name a teammate, by teammate (for tests: hints and praise exist for every teammate a scenario can name). */
export const mateKeys = (prefix: string): Record<Mate, string> => Object.fromEntries(MATES.map((m) => [m, `${prefix}.${m}`])) as Record<Mate, string>;
