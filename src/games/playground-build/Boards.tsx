import { useId, useState } from "react";
import type { AnswerOption, Exercise } from "../../engine/types";
import type { BoardProps } from "../../game/boards";
import { CardIcon, Crate, FixIcon, Friend, SceneArt, type Who } from "./art";
import { ChoiceCards, type CardSpec } from "./Cards";
import {
  CARGO, LOADS, PIVOT_BRICKS, SAME, THINGS, balanceOf, balanceTip, boardPlanOf, decodeAttrs, downLoads, downOf, kindAt, liftMargin, liftOf,
  parseFixOpt, parseKey, parsePlan, passes, pivotOf, problemOf, projectOf, rulesOf, seatWord, testKindsOf, type Form,
} from "./generator";
import { ActIcon, LeverArt, PulleyArt, RampArt, RopesArt, SeesawArt, SlideArt, TiltIcon, WheelsArt, type OnPlank } from "./machines";
import { BRICK_W, FIXES, PROBLEMS, RIDER_W, TESTS, broken, cap, pivotMargin, planWords, ruleLine, ruleOf, ruleText, tip, type Kind, type ProjectId, type Rule } from "./model";
import { ProjectArt, RuleIcon, TestIcon } from "./plans";
import { Ghost, type ReadItem, useCommon, useDrag, usePublish, useReadLabels, useAfterMiss, useReadyCue } from "./shared";

/**
 * The play boards, one per form. Each is a scene (what the item is about) beside or above big cards (the options).
 * The test runs on the board when a card is chosen and stays visible: the seesaw tips, the push meter fills, the
 * bucket rises or stays down, a rule gets its ✗. Seesaw cards also take a dragged rider, crate or log (pointer only;
 * tapping a card does the same, so nothing needs a drag).
 */
type P = BoardProps;
const choiceOf = (ex: Exercise) => (ex.answer.kind === "choice" ? ex.answer : null);
const correctOf = (ex: Exercise) => choiceOf(ex)?.correct ?? "";
/** The option the scene shows: the right one once solved, else the last one tried (it stays visible), else none. */
function shownId(st: P["st"]): string | null {
  const celebrate = st.phase === "solved" || (st.phase === "feedback" && !!st.feedback?.correct);
  if (celebrate) return correctOf(st.exercise);
  if (st.phase === "feedback" && typeof st.lastAnswer === "string") return st.lastAnswer;
  const last = st.eliminated.at(-1);
  return typeof last === "string" ? last : null;
}

function Layout({ props, scene, spec, form, live = "", sceneLabel }: { props: P; scene?: React.ReactNode; spec: CardSpec; form: Form; live?: string; sceneLabel?: string }) {
  const { st, act } = props;
  const { reducedMotion, celebrate, tested } = useCommon(st);
  const descId = useId();
  return (
    <div className={`pg-board mode-${form} ${scene ? "has-scene" : ""} ${celebrate ? "is-celebrating" : ""} ${reducedMotion ? "still" : ""}`} data-testid="pg-board" data-mode={form} data-tested={tested}>
      {/* the scene's words come first in reading order, and the cards' group points at them */}
      <p className="sr-only" id={descId}>{st.exercise.a11yDescription}</p>
      {scene && <div className="pg-scene" aria-hidden="true" data-scene={sceneLabel ?? form}>{scene}</div>}
      <ChoiceCards st={st} act={act} spec={{ ...spec, describedBy: descId }} />
      <p className="sr-only" aria-live="polite">{live}</p>
    </div>
  );
}
const sayOf = (o: AnswerOption): ReadItem[] => (o.say ? [{ id: o.id, line: o.say }] : []);

// ---------------------------------------------------------------- Wish List · problem, Test Day · named fix

export function ProblemBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const p = problemOf(ex);
  const right = correctOf(ex);
  return (
    <Layout props={props} form="problem" scene={<SceneArt p={p} />} live={st.phase === "solved" ? `The problem: ${PROBLEMS[p].phrase}.` : ""} spec={{
      options: opts,
      label: "What's the problem? Choose a card",
      aspect: 3, maxH: 110, shape: "row",
      tutorialId: ex.tutorial ? right : undefined,
      render: (o) => <CardIcon p={parseKey(o.art)[1] as keyof typeof PROBLEMS} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => (o.id === right ? { ok: true, word: "in the picture" } : { ok: false, word: "not in the picture" }),
    }} />
  );
}

