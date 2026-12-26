import type { BoardProps } from "../../../game/boards";
import { ShelterArt } from "../art";
import { CLUB_NOTE } from "../generator";
import { claimPays, fmtD, fmtW, modeOf, p, premiumExact } from "../logic";
import { Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Umbrella Club (money.risk.insurance). A simplified pool: premiums leave out the insurer's own costs (labelled).
 *   premium  families, broken shelters a year (the club's records), repair cost → each family's yearly share (keypad)
 *   wasted   a calm year: was the premium wasted? (choice)
 *   claim    repair and deductible → what the club pays; from level 11 also a repair below the deductible (keypad)
 * First miss: premium → the pool splits into family shares (one share marked "?"); claim → the repair bar splits into
 * Budge's part (the deductible) and the club's part.
 */
export function ClubBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const reveal = f.solved || f.modelOn;
  let scene: React.ReactNode;
  if (mode === "premium") {
    const n = p(ex, "n"), k = p(ex, "k"), C = p(ex, "C");
    scene = (
      <div className="oc-sheet oc-loan">
        <div className="oc-bikeart"><ShelterArt /></div>
        <table className="oc-table oc-statement" data-testid="oc-table">
          <caption>The Umbrella Club · game numbers</caption>
          <tbody>
            <tr><th scope="row">Families in the club</th><td className="oc-num">{n}</td></tr>
            <tr><th scope="row">Broken shelters a year (records)</th><td className="oc-num">{k}</td></tr>
            <tr><th scope="row">Repair cost each</th><td className="oc-num">{fmtW(C)}</td></tr>
            {(f.hinted || reveal) && <tr className="is-flag"><th scope="row">The club's yearly cost</th><td className="oc-num">{fmtW(k * C)}</td></tr>}
            {(f.hinted || reveal) && <tr className="is-flag"><th scope="row">Each family's share</th><td className="oc-num">{reveal ? fmtD(premiumExact(k, C, n)!) : <><span aria-hidden="true">?</span><span className="sr-only">not yet worked out</span></>}</td></tr>}
          </tbody>
        </table>
      </div>
    );
  } else if (mode === "claim") {
    const R = p(ex, "R"), D = p(ex, "D"), pays = claimPays(R, D);
    const show = f.hinted || reveal;
    scene = (
      <div className="oc-sheet oc-loan">
        <div className="oc-bikeart"><ShelterArt broken /></div>
        <table className="oc-table oc-statement" data-testid="oc-table">
          <caption>Claim card · game numbers</caption>
          <tbody>
            <tr><th scope="row">Repair cost</th><td className="oc-num">{fmtW(R)}</td></tr>
            <tr><th scope="row">Budge's deductible</th><td className="oc-num">{fmtW(D)}</td></tr>
          </tbody>
        </table>
        {show && (R > D ? (
          <div className="oc-split oc-claimbar" data-testid="oc-claimbar">
            <span className="oc-claimpart is-own" style={{ flexGrow: D }}><span>{`Budge pays ${reveal ? fmtW(D) : "first"}`}</span></span>
            <span className="oc-claimpart is-club" style={{ flexGrow: Math.max(R - D, R / 3) }}><span>{`Club pays ${reveal ? fmtD(pays) : "?"}`}</span></span>
          </div>
        ) : (
          // a repair at or under the deductible: one bar, all Budge's; the club's part is outside it
          <div className="oc-split oc-claimbar" data-testid="oc-claimbar">
            <span className="oc-claimpart is-own" style={{ flexGrow: 1 }}><span>{`Budge pays ${reveal ? `all ${fmtW(R)}` : "first"}`}</span></span>
            <span className="oc-claimnote">{`Club pays ${reveal ? fmtD(pays) : "?"}`}</span>
          </div>
        ))}
      </div>
    );
  } else {
    scene = (
      <div className="oc-sheet oc-clip">
        <div className="oc-noteart"><ShelterArt /></div>
        <p className="oc-clip-head">A calm year in the village</p>
        <p className="oc-clip-q">{ex.prompt?.text}</p>
      </div>
    );
  }
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "premium" ? "The premium" : mode === "claim" ? "The deductible and the claim" : "A calm year"}
      scene={scene}
      panel={<>
        <p className="oc-qcard">{CLUB_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric"
          ? <Keypad st={st} act={act} busy={busy} unit="$" label={mode === "premium" ? "Type each family's premium in dollars and cents" : "Type what the club pays in dollars and cents"} />
          : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
