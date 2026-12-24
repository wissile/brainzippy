import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { JourneyStrip } from "../art";
import { FACTOR_NAME, type Factor, HISTORY, LETTERS, NAMES, storyAt } from "../data";
import { modeOf, p } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, Ticks, flags, focusFirstSoon, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Why People Move (geo.human.migration). Neutral stories only: made-up movers in every direction (village to city, city
 * to island, city to a farm town, town to city, home town to a university abroad; names drawn per item) and sourced
 * history (Britain in the 1800s, Japan to Brazil in 1908, the Caribbean to Britain in 1948).
 *   pushpull  sort the cards into Push (over the old place), Obstacle (on the journey) and Pull (over the new place):
 *             tap a card then a bin, drag, or keyboard. Three bins, so a first miss can keep the right cards (✓,
 *             locked) and still leave a real choice for each wrong one; the hint names the mix-up.
 *   reasons   a pen pal's letter; choose every reason for moving (set).
 *   history   a history card; push, pull or obstacle (choice).
 */
const ORDER: readonly Factor[] = ["push", "obstacle", "pull"];
const BIN_COLOUR: Record<Factor, string> = { push: "#2F6FC4", obstacle: "#B23A30", pull: "#2E7D4F" };
const BIN_SUB: Record<Factor, string> = { push: "about the old place", obstacle: "the move itself", pull: "about the new place" };

export function MoveBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "reasons": return <ReasonsBoard {...props} />;
    case "history": return <HistoryBoard {...props} />;
    default: return <SortBoard {...props} />;
  }
}

function SortBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const story = storyAt(p(ex, "s"));
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { setPlaced({}); setSel(null); }, [ex.id]);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : placed;
  const ok = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => right[id])));
    setSel(null);
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="gw-card"]:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = (id: string) => !!ok[id] && !!placed[id];
  const assign = (id: string, bin: string) => {
    if (!f.canAct || model || locked(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setPlaced((pl) => ({ ...pl, [id]: bin }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("bin-") && assign(id, target.slice(4)), f.canAct && !model);
  const full = items.every((it) => shown[it.id]);
  const numOf = (id: string) => items.findIndex((i) => i.id === id) + 1;
  const focusNext = (justPlaced: string) => window.setTimeout(() => {
    const free = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-card"]')).find((e) => e.dataset.value !== justPlaced && !e.dataset.placed && e.getAttribute("aria-disabled") !== "true");
    (free ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`${story.from} → ${story.to}`}
      scene={
        <div className="gw-sortscene" data-testid="gw-diagram">
          <JourneyStrip />
          <div className="gw-bins n-3" role="group" aria-label={`Groups: ${story.from}, the journey, ${story.to}`}>
            {ORDER.map((t) => {
              const inBin = items.filter((it) => shown[it.id] === t);
              return (
                <div key={t} className={`gw-bin ${sel ? "is-ready" : ""}`} style={{ "--bin": BIN_COLOUR[t] } as React.CSSProperties} data-drop={`bin-${t}`}>
                  <button
                    type="button"
                    className="gw-bin-btn"
                    data-testid="gw-bin"
                    data-value={t}
                    data-drop={`bin-${t}`}
                    aria-label={sel ? `Put card ${numOf(sel)} in ${FACTOR_NAME[t]}: ${BIN_SUB[t]}` : `${FACTOR_NAME[t]}: ${BIN_SUB[t]}${inBin.length ? `. Cards ${inBin.map((it) => numOf(it.id)).join(", ")}` : ""}. Pick a card first`}
                    aria-disabled={!f.canAct || !sel || !!model} tabIndex={!f.canAct || !sel || !!model ? -1 : undefined}
                    onClick={() => {
                      if (!sel) return;
                      const id = sel;
                      assign(id, t);
                      if (kb.current) focusNext(id);
                    }}
                  >
                    <span className="gw-bin-head">
                      <span className="gw-bin-swatch" aria-hidden="true" />
                      <span className="gw-bin-name">{FACTOR_NAME[t]}</span>
                    </span>
                    <span className="gw-bin-sub" aria-hidden="true">{BIN_SUB[t]}</span>
                    <span className="gw-bin-list" aria-hidden="true">
                      {inBin.map((it) => (
                        <span key={it.id} className={`gw-tag ${ok[it.id] ? "is-checked" : ""} ${model && f.canAct ? "is-model" : ""}`} data-testid="gw-tag" data-value={it.id}>
                          {ok[it.id] ? "✓" : ""}{numOf(it.id)}
                        </span>
                      ))}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className={`gw-tray is-cards n-${items.length}`} role="group" aria-label="Cards" data-gw-idle="true">
          {items.map((it) => {
            const bin = shown[it.id] as Factor | undefined;
            const lock = locked(it.id);
            const off = !f.canAct || !!model || lock;
            return (
              <button
                key={it.id}
                type="button"
                className={`gw-mcard ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""} ${bin ? "is-placed" : ""} ${lock ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                style={drag.style(it.id)}
                data-testid="gw-card"
                data-value={it.id}
                data-placed={bin ?? undefined}
                aria-pressed={sel === it.id}
                aria-label={`Card ${numOf(it.id)}: ${it.text}${bin ? `. Now in: ${FACTOR_NAME[bin]}${lock ? " (checked: right)" : ""}` : ""}.${lock ? "" : " Pick, then choose its group"}`}
                aria-disabled={off} tabIndex={off ? -1 : undefined}
                {...drag.handlers(it.id)}
                onClick={() => {
                  if (drag.wasDrag() || off) return;
                  audio.play("tap", { gain: 0.3 });
                  setSel(sel === it.id ? null : it.id);
                  if (kb.current) focusSoon('[data-testid="gw-bin"]');
                }}
              >
                <span className="gw-mcard-n" aria-hidden="true">{numOf(it.id)}</span>
                <span className="gw-mcard-text">{it.text}</span>
                {bin && <span className="gw-mcard-where" aria-hidden="true">{lock ? "✓ " : ""}{FACTOR_NAME[bin]}</span>}
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the sorting" : "Check: place every card first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ReasonsBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const L = LETTERS[p(ex, "l")] ?? LETTERS[0]!;
  const who = NAMES[p(ex, "nm")] ?? NAMES[0];
  const [ticked, setTicked] = useState<string[]>([]);
  useEffect(() => setTicked([]), [ex.id]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    if (kb.current) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Every reason"
      scene={
        <div className="gw-letter" data-testid="gw-diagram" role="document" aria-label={`${who}'s letter (a made-up pen pal)`}>
          <p className="gw-letter-head">From {who} · a made-up pen pal</p>
          <p className="gw-letter-body">{L.letter}</p>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="gw-tickwrap">
          {a.kind === "set" && <Ticks st={st} options={a.options} ticked={ticked} setTicked={setTicked} label="Reasons: choose every one" outLabel="not a reason" />}
          <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `Check: ${shown.length} chosen` : "Check: choose at least one first"} text="Check" onPress={() => submit(shown)} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function HistoryBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const h = HISTORY[p(ex, "h")] ?? HISTORY[0]!;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="History"
      scene={
        <div className="gw-histcard" data-testid="gw-diagram" role="note" aria-label={`History card: ${h.place}. ${h.text} Source: ${h.source}.`}>
          <p className="gw-hist-place">{h.place}</p>
          <p className="gw-hist-text">{h.text}</p>
          <p className="gw-hist-src">Source: {h.source}</p>
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Factor" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
