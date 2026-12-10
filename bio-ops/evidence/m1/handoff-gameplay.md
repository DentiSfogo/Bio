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

## Entrance -> PPE, Garderobe door interlock, booth HMI (2026-12-10)
- Done (Node-tested, NOT browser-run): session starts in the hall corridor (10.4, 6.1) facing east. Badge reader hotspot `wbe:badge` (simulated badge) beside the Garderobe door, then the gowning order coverall (`wbe:tuta`, hook rail) -> shoes (`wbe:scarpe`, shoe rack) -> helmet (`wbe:casco`, shelf) -> glasses (`wbe:occhiali`, dispenser) -> gloves (own locker `ppe`). Positions are the art-spog.js props.
- Order errors: item not taken, interlock buzz (sndPlay interlock_buzz) + reason, counted. Controller `ppe` command only after the last item (Batch Record line stays a real controller event). Exam: neutral reasons, errors scored (`wb101:end` payload `entry`), tablet pane "Zutritt und PSA" lists real log rows.
- Door (`door:state` {id:'spog',state,locked,reason,open,tick,t}): locked (badge | ppe) / closed / opening / open / closing; collider rect [14.0,8.15,15.2,8.25] closed except while open; opens within 1.6 m, closes at 2.2 m; lock only re-evaluated while shut. `wbDoorState()` for the leaf. Touching the locked leaf = logged attempt + buzz + reason.
- Alex intents: first intent guide/welcome (`wb_welcome`), demonstrate badge and coverall, observe for the other items, respond wrong-order / gate-denied. Own texts in `WBE_TXT` (no recordings yet; move to wb101-text.js if Academy wants them).
- Door leaf: every `door:state` drives World's `gmpDoorSet('spog', 0|1)` (locked/closed/closing 0, opening/open 1; session end restores 1). World's collider is the single source of truth when `GMPDOOR.spog` exists; my rect is only the fallback. Exam: Alex stays spawned (observe only, say:null). Six `WBE_TXT` lines are recorded: text hash guarded in regression-wb101-alex.js.
- Booth HMI: hotspot `wb:hmi` ("Kabinen-HMI bedienen"), E/click ray-casts `WB3D.hmi.mesh`, hit -> `WB3D.press`.
- Tests: `regression-wb101-entry.js` (17), `-hmi.js` (5), `-alex.js` (18), cue/replacement updated for entry keys (not weakened). Gate entries wb101-entry, wb101-hmi, wb101-alex. E2E has entrance + gowning + interlock + door + intents + exam entrance steps (NOT RUN).
- Gate: `--no-browser` red only on `i18n-audit` (sim/game.js:298 CSS text, not mine).
- Pose hang report from QA: nothing synchronous found in wbgPoseGo/wbgPerfBoot; bounded the per-frame closeCard/wayTo; QA asked to bisect with `&hud=1`.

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
- /home/bio-dev/BIO-Professional/sim/test/regression-wb101-entry.js
- /home/bio-dev/BIO-Professional/sim/test/regression-wb101-hmi.js
- /home/bio-dev/BIO-Professional/quality-gate.json
- Evidence: /home/bio-dev/bio-release/v5.1/m1/game/ (01-start ... zz-failure), run logs /tmp/claude-1003/s/023881550824/scratchpad/wb-run*.log (temporary)

## Reliability items from QA (2026-12-10, working tree, not browser-run)
1. Stuck walk at (-12.45, 0.5) at the WB1 booth. Geometry: the east wall collider edge (x -12.15 + 0.3 = -12.45) and the bench collider edge (z 0.2 + 0.3 = 0.5) meet in a 0.02 m pocket; the bench (art-wb101.js, x -14.53..-12.47) leaves only 0.02 m to the wall rect (world.js r(0,-12.15,-.8,-12.05,1.75)). A straight-line walk toward any hotspot behind the bench slides along the wall edge and stops there. In addition hsSpot (distance only) chose standing spots OUTSIDE the east wall (x -11.6) and hsReach (2.5 m, no line of sight) allowed use through the wall. No rect belongs to another agent's bug; nothing to send.
   Fix in sim/wb101-game.js: `WBG_STAND` (booth spots (-13.5,1.2), (-12.85,1.2), (-13.5,1.7), >= 0.3 m clear), `wbgBoothSpot` wraps hsSpot for `wb:*` hotspots (not in pose mode), `wbgBehindWall` hides `wb:*` hotspots while the player is outside a booth wall (x > -12.1, x < -14.9, z < -0.8 with z < 1.85). E2E: when a hotspot is in reach but not focused, it walks to the planner's spot. Regression: sim/test/regression-wb101-booth.js (gate `wb101-booth`).
