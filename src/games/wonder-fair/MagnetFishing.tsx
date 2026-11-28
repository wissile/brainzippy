import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { Magnet, ThingArt } from "./art";
import { ChoiceCards } from "./Cards";
import { THINGS, thingOf } from "./generator";
import { fitGrid, focusSel, modelSlice, useAfterMiss, useCommon, usePublish, useReadLabels, useReadyCue, useSize } from "./shared";

/**
 * Magnet Fishing — a magnet pulls things made of iron or steel; not every metal (aluminium, copper) and no wood,
 * plastic, glass or rubber. Things you can't tell apart by looking carry their material on a label. No coins.
 *  magnet  · three things: which one will the magnet pick up? (choice)
 *  fishing · tap every thing the magnet will pick up, then press Fish (set; the Fish button is in the tray)
 * Once tested, the magnet swings down and the iron and steel things hang from it.
 */
const isSteel = (art: string | undefined) => THINGS[thingOf(art)]?.cls === "steel";
const nameOf = (art: string | undefined) => THINGS[thingOf(art)]?.name ?? "thing";

function Pond({ art, lifted }: { art: string | undefined; lifted: boolean }) {
  return (
    <span className={`wf-fish ${lifted ? "is-lifted" : ""}`}>
      <span className="wf-fish-thing"><ThingArt art={art} /></span>
      {lifted && (
        <svg className="wf-fish-magnet" viewBox="0 0 60 60" aria-hidden="true"><path d="M30 0 V20" stroke="#2B2140" strokeWidth="3" /><Magnet x={30} y={40} s={0.7} /></svg>
      )}
    </span>
  );
}

/** The label line Dabble reads for a thing ("Steel nut."). */
export const thingLine = (art: string | undefined) => `wf.name.thing.${thingOf(art)}`;

export function MagnetBoard(props: BoardProps) {
  const { st } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Magnet needs a choice answer");
  const { reducedMotion, celebrate, tested, canAct } = useCommon(st);
  useReadLabels(ex.id, ex.answer.options.map((o) => thingLine(o.art)), !canAct || st.attempts > 0);
  return (
    <div className={`wf-board mode-magnet ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="magnet" data-tested={tested}>
      <ChoiceCards
        {...props}
        className="wf-pond"
        options={ex.answer.options}
        label="Things in the fishing pond"
        describe={(o) => `${nameOf(o.art)}${tested ? (isSteel(o.art) ? ": the magnet picks it up" : ": the magnet doesn't pull it") : ""}`}
        render={(o, t) => <Pond art={o.art} lifted={t && isSteel(o.art)} />}
        aspect={1.1}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? "Test: the magnet picks up the iron or steel thing." : ""}</p>
    </div>
  );
}

export function FishingBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("Fishing needs a set answer");
  const { options, correct } = ex.answer;
  const { reducedMotion, speaking, canAct, celebrate, locked, tested } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = fitGrid(options.length, zone.w - 12, zone.h - 10, 1.1, 10, 170);
  const [picked, setPicked] = useState<string[]>([]);
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model ? [...modelSlice(correct, alongIndex, st.phase)] : picked;
  const act2 = canAct && !locked;
  useReadLabels(ex.id, options.map((o) => thingLine(o.art)), !canAct || picked.length > 0 || st.attempts > 0);
  useAfterMiss(st, (parts) => {
    const keep = Object.keys(parts).filter((id) => parts[id]);
    setOkLocked(keep);
    setPicked(keep);
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("wf-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="choice"]:not([aria-disabled="true"])');
    }, 40);
  });
  usePublish(ex.id, model ? model : picked.length ? picked : null);
  useReadyCue(picked.length >= 2 && !model && canAct, speaking, "wf.fish");
  const toggle = (id: string) => {
    if (!act2 || okLocked.includes(id) || st.eliminated.includes(id)) return;
    busy?.();
    const on = !picked.includes(id);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    audio.play(on ? "tap" : "pickup", { gain: 0.5 });
    // say the label on picking (pre-readers can't read "steel" or "aluminium")
    if (on) void audio.speak(thingLine(options.find((o) => o.id === id)?.art));
  };
  return (
    <div ref={rootRef} className={`wf-board mode-fishing ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="fishing" data-tested={tested}>
      <div className="wf-cards wf-pond" ref={zoneRef} data-wf-idle="">
        <div className="wf-cards-grid" role="group" aria-label="Things in the fishing pond: choose every one the magnet will pick up" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = okLocked.includes(o.id);
            // in the model the iron and steel things are shown (lifted), but only Fish glows: it is the one to press
            const isShown = !!model && on;
            const lifted = (celebrate && on) || (!!model && on);
            const state = ok ? ", checked: right" : out ? ", greyed out: the magnet doesn't pull it" : isShown ? ", the magnet picks it up" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`wf-card wf-fish-card ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isShown ? "is-shown" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || out || ok}
                tabIndex={act2 && !out && !ok ? 0 : -1}
                aria-label={`${nameOf(o.art)}${state}`}
                onClick={() => toggle(o.id)}
              >
                <span className="wf-card-pic"><Pond art={o.art} lifted={lifted} /></span>
                <span className="wf-card-text" aria-hidden="true">{o.text}</span>
                {on && !lifted && <span className="wf-pick-mark" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? "Test: the magnet picks up the iron and steel things." : picked.length ? `${picked.length} picked.` : ""}</p>
    </div>
  );
}
