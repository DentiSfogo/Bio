# QA sign-off: candidate 09a295c

build: 09a295c 2026-12-09 23:53 UTC
functional: NOT RUN beyond the plate (route PASS up to the container on the plate; weighing, label print, second Visum, Batch Record, result, resume and exam not reached)
reproducible: PASS
performance: FAIL (P4 and P5 frame time > +25 %; P5 max frame gap > 1.5× baseline)

Verdict: NOT QUALIFIED. This is the baseline record only. The coordinator (2026-12-10 ~04:05 UTC) dropped publication of 09a295c because it still carries the owner's P0 Continue bug. The candidate that matters is the recovery build (integration 5). E2E run 10b was stopped before it took the lock, on coordinator instruction, so as not to spend 2 h of lock on a superseded build.

QA: QA/Release specialist (`a28770e13febeced2`), 2026-12-10. Worktree: `/tmp/claude-1003/s/023881550824/scratchpad/wt-cand`, frozen at 09a295c from 23:54 UTC. Every log line records the loaded meta. Renderer: VPS, Chromium with SwiftShader at 960×540, dsf 1, gfx high. That is not GPU proof; absolute fps is 0.6–2.

## Functional: NOT RUN beyond the plate
Evidence: E2E `sim/test/e2e/wb101.js`, run 10, `?splat=0`. The test copy differs from the original only by `page.goto(srv.url+(process.env.E2E_QUERY||""))`, with assertions unchanged. Real CDP input, 00:12–00:57 UTC. Log `/tmp/claude-1003/s/023881550824/scratchpad/qa-review/d2-e2e-run10.log`, screenshots `/home/bio-dev/bio-release/v5.1/m1/game/01-start.png … 10-terminal.png`.

| Step | Result |
|---|---|
| boot: title screen, no script errors | PASS |
| launcher `wb101Launch` exists | PASS |
| mission: dedicated WB-101 guided / wrong-label, legacy row untouched | PASS |
| guided objective follows next(): PSA / locker | PASS |
| PPE from the locker, controller accepts ppe (PPE gate) | PASS |
| objective moves on: hood next, guide arrow to the booth | PASS |
| hood switch hotspot, hood on | PASS |
| pre-check completed with real clicks | PASS (note 1) |
| wrong label found, container blocked, deviation open | PASS |
| deviation reported | PASS |
| QA1 (simulated reviewer) resolved after ≥ 8 s virtual time, replacement G2 | PASS |
| replacement container G2: label accepted (the 3ff03ed G2 defect is fixed) | PASS |
| second check: OP2 walks > 3 m to the booth, secondCheck as simulated_second_operator | PASS |
| plate hotspot: container placed | PASS |
| terminal, coarse dosing to ≥ 24.000 g | reached (`10-terminal.png` 00:37) |
| fine dosing to 24.960 g, label print, second Visum, Batch Record, result | NOT RUN (note 2) |
| resume, exam start | NOT RUN (note 2) |

Notes:
1. The pre-check approach got stuck at (−10.35, 3.43). The test's planner route to the standing spot then failed with "stuck" at (−12.45, 0.5). The test still completed the pre-check with real clicks, so the step PASSES, but on SwiftShader the walk to the booth is fragile. Owner: Gameplay/World (collision near the booth entrance). Recheck on the recovery build.
2. At 00:57 my own 45-min timeout killed the run during fine dosing (`wb101.js:170`, waiting for net ≥ 24.960 g). The process had advanced from 00:37 without an error, so this is slow, not a recorded hang. The one FAIL line in the log is the FATAL caused by the timeout, not an assertion. Run 10b (timeout 125 min) was dropped on instruction. The gate's `browser-wb101` timeout is now 120 min, approved by the coordinator and in the working tree.
3. An earlier run 10 at 23:54 is invalid. It booted while the coordinator rewrote wt-cand (a68bc07 → 09a295c), so `wbOnCue` was undefined.

Tablet: real input, `tools/qa/slice-tablet.js`.
- Results:
  - `/home/bio-dev/bio-release/v5.1/slice/tablet/cand-09a295c/result.json` (legacy);
  - `…/cand-09a295c-wb/result.json` (WB-101, reload);
  - `…/base-fe73c3b/result.json`.