export function FixnBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const p = problemOf(ex);
  const right = correctOf(ex);
  return (
    <Layout props={props} form="fixn" scene={<div className="pg-named"><SceneArt p={p} /><span className="pg-named-words">{cap(PROBLEMS[p].phrase)}</span></div>} live={st.phase === "solved" ? `${FIXES[PROBLEMS[p].fix].text} fixes it.` : ""} spec={{
      options: opts,
      label: "Which fix helps? Choose a card",
      // one row that may grow taller on a phone: the picture keeps room under the corner badge
      aspect: 1.15, minAspect: 0.55, maxH: 200, oneRow: true,
      render: (o) => <FixIcon f={parseKey(o.art)[1] as keyof typeof FIXES} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => (o.id === right ? { ok: true, word: "fixes it" } : { ok: false, word: "won't help" }),
    }} />
  );
}

// ---------------------------------------------------------------- Wish List · rules (pick one, or tap every one)

const ruleSay = (pj: ProjectId, r: Rule) => ruleLine(pj, r);
const ruleOfOpt = (o: AnswerOption): Rule & { pj: ProjectId } => {
  const [, pj = "bench", kind = "seats", p = "0"] = parseKey(o.art);
  return { pj: pj as ProjectId, kind: kind as Kind, p: Number(p) };
};
function RuleCardPic({ o }: { o: AnswerOption }) {
  const r = ruleOfOpt(o);
  return <RuleIcon pj={r.pj} kind={r.kind} p={r.p} />;
}
function PlanPanel({ ex, plan = true }: { ex: Exercise; plan?: boolean }) {
  return (
    <div className="pg-plan-panel">
      <span className="pg-panel-tag" aria-hidden="true">{plan ? "Plan" : "Build"}</span>
      <ProjectArt pj={projectOf(ex)} a={boardPlanOf(ex)} plan={plan} />
    </div>
  );
}

export function RulesBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  const pj = projectOf(ex);
  const plan = boardPlanOf(ex);
  useReadLabels(st, opts.map((o) => ({ id: o.id, ...ruleSay(pj, ruleOfOpt(o)) })), !canAct || st.attempts > 0);
  return (
    <Layout props={props} form="rules" scene={<PlanPanel ex={ex} />} live={st.phase === "solved" ? `The plan breaks: ${opts.find((o) => o.id === correctOf(ex))?.text ?? ""}.` : ""} spec={{
      options: opts,
      label: "Which rule does this plan break? Choose a rule",
      aspect: 3, maxH: 96, shape: "row",
      render: (o) => <RuleCardPic o={o} />,
      describe: (o) => `Rule: ${o.text ?? o.id}`,
      result: (o) => (broken(pj, plan, [ruleOfOpt(o)]).length ? { ok: false, word: "broken" } : { ok: true, word: "followed" }),
    }} />
  );
}

/** Tap every rule the plan breaks, then Ready (levels 6–7). After a miss the right picks stay; the wrong ones come off. */
export function RulesSetBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const a = ex.answer;
  const opts = a.kind === "set" ? a.options : [];
  const { canAct, speaking, locked } = useCommon(st);
  const pj = projectOf(ex);
  const plan = boardPlanOf(ex);
  const [sel, setSel] = useState<string[]>([]);
  useAfterMiss(st, (parts) => setSel((s) => s.filter((id) => parts[id])));
  const model = Array.isArray(st.model) ? (st.model as string[]) : null;
  const shownSel = locked && model ? model : sel;
  usePublish(ex.id, shownSel.length ? [...shownSel] : null);
  useReadyCue(shownSel.length > 0 && !locked, speaking);
  useReadLabels(st, opts.map((o) => ({ id: o.id, ...ruleSay(pj, ruleOfOpt(o)) })), !canAct || st.attempts > 0);
  return (
    <Layout props={props} form="rulesSet" scene={<PlanPanel ex={ex} />} live={st.phase === "solved" ? `The plan breaks: ${opts.filter((o) => a.kind === "set" && a.correct.includes(o.id)).map((o) => o.text).join("; ")}.` : ""} spec={{
      options: opts,
      label: "Tap every rule this plan breaks, then press Ready",
      aspect: 2.2, maxH: 90, shape: "row",
      render: (o) => <RuleCardPic o={o} />,
      describe: (o) => `Rule: ${o.text ?? o.id}`,
      result: (o) => (broken(pj, plan, [ruleOfOpt(o)]).length ? { ok: false, word: "broken" } : { ok: true, word: "followed" }),
      selected: shownSel,
      onToggle: (id) => canAct && !locked && setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    }} />
  );
}

