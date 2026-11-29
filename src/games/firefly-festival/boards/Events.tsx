import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { FLY_GLOW, Firefly, HatIcon } from "../art";
import { evOf, flySeqOf, scriptsOf } from "../generator";
import { EV_TEXT, FLY_NAME, HATS, HAT_TEXT, type Ev, type Fly, type Hat, type Script, react, readWire, runShow, wireValue } from "../logic";
import { ActionButton, Ghost, focusSel, isKeyboard, optionState, useAfterMiss, useCommon, useDrag, useMissFocus, useRun } from "./shared";

/** Short hat words for tight screens (the hat shape and icon carry "when"). */
const HAT_SHORT: Record<Hat, string> = { start: "show starts", drum: "drum beats", moon: "moon tapped", tap: "me tapped" };
const evHat = (e: Ev): Hat => (e.startsWith("tap") ? "tap" : (e as Hat));

/** One firefly's script, as a block: its hat (event) on top, "light up" underneath. */
export function ScriptCard({ s, highlight = false }: { s: Script; highlight?: boolean }) {
  return (
    <span className={`ff-script ${highlight ? "is-running" : ""}`} aria-hidden="true">
      <span className={`ff-hat hat-${s.hat ?? "none"}`}><HatIcon hat={s.hat} size={24} /><span>{s.hat ? HAT_TEXT[s.hat] : "No hat"}</span></span>
      <span className="ff-script-do">light up</span>
    </span>
  );
}
function EventBanner({ ev, n }: { ev: Ev; n?: number }) {
  return (
    <span className="ff-event" aria-hidden="true" {...(n === undefined || n === 1 ? { "data-ff-idle": "" } : {})}>
      {n !== undefined && <b className="ff-event-n">{n}</b>}
      <HatIcon hat={evHat(ev)} size={26} />
      <span>{EV_TEXT(ev)}</span>
    </span>
  );
}

/** The fireflies in the night sky: they light up when their script runs (after a right answer, or during a show run). */
function FlySky({ flies, lit }: { flies: readonly Fly[]; lit: readonly Fly[] }) {
  return (
    <div className="ff-sky" aria-hidden="true">
      {flies.map((f) => (
        <span key={f} className="ff-sky-fly"><span className="ff-sky-pic"><Firefly glow={FLY_GLOW[f]} lit={lit.includes(f)} /></span>{f === "a" ? 1 : f === "b" ? 2 : 3}</span>
      ))}
    </div>
  );
}

