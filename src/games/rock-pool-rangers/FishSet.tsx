import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { AnimalArt } from "./art";
import { CREATURES, animalOf, nameOf, type CreatureId } from "./generator";
import { fitGrid, focusSel, modelSlice, useAfterMiss, useCommon, usePublish, useSize } from "./shared";

/**
 * Is It a Fish? — find them all: tap every fish (fins, a tail, gills), then Ready (set). Picking says the animal's name.
 * First miss: right picks stay with a tick, the first wrong pick greys out. Second miss: the fish shine; Ready glows.
 * Once checked, the fish get a little swim (none under reduced motion).
 */
export function FishSetBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("Fishes needs a set answer");
  const { options, correct } = ex.answer;
  const { reducedMotion, canAct, celebrate, locked, tested } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [zoneRef, zone] = useSize<HTMLDivElement>();
  const grid = fitGrid(options.length, zone.w - 12, zone.h - 10, 0.95, 10, 170);
  const [picked, setPicked] = useState<string[]>([]);
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model ? [...modelSlice(correct, alongIndex, st.phase)] : picked;
  const act2 = canAct && !locked;
  useAfterMiss(st, (parts) => {
    const keep = Object.keys(parts).filter((id) => parts[id]);
    setOkLocked(keep);
    setPicked(keep);
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("rp-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="choice"]:not([aria-disabled="true"])');
    }, 40);
  });
  usePublish(ex.id, model ? model : picked.length ? picked : null);
  const isFish = (art: string | undefined) => !!(CREATURES as Record<string, { fish: boolean }>)[animalOf(art)]?.fish;
  const toggle = (id: string) => {
    if (!act2 || okLocked.includes(id) || st.eliminated.includes(id)) return;
    busy?.();
    const on = !picked.includes(id);
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    audio.play(on ? "tap" : "pickup", { gain: 0.5 });
    const say = options.find((o) => o.id === id)?.say;
    if (on && say) void audio.speak(say);
  };
  return (
    <div ref={rootRef} className={`rp-board mode-fishes ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode="fishes" data-tested={tested}>
      <div className="rp-cards" ref={zoneRef} data-rp-idle="">
        <div className="rp-cards-grid" role="group" aria-label="Sea animals: choose every fish" style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cw}px)` }}>
          {options.map((o, i) => {
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = okLocked.includes(o.id);
            const isShown = !!model && on;
            const state = ok ? ", checked: a fish" : out ? ", greyed out: not a fish" : isShown ? ", a fish" : on ? ", picked" : "";
            return (
              <button
                key={o.id}
                type="button"
                className={`rp-card rp-fish-card ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isShown ? "is-shown" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cw, height: grid.ch, animationDelay: `${i * 70}ms` }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || out || ok}
                tabIndex={act2 && !out && !ok ? 0 : -1}
                aria-label={`${nameOf(animalOf(o.art) as CreatureId)}${state}`}
                onClick={() => toggle(o.id)}
              >
                <span className={`rp-card-pic ${tested && isFish(o.art) ? "rp-swim" : ""}`}><AnimalArt art={o.art} /></span>
                <span className="rp-card-text" aria-hidden="true">{o.text}</span>
                {on && !ok && <span className="rp-pick-mark" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? "The fish have fins, a tail and gills." : picked.length ? `${picked.length} picked.` : ""}</p>
    </div>
  );
}
