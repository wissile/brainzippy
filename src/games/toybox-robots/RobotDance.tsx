import type { BoardProps } from "../../game/boards";
import { MoveArt, Robot, type Pose } from "./art";
import { danceOf, unitOf, type Move } from "./generator";
import { ACT, danceReplay, movesOf } from "./logic";
import { Pick, useMissFocus, useSteps } from "./parts";
import { ProgramBuilder } from "./Program";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * Robot Dance — the robot's dance is a row of move cards that repeats (clap, spin, clap, spin, …).
 *  dance:  what comes next? Tap one of three moves. The robot dances the row from the start and then does the move
 *          picked, exactly, so a wrong pick is a funny wrong move (then a puzzled look). After a miss the row shows its
 *          repeating groups in alternating colours (the hint on the board).
 *  dance2: two spaces at the end: tap a move for each (move cards are stamps: the same move can go in both), then Go.
 */
const UNIT_LEN = { AB: 2, AAB: 3, ABB: 3, ABC: 3 } as const;
const cap = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

/** Card size for a row of `n` cards (wrapping to two rows when that makes them bigger). */
function rowCell(n: number, w: number, h: number): { cell: number; perRow: number } {
  const g = 6;
  const one = Math.min((w - g * (n - 1)) / n, h);
  const per2 = Math.ceil(n / 2);
  const two = Math.min((w - g * (per2 - 1)) / per2, (h - g) / 2);
  return one >= two ? { cell: Math.floor(Math.max(30, Math.min(one, 96))), perRow: n } : { cell: Math.floor(Math.max(30, Math.min(two, 96))), perRow: per2 };
}

