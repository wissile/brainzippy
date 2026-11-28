import type { BoardProps } from "../../game/boards";
import { FlagArt, PushArrow, ToyBoat, boatColour } from "./art";
import { flagAt, flagPushes, reachOf, type Push } from "./generator";
import { Pick, Surprise, useMissFocus, useTestedPicks } from "./parts";
import { useCommon } from "./shared";


/**
 * Push the Boat — Bobbo's toy boats on calm water (same boats, same water: only the push changes).
 *  race: two boats side by side, one gets a soft push and one a hard push (arrows). Which goes farther? Tap a lane.
 *        Any answer runs the race: both boats glide, a trail shows how far each went, and the boats stay there.
 *  flag: one boat, a flag near / (in the middle) / far. Pick the push (buttons ordered soft → hard, like a scale; the
 *        flag moves, so the right button does too). The boat goes as far as the push sends it: short of the flag, past
 *        it, or right to it, and it stays where it stopped while the hint plays.
 */
const RACE_START = 34; // boat centre at the start (% of the lane), behind its push arrow
const FLAG_START = 12;
const RACE_REACH: Record<"soft" | "hard", number> = { soft: 60, hard: 87 };
const PUSH_WORD: Record<Push, string> = { soft: "Soft", medium: "Middle", hard: "Hard" };

function Lane({ x, x0, colour, push, trail, flag, moving, still }: { x: number; x0: number; colour: ReturnType<typeof boatColour>; push?: Push; trail: boolean; flag?: number; moving: boolean; still: boolean }) {
  return (
    <span className={`sl-lane-water ${moving && !still ? "is-moving" : ""}`} aria-hidden="true">
      <span className="sl-lane-ripples" />
      {flag !== undefined && <span className="sl-flag-at" style={{ "--x": flag } as React.CSSProperties}><FlagArt /></span>}
      {trail && <span className="sl-trail" style={{ "--x0": x0, "--x": x } as React.CSSProperties} />}
      {/* the push arrow stays at the start line after the race (faded), so the cause stays next to the result */}
      {push && <span className={`sl-arrow-at ${trail ? "is-done" : ""}`}><PushArrow push={push} /></span>}
      <span className="sl-boat-at" style={{ "--x": x } as React.CSSProperties} data-testid="boat" data-x={Math.round(x)}><ToyBoat colour={colour} /></span>
    </span>
  );
}

export function RaceBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const p = ex.params ?? {};
  const hardLane = p.hard ?? 0;
  const colour = boatColour(p.col);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const raced = st.lastAnswer !== null;
  const push = (lane: number): "soft" | "hard" => (lane === hardLane ? "hard" : "soft");
  return (
    <div ref={root} className={`sl-board mode-race ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="race" data-raced={raced}>
      <div className="sl-lanes" role="group" aria-label="Which boat will go farther?" data-sl-idle="">
        {(["a", "b"] as const).map((id, lane) => (
          <Pick
            key={id}
            st={st}
            act={act}
            id={id}
            className="sl-lane"
            label={`${lane === 0 ? "Top" : "Bottom"} boat: ${push(lane) === "hard" ? "a hard push, big arrow" : "a soft push, small arrow"}. Choose this boat`}
            tested={raced ? (push(lane) === "hard" ? "it went far" : "it went a little way") : undefined}
          >
            <Lane x={raced ? RACE_REACH[push(lane)] : RACE_START} x0={RACE_START} colour={colour} push={push(lane)} trail={raced} moving={st.phase === "feedback"} still={reducedMotion} />
          </Pick>
        ))}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{raced ? `Whoosh! The boat with the hard push went far. The boat with the soft push went a little way.` : ""}</p>
    </div>
  );
}

export function FlagBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const p = ex.params ?? {};
  const n = p.n ?? 2;
  const pushes = flagPushes(ex);
  const colour = boatColour(p.col);
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  const picked = useTestedPicks(st);
  const last = picked.at(-1) as Push | undefined;
  const flag = flagAt(ex) * 100;
  const x = last ? reachOf(last, n) * 100 : FLAG_START;
  const where = !last ? "" : Math.abs(x - flag) < 1 ? "It stopped right at the flag!" : x < flag ? "It stopped before the flag." : "It went past the flag.";
  return (
    <div ref={root} className={`sl-board mode-flag ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="sl-board" data-mode="flag">
      <div className="sl-scene sl-lane is-scene" role="img" aria-label={`Bobbo's boat ${last ? `after a ${last === "medium" ? "middle" : last} push. ${where}` : "at the start."} The flag stands ${["near", "in the middle", "far"][n === 3 ? (p.dist ?? 0) : (p.dist ?? 0) === 1 ? 2 : 0]}.`}>
        <Lane x={x} x0={FLAG_START} colour={colour} trail={!!last} flag={flag} moving={st.phase === "feedback"} still={reducedMotion} />
        <Surprise st={st} />
      </div>
      <div className="sl-choices sl-pushes" role="group" aria-label="Choose a push" data-sl-idle="">
        {pushes.map((ps) => (
          <Pick key={ps} st={st} act={act} id={ps} className="sl-push" label={`${PUSH_WORD[ps]} push`} tested={picked.includes(ps) ? (Math.abs(reachOf(ps, n) * 100 - flag) < 1 ? "it reached the flag" : reachOf(ps, n) * 100 < flag ? "it stopped before the flag" : "it went past the flag") : undefined}>
            <PushArrow push={ps} />
            <span className="sl-word">{PUSH_WORD[ps]}</span>
          </Pick>
        ))}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{last ? `Push! ${where}` : ""}</p>
    </div>
  );
}
