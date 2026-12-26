import { useEffect, useRef, useState } from "react";
import { Bobbo } from "../../characters/Bobbo";
import { Rumble } from "../../characters/Crew";
import { audio } from "../../audio/AudioEngine";
import type { AnswerOption, Exercise } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { BagArt, CoinBody, GlassJar, HouseCoin, JarIcon, KiteIcon, NoteBody, ThingArt, TripArt } from "./art";
import { ChoiceCards, LIVE_CARD, type CardSpec } from "./Cards";
import {
  OUTCOME_TEXT, SPARE, amountText, coinOf, coinOfId, goalKindOf, isLeast, saverOf, splitOf, toyOf, toyOfOption, tripOf, valueOfId, type Outcome,
} from "./generator";
import { rightCount } from "./logic";
import {
  COIN, JAR_WORD, TOYS, TRIPS, centsLine, chartUnit, chartWeeks, raceTop, unitsFor, coinList, coinWords, fmt, jarFromParams, jarWords, jarsOf, kinds, lookWords, runningTotals, savedAfter, value, weeksTo, words,
  type Coin, type Jar, type JarName, type Saver,
} from "./model";
import { Ghost, type ReadItem, focusSel, modelSlice, useAfterMiss, useCommon, useDrag, useMissFocus, usePublish, useReadLabels, useReadyCue, useSize } from "./shared";

/**
 * The play boards, one per form. Each is a scene (what the item is about: a coin, a jar, a toy, a trip, a plan, a
 * chart) beside or above the things to press. The scene's words are in an sr-only description that the controls
 * point at. Coins are drawn at their true relative size (dime < penny < nickel < quarter); Coin Detective shows the
 * emblem face, and the coin flips to its value face as feedback. Everything works by tap, tap-tap or drag, and by
 * keyboard (Tab, Enter, Backspace takes the last one back).
 */
type P = BoardProps;
const choiceOf = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer : null);
const correctOf = (ex: Exercise) => choiceOf(ex)?.correct ?? "";
const sayOf = (o: AnswerOption): ReadItem[] => (o.say ? [{ id: o.id, line: o.say }] : []);
/** A coin's share of a box: its real diameter against the quarter's (the biggest). */
const coinScale = (c: Coin) => COIN[c].mm / COIN[25].mm;

