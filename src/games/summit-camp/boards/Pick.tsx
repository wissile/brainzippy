import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { BodySigns, LaughFace, MateArt, PhotoGlyph, ScObject, SnugMascot, StrengthIconArt } from "../art";
import { ICON, MATES, NAME, PHOTO_POST, STRENGTH, type Mate } from "../data";
import { formOf, scenario, signsText } from "../generator";
import { HintCard, ModelCard, SafetyCard, SentenceCards, Stage, flags, optionItems, safetyItems, useFocusAfterMiss, useReadCards, useSubmit, type ReadItem } from "../shared";

/**
 * Every pick-one item (choice): Team Roles · choose and Route Briefing (teammate cards), Team Roles · include, Read the
 * Message · read and rewrite, Stress Toolkit · body and step, Goal Ladder · setback, Pressure Point · say no and photo.
 * The scene shows the givens (a task, a planning moment, a fictional camp chat, a teammate with drawn body signs, a
 * snag, a friend's ask); the panel holds one column of sentence cards (or three teammate cards), the hint card after a
 * first miss, the worked model after a second, and the trusted-adult card after the answer or with the hint.
 * After a first miss the clue glows (a box-shadow; outline is kept for focus): the picked teammate's strength line, the
 * short reply, the body-sign marks, the "didn't say it was OK" line, the quiet teammate's line.
 */
export function PickBoard(props: BoardProps) {
  const { st, act, busy, progress } = props;
  const ex = st.exercise;
  const form = formOf(ex);
  const f = flags(st);
  const clue = f.hinted && !f.solved;
  const a = ex.answer;
  const opts = a.kind === "choice" ? a.options : [];
  const items: ReadItem[] = [...sceneItems(props), ...optionItems(opts), ...safetyItems(ex, st)];
  useReadCards(st, items);
  const teamPick = form === "choose" || form === "route";
  return (
    <Stage
      st={st}
      progress={progress}
      sub={SUB[form]}
      scene={<Scene {...props} clue={clue} />}
      panel={<>
        {teamPick ? <MateCards {...props} /> : <SentenceCards st={st} act={act} busy={busy} label={LABEL[form] ?? "Choose"} />}
        <HintCard st={st} />
        <ModelCard st={st} />
        <SafetyCard st={st} />
      </>}
    />
  );
}

const SUB: Record<string, string> = {
  choose: "Who fits?", route: "Before the summit", include: "Planning", read: "A short reply", rewrite: "Clear and kind", body: "Body signs",
  step: "A helpful step", setback: "A snag", sayno: "Mild pressure", photo: "A photo",
};
const LABEL: Record<string, string> = {
  include: "The team could", read: "It could be read as", rewrite: "Send", body: "It might be", step: "This could help", setback: "The team could",
  sayno: "Say back", photo: "Do this",
};

function sceneItems({ st }: BoardProps): ReadItem[] {
  const ex = st.exercise;
  switch (formOf(ex)) {
    case "choose": case "route": return [{ line: `sc.task.${scenario.task(ex).id}` }];
    case "include": return [{ line: `sc.s.planning.${scenario.planning(ex).id}` }];
    case "read": return [{ line: `sc.s.reply.${scenario.reply(ex).id}` }];
    case "rewrite": return [{ line: `sc.s.news.${scenario.news(ex).id}` }];
    case "body": case "step": return [{ line: `sc.s.moment.${scenario.moment(ex).id}` }];
    case "setback": return [{ line: `sc.s.setback.${scenario.setback(ex).id}` }];
    case "sayno": return [{ line: `sc.s.pressure.${scenario.pressure(ex).id}` }];
    case "photo": return [{ line: "sc.s.photo" }];
    default: return [];
  }
}