- In both the legacy and WB-101 sessions, all 8 apps open by tap with content (WB-101: native `#tos-wbapp` panes, Einwaage `#tt-wb`). PASS.
- Batch Record W1 row opens its detail by tap. PASS.
- FAIL: the "Alle Einträge" button in the W-row detail lies under the app dock, and the tap hits `#ttabs`. Its arrow icon is unsized and fills the button.
  - Screenshot `…/cand-09a295c-wb/05-app-br-row-detail.png`.
  - Owner UI. It is fixed in the working tree (UI round 5; browser NOT RUN) for the next candidate.
- Centred, on screen at 960×540, no clipping at 1280×720 / 1440×900 / 1512×982 / 1920×1080. Dock hidden while the tablet is open (opacity 0). PASS.
- Close, Home (from an open app), `bio-tos-v1` persistence, reload through `#gt-res` then the first Tab restores the last app: PASS.
- No page errors. PASS.
- The legacy run reported 6 FAILs at first. All six came from my tool, not the product: the REQ label, the Home toggle order, the opacity-0 dock, and the `wbTerminalCanvas` return shape. I fixed the tool without weakening any assertion; legacy rerun NOT RUN (superseded build).
- Label: the tile reads "Aufgabe", while the owner list says "Aufgaben". This is a wording difference, not a functional defect; it is changed in UI round 5.
- NOT RUN: first-card dialog semantics (no blocking card appears after STARTEN in this build).

Page errors: 0 in every run (poses, tablet, E2E up to the kill).

## Reproducible: PASS
Two clean `git clone --shared` + checkout 09a295c + `BIO_PREVIEW=off node build.js`, compared with wt-cand:
- index.html sha256 without the meta tag: `27d01ef4dfaab99ff5275c05ebee15db30a99816cbb65ea3d20a435858259508`, 25,195,312 B, identical in all three;
- index-cdn.html `23b321dae3ee6d6f…`, identical.

Node gate checks floors / walk / interact / character-clearance on wt-cand: PASS.

## Performance: FAIL
Criterion (coordinator 2026-12-09 23:52, amended 2026-12-10 for SwiftShader). Quoted:
- "Non-Marble regression = poses with ?splat=0 vs the fe73c3b baseline: frame time no worse than +25%, plus draw calls and tris per pose."
- Stall rule: "FAIL if a pose's max frame gap is more than 1.5× the baseline max gap in the same pose, or any gap is over 5 s, or a load or console error appears. Also list the literal values next to the baseline values."
- Triangles: "replace 'worse than baseline' with an absolute budget of ≤ 900k tris per view … Calls must not exceed baseline."
- "F01 (≤150 calls) stays a listed gap, not a FAIL, for this candidate."
- "Marble cost = the ?splat=1 vs ?splat=0 delta, reported separately with __marble (n, sortMs) and NOT a FAIL by fps alone."

Method: `tools/qa/slice-pairs.js --place`. This is a real #gt-go start, with the camera pinned at the SLICE.md pose (look and perf only, not gameplay evidence).
- 12 s rAF window after a settle, frame ms = window / frames; calls and tris from `renderer.info` over the window.
- Candidate `?splat=0`, baseline = byte copy of the :8088 preview (meta "fe73c3b 2026-12-09 23:23 UTC").
- Windows 03:40–03:55 UTC; the candidate then the baseline back-to-back.
- P2 comes from the 4 s window (d1, 00:00), because the 12 s rerun covered P1/P3/P4/P5/P6 only.

