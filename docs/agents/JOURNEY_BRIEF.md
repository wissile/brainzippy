# Journey world brief (for world-builder agents)

This brief is for an agent that builds one new world so that an island covers ages 3–14. Read it before you start. It sits on top of `CLAUDE.md`, `docs/GAME_AUTHORING.md` and `docs/agents/GAMES_BRIEF.md`.

## Before you build
- Read the island's curriculum doc (`docs/curriculum/<library>.md`): its journey plan section, your world's spec, and its skills table.
- Read two recent worlds as models of the current conventions:
  - `src/games/riverbank-homes/` (3–5) or `src/games/picnic-map/` (3–5);
  - `src/games/rewild-valley/` (11–14) or `src/games/globe-workshop/` (12–14).
- Study each one's generator, boards, `BoardProps.say`, the reward lines, its e2e spec and its world doc.
- Work only in your own git worktree and branch, named in your task. You own:
  - `src/games/<id>/` and `src/content/packs/<id>/`;
  - `tests/unit/<id>*.test.ts`, `e2e/<id>.spec.ts` and `docs/worlds/<id>.md`;
  - your voice lines (prefix `<px>.`) in `src/audio/voiceLines.json`.
- Shared files (the registry index, the library pack, the paths, `DECISIONS.md`, `CURRICULUM.md`, the islands and the e2e LIVE/FOG lists) belong to the main agent. If you need a change there, list it in your report; don't make it yourself.

## Quality bar (lessons from earlier reviews; reviewers check every one)

**Content**
- Every distractor is unambiguously wrong for the prompt as worded.
- No hint fits a wrong option.
- No item has two defensible answers.
- The words match the screen: a prompt only mentions what is drawn.
- Level 0 is gentle: one idea, a big target, no trick.
- Each level teaches one new thing. Pools are big enough (10 or more items where possible) that a round never repeats an item.
- Hints are diagnosed: a miss gets a line about *that* mistake, not a generic one. The second miss shows a modelled answer the child finishes (errorless).
- Praise is about process and uses the round's state ("You put the wide block at the bottom"), never "you're so smart".
- Facts are true and current. Game numbers are labelled as game numbers. Put a dated source in the world doc for every real-world fact, and flag claims for a human expert.
- Use US English and no culture-specific assumptions. Show diversity without stereotypes.
- Matching boards always have one spare target, so the last item isn't free.

**Interaction and accessibility**
- Tap targets are at least 44 px everywhere, and 64 px for under-7s.
- Every control is a `<button>` with an action `aria-label` and a `data-testid`.
- The world is fully playable by keyboard, without drag, and muted with captions. Every spoken line is in `voiceLines.json` and captioned.
- No state shown by colour alone: add a ✓/✗ glyph, a word or a pattern.
- Used or placed items leave the Tab order, and focus never lands on an inert control or on `body` after a miss or at the start of a new board.
- Scenes and diagrams that carry the answer have an `sr-only` text equivalent (`a11yDescription`). An aria-hidden SVG alone is not enough.
- Text is at least 12 px at every viewport, labels included. Labels never sit on top of lines or each other.
- No overflow, clipping or covered control at 390×844, 360×780, 915×412, 863×360, 1024×1366 and 1280×800: at the start, with the helper, after the first miss and with the model showing.
- Reduced motion turns off every loop and transform animation (`@media (prefers-reduced-motion: reduce)`).

**Fonts (important)**
- The app's fonts ("Baloo 2", "Nunito") are not installed in CI, so CI renders `system-ui` → DejaVu Sans, which is wider than the font in this container.
- Always run your e2e with CI fonts: `FONTCONFIG_FILE=/home/claude/cifont/fonts.conf`. If that file is missing, ask the main agent.
- Leave slack in tight layouts; never tune a layout to the pixel.

## Voice
- Run `nice python3 scripts/gen_voice.py --model-dir /home/claude/voice --only <px>.` to render your lines.
- It skips existing clips and does not notice text changes. Re-render a changed line with `--force --only <exact key>`.
- Delete orphaned clips, then commit `public/audio/voice` (manifest included).

## Tests
- **Unit (vitest):**
  - generator determinism;
  - a solver or checker proving every item at every level (50+ seeds) has exactly one right answer or a valid solution;
  - pool sizes, hint diagnosis, and the `lintExercise` pass.
- **e2e (`e2e/<id>.spec.ts`):**
  - a tap round, a keyboard-only round and a drag round;
  - first miss → diagnosed hint; second miss → model;
  - every inner game;
  - the six-viewport control sweep (on screen, unclipped, ≥ 44 px, `elementFromPoint` hits the control at its centre and four inner points);
  - text ≥ 12 px, reduced motion, and captions while muted.
- **How to run e2e:** always under the shared lock, with your own port and CI fonts:
  `FONTCONFIG_FILE=/home/claude/cifont/fonts.conf PW_PORT=<yours> flock /tmp/bz-e2e.lock npx playwright test e2e/<id>.spec.ts`
  - Use `run_in_background` with the maximum timeout, and no `timeout` wrapper on the flock wait.
  - QA probes write evidence through `reviewDir()`; never hard-code /home/claude paths.
- Typecheck and vitest must be green before you report.

## Safety net
- The cloud environment can be replaced without warning, and every unpushed commit is lost.
- After each meaningful commit, push your branch: `git -c push.negotiate=true push -u origin <branch>`. Pushing a branch does not deploy and does not run CI. Never push `main`, and never open a PR.
- Commit in small steps with meaningful messages. End each with:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01BFkHUCBf4mW8F3hpui3mxn
  ```

## Report
Report what you built, the tests you ran with their results (pass counts), screenshots you looked at, and anything left. Also list any shared-file changes the main agent needs to make. Claim nothing you didn't run.
