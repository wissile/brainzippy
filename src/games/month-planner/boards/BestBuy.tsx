import type { BoardProps } from "../../../game/boards";
import { ShelfItem } from "../art";
import { saleOf, shelfOf } from "../generator";
import { fmt, itemName, modeOf, unitPrice } from "../logic";
import { Method, ModelSteps, Options, Stage, flags } from "./shared";

/** A pack's items drawn as a little pile (decoration; the count is in the header text). */
function Pile({ item, n }: { item: number; n: number }) {
  return <span className={`mp-pile n-${n}`} aria-hidden="true">{Array.from({ length: n }, (_, i) => <ShelfItem key={i} item={item} size={16} />)}</span>;
}

/**
 * Best Buy (money.spend.compare). The shelf is a real table: one column per pack (count and price tag) and a
 * "Price for one" row.
 *   unit  2 sizes (level 4, with "they cost the same" as the third option) or 3 sizes. After a first miss the price
 *         for one fills in under the chosen pack only; the model fills every pack.
 *   sale  "Sale! k for X" beside "Regular price: u each". After a first miss the sale's price for one fills in.
 */
export function BestBuyBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const picked = typeof st.lastAnswer === "string" ? st.lastAnswer : "";
  if (modeOf(ex) === "unit") {
    const s = shelfOf(ex);
    const shown = (k: number) => f.reveal || (f.hinted && picked === `k${k}`);
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub={`${s.packs.length} sizes`}
        scene={
          <div className="mp-sheet">
            <table className={`mp-table mp-shelf n-${s.packs.length}`} data-testid="mp-shelf">
              <caption>Market shelf <small>(game prices)</small></caption>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Pack</span></th>
                  {s.packs.map((pk, k) => <th key={k} scope="col"><Pile item={s.item} n={pk.count} /><span className="mp-pack-name"><b>{pk.count}</b> {itemName(s.item, pk.count)}</span></th>)}
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row"><span className="mp-long">Price tag</span><span className="mp-short" aria-hidden="true">Tag</span></th>{s.packs.map((pk, k) => <td key={k} className="mp-num"><span className="mp-tag">{fmt(pk.price)}</span></td>)}</tr>
                <tr className="mp-onerow" data-testid="mp-onerow">
                  <th scope="row"><span className="mp-long">Price for one</span><span className="mp-short" aria-hidden="true">For one</span></th>
                  {s.packs.map((pk, k) => <td key={k} className="mp-num" data-shown={shown(k) ? "on" : "off"}>{shown(k) ? fmt(unitPrice(pk.price, pk.count)) : "?"}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        }
        panel={<>
          <p className="mp-qcard">Price for one = price tag ÷ how many in the pack.</p>
          <Method ex={ex} st={st} say={say} />
          {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Choose" />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const s = saleOf(ex);
  const one = unitPrice(s.x, s.k);
  const shown = f.reveal || f.hinted;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="A sale sign"
      scene={
        <div className="mp-sheet">
          <table className="mp-table mp-shelf mp-sale n-2" data-testid="mp-shelf">
            <caption>Two signs on the shelf <small>(game prices)</small></caption>
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Sign</span></th>
                <th scope="col"><span className="mp-salesign">Sale!</span><Pile item={s.item} n={s.k} /><span className="mp-pack-name">{`${s.k} ${itemName(s.item, s.k)}`}</span></th>
                <th scope="col"><span className="mp-regsign">Regular price</span><Pile item={s.item} n={1} /><span className="mp-pack-name">{`1 ${itemName(s.item, 1)}`}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr><th scope="row">Price</th><td className="mp-num"><span className="mp-tag">{fmt(s.x)}</span></td><td className="mp-num"><span className="mp-tag">{fmt(s.u)}</span></td></tr>
              <tr className="mp-onerow" data-testid="mp-onerow"><th scope="row">Price for one</th><td className="mp-num" data-shown={shown ? "on" : "off"}>{shown ? fmt(one) : "?"}</td><td className="mp-num">{fmt(s.u)}</td></tr>
            </tbody>
          </table>
        </div>
      }
      panel={<>
        <p className="mp-qcard">A "Sale!" sign: find the sale price for one, then compare.</p>
        <Method ex={ex} st={st} say={say} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Choose" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
