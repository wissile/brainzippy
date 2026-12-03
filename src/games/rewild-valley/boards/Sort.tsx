import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { FLOW_SHORT, type Flow, ROLE_SHORT, type Role, WC_SHORT, type Wc, flowCard, modeOf, org, wcCard } from "../logic";
import { CheckButton, Method, ModelSteps, Stage, flags, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Sorting boards (match answers): tap a card then a bin, drag a card onto a bin, or keyboard (Enter on a card selects it
 * and moves focus to the bins; Enter on a bin places it and moves to the next card, then Check).
 *   roles   Web Weaver: producer / consumer / decomposer
 *   feeds   Web Weaver: energy arrows — each eater goes into the bin of the source its energy comes from (arrow = bin → chip)
 *   sortcf  Loops & Flows: matter cycles / energy flows
 *   wvc     Climate Station: weather / climate
 * A first miss keeps the right placements (marked) and returns the rest to the tray; the model fills every bin.
 */
const BIN_COLOUR: Record<string, string> = {
  producer: "#6FA552", consumer: "#C4621A", decomposer: "#8A6239",
  matter: "#2F6FC4", energy: "#C4621A",
  weather: "#2F6FC4", climate: "#1C6B53",
};
const SUB: Record<string, string> = { roles: "Who makes, eats or recycles?", feeds: "Energy arrows", sortcf: "Matter or energy?", wvc: "Weather or climate?" };

export function SortBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const targets = a.kind === "match" ? a.targets : [];
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : placed;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};

  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const ok = st.check?.parts ?? {};
    setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => ok[id])));
    setSel(null);
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="rv-card"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const assign = (id: string, bin: string) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setPlaced((pl) => ({ ...pl, [id]: bin }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("bin-") && assign(id, target.slice(4)), f.canAct && !model);
  const tray = items.filter((it) => !shown[it.id]);
  const full = items.every((it) => shown[it.id]);
  const focusNext = () => window.setTimeout(() => {
    const next = document.querySelector<HTMLElement>('[data-testid="rv-card"]');
    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);

  const binName = (id: string) =>
    mode === "roles" ? ROLE_SHORT[id as Role] : mode === "sortcf" ? FLOW_SHORT[id as Flow] : mode === "wvc" ? WC_SHORT[id as Wc] : `${targets.find((t) => t.id === id)?.text ?? id} →`;
  const binLong = (id: string) => (mode === "feeds" ? `energy from ${targets.find((t) => t.id === id)?.text}` : targets.find((t) => t.id === id)?.text ?? id);
  const chipText = (id: string) => (mode === "sortcf" ? flowCard(id)?.short : mode === "wvc" ? wcCard(id)?.short : null) ?? items.find((i) => i.id === id)?.text ?? id;
  const cardText = (id: string) => (mode === "feeds" ? org(id)?.note : null) ?? items.find((i) => i.id === id)?.text ?? id;
  const cardLabel = (id: string) => (mode === "feeds" ? `${org(id)?.name}. Field note: ${org(id)?.note}` : items.find((i) => i.id === id)?.text ?? id);

  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={SUB[mode]}
      scene={
        <div className={`rv-bins n-${targets.length} mode-${mode}`} role="group" aria-label={mode === "feeds" ? "Energy sources" : "Groups"} data-testid="rv-diagram">
          {targets.map((t) => {
            const inBin = items.filter((it) => shown[it.id] === t.id);
            return (
              <div key={t.id} className={`rv-bin ${sel ? "is-ready" : ""}`} style={{ "--bin": BIN_COLOUR[t.id] ?? "#33495E" } as React.CSSProperties} data-drop={`bin-${t.id}`}>
                <div className="rv-bin-in">
                  <button
                    type="button"
                    className="rv-bin-btn"
                    data-testid="rv-bin"
                    data-value={t.id}
                    data-drop={`bin-${t.id}`}
                    aria-label={sel ? `Put "${items.find((x) => x.id === sel)?.text}" in ${binLong(t.id)}` : `${binLong(t.id)}: pick a card first`}
                    aria-disabled={!f.canAct || !sel || !!model} tabIndex={!f.canAct || !sel || !!model ? -1 : undefined}
                    onClick={() => {
                      if (!sel) return;
                      assign(sel, t.id);
                      if (kb.current) focusNext();
                    }}
                  >
                    <span className="rv-bin-swatch" aria-hidden="true" />
                    <span className="rv-bin-name">{binName(t.id)}</span>
                  </button>
                  <ul className="rv-bin-list">
                    {inBin.map((it) => (
                      <li key={it.id}>
                        <button
                          type="button"
                          className={`rv-chip ${parts[it.id] ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                          data-testid="rv-chip"
                          data-value={it.id}
                          aria-label={`${it.text}, in ${binLong(t.id)}${parts[it.id] ? " (checked: right)" : ""}. Press to take it out`}
                          aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
                          onClick={() => {
                            if (!f.canAct || model) return;
                            setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => id !== it.id)));
                          }}
                        >
                          {mode === "feeds" ? `→ ${it.text}` : chipText(it.id)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className={`rv-tray is-cards n-${items.length}`} role="group" aria-label={mode === "feeds" ? "Eaters" : "Cards"} data-rv-idle="true">
          {tray.length === 0 && <p className="rv-tray-empty">Every card is sorted</p>}
          {tray.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`rv-mcard ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""}`}
              style={drag.style(it.id)}
              data-testid="rv-card"
              data-value={it.id}
              aria-pressed={sel === it.id}
              aria-label={`${cardLabel(it.id)}: pick, then choose ${mode === "feeds" ? "where its energy comes from" : "its group"}`}
              aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
              {...drag.handlers(it.id)}
              onClick={() => {
                if (drag.wasDrag() || !f.canAct || model) return;
                audio.play("tap", { gain: 0.3 });
                setSel(sel === it.id ? null : it.id);
                if (kb.current) focusSoon('[data-testid="rv-bin"]');
              }}
            >
              {cardText(it.id)}
            </button>
          ))}
        </div>
        <CheckButton st={st} ready={full} label={full ? (mode === "feeds" ? "Check the arrows" : "Check the sorting") : "Check: place every card first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