function Layout({ props, scene, children, form, live = "", sceneClass = "", note = "" }: { props: P; scene?: React.ReactNode; children: (descId: string) => React.ReactNode; form: string; live?: string; sceneClass?: string; note?: string }) {
  const { st } = props;
  const { reducedMotion, celebrate } = useCommon(st);
  // a fixed id per exercise, so the tray outside the board can point at the same description (QA M4)
  const descId = descIdOf(st.exercise.id);
  return (
    <div className={`tj-board mode-${form} ${scene ? "has-scene" : ""} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tj-board" data-mode={form}>
      <p className="sr-only" id={descId}>{st.exercise.a11yDescription}</p>
      {scene && <div className={`tj-scene ${sceneClass}`} aria-hidden="true" data-tj-idle="">{scene}</div>}
      {children(descId)}
      {note && <p className="sr-only">{note}</p>}
      <p className="sr-only" aria-live="polite">{live}</p>
    </div>
  );
}
/** The board's sr-only scene description id (the tray, pools and pile point at it). */
export const descIdOf = (exId: string) => `${exId}-d`;

/** A coin that flips from its emblem face to its value face (reduced motion: the value face fades in). */
function FlipCoin({ c, flipped, size = 1 }: { c: Coin; flipped: boolean; size?: number }) {
  return (
    <span className={`tj-flip ${flipped ? "is-flipped" : ""}`} style={{ width: `${size * coinScale(c) * 100}%` }}>
      <span className="tj-flip-face front"><HouseCoin c={c} face="emblem" /></span>
      <span className="tj-flip-face back"><HouseCoin c={c} face="value" /></span>
    </span>
  );
}

// ---------------------------------------------------------------- Coin Detective

export function ValueBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct, celebrate, locked } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const c = coinOf(ex);
  // the coin turns over only when it's right or in the worked model (a first miss must not give the answer, M1)
  const flipped = celebrate || locked;
  const right = correctOf(ex);
  // after a miss: the coin whose value was said, beside this one at true scale, so colour, edge and emblem can be compared
  const said = !flipped && typeof st.eliminated.at(-1) === "string" ? valueOfId(st.eliminated.at(-1) as string) : null;
  const named = said !== null && isCoinValue(said) ? said : null;
  return (
    <Layout props={props} form="value" sceneClass="tj-coin-stage" live={flipped ? `The coin turns over: ${coinWords(c)}.` : ""} note={named ? `Compare: ${words(named)} is the ${COIN[named].name}, ${lookWords(named)}. This coin is ${lookWords(c)}.` : ""} scene={
      named ? (
        <span className="tj-compare" data-testid="compare">
          <span className="tj-compare-coin"><span className="tj-compare-pic"><FlipCoin c={c} flipped={false} size={1} /></span><span className="tj-compare-word">This coin</span></span>
          <span className="tj-compare-coin is-named"><span className="tj-compare-pic"><FlipCoin c={named} flipped={false} size={1} /></span><span className="tj-compare-word">{`${named}¢ is this one`}</span></span>
        </span>
      ) : <span className="tj-magnifier"><FlipCoin c={c} flipped={flipped} size={0.92} /></span>
    }>
      {(descId) => (
        <ChoiceCards st={st} act={props.act} spec={{
          options: opts, label: "How much is this coin worth? Choose a value card", aspect: 1.25, maxH: 170, showText: false, describedBy: descId,
          tutorialId: ex.tutorial ? right : undefined,
          render: (o) => <span className="tj-val">{o.text}</span>,
          describe: (o) => `${words(valueOfId(o.id))}`,
          result: (o) => (o.id === right ? { ok: true, word: "its value" } : { ok: false, word: "not this coin" }),
        }} />
      )}
    </Layout>
  );
}

const isCoinValue = (v: number): v is Coin => v === 1 || v === 5 || v === 10 || v === 25;

export function MostBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { celebrate, locked } = useCommon(st);
  const right = correctOf(ex);
  const least = isLeast(ex);
  // the worked model turns the coins over one by one; after a miss the coin tried shows its value
  const turned = (o: AnswerOption, shown: boolean) => {
    if (celebrate) return true;
    if (locked) return st.phase === "answering" || (props.alongIndex >= opts.findIndex((x) => x.id === o.id));
    return shown || st.eliminated.includes(o.id);
  };
  return (
    <Layout props={props} form="most">
      {(descId) => (
        <ChoiceCards st={st} act={props.act} spec={{
          options: opts, label: `Which coin is worth the ${least ? "least" : "most"}? Choose a coin`, aspect: 1, maxH: 210, showText: false, describedBy: descId,
          render: (o, shown) => <FlipCoin c={coinOfId(o.id)} flipped={turned(o, shown)} size={0.96} />,
          describe: (o, shown) => (turned(o, shown) ? `Coin: ${coinWords(coinOfId(o.id))}` : `Coin: ${lookWords(coinOfId(o.id))}`),
          result: (o) => (o.id === right ? { ok: true, word: least ? "least" : "most" } : { ok: false, word: `${coinOfId(o.id)}¢` }),
        }} />
      )}
    </Layout>
  );
}

/** Tap a thing, then a target (or drag it); tap a target with nothing picked up to take its last thing back. */
function usePlacing(props: P, opts: { many: boolean }) {
  const { st, busy } = props;
  const ex = st.exercise;
  const a = ex.answer.kind === "match" ? ex.answer : null;
  const { canAct, locked } = useCommon(st);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const order = useRef<string[]>([]);
  const act2 = canAct && !locked;
  const root = useRef<HTMLDivElement>(null);
  const place = (id: string, target: string, keyboard = false) => {
    if (!act2 || okLocked.includes(id)) return;
    busy?.();
    setAssign((cur) => {
      const next = { ...cur };
      // a value card holds one coin: a coin already there goes back to the pool
      if (!opts.many) for (const [k, t] of Object.entries(next)) if (t === target && k !== id && !okLocked.includes(k)) delete next[k];
      next[id] = target;
      return next;
    });
    order.current = [...order.current.filter((x) => x !== id), id];
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="item"]:not([aria-disabled="true"])', '[data-testid="done"]:not([aria-disabled="true"])'), 0);
  };
  const takeBack = (target: string) => {
    if (!act2) return false;
    const last = [...order.current].reverse().find((id) => assign[id] === target && !okLocked.includes(id));
    if (!last) return false;
    busy?.();
    order.current = order.current.filter((x) => x !== last);
    setAssign((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
    return true;
  };
  const undo = () => {
    const last = [...order.current].reverse().find((id) => assign[id] !== undefined && !okLocked.includes(id));
    if (last) takeBack(assign[last]!);
  };
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setAssign((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => parts[k])));
    order.current = order.current.filter((id) => parts[id]);
    setSelected(null);
  });
  const drag = useDrag(act2, (id, target) => {
    if (target?.startsWith("t:")) place(id, target.slice(2));
  }, busy);
  return { a, assign, okLocked, selected, setSelected, place, takeBack, undo, drag, act2, root };
}

export function MatchBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const { a, assign, okLocked, selected, setSelected, place, takeBack, undo, drag, act2, root } = usePlacing(props, { many: false });
  const { speaking, celebrate } = useCommon(st);
  // after a miss Ready is disabled again: focus goes to the first live thing to place, or the glowing control (QA M3)
  useMissFocus(st, root, '[data-testid="done"].is-model', '[data-testid="item"]:not([aria-disabled="true"])');

  if (!a) throw new Error("match");
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(a.items.map((i) => i.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const complete = a.items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model, st.phase === "answering", st.attempts, speaking, props.say);
  useReadLabels(st, a.targets.flatMap(sayOf), !act2 || selected !== null || Object.keys(assign).length > 0 || st.attempts > 0);
  // the coins checked right stay on their cards and show their value; the rest keep their emblem face until the
  // worked model (a first miss must not give the answers away, M1)
  const flipped = (id: string) => celebrate || !!model || okLocked.includes(id);
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const [cardsRef, cards] = useSize<HTMLDivElement>();
  const coinBox = Math.max(64, Math.min(130, Math.floor(Math.min((pool.w - 30) / 4, pool.h - 8))));
  // five value cards in a row, or 3 + 2 when the row is too narrow for 64 px cards
  const slotCols = (cards.w - 32) / 5 >= 64 ? 5 : 3;
  const slotRows = Math.ceil(5 / slotCols);
  const cardW = Math.max(64, Math.min(150, Math.floor((cards.w - 8 * (slotCols - 1) - 4) / slotCols)));
  const cardH = Math.max(64, Math.min(170, Math.floor((cards.h - 8 * (slotRows - 1) - 4) / slotRows)));
  const free = a.items.filter((it) => shown[it.id] === undefined);
  const firstFree = free[0]?.id;
  const dragged = drag.drag ? a.items.find((o) => o.id === drag.drag!.id) : undefined;
  return (
    <div ref={root} className={`tj-board mode-match ${celebrate ? "is-celebrating" : ""}`} data-testid="tj-board" data-mode="match" onKeyDown={(e) => { if (e.key === "Backspace") { e.preventDefault(); undo(); } }}>
      <p className="sr-only" id={`${ex.id}-d`}>{ex.a11yDescription}</p>
      <div className="tj-match-cards" ref={cardsRef} role="group" aria-label="Value cards" aria-describedby={`${ex.id}-d`}>
        {a.targets.map((t) => {
          const inside = a.items.find((it) => shown[it.id] === t.id);
          const isOk = !!inside && okLocked.includes(inside.id);
          const live = act2 && (selected !== null || (!!inside && !isOk));
          return (
            <button
              key={t.id}
              type="button"
              className={`tj-slot ${drag.hot === `t:${t.id}` || (selected && act2) ? "hot" : ""} ${isOk ? "is-ok" : ""} ${model ? "is-model-slot" : ""}`}
              style={{ width: cardW, height: cardH }}
              data-testid="target"
              data-value={t.id}
              data-tj-drop={`t:${t.id}`}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`${words(valueOfId(t.id))} card: ${inside ? `${flipped(inside.id) ? coinWords(coinOfId(inside.id)) : `a coin, ${lookWords(coinOfId(inside.id))}`}${isOk ? " (checked: right)" : ""}` : "empty"}.${selected ? " Press to put the coin here." : inside && !isOk ? " Press to take the coin back." : ""}`}
              onClick={(e) => {
                if (drag.ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="tj-slot-word" aria-hidden="true">{isOk && <b className="tj-slot-ok">✓</b>}{t.text}</span>
              <span className="tj-slot-in" aria-hidden="true">{inside ? <FlipCoin c={coinOfId(inside.id)} flipped={flipped(inside.id)} size={0.95} /> : <span className="tj-slot-ring" />}</span>
            </button>
          );
        })}
      </div>
      <div className="tj-pool" ref={poolRef} role="group" aria-label="Coins to put on their values" aria-describedby={descIdOf(ex.id)} data-tj-idle="">
        {a.items.map((it) => {
          if (shown[it.id] !== undefined) return <span key={it.id} className="tj-pool-gap" style={{ width: coinBox, height: coinBox }} aria-hidden="true" />;
          const c = coinOfId(it.id);
          return (
            <button
              key={it.id}
              type="button"
              className={`tj-item tj-coin-btn ${selected === it.id ? "lifted" : ""} ${drag.drag?.id === it.id ? "ghosted" : ""}`}
              style={{ width: coinBox, height: coinBox }}
              data-testid="item"
              data-value={it.id}
              {...(it.id === firstFree ? { "data-tj-first": "" } : {})}
              aria-pressed={selected === it.id}
              aria-disabled={!act2}
              tabIndex={act2 ? 0 : -1}
              aria-label={`${flipped(it.id) ? coinWords(c) : `Coin: ${lookWords(c)}`}${selected === it.id ? ": picked up. Now choose a value card" : ". Press to pick it up"}`}
              onPointerDown={(e) => drag.start(e, it.id)}
              onClick={(e) => {
                if (drag.ignoreClick(e) || !act2) return;
                props.busy?.();
                setSelected((s) => (s === it.id ? null : it.id));
                audio.play("pickup", { gain: 0.5 });
                if (e.detail === 0) window.setTimeout(() => focusSel(root.current, '[data-testid="target"]'), 0);
              }}
            >
              <FlipCoin c={c} flipped={flipped(it.id)} size={1} />
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{st.attempts > 0 && st.phase === "answering" ? `${okLocked.length} of 4 coins are on the right card.` : ""}</p>
      <Ghost drag={drag.drag} w={coinBox} h={coinBox}>{dragged && <HouseCoin c={coinOfId(dragged.id)} face={flipped(dragged.id) ? "value" : "emblem"} />}</Ghost>
    </div>
  );
}
export { SPARE };

// ---------------------------------------------------------------- Count the Jar

/** The jar's coins, stacked by kind (the coins worth the most first), at true relative sizes. */
function JarCoins({ jar, face = "value", lit = -1, touched, onTouch, running, liveTouch }: { jar: Jar; face?: "emblem" | "value"; lit?: number; touched?: readonly number[]; onTouch?: (i: number, keyboard?: boolean) => void; running?: readonly number[]; liveTouch?: boolean }) {
  const list = coinList(jar);
  const [ref, box] = useSize<HTMLDivElement>();
  // counted coins carry a running-total label clear of the coin's numeral (QA L3): a touch coin is a button with a slot
  // for its label under the coin (the label stays inside the control); in the worked model the label hangs just under
  // the coin, so the rows open up for it and the last row keeps room below
  const extra = onTouch ? TOUCH_LABEL : 0;
  const gapY = !onTouch && lit >= 0 ? LABEL_GAP : 6;
  const below = !onTouch && lit >= 0 ? LABEL_BELOW : 0;
  // the biggest coin present sets the cell; a touch coin is a ≥ 64 px button
  const n = list.length;
  // the column count that gives the biggest cells in this box
  let cols = 1;
  let cell = 0;
  for (let c = 1; c <= Math.max(1, n); c++) {
    const r = Math.ceil(n / c);
    const size = Math.floor(Math.min((box.w - 6 * (c - 1)) / c, (box.h - below - gapY * (r - 1)) / r - extra, 110));
    if (size > cell) { cell = size; cols = c; }
  }
  // touch coins are never under 64 px: take a column count whose grid fits the box both ways at 64 px (QA H2); if
  // none does, the one that overflows least
  if (onTouch && cell < 64) {
    let best = Infinity;
    for (let c = 1; c <= Math.max(1, n); c++) {
      const r = Math.ceil(n / c);
      const over = Math.max(0, c * 64 + 6 * (c - 1) - box.w) + Math.max(0, r * (64 + extra) + gapY * (r - 1) - box.h);
      if (over < best) { best = over; cols = c; }
    }
  }
  // a coin that shows its value is never drawn so small that its numeral drops under 12 px
  const size = onTouch ? Math.max(64, cell) : face === "value" ? Math.max(MIN_COIN_CELL, cell) : Math.max(28, cell);
  // too small for a readable numeral (≥ 12 px on the dime): the coins stand in stacks by kind instead, each stack's top
  // coin showing its value and a "× n" tag (money.md J2.3: coins in a jar are drawn as stacks by kind)
  if (!onTouch && cell < MIN_COIN_CELL && lit < 0) return <KindStacks jar={jar} face={face} />;
  return (
    <div className="tj-jar-coins" ref={ref} style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, rowGap: gapY, paddingBottom: below }}>
      {list.map((c, i) => {
        const on = i <= lit;
        const tIdx = touched?.indexOf(i) ?? -1;
        const label = on ? running?.[i] : tIdx >= 0 ? running?.[tIdx] : undefined;
        const coin = (
          <>
            <span className="tj-jc-coin" style={{ width: `${coinScale(c) * 100}%` }}><HouseCoin c={c} face={face} /></span>
            {label !== undefined && <span className="tj-jc-n">{fmt(label)}</span>}
          </>
        );
        if (onTouch) {
          const done = tIdx >= 0;
          return (
            <button key={i} type="button" className={`tj-jc tj-touch ${done ? "is-touched" : ""} ${on ? "is-lit" : ""}`} style={{ width: size, height: size + extra, gridTemplateRows: `${size - 6}px ${extra}px` }} data-testid="touch" data-value={i}
              aria-disabled={!liveTouch || done} tabIndex={liveTouch && !done ? 0 : -1}
              aria-label={`${COIN[c].name}${done ? `, counted: ${words(running?.[tIdx] ?? 0)} so far` : ". Press to count it"}`}
              onClick={(e) => liveTouch && !done && onTouch(i, e.detail === 0)}>{coin}</button>
          );
        }
        return <span key={i} className={`tj-jc ${on ? "is-lit" : ""}`} style={{ width: size, height: size }} aria-hidden="true">{coin}</span>;
      })}
    </div>
  );
}

/** Row gap and room under the last row when counted coins carry their running-total label below the coin. */
const LABEL_GAP = 10;
const LABEL_BELOW = 14;
/** The label slot under a touch coin, inside its button. */
const TOUCH_LABEL = 20;
/** The smallest jar cell whose dime still shows its numeral at ≥ 12 px (numeral 36/100 of the coin, dime 0.74 of the cell). */
const MIN_COIN_CELL = 54;
/** A quarter in a kind stack is 56 px, so the smallest (the dime) is 41 px. */
const STACK_COIN = 56;
/** The "× n" tag under a kind stack, with its 2 px gap. */
const KIND_TAG = 26;
function KindStacks({ jar, face }: { jar: Jar; face: "emblem" | "value" }) {
  const list = kinds(jar);
  const [ref, box] = useSize<HTMLDivElement>();
  // each stack is as wide as its own coin, so the kinds sit in one row whenever the jar allows; the rows they need
  // share the height, and the step between coins shrinks so the tallest stack in a row fits it (QA H1). The front coin
  // is the bottom one, drawn on top, so its value is always whole and the coins behind peek out above it.
  const widthOf = (c: Coin) => Math.max(KIND_MIN_W, Math.round(coinScale(c) * STACK_COIN));
  const rows: Coin[][] = [];
  let used = 0;
  for (const c of list) {
    const w = widthOf(c);
    const last = rows[rows.length - 1];
    if (last && used + KIND_GAP_X + w <= box.w) { last.push(c); used += KIND_GAP_X + w; }
    else { rows.push([c]); used = w; }
  }
  const rowH = (box.h - KIND_GAP_Y * (rows.length - 1)) / Math.max(1, rows.length);
  const stepOf = (c: Coin) => {
    const row = rows.find((r) => r.includes(c)) ?? [c];
    const tallest = Math.max(1, ...row.map((k) => jar[k]));
    return tallest > 1 ? Math.max(1, Math.min(8, Math.floor((rowH - KIND_TAG - STACK_COIN) / (tallest - 1)))) : 0;
  };
  return (
    <div className="tj-kind-stacks" data-testid="kind-stacks" ref={ref}>
      {list.map((c) => {
        const step = stepOf(c);
        return (
          <span key={c} className="tj-kind" style={{ flexBasis: `${widthOf(c)}px` }}>
            {/* fixed sizes: the dime is 41 px, so its numeral stays ≥ 12 px however narrow the jar (stacks wrap instead) */}
            <span className="tj-kind-pile" style={{ height: `${STACK_COIN + step * (jar[c] - 1)}px` }}>
              {Array.from({ length: jar[c] }, (_, i) => (
                <span key={i} className="tj-kind-coin" style={{ width: `${Math.round(coinScale(c) * STACK_COIN)}px`, bottom: `${i * step}px`, zIndex: jar[c] - i }}><HouseCoin c={c} face={i === 0 ? face : "plain"} /></span>
              ))}
            </span>
            <span className="tj-kind-n">{`× ${jar[c]}`}</span>
          </span>
        );
      })}
    </div>
  );
}
/** Gaps between kind stacks (match .tj-kind-stacks), and the narrowest stack (room for its "× n" tag). */
const KIND_GAP_X = 4;
const KIND_GAP_Y = 4;
const KIND_MIN_W = 38;

function JarPanel({ jar, children, label, touch = false }: { jar: Jar; children: React.ReactNode; label?: string; touch?: boolean }) {
  // the glass stretches to the panel, so the lid and shoulders scale with the panel's height: the inside keeps clear of
  // them by height as well as width (a width-only % padding left a wide, short jar almost no room, QA re-check)
  const [ref, box] = useSize<HTMLDivElement>();
  const pad = touch ? undefined : `${Math.round(Math.min(0.22 * box.w, 0.24 * box.h))}px ${Math.round(0.09 * box.w)}px ${Math.round(Math.min(0.07 * box.w, 0.06 * box.h))}px`;
  return (
    <div ref={ref} className={`tj-jar-panel ${touch ? "is-touch" : ""}`} data-tj-idle="">
      <span className="tj-jar-glass" aria-hidden="true"><GlassJar jar="spend" /></span>
      <div className="tj-jar-inside" style={pad ? { padding: pad } : undefined}>{children}</div>
      {label && <span className="tj-jar-tag" aria-hidden="true">{label}</span>}
      <span className="sr-only">{`In the jar: ${jarWords(jar)}.`}</span>
    </div>
  );
}

/**
 * The skip-count track under the jar: one line that shows only whole totals, the newest that fit (with "…" when older
 * ones are left out); the "Touch each coin:" word goes first when space runs short (QA H2 re-check: no half-cut total).
 */
function SkipTrack({ totals }: { totals: readonly number[] }) {
  const [ref, box] = useSize<HTMLDivElement>();
  const avail = box.w - 24;
  const widthOf = (t: number) => 22 + Math.ceil(10.5 * fmt(t).length) + 4;
  const fit = (room: number) => {
    let used = 0;
    let n = 0;
    for (let i = totals.length - 1; i >= 0; i--) {
      const w = widthOf(totals[i]!);
      const more = i > 0 ? TRACK_MORE : 0;
      if (used + w + more > room) break;
      used += w;
      n++;
    }
    return n;
  };
  const withWord = fit(avail - TRACK_WORD);
  const showWord = withWord === totals.length;
  const n = showWord ? withWord : fit(avail);
  return (
    <div ref={ref} className="tj-track" aria-hidden="true" data-testid="skip-track">
      {showWord && <span className="tj-track-word">Touch each coin:</span>}
      {n < totals.length && <span className="tj-track-more">…</span>}
      {/* every total stays in the track; the older ones that don't fit are hidden, never half cut */}
      {totals.map((t, i) => <span key={i} className={`tj-track-n ${i < totals.length - n ? "is-hidden" : ""}`}>{fmt(t)}</span>)}
    </div>
  );
}
/** Room kept for the "Touch each coin:" word and for the "…" before the newest totals. */
const TRACK_WORD = 150;
const TRACK_MORE = 22;

export function CountBoard(props: P) {
  const { st, alongIndex, say } = props;
  const ex = st.exercise;
  const jar = jarFromParams(ex.params);
  const { canAct, celebrate, locked } = useCommon(st);
  const running = runningTotals(jar);
  const [touched, setTouched] = useState<number[]>([]);
  const touchTotals = touched.reduce<number[]>((acc, i) => [...acc, (acc.at(-1) ?? 0) + coinList(jar)[i]!], []);
  const showTrack = st.attempts > 0 && !locked;
  const modelShown = locked || (st.phase === "feedback" && st.feedback?.correct === false && st.attempts >= 2);
  // Puff counts the coins worth the most first in the worked model: each step lights a coin and says the running total
  const said = useRef(-1);
  useEffect(() => {
    if (!modelShown || st.phase !== "feedback" || alongIndex < 0 || alongIndex === said.current) return;
    said.current = alongIndex;
    const l = centsLine(running[alongIndex] ?? 0);
    if (l) void audio.speak(l.line, l.vars);
  }, [alongIndex, st.phase, modelShown]); // eslint-disable-line react-hooks/exhaustive-deps
  const onTouch = (i: number, keyboard = false) => {
    props.busy?.();
    const next = [...touched, i];
    setTouched(next);
    const all = next.length === coinList(jar).length;
    window.setTimeout(() => {
      if (!keyboard) return;
      // keyboard: on to the next coin, and after the last one to the first amount card still live (QA H3)
      if (all) focusSel(null, '[data-testid="choice"]:not(.is-out):not([aria-disabled="true"])');
      else focusSel(null, '[data-testid="touch"]:not([aria-disabled="true"])');
    }, 0);
    const total = next.reduce((s, k) => s + coinList(jar)[k]!, 0);
    audio.play("count", { gain: 0.6 });
    const l = centsLine(total);
    if (l) void (say ? say(l.line, l.vars) : audio.speak(l.line, l.vars));
  };
  useAfterMiss(st, () => setTouched([]));
  const lit = modelShown ? (st.phase === "answering" ? running.length - 1 : alongIndex) : celebrate ? running.length - 1 : -1;
  return (
    <Layout props={props} form="count" live={celebrate ? `${words(value(jar))} in the jar.` : ""}>
      {() => (
        <div className="tj-count">
          <JarPanel jar={jar} touch={showTrack}>
            <JarCoins jar={jar} lit={lit} running={showTrack ? touchTotals : running} touched={showTrack ? touched : undefined} onTouch={showTrack ? onTouch : undefined} liveTouch={canAct && showTrack} />
          </JarPanel>
          {showTrack && (
            <SkipTrack totals={touchTotals} />
          )}
        </div>
      )}
    </Layout>
  );
}

// ---------------------------------------------------------------- Toy Fair

function ToyCard({ toy, price }: { toy: string; price: number }) {
  return (
    <span className="tj-toy">
      <span className="tj-toy-pic"><ThingArt id={toy} /></span>
      <span className="tj-tag-chip">{fmt(price)}</span>
    </span>
  );
}
/** Bars after a miss: the jar and the price, side by side, with their amounts (text equivalent in the label). */
function Bars({ T, p, gap }: { T: number; p: number; gap?: boolean }) {
  const max = Math.max(T, p, 1);
  return (
    <div className="tj-bars" data-testid="bars" role="img" aria-label={`Price ${words(p)}. Jar ${words(T)}.${gap && p > T ? ` ${words(p - T)} more is needed.` : ""}`}>
      <span className="tj-bar-row"><span className="tj-bar-word">Jar</span><span className="tj-bar jar" style={{ width: `${(T / max) * 100}%` }} /><b>{fmt(T)}</b></span>
      <span className="tj-bar-row"><span className="tj-bar-word">Price</span><span className="tj-bar price" style={{ width: `${(p / max) * 100}%` }}>{gap && p > T && <span className="tj-bar-gap" style={{ left: `${(T / p) * 100}%` }} />}</span><b>{fmt(p)}</b></span>
    </div>
  );
}

export function BuyBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const jar = jarFromParams(ex.params);
  const T = value(jar);
  const { canAct, celebrate, locked } = useCommon(st);
  // pre-readers hear each toy's name and then its price (content review L1)
  useReadLabels(st, opts.flatMap((o) => { const l = centsLine(toyOfOption(o).price); return [...sayOf(o), ...(l ? [{ id: o.id, line: l.line, vars: l.vars }] : [])]; }), !canAct || st.attempts > 0);
  const right = correctOf(ex);
  const tried = typeof st.lastAnswer === "string" ? st.lastAnswer : null;
  const barFor = locked || celebrate ? right : st.attempts > 0 ? tried : null;
  return (
    <Layout props={props} form="buy" scene={
      <div className="tj-fair">
        <JarPanel jar={jar} label={barFor ? fmt(T) : undefined}><JarCoins jar={jar} /></JarPanel>
        {barFor && <Bars T={T} p={toyOfOption(opts.find((o) => o.id === barFor)).price} />}
      </div>
    }>
      {(descId) => (
        <ChoiceCards st={st} act={props.act} spec={{
          options: opts, label: "Which toy can Bobbo buy? Choose a toy", aspect: 0.9, maxH: 210, describedBy: descId,
          render: (o) => <ToyCard toy={toyOfOption(o).toy} price={toyOfOption(o).price} />,
          describe: (o) => `${o.text}, ${words(toyOfOption(o).price)}`,
          result: (o) => (toyOfOption(o).price <= T ? { ok: true, word: "enough" } : { ok: false, word: "costs more" }),
        }} />
      )}
    </Layout>
  );
}

/** The comparison signs drawn as strokes (a text glyph's tall line box ran into the card words on small cards). */
const OUT_SIGN: Record<Outcome, string> = { some: "M8 5 L17 12 L8 19", exact: "M5 9 H19 M5 15 H19", short: "M16 5 L7 12 L16 19" };
/** "jar > price": a little jar, the sign and a price tag, so it's clear which side is which (content review L2). */
function Compare({ o }: { o: Outcome }) {
  return (
    <span className="tj-cmp" aria-hidden="true">
      <span className="tj-cmp-jar"><GlassJar jar="spend" /></span>
      <svg className="tj-cmp-sign" viewBox="0 0 24 24" data-sign={o}><path d={OUT_SIGN[o]} fill="none" stroke="#2b2140" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span className="tj-cmp-tag"><svg viewBox="0 0 60 40"><path d="M12 4 H56 V36 H12 L2 20 Z" fill="#fff8e4" stroke="#2b2140" strokeWidth="4" strokeLinejoin="round" /><circle cx="13" cy="20" r="3" fill="#2b2140" /></svg></span>
    </span>
  );
}
export function EnoughBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const jar = jarFromParams(ex.params);
  const T = value(jar);
  const p = ex.params?.price ?? 0;
  const toy = toyOf(ex);
  const { canAct, celebrate, locked } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const bars = st.attempts > 0 || celebrate || locked;
  return (
    <Layout props={props} form="enough" scene={
      <div className="tj-fair">
        <JarPanel jar={jar} label={bars ? fmt(T) : undefined}><JarCoins jar={jar} /></JarPanel>
        <span className="tj-fair-toy"><ToyCard toy={toy} price={p} /><span className="tj-fair-name">{TOYS[toy]}</span></span>
        {bars && <Bars T={T} p={p} />}
      </div>
    }>
      {(descId) => (
        <ChoiceCards st={st} act={props.act} spec={{
          options: opts, label: "Is there enough? Choose a card", aspect: 1.5, maxH: 130, showText: true, describedBy: descId,
          render: (o) => <Compare o={o.id as Outcome} />,
          describe: (o) => OUTCOME_TEXT[o.id as Outcome],
          result: (o) => (o.id === correctOf(ex) ? { ok: true, word: "yes" } : { ok: false, word: "no" }),
        }} />
      )}
    </Layout>
  );
}

export function MoreBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const jar = jarFromParams(ex.params);
  const T = value(jar);
  const p = ex.params?.price ?? 0;
  const toy = toyOf(ex);
  const { celebrate, locked } = useCommon(st);
  const bars = st.attempts > 0 || celebrate || locked;
  const gap = celebrate || (locked && (st.phase === "answering" || alongIndex >= 1));
  return (
    <Layout props={props} form="more" live={gap ? `${words(p - T)} more.` : ""} scene={
      <div className="tj-fair">
        <JarPanel jar={jar} label={bars ? fmt(T) : undefined}><JarCoins jar={jar} /></JarPanel>
        <span className="tj-fair-toy"><ToyCard toy={toy} price={p} /><span className="tj-fair-name">{TOYS[toy]}</span></span>
        {bars && <Bars T={T} p={p} gap={gap} />}
      </div>
    }>
      {() => null}
    </Layout>
  );
}

// ---------------------------------------------------------------- Packing Time

export function SortBoard(props: P) {
  const { st, alongIndex, say } = props;
  const ex = st.exercise;
  const trip = tripOf(ex);
  const { a, assign, okLocked, selected, setSelected, place, takeBack, undo, drag, act2, root } = usePlacing(props, { many: true });
  const { speaking, celebrate } = useCommon(st);
  // after a miss Ready is disabled again: focus goes to the first live thing to place, or the glowing control (QA M3)
  useMissFocus(st, root, '[data-testid="done"].is-model', '[data-testid="item"]:not([aria-disabled="true"])');

  if (!a) throw new Error("match");
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(a.items.map((i) => i.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const complete = a.items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model, st.phase === "answering", st.attempts, speaking, say);
  useReadLabels(st, [...a.targets.flatMap(sayOf), ...a.items.flatMap(sayOf)], !act2 || selected !== null || Object.keys(assign).length > 0 || st.attempts > 0);
  // after a first miss with some right, say how many are right ("2 in the right bag. Check the others!")
  const state = useRef("");
  useAfterMiss(st, (parts) => {
    const n = Object.values(parts).filter(Boolean).length;
    const key = `${ex.id}:${st.attempts}`;
    if (st.attempts === 1 && n > 0 && n < 4 && state.current !== key) {
      state.current = key;
      void (say ? say("tj.hint.sort.right", { n }) : audio.speak("tj.hint.sort.right", { n }));
    }
  });
  // the worked model names each thing as it goes in its bag
  const modelSaid = useRef(-1);
  useEffect(() => {
    if (!model || st.phase !== "feedback" || alongIndex < 0 || alongIndex === modelSaid.current) return;
    modelSaid.current = alongIndex;
    const it = a.items[alongIndex];
    if (it?.say) void audio.speak(it.say);
  }, [alongIndex, st.phase, !!model]); // eslint-disable-line react-hooks/exhaustive-deps
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const free = a.items.filter((it) => shown[it.id] === undefined);
  const cw = Math.max(64, Math.min(150, Math.floor(Math.min((pool.w - 30) / 4, pool.h - 6))));
  // a short pool (landscape phone) widens the cards up to 1.5× their height, so a word like "pail and shovel" takes
  // two lines and the picture keeps its room
  const cwide = Math.max(cw, Math.min(Math.floor((pool.w - 30) / 4), Math.round(cw * 1.5)));
  // and a narrow, taller pool (portrait phone) makes them taller, so the picture keeps its room above a 3-line word
  const ch = Math.max(cw, Math.min(150, Math.floor(pool.h - 6), Math.round(cw * 1.45)));
  const dragged = drag.drag ? a.items.find((o) => o.id === drag.drag!.id) : undefined;
  const nRight = st.attempts > 0 && st.phase === "answering" && !model ? rightCount(ex, st.lastAnswer) : null;
  return (
    <div ref={root} className={`tj-board mode-sort ${celebrate ? "is-celebrating" : ""}`} data-testid="tj-board" data-mode="sort" onKeyDown={(e) => { if (e.key === "Backspace") { e.preventDefault(); undo(); } }}>
      <p className="sr-only" id={`${ex.id}-d`}>{ex.a11yDescription}</p>
      <div className="tj-trip-pic" aria-hidden="true" data-tj-idle=""><TripArt trip={trip} /><span className="tj-trip-word">{TRIPS[trip].phrase.replace(/^./, (s) => s.toUpperCase())}</span></div>
      <div className="tj-bags" role="group" aria-label="Bags" aria-describedby={`${ex.id}-d`}>
        {a.targets.map((t) => {
          const inside = a.items.filter((it) => shown[it.id] === t.id);
          const live = act2 && (selected !== null || inside.some((it) => !okLocked.includes(it.id)));
          return (
            <button
              key={t.id}
              type="button"
              className={`tj-bag bag-${t.id} ${drag.hot === `t:${t.id}` || (selected && act2) ? "hot" : ""}`}
              data-testid="target"
              data-value={t.id}
              data-tj-drop={`t:${t.id}`}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`${t.text} bag: ${inside.length ? inside.map((it) => `${it.text}${okLocked.includes(it.id) ? " (checked: right)" : ""}`).join(", ") : "empty"}.${selected ? " Press to put it here." : inside.length ? " Press to take the last one back." : ""}`}
              onClick={(e) => {
                if (drag.ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="tj-bag-head" aria-hidden="true"><span className="tj-bag-art"><BagArt bin={t.id as "need" | "fun"} /></span><span className="tj-bag-word">{t.text}</span></span>
              <span className="tj-bag-in" aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`tj-chip ${okLocked.includes(it.id) ? "is-ok" : ""}`} data-testid="placed" data-value={it.id}>
                    <ThingArt id={it.id} />{okLocked.includes(it.id) && <i className="tj-chip-ok">✓</i>}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="tj-pool tj-things" ref={poolRef} role="group" aria-label="Things to sort" aria-describedby={descIdOf(ex.id)}>
        {a.items.map((it) => {
          if (shown[it.id] !== undefined) return <span key={it.id} className="tj-pool-gap" style={{ width: cwide, height: ch }} aria-hidden="true" />;
          const back = st.attempts > 0 && st.check?.parts?.[it.id] === false;
          return (
            <button
              key={it.id}
              type="button"
              className={`tj-item tj-thing-card ${selected === it.id ? "lifted" : ""} ${drag.drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
              style={{ width: cwide, height: ch }}
              data-testid="item"
              data-value={it.id}
              aria-pressed={selected === it.id}
              aria-disabled={!act2}
              tabIndex={act2 ? 0 : -1}
              aria-label={`${it.text}${back ? ", try the other bag" : ""}${selected === it.id ? ": picked up. Now choose a bag" : ". Press to pick it up"}`}
              onPointerDown={(e) => drag.start(e, it.id)}
              onClick={(e) => {
                if (drag.ignoreClick(e) || !act2) return;
                props.busy?.();
                const picking = selected !== it.id;
                setSelected((s) => (s === it.id ? null : it.id));
                audio.play("pickup", { gain: 0.5 });
                if (picking && it.say) void (say ? say(it.say) : audio.speak(it.say));
                if (e.detail === 0) window.setTimeout(() => focusSel(root.current, '[data-testid="target"]'), 0);
              }}
            >
              <span className="tj-thing-pic"><ThingArt id={it.id} /></span>
              <span className="tj-thing-word" aria-hidden="true">{it.text}</span>
            </button>
          );
        })}
        {free.length === 0 && <span className="tj-pool-done" aria-hidden="true">{model ? "" : "All packed!"}</span>}
      </div>
      {nRight !== null && <span className="tj-state" aria-hidden="true">{`✓ ${nRight} in the right bag`}</span>}
      <Ghost drag={drag.drag} w={cw} h={cw}>{dragged && <ThingArt id={dragged.id} />}</Ghost>
    </div>
  );
}

