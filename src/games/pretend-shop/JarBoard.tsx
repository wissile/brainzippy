import { useEffect, useState } from "react";
import type { BoardProps } from "../../game/boards";
import { CoinArt } from "./art";
import { jarOf } from "./generator";
import { NumberFace, Pick, useMissFocus } from "./parts";
import { gridFor, useCommon, useFocusOnLoad, useSize } from "./shared";

/**
 * Saving Jar: Budge's jar has m penny spaces with a star at the top; f already hold a penny (from the bottom up), the
 * empty ones are dotted circles. "Budge saves one penny each day. How many more days until the jar is full?" Three
 * number cards (numeral and dots).
 *  - second miss (model): Puff touches each empty space in turn, counting aloud (a number appears in it); the card glows
 *  - right answer: the jar fills one penny a day, a sun for each day beside it; reduced motion: it is full at once
 */
export function JarBoard({ st, act, alongIndex, say }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "number" || !ex.answer.choices) throw new Error("jar needs number cards");
  const choices = ex.answer.choices;
  const { m, f } = jarOf(ex);
  const empty = m - f;
  const { reducedMotion, celebrate } = useCommon(st);
  const root = useMissFocus(st);
  useFocusOnLoad(st, () => root.current, '[data-testid="choice"]');
  const [cardsRef, cards] = useSize<HTMLDivElement>();
  const cardGrid = gridFor(3, cards.w - 16, cards.h - 16, 150, 12);
  const modelling = st.model !== null;
  const counting = modelling && st.phase === "feedback";
  // after a right answer the empty spaces fill one per day (one every 0.6 s)
  const [days, setDays] = useState(0);
  useEffect(() => {
    if (!celebrate) {
      setDays(0);
      return;
    }
    const still = reducedMotion || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (still) {
      setDays(empty);
      return;
    }
    let d = 0;
    const t = window.setInterval(() => {
      d += 1;
      setDays(d);
      if (d >= empty) window.clearInterval(t);
    }, 600);
    return () => window.clearInterval(t);
  }, [celebrate, empty, reducedMotion]);
  // spaces from the top of the jar down (the bottom f are full)
  const spaces = Array.from({ length: m }, (_, i) => m - 1 - i);
  return (
    <div ref={root} className={`ps-board mode-jar ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="ps-board" data-mode="jar" data-days={days}>
      <div className="ps-scene ps-jar-scene" data-ps-idle="">
        <div className="ps-jar" data-testid="jar" data-m={m} data-f={f} aria-hidden="true">
          <span className="ps-jar-lid"><svg viewBox="0 0 40 40"><path d="M20 4 L25 15 L37 16 L28 24 L31 36 L20 29 L9 36 L12 24 L3 16 L15 15 Z" fill="#FFD43B" stroke="#2B2140" strokeWidth="3" strokeLinejoin="round" /></svg></span>
          <span className="ps-jar-glass">
            {spaces.map((s) => {
              const full = s < f;
              const filled = !full && s - f < days;
              const k = s - f; // 0 = the lowest empty space
              const touched = modelling && !full && (counting ? k <= alongIndex : true);
              return (
                <span key={s} className={`ps-jar-space ${full ? "is-full" : filled ? "is-filled" : "is-empty"} ${touched ? "is-touched" : ""}`} data-testid="space" data-full={full || filled ? "true" : "false"}>
                  {(full || filled) && <CoinArt coin="penny" />}
                  {touched && !filled && <span className="ps-count-badge">{k + 1}</span>}
                </span>
              );
            })}
          </span>
        </div>
        {/* the days appear only once answered (before, a row of empty suns would show the answer a second time) */}
        {celebrate && <div className="ps-days" aria-hidden="true">
          {Array.from({ length: empty }, (_, i) => (
            <span key={i} className={`ps-day ${i < days ? "is-done" : ""}`}>
              <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="9" fill={i < days ? "#FFD43B" : "none"} stroke="#2B2140" strokeWidth="3" strokeDasharray={i < days ? undefined : "3 3"} />{i < days && [0, 1, 2, 3, 4, 5, 6, 7].map((j) => { const a = (j / 8) * Math.PI * 2; return <line key={j} x1={20 + Math.cos(a) * 13} y1={20 + Math.sin(a) * 13} x2={20 + Math.cos(a) * 18} y2={20 + Math.sin(a) * 18} stroke="#2B2140" strokeWidth="2.5" strokeLinecap="round" />; })}</svg>
            </span>
          ))}
        </div>}
        <p className="sr-only" aria-live="polite">{celebrate ? `One penny a day: the jar is full after ${empty === 1 ? "1 day" : `${empty} days`}.` : ""}</p>
      </div>
      <div className="ps-bench ps-cards" ref={cardsRef}>
        <div className="ps-grid is-cards" style={{ gridTemplateColumns: `repeat(${cardGrid.cols}, ${cardGrid.cell}px)`, ["--card" as string]: `${cardGrid.cell}px` }} role="group" aria-label="How many more days? Number cards">
          {choices.map((c) => (
            <Pick key={c} st={st} act={act} id={c} className="ps-card" style={{ width: cardGrid.cell, height: cardGrid.cell }} label={`${c}. Choose ${c}`} modelOn={!counting} onHold={say ? () => void say(`number.${c}`) : undefined}>
              <NumberFace n={c} />
            </Pick>
          ))}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
    </div>
  );
}
