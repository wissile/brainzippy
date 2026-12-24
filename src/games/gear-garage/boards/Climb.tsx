import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { HillScene } from "../art";
import { GAME_NUMBERS, climbAnswer, climbOf, fmtRmin } from "../generator";
import { DataCard, Frame, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Hill Climb Day (the finale, engr.mech.gears): the chosen kart stalled on the steep part of Lookout Hill (a wheel chock
 * holds it; test karts carry sandbags and the Pedal-Bot, never a passenger). The kart log gives the game numbers;
 * choose the rear sprocket: the smallest that still climbs (levels 0–4), then the one that meets every rule: the climb plus the flat speed (5–6), plus the price
 * against the budget left (7). A sprocket can be tapped, chosen by keyboard, or dragged onto the kart. On a right answer the kart climbs to the flag (reduced motion: it jumps there).
 */
const W = 400, H = 236;
const STALL_AT = 0.5, SUMMIT_AT = 0.86, CLIMB_MS = 1800;
/** Where the kart is: stalled, then (once solved) it drives up to the flag; with reduced motion it is simply there. */
function useKartAt(done: boolean) {
  const [at, setAt] = useState(done ? SUMMIT_AT : STALL_AT);
  useEffect(() => {
    if (!done) return void setAt(STALL_AT);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return void setAt(SUMMIT_AT);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const u = Math.min(1, (t - t0) / CLIMB_MS);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2; // ease in and out
      setAt(STALL_AT + (SUMMIT_AT - STALL_AT) * e);
      if (u < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [done]);
  return at;
}
export function ClimbBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const c = climbOf(ex);
  const rules = (ex.params?.rules ?? 1) as 1 | 2 | 3;
  const done = f.solved;
  const [replay, setReplay] = useState(0);
  const kartAt = useKartAt(done);
  const right = climbAnswer(c, rules);
  const rows: [string, string][] = [
    ["Front sprocket", `${c.f} teeth`],
    ["Stalled on", `${c.r0}-tooth rear`],
    ["Pedal-Bot push", `${c.tp}`],
    ["Steep part needs", `push ≥ ${c.need}`],
  ];
  if (rules >= 2) rows.push(["Flat needs", `front ÷ rear ≥ ${fmtRmin(c)}`]);
  if (rules >= 3) rows.push(["Budget left", `$${c.left}`]);
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={rules === 1 ? "Smallest that climbs" : rules === 2 ? "Climb and flat speed" : "Every rule and the budget"}
      scene={
        <div className="gg-climbwrap" data-drop="kart">
          <Frame w={W} h={H} label={`Lookout Hill. ${done ? `The kart, now on the ${c.opts[right]}-tooth rear sprocket, has climbed to the summit flag.` : "The kart is stopped on the steep part, a wheel chock holding it."}`} svg={<HillScene w={W} h={H} at={kartAt} stalled={!done} key={done ? "up" : `stall${replay}`} />} />
          {!done && say && (
            <button type="button" className="gg-replay" data-testid="gg-replaystall" aria-label="Hear what happened on the steep part" onClick={() => { audio.play("tap", { gain: 0.3 }); setReplay((r) => r + 1); void say("gg.test.stalls"); }}>
              What happened?
            </button>
          )}
        </div>
      }
      panel={<>
        <DataCard title={`Kart log · ${GAME_NUMBERS.toLowerCase().replace(".", "")}`} rows={rows} note="Wheel push = pedal push × rear teeth ÷ front teeth." />
        <Method ex={ex} st={st} />
        {ex.answer.kind === "choice" && <Options st={st} act={act} busy={busy} options={ex.answer.options} label="Fit the" dropTarget="kart" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
