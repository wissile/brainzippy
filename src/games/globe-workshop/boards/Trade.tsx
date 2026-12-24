import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { TradeWeb } from "../art";
import { HUB, PARTS, PART_NAME, type Part, type Region, ROUTES, city, hubAt } from "../data";
import { lateParts } from "../hints";
import { cellText } from "../generator";
import { modeOf, p, regionOf } from "../logic";
import { PinMap, type PinSpec } from "./PinMap";
import { CheckButton, MapFrame, Method, ModelSteps, Options, Stage, Ticks, flags, focusFirstSoon, focusSoon, useDrag, useKeyboardFlag, useSubmit } from "./shared";

/**
 * Trade Web (geo.human.trade). The Zip-9 bike, its factory and every supplier are made up (labelled on the board).
 *   source     hands-on: drag each crate onto the supplier pin at its coordinates on the world map (or tap a crate,
 *              then a pin; or keyboard). One pin is spare. A first miss keeps the right crates (✓, locked).
 *   closure    the supply web with one route closed: choose every part that will be late, including the wheels, which
 *              are built from spokes that cross the Pacific (set).
 *   madewhere  the supply web: where were the parts made / what happens if a supplier closes (choice).
 */
export function TradeBoard(props: BoardProps) {
  switch (modeOf(props.st.exercise)) {
    case "closure": case "madewhere": return <WebBoard {...props} />;
    default: return <SourceBoard {...props} />;
  }
}

function SourceBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const items = a.kind === "match" ? a.items : [];
  const targets = a.kind === "match" ? a.targets : [];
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
    if (kb.current) focusSoon(model ? '[data-testid="done"]' : '[data-testid="gw-card"]:not([aria-disabled="true"])');
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const locked = (id: string) => !!ok[id] && !!placed[id];
  const letter = (pid: string) => targets.find((t) => t.id === pid)?.text?.replace("Supplier ", "") ?? "?";
  const assign = (id: string, pin: string) => {
    if (!f.canAct || model || locked(id)) return;
    busy?.();
    audio.play("drop", { gain: 0.35 });
    // one crate per pin: a crate already on that pin goes back to the tray
    setPlaced((pl) => ({ ...Object.fromEntries(Object.entries(pl).filter(([k, v]) => v !== pin || locked(k))), [id]: pin }));
    setSel(null);
  };
  const drag = useDrag((id, target) => target.startsWith("pin-") && assign(id, target), f.canAct && !model);
  const full = items.every((it) => shown[it.id]);
  const pins: PinSpec[] = targets.map((t) => {
    const on = items.filter((it) => shown[it.id] === t.id);
    const isOk = on.some((it) => ok[it.id]);
    return {
      id: t.id, letter: letter(t.id), tags: on.map((it) => PART_NAME[it.id as Part]),
      state: model && f.canAct && on.length ? "is-model" : isOk ? "is-ok" : on.length ? "is-filled" : sel ? "is-ready" : "",
      label: model && f.canAct
        ? `Supplier ${letter(t.id)}${on.length ? `: ${on.map((it) => PART_NAME[it.id as Part]).join(", ")} (worked answer)` : ""}`
        : sel ? `Put the ${PART_NAME[sel as Part].toLowerCase()} crate on supplier ${letter(t.id)}` : `Supplier ${letter(t.id)}${on.length ? `: ${on.map((it) => PART_NAME[it.id as Part]).join(", ")}${isOk ? " (checked: right)" : ""}` : ""}${isOk ? "" : ". Pick a crate first"}`,
    };
  });
  const focusNext = (just: string) => window.setTimeout(() => {
    const free = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="gw-card"]')).find((e) => e.dataset.value !== just && !e.dataset.placed && e.getAttribute("aria-disabled") !== "true");
    (free ?? document.querySelector<HTMLElement>('[data-testid="done"]'))?.focus({ preventScroll: true });
  }, 40);
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub="Crates to coordinates"
      scene={<PinMap
        pins={pins}
        disabled={(pid) => !f.canAct || !sel || !!model || items.some((it) => shown[it.id] === pid && locked(it.id))}
        onPin={(pid) => {
          if (!sel) return;
          const id = sel;
          assign(id, pid);
          if (kb.current) focusNext(id);
        }}
        label={`World map with a 10-degree grid. Made-up supplier pins: ${pins.map((pn) => `${pn.letter}, ${cellText(city(pn.id.slice(4)).lat, city(pn.id.slice(4)).lon)}`).join("; ")}.`}
      />}
      panel={<>
        <Method ex={ex} st={st} />
        <p className="gw-target">Zip-9 crates · the suppliers are made up</p>
        <div className={`gw-tray is-cards is-crates n-${items.length}`} role="group" aria-label="Crates" data-gw-idle="true">
          {items.map((it, i) => {
            const pin = shown[it.id];
            const lock = locked(it.id);
            const off = !f.canAct || !!model || lock;
            const [name, coord] = (it.text ?? "").split(": ");
            return (
              <button
                key={it.id}
                type="button"
                className={`gw-mcard gw-crate ${sel === it.id ? "is-selected" : ""} ${drag.dragging === it.id ? "is-drag" : ""} ${pin ? "is-placed" : ""} ${lock ? "is-ok" : ""} ${model && f.canAct ? "is-model" : ""}`}
                style={drag.style(it.id)}
                data-testid="gw-card"
                data-value={it.id}
                data-placed={pin ?? undefined}
                aria-pressed={sel === it.id}
                aria-label={`Crate ${i + 1}: ${name} from ${coord}${pin ? `. On supplier ${letter(pin)}${lock ? " (checked: right)" : ""}` : ""}.${lock ? "" : " Pick, then choose a pin"}`}
                aria-disabled={off} tabIndex={off ? -1 : undefined}
                {...drag.handlers(it.id)}
                onClick={() => {
                  if (drag.wasDrag() || off) return;
                  audio.play("pickup", { gain: 0.3 });
                  setSel(sel === it.id ? null : it.id);
                  if (kb.current) focusSoon('[data-testid="gw-pin"]:not([aria-disabled="true"])');
                }}
              >
                <span className="gw-mcard-text"><b>{name}</b> <span className="gw-coord">{coord}</span></span>
                {pin && <span className="gw-mcard-where" aria-hidden="true">{lock ? "✓ " : "→ "}{letter(pin)}</span>}
              </button>
            );
          })}
        </div>
        <CheckButton st={st} ready={full} label={full ? "Check the crates" : "Check: put every crate on a pin first"} text="Check" onPress={() => submit(shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}

function WebBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const kb = useKeyboardFlag();
  const closure = modeOf(ex) === "closure";
  const parts: Part[] = closure && a.kind === "set" ? a.options.map((o) => o.id as Part) : PARTS.filter((pt) => pt === "wheels" || p(ex, `g:${pt}`, -1) >= 0);
  const regions: Partial<Record<Part, Region>> = Object.fromEntries(parts.map((pt) => [pt, regionOf(ex, pt)]));
  const closed = closure ? ROUTES[p(ex, "r")]! : null;
  const [ticked, setTicked] = useState<string[]>([]);
  useEffect(() => setTicked([]), [ex.id]);
  const model = f.modelOn && Array.isArray(st.model) ? (st.model as string[]) : null;
  const shown = model && f.canAct ? model : ticked;
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !closure) return;
    setTicked((t) => t.filter((id) => !st.eliminated.includes(id)));
    if (kb.current) focusFirstSoon(['[data-testid="done"]', '[data-testid="choice"]']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  const reveal = closure && (f.solved || f.modelOn);
  return (
    <Stage
      ex={ex}
      progress={progress}
      sub={closure ? "A route closes" : "Where things are made"}
      scene={<MapFrame w={400} h={236} label={`The made-up supply web, as described above.${reveal ? ` Late: ${lateParts(ex).map((pt) => PART_NAME[pt]).join(", ")}.` : ""}`} svg={<TradeWeb parts={parts} regions={regions} closed={closed} late={reveal ? lateParts(ex) : []} country={HUB[hubAt(p(ex, "hb"))].country} />} />}
      panel={<>
        <Method ex={ex} st={st} />
        {closure ? (
          <div className="gw-tickwrap is-parts">
            {a.kind === "set" && <Ticks st={st} options={a.options} ticked={ticked} setTicked={setTicked} label="Parts: choose every one that will be late" outLabel="not late" />}
            <CheckButton st={st} ready={shown.length > 0} label={shown.length ? `Check: ${shown.length} chosen` : "Check: choose at least one part first"} text="Check" onPress={() => submit(shown)} />
          </div>
        ) : a.kind === "choice" && <Options st={st} act={act} busy={busy} options={a.options} label="Answer" />}
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
