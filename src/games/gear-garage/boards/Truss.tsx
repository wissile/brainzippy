import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { KIND_GLYPH, TrussSvg, trussLayout } from "../art";
import { memberWords, rafterForce, supportPush, trussCase, zeroReason } from "../generator";
import { KIND_WORD, KING, type Kind, fmtQ, kindOf, modeOf, p } from "../logic";
import { CheckButton, DataCard, Frame, Keypad, Method, ModelSteps, Options, Stage, flags, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Roof Truss (engr.struct.forces). The garage roof truss, pin-jointed, with example loads at the joints; every force
 * comes from the exact solver (method of joints). State is never shown by colour alone: tags carry T, C or 0, tension
 * members are drawn double, compression thick and no-force dashed. The cut test's arrows are given as text too.
 *   member  is the highlighted member in tension, compression or carrying no force? (choice)
 *   label   every member is a button cycling T / C / 0, then Check (match; a first miss says how many are wrong)
 *   zero    which of three highlighted members carries no force? (choice)
 *   force   the force in each rafter of the king post truss (keypad, kN)
 *   hoist   the hoist moves from the apex to the middle of the tie: which member goes from no force to tension?
 */
/** The loads note: "Example loads." always shows; the model's assumptions give way to the method card on phones. */
const NOTE = <>Example loads.<span className="gg-foot-model"> In this model, members are joined by pins and loads sit on the joints.</span></>;

export function TrussBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "label": return <LabelBoard {...props} />;
    case "force": return <ForceBoard {...props} />;
    case "hoist": return <HoistBoard {...props} />;
    default: return <PickBoard {...props} />;
  }
}

function caseOfEx(ex: BoardProps["st"]["exercise"]) {
  return trussCase({ tr: p(ex, "tr"), lc: p(ex, "lc"), kN: p(ex, "kN") });
}
/** The loads are symmetric, so each support pushes up half the total (review H2: stated, never left to moments). */
const pushNote = (ex: BoardProps["st"]["exercise"]) => `Each support pushes up ${supportPush({ tr: p(ex, "tr"), lc: p(ex, "lc"), kN: p(ex, "kN") })} kN. `;

