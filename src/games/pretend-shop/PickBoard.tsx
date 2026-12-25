import { useEffect, useState } from "react";
import { Bobbo } from "../../characters/Bobbo";
import type { BoardProps } from "../../game/boards";
import { CoinArt, PurseArt, SituationScene, ThingArt, ToyArt } from "./art";
import { FRIEND_ART } from "./CountBoard";
import {
  FRIEND_NAME, SITUATION, TOY_NAME, coinOf, coinScale, friendOf, lookWords, modeOf, priceOf, situationOf, targetCoin, thingOf, toyOf, withArticle,
} from "./generator";
import { DotTag, Pick, cap, useMissFocus, useReadOut } from "./parts";
import { gridFor, useCommon, useSize } from "./shared";

/**
 * One-pick inner games: a scene on one side (on top in tall boxes) and 3 picture answers.
 *  name: three play coins on Budge's felt tray, drawn at their real sizes compared with each other → "Which one is the penny?"
 *  buy:  a friend's open purse with k pennies → which of three toys (each with a dot tag) can the friend buy?
 *  need: Bobbo in a situation → what do we need? (one need, two fun extras)
 * Pre-readers hear every option: after the prompt Budge reads the toys (name and dots) and the things aloud, and any
 * option says its name (a coin, how it looks) when pressed and held. A wrong pick gets a ✗ and goes grey; in *buy* the
 * scene lines the purse's pennies up against that toy's dots, so the dots without a penny show, labelled "not enough".
 */
export function optionLabel(art: string | undefined, i: number): string {
  const k = (art ?? "").split("~")[0];
  if (k === "c") return `Coin ${i + 1}: ${lookWords(coinOf(art))}. Choose this coin`;
  if (k === "t") {
    const p = priceOf(art);
    return `The ${TOY_NAME[toyOf(art)]}, ${p === 1 ? "1 dot" : `${p} dots`} on its tag. Choose it`;
  }
  if (k === "h") return `${cap(withArticle(thingOf(art)))}. Choose it`;
  return `Option ${i + 1}`;
}
/** The line(s) that name an option (press and hold, and the read-out). */
export function nameLines(art: string | undefined): { line: string; vars?: Record<string, string | number> }[] {
  const k = (art ?? "").split("~")[0];
  if (k === "c") return [{ line: `ps.look.${coinOf(art)}` }];
  if (k === "t") {
    const p = priceOf(art);
    return [{ line: `ps.name.${toyOf(art)}` }, p === 1 ? { line: "ps.tag.one" } : { line: "ps.tag", vars: { n: p } }];
  }
  if (k === "h") return [{ line: `ps.name.${thingOf(art)}` }];
  return [];
}

/** The last wrong toy tried in *buy* (its dots are lined up against the purse's pennies until the next try). */
function useLastWrong(st: BoardProps["st"]): string | null {
  const [last, setLast] = useState<string | null>(null);
  const seq = st.feedback?.seq;
  useEffect(() => {
    if (st.feedback && !st.feedback.correct && typeof st.lastAnswer === "string") setLast(st.lastAnswer);
  }, [seq]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setLast(null), [st.exercise.id]);
  return last;
}

