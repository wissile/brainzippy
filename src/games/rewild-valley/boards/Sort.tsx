import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { FLOW_SHORT, FOOD_SHORT, type FoodId, type Flow, ROLE_SHORT, type Role, WC_SHORT, type Wc, flowCard, modeOf, org, wcCard } from "../logic";
import { CheckButton, Method, ModelSteps, Stage, flags, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Sorting boards (match answers). The cards stay in the tray and show where each one went; the bins on the survey map
 * list what is in them (labels, not buttons, so a full bin never pushes a control off screen). Tap a card then a bin,
 * drag a card onto a bin, or keyboard (Enter on a card selects it and moves focus to the bins; Enter on a bin places it
 * and moves to the next unplaced card, then Check). Tap a placed card again to move it.
 *   roles   Web Weaver: producer / consumer / decomposer
 *   feeds   Web Weaver: energy arrows — each eater goes into the bin of the source its energy comes from (bin → eater)
 *   sortcf  Loops & Flows: matter cycles / energy flows / both pass on (feeding)
 *   wvc     Climate Station: weather / climate
 * A first miss keeps the right placements (ticked ✓ and locked) and clears the rest; the model fills every bin.
 * Weather/climate has only two bins, so locking would leave each wrong card one place to go: there a first miss keeps
 * every card where it is, says how many are in the wrong group, and Check judges them all again (M4).
 * Each card carries a number; on small screens the bins list the numbers instead of the card text, so a full bin always
 * fits (the card's own badge names its bin).
 */
const BIN_COLOUR: Record<string, string> = {
  producer: "#6FA552", consumer: "#C4621A", decomposer: "#8A6239",
  matter: "#2F6FC4", energy: "#C4621A", both: "#7A4FA0",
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
  /** Weather/climate: no card is marked or locked after a miss; the child re-judges every card. */
  const rejudge = mode === "wvc";
  const ok = st.hintStage >= 1 && !model && !rejudge ? st.check?.parts ?? {} : {};
  const wrongCount = rejudge && st.hintStage === 1 && !model && st.check ? Object.values(st.check.parts ?? {}).filter((v) => !v).length : 0;

  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    if (!rejudge) setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => right[id])));
    setSel(null);
    if (kb.current) focusSoon(model || rejudge ? '[data-testid="done"]' : '[data-testid="rv-card"]:not([aria-disabled="true"])');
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
  const focusNext = (justPlaced: string) => window.setTimeout(() => {
    const free = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rv-card"]')).find((e) => e.dataset.value !== justPlaced && !e.dataset.placed && e.getAttribute("aria-disabled") !== "true");
    (free ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);

  const binName = (id: string) =>
    mode === "roles" ? ROLE_SHORT[id as Role] : mode === "sortcf" ? FLOW_SHORT[id as Flow] : mode === "wvc" ? WC_SHORT[id as Wc] : FOOD_SHORT[id.replace(/^f-/, "") as FoodId] ?? id;
  const binLong = (id: string) => (mode === "feeds" ? `energy from ${targets.find((t) => t.id === id)?.text}` : targets.find((t) => t.id === id)?.text ?? id);
  const tagText = (id: string) =>
    mode === "feeds" ? `→ ${FOOD_SHORT[id as FoodId] ?? id}` : (mode === "sortcf" ? flowCard(id)?.short : mode === "wvc" ? wcCard(id)?.short : null) ?? items.find((i) => i.id === id)?.text ?? id;
  const cardText = (id: string) => (mode === "feeds" ? org(id)?.note : null) ?? items.find((i) => i.id === id)?.text ?? id;
  const cardLabel = (id: string) => (mode === "feeds" ? `${org(id)?.name}. Field note: ${org(id)?.note?.replace(/\.$/, "")}` : items.find((i) => i.id === id)?.text ?? id);
  const numOf = (id: string) => items.findIndex((i) => i.id === id) + 1;
  const where = (bin: string) => (mode === "feeds" ? `from ${binName(bin)}` : binName(bin));
  /** A one-word bin name for the card's badge on phones (keeps each card to two lines). */
  const whereTiny = (bin: string) => (mode === "sortcf" ? ({ matter: "Matter", energy: "Energy", both: "Both" } as Record<string, string>)[bin] ?? where(bin) : where(bin));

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
                <button
                  type="button"
                  className="rv-bin-btn"
                  data-testid="rv-bin"
                  data-value={t.id}
                  data-drop={`bin-${t.id}`}
                  aria-label={sel ? `Put "${items.find((x) => x.id === sel)?.text}" in ${binLong(t.id)}` : `${binLong(t.id)}${inBin.length ? `: ${inBin.map((it) => it.text).join(", ")}` : ""}. Pick a card first`}
                  aria-disabled={!f.canAct || !sel || !!model} tabIndex={!f.canAct || !sel || !!model ? -1 : undefined}
                  onClick={() => {
                    if (!sel) return;
                    const id = sel;
                    assign(id, t.id);
                    if (kb.current) focusNext(id);
                  }}
                >
                  <span className="rv-bin-head">
                    <span className="rv-bin-swatch" aria-hidden="true" />
                    <span className="rv-bin-name">{binName(t.id)}</span>
                  </span>
                  <span className="rv-bin-list" aria-hidden="true">
                    {inBin.map((it) => (
                      <span key={it.id} className={`rv-tag ${ok[it.id] ? "is-checked" : ""} ${model && f.canAct ? "is-model" : ""}`} data-testid="rv-tag" data-value={it.id}>
                        <span className="rv-tag-n">{ok[it.id] ? "✓" : ""}{numOf(it.id)}</span>
                        <span className="rv-tag-t">{ok[it.id] ? "✓ " : ""}{tagText(it.id)}</span>
                      </span>
                    ))}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        {wrongCount > 0 && f.canAct && <p className="rv-note" data-testid="rv-wrongcount">{wrongCount === 1 ? "1 card is in the wrong group." : `${wrongCount} cards are in the wrong group.`} Check each one again.</p>}
        <div className={`rv-tray is-cards n-${items.length}`} role="group" aria-label={mode === "feeds" ? "Eaters" : "Cards"} data-rv-idle="true">
          {items.map((it) => {
            const bin = shown[it.id];
            const lock = locked(it.id);
            const off = !f.canAct || !!model || lock;
            return (
              <button
                key={it.id}
                type="button"
                className={`rv-mcard ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""} ${bin ? "is-placed" : ""} ${lock ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                style={drag.style(it.id)}
                data-testid="rv-card"
                data-value={it.id}
                data-placed={bin ?? undefined}
                aria-pressed={sel === it.id}
                aria-label={`Card ${numOf(it.id)}: ${cardLabel(it.id)}${bin ? `. Now in: ${binLong(bin)}${lock ? " (checked: right)" : ""}` : ""}.${lock ? "" : ` Pick, then choose ${mode === "feeds" ? "where its energy comes from" : "its group"}`}`}
                aria-disabled={off} tabIndex={off ? -1 : undefined}
                {...drag.handlers(it.id)}
                onClick={() => {
                  if (drag.wasDrag() || off) return;
                  audio.play("tap", { gain: 0.3 });
                  setSel(sel === it.id ? null : it.id);
                  if (kb.current) focusSoon('[data-testid="rv-bin"]');
                }}
              >
                <span className="rv-mcard-n" aria-hidden="true">{numOf(it.id)}</span>
                <span className="rv-mcard-text">{cardText(it.id)}</span>
                {bin && <span className="rv-mcard-where" aria-hidden="true">{lock ? "✓ " : ""}<span className="rv-where-long">{where(bin)}</span><span className="rv-where-tiny">{whereTiny(bin)}</span></span>}
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? (mode === "feeds" ? "Check the arrows" : "Check the sorting") : "Check: place every card first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