// ---------------------------------------------------------------- Plan Picker · pick, test, weak point

function RuleList({ pj, rules, marks }: { pj: ProjectId; rules: readonly Rule[]; marks?: (r: Rule) => boolean | null }) {
  return (
    <ul className="pg-rule-list" aria-hidden="true">
      {rules.map((r) => {
        const m = marks?.(r) ?? null;
        return (
          <li key={r.kind} className={`pg-rule-row ${m === false ? "is-no" : m ? "is-ok" : ""}`}>
            <RuleIcon pj={pj} kind={r.kind} p={r.p} />
            <span className="pg-rule-words">{ruleText(pj, r)}</span>
            {m !== null && <b className={`pg-rule-mark ${m ? "ok" : "no"}`}>{m ? "✓" : "✗"}</b>}
          </li>
        );
      })}
    </ul>
  );
}

export function PickBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const pj = projectOf(ex);
  const rules = rulesOf(ex);
  const { canAct } = useCommon(st);
  useReadLabels(st, rules.map((r) => ruleSay(pj, r)), !canAct || st.attempts > 0);
  return (
    <Layout props={props} form="pick" scene={<div className="pg-list-panel"><span className="pg-panel-tag" aria-hidden="true">The list</span><RuleList pj={pj} rules={rules} /></div>} sceneLabel="list" spec={{
      options: opts,
      label: "Which plan follows every rule? Choose a plan",
      aspect: 1.2, maxH: 260,
      // the plank count as an HTML tag (as on Test Day): three plans on a phone draw the pile too small for SVG digits
      render: (o) => { const a = parsePlan(o.art).a; return <span className="pg-fix-pic"><ProjectArt pj={pj} a={a} plan pileNumber={false} /><PileTag n={a.planks ?? 0} short /></span>; },
      describe: (o) => `${o.text}: ${planWordsOf(pj, o)}`,
      result: (o) => {
        const b = broken(pj, parsePlan(o.art).a, rules);
        return b.length ? { ok: false, word: "breaks a rule" } : { ok: true, word: "follows every rule" };
      },
    }} />
  );
}
const planWordsOf = (pj: ProjectId, o: AnswerOption) => planWords(pj, parsePlan(o.art).a);

function TestRow({ pj, a, kinds, n, words = false }: { pj: ProjectId; a: ReturnType<typeof decodeAttrs>; kinds: readonly Kind[]; n: number; words?: boolean }) {
  return (
    <span className="pg-tests">
      {kinds.map((k) => {
        const ok = passes(pj, a, k, n);
        const t = ruleOf(pj, k).test!;
        return (
          <span key={k} className={`pg-test-chip ${ok ? "ok" : "no"}`}>
            <TestIcon test={t} />
            <b>{ok ? "✓" : "✗"}</b>
            {words && <span className="pg-test-word">{TESTS[t]}</span>}
          </span>
        );
      })}
    </span>
  );
}

export function TestBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options.filter((o) => o.id !== SAME);
  const pj = projectOf(ex);
  const kinds = testKindsOf(ex);
  const n = ex.params?.n ?? 2;
  const words = (o: AnswerOption) => kinds.map((k) => `${TESTS[ruleOf(pj, k).test!]} ${passes(pj, parsePlan(o.art).a, k, n) ? "passed" : "failed"}`).join(", ");
  return (
    <Layout props={props} form="test" spec={{
      options: opts,
      label: "Which one did better? Choose a build (or They did the same, below)",
      aspect: 1.05, maxH: 300,
      render: (o) => (
        <span className="pg-build-card">
          <ProjectArt pj={pj} a={parsePlan(o.art).a} plan={false} parts={false} />
          <TestRow pj={pj} a={parsePlan(o.art).a} kinds={kinds} n={n} />
        </span>
      ),
      describe: (o) => `${o.text}: ${words(o)}`,
    }} />
  );
}

