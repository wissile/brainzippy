import { useEffect, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { MateArt, StrengthIconArt } from "../art";
import { ICON, MATES, NAME, STRENGTH, type Mate } from "../data";
import { firstWrongTask } from "../logic";
import { CheckButton, HintCard, ModelCard, Stage, flags, focusFirstSoon, optionItems, useDrag, useReadCards, useSubmit } from "../shared";

/**
 * Team Roles · match: 3–4 camp tasks (the panel) to six teammate cards (the scene; there are always spares). One task
 * is open at a time; pressing a teammate gives them the open task, and the next task without a teammate opens. Each
 * teammate takes one task: giving a teammate a second task moves it (the first task opens again), so the board can
 * never get stuck. Drag works too (a teammate onto a task), but tap and keyboard always do. First miss: tasks that fit
 * lock with ✓; the others clear, and the strength line of the teammate picked for the first of them glows. Second miss:
 * the worked model fills every task (glowing); the learner presses Check.
 */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function MatchBoard({ st, act, busy, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  const a = ex.answer.kind === "match" ? ex.answer : null;
  const tasks = a?.items ?? [];
  const [pick, setPick] = useState<Record<string, Mate>>({});
  const [open, setOpen] = useState<string>(tasks[0]?.id ?? "");
  const parts = st.check?.parts ?? {};
  const model = f.modelOn && st.model && typeof st.model === "object" && !Array.isArray(st.model) ? (st.model as Record<string, Mate>) : null;
  const locked = (t: string) => !!model || (st.attempts > 0 && parts[t] === true && pick[t] !== undefined);
  const miss = st.attempts > 0 && !model ? firstWrongTask(ex, st.lastAnswer) : null;
  useReadCards(st, [...optionItems(tasks), ...optionItems(a?.targets ?? [])]);
  useEffect(() => { setPick({}); setOpen(tasks[0]?.id ?? ""); }, [ex.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // after a miss: tasks that didn't fit lose their teammate and the first opens; at the model every task fills
  useEffect(() => {
    if (st.phase !== "answering" || st.attempts === 0) return;
    if (model) {
      setPick({ ...model });
      focusFirstSoon(['[data-testid="done"]']);
      return;
    }
    const wrong = tasks.map((t) => t.id).filter((t) => parts[t] === false);
    setPick((pk) => Object.fromEntries(Object.entries(pk).filter(([t]) => !wrong.includes(t))));
    if (wrong[0]) setOpen(wrong[0]);
    focusFirstSoon(['.sc-target:not([aria-disabled="true"])']);
  }, [st.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const give = (task: string, m: Mate) => {
    if (!f.canAct || locked(task)) return;
    busy?.();
    audio.play("tap", { gain: 0.4 });
    // one task each: a teammate who already had a task moves to this one (a locked task's teammate can't be pressed)
    const next: Record<string, Mate> = Object.fromEntries(Object.entries(pick).filter(([, mm]) => mm !== m));
    next[task] = m;
    setPick(next);
    const after = tasks.find((t) => !next[t.id] && !locked(t.id));
    if (after) setOpen(after.id);
    if (after) focusFirstSoon(['.sc-target:not([aria-disabled="true"])']);
    else focusFirstSoon(['[data-testid="done"]']);
  };
  const drag = useDrag((m, target) => {
    if (target.startsWith("task:")) give(target.slice(5), m as Mate);
  }, f.canAct && !model);
  const ready = tasks.every((t) => !!pick[t.id]);
  const holder = (m: Mate) => tasks.findIndex((t) => pick[t.id] === m);
  const openTask = tasks.find((t) => t.id === open) ?? tasks[0];
  return (
    <Stage
      st={st}
      progress={progress}
      sub={`${tasks.length} tasks · one each`}
      extra={{ open: openTask?.id ?? "" }}
      scene={
        <div className="sc-sheet sc-team" role="group" aria-label={openTask ? `Teammates: give one the task “${openTask.text}”` : "Teammates"} data-sc-idle="true">
          {MATES.map((m) => {
            const h = holder(m);
            const holdsLocked = h >= 0 && locked(tasks[h]!.id);
            const dis = !f.canAct || !!model || holdsLocked || !openTask || locked(openTask.id);
            const clue = !!miss && miss.mate === m;
            const isModel = !!model && h >= 0;
            return (
              <button
                key={m}
                type="button"
                className={`sc-target ${h >= 0 ? "is-taken" : ""} ${holdsLocked || (f.solved && h >= 0) ? "is-right" : ""} ${isModel ? "is-model" : ""}`}
                data-testid="sc-mate"
                data-value={m}
                aria-label={`${NAME[m]}, ${STRENGTH[m]}${h >= 0 ? `: has task ${h + 1}` : ""}${openTask && !dis ? `. Give ${NAME[m]} “${openTask.text}”` : ""}${isModel ? " (worked answer)" : ""}`}
                aria-disabled={dis}
                tabIndex={dis ? -1 : undefined}
                {...(!dis ? drag.handlers(m) : {})}
                style={drag.style(m)}
                onClick={() => !dis && !drag.wasDrag() && openTask && give(openTask.id, m)}
              >
                <span className="sc-target-art" aria-hidden="true"><MateArt mate={m} /></span>
                <span className="sc-target-name" aria-hidden="true">{h >= 0 ? `${NAME[m]} · task ${h + 1}` : NAME[m]}</span>
                <span className={`sc-strength ${clue ? "is-clue" : ""}`} aria-hidden="true" data-testid={clue ? "sc-clue" : undefined}><StrengthIconArt icon={ICON[m]} /><span className="sc-strength-text">{STRENGTH[m]}</span></span>
              </button>
            );
          })}
        </div>
      }
      panel={<>
        <div className="sc-tasks" role="group" aria-label="Camp tasks">
          {tasks.map((t, i) => {
            const m = pick[t.id];
            const ok = locked(t.id) && !model;
            const bad = st.attempts > 0 && parts[t.id] === false && !m && !model;
            const isOpen = t.id === openTask?.id && f.canAct && !locked(t.id);
            const dis = !f.canAct || locked(t.id);
            return (
              <button
                key={t.id}
                type="button"
                className={`sc-task ${isOpen ? "is-open" : ""} ${ok || (f.solved && m) ? "is-right" : ""} ${bad ? "is-missed" : ""} ${model ? "is-model" : ""}`}
                data-testid="sc-task"
                data-value={t.id}
                data-drop={`task:${t.id}`}
                aria-pressed={isOpen}
                aria-label={`Task ${i + 1}: ${t.text}. ${m ? `${NAME[m]} has it` : "Nobody yet"}${ok ? " (fits)" : bad ? " (choose again)" : ""}${!dis ? ". Open this task" : ""}`}
                aria-disabled={dis}
                tabIndex={dis ? -1 : undefined}
                onClick={() => { if (dis) return; audio.play("tap", { gain: 0.3 }); setOpen(t.id); focusFirstSoon(['.sc-target:not([aria-disabled="true"])']); }}
              >
                <span className="sc-task-num" aria-hidden="true">{ok || (f.solved && m) ? "✓" : bad ? "✗" : `${i + 1}`}</span>
                <span className="sc-task-body" aria-hidden="true">
                  <span className="sc-task-line">{cap(t.text ?? "")}</span>
                  <span className="sc-task-who">{m ? `→ ${NAME[m]}` : "→ …"}</span>
                </span>
              </button>
            );
          })}
        </div>
        <HintCard st={st} />
        <ModelCard st={st} />
        <CheckButton st={st} ready={ready} onPress={() => submit({ ...pick })} label={`Check the tasks: ${Object.keys(pick).length} of ${tasks.length} have a teammate`} />
      </>}
    />
  );
}