2. `?pose=Pn` hang. Nothing in wbgPoseGo/wbgPerfBoot is synchronous or unbounded (read and reasoned, no browser run). Evidence points at the WB1 interior Gaussian splat: poses worked at 3ff03ed (no splat), failed at a68bc07/09a295c (splat default on), and `-splat0` pose pairs exist for 09a295c. f25c730 made the splat default off (`?splat=1` opt-in), which removes the load. Hardening in the pose path: ready after 5 settled frames (was 8), the P6/P7 placement no longer waits for a hotspot (fallback `WBG_STATION`), and `window.__pose.wait` names the gate a not-ready pose is stuck on (`world`, `launch`, `session`, `settle`). QA: if a pose still stalls, read `__pose.wait` and the console.

## P0 "Simplify and stabilize gameplay" - slice 1 (2026-12-10, working tree, node-verified, NOT browser-run)
All in sim/wb101-game.js (+ tests, gate entries wb101-booth / wb101-safety / wb101-look):
- Movement safety net (`wbsStep/wbsApply/wbsTick`, section "movement safety net"): non-finite position, inside a collider (collide() depenetration), below the level floor -> repaired at once; a move key/stick held for 2 s with < 0.1 m progress -> last valid position >= 0.8 m away (ring of recorded positions), else nearest free point; a movement lock that never ends is released after 5 s. Busy states (card, stairs, lift, stairs, pose) never trigger. `?safe=0` disables the automatic part.
- Manual reset "Position zurücksetzen": key R and an entry in the Menu card (#wbs-reset). Tablet/HUD entry: call `WBGDBG.wbsReset()` (Experience agent, via lead).
- Characters: collide() has no NPC/Alex input and no character module may add a collider (test scans all sim/*.js for NAV/artBlock pushes). Player always passes through characters.
- Resume: invalid saved position is dropped, the start position stays; a position that is not free is repaired; hand interactions are released on resume and session start.
- Door interlock: exhaustive state/side/distance check that the door opens when badge/PPE conditions hold (cannot deadlock); locked always names a reason with a resolving hotspot.
- Focus/pointer-lock: WBK keys and stick are released on blur, tab hidden and pointer-lock loss.
- Mouse look (QA 1680c6c 03-cont-cur): a drag that starts on a hotspot marker (Alex's "Sprechen"), the prompt or the canvas turns the view when world.js's own canvas drag did not (not doubled, not while locked/blocked/holding); a drag > 8 px is not a click on the marker. Cause hypothesis: the marker button over Alex swallows the pointerdown that world.js needs on the canvas (not reproduced in a browser).
- Booth: standing spots, wall rule, pocket (earlier slice).
Pending: `node sim/test/e2e/wb101-nav.js` is queued on the browser lock (dump of the real NAV + NAVDBG.audit to bio-release/v5.1/m1/game/nav-dump.json); analyse with `node sim/test/nav-analyze.js` (narrow passages / pockets / tight standing spots) and fix or report exact rects.

## P0 slice 2: Garderobe entrance stuck (2026-12-10, node-verified, browser run queued)
Cause (reconstructed, not reproduced in a browser): the Overall marker (wbe:tuta, x 13.4, z 9.55) was visible and usable THROUGH the Garderobe wall; a straight W walk at it from the hall hits the wall left of the 1.2 m door (collision gap 14.0-15.2, clear 0.6 m) and slides along it; slice 1's stuck rule then moved the player back >= 0.8 m (the last recorded valid point = backwards), so the player bounced at the entrance.
- Stuck rule: only "no position change at all" counts (walked distance < 0.15 m in 2 s with a key held); sliding along a jamb/leaf/wall is progress. Unstuck / R now moves 1.2 m FORWARD along the planner route to the standing spot of the current objective (not in the exam), else back as before. Only PL changes (controller, entrance record, score untouched: tested).
- Hotspot visibility for ALL hotspots in a WB-101 session (`wbgSightBlocked`, also for the way marker via a one-line hook in world.js hsTick): hidden when a wall (thin long NAV rect, including the closed door leaf and the booth walls) is between camera and hotspot, and hidden when the hotspot is in another room (roomOf) unless the player stands in a doorway zone (gap of two collinear thin walls +-0.3 m / +-0.7 m).
- Doorway: world.js jamb rects of the Garderobe door moved 0.15 m outwards (13.85 / 15.35): collision gap 1.5 m = 0.9 m clear for the 0.3 m player; camera stays 0.15 m from the jamb (near plane 0.1); closed leaf rect (World) still closes it fully. Fallback WBE_DOOR rect matches. Other doorway gaps in world.js: labs 1.6 m (1.0 clear) and 1.3 m (0.7 clear) are off the WB-101 route.
- Tests: regression-wb101-doorway.js (sight from hall/doorway/inside, closed leaf, forward unstuck, progress untouched, sliding is progress, 0.9 m clear, human straight-line walkers from 8 hall/doorway points, trail walkers from 3 hidden points), safety/entry updated. Gate `wb101-doorway`.
- Browser: `node sim/test/e2e/wb101-nav.js` (queued on the lock) dumps the real NAV + NAVDBG.audit and runs a HUMAN walk (W, mouse drag, E; badge -> door -> Overall; stuck positions; R unstuck). Output: bio-release/v5.1/m1/game/{nav-dump.json,human-walk.json,nav-dump.log}.
