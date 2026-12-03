import { useEffect, useState } from "react";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { RV, WebDiagram, webDiagramAria } from "../art";
import { rippleOf } from "../hints";
import { ORG_IDS, type OrgId, eatersOf, foodsOf, modeOf, org, p, predict } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, Ticks, flags, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Ripple Effects (nature.web.change): a species leaves or returns; predict the effects through the valley's food web
 * model (arrows show energy, food → eater). Effects are "likely" changes in a simplified model, labelled on the board.
 *   first   one arrow away: its food goes the opposite way, its predators the same way (choice)
 *   direct  tick every population one arrow away: its food AND its predators (set)
 *   second  two arrows away along one path (choice)
 */
const W = 400, H = 236;
const BADGE = { up: "↑", down: "↓", same: "=" } as const;

export function RippleBoard(props: BoardProps) {
  const { st, act, alongIndex, busy, progress } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "direct") return <DirectBoard {...props} />;
  const a = ex.answer;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "first" ? "One arrow away" : "Two arrows away"}
      scene={<RippleScene st={st} />}
      panel={<>
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Prediction" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function RippleScene({ st }: { st: ExerciseState }) {
  const ex = st.exercise;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const r = rippleOf(ex);
  const e = predict(r.changed, r.dir, r.t);
  const mid = modeOf(ex) === "second" ? [...foodsOf(r.changed), ...eatersOf(r.changed)].find((x) => [...foodsOf(x), ...eatersOf(x)].includes(r.t)) : undefined;
  const marks: Partial<Record<OrgId, "changed" | "ask" | "on">> = { [r.changed]: "changed", [r.t]: "ask" };
  const tags: Partial<Record<OrgId, string>> = { [r.changed]: r.dir > 0 ? "+" : "−", [r.t]: reveal ? BADGE[e] : "?" };
  if (reveal && mid) {
    marks[mid] = "on";
    tags[mid] = BADGE[predict(r.changed, r.dir, mid)];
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
