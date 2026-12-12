import { useState } from "react";
import { Hoot } from "../../../characters/Crew";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { HomeThumb, PenPalScene } from "../art";
import { clueOf, modeOf, penpalOf } from "../logic";
import { Method, ModelSteps, Options, Stage } from "./shared";

/**
 * Pen-Pal Table: Hoot brings a letter. Home and food letters show the place (buildings or crops, never people) and ask
 * why it fits; "which home fits?" letters describe a place and offer three homes, each built for a different problem
 * (floods, heat, snow and cold); "which sentence is fair?" asks about the people of one place, not a whole country.
 * The stilt houses are hands-on: the child can raise the lake to the rainy-season level and see the floors stay dry.
 */
export function PenPalBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const mode = modeOf(ex);
  const fit = mode === "fit";
  const pp = penpalOf(ex);
  const clue = clueOf(ex);
  const [rainy, setRainy] = useState(false);
  const stilts = !fit && pp.scene === "stilts";
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={fit ? "Which home fits?" : mode === "fair" ? "A fair sentence" : mode === "home" ? "Homes and place" : "Food and place"}
      scene={
        fit ? (
          <div className="ya-postcard ya-letterscene" data-testid="ya-diagram">
            <div className="ya-bigletter">
              <span className="ya-letter-from">Hoot's letter: a pen pal's place</span>
              <span className="ya-bigletter-text">{clue.text}</span>
            </div>
            <span className="ya-hoot" aria-hidden="true"><Hoot state="idle" size="100%" /></span>
          </div>
        ) : (
          <div className="ya-postcard" data-testid="ya-diagram">
            <PenPalScene scene={pp.scene} flood={rainy} />
            <span className="ya-hoot" aria-hidden="true"><Hoot state="idle" size="100%" /></span>
            {stilts && (
              <button
                type="button"
                className={`ya-season ${rainy ? "is-on" : ""}`}
                data-testid="ya-lake"
                aria-pressed={rainy}
                aria-label={rainy ? "Lower the lake to the dry-season level" : "Raise the lake to the rainy-season level"}
                onClick={() => {
                  audio.play("tap", { gain: 0.3 });
                  busy?.();
                  setRainy((r) => !r);
                }}
              >
                {rainy ? "Rainy season: the lake is high" : "Dry season: raise the lake"}
              </button>
            )}
          </div>
        )
      }
      panel={<>
        {!fit && <p className="ya-letter" data-testid="ya-letter"><span className="ya-letter-from">Hoot's letter</span>{pp.letter}{mode !== "fair" && <> <b>{pp.question}</b></>}</p>}
        <Method ex={ex} st={st} />
        {a.kind === "choice" && (
          <Options st={st} act={act} busy={busy} options={a.options} label={fit ? "This home fits" : mode === "fair" ? "This sentence is fair" : "The reason"} icon={fit ? (o) => <HomeThumb home={o.id} /> : undefined} />
        )}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