function DanceRow({ shown, gaps, filled, now, units, wrongAt, label }: { shown: Move[]; gaps: number; filled: (Move | null)[]; now: number; units: number | null; wrongAt: number | null; label: string }) {
  const [ref, box] = useSize<HTMLDivElement>();
  const n = shown.length + gaps;
  const { cell, perRow } = rowCell(n, box.w - 8, box.h - 8);
  return (
    <div className="tr-dancerow-box" ref={ref}>
      <div className="tr-dancerow" role="img" aria-label={label} style={{ gridTemplateColumns: `repeat(${perRow}, ${cell}px)` }}>
        {shown.map((m, i) => (
          <span key={i} className={`tr-move ${units !== null ? `u${Math.floor(i / units) % 2}` : ""} ${now === i ? "is-now" : ""}`} data-testid="dance-card" data-value={m} style={{ width: cell, height: cell }}>
            <MoveArt move={m} />
          </span>
        ))}
        {Array.from({ length: gaps }, (_, g) => {
          const m = filled[g] ?? null;
          return (
            <span key={`g${g}`} className={`tr-move is-gap ${m ? "is-filled" : ""} ${now === shown.length + g ? "is-now" : ""} ${wrongAt === g ? "is-wrong" : ""}`} data-testid="dance-gap" data-value={m ?? ""} style={{ width: cell, height: cell }}>
              {m ? <MoveArt move={m} /> : <span className="tr-qmark" aria-hidden="true">?</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function DanceBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("dance needs a choice answer");
  const { options, correct } = ex.answer;
  const shown = danceOf(ex);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const root = useMissFocus(st);
  const picked = st.phase === "feedback" && typeof st.lastAnswer === "string" ? (st.lastAnswer as Move) : null;
  // the act-out replays the last whole repeat, then the move picked (short, so Puff's hint follows soon after)
  const from = shown.length - danceReplay(ex);
  const seq = picked ? [...shown.slice(from), picked] : [];
  const steps = useSteps(picked !== null, seq.length + 1, ACT.dance, reducedMotion, st.feedback?.seq);
  const performing = picked !== null && steps >= 1 && steps <= seq.length;
  const pose: Pose = performing ? seq[steps - 1]! : picked && steps > seq.length ? (wrong ? "think" : "happy") : "idle";
  const doneDancing = picked !== null && (steps >= seq.length || reducedMotion);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 12, bench.h - 12, 140, 10);
  const units = st.hintStage >= 1 ? UNIT_LEN[unitOf(ex)] : null;
  return (
    <div ref={root} className={`tr-board mode-dance ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="dance">
      <div className="tr-scene tr-stage" data-tr-scene="">
        <span className="tr-dancer" data-testid="robot" data-pose={pose} aria-hidden="true"><Robot pose={pose} /></span>
        <DanceRow
          shown={shown}
          gaps={1}
          filled={[picked && doneDancing ? picked : celebrate ? (correct as Move) : null]}
          now={performing ? from + steps - 1 : -1}
          units={units}
          wrongAt={wrong && picked && doneDancing ? 0 : null}
          label={`The robot's dance: ${shown.join(", ")}, then a space.${units ? ` It repeats in groups of ${units}.` : ""}`}
        />
      </div>
      <div className="tr-bench" ref={benchRef} data-tr-idle="">
        <div className="tr-grid" role="group" aria-label="What comes next?" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => (
            <Pick key={o.id} st={st} act={act} id={o.id} className="tr-item tr-movebtn" label={`${cap(o.id)}. Choose it to come next`} style={{ width: grid.cell, height: grid.cell }}>
              <MoveArt move={o.id as Move} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{picked && steps > seq.length ? `The robot dances, then does a ${picked}.` : ""}</p>
    </div>
  );
}

export function Dance2Board({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("dance2 needs a sequence answer");
  const { pieces } = ex.answer;
  const shown = danceOf(ex);
  const { reducedMotion, celebrate, wrong } = useCommon(st);
  const ran = st.phase === "feedback" && st.lastAnswer !== null;
  const got = ran ? movesOf(ex, st.lastAnswer) : [];
  const from = shown.length - danceReplay(ex);
  const seq = ran ? [...shown.slice(from), ...got] : [];
  const steps = useSteps(ran, seq.length + 1, ACT.dance, reducedMotion, st.feedback?.seq);
  const reached = (g: number) => reducedMotion || steps > seq.length - got.length + g;
  const performing = ran && steps >= 1 && steps <= seq.length;
  const pose: Pose = performing ? seq[steps - 1]! : ran && steps > seq.length ? (wrong ? "think" : "happy") : "idle";
  const kinds = [...new Set(pieces.map((x) => x.text ?? ""))];
  const textOf = (id: string) => (pieces.find((x) => x.id === id)?.text ?? "clap") as Move;
  const units = st.hintStage >= 1 ? UNIT_LEN[unitOf(ex)] : null;
  const wantText = ex.answer.order.map(textOf);
  const firstWrong = ran && wrong ? got.findIndex((m, i) => m !== wantText[i]) : -1;
  return (
    <div className={`tr-board mode-dance2 ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tr-board" data-mode="dance2">
      <div className="tr-scene tr-stage" data-tr-scene="">
        <span className="tr-dancer" data-testid="robot" data-pose={pose} aria-hidden="true"><Robot pose={pose} /></span>
        <DanceRow
          shown={shown}
          gaps={2}
          filled={[0, 1].map((g) => (ran && reached(g) ? got[g] ?? null : null))}
          now={performing ? from + steps - 1 : -1}
          units={units}
          wrongAt={firstWrong >= 0 && reached(firstWrong) ? firstWrong : null}
          label={`The robot's dance: ${shown.join(", ")}, then two spaces.${units ? ` It repeats in groups of ${units}.` : ""}`}
        />
      </div>
      <ProgramBuilder
        st={st}
        alongIndex={alongIndex}
        busy={busy}
        slots={2}
        kind="stamps"
        minToGo={2}
        stampKinds={kinds}
        piece={(id) => <MoveArt move={textOf(id)} />}
        pieceLabel={(id) => cap(textOf(id))}
        slotWord={(i) => (i === 0 ? "First space" : "Second space")}
        className="is-dance"
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{ran && steps > seq.length ? `The robot dances, then does ${got.join(" and ")}.` : ""}</p>
    </div>
  );
}
