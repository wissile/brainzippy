import type { BoardProps } from "../../../game/boards";
import { BACK, CALM, COUNCIL, FAIR, type Friend, NAME, OPENING, PICK, STUCK, TALK, TUTORIAL } from "../bank";
import { Portrait } from "../art";
import { needText } from "../catalogue";
import { POSTER, modeOf, p } from "../logic";
import { SentenceCards, Stage, flags, useReadAloud } from "../shared";

/**
 * Every pick-one form: I-Statement · calm and · pick, Council Opening, Say It Back, Talk-It-Out · next, Fair Idea,
 * Council Decision and Stuck Board · strategy. The scene shows only the givens (who, what happened, the poster's ticks,
 * the needs); the cards are in the panel. After a first miss the clue glows (the poster's next step, the needs board);
 * the hint stays on the board as text.
 */
export function ChoiceBoard({ st, act, busy, say, progress }: BoardProps) {
  const ex = st.exercise;
  const f = flags(st);
  const a = ex.answer.kind === "choice" ? ex.answer : null;
  useReadAloud(st, say, (a?.options ?? []).map((o) => ({ id: o.id, line: o.say! })));
  if (!a) return <div />;
  const m = modeOf(ex);
  const label = m === "fair" || m === "council" ? "Idea" : m === "next" ? "Next step" : m === "stuck" ? "Try" : m === "back" ? `${NAME[BACK[p(ex, "s")]!.listener]} could say` : "Words";
  return (
    <Stage
      st={st}
      progress={progress}
      scene={<Scene st={st} hinted={f.hinted && !f.solved} model={f.modelOn && !f.solved} />}
      panel={<SentenceCards st={st} act={act} busy={busy} say={say} options={a.options} label={label} />}
    />
  );
}

function Scene({ st, hinted, model }: { st: BoardProps["st"]; hinted: boolean; model: boolean }) {
  const ex = st.exercise;
  const m = modeOf(ex);
  const s = p(ex, "s");
  if (ex.tutorial) return <CaseCard who={[TUTORIAL.speaker, TUTORIAL.other]} text={TUTORIAL.scene} />;
  switch (m) {
    case "calm": { const c = CALM[s]!; return <CaseCard who={[c.speaker, c.other]} text={c.scene} />; }
    case "pick": { const c = PICK[s]!; return <CaseCard who={[c.speaker, c.other]} text={c.scene} />; }
    case "opening": { const c = OPENING[s]!; return <CaseCard who={[c.speaker, c.other]} text={c.scene} tag="Council opening" />; }
    case "back": {
      const c = BACK[s]!;
      return (
        <div className="tt-case tt-speech">
          <div className="tt-who" aria-hidden="true"><Portrait who={c.speaker} state="talking" /><Portrait who={c.listener} /></div>
          <p className="tt-said-by">{`${NAME[c.speaker]} says to ${NAME[c.listener]}:`}</p>
          <blockquote className="tt-quote" data-testid="tt-quote">{c.quote}</blockquote>
        </div>
      );
    }
    case "next": {
      const c = TALK[s]!;
      return (
        <div className="tt-case tt-case-poster">
          <CaseCard who={[c.a, c.b]} text={c.scene} />
          <Poster done={p(ex, "d")} clue={hinted} />
        </div>
      );
    }
    case "fair": {
      const c = FAIR[s]!;
      return (
        <div className="tt-case tt-case-needs">
          <p className="tt-case-text">{c.scene}</p>
          <Needs rows={[[c.a, needText(c.a, c.needA)], [c.b, needText(c.b, c.needB)]]} clue={hinted} model={model} />
        </div>
      );
    }
    case "council": {
      const c = COUNCIL[s]!;
      return (
        <div className="tt-case tt-case-needs">
          <p className="tt-case-text">Bobbo and Zuzu bring their needs to the council.</p>
          <Needs rows={[["bobbo", needText("bobbo", c.needB)], ["zuzu", needText("zuzu", c.needZ)]]} clue={hinted} model={model} />
        </div>
      );
    }
    case "stuck": {
      const c = STUCK[s]!;
      return <CaseCard who={[c.friend]} text={c.scene} tag="Same way, again and again" />;
    }
    default: return null;
  }
}

export function CaseCard({ who, text, tag }: { who: readonly Friend[]; text: string; tag?: string }) {
  return (
    <div className="tt-case">
      <div className="tt-who" aria-hidden="true">{who.map((f) => <Portrait key={f} who={f} />)}</div>
      {tag && <p className="tt-case-tag">{tag}</p>}
      <p className="tt-case-text" data-testid="tt-case">{text}</p>
    </div>
  );
}

/** The Council poster: done steps ticked (✓ and the word "done", not colour alone); the next step glows as the clue. */
export function Poster({ done, clue }: { done: number; clue: boolean }) {
  return (
    <ol className="tt-poster" data-testid="tt-poster" aria-label={`Council poster. ${done ? `Steps 1 to ${done} done.` : "No step done yet."}`}>
      {POSTER.map((x) => {
        const isDone = x.n <= done;
        const isClue = clue && x.n === done + 1;
        return (
          <li key={x.n} className={`tt-step ${isDone ? "is-done" : ""} ${isClue ? "is-clue" : ""}`}>
            <span className="tt-step-n" aria-hidden="true">{isDone ? "✓" : String(x.n)}</span>
            <span className="tt-step-label">{isDone ? `${x.label} (done)` : x.label}</span>
            <span className="tt-step-short" aria-hidden="true">{isDone ? `✓ ${x.short}` : `${x.n} ${x.short}`}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The needs board: one line per friend. After a miss the needs glow (the clue); at the model each gets a ✓. */
export function Needs({ rows, clue, model }: { rows: readonly (readonly [Friend, string])[]; clue: boolean; model: boolean }) {
  return (
    <ul className={`tt-needs ${clue ? "is-clue" : ""}`} data-testid="tt-needs" aria-label="Needs board">
      {rows.map(([f, t]) => (
        <li key={f} className="tt-need">
          <span className="tt-need-who" aria-hidden="true"><Portrait who={f} /></span>
          <span className="tt-need-text">{model ? `✓ ${t}` : t}</span>
        </li>
      ))}
      {model && <li className="tt-need-met" data-testid="tt-needs-met">The glowing idea meets both needs.</li>}
    </ul>
  );
}
