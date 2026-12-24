import { audio } from "../../../audio/AudioEngine";
import type { AnswerOption } from "../../../engine/types";
import { focusFirstSoon, type useDrag, type useMatch } from "./shared";

type M = ReturnType<typeof useMatch>;
type D = ReturnType<typeof useDrag>;

/**
 * The tray of cards for a match board. Tap a card (or Enter) to pick it, then tap its target; or drag it onto a target.
 * Each card says where it is now ("→ Spot B") and, after a miss, "✓" when it was right (locked).
 */
export function MatchCards({ m, drag, label, where, render, cardLabel, targetSel }: {
  m: M; drag: D; label: string; where: (target: string) => string; render?: (o: AnswerOption) => React.ReactNode; cardLabel?: (o: AnswerOption) => string; targetSel: string;
}) {
  return (
    <div className={`ya-cards n-${m.items.length}`} role="group" aria-label={label} data-ya-idle="true">
      {m.items.map((it, i) => {
        const at = m.shown[it.id];
        const lock = m.locked(it.id);
        const off = !m.f.canAct || !!m.model || lock;
        return (
          <button
            key={it.id}
            type="button"
            className={`ya-card ${m.sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""} ${at ? "is-placed" : ""} ${lock ? "is-ok" : ""} ${m.model && m.f.canAct ? "is-model" : ""}`}
            style={drag.style(it.id)}
            data-testid="ya-card"
            data-value={it.id}
            data-placed={at ?? undefined}
            aria-pressed={m.sel === it.id}
            aria-label={`Card ${i + 1}: ${cardLabel?.(it) ?? it.text}${at ? `. Now on ${where(at)}${lock ? " (checked: right)" : ""}` : ""}.${lock ? "" : " Pick it, then choose where it goes"}`}
            aria-disabled={off}
            tabIndex={off ? -1 : undefined}
            {...drag.handlers(it.id)}
            onClick={() => {
              if (drag.wasDrag() || off) return;
              audio.play("tap", { gain: 0.3 });
              m.setSel(m.sel === it.id ? null : it.id);
              if (m.kb.current && m.sel !== it.id) focusFirstSoon([`${targetSel}:not([aria-disabled="true"])`]);
            }}
          >
            {render ? render(it) : <span className="ya-card-text">{it.text}</span>}
            {at && <span className="ya-card-where" aria-hidden="true">{lock ? "✓ " : "→ "}{where(at)}</span>}
          </button>
        );
      })}
    </div>
  );
}
