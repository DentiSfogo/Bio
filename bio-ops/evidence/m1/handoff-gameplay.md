# Gameplay handoff (WB-101 slice) - updated 2026-12-10 00:00 UTC

Owner of: `sim/wb101-game.js`, `sim/test/e2e/wb101.js`, `sim/test/regression-wb101-cue.js`, `sim/test/regression-wb101-input.js`, gate entries `browser-wb101`, `wb101-cue`, `wb101-input` in `quality-gate.json`.
Browser runs: only through QA (a28770e13febeced2), one coordinated queue, lock `/home/bio-dev/bio-release/v51-browser.lock`.

## Done
- Launcher `wb101Launch('guided'|'exam')` (gating stays with `sim/wb101-academy.js`); title button "Einwaage WB-101" (first on home view); dedicated session: no legacy rows, legacy `advance()` frozen, station clock = controller (gated by pause/#modal via `fieldTick` wrap).
- Start at the Garderobe entrance (pose P1 coordinates). PPE gate (no leaving the changing room without base PPE). Collision buffer in front of the lockers (F06, untested in browser).
- Hotspots `wb:terminal|precheck|supply|plate|shield|printer|hood`, `ppe`, `npc:op2` (positions from `WB3D.anchor`, fallback to booth coordinates). Objective/HUD/guide arrow/Alex from `wbSnap().next` with `WBTXT` (guided only; exam shows nothing helpful).
- Simulated colleagues: OP2 (Reto Ammann, simuliert) walks to a spot at least 1.8 m from the player, then sends `secondCheck`/`secondVisum` as `simulated_second_operator` after 3.0 s virtual time; QA1 answers 8.0 s virtual time after the report (`resolveDeviation`, `simulated_reviewer`).
- Tablet pane `#tt-wb` (Batch Record, result, back to title), result card + bus `wb101:end` once, save/resume via `wbResume` + own key `bio-wb101-game-v1`.
- Cue layer: `wbOnCue(fn | prefix, fn)` + bus `wb101:cue`; names documented in the header of the cue section in `sim/wb101-game.js`. Node regression `regression-wb101-cue.js` (11 checks, PASS).
- Walking: held share of the real frame interval fed to `plMove` as analog input (`W3.joy` channel), frame-rate independent. Node regression `regression-wb101-input.js` (6 checks, PASS). Not yet exercised in a browser.
- Grading switches: `?pose=P1..P7` (+`&hud=1`), `window.__poseGo(name)`, `window.__pose.ready`; `?perf=1` overlay + `window.__perf`. QA confirmed P1-P5 coordinates.

## E2E status (`node sim/test/e2e/wb101.js`)
- Run 8 (23:2x): PASS boot, launcher, mission, objective, locker PSA, hood, pre-check, wrong label found, deviation reported, QA1 resolved (>= 8.0 s virtual, G2).
- FAIL: label card for replacement container G2 did not open (20 s).
  Root causes found from code (not the test):
  1. E uses `hsActionFocus()` (own score: angle*2.2 + dist*0.5 - todo bonus) while the prompt shows `W3.foc` (crosshair). Booth hotspots lie within 1.5 m, so E could act on `wb:plate` while the prompt/objective said "Etikett ansehen" (zz-failure.png showed the plate prompt, objective still "Etikett ansehen", i.e. wbLabelOpen never ran). Fix in `sim/wb101-game.js`: in a WB session E acts on `W3.foc` when visible and in reach (legacy choice is the fallback).
  2. Stale UI state: `WBUI.lab.res` kept the G1 mismatch result, so after `resolveDeviation` the label card showed the old result (no `[data-rt]`) for G2. Fix: game module resets `WBUI.lab` on an accepted `resolveDeviation` (`wbgFreshLabel`). Source fix still belongs in `sim/wb101-ui.js` (UI agent informed).
  Node regression `sim/test/regression-wb101-replacement.js` (8 checks PASS): controller driven wrong label -> report -> QA answer -> G2 label, plus the hsActionFocus wrapper. Gate entry `wb101-replacement`.
- Also fixed: the title's Continue needs the legacy save slot SK3; the game now calls `gmSave()` on every accepted WB event and at session start (without it `#gt-res` would not appear after reload).
- Test fix `useCard` (retry E, close stray card) written, untested.
- NOT RUN: G2 label -> OP2 second check (walk) -> plate -> weighing -> printer -> second Visum -> Batch Record -> result -> resume -> exam; cue assertions.
- Run 9 = QA step s5 on clean candidate 3ff03ed with the 23:38 test version (no dock click). Run 10 = newest test + working-tree build (dock click, hsActionFocus fix, G2 label reset, gmSave on events). Tablet: E2E clicks the dock button `[data-tt="wb"]` (UI agent intercepts the other apps in WB sessions).

## In progress / next
1. QA runs the E2E (build with `node build.js` first). Fix whatever fails first (game side in `sim/wb101-game.js`, test side in `sim/test/e2e/wb101.js`).
2. Browser-check: pose HUD hiding, `__poseGo`, `?perf=1`, walking speed at 1 fps vs 60 fps, PPE gate, locker buffer, OP2 spot.
3. Keep legacy flows intact (baseline fe73c3b): check `browser-p0` etc. after the walking change.

## Alex instructor-intent layer (owner request, a68bc07 base; character system is Fable's)
- Done: bus event `wb101:alex` (+ `wbOnAlex(fn)`, `WBALEX.last`): one intent per change, driven by the controller (`wbSnap().hint`), cue events and the player's distance to the step station. Intents: guide / wait / demonstrate / observe / respond. Exam = observe only, silent. Format in the header comment of the section "Alex instructor-intent layer" in `sim/wb101-game.js`.
- Alex's lines are now spoken by the game when an intent carries `say` (demonstrate/respond/welcome); `wbgFollow` no longer calls `uxSay` at every step change.
- Node regression `sim/test/regression-wb101-alex.js` (18 checks PASS), gate entry `wb101-alex`.
- NOT RUN in a browser (no consumer yet: Fable consumes the bus for locomotion/animation).
- Open: `wb101-audio` regression fails in the working tree (audio agent's in-progress edit in `sim/wb101-audio.js` and its test); not mine.

## Blockers / dependencies
- Browser queue (QA), SwiftShader 1-4 fps (a full guided run takes 15-25 min).
- Gate `science` FAIL from an uncommitted edit in `sim/ui.js`/`sim/game.js` (UI agent). Not mine.
- F11 (Batch Record "Operator: -", "Kontrolle: OP2" too early) and F12 (confirmation after "Konform") are in `sim/wb101-ui.js`/controller (UI).
- Alex audio is subtitles only; Alex movement/pathing belongs to Characters (a3669795474852665).
- The game scripts are in a block scope: tests read state through `SIMDBG` and `WBGDBG`.

## Files
- /home/bio-dev/BIO-Professional/sim/wb101-game.js
- /home/bio-dev/BIO-Professional/sim/test/e2e/wb101.js
- /home/bio-dev/BIO-Professional/sim/test/regression-wb101-cue.js
- /home/bio-dev/BIO-Professional/sim/test/regression-wb101-input.js
- /home/bio-dev/BIO-Professional/sim/test/regression-wb101-alex.js
- /home/bio-dev/BIO-Professional/quality-gate.json
- Evidence: /home/bio-dev/bio-release/v5.1/m1/game/ (01-start ... zz-failure), run logs /tmp/claude-1003/s/023881550824/scratchpad/wb-run*.log (temporary)
