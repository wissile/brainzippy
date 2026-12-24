import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { MONTH_TEXT, PACK_SHORT, type Pack } from "../data";
import { WorldMap } from "../art";
import { atlasPlaceOf, monthOf } from "../logic";
import { CheckButton, Method, ModelSteps, Stage, flags, focusFirstSoon, useKeyboardFlag, useSubmit } from "./shared";

const ROWS = [
  { slot: "hemi", title: "Hemisphere", prefix: "h-" },
  { slot: "season", title: "Season", prefix: "s-" },
  { slot: "pack", title: "Backpack", prefix: "p-" },
] as const;

/**
 * The Atlas Page (finale): the world map with the equator and a pin, the month, and three rows of stickers: hemisphere,
 * season, backpack (one per row; a match of row → sticker). First miss: right rows stay (✓, locked), a wrong sticker is
 * marked "✗ tried" (still pressable) and its row clears; second miss: the right stickers show, then Check.
 */
export function AtlasBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const place = atlasPlaceOf(ex);
  const month = MONTH_TEXT[monthOf(ex)];
  const [pick, setPick] = useState<Record<string, string>>({});
  const [tried, setTried] = useState<Record<string, string[]>>({});
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : pick;
  const parts = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  const locked = (slot: string) => parts[slot] === true && !!pick[slot];
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    const last = (st.lastAnswer ?? {}) as Record<string, string>;
    setTried((t) => {
      const n = { ...t };
      for (const r of ROWS) if (right[r.slot] === false && last[r.slot]) n[r.slot] = [...new Set([...(n[r.slot] ?? []), last[r.slot]!])];
      return n;
    });
    setPick((p) => Object.fromEntries(Object.entries(p).filter(([k]) => right[k])));
    if (kb.current) focusFirstSoon(model ? ['[data-testid="done"]'] : ['.ya-row:not(.is-locked) [data-testid="choice"]:not([aria-disabled="true"])', '[data-testid="done"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const targets = a.kind === "match" ? a.targets : [];
  const full = ROWS.every((r) => shown[r.slot]);
  const items = a.kind === "match" ? a.items : [];
  const solvedPins = f.solved || !!model;
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={`${month} in ${place.name.split(",")[0]}`}
      scene={
        <div className="ya-atlaspage" data-testid="ya-diagram">
          <div className="ya-mapbox"><WorldMap pin={place.at} /></div>
          <div className="ya-calendar" aria-hidden="true">
            <span className="ya-cal-ring" />
            <span className="ya-cal-month">{month}</span>
            <span className="ya-cal-place">{place.name}</span>
          </div>
          {solvedPins && <span className="ya-page-done" aria-hidden="true">Atlas page</span>}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className="ya-rows" data-ya-idle="true">
          {ROWS.map((r) => {
            const opts = targets.filter((t) => t.id.startsWith(r.prefix));
            const lock = locked(r.slot);
            const title = r.slot === "season" ? `Season in ${month}` : items.find((i) => i.id === r.slot)?.text ?? r.title;
            return (
              <div key={r.slot} className={`ya-row row-${r.slot} ${lock ? "is-locked" : ""}`} role="group" aria-label={`${title}${lock ? " (checked: right)" : ""}`}>
                <span className="ya-row-title">{lock ? "✓ " : ""}{title}</span>
                <div className={`ya-row-opts n-${opts.length}`}>
                  {opts.map((o) => {
                    const on = shown[r.slot] === o.id;
                    const wasTried = (tried[r.slot] ?? []).includes(o.id) && !on;
                    const off = !f.canAct || !!model || (lock && !on);
                    const label = r.slot === "pack" ? PACK_SHORT[o.id.slice(2) as Pack] : o.text;
                    const detail = r.slot === "pack" ? o.text?.split(": ")[1] : undefined;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={`ya-rowopt ${on ? "is-on" : ""} ${wasTried ? "is-tried" : ""} ${model && f.canAct && on ? "is-model" : ""} ${f.solved && on ? "is-right" : ""}`}
                        data-testid="choice"
                        data-value={o.id}
                        aria-pressed={on}
                        aria-label={`${title}: ${o.text}${wasTried ? " (tried: not this one)" : ""}${lock && on ? " (checked: right)" : ""}`}
                        aria-disabled={off || (lock && on)}
                        tabIndex={off || (lock && on) ? -1 : undefined}
                        onClick={() => {
                          if (off || lock) return;
                          audio.play("tap", { gain: 0.3 });
                          busy?.();
                          setPick((p) => ({ ...p, [r.slot]: o.id }));
                        }}
                      >
                        <span className="ya-rowopt-label">{label}</span>
                        {detail && <span className="ya-rowopt-detail">{detail}</span>}
                        {wasTried && <span className="ya-mark" aria-hidden="true">✗ tried</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the atlas page" : "Check: choose one in every row first"} onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