export function WeakBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const pj = projectOf(ex);
  const kinds = testKindsOf(ex);
  const n = ex.params?.n ?? 2;
  const build = boardPlanOf(ex);
  const partOf = (o: AnswerOption) => parseKey(o.art)[2] as Kind;
  return (
    <Layout props={props} form="weak" scene={
      <div className="pg-plan-panel pg-weak-panel">
        <span className="pg-panel-tag" aria-hidden="true">Build</span>
        <span className="pg-weak-build"><ProjectArt pj={pj} a={build} plan={false} /></span>
        <TestRow pj={pj} a={build} kinds={kinds} n={n} words />
      </div>
    } spec={{
      options: opts,
      label: "What is this build's weak point? Choose a part",
      aspect: 3, maxH: 100, shape: "row",
      render: (o) => <RuleIcon pj={pj} kind={partOf(o)} p={n} />,
      describe: (o) => `${o.text}: checked by the ${(TESTS[ruleOf(pj, partOf(o)).test!] ?? "test").toLowerCase()}`,
      result: (o) => (passes(pj, build, partOf(o), n) ? { ok: true, word: "passed its test" } : { ok: false, word: "failed its test" }),
    }} />
  );
}

// ---------------------------------------------------------------- Seesaw

const riderOf = (r: "puff" | "bobbo"): Who => r;
/** The drag token (pointer only, never focusable: tapping a card does the same). */
function DragToken({ props, children, label }: { props: P; children: React.ReactNode; label: string }) {
  const { st, act, busy } = props;
  const { canAct, locked } = useCommon(st);
  const live = canAct && !locked;
  const { drag, start, hot } = useDrag(live, (_, target) => {
    if (target && !st.eliminated.includes(target)) act({ type: "SUBMIT", value: target });
  }, busy);
  return (
    <>
      <div className={`pg-token ${drag ? "is-lifted" : ""} ${live ? "" : "is-idle"}`} data-testid="drag-token" data-hot={hot ?? ""} aria-hidden="true" title={label} onPointerDown={(e) => start(e, "token")}>
        <svg viewBox="0 0 80 80">{children}</svg>
      </div>
      <Ghost drag={drag} w={72} h={72}><svg viewBox="0 0 80 80">{children}</svg></Ghost>
    </>
  );
}
const TokenRider = ({ who }: { who: Who }) => <Friend who={who} x={40} y={78} s={62} />;

export function DownBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const d = downOf(ex);
  const { canAct, locked } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const t = tip(downLoads(d));
  const run = shownId(st) !== null || locked;
  const loads: OnPlank[] = d.who === "crates"
    ? [{ who: "crate", seat: d.left, side: "left", bricks: d.bricks, color: "#FF6B6B" }, { who: "crate", seat: d.right, side: "right", bricks: d.bricks, color: "#4D96FF" }]
    : [{ who: d.puffSide === "left" ? "puff" : "bobbo", seat: d.left, side: "left" }, { who: d.puffSide === "left" ? "bobbo" : "puff", seat: d.right, side: "right" }];
  const lit = locked && alongIndex >= 0 ? [{ side: "left" as const, seat: d.left }, ...(alongIndex >= 1 ? [{ side: "right" as const, seat: d.right }] : [])] : locked ? [{ side: "left" as const, seat: d.left }, { side: "right" as const, seat: d.right }] : [];
  return (
    <Layout props={props} form="down" scene={<span className="pg-held"><SeesawArt loads={loads} tilt={run ? t.side : "level"} lit={lit} />{!run && <span className="pg-chocks" aria-hidden="true">Held level for the test</span>}</span>} live={run ? (t.side === "level" ? "It stays level." : `The ${t.side} side goes down.`) : ""} spec={{
      options: opts,
      label: "Which side goes down? Choose one",
      aspect: 1.15, maxH: 150, oneRow: true,
      render: (o) => <TiltIcon dir={o.id as "left" | "right" | "level"} />,
      describe: (o) => o.text ?? o.id,
    }} />
  );
}

