import { BACK, BUILD, CALM, COUNCIL, COUNCIL_ONLY_B, COUNCIL_ONLY_Z, CROSS, DEMANDS, DISGUISED, FAIR, type Friend, FRIENDS, JUDGED, NAME, NOT_STEPS, OPENING, PICK, PLAN, STUCK, TALK, TUTORIAL } from "./bank";
import { LINES, type Use } from "./lines";
import { kindOf, pairKind } from "./logic";

/**
 * The world's voice catalogue, built from bank.ts (scenes and cards) and lines.ts (everything else). voice.json is this
 * object written out (a unit test checks they are equal), so the text on a card and the clip that reads it can't drift.
 *   objects   tt-<friend> → { one: Name }, tt-pair-<a>-<b> → { one: A, many: B } (the {one}/{many} of a line)
 *   vary      each templated line lists exactly the friend kinds it is used with, so every clip that can play exists
 */
export interface VoiceEntry { text: string; speaker?: string; vary?: { kind: string[] } }
export interface Catalogue { objects: Record<string, { one: string; many: string }>; lines: Record<string, VoiceEntry> }

const uniq = (xs: string[]) => [...new Set(xs)];
/** The friend kinds each use is really played with (by the generator's object kinds). */
export const USE_KINDS: Record<Use, string[]> = {
  calm: uniq(CALM.map((s) => pairKind(s.speaker, s.other))),
  pick: uniq([...PICK, ...OPENING, TUTORIAL].map((s) => pairKind(s.speaker, s.other))),
  build: uniq(BUILD.map((s) => pairKind(s.speaker, s.other))),
  back: uniq(BACK.map((s) => pairKind(s.speaker, s.listener))),
  fair: uniq([...FAIR.map((c) => pairKind(c.a, c.b)), pairKind("bobbo", "zuzu")]),
  stuck: uniq(STUCK.map((s) => kindOf(s.friend))),
  plan: uniq(PLAN.map((s) => kindOf(s.friend))),
  cross: uniq(CROSS.map((s) => kindOf(s.chooser))),
};

export function buildCatalogue(): Catalogue {
  const objects: Catalogue["objects"] = {};
  for (const f of FRIENDS) objects[kindOf(f)] = { one: NAME[f], many: NAME[f] };
  const pairs = new Set<string>([...USE_KINDS.calm, ...USE_KINDS.pick, ...USE_KINDS.build, ...USE_KINDS.back, ...USE_KINDS.fair, ...TALK.map((c) => pairKind(c.a, c.b))]);
  for (const k of [...pairs].sort()) {
    const [, , a, b] = k.split("-") as [string, string, Friend, Friend];
    objects[k] = { one: NAME[a], many: NAME[b] };
  }

  const lines: Catalogue["lines"] = {};
  for (const [id, l] of Object.entries(LINES)) lines[id] = { text: l.text, ...(l.speaker ? { speaker: l.speaker } : {}), ...(l.uses ? { vary: { kind: [...USE_KINDS[l.uses]].sort() } } : {}) };
  const add = (id: string, text: string, speaker?: string) => {
    if (lines[id]) throw new Error(`duplicate voice line ${id}`);
    lines[id] = { text, ...(speaker ? { speaker } : {}) };
  };

  for (const s of CALM) { add(`tt.sc.calm.${s.id}`, s.scene); add(`tt.card.calm.${s.id}.right`, s.right); add(`tt.card.calm.${s.id}.sarcasm`, s.sarcasm); add(`tt.card.calm.${s.id}.threat`, s.threat); }
  for (const [pool, list] of [["pick", PICK], ["opening", OPENING], ["tutorial", [TUTORIAL]]] as const)
    for (const s of list) { add(`tt.sc.${pool}.${s.id}`, s.scene); add(`tt.card.${pool}.${s.id}.right`, s.right); add(`tt.card.${pool}.${s.id}.blame`, s.blame); add(`tt.card.${pool}.${s.id}.names`, s.names); }
  for (const s of BACK) { add(`tt.sc.back.${s.id}`, s.quote, s.speaker); add(`tt.card.back.${s.id}.para`, s.para); add(`tt.card.back.${s.id}.argue`, s.argue); add(`tt.card.back.${s.id}.subject`, s.subject); }
  for (const c of TALK) { add(`tt.sc.talk.${c.id}`, c.scene); c.steps.forEach((t, i) => add(`tt.card.talk.${c.id}.${i + 1}`, t)); }
  NOT_STEPS.forEach((t, i) => add(`tt.card.talk.not.${i}`, t));
  for (const s of BUILD) { add(`tt.sc.build.${s.id}`, s.scene); add(`tt.card.build.${s.id}.feel`, s.feel); add(`tt.card.build.${s.id}.when`, s.when); add(`tt.card.build.${s.id}.like`, s.like); }
  DISGUISED.forEach((t, i) => add(`tt.card.build.dis.${i}`, t));
  JUDGED.forEach((t, i) => add(`tt.card.build.jud.${i}`, t));
  DEMANDS.forEach((t, i) => add(`tt.card.build.dem.${i}`, t));
  for (const c of FAIR) {
    add(`tt.sc.fair.${c.id}`, c.scene);
    add(`tt.card.fair.${c.id}.needA`, needText(c.a, c.needA)); add(`tt.card.fair.${c.id}.needB`, needText(c.b, c.needB));
    add(`tt.card.fair.${c.id}.both`, c.both); add(`tt.card.fair.${c.id}.onlyA`, c.onlyA); add(`tt.card.fair.${c.id}.onlyB`, c.onlyB); add(`tt.card.fair.${c.id}.none`, c.none);
  }
  for (const c of COUNCIL) {
    add(`tt.card.council.${c.id}.needB`, needText("bobbo", c.needB)); add(`tt.card.council.${c.id}.needZ`, needText("zuzu", c.needZ));
    add(`tt.card.council.${c.id}.both`, c.both); add(`tt.card.council.${c.id}.near`, c.near);
  }
  add("tt.card.council.onlyB", COUNCIL_ONLY_B); add("tt.card.council.onlyZ", COUNCIL_ONLY_Z);
  for (const s of STUCK) { add(`tt.sc.stuck.${s.id}`, s.scene); add(`tt.card.stuck.${s.id}.way1`, s.ways[0]); add(`tt.card.stuck.${s.id}.way2`, s.ways[1]); add(`tt.card.stuck.${s.id}.fixed`, s.fixed); add(`tt.card.stuck.${s.id}.same`, s.same); }
  for (const s of PLAN) { add(`tt.sc.plan.${s.id}`, s.title); s.steps.forEach((t, i) => add(`tt.card.plan.${s.id}.${i}`, t)); }
  for (const s of CROSS) { add(`tt.sc.cross.${s.id}`, s.choice); s.cards.forEach((c, i) => add(`tt.card.cross.${s.id}.${i}`, c.text)); }
  return { objects, lines };
}

/** A need on the needs board, as one sentence: "Hoot needs quiet to read, in the afternoons." */
export const needText = (f: Friend, need: string) => `${NAME[f]} needs ${need}.`;
