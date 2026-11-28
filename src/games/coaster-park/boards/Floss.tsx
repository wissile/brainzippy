import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { CP, ParticleArt } from "../art";
import { EVIDENCE, type ParticlePic, SCENARIOS, changeById, modeOf, p } from "../logic";
import { CheckButton, DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Candy-Floss Lab (sci.chem.change, sci.chem.particles): Dabble's lab bench behind the candy-floss stall. Only
 * descriptions of changes: nobody is asked to heat, mix or taste anything.
 *   change     tick every chemical change (set)
 *   evidence   an evidence table, then the supported conclusion (choice)
 *   jar        keypad: mass in a closed jar or sealed bottle (g)
 *   particles  choose the particle picture (choice with pictures)
 *   gas        open beaker vs sealed bottle: gas has mass (choice)
 */
const W = 400, H = 236;

export function FlossBoard(props: BoardProps) {
  const { st, act, alongIndex, busy } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "change") return <ChangeBoard {...props} />;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const scene = mode === "evidence" ? <EvidenceTable st={st} /> : mode === "particles" ? <ParticleQuestion st={st} /> : <Scale st={st} reveal={reveal} />;
  return (
    <Stage
      ex={ex}
      sub={mode === "evidence" ? "Evidence table" : mode === "particles" ? "Particle model" : mode === "jar" ? "Closed container" : "Gas has mass"}
      scene={scene}
      panel={<>
        {mode === "jar" && <DataCard title="Scale card" rows={p(ex, "kind") ? [["Sealed bottle, everything inside", `${p(ex, "base") + p(ex, "added")} g`]] : [["Jar of water", `${p(ex, "base")} g`], ["Sugar stirred in", `${p(ex, "added")} g`]]} />}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label={mode === "particles" ? "Picture" : "Conclusion"} art={mode === "particles" ? (key) => <ParticleArt pic={key.slice(3) as ParticlePic} /> : undefined} />
        ) : (
          <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="g" label="Mass keypad" /></>
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function EvidenceTable({ st }: { st: ExerciseState }) {
  const ev = EVIDENCE[SCENARIOS[st.exercise.params?.sc ?? 0] ?? "caramel"];
  return (
    <div className="cp-evidence" data-testid="cp-diagram">
      <table>
        <caption>{ev.title}</caption>
        <thead><tr><th scope="col">Evidence</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
        <tbody>
          {ev.rows.map((r) => (
            <tr key={r[0]}><th scope="row">{r[0]}</th><td>{r[1]}</td><td>{r[2]}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ParticleQuestion({ st }: { st: ExerciseState }) {
  const q = p(st.exercise, "q");
  const caption = ["A cup of sugary water", "Melted dipping chocolate", "Air in a bumper car tyre", "A steel rail on a hot day"][q] ?? "";
  return (
    <div className="cp-ptq" data-testid="cp-diagram">
      <svg viewBox="0 0 200 130" className="cp-ptq-art" role="img" aria-label={caption}>
        {q === 0 && (<g><path d="M60 30 L70 120 H130 L140 30 Z" fill="#DCEFFB" stroke={INK} strokeWidth="4" /><path d="M64 60 H136" stroke="#7DA7D9" strokeWidth="3" /></g>)}
        {q === 1 && (<g><ellipse cx="100" cy="90" rx="60" ry="22" fill="#7A4A2A" stroke={INK} strokeWidth="4" /><path d="M40 90 V70 Q100 50 160 70 V90" fill="#8E5A35" stroke={INK} strokeWidth="4" /></g>)}
        {q === 2 && (<g><circle cx="100" cy="72" r="46" fill="#3A4256" stroke={INK} strokeWidth="5" /><circle cx="100" cy="72" r="22" fill={CP.steel} stroke={INK} strokeWidth="4" /></g>)}
        {q === 3 && (<g><rect x="20" y="70" width="160" height="16" fill={CP.steel} stroke={INK} strokeWidth="4" /><circle cx="165" cy="30" r="16" fill={CP.gold} stroke={INK} strokeWidth="3" /><path d="M20 98 H180 M20 92 V104 M180 92 V104" stroke={CP.coralDeep} strokeWidth="3" /></g>)}
      </svg>
      <p className="cp-ptq-cap">{caption}</p>
      <p className="cp-ptq-key"><span className="dot sugar" aria-hidden="true" /> sugar particle <span className="dot water" aria-hidden="true" /> other particle</p>
    </div>
  );
}

/** A scale with an open beaker or a sealed bottle; readings before / after. */
function Scale({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const jar = mode === "jar";
  const sealed = jar ? p(ex, "kind") === 1 : p(ex, "q") === 1;
  const before = jar ? p(ex, "base") + (p(ex, "kind") ? p(ex, "added") : 0) : p(ex, "before");
  const after = jar ? p(ex, "base") + p(ex, "added") : sealed ? p(ex, "before") : p(ex, "before") - p(ex, "drop");
  const showAfter = reveal || (mode === "gas" && !sealed);
  const isFizz = !jar || p(ex, "kind") === 1;
  const aria = jar
    ? (p(ex, "kind") ? `A sealed bottle holding vinegar and a cup of baking soda reads ${before} grams. It is tipped and fizzes; nothing can get in or out.` : `A jar of water on a scale reading ${before} grams; ${p(ex, "added")} grams of sugar is stirred in. Nothing escapes.`) + (reveal ? ` The scale reads ${after} grams.` : "")
    : sealed ? `A sealed bottle on a scale reading ${before} grams before the fizzing.${reveal ? ` After: ${after} grams.` : ""}` : `An open beaker on a scale. Before the fizzing: ${before} grams. After: ${after} grams.`;
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="cp-diagram">
      <rect width={W} height={H} fill={CP.paper} />
      <rect x="10" y="190" width="380" height="14" fill={CP.steel} stroke={INK} strokeWidth="2" />
      {/* the vessel */}
      {sealed ? (
        <g>
          <path d="M150 70 V60 H180 V70 Q206 78 206 104 V176 H124 V104 Q124 78 150 70 Z" fill="#E4F2F9" stroke={INK} strokeWidth="4" />
          <rect x="146" y="48" width="38" height="14" rx="3" fill={CP.navy} stroke={INK} strokeWidth="3" />
          <path d="M126 134 H204 V176 H126 Z" fill={isFizz ? "#F3E7C2" : "#CDE7F7"} opacity="0.9" />
          {isFizz && <rect x="152" y="96" width="26" height="16" rx="3" fill="#fff" stroke={INK} strokeWidth="2.5" />}
          {isFizz && reveal && [140, 160, 182, 196].map((x, i) => <circle key={x} cx={x} cy={150 - i * 6} r="4" fill="none" stroke={INK} strokeWidth="1.5" />)}
        </g>
      ) : jar ? (
        <g>
          <path d="M126 96 L134 176 H196 L204 96 Z" fill="#E4F2F9" stroke={INK} strokeWidth="4" />
          <path d="M130 120 H202 L196 176 H134 Z" fill="#CDE7F7" opacity="0.9" />
        </g>
      ) : (
        <g>
          <path d="M126 96 L134 176 H196 L204 96 Z" fill="#E4F2F9" stroke={INK} strokeWidth="4" />
          <path d="M130 134 H200 L196 176 H134 Z" fill="#F3E7C2" opacity="0.9" />
          {[146, 166, 186].map((x, i) => <circle key={x} cx={x} cy={80 - i * 10} r="5" fill="none" stroke={INK} strokeWidth="1.5" />)}
          <text x="214" y="78" className="cp-svg-small cp-halo">gas escaping</text>
        </g>
      )}
      <rect x="110" y="176" width="110" height="14" fill={CP.steelDark} stroke={INK} strokeWidth="2" />
      {jar && !p(ex, "kind") && <g><rect x="300" y="160" width="40" height="30" rx="4" fill="#fff" stroke={INK} strokeWidth="2.5" /><text x="320" y="152" className="cp-svg-small cp-halo" textAnchor="middle">{p(ex, "added")} g sugar</text></g>}
      {/* readouts */}
      <g transform="translate(28 30)">
        <rect width="90" height="40" rx="6" fill={CP.navy} stroke={INK} strokeWidth="2" />
        <text x="45" y="26" className="cp-svg-read" textAnchor="middle">{before} g</text>
        <text x="45" y="56" className="cp-svg-small cp-halo" textAnchor="middle">before</text>
      </g>
      <g transform="translate(282 30)">
        <rect width="90" height="40" rx="6" fill={showAfter ? CP.navy : "#9AA5B4"} stroke={INK} strokeWidth="2" />
        <text x="45" y="26" className="cp-svg-read" textAnchor="middle">{showAfter ? `${after} g` : "? g"}</text>
        <text x="45" y="56" className="cp-svg-small cp-halo" textAnchor="middle">after</text>
      </g>
      <text x="200" y="224" className="cp-svg-small cp-halo" textAnchor="middle">{sealed ? "Sealed: nothing gets in or out" : jar ? "Sugar goes in; nothing escapes" : "Open to the air"}</text>
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ change (set)
function ChangeBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const options = a.kind === "set" ? a.options : [];
  const [ticked, setTicked] = useState<string[]>([]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    // Check if something is still ticked, else the first change still available (never a disabled control)
    if (kb.current) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => {
    if (!f.canAct || model || st.eliminated.includes(id)) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  };
  return (
    <Stage
      ex={ex}
      sub="Chemical or physical?"
      scene={<StallScene />}
      panel={<>
        <Method ex={ex} st={st} />
        <div className="cp-tickwrap">
        <div className="cp-ticks" role="group" aria-label="Changes: tick every chemical change" data-cp-idle="true">
          {options.map((o) => {
            const on = shown.includes(o.id);
            const out = st.eliminated.includes(o.id);
            const ok = parts[o.id] === true && on;
            const cls = ["cp-tick", on ? "is-on" : "", out ? "is-out" : "", ok ? "is-ok" : "", model && f.canAct && on ? "is-model" : "", f.solved && on ? "is-right" : ""].join(" ");
            return (
              <button
                key={o.id}
                type="button"
                className={cls}
                data-testid="choice"
                data-value={o.id}
                aria-pressed={on}
                aria-label={`${o.text}${out ? " (checked: physical, not chemical)" : ok ? " (checked: right)" : ""}`}
                aria-disabled={!f.canAct || out || !!model} tabIndex={!f.canAct || out || !!model ? -1 : undefined}
                onClick={() => toggle(o.id)}
              >
                <span className="cp-tick-box" aria-hidden="true">{on ? "✓" : ""}</span>
                <span className="cp-tick-text">{o.text}</span>
                {model && f.canAct && <span className="cp-tick-tag">{changeById(o.id)?.tag === "chemical" ? "chemical" : "physical"}</span>}
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `Check: ${shown.length} ticked as chemical` : "Check: tick at least one change first"} text="Check" onPress={() => submit(shown)} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The candy-floss stall behind the lab bench (decorative). */
function StallScene() {
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Dabble's lab bench behind the candy-floss stall: a floss machine, a bucket, a rail and a café cup." data-testid="cp-diagram">
      <rect width={W} height={H} fill={CP.paper} />
      <path d="M40 40 L70 10 H330 L360 40 Z" fill={CP.coral} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      {[100, 160, 220, 280].map((x) => <path key={x} d={`M${x} 10 L${x - 6} 40`} stroke="#fff" strokeWidth="10" />)}
      <rect x="40" y="40" width="320" height="16" fill={CP.navy} />
      <rect x="20" y="170" width="360" height="16" fill={CP.steel} stroke={INK} strokeWidth="3" />
      {/* floss machine */}
      <ellipse cx="110" cy="140" rx="54" ry="24" fill="#fff" stroke={INK} strokeWidth="4" />
      <circle cx="110" cy="110" r="26" fill="#F7B6C8" stroke={INK} strokeWidth="3" />
      <path d="M110 136 V170" stroke={INK} strokeWidth="4" />
      {/* bucket, rail, cup */}
      <path d="M190 120 L196 170 H236 L242 120 Z" fill={CP.gpe} stroke={INK} strokeWidth="3" />
      <rect x="262" y="140" width="80" height="10" fill="#B5651D" stroke={INK} strokeWidth="2.5" />
      <path d="M352 140 h16 v28 h-16 z" fill="#fff" stroke={INK} strokeWidth="2.5" />
    </svg>
  );
}
