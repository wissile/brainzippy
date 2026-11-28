import { useRef } from "react";
import type { BoardProps } from "../../game/boards";
import { PuppetArt, ShadeArt, Torch } from "./art";
import { ChoiceCards } from "./Cards";
import { PUPPETS, parseShade } from "./generator";
import { useCommon, useMissFocus } from "./shared";

/**
 * Shadow Theatre — light travels in straight lines; something that blocks it makes a dark shadow of the same shape.
 *  shadow · the torch shines on a puppet: which is its shadow? (a dark same shape; not a coloured mirror picture, not
 *           another shape). Once tested, the shadow appears on the screen.
 *  side   · the torch shines from the left or right: is the shadow left or right of the puppet? (the far side)
 * (Sorting screens by how much light gets through is in SortBins.tsx.)
 */
export function ShadowBoard(props: BoardProps) {
  const { st } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Shadow Theatre needs a choice answer");
  const puppet = PUPPETS[ex.params?.pup ?? 0] ?? "bunny";
  const { reducedMotion, celebrate, tested } = useCommon(st);
  return (
    <div className={`wf-board mode-shadow ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="shadow" data-tested={tested}>
      <div className="wf-scene wf-stage" role="img" aria-label={`The torch shines on a ${puppet} puppet in front of the screen.${tested ? ` Its shadow is a dark ${puppet} shape.` : ""}`}>
        <svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <rect x="196" y="10" width="96" height="140" rx="8" fill="#FFF7E0" stroke="#2B2140" strokeWidth="4" />
          <path d="M48 86 L292 20 V150 L48 96 Z" fill="#FFF3A6" opacity="0.55" />
          <Torch x={34} y={90} s={1} />
          <g transform="translate(104 40) scale(0.9)"><PuppetArt kind={puppet} look="puppet" /></g>
          {tested ? (
            <g className="wf-appear" transform="translate(200 34) scale(0.9)"><PuppetArt kind={puppet} look="dark" /></g>
          ) : (
            <text x="244" y="92" textAnchor="middle" className="wf-svg-q big">?</text>
          )}
        </svg>
      </div>
      <ChoiceCards
        {...props}
        options={ex.answer.options}
        label="Which is the shadow?"
        describe={(o) => {
          const s = parseShade(o.art);
          return s.kind === "mirror" ? `A colourful ${s.puppet} picture with a face, like a mirror` : `A dark ${s.puppet} shape`;
        }}
        render={(o) => <ShadeArt art={o.art} />}
        showText={false}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? `The shadow is a dark ${puppet} shape, with no colours.` : ""}</p>
    </div>
  );
}

export function SideBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Shadow side needs a choice answer");
  const torchLeft = (ex.params?.torch ?? 0) === 0;
  const puppet = PUPPETS[ex.params?.pup ?? 0] ?? "bunny";
  const { reducedMotion, canAct, celebrate, tested } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  const correct = ex.answer.correct;
  const panel = (id: "l" | "r") => {
    const out = st.eliminated.includes(id);
    const isRight = celebrate && st.lastAnswer === id;
    const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === id;
    const isModel = st.model === id;
    const torchHere = (id === "l") === torchLeft;
    const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
    return (
      <button
        key={id}
        type="button"
        className={`wf-card wf-wall ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
        data-testid="choice"
        data-value={id}
        aria-disabled={!canAct || out}
        tabIndex={out ? -1 : 0}
        aria-label={`The wall ${id === "l" ? "left" : "right"} of the puppet${torchHere ? ", where the torch is" : ""}${state}`}
        onClick={() => canAct && !out && act({ type: "SUBMIT", value: id })}
      >
        <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          {torchHere && (
            <g>
              <path d={id === "l" ? "M30 100 L100 40 V120 Z" : "M70 100 L0 40 V120 Z"} fill="#FFF3A6" opacity="0.7" />
              <Torch x={id === "l" ? 24 : 76} y={104} s={0.7} flip={id === "r"} />
            </g>
          )}
          {tested && id === correct && <g className="wf-appear" transform={`translate(${id === "l" ? 6 : 14} 28) scale(0.8)`}><PuppetArt kind={puppet} look="dark" /></g>}
        </svg>
      </button>
    );
  };
  return (
    <div ref={root} className={`wf-board mode-side ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="side" data-tested={tested}>
      <div className="wf-theatre" role="group" aria-label="Where will the shadow fall?" data-wf-idle="">
        {panel("l")}
        <span className="wf-theatre-puppet" aria-hidden="true">
          <svg viewBox="0 0 100 120" preserveAspectRatio="xMidYMax meet"><g transform="translate(0 16)"><PuppetArt kind={puppet} look="puppet" /></g></svg>
        </span>
        {panel("r")}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? `The torch is on the ${torchLeft ? "left" : "right"}, so the shadow falls on the ${torchLeft ? "right" : "left"}.` : ""}</p>
    </div>
  );
}

