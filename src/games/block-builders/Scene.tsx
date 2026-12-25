import type { Exercise } from "../../engine/types";
import { FRIEND_AT, FriendArt, JobScene, ProblemProps, SlideScene, StackShape, TABLE_S, TABLE_Y, THING_CY, TestTable, ThingShape, WobbleBoard, fitOf, testBlockY, type JobResult } from "./art";
import { PIECE, friendOf, jobOf, materialOf, isBigArt, modeOf, optionArt, pieceOf, problemOf, rollQ, thingOf, towerOf, type Piece } from "./generator";
import { testResult, type TestResult } from "./logic";
import { ResultBadge } from "./parts";

/**
 * The test scene of the one-pick kinds: what the child is building for, and the test of the option tried last (its
 * result stays on screen until the next try). Pictures only (aria-hidden); the board gives the scene an sr-only text.
 *  pick: the Wobble Board; the tower tried stands on it and the board tips   bottom / steady: the stack and its bottom
 *  rolls: Gloop's tipped test table                                           slide: the steep, shiny toy slide
 *  job: the job site with the material in place                              problem / fix: the friend and the problem
 */
const BOARD_TOP = 110;
/** The scene scale for an item's towers: every option fits on the board at the same size. */
export function sceneUnit(ex: Exercise): number {
  const a = ex.answer;
  const opts = a.kind === "choice" ? a.options : [];
  const given = towerOf(ex.objectKind);
  const m = modeOf(ex);
  const towers = m === "pick" ? opts.map((o) => towerOf(o.art)) : opts.map((o) => [pieceOf(o.art), ...given] as Piece[]);
  const fit = fitOf(towers.length ? towers : [given]);
  return Math.min(92 / (fit.h + (m === "bottom" ? 1.2 : 0)), 120 / fit.w, 22);
}

function TowerOnBoard({ t, u, state, wobbly = false, floatBy = 0 }: { t: readonly Piece[]; u: number; state: "idle" | "stays" | "falls"; wobbly?: boolean; floatBy?: number }) {
  const w0 = PIECE[t[0]!].w * u;
  return (
    <WobbleBoard state={state} tip={`${100 + w0 / 2}px ${BOARD_TOP}px`}>
      <g className={wobbly ? "bl-wobbly" : ""} style={{ transformOrigin: `100px ${BOARD_TOP}px` }}>
        <StackShape t={t} cx={100} y={BOARD_TOP - floatBy} u={u} />
      </g>
    </WobbleBoard>
  );
}

/** A shape thing placed in the test table or slide scene, with its test animation (CSS, transform only). */
function ThingIn({ art, x, y, s, anim }: { art: string | undefined; x: number; y: number; s: number; anim: string }) {
  // a roller turns about its own centre (its picture's centre), never about the point where it touches the ground
  const cy = -(86 - THING_CY[thingOf(art)]) * s;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={`bl-thing anim-${anim}`} style={{ transformOrigin: `0px ${cy}px` }}>
        <g transform={`scale(${s}) translate(-50 -86)`}>
          <ThingShape thing={thingOf(art)} />
        </g>
      </g>
    </g>
  );
}

const jobRes = (r: TestResult | null): JobResult => (!r ? "none" : r.anim === "works" ? "works" : r.anim === "soaks" ? "soaks" : r.anim === "squish" ? "squish" : r.anim === "hard" ? "hard" : r.anim === "flops" ? "flops" : r.anim === "snaps" || r.anim === "tears" || r.anim === "stiff" ? "snaps" : "none");

