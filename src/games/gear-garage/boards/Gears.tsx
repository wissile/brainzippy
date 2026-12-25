import type { BoardProps } from "../../../game/boards";
import { ChainDrive, GG, Gear, type GearSpec, INK, TurnArrow, layoutTrain } from "../art";
import { IDEAL, LETTER } from "../generator";
import { BENCH_W, TURN_WORD, type Turn, benchFit, compoundFit, gearTurn, modeOf, p, tradeModules } from "../logic";
import { DataCard, Frame, Keypad, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Gear Bench (engr.mech.gears). Every gear is drawn with exactly its tooth count, meshing gears sit T₁ + T₂ apart, and
 * the teeth interleave, so the picture is the model. Gears turn (at speeds ∝ 1 / teeth, so they stay meshed) only once
 * the item is solved or modelled; the first miss numbers the meshes instead, which checks without giving the answer.
 *   direction  which way does the last gear turn? (choice)        crank     which way must the crank turn? (choice)
 *   turns      driven turns from teeth (keypad)                   tradeoff  most turning force / most speed (choice)
 *   idler      turns past an idler (keypad) or what it changes    compound  two stages on one shaft (keypad)
 *   chain      chain direction · wheel turns per pedal turn · easiest rear sprocket uphill
 */
const W = BENCH_W;
const turnOf = (n: number): Turn => (n === 0 ? "cw" : "ccw");

/** A straight train fitted to the bench (crank included): see benchFit. */
function fitTrain(teeth: readonly number[], labels: readonly string[]) {
  const { module, x0, h } = benchFit(teeth);
  const gears = layoutTrain(teeth, module, x0, h / 2, labels);
  return { gears, module, h };
}
function TrainSvg({ teeth, driver, h, gears, module, showTurns, arrows, meshMarks, crank = true, glowLast = false }: {
  teeth: readonly number[]; driver: Turn; h: number; gears: GearSpec[]; module: number; showTurns: boolean; arrows: (Turn | null)[]; meshMarks: boolean; crank?: boolean; glowLast?: boolean;
}) {
  return (
    <>
      <rect width={W} height={h} rx="14" fill={GG.paper} />
      {gears.map((g, i) => (
        <g key={i}>
          <Gear g={{ ...g, tone: i === 0 ? "yellow" : "steel" }} module={module} spin={showTurns ? gearTurn(driver, i) : null} labelAt={i % 2 ? "bottom" : "top"} labelR={g.label.length > 2 ? (module * Math.max(...teeth.slice(Math.max(0, i - 1), i + 2))) / 2 : undefined} crank={crank && i === 0} glow={glowLast && i === teeth.length - 1} />
          {arrows[i] && <g transform={`translate(${g.x} ${g.y})`}><TurnArrow r={(module * g.teeth) / 2 + module} turn={arrows[i]!} side={i % 2 ? "top" : "bottom"} tone={i === 0 ? INK : GG.tension} /></g>}
        </g>
      ))}
      {meshMarks && gears.slice(0, -1).map((g, i) => {
        // the mark sits on the contact line, moved off the centre line just enough to clear both hubs' tooth counts
        // (small gears), on the side away from a turn arrow (arrows run over the top of odd gears, under even ones)
        const x = g.x + (module * g.teeth) / 2;
        const rMin = (module * Math.min(g.teeth, gears[i + 1]!.teeth)) / 2;
        const arrowOnTop = [i, i + 1].some((j) => arrows[j] && j % 2 === 1);
        const y = g.y + (arrowOnTop ? 1 : -1) * Math.sqrt(Math.max(0, 26 ** 2 - rMin ** 2));
        return (
          <g key={`m${i}`} className="gg-meshmark">
            <circle cx={x} cy={y} r="12" fill={GG.yellow} stroke={INK} strokeWidth="2.5" />
            <text x={x} y={y + 5.5} textAnchor="middle" className="gg-svg-tag">{i + 1}</text>
          </g>
        );
      })}
    </>
  );
}
const trainLabel = (teeth: readonly number[], extra: string) => `Gear bench: ${teeth.map((t, i) => `gear ${LETTER[i]}, ${t} teeth`).join("; ")}. ${extra}`;

export function GearsBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "turns": return <TurnsBoard {...props} />;
    case "tradeoff": return <TradeBoard {...props} />;
    case "idler": return <IdlerBoard {...props} />;
    case "compound": return <CompoundBoard {...props} />;
    case "chain": return <ChainBoard {...props} />;
    default: return <DirectionBoard {...props} />;
  }
}

function DirectionBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const n = p(ex, "n"), driver = turnOf(p(ex, "d"));
  const crank = modeOf(ex) === "crank";
  const teeth = Array.from({ length: n }, (_, i) => p(ex, `t${i}`));
  const { gears, module, h } = fitTrain(teeth, teeth.map((_, i) => LETTER[i]!));
  const reveal = f.solved || f.modelOn;
  const want = gearTurn(driver, n - 1);
  const arrows = teeth.map((_, i) => (reveal ? gearTurn(driver, i) : !crank && i === 0 ? driver : crank && i === n - 1 ? want : null));
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={`${n} gears`}
      extra={{ reveal: reveal ? 1 : 0 }}
      scene={<Frame w={W} h={h} label={trainLabel(teeth, crank ? `Gear ${LETTER[n - 1]} must turn ${TURN_WORD[want]}.` : `Gear A turns ${TURN_WORD[driver]}.`) + (reveal ? ` Every gear: ${teeth.map((_, i) => `${LETTER[i]} ${TURN_WORD[gearTurn(driver, i)]}`).join(", ")}.` : "") + (f.hinted && !reveal ? ` The ${n - 1} meshes are numbered.` : "")} svg={<TrainSvg teeth={teeth} driver={driver} h={h} gears={gears} module={module} showTurns={reveal} arrows={arrows} meshMarks={f.hinted && !reveal} />} />}
      panel={<>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={crank ? "Turn the crank" : `Gear ${LETTER[n - 1]} turns`} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function TurnsBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const ti = p(ex, "ti"), to = p(ex, "to"), k = p(ex, "k");
  const { gears, module, h } = fitTrain([ti, to], ["A · driver", "B"]);
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Count the teeth"
      scene={<Frame w={W} h={h} label={trainLabel([ti, to], `Gear A, the driver, turns ${k} times.`)} svg={<TrainSvg teeth={[ti, to]} driver="cw" h={h} gears={gears} module={module} showTurns={reveal} arrows={["cw", reveal ? "ccw" : null]} meshMarks={false} />} />}
      panel={<>
        <DataCard rows={[["Driver A", `${ti} teeth · ${k} turns`], ["Gear B", `${to} teeth · ? turns`]]} note={IDEAL} />
        <Method ex={ex} st={st} />
        <Keypad st={st} act={act} busy={busy} unit="turns" label="Type how many times gear B turns" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function TradeBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const pairs = [0, 1, 2].map((i) => [p(ex, `a${i}`), p(ex, `b${i}`)] as const);
  const force = p(ex, "ask") === 0;
  const colW = W / 3;
  // each pair is fitted to its own column (only the ratio within a pair matters; tooth counts are printed)
  const mods = tradeModules(pairs);
  const maxR = Math.max(...pairs.map(([a, b], i) => (mods[i]! * Math.max(a, b)) / 2 + mods[i]!));
  const h = Math.round(2 * maxR + 86);
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={force ? "Most turning force" : "Most speed"}
      scene={<Frame w={W} h={h} label={`Three gear pairs. ${pairs.map(([a, b], i) => `Pair ${i + 1}: a ${a}-tooth driver and a ${b}-tooth driven gear`).join(". ")}. ${IDEAL}`} svg={<>
        <rect width={W} height={h} rx="14" fill={GG.paper} />
        {pairs.map(([a, b], i) => {
          const module = mods[i]!;
          const len = a / 2 + b / 2 + (a + b) / 2;
          const x0 = i * colW + (colW - len * module) / 2 - module;
          const gs = layoutTrain([a, b], module, x0, h / 2 - 4, ["", ""]);
          return (
            <g key={i}>
              {i > 0 && <path d={`M${i * colW} 14 V${h - 14}`} stroke={GG.grid} strokeWidth="2" />}
              <text x={i * colW + colW / 2} y="24" textAnchor="middle" className="gg-svg-strong gg-halo">Pair {i + 1}</text>
              {gs.map((g, j) => <Gear key={j} g={{ ...g, tone: j === 0 ? "yellow" : "steel" }} module={module} spin={reveal ? (j === 0 ? "cw" : "ccw") : null} crank={false} />)}
            </g>
          );
        })}
        <text x={W / 2} y={h - 10} textAnchor="middle" className="gg-svg-small gg-halo">Yellow = driver · numbers = teeth</text>
      </>} />}
      panel={<>
        <p className="gg-foot" data-testid="gg-same-driver">Every driver turns at the same speed, with the same turning force. {IDEAL}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={force ? "Most turning force" : "Fastest driven gear"} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function IdlerBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const ti = p(ex, "ti"), tid = p(ex, "tid"), to = p(ex, "to"), k = p(ex, "k");
  const choice = p(ex, "v") === 1;
  const { gears, module, h } = fitTrain([ti, tid, to], ["A · driver", "B · idler", "C"]);
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="The idler"
      scene={<Frame w={W} h={h} label={trainLabel([ti, tid, to], `Gear B is the idler. Gear A turns clockwise${choice ? "" : `, ${k} times`}.`) + (f.hinted && !reveal && choice ? " The 2 meshes are numbered." : "")} svg={<TrainSvg teeth={[ti, tid, to]} driver="cw" h={h} gears={gears} module={module} showTurns={reveal} arrows={["cw", reveal ? "ccw" : null, reveal ? "cw" : null]} meshMarks={f.hinted && !reveal && choice} />} />}
      panel={<>
        {!choice && <DataCard rows={[["Driver A", `${ti} teeth · ${k} turns`], ["Idler B", `${tid} teeth`], ["Gear C", `${to} teeth · ? turns`]]} note={IDEAL} />}
        <Method ex={ex} st={st} />
        {choice && ex.answer.kind === "choice" ? <Options st={st} act={act} busy={busy} options={ex.answer.options} label="The idler changes" /> : <Keypad st={st} act={act} busy={busy} unit="turns" label="Type how many times gear C turns" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function CompoundBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const a = p(ex, "a"), b = p(ex, "b"), c = p(ex, "c"), d = p(ex, "d"), k = p(ex, "k");
  // front view: A meshes B on the left; C (in front, on B's shaft) meshes D on the right. B is drawn behind, dashed.
  const { module, xa } = compoundFit(a, b, c, d);
  const maxR = (module * Math.max(a, b, c, d)) / 2 + module;
  const h = Math.round(2 * maxR + 76);
  const cy = h / 2;
  const xb = xa + (module * (a + b)) / 2, xd = xb + (module * (c + d)) / 2;
  const [ga, gb] = layoutTrain([a, b], module, xa - (module * a) / 2 - module, cy, ["", ""]);
  const [gc, gd] = layoutTrain([c, d], module, xb - (module * c) / 2 - module, cy, ["", ""]);
  const reveal = f.solved || f.modelOn;
  const spin = (t: Turn) => (reveal ? t : null);
  const shaftLabel = b >= c ? `C ${c} in front, on B's shaft` : `B ${b} in front, on C's shaft`;
  const shaftHalf = shaftLabel.length * 5.6; // fallback-font width estimate, in viewBox units
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Two stages"
      scene={<Frame w={W} h={h} label={`Compound gear train, front view. Gear A, the driver, ${a} teeth, meshes with gear B, ${b} teeth. Gear C, ${c} teeth, is fixed on the same shaft as B (the ${b >= c ? "smaller C in front of B" : "smaller B in front of C"}). Gear C meshes with gear D, ${d} teeth.`} svg={<>
        <rect width={W} height={h} rx="14" fill={GG.paper} />
        {/* B and C share a shaft: the larger is drawn behind (translucent), the smaller in front */}
        {b >= c ? <g opacity="0.55"><Gear g={{ ...gb!, x: xb, tone: "navy" }} module={module} spin={spin("ccw")} showTeeth={false} /></g> : <g opacity="0.55"><Gear g={{ ...gc!, x: xb, tone: "navy" }} module={module} spin={spin("ccw")} showTeeth={false} /></g>}
        <Gear g={{ ...ga!, x: xa, tone: "yellow" }} module={module} spin={spin("cw")} crank />
        {b >= c ? <Gear g={{ ...gc!, x: xb }} module={module} spin={spin("ccw")} showTeeth={false} /> : <Gear g={{ ...gb!, x: xb }} module={module} spin={spin("ccw")} showTeeth={false} />}
        <Gear g={{ ...gd!, x: xd }} module={module} spin={spin("cw")} labelAt="top" />
        <text x={xa} y={cy - (module * a) / 2 - module - 10} textAnchor="middle" className="gg-svg-strong gg-halo">A</text>
        {/* the label above names the larger gear (drawn behind); the one below, under every gear, the smaller gear in front
            and the shared shaft (kept on the bench: the wide label may shift sideways) */}
        <text x={xb} y={cy - maxR - 10} textAnchor="middle" className="gg-svg-strong gg-halo">{b >= c ? `B ${b}` : `C ${c}`}</text>
        <text x={Math.min(Math.max(xb, shaftHalf + 8), W - shaftHalf - 8)} y={cy + maxR + 22} textAnchor="middle" className="gg-svg-strong gg-halo">{shaftLabel}</text>
        <text x={xd} y={cy - (module * d) / 2 - module - 10} textAnchor="middle" className="gg-svg-strong gg-halo">D</text>
      </>} />}
      panel={<>
        <DataCard rows={[["Stage 1", `A ${a} → B ${b}`], ["Stage 2", `C ${c} → D ${d}`], ["A turns", `${k}`]]} note="B and C turn together. Ideal gears." />
        <Method ex={ex} st={st} />
        <Keypad st={st} act={act} busy={busy} unit="turns" label="Type how many times gear D turns" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ChainBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const v = p(ex, "v");
  const fr = p(ex, "f"), r = p(ex, "r");
  const reveal = f.solved || f.modelOn;
  const H = 236;
  if (v === 2) {
    const rears = [p(ex, "r0"), p(ex, "r1"), p(ex, "r2")];
    return (
      <Stage
        ex={ex}
        progress={progress}
        sub="Gearing for the hill"
        scene={<Frame w={W} h={H} label={`Chain drive: a ${fr}-tooth front sprocket with the pedals, and three rear sprockets on the back wheel: ${rears.join(", ")} teeth.`} svg={<>
          <rect width={W} height={H} rx="14" fill={GG.paper} />
          <ChainDrive front={fr} rear={rears[2]!} rears={rears} highlight={reveal ? 2 : null} h={H} />
          <text x={W * 0.7} y="26" textAnchor="middle" className="gg-svg-strong gg-halo">Front {fr}</text>
          <text x={W * 0.27} y="26" textAnchor="middle" className="gg-svg-strong gg-halo">Rear: {rears.join(" · ")}</text>
        </>} />}
        panel={<>
          <Method ex={ex} st={st} />
          {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Easiest up the hill" />}
          <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
        </>}
      />
    );
  }
  const d = turnOf(p(ex, "d"));
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Chain and sprockets"
      scene={<Frame w={W} h={H} label={`Chain drive: the pedals turn a ${fr}-tooth front sprocket${v === 0 ? ` ${TURN_WORD[d]}` : ""}; the chain wraps around it and a ${r}-tooth rear sprocket fixed to the back wheel.`} svg={<>
        <rect width={W} height={H} rx="14" fill={GG.paper} />
        <ChainDrive front={fr} rear={r} h={H} spin={reveal ? (v === 0 ? d : "cw") : null} frontTurn={v === 0 ? d : null} rearTurn={v === 0 && reveal ? d : null} />
        <text x={W * 0.7} y="26" textAnchor="middle" className="gg-svg-strong gg-halo">Front {fr} teeth</text>
        <text x={W * 0.27} y="26" textAnchor="middle" className="gg-svg-strong gg-halo">Rear {r} teeth</text>
      </>} />}
      panel={<>
        <Method ex={ex} st={st} />
        {v === 0 && ex.answer.kind === "choice"
          ? <Options st={st} act={act} busy={busy} options={ex.answer.options} label="The rear sprocket turns" />
          : <Keypad st={st} act={act} busy={busy} unit="turns" fraction label="Type the wheel turns for one pedal turn" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
