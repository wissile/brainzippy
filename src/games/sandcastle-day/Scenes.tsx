import { useState } from "react";
import { Snug } from "../../characters/library";
import { FeelingCritter } from "../feelings-garden/critters";
import type { FaceId, Pose } from "../feelings-garden/bank";
import type { BoardProps } from "../../game/boards";
import { ACTIVITY, MAKING, POSE_OF, SPECIAL, type Feel, type FriendId, type PropId } from "./bank";
import { BreathShellArt, PhotoFrameArt, Prop, RockArt, StoneArt, SwingArt } from "./art";
import { aloneOf, calmOf, feelScenarioOf, formOf, joinOf, noOf, photoFriends, specialOf, turnOf } from "./generator";
import { holdHandlers, swallowHold } from "./parts";

/**
 * The scene panel of each one-pick inner game (what happened, drawn): the friend with a clear face and a prop, the line
 * at the swing, the bucket game someone wants to join, the castle photo. Decorative (aria-hidden); the board adds the
 * exercise's sr-only description. The only control here is Wave Breaths' optional breathing shell.
 */
export const Critter = ({ friend, face = "content", pose = "relaxed", className = "" }: { friend: FriendId; face?: FaceId; pose?: Pose; className?: string }) => (
  <span className={`sd-critter ${className}`} data-friend={friend} data-face={face}><FeelingCritter friend={friend} face={face} pose={pose} label="" /></span>
);
const PropBox = ({ id, className = "" }: { id: PropId; className?: string }) => <span className={`sd-propbox ${className}`} data-prop={id}><Prop id={id} /></span>;

/** Wave Breaths: an optional shell to breathe with. Tap: breathe in (it grows; brightens under reduced motion); tap again: out. Never required, timed or scored. */
function BreathShell({ say, busy, canAct }: Pick<BoardProps, "say" | "busy"> & { canAct: boolean }) {
  const [inBreath, setIn] = useState(false);
  return (
    <button
      type="button"
      className={`sd-breath ${inBreath ? "is-in" : ""}`}
      data-testid="breath"
      aria-pressed={inBreath}
      aria-disabled={!canAct}
      tabIndex={canAct ? 0 : -1}
      aria-label={inBreath ? "Breathing shell: breathe out slowly (just for practice)" : "Breathing shell: breathe in slowly (just for practice)"}
      {...holdHandlers("breath")}
      onClick={() => {
        if (swallowHold("breath") || !canAct) return;
        busy?.();
        const next = !inBreath;
        setIn(next);
        void say?.(next ? "sd.breathe.in" : "sd.breathe.out");
      }}
    >
      <BreathShellArt />
    </button>
  );
}

export function SceneFor({ st, say, busy, won }: Pick<BoardProps, "st" | "say" | "busy"> & { won: boolean }) {
  const ex = st.exercise;
  const form = formOf(ex);
  const happy = won ? "happy" : "content";
  switch (form) {
    case "feel": {
      const s = feelScenarioOf(ex);
      return (
        <div className="sd-scenebox is-feel" data-friend={s.friend} data-face={s.face}>
          <PropBox id={s.prop} className="is-big" />
          <Critter friend={s.friend} face={s.face} pose={POSE_OF[s.face]} className="is-main" />
        </div>
      );
    }
    case "turn": {
      const t = turnOf(ex);
      const back = [...t.line].reverse();
      return (
        <div className="sd-scenebox is-turn" data-k={t.line.length}>
          <div className="sd-line">
            {back.map((f, i) => {
              const front = i === back.length - 1;
              return (
                <span key={f} className={`sd-spot ${front ? "is-front" : ""}`} data-friend={f} data-front={front ? "true" : "false"}>
                  <Critter friend={f} face={won && front ? "happy" : "content"} pose={won && front ? "up" : "relaxed"} />
                  <StoneArt flag={front} />
                </span>
              );
            })}
          </div>
          <span className="sd-swingbox"><SwingArt /></span>
          <span className="sd-done" data-friend={t.done}><Critter friend={t.done} face="happy" pose="up" /><span className="sd-done-mark" aria-hidden="true">✓</span></span>
        </div>
      );
    }
    case "join": {
      const s = joinOf(ex);
      return (
        <div className="sd-scenebox is-group">
          <Critter friend={s.players[0]} face="happy" pose="relaxed" />
          <PropBox id={ACTIVITY[s.activity].prop} />
          <Critter friend={s.players[1]} face="happy" pose="relaxed" />
          <Critter friend={s.joiner} face={happy} pose={won ? "up" : "relaxed"} className="is-aside" />
        </div>
      );
    }
    case "no": {
      const s = noOf(ex);
      return (
        <div className="sd-scenebox is-group">
          <Critter friend={s.builder} face="content" pose="relaxed" />
          <PropBox id={MAKING[s.making].prop} />
          <Critter friend={s.asker} face="content" pose="up" className="is-aside" />
        </div>
      );
    }
    case "special": {
      const s = specialOf(ex);
      return (
        <div className="sd-scenebox is-group">
          <Critter friend={s.a} face={happy} pose="up" />
          <PropBox id={SPECIAL[s.thing].prop} />
          <Critter friend={s.b} face={happy} pose="up" />
        </div>
      );
    }
    case "calm": {
      const s = calmOf(ex);
      return (
        <div className="sd-scenebox is-calm">
          <PropBox id={s.prop} />
          <Critter friend={s.friend} face={won ? "content" : "angry"} pose={won ? "relaxed" : "fists"} className="is-main" />
          <BreathShell say={say} busy={busy} canAct={st.phase === "answering"} />
        </div>
      );
    }
    case "photo": {
      const fs = photoFriends(ex);
      return (
        <div className="sd-scenebox is-photo">
          <span className="sd-framebox"><PhotoFrameArt /></span>
          <span className="sd-snugbox"><Snug state="celebrating" size="100%" /></span>
          {fs.map((f) => <Critter key={f} friend={f} face="happy" pose="up" />)}
        </div>
      );
    }
    case "include": {
      const alone = aloneOf(ex);
      const others = othersOf(alone, ex.seed);
      return (
        <div className={`sd-scenebox is-include ${won ? "is-joined" : ""}`} data-alone={alone}>
          <div className="sd-photo-group">
            <span className="sd-framebox"><PhotoFrameArt /></span>
            <span className="sd-snugbox"><Snug state="idle" size="100%" /></span>
            {others.map((f) => <Critter key={f} friend={f} face="happy" pose="relaxed" />)}
            {won && <Critter friend={alone} face="happy" pose="up" className="is-new" />}
          </div>
          {!won && (
            <span className="sd-alone" data-friend={alone}>
              <Critter friend={alone} face="plain" pose="relaxed" />
              <span className="sd-rockbox"><RockArt /></span>
            </span>
          )}
        </div>
      );
    }
    default:
      return <div className="sd-scenebox" />;
  }
}

/** Include: three of the other friends in the photo (the same three for one item). */
function othersOf(alone: FriendId, seed: number): FriendId[] {
  const all: FriendId[] = (["bobbo", "zuzu", "gloop", "hoot", "rumble", "puff"] as FriendId[]).filter((f) => f !== alone);
  const start = seed % all.length;
  return [0, 1, 2].map((i) => all[(start + i * 2) % all.length]!);
}
export const includeOthers = othersOf;
export type { Feel };
