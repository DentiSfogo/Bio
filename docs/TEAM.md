# BIO studio — team rules and register (live)

Base branch: `demo/ot-review-2026-12-04`. Every agent works in its own git worktree, commits locally, never pushes.
The director (main session) merges, runs the gate and deploys. Pages serves `demo/ot-review-2026-12-04` root (legacy build).

## Rules every agent follows
1. **Read first:** `CLAUDE.md`, `docs/ARCH_PRODUCTION.md` (production contract), the files you own. `sim/*.js` share one global scope, concatenated by `build.js` in the order listed there; later modules wrap earlier functions.
2. **Language:** player-facing text is Swiss Standard German (no ß → use "ss"). New strings: `acL('it','de')` or `xL(it,de)` in field-level code. No Italian visible or audible. Code comments may be German or English.
3. **One browser at a time on this VPS** (4 cores, ~3 GB free RAM, software WebGL ~1–4 FPS). Wrap EVERY browser run in the lock:
   `flock /home/bio-dev/bio-release/browser.lock node sim/test/e2e/<test>.js`
   Keep browser sessions short; use condition-based waits (the game clamps dt to 0.1 s, so it runs in slow motion at low FPS).
4. **Evidence standard:** success claims need real input (CDP `Input.dispatch*` via `sim/test/e2e/harness.js`: mouse, keys, touch). State mutation / teleport is allowed only for isolated diagnosis and must be labelled `DIAGNOSTIC` in reports. Never weaken a test to make it pass. Skipped ≠ passed.
5. **Gate before every commit:** `node tools/quality-gate.js --no-browser` must be `GATE PASSED`; add your own Node regression test for new logic and register it in `quality-gate.json`.
6. **Honesty:** simulated plant, simulated people, simulated signatures. No Lonza data, no real SOPs, no claim of GMP validation, no claim of Part 11 / Annex 11 compliant e-signatures. Simulation assumptions are labelled in code comments and in `docs/SOURCES.md`.
7. **Ownership:** edit only the files you own. If you must touch a shared file (`ux.js`, `hud.js`, `game.js`, `world.js`, `build.js`, `quality-gate.json`), keep the change small and say so in your final report.
8. **Assets:** only CC0 / clearly licensed for commercial use, recorded in `assets/LICENSE.md` + `assets/manifest.json` with source URL and license. Keep the offline `index.html` lean (target: total build < 25 MB).
9. **Final report** (≤ 40 lines): commits (hashes), files touched, tests run with actual output lines, browser evidence (screenshot paths), known gaps. No claims without evidence.

## Register (updated by the director)
| Agent | Model | Scope | Status |
|---|---|---|---|
| ae26 gameplay | Sonnet | stairs, pace, floor routing, softlocks 6–9 | running (9 commits merged ef8df95) |
| a6d9 training | Sonnet | exam flows, bot, admin E2E, Alex stages | running |
| production-core | Opus | `sim/plant.js`: equipment model, tasks, Visum/Vier-Augen, readiness, batch record phase A | wave 1 |
| crew | Opus | `sim/crew.js`: NPC operators, scheduling, navigation, radio, verification by colleagues | wave 1 |
| interaction | Sonnet | interaction state machine, physical cart lifecycle, prompts, recovery | wave 1 |
| tech-art | Sonnet | environments, equipment geometry, PBR, lighting, Tripo assets | wave 1 |
| ux-design | Sonnet | design system, menu/HUD/tablet/Academy/debrief screens | wave 1 |
| research | Opus | sources, traceability matrix, science review of new content | wave 1 |
| audio | Sonnet | spatial mix, interaction audio, offline German TTS voices (Piper) | wave 1 |
| coach | Opus | «Worauf achten» per check item, gauge/sticker close-up with callouts, Alex step-by-step coaching, Manometer micro-lesson | wave 2 (started; owner request) |
| player-audit | Opus | independent first-time-player audit on the integrated build | wave 2 (after first integration) |
| perf | Sonnet | profiling, budgets, quality tiers after art lands | wave 2 |

## Integration log
- 5957aee research · 4ce62a1 content fixes (Visum simuliert, no company name) · 629c753 tech-art · 1eca487 wave-1 integration (plant, plantui, crew, interact/cart, audio mixer + Piper) — non-browser gate 18/18 PASS.
- Peer session bio-91 (owner-started): ElevenLabs voices (sim/vo.js, assets/voice/el), embodied Alex Line-Clearance demo, observer route tracker (sim/route.js); merges go through the director.

## Reuse and tooling decisions (director)
| Topic | Decision | Why |
|---|---|---|
| Physics (Rapier etc.) | Not adopted; keep the kinematic controller + grid/nav collision, tuned by gameplay agent | Needs are kinematic (walk, stairs, cart sliding on walls); Rapier WASM adds ~2 MB to the offline build and would replace working collision/nav code |
| NPC behaviour | Reuse existing `npcAdd/npcGo/route` (multi-floor incl. lift) + deterministic per-operator state machines in crew.js | Owner: prefer deterministic scheduling; a behaviour-tree library (e.g. Yuka) adds weight without a concrete gap |
| 3D assets | Tripo Studio (owner approved credit use on 2026-12-03, economical) + CC0 ambientCG / Poly Haven textures | Licensed, offline-embeddable; provenance recorded in assets/LICENSE.md |
| Voices | Offline TTS (Piper) with a commercially usable German voice, fallback browser speechSynthesis | Consistent voice on MacBook/Safari; labelled synthetic |
| AI Game Developer MCP | Not applicable: requires an engine plugin instance (none connected; BIO is plain Three.js) | Checked `list_engine_instances` 2026-12-03 |
| Figma MCP | Not used: design system is authored directly in CSS tokens | No Figma source of truth exists |
| Codex / cross-provider review | Forbidden by owner | CLAUDE.md |
