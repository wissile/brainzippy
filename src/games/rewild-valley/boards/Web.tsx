import { INK } from "../../../characters/palette";
import type { BoardProps } from "../../../game/boards";
import type { ExerciseState } from "../../../engine/session";
import { RV, SpeciesGlyph } from "../art";
import { ARROW_LINKS, DECAY_SCENES, FOOD_NAME, modeOf, org, p } from "../logic";
import { DataCard, Method, ModelSteps, Options, Stage, flags } from "./shared";
import { SortBoard } from "./Sort";

/**
 * Web Weaver (nature.web.decomposers): producers, consumers and decomposers, and arrows that follow the energy.
 *   roles   sort survey cards into producer / consumer / decomposer (match; Sort board)
 *   feeds   draw energy arrows: each eater into the bin of its energy source (match; Sort board)
 *   arrow   which arrow shows the energy in one link (choice; the arrow appears once found)
 *   decay   what happens to the matter in dead plants (choice; decomposers appear once found)
 */
const W = 400, H = 236;

export function WebBoard(props: BoardProps) {
  const { st, act, alongIndex, busy, progress } = props;
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (mode === "roles" || mode === "feeds") return <SortBoard {...props} />;
  const a = ex.answer;
  const f = flags(st);
  const reveal = f.solved || f.modelOn;
  const eater = (ARROW_LINKS[p(ex, "li")] ?? ARROW_LINKS[0]!)[1];
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={mode === "arrow" ? "Which way does energy go?" : "Where does dead matter go?"}
      scene={mode === "arrow" ? <ArrowScene st={st} reveal={reveal} /> : <DecayScene st={st} reveal={reveal} />}
      panel={<>
        {mode === "arrow" && <DataCard title="Field note" rows={[]} note={org(eater)!.note} />}
        <Method ex={ex} st={st} />
        {a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label={mode === "arrow" ? "Arrow" : "What happens"} />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function ArrowScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const [food, eater] = ARROW_LINKS[p(st.exercise, "li")] ?? ARROW_LINKS[0]!;
  const fName = FOOD_NAME[food], eName = org(eater)!.name;
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Two survey cards: ${fName} and ${eName}.${reveal ? ` The energy arrow runs from ${fName} to ${eName}.` : " The arrow between them is missing."}`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <text x="16" y="26" className="rv-svg-small rv-halo">One link in the valley's web</text>
      {[{ x: 92, id: food, name: fName }, { x: 308, id: eater, name: eName }].map((c) => (
        <g key={c.name} transform={`translate(${c.x} 112)`}>
          <circle r="46" fill="#fff" stroke={INK} strokeWidth="3" />
          <g transform="translate(-34 -34) scale(1.7)"><SpeciesGlyph id={c.id} /></g>
          <text y="76" textAnchor="middle" className="rv-svg-strong rv-halo">{c.name}</text>
        </g>
      ))}
      {reveal ? (
        <g>
          <path d="M146 112 H246" stroke={RV.warm} strokeWidth="6" />
          <path d="M244 100 L262 112 L244 124 Z" fill={RV.warm} stroke={INK} strokeWidth="1.5" />
          <text x="200" y="98" textAnchor="middle" className="rv-svg-strong rv-halo">energy</text>
        </g>
      ) : (
        <g>
          <path d="M150 112 H250" stroke={RV.slate} strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="200" cy="112" r="16" fill={RV.gold} stroke={INK} strokeWidth="2" />
          <text x="200" y="118" textAnchor="middle" className="rv-svg-strong">?</text>
        </g>
      )}
    </svg>
  );
}

function DecayScene({ st, reveal }: { st: ExerciseState; reveal: boolean }) {
  const sc = p(st.exercise, "sc");
  const what = DECAY_SCENES[sc]?.id === "log" ? "log" : "leaves";
  return (
    <svg className="rv-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Before and after. ${DECAY_SCENES[sc]?.text ?? ""}. ${reveal ? "Months later: fungi and bacteria, helped by worms, have broken it down, and a new shoot grows from the richer soil." : "Months later: unknown."}`} data-testid="rv-diagram">
      <rect width={W} height={H} rx="14" fill={RV.paper} opacity="0.94" />
      <path d="M200 16 V220" stroke={RV.contour} strokeWidth="2" strokeDasharray="5 4" />
      <text x="100" y="30" textAnchor="middle" className="rv-svg-strong rv-halo">Autumn</text>
      <text x="300" y="30" textAnchor="middle" className="rv-svg-strong rv-halo">Next summer</text>
      {/* soil */}
      <rect x="14" y="170" width="172" height="44" fill="#A9845A" stroke={INK} strokeWidth="2" />
      <rect x="214" y="170" width="172" height="44" fill={reveal ? "#7A5A36" : "#A9845A"} stroke={INK} strokeWidth="2" />
      <g transform="translate(58 112) scale(2)"><SpeciesGlyph id={what === "log" ? "log" : sc === 2 ? "grass" : "leaves"} /></g>
      {reveal ? (
        <g>
          <g transform="translate(222 132) scale(0.95)"><SpeciesGlyph id="fungus" /></g>
          <g transform="translate(268 176) scale(0.95)"><SpeciesGlyph id="earthworm" /></g>
          <g transform="translate(222 178) scale(0.8)"><SpeciesGlyph id="bacteria" /></g>
          <path d="M330 170 V128" stroke={RV.meadowDeep} strokeWidth="4" />
          <path d="M330 140 C318 128 312 132 310 122 C322 120 328 128 330 140 Z M330 132 C342 120 348 124 350 114 C338 112 332 120 330 132 Z" fill={RV.meadowDeep} stroke={INK} strokeWidth="1.5" />
          <text x="300" y="66" textAnchor="middle" className="rv-svg-small rv-halo">nutrients back in the soil</text>
          <path d="M300 74 V94" stroke={RV.warm} strokeWidth="3" />
        </g>
      ) : (
        <g>
          <circle cx="300" cy="120" r="22" fill={RV.gold} stroke={INK} strokeWidth="2" />
          <text x="300" y="127" textAnchor="middle" className="rv-svg-strong">?</text>
        </g>
      )}
    </svg>
  );
}