| Pose | frame ms cand / base (Δ) | max gap ms cand / base (×) | calls cand / base | tris cand / base | Verdict |
|---|---|---|---|---|---|
| P1 entrance | 750 / 632 (+19 %) | 917 / 783 (1.17×) | 291 / 915 | 333k / 394k | PASS |
| P2 lockers (4 s) | 800 / 667 (+20 %) | 850 / 783 (1.09×) | 198 / 956 | 257k / 405k | PASS |
| P3 PPE exit | 1500 / 1500 (0 %) | 1533 / 1650 (0.93×) | 368 / 2083 | 387k / 648k | PASS |
| P4 corridor | 1714 / 1201 (**+43 %**) | 1750 / 1350 (1.30×) | 1257 / 2793 | 761k / 741k | **FAIL (frame time)** |
| P5 WB1 front | 1001 / 706 (**+42 %**) | 1302 / 833 (**1.56×**) | 661 / 1206 | 563k / 496k | **FAIL (frame time, stall ratio)** |
| P6 station | NOT RUN (camera) | — | — | — | NOT RUN (note 4) |
| P7 tablet | 800 / NOT RUN | 967 / — | 556 / — | 453k / — | no baseline |

- Load errors: only `/favicon.ico` 404, served by the QA harness server, not the build. Console/page errors 0. No external requests. Every gap < 5 s. Tris ≤ 900k in every view; calls ≤ baseline in every view.
- Files: `/home/bio-dev/bio-release/v5.1/slice/poses/{cand-09a295c-w12,base-fe73c3b-w12,cand-09a295c,cand-09a295c-st}/stats.json`.
- Pairs: `/home/bio-dev/bio-release/v5.1/slice/pairs/pairN-*-{cand-09a295c-w12-splat0,base-fe73c3b-w12}.jpg`.
- The P4/P5 frame-time increase comes with fewer draw calls but more tris (P5 +13 %, P4 +3 %). On SwiftShader, CPU vertex and fill cost dominates, so calls are not the limiting cost there. On a Mac GPU this may be different; this VPS cannot measure that.
- An interleaved repeat (base, cand, base, cand) was queued and then stopped with the rest of the 09a295c queue. The coordinator wants the P4 check on the recovery build at 480×270 with 12 s windows.

F01 gap (target ≤ 150 calls per view; a listed gap, not a FAIL): P1 291, P2 198, P3 368, P4 1257, P5 661, P7 556.

Note 4, P6: the placed camera at the SLICE.md fallback spot shows the hall, not the new booth (`pair6-wb1-operator-cand-09a295c-st-splat0.jpg`). The game's `?pose=P6` uses the station spot, but `?pose` mode hung (next section). The tool now reads `hsSpot(HSI['wb:plate'])` after `wb101Launch` and records it as `stationSpot`. It is not yet run on a build.

Marble cost: NOT RUN.
- Every `?pose=P5…` page on a68bc07 and 09a295c hung (each CDP `Runtime.evaluate` > 45 s at P5, P6 and W1). This happened with `splat=1`, `splat=0`, and `splatcap=5000&splatn=5000`.
- Logs: `qa-review/c1-marble-before.log`, `c1b-marble-before-off.log`, `d3-marble-after.log`.
- Place mode with `?splat=0` does not hang.
- Reported to Gameplay (`a091891758300ee50`), who bounded closeCard/wayTo in the pose step in the working tree and asked for a bisect: `?pose=P5&hud=1`, `?pose=P5` without perf, and a long-task log.
- The ON/OFF delta with `__marble` (n, sortMs) moves to the recovery build in place mode (`--place --variants 960x540:splat=1:P5+P6`) and, if fixed, pose mode.

## Art notes (owner judges; not blocking)
Contact sheet (target | fe73c3b | 09a295c): `/home/bio-dev/bio-release/v5.1/slice/sheets/before-after-cand-09a295c.jpg`.
- P1/P2: the lockers are now light stainless and closer to the target.
- P3: the oversized blue "PSA-Pflicht ab dieser Tür" banner remains.
- P4: the KPI board is still in the foreground.
- P5: the booth still reads as open hall.
- P7: the tablet with the 8-app dock reads cleanly. The yellow "Tempo: Schnell" pill in the top bar is a non-safety use of yellow.
- Station close-up (booth interior, terminal 0.00 g, hood glass, printer): `pair6-…-st-splat0.jpg`, right half = target.

## Carried to the recovery candidate
- New Game + Continue (real input, every fixture build).
- E2E at 120 min.
- P4 +43 % recheck at 480×270, 12 s windows.
- P6 station frame.
- Marble ON/OFF.
- The "Alle Einträge" retest.
- The pre-check walk at (−12.45, 0.5).
