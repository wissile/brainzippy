import { useEffect, useRef, useState } from "react";
import { audio } from "../../audio/AudioEngine";
import type { BoardProps } from "../../game/boards";
import { Engine, MaterialArt, TowerPic, TrainCar, WheelArt, WobbleBoard, StackShape, fitOf } from "./art";
import { MATERIAL_NAME, PIECE, materialOf, rowOfId, towerOf, towerWords, trainRowsOf, wheelOf, type Row } from "./generator";
import { trainPartResult } from "./logic";
import { Pick, ReadyButton, ResultBadge, holdHandlers, swallowHold, useMissFocus, useTrainReadyInTray } from "./parts";
import { focusSoon, useAfterMiss, useCommon, useFocusOnLoad, usePublish, useReadyCue } from "./shared";

/**
 * Train Day (finale). Levels 0–1: the lookout tower by the track (one pick, tested on the Wobble Board). From level 2
 * the train car is built from rows of parts, one per row: wheels; then a roof (level 3); then a load (level 6). One
 * row answers directly; several rows answer with Ready. On success the train does a lap of Block Town; a wrong row shows
 * its own result (square wheels go bump, a paper roof goes soggy, the load tips onto the car's padded floor), and the
 * hint is about that row. After a miss the right rows stay (✓) and the wrong part is greyed out.
 */
const ROW_NAME: Record<Row, string> = { tower: "Lookout towers", wheels: "Wheels", roof: "Roofs", cargo: "Loads" };