/** A fictional chat panel: no app name, handle, link, number or anything to press (J6.1 rule 6; the product has no chat). */
function Chat({ children, sr }: { children: React.ReactNode; sr: string }) {
  return (
    <div className="sc-chat" data-testid="sc-chat">
      <p className="sc-chat-head" aria-hidden="true">Camp chat · made up for practice</p>
      <p className="sr-only">{sr}</p>
      <div className="sc-chat-msgs" aria-hidden="true">{children}</div>
    </div>
  );
}
function Msg({ who, children, cls = "", leader = false }: { who: Mate | "snug"; children: React.ReactNode; cls?: string; leader?: boolean }) {
  return (
    <div className={`sc-msg ${cls}`}>
      <span className="sc-msg-av">{who === "snug" ? <span className="sc-mate-art" aria-hidden="true"><SnugMascot state="idle" size="100%" /></span> : <MateArt mate={who} />}</span>
      <span className="sc-msg-body">
        <span className="sc-msg-name">{who === "snug" ? "Snug" : NAME[who]}{leader ? " · trip leader" : ""}</span>
        {children}
      </span>
    </div>
  );
}

function Scene({ st, clue }: BoardProps & { clue: boolean }) {
  const ex = st.exercise;
  switch (formOf(ex)) {
    case "choose":
    case "route": {
      const t = scenario.task(ex);
      return (
        <div className="sc-sheet sc-taskscene">
          <span className="sc-big-icon"><ScObject kind={formOf(ex) === "route" ? "sc-flag" : "sc-tent"} /></span>
          <p className="sc-task-card" data-testid="sc-task"><span className="sc-task-label">Task</span><span className="sc-task-text">{t.text.charAt(0).toUpperCase() + t.text.slice(1)}</span></p>
        </div>
      );
    }
    case "include": {
      const pl = scenario.planning(ex);
      return (
        <div className="sc-sheet sc-planscene">
          <p className="sc-scene-title">{pl.text}</p>
          <div className="sc-circle" aria-hidden="true">
            {MATES.map((m) => (
              <span key={m} className={`sc-circle-mate ${m === pl.quiet ? "is-quiet" : ""}`}>
                <MateArt mate={m} />
                {m !== pl.quiet && <span className="sc-bubble-dots">…</span>}
              </span>
            ))}
          </div>
          <p className={`sc-scene-note ${clue ? "is-clue" : ""}`} data-testid="sc-clue">{`${NAME[pl.quiet]} hasn't said anything yet.`}</p>
        </div>
      );
    }
    case "read": {
      const r = scenario.reply(ex);
      return (
        <div className="sc-sheet">
          <Chat sr={`Snug posts: ${r.change} ${NAME[r.writer]} replies: “${r.text}”`}>
            <Msg who="snug" leader><span className="sc-msg-text">{r.change}</span></Msg>
            <Msg who={r.writer} cls={clue ? "is-clue" : ""}><span className="sc-msg-text sc-reply" data-testid="sc-clue">{r.text}</span></Msg>
          </Chat>
        </div>
      );
    }
    case "rewrite": {
      const n = scenario.news(ex);
      return (
        <div className="sc-sheet sc-newsscene">
          <span className="sc-news-av" aria-hidden="true"><MateArt mate={n.writer} /></span>
          <p className="sc-news" data-testid="sc-news"><span className="sc-news-label">{`${NAME[n.writer]} wants to tell the team`}</span><span className="sc-news-text">{n.news.charAt(0).toUpperCase() + n.news.slice(1)}.</span></p>
        </div>
      );
    }
    case "body":
    case "step": {
      const m = scenario.moment(ex);
      return (
        <div className="sc-sheet sc-bodyscene">
          <span className="sc-body-fig" aria-hidden="true">
            <MateArt mate={m.friend} state="thinking" />
            <BodySigns signs={m.signs} glow={clue} />
          </span>
          <div className="sc-body-text">
            <p className="sc-scene-title">{`${NAME[m.friend]} ${m.event}.`}</p>
            <p className={`sc-signs-list ${clue ? "is-clue" : ""}`} data-testid="sc-clue">{`Body signs: ${signsText(m)}.`}</p>
          </div>
        </div>
      );
    }
    case "setback": {
      const sb = scenario.setback(ex);
      return (
        <div className="sc-sheet sc-snagscene">
          <span className="sc-big-icon"><ScObject kind="sc-pin" /></span>
          <p className="sc-snag" data-testid="sc-snag"><span className="sc-task-label">Snag</span><span className="sc-task-text">{sb.text}</span></p>
          <p className="sc-scene-note">Goal: reach the summit together.</p>
        </div>
      );
    }
    case "sayno": {
      const p = scenario.pressure(ex);
      return (
        <div className="sc-sheet sc-askscene">
          <span className="sc-ask-av" aria-hidden="true"><MateArt mate={p.asker} /></span>
          <p className="sc-ask" data-testid="sc-ask"><span className="sc-msg-name">{`${NAME[p.asker]} says to ${NAME[p.target]}`}</span><span className="sc-ask-text">{`“${p.ask}”`}</span></p>
          <span className="sc-ask-av is-target" aria-hidden="true"><MateArt mate={p.target} /></span>
        </div>
      );
    }
    case "photo": {
      const ph = scenario.photo(ex);
      const s = NAME[ph.subject];
      return (
        <div className="sc-sheet">
          <Chat sr={`${NAME[ph.poster]} posts a grey card standing for a ${ph.label}, and writes “${PHOTO_POST}”. ${NAME[ph.laugher]} replies with two laughing faces. ${s} didn't say it was OK to share.`}>
            <Msg who={ph.poster}>
              <span className="sc-photo" data-testid="sc-photo"><PhotoGlyph /><span className="sc-photo-label">{ph.label}</span></span>
              <span className="sc-msg-text">{PHOTO_POST}</span>
            </Msg>
            <Msg who={ph.laugher} cls="sc-msg-laugh"><span className="sc-laughs"><LaughFace /><LaughFace /></span></Msg>
          </Chat>
          <p className={`sc-scene-note sc-consent ${clue ? "is-clue" : ""}`} data-testid="sc-clue">{`${s} didn't say it was OK to share.`}</p>
        </div>
      );
    }
    default:
      return <div className="sc-sheet" />;
  }
}

