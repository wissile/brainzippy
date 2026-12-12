import type { BoardProps } from "../../../game/boards";
import { LANDFORM_LOOK, LANDFORM_NAME, spotAt, spotDot } from "../data";
import { LandformPanorama } from "../art";
import { layoutOf, spotLandform } from "../logic";
import { MatchCards } from "./Cards";
import { CheckButton, Method, ModelSteps, Stage, useDrag, useMatch, useSubmit } from "./shared";

/**
 * Landform Lookout: the panorama from the basket with lettered spots (one is spare); name cards go onto spots by tap,
 * drag or keyboard. A spot shows the name placed on it (and "✓" once checked right).
 */
export function LandformBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const m = useMatch(st);
  const submit = useSubmit({ st, act, busy });
  const targets = a.kind === "match" ? a.targets : [];
  const drag = useDrag((id, target) => target.startsWith("spot-") && m.assign(id, target.slice(5)), m.f.canAct && !m.model);
  const nameOn = (spot: string) => m.items.find((it) => m.shown[it.id] === spot);
  const look = (spot: string) => LANDFORM_LOOK[spotLandform(ex, spot)];
  const layout = layoutOf(ex);
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub="From the basket"
      scene={
        <div className="ya-mapwrap" data-testid="ya-diagram">
          <LandformPanorama layout={layout} />
          <svg className="ya-scene-svg ya-stalks" viewBox="0 0 400 236" aria-hidden="true">
            {targets.map((t) => {
              const lf = spotLandform(ex, t.id);
              const dot = spotDot(layout, lf);
              if (!dot) return null;
              const [x, y] = spotAt(layout, lf);
              return <g key={t.id}><path d={`M${x} ${y} L${dot[0]} ${dot[1]}`} stroke="#2B2140" strokeWidth="2.4" strokeDasharray="4 3" /><circle cx={dot[0]} cy={dot[1]} r="4.5" fill="#fff" stroke="#2B2140" strokeWidth="2" /></g>;
            })}
          </svg>
          {targets.map((t) => {
            const [x, y] = spotAt(layout, spotLandform(ex, t.id));
            const on = nameOn(t.id);
            const ok = on && m.ok[on.id] && m.placed[on.id];
            return (
              <button
                key={t.id}
                type="button"
                className={`ya-spot ${m.sel ? "is-ready" : ""} ${on ? "is-filled" : ""} ${ok ? "is-ok" : ""} ${m.model && m.f.canAct && on ? "is-model" : ""}`}
                style={{ left: `${(x / 400) * 100}%`, top: `${(y / 236) * 100}%` }}
                data-testid="ya-spot"
                data-value={t.id}
                data-drop={`spot-${t.id}`}
                aria-label={m.sel ? `Put "${m.items.find((i) => i.id === m.sel)?.text}" on ${t.text}: ${look(t.id)}` : `${t.text}: ${look(t.id)}${on ? `. Named: ${on.text}${ok ? " (checked: right)" : ""}` : ""}. Pick a name card first`}
                aria-disabled={!m.f.canAct || !m.sel || !!m.model}
                tabIndex={!m.f.canAct || !m.sel || !!m.model ? -1 : undefined}
                onClick={() => {
                  if (!m.sel) return;
                  const id = m.sel;
                  m.assign(id, t.id);
                  if (m.kb.current) m.focusNext(id);
                }}
              >
                <span className="ya-spot-letter">{t.id.toUpperCase()}{ok && <span className="ya-spot-mark" aria-hidden="true">✓</span>}</span>
                {on && <span className="ya-spot-name">{LANDFORM_NAME[on.id as keyof typeof LANDFORM_NAME]}</span>}
              </button>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <MatchCards m={m} drag={drag} label="Landform names" where={(s) => `Spot ${s.toUpperCase()}`} targetSel='[data-testid="ya-spot"]' />
        <CheckButton st={st} ready={m.full} label={m.full ? "Check the landform names" : "Check: put every name on a spot first"} onPress={() => submit(m.shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
