# QA sign-off: candidate 1680c6c

build: 1680c6c 2026-12-10 08:30 UTC
functional: FAIL (P0 smoke: 44 PASS / 1 FAIL, mouse look after Continue); E2E, tablet and pose pass NOT RUN (superseded)
reproducible: PASS
performance: NOT RUN (superseded)

Verdict: NOT QUALIFIED. The coordinator superseded 1680c6c at about 09:00 UTC: the public preview now carries f975079 (safety net and freeze fix). Per that instruction, the 125-min E2E was not started on 1680c6c, and the rest of the queue was stopped after the running tool finished. What follows is everything measured.

QA: QA/Release specialist. Worktree: `/tmp/claude-1003/s/023881550824/scratchpad/wt-1680c6c` (frozen; gate PASSED per `/home/bio-dev/bio-release/v5.1/m1/gate-1680c6c.txt`). The renderer is VPS Chromium with SwiftShader, which is not GPU proof. Owner directive (08:1x): performance on the VPS is structural only; GPU performance and the look are validated on the owner's Mac.

## Reproducible: PASS
Two clean `git clone --shared` + checkout 1680c6c + `BIO_PREVIEW=off node build.js`, compared with the worktree:
- index.html sha256 without the meta tag: `179d3907c10bb40c3da272b3a810fc061ef190d4fb9f884840d5ac8a2fa2581a`, 25,886,565 B, identical in all three;
- index-cdn.html `8e27b93033d712c0e56273627bdd964bc5f83d7fad688709a72f5e176fd305db`, identical.

## Functional
P0 New Game + Continue, real input (`tools/qa/p0-continue.js`; Playwright mouse and keyboard; reads only).
- On 2cd669e, as evidence for the save code that 1680c6c leaves unchanged: ALL PASS. That is 8 steps × 9 checks, 72 PASS / 0 FAIL, covering:
  - every fixture save: wb-3d9a545, new-3d9a545, wb-b99eeea-wip4, new-b99eeea, new-fe73c3b, new-cur-v2;
  - New Game, then Continue.
  - Output `/home/bio-dev/bio-release/v5.1/rc-2cd669e/p0-fixtures/` (summary.json). Log `qa-review/rc/r01-p0-fixtures.log`.
- 1680c6c s01 (Continue from wb-b99eeea-wip4, New Game, Continue): 26 PASS / 1 FAIL.
  - FAIL, step 03-cont-cur: "mouse look: heading changes by drag", with ry 2.678 → 2.678. The same check PASSED in steps 01 and 02.
  - At that moment Alex stood in front of the camera with her "Sprechen" prompt; the drag ran from (300,330) to (520,330).
  - Cause not determined; it may be intermittent, and it was not retried.
  - Evidence `/home/bio-dev/bio-release/v5.1/rc-1680c6c/p0-wbfix/03-cont-cur/{play.png,result.json}`. Owner Gameplay.
- 1680c6c s02 (New Game in fe73c3b, then Continue in 1680c6c, same profile): 18 PASS / 0 FAIL. Output `/home/bio-dev/bio-release/v5.1/rc-1680c6c/p0-fe73/`.
- Console defect, new in 1680c6c and absent from every 2cd669e console: in every session, "warning: chars2 tick TypeError: Cannot read properties of undefined (reading 'apply') at Yc.update ← csMix ← csTick ← worldPre".
  - This is the character system 2 mixer, and Alex's clips may not play. Owner Fable.
  - Console `/home/bio-dev/bio-release/v5.1/rc-1680c6c/p0-wbfix/0*/console.txt`.
- NOT RUN (superseded):
  - the corrupt-seed check;
  - the tablet launcher and the legacy/WB-101 tablet checks;
  - the E2E (125 min).

## Performance: NOT RUN (superseded)
The structural pose pass (calls ≤ baseline, tris ≤ 900k per view, no stall > 5 s, no load or page errors) was NOT RUN. So were the look frames (P4 with and without `?hallmx=0`, the door, `?chars=legacy`) and Marble default-off vs `?splat=1`.

## Defect baseline
`p0-baseline` run 1 on 1680c6c is the "before" reference (real input; `tools/qa/p0-baseline.js`). It is recorded in `bio-ops/evidence/m1/p0-baseline-1680c6c.md` once it has run.
