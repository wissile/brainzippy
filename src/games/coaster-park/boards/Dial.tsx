import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { CP, CoasterCar } from "../art";
import { DIAL_MASS, DIAL_SPEED, dialId, fmtNum, keFactor, keJ, modeOf, p, parseDial, scaledKE } from "../logic";
import { CheckButton, DataCard, Direction, Keypad, Method, ModelSteps, Stage, flags, focusSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Mass vs Speed Dial (sci.energy.kinetic): a launch test track.
 *   ke     keypad: KE = ½ × m × v² (J)
 *   dial   two dials (mass ×1–×4, speed ×1–×3) and Test: hit the target KE multiple (several settings may be right)
 *   scale  keypad: KE after the mass or speed changes (J)
 * The energy bar is hidden until a test (predict, then test).
 */
const W = 400, H = 236;
const KE_CTX = ["Go-kart", "Bumper car", "Log-flume boat", "Swan pedal boat", "Mini-coaster car"] as const;

export function DialBoard(props: BoardProps) {
  const { st, act, alongIndex, busy } = props;
  const mode = modeOf(st.exercise);
  if (mode === "dial") return <DialControls {...props} />;
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const card = mode === "ke"
    ? <DataCard title="Test card" rows={[["Ride", KE_CTX[p(ex, "ctx")] ?? "Test car"], ["Mass, m", `${p(ex, "mass")} kg`], ["Speed, v", `${p(ex, "v")} m/s`]]} note="KE = ½ × m × v²" />
    : <DataCard title="Test card" rows={[["Before", `${fmtNum(p(ex, "e0"))} J`], ["Mass", p(ex, "mf") === 1 ? "same" : `× ${p(ex, "mf")}`], ["Speed", p(ex, "sf") === 1 ? "same" : p(ex, "sf") === 0.5 ? "× ½" : `× ${p(ex, "sf")}`]]} note="KE = ½ × m × v²" />;
  return (
    <Stage
      ex={ex}
      sub={mode === "ke" ? "Kinetic energy" : "What changes?"}
      scene={<TestTrack st={st} reveal={reveal} />}
      panel={<>
        {card}
        <Method ex={ex} st={st} />
        <Direction st={st} />
        <Keypad st={st} act={act} busy={busy} unit="J" label="Energy keypad" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The test track: car, speed arrow and the KE bar (hidden until found). */
function TestTrack({ st, reveal, tried }: { st: ExerciseState; reveal: boolean; tried?: number | null }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  let label: string, aria: string, barFrac = 0.3, barText = "?";
  if (mode === "ke") {
    const mass = p(ex, "mass"), v = p(ex, "v");
    label = `${mass} kg · ${v} m/s`;
    aria = `Test track: ${KE_CTX[p(ex, "ctx")] ?? "test car"} of ${mass} kilograms moving at ${v} metres per second.${reveal ? ` Kinetic energy ${fmtNum(keJ(mass, v))} joules.` : ""}`;
    if (reveal) { barFrac = 0.7; barText = `${fmtNum(keJ(mass, v))} J`; }
  } else if (mode === "scale") {
    const e0 = p(ex, "e0"), mf = p(ex, "mf"), sf = p(ex, "sf");
    const e1 = scaledKE(e0, mf, sf);
    label = "after the change";
    aria = `Data card. Before: ${e0} joules of kinetic energy. ${mf !== 1 ? `Mass times ${mf}.` : `Speed times ${sf === 0.5 ? "one half" : sf}.`}${reveal ? ` After: ${e1} joules.` : " After: unknown."}`;
    barFrac = 0.2;
    if (reveal) { barFrac = Math.min(1, (0.2 * e1) / e0); barText = `${fmtNum(e1)} J`; }
  } else {
    const t = p(ex, "target");
    label = "test car";
    aria = `Dial test track. Target: ${t} times the starting kinetic energy. Start: times 1.${tried ? ` Last test: ${tried} times.` : " Not tested yet."}`;
    barFrac = tried ? tried / (2 * t) : 1 / (2 * t);
    barText = tried ? `× ${tried}` : "start × 1";
  }
  const maxW = 250;
  const startBar = mode === "scale" ? 0.2 : null;
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="cp-diagram">
      <rect x="0" y="0" width={W} height={H} fill={CP.paper} />
      <path d="M20 112 H380" stroke={INK} strokeWidth="5" />
      <path d="M20 118 H380" stroke={CP.steel} strokeWidth="3" strokeDasharray="10 8" />
      <g transform="translate(150 66)"><CoasterCar /></g>
      <path d="M240 86 H300" stroke={CP.ke} strokeWidth="6" strokeLinecap="round" />
      <path d="M296 76 L312 86 L296 96 Z" fill={CP.ke} stroke={INK} strokeWidth="2" />
      <text x="190" y="58" className="cp-svg-strong cp-halo" textAnchor="middle">{label}</text>
      {/* the KE bar */}
      <text x="20" y="150" className="cp-svg-small">Kinetic energy</text>
      {startBar !== null && (
        <g>
          <rect x="110" y="160" width={maxW * startBar} height="22" fill={CP.ke} opacity="0.45" stroke={INK} strokeWidth="1.5" />
          <text x="20" y="176" className="cp-svg-mini">before</text>
          <text x={116 + maxW * startBar} y="176" className="cp-svg-mini">{fmtNum(p(ex, "e0"))} J</text>
        </g>
      )}
      {mode === "dial" && (
        <g>
          <path d={`M${110 + maxW * 0.5} 154 V200`} stroke={CP.coralDeep} strokeWidth="3" strokeDasharray="5 3" />
          <text x={110 + maxW * 0.5} y="218" className="cp-svg-small cp-halo" textAnchor="middle">target × {p(ex, "target")}</text>
        </g>
      )}
      <g transform={`translate(0 ${startBar !== null ? 30 : 10})`}>
        {mode === "scale" && <text x="20" y="176" className="cp-svg-mini">after</text>}
        <rect x="110" y="160" width={Math.max(6, maxW * Math.min(1, barFrac))} height="22" className={reveal ? "cp-kebar is-model" : "cp-kebar"} stroke={INK} strokeWidth="1.5" />
        <text x={Math.min(372, 118 + maxW * Math.min(1, barFrac))} y="176" className="cp-svg-strong cp-halo">{barText}</text>
      </g>
    </svg>
  );
}

function DialControls({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);
  const target = p(ex, "target");
  const model = f.modelOn && typeof st.model === "string" ? parseDial(st.model) : null;
  const [ma, mb] = model && f.canAct ? model : [a, b];
  const id = dialId(ma, mb);
  const tested = st.eliminated.includes(id);
  const last = typeof st.lastAnswer === "string" ? parseDial(st.lastAnswer) : null;
  const tried = last && st.attempts > 0 ? keFactor(last[0], last[1]) : null;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="cp-step"]:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const stepper = (which: "m" | "s", d: 1 | -1) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.3 });
    if (which === "m") setA((x) => Math.max(DIAL_MASS[0], Math.min(DIAL_MASS[DIAL_MASS.length - 1]!, x + d)));
    else setB((x) => Math.max(DIAL_SPEED[0], Math.min(DIAL_SPEED[DIAL_SPEED.length - 1]!, x + d)));
  };
  const row = (which: "m" | "s", name: string, v: number, max: number) => (
    <div className="cp-dialrow">
      <span className="cp-dialname">{name}</span>
      <button type="button" className="cp-step" data-testid="cp-step" data-value={`${which}-`} aria-label={`${name}: turn down (now times ${v})`} aria-disabled={!f.canAct || !!model || v <= 1} tabIndex={!f.canAct || !!model || v <= 1 ? -1 : undefined} onClick={() => stepper(which, -1)}>−</button>
      <span className={`cp-dialval ${model && f.canAct ? "is-model" : ""}`} aria-hidden="true">× {v}</span>
      <button type="button" className="cp-step" data-testid="cp-step" data-value={`${which}+`} aria-label={`${name}: turn up (now times ${v})`} aria-disabled={!f.canAct || !!model || v >= max} tabIndex={!f.canAct || !!model || v >= max ? -1 : undefined} onClick={() => stepper(which, 1)}>+</button>
    </div>
  );
  return (
    <Stage
      ex={ex}
      sub={`Target: KE × ${target}`}
      extra={{ dial: id }}
      scene={<TestTrack st={st} reveal={f.solved} tried={f.solved ? target : tried} />}
      panel={<>
        <DataCard title="Dial card" rows={[["Target", `KE × ${target}`], ["Dials now", `m × ${ma}, v × ${mb}`]]} note="KE = ½ × m × v²" />
        <Method ex={ex} st={st} />
        <div className="cp-dials" role="group" aria-label="Mass and speed dials" data-cp-idle="true">
          {row("m", "Mass", ma, 4)}
          {row("s", "Speed", mb, 3)}
        </div>
        {tried !== null && f.canAct && !model && <p className="cp-note" data-testid="cp-tried">Last test gave KE × {tried}; the target is × {target}.</p>}
        {tested && f.canAct && !model && <p className="cp-note">You tested this setting already. Change a dial.</p>}
        <CheckButton st={st} ready={!tested} label={`Test: mass times ${ma}, speed times ${mb}`} text="Test" onPress={() => submit(id)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
