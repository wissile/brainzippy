import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { CROSS } from "../bank";
import { p } from "../logic";
import { CaseCard } from "./Choice";
import { CheckButton, Stage, flags, speakOnNav, useFocusAfterMiss, useReadAloud, useSubmit } from "../shared";

/**
 * Crossroads (match with accept): a friend's choice and four consequence cards, each with its two bin buttons
 * ("For Puff" / "For others", or "Now (today)" / "Later (another day)"); the chosen bin is pressed (aria-pressed, ✓ and
 * a filled button, not colour alone). Ready checks. First miss: the cards in a right bin stay, locked; the others are
 * cleared and marked "look again" (dotted). Second miss: every card shows its bin (an untimed card may go in either);
 * the player looks them over and presses Ready (errorless).
 */
export function SortBoard({ st, act, busy, say, progress }: BoardProps) {
  const ex = st.exercise;
  const a = ex.answer.kind === "match" ? ex.answer : null;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const [pick, setPick] = useState<Record<string, string>>({});
  const [locked, setLocked] = useState<string[]>([]);
  const [again, setAgain] = useState<string[]>([]);
  useReadAloud(st, say, (a?.items ?? []).map((x) => ({ id: x.id, line: x.say! })));
  useEffect(() => { setPick({}); setLocked([]); setAgain([]); }, [ex.id]);
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0 || !a) return;
    if (f.modelOn) {
      setPick({ ...a.pairs });
      setLocked(a.items.map((x) => x.id));
      setAgain([]);
      return;
    }
    const parts = st.check?.parts ?? {};
    const keep = a.items.map((x) => x.id).filter((id) => parts[id] === true);
    setPick((pk) => Object.fromEntries(Object.entries(pk).filter(([k]) => keep.includes(k))));
    setLocked(keep);
    setAgain(a.items.map((x) => x.id).filter((id) => !keep.includes(id)));
  }, [st.phase, st.attempts]); // eslint-disable-line react-hooks/exhaustive-deps
  useFocusAfterMiss(st, ['.tt-sort-row.is-again .tt-bin:not([aria-disabled="true"])', '[data-testid="done"]']);
  if (!a) return <div />;
  const sc = CROSS[p(ex, "s")]!;
  const ready = a.items.every((x) => pick[x.id] !== undefined);
  const shown = f.solved && st.lastAnswer && typeof st.lastAnswer === "object" && !Array.isArray(st.lastAnswer) ? (st.lastAnswer as Record<string, string>) : pick;
  return (
    <Stage
      st={st}
      progress={progress}
      layout="sort"
      scene={<CaseCard who={[sc.chooser]} text={sc.choice} tag="A choice" />}
      panel={<>
        <ul className="tt-sort" aria-label="What could happen" data-tt-idle="true">
          {a.items.map((it) => {
            const isLocked = locked.includes(it.id) || f.solved;
            const isAgain = again.includes(it.id) && pick[it.id] === undefined && f.canAct;
            return (
              <li key={it.id} className={`tt-sort-row ${isLocked ? "is-locked" : ""} ${isAgain ? "is-again" : ""}`} data-testid="sort-card" data-value={it.id}>
                <span className="tt-sort-text">{isAgain ? `↻ ${it.text}` : it.text}</span>
                <span className="tt-bins" role="group" aria-label={it.text}>
                  {a.targets.map((t) => {
                    const on = shown[it.id] === t.id;
                    const inert = !f.canAct || isLocked;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`tt-bin ${on ? "is-on" : ""} ${on && isLocked ? "is-right" : ""} ${f.modelOn && on && f.canAct ? "is-model" : ""}`}
                        data-testid="bin"
                        data-card={it.id}
                        data-value={t.id}
                        aria-pressed={on}
                        aria-label={`${t.text}: ${it.text}${on && isLocked ? " (kept)" : isAgain ? " (look again)" : ""}`}
                        aria-disabled={inert}
                        tabIndex={inert ? -1 : undefined}
                        onFocus={speakOnNav(say, it.say)}
                        onClick={() => {
                          if (inert) return;
                          busy?.();
                          audio.play("drop", { gain: 0.35 });
                          setPick((pk) => ({ ...pk, [it.id]: t.id }));
                        }}
                      >
                        <span className="tt-bin-mark" aria-hidden="true">{on ? "✓" : ""}</span>
                        <span className="tt-bin-text">{t.text}</span>
                      </button>
                    );
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      </>}
      foot={<CheckButton st={st} ready={ready} onPress={() => submit(pick)} label="Ready: check where each card goes" text="Ready" />}
    />
  );
}