// ---------------------------------------------------------------- Split the Jars

function PlanTiles({ plan, lit, coin, k }: { plan: Record<JarName, number>; lit: number; coin: Coin; k: number }) {
  let idx = 0;
  return (
    <div className="tj-plan" aria-hidden="true">
      <span className="tj-plan-word">Plan</span>
      {(["save", "spend", "share"] as JarName[]).filter((j) => plan[j] > 0).map((j) => (
        <span key={j} className={`tj-plan-row jar-${j}`}>
          <span className="tj-plan-name">{JAR_WORD[j]}</span>
          {Array.from({ length: plan[j] }, (_, i) => {
            const n = idx++;
            return <span key={i} className={`tj-tile ${n <= lit ? "is-lit" : ""}`} style={{ animationDelay: `${n * 260}ms` }} />;
          })}
          <span className="tj-plan-parts">{`${plan[j]} ${plan[j] === 1 ? "part" : "parts"}${lit >= 99 ? `, ${fmt(plan[j] * k * coin)}` : ""}`}</span>
        </span>
      ))}
    </div>
  );
}

export function SplitBoard(props: P) {
  const { st, act, alongIndex, busy, say } = props;
  const ex = st.exercise;
  const s = splitOf(ex);
  const { canAct, celebrate, locked, speaking, reducedMotion } = useCommon(st);
  const jars = jarsOf(s.plan);
  const k = s.n / (s.plan.save + s.plan.spend + s.plan.share);
  const askCoins = s.plan[s.ask] * k;
  const [inJar, setInJar] = useState<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  // after a miss Ready is disabled: focus goes to the pile (glowing in the model) (QA M3)
  useMissFocus(st, root, '[data-testid="item"]:not([aria-disabled="true"])');
  const live = canAct && !locked;
  const put = (i: number, keyboard = false) => {
    if (!live || inJar.includes(i)) return;
    busy?.();
    setInJar((x) => [...x, i]);
    audio.play("drop", { gain: 0.6 });
    const l = centsLine((inJar.length + 1) * s.coin);
    if (l) void (say ? say(l.line, l.vars) : audio.speak(l.line, l.vars));
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="item"]:not([aria-disabled="true"])', '[data-testid="done"]:not([aria-disabled="true"])'), 0);
  };
  const takeBack = () => {
    if (!live || !inJar.length) return;
    busy?.();
    setInJar((x) => x.slice(0, -1));
    audio.play("pickup", { gain: 0.5 });
  };
  useAfterMiss(st, () => setInJar([]));
  const drag = useDrag(live, (id, target) => {
    if (target === "t:jar") put(Number(id));
  }, busy);
  usePublish(ex.id, inJar.length > 0 ? inJar.length * s.coin : null);
  useReadyCue(inJar.length === askCoins && !locked, st.phase === "answering", st.attempts, speaking, say);
  // the worked model: Rumble fills the plan part by part (each jar's coins), leaving the asked jar's last coin
  const steps = s.plan.save + s.plan.spend + s.plan.share;
  const modelDone = locked ? (st.phase === "answering" ? steps : alongIndex + 1) : 0;
  const filled = (j: JarName): number => {
    if (celebrate) return s.plan[j] * k;
    if (!locked) return j === s.ask ? inJar.length : 0;
    // parts are filled in plan order: save, spend, share
    let before = 0;
    for (const jj of jars) {
      if (jj === j) break;
      before += s.plan[jj];
    }
    const parts = Math.max(0, Math.min(s.plan[j], modelDone - before));
    const c = parts * k;
    return j === s.ask && parts === s.plan[j] ? c - 1 : c;
  };
  const lit = celebrate ? 99 : locked ? modelDone - 1 : st.attempts > 0 && st.phase === "answering" ? steps : -1;
  // the pile: every coin not in a jar; in the model, the asked jar's last coin glows
  const inJars = jars.reduce((n, j) => n + filled(j), 0);
  const pileCount = s.n - (locked || celebrate ? inJars : inJar.length);
  const pileIds = locked || celebrate ? Array.from({ length: pileCount }, (_, i) => i) : Array.from({ length: s.n }, (_, i) => i).filter((i) => !inJar.includes(i));
  const modelReady = locked && st.phase === "answering";
  const box = 96;
  const dragged = drag.drag ? Number(drag.drag.id) : null;
  return (
    <div ref={root} className={`tj-board mode-split ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="tj-board" data-mode="split" onKeyDown={(e) => { if (e.key === "Backspace") { e.preventDefault(); takeBack(); } }}>
      <p className="sr-only" id={`${ex.id}-d`}>{ex.a11yDescription}</p>
      <PlanTiles plan={s.plan} lit={lit} coin={s.coin} k={k} />
      <div className="tj-jars" role="group" aria-label="Bobbo's jars" aria-describedby={`${ex.id}-d`}>
        {jars.map((j) => {
          const n = filled(j);
          const asked = j === s.ask;
          const liveJar = asked && live && inJar.length > 0;
          const inner = (
            <>
              <span className="tj-jar-glass"><GlassJar jar={j} lines={s.plan[j]} /></span>
              <span className="tj-jar-label"><span className="tj-jar-icon"><JarIcon jar={j} /></span>{JAR_WORD[j]}</span>
              <span className="tj-jar-pile">{Array.from({ length: n }, (_, i) => <span key={i} className="tj-jar-coin" style={{ width: `${coinScale(s.coin) * 34}%` }}><HouseCoin c={s.coin} face="plain" /></span>)}</span>
              <span className="tj-jar-sum">{fmt(n * s.coin)}</span>
            </>
          );
          return asked ? (
            <button key={j} type="button" className={`tj-jar asked jar-${j} ${drag.hot === "t:jar" ? "hot" : ""}`} data-testid="target" data-value={j} data-tj-drop="t:jar"
              aria-disabled={!liveJar} tabIndex={liveJar ? 0 : -1}
              aria-label={`${JAR_WORD[j]} jar, the one to fill: ${n} ${n === 1 ? COIN[s.coin].name : COIN[s.coin].plural}, ${words(n * s.coin)}.${liveJar ? " Press to take the last coin back." : ""}`}
              onClick={(e) => { if (!drag.ignoreClick(e)) takeBack(); }}>{inner}</button>
          ) : (
            <div key={j} className={`tj-jar jar-${j}`} aria-label={`${JAR_WORD[j]} jar: ${words(n * s.coin)}`} role="img">{inner}</div>
          );
        })}
      </div>
      <div className="tj-pool tj-split-pile" role="group" aria-label="Bobbo's coins" aria-describedby={descIdOf(ex.id)} data-tj-idle="">
        {/* one pile: each press (or drag) moves one coin into the asked jar; in the worked model the pile glows for the
            asked jar's last coin. One big button fits every screen, however many coins are left. */}
        {pileIds.length > 0 && (() => {
          const glow = modelReady;
          const pressable = glow || live;
          const left = pileIds.length;
          return (
            <button type="button" className={`tj-item tj-pile-btn ${glow ? "is-model" : ""} ${drag.drag ? "ghosted" : ""}`}
              data-testid="item" data-value="pile"
              aria-disabled={!pressable} tabIndex={pressable ? 0 : -1}
              aria-label={`Bobbo's coins: ${left} ${left === 1 ? COIN[s.coin].name : COIN[s.coin].plural} left, ${COIN[s.coin].name === "penny" ? "1 cent" : `${s.coin} cents`} each. ${glow ? `Press to put the last coin in the ${JAR_WORD[s.ask]} jar, glowing: press this one` : `Press to put one in the ${JAR_WORD[s.ask]} jar`}`}
              onPointerDown={(e) => !glow && drag.start(e, String(pileIds[0]))}
              onClick={(e) => {
                if (drag.ignoreClick(e)) return;
                if (glow) return act({ type: "SUBMIT", value: s.parts[s.ask] });
                put(pileIds[0]!, e.detail === 0);
              }}>
              <span className="tj-pile-stack" aria-hidden="true">
                {Array.from({ length: Math.min(left, 6) }, (_, k) => (
                  <span key={k} className="tj-pile-coin" style={{ width: `${coinScale(s.coin) * 74}%`, bottom: `${k * 7}%`, zIndex: k }}><HouseCoin c={s.coin} face={k === Math.min(left, 6) - 1 ? "value" : "plain"} /></span>
                ))}
              </span>
              <span className="tj-pile-n" aria-hidden="true">{`× ${left} left`}</span>
            </button>
          );
        })()}
      </div>
      <Ghost drag={drag.drag} w={box} h={box}>{dragged !== null && <HouseCoin c={s.coin} />}</Ghost>
    </div>
  );
}