export function TrainBoard({ st, act, say, busy }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const rows = trainRowsOf(ex);
  const options = a.kind === "choice" || a.kind === "set" ? a.options : [];
  const right = a.kind === "choice" ? [a.correct] : a.kind === "set" ? a.correct : [];
  const single = a.kind === "choice";
  const { reducedMotion, speaking, canAct, celebrate, wrong } = useCommon(st);
  const readyInTray = useTrainReadyInTray();
  const missRoot = useMissFocus(st, '[data-testid="done"]');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [okRows, setOkRows] = useState<Row[]>([]);
  const model = st.model;
  const modelIds = Array.isArray(model) ? (model as string[]) : typeof model === "string" ? [model] : [];
  useAfterMiss(st, (parts) => {
    const ok = Object.keys(parts).filter((id) => parts[id]);
    setOkRows(ok.map(rowOfId));
    setSel((s) => Object.fromEntries(Object.entries(s).filter(([, id]) => ok.includes(id))));
    if (!single) focusSoon(() => rootRef.current, '[data-testid="choice"]:not(.is-out):not(.is-ok)', '[data-testid="done"]');
  });
  useFocusOnLoad(st, () => rootRef.current, '[data-testid="choice"]');
  const value = model && !single ? modelIds : rows.every((r) => sel[r]) ? rows.map((r) => sel[r]!) : null;
  usePublish(ex.id, single ? null : value);
  useReadyCue(!single && !!value, canAct && !model, st.attempts, speaking, say, { line: "bl.check.train" });
  useEffect(() => setSel({}), [ex.id]);
  const choose = (id: string) => {
    const row = rowOfId(id);
    if (!canAct || okRows.includes(row) || st.eliminated.includes(id)) return;
    busy?.();
    if (single) {
      act({ type: "SUBMIT", value: id });
      return;
    }
    if (model) return;
    setSel((s) => ({ ...s, [row]: id }));
    audio.play("drop", { gain: 0.55 });
  };
  // what the car shows: the parts chosen now, the parts checked while the lap / test plays, or the right ones once solved
  const submitted = Array.isArray(st.lastAnswer) ? (st.lastAnswer as string[]) : typeof st.lastAnswer === "string" ? [st.lastAnswer] : [];
  const showing = celebrate ? right : st.phase === "feedback" ? submitted : model && !single ? modelIds : Object.values(sel);
  const pick = (row: Row) => showing.find((id) => rowOfId(id) === row);
  const artOf = (id: string | undefined) => options.find((o) => o.id === id)?.art;
  const testing = st.phase === "feedback";
  const bad = testing ? rows.filter((r) => {
    const id = pick(r);
    return id && !trainPartResult(ex, id).ok;
  }) : [];
  const towerRow = rows[0] === "tower";
  const fitRow = (row: Row) => fitOf(options.filter((o) => rowOfId(o.id) === row).map((o) => towerOf(o.art)));
  const towerId = pick("tower");
  const towerRes = towerId && (testing || celebrate) ? trainPartResult(ex, towerId) : null;
  const tower = towerId ? towerOf(artOf(towerId)) : null;
  const u = towerRow ? Math.min(80 / fitRow("tower").h, 110 / fitRow("tower").w, 18) : 0;
  const lap = celebrate && !towerRow;
  return (
    <div
      ref={(el) => {
        rootRef.current = el;
        missRoot.current = el;
      }}
      className={`bl-board mode-train rows-${rows.length} ${single || readyInTray ? "no-ready" : ""} ${celebrate ? "is-celebrating" : ""} ${wrong ? "is-wrong" : ""} ${reducedMotion ? "still" : ""}`}
      data-testid="bl-board"
      data-mode="train"
    >
      <div className="bl-scene" data-bl-idle="" role="img" aria-label={towerRow ? `The track by Block Town, with a place for the lookout tower.${towerRes ? ` The tower ${towerRes.ok ? "stays up" : "falls onto the soft mat"}.` : ""}` : `The train car, with ${rows.map((r) => (pick(r) ? partName(r, artOf(pick(r))) : `no ${r === "cargo" ? "load" : r} yet`)).join(", ")}.${lap ? " The train does a lap of Block Town!" : ""}`}>
        <div className={`bl-stage is-train ${lap ? "is-lap" : ""} ${bad.length ? "res-bad" : celebrate ? "res-ok" : ""}`} data-testid="stage" data-result={celebrate ? "ok" : bad.length || (towerRes && !towerRes.ok) ? "bad" : "none"} data-bad={bad.join(" ")}>
          {towerRow ? (
            <WobbleBoard state={towerRes ? (towerRes.ok ? "stays" : "falls") : "idle"} tip={tower ? `${100 + (PIECE[tower[0]!].w * u) / 2}px 110px` : undefined}>
              {tower && <StackShape t={tower} cx={100} y={110} u={u} />}
              {!tower && <text x="100" y="92" textAnchor="middle" className="bl-q">?</text>}
            </WobbleBoard>
          ) : (
            <span className="bl-train" data-testid="train">
              <span className="bl-engine"><Engine /></span>
              <span className="bl-car-wrap"><TrainCar wheel={pick("wheels") ? wheelOf(artOf(pick("wheels"))) : null} roof={pick("roof") ? materialOf(artOf(pick("roof"))) : null} cargo={pick("cargo") ? towerOf(artOf(pick("cargo"))) : null} bad={bad} cargoH={rows.includes("cargo") ? fitRow("cargo").h : 4} /></span>
            </span>
          )}
          {towerRes && <ResultBadge ok={towerRes.ok} word={towerRes.word} />}
          {!towerRow && (celebrate || bad.length > 0) && <ResultBadge ok={celebrate} word={celebrate ? "All aboard!" : trainPartResult(ex, pick(bad[0]!)!).word} />}
        </div>
      </div>
      <div className="bl-rows">
        {rows.map((row) => (
          <div key={row} className={`bl-row is-${row} ${okRows.includes(row) ? "is-done" : ""}`} role="group" aria-label={`${ROW_NAME[row]}: choose one`} data-row={row}>
            <span className="bl-row-name" aria-hidden="true">{ROW_NAME[row]}</span>
            <div className="bl-row-opts">
              {options.filter((o) => rowOfId(o.id) === row).map((o, i) => {
                const on = !single && (model ? modelIds.includes(o.id) : sel[row] === o.id);
                const ok = okRows.includes(row) && sel[row] === o.id;
                const isModel = !single && !!model && modelIds.includes(o.id);
                const label = `${row === "tower" || row === "cargo" ? `${row === "tower" ? "Tower" : "Load"} ${i + 1}: ${towerWords(towerOf(o.art))}` : partName(row, o.art)}${on ? ", chosen" : ""}${ok ? ", checked: it works" : ""}${model && !single ? "" : `. ${single ? "Choose it" : "Put it on the train car"}`}`;
                return single ? (
                  <Pick key={o.id} st={st} act={act} id={o.id} className="bl-item bl-part" label={label}>
                    <span className="bl-item-pic">{partPic(row, o.art, fitRow(row))}</span>
                  </Pick>
                ) : (
                  <button
                    key={o.id}
                    type="button"
                    className={`bl-pick bl-item bl-part ${on ? "is-on" : ""} ${ok ? "is-ok" : ""} ${st.eliminated.includes(o.id) && !model ? "is-out" : ""} ${isModel ? "is-lit" : ""}`}
                    data-testid="choice"
                    data-value={o.id}
                    aria-pressed={on}
                    aria-disabled={!canAct || !!model || okRows.includes(row) || st.eliminated.includes(o.id)}
                    tabIndex={!canAct || !!model || okRows.includes(row) || st.eliminated.includes(o.id) ? -1 : 0}
                    aria-label={`${label}${st.eliminated.includes(o.id) && !model ? ". Tried already" : ""}${isModel ? ". Gloop shows it: press Ready" : ""}`}
                    {...holdHandlers(o.id, say && row !== "cargo" ? () => void say(row === "wheels" ? `bl.name.wheel.${wheelOf(o.art)}` : `bl.name.mat.${materialOf(o.art)}`) : undefined)}
                    onClick={() => {
                      if (!swallowHold(o.id)) choose(o.id);
                    }}
                  >
                    <span className="bl-item-pic">{partPic(row, o.art, fitRow(row))}</span>
                    {on && !ok && !st.eliminated.includes(o.id) && <span className="bl-tick" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {!single && !readyInTray && (
        <div className="bl-train-ready">
          <ReadyButton st={st} act={act} />
        </div>
      )}
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? (towerRow ? "The lookout tower stays up. Here comes the train!" : "All aboard! The train does a lap of Block Town.") : bad.length ? `Let's look: ${bad.map((r) => trainPartResult(ex, pick(r)!).word).join(" ")}` : ""}</p>
    </div>
  );
}

function partName(row: Row, art: string | undefined): string {
  if (row === "wheels") return `${wheelOf(art)} wheels`;
  if (row === "roof") return `a ${MATERIAL_NAME[materialOf(art)]} roof`;
  return `a load of ${towerWords(towerOf(art))}`;
}
function partPic(row: Row, art: string | undefined, fit: { h: number; w: number }) {
  if (row === "wheels") return <WheelArt w={wheelOf(art)} />;
  if (row === "roof") return <MaterialArt m={materialOf(art)} />;
  return <TowerPic t={towerOf(art)} fit={fit} />;
}
