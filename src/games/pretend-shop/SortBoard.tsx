import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { Bobbo } from "../../characters/Bobbo";
import { BagArt, CoinArt, CoinOutline, SituationScene, ThingArt } from "./art";
import { BAG_NAME, THING_NAME, bagOf, coinOf, coinScale, lookWords, modeOf, packSceneOf, slotWords, thingOf, withArticle, type Coin } from "./generator";
import { ReadyButton, cap, holdHandlers, swallowHold, useButtonInTray, useReadOut } from "./parts";
import { coinGridCols } from "./layout";
import { Ghost, focusSel, focusSoon, gridFor, modelSlice, useAfterMiss, useCommon, useDrag, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Sorting inner games: carry each one to where it belongs, by drag, by tap-tap (tap it, then its place) or by keyboard
 * (Enter on it, Enter on the place), then press the green Ready.
 *  sort: play coins → their own places in Budge's till; each place shows the outline of its coin at the coin's size and
 *        colour. Coins and outlines are drawn at their real relative sizes (the dime never under 64 px).
 *  pack: four things → the Need it backpack or the Fun extra party bag, for one situation.
 * Places take many, so the last one is never free. Tapping a place with nothing picked up takes its last one back.
 * After a miss the right ones stay (✓) and the others come back to try again; the second miss carries each one to
 * its place in turn and Ready glows. Pre-readers hear the things' names (read-out and press-and-hold); a coin's
 * press-and-hold says how it looks, never its name.
 */
const itemName = (art: string | undefined) => ((art ?? "").startsWith("c~") ? `a ${lookWords(coinOf(art))} coin` : withArticle(thingOf(art)));
const placeName = (art: string | undefined) => ((art ?? "").startsWith("c~") ? slotWords(coinOf(art)) : `the ${BAG_NAME[bagOf(art)]} bag`);

export function SortBoard({ st, act, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("sort needs a match answer");
  const { items, targets } = ex.answer;
  const mode = modeOf(ex);
  const coins = mode === "sort";
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const inTray = useButtonInTray();
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const [placesRef, places] = useSize<HTMLDivElement>();
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  // the polite live region says only what just moved (each place's label keeps the full state; QA M4)
  const [moved, setMoved] = useState("");
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(items.map((it) => it.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const live = canAct && !locked;
  const artOf = (id: string) => items.find((it) => it.id === id)?.art;
  const reading = useReadOut(st, items.map((it) => it.id), (id) => [{ line: `ps.name.${thingOf(artOf(id))}` }], speaking, say, !coins);

  const place = (id: string, target: string, keyboard = false) => {
    if (!live || okLocked.includes(id)) return;
    busy?.();
    setAssign((a) => ({ ...a, [id]: target }));
    setSelected(null);
    setMoved(`${cap(itemName(artOf(id)))}, in ${placeName(targets.find((t) => t.id === target)?.art)}.`);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => {
        const now = document.activeElement;
        if (!now || now === document.body || !now.isConnected || now.getAttribute("data-testid") === "place") focusSel(rootRef.current, '[data-testid="toy"]:not([aria-disabled="true"])', '[data-testid="done"]');
      }, 0);
    }
  };
  const takeBack = (target: string) => {
    if (!live) return;
    const last = Object.keys(assign).filter((id) => assign[id] === target && !okLocked.includes(id)).pop();
    if (!last) return;
    busy?.();
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => k !== last)));
    setMoved(`${cap(itemName(artOf(last)))}, back on the table.`);
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(live, (id, target) => {
    if (target?.startsWith("place:")) place(id, target.slice(6));
  }, busy);
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => parts[k])));
    focusSoon(() => rootRef.current, '[data-testid="toy"]', '[data-testid="done"]');
  });
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="toy"]');
  const complete = items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  // the green-button cue: once per completed board; pressing Ready disarms it until the board is completed anew
  useReadyCue(complete && !model, canAct && !model, st.attempts, speaking, say);
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;

  // coin sizes: one scale for the whole board (bench and cash register), the dime at ≥ 64 px. The biggest dime for which
  // both the places (each must hold a quarter's outline) and the bench (a grid of coins, each column as wide as its widest
  // coin) fit; on short landscape screens the cash register keeps the width a 64 px dime needs and the bench gets the rest.
  const maxScale = coinScale("quarter");
  const GAP = 8;
  const sizesAt = (d: number) => items.map((it) => Math.round(d * coinScale(coinOf(it.art))));
  const placeFit = (cols: number) => {
    const rows = Math.ceil(targets.length / cols);
    return Math.min((places.w - 16 - 10 * (cols - 1)) / cols, (places.h - 16 - 10 * (rows - 1)) / rows) / (maxScale * 1.18);
  };
  const placeCols = targets.length === 4 && placeFit(2) > placeFit(4) ? 2 : targets.length;
  const placePx = Math.round(64 * maxScale * 1.18);
  const placesWidth = !inTray && coins ? placeCols * placePx + 10 * (placeCols - 1) + 16 + 8 : undefined;
  let dime = 64;
  if (coins) for (let d = 104; d >= 64; d -= 2) {
    if (placeFit(placeCols) >= d && coinGridCols(sizesAt(d), bench.w - 20, bench.h - 20, GAP).fits) { dime = d; break; }
  }
  const benchCols = coins ? coinGridCols(sizesAt(dime), bench.w - 20, bench.h - 20, GAP).cols : 1;
  const grid = gridFor(items.length, bench.w - 12, bench.h - 12, 150, 10, 64);
  const coinPx = (c: Coin) => Math.round(dime * coinScale(c));
  // pack: the situation is drawn beside the bags (wide boxes) or above them (tall boxes), so the job is on screen
  const packWide = places.w / Math.max(1, places.h) > 1.4;
  const placesStyle: React.CSSProperties = coins
    ? { gridTemplateColumns: `repeat(${placeCols}, minmax(0, 1fr))`, ...(placesWidth ? { width: placesWidth } : {}) }
    : packWide
      ? { gridTemplateColumns: "minmax(0, 1.15fr) repeat(2, minmax(0, 1fr))" }
      : { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gridTemplateRows: "minmax(0, 0.85fr) minmax(0, 1fr)" };

  return (
    <div ref={rootRef} className={`ps-board mode-sortboard mode-${mode} ${inTray ? "" : "has-side"} n-${targets.length} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode={mode} data-dime={dime}>
      <div className={`ps-places ${coins ? "is-till" : "is-bags"}`} ref={placesRef} role="group" aria-label={coins ? "Budge's cash register" : "Two bags: Need it and Fun extra"} style={placesStyle}>
        {!coins && (
          <div className={`ps-pack-scene ${packWide ? "is-side" : "is-top"}`} data-testid="situation" data-sit={packSceneOf(ex)} aria-hidden="true">
            <span className="ps-sit-bg"><SituationScene sit={packSceneOf(ex)} /></span>
            <span className="ps-sit-bobbo"><Bobbo state={celebrate ? "celebrating" : "thinking"} size="100%" /></span>
          </div>
        )}
        {targets.map((t) => {
          const inside = items.filter((it) => shown[it.id] === t.id);
          const canTakeBack = live && inside.some((it) => !okLocked.includes(it.id));
          const pressable = live && (!!selected || canTakeBack);
          const pName = placeName(t.art);
          return (
            <button
              key={t.id}
              type="button"
              className={`ps-place ${coins ? `is-slot is-${t.id}` : `is-bag is-${t.id}`} ${hot === `place:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
              data-testid="place"
              data-value={t.id}
              data-ps-drop={`place:${t.id}`}
              data-count={inside.length}
              aria-disabled={!live}
              tabIndex={pressable ? 0 : -1}
              aria-label={`${cap(pName)}, ${inside.length ? `with ${inside.map((it) => `${itemName(it.art)}${okLocked.includes(it.id) ? " (checked)" : ""}`).join(", ")}` : "empty"}.${selected && live ? " Press to put it here" : canTakeBack ? " Press to take the last one back" : ""}`}
              {...holdHandlers(`place-${t.id}`, say ? () => void say(coins ? `ps.look.${t.id}` : `ps.name.bag.${t.id}`) : undefined)}
              onClick={(e) => {
                if (ignoreClick(e) || swallowHold(`place-${t.id}`)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              {coins ? (
                <span className="ps-slot-outline" aria-hidden="true" style={{ width: coinPx(coinOf(t.art)), height: coinPx(coinOf(t.art)) }}><CoinOutline coin={coinOf(t.art)} /></span>
              ) : (
                <>
                  <span className="ps-bag-art" aria-hidden="true"><BagArt bag={bagOf(t.art)} /></span>
                  <span className="ps-bag-word" aria-hidden="true">{BAG_NAME[bagOf(t.art)]}</span>
                </>
              )}
              <span className="ps-place-in" aria-hidden="true">
                {inside.map((it, i) => (
                  <span
                    key={it.id}
                    className={`ps-chip ${coins ? "is-coin" : "is-thing"} ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`}
                    data-testid="posted"
                    data-value={it.id}
                    style={coins ? { width: coinPx(coinOf(it.art)), height: coinPx(coinOf(it.art)), ["--i" as string]: i } : undefined}
                  >
                    {coins ? <CoinArt coin={coinOf(it.art)} /> : <ThingArt thing={thingOf(it.art)} />}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="ps-bench" ref={benchRef}>
        <div className={coins ? "ps-coinbench" : "ps-grid"} role="group" aria-label={coins ? "Play coins to sort" : "Things to pack"} style={coins ? { gridTemplateColumns: `repeat(${benchCols}, max-content)`, gap: GAP } : { gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {items.map((it) => {
            const size = coins ? coinPx(coinOf(it.art)) : grid.cell;
            if (shown[it.id] !== undefined) return <span key={it.id} className={`ps-slot-ring ${coins ? "is-round" : ""}`} style={{ width: size, height: size }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            const hh = holdHandlers(it.id, say && it.say ? () => void say(it.say!) : undefined) as ReturnType<typeof holdHandlers> & { onPointerDown?: (e?: React.PointerEvent<HTMLElement>) => void };
            const name = coins ? `Coin ${items.indexOf(it) + 1}: ${lookWords(coinOf(it.art))}` : cap(THING_NAME[thingOf(it.art)]);
            return (
              <button
                key={it.id}
                type="button"
                className={`ps-pick ps-toy ${coins ? "is-coin" : "ps-item is-thing"} ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""} ${reading === it.id ? "is-reading" : ""}`}
                style={{ width: size, height: size }}
                data-testid="toy"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-ps-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!live}
                aria-label={selected === it.id ? `${name}, picked up. Now choose where it goes` : `${name}${back ? ", came back to try again" : ""}. Press to pick it up`}
                {...hh}
                onPointerDown={(e) => {
                  hh.onPointerDown?.(e);
                  start(e, it.id);
                }}
                onClick={(e) => {
                  if (ignoreClick(e) || swallowHold(it.id) || !live) return;
                  window.clearTimeout(nextFocus.current);
                  busy?.();
                  setSelected((s) => (s === it.id ? null : it.id));
                  audio.play("pickup", { gain: 0.5 });
                  if (e.detail === 0) focusSel(rootRef.current, '[data-testid="place"]');
                }}
              >
                {coins ? <CoinArt coin={coinOf(it.art)} /> : <span className="ps-item-pic"><ThingArt thing={thingOf(it.art)} /></span>}
              </button>
            );
          })}
        </div>
      </div>
      {!inTray && <div className="ps-side"><ReadyButton st={st} act={act} /></div>}
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{model ? "" : moved}</p>
      <Ghost drag={drag} size={dragged && coins ? coinPx(coinOf(dragged.art)) : grid.cell}>{dragged && (coins ? <CoinArt coin={coinOf(dragged.art)} /> : <ThingArt thing={thingOf(dragged.art)} />)}</Ghost>
    </div>
  );
}
