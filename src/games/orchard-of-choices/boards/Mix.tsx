import type { BoardProps } from "../../../game/boards";
import { TreeIcon } from "../art";
import type { Story } from "../data";
import { PLANTERS, TREE_NOTE, frostDrop, gapTree, storyAt, worstOf } from "../generator";
import { KINDS, KIND_NAME, KIND_SHORT, type Kind, gap, modeOf, p, signed, sum } from "../logic";
import { Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Orchard Mix (money.invest.risk-return). Trees are a metaphor; every season is pre-written (data.ts).
 *   bumpy   v0 which tree had the biggest ups and downs · v1 the highest total · v2 one tree's gap, best − worst (keypad)
 *   future  a story where one kind did best: will it always? (choice)
 *   frost   a frost season: Rumble's three plots of one kind vs Budge's mix (choice)
 *   why     why a mix helps (choice)
 * The season chart IS a real HTML table (numbers in every cell, with a small up/down bar drawn beside each, aria-hidden):
 * tree rows × season columns on wide boards, season rows × tree columns on narrow ones (one of the two is shown). After a
 * first miss each tree's best and worst seasons are marked ▲ and ▼ (glyph + words, not colour alone).
 */
export function MixBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  if (mode === "frost") return <FrostBoard {...props} />;
  if (mode === "why") return <WhyBoard {...props} />;
  return <SeasonsBoard {...props} />;
}

function Bar({ v }: { v: number }) {
  return <span className={`oc-bar ${v < 0 ? "is-down" : "is-up"}`} style={{ "--h": Math.min(1, Math.abs(v) / 15) } as React.CSSProperties} aria-hidden="true" />;
}
function SeasonCell({ v, best, worst, asked = false }: { v: number; best: boolean; worst: boolean; asked?: boolean }) {
  return (
    <td className={`oc-num oc-season ${best ? "is-best" : ""} ${worst ? "is-worst" : ""} ${asked ? "is-asked" : ""}`}>
      <Bar v={v} />
      <span className="oc-season-v">{signed(v)}</span>
      {best && <span className="oc-bw" aria-hidden="true">▲</span>}
      {worst && <span className="oc-bw" aria-hidden="true">▼</span>}
      {best && <span className="sr-only"> (best season)</span>}
      {worst && <span className="sr-only"> (worst season)</span>}
    </td>
  );
}
/** The ten-season table, in both orientations (CSS shows one). `totals`: shown, hidden ("?") or left out. */
export function SeasonTable({ s, totals, marks, kinds = KINDS, asked }: { s: Story; totals: "show" | "ask" | "none"; marks: boolean; kinds?: readonly Kind[]; asked?: Kind }) {
  const best = (k: Kind, i: number) => marks && s[k][i] === Math.max(...s[k]);
  const worst = (k: Kind, i: number) => marks && s[k][i] === Math.min(...s[k]);
  const total = (k: Kind) => totals === "ask" ? <td className="oc-num is-ask"><span aria-hidden="true">?</span><span className="sr-only">not yet added up</span></td> : <td className="oc-num oc-total">{signed(sum(s[k]))}</td>;
  const cap = <caption>{`Story ${s.n} · baskets gained or lost per plot, each season (pre-written)${s.frost !== null ? ` · frost in season ${s.frost + 1}` : ""}`}</caption>;
  return (
    <>
      <table className="oc-table oc-seasons oc-wide" data-testid="oc-seasons">
        {cap}
        <thead><tr><th scope="col">Tree</th>{s.pear.map((_, i) => <th key={i} scope="col" className={s.frost === i ? "is-frost" : ""}>{i + 1}{s.frost === i && <span aria-hidden="true">❄</span>}</th>)}{totals !== "none" && <th scope="col">Total</th>}</tr></thead>
        <tbody>
          {kinds.map((k) => (
            <tr key={k} className={`row-${k} ${asked === k ? "is-asked" : ""}`}>
              <th scope="row"><span className="oc-treehead">{asked === k && <span className="oc-askmark" aria-hidden="true">▸</span>}<TreeIcon kind={k} /><span>{KIND_SHORT[k]}</span></span></th>
              {s[k].map((v, i) => <SeasonCell key={i} v={v} best={best(k, i)} worst={worst(k, i)} asked={asked === k} />)}
              {totals !== "none" && total(k)}
            </tr>
          ))}
        </tbody>
      </table>
      <table className="oc-table oc-seasons oc-tall" data-testid="oc-seasons-tall">
        {cap}
        <thead><tr><th scope="col">Season</th>{kinds.map((k) => <th key={k} scope="col" className={asked === k ? "is-asked" : ""}><span className="oc-treehead">{asked === k && <span className="oc-askmark" aria-hidden="true">▾</span>}<TreeIcon kind={k} /><span>{KIND_SHORT[k]}</span></span></th>)}</tr></thead>
        <tbody>
          {s.pear.map((_, i) => (
            <tr key={i} className={s.frost === i ? "is-frost" : ""}>
              <th scope="row">{i + 1}{s.frost === i && <span aria-hidden="true"> ❄</span>}</th>
              {kinds.map((k) => <SeasonCell key={k} v={s[k][i]!} best={best(k, i)} worst={worst(k, i)} asked={asked === k} />)}
            </tr>
          ))}
          {totals !== "none" && <tr className="oc-totalrow"><th scope="row">Total</th>{kinds.map((k) => <td key={k} className="oc-num">{totals === "ask" ? <><span aria-hidden="true">?</span><span className="sr-only">not yet added up</span></> : signed(sum(s[k]))}</td>)}</tr>}
        </tbody>
      </table>
    </>
  );
}

function SeasonsBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const mode = modeOf(ex);
  const v = p(ex, "v");
  const s = storyAt(p(ex, "s"));
  const reveal = f.solved || f.modelOn;
  // totals only where the question needs them (the highest total; the future items' "ended highest")
  const totals = mode === "future" ? "show" : v === 1 ? (reveal ? "show" : "ask") : "none";
  const marks = mode === "bumpy" && v === 2 && (f.hinted || reveal);
  const k = v === 0 ? worstOf(s).k : gapTree(s);
  // after a miss, screen readers get the same marks the chart shows (never before: best and worst are the working)
  const shownKinds = v === 2 && mode === "bumpy" ? [k] : KINDS;
  const summary = marks ? shownKinds.map((x) => `${KIND_NAME[x]}: best season ${signed(Math.max(...s[x]))}, worst ${signed(Math.min(...s[x]))}`).join("; ") : "";
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "future" ? "The past is no promise" : v === 2 ? "Best minus worst" : v === 1 ? "The highest total" : "Reading the chart"}
      scene={
        <div className={`oc-sheet oc-chart ${shownKinds.length === 1 ? "is-one" : ""}`}>
          <SeasonTable s={s} totals={totals} marks={marks} kinds={shownKinds} asked={mode === "bumpy" && v === 0 && (f.hinted || reveal) ? k : undefined} />
          {summary && <p className="sr-only" data-testid="oc-chart-summary">{summary}</p>}
          {reveal && mode === "bumpy" && v === 2 && <p className="oc-foot">{`${KIND_SHORT[k]}: best − worst = ${gap(s[k])} baskets`}</p>}
          {(f.hinted || reveal) && mode === "bumpy" && v === 0 && <p className="oc-foot" data-testid="oc-rowhint">{`Look along the ${KIND_NAME[k]} row for the lowest number.`}</p>}
        </div>
      }
      panel={<>
        <p className="oc-qcard">{TREE_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "numeric"
          ? <Keypad st={st} act={act} busy={busy} unit="baskets" label={`Type ${KIND_NAME[k]}'s gap in baskets`} />
          : ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={mode === "future" ? "Answer" : v === 0 ? `${KIND_NAME[k]}'s worst season` : "Tree"} cols={mode === "bumpy" && v === 0 ? 3 : undefined} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function FrostBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const s = storyAt(p(ex, "s"));
  const fr = s.frost!, hit = s.hit!;
  const d = frostDrop(s);
  const reveal = f.solved || f.modelOn;
  const [one, mixer] = PLANTERS[p(ex, "sw")]!;
  const sumCell = (n: number) => (reveal ? <td className="oc-num oc-total">{signed(n)}</td> : <td className="oc-num is-ask"><span aria-hidden="true">?</span><span className="sr-only">not yet added up</span></td>);
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`Frost in season ${fr + 1}`}
      scene={
        <div className="oc-sheet oc-frost">
          <table className="oc-table oc-frostkinds" data-testid="oc-table">
            <caption>{`Season ${fr + 1} ❄ · change per plot (story ${s.n}, pre-written)`}</caption>
            <thead><tr>{KINDS.map((k) => <th key={k} scope="col"><span className="oc-treehead"><TreeIcon kind={k} frost={k === hit} /><span>{KIND_SHORT[k]}</span></span></th>)}</tr></thead>
            <tbody><tr>{KINDS.map((k) => <td key={k} className="oc-num">{signed(s[k][fr]!)}</td>)}</tr></tbody>
          </table>
          <table className="oc-table oc-plots" data-testid="oc-plots">
            <caption>Whose orchard dropped less?</caption>
            <thead><tr><th scope="col">Orchard</th><th scope="col">Its three plots</th><th scope="col">{`Season ${fr + 1}`}</th></tr></thead>
            <tbody>
              <tr className={f.hinted ? "is-flag" : ""}><th scope="row">{one}</th><td className="oc-plotcell">{[0, 1, 2].map((i) => <span key={i} className="oc-treehead"><TreeIcon kind={hit} frost /><span>{KIND_SHORT[hit]}</span></span>)}</td>{sumCell(d.rumble)}</tr>
              <tr className={f.hinted ? "is-flag" : ""}><th scope="row">{mixer}</th><td className="oc-plotcell">{KINDS.map((k) => <span key={k} className="oc-treehead"><TreeIcon kind={k} frost={k === hit} /><span>{KIND_SHORT[k]}</span></span>)}</td>{sumCell(d.budge)}</tr>
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <p className="oc-qcard">{TREE_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Dropped less" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function WhyBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Why a mix helps"
      scene={
        <div className="oc-sheet oc-clip">
          <p className="oc-trees" aria-hidden="true">{KINDS.map((k) => <span key={k} className="oc-treehead oc-bigtree"><TreeIcon kind={k} /><span>{KIND_NAME[k]}</span></span>)}</p>
          <p className="oc-clip-q">{ex.prompt?.text}</p>
        </div>
      }
      panel={<>
        <p className="oc-qcard">{TREE_NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
