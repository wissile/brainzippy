import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { ActArt, AnimalArt, BinArt } from "./art";
import { formOf } from "./generator";
import { Ghost, fitGrid, focusSel, modelSlice, useAfterMiss, useCommon, useDrag, usePublish, useReadLabels, useReadyCue, useSize } from "./shared";

/**
 * Sorting cards onto pages or into boxes (match item → target), used by:
 *  shell   (Field Guide Sort) · animals → Shell / No shell
 *  legs    (Field Guide Sort) · animals → Legs / Arms / Neither
 *  promise (Ranger's Promise)  · shore actions → Do / Don't
 *  wet     (Tide Clock match)  · animals → their own ways of staying wet
 * Drag a card onto a page, or tap the card then the page (keyboard: Enter, Enter). Tapping a page with nothing picked
 * up takes its last card back. Ready checks. First miss: right cards stay with a tick, wrong ones jump back. Second miss:
 * every card is put on its page for the child, one by one (Ripple names each one), and Ready glows. Picking a card says
 * its name. Cards are never shown without their picture: when they can't all fit with a picture of at least ~40 px,
 * they wait in a deck and only the next one is shown. Placed cards inside a page wrap into rows and use its height.
 */
export function SortBoard({ st, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "match") throw new Error("Sorting needs a match answer");
  const { items, targets } = ex.answer;
  const form = formOf(ex);
  const promise = form === "promise";
  /** Pages / boxes that carry words (the promise's Do / Don't, the ways of staying wet). */
  const wordy = promise || form === "wet";
  const { reducedMotion, speaking, canAct, celebrate, wrong, locked } = useCommon(st);
  const rootRef = useRef<HTMLDivElement>(null);
  const nextFocus = useRef(0);
  useEffect(() => () => window.clearTimeout(nextFocus.current), []);
  const [binsRef, binsBox] = useSize<HTMLDivElement>();
  const [poolRef, poolBox] = useSize<HTMLDivElement>();
  const cardAspect = promise ? 1.3 : 1;
  const binW = Math.max(64, Math.min(wordy ? 300 : 240, Math.floor((binsBox.w - 12 - 10 * (targets.length - 1)) / targets.length)));
  const binGrid = { cols: targets.length, cw: binW, ch: Math.max(64, Math.min(200, Math.floor(binsBox.h - 10))) };
  const allGrid = fitGrid(items.length, poolBox.w - 12, poolBox.h - 10, cardAspect, 10, promise ? 170 : 150, 0);
  // cards always show their picture: a card needs room for a picture of about 40 px plus its words (two lines on a
  // promise card). When every card can't get that, the cards wait in a deck and only the next one is shown (with how
  // many are left), so nothing is ever off screen or words-only.
  const needH = promise ? 118 : 84;
  const deck = allGrid.ch < needH || allGrid.cw < (promise ? 120 : 64);
  const cardGrid = deck ? fitGrid(1, poolBox.w - 40, poolBox.h - 14, promise ? 1.7 : 1, 10, 170) : fitGrid(items.length, poolBox.w - 12, poolBox.h - 10, cardAspect, 10, promise ? 170 : 150);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [okLocked, setOkLocked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const model = st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown: Record<string, string> = model ? Object.fromEntries(modelSlice(items.map((it) => it.id), alongIndex, st.phase).map((id) => [id, model[id]!])) : assign;
  const act2 = canAct && !locked;
  // pre-readers: Ripple reads the page (box) names, and the promise cards' words, once the prompt and Dabble's
  // explanation are over; any press stops the reading
  useReadLabels(ex.id, [...targets.flatMap((t) => (t.say ? [t.say] : [])), ...(promise ? items.flatMap((it) => (it.say ? [it.say] : [])) : [])], !canAct || selected !== null || Object.keys(assign).length > 0 || st.attempts > 0);
  // the worked model names each card as it goes to its page (the animal; on the promise, "Do." / "Don't.")
  const modelSaid = useRef(-1);
  useEffect(() => {
    if (!model || st.phase !== "feedback" || alongIndex < 0 || alongIndex === modelSaid.current) return;
    modelSaid.current = alongIndex;
    const it = items[alongIndex];
    const line = promise ? targets.find((t) => t.id === model[it?.id ?? ""])?.say : it?.say;
    if (line) void audio.speak(line);
  }, [alongIndex, st.phase, !!model]); // eslint-disable-line react-hooks/exhaustive-deps
  const nameOfItem = (id: string) => items.find((it) => it.id === id)?.text ?? "card";
  const binName = (t: (typeof targets)[number]) => t.text ?? t.id;

  const place = (id: string, bin: string, keyboard = false) => {
    if (!act2 || okLocked.includes(id)) return;
    busy?.();
    setAssign((a) => ({ ...a, [id]: bin }));
    setSelected(null);
    audio.play("drop", { gain: 0.6 });
    if (keyboard) {
      window.clearTimeout(nextFocus.current);
      nextFocus.current = window.setTimeout(() => focusSel(rootRef.current, '[data-testid="card"]:not([aria-disabled="true"])', '[data-testid="done"]'), 0);
    }
  };
  const takeBack = (bin: string) => {
    if (!act2) return;
    const last = Object.keys(assign).filter((id) => assign[id] === bin && !okLocked.includes(id)).pop();
    if (!last) return;
    busy?.();
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => k !== last)));
    audio.play("pickup", { gain: 0.5 });
  };
  const { drag, hot, start, ignoreClick } = useDrag(act2, (id, target) => {
    if (target?.startsWith("bin:")) place(id, target.slice(4));
  }, busy);
  useAfterMiss(st, (parts) => {
    setOkLocked(Object.keys(parts).filter((id) => parts[id]));
    setAssign((a) => Object.fromEntries(Object.entries(a).filter(([k]) => parts[k])));
    setSelected(null);
    window.setTimeout(() => {
      if (document.documentElement.classList.contains("rp-kbd")) focusSel(rootRef.current, '[data-testid="done"].is-model', '[data-testid="card"]:not([aria-disabled="true"])');
    }, 40);
  });
  const complete = items.every((it) => shown[it.id] !== undefined);
  usePublish(ex.id, model ? model : complete ? assign : null);
  useReadyCue(complete && !model && canAct, speaking);
  const firstFree = items.find((it) => shown[it.id] === undefined)?.id;
  const left = items.filter((it) => shown[it.id] === undefined).length;
  const dragged = drag ? items.find((o) => o.id === drag.id) : undefined;
  return (
    <div ref={rootRef} className={`rp-board mode-sort mode-${form} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`} data-testid="rp-board" data-mode={form}>
      <div className="rp-bins" ref={binsRef}>
        <div className="rp-bins-grid" role="group" aria-label={promise ? "Do and Don't boxes" : form === "wet" ? "Ways to stay wet" : "Field guide pages"} style={{ gridTemplateColumns: `repeat(${binGrid.cols}, ${binGrid.cw}px)` }}>
          {targets.map((t) => {
            const inside = items.filter((it) => shown[it.id] === t.id);
            const live = selected || inside.some((it) => !okLocked.includes(it.id));
            const contents = inside.length ? inside.map((it) => `${nameOfItem(it.id)}${okLocked.includes(it.id) ? " (checked: right)" : ""}`).join(", ") : "empty";
            const action = selected ? "Press to put the card here" : inside.length ? "Press to take the last card back" : "";
            return (
              <button
                key={t.id}
                type="button"
                className={`rp-bin bin-${t.id} ${hot === `bin:${t.id}` || (selected && !locked) ? "hot" : ""} ${celebrate ? "is-right" : ""}`}
                style={{ width: binGrid.cw, height: binGrid.ch }}
                data-testid="bin"
                data-value={t.id}
                data-rp-drop={`bin:${t.id}`}
                aria-disabled={!act2 || !live}
                tabIndex={act2 && live ? 0 : -1}
                aria-label={`${binName(t)}${promise ? " box" : form === "wet" ? "" : " page"}: ${contents}.${action ? ` ${action}.` : ""}`}
                onClick={(e) => {
                  if (ignoreClick(e)) return;
                  if (selected) place(selected, t.id, e.detail === 0);
                  else takeBack(t.id);
                }}
              >
                <span className={`rp-bin-head ${wordy ? "is-wordy" : ""}`} aria-hidden="true">
                  <BinArt id={t.id} />
                  <span className="rp-bin-word">{binName(t)}</span>
                </span>
                <BinChips n={inside.length} aspect={promise ? 1.33 : 1}>
                  {(chip) => inside.map((it) => (
                    <span key={it.id} className={`rp-chip ${promise ? "is-wide" : ""} ${okLocked.includes(it.id) ? "is-ok" : ""} ${model ? "is-model" : ""}`} style={{ width: chip.w, height: chip.h }} data-testid="placed" data-value={it.id}>
                      <Pic promise={promise} art={it.art} />
                    </span>
                  ))}
                </BinChips>
              </button>
            );
          })}
        </div>
      </div>
      <div className="rp-pool" ref={poolRef}>
        <div className="rp-pool-grid" role="group" aria-label={promise ? "Cards to sort" : "Animal cards to sort"} style={{ gridTemplateColumns: `repeat(${cardGrid.cols}, ${cardGrid.cw}px)` }}>
          {items.map((it, i) => {
            if (deck && it.id !== firstFree) return null;
            if (shown[it.id] !== undefined) return <span key={it.id} className="rp-slot-ring" style={{ width: cardGrid.cw, height: cardGrid.ch }} aria-hidden="true" />;
            const back = st.hintStage >= 1 && st.check?.parts?.[it.id] === false;
            return (
              <button
                key={it.id}
                type="button"
                className={`rp-card rp-sort-card ${promise ? "is-promise" : ""} ${deck ? "is-deck" : ""} ${selected === it.id ? "lifted" : ""} ${drag?.id === it.id ? "ghosted" : ""} ${back ? "is-back" : ""}`}
                style={{ width: cardGrid.cw, height: cardGrid.ch, animationDelay: `${i * 80}ms` }}
                data-testid="card"
                data-value={it.id}
                {...(it.id === firstFree ? { "data-rp-idle": "" } : {})}
                aria-pressed={selected === it.id}
                aria-disabled={!act2}
                aria-label={`${selected === it.id ? `${it.text}: picked up. Now choose a ${promise ? "box" : form === "wet" ? "way to stay wet" : "page"}` : `${it.text}${back ? ", try another one" : ""}. Press to pick it up`}${deck && left > 1 ? ` (${left - 1} more ${left === 2 ? "card" : "cards"} after this one)` : ""}`}
                onPointerDown={(e) => start(e, it.id)}
                onClick={(e) => {
                  if (ignoreClick(e) || !act2) return;
                  busy?.();
                  const picking = selected !== it.id;
                  setSelected((s) => (s === it.id ? null : it.id));
                  audio.play("pickup", { gain: 0.5 });
                  if (picking && it.say) void audio.speak(it.say);
                  if (e.detail === 0) window.setTimeout(() => focusSel(rootRef.current, '[data-testid="bin"]'), 0);
                }}
              >
                <span className="rp-card-pic"><Pic promise={promise} art={it.art} /></span>
                <span className="rp-card-text" aria-hidden="true">{it.text}</span>
                {deck && left > 1 && <span className="rp-deck-n" aria-hidden="true">+{left - 1}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{targets.map((t) => `${binName(t)}: ${items.filter((it) => shown[it.id] === t.id).length}.`).join(" ")}</p>
      <Ghost drag={drag} w={cardGrid.cw} h={cardGrid.ch}>{dragged && <Pic promise={promise} art={dragged.art} />}</Ghost>
    </div>
  );
}

/**
 * The size of the cards placed inside a page: they wrap into rows and use the page's height (largest square, or 4:3
 * for promise cards, that fits n of them in w × h), from 22 px up to 72 px.
 */
export function chipSize(n: number, w: number, h: number, aspect = 1, gap = 4): { w: number; h: number } {
  if (n <= 0) return { w: 0, h: 0 };
  let best = 0;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const ch = Math.min((w - gap * (cols - 1)) / cols / aspect, (h - gap * (rows - 1)) / rows);
    best = Math.max(best, ch);
  }
  const ch = Math.max(22, Math.min(72, Math.floor(best)));
  return { w: Math.floor(ch * aspect), h: ch };
}

/** The inside of a page: measures itself, then lays the placed cards out in wrapping rows at the largest size that fits. */
function BinChips({ n, aspect, children }: { n: number; aspect: number; children: (chip: { w: number; h: number }) => React.ReactNode }) {
  const [ref, box] = useSize<HTMLSpanElement>();
  return <span className="rp-bin-in" ref={ref} aria-hidden="true">{children(chipSize(n, box.w - 8, box.h - 8, aspect))}</span>;
}

/** A card picture. Module-level (stable): a component made inside the board would remount the picture under the
 * pointer between pointerdown and click, and the browser then drops the click. */
const Pic = ({ promise, art }: { promise: boolean; art: string | undefined }) => (promise ? <ActArt art={art} /> : <AnimalArt art={art} />);