export function PickBoard({ st, act, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("pick needs a choice answer");
  const { options, correct } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, celebrate, speaking } = useCommon(st);
  const root = useMissFocus(st);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const artOf = (id: string) => options.find((o) => o.id === id)?.art;
  const reading = useReadOut(st, options.map((o) => o.id), (id) => nameLines(artOf(id)), speaking, say, mode !== "name");
  const lastWrong = useLastWrong(st);
  const won = celebrate ? options.find((o) => o.id === correct) : undefined;
  const hold = (art: string | undefined) => (say && nameLines(art).length ? () => void (async () => { for (const l of nameLines(art)) await say(l.line, l.vars); })() : undefined);

  if (mode === "name") {
    // three coins side by side at their true relative sizes: the dime is never under 64 px
    const scales = options.map((o) => coinScale(coinOf(o.art)));
    const sum = scales.reduce((a, b) => a + b, 0);
    const dime = Math.max(64, Math.min(130, Math.floor(Math.min((bench.w - 24 - 2 * 18) / sum, (bench.h - 24) / Math.max(...scales)))));
    return (
      <div ref={root} className={`ps-board mode-name ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode="name" data-dime={dime}>
        <div className="ps-bench ps-felt" ref={benchRef} data-ps-idle="">
          <div className="ps-coinrow" role="group" aria-label={`Three play coins: which one is the ${targetCoin(ex)}?`}>
            {options.map((o, i) => {
              const d = Math.round(dime * coinScale(coinOf(o.art)));
              return (
                <Pick key={o.id} st={st} act={act} id={o.id} className="ps-coinpick" style={{ width: d, height: d }} label={optionLabel(o.art, i)} onHold={hold(o.art)}>
                  <CoinArt coin={coinOf(o.art)} />
                </Pick>
              );
            })}
          </div>
        </div>
        <p className="sr-only">{ex.a11yDescription}</p>
        <p className="sr-only" aria-live="polite">{won ? `Yes! That's the ${targetCoin(ex)}.` : ""}</p>
      </div>
    );
  }

  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 190, 12, mode === "buy" ? 96 : 80);
  // toy cards are taller than wide where there is room: the picture keeps its size above the tag
  const rows = Math.ceil(options.length / grid.cols);
  const cardH = mode === "buy" ? Math.max(grid.cell, Math.min(Math.round(grid.cell * 1.5), Math.floor((bench.h - 16 - 12 * (rows - 1)) / rows))) : grid.cell;
  let scene: React.ReactNode;
  let groupLabel: string;
  if (mode === "buy") {
    const k = ex.params?.k ?? 0;
    const friend = friendOf(ex);
    const Friend = FRIEND_ART[friend];
    const tried = lastWrong ? artOf(lastWrong) : undefined;
    const p = tried ? priceOf(tried) : 0;
    scene = (
      <div className="ps-buy-scene">
        <span className="ps-buy-friend" aria-hidden="true"><Friend size="100%" state={won ? "celebrating" : "thinking"} /></span>
        <div className="ps-buy-purse" data-testid="purse" data-k={k}>
          <span className="ps-buy-pursebg" aria-hidden="true"><PurseArt /></span>
          <span className="ps-buy-pennies" aria-hidden="true">{Array.from({ length: k }, (_, i) => <span key={i} className="ps-minipenny"><CoinArt coin="penny" /></span>)}</span>
        </div>
        {tried && st.phase === "answering" && !won && (
          <div className="ps-compare" data-testid="compare" data-dots={p} data-k={k}>
            <span className="ps-compare-row" aria-hidden="true">
              {Array.from({ length: p }, (_, i) => (
                <span key={i} className={`ps-compare-dot ${i < k ? "is-paid" : "is-missing"}`}>{i < k && <CoinArt coin="penny" />}</span>
              ))}
            </span>
            <span className="ps-compare-word"><span aria-hidden="true">✗ </span>not enough</span>
          </div>
        )}
        {won && <span className="ps-buy-won" aria-hidden="true"><ToyArt toy={toyOf(won.art)} /></span>}
      </div>
    );
    groupLabel = `Toys with price tags. ${FRIEND_NAME[friend]} has ${k} pennies`;
  } else {
    const sit = situationOf(ex);
    scene = (
      <div className="ps-sit" data-testid="situation" data-sit={sit}>
        <span className="ps-sit-bg" aria-hidden="true"><SituationScene sit={sit} /></span>
        <span className="ps-sit-bobbo" aria-hidden="true"><Bobbo state={won ? "celebrating" : "thinking"} size="100%" /></span>
        {won && <span className="ps-sit-won" aria-hidden="true"><ThingArt thing={thingOf(won.art)} /></span>}
      </div>
    );
    groupLabel = `Things: what do we need to ${SITUATION[sit].job}?`;
  }
  const tried = lastWrong ? artOf(lastWrong) : undefined;
  return (
    <div ref={root} className={`ps-board mode-pick mode-${mode} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode={mode}>
      <div className="ps-scene" data-ps-idle="">{scene}</div>
      <div className="ps-bench" ref={benchRef}>
        <div className="ps-grid" role="group" aria-label={groupLabel} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o, i) => (
            <Pick
              key={o.id}
              st={st}
              act={act}
              id={o.id}
              className={`ps-item ${mode === "buy" ? "is-toy" : "is-thing"}`}
              style={{ width: grid.cell, height: cardH }}
              label={optionLabel(o.art, i)}
              onHold={hold(o.art)}
              reading={reading === o.id}
              attrs={{ "data-art": o.art ?? "" }}
            >
              <span className="ps-item-pic">{mode === "buy" ? <ToyArt toy={toyOf(o.art)} /> : <ThingArt thing={thingOf(o.art)} />}</span>
              {mode === "buy" && <DotTag n={priceOf(o.art)} className="is-card" />}
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">
        {won ? `Yes! ${cap(optionLabel(won.art, 0).split(".")[0]!.replace(/^Coin 1: /, ""))}.` : tried && mode === "buy" ? `Not enough pennies for the ${TOY_NAME[toyOf(tried)]}: ${priceOf(tried)} dots, ${ex.params?.k ?? 0} pennies.` : ""}
      </p>
    </div>
  );
}