// ---------------------------------------------------------------- Goal Chart

/** One saver's chart: a column per week, coins (or toy notes) stacking up, and the goal line with the kite. */
/** A small chart's columns keep this much room above the stacks for their amounts (match .tj-chart.is-small .tj-col). */
const SMALL_COL_TOP = 22;
function Chart({ s, unit, coin, weeks, numbered, lit, name, small, top: sharedTop, now }: { s: Saver; unit: "coins" | "money"; coin: Coin; weeks: number; numbered: boolean; lit: number; name?: string; small?: boolean; top?: number; now?: boolean }) {
  // one drawn coin or $1 note per unit, so the picture counts true; two savers share one scale (content review H2)
  const per = unit === "coins" ? 1 : chartUnit(s.rate);
  const top = sharedTop ?? Math.max(s.goal, savedAfter(s, weeks));
  const goalPct = (s.goal / top) * 100;
  // one penny a week counts jumps, not values: those coins show their emblem face
  // stacked coins and notes are small: no words on them (the goal tag and the week numbers carry the amounts)
  const icon = unit === "coins" ? <CoinBody c={coin} face="emblem" /> : per < 100 ? <CoinBody c={10} face="plain" /> : <NoteBody plain />;
  const vb = unit === "money" && per >= 100 ? "0 0 160 80" : "0 0 100 100";
  // two savers share one set of columns (a "Now" column on both when either has a head start), so weeks line up (QA M2)
  const start = now ?? s.start > 0;
  const cols = Array.from({ length: weeks + (start ? 1 : 0) }, (_, i) => (start ? i : i + 1));
  const goalTag = <span className="tj-goal-tag"><span className="tj-goal-kite"><KiteIcon /></span>{`Goal ${amountText(unit === "coins" ? "coins" : "dollars", s.goal)}`}</span>;
  return (
    <div className={`tj-chart ${small ? "is-small" : ""}`} data-testid="chart">
      {name && (
        <span className="tj-chart-head" aria-hidden="true">
          <span className="tj-chart-name">{name}</span>
          {/* a small chart's goal tag sits beside the name, clear of the column amounts (QA re-check) */}
          {small && goalTag}
        </span>
      )}
      <div className="tj-chart-area" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        <span className={`tj-goal-line ${goalPct > 80 ? "is-high" : ""}`} style={{ bottom: small ? `calc((100% - ${SMALL_COL_TOP}px) * ${goalPct / 100})` : `${goalPct}%` }}>{!small && goalTag}</span>
        {cols.map((w) => {
          const have = savedAfter(s, w);
          const n = unitsFor(have, per);
          const reached = have >= s.goal;
          return (
            <span key={w} className={`tj-col ${w <= lit ? "is-lit" : ""} ${reached ? "reached" : ""}`} data-week={w}>
              {small && <span className="tj-col-amt" aria-hidden="true">{have % 100 === 0 ? `$${have / 100}` : fmt(have)}</span>}
              <span className="tj-stack" style={{ height: `${(have / top) * 100}%`, gridTemplateRows: `repeat(${Math.max(n, 1)}, minmax(0, 1fr))` }}>
                {Array.from({ length: n }, (_, i) => (
                  <svg key={i} className="tj-stack-item" data-unit={per} viewBox={vb} aria-hidden="true" preserveAspectRatio="xMidYMid meet">{icon}</svg>
                ))}
              </span>
            </span>
          );
        })}
      </div>
      <div className="tj-chart-weeks" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {cols.map((w) => <span key={w} className={`tj-week ${numbered || w <= lit ? "on" : ""}`}>{w === 0 ? "Now" : numbered || w <= lit ? w : ""}</span>)}
      </div>
    </div>
  );
}

