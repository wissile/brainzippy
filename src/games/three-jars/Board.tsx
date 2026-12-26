import { useEffect, useRef, useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { CoinBody } from "./art";
import { BuyBoard, CountBoard, EnoughBoard, GoalBoard, MatchBoard, MoreBoard, MostBoard, SortBoard, SplitBoard, ValueBoard } from "./Boards";
import { GAME_OF, GAME_TITLE, formOf, goalKindOf, weeksText } from "./generator";
import { centsLine, fmt } from "./model";
import { addSaved, focusSel, readyStore, saveStore, useCommon, useMissFocus, useReadLabels, type ReadItem } from "./shared";
import "./three-jars.css";

/**
 * Budge's Three Jars play board. Above the board, a reserved strip (never over the board) carries the inner game's
 * sign and Bobbo's Save jar, which gets one coin per solved item (a progress strip: it moves only when an item is
 * solved, so there is no timer). Below it, the form's own board. A new board puts keyboard focus on its first usable
 * control (never on the body).
 */
export function ThreeJarsBoard(props: BoardProps) {
  const { st } = props;
  const progress = props.progress ?? { done: 0, total: 8 };
  const ex = st.exercise;
  const form = formOf(ex);
  const game = GAME_OF[form];
  const { celebrate } = useCommon(st);
  const saved = useSyncExternalStore(saveStore.subscribe, saveStore.get, saveStore.get);
  const root = useRef<HTMLDivElement>(null);
  // a new round starts with an empty Save jar (the store outlives rounds)
  useEffect(() => {
    if (progress.done === 0 && saved.done > 0 && saved.lastEx !== ex.id) saveStore.set({ done: 0, lastEx: "", forms: [] });
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (celebrate) addSaved(ex.id, form);
  }, [celebrate, ex.id, form]);
  // every new board focuses its first usable control for keyboard users (after the runner's own focus move)
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!document.documentElement.classList.contains("tj-kbd")) return;
      const a = document.activeElement as HTMLElement | null;
      const fine = a && a !== document.body && a.isConnected && a.closest(".play-screen") && a.getAttribute("aria-disabled") !== "true" && !a.closest(".game-top");
      if (fine) return;
      focusSel(root.current, '[data-testid="item"]:not([aria-disabled="true"])', '[data-testid="choice"]:not([aria-disabled="true"])', '[data-testid="touch"]:not([aria-disabled="true"])');
    }, 140);
    return () => window.clearTimeout(t);
  }, [ex.id]);
  const done = Math.min(progress.total, saved.done);
  return (
    <div ref={root} className={`tj-wrap game-${game}`} data-game={game}>
      <div className="tj-strip" data-testid="tj-strip">
        <span className="tj-sign" aria-hidden="true">{GAME_TITLE[game]}</span>
        <span className="tj-saved" data-testid="save-progress" data-done={done} aria-hidden="true">
          {Array.from({ length: progress.total }, (_, i) => (
            <span key={i} className={`tj-saved-slot ${i < done ? "is-in" : ""}`}>{i < done ? <svg viewBox="0 0 100 100"><CoinBody c={i % 2 ? 5 : 10} face="emblem" /></svg> : null}</span>
          ))}
        </span>
        <span className="sr-only">{`Bobbo's Save jar: ${done} of ${progress.total} coins saved this round.`}</span>
      </div>
      <div className="tj-stage-area">
        {form === "value" ? <ValueBoard {...props} />
          : form === "most" ? <MostBoard {...props} />
          : form === "match" ? <MatchBoard {...props} />
          : form === "same" || form === "mixed" ? <CountBoard {...props} />
          : form === "buy" ? <BuyBoard {...props} />
          : form === "enough" ? <EnoughBoard {...props} />
          : form === "more" ? <MoreBoard {...props} />
          : form === "sort" ? <SortBoard {...props} />
          : form === "halves" || form === "plan" ? <SplitBoard {...props} />
          : <GoalBoard {...props} />}
      </div>
    </div>
  );
}

/** Boards whose answer is built first (coins on cards, things in bags, coins in a jar) and checked with Ready. */
export const usesReady = (ex: BoardProps["st"]["exercise"]): boolean => ["match", "sort", "halves", "plan"].includes(formOf(ex));
/** Boards answered with an amount or a number of weeks, in the tray. */
const usesNumbers = (ex: BoardProps["st"]["exercise"]): boolean => ex.answer.kind === "number" && !!ex.answer.choices;

