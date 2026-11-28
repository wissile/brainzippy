import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { BarsArt, CP, CoasterCar, STORE_COLOUR } from "../art";
import { BARS_SCENES, barsFor } from "../generator";
import { STORE_SHORT, STORE_TEXT, type Store, afterLoss, barsText, fmtNum, modeOf, momentById, p } from "../logic";
import { CheckButton, DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Brake Zone (sci.energy.conserve): where the energy goes. Nothing is used up; it is transferred.
 *   stores  sort ride moments into energy stores (match): tap a card then a store, drag, or keyboard
 *   budget  keypad: energy in = energy out (brakes + sound and air)
 *   bars    choice of "after" bar charts (the total stays the same)
 *   loss    keypad: energy left after a stated % turns into heat
 */
const W = 400, H = 236;

export function BrakeBoard(props: BoardProps) {
  const { st, act, alongIndex, busy } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "stores") return <StoresBoard {...props} />;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const card = mode === "budget"
    ? <DataCard title="Energy budget" rows={[["Energy in (KE)", `${p(ex, "total")} kJ`], [p(ex, "ask") ? "Sound and air" : "Brake fins (thermal)", `${p(ex, "known")} kJ`], [p(ex, "ask") ? "Brake fins (thermal)" : "Sound and air", "?"]]} />
    : mode === "loss"
      ? <DataCard title="Section card" rows={[["Energy in", `${p(ex, "e")} kJ`], ["To heat", `${p(ex, "loss")}%`], ["Left (GPE + KE)", "?"]]} note="Friction rate: simplified and made up" />
      : (() => {
        const bf = barsFor(BARS_SCENES[p(ex, "sc")] ?? "dip", p(ex, "e"), p(ex, "q")).before;
        return <DataCard title="Before" rows={[["Height (GPE)", `${bf[0]} kJ`], ["Movement (KE)", `${bf[1]} kJ`], ["Thermal", `${bf[2]} kJ`]]} note={`Total ${bf[0] + bf[1] + bf[2]} kJ`} />;
      })();
  return (
    <Stage
      ex={ex}
      sub={mode === "budget" ? "Energy budget" : mode === "loss" ? "Friction" : "Bar charts"}
      scene={mode === "bars" ? <BeforeBars st={st} /> : <BrakeScene st={st} reveal={reveal} />}
      panel={<>
        {card}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label="Bar chart" art={(key) => <BarsArt code={key} max={240} />} />
        ) : (
          <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="kJ" label="Energy keypad" /></>
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The brake zone: a car on the brake run with the fins, and an energy flow (in → thermal + sound/air, or → heat + left). */
function BrakeScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const isLoss = mode === "loss";
  const total = isLoss ? p(ex, "e") : p(ex, "total");
  const part1 = isLoss ? (p(ex, "e") * p(ex, "loss")) / 100 : p(ex, "ask") ? p(ex, "total") - p(ex, "known") : p(ex, "known"); // heat / thermal
  const part2 = total - part1; // left / sound and air
  const BAR = 320;
  const w1 = (part1 / total) * BAR, w2 = BAR - w1;
  const n1 = isLoss ? `heat (${p(ex, "loss")}%)` : "brake fins";
  const n2 = isLoss ? "left (GPE + KE)" : "sound and air";
  const known1 = isLoss || !p(ex, "ask");
  const show1 = reveal || (!isLoss && known1);
  const show2 = reveal || (!isLoss && !known1);
  const aria = isLoss
    ? `Energy flow for one track section: ${total} kilojoules in; ${p(ex, "loss")} percent becomes heat.${reveal ? ` ${fmtNum(afterLoss(total, p(ex, "loss")))} kilojoules are left.` : ""}`
    : `Energy flow in the brake zone: ${total} kilojoules of kinetic energy in. ${p(ex, "ask") ? `Sound and air: ${p(ex, "known")} kilojoules; brake fins: ${reveal ? `${part1} kilojoules` : "unknown"}.` : `Brake fins: ${p(ex, "known")} kilojoules; sound and air: ${reveal ? `${part2} kilojoules` : "unknown"}.`}`;
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="cp-diagram">
      <rect width={W} height={H} fill={CP.paper} />
      {/* the brake run */}
      <path d="M10 74 H390" stroke={INK} strokeWidth="5" />
      {[200, 230, 260, 290, 320, 350].map((x) => <rect key={x} x={x - 4} y="76" width="8" height="18" fill={isLoss ? CP.steel : CP.thermal} stroke={INK} strokeWidth="1.5" />)}
      <g transform="translate(120 32)"><CoasterCar /></g>
      {!isLoss && [230, 290, 350].map((x) => <path key={x} d={`M${x} 64 q6 -8 0 -16 q-6 -8 0 -16`} stroke={CP.thermal} strokeWidth="2.5" fill="none" />)}
      <text x="16" y="24" className="cp-svg-small">{isLoss ? "One track section" : "Brake zone"}</text>
      {/* energy flow: the two "out" bars together are exactly as long as the "in" bar (nothing is used up) */}
      <text x="40" y="116" className="cp-svg-strong cp-halo">Energy in: {total} kJ</text>
      <rect x="40" y="122" width={BAR} height="24" fill={isLoss ? CP.gpe : CP.ke} stroke={INK} strokeWidth="1.5" />
      <g transform="translate(40 154)">
        <rect x="0" y="0" width={w1} height="24" fill={show1 ? CP.thermal : "none"} stroke={INK} strokeWidth="1.5" strokeDasharray={show1 ? undefined : "5 3"} />
        <rect x={w1} y="0" width={w2} height="24" fill={show2 ? (isLoss ? CP.gpe : CP.steelDark) : "none"} stroke={INK} strokeWidth="1.5" strokeDasharray={show2 ? undefined : "5 3"} />
        {!show1 && <text x={w1 / 2} y="17" className="cp-svg-strong" textAnchor="middle">?</text>}
        {!show2 && <text x={w1 + w2 / 2} y="17" className="cp-svg-strong" textAnchor="middle">?</text>}
        {/* one label per line, colour-keyed, so long labels never collide */}
        <rect x="0" y="34" width="12" height="12" fill={show1 ? CP.thermal : "none"} stroke={INK} strokeWidth="1.2" />
        <text x="18" y="45" className="cp-svg-small cp-halo">{n1}: {show1 ? `${fmtNum(part1)} kJ` : "?"}</text>
        <rect x="0" y="56" width="12" height="12" fill={show2 ? (isLoss ? CP.gpe : CP.steelDark) : "none"} stroke={INK} strokeWidth="1.2" />
        <text x="18" y="67" className="cp-svg-small cp-halo">{n2}: {show2 ? `${fmtNum(part2)} kJ` : "?"}</text>
      </g>

    </svg>
  );
}

function BeforeBars({ st }: { st: ExerciseState }) {
  const ex = st.exercise;
  const sc = BARS_SCENES[p(ex, "sc")] ?? "dip";
  const b = barsFor(sc, p(ex, "e"), p(ex, "q"));
  return (
    <div className="cp-before" role="img" aria-label={`Before: ${barsText(b.before)}. ${sc === "brake" ? "The car brakes to a stop." : sc === "dipf" ? `It rolls to the bottom of the dip; friction turns ${p(ex, "q")} kilojoules into heat.` : "It rolls to the bottom of the dip with no friction."}`} data-testid="cp-diagram">
      <p className="cp-before-title">{sc === "brake" ? "Before braking" : "At the top, at rest"}</p>
      <div className="cp-before-art"><BarsArt code={`bars-${b.before[0]}-${b.before[1]}-${b.before[2]}`} max={240} /></div>
      <p className="cp-before-note">{sc === "brake" ? "Then the brakes stop the car." : sc === "dipf" ? `Then it rolls down; friction turns ${p(ex, "q")} kJ into heat.` : "Then it rolls down to 0 m (no friction)."}</p>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ stores (match)
function StoresBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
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
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="cp-card"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const assign = (id: string, store: string) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setPlaced((pl) => ({ ...pl, [id]: store }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("bin-") && assign(id, target.slice(4)), f.canAct && !model);
  const tray = items.filter((it) => !shown[it.id]);
  const full = items.every((it) => shown[it.id]);
  const focusNext = () => window.setTimeout(() => {
    const next = document.querySelector<HTMLElement>('[data-testid="cp-card"]');
    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);

  return (
    <Stage
      ex={ex}
      sub="Energy stores"
      scene={
        <div className={`cp-bins n-${targets.length}`} role="group" aria-label="Energy stores" data-testid="cp-diagram">
          {targets.map((t) => {
            const inBin = items.filter((it) => shown[it.id] === t.id);
            return (
              <div key={t.id} className={`cp-bin ${sel ? "is-ready" : ""}`} style={{ "--store": STORE_COLOUR[t.id as Store] } as React.CSSProperties} data-drop={`bin-${t.id}`}>
                <div className="cp-bin-in">
                <button
                  type="button"
                  className="cp-bin-btn"
                  data-testid="cp-bin"
                  data-value={t.id}
                  data-drop={`bin-${t.id}`}
                  aria-label={sel ? `Put "${items.find((x) => x.id === sel)?.text}" in ${t.text}` : `${t.text}: pick a ride moment first`}
                  aria-disabled={!f.canAct || !sel || !!model} tabIndex={!f.canAct || !sel || !!model ? -1 : undefined}
                  onClick={() => {
                    if (!sel) return;
                    assign(sel, t.id);
                    if (kb.current) focusNext();
                  }}
                >
                  <span className="cp-bin-swatch" aria-hidden="true" />
                  <span className="cp-bin-name">{STORE_SHORT[t.id as Store]}</span>
                </button>
                <ul className="cp-bin-list">
                  {inBin.map((it) => (
                    <li key={it.id}>
                      <button
                        type="button"
                        className={`cp-chip ${parts[it.id] ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                        data-testid="cp-chip"
                        data-value={it.id}
                        aria-label={`${it.text}, in ${STORE_TEXT[t.id as Store]}${parts[it.id] ? " (checked: right)" : ""}. Press to take it out`}
                        aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
                        onClick={() => {
                          if (!f.canAct || model) return;
                          setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => id !== it.id)));
                        }}
                      >
                        {momentById(it.id)?.short ?? it.text}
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
        <div className="cp-tray is-cards" role="group" aria-label="Ride moments" data-cp-idle="true">
          {tray.length === 0 && <p className="cp-tray-empty">Every moment is sorted</p>}
          {tray.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`cp-mcard ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""}`}
              style={drag.style(it.id)}
              data-testid="cp-card"
              data-value={it.id}
              aria-pressed={sel === it.id}
              aria-label={`${it.text}: pick, then choose its energy store`}
              aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
              {...drag.handlers(it.id)}
              onClick={() => {
                if (drag.wasDrag() || !f.canAct || model) return;
                audio.play("tap", { gain: 0.3 });
                setSel(sel === it.id ? null : it.id);
                if (kb.current) focusSoon('[data-testid="cp-bin"]');
              }}
            >
              {it.text}
            </button>
          ))}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the sorting" : "Check: sort every moment first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
