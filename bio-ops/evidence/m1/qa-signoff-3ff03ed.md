# QA sign-off: candidate 3ff03ed (NOT QUALIFIED)

build: 3ff03ed 2026-12-09 23:30 UTC
functional: FAIL
reproducible: PASS
performance: FAIL
visual: not signed (the owner judges art on his Mac; notes below)

Verdict: **not qualified for the candidate preview.** It is superseded by candidate a68bc07, which contains the G2 fix (separate sign-off).
Signed by the QA/Release specialist (agent), 2026-12-09 ~23:50 UTC. Environment: VPS, SwiftShader (no GPU), Chromium headless, 960×540 at dsf 1, gfx tier high, adaptive governor off.

## functional: FAIL
- **Blocking defect in the build (owner: Gameplay, `sim/wb101-game.js` / `sim/wb101-ui.js`):** the WB-101 guided route cannot be completed with real input at the replacement-container label step (G2). E2E run 8 (same game code) passed 11 steps up to "QA1 resolved after ≥ 8.0 s virtual time, replacement G2". It then failed because the G2 label card did not open within 20 s. Gameplay traced it to two causes:
  1. E acts on `hsActionFocus()` while the prompt shows `W3.foc`, so E hits the plate hotspot (within 1.5 m) instead of the label.
  2. The stale `WBUI.lab.res` from G1 leaves the G2 label card without rating buttons.
  Both are fixed after 3ff03ed (Node regression `sim/test/regression-wb101-replacement.js`, 8/8). E2E run 9 on 3ff03ed was **NOT RUN** on the coordinator's instruction (known FAIL, root cause found).
- Everything after G2 on the guided route (second check, weighing, label print, second Visum, Batch Record, result, resume, exam start) is **NOT RUN** on this build.
- Tablet app check (`tools/qa/slice-tablet.js`) is **NOT RUN** on 3ff03ed; the queue moved to a68bc07.
- Page errors during the pose session: 0. Load errors: none from the app (only `/favicon.ico` 404 from the QA static server).

## reproducible: PASS
Two independent clean builds: `git clone --shared` + `checkout 3ff03ed` + `BIO_PREVIEW=off node build.js`, compared with the coordinator's wt-cand build. sha256 of `index.html` with the `<meta name="bio-build">` tag removed is identical for all three: `6d4cd7b88914b635e72591315a760a010ca88979c09c0c395d082031a8d20fd3`, 23,555,296 B. (The coordinator's 360042b9… uses a different strip method; equality is the criterion.)

## performance: FAIL (per-pose frame time regresses at WB1, though draw calls drop)
Same placed cameras (`tools/qa/slice-pairs.js --place`, docs/SLICE.md table), same machine and settings, back-to-back sessions. Each figure is one 4 s window per pose. At 0.25–1.5 fps on SwiftShader, frame ms is coarse (±1 frame). Use it as a relative signal only, not as GPU proof.

| Pose | fe73c3b calls / tris / frame ms / max gap | 3ff03ed calls / tris / frame ms / max gap | Change |
|---|---|---|---|
| P1 entrance | 956 / 405k / 668 / 783 | 576 / 392k / 1001 / 1100 | calls −40 %, frame +50 % |
| P2 PPE lockers | 956 / 405k / 667 / 783 | 308 / 309k / 801 / 817 | calls −68 % |
| P3 PPE exit | 2279 / 703k / 1334 / 1683 | 380 / 297k / 2001 / 1309 | calls −83 %, tris −58 %, frame +50 % |
| P4 corridor | 2676 / 708k / 1797 / 2083 | 2197 / 735k / 1335 / 1733 | calls −18 %, tris +4 % |
| P5 WB1 front | 964 / 429k / 1000 / 1000 | 427 / 317k / 2000 / 1835 | calls −56 %, **frame ×2** |
| P6 WB-101 operator | 1047 / 454k / 667 / 833 | 288 / 276k / 4000 / 2312 | calls −72 %, **frame ×6** |
| P7 tablet | NOT RUN (time budget) | NOT RUN (time budget) | covered by the tablet check |

- FAIL reasons:
  - P5 and P6 frame time doubles and grows sixfold against the baseline, even though the draw calls fall. That points to per-pixel or sort cost in the WB1 room, most likely the Marble splat shell (99.9k discs). The Marble ON/OFF round on a68bc07 isolates it. Max frame gap at P6 is 2.3 s, against 0.8 s on the baseline.
  - The F01 draw-call budget (≤ 60 per hero room) is still exceeded everywhere: P4 has 2197 calls, P1 576.
- Stalls > 1 s: on SwiftShader every frame is about 1 s, so the absolute criterion cannot be judged here. Judged relative to the baseline, P5 and P6 regress.
- Frames, pairs and stats: `/home/bio-dev/bio-release/v5.1/slice/poses/{cand-3ff03ed,base-fe73c3b}/stats.json`, `/home/bio-dev/bio-release/v5.1/slice/pairs/pairN-*-{cand-3ff03ed,base-fe73c3b}.jpg`.

## Notes for the owner (art, does not block)
- Before/after pairs are in the paths above. The baseline was copied byte-for-byte from the :8088 preview; its lazy assets are unchanged since fe73c3b.
- P6 is cluttered by a second, legacy WB1 equipment set (`sim/fx.js propsBuild`). Industrial 3D hides it after 3ff03ed (`WB3D.legacyHidden`).
