import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { GuideBook, GuidePage } from "./art";
import { ChainBoard } from "./Chain";
import { FishSetBoard } from "./FishSet";
import { GAME_OF, GAME_TITLE, GUIDE_FACTS, GUIDE_IDS, SAME, formOf, nameOf, pageOf } from "./generator";
import { CompareBoard, KindsBoard, PickBoard } from "./Pick";
import { addPage, factAfter, guideStore, newRoundGuide, readyStore, undoStore, useCommon, useMissFocus } from "./shared";
import { SortBoard } from "./Sort";
import "./rock-pool-rangers.css";

/**
 * Ripple's Rock Pool Rangers play board: one rocky shore at low tide, five inner games and the Ranger's Promise.
 * Above the board, a reserved strip (never over the board) carries the inner game's sign, the tide line (a progress
 * bar: the sea creeps in one step per solved item; it never moves on its own, so there is no timer) and the field guide
 * (pages drawn this round). When an item is solved, its page pops up with a drawing and one fact.
 */
export function RangersBoard(props: BoardProps) {
  const { st } = props;
  const progress = props.progress ?? { done: 0, total: 8 };
  const ex = st.exercise;
  const form = formOf(ex);
  const game = GAME_OF[form];
  const { celebrate, reducedMotion } = useCommon(st);
  const guide = useSyncExternalStore(guideStore.subscribe, guideStore.get, guideStore.get);
  const page = pageOf(ex);
  const stageRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [corner, setCorner] = useState<Corner>("tr");
  // a new round starts with an empty guide (the tray outlives exercises; the store outlives rounds)
  useEffect(() => {
    if (progress.done === 0 && guideStore.get().pages.length > 0 && guideStore.get().lastEx !== ex.id) newRoundGuide();
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (celebrate) addPage(ex.id, page);
  }, [celebrate, ex.id, page]);
  // the pop-up goes to a corner where its speaker button covers no control on the board
  useLayoutEffect(() => {
    if (!celebrate) return;
    const stage = stageRef.current;
    const pop = popRef.current;
    if (!stage || !pop) return;
    setCorner(clearCorner(stage, pop));
  }, [celebrate, ex.id]);
  // after the praise (never during it): the speaker button, and the page for screen readers. The fact itself is read
  // aloud (and captioned) by the runner right after the praise when the page is new to this round; otherwise it is
  // announced here.
  const afterPraise = st.phase === "solved";
  const spoken = afterPraise && factAfter(progress.done, guide) === `rp.fact.${page}`;
  const done = Math.min(progress.total, progress.done);
  const sea = progress.total ? done / progress.total : 0;
  const pageTitle = page === "tide" ? "The tide" : capital(nameOf(page));
  return (
    <div className={`rp-wrap game-${game}`} data-game={game}>
      <div className="rp-strip" data-testid="rp-strip">
        <span className="rp-sign" aria-hidden="true">{GAME_TITLE[game]}</span>
        <span className="rp-tide" aria-hidden="true" data-testid="tide-line" data-sea={done}>
          <span className="rp-tide-sand" />
          <span className={`rp-tide-sea ${reducedMotion ? "still" : ""}`} style={{ width: `${10 + sea * 86}%` }} />
        </span>
        <span className="rp-guide" data-testid="field-guide" data-pages={guide.pages.length} data-collected={guide.all.length}>
          <GuideBook />
          <span className="rp-guide-n" aria-hidden="true">{guide.pages.length}</span>
          <span className="sr-only">{`Field guide: ${guide.pages.length} ${guide.pages.length === 1 ? "page" : "pages"} drawn this round, ${guide.all.length} of ${GUIDE_IDS.length} in your guide. Tide line: ${done} of ${progress.total}.`}</span>
        </span>
      </div>
      <div className="rp-stage-area" ref={stageRef}>
        {form === "shell" || form === "legs" || form === "promise" || form === "wet" ? <SortBoard {...props} />
          : form === "fishes" ? <FishSetBoard {...props} />
          : form === "chain" ? <ChainBoard {...props} />
          : form === "kinds" ? <KindsBoard {...props} />
          : form === "compare" ? <CompareBoard {...props} />
          : <PickBoard {...props} />}
        {celebrate && (
          <div ref={popRef} className={`rp-page-pop at-${corner} ${reducedMotion ? "still" : ""}`} data-testid="guide-page" data-page={page}>
            <span aria-hidden="true"><GuidePage id={page} name={pageTitle} fact={GUIDE_FACTS[page] ?? ""} /></span>
            <button
              type="button"
              className={`rp-page-say ${afterPraise ? "" : "is-waiting"}`}
              data-testid="page-say"
              aria-label={`Hear the ${pageTitle.toLowerCase()} fact again`}
              aria-disabled={!afterPraise}
              tabIndex={afterPraise ? 0 : -1}
              onClick={() => afterPraise && void audio.speak(`rp.fact.${page}`)}
            >
              <IconSpeaker />
            </button>
          </div>
        )}
        <p className="sr-only" aria-live="polite">{afterPraise ? `New field guide page: ${pageTitle}.${spoken ? "" : ` ${GUIDE_FACTS[page] ?? ""}`}` : ""}</p>
      </div>
    </div>
  );
}

type Corner = "tr" | "br" | "tl" | "bl" | "tc" | "bc";
const CORNERS: readonly Corner[] = ["tr", "br", "tl", "bl", "tc", "bc"];
/**
 * The first corner of the stage where the pop-up's speaker button covers no other control's centre (the cards stay
 * pressable where they are drawn). Pure geometry from the current layout.
 */
