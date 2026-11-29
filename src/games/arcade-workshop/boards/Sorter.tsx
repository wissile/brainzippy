import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { AW, PrizeArt } from "../art";
import { examplesOf, labelsOf, testsOf } from "../hints";
import { CHART, LETTERS, SHELF_RULE, SHELF_TEXT, type Shelf, chartXY, modeOf, nearest, p, prizeText, trueShelf, unpack } from "../logic";
import { CheckButton, DataCard, Method, ModelSteps, Options, Stage, Ticks, flags, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Prize Sorter (cs.ai.examples): a tiny in-browser 1-nearest-neighbour sorter over two features of fictional arcade
 * prizes (size across, points up). It learns patterns from examples: it copies the shelf of the closest example.
 *   label    a person labels the training examples (match: prize → shelf; tap, drag or keyboard)
 *   nearest  predict the sorter's shelf for a new prize (choice; the third option: "no answer")
 *   test     tick every test prize the sorter gets wrong (set)
 *   fix      lopsided examples: why it fails, or which fix works (choice)
 */
export function SorterBoard(props: BoardProps) {
  const ex = props.st.exercise;
  const mode = modeOf(ex);
  if (mode === "label") return <LabelBoard {...props} />;
  const { st, act, alongIndex, busy } = props;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const q = unpack(p(ex, "q"));
  return (
    <Stage
      ex={ex}
      sub={mode === "nearest" ? (p(ex, "bias") ? "Lopsided examples" : "Nearest example") : mode === "test" ? "Test it" : p(ex, "q") ? "Pick the fix" : "Why does it fail?"}
      scene={<Chart st={st} reveal={reveal} />}
      panel={<>
        {mode === "nearest" && <DataCard title="New prize" rows={[["Size", String(q.x)], ["Points", String(q.y)]]} note="The sorter copies the closest example" />}
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label={mode === "nearest" ? "Shelf" : "Answer"} />}
        {a.kind === "set" && <Ticks st={st} act={act} busy={busy} options={a.options} label="Test prize the sorter gets wrong" checkLabel="Check the ticked prizes" outText="checked: the sorter gets this one right" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

// ------------------------------------------------------------------------------------------------ the chart
/** Square cells (CHART.U px per unit across and up), so the nearest example by eye is the sorter's nearest. */
const W = 340, H = 256;
const px = (x: number) => CHART.X0 + x * CHART.U;
const py = (y: number) => CHART.Y0 - y * CHART.U;
type Pt = { x: number; y: number };

/**
 * Where a label goes next to a point: of four spots (upper / lower, right / left), the one pointing most away from
 * every line leaving the point and from every nearby point, so labels never sit on the nearest-example lines.
 */
function labelSpot(at: Pt, away: readonly Pt[], w: number): { x: number; y: number; anchor: "start" | "end" } {
  const spots = [
    { dx: 10, dy: -6, anchor: "start" as const }, { dx: 10, dy: 17, anchor: "start" as const },
    { dx: -10, dy: -6, anchor: "end" as const }, { dx: -10, dy: 17, anchor: "end" as const },
  ];
  const score = (sp: (typeof spots)[number]) => {
    const cx = sp.dx + (sp.anchor === "start" ? w / 2 : -w / 2), cy = sp.dy - 6;
    const n = Math.hypot(cx, cy);
    let worst = -1;
    for (const o of away) {
      const vx = o.x - at.x, vy = o.y - at.y, m = Math.hypot(vx, vy);
      if (m < 1) continue;
      worst = Math.max(worst, (cx * vx + cy * vy) / (n * m));
    }
    // stay inside the plot (the key sits right of it)
    const x = at.x + sp.dx + (sp.anchor === "start" ? w : -w);
    const y = at.y + sp.dy;
    return worst + (x > px(6.6) || x < px(0.3) ? 2 : 0) + (y > py(-0.5) - 2 || y - 13 < py(6.5) - 4 ? 2 : 0);
  };
  const best = spots.reduce((b, sp) => (score(sp) < score(b) ? sp : b), spots[0]!);
  return { x: at.x + best.dx, y: at.y + best.dy, anchor: best.anchor };
}

function Marker({ at, shelf }: { at: Pt; shelf: Shelf }) {
  const { x, y } = at;
  return shelf === "spiky"
    ? <path d={`M${x} ${y - 9} L${x + 3} ${y - 3} L${x + 9} ${y - 2} L${x + 4} ${y + 2} L${x + 6} ${y + 9} L${x} ${y + 5} L${x - 6} ${y + 9} L${x - 4} ${y + 2} L${x - 9} ${y - 2} L${x - 3} ${y - 3} Z`} fill={AW.spiky} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
    : <circle cx={x} cy={y} r="7.5" fill={AW.round} stroke={INK} strokeWidth="1.6" />;
}

function Chart({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const ex = st.exercise;
  const mode = modeOf(ex);
  const exs = examplesOf(ex);
  const q = unpack(p(ex, "q"));
  const tests = mode === "test" ? testsOf(ex) : mode === "fix" ? [unpack(p(ex, "t0")), unpack(p(ex, "t1"))] : [];
  const nn = mode === "nearest" ? nearest(exs, q) : null;
  const E = exs.map(chartXY), T = tests.map(chartXY), Q = chartXY(q);
  // nearest-example lines (drawn after the answer; label spots avoid them from the start, so labels never jump)
  const lines: [Pt, Pt][] = [
    ...(nn ? [[Q, E[nn.i]!] as [Pt, Pt]] : []),
    ...(mode === "test" ? tests.map((t, i) => [T[i]!, E[nearest(exs, t).i]!] as [Pt, Pt]) : []),
  ];
  const all: Pt[] = [...E, ...T, ...(mode === "nearest" ? [Q] : [])];
  const awayFrom = (at: Pt) => [...lines.flatMap(([a, b]) => (a === at ? [b] : b === at ? [a] : [])), ...all.filter((o) => o !== at && Math.hypot(o.x - at.x, o.y - at.y) < 3 * CHART.U)];
  const aria = `Prize Sorter chart: size across from 1 to 6, points up from 0 to 6, the same scale both ways. Examples: ${exs.map((e, i) => `${LETTERS[i]} at ${prizeText(e)}, ${trueShelf(e)}`).join("; ")}.${mode === "nearest" ? ` New prize at ${prizeText(q)}.` : ""}${tests.length ? ` Test prizes: ${tests.map((t, i) => `T${i + 1} at ${prizeText(t)}${mode === "fix" ? ", sorted wrong" : ""}`).join("; ")}.` : ""}${reveal && nn ? ` Closest example: ${LETTERS[nn.i]}.` : ""}`;
  return (
    <svg className="aw-diagram aw-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid="aw-diagram">
      <rect width={W} height={H} fill={AW.paper} />
      {/* the person's rule: points 4+ spiky, 2 or fewer round (band at 3 left empty) */}
      <rect x={px(0.5)} y={py(6.5)} width={CHART.U * 6} height={CHART.U * 3} fill="#FBE3E1" />
      <rect x={px(0.5)} y={py(2.5)} width={CHART.U * 6} height={CHART.U * 3} fill="#E1ECFA" />
      {Array.from({ length: 6 }, (_, i) => <path key={`v${i}`} d={`M${px(i + 1)} ${py(-0.5)} V${py(6.5)}`} stroke="#C9D3DE" strokeWidth="1" />)}
      {Array.from({ length: 7 }, (_, i) => <path key={`h${i}`} d={`M${px(0.5)} ${py(i)} H${px(6.5)}`} stroke="#C9D3DE" strokeWidth="1" />)}
      <path d={`M${px(0.5)} ${py(-0.5)} H${px(6.6)} M${px(0.5)} ${py(-0.5)} V${py(6.6)}`} stroke={INK} strokeWidth="2" />
      {Array.from({ length: 6 }, (_, i) => <text key={`xt${i}`} x={px(i + 1)} y={py(-0.5) + 19} className="aw-svg-tick" textAnchor="middle">{i + 1}</text>)}
      {[0, 2, 4, 6].map((y) => <text key={`yt${y}`} x={px(0.5) - 6} y={py(y) + 6} className="aw-svg-tick" textAnchor="end">{y}</text>)}
      <text x={px(6.5) + 6} y={py(-0.5) + 19} className="aw-svg-small aw-halo">size</text>
      <text x={6} y={py(6.5) - 7} className="aw-svg-small aw-halo">points</text>
      {reveal && lines.map(([a, b], i) => <path key={`l${i}`} d={`M${a.x} ${a.y} L${b.x} ${b.y}`} className="aw-nn-line" />)}
      {exs.map((e, i) => {
        const sp = labelSpot(E[i]!, awayFrom(E[i]!), 11);
        return (
          <g key={i}>
            <Marker at={E[i]!} shelf={trueShelf(e)} />
            <text x={sp.x} y={sp.y} textAnchor={sp.anchor} className="aw-svg-strong aw-halo">{LETTERS[i]}</text>
          </g>
        );
      })}
      {mode === "nearest" && (() => {
        const sp = labelSpot(Q, awayFrom(Q), 32);
        return (
          <g className={reveal ? "is-model" : ""}>
            <rect x={Q.x - 8} y={Q.y - 8} width="16" height="16" transform={`rotate(45 ${Q.x} ${Q.y})`} fill={AW.gold} stroke={INK} strokeWidth="2" />
            <text x={sp.x} y={sp.y} textAnchor={sp.anchor} className="aw-svg-strong aw-halo">new</text>
          </g>
        );
      })()}
      {tests.map((t, i) => {
        const at = T[i]!;
        const sp = labelSpot(at, awayFrom(at), 22);
        return (
          <g key={`t${i}`}>
            <rect x={at.x - 8} y={at.y - 8} width="16" height="16" rx="3" fill="#fff" stroke={INK} strokeWidth="2" />
            {trueShelf(t) === "spiky" ? <path d={`M${at.x - 4} ${at.y + 4} L${at.x} ${at.y - 5} L${at.x + 4} ${at.y + 4}`} fill="none" stroke={AW.spiky} strokeWidth="2.4" /> : <circle cx={at.x} cy={at.y} r="3.6" fill="none" stroke={AW.round} strokeWidth="2.4" />}
            <text x={sp.x} y={sp.y} textAnchor={sp.anchor} className="aw-svg-strong aw-halo">{mode === "fix" ? `✗${i + 1}` : `T${i + 1}`}</text>
          </g>
        );
      })}
      {/* key, outside the plot so it never covers a point */}
      <g transform={`translate(${px(6.5) + 12} 30)`}>
        <rect width="78" height="62" rx="6" fill="#fff" stroke={INK} strokeWidth="1.5" />
        <Marker at={{ x: 14, y: 18 }} shelf="spiky" />
        <text x="27" y="24" className="aw-svg-mini">spiky</text>
        <Marker at={{ x: 14, y: 44 }} shelf="round" />
        <text x="27" y="50" className="aw-svg-mini">round</text>
      </g>
    </svg>
  );
}

// ------------------------------------------------------------------------------------------------ label (match)
function LabelBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const qs = labelsOf(ex);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : placed;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    // every prize goes back to the tray and none is marked: with two shelves, marking the wrong ones would hand over
    // the answer; the child relabels with the diagnosed hint ("count the points, not the size") instead
    setPlaced({});
    setSel(null);
    // keyboard users, or anyone whose focus sits on Check (disabled until every prize is labelled again)
    if (kb.current || (document.activeElement as HTMLElement | null)?.dataset.testid === "done") focusSoon(model ? '[data-testid="done"]' : '[data-testid="aw-card"]');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const assign = (id: string, shelf: string) => {
    if (!f.canAct || model) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setPlaced((pl) => ({ ...pl, [id]: shelf }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("bin-") && assign(id, target.slice(4)), f.canAct && !model);
  const tray = items.filter((it) => !shown[it.id]);
  const full = items.every((it) => shown[it.id]);
  const codeOf = (id: string) => {
    const i = items.findIndex((x) => x.id === id);
    return qs[i] ? qs[i]!.x * 10 + qs[i]!.y : 0;
  };
  const letterOf = (id: string) => LETTERS[items.findIndex((x) => x.id === id)] ?? "?";
  const focusNext = () => window.setTimeout(() => {
    const next = document.querySelector<HTMLElement>('[data-testid="aw-card"]');
    (next ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);
  return (
    <Stage
      ex={ex}
      sub={`Label ${items.length} examples`}
      scene={
        <div className="aw-bins" role="group" aria-label="Shelves" data-testid="aw-diagram">
          {(["spiky", "round"] as const).map((t) => {
            const inBin = items.filter((it) => shown[it.id] === t);
            return (
              <div key={t} className={`aw-bin is-${t} ${sel ? "is-ready" : ""}`} data-drop={`bin-${t}`}>
                <button
                  type="button"
                  className="aw-bin-btn"
                  data-testid="aw-bin"
                  data-value={t}
                  data-drop={`bin-${t}`}
                  aria-label={sel ? `Put ${items.find((x) => x.id === sel)?.text} on the ${SHELF_TEXT[t]} (${SHELF_RULE[t]})` : `${SHELF_TEXT[t]}, ${SHELF_RULE[t]}: pick a prize first`}
                  aria-disabled={!f.canAct || !sel || !!model} tabIndex={!f.canAct || !sel || !!model ? -1 : undefined}
                  onClick={() => {
                    if (!sel) return;
                    assign(sel, t);
                    if (kb.current) focusNext();
                  }}
                >
                  <span className="aw-bin-name">{SHELF_TEXT[t]}</span>
                  <span className="aw-bin-rule">{SHELF_RULE[t]}</span>
                </button>
                <ul className="aw-bin-list">
                  {inBin.map((it) => (
                    <li key={it.id}>
                      <button
                        type="button"
                        className={`aw-chip ${model && f.canAct ? "is-model" : ""}`}
                        data-testid="aw-chip"
                        data-value={it.id}
                        aria-label={`${it.text}, on the ${SHELF_TEXT[t]}${model && f.canAct ? " (worked example)" : ". Press to take it off"}`}
                        aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
                        onClick={() => {
                          if (!f.canAct || model) return;
                          setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => id !== it.id)));
                        }}
                      >
                        <PrizeArt code={codeOf(it.id)} />
                        <span>{letterOf(it.id)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="aw-tray is-prizes" role="group" aria-label="Example prizes" data-aw-idle="true">
          {tray.length === 0 && <p className="aw-tray-empty">Every example is labelled</p>}
          {tray.map((it) => (
            <button
              key={it.id}
              type="button"
              className={`aw-prizecard ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""}`}
              style={drag.style(it.id)}
              data-testid="aw-card"
              data-value={it.id}
              aria-pressed={sel === it.id}
              aria-label={`${it.text}: pick, then choose its shelf`}
              aria-disabled={!f.canAct || !!model} tabIndex={!f.canAct || !!model ? -1 : undefined}
              {...drag.handlers(it.id)}
              onClick={() => {
                if (drag.wasDrag() || !f.canAct || model) return;
                audio.play("tap", { gain: 0.3 });
                setSel(sel === it.id ? null : it.id);
                if (kb.current) focusSoon('[data-testid="aw-bin"]');
              }}
            >
              <PrizeArt code={codeOf(it.id)} />
              <span className="aw-prizecard-text"><b>{letterOf(it.id)}</b> {prizeText(qs[items.indexOf(it)]!)}</span>
            </button>
          ))}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the labels" : "Check: label every prize first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
