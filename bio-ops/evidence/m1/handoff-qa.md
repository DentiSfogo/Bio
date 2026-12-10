# QA handoff (QA/Release, the one browser queue)

Updated 2026-12-10 09:26 UTC. Only QA starts jobs under `/home/bio-dev/bio-release/v51-browser.lock`; one browser at a time. Each tool takes the lock itself. Exceptions (coordinator): World's Marble probe (`wb1probe.js`, 480×270, timeout 300) and the P0 agent (save/Continue), which has lock priority.
Scratch logs live in `/tmp/claude-1003/s/023881550824/scratchpad/qa-review/` (may be cleared). Durable output lives under `/home/bio-dev/bio-release/v5.1/`. Every log line records the loaded build meta.
Release flow (owner): QA signs function, reproducibility and performance. The owner judges art on his Mac via the candidate preview on 127.0.0.1:8089. The stable preview fe73c3b on :8088 stays untouched.

## Sign-offs
| Candidate | File | Result |
|---|---|---|
| 3ff03ed | `bio-ops/evidence/m1/qa-signoff-3ff03ed.md` | NOT QUALIFIED: functional FAIL (G2), reproducible PASS, performance FAIL |
| a68bc07 | superseded by 09a295c (wt-cand moved at 23:54); reproducible PASS kept on record | — |
| 09a295c | `bio-ops/evidence/m1/qa-signoff-09a295c.md` | NOT QUALIFIED, baseline record only (superseded by the recovery build: P0 Continue bug). functional NOT RUN beyond the plate, reproducible PASS, performance FAIL (P4/P5 frame time +43/+42 %, P5 gap 1.56×) |
| 2cd669e | — (superseded by 1680c6c) | reproducible PASS (`23743a0c…`); P0 fixtures ALL PASS (72/72, `/home/bio-dev/bio-release/v5.1/rc-2cd669e/p0-fixtures/`) |
| 1680c6c | `bio-ops/evidence/m1/qa-signoff-1680c6c.md` | NOT QUALIFIED (superseded by f975079/45c01cc): reproducible PASS (`179d3907…`); P0 smoke 44 PASS / 1 FAIL (mouse look after Continue); chars2 tick TypeError in every 1680c6c session; tablet, pose pass and E2E NOT RUN |

Performance rule (coordinator 23:52, amended 03:20 for SwiftShader):
- Non-Marble regression: poses with `?splat=0` against fe73c3b; frame time no worse than +25 %; draw calls must not exceed the baseline; tris within the absolute budget of ≤ 900k per view.
- Stall: FAIL if a pose's max frame gap is more than 1.5× the baseline max gap in that pose, if any gap exceeds 5 s, or if a load or console error appears. Literal values are listed next to the baseline.
- Marble cost: `?splat=1` vs `?splat=0`, reported with `__marble`; not a FAIL on fps alone.
- F01 (≤ 150 calls per view): a listed gap, not a FAIL.
- Gate: `browser-wb101` timeoutMinutes 40 → 120 (approved by the coordinator, in the working tree).

## Status 09:26 UTC
QA is off the lock until the coordinator calls (owner's freeze at the badge reader is reproduced by the coordinator's own p0-baseline on 45c01cc). My p0-baseline 1680c6c run 1 was aborted on instruction after start + badge OK (no counters recorded). `tools/qa/p0-baseline.js` now snapshots its counters to result.json after every step.

## Recovery candidate queue (historical) (`/tmp/claude-1003/s/023881550824/scratchpad/qa-review/recovery-queue.sh <wt>`; logs in `qa-review/rc/`, output `/home/bio-dev/bio-release/v5.1/rc-<sha>/` and `slice/…/rc-<sha>*`)
1. P0, New Game + Continue (real input), using `tools/qa/p0-continue.js`:
   - every fixture save;
   - every old build chained in one profile (`wb:3d9a545`, `new:3d9a545`, `wb:b99eeea-wip4`, `new:b99eeea`, `new:fe73c3b` → `cont:cur` → `new:cur`);
   - the corrupt and future seeds.
2. Tablet:
   - `slice-launcher.js` (new): UI launcher v2 list, 4 sizes, 10 tiles, Alarme/Trends actions, "Alle Einträge" by real tap, last control above the dock, persistence, DOM switch latency ≤ 150 ms, sensor-fault card;
   - `slice-tablet.js` legacy and WB-101.