/** Team Roles · choose and Route Briefing: three teammate cards (picture, name, strength in words and an icon). */
function MateCards({ st, act, busy }: BoardProps) {
  const f = flags(st);
  const submit = useSubmit({ st, act, busy });
  useFocusAfterMiss(st, [".sc-matecard.is-model", '.sc-matecard:not([aria-disabled="true"])']);
  const a = st.exercise.answer;
  if (a.kind !== "choice") return null;
  return (
    <div className="sc-matecards" role="group" aria-label="Teammates" data-sc-idle="true">
      {a.options.map((o) => {
        const m = o.id as Mate;
        const out = st.eliminated.includes(o.id);
        const picked = st.lastAnswer === o.id;
        const isModel = f.modelOn && o.id === a.correct && f.canAct;
        const ok = f.solved && picked;
        const dis = !f.canAct || out;
        const clue = f.hinted && !f.solved && !out;
        return (
          <button
            key={o.id}
            type="button"
            className={`sc-matecard ${ok ? "is-right" : ""} ${f.wrongNow && picked ? "is-wrong" : ""} ${out ? "is-out" : ""} ${isModel ? "is-model" : ""}`}
            data-testid="choice"
            data-value={o.id}
            aria-label={`${NAME[m]}, ${STRENGTH[m]}${out ? " (checked: not this one)" : ok ? " (chosen)" : isModel ? " (fits: worked answer)" : ""}`}
            aria-disabled={dis}
            tabIndex={dis ? -1 : undefined}
            {...(st.exercise.tutorial && o.id === a.correct ? { "data-sc-tutorial": "true" } : {})}
            onClick={() => {
              if (dis) return;
              audio.play("tap", { gain: 0.4 });
              submit(o.id);
            }}
          >
            <span className="sc-matecard-art" aria-hidden="true"><MateArt mate={m} /></span>
            <span className="sc-matecard-name" aria-hidden="true">{out ? `✗ ${NAME[m]}` : ok ? `✓ ${NAME[m]}` : NAME[m]}</span>
            <span className={`sc-strength ${clue ? "is-clue" : ""}`} aria-hidden="true"><StrengthIconArt icon={ICON[m]} /><span className="sc-strength-text">{STRENGTH[m]}</span></span>
          </button>
        );
      })}
    </div>
  );
}
