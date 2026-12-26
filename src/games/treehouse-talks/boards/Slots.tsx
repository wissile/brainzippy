import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { BUILD, PLAN, TALK } from "../bank";
import { SLOTS, modeOf, p } from "../logic";
import { CaseCard, Poster } from "./Choice";
import { CheckButton, Stage, flags, isKeyboardUser, speakOnNav, useFocusAfterMiss, useReadAloud, useSubmit } from "../shared";

/**
 * Slot boards (sequence answers), tap and keyboard only (no drag needed):
 *   build   I-Statement Builder: three labelled slots (I feel… · when… · I'd like…) and six tiles, one right per slot
 *   order   Talk-It-Out · order: First · Next · Last
 *   plan    Stuck Board · plan: Step 1 … Step n
 * A tile goes into the active slot (the first empty one, or the slot the player picked); a placed tile leaves the tray
 * and the Tab order; pressing a placed tile, or Backspace, takes it back. First miss: right tiles stay, locked with ✓
 * (mark-parts); the others return and the greyed distractor (✗) leaves the Tab order. Second miss: only the next model
 * tile is live and glows; Check glows when the slots are full (errorless).
 */
export function SlotBoard({ st, act, busy, say, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer.kind === "sequence" ? ex.answer : null;
  const m = modeOf(ex);
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const n = a?.order.length ?? 3;
  const [placed, setPlaced] = useState<(string | null)[]>(() => Array(n).fill(null));
  const [locked, setLocked] = useState<boolean[]>(() => Array(n).fill(false));
  const [active, setActive] = useState(0);
  useReadAloud(st, say, (a?.pieces ?? []).map((x) => ({ id: x.id, line: x.say! })));
  useEffect(() => { setPlaced(Array(n).fill(null)); setLocked(Array(n).fill(false)); setActive(0); }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // after a miss: keep (and lock) the right slots, send the rest back
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !st.check) return;
    const parts = st.check.parts ?? {};
    const keep = (i: number) => parts[String(i)] === true;
    setPlaced((xs) => xs.map((x, i) => (keep(i) ? x : null)));
    setLocked((xs) => xs.map((_, i) => keep(i)));
    setActive(Array.from({ length: n }, (_, i) => i).find((i) => !keep(i)) ?? 0);
  }, [st.phase, st.attempts]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusAfterMiss(st, [".tt-tile.is-model", '.tt-tile:not([aria-disabled="true"])', '[data-testid="done"]']);
  const firstEmpty = placed.findIndex((x) => x === null);
  const target = f.modelOn ? firstEmpty : placed[active] === null ? active : firstEmpty;
  const nextModel = f.modelOn && firstEmpty >= 0 ? a?.order[firstEmpty] : undefined;
  const full = firstEmpty < 0;

  const place = (id: string) => {
    if (!f.canAct || target < 0) return;
    busy?.();
    audio.play("drop", { gain: 0.35 });
    const next = placed.map((x, i) => (i === target ? id : x));
    setPlaced(next);
    const after = next.findIndex((x) => x === null);
    setActive(after < 0 ? target : after);
    if (after < 0 && isKeyboardUser()) window.setTimeout(() => (document.querySelector('[data-testid="done"]') as HTMLElement | null)?.focus({ preventScroll: true }), 30);
  };
  const takeBack = (i: number) => {
    if (!f.canAct || locked[i] || placed[i] === null || f.modelOn) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setPlaced((xs) => xs.map((x, k) => (k === i ? null : x)));
    setActive(i);
  };
  // Backspace takes the last placed tile back
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Backspace" || e.ctrlKey || e.metaKey || e.altKey) return;
      const last = placed.map((x, i) => (x !== null && !locked[i] ? i : -1)).filter((i) => i >= 0).pop();
      if (last === undefined) return;
      e.preventDefault();
      takeBack(last);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (!a) return <div />;

  const labels = m === "build" ? [...SLOTS] : m === "order" ? ["First", "Next", "Last"] : a.order.map((_, i) => `Step ${i + 1}`);
  const byId = (id: string | null) => a.pieces.find((x) => x.id === id);
  const shown = f.solved && Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : placed;
  const s = p(ex, "s");
  const scene = m === "build" ? <CaseCard who={[BUILD[s]!.speaker, BUILD[s]!.other]} text={BUILD[s]!.scene} />
    : m === "order" ? <div className="tt-case tt-case-poster"><CaseCard who={[TALK[s]!.a, TALK[s]!.b]} text={TALK[s]!.scene} /><Poster done={0} clue={false} /></div>
    : <CaseCard who={[PLAN[s]!.friend]} text={PLAN[s]!.title} tag="A big project" />;

  return (
    <Stage
      st={st}
      progress={progress}
      layout="slots"
      scene={scene}
      panel={<>
        <ol className={`tt-slots n-${n}`} aria-label={m === "build" ? "The I-statement" : "Your order"}>
          {labels.map((lab, i) => {
            const id = shown[i] ?? null;
            const tile = byId(id);
            const isActive = f.canAct && !full && i === target;
            const ok = f.solved || locked[i];
            const inert = !f.canAct || ok || f.modelOn || (id === null && isActive);
            const text = tile ? `${lab} ${tile.text}` : lab;
            return (
              <li key={i} className="tt-slot-li">
                <button
                  type="button"
                  className={`tt-slot ${tile ? "is-filled" : ""} ${isActive ? "is-active" : ""} ${ok ? "is-right" : ""}`}
                  data-testid="slot"
                  data-index={i}
                  aria-label={tile ? `${lab} ${tile.text}${ok ? " (right, kept)" : ". Press to take it back"}` : `${lab} (empty)${isActive ? ", the next tile goes here" : ". Press to fill this one next"}`}
                  aria-disabled={inert}
                  tabIndex={inert ? -1 : undefined}
                  onClick={() => {
                    if (inert) return;
                    if (tile) takeBack(i);
                    else setActive(i);
                  }}
                >
                  <span className="tt-slot-mark" aria-hidden="true">{ok ? "✓" : ""}</span>
                  <span className="tt-slot-text">{text}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="tt-tiles" role="group" aria-label="Tiles" data-tt-idle="true">
          {a.pieces.map((x) => {
            if (shown.includes(x.id)) return null;
            const out = st.eliminated.includes(x.id);
            const isModel = !!nextModel && x.id === nextModel && f.canAct;
            const inert = !f.canAct || out || full || (f.modelOn && !isModel);
            return (
              <button
                key={x.id}
                type="button"
                className={`tt-tile ${out ? "is-out" : ""} ${isModel ? "is-model" : ""}`}
                data-testid="tile"
                data-value={x.id}
                aria-label={`${out ? "Not this one" : "Tile"}: ${x.text}${isModel ? " (worked answer, place it next)" : ""}`}
                aria-disabled={inert}
                tabIndex={inert ? -1 : undefined}
                onFocus={speakOnNav(say, x.say)}
                onClick={() => !inert && place(x.id)}
              >
                <span className="tt-card-mark" aria-hidden="true">{out ? "✗" : isModel ? "▸" : ""}</span>
                <span className="tt-card-text">{x.text}</span>
              </button>
            );
          })}
        </div>
      </>}
      foot={<CheckButton st={st} ready={full} onPress={() => submit(placed as string[])} label={m === "build" ? "Check the I-statement" : "Check the order"} text="Check" />}
    />
  );
}