export function LiftBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const l = liftOf(ex);
  const { locked } = useCommon(st);
  const crateSide = l.riderSide === "left" ? "right" : "left";
  const crate: OnPlank = { who: "crate", seat: l.crateSeat, side: crateSide, bricks: l.bricks, color: "#FF6B6B", w: 50 };
  const at = (seat: number | null): { loads: OnPlank[]; tilt: "left" | "right" | "level" } => {
    if (seat === null) return { loads: [crate], tilt: crateSide };
    const m = liftMargin(l, seat);
    return { loads: [crate, { who: riderOf(l.rider), seat, side: l.riderSide }], tilt: m > 0 ? l.riderSide : crateSide };
  };
  const shown = shownId(st);
  const seat = shown ? Number(shown.slice(1)) : null;
  const main = at(seat);
  const lit = locked ? [1, 2, 3].filter((s) => s <= (alongIndex >= 0 ? alongIndex + 1 : 3)).map((s) => ({ side: l.riderSide, seat: s })) : [];
  const name = l.rider === "puff" ? "Puff" : "Bobbo";
  return (
    <Layout props={props} form="lift" scene={<span className="pg-scene-in"><SeesawArt loads={main.loads} tilt={main.tilt} lit={lit} />{<DragToken props={props} label={`Drag ${name} to a seat`}><TokenRider who={riderOf(l.rider)} /></DragToken>}</span>}
      live={seat ? (liftMargin(l, seat) > 0 ? `${name} sits at seat ${seat}, and the crate goes up.` : `${name} sits at seat ${seat}: the crate stays down.`) : ""} spec={{
        options: opts, drop: true,
        label: `${ex.prompt?.text ?? "Choose a seat"} Choose a seat`,
        aspect: 1.55, maxH: 150,
        render: (o, shownCard) => { const s = Number(o.id.slice(1)); const r = at(s); return <SeesawArt small loads={r.loads.map((x) => (x.who === "crate" ? x : { ...x }))} tilt={shownCard ? r.tilt : "level"} lit={[{ side: l.riderSide, seat: s }]} />; },
        describe: (o) => seatWord(Number(o.id.slice(1))),
        // what the card shows: how big a push that seat gives (farther out, bigger push)
        result: (o) => { const seat = Number(o.id.slice(1)); return { ok: o.id === correctOf(ex), word: seat === 3 ? "biggest push" : seat === 2 ? "middle push" : "smallest push" }; },
      }} />
  );
}

export function BalanceBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const b = balanceOf(ex);
  const { locked } = useCommon(st);
  const smallSide: "left" | "right" = b.side === "left" ? "right" : "left";
  const big: OnPlank = { who: "crate", seat: b.bigSeat, side: b.side, bricks: b.big, color: "#FF6B6B" };
  const at = (seat: number | null) => (seat === null ? { loads: [big], tilt: b.side } : { loads: [big, { who: "crate" as const, seat, side: smallSide, bricks: b.small, color: "#4D96FF" }], tilt: balanceTip(b, seat).side });
  const shown = shownId(st);
  const seat = shown ? Number(shown.slice(1)) : null;
  const main = at(seat);
  const lit = locked ? [1, 2, 3].filter((s) => s <= (alongIndex >= 0 ? alongIndex + 1 : 3)).map((s) => ({ side: smallSide, seat: s })) : [];
  return (
    <Layout props={props} form="balance" scene={<span className="pg-scene-in"><SeesawArt loads={main.loads} tilt={main.tilt} lit={lit} /><DragToken props={props} label="Drag the small crate to a seat"><Crate x={40} y={72} bricks={b.small} color="#4D96FF" w={52} /></DragToken></span>}
      live={seat ? (balanceTip(b, seat).side === "level" ? `Seat ${seat}: balanced.` : `Seat ${seat}: it tips.`) : ""} spec={{
        options: opts, drop: true,
        label: "Where does the small crate balance the big one? Choose a seat",
        aspect: 1.55, maxH: 150,
        render: (o, shownCard) => { const s = Number(o.id.slice(1)); const r = at(s); return <SeesawArt small loads={r.loads} tilt={shownCard ? r.tilt : "level"} lit={[{ side: smallSide, seat: s }]} />; },
        describe: (o) => seatWord(Number(o.id.slice(1))),
        result: (o) => (balanceTip(b, Number(o.id.slice(1))).side === "level" ? { ok: true, word: "balanced" } : { ok: false, word: "it tips" }),
      }} />
  );
}

