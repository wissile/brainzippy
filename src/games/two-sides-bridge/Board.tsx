import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { audio } from "../../audio/AudioEngine";
import type { AnswerOption, Exercise } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { FeelingCritter } from "../feelings-garden/critters";
import type { FaceId } from "../feelings-garden/bank";
import { BridgePlanks, FeelFace, GrownUp, LampArt, ListenArt, Picture, RunOff, ThoughtBubble } from "./art";
import { FEEL_WORD, FRIEND_NAME, LAMP_TEXT, POSE_OF, isFeel, lampsFor, type Feel, type FriendId, type Lamp, type ListenPic, type Pic } from "./bank";
import {
  GAME_OF, GAME_TITLE, anotherScOf, askScOf, cardsOf, formOf, helpScOf, listenScOf, nameScOf, sidesScOf, sorryScOf, whichOf, type Form,
} from "./generator";
import { GOOD, modelLines } from "./logic";
import {
  Ghost, type ReadItem, addPlank, fitGrid, focusSel, plankStore, useAfterMiss, useCommon, useDrag, useMissFocus, useReadLabels,
  useReadyCue, useSize,
} from "./shared";
import "./two-sides-bridge.css";

/**
 * Snug's Two-Sides Bridge play board. Above the board, a reserved strip (never over the board) carries the inner game's
 * sign and the bridge, which gets one plank per solved item (progress, never a timer). Below it, the form's board:
 *  - pick-one boards (Feeling Words, Good Listener, A Real Sorry, keep telling): a scene and 3–4 cards; a tap chooses.
 *  - two-friend boards (Two Sides, the joke, the Bridge Opening): tap a card, then a friend (or drag it); it checks
 *    when both friends have a card. Tap a friend to take a card back.
 *  - Help Signal: tap a problem card, then a lamp (or drag it), then Ready.
 * Keyboard: Tab and Enter everywhere; focus moves programmatically only for keyboard users. First miss: a neutral note,
 * the card goes back (✗, out of the Tab order for that friend), the clue glows and Hoot asks about it. Second miss:
 * Snug says "Let's look together", names the clue, and every fitting card glows; only fitting moves are possible.
 */
type P = BoardProps;
const descIdOf = (exId: string) => `${exId}-d`;
let lastNavKey = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key.startsWith("Arrow")) lastNavKey = performance.now();
  }, true);
}
const kbd = () => typeof document !== "undefined" && document.documentElement.classList.contains("tb-kbd");
const say = (props: P, line: string) => void (props.say ? props.say(line) : audio.speak(line));
const sayOf = (o: AnswerOption): ReadItem[] => (o.say ? [{ id: o.id, line: o.say }] : []);

export const PAIR_FORMS: readonly Form[] = ["sides", "joke", "help"];

export function TwoSidesBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const form = formOf(ex);
  const game = GAME_OF[form];
  const { celebrate } = useCommon(st);
  const progress = props.progress ?? { done: 0, total: 8 };
  const planks = useSyncExternalStore(plankStore.subscribe, plankStore.get, plankStore.get);
  const root = useRef<HTMLDivElement>(null);
  // a new round starts with no planks (the store outlives rounds)
  useEffect(() => {
    if (progress.done === 0 && planks.done > 0 && planks.lastEx !== ex.id) plankStore.set({ done: 0, lastEx: "", forms: [] });
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (celebrate) addPlank(ex.id, form);
  }, [celebrate, ex.id, form]);
  // every new board focuses its first usable control for keyboard users (after the runner's own focus move)
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!kbd()) return;
      const a = document.activeElement as HTMLElement | null;
      const fine = a && a !== document.body && a.isConnected && a.closest(".play-screen") && a.getAttribute("aria-disabled") !== "true" && !a.closest(".game-top") && !a.closest(".prompt-row");
      if (fine) return;
      focusSel(root.current, '[data-testid="choice"]:not([aria-disabled="true"])', '[data-testid="item"]:not([aria-disabled="true"])');
    }, 140);
    return () => window.clearTimeout(t);
  }, [ex.id]);
  useModelSpeech(st);
  const done = Math.min(progress.total, planks.done);
  return (
    <div ref={root} className={`tb-wrap game-${game}`} data-game={game}>
      <div className="tb-strip" data-testid="tb-strip">
        <span className="tb-sign" aria-hidden="true">{GAME_TITLE[game]}</span>
        <span className="tb-planks" data-testid="bridge-progress" data-done={done} aria-hidden="true"><BridgePlanks done={done} total={progress.total} /></span>
        <span className="sr-only">{`The bridge: ${done} of ${progress.total} planks laid this round.`}</span>
      </div>
      <div className="tb-stage-area">
        {PAIR_FORMS.includes(form) ? <PairBoard {...props} /> : form === "sort" ? <SortBoard {...props} /> : <PickBoard {...props} />}
      </div>
    </div>
  );
}

