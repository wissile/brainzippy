import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { BeatDot, Firefly, FF } from "../art";
import { formOf, givenDance, patternOf, progOf, solutionDance, targetOf } from "../generator";
import { BEAT_SHORT, BEAT_WORD, BEATS, COUNT_MAX, COUNT_MIN, type Beat, type Dance, danceValue, readDance, runDance } from "../logic";
import { recordShow } from "../story";
import { ActionButton, Ghost, PatternStrip, RepeatCard, beatsLabel, focusSel, isKeyboard, optionState, useAfterMiss, useCommon, useDrag, useMissFocus, useRun } from "./shared";

const BEAT_MS = 340;
const glowOf = (b: Beat | null | undefined) => (b === "Y" ? FF.yellow : b === "G" ? FF.green : FF.yellow);

/**
 * Firefly Dance — the repeat editor (count · build · fix). The program is one `repeat n [body]`: the − / + buttons set
 * n; body slots take Yellow / Green / Dark blocks (tap a block: it goes into the chosen slot, or the first empty one;
 * tap a full slot: it empties and is chosen; drag a block onto a slot). Run plays the program beat by beat on the
 * firefly and under the cue card, then submits the run (+ the program) for checking. After a miss the beats that
 * differ from the cue card are ringed; the worked model fills in a program that works, step by step.
 */
