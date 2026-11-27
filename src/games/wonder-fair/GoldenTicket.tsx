import { useRef } from "react";
import type { BoardProps } from "../../game/boards";
import { ReasonArt, TicketPanel, wagonFill } from "./art";
import { ticketStallOf } from "./generator";
import { useCommon, useMissFocus } from "./shared";

/**
 * Golden Ticket (finale) — two tests side by side (top and bottom) with their results drawn. What made the difference?
 * The reason chips (pictures + a word) sit in the tray, so the two tests get the whole board. Levels 0–4: only the
 * cause differs. Levels 5+: the colours differ too, and colour doesn't matter (a fair-test idea, not spot-the-difference).
 * First miss: the chip greys out and Rumble says why; second miss: the cause pulses in both tests and its chip glows.
 */
const PANEL_SAYS: Record<string, [string, string]> = {
  push: ["a wagon given a hard push, which rolled far", "a wagon of the same size given a soft push, which rolled a short way"],
  ramp: ["a car from a high ramp, which rolled far", "a car of the same size from a low ramp, which rolled a short way"],
  drum: ["a small drum, which made a high sound", "a big drum, which made a low sound"],
  freezer: ["a cup of juice in the freezer: frozen", "the same amount of juice on a warm table: runny"],
  shadow: ["a cardboard puppet: a dark shadow", "a clear plastic puppet: hardly any shadow"],
  magnet: ["a steel clip: the magnet picked it up", "an aluminium clip of the same size: the magnet did not"],
};
const COLOUR_WORD = ["red", "blue", "green", "purple"];

export function TicketBoard({ st }: BoardProps) {
  const ex = st.exercise;
  const stall = ticketStallOf(ex);
  const winTop = (ex.params?.lane ?? 0) === 0;
  const extra = (ex.params?.extra ?? 0) === 1;
  const col = ex.params?.col ?? 0;
  const { reducedMotion, celebrate, locked } = useCommon(st);
  const colours = [col, extra ? col + 1 : col];
  const panel = (top: boolean) => {
    const win = top === winTop;
    const ci = colours[top ? 0 : 1]!;
    const says = PANEL_SAYS[stall]![win ? 0 : 1];
    return (
      <div className="wf-test" role="img" aria-label={`${top ? "Top" : "Bottom"} test: ${says}${extra ? `, coloured ${COLOUR_WORD[ci % 4]}` : ""}.`}>
        <span className="wf-test-tag" aria-hidden="true">{top ? "1" : "2"}</span>
        <TicketPanel stall={stall} win={win} colour={wagonFill(ci)} glow={locked} />
      </div>
    );
  };
  return (
    <div className={`wf-board mode-ticket ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="wf-board" data-mode="ticket" data-stall={stall}>
      <div className="wf-tests" data-wf-idle="">
        {panel(true)}
        {panel(false)}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{locked ? "Look at what is different and matters: it glows in both tests." : ""}</p>
    </div>
  );
}

/** The reason chips (tray). */
export function TicketChips({ st, act }: BoardProps) {
  const ex = st.exercise;
  const { canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"].is-model', '[data-testid="choice"]:not(.is-out)');
  if (ex.answer.kind !== "choice") return <div className="choice-tray placeholder" aria-hidden="true" />;
  return (
    <div ref={root} className="choice-tray wf-chips" role="group" aria-label="What made the difference?">
      {ex.answer.options.map((o) => {
        const out = st.eliminated.includes(o.id);
        const isRight = celebrate && st.lastAnswer === o.id;
        const isWrong = st.phase === "feedback" && !st.feedback?.correct && st.lastAnswer === o.id;
        const isModel = st.model === o.id;
        const state = isRight ? ", right!" : isModel ? ", glowing: press this one" : out ? ", greyed out" : "";
        return (
          <button
            key={o.id}
            type="button"
            className={`choice wf-chip-btn ${out ? "is-out" : ""} ${isRight ? "is-right" : ""} ${isWrong ? "is-wrong" : ""} ${isModel ? "is-model" : ""}`}
            data-testid="choice"
            data-value={o.id}
            aria-disabled={!canAct || out}
            tabIndex={out ? -1 : 0}
            aria-label={`${o.text ?? o.id}${state}`}
            onClick={() => canAct && !out && act({ type: "SUBMIT", value: o.id })}
          >
            <ReasonArt id={o.id} />
            <span className="wf-chip-word">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}
