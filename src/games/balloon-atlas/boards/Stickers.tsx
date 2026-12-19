import type { BoardProps } from "../../../game/boards";
import type { AnswerOption } from "../../../engine/types";
import { landmarkById } from "../data";
import { LandmarkArt } from "../art";
import { cap, clueShown, continentName, modeOf } from "../logic";
import { MatchCards } from "./Cards";
import { CheckButton, Method, ModelSteps, Stage, useDrag, useMatch, useSubmit } from "./shared";

/**
 * Landmark Stickers: an open atlas with continent (or country) pages; landmark stickers go onto pages by tap, drag or
 * keyboard. One page is always spare, so the last sticker can't be placed by elimination.
 *   continent  the sticker says its country → the continent page
 *   country    the sticker says its continent → the country page on that continent (every page is on a different continent)
 */
export function StickerBoard({ st, act, alongIndex, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer;
  const mode = modeOf(ex);
  const m = useMatch(st);
  const submit = useSubmit({ st, act, busy });
  const targets = a.kind === "match" ? a.targets : [];
  const drag = useDrag((id, target) => target.startsWith("page-") && m.assign(id, target.slice(5)), m.f.canAct && !m.model);
  /** From level 5 the sticker shows only the landmark; its continent appears as a clue after a first miss (review H1). */
  const showClue = clueShown(ex, st.hintStage);
  const clue = (id: string) => {
    if (!showClue) return "";
    const lm = landmarkById(id);
    return mode === "continent" ? (lm.country ? `in ${lm.country}` : "no country") : `in ${continentName(lm.continent)}`;
  };
  const pageName = (id: string) => targets.find((t) => t.id === id)?.text ?? id;
  const render = (o: AnswerOption) => (
    <span className="ya-stk">
      <span className="ya-stk-art"><LandmarkArt id={o.id} /></span>
      <span className="ya-stk-text"><b>{o.text}</b><span className="ya-stk-feature">{landmarkById(o.id).feature}</span>{showClue && <span className="ya-stk-clue" data-testid="ya-clue">{cap(clue(o.id))}</span>}</span>
    </span>
  );
  return (
    <Stage
      ex={ex}
      st={st}
      progress={progress}
      sub={mode === "continent" ? "Continent pages" : "Country pages"}
      extra={{ clue: showClue ? 1 : 0 }}
      scene={
        <div className={`ya-book n-${targets.length}`} role="group" aria-label={mode === "continent" ? "Continent pages" : "Country pages"} data-testid="ya-diagram">
          {targets.map((t) => {
            const on = m.items.filter((it) => m.shown[it.id] === t.id);
            return (
              <div key={t.id} className="ya-page" data-drop={`page-${t.id}`}>
                <button
                  type="button"
                  className={`ya-page-btn ${m.sel ? "is-ready" : ""} ${on.length ? "is-filled" : ""} ${m.model && m.f.canAct && on.length ? "is-model" : ""}`}
                  data-testid="ya-page"
                  data-value={t.id}
                  data-drop={`page-${t.id}`}
                  aria-label={m.sel ? `Stick "${m.items.find((i) => i.id === m.sel)?.text}" on the ${t.text} page` : `${t.text} page${on.length ? `: ${on.map((x) => x.text).join(", ")}` : ", empty"}. Pick a sticker first`}
                  aria-disabled={!m.f.canAct || !m.sel || !!m.model}
                  tabIndex={!m.f.canAct || !m.sel || !!m.model ? -1 : undefined}
                  onClick={() => {
                    if (!m.sel) return;
                    const id = m.sel;
                    m.assign(id, t.id);
                    if (m.kb.current) m.focusNext(id);
                  }}
                >
                  <span className="ya-page-title">{t.text}</span>
                  <span className="ya-page-list" aria-hidden="true">
                    {on.map((x) => (
                      <span key={x.id} className={`ya-page-stk ${m.ok[x.id] && m.placed[x.id] ? "is-ok" : ""}`} data-testid="ya-stuck" data-value={x.id}>
                        <span className="ya-page-stk-art"><LandmarkArt id={x.id} /></span>
                        <span className="ya-page-stk-name">{m.ok[x.id] && m.placed[x.id] ? "✓ " : ""}{(x.text ?? "").replace(/^The /, "")}</span>
                      </span>
                    ))}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      }
      panel={<>
        <Method ex={ex} st={st} />
        <MatchCards m={m} drag={drag} label="Landmark stickers" where={pageName} render={render} cardLabel={(o) => `${o.text}, ${landmarkById(o.id).feature}${showClue ? `, ${clue(o.id)}` : ""}`} targetSel='[data-testid="ya-page"]' />
        <CheckButton st={st} ready={m.full} label={m.full ? "Check the stickers" : "Check: put every sticker on a page first"} onPress={() => submit(m.shown)} />
        <ModelSteps ex={ex} st={st} alongIndex={alongIndex} />
      </>}
    />
  );
}