export function GoalBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const gk = goalKindOf(ex);
  const { canAct, celebrate, locked } = useCommon(st);
  // the tutorial level numbers its columns from the start, so the finale is plain counting (M2)
  const numbered = st.attempts > 0 || celebrate || (ex.params?.num ?? 0) === 1;
  const lit = locked ? (st.phase === "answering" ? 99 : alongIndex + 1) : -1;
  const unit = gk === "coins" ? "coins" : "money";
  const coin = (ex.params?.coin ?? 1) as Coin;
  if (gk === "race") {
    const a = saverOf(ex, "a");
    const b = saverOf(ex, "b");
    const weeks = Math.min(10, Math.max(weeksTo(a), weeksTo(b)) + 1);
    const opts = choiceOf(ex)!.options;
    return <RaceBoard props={props} a={a} b={b} weeks={weeks} numbered={numbered} lit={lit} opts={opts} canAct={canAct} />;
  }
  const s = saverOf(ex);
  const w = weeksTo(s);
  return (
    <Layout props={props} form="goal" live={celebrate ? `Week ${w}: Bobbo reaches the goal.` : ""} scene={
      <Chart s={s} unit={unit} coin={coin} weeks={chartWeeks(w)} numbered={numbered} lit={lit} />
    } sceneClass="tj-chart-scene">
      {() => null}
    </Layout>
  );
}