/** member and zero: highlighted members, options in the panel. */
function PickBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const { t, loads, sol } = caseOfEx(ex);
  const zero = modeOf(ex) === "zero";
  const asked = zero ? [p(ex, "z"), p(ex, "o0"), p(ex, "o1")].map((i) => t.members[i]!.id).sort() : [t.members[p(ex, "mb")]!.id];
  const reveal = f.solved || f.modelOn;
  const kinds: Record<string, Kind> = reveal ? Object.fromEntries(asked.map((m) => [m, kindOf(sol.force[m]!)])) : {};
  const one = asked[0]!;
  const cut = !zero && reveal ? { member: one, kind: kindOf(sol.force[one]!) } : null;
  const L = trussLayout(t, loads);
  const zr = zero ? zeroReason(t, loads, t.members[p(ex, "z")]!.id) : null;
  const cutText = cut ? ` Cut test on ${one}: ${cut.kind === "T" ? "the joints would spring apart, arrows pointing outward: tension" : "the joints would push together, arrows pointing inward: compression"}.` : "";
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={t.name}
      scene={<Frame w={L.w} h={L.h} label={`${t.name} with example loads. Highlighted: ${asked.join(", ")}.${reveal ? ` ${asked.map((m) => `${m}: ${KIND_WORD[kindOf(sol.force[m]!)]}`).join("; ")}.` : ""}${cutText}${reveal && zr ? ` Joint ${zr.joint} shows it.` : ""} ${pushNote(ex)}`} svg={<TrussSvg t={t} loads={loads} glow={asked} kinds={kinds} cut={cut} />} />}
      panel={<>
        <p className="gg-foot" data-testid="gg-push">{pushNote(ex)}{NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label={zero ? "Carries no force" : `Member ${one} is in`} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

const next = (k: Kind | undefined): Kind => (k === "T" ? "C" : k === "C" ? "Z" : "T");

function LabelBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const { t, loads } = caseOfEx(ex);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [lab, setLab] = useState<Record<string, Kind>>({});
  useEffect(() => setLab({}), [ex.id]);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, Kind>) : null;
  const shown: Record<string, Kind | undefined> = model && f.canAct ? model : lab;
  const a = ex.answer;
  const wrongCount = a.kind === "match" && st.hintStage === 1 && st.lastAnswer && typeof st.lastAnswer === "object" && !Array.isArray(st.lastAnswer)
    ? Object.keys(a.pairs).filter((k) => (st.lastAnswer as Record<string, string>)[k] !== a.pairs[k]).length : 0;
  const ready = t.members.every((m) => shown[m.id]);
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !kb.current) return;
    focusFirstSoon(['[data-testid="done"]', '[data-testid="gg-member"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = trussLayout(t, loads);
  const off = !f.canAct || !!model;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={t.name}
      extra={{ labelled: Object.keys(lab).length }}
      scene={<Frame w={L.w} h={L.h} label={`${t.name} with example loads. Your labels: ${t.members.map((m) => `${m.id} ${shown[m.id] ? KIND_WORD[shown[m.id]!] : "not labelled"}`).join("; ")}.`} svg={<TrussSvg t={t} loads={loads} kinds={shown} />} />}
      panel={<>
        <p className="gg-legend"><b>T</b> tension · <b>C</b> compression · <b>0</b> no force</p>
        <p className="gg-foot" data-testid="gg-push">{pushNote(ex)}Example loads.</p>
        <Method ex={ex} st={st} lead={wrongCount > 0 && f.canAct && !model ? { text: `${wrongCount === 1 ? "1 label is wrong." : `${wrongCount} labels are wrong.`} Check them with the cut test.`, testid: "gg-wrongcount" } : undefined} />
        <div className={`gg-members n-${t.members.length}`} role="group" aria-label="Truss members" data-gg-idle="true" style={{ "--left": 5 - (t.members.length % 5) } as React.CSSProperties}>
          {t.members.map((m) => {
            const k = shown[m.id];
            return (
              <button
                key={m.id}
                type="button"
                className={`gg-member ${k ? `is-${k}` : ""} ${model && f.canAct ? "is-model" : ""} ${f.solved ? "is-right" : ""}`}
                data-testid="gg-member"
                data-value={m.id}
                data-kind={k ?? ""}
                aria-label={`${memberWords(t, m.id)}. Currently: ${k ? KIND_WORD[k] : "not labelled"}.${model && f.canAct ? " (worked answer)" : off ? "" : " Press to change."}`}
                aria-disabled={off} tabIndex={off ? -1 : undefined}
                onClick={() => {
                  if (off) return;
                  busy?.();
                  audio.play("tap", { gain: 0.3 });
                  setLab((s) => ({ ...s, [m.id]: next(s[m.id]) }));
                }}
              >
                <span className="gg-member-id">{m.id}</span>
                <span className="gg-member-kind" aria-hidden="true">{k ? KIND_GLYPH[k] : "?"}</span>
              </button>
            );
          })}
          {/* on phones Check takes the members grid's last free cells (the diagram keeps its room after a miss) */}
          <CheckButton st={st} ready={ready} label={ready ? "Check the labels" : "Check (label every member first)"} text="Check" onPress={() => submit(model ?? (lab as Record<string, string>))} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ForceBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const P = p(ex, "kN");
  const L = trussLayout(KING, { C: P });
  const reveal = f.solved || f.modelOn;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Force in a rafter"
      scene={<Frame w={L.w} h={L.h} label={`King post truss: ${P} kN at the apex C; rafters AC and BC are highlighted. Each rafter is 5 long: 3 across and 4 up.${reveal ? ` Each rafter: ${fmtQ(rafterForce(P))} kN, compression.` : ""}`} svg={<>
        <TrussSvg t={KING} loads={{ C: P }} glow={["AC", "BC"]} kinds={reveal ? { AC: "C", BC: "C" } : {}} />
        <text x={L.ox + 1.5 * L.u - 34} y={L.oy - 2 * L.u - 6} textAnchor="end" className="gg-svg-small gg-halo">5</text>
        <text x={L.ox + 1.5 * L.u} y={L.oy + 46} textAnchor="middle" className="gg-svg-small gg-halo">3</text>
        <text x={L.ox + 3 * L.u + 9} y={L.oy - 2 * L.u + 6} className="gg-svg-small gg-halo">4</text>
      </>} />}
      panel={<>
        <DataCard rows={[["Apex load", `${P} kN`], ["Each rafter", "5 long, rises 4"]]} />
        <p className="gg-foot">{NOTE}</p>
        <Method ex={ex} st={st} />
        {f.solved && <p className="gg-chip" data-testid="gg-forcechip">{fmtQ(rafterForce(P))} kN · compression</p>}
        <Keypad st={st} act={act} busy={busy} unit="kN" label="Type the force in each rafter" />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function HoistBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const H = p(ex, "kN");
  const L = trussLayout(KING, { D: H });
  const reveal = f.solved || f.modelOn;
  const after: Record<string, Kind> = { AC: "C", BC: "C", AD: "T", DB: "T", CD: "T" };
  const opts = ex.answer.kind === "choice" ? ex.answer.options.map((o) => o.id) : [];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="The hoist moves"
      scene={<Frame w={L.w} h={L.h} label={`King post truss. The ${H} kN hoist was at the apex C (dashed) and now hangs at D.${reveal ? " After the move: rafters compression, tie tension, king post CD tension." : ""}`} svg={<TrussSvg t={KING} loads={{ D: H }} ghostLoad="C" glow={opts} kinds={reveal ? after : {}} />} />}
      panel={<>
        <DataCard rows={[["Before", `${H} kN at C`], ["After", `${H} kN at D`]]} />
        <p className="gg-foot">{NOTE}</p>
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Changes from no force to tension" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
