import { useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { GoerArt, OptionArt, WeatherScene } from "./art";
import { CLOTHES_NAME, GOER_NAME, PLACE_NAME, WEATHER_NAME, clothesOf, goerOf, modeOf, placeOf, weatherOf } from "./generator";
import { DressedBobbo, cap } from "./parts";
import { focusSoon, gridFor, useAfterMiss, useCommon, useFocusOnLoad, usePublish, useReadyCue, useSize } from "./shared";

/**
 * Tap-every-one inner games, then Ready (like a checklist):
 *  places:   an animal (or a fish, or a car) → tap every place it can go: land, water, sky (Land, Water, Sky)
 *  wardrobe: Bobbo in the weather → tap everything he needs (Weather Wardrobe)
 * A chosen picture gets a tick (never colour alone). After a miss the right picks stay (✓, checked) and the wrong one
 * is greyed out with a cross; the worked model lights the right ones one by one.
 */
const nameOf = (art: string | undefined) => ((art ?? "").startsWith("p~") ? PLACE_NAME[placeOf(art)] : CLOTHES_NAME[clothesOf(art)]);

export function SetBoard({ st, alongIndex, busy, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "set") throw new Error("set board needs a set answer");
  const { options, correct } = ex.answer;
  const mode = modeOf(ex);
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const [benchRef, bench] = useSize<HTMLDivElement>();
  const grid = gridFor(options.length, bench.w - 16, bench.h - 16, 170, 12);
  const [sel, setSel] = useState<string[]>([]);
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const lit = model ? (st.phase === "feedback" && alongIndex >= 0 ? correct.slice(0, alongIndex + 1) : st.phase === "feedback" ? [] : correct) : [];
  const shown = model ? lit : sel;
  const act2 = canAct && !locked;
  useAfterMiss(st, (parts) => {
    const ok = Object.keys(parts).filter((id) => parts[id]);
    setOkLocked(ok);
    setSel(ok);
    focusSoon(() => rootRef.current, '[data-testid="choice"]:not(.is-ok):not(.is-out)', '[data-testid="done"]');
  });
  usePublish(ex.id, model ? model : sel.length ? sel : null);
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="choice"]');
  // "tap every one": after a pause with no new picks, a cue that doesn't imply "done" (one pick may not be all of them)
  useReadyCue(sel.length > 0 && !model && canAct, speaking, say, { line: "pm.check.set", delayMs: 3500, key: sel.join() });
  const toggle = (id: string) => {
    if (!act2 || okLocked.includes(id) || st.eliminated.includes(id)) return;
    busy?.();
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    audio.play("pickup", { gain: 0.5 });
  };
  const g = mode === "places" ? goerOf(ex) : null;
  const w = mode === "wardrobe" ? weatherOf(ex) : null;
  const wearing = options.filter((o) => shown.includes(o.id) && !st.eliminated.includes(o.id)).map((o) => CLOTHES_NAME[clothesOf(o.art)]);
  const sceneLabel = g ? `${cap(/^[aeiou]/.test(GOER_NAME[g]) ? "an" : "a")} ${GOER_NAME[g]}.` : `The weather in the park is ${WEATHER_NAME[w!]}. ${wearing.length ? `Bobbo has ${wearing.join(" and ")} on.` : "Bobbo has nothing extra on yet."}`;
  return (
    <div ref={rootRef} className={`pm-board mode-pick mode-${mode} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pm-board" data-mode={mode}>
      <div className={`pm-scene ${w ? "pm-weatherbox" : ""}`} role="img" aria-label={sceneLabel} data-pm-idle="">
        {g ? (
          <span className="pm-subject" aria-hidden="true" data-testid="subject"><GoerArt g={g} /></span>
        ) : (
          <>
            <span className="pm-weather-bg" aria-hidden="true"><WeatherScene weather={w!} /></span>
            <span className="pm-weather-bobbo"><DressedBobbo wearing={options.filter((o) => shown.includes(o.id) && !st.eliminated.includes(o.id)).map((o) => clothesOf(o.art))} state={celebrate ? "celebrating" : wrong ? "retry" : "thinking"} /></span>
          </>
        )}
      </div>
      <div className="pm-bench" ref={benchRef}>
        <div className="pm-grid" role="group" aria-label={g ? `Places: choose every place the ${GOER_NAME[g]} can go` : "Things: choose every one Bobbo needs"} style={{ gridTemplateColumns: `repeat(${grid.cols}, ${grid.cell}px)` }}>
          {options.map((o) => {
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = okLocked.includes(o.id);
            const isModel = !!model && lit.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                className={`pm-pick pm-item ${on ? "is-on" : ""} ${out ? "is-out" : ""} ${ok ? "is-ok" : ""} ${isModel ? "is-model" : ""} ${celebrate && on ? "is-right" : ""}`}
                style={{ width: grid.cell, height: grid.cell }}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-disabled={!act2 || out || ok}
                tabIndex={out || ok || !act2 ? -1 : 0}
                aria-label={`${cap(nameOf(o.art))}${on ? ", chosen" : ""}${ok ? ", checked: it fits" : ""}${out ? ", tried already" : ""}${isModel ? ". This one glows" : ""}. ${on ? "Press to put it back" : "Press to choose it"}`}
                onClick={() => toggle(o.id)}
              >
                <OptionArt art={o.art} />
                {on && !out && !ok && <span className="pm-tick" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? "Yes! Every one fits." : `${sel.length} chosen.`}</p>
    </div>
  );
}