/** After a second miss (once the runner has said "Let's look together."), Snug says the worked model, then what to press. */
function useModelSpeech(st: P["st"]) {
  const said = useRef("");
  useEffect(() => {
    if (st.phase !== "answering" || st.hintStage !== 2) return;
    const key = st.exercise.id;
    if (said.current === key) return;
    said.current = key;
    let alive = true;
    void (async () => {
      for (const l of modelLines(st.exercise, st.lastAnswer)) {
        if (!alive) return;
        await audio.speak(l);
      }
    })();
    return () => {
      alive = false;
    };
  }, [st.phase, st.hintStage, st.exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------------------------------------------------------------- pieces

function Critter({ friend, face, cls = "", clue = false, label = true }: { friend: FriendId; face: FaceId; cls?: string; clue?: boolean; label?: boolean }) {
  const pose = isFeel(face) ? POSE_OF[face] : "relaxed";
  return (
    <span className={`tb-critter ${cls} ${clue ? "is-clue" : ""}`}>
      <span className="tb-critter-art"><FeelingCritter friend={friend} face={face} pose={pose} label="" /></span>
      {label && <span className="tb-name">{FRIEND_NAME[friend]}</span>}
    </span>
  );
}
function Bubble({ children, cls = "", clue = false }: { children: React.ReactNode; cls?: string; clue?: boolean }) {
  return <span className={`tb-bubble ${cls} ${clue ? "is-clue" : ""}`}>{children}</span>;
}
function FeelChip({ feel, row = false }: { feel: Feel; row?: boolean }) {
  return (
    <span className={`tb-chip ${row ? "is-row" : ""}`}>
      <span className="tb-chip-face"><FeelFace feel={feel} /></span>
      <span className="tb-chip-word">{FEEL_WORD[feel]}</span>
    </span>
  );
}
/** A card's picture by its art key: face~feel, pic~prop, listen~pose. */
function CardArt({ art, ex }: { art?: string; ex: Exercise }) {
  if (!art) return null;
  const [kind, id] = art.split("~") as [string, string];
  if (kind === "face") return <FeelFace feel={id as Feel} />;
  if (kind === "listen") {
    const sc = listenScOf(ex);
    return <ListenArt pic={id as ListenPic} talker={sc.talker} listener={sc.listener} />;
  }
  if (id === "run") return <RunOff />;
  return <Picture id={id as Pic} friend={art.split("~")[2] as FriendId | undefined} />;
}
type CardLook = "face" | "pic" | "sentence";
const lookOf = (ex: Exercise): CardLook => {
  const f = formOf(ex);
  return f === "name" || PAIR_FORMS.includes(f) && f !== "help" ? "face" : f === "which" || f === "listen" || f === "help" ? "pic" : "sentence";
};

/** Card sizes from the real box: pictures in a grid (≥ 64 px), sentences in one column when it fits, else one row. */
function useCardSizes(n: number, look: CardLook) {
  const [ref, box] = useSize<HTMLDivElement>();
  const gap = 8;
  if (look === "sentence") {
    const oneCol = (box.h - gap * (n - 1)) / n;
    if (oneCol >= 64 && box.w < 900) return { ref, cols: 1, cw: Math.floor(box.w), ch: Math.floor(Math.min(110, oneCol)) };
    // two columns that fill the box (a sentence needs width and height more than a picture's aspect)
    const cols = box.w >= 520 && n > 2 && (box.h - gap) / 2 < 64 ? n : 2;
    const rows = Math.ceil(n / cols);
    return { ref, cols, cw: Math.max(64, Math.floor((box.w - gap * (cols - 1)) / cols)), ch: Math.max(64, Math.floor(Math.min(120, (box.h - gap * (rows - 1)) / rows))) };
  }
  return { ref, ...cardGrid(n, box.w, box.h, look === "face" ? 0.95 : 1.15, gap) };
}

/**
 * Picture and face cards: the column count that gives the biggest card (fewer columns win a tie, so words get room),
 * then each card widens to fill its column (up to 1.7 × its height). Never under 64 px.
 */
export function cardGrid(n: number, w: number, h: number, aspect: number, gap = 8): { cols: number; cw: number; ch: number } {
  let best = { cols: 1, ch: -1 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const ch = Math.min((w - gap * (cols - 1)) / cols / aspect, (h - gap * (rows - 1)) / rows, 200);
    if (ch > best.ch + 0.5) best = { cols, ch };
  }
  const g = fitGrid(n, w, h, aspect, gap, 200, 64);
  const ch = Math.max(64, Math.floor(best.ch));
  const cw = Math.max(64, Math.floor(Math.min((w - gap * (best.cols - 1)) / best.cols, ch * 1.7)));
  return g.ch > ch + 1 ? g : { cols: best.cols, cw, ch };
}

// ---------------------------------------------------------------- pick-one boards

function PickScene({ ex, clue, solved }: { ex: Exercise; clue: boolean; solved: boolean }) {
  switch (formOf(ex)) {
    case "name": {
      const sc = nameScOf(ex);
      const face: FaceId = ex.params?.vf ? (GOOD.includes(sc.accepted[0]!) ? "happy" : "sad") : sc.face;
      return (
        <span className="tb-scene-row">
          <Critter friend={sc.friend} face={face} clue={clue} />
          <Bubble clue={clue}><Picture id={sc.prop} /></Bubble>
        </span>
      );
    }
    case "which": {
      const w = whichOf(ex);
      return (
        <span className="tb-scene-row">
          <Critter friend={w.friend} face={solved ? w.asked : "content"} />
          <span className={`tb-ask-chip ${clue ? "is-clue" : ""}`}><FeelChip feel={w.asked} /></span>
        </span>
      );
    }
    case "listen": {
      const sc = listenScOf(ex);
      return (
        <span className="tb-scene-row">
          <Critter friend={sc.talker} face="happy" />
          <Bubble cls="is-speech" clue={clue}><Picture id={sc.thing} /></Bubble>
          <Critter friend={sc.listener} face="content" cls="is-small" />
        </span>
      );
    }
    case "ask": {
      const sc = askScOf(ex);
      return (
        <span className="tb-scene-row">
          <Critter friend={sc.talker} face="happy" />
          <Bubble cls="is-speech" clue={clue}><Picture id={sc.thing} /></Bubble>
          <Critter friend={sc.listener} face="content" cls="is-small" />
        </span>
      );
    }
    case "sorry":
    case "missing": {
      const sc = sorryScOf(ex);
      const said = sc.missing === "fix" ? `Sorry I ${sc.what}.` : `Sorry! ${sc.fix}`;
      return (
        <span className="tb-scene-row">
          <Critter friend={sc.bumper} face={solved ? "content" : "nervous"} />
          {formOf(ex) === "missing" ? <Bubble cls="is-speech is-words" clue={clue}><span className="tb-said">{said}</span></Bubble> : <Bubble clue={clue}><Picture id={sc.event} /></Bubble>}
          <Critter friend={sc.other} face={solved ? "content" : "sad"} cls="is-small" />
        </span>
      );
    }
    case "another": {
      const sc = anotherScOf(ex);
      return (
        <span className="tb-scene-row">
          <Critter friend={sc.friend} face={solved ? "content" : "nervous"} />
          <span className="tb-problem"><span className="tb-problem-pic"><Picture id={sc.pic} friend={sc.friend} /></span><span className="tb-problem-text">{sc.problem}</span></span>
          <span className={`tb-grownup ${clue ? "is-clue" : ""}`}><svg viewBox="-8 -4 100 100" aria-hidden="true"><GrownUp x={36} y={64} s={1.15} busy /></svg></span>
        </span>
      );
    }
    default:
      return null;
  }
}

function PickBoard(props: P) {
  const { st, act } = props;
  const ex = st.exercise;
  const form = formOf(ex);
  if (ex.answer.kind !== "choice") throw new Error("choice");
  const a = ex.answer;
  const opts = a.options;
  const look = lookOf(ex);
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const { ref: poolRef, cols, cw, ch } = useCardSizes(opts.length, look);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not([aria-disabled="true"])');
  const right = new Set([a.correct, ...(a.also ?? [])]);
  const clue = st.hintStage === 1 && canAct;
  const descId = descIdOf(ex.id);
  const picked = typeof st.lastAnswer === "string" ? st.lastAnswer : null;
  return (
    <div ref={root} className={`tb-board mode-${form} look-${look} ${celebrate ? "is-celebrating" : ""}`} data-testid="tb-board" data-mode={form}>
      <p className="sr-only" id={descId}>{ex.a11yDescription}</p>
      <div className="tb-scene" aria-hidden="true" data-tb-idle=""><PickScene ex={ex} clue={clue} solved={celebrate} /></div>
      <div ref={poolRef} className="tb-cards" role="group" aria-label="Choose a card" aria-describedby={descId} style={{ "--cols": cols, "--cw": `${cw}px`, "--ch": `${ch}px` } as React.CSSProperties}>
        {opts.map((o) => {
          const out = st.eliminated.includes(o.id);
          const isModel = locked && !out && canAct;
          const wrongNow = st.phase === "feedback" && !st.feedback?.correct && picked === o.id;
          const ok = celebrate && picked === o.id;
          const live = canAct && !out;
          return (
            <button
              key={o.id}
              type="button"
              className={`tb-card look-${look} ${look === "sentence" && cw < 190 ? "no-art" : ""} ${out ? "is-out" : ""} ${isModel ? "is-model" : ""} ${wrongNow ? "is-wrong" : ""} ${ok ? "is-right" : ""}`}
              data-testid="choice"
              data-value={o.id}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`${o.text ?? o.id}${out ? ". Not this one" : isModel ? ". Glowing: choose this one" : ""}`}
              onFocus={() => {
                if (performance.now() - lastNavKey < 600 && o.say && canAct) void audio.speak(o.say);
              }}
              onClick={() => {
                if (!live) return;
                props.busy?.();
                act({ type: "SUBMIT", value: o.id });
              }}
            >
              {o.art && <span className="tb-card-art"><CardArt art={o.art} ex={ex} /></span>}
              <span className="tb-card-text">{o.text}</span>
              {out && <span className="tb-mark is-x" aria-hidden="true">✗</span>}
              {ok && <span className="tb-mark is-ok" aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{celebrate && picked && right.has(picked) ? "That fits! A plank goes on the bridge." : ""}</p>
    </div>
  );
}

// ---------------------------------------------------------------- two-friend boards

interface Spot { friend: FriendId; face: FaceId; want?: Pic; feel?: Feel; wantText?: string }
function spotsOf(ex: Exercise, celebrate: boolean): [Spot, Spot] {
  const f = formOf(ex);
  if (f === "help") {
    const h = helpScOf(ex);
    return [
      { friend: h.a.friend, face: celebrate ? "happy" : h.a.feel, want: h.a.want, feel: h.a.feel, wantText: h.a.wantText },
      { friend: h.b.friend, face: celebrate ? "happy" : h.b.feel, want: h.b.want, feel: h.b.feel, wantText: h.b.wantText },
    ];
  }
  const s = sidesScOf(ex);
  const joke = f === "joke";
  return [
    { friend: s.a.friend, face: joke ? "happy" : s.a.face, want: joke ? undefined : s.a.want, wantText: s.a.wantText },
    { friend: s.b.friend, face: joke ? "sad" : s.b.face, want: joke ? undefined : s.b.want, wantText: s.b.wantText },
  ];
}
const eventOf = (ex: Exercise): Pic => (formOf(ex) === "help" ? helpScOf(ex).event : sidesScOf(ex).event);

function PairBoard(props: P) {
  const { st, act, busy } = props;
  const ex = st.exercise;
  const form = formOf(ex);
  if (ex.answer.kind !== "match") throw new Error("match");
  const a = ex.answer;
  const { canAct, celebrate, locked } = useCommon(st);
  const spots = spotsOf(ex, celebrate);
  const look = lookOf(ex);
  const root = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const placedRef = useRef(placed);
  placedRef.current = placed;
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [tried, setTried] = useState<Record<string, string[]>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const fits = (friend: string, card: string) => a.pairs[friend] === card || !!a.accept?.[friend]?.includes(card);
  const open = spots.map((s) => s.friend).filter((f) => !okLocked.includes(f));
  const used = new Set(Object.values(placed));
  const cardOut = (id: string) => open.length > 0 && open.every((f) => (tried[f] ?? []).includes(id));
  const cardLive = (id: string) => canAct && !used.has(id) && !cardOut(id) && (!locked || open.some((f) => !placed[f] && fits(f, id)));
  const friendLive = (f: string) => {
    if (!canAct || okLocked.includes(f)) return false;
    if (selected) return !locked || fits(f, selected);
    return !!placed[f];
  };
  const { ref: poolRef, cols, cw, ch } = useCardSizes(a.targets.length, look);
  useReadLabels(st, a.targets.flatMap(sayOf), !canAct || st.attempts > 0 || selected !== null || Object.keys(placed).length > 0);
  useMissFocus(st, root, '[data-testid="choice"].is-model:not([aria-disabled="true"])', '[data-testid="choice"]:not([aria-disabled="true"])');
  useAfterMiss(st, (parts) => {
    const last = (st.lastAnswer ?? {}) as Record<string, string>;
    setOkLocked((cur) => [...new Set([...cur, ...Object.keys(parts).filter((k) => parts[k])])]);
    setTried((cur) => {
      const n = { ...cur };
      for (const [f, ok] of Object.entries(parts)) if (!ok && last[f]) n[f] = [...(n[f] ?? []), last[f]!];
      return n;
    });
    setPlaced((cur) => Object.fromEntries(Object.entries(cur).filter(([f]) => parts[f])));
    setSelected(null);
  });
  const submitIfDone = (next: Record<string, string>) => {
    if (spots.every((s) => next[s.friend])) act({ type: "SUBMIT", value: next });
  };
  const place = (card: string, friend: string, keyboard: boolean) => {
    if (!canAct || okLocked.includes(friend) || (locked && !fits(friend, card))) return;
    busy?.();
    const next: Record<string, string> = Object.fromEntries(Object.entries(placedRef.current).filter(([, c]) => c !== card));
    next[friend] = card;
    setPlaced(next);
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (!spots.every((s) => next[s.friend])) {
      if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="choice"]:not([aria-disabled="true"])'), 30);
    }
    submitIfDone(next);
  };
  const takeBack = (friend: string) => {
    if (!canAct || okLocked.includes(friend) || !placed[friend]) return;
    busy?.();
    audio.play("pickup", { gain: 0.5 });
    setPlaced((cur) => Object.fromEntries(Object.entries(cur).filter(([f]) => f !== friend)));
  };
  const drag = useDrag(canAct, (id, target) => {
    if (target?.startsWith("f:")) place(id, target.slice(2), false);
  }, busy);
  const pick = (id: string, keyboard: boolean) => {
    if (!cardLive(id)) return;
    busy?.();
    const picking = selected !== id;
    setSelected(picking ? id : null);
    audio.play("pickup", { gain: 0.5 });
    const o = a.targets.find((t) => t.id === id);
    if (picking && o?.say) say(props, o.say);
    if (picking && keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="friend"]:not([aria-disabled="true"])'), 30);
  };
  const clue = st.hintStage === 1 && canAct;
  const trying = st.phase === "feedback" || st.phase === "solved" ? ((st.lastAnswer ?? {}) as Record<string, string>) : {};
  const textOf = (id: string) => a.targets.find((t) => t.id === id)?.text ?? id;
  const descId = descIdOf(ex.id);
  const dragged = drag.drag ? a.targets.find((t) => t.id === drag.drag!.id) : undefined;
  const isJoke = form === "joke";
  const renderSpot = (s: Spot, side: 0 | 1) => {
    const card = placed[s.friend] ?? trying[s.friend];
    const ok = okLocked.includes(s.friend) || celebrate;
    const bad = st.phase === "feedback" && !st.feedback?.correct && st.check?.parts?.[s.friend] === false;
    const live = friendLive(s.friend);
    const hot = drag.hot === `f:${s.friend}` || (!!selected && live);
    const name = FRIEND_NAME[s.friend];
    return (
      <button
        key={s.friend}
        type="button"
        className={`tb-friend side-${side} ${hot ? "is-hot" : ""} ${ok ? "is-ok" : ""} ${bad ? "is-wrong" : ""}`}
        data-testid="friend"
        data-value={s.friend}
        data-tb-drop={`f:${s.friend}`}
        aria-disabled={!live}
        tabIndex={live ? 0 : -1}
        aria-label={`${name}${s.feel ? `, who might feel ${s.feel}` : ""}${s.wantText ? `. Thought bubble: ${s.wantText}` : ""}. ${card ? `Has the card: ${textOf(card)}${ok ? " (it fits)" : ""}.` : "No card yet."}${selected && live ? ` Press to give ${textOf(selected)} to ${name}.` : card && live ? " Press to take the card back." : ""}`}
        onClick={(e) => {
          if (drag.ignoreClick(e)) return;
          if (selected) place(selected, s.friend, e.detail === 0);
          else takeBack(s.friend);
        }}
      >
        <span className="tb-friend-top" aria-hidden="true">
          {s.want ? <span className={`tb-thought-wrap ${clue ? "is-clue" : ""}`}><ThoughtBubble pic={s.want} /></span> : null}
        </span>
        <span className={`tb-friend-critter ${clue && isJoke ? "is-clue" : ""}`} aria-hidden="true">
          <FeelingCritter friend={s.friend} face={s.face} pose={isFeel(s.face) ? POSE_OF[s.face] : "relaxed"} label="" />
        </span>
        <span className="tb-name" aria-hidden="true">{name}</span>
        {s.feel ? <span aria-hidden="true" className="tb-feel-row"><FeelChip feel={s.feel} row /></span> : <span aria-hidden="true" />}
        <span className={`tb-slot ${card ? "is-full" : ""}`} aria-hidden="true">
          {card ? (
            <span className="tb-slot-card">
              {look === "face" ? <span className="tb-slot-face"><FeelFace feel={card as Feel} /></span> : <span className="tb-slot-pic"><CardArt art={a.targets.find((t) => t.id === card)?.art} ex={ex} /></span>}
              <span className="tb-slot-word">{textOf(card)}</span>
            </span>
          ) : <span className="tb-slot-empty">?</span>}
          {ok && card && <span className="tb-mark is-ok">✓</span>}
          {bad && <span className="tb-mark is-x">✗</span>}
        </span>
      </button>
    );
  };
  return (
    <div ref={root} className={`tb-board mode-pair form-${form} look-${look} ${celebrate ? "is-celebrating" : ""}`} data-testid="tb-board" data-mode={form} onKeyDown={(e) => { if (e.key === "Escape") setSelected(null); }}>
      <p className="sr-only" id={descId}>{ex.a11yDescription}</p>
      <div className="tb-pair" role="group" aria-label="The two friends" aria-describedby={descId}>
        {renderSpot(spots[0], 0)}
        <span className="tb-event" aria-hidden="true" data-tb-idle=""><Picture id={eventOf(ex)} /></span>
        {renderSpot(spots[1], 1)}
      </div>
      <div ref={poolRef} className="tb-cards" role="group" aria-label={look === "face" ? "Feeling cards" : "Idea cards"} style={{ "--cols": cols, "--cw": `${cw}px`, "--ch": `${ch}px` } as React.CSSProperties}>
        {a.targets.map((o) => {
          const inUse = used.has(o.id);
          const out = cardOut(o.id);
          const live = cardLive(o.id);
          const isModel = locked && canAct && live;
          if (inUse) return <span key={o.id} className="tb-card-gap" aria-hidden="true" />;
          return (
            <button
              key={o.id}
              type="button"
              className={`tb-card look-${look} ${selected === o.id ? "is-picked" : ""} ${out ? "is-out" : ""} ${isModel ? "is-model" : ""} ${drag.drag?.id === o.id ? "is-dragging" : ""}`}
              data-testid="choice"
              data-value={o.id}
              aria-pressed={selected === o.id}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`${o.text}${out ? ". Tried: not for this friend" : selected === o.id ? ": picked up. Now choose a friend" : isModel ? ". Glowing: press to pick it up" : ". Press to pick it up, then choose a friend"}`}
              onPointerDown={(e) => live && drag.start(e, o.id)}
              onFocus={() => {
                if (performance.now() - lastNavKey < 600 && o.say && canAct) void audio.speak(o.say);
              }}
              onClick={(e) => {
                if (drag.ignoreClick(e)) return;
                pick(o.id, e.detail === 0);
              }}
            >
              <span className="tb-card-art"><CardArt art={o.art} ex={ex} /></span>
              <span className="tb-card-text">{o.text}</span>
              {out && <span className="tb-mark is-x" aria-hidden="true">✗</span>}
            </button>
          );
        })}
      </div>
      <Ghost drag={drag.drag} w={Math.min(cw, 110)} h={Math.min(ch, 110)}>{dragged && (look === "face" ? <FeelFace feel={dragged.id as Feel} /> : <CardArt art={dragged.art} ex={ex} />)}</Ghost>
    </div>
  );
}

// ---------------------------------------------------------------- Help Signal

function SortBoard(props: P) {
  const { st, busy } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("match");
  const a = ex.answer;
  const { canAct, celebrate, locked, speaking } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [back, setBack] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const order = useRef<string[]>([]);
  const cards = cardsOf(ex);
  const levelOf = (id: string) => cards.find((c) => c.id === id)?.level ?? "try";
  const fits = (card: string, lamp: string) => lampsFor(levelOf(card), a.targets.length === 3).includes(lamp as Lamp);
  const complete = a.items.every((it) => assign[it.id] !== undefined);
  useReadyCue(complete, canAct, st.attempts, speaking, props.say);
  useReadLabels(st, [...a.targets.flatMap(sayOf), ...a.items.flatMap(sayOf)], !canAct || st.attempts > 0 || selected !== null || Object.keys(assign).length > 0);
  useMissFocus(st, root, '[data-testid="item"].is-model:not([aria-disabled="true"])', '[data-testid="item"]:not([aria-disabled="true"])', '[data-testid="done"]:not([aria-disabled="true"])');
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setBack(Object.keys(parts).filter((id) => !parts[id]));
    setAssign((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => parts[k])));
    order.current = order.current.filter((id) => parts[id]);
    setSelected(null);
  });
  const place = (id: string, lamp: string, keyboard: boolean) => {
    if (!canAct || okLocked.includes(id) || (locked && !fits(id, lamp))) return;
    busy?.();
    setAssign((cur) => ({ ...cur, [id]: lamp }));
    order.current = [...order.current.filter((x) => x !== id), id];
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="item"]:not([aria-disabled="true"])', '[data-testid="done"]:not([aria-disabled="true"])'), 30);
  };
  const takeBack = (lamp: string) => {
    if (!canAct) return;
    const last = [...order.current].reverse().find((id) => assign[id] === lamp && !okLocked.includes(id));
    if (!last) return;
    busy?.();
    order.current = order.current.filter((x) => x !== last);
    setAssign((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
  };
  const undo = () => {
    const last = [...order.current].reverse().find((id) => assign[id] !== undefined && !okLocked.includes(id));
    if (last) takeBack(assign[last]!);
  };
  const drag = useDrag(canAct, (id, target) => {
    if (target?.startsWith("l:")) place(id, target.slice(2), false);
  }, busy);
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const free = a.items.filter((it) => assign[it.id] === undefined);
  const g = cardGrid(Math.max(1, a.items.length), pool.w, pool.h, 1.7, 8);
  // a short card shows its words only (they are spoken too): the picture never squeezes the words out of the card
  const noPic = g.ch < 100;
  const descId = descIdOf(ex.id);
  const lampLive = (l: string) => canAct && (selected ? !locked || fits(selected, l) : a.items.some((it) => assign[it.id] === l && !okLocked.includes(it.id)));
  const dragged = drag.drag ? a.items.find((o) => o.id === drag.drag!.id) : undefined;
  return (
    <div ref={root} className={`tb-board mode-sort lamps-${a.targets.length} ${celebrate ? "is-celebrating" : ""}`} data-testid="tb-board" data-mode="sort" onKeyDown={(e) => { if (e.key === "Backspace") { e.preventDefault(); undo(); } }}>
      <p className="sr-only" id={descId}>{ex.a11yDescription}</p>
      <div className="tb-lamps" role="group" aria-label="Lighthouse lamps" aria-describedby={descId}>
        {a.targets.map((t) => {
          const inside = a.items.filter((it) => assign[it.id] === t.id);
          const live = lampLive(t.id);
          const glow = locked && canAct && !!selected && fits(selected, t.id);
          return (
            <button
              key={t.id}
              type="button"
              className={`tb-lamp lamp-${t.id} ${drag.hot === `l:${t.id}` || (selected && live) ? "is-hot" : ""} ${glow ? "is-model" : ""}`}
              data-testid="target"
              data-value={t.id}
              data-tb-drop={`l:${t.id}`}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`Lamp: ${t.text}. ${inside.length ? `Cards here: ${inside.map((it) => `${it.text}${okLocked.includes(it.id) ? " (it fits)" : ""}`).join(" ")}` : "No cards yet."}${selected ? " Press to put the card here." : inside.length ? " Press to take the last card back." : ""}`}
              onClick={(e) => {
                if (drag.ignoreClick(e)) return;
                if (selected) place(selected, t.id, e.detail === 0);
                else takeBack(t.id);
              }}
            >
              <span className="tb-lamp-art" aria-hidden="true"><LampArt lamp={t.id as Lamp} lit={!!selected && live} /></span>
              <span className="tb-lamp-word" aria-hidden="true">{LAMP_TEXT[t.id as Lamp]}</span>
              <span className="tb-lamp-in" aria-hidden="true">
                {inside.map((it) => (
                  <span key={it.id} className={`tb-lamp-chip ${okLocked.includes(it.id) || celebrate ? "is-ok" : ""}`} data-testid="placed" data-value={it.id}>
                    <CardArt art={it.art} ex={ex} />{(okLocked.includes(it.id) || celebrate) && <i className="tb-chip-ok">✓</i>}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div ref={poolRef} className="tb-pool" role="group" aria-label="Problem cards" aria-describedby={descId} data-tb-idle="">
        {a.items.map((it) => {
          if (assign[it.id] !== undefined) return <span key={it.id} className="tb-pool-gap" style={{ width: g.cw, height: g.ch }} aria-hidden="true" />;
          const wasBack = back.includes(it.id) && st.attempts > 0;
          const live = canAct;
          const isModel = locked && canAct;
          return (
            <button
              key={it.id}
              type="button"
              className={`tb-item ${noPic ? "no-pic" : ""} ${selected === it.id ? "is-picked" : ""} ${wasBack ? "is-back" : ""} ${isModel ? "is-model" : ""} ${drag.drag?.id === it.id ? "is-dragging" : ""}`}
              style={{ width: g.cw, height: g.ch }}
              data-testid="item"
              data-value={it.id}
              aria-pressed={selected === it.id}
              aria-disabled={!live}
              tabIndex={live ? 0 : -1}
              aria-label={`${it.text}${wasBack ? " Try another lamp." : ""}${selected === it.id ? " Picked up. Now choose a lamp." : " Press to pick it up."}`}
              onPointerDown={(e) => live && drag.start(e, it.id)}
              onFocus={() => {
                if (performance.now() - lastNavKey < 600 && it.say && canAct) void audio.speak(it.say);
              }}
              onClick={(e) => {
                if (drag.ignoreClick(e) || !live) return;
                busy?.();
                const picking = selected !== it.id;
                setSelected(picking ? it.id : null);
                audio.play("pickup", { gain: 0.5 });
                if (picking && it.say) say(props, it.say);
                if (picking && e.detail === 0) window.setTimeout(() => focusSel(root.current, '[data-testid="target"]:not([aria-disabled="true"])'), 30);
              }}
            >
              <span className="tb-item-pic" aria-hidden="true"><CardArt art={it.art} ex={ex} /></span>
              <span className="tb-item-text" aria-hidden="true">{it.text}</span>
              {wasBack && <span className="tb-mark is-x" aria-hidden="true">✗</span>}
            </button>
          );
        })}
        {free.length === 0 && <span className="tb-pool-done" aria-hidden="true">{celebrate ? "" : "All placed!"}</span>}
      </div>
      <div className="tb-ready-cell">
        <button
          type="button"
          className={`done-btn tb-ready ${locked && complete && canAct ? "is-model" : ""} ${celebrate ? "is-right" : ""}`}
          data-testid="done"
          aria-label={`Ready! Check my lamps${locked && complete && canAct ? ", glowing: press this one" : ""}`}
          aria-disabled={!(canAct && complete)}
          tabIndex={canAct && complete ? 0 : -1}
          onClick={() => canAct && complete && props.act({ type: "SUBMIT", value: assign })}
        >
          <IconCheck />
          <span className="tb-ready-word">Ready!</span>
        </button>
      </div>
      <Ghost drag={drag.drag} w={90} h={70}>{dragged && <CardArt art={dragged.art} ex={ex} />}</Ghost>
    </div>
  );
}

/** The tray stays empty: every board answers on the board (Help Signal's Ready sits beside its lamps, so the tray's
 * height goes back to the board on short landscape screens). */
export function TwoSidesTray(_props: P) {
  return <div className="choice-tray placeholder tb-tray-empty" aria-hidden="true" />;
}
