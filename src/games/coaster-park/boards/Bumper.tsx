import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { BumperCar, CP } from "../art";
import { type Car, fmtNum, lighter, modeOf, p } from "../logic";
import { DataCard, Direction, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Bumper Cars (sci.force.interactions): the rink seen from above, two cars about to bump, masses and speeds on
 * their tags. Once the answer is found (or modelled) the force arrows at the contact point appear, drawn equal.
 *   push   choice: who pushes harder? (equal and opposite)
 *   after  choice: whose speed changes more? (the lighter car)
 *   accel  keypad: a = F ÷ m, with the third-law step when the force is given as the other car's push
 */
const W = 400, H = 236;

export function BumperBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const ask: Car = p(ex, "ask") ? "blue" : "red";
  const card = mode === "accel"
    ? <DataCard title="Crash card" rows={[["Push in the bump", `${p(ex, "f")} N`], [`${ask === "red" ? "Red" : "Blue"} car (asked)`, `${p(ex, "mass")} kg`], [`${ask === "red" ? "Blue" : "Red"} car`, `${p(ex, "other")} kg`]]} note="a = F ÷ m" />
    : <DataCard title="Crash card" rows={[["Red car", `${p(ex, "mr")} kg, ${p(ex, "vr") ? `${p(ex, "vr")} m/s` : "parked"}`], ["Blue car", `${p(ex, "mb")} kg, ${p(ex, "vb") ? `${p(ex, "vb")} m/s` : "parked"}`]]} />;
  return (
    <Stage
      ex={ex}
      sub={mode === "push" ? "Who pushes harder?" : mode === "after" ? "After the bump" : "Acceleration"}
      scene={<Rink st={st} reveal={reveal} />}
      panel={<>
        {card}
        <Method ex={ex} st={st} />
        {a.kind === "choice" ? <Options st={st} act={act} busy={busy} options={a.options} label="Answer" /> : <><Direction st={st} /><Keypad st={st} act={act} busy={busy} unit="m/s²" label="Acceleration keypad" /></>}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function Rink({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const accel = mode === "accel";
  const mass: Record<Car, number> = accel
    ? (p(ex, "ask") ? { red: p(ex, "other"), blue: p(ex, "mass") } : { red: p(ex, "mass"), blue: p(ex, "other") })
    : { red: p(ex, "mr"), blue: p(ex, "mb") };
  const speed: Record<Car, number> = accel ? { red: 2, blue: 0 } : { red: p(ex, "vr"), blue: p(ex, "vb") };
  const light = lighter(mass);
  const force = accel ? `${p(ex, "f")} N` : "same size";
  const tag = (c: Car) => `${mass[c]} kg${accel ? "" : speed[c] ? ` · ${speed[c]} m/s` : " · parked"}`;
  const arrowLen = (v: number) => 14 + v * 12;
  const aria = `Bumper car rink from above. The red car on the left${accel ? "" : speed.red ? ` moves right at ${speed.red} metres per second` : " is parked"}, ${mass.red} kilograms. The blue car on the right${accel ? "" : speed.blue ? ` moves left at ${speed.blue} metres per second` : " is parked"}, ${mass.blue} kilograms.${reveal ? ` Force arrows: each car is pushed with the ${accel ? `same ${p(ex, "f")} newton` : "same-size"} force, in opposite directions.${mode === "after" ? ` The lighter ${light} car's speed changes more.` : ""}` : ""}`;
  return (
    <svg className="cp-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="cp-diagram">
      <rect x="6" y="6" width={W - 12} height={H - 12} rx="26" fill="#E7ECF2" stroke={INK} strokeWidth="4" />
      <rect x="18" y="18" width={W - 36} height={H - 36} rx="18" fill="none" stroke={CP.steel} strokeWidth="2" strokeDasharray="8 8" />
      {/* red car (left, facing right) and blue car (right, facing left) */}
      <g transform="translate(66 94)"><BumperCar colour={CP.red} /></g>
      <g transform="translate(334 144) rotate(180)"><BumperCar colour={CP.blue} /></g>
      <text x="101" y="74" className="cp-svg-strong cp-halo" textAnchor="middle">Red: {tag("red")}</text>
      <text x="299" y="178" className="cp-svg-strong cp-halo" textAnchor="middle">Blue: {tag("blue")}</text>
      {!accel && speed.red > 0 && <Arrow x={70} y={168} len={arrowLen(speed.red)} dir={1} colour={CP.steelDark} />}
      {!accel && speed.blue > 0 && <Arrow x={330} y={70} len={arrowLen(speed.blue)} dir={-1} colour={CP.steelDark} />}
      {reveal && (
        <g className="cp-forces">
          <Arrow x={196} y={119} len={52} dir={-1} colour={CP.coralDeep} thick />
          <Arrow x={204} y={119} len={52} dir={1} colour={CP.coralDeep} thick />
          <text x="200" y="146" className="cp-svg-strong cp-halo" textAnchor="middle">{force}</text>
          <text x="200" y="162" className="cp-svg-strong cp-halo" textAnchor="middle">each way</text>
          {mode === "after" && <text x="200" y="208" className="cp-svg-small cp-halo" textAnchor="middle">{light === "red" ? "Red" : "Blue"} car: less mass, bigger change</text>}
          {accel && <text x="200" y="208" className="cp-svg-small cp-halo" textAnchor="middle">a = {p(ex, "f")} ÷ {p(ex, "mass")} = {fmtNum(p(ex, "f") / p(ex, "mass"))} m/s²</text>}
        </g>
      )}
    </svg>
  );
}

function Arrow({ x, y, len, dir, colour, thick = false }: { x: number; y: number; len: number; dir: 1 | -1; colour: string; thick?: boolean }) {
  const end = x + dir * len;
  const w = thick ? 6 : 4;
  return (
    <g>
      <path d={`M${x} ${y} H${end - dir * 8}`} stroke={colour} strokeWidth={w} strokeLinecap="round" />
      <path d={`M${end} ${y} L${end - dir * 12} ${y - 8} L${end - dir * 12} ${y + 8} Z`} fill={colour} stroke={INK} strokeWidth="1.5" />
    </g>
  );
}
