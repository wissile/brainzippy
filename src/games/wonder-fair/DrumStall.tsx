import { useEffect, useRef, useState } from "react";
import { Zuzu } from "../../characters/Crew";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { ChimeArt, InstrumentArt, PartArt, PitchArt } from "./art";
import { ChoiceCards } from "./Cards";
import { INSTRUMENTS, INSTRUMENT_WORD, PITCH_WORDS, PITCH_THING, chimeLength, formOf, isTrayOption, parseInstrument, parsePitch, pitchQOf } from "./generator";
import { Ghost, fitGrid, focusSel, modelSlice, undoStore, useAfterMiss, useCommon, useDrag, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Drum & String Stall — sound is made by shaking (vibration), and pitch depends on how a thing is made. Everything is
 * visual, so the stall is fully playable muted: what is shaking has wiggle lines (and wobbles, unless motion is
 * reduced); pitch is shown by size, thickness, length and tightness, and once tested by notes drawn high or low.
 *  vibrate · which one is making a sound? (choice)
 *  source  · Zuzu plays: does the sound start in the shaking part or in Zuzu's ear? (choice)
 *  pitch   · which of two makes the higher / lower sound? (choice)
 *  chimes  · hang the chimes from the lowest sound (longest) to the highest (sequence; tap, drag or keyboard; Undo)
 */
export function SoundBoard(props: BoardProps) {
  const { st } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Drum Stall needs a choice answer");
  const form = formOf(ex);
  const { reducedMotion, celebrate, tested } = useCommon(st);
  // the tested pitch: play the two sounds, low then high (optional: everything is also drawn)
  const played = useRef(false);
  useEffect(() => {
    if (form !== "pitch" || !tested || played.current) return;
    played.current = true;
    audio.play("count", { rate: 0.7, gain: 0.5 });
    window.setTimeout(() => audio.play("count", { rate: 1.5, gain: 0.5 }), 420);
  }, [tested]); // eslint-disable-line react-hooks/exhaustive-deps
  const inst = INSTRUMENTS[ex.params?.inst ?? 0] ?? "drum";
  const q = pitchQOf(ex);
  // "They sound the same" (pitch) is answered in the tray
  const options = ex.answer.options.filter((o) => !isTrayOption(o.id));
  const describe = (o: (typeof options)[number]) => {
    if (form === "vibrate") {
      const p = parseInstrument(o.art);
      return `${p.big ? "Big" : "Small"} ${INSTRUMENT_WORD[p.kind]}, ${p.shaking ? "shaking, with wiggle lines" : "sitting still"}`;
    }
    if (form === "source") return o.id === "ear" ? "Zuzu's ear" : o.id === "hand" ? `Zuzu's hand, ${inst === "drum" ? "tapping the drum" : inst === "band" ? "plucking the band" : "holding the bell"}` : `The ${inst === "drum" ? "drum skin" : INSTRUMENT_WORD[inst]}, shaking`;
    const p = parsePitch(o.art);
    const thing = PITCH_THING[p.prop];
    return `${PITCH_WORDS[p.prop][p.rank]} ${thing}${p.hard ? ", plucked hard" : ""}${tested ? (p.rank === 0 ? ": higher sound" : ": lower sound") : ""}`;
  };
  const right = ex.answer.options.find((o) => o.id === (ex.answer.kind === "choice" ? ex.answer.correct : ""));
  return (
    <div className={`wf-board mode-sound mode-${form} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode={form} data-tested={tested}>
      {form === "source" && (
        <div className="wf-scene wf-source-scene" aria-hidden="true">
          <span className="wf-scene-zuzu"><Zuzu state="encouraging" size="100%" /></span>
          <span className="wf-scene-inst"><InstrumentArt art={`inst~${inst}~1~1`} /></span>
        </div>
      )}
      <ChoiceCards
        {...props}
        options={options}
        label={form === "vibrate" ? "Instruments at the Drum Stall" : form === "source" ? "Where does the sound start?" : `Which makes the ${q} sound?`}
        describe={describe}
        render={(o, t) => (form === "vibrate" ? <InstrumentArt art={o.art} /> : form === "source" ? <PartArt art={o.art} /> : <PitchArt art={o.art} notes={t} />)}
        aspect={0.92}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">
        {tested ? (form === "pitch" ? `Listen: the ${right?.text ?? ""} makes the ${q} sound.` : form === "source" ? "The sound starts where something shakes." : `The ${right?.text ?? ""} is shaking, so it makes the sound.`) : ""}
      </p>
    </div>
  );
}

export function ChimesBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "sequence") throw new Error("Chimes need a sequence answer");
  const { pieces, order } = ex.answer;
  const n = order.length;
  const { reducedMotion, speaking, canAct, celebrate, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [rackRef, rack] = useSize<HTMLDivElement>();
  const [poolRef, pool] = useSize<HTMLDivElement>();
  const slotGrid = fitGrid(n, rack.w - 16, rack.h - 30, 0.7, 10, 200);
  const slotCols = slotGrid.cols;
  const pieceGrid = fitGrid(pieces.length, pool.w - 16, pool.h - 12, 0.7, 10, 170);
  const [placed, setPlaced] = useState<(string | null)[]>(() => Array(n).fill(null));
  const [okLocked, setOkLocked] = useState<number[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const visible = modelSlice(order, alongIndex, st.phase);
  const shown: (string | null)[] = model ? order.map((id) => (visible.includes(id) ? id : null)) : placed;
  const act2 = canAct && !locked;
  const put = (id: string, at?: number, keyboard = false) => {
    if (!act2 || placed.includes(id)) return;
    const slot = at !== undefined && placed[at] === null ? at : placed.indexOf(null);
    if (slot < 0) return;
    busy?.();
    const next = placed.map((v, i) => (i === slot ? id : v));
    setPlaced(next);
    audio.play("count", { rate: 0.6 + (CHIME_RATE[chimeLength(pieces.find((p) => p.id === id)?.art)] ?? 0.4), gain: 0.5 });
    if (keyboard) window.setTimeout(() => focusSel(rootRef.current, '[data-testid="piece"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
  };
  const undo = () => {
    if (!act2) return;
    const last = placed.map((v, i) => (v && !okLocked.includes(i) ? i : -1)).filter((i) => i >= 0).pop();
    if (last === undefined) return;
    busy?.();
    setPlaced(placed.map((v, i) => (i === last ? null : v)));
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("slot:")) put(id, Number(target.slice(5)));
  }, busy);
  useAfterMiss(st, (parts) => {
    const keep = Array.from({ length: n }, (_, i) => i).filter((i) => parts[String(i)]);
    setOkLocked(keep);
    setPlaced((p) => p.map((v, i) => (keep.includes(i) ? v : null)));
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("wf-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="piece"]:not([aria-disabled="true"])');
    }, 40);
  });
  // the tray's Undo (beside Ready) takes the last chime back
  const canUndo = act2 && placed.some((v, i) => v && !okLocked.includes(i));
  const undoRef = useRef(undo);
  undoRef.current = undo;
  useEffect(() => {
    undoStore.set({ exId: ex.id, can: canUndo, run: () => undoRef.current() });
  }, [ex.id, canUndo]);
  useEffect(() => () => undoStore.set({ exId: "", can: false, run: () => undefined }), []);
  const complete = shown.every((v) => v !== null);
  usePublish(ex.id, model ? model : complete ? (placed as string[]) : null);
  useReadyCue(complete && !model && canAct, speaking);
  const dragged = drag ? pieces.find((p) => p.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`wf-board mode-chimes ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="chimes">
      <div className="wf-rack" ref={rackRef}>
        <div className="wf-rack-scale" aria-hidden="true"><span className="wf-low">low</span><svg viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M2 5 H94 M88 1 L96 5 L88 9" fill="none" stroke="currentColor" strokeWidth="2" /></svg><span className="wf-high">high</span></div>
        <div className="wf-slots" role="group" aria-label="Chime rack, from low sounds to high sounds" style={{ gridTemplateColumns: `repeat(${slotCols}, ${slotGrid.cw}px)` }}>
          {shown.map((id, i) => {
            const piece = pieces.find((p) => p.id === id);
            const isNext = !model && id === null && shown.indexOf(null) === i;
            return (
              <button
                key={i}
                type="button"
                className={`wf-slot ${id ? "is-filled" : ""} ${isNext ? "is-next" : ""} ${hot === `slot:${i}` ? "hot" : ""} ${okLocked.includes(i) ? "is-ok" : ""} ${model && id ? "is-shown" : ""} ${celebrate ? "is-right" : ""}`}
                style={{ width: slotGrid.cw, height: slotGrid.ch }}
                data-testid="slot"
                data-value={id ?? ""}
                data-wf-drop={`slot:${i}`}
                aria-disabled={!act2 || !id || okLocked.includes(i)}
                tabIndex={act2 && id && !okLocked.includes(i) ? 0 : -1}
                aria-label={`Space ${i + 1} of ${n}${i === 0 ? ", lowest sound" : i === n - 1 ? ", highest sound" : ""}: ${piece ? `${piece.text ?? "chime"}${okLocked.includes(i) ? ", checked: right" : ". Press to take it back"}` : "empty"}`}
                onClick={() => {
                  if (!act2 || !id || okLocked.includes(i)) return;
                  busy?.();
                  setPlaced(placed.map((v, k) => (k === i ? null : v)));
                }}
              >
                {piece && <ChimeArt art={piece.art} />}
              </button>
            );
          })}
        </div>
      </div>
      <div className="wf-pool" ref={poolRef} data-wf-idle="">
        <div className="wf-pieces" role="group" aria-label="Chimes to hang" style={{ gridTemplateColumns: `repeat(${pieceGrid.cols}, ${pieceGrid.cw}px)` }}>
          {pieces.map((p, i) => {
            const used = shown.includes(p.id);
            if (used) return <span key={p.id} className="wf-slot-ring" style={{ width: pieceGrid.cw, height: pieceGrid.ch }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && !placed.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={`wf-card wf-piece ${drag?.id === p.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: pieceGrid.cw, height: pieceGrid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="piece"
                data-value={p.id}
                aria-disabled={!act2}
                aria-label={`${p.text ?? "chime"}. Press to hang it in the next space`}
                onPointerDown={(e) => start(e, p.id)}
                onClick={(e) => {
                  if (ignoreClick(e)) return;
                  put(p.id, undefined, e.detail === 0);
                }}
              >
                <ChimeArt art={p.art} />
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{shown.map((id, i) => `Space ${i + 1}: ${pieces.find((p) => p.id === id)?.text ?? "empty"}.`).join(" ")}</p>
      <Ghost drag={drag} w={pieceGrid.cw} h={pieceGrid.ch}>{dragged && <ChimeArt art={dragged.art} />}</Ghost>
    </div>
  );
}
/** Longer chimes sound lower: a playback-rate offset per length (optional sound; the length is what matters). */
const CHIME_RATE: Record<number, number> = { 100: 0.1, 82: 0.35, 74: 0.45, 64: 0.65, 50: 0.95, 46: 1.05 };
