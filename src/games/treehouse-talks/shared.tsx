import { useEffect, useRef } from "react";
import { useApp } from "../../app/AppContext";
import { audio } from "../../audio/AudioEngine";
import { renderLine } from "../../audio/voiceLines";
import type { AnswerOption, AnswerValue, Exercise } from "../../engine/types";
import type { ExerciseState } from "../../engine/session";
import type { BoardProps } from "../../game/boards";
import { loadState } from "../../services/storage";
import { hintFor, modelLineFor, needLinesOf, sceneLineOf } from "./hints";
import { GAME_TITLE, MODES, MODE_SUB, type Mode, gameOf, modeOf } from "./logic";

/**
 * Shared pieces for the Treehouse Talks boards: the round store (forms solved, for the outro), the stage (tab, progress,
 * scene and panel), the one-column sentence cards, the check button, the persistent hint note, and the focus and
 * read-aloud helpers. Focus is moved only for keyboard users; a mouse or touch miss never steals focus.
 */
function store<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (v: T) => {
      value = v;
      subs.forEach((f) => f());
    },
    subscribe: (f: () => void) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}
/** Exercise ids solved this round, in order; `modes` are their forms (the outro names the newest kind). */
export const roundStore = store<{ ids: readonly string[]; modes: readonly Mode[] }>({ ids: [], modes: [] });
export const modeFromId = (id: string): Mode | null => {
  if (id === "tt-tutorial-pick") return "pick";
  const m = /^tt-([a-z]+)-/.exec(id)?.[1];
  return m && (MODES as readonly string[]).includes(m) ? (m as Mode) : null;
};
export const resetRound = () => roundStore.set({ ids: [], modes: [] });
function addSolved(id: string) {
  const s = roundStore.get();
  const m = modeFromId(id);
  if (s.ids.includes(id) || !m) return;
  roundStore.set({ ids: [...s.ids, id], modes: [...s.modes, m] });
}

/** Board state flags. */
export function flags(st: ExerciseState) {
  const canAct = st.phase === "answering";
  const fb = st.feedback;
  const solved = st.phase === "solved" || (st.phase === "feedback" && !!fb?.correct);
  const wrongNow = st.phase === "feedback" && fb?.correct === false;
  return { canAct, solved, wrongNow, hinted: st.hintStage >= 1, modelOn: st.hintStage === 2 };
}

export function useSubmit({ st, act, busy }: Pick<BoardProps, "st" | "act" | "busy">) {
  return (value: AnswerValue) => {
    if (st.phase !== "answering") return;
    busy?.();
    act({ type: "SUBMIT", value });
  };
}

/** The last input's modality and when a navigation key (Tab / arrows) was last pressed, kept across boards. */
let lastInputKeyboard = false;
let lastNavAt = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab" || e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow") || e.key === "Backspace") lastInputKeyboard = true;
    if (e.key === "Tab" || e.key.startsWith("Arrow")) lastNavAt = performance.now();
  }, true);
  window.addEventListener("pointerdown", () => { lastInputKeyboard = false; }, true);
}
export const isKeyboardUser = () => lastInputKeyboard;

const usable = (e: HTMLElement) => e.getAttribute("aria-disabled") !== "true" && e.tabIndex >= 0 && !e.closest('[aria-hidden="true"]') && e.getClientRects().length > 0;
/** Focus the first usable element matching one of `sels`, in order (keyboard users only). */
export const focusFirstSoon = (sels: readonly string[]) =>
  window.setTimeout(() => {
    if (!lastInputKeyboard) return;
    for (const s of sels) {
      const e = Array.from(document.querySelectorAll<HTMLElement>(s)).find(usable);
      if (e) return e.focus({ preventScroll: true });
    }
  }, 40);

