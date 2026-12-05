import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { RV, WebDiagram, webDiagramAria } from "../art";
import { rippleOf } from "../hints";
import { type Effect, ORG_IDS, type OrgId, cap as capS, eatersOf, foodsOf, modeOf, org, p, predict } from "../logic";
import { CheckButton, Method, ModelSteps, Stage, Ticks, flags, focusFirstSoon, focusSoon, useDrag, useFocusAfterMiss, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Ripple Effects (nature.web.change): a species leaves or returns; predict the effects through the valley's food web
 * model (arrows show energy, food → eater). Effects are "likely" changes in a simplified model, labelled on the board.
 *   first   one arrow away: its food goes the opposite way, its predators the same way (choice)
 *   direct  tick every population one arrow away: its food AND its predators (set)
 *   second  two arrows away along one path (choice)
 * first/second are hands-on (M7): the child puts a ↑ / ↓ / = badge on the asked species along the path (drag a badge
 * onto its slot, or tap/Enter a badge). In `second` the species in the middle has its own slot for working the change
 * out one arrow at a time: select it (tap/Enter) or drag a badge onto it; that badge is shown on the web and is not
 * marked. A badge placed on the asked species is the answer.
 */
const W = 400, H = 236;
const BADGE = { up: "↑", down: "↓", same: "=" } as const;

const midOf = (ex: BoardProps["st"]["exercise"]) => {
  const r = rippleOf(ex);
  return modeOf(ex) === "second" ? [...foodsOf(r.changed), ...eatersOf(r.changed)].find((x) => [...foodsOf(x), ...eatersOf(x)].includes(r.t)) : undefined;
};
const EFFECT_WORD: Record<Effect, string> = { up: "increase", down: "decrease", same: "stay the same" };

export function RippleBoard(props: BoardProps) {
  const { st, act, alongIndex, busy, progress } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  const [midVal, setMidVal] = useState<Effect | null>(null);
  useEffect(() => setMidVal(null), [ex.id]);
  if (mode === "direct") return <DirectBoard {...props} />;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "first" ? "One arrow away" : "Two arrows away"}
      scene={<RippleScene st={st} midVal={midVal} />}
      panel={<>
        <Method ex={ex} st={st} />
        <BadgePath st={st} act={act} busy={busy} midVal={midVal} setMidVal={setMidVal} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

/** The path's slots (the middle species in `second`, then the asked species) and the three badges to put on them. */
function BadgePath({ st, act, busy, midVal, setMidVal }: Pick<BoardProps, "st" | "act" | "busy"> & { midVal: Effect | null; setMidVal: (e: Effect | null) => void }) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const r = rippleOf(ex);
  const mid = midOf(ex);
  const [slot, setSlot] = useState<"mid" | "target">("target");
  useFocusAfterMiss(st, '.rv-chip.is-model, .rv-chip:not([aria-disabled="true"])');
  useEffect(() => setSlot("target"), [st.phase]);
  const options = a.kind === "choice" ? a.options : [];
  const right = a.kind === "choice" ? [a.correct, ...(a.also ?? [])] : [];
  const reveal = f.solved || f.modelOn;
  const shownTarget: string | null = f.modelOn && f.canAct && typeof st.model === "string" ? st.model : f.solved && typeof st.lastAnswer === "string" ? st.lastAnswer : null;
  const place = (val: string, where: "mid" | "target") => {
    if (!f.canAct || st.eliminated.includes(val)) return;
    audio.play("tap", { gain: 0.4 });
    if (where === "mid" && mid && !reveal) {
      setMidVal(val as Effect);
      setSlot("target");
      if (kb.current) focusSoon('[data-testid="rv-slot"][data-value="target"]');
      return;
    }
    submit(val);
  };
  const drag = useDrag((id, target) => target.startsWith("slot-") && place(id, target.slice(5) as "mid" | "target"), f.canAct);
  const tName = capS(org(r.t)!.plural);
  const slots: { key: "mid" | "target"; name: string; arrows: string; val: string | null }[] = [
    ...(mid ? [{ key: "mid" as const, name: capS(org(mid)!.plural), arrows: "1 arrow", val: reveal ? predict(r.changed, r.dir, mid) : midVal }] : []),
    { key: "target", name: tName, arrows: mid ? "2 arrows" : "1 arrow", val: shownTarget },
  ];
  return (
    <div className="rv-badgepath">
      <div className={`rv-slots n-${slots.length}`} role="group" aria-label="The path from the change">
        {slots.map((s) => {
          const selected = slot === s.key && slots.length > 1 && f.canAct && !reveal;
          return (
            <button
              key={s.key}
              type="button"
              className={`rv-slot ${selected ? "is-selected" : ""} ${s.val ? "is-filled" : ""} ${s.key === "target" ? "is-target" : ""}`}
              data-testid="rv-slot"
              data-value={s.key}
              data-drop={`slot-${s.key}`}
              aria-pressed={slots.length > 1 ? slot === s.key : undefined}
              aria-label={`${s.name}, ${s.arrows} away: ${s.val ? `they ${EFFECT_WORD[s.val as Effect]}` : "no badge yet"}${s.key === "mid" ? ". Working step: select, then pick a badge" : ". Your answer goes here: pick a badge"}`}
              aria-disabled={!f.canAct || reveal || slots.length === 1} tabIndex={!f.canAct || reveal || slots.length === 1 ? -1 : undefined}
              onClick={() => {
                if (!f.canAct || reveal || slots.length === 1) return;
                audio.play("tap", { gain: 0.3 });
                setSlot(s.key);
                if (kb.current) focusSoon('.rv-chip:not([aria-disabled="true"])');
              }}
            >
              <span className="rv-slot-name">{s.name} <small>({s.arrows})</small></span>
              <span className="rv-slot-badge" aria-hidden="true">{s.val ? BADGE[s.val as Effect] : "?"}</span>
            </button>
          );
        })}
      </div>
      <div className="rv-chips" role="group" aria-label="Badges" data-rv-idle="true">
        {options.map((o) => {
          const out = st.eliminated.includes(o.id);
          const picked = st.lastAnswer === o.id;
          const isModel = f.modelOn && st.model === o.id && f.canAct;
          const cls = ["rv-opt", "rv-chip", f.solved && picked && right.includes(o.id) ? "is-right" : "", f.wrongNow && picked ? "is-wrong" : "", out ? "is-out" : "", isModel ? "is-model" : "", drag.dragging === o.id ? "is-drag" : ""].join(" ");
          const where = slot === "mid" && mid && !reveal ? `${capS(org(mid)!.plural)} (working step)` : tName;
          return (
            <button
              key={o.id}
              type="button"
              className={cls}
              style={drag.style(o.id)}
              data-testid="choice"
              data-value={o.id}
              aria-label={`Put "${BADGE[o.id as Effect]} ${o.text}" on ${where}${out ? " (checked: not this one)" : f.solved && picked ? " (correct)" : ""}`}
              aria-disabled={!f.canAct || out} tabIndex={!f.canAct || out ? -1 : undefined}
              {...drag.handlers(o.id)}
              onClick={() => {
                if (drag.wasDrag() || !f.canAct || out) return;
                place(o.id, slot);
              }}
            >
              <span className="rv-chip-badge" aria-hidden="true">{BADGE[o.id as Effect]}</span>
              <span className="rv-opt-text">{o.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RippleScene({ st, midVal }: { st: ExerciseState; midVal: Effect | null }) {
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const r = rippleOf(ex);
  const e = predict(r.changed, r.dir, r.t);
  const mid = midOf(ex);
  const marks: Partial<Record<OrgId, "changed" | "ask" | "on">> = { [r.changed]: "changed", [r.t]: "ask" };
  const tags: Partial<Record<OrgId, string>> = { [r.changed]: r.dir > 0 ? "+" : "−", [r.t]: reveal ? BADGE[e] : "?" };
  if (mid && (reveal || midVal)) {
    marks[mid] = "on";
    tags[mid] = BADGE[reveal ? predict(r.changed, r.dir, mid) : midVal!];
  }
  const chain = mid ? [r.changed, mid, r.t] : [r.changed, r.t];
  const linksOn = reveal ? chain.slice(1).map((b, i) => (foodsOf(chain[i]!).includes(b) ? [b, chain[i]!] as const : [chain[i]!, b] as const)) : [];
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${webDiagramAria()} ${cap(org(r.changed)!.plural)} ${r.dir > 0 ? "return" : "leave"}; the question is about the ${org(r.t)!.plural}.${reveal ? ` They ${e === "up" ? "increase" : e === "down" ? "decrease" : "stay the same"}.` : ""}`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <text x="10" y="20" className="rv-svg-small rv-halo">Simplified model · arrow = energy</text>
      <WebDiagram marks={marks} tags={tags} linksOn={linksOn} />
    </svg>
  );
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function DirectBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [ticked, setTicked] = useState<string[]>([]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    if (kb.current) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const x = ORG_IDS[p(ex, "x")] ?? "vole";
  const reveal = f.solved || f.modelOn;
  const near = [...foodsOf(x), ...eatersOf(x)];
  const marks: Partial<Record<OrgId, "changed" | "on">> = { [x]: "changed" };
  if (reveal) for (const n of near) marks[n] = "on";
  const linksOn = reveal ? [...foodsOf(x).map((fd) => [fd, x] as const), ...eatersOf(x).map((e) => [x, e] as const)] : [];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Direct links"
      scene={
        <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${webDiagramAria()} ${cap(org(x)!.plural)} ${p(ex, "dir") ? "return" : "leave"}.${reveal ? ` One arrow away: ${near.map((n) => org(n)!.plural).join(" and ")}.` : ""}`} data-testid="rv-diagram">
          <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
          <text x="10" y="20" className="rv-svg-small rv-halo">Simplified model · arrow = energy</text>
          <WebDiagram marks={marks} tags={{ [x]: p(ex, "dir") ? "+" : "−" }} linksOn={linksOn} />
        </svg>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="rv-tickwrap">
          {a.kind === "set" && <Ticks st={st} options={a.options} ticked={ticked} setTicked={setTicked} label="Populations: tick every one that changes directly" outLabel="not one arrow away" />}
          <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `Check: ${shown.length} ticked` : "Check: tick at least one population first"} text="Check" onPress={() => submit(shown)} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