export function DanceBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const form = formOf(ex) as "count" | "build" | "fix";
  const k = ex.params?.k ?? 2;
  const target = targetOf(ex);
  const sol = solutionDance(ex);
  const { reducedMotion, canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState<Dance>(() =>
    form === "count" ? { count: COUNT_MIN, body: sol.body } : form === "fix" ? (givenDance(ex) ?? sol) : { count: COUNT_MIN, body: Array.from({ length: k }, () => null) },
  );
  const [sel, setSel] = useState<number | null>(null);
  const [played, setPlayed] = useState<Beat[] | null>(null);
  const [marks, setMarks] = useState<boolean[] | null>(null);
  const run = useRun(reducedMotion);
  const model = locked ? readDance(st.model, k) : null;
  // during the worked model's steps: step 0 shows the count, step i the first i body blocks
  const modelShown = (m: Dance): Dance => (st.phase === "feedback" && alongIndex >= 0 ? { count: m.count, body: m.body.map((b, i) => (i < alongIndex ? b : null)) } : m);
  const shown = model ? modelShown(model) : prog;
  const editable = canAct && !locked && !run.running && form !== "count";
  const countable = canAct && !locked && !run.running;
  const filled = shown.body.some((b) => b !== null);

  useEffect(() => {
    if (celebrate) recordShow(target);
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps
  useAfterMiss(st, (parts) => {
    setMarks(target.map((_, i) => parts[`b${i}`] !== false));
    setSel(null);
  });
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])');
  const edited = () => {
    busy?.();
    setMarks(null);
    setPlayed(null);
  };
  const place = (i: number, b: Beat, keyboard = false) => {
    if (!editable) return;
    edited();
    setProg((p) => ({ ...p, body: p.body.map((x, j) => (j === i ? b : x)) }));
    audio.play("drop", { gain: 0.5 });
    const nextEmpty = prog.body.findIndex((x, j) => j !== i && x === null);
    setSel(nextEmpty >= 0 ? nextEmpty : null);
    if (keyboard) window.setTimeout(() => focusSel(root.current, `[data-testid="block"][data-value="${b}"]`), 0);
  };
  const addBlock = (b: Beat, keyboard: boolean) => {
    const i = sel ?? prog.body.findIndex((x) => x === null);
    if (i < 0) {
      void audio.speak("ff.idle.build");
      return;
    }
    place(i, b, keyboard);
  };
  const tapSlot = (i: number) => {
    if (!editable) return;
    edited();
    if (prog.body[i] !== null) {
      setProg((p) => ({ ...p, body: p.body.map((x, j) => (j === i ? null : x)) }));
      audio.play("pickup", { gain: 0.5 });
    }
    setSel(i);
  };
  const setCount = (n: number) => {
    if (!countable) return;
    edited();
    setProg((p) => ({ ...p, count: Math.max(COUNT_MIN, Math.min(COUNT_MAX, n)) }));
    audio.play("tap", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(editable, (id, to) => {
    if (to?.startsWith("slot:")) place(Number(to.slice(5)), id as Beat);
  }, busy);

  const doRun = () => {
    if (!canAct || run.running) return;
    busy?.();
    const p = model ?? prog;
    const out = runDance(p);
    setMarks(null);
    setPlayed(out);
    run.start(out.length, BEAT_MS, () => act({ type: "SUBMIT", value: danceValue(target, p) }), (i) => audio.play(out[i] === "D" ? "tap" : "count", { gain: out[i] === "D" ? 0.25 : 0.45 }));
  };
  // a right answer: keep the run on show (it already played); the model state shows the working program
  const now = run.running ? run.step : -1;
  const lit = run.running && now >= 0 && played?.[now] !== undefined && played[now] !== "D";
  const runText = played ? `Your firefly played: ${beatsLabel(run.running ? played.slice(0, now + 1) : played)}.` : "Your firefly hasn't played yet.";
  const titleWord = form === "fix" ? "Toggle's program has one bug" : "Your program";

  return (
    <div ref={root} className={`ff-split mode-dance ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-dance">
      <div className="ff-scene ff-dance-scene">
        <div className="ff-bigfly"><Firefly glow={glowOf(played?.[now])} lit={lit || (celebrate && !run.running)} /></div>
        <div className="ff-strips">
          <span className="ff-strip-label">Cue card</span>
          <PatternStrip beats={target} label={`Cue card: ${beatsLabel(target)}`} testId="cue" />
          <span className="ff-strip-label">Your firefly</span>
          <PatternStrip beats={played ?? []} length={Math.max(target.length, played?.length ?? 0)} upTo={run.running ? now : undefined} marks={marks ?? undefined} label={runText} testId="run" />
        </div>
      </div>
      <div className="ff-code">
        <span className="ff-code-title">{titleWord}</span>
        <div className={`ff-repeat ${model ? "is-model-prog" : ""}`} role="group" aria-label={`Repeat block: count ${shown.count}`}>
          <div className="ff-repeat-row">
            <span className="ff-kw">repeat</span>
            <button type="button" className="ff-step" data-testid="count-down" aria-label={`One less: repeat ${Math.max(COUNT_MIN, shown.count - 1)} times`} aria-disabled={!countable || shown.count <= COUNT_MIN} tabIndex={countable && shown.count > COUNT_MIN ? 0 : -1} onClick={() => setCount(prog.count - 1)}>−</button>
            <span className="ff-count" data-testid="count" aria-live="polite" aria-label={`Repeat count: ${shown.count}`}>{shown.count}</span>
            <button
              type="button"
              className="ff-step"
              data-testid="count-up"
              {...(ex.tutorial ? { "data-ff-tutorial": "" } : {})}
              {...(form === "count" ? { "data-ff-idle": "" } : {})}
              aria-label={`One more: repeat ${Math.min(COUNT_MAX, shown.count + 1)} times`}
              aria-disabled={!countable || shown.count >= COUNT_MAX}
              tabIndex={countable && shown.count < COUNT_MAX ? 0 : -1}
              onClick={() => setCount(prog.count + 1)}
            >+</button>
          </div>
          <div className="ff-body-row" style={{ "--k": k } as React.CSSProperties}>
            {shown.body.map((b, i) =>
              form === "count" ? (
                <span key={i} className={`ff-slot is-fixed beat-${b ?? "none"}`} data-testid="slot" data-value={b ?? ""} aria-label={`Body block ${i + 1}: ${b ? BEAT_WORD[b] : "empty"}`} role="img">
                  <BeatDot b={b} size={22} />
                  <span className="ff-slot-word">{b ? BEAT_SHORT[b] : ""}</span>
                </span>
              ) : (
                <button
                  key={i}
                  type="button"
                  className={`ff-slot beat-${b ?? "none"} ${sel === i && editable ? "is-sel" : ""} ${hot === `slot:${i}` ? "hot" : ""} ${model ? "is-shown" : ""}`}
                  data-testid="slot"
                  data-value={b ?? ""}
                  data-ff-drop={`slot:${i}`}
                  aria-pressed={sel === i && editable}
                  aria-disabled={!editable}
                  tabIndex={editable ? 0 : -1}
                  aria-label={`Body slot ${i + 1}: ${b ? BEAT_WORD[b] : "empty"}. ${b ? "Press to take it out" : "The next block goes here"}`}
                  onClick={(e) => !ignoreClick(e) && tapSlot(i)}
                >
                  <BeatDot b={b} size={22} />
                  <span className="ff-slot-word">{b ? BEAT_SHORT[b] : ""}</span>
                </button>
              ),
            )}
          </div>
        </div>
        {form !== "count" && (
          <div className="ff-palette" role="group" aria-label="Blocks">
            {BEATS.map((b, i) => (
              <button
                key={b}
                type="button"
                className={`ff-block-btn beat-${b} ${drag?.id === b ? "ghosted" : ""}`}
                data-testid="block"
                data-value={b}
                {...(i === 0 ? { "data-ff-idle": "" } : {})}
                aria-disabled={!editable}
                tabIndex={editable ? 0 : -1}
                aria-label={`${BEAT_WORD[b]} block: add it to the body`}
                onPointerDown={(e) => start(e, b)}
                onClick={(e) => !ignoreClick(e) && editable && addBlock(b, e.detail === 0 || isKeyboard())}
              >
                <BeatDot b={b} size={22} />
                <span>{BEAT_SHORT[b]}</span>
              </button>
            ))}
          </div>
        )}
        <div className="ff-actions">
          <ActionButton kind="run" enabled={canAct && !run.running && (filled || !!model)} glow={!!model && canAct} right={celebrate} onPress={doRun} />
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{`${runText}${marks ? ` ${marks.filter((m) => !m).length} beats differ from the cue card.` : ""}`}</p>
      <Ghost drag={drag}>{drag && <span className={`ff-block-btn beat-${drag.id}`}><BeatDot b={drag.id as Beat} size={22} /><span>{BEAT_SHORT[drag.id as Beat]}</span></span>}</Ghost>
    </div>
  );
}

/**
 * predict · a program → which pattern will it make? show (finale) · the cue card → which program makes it? Options are
 * pattern strips or program cards. After a right answer the firefly plays the program.
 */
export function PickDanceBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const form = formOf(ex);
  const { reducedMotion, canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const sol = solutionDance(ex);
  const target = runDance(sol);
  const run = useRun(reducedMotion);
  useMissFocus(st, root, '[data-testid="choice"]:not([aria-disabled="true"])');
  useEffect(() => {
    if (!celebrate) return;
    recordShow(target);
    run.start(target.length, 300, () => undefined);
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = ex.answer.kind === "choice" ? ex.answer.options : [];
  const now = run.step;
  const lit = celebrate && now >= 0 && target[now] !== "D";
  return (
    <div ref={root} className={`ff-split mode-pick ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-pick">
      <div className="ff-scene ff-dance-scene">
        <div className="ff-bigfly"><Firefly glow={glowOf(target[now])} lit={lit} /></div>
        <div className="ff-strips">
          {form === "predict" ? (
            <>
              <span className="ff-strip-label">Toggle's program</span>
              <RepeatCard d={sol} />
            </>
          ) : (
            <>
              <span className="ff-strip-label">Cue card</span>
              <PatternStrip beats={target} label={`Cue card: ${beatsLabel(target)}`} testId="cue" />
            </>
          )}
          {celebrate && (
            <>
              <span className="ff-strip-label">The firefly plays</span>
              <PatternStrip beats={target} upTo={run.running ? now : undefined} label={`The firefly plays: ${beatsLabel(target)}`} />
            </>
          )}
        </div>
      </div>
      <div className="ff-code ff-options" role="group" aria-label={form === "predict" ? "Light patterns" : "Programs"}>
        {options.map((o, i) => {
          const s = optionState(st, o.id, celebrate);
          return (
            <button
              key={o.id}
              type="button"
              className={`ff-option ${form === "predict" ? "is-pattern" : "is-program"} ${s.cls}`}
              data-testid="choice"
              data-value={o.id}
              {...(i === 0 ? { "data-ff-idle": "" } : {})}
              aria-disabled={!canAct || s.out}
              tabIndex={canAct && !s.out ? 0 : -1}
              aria-label={`${form === "predict" ? `Pattern: ${o.text}` : o.text}${s.out ? ", greyed out" : ""}${s.model ? ", this one" : ""}`}
              onClick={() => canAct && !s.out && act({ type: "SUBMIT", value: o.id })}
            >
              {form === "predict" ? <PatternStrip beats={patternOf(o.art)} label="" /> : <RepeatCard d={progOf(o.art)} compact />}
            </button>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
