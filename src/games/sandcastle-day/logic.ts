import type { ExerciseState } from "../../engine/session";
import type { AnswerValue, Exercise } from "../../engine/types";
import { IDEAS, isIdea, type Feel, type FriendId, type IdeaId } from "./bank";
import {
  ANGRY_LEVEL, INTRO, aloneOf, askedOf, calmOf, feelScenarioOf, formOf, joinOf, levelOf, noOf, nOf, turnOf, whoOf, type Form,
} from "./generator";

/**
 * What Rumble (the helper) and Snug (the host) say, per inner game, and the diagnosis of a first miss. Pure: no React,
 * no audio. The runner gives helper and praise lines only numbers, so every line that names a friend has one id per
 * friend (e.g. `sd.hint.turn.again.hoot`); lines.ts builds them all from the same templates.
 *  - explainFor:   the idea, the first time each kind of item appears in a round (helper.explainKey)
 *  - hintFor:      a clue after the first miss, chosen by the pair (what is drawn, what was picked)
 *  - praiseFor:    process praise naming the friend and the clue or idea the child used
 *  - modelLineFor: the worked model after the second miss (names the clue and a fitting choice)
 *  - rightAnswers: an independent checker that reads the scenario tags (unit-tested)
 */

/** Which kind of item an exercise is. Faces are their own kind again from level 4 (angry and scared are new). */
export function innerGameKey(ex: Exercise): string {
  const f = formOf(ex);
  if (f === "feel" || f === "who") return levelOf(ex) >= ANGRY_LEVEL ? "faces4" : "faces";
  if (f === "photo") return "faces";
  return f;
}
const EXPLAIN: Record<string, string> = {
  faces: "sd.help.faces",
  faces4: "sd.help.faces4",
  turn: "sd.help.turn",
  join: "sd.help.join",
  no: "sd.help.no",
  share: "sd.help.share",
  special: "sd.help.special",
  calm: "sd.help.calm",
  include: "sd.help.include",
};
export const EXPLAIN_LINES = EXPLAIN;
export const explainFor = (ex: Exercise): string => EXPLAIN[innerGameKey(ex)] ?? "sd.help.faces";

const picked = (v: AnswerValue | null): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
/** The friend at the centre of an item (the one the prompt is about). */
export function friendOfItem(ex: Exercise): FriendId | null {
  switch (formOf(ex)) {
    case "feel": return feelScenarioOf(ex).friend;
    case "join": return joinOf(ex).joiner;
    case "no": return noOf(ex).builder;
    case "calm": return calmOf(ex).friend;
    case "include": return aloneOf(ex);
    case "turn": return turnOf(ex).line[0]!;
    default: return null;
  }
}

/** The first-miss line, from what is drawn and what was picked. */
export function hintFor(s: Pick<ExerciseState, "exercise" | "lastAnswer">): string {
  const ex = s.exercise;
  const p = picked(s.lastAnswer);
  switch (formOf(ex)) {
    case "feel": {
      const sc = feelScenarioOf(ex);
      // "some feelings are bad": a happy face picked for a friend whose face shows a small upset
      if (p === "happy" && sc.face !== "happy") return `sd.hint.okay.${sc.friend}`;
      return `sd.hint.face.${sc.face}.${sc.friend}`;
    }
    case "who": {
      const got = whoOf(ex).find((w) => w.friend === p);
      if (!got) return "sd.retry";
      return `sd.hint.who.${got.friend}.${got.face}.${askedOf(ex)}`;
    }
    case "turn": {
      const t = turnOf(ex);
      if (p === t.done) return `sd.hint.turn.again.${t.done}`;
      return `sd.hint.turn.back.${(t.line as readonly string[]).includes(p) ? p : t.line[t.line.length - 1]!}`;
    }
    case "join":
      return `sd.hint.join.${joinOf(ex).joiner}`;
    case "no":
      return `sd.hint.no.${noOf(ex).asker}`;
    case "special":
      return "sd.hint.special";
    case "calm":
      return `sd.hint.calm.${calmOf(ex).friend}`;
    case "share":
      return typeof s.lastAnswer === "number" && s.lastAnswer > nOf(ex) ? "sd.hint.more" : "sd.hint.fewer";
    case "photo":
      return "sd.hint.photo";
    case "include":
      return `sd.hint.include.${aloneOf(ex)}`;
  }
}

/** The right friend and feeling of a "who looks…?" item. */
const whoRight = (ex: Exercise): { friend: FriendId; face: Feel } => {
  const a = askedOf(ex);
  return whoOf(ex).find((w) => w.face === a) ?? whoOf(ex)[0]!;
};
const correctOf = (ex: Exercise): string => (ex.answer.kind === "choice" ? ex.answer.correct : "");

/**
 * Praise only for what the child really did: after the worked model, that they found it together; otherwise the clue
 * they read (the friend's smile, tear, frown or wide eyes), who waited on the flag, or the idea they chose.
 */