/** After a miss (and at the model), a keyboard user's focus goes to a control worth pressing, never an inert one. */
export function useFocusAfterMiss(st: ExerciseState, selectors: readonly string[]) {
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const a = document.activeElement as HTMLElement | null;
    const lost = !a || a === document.body || !a.isConnected || a.getAttribute("aria-disabled") === "true" || a.tabIndex < 0;
    if (lost || st.hintStage === 2) focusFirstSoon(selectors);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A new board for a keyboard user: when focus has nowhere to be, it goes to the board's first usable control. */
function useFocusNewBoard(id: string) {
  useEffect(() => {
    let tries = 0;
    let t = 0;
    const tick = () => {
      const a = document.activeElement as HTMLElement | null;
      const lost = !a || a === document.body || !document.contains(a);
      if (!lastInputKeyboard || !lost || tries++ > 80) return;
      const board = document.querySelector('[data-testid="tt-board"]');
      const first = Array.from(board?.querySelectorAll<HTMLElement>("button") ?? []).find(usable);
      if (first) first.focus({ preventScroll: true });
      else t = window.setTimeout(tick, 150);
    };
    t = window.setTimeout(tick, 80);
    return () => window.clearTimeout(t);
  }, [id]);
}

/** One line to read: its voice id and the option it belongs to (none = always read). */
export interface ReadItem { id?: string; line: string }

/**
 * Read-aloud: the scene is said when the board opens (the runner's prompt waits for it, BoardProps.say), and "Hear it
 * again" (the runner's replay) says the prompt, then the scene, the needs and the cards still in play. Never blocks:
 * play goes on while anything is spoken, and everything spoken is captioned.
 */
export function useReadAloud(st: ExerciseState, say: BoardProps["say"], cards: readonly ReadItem[]) {
  const ex = st.exercise;
  const { speaking } = useApp();
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;
  const stRef = useRef(st);
  stRef.current = st;
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  useEffect(() => {
    void (say ? say(sceneLineOf(ex)) : audio.speak(sceneLineOf(ex)));
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let timer = 0;
    let gen = 0;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest?.('[data-testid="replay"]')) return;
      const mine = ++gen;
      window.clearInterval(timer);
      const started = Date.now();
      let quietSince = Date.now();
      timer = window.setInterval(() => {
        const s = stRef.current;
        if (gen !== mine || s.phase !== "answering" || s.exercise.id !== ex.id) return window.clearInterval(timer);
        if (speakingRef.current) quietSince = Date.now();
        if (Date.now() - started < 700 || Date.now() - quietSince < 500) return;
        window.clearInterval(timer);
        void (async () => {
          const live = [{ line: sceneLineOf(ex) }, ...needLinesOf(ex).map((line) => ({ line })), ...cardsRef.current.filter((c) => !c.id || !stRef.current.eliminated.includes(c.id))];
          for (const l of live) {
            if (gen !== mine || stRef.current.phase !== "answering") return;
            await audio.speak(l.line, { kind: ex.objectKind });
          }
        })();
      }, 100);
    };
    document.addEventListener("click", onClick);
    return () => {
      gen++;
      window.clearInterval(timer);
      document.removeEventListener("click", onClick);
    };
  }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A card is read when a keyboard user moves onto it (Tab or arrows), never on a programmatic focus. */
export const speakOnNav = (say: BoardProps["say"], line: string | undefined) => () => {
  if (!line || performance.now() - lastNavAt > 700) return;
  void (say ? say(line) : audio.speak(line));
};

/** Council progress: one plank per solved case this round (a progress strip, never a timer). */
function Progress({ progress }: { progress: BoardProps["progress"] }) {
  const pr = progress ?? { done: 0, total: 8 };
  const done = Math.min(pr.total, pr.done);
  return (
    <span className="tt-badge" data-testid="tt-status" role="img" aria-label={`Treehouse Council: ${done} of ${pr.total} cases done this round`}>
      <span className="tt-badge-dots" aria-hidden="true">
        {Array.from({ length: pr.total }, (_, i) => <span key={i} className={`tt-badge-dot ${i < done ? "is-on" : ""}`}>{i < done ? "✓" : ""}</span>)}
      </span>
      <span className="tt-badge-text" aria-hidden="true">{`${done}/${pr.total} cases`}</span>
    </span>
  );
}

/** Keeps the round store true: reset at a round's first case, seeded from the saved round after a reload. */
function useRoundStore(st: ExerciseState, progress: BoardProps["progress"]) {
  const done = progress?.done ?? 0;
  useEffect(() => {
    if (done === 0) return resetRound();
    if (roundStore.get().ids.length === 0) {
      const results = loadState().round?.progression.results ?? [];
      for (const r of results) addSolved(r.exerciseId);
    }
  }, [st.exercise.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const solved = flags(st).solved;
  useEffect(() => {
    if (solved) addSolved(st.exercise.id);
  }, [solved, st.exercise.id]);
}

/** The persistent hint (after the first miss) and model note (second miss): the spoken line stays on the board. */
export function HintNote({ st, alt = false }: { st: ExerciseState; alt?: boolean }) {
  const f = flags(st);
  if (!f.hinted || f.solved) return null;
  const ex = st.exercise;
  const line = f.modelOn ? modelLineFor(ex) : hintFor(st);
  return <p className={`tt-note ${alt ? "tt-note-alt" : "tt-note-main"} ${f.modelOn ? "is-model-note" : ""}`} data-testid={f.modelOn ? "tt-model" : "tt-hint"}>{renderLine(line, { kind: ex.objectKind })}</p>;
}

/**
 * The stage. `foot` (the Check / Ready button) sits under the panel, or under the scene on short landscape screens, so
 * the panel keeps its height for the cards. The hint note is in the panel, or in the scene on short landscape screens
 * (one of the two copies is display:none, so it is read once).
 */
export function Stage({ st, progress, scene, panel, foot, layout = "choice" }: { st: ExerciseState; progress: BoardProps["progress"]; scene: React.ReactNode; panel: React.ReactNode; foot?: React.ReactNode; layout?: "choice" | "slots" | "sort" }) {
  const ex: Exercise = st.exercise;
  useFocusNewBoard(ex.id);
  useRoundStore(st, progress);
  const mode = modeOf(ex);
  const game = gameOf(ex);
  return (
    <div className={`tt-stage game-${game} mode-${mode} layout-${layout}`} data-testid="tt-board" data-mode={mode} data-game={game} data-stage={progress?.done ?? 0} data-hint={st.hintStage}>
      <div className="tt-tabrow">
        <div className={`tt-tab tab-${game}`}>
          <span className="tt-tab-dot" aria-hidden="true" />
          <span className="tt-tab-title">{GAME_TITLE[game]}</span>
          <span className="tt-tab-sub">{MODE_SUB[mode]}</span>
        </div>
        <Progress progress={progress} />
      </div>
      <div className="tt-layout">
        <section className="tt-scene" aria-label="The case">
          <p className="sr-only" data-testid="tt-a11y">{ex.a11yDescription}</p>
          {scene}
          <HintNote st={st} alt />
        </section>
        <section className="tt-panel" aria-label="Your answer">
          <HintNote st={st} />
          {panel}
        </section>
        {foot && <div className="tt-foot">{foot}</div>}
      </div>
    </div>
  );
}

/**
 * Sentence cards (choice): one column, wrapping, never truncated. Tap or Enter/Space chooses. A ruled-out card shows ✗
 * and a struck-through label and leaves the Tab order; the worked model glows every fitting card (box-shadow only, so
 * the focus outline stays visible under reduced motion too).
 */
export function SentenceCards({ st, act, busy, say, options, label }: Pick<BoardProps, "st" | "act" | "busy" | "say"> & { options: readonly AnswerOption[]; label: string }) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  useFocusAfterMiss(st, ['.tt-card.is-model', '.tt-card:not([aria-disabled="true"])']);
  const a = st.exercise.answer;
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  return (
    <div className={`tt-cards n-${options.length}`} role="group" aria-label={label} data-tt-idle="true">
      {options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && right.includes(o.id) && f.canAct;
        const ok = f.solved && picked;
        const inert = !f.canAct || out;
        const cls = ["tt-card", ok ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : ""].join(" ");
        const state = out ? " (not this one)" : ok ? " (chosen)" : isModel ? " (worked answer)" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={cls}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${label}: ${o.text}${state}`}
            aria-disabled={inert}
            tabIndex={inert ? -1 : undefined}
            onFocus={speakOnNav(say, o.say)}
            onClick={() => {
              if (inert) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="tt-card-mark" aria-hidden="true">{out ? "✗" : ok ? "✓" : isModel ? "▸" : ""}</span>
            <span className="tt-card-text">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CheckButton({ st, ready, onPress, label, text }: { st: ExerciseState; ready: boolean; onPress: () => void; label: string; text: string }) {
  const f = flags(st);
  const model = f.modelOn && f.canAct && ready;
  const inert = !f.canAct || !ready;
  return (
    <button
      type="button"
      className={`tt-check ${f.solved ? "is-right" : ""} ${f.wrongNow ? "is-wrong" : ""} ${model ? "is-model" : ""}`}
      data-testid="done"
      aria-label={`${label}${model ? " (worked answer)" : ""}`}
      aria-disabled={inert}
      tabIndex={inert ? -1 : undefined}
      onClick={() => {
        if (inert) return;
        audio.play("tap", { gain: 0.4 });
        onPress();
      }}
    >
      {text}
    </button>
  );
}
