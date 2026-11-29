import { useEffect, useRef, useState } from "react";
import { audio } from "../../../audio/AudioEngine";
import type { BoardProps } from "../../../game/boards";
import { CrateArt, FruitArt } from "../art";
import { formOf, fruitOf, goalText, paletteOf, ruleOf, ruleOfArt, testsOf } from "../generator";
import { BIN_SHORT, BIN_WORD, BOTH, FRUITS, NONE, type Bin, type Cond, type FruitId, type Rule, condId, condText, holds, readRule, rulesValue, sortFruit } from "../logic";
import { ActionButton, focusSel, isKeyboard, optionState, useAfterMiss, useCommon, useMissFocus, useRun } from "./shared";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The fruit with its tag: colour and weight are in words, never colour alone. */
export function FruitTag({ f, compact = false }: { f: FruitId; compact?: boolean }) {
  const fr = FRUITS[f];
  return (
    <span className={`ff-fruit-tag ${compact ? "is-compact" : ""}`} aria-hidden="true">
      <span className="ff-fruit-pic"><FruitArt fruit={f} /></span>
      <span className="ff-fruit-words"><b>{cap(fr.name)}</b><span>{fr.colour} · {fr.g} g</span></span>
    </span>
  );
}

/** The sorter's program as code lines; `ran` marks the line that decided (1 = if, 2 = else-if, 3 = else). */
export function RuleCard({ r, ran, label = "Sorter rule" }: { r: Rule; ran?: 1 | 2 | 3 | null; label?: string }) {
  return (
    <div className="ff-rule-card" aria-hidden="true" data-label={label} data-ff-idle="">
      <span className={`ff-line ${ran === 1 ? "is-ran" : ""}`}><b className="ff-kw">if</b> {condText(r.c1)} <span className="ff-arrow">→</span> <span className="ff-bin-word">{BIN_SHORT[r.b1]}</span></span>
      {r.c2 && r.b2 && <span className={`ff-line ${ran === 2 ? "is-ran" : ""}`}><b className="ff-kw">else if</b> {condText(r.c2)} <span className="ff-arrow">→</span> <span className="ff-bin-word">{BIN_SHORT[r.b2]}</span></span>}
      <span className={`ff-line ${ran === 3 ? "is-ran" : ""}`}><b className="ff-kw">else</b> <span className="ff-arrow">→</span> <span className="ff-bin-word">{BIN_SHORT[r.els]}</span></span>
    </div>
  );
}
const ranLine = (r: Rule, f: FruitId): 1 | 2 | 3 => (holds(r.c1, f) ? 1 : r.c2 && holds(r.c2, f) ? 2 : 3);