export function praiseFor(ex: Exercise, st?: Pick<ExerciseState, "hintStage" | "lastAnswer">): string[] {
  if (st?.hintStage === 2) return ["sd.praise.model"];
  const p = picked(st?.lastAnswer ?? null) || correctOf(ex);
  switch (formOf(ex)) {
    case "feel": {
      const sc = feelScenarioOf(ex);
      return [`sd.praise.face.${sc.face}.${sc.friend}`];
    }
    case "who": {
      const r = whoRight(ex);
      return [`sd.praise.face.${r.face}.${r.friend}`];
    }
    case "photo":
      return ["sd.praise.photo"];
    case "turn":
      return [`sd.praise.turn.${turnOf(ex).line[0]}`];
    case "join":
      return [`sd.praise.join.${joinOf(ex).joiner}`];
    case "no":
      return [`sd.praise.no.${isIdea(p) ? p : correctOf(ex)}`];
    case "special":
      return [`sd.praise.special.${isIdea(p) ? p : correctOf(ex)}`];
    case "calm":
      return [`sd.praise.calm.${isIdea(p) ? p : correctOf(ex)}.${calmOf(ex).friend}`];
    case "share":
      return ["sd.praise.share"];
    case "include":
      return [`sd.praise.include.${aloneOf(ex)}`];
  }
}

/** The worked model's line (second miss): the clue, and the first fitting choice (every fitting card glows). */
export function modelLineFor(ex: Exercise): string {
  const c = correctOf(ex);
  switch (formOf(ex)) {
    case "feel": return `sd.model.feel.${feelScenarioOf(ex).id}`;
    case "who": {
      const r = whoRight(ex);
      return `sd.model.who.${r.friend}.${r.face}`;
    }
    case "photo": return "sd.model.photo";
    case "turn": return `sd.model.turn.${turnOf(ex).line[0]}`;
    case "join": return `sd.model.join.${c}.${joinOf(ex).joiner}`;
    case "no": return `sd.model.no.${c}.${noOf(ex).builder}`;
    case "special": return `sd.model.special.${c}`;
    case "calm": return `sd.model.calm.${c}.${calmOf(ex).friend}`;
    case "share": return "sd.model.share";
    case "include": return `sd.model.include.${c}.${aloneOf(ex)}`;
  }
}

/** Idle help: what to do. */
export const idleFor = (ex: Exercise): string => (formOf(ex) === "share" ? "sd.idle.share" : "sd.idle");
/** Share the Snack answers with the green Ready (in the tray); everything else is one direct pick. */
export const usesReady = (ex: Pick<Exercise, "params">): boolean => formOf(ex) === "share";
/** Worked-example steps: Rumble puts one slice on each plate, counting along. */
export const alongStepsFor = (ex: Exercise): number => (formOf(ex) === "share" ? nOf(ex) : 0);
export const alongSayFor = (ex: Exercise, i: number): number | null => (formOf(ex) === "share" ? i + 1 : null);

// ---------------------------------------------------------------- the checker (reads the tags, not the answer key)

/** Every pick the rules accept, worked out from the scenario tags and the drawn faces. */
export function rightAnswers(ex: Exercise): (string | number)[] {
  const a = ex.answer;
  if (a.kind === "number") return [nOf(ex)];
  if (a.kind !== "choice") return [];
  const ids = a.options.map((o) => o.id);
  switch (formOf(ex)) {
    case "feel": return ids.filter((i) => i === feelScenarioOf(ex).face);
    case "who": return ids.filter((i) => whoOf(ex).find((w) => w.friend === i)?.face === askedOf(ex));
    case "photo": return ids.filter((i) => i === "happy");
    case "turn": return ids.filter((i) => i === turnOf(ex).line[0]);
    case "join":
    case "no":
    case "special":
    case "calm":
    case "include": {
      const job = formOf(ex);
      return ids.filter((i) => isIdea(i) && IDEAS[i].fits && IDEAS[i].job === job);
    }
    default: return [];
  }
}
/** The fitting ideas on an idea item (for the glow). */
export const fittingIdeas = (ex: Exercise): IdeaId[] => rightAnswers(ex).filter((x): x is IdeaId => typeof x === "string" && isIdea(x));

// ---------------------------------------------------------------- the story's outro line

/** Which of the outro's second lines goes with a form (the round's newest form decides). */
export const OUTRO_GROUP: Record<Form, "faces" | "turns" | "play" | "calm"> = {
  feel: "faces", who: "faces", photo: "faces",
  turn: "turns", share: "turns", special: "turns",
  join: "play", no: "play", include: "play",
  calm: "calm",
};
export function outroLine(forms: readonly Form[]): string {
  if (!forms.length) return "sd.story.outro2.faces";
  const newest = [...forms].sort((a, b) => INTRO[b] - INTRO[a])[0]!;
  return `sd.story.outro2.${OUTRO_GROUP[newest]}`;
}