export function TestScene({ ex, tried, celebrate }: { ex: Exercise; tried: string | null; celebrate: boolean }) {
  const a = ex.answer;
  const shown = celebrate && a.kind === "choice" ? a.correct : tried;
  const res = shown ? testResult(ex, shown) : null;
  const art = shown ? optionArt(ex, shown) : undefined;
  const m = modeOf(ex);
  const state = !res ? "idle" : res.ok ? "stays" : "falls";
  let pic: React.ReactNode = null;
  let friend: React.ReactNode = null;
  if (m === "pick") {
    const u = sceneUnit(ex);
    pic = res ? <TowerOnBoard t={towerOf(art)} u={u} state={state} /> : <WobbleBoard><path d={`M70 ${BOARD_TOP} V60 Q70 50 80 50 H120 Q130 50 130 60 V${BOARD_TOP}`} fill="rgba(255,255,255,0.55)" stroke="#2b2140" strokeOpacity="0.4" strokeWidth="3" strokeDasharray="8 6" /><text x="100" y="92" textAnchor="middle" className="bl-q">?</text></WobbleBoard>;
  } else if (m === "bottom" || m === "steady") {
    const u = sceneUnit(ex);
    const given = towerOf(ex.objectKind);
    if (res) pic = <TowerOnBoard t={[pieceOf(art), ...given]} u={u} state={state} />;
    else if (m === "steady") pic = <TowerOnBoard t={["S", ...given]} u={u} state="idle" wobbly />;
    else
      pic = (
        <WobbleBoard>
          <StackShape t={given} cx={100} y={BOARD_TOP - 1.2 * u - 8} u={u} />
          <path d={`M66 ${BOARD_TOP - 4} H134`} stroke="#9a6e00" strokeWidth="4" strokeDasharray="8 6" strokeLinecap="round" />
          <path d={`M100 ${BOARD_TOP - 1.2 * u - 2} V${BOARD_TOP - 10} M93 ${BOARD_TOP - 16} L100 ${BOARD_TOP - 9} L107 ${BOARD_TOP - 16}`} fill="none" stroke="#9a6e00" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </WobbleBoard>
      );
  } else if (m === "rolls") {
    const stacks = rollQ(ex) === "stacks";
    pic = (
      <TestTable>
        {art && <ThingIn art={art} x={100} y={TABLE_Y} s={TABLE_S} anim={res?.anim ?? "idle"} />}
        {art && stacks && (
          // the test block lands right on the thing's top edge
          <g className={`bl-topblock anim-${res?.anim ?? "idle"}`} style={{ transformOrigin: `100px ${testBlockY(thingOf(art)) + 20}px` }} data-testid="test-block">
            <rect x="88" y={testBlockY(thingOf(art))} width="24" height="20" rx="4" fill="#FFD43B" stroke="#2b2140" strokeWidth="3" />
          </g>
        )}
        {!art && <text x="100" y="72" textAnchor="middle" className="bl-q">?</text>}
      </TestTable>
    );
  } else if (m === "slide") {
    pic = <SlideScene>{art ? <ThingIn art={art} x={64} y={58} s={0.36} anim={res?.anim ?? "idle"} /> : <text x="64" y="40" textAnchor="middle" className="bl-q">?</text>}</SlideScene>;
  } else if (m === "job") {
    pic = <JobScene job={jobOf(ex)} m={art ? materialOf(art) : null} big={isBigArt(art)} result={jobRes(res)} />;
  } else {
    const p = problemOf(ex);
    const at = FRIEND_AT[p];
    const fixed = m === "fix" && !!res?.ok;
    pic = (
      <svg viewBox="0 0 200 150" className="bl-art bl-problem" aria-hidden="true">
        <ProblemProps p={p} fixed={fixed} />
      </svg>
    );
    friend = (
      <span className="bl-friend" style={{ left: `${at.x}%`, bottom: `${at.b}%`, width: `${at.w}%` }} aria-hidden="true">
        <FriendArt friend={friendOf(ex)} state={fixed || (m === "problem" && res?.ok) ? "celebrating" : res && !res.ok ? "thinking" : "idle"} />
      </span>
    );
  }
  return (
    <div className={`bl-stage is-${m} ${res ? (res.ok ? "res-ok" : "res-bad") : ""}`} data-testid="stage" data-result={res ? (res.ok ? "ok" : "bad") : "none"} data-anim={res?.anim ?? "none"}>
      {pic}
      {friend}
      {res && m !== "problem" && <ResultBadge ok={res.ok} word={res.word} />}
    </div>
  );
}