/** route / elif · the rule and one fruit → which crate? Crates are the answers (+ "Both crates" for if / else). */
export function RouteBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const rule = ruleOf(ex);
  const fruit = fruitOf(ex);
  const { canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  useMissFocus(st, root, '[data-testid="choice"]:not([aria-disabled="true"])');
  const options = ex.answer.kind === "choice" ? ex.answer.options : [];
  const landed = celebrate ? sortFruit(rule, fruit) : null;
  return (
    <div ref={root} className={`ff-split mode-route ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-route">
      <div className="ff-scene ff-sorter-scene">
        <span className="ff-strip-label">Rumble's sorter</span>
        <RuleCard r={rule} ran={celebrate || locked ? ranLine(rule, fruit) : null} />
        <div className={`ff-belt ${landed ? "is-gone" : ""}`}>
          <span className="ff-strip-label">Test fruit</span>
          <FruitTag f={fruit} />
        </div>
      </div>
      <div className="ff-code ff-crates" role="group" aria-label="Crates">
        {options.map((o) => {
          const s = optionState(st, o.id, celebrate);
          const both = o.id === BOTH;
          return (
            <button
              key={o.id}
              type="button"
              className={`ff-crate ${both ? "is-both" : ""} ${s.cls}`}
              data-testid="choice"
              data-value={o.id}
              aria-disabled={!canAct || s.out}
              tabIndex={canAct && !s.out ? 0 : -1}
              aria-label={`${o.text}${s.out ? ", greyed out" : ""}${s.model ? ", this one" : ""}`}
              onClick={() => canAct && !s.out && act({ type: "SUBMIT", value: o.id })}
            >
              <span className="ff-crate-pic">{both ? <><CrateArt /><CrateArt /></> : <CrateArt />}{landed === o.id && <span className="ff-crate-fruit"><FruitArt fruit={fruit} /></span>}</span>
              <span className="ff-crate-word">{o.text}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{landed ? `The ${FRUITS[fruit].name} went to the ${BIN_WORD[landed]}.` : ""}</p>
    </div>
  );
}

type Slot = "c1" | "b1" | "c2" | "b2" | "els";
interface Draft { c1: Cond | null; b1: Bin | null; c2: Cond | null; b2: Bin | null; els: Bin | null }
const draftRule = (d: Draft, elif: boolean): Rule | null =>
  d.c1 && d.b1 && d.els && (!elif || (d.c2 && d.b2)) ? (elif ? { c1: d.c1, b1: d.b1, c2: d.c2!, b2: d.b2!, els: d.els } : { c1: d.c1, b1: d.b1, els: d.els }) : null;

/**
 * rules · the goal card says where fruit go → fill the rule's slots (a condition chip into the chosen condition slot;
 * each crate button steps Left → Right, or Left → Middle → Right) and Run: each test fruit goes through the rule, then
 * the results are checked. After a miss, the tests that went wrong are marked; the worked model fills a working rule.
 */
export function RulesBoard({ st, act, alongIndex, busy }: BoardProps) {
  const ex = st.exercise;
  const elif = (ex.params?.elif ?? 0) === 1;
  const goal = ruleOf(ex);
  const tests = testsOf(ex);
  const palette = paletteOf(ex);
  const bins: Bin[] = elif ? ["L", "M", "R"] : ["L", "R"];
  const { reducedMotion, canAct, celebrate, locked } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [d, setD] = useState<Draft>({ c1: null, b1: null, c2: null, b2: null, els: null });
  const [active, setActive] = useState<"c1" | "c2">("c1");
  const [results, setResults] = useState<Bin[] | null>(null);
  const [marks, setMarks] = useState<boolean[] | null>(null);
  const run = useRun(reducedMotion);
  const modelRule = locked ? readRule(st.model) : null;
  const ORDER: Slot[] = elif ? ["c1", "b1", "c2", "b2", "els"] : ["c1", "b1", "els"];
  const modelDraft: Draft | null = modelRule
    ? (() => {
        const full: Draft = { c1: modelRule.c1, b1: modelRule.b1, c2: modelRule.c2 ?? null, b2: modelRule.b2 ?? null, els: modelRule.els };
        if (st.phase !== "feedback" || alongIndex < 0) return full;
        const keep = ORDER.slice(0, alongIndex + 1);
        return Object.fromEntries(Object.entries(full).map(([k2, v]) => [k2, keep.includes(k2 as Slot) ? v : null])) as unknown as Draft;
      })()
    : null;
  const shown = modelDraft ?? d;
  const editable = canAct && !locked && !run.running;
  useAfterMiss(st, (parts) => setMarks(tests.map((_, i) => parts[`f${i}`] !== false)));
  useMissFocus(st, root, '[data-testid="done"]:not([aria-disabled="true"])');
  const edited = () => {
    busy?.();
    setMarks(null);
    setResults(null);
  };
  const pickCond = (c: Cond, keyboard: boolean) => {
    if (!editable) return;
    edited();
    audio.play("drop", { gain: 0.5 });
    setD((x) => ({ ...x, [active]: c }));
    if (elif && active === "c1" && !d.c2) setActive("c2");
    if (keyboard) window.setTimeout(() => focusSel(root.current, '[data-testid="crate"][aria-disabled="false"]'), 0);
  };
  const cycle = (slot: "b1" | "b2" | "els") => {
    if (!editable) return;
    edited();
    audio.play("tap", { gain: 0.5 });
    setD((x) => {
      const cur = x[slot];
      const next = cur === null ? bins[0]! : bins[(bins.indexOf(cur) + 1) % bins.length]!;
      return { ...x, [slot]: next };
    });
  };
  const rule = modelRule ?? draftRule(d, elif);
  const doRun = () => {
    if (!canAct || run.running || !rule) return;
    busy?.();
    setMarks(null);
    const out = tests.map((f) => sortFruit(rule, f));
    setResults(out);
    run.start(tests.length, 650, () => act({ type: "SUBMIT", value: rulesValue(rule, tests) }), () => audio.play("drop", { gain: 0.45 }));
  };
  const resNow = (i: number): Bin | null => (results && (!run.running || i <= run.step) ? (results[i] ?? null) : null);
  const condSlot = (slot: "c1" | "c2", word: string) => {
    const c = shown[slot];
    const on = active === slot && editable && elif;
    return (
      <button
        type="button"
        className={`ff-cond-slot ${c ? "is-full" : ""} ${on ? "is-sel" : ""} ${modelDraft ? "is-shown" : ""}`}
        data-testid="rule-slot"
        data-value={slot}
        aria-pressed={on}
        aria-disabled={!editable}
        tabIndex={editable ? 0 : -1}
        aria-label={`${word} condition: ${c ? condText(c) : "empty"}. ${elif ? "Press to fill this slot next" : "Choose a condition below"}`}
        onClick={() => {
          if (!editable) return;
          busy?.();
          setActive(slot);
        }}
      >
        {c ? condText(c) : "choose a condition"}
      </button>
    );
  };
  const crate = (slot: "b1" | "b2" | "els", word: string) => {
    const b = shown[slot];
    return (
      <button
        type="button"
        className={`ff-crate-btn ${b ? `bin-${b}` : "is-empty"} ${modelDraft ? "is-shown" : ""}`}
        data-testid="crate"
        data-value={slot}
        data-bin={b ?? ""}
        aria-disabled={!editable}
        tabIndex={editable ? 0 : -1}
        aria-label={`${word} crate: ${b ? BIN_WORD[b] : "not chosen"}. Press to change`}
        onClick={() => cycle(slot)}
      >
        {b ? BIN_SHORT[b] : "crate?"}
      </button>
    );
  };
  return (
    <div ref={root} className={`ff-split mode-rules ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-rules">
      <div className="ff-scene ff-sorter-scene">
        <span className="ff-strip-label">Goal card</span>
        <p className="ff-goal">{goalText(goal)}</p>
        <span className="ff-strip-label">Test fruit</span>
        <ol className="ff-tests" aria-label="Test fruit">
          {tests.map((f, i) => {
            const r = resNow(i);
            const bad = marks?.[i] === false;
            return (
              <li key={i} className={`ff-test ${run.running && run.step === i ? "is-now" : ""} ${bad ? "is-bad" : ""} ${marks && !bad ? "is-ok" : ""}`}>
                {/* where it landed: a crate chip in front of the tag (never drawn over the fruit's name or weight) */}
                <span className={`ff-test-crate ${r ? `bin-${r}` : "is-empty"}`} aria-hidden="true">{r ? r : ""}</span>
                <FruitTag f={f} compact />
                <span className="sr-only">{`Test ${i + 1}: ${FRUITS[f].name}, ${FRUITS[f].colour}, ${FRUITS[f].g} grams.${r ? ` Went to the ${BIN_WORD[r]}.` : ""}${bad ? " Wrong crate." : marks ? " Right crate." : ""}`}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="ff-code">
        <span className="ff-code-title">Your rule</span>
        <div className="ff-rule-edit" role="group" aria-label="Rule">
          <div className="ff-rule-line"><b className="ff-kw">if</b>{condSlot("c1", "If")}<span className="ff-arrow" aria-hidden="true">→</span>{crate("b1", "If")}</div>
          {elif && <div className="ff-rule-line"><b className="ff-kw">else if</b>{condSlot("c2", "Else-if")}<span className="ff-arrow" aria-hidden="true">→</span>{crate("b2", "Else-if")}</div>}
          <div className="ff-rule-line"><b className="ff-kw">else</b><span className="ff-arrow" aria-hidden="true">→</span>{crate("els", "Else")}</div>
        </div>
        <div className="ff-palette is-conds" role="group" aria-label="Conditions" data-ff-idle="">
          {palette.map((c) => (
            <button
              key={condId(c)}
              type="button"
              className={`ff-cond ${shown[active] && condId(shown[active]!) === condId(c) ? "is-on" : ""}`}
              data-testid="cond"
              data-value={condId(c)}
              aria-disabled={!editable}
              tabIndex={editable ? 0 : -1}
              aria-label={`Condition: ${condText(c)}. Put it in the ${active === "c1" ? "if" : "else-if"} slot`}
              onClick={(e) => pickCond(c, e.detail === 0 || isKeyboard())}
            >
              {condText(c)}
            </button>
          ))}
        </div>
      </div>
      <div className="ff-actions is-stage">
        <ActionButton kind="run" enabled={canAct && !run.running && !!rule} glow={!!modelRule && canAct} right={celebrate} onPress={doRun} />
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{marks ? `${marks.filter((m) => !m).length} tests went to the wrong crate.` : results && !run.running ? "All tests ran." : ""}</p>
    </div>
  );
}

/**
 * Bug Patrol (finale). ptest · the goal card, Toggle's sorter and four tests → which test catches the bug? (or None)
 * pfix · test n fails → which of three fixes makes every test pass? Each fix is run on every test to check it.
 */
export function PatrolBoard({ st, act }: BoardProps) {
  const ex = st.exercise;
  const form = formOf(ex);
  const goal = ruleOf(ex, "g");
  const buggy = ruleOf(ex, "x");
  const tests = testsOf(ex);
  const bad = ex.params?.bad ?? 0;
  const { canAct, celebrate } = useCommon(st);
  const root = useRef<HTMLDivElement>(null);
  const [shownFix, setShownFix] = useState<Rule | null>(null);
  useMissFocus(st, root, '[data-testid="choice"]:not([aria-disabled="true"])');
  const options = ex.answer.kind === "choice" ? ex.answer.options : [];
  useEffect(() => {
    if (celebrate && form === "pfix") setShownFix(ruleOfArt(options.find((o) => o.id === st.lastAnswer)?.art));
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps
  const caught = celebrate && form === "ptest";
  const caughtTest = caught && typeof st.lastAnswer === "string" && st.lastAnswer.startsWith("t") ? Number(st.lastAnswer.slice(1)) : null;
  const program = shownFix ?? buggy;
  return (
    <div ref={root} className={`ff-split mode-patrol mode-${form} ${celebrate ? "is-celebrating" : ""}`} data-testid="ff-patrol">
      <div className="ff-scene ff-sorter-scene">
        <span className="ff-strip-label">Goal card</span>
        <p className="ff-goal" data-ff-idle="">{goalText(goal)}</p>
        <RuleCard r={program} label={shownFix ? "Fixed sorter" : "Toggle's sorter"} />
        {caughtTest !== null && (
          <p className="ff-caught">
            Caught! Test {caughtTest + 1}: the sorter sends the {FRUITS[tests[caughtTest]!].name} → {BIN_SHORT[sortFruit(buggy, tests[caughtTest]!)]}, but it should go → {BIN_SHORT[sortFruit(goal, tests[caughtTest]!)]}.
          </p>
        )}
        {form === "pfix" && (
          <ol className="ff-tests is-results" aria-label="Test results">
            {tests.map((f, i) => {
              const fails = !shownFix && i === bad;
              return (
                <li key={i} className={`ff-test ${fails ? "is-bad" : "is-ok"}`}>
                  <span className={`ff-test-tn ${fails ? "is-fail" : "is-pass"}`} aria-hidden="true">{i + 1}</span>
                  <FruitTag f={f} compact />
                  <span className="sr-only">{`Test ${i + 1}: ${FRUITS[f].name} ${fails ? "fails" : "passes"}.`}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <div className={`ff-code ff-options ${form === "ptest" ? "is-tests" : "is-fixes"}`} role="group" aria-label={form === "ptest" ? "Tests" : "Fixes"}>
        {options.map((o) => {
          const s = optionState(st, o.id, celebrate);
          const t = o.id.startsWith("t") ? Number(o.id.slice(1)) : -1;
          const f = t >= 0 ? tests[t]! : null;
          const expect = f ? sortFruit(goal, f) : null;
          const got = f ? sortFruit(buggy, f) : null;
          const fix = form === "pfix" ? ruleOfArt(o.art) : null;
          return (
            <button
              key={o.id}
              type="button"
              className={`ff-option ${o.id === NONE ? "is-none" : form === "ptest" ? "is-test" : "is-fix"} ${s.cls}`}
              data-testid="choice"
              data-value={o.id}
              aria-disabled={!canAct || s.out}
              tabIndex={canAct && !s.out ? 0 : -1}
              aria-label={`${f && expect ? `Test ${t + 1}: ${FRUITS[f].name}, ${FRUITS[f].colour}, ${FRUITS[f].g} grams, should go to the ${BIN_WORD[expect]}` : fix ? `Fix: ${o.text}` : o.text}${s.out ? ", greyed out" : ""}${s.model ? ", this one" : ""}${caught && st.lastAnswer === o.id && got ? `. Caught: the sorter sends it to the ${BIN_WORD[got]}` : ""}`}
              onClick={() => canAct && !s.out && act({ type: "SUBMIT", value: o.id })}
            >
              {f && expect ? (
                <>
                  <span className="ff-test-n">Test {t + 1}</span>
                  <FruitTag f={f} compact />
                  <span className="ff-test-want">should go → {BIN_SHORT[expect]}</span>
                </>
              ) : fix ? (
                <RuleCard r={fix} label="Fix" />
              ) : (
                <span className="ff-none-word">{o.text}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="sr-only">{ex.a11yDescription}</p>
      <p className="sr-only" aria-live="polite">{celebrate ? (form === "ptest" ? "Bug caught." : "Every test passes now.") : ""}</p>
    </div>
  );
}
