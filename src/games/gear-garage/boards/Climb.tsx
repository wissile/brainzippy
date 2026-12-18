import { useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { HillScene } from "../art";
import { GAME_NUMBERS, climbFails, climbOf, fmtRmin } from "../generator";
import { DataCard, Frame, Method, ModelSteps, Options, Stage, flags } from "./shared";

/**
 * Hill Climb Day (the finale, engr.mech.gears): the chosen kart stalled on the steep part of Lookout Hill (a wheel chock
 * holds it; test karts carry sandbags and the Pedal-Bot, never a passenger). The kart log gives the game numbers;
 * choose the rear sprocket that meets every rule: the climb (levels 0–4), plus the flat speed (5–6), plus the price
 * against the budget left (7). A sprocket can be tapped, chosen by keyboard, or dragged onto the kart. On a right answer the kart climbs to the flag (reduced motion: it jumps there).
 */
const W = 400, H = 236;
export function ClimbBoard({ st, act, alongIndex, busy, progress, say }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const c = climbOf(ex);
  const rules = (ex.params?.rules ?? 1) as 1 | 2 | 3;
  const done = f.solved;
  const [replay, setReplay] = useState(0);
  const right = c.opts.findIndex((o, i) => climbFails(c, rules, o, c.price[i]).length === 0);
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
      sub={rules === 1 ? "The climb rule" : rules === 2 ? "Climb and flat speed" : "Every rule and the budget"}
      scene={
        <div className="gg-climbwrap" data-drop="kart">
          <Frame w={W} h={H} label={`Lookout Hill. ${done ? `The kart, now on the ${c.opts[right]}-tooth rear sprocket, has climbed to the summit flag.` : "The kart is stopped on the steep part, a wheel chock holding it."}`} svg={<HillScene w={W} h={H} at={done ? 0.86 : 0.5} stalled={!done} key={done ? "up" : `stall${replay}`} />} />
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
