# BIO — rules (persistent)

## Contract (V5.1, active since 2026-12-09) — read before changing code
- Owner contract: `bio-ops/web/WORKING-CONTRACT.md` (section "Product owner contract — persistent, mandatory").
- Functional authority: `bio-ops/web/PRODUCT-SPEC.md`. Definition of done: `bio-ops/web/ACCEPTANCE.md`.
- Sequence `bio-ops/web/PLAN.md` · creative pipeline `SCENARIO.md` · reuse decisions `FOUNDATIONS.md` · safeguards `OPERATIONS.md` (same folder).
- These are byte-identical copies of the kit at `/home/bio-dev/bio-kit-v5.1/BIO-Web-Product/overlay/bio-ops/web/` (kit hashes in `bio-ops/evidence/m0/contract-activation.md`). Do not edit them; the WB-101 behaviour oracle stays in the kit's `legacy-reference/` (never copied into the runtime).
- Every session, resumed milestone or delegated task: read `docs/PROGRESS.md` (state, next actions) and `docs/acceptance.json` (the one requirement tracker: requirement → source → milestone → dependency → owner → acceptance → evidence → status), verify `git rev-parse HEAD`, then work. Do not trust chat memory. Specialists get the contract sections that apply to their task.
- Milestones are strictly ordered: M0 inventory/baseline → M1 WB-101 weighing slice → M2 reactor/DCS/HMI/Schauglas → M3 five-room Executive Demo + Performance Center → M4 Academy/full plant → M5 release QA. A milestone is not done while a critical check is FAIL or NOT RUN.
- Superseded (reference only): V23 / Unreal / Windows-first / Atlas kits; in `docs/TEAM.md` the base branch, Tripo-as-provider and Piper decisions; `docs/OWNER_SPEC.md` where it conflicts with PRODUCT-SPEC.

## Product rules
- One Three.js codebase (plain JS + Three.js r128). `node build.js` -> index.html (offline) / index-cdn.html. Modules in sim/*.js share one scope; later ones wrap earlier functions.
- One authoritative process state + clock + event stream. Views (cards, HMI, 3D, audio, Alex, Batch Record, score) read state and send validated commands; they never own or invent values. No wall-clock timers, `Math.random()` telemetry, decorative progress or fabricated success in gameplay code.
- Default language German (Swiss Standard, no ß); no Italian visible/audible. Strings: acL(it,de)/t().
- Training-simulator prototype with synthetic content: no Lonza-specific data, no real plant recipes or setpoints, no qualification/validation/ROI claims. Simulated people and signatures are labelled as simulated.
- No runtime AI calls (no Scenario, no LLM). No secrets in the repo, logs, prompts or builds.

## Evidence and tests
- Never claim success without real browser input (no teleport/state mutation as evidence). Don't weaken tests. Status words: PASS / FAIL / BLOCKED / NOT RUN, each with a reason.
- Gate before every commit: `node tools/quality-gate.js --no-browser`; browser checks: `flock /home/bio-dev/bio-release/v51-browser.lock node tools/quality-gate.js <check>` (the old `browser.lock` is held by an orphaned legacy process since 2026-12-03; do not kill it, do not wait on it).
- VPS: no GPU (SwiftShader, 1–4 FPS, not GPU proof); browser via tools/qa/env.js (+ ~/.local/chromium-libs). Max one browser at a time; not Chromium and Blender together.

## Spend, publishing, scope (owner directive 2026-12-09)
- Creative generation: Scenario only (MCP, team/project in `bio-ops/CREDITS.md`). READ-ONLY (catalog, dry-run quotes) until the owner approves the budget in `bio-ops/CREDITS.md`; then only within the approved limits. One ledger (that file), one spending authority (the lead session). Never purchase, top up or exceed. Tripo / ElevenLabs / Atlas / Recraft are not active providers: reuse their already approved files only.
- Publishing: push only `bio/professional-v5.1`; publish only qualified milestone builds, and only to the preview path. The stable site (branch `demo/ot-review-2026-12-04` -> https://dentisfogo.github.io/Bio/) and its workflow stay untouched without the owner's explicit approval. GitHub Issues/PRs/Actions are the status board; no custom dashboard.
- No Codex, Unreal, external orchestrators or new paid providers. No personal connectors (Gmail, Drive, Microsoft 365, IBKR, Trading Alpha). No sudo, firewall, global config or privilege changes.
- Legacy worktrees (~/Bio, ~/Bio-Audio, ~/Bio-Graphics, ~/Bio-Academy, ~/Bio-Integration), their tmux sessions and branches are preserved: read from them, never reset, clean, restart or kill them.

## Working method
- Lead integrates and owns merges, architecture and final decisions. Six specialist roles (owner 2026-12-09): World & Art Direction, Industrial 3D, UI/UX, Gameplay, Pharma Academy, QA/Release. At most three heavy tasks at once (more only if measured CPU/RAM allow), no overlapping file ownership, every specialist ships working changes, explicit `model` + `effort` on every Agent call (Sonnet high = implementation, Sonnet/Haiku medium = inventories/extraction/deterministic work, Opus high = independent QA/review).
- Art direction: `docs/ART_DIRECTION.md` (one direction for world, machinery, UI, HMI, Academy, audio).
- WB-101 runtime contract: `sim/wb101.js` (controller, pure) + `sim/wb101-run.js` (wbSnap/wbTags/wbRecord/wbCmd). Views and 3D never hold process values.
- Token discipline: cache raw tool output on disk (`/home/bio-dev/bio-release/v5.1/`), aggregate with scripts, read only what is needed, never reload unchanged results.
- Persist decisions, lessons, evidence paths and next actions in `docs/PROGRESS.md` before ending a session or delegating.