function RaceBoard({ props, a, b, weeks, numbered, lit, opts, canAct }: { props: P; a: Saver; b: Saver; weeks: number; numbered: boolean; lit: number; opts: readonly AnswerOption[]; canAct: boolean }) {
  const { st } = props;
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const right = correctOf(st.exercise);
  return (
    <Layout props={props} form="race" sceneClass="tj-chart-scene" scene={
      <div className="tj-race">
        <Chart s={a} unit="money" coin={1} weeks={weeks} numbered={numbered} lit={lit} name="Bobbo" small top={raceTop(a, b, weeks)} now={a.start > 0 || b.start > 0} />
        <Chart s={b} unit="money" coin={1} weeks={weeks} numbered={numbered} lit={lit} name="Rumble" small top={raceTop(a, b, weeks)} now={a.start > 0 || b.start > 0} />
      </div>
    }>
      {(descId) => (
        <ChoiceCards st={st} act={props.act} spec={{
          options: opts, label: "Who reaches the goal first? Choose a card", aspect: 1.2, maxH: 150, describedBy: descId,
          render: (o) => (o.id === "bobbo" ? <Bobbo state="idle" size="100%" /> : o.id === "rumble" ? <Rumble state="idle" size="100%" /> : <span className="tj-sign-pic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={OUT_SIGN.exact} fill="none" stroke="#2b2140" strokeWidth="3.4" strokeLinecap="round" /></svg></span>),
          describe: (o) => o.text ?? o.id,
          result: (o) => (o.id === right ? { ok: true, word: "first" } : { ok: false, word: "no" }),
        }} />
      )}
    </Layout>
  );
}

export { LIVE_CARD, useMissFocus, kinds };
export type { CardSpec };
