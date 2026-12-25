import { useEffect, useRef, useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import {
  BalanceBoard, DownBoard, FixBoard, FixnBoard, LiftBoard, PickBoard, PivotBoard, ProblemBoard, PulleyBoard, RampBoard, RopesBoard, RulesBoard,
  RulesSetBoard, SlideBoard, TestBoard, WeakBoard, WheelsBoard,
} from "./Boards";
import { GAME_OF, GAME_TITLE, SAME, formOf } from "./generator";
import { PieceIcon, PIECES } from "./pieces";
import { addPiece, buildStore, readyStore, useCommon, useMissFocus } from "./shared";
import "./playground-build.css";

/**
 * Brix's Playground Build play board. Above the board, a reserved strip (never over the board) carries the inner
 * game's sign and the new playground, one piece per solved item (a progress strip: it moves only when an item is
 * solved, so there is no timer). Below it, the form's own board.
 */
export function PlaygroundBoard(props: BoardProps) {
  const { st } = props;
  const progress = props.progress ?? { done: 0, total: 8 };
  const ex = st.exercise;
  const form = formOf(ex);
  const game = GAME_OF[form];
  const { celebrate } = useCommon(st);
  const build = useSyncExternalStore(buildStore.subscribe, buildStore.get, buildStore.get);
  // a new round starts with an empty lot (the store outlives rounds)
  useEffect(() => {
    if (progress.done === 0 && build.done > 0 && build.lastEx !== ex.id) buildStore.set({ done: 0, lastEx: "" });
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (celebrate) addPiece(ex.id);
  }, [celebrate, ex.id]);
  const done = Math.min(progress.total, build.done);
  return (
    <div className={`pg-wrap game-${game}`} data-game={game}>
      <div className="pg-strip" data-testid="pg-strip">
        <span className="pg-sign" aria-hidden="true">{GAME_TITLE[game]}</span>
        <span className="pg-pieces" data-testid="build-progress" data-done={done} aria-hidden="true">
          {PIECES.map((p, i) => (
            <span key={p} className={`pg-piece ${i < done ? "is-built" : ""}`}>{i < done ? <PieceIcon id={p} /> : null}</span>
          ))}
        </span>
        <span className="sr-only">{`New playground: ${done} of ${progress.total} pieces built.`}</span>
      </div>
      <div className="pg-stage-area">
        {form === "problem" ? <ProblemBoard {...props} />
          : form === "fixn" ? <FixnBoard {...props} />
          : form === "rules" ? <RulesBoard {...props} />
          : form === "rulesSet" ? <RulesSetBoard {...props} />
          : form === "pick" ? <PickBoard {...props} />
          : form === "test" ? <TestBoard {...props} />
          : form === "weak" ? <WeakBoard {...props} />
          : form === "down" ? <DownBoard {...props} />
          : form === "lift" ? <LiftBoard {...props} />
          : form === "pivot" ? <PivotBoard {...props} />
          : form === "balance" ? <BalanceBoard {...props} />
          : form === "ramp" ? <RampBoard {...props} />
          : form === "slide" ? <SlideBoard {...props} />
          : form === "pulley" ? <PulleyBoard {...props} />
          : form === "ropes" ? <RopesBoard {...props} />
          : form === "wheels" ? <WheelsBoard {...props} />
          : <FixBoard {...props} />}
      </div>
    </div>
  );
}

/** "They did the same" (Plan Picker · test): a third answer in the tray, so a first miss still leaves a real choice. */
function SameOption({ st, act }: BoardProps) {
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const out = st.eliminated.includes(SAME);
  const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === SAME;
  const isModel = st.model === SAME;
  const live = canAct && !out && (!locked || isModel);
  return (
    <div ref={root} className="choice-tray pg-same-tray">
      <button
        type="button"
        className={`choice pg-chip-btn pg-same ${out ? "is-out" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${celebrate && st.lastAnswer === SAME ? "is-right" : ""}`}
        data-testid="choice"
        data-value={SAME}
        aria-disabled={!live}
        tabIndex={live ? 0 : -1}
        aria-label={`They did the same${out ? ", greyed out" : isModel ? ", glowing: press this one" : ""}`}
        onClick={() => live && act({ type: "SUBMIT", value: SAME })}
      >
        <svg viewBox="0 0 64 40" className="pg-same-art" aria-hidden="true"><g fill="#2b2140"><rect x="12" y="10" width="40" height="7" rx="3.5" /><rect x="12" y="23" width="40" height="7" rx="3.5" /></g></svg>
        <span className="pg-chip-word">They did the same</span>
      </button>
    </div>
  );
}

/** The tray: Ready for "tap every rule", "They did the same" for the test comparison; else nothing. */
export function PlaygroundTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const form = formOf(ex);
  if (form === "test") return <SameOption {...props} />;
  if (form !== "rulesSet") return <div className="choice-tray placeholder pg-tray-empty" aria-hidden="true" />;
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const model = st.model !== null && st.phase === "answering";
  return (
    <div className="choice-tray">
      <button
        type="button"
        className={`done-btn pg-ready ${model ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={`Ready! Check my rules${model ? ", glowing: press this one" : ""}`}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="pg-ready-word">Ready!</span>
      </button>
    </div>
  );
}