export function PivotBoard(props: P) {
  const { st, alongIndex } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const p = pivotOf(ex);
  const { locked } = useCommon(st);
  const lifts = (x: number) => pivotMargin(RIDER_W, PIVOT_BRICKS * BRICK_W, x) > 0;
  const shown = shownId(st);
  const x = shown ? Number(shown.slice(1)) : null;
  const lit = locked ? [1, 2, 3].filter((s) => s <= (alongIndex >= 0 ? alongIndex + 1 : 3)) : [];
  return (
    <Layout props={props} form="pivot" scene={<span className="pg-scene-in"><LeverArt crateSide={p.crateSide} rider={riderOf(p.rider)} log={x} lifts={x !== null && lifts(x)} lit={lit} /><DragToken props={props} label="Drag the log to a spot"><circle cx="40" cy="44" r="26" fill="#A9733A" stroke="#2B2140" strokeWidth="5" /><circle cx="40" cy="44" r="10" fill="#EBC27F" stroke="#2B2140" strokeWidth="3" /></DragToken></span>}
      live={x ? (lifts(x) ? `Log at spot ${x}: the crate goes up.` : `Log at spot ${x}: the crate stays down.`) : ""} spec={{
        options: opts, drop: true,
        label: `${ex.prompt?.text ?? "Where should the log go?"} Choose a spot`,
        aspect: 1.55, maxH: 150,
        render: (o, shownCard) => { const s = Number(o.id.slice(1)); return <LeverArt small crateSide={p.crateSide} rider={riderOf(p.rider)} log={s} lifts={shownCard ? lifts(s) : false} lit={[s]} still={!shownCard} />; },
        describe: (o) => o.text ?? o.id,
        result: (o) => { const x = Number(o.id.slice(1)); return { ok: o.id === correctOf(ex), word: x === 1 ? "easiest lift" : x === 2 ? "harder" : "hardest lift" }; },
      }} />
  );
}

// ---------------------------------------------------------------- Machine Yard

export function RampBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const way = (ex.params?.q ?? 0) === 1;
  const cargo = CARGO[ex.params?.cg ?? 0]!;
  const lens = opts.map((o) => Number(parseKey(o.art)[1]));
  const best = way ? Math.min(...lens) : Math.max(...lens);
  return (
    <Layout props={props} form="ramp" spec={{
      options: opts,
      label: way ? "Which is the shortest way up? Choose a ramp" : "Which ramp needs the smallest push? Choose a ramp",
      aspect: 1.25, maxH: 230,
      render: (o, shown) => <RampArt len={Number(parseKey(o.art)[1])} cargo={cargo} tested={shown} />,
      describe: (o) => `${o.text}${(() => { const L = Number(parseKey(o.art)[1]); return L === 6 ? ", long and gentle" : L === 3 ? ", short and steep" : ""; })()}`,
      result: (o) => {
        const L = Number(parseKey(o.art)[1]);
        return way ? (L === best ? { ok: true, word: "shortest way" } : { ok: false, word: "a longer way" }) : L === best ? { ok: true, word: `about ${12 / L} hands of push` } : { ok: false, word: `about ${12 / L} hands of push` };
      },
    }} />
  );
}

export function SlideBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const angles = opts.map((o) => Number(parseKey(o.art)[1]));
  const sorted = [...angles].sort((a, b) => b - a);
  const placeOf = (a: number) => sorted.indexOf(a) + 1;
  const slow = (ex.params?.q ?? 0) === 1;
  return (
    <Layout props={props} form="slide" spec={{
      options: opts,
      label: slow ? "Which slide is the slowest? Choose a slide" : "Which slide gets you to the bottom first? Choose a slide",
      aspect: 1.25, maxH: 230,
      render: (o, shown) => <SlideArt angle={Number(parseKey(o.art)[1])} place={shown ? placeOf(Number(parseKey(o.art)[1])) : null} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => {
        const p = placeOf(Number(parseKey(o.art)[1]));
        const word = p === 1 ? "first to the bottom" : p === 2 ? "second" : "last to the bottom";
        return { ok: slow ? p === 3 : p === 1, word };
      },
    }} />
  );
}

export function PulleyBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct, celebrate } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const who: Who = (ex.params?.wh ?? 0) === 1 ? "bobbo" : "puff";
  const load = LOADS[ex.params?.ld ?? 0]!;
  const dir = (ex.params?.q ?? 0) === 1;
  const RES: Record<string, { ok: boolean; word: string }> = {
    pull: { ok: true, word: "up it goes" }, push: { ok: false, word: "ropes can't push" }, letgo: { ok: false, word: "it stays down" },
    up: { ok: true, word: "yes, up" }, down: { ok: false, word: "no" }, stays: { ok: false, word: "no" },
  };
  return (
    <Layout props={props} form="pulley" scene={<PulleyArt who={who} load={load} up={celebrate} />} live={celebrate ? "The bucket goes up." : ""} spec={{
      options: opts,
      label: dir ? "Which way does the bucket go? Choose one" : "How do you lift the bucket? Choose one",
      aspect: 1.45, maxH: 150,
      render: (o) => <ActIcon act={o.id} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => RES[o.id] ?? null,
    }} />
  );
}

