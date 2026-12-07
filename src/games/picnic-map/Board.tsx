import { useSyncExternalStore } from "react";
import type { BoardProps } from "../../game/boards";
import { IconCheck } from "../../ui/icons";
import { ThingShape, ViewIcon } from "./art";
import { BLANKET_THINGS, PICNIC_NAME, modeOf, startViewOf, type View } from "./generator";
import { usesReady } from "./logic";
import { MapBoard } from "./MapBoard";
import { MatchBoard } from "./MatchBoard";
import { PathBoard } from "./PathBoard";
import { PickBoard } from "./PickBoard";
import { PutBoard } from "./PutBoard";
import { SetBoard } from "./SetBoard";
import { readyStore, useView, viewStore } from "./shared";
import "./picnic-map.css";

/**
 * Bobbo's picnic blanket (round progress): one place per item of the round, each with the outline of a picnic thing;
 * every solved item brings one thing back to its place. Decorative (aria-hidden) with a short sr-only line; never a
 * control, so it can never cover one. Found things are drawn in full and get a small tick, never colour alone.
 */
export function Blanket({ done, total }: { done: number; total: number }) {
  const n = Math.max(1, total);
  const at = Math.min(done, n);
  return (
    <div className="pm-blanket" data-testid="blanket" data-done={at} data-total={n}>
      <div className="pm-blanket-row" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => {
          const thing = BLANKET_THINGS[i % BLANKET_THINGS.length]!;
          const found = i < at;
          return (
            <span key={i} className={`pm-blanket-slot ${found ? "is-found" : ""}`} data-thing={thing}>
              <svg viewBox="0 0 100 100"><ThingShape thing={thing} /></svg>
              {found && <span className="pm-blanket-tick" />}
            </span>
          );
        })}
      </div>
      <span className="sr-only">{`Bobbo's picnic blanket: ${at} of ${n} picnic things back${at ? `, last the ${PICNIC_NAME[BLANKET_THINGS[(at - 1) % BLANKET_THINGS.length]!]}` : ""}.`}</span>
    </div>
  );
}

/** Yonder's Picnic Map play board: the picnic blanket, then the inner game named by `params.mode`. */
export function PicnicBoard(props: BoardProps) {
  const mode = modeOf(props.st.exercise);
  const total = props.progress?.total ?? 8;
  // the item being celebrated counts as found already; once "solved" the runner has recorded it (progress.done includes it)
  const solved = (props.progress?.done ?? 0) + (props.st.phase === "feedback" && props.st.feedback?.correct ? 1 : 0);
  return (
    <div className="pm-wrap" data-mode={mode}>
      <Blanket done={Math.min(solved, total)} total={total} />
      <div className="pm-play">
        {mode === "put" ? <PutBoard {...props} />
          : mode === "which" || mode === "view" || mode === "go" || mode === "dress" ? <PickBoard {...props} />
          : mode === "views" || mode === "sort" ? <MatchBoard {...props} />
          : mode === "places" || mode === "wardrobe" ? <SetBoard {...props} />
          : mode === "path" ? <PathBoard {...props} />
          : <MapBoard {...props} />}
      </div>
    </div>
  );
}


/**
 * The view switch (Picture Path and the Picnic Map): one button that flips the map between Yonder's view from the
 * ground and Zephy's view from up high. Its picture shows the view you see now (a tree from the side, or the same tree
 * from the top with a wing above it), its name says it, and each press says the new view aloud through the runner's
 * `say` (captioned, never talked over). Always usable while answering, so a hint may mention it.
 */
export function ViewSwitch({ st, say, busy }: BoardProps) {
  const ex = st.exercise;
  const view = useView(ex.id, startViewOf(ex));
  const enabled = st.phase === "answering";
  const next: View = view === "sky" ? "ground" : "sky";
  return (
    <button
      type="button"
      className={`pm-switch is-${view}`}
      data-testid="view-switch"
      data-view={view}
      aria-pressed={view === "sky"}
      aria-disabled={!enabled}
      aria-label={view === "sky" ? "Zephy's view, from up high. Press to see Yonder's view from the ground" : "Yonder's view, from the ground. Press to see Zephy's view from up high"}
      onClick={() => {
        if (!enabled) return;
        busy?.();
        viewStore.set({ exId: ex.id, view: next });
        const line = next === "sky" ? "pm.view.sky" : "pm.view.ground";
        void say?.(line);
      }}
    >
      <ViewIcon view={view} />
      <span className="pm-switch-flip" aria-hidden="true" />
    </button>
  );
}

/** The tray: the view switch for the map kinds, and Ready for every built-up kind; one-pick kinds answer on the board. */
export function PicnicTray(props: BoardProps) {
  const { st, act } = props;
  const ready = useSyncExternalStore(readyStore.subscribe, readyStore.get, readyStore.get);
  const ex = st.exercise;
  const mode = modeOf(ex);
  if (!usesReady(ex)) return <div className="choice-tray placeholder" aria-hidden="true" />;
  const right = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  const value = ready.exId === ex.id ? ready.value : null;
  const enabled = st.phase === "answering" && value !== null;
  const glow = st.model !== null && st.phase === "answering";
  return (
    <div className="choice-tray pm-tray">
      {(mode === "path" || mode === "map") && <ViewSwitch {...props} />}
      <button
        type="button"
        className={`done-btn pm-ready ${glow ? "is-model" : ""} ${right ? "is-right" : ""}`}
        data-testid="done"
        aria-label={glow ? "Ready! Check my answer. This button glows: press it" : "Ready! Check my answer"}
        aria-disabled={!enabled}
        tabIndex={enabled ? 0 : -1}
        onClick={() => enabled && value !== null && act({ type: "SUBMIT", value })}
      >
        <IconCheck />
        <span className="pm-ready-word">Ready!</span>
      </button>
    </div>
  );
}
