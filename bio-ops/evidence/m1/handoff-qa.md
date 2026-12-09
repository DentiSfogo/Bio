# QA handoff (QA/Release, the one browser queue)

Updated 2026-12-09 23:40 UTC. Rule: only QA starts jobs under `/home/bio-dev/bio-release/v51-browser.lock`. Each run takes the lock itself, one browser at a time.
Scratch logs live in `/tmp/claude-1003/s/023881550824/scratchpad/qa-review/` (may be cleared). Durable output lives under `/home/bio-dev/bio-release/v5.1/`.

## Sign-off: candidate 3ff03ed (owner flow: QA = function, reproducibility, performance; owner = art on his Mac)
| Item | Status | Evidence |
|---|---|---|
| reproducible | PASS | Two clean `git clone --shared` + `checkout 3ff03ed` + `BIO_PREVIEW=off node build.js`, plus the coordinator's wt-cand build. sha256 of index.html with the `<meta name="bio-build">` tag removed is identical for all three: `6d4cd7b88914b635…`. Size 23,555,296 B. Clones are in `/tmp/claude-1003/s/023881550824/scratchpad/repro/` |
| functional | RUNNING | queue s3/s4 (tablet apps, real input) + s5 (E2E wb101.js run 9: latest test, serving the wt-cand candidate) |
| performance | RUNNING | queue s1 (candidate) and s2 (baseline fe73c3b): same placed cameras P1–P7, 960×540, gfx high, SwiftShader |
| sign-off file | not written | `bio-ops/evidence/m1/qa-signoff-3ff03ed.md`, after s1–s5 |

## Queue (`signoff-queue.sh`, started 23:40 UTC)
1. s1: `slice-pairs.js --place --root wt-cand --label cand-3ff03ed` → `slice/poses/cand-3ff03ed/`, `slice/pairs/pairN-*-cand-3ff03ed.jpg`
2. s2: `slice-pairs.js --place --label base-fe73c3b --file slice/baseline-fe73c3b/index.html` (byte copy of the :8088 preview)
3. s3: `slice-tablet.js --root wt-cand --label cand-3ff03ed --big` → `slice/tablet/cand-3ff03ed/`
4. s4: `slice-tablet.js --label base-fe73c3b --file …baseline…` → `slice/tablet/base-fe73c3b/`
5. s5: Gameplay E2E `wb101.js` run 9 (working-tree test version with useCard and retry-E, sha256 2a498692…) against wt-cand, via `scratchpad/candtest` (tools symlinked so that ROOT = wt-cand) → `/home/bio-dev/bio-release/v5.1/m1/game/`

## After the sign-off: art rounds (notes for the owner, do not block)
- World: P5/P6 with and without `?splat=0` (one of each with `&perf=1`), walk-in frame at the WB1 door (-12.85, 4.3, ry 0, pt -0.08), P2–P4 `?cull=0` vs default, optional `?env=ph` for P2/P5, `?post=1`.
- Industrial 3D: `slice-detail.js` close-ups d1–d5 + terminal face + WB3D.stats (≈58 calls expected); hood swing belongs in the route test.
- Characters: `alex-capture.js` (tripo) + `analyse_rec.js`; mpfb run once that mesh is in the build.
- UI: covered by s3 (launcher, Home, bio-tos-v1, close, dialog trap, terminal canvas PNGs).
- Contact sheets: `node tools/qa/slice-sheets.js --after cand-3ff03ed --before base-fe73c3b` → `slice/sheets/`.

## Rounds done
- Loop 1 (b99eeea+2ae27c4, 23:13): P1–P5 via `?pose`. Pairs are in `slice/pairs/pair{1..5}-*-loop1.jpg`; gaps in `docs/SLICE-LOOK.md`.
- The loop-2 rounds were cancelled when the owner changed the flow (superseded by the candidate rounds above).

## Tools (tools/qa)
`slice-pairs.js` (poses, pairs, perf per pose: fps, frame ms, max frame gap, calls, tris, load errors; `--place|--root|--file|--label|--variants`), `slice-tablet.js` (tablet and dialog, real input), `slice-detail.js` (station close-ups), `slice-sheets.js` (contact sheets, no browser).