3. Perf at 480×270 with 12 s windows, `?splat=0` vs fe73c3b:
   - P1–P6, then P4/P5 interleaved twice;
   - P4 + aisle A1 with and without `?hallmx=0`, plus the door frame D1;
   - GPROF breakdown (`?prof=1`, diagnostics only).
4. Marble ON/OFF P5/P6 in place mode, with `__marble`.
5. E2E `wb101.js` with the default URL (as the gate), 125 min: entrance, door interlock, PPE, WB-101 to result, resume and exam.
6. `?pose` bisect for Gameplay.

09a295c queue: closed at 04:05 on coordinator instruction (E2E run 10b dropped before taking the lock). Results are in the sign-off file.

## Tool fixes this round (tools/qa, no assertions weakened)
- `slice-tablet.js`:
  - REQ follows the product label (UI round 5: "Aufgaben").
  - The Home check first opens an app, then taps Home.
  - The dock counts as hidden at opacity 0.
  - `wbTerminalCanvas` accepts a {canvas} return.
- `slice-pairs.js`:
  - `--window ms`; `--custom 'ID:x,z,ry,pt;…'`; size tag for non-960 widths; records `gprof` (with `?prof=1`) and `marble` (`__marble`) per shot.
  - Place-mode P6/P7 use the game's station spot when the build has it.
- `slice-sheets.js`: `--after-tag`.

## Backlog (next candidate in its own worktree `scratchpad/wt-<sha>`; requests collapsed, owner → item)
- UI:
  - Launcher v2 at 4 sizes: home with no session; WB-101 home live widget; sensor-fault alarm card; 10 tiles incl. Alarme/Trends with one action each; persistence "Weiter: <app>"; transitions < 150 ms.
  - Re-test "Alle Einträge" by real tap at 960×540, and the last pane control above the dock.
  - Older items: e-signature dialog, deviation and document check, HUD contrast at WB1, plant panels, legacy apps, booth HMI canvas, terminal canvas 2048×875 idle/sensor-fault.
- Gameplay: `?pose` bisect (above); slice start now in the hall corridor.
- Industrial 3D:
  - P4 default vs `?hallmx=0` A/B and an aisle frame (x 0, z 3.5, facing −z), with HMXDBG.stats;
  - `slice-detail.js` d1–d5; new hero GLBs (pose, scale, missing parts).
- World: Marble after (once `?pose` works, or in place mode), `?splatcap`/`?splatn`, W1, cull/merge A/B P2–P4, P4 hall pass, Garderobe door leaf walk, `?env=ph`, `?post=1`.
- Characters (Fable): `alex-capture.js`, `alex-feet.js`.
- Audio: `tools/qa/audio-probe.js`.

## Rounds done (paths under /home/bio-dev/bio-release/v5.1/slice/)
- Loop 1 (b99eeea+2ae27c4): `pairs/pair{1..5}-*-loop1.jpg`, gaps in `docs/SLICE-LOOK.md`.
- 3ff03ed vs fe73c3b: `poses/{cand-3ff03ed,base-fe73c3b}/stats.json`.
- 09a295c:
  - `poses/cand-09a295c/` (d1);
  - `poses/cand-09a295c-w12/` and `poses/base-fe73c3b-w12/` (d7/d8);
  - `tablet/cand-09a295c{,-wb}/` and `tablet/base-fe73c3b/`;
  - `sheets/before-after-cand-09a295c.jpg`.

## Tools (tools/qa)
- `slice-pairs.js`: poses, pairs and per-pose perf (`--place|--root|--file|--label|--variants WxH:query:P5+P6|--window`).
- `slice-tablet.js`: real-input tablet/dialog check (`--mode legacy|wb`, `--sizes`, `--reload`, `--big`).
- `slice-marble.js`: Marble ON/OFF (`--splats`), currently via `?pose`.
- `slice-detail.js`: station close-ups.
- `slice-sheets.js`: contact sheets, no browser.
- `slice-launcher.js`: launcher v2 release check (`--root --label --sizes --sensor`).
- `p0-continue.js` (P0 agent's): New Game / Continue across builds.