/** listen · which fireflies light up when this happens? Tap each one (set), then Check. */
export function ListenBoard({ st, act, busy }: BoardProps) {
  const ex = st.exercise;
  const scripts = scriptsOf(ex);
  const ev = evOf(ex.params?.ev);
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [ok, setOk] = useState<string[]>([]);
  const model = locked && Array.isArray(st.model) ? (st.model as readonly string[]) : null;
  const shown = model ?? picked;
  useAfterMiss(st, (parts) => {
    const keep = picked.filter((id) => parts[id]);
    setOk(keep);
    setPicked(keep);
  });
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])', '[data-testid="choice"]:not([aria-disabled="true"])');
  const lit = celebrate ? react(scripts, ev) : [];
  const toggle = (id: string) => {
    if (!canAct || locked || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.5 });
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <div ref={root} className={`ff-split mode-listen ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-listen">
      <div className="ff-scene ff-events-scene">
        <span className="ff-strip-label">What happens</span>
        <EventBanner ev={ev} />
        <FlySky flies={scripts.map((s) => s.fly)} lit={lit} />
      </div>
      <div className="ff-code">
        <span className="ff-code-title">Scripts, top to bottom</span>
        <div className="ff-fly-rows" role="group" aria-label="Fireflies">
          {scripts.map((s) => {
            const out = st.eliminated.includes(s.fly);
            const on = shown.includes(s.fly);
            const st2 = optionState(st, s.fly, celebrate);
            return (
              <div key={s.fly} className="ff-fly-row">
                <button
                  type="button"
                  className={`ff-fly-btn ${on ? "is-picked" : ""} ${out ? "is-out" : ""} ${st2.model && st.phase === "answering" ? "is-model" : ""} ${ok.includes(s.fly) ? "is-ok" : ""}`}
                  data-testid="choice"
                  data-value={s.fly}
                      aria-pressed={on}
                  aria-disabled={!canAct || locked || out}
                  tabIndex={canAct && !locked && !out ? 0 : -1}
                  aria-label={`${FLY_NAME[s.fly]}, script: ${HAT_TEXT[s.hat!]}, light up.${on ? " Marked: lights up." : ""}${ok.includes(s.fly) ? " Checked: right." : ""}${out ? " Greyed out." : ""}`}
                  onClick={() => toggle(s.fly)}
                >
                  <span className="ff-fly-pic"><Firefly glow={FLY_GLOW[s.fly]} lit={lit.includes(s.fly) || (on && !celebrate)} /></span>
                  <span className="ff-fly-name">{FLY_NAME[s.fly]}</span>
                </button>
                <ScriptCard s={s} highlight={celebrate && lit.includes(s.fly)} />
              </div>
            );
          })}
        </div>
        <div className="ff-actions">
          <ActionButton kind="check" enabled={canAct && shown.length > 0} glow={!!model && canAct} right={celebrate} onPress={() => act({ type: "SUBMIT", value: [...shown] })} />
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? `${lit.map((f) => FLY_NAME[f]).join(" and ")} lit up.` : `${shown.length} marked.`}</p>
    </div>
  );
}

/** order · two things happen one after the other → in what order do the fireflies light? (choice) */
export function OrderBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const scripts = scriptsOf(ex);
  const e1 = evOf(ex.params?.e1);
  const e2 = evOf(ex.params?.e2);
  const { reducedMotion, canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const run = useRun(reducedMotion);
  useMissFocus(st, root, '[data-testid="choice"]:not([aria-disabled="true"])');
  useEffect(() => {
    if (celebrate) run.start(2, 650, () => undefined);
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps
  const shows = runShow(scripts, [e1, e2]);
  const litNow: Fly[] = celebrate ? (run.running ? (shows[run.step] ?? []) : [...(shows[0] ?? []), ...(shows[1] ?? [])]) : [];
  const options = ex.answer.kind === "choice" ? ex.answer.options : [];
  return (
    <div ref={root} className={`ff-split mode-order ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-order">
      <div className="ff-scene ff-events-scene">
        <span className="ff-strip-label">What happens, in order</span>
        <div className="ff-events-row">
          <EventBanner ev={e1} n={1} />
          <EventBanner ev={e2} n={2} />
        </div>
        <FlySky flies={scripts.map((s) => s.fly)} lit={litNow} />
        <div className="ff-fly-rows is-static">
          {scripts.map((s) => (
            <div key={s.fly} className="ff-fly-row">
              <span className="ff-fly-tag"><span className="ff-fly-pic"><Firefly glow={FLY_GLOW[s.fly]} lit={litNow.includes(s.fly)} /></span><span className="ff-fly-name">{FLY_NAME[s.fly]}</span></span>
              <ScriptCard s={s} />
            </div>
          ))}
        </div>
      </div>
      <div className="ff-code ff-options" role="group" aria-label="Orders">
        {options.map((o) => {
          const s = optionState(st, o.id, celebrate);
          return (
            <button
              key={o.id}
              type="button"
              className={`ff-option is-order ${s.cls}`}
              data-testid="choice"
              data-value={o.id}
              aria-disabled={!canAct || s.out}
              tabIndex={canAct && !s.out ? 0 : -1}
              aria-label={`${o.text}${s.out ? ", greyed out" : ""}${s.model ? ", this one" : ""}`}
              onClick={() => canAct && !s.out && act({ type: "SUBMIT", value: o.id })}
            >
              {flySeqOf(o.art).map((f, j) => (
                <span key={j} className="ff-seq-item">
                  {j > 0 && <span className="ff-seq-arrow" aria-hidden="true">→</span>}
                  <span className="ff-seq-fly" style={{ "--glow": FLY_GLOW[f] } as React.CSSProperties}>{f === "a" ? 1 : f === "b" ? 2 : 3}</span>
                </span>
              ))}
            </button>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}

/**
 * wire · the cue card lists what happens and who must light → give each firefly a hat (tap a hat, then a firefly; or
 * drag the hat onto it; a firefly's hat button with no hat picked takes its hat off). Run plays the cue card's events
 * one by one, the fireflies react, and the run is checked.
 */
export function WireBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const solution = scriptsOf(ex);
  const flies = solution.map((s) => s.fly);
  const events: Ev[] = Array.from({ length: ex.params?.ne ?? 0 }, (_, i) => evOf(ex.params?.[`e${i}`]));
  const { reducedMotion, canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [hats, setHats] = useState<Record<string, Hat | null>>(() => Object.fromEntries(flies.map((f) => [f, null])));
  const [held, setHeld] = useState<Hat | null>(null);
  const [marks, setMarks] = useState<Record<string, boolean> | null>(null);
  // every firefly that lit during the last run stays lit afterwards (also with reduced motion), until the hats change
  const [ranLit, setRanLit] = useState<Fly[] | null>(null);
  const run = useRun(reducedMotion);
  const model = locked ? readWire(st.model, flies) : null;
  const shownScripts: Script[] = model
    ? model.map((s, i) => (st.phase === "feedback" && alongIndex >= 0 && i > alongIndex ? { ...s, hat: null } : s))
    : flies.map((fly) => ({ fly, hat: hats[fly] ?? null }));
  const editable = canAct && !locked && !run.running;
  useAfterMiss(st, (parts) => {
    setMarks(Object.fromEntries(events.map((_, i) => [`s${i}`, parts[`s${i}`] !== false])));
    setHeld(null);
  });
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])');
  const put = (fly: string, h: Hat | null, keyboard = false) => {
    if (!editable) return;
    busy?.();
    setMarks(null);
    setRanLit(null);
    setHats((x) => ({ ...x, [fly]: h }));
    setHeld(null);
    audio.play(h ? "drop" : "pickup", { gain: 0.5 });
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="hat"]'), 0);
  };
  const { drag, hot, start, ignoreClick } = useDrag(editable, (id, to) => {
    if (to?.startsWith("fly:")) put(to.slice(4), id as Hat);
  }, busy);
  const doRun = () => {
    if (!canAct || run.running) return;
    busy?.();
    const scripts = model ?? shownScripts;
    setMarks(null);
    setRanLit([...new Set(runShow(scripts, events).flat())]);
    run.start(events.length, 800, () => act({ type: "SUBMIT", value: wireValue(scripts, events) }), () => audio.play("count", { gain: 0.45 }));
  };
  const showing: Script[] = model ?? shownScripts;
  const litNow: Fly[] = run.running && run.step >= 0 ? react(showing, events[run.step]!) : (ranLit ?? []);
  const anyHat = showing.some((s) => s.hat !== null);
  return (
    <div ref={root} className={`ff-split mode-wire ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-wire">
      <div className="ff-scene ff-events-scene">
        <span className="ff-strip-label">Cue card</span>
        <ol className="ff-cues" aria-label="Cue card">
          {events.map((e, i) => {
            const who = react(solution, e);
            const bad = marks?.[`s${i}`] === false;
            const ok = (marks && !bad) || celebrate;
            return (
              <li key={i} className={`ff-cue ${run.running && run.step === i ? "is-now" : ""} ${bad ? "is-bad" : ""} ${ok ? "is-ok" : ""}`}>
                <EventBanner ev={e} n={i + 1} />
                <span className="ff-cue-who">
                  <span aria-hidden="true">→</span>
                  {who.map((f) => <span key={f} className="ff-seq-fly is-small" style={{ "--glow": FLY_GLOW[f] } as React.CSSProperties} aria-hidden="true">{f === "a" ? 1 : f === "b" ? 2 : 3}</span>)}
                  <span className="sr-only">{who.map((f) => FLY_NAME[f]).join(" and ")}</span>
                  <span className="ff-cue-word">lights up</span>
                </span>
                <span className="sr-only">{bad ? " (this cue went wrong)" : ok ? " (this cue worked)" : ""}</span>
                {ok && <span className="ff-cue-mark" aria-hidden="true">✓</span>}
              </li>
            );
          })}
        </ol>
        <FlySky flies={flies} lit={litNow} />
      </div>
      <div className="ff-code">
        <span className="ff-code-title">Fireflies and their hats</span>
        <div className="ff-fly-rows" role="group" aria-label="Fireflies">
          {showing.map((s) => (
            <div key={s.fly} className="ff-fly-row">
              <span className="ff-fly-tag"><span className="ff-fly-pic"><Firefly glow={FLY_GLOW[s.fly]} lit={litNow.includes(s.fly)} /></span><span className="ff-fly-name">{FLY_NAME[s.fly]}</span></span>
              <button
                type="button"
                className={`ff-hat-slot hat-${s.hat ?? "none"} ${hot === `fly:${s.fly}` || (held && editable) ? "hot" : ""} ${model ? "is-shown" : ""}`}
                data-testid="hat-slot"
                data-value={s.fly}
                data-hat={s.hat ?? ""}
                data-ff-drop={`fly:${s.fly}`}
                  aria-disabled={!editable || (!held && !s.hat)}
                tabIndex={editable && (held || s.hat) ? 0 : -1}
                aria-label={`${FLY_NAME[s.fly]}'s hat: ${s.hat ? HAT_TEXT[s.hat] : "none"}.${held ? ` Press to give it ${HAT_TEXT[held]}` : s.hat ? " Press to take the hat off" : ""}`}
                onClick={(e) => !ignoreClick(e) && (held ? put(s.fly, held, e.detail === 0 || isKeyboard()) : s.hat && put(s.fly, null))}
              >
                <HatIcon hat={s.hat} size={26} />
                <span>{s.hat ? HAT_TEXT[s.hat] : "No hat yet"}</span>
              </button>
            </div>
          ))}
        </div>
        <div className="ff-palette is-hats" role="group" aria-label="Hats" data-ff-idle="">
          {HATS.map((h) => (
            <button
              key={h}
              type="button"
              className={`ff-hat-btn hat-${h} ${held === h ? "lifted" : ""} ${drag?.id === h ? "ghosted" : ""}`}
              data-testid="hat"
              data-value={h}
              aria-pressed={held === h}
              aria-disabled={!editable}
              tabIndex={editable ? 0 : -1}
              aria-label={held === h ? `${HAT_TEXT[h]}: picked up. Now choose a firefly` : `${HAT_TEXT[h]} hat. Press to pick it up`}
              onPointerDown={(e) => start(e, h)}
              onClick={(e) => {
                if (ignoreClick(e) || !editable) return;
                busy?.();
                audio.play("pickup", { gain: 0.5 });
                setHeld((x) => (x === h ? null : h));
                if (e.detail === 0 || isKeyboard()) window.setTimeout(() => focusSel(root.current, '[data-testid="hat-slot"]'), 0);
              }}
            >
              <HatIcon hat={h} size={24} />
              <span className="ff-hat-long">{HAT_TEXT[h]}</span>
              <span className="ff-hat-short" aria-hidden="true">{HAT_SHORT[h]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="ff-actions is-stage">
        <ActionButton kind="run" enabled={canAct && !run.running && (anyHat || !!model)} glow={!!model && canAct} right={celebrate} onPress={doRun} />
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{run.running && run.step >= 0 ? `${EV_TEXT(events[run.step]!)}: ${litNow.length ? litNow.map((f) => FLY_NAME[f]).join(" and ") : "nobody"} lights up.` : marks ? `${Object.values(marks).filter((m) => !m).length} cues went wrong.` : ""}</p>
      <Ghost drag={drag}>{drag && <span className="ff-hat-btn"><HatIcon hat={drag.id as Hat} size={24} /><span>{HAT_TEXT[drag.id as Hat]}</span></span>}</Ghost>
    </div>
  );
}