function clearCorner(stage: HTMLElement, pop: HTMLElement): Corner {
  const s = stage.getBoundingClientRect();
  const p = pop.getBoundingClientRect();
  const btn = pop.querySelector<HTMLElement>(".rp-page-say")?.getBoundingClientRect();
  if (!btn) return "tr";
  const dx = btn.left - p.left;
  const dy = btn.top - p.top;
  const centres = Array.from(stage.querySelectorAll<HTMLElement>("button")).filter((b) => !pop.contains(b)).map((b) => {
    const r = b.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2] as const;
  });
  const pad = 10;
  for (const c of CORNERS) {
    const left = c.endsWith("l") ? s.left + pad : c.endsWith("r") ? s.right - pad - p.width : s.left + (s.width - p.width) / 2;
    const top = c.startsWith("t") ? s.top + pad : s.bottom - pad - p.height;
    const bx = left + dx;
    const by = top + dy;
    if (!centres.some(([x, y]) => x >= bx - 4 && x <= bx + btn.width + 4 && y >= by - 4 && y <= by + btn.height + 4)) return c;
  }
  return "tr";
}
const IconSpeaker = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M8 18 H16 L27 9 V39 L16 30 H8 Z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
    <path d="M33 17 Q38 24 33 31 M38 12 Q46 24 38 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Inner games whose answer is built up first and then checked with the tray's Ready button. */
const BUILDS: readonly string[] = ["shell", "legs", "promise", "wet", "fishes", "chain"];
export const usesReady = (ex: BoardProps["st"]["exercise"]): boolean => BUILDS.includes(formOf(ex));

/** "The same" (two pools): a third answer, so a first miss still leaves a real choice. */
function SameOption({ st, act }: BoardProps) {
  const { canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const out = st.eliminated.includes(SAME);
  const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === SAME;
  const isModel = st.model === SAME;
  return (
    <div ref={root} className="choice-tray rp-same-tray">
      <button
        type="button"
        className={`choice rp-chip-btn rp-same ${out ? "is-out" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""} ${celebrate && st.lastAnswer === SAME ? "is-right" : ""}`}
        data-testid="choice"
        data-value={SAME}
        aria-disabled={!canAct || out}
        tabIndex={out ? -1 : 0}
        aria-label={`The same number of kinds${out ? ", greyed out" : isModel ? ", glowing: press this one" : ""}`}
        onClick={() => canAct && !out && act({ type: "SUBMIT", value: SAME })}
      >
        <svg viewBox="0 0 64 40" className="rp-same-art" aria-hidden="true"><g fill="#2b2140"><rect x="12" y="10" width="40" height="7" rx="3.5" /><rect x="12" y="23" width="40" height="7" rx="3.5" /></g></svg>
        <span className="rp-chip-word">The same</span>
      </button>
    </div>
  );
}

/** Pool Count numbers: picture-free numerals with dots (ages 5–8), in the tray. */
function NumberTray({ st, act }: BoardProps) {
  const ex = st.exercise;
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  if (ex.answer.kind !== "number") return null;
  const value = ex.answer.value;
  const { canAct, celebrate } = { canAct: st.phase === "answering", celebrate: st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct) };
  return (
    <div ref={root} className="choice-tray rp-numbers" role="group" aria-label="How many kinds? Choose a number">
      {(ex.answer.choices ?? []).map((c) => {
        const out = st.eliminated.includes(c);
        const isModel = st.model === c;
        const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === c;
        return (
          <button
            key={c}
            type="button"
            className={`choice rp-num ${out ? "is-out" : ""} ${isModel ? "is-model" : ""} ${isWrong ? "is-wrong" : ""} ${celebrate && c === value ? "is-right" : ""}`}
            data-testid="choice"
            data-value={c}
            aria-disabled={!canAct || out}
            tabIndex={out ? -1 : 0}
            aria-label={`${c} ${c === 1 ? "kind" : "kinds"}${out ? ", greyed out" : isModel ? ", glowing: press this one" : ""}`}
            onClick={() => canAct && !out && act({ type: "SUBMIT", value: c })}
          >
            <span className="numeral">{c}</span>
            <span className="rp-dots" aria-hidden="true">{Array.from({ length: c }, (_, i) => <i key={i} />)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The tray: Ready (+ Undo for the food chain), "The same" for two pools, numbers for Pool Count; else nothing. */
export function RangersTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const undo = useSyncExternalStore(undoStore.subscribe, undoStore.get, undoStore.get);
  const ex = st.exercise;
  const form = formOf(ex);
  if (form === "compare") return <SameOption {...props} />;
  if (form === "kinds") return <NumberTray {...props} />;
  if (!usesReady(ex)) return <div className="choice-tray placeholder rp-tray-empty" aria-hidden="true" />;
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const undoLive = form === "chain" && undo.exId === ex.id && undo.can;
  return (
    <div className="choice-tray">
      {form === "chain" && (
        <button
          type="button"
          className="rp-tool rp-undo"
          data-testid="undo"
          aria-disabled={!undoLive}
          tabIndex={undoLive ? 0 : -1}
          aria-label="Undo: take the last card back"
          onClick={() => undoLive && undo.run()}
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path d="M18 12 L8 22 L18 32" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M9 22 H30 Q40 22 40 31 Q40 40 30 40 H22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <button
        type="button"
        className={`done-btn rp-ready ${st.model !== null && st.phase === "answering" ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label="Ready! Check my work"
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="rp-ready-word">Ready!</span>
      </button>
    </div>
  );
}
