import type { BoardProps } from "../../game/boards";
import { AfterArt, ChangeArt } from "./art";
import { ChoiceCards } from "./Cards";
import { CHANGES, changeOf, formOf } from "./generator";
import { useCommon } from "./shared";

/**
 * Ice-Lolly Freezer — some changes can be undone by cooling or warming again (melting, freezing); cooking makes
 * something new and can't be undone.
 *  undo     · change cards (before → after): which one can (or, from level 7, can't) be changed back? (choice)
 *  refreeze · the lolly (or chocolate) melted: what happens when it is cold again? It sets again (choice)
 * (Sorting change cards into two boxes is in SortBins.tsx.)
 */
export function FreezerBoard(props: BoardProps) {
  const { st } = props;
  const ex = st.exercise;
  if (ex.answer.kind !== "choice") throw new Error("Freezer needs a choice answer");
  const form = formOf(ex);
  const { reducedMotion, celebrate, tested } = useCommon(st);
  const juice = (ex.params?.what ?? 0) === 0;
  const cant = (ex.params?.q ?? 0) === 1;
  const outcome = (id: string) => (id === "again" ? (juice ? "Frozen again: an ice lolly" : "Hard chocolate again, in a new shape") : id === "puddle" ? "Still runny" : "All gone: an empty " + (juice ? "mould" : "dish"));
  return (
    <div className={`wf-board mode-freezer mode-${form} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode={form} data-tested={tested}>
      {form === "refreeze" && (
        <div className="wf-scene wf-melt" role="img" aria-label={juice ? "A melted ice lolly: runny juice in its mould, going back into the freezer." : "Melted chocolate in a dish, cooling down."}>
          <svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            {juice ? (
              <g>
                <rect x="104" y="8" width="88" height="104" rx="10" fill="#DDF4FF" stroke="#2B2140" strokeWidth="4" />
                <path d="M114 20 H182 M114 100 H182" stroke="#9ED8F2" strokeWidth="4" />
                {[[124, 34], [170, 40], [150, 88]].map(([x, y], i) => <path key={i} d={`M${x! - 6} ${y} H${x! + 6} M${x} ${y! - 6} V${y! + 6}`} stroke="#4D96FF" strokeWidth="3" strokeLinecap="round" />)}
                <g transform="translate(8 34) scale(0.7)"><AfterArt art="after~juice~puddle" /></g>
                <path d="M78 64 H98 M90 56 L100 64 L90 72" fill="none" stroke="#2B2140" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ) : (
              <g>
                <g transform="translate(20 20) scale(0.9)"><AfterArt art="after~choc~puddle" /></g>
                <g stroke="#4D96FF" strokeWidth="4" strokeLinecap="round" fill="none">
                  <path d="M140 30 Q150 40 140 50 Q130 60 140 70" /><path d="M160 30 Q170 40 160 50 Q150 60 160 70" />
                </g>
              </g>
            )}
          </svg>
        </div>
      )}
      <ChoiceCards
        {...props}
        options={ex.answer.options}
        label={form === "undo" ? (cant ? "Which one can't be changed back?" : "Which one can be changed back?") : "What happens?"}
        describe={(o) => (form === "undo" ? `${CHANGES[changeOf(o.art)]?.name ?? "a change"}${tested ? (CHANGES[changeOf(o.art)]?.back ? ": can be changed back" : ": can't be changed back") : ""}` : outcome(o.id))}
        render={(o) => (form === "undo" ? <ChangeArt art={o.art} /> : <AfterArt art={o.art} />)}
        aspect={form === "undo" ? 1.9 : 0.95}
      />
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{tested ? (form === "undo" ? "Melting and freezing can be changed back. Cooking can't." : juice ? "Cold again, the juice freezes into a lolly." : "Cool again, the chocolate goes hard, in a new shape.") : ""}</p>
    </div>
  );
}