export function RopesBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const load = LOADS[ex.params?.ld ?? 0]!;
  return (
    <Layout props={props} form="ropes" spec={{
      options: opts,
      label: "Which needs a smaller pull? Choose one",
      aspect: 1.25, maxH: 230,
      render: (o, shown) => <RopesArt kind={parseKey(o.art)[1] as "one" | "two" | "same"} load={load} tested={shown} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => (o.id === "two" ? { ok: true, word: "about half the pull" } : o.id === "one" ? { ok: false, word: "a bigger pull" } : { ok: false, word: "not the same" }),
    }} />
  );
}

export function WheelsBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const thing = ex.params?.ob ?? 0;
  return (
    <Layout props={props} form="wheels" spec={{
      options: opts,
      label: `Which way is easiest to move the ${THINGS[thing]}? Choose one`,
      aspect: 1.25, maxH: 230,
      render: (o, shown) => <WheelsArt way={parseKey(o.art)[1]!} thing={thing} tested={shown} />,
      describe: (o) => o.text ?? o.id,
      result: (o) => (o.id === "round" ? { ok: true, word: "rolls easily" } : o.id === "drag" ? { ok: false, word: "rubs: a big pull" } : { ok: false, word: "bumps and stops" }),
    }} />
  );
}

// ---------------------------------------------------------------- Test Day (rules)

/** The plank count as text beside a small plank (HTML, so it never shrinks under 12 px with the picture). */
function PileTag({ n, short = false }: { n: number; short?: boolean }) {
  return (
    <span className="pg-pile-tag" aria-hidden="true">
      <svg viewBox="0 0 24 16"><rect x="1" y="2" width="22" height="5" rx="2" fill="#EBC27F" stroke="#2B2140" strokeWidth="1.6" /><rect x="1" y="9" width="22" height="5" rx="2" fill="#EBC27F" stroke="#2B2140" strokeWidth="1.6" /></svg>
      <b>{n}</b>{short ? null : " planks"}
    </span>
  );
}

export function FixBoard(props: P) {
  const { st } = props;
  const ex = st.exercise;
  const opts = choiceOf(ex)!.options;
  const { canAct, celebrate } = useCommon(st);
  useReadLabels(st, opts.flatMap(sayOf), !canAct || st.attempts > 0);
  const pj = projectOf(ex);
  const rules = rulesOf(ex);
  const fail = kindAt(ex.params?.fail);
  const build = celebrate ? parseFixOpt(opts.find((o) => o.id === correctOf(ex))?.art).a : boardPlanOf(ex);
  return (
    <Layout props={props} form="fix" scene={
      <div className="pg-testday">
        <span className="pg-testday-build"><span className="pg-panel-tag" aria-hidden="true">Build</span><ProjectArt pj={pj} a={build} plan={false} parts={false} /><PileTag n={build.planks ?? 0} /></span>
        <RuleList pj={pj} rules={rules} marks={(r) => (celebrate ? true : r.kind !== fail)} />
      </div>
    } sceneLabel="testday" live={celebrate ? "Every rule passes now." : ""} spec={{
      options: opts,
      label: "Which fix makes it pass? Choose a fix",
      aspect: 0.85, minAspect: 0.6, maxH: 240, oneRow: true,
      render: (o) => { const f = parseFixOpt(o.art); return <span className="pg-fix-pic"><ProjectArt pj={f.pj} a={f.a} plan={f.type === "restart"} parts={false} /><PileTag n={f.a.planks ?? 0} short /></span>; },
      describe: (o) => `${o.text ?? o.id} (${parseFixOpt(o.art).a.planks ?? 0} planks)`,
      result: (o) => {
        const f = parseFixOpt(o.art);
        const b = broken(pj, f.a, rules);
        if (!b.length) return { ok: true, word: "passes every rule" };
        return { ok: false, word: f.type === "restart" ? "too many planks" : "the ✗ stays" };
      },
    }} />
  );
}
