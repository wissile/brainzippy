import { useEffect, useState } from "react";
import type { BoardProps } from "../../../game/boards";
import type { GearId } from "../data";
import { BiomeScene, GearIcon, WorldMap } from "../art";
import { modeOf, tripOf } from "../logic";
import { CheckButton, Method, ModelSteps, Options, Stage, Ticks, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Backpack Packer: the landing postcard of the biome, the pen pal's letter (place, season, weather), and the gear.
 *   pack        tick everything that helps, nothing useless, then Check (set)
 *   leave       which one stays at home? (choice)
 *   rainforest  Ripple's map with the tropics shaded: tick every continent with tropical rainforest (set)
 */
export function PackBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const mode = modeOf(ex);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const [ticked, setTicked] = useState<string[]>([]);
  const trip = tripOf(ex);
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    // keep the right ticks; a wrong one the engine greyed out is dropped
    setTicked((t) => t.filter((x) => !st.eliminated.includes(x)));
    if (kb.current) focusFirstSoon(st.hintStage >= 2 ? ['[data-testid="done"]'] : ['[data-testid="choice"]:not([aria-disabled="true"])', '[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const model = st.hintStage === 2 && Array.isArray(st.model) ? (st.model as string[]) : null;
  const icon = mode === "rainforest" ? undefined : (o: { id: string }) => <GearIcon id={o.id as GearId} />;
  const solved = st.phase === "solved" || (st.phase === "feedback" && st.feedback?.correct);
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={mode === "rainforest" ? "Ripple's rainforest map" : mode === "leave" ? "Leave one out" : "Pack for the trip"}
      scene={
        mode === "rainforest" ? (
          <div className="ya-mapbox"><WorldMap tropics labels glow={model ?? (solved && a.kind === "set" ? a.correct : [])} /></div>
        ) : (
          <div className="ya-postcard" data-testid="ya-diagram">
            <BiomeScene biome={trip.scene} />
            <p className="ya-place-tag">{trip.place.replace(/^the /, "The ")}</p>
          </div>
        )
      }
      panel={<>
        {mode !== "rainforest" && (
          <p className="ya-letter" data-testid="ya-letter"><span className="ya-letter-from">Pen-pal letter</span>{trip.letter}</p>
        )}
        <Method ex={ex} st={st} />
        {mode === "leave" && a.kind === "choice" ? (
          <Options st={st} act={act} busy={busy} options={a.options} label="Leave at home" icon={icon} cols={2} />
        ) : a.kind === "set" ? (
          <>
            <Ticks st={st} options={a.options} ticked={ticked} setTicked={setTicked} label={mode === "rainforest" ? "Continents with tropical rainforest" : "Gear to pack"} icon={icon} />
            <CheckButton
              st={st}
              ready={(model ?? ticked).length > 0}
              label={(model ?? ticked).length ? (mode === "rainforest" ? "Check the continents" : "Check the backpack") : "Check: tick something first"}
              onPress={() => submit(model ?? ticked)}
            />
          </>
        ) : null}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
