import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { PALS, city, cityAt, shownLon } from "../data";
import { cellText } from "../generator";
import { cityCoord, fmtTime, fmtUtc, p } from "../logic";
import { PinMap, type PinSpec } from "./PinMap";
import { CheckButton, Method, ModelSteps, Stage, flags, focusFirstSoon, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * World Desk (the finale, an engine closer): the pen-pal exchange card. Rows grow with the level:
 *   level 0     two letters → their pins (tap a letter, then a pin; drag; keyboard)
 *   level 1+    the pen pal's pin · the call time on Yonder's clock
 *   level 4+    + the shorter way round for Zephy's parcel flight (east or west, counted in degrees of longitude)
 *   level 5+    + the map for the job (a fair poster of sizes, or a sea chart)
 * A first miss keeps the rows that were right (✓, locked) and clears the rest; the model fills every row.
 */
/** Short labels for the map row on the card (the accessible name keeps the full one). */
const SHORT: Record<string, string> = { "m-globe": "Globe", "m-mercator": "Mercator", "m-equal": "Equal-area", "r-same": "Same" };
type Row = { id: string; kind: "pin" | "opts"; label: string; opts: { id: string; text: string }[] };

export function DeskBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const targets = a.kind === "match" ? a.targets : [];
  const A = cityAt(p(ex, "a")), B = cityAt(p(ex, "b")), s = p(ex, "s");
  const two = p(ex, "pals") === 2;
  const palA = PALS[p(ex, "pa") % PALS.length]!, palB = PALS[p(ex, "pb") % PALS.length]!;
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { setPlaced({}); setSel(null); }, [ex.id]);
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, string>) : null;
  const shown = model && f.canAct ? model : placed;
  const ok = st.hintStage >= 1 && !model ? st.check?.parts ?? {} : {};
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    const right = st.check?.parts ?? {};
    setPlaced((pl) => Object.fromEntries(Object.entries(pl).filter(([id]) => right[id])));
    setSel(null);
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '.gw-deskrow:not(.is-ok) button:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = (id: string) => !!ok[id] && !!placed[id];
  const pinTargets = targets.filter((t) => t.id.startsWith("pin-"));
  const letter = (pid: string) => pinTargets.find((t) => t.id === pid)?.text?.replace("Pin ", "") ?? "?";
  const rows: Row[] = items.map((it) => {
    if (it.id.startsWith("pin")) {
      const isA = it.id === "pin-a";
      const c = isA ? A : B;
      return { id: it.id, kind: "pin", label: `${isA ? palA : palB}: ${cityCoord(c)}`, opts: [] };
    }
    const pre = { time: "t-", route: "r-", map: "m-" }[it.id as "time" | "route" | "map"];
    const label = it.id === "time" ? `Call ${palB} at (Yonder's clock)` : it.id === "route" ? `Zephy's parcel to ${palB}: shorter way in longitude` : p(ex, "v") === 0 ? "Map for a fair-size poster" : "Map for a sea chart (one bearing)";
    return { id: it.id, kind: "opts", label, opts: targets.filter((t) => t.id.startsWith(pre)).map((t) => ({ id: t.id, text: t.text ?? t.id })) };
  });
  const set = (row: string, v: string) => {
    if (!f.canAct || model || locked(row)) return;
    busy?.();
    audio.play("tap", { gain: 0.35 });
    setPlaced((pl) => ({ ...Object.fromEntries(Object.entries(pl).filter(([k, x]) => !(v.startsWith("pin-") && x === v && k !== row && !locked(k)))), [row]: v }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("pin-") && set(id, target), f.canAct && !model);
  const full = items.every((it) => shown[it.id]);
  const pins: PinSpec[] = pinTargets.map((t) => {
    const on = items.filter((it) => shown[it.id] === t.id);
    const isOk = on.some((it) => ok[it.id]);
    return {
      id: t.id, letter: letter(t.id), tags: [],
      state: model && f.canAct && on.length ? "is-model" : isOk ? "is-ok" : on.length ? "is-filled" : sel ? "is-ready" : "",
      label: model && f.canAct
        ? `Pin ${letter(t.id)}${on.length ? `: letter for ${on.map((it) => (it.id === "pin-a" ? palA : palB)).join(", ")} (worked answer)` : ""}`
        : sel ? `Post the letter for ${sel === "pin-a" ? palA : palB} to pin ${letter(t.id)}` : `Pin ${letter(t.id)}${on.length ? `: letter for ${on.map((it) => (it.id === "pin-a" ? palA : palB)).join(", ")}${isOk ? " (checked: right)" : ""}` : ""}${isOk ? "" : ". Pick a letter first"}`,
    };
  });
  const pinOff = (pid: string) => !f.canAct || !!model || items.some((it) => shown[it.id] === pid && locked(it.id)) || (!sel && rows.filter((r) => r.kind === "pin").length > 1);
  const onPin = (pid: string) => {
    const row = sel ?? (rows.filter((r) => r.kind === "pin").length === 1 ? rows.find((r) => r.kind === "pin")!.id : null);
    if (!row) return;
    set(row, pid);
    // next: a letter still to post, then the first option of a row not yet chosen, then Send once it is usable (QA: focus
    // used to land on Send while it was still disabled)
    if (kb.current) focusFirstSoon(['.gw-deskrow:not(.is-ok) [data-testid="gw-card"]:not([data-placed])', '.gw-deskrow.is-opts:not(.is-ok):not(:has([aria-pressed="true"])) [data-testid="gw-deskopt"]', '[data-testid="done"]', '[data-testid="gw-deskopt"]', '[data-testid="gw-card"]']);
  };
  const info = two ? null : `${palB} is free ${fmtTime(s)}–${fmtTime(s + 2)} in ${B.name} (${fmtUtc(B.utc)}) · Yonder is visiting ${A.name} (${fmtUtc(A.utc)}, ${Math.abs(shownLon(A))}°${shownLon(A) > 0 ? "E" : "W"})`;
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Pen-pal exchange"
      scene={
        <div className="gw-deskscene">
          <PinMap
            pins={pins}
            disabled={pinOff}
            onPin={onPin}
            home={two ? null : { cityId: A.id, text: "Yonder" }}
            label={`World map with a 10-degree grid.${two ? "" : ` Yonder is visiting ${A.name}.`} Pins: ${pins.map((pn) => `${pn.letter}, ${cellText(city(pn.id.slice(4)).lat, city(pn.id.slice(4)).lon)}`).join("; ")}.`}
          />
          {info && items.some((it) => it.id === "time" || it.id === "route") && <p className="gw-deskinfo" data-testid="gw-deskinfo">{info} · standard time</p>}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <div className={`gw-desk n-pins-${rows.filter((r) => r.kind === "pin").length}`} role="group" aria-label="Exchange card" data-gw-idle="true">
          {rows.map((r) => {
            const lock = locked(r.id);
            const val = shown[r.id];
            if (r.kind === "pin") {
              const off = !f.canAct || !!model || lock;
              return (
                <div key={r.id} className={`gw-deskrow is-pin ${lock ? "is-ok" : ""}`}>
                  <button
                    type="button"
                    className={`gw-mcard gw-letterbtn ${sel === r.id ? "is-selected" : ""} ${drag.dragging === r.id ? "is-drag" : ""} ${val ? "is-placed" : ""} ${lock ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                    style={drag.style(r.id)}
                    data-testid="gw-card"
                    data-value={r.id}
                    data-placed={val ?? undefined}
                    aria-pressed={sel === r.id}
                    aria-label={`Letter for ${r.label}${val ? `. Posted to pin ${letter(val)}${lock ? " (checked: right)" : ""}` : ""}.${lock ? "" : " Pick, then choose its pin on the map"}`}
                    aria-disabled={off} tabIndex={off ? -1 : undefined}
                    {...drag.handlers(r.id)}
                    onClick={() => {
                      if (drag.wasDrag() || off) return;
                      audio.play("pickup", { gain: 0.3 });
                      setSel(sel === r.id ? null : r.id);
                      if (kb.current) focusSoon('[data-testid="gw-pin"]:not([aria-disabled="true"])');
                    }}
                  >
                    <span className="gw-mcard-text">✉ <b>{r.label.split(":")[0]}</b> <span className="gw-coord">{r.label.split(": ")[1]}</span></span>
                    <span className="gw-mcard-where" aria-hidden="true">{val ? `${lock ? "✓ " : "→ "}Pin ${letter(val)}` : "pick a pin"}</span>
                  </button>
                </div>
              );
            }
            return (
              <div key={r.id} className={`gw-deskrow is-opts ${lock ? "is-ok" : ""}`} role="group" aria-label={r.label}>
                <span className="gw-deskrow-label">{lock ? "✓ " : ""}{r.label}</span>
                <span className="gw-deskopts">
                  {r.opts.map((o) => {
                    const on = val === o.id;
                    const off = !f.canAct || !!model || lock;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        className={`gw-deskopt ${on ? "is-on" : ""} ${on && model && f.canAct ? "is-model" : ""} ${on && lock ? "is-ok" : ""}`}
                        data-testid="gw-deskopt"
                        data-value={o.id}
                        aria-pressed={on}
                        aria-label={`${r.label}: ${o.text}${on && lock ? " (checked: right)" : ""}`}
                        aria-disabled={off} tabIndex={off ? -1 : undefined}
                        onClick={() => !off && set(r.id, o.id)}
                      >
                        {on && <span className="gw-deskopt-mark" aria-hidden="true">{lock ? "✓" : "●"}</span>}{SHORT[o.id] ?? o.text}
                      </button>
                    );
                  })}
                </span>
              </div>
            );
          })}
          <CheckButton st={st} ready={full} label={full ? "Send the exchange card" : "Send: fill in every line first"} text="Send" onPress={() => submit(shown)} />
        </div>
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
