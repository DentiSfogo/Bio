# QA handoff (QA/Release, the one browser queue)

Updated 2026-12-09 23:55 UTC. Only QA starts jobs under `/home/bio-dev/bio-release/v51-browser.lock`; one browser at a time. Each tool takes the lock itself.
Scratch logs live in `/tmp/claude-1003/s/023881550824/scratchpad/qa-review/` (may be cleared). Durable output lives under `/home/bio-dev/bio-release/v5.1/`.
Release flow (owner): QA signs function, reproducibility and performance. The owner judges art on his Mac via the candidate preview on 127.0.0.1:8089 (SSH tunnel). The stable preview fe73c3b on :8088 stays untouched.

## Sign-offs
| Candidate | File | Result |
|---|---|---|
| 3ff03ed | `bio-ops/evidence/m1/qa-signoff-3ff03ed.md` | NOT QUALIFIED: functional FAIL (known G2 defect), reproducible PASS, performance FAIL (P5/P6 frame time ×2/×6) |
| a68bc07 | `bio-ops/evidence/m1/qa-signoff-a68bc07.md` (pending) | reproducible PASS (index.html sha256 without meta `bc4003136f015921…`, 25,278,624 B, 2 clean clones + wt-cand). floors/walk/interact/character-clearance (Node) PASS on wt-cand. Rest running |

Performance rule (coordinator, 23:52), applied exactly:
- Non-Marble regression: poses with `?splat=0` against fe73c3b. Frame time must be no worse than +25 %, and draw calls and tris are reported per pose.
- Marble cost: the `?splat=1` vs `?splat=0` delta, with `__marble`. This is not a FAIL on fps alone.
- FAIL always on: a stall over 1 s, load errors, or calls/tris worse than the baseline.
- F01: target ≤ 150 calls per view. Higher counts are a "gap" line, not a FAIL.

## Queue now
1. c1b: Marble OFF "before" on a68bc07 (P5, P6, W1 with `?splat=0`) → `slice/marble/before/`. The Marble ON run (c1) hung: CDP evaluate > 45 s at every frame, see the handoff note to World.
2. c2: E2E run 10 on a68bc07 (wt-cand test, plus `E2E_QUERY=?splat=0` appended to page.goto; assertions unchanged) → `/home/bio-dev/bio-release/v5.1/m1/game/`.
3. Part 2 (`cand-queue2.sh`):
   - c4: poses P1–P7 `?splat=0` on a68bc07 (label `cand-a68bc07`, tag `-splat0`).
   - c5: tablet legacy + 4 sizes.
   - c6: tablet WB-101 + reload + 1080.
   - c7: baseline tablet.
   - c8: Marble "after" on the working tree (World's gaussian-ewa).
4. Then: write `qa-signoff-a68bc07.md`. After that, contact sheets: `node tools/qa/slice-sheets.js --after cand-a68bc07 --before base-fe73c3b`.

## Backlog (next candidate / working tree; requests collapsed, owner → item)
- UI: the 8-app launcher in WB-101 vs legacy, back/home/close, W-row detail → "Alle Einträge", exam mode (Handbuch gesperrt, no hint), F11/F12, the 2048×875 terminal canvas (idle and sensor fault), the e-signature dialog (trap, Esc, focus return, wrong PIN), legacy apps rebuilt (1280×720 and 1512×982, no yellow primary), deviation card states, document check, HUD over the bright WB1 wall (1280×720 and 1512×982), plant panel.
- World: Marble after (c8), P2–P4 `?cull=0&merge=0` / `?merge=0` / default (wait 6 s), P4 hall pass, Garderobe door leaf (walk Garderobe → corridor), `?env=ph` A/B, `?post=1`.
- Industrial 3D: `slice-detail.js` d1–d5, terminal face, WB3D.stats and legacyHidden, P6 recapture.
- Characters: `alex-capture.js` tripo now; mpfb after build 2 is copied (wait for their message); then `alex-feet.js`.
- Owner-approved: MPFB build 2 and the 3D shots.js run in turn under the same lock.

## Rounds done
- Loop 1 (b99eeea+2ae27c4): P1–P5 pairs `slice/pairs/pair{1..5}-*-loop1.jpg`, gaps in `docs/SLICE-LOOK.md`.
- 3ff03ed vs fe73c3b poses: `slice/poses/{cand-3ff03ed,base-fe73c3b}/stats.json`, pairs `slice/pairs/pairN-*-{cand-3ff03ed,base-fe73c3b}.jpg`. P7 NOT RUN in both (time budget).

## Tools (tools/qa)
- `slice-pairs.js`: poses, pairs and per-pose perf. Options `--place|--root|--file|--label|--variants WxH:query:P5+P6`.
- `slice-tablet.js`: real-input tablet/dialog check. Options `--mode legacy|wb`, `--sizes`, `--reload`, `--big`, `--root`, `--file`.
- `slice-marble.js`: Marble ON/OFF, `--splats`.
- `slice-detail.js`: station close-ups.
- `slice-sheets.js`: contact sheets, no browser.