/** Amount (¢) or week cards in the tray: picture-free numerals with their unit, read aloud for pre-readers. */
function NumberTray({ st, act }: BoardProps) {
  const ex = st.exercise;
  const root = useRef<HTMLDivElement>(null);
  // after a first miss on a counting board the hint asks the child to touch the coins: focus goes to the first coin
  // (QA H3); with the model showing, to the glowing card
  const counting = formOf(ex) === "same" || formOf(ex) === "mixed";
  useMissFocus(st, root, '[data-testid="choice"].is-model', ...(counting ? ['[data-testid="touch"]:not([aria-disabled="true"])'] : []), '[data-testid="choice"]:not(.is-out)');
  const goal = formOf(ex) === "goal";
  const list = ex.answer.kind === "number" ? [...(ex.answer.choices ?? [])] : [];
  const sayOf = (c: number): ReadItem | null => {
    if (goal) return c === 1 ? { id: String(c), line: "tj.say.week1" } : { id: String(c), line: "tj.say.weeks", vars: { w: c } };
    const l = centsLine(c);
    return l ? { id: String(c), line: l.line, vars: l.vars } : null;
  };
  const reads = list.map(sayOf).filter((x): x is ReadItem => !!x);
  const { canAct, celebrate, locked } = useCommon(st);
  // the tray reads its cards like the boards do (eliminated / model keys are numbers: compare as strings)
  const stEl = { ...st, eliminated: st.eliminated.map(String), model: st.model === null ? null : String(st.model) } as BoardProps["st"];
  useReadLabels(stEl, reads, !canAct || st.attempts > 0);
  if (ex.answer.kind !== "number") return null;
  const value = ex.answer.value;
  const label = (c: number) => (goal ? String(c) : fmt(c));
  return (
    <div ref={root} className="choice-tray tj-numbers" role="group" aria-label={goal ? "How many weeks? Choose a card" : "How much? Choose an amount"} aria-describedby={`${ex.id}-d`}>
      {list.map((c) => {
        const out = st.eliminated.includes(c);
        const isModel = st.model === c && !celebrate;
        const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === c;
        const live = canAct && !out && (!locked || isModel);
        return (
          <button
            key={c}
            type="button"
            className={`choice tj-num ${out ? "is-out" : ""} ${isModel ? "is-model" : ""} ${isWrong ? "is-wrong" : ""} ${celebrate && c === value ? "is-right" : ""}`}
            data-testid="choice"
            data-value={c}
            aria-disabled={!live}
            tabIndex={live ? 0 : -1}
            aria-label={`${goal ? weeksText(c) : `${c === 100 ? "1 dollar" : `${c} ${c === 1 ? "cent" : "cents"}`}`}${out ? ", greyed out" : isModel ? ", glowing: press this one" : ""}`}
            onClick={() => live && act({ type: "SUBMIT", value: c })}
          >
            {out && <span className="tj-num-x" aria-hidden="true">✗</span>}
            <span className="tj-num-n">{label(c)}</span>
            {goal && <span className="tj-num-u">{c === 1 ? "week" : "weeks"}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The tray: Ready for the built answers, amount / week cards for numbers; else nothing (pick-ones answer on the board). */
export function ThreeJarsTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  if (usesNumbers(ex)) return <NumberTray {...props} />;
  if (!usesReady(ex)) return <div className="choice-tray placeholder tj-tray-empty" aria-hidden="true" />;
  // the split's worked model finishes on the glowing coin itself (no Ready)
  const split = formOf(ex) === "halves" || formOf(ex) === "plan";
  const value = ready.exId === ex.id ? ready.value : null;
  const model = st.model !== null && st.phase === "answering" && !split;
  const enabled = st.phase === "answering" && value !== null && (st.model === null || model);
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn tj-ready ${model ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={`Ready! Check my ${formOf(ex) === "sort" ? "bags" : formOf(ex) === "match" ? "coins" : "jar"}${model ? ", glowing: press this one" : ""}`}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="tj-ready-word">Ready!</span>
      </button>
    </div>
  );
}

export { goalKindOf };
