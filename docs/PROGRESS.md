# Progress — BIO V5.1 (updated 2026-12-09, lead session)

Branch `bio/professional-v5.1` · baseline `fe73c3b` (= commit deployed on the stable site) · tracker `docs/acceptance.json` · credits `bio-ops/CREDITS.md`.
Evidence: text in `bio-ops/evidence/<milestone>/`, binaries (screenshots, logs, caches) in `/home/bio-dev/bio-release/v5.1/`.

## Milestone state
| Milestone | State |
|---|---|
| M0 inventory / baseline | ACTIVE |
| M1 WB-101 weighing slice | ACTIVE: controller + runtime + 21-check regression done; UI, 3D, game integration in progress |
| M2–M5 | not started (strict order) |

## M0 — done so far (verified)
- Environment: user bio-dev, 4 cores, 7.6 GB RAM, 96 GB free; Node 24.23, Python 3.12, Blender 4.0.2, Claude Code 2.1.341, gh authenticated (repo + workflow scopes).
- Kit V5.1 qualified: its own gate 16 Python + 11 Node tests PASS; installer previewed, then applied (10 files, `bio-ops/web/`, byte-identical to the kit).
- Contracts persisted: `CLAUDE.md` rewritten as pointer + rules (under 60 lines); obsolete directions listed there.
- Baseline non-browser gate on untouched `fe73c3b`: 32/32 PASS (`/home/bio-dev/bio-release/v5.1/m0/baseline-gate-nobrowser.txt`).
- Deployment: Pages is workflow-built from `demo/ot-review-2026-12-04`; live deployment SHA `fe73c3b` (deployment 8314967191, 2026-12-05). One Pages site per repo: a `/preview/` path can only exist inside the same deployment artifact as the stable files.
- Scenario account: team `team_rZqyHvC61ybMMLbLnE2TtMgo`, project `proj_Ch82dfZBMBZkwDq7KB7ifWS5`, plan id `cu-pro-q3-25`, period 2026-12-09 → 2027-01-09, 0 CU consumed, no jobs. Plan allotment not exposed by the MCP (UNKNOWN until read from the web UI or the audit finds it).

## M0 — results
- Browser baseline on `fe73c3b` (7 checks, `…/m0/baseline-gate-browser.txt`): 6 PASS (hud-compact, p0 42/42, wb1-criteria, menu-visual, workstation, tablet-focus), 1 FAIL browser-audio 15/16 (timeout "WB1 actual spatial graph settled", machine under load; recheck later).
- Scenario audit DONE, 0 CU, 0 jobs: `bio-ops/evidence/m0/scenario-audit.md`, cache `/home/bio-dev/bio-release/v5.1/scenario-cache/` (530-model index, quotes.json). Never repeat it.
- Recovery audit DONE: `bio-ops/evidence/m0/recovery-audit.md` (top candidates: equipment-verification-console branch 21c6832, vo.js `.uxb`→`#uxb` bug, graphics-v2 art kit assets/ui, IBC/walk-grid fix 488478d, German drum verbs). At-risk Tripo GLBs copied (originals kept) to `/home/bio-dev/bio-release/v5.1/recovered/tripo/` (SHA256 verified).
- Still open: QA product review with real input (running, "before" set → `bio-ops/evidence/m0/product-review.md`, screenshots `…/m0/review/`); tracker upgrade; GitHub issue.

## Findings that shape M1 (from source inspection, to be confirmed in play)
1. `sim/game.js` `cardWeigh`: the weighed mass is a local variable of the UI card, advanced by `setInterval` and `Math.random()`, with display jitter from `Math.random()`; tare is a UI flag; nothing is saved; pause does not stop it. Violates the one-state / no-random / no-timer contract → M1 replaces it with a controller.
2. The engine already has one clock (`SIM.t`, minutes, `advance(dt*SIM.speed)`, sub-steps ≤ 0.2 min, stops on pause/modal) and state-derived row predicates (`req` in `sim/steps.js`), a guide that follows predicates (`sim/guide.js`), hotspots (`HS`/`gmUse`), plant records with Vier-Augen (`sim/plant.js`), cart (`sim/cart.js`), deviations, save/resume. M1 builds on these, no second engine.
3. Content gap vs PRODUCT-SPEC: the legacy missions carry a real paracetamol route (named reagents, kg quantities, temperatures, molar masses in `sim/steps.js`). V5.1 requires synthetic, non-actionable content. WB-101 uses synthetic materials from the start; the legacy rows are tracked for M2–M4.
4. Wrong label today = the operator picks one of three queued labels (`sim/safety.js` `cardLabel`, order shuffled with `Math.random()`); a wrong pick is only caught later at the charging station. There is no incoming-container label mismatch, no blocked use, no deviation → reviewer → retry chain at the balance.

## Decisions
- ECC plugin (v2.2.3, 328 skills, 28 hook commands per tool event): installed for `~/Bio` only and disabled for this worktree; its logs stop on 2026-12-03. Not enabled here: native auto-memory, compaction, subagents and the existing quality gate cover the same needs without a second framework. ECC metrics of 2026-12-03 (one day): 744.7 M cache-read tokens (98.6 % of input), 10.7 M cache-write, 3.76 M output, Bash = 73 % of tool calls.
- Token rules (owner, 2026-12-09): raw catalog/pricing cached on disk with timestamps and processed with python/jq; deep inspection only for shortlisted models; quotes only for proposed operations; Sonnet/Haiku medium effort for inventories and deterministic work; lead reserved for architecture, hard implementation, final decisions; max two specialists.
- Shared `browser.lock` is held since 2026-12-03 by an orphaned legacy process (`audit.hold` loop, PID 3109196) with three legacy tests queued behind it. Not touched. V5.1 uses its own lock file.
- Built `index.html` / `index-cdn.html` in the working tree differ from the committed (stale, build `e4247f1`) copies; they are not committed during development.

## Blockers / owner inputs needed
- Scenario budget approval (plan in `bio-ops/CREDITS.md` once the audit is in).
- `/preview/` publication needs the Pages artifact to carry stable + preview together → proposal before touching the stable workflow.
- Voice for new Alex lines: existing approved voice is ElevenLabs "Lea Brandt"; V5.1 names Scenario as the only provider. Until decided, new lines ship with subtitles and are listed as missing audio.

## M1 — state (2026-12-09 evening)
- `sim/wb101.js` controller (oracle port + V5.1 rules), `sim/wb101-run.js` runtime (frame-gated via fieldTick wrap, bus events, save every command / 50 steps / gmSave, resume refuses corrupt saves), `sim/test/regression-wb101.js` 21 checks incl. live oracle parity → gate check `wb101-controller` PASS.
- Registered in build.js + shell.html: WB101, WB101_RUN, WB101_UI, ART_WB101, WB101_CSS.
- `docs/ART_DIRECTION.md` = binding art direction. Running specialists: QA product review (Opus), UI terminal + tokens (sim/wb101-ui.js, sim/wb101.css, sim/dev/wb101-terminal.html), 3D station (sim/art-wb101.js, sim/dev/wb101-station.html, optional tools/blender + assets/props/wb101_*). Lead next: mission entry, hotspots, guide/Alex, simulated colleagues, real-input E2E.
- Six specialists running (2026-12-09 22:00): QA product review; UI terminal+tokens; 3D station; Gameplay integration (sim/wb101-game.js, sim/test/e2e/wb101.js, gate browser-wb101); Academy content (sim/wb101-text.js, sim/test/regression-wb101-text.js, gate wb101-text); World route look (gfx.js, art-rooms/shell/hall, decor.js, room shells in scene.js). Project agent files load only after a session restart; until then general-purpose agents read their .claude/agents/*.md.
- Lead done: tracker upgraded (docs/acceptance.json), credit plan bio-ops/CREDITS.md (P1 = 2,128 CU awaiting approval), recovered vo.js #uxb fix ported (gate alex-guide/voice/training-audio PASS).
- Preview: Pages environment allows deployments only from demo/ot-review-2026-12-04 and claude/sweet-heisenberg-7kaj68, one artifact per site → /Bio/preview/ needs owner approval (option A: stable workflow assembles stable + preview from a qualified tag; option B: separate repo).
- Nothing committed yet for M1 (commit after the specialists deliver; stage by name; never commit .claude/settings.local.json or rebuilt index*.html).

## Context setup (owner directives 2026-12-09)
- Six project agents in `.claude/agents/` (bio-gameplay, bio-ui, bio-3d, bio-world, bio-academy, bio-qa) with model/effort/tools; use them instead of general-purpose; resume an agent for related follow-ups.
- Path rules `.claude/rules/` (sim runtime, browser tests). Project-local `.claude/settings.local.json` (git-ignored): ECC enabled with ECC_HOOK_PROFILE=minimal, ECC_SESSION_START_MAX_CHARS=4000, no ECC hook disabled (none demonstrably redundant; v2.2.3 PreCompact hook is standard+ only, so not active under minimal); plugins elevenlabs, tripo-studio-mcp, lucid, exa, superpowers (full skill injected at every SessionStart) disabled for BIO only.
- Still needs the owner (interactive `/mcp` only): disable for this project the claude.ai connectors (Gmail, Google Drive, Microsoft 365, IBKR, Figma, Canva, Alma, Recraft, Claude Docs, Elevenlabs MCP, ElevenLabs) and the servers tripo, ai-game-dev, elevencreative. Keep scenario and bio-chrome.

## Live preview (owner authorisation 2026-12-09)
- URL http://167.233.89.220:8088/ (plain HTTP; IPv6 [2a01:4f8:1c18:117f::1]:8088). Reachable from outside since ~22:43 UTC (server log shows external requests; the owner tested it). Earlier check-host timeouts predate that.
- Server: tools/preview/serve.js installed as /home/bio-dev/bio-preview/bin/serve.js, tmux session `bio-preview` (restart loop, unprivileged, nice 5), log /home/bio-dev/bio-preview/logs/server.log (no client IPs). Serves only /, /index.html, /build.json, /health from /home/bio-dev/bio-preview/current (symlink to releases/<id>).
- Smoke: `flock /home/bio-dev/bio-release/v51-browser.lock node tools/preview/smoke.js` loads the served page with its CSP in Chromium.
- Publishing (owner 2026-12-09 23:2x "Stop automatically publishing visually unqualified builds. Keep the last working preview available"): the gate NEVER publishes. `node tools/preview/publish.js --qualified=<file>` only with QA's visual sign-off for that exact build (file contains `build: <bio-build meta>` and `visual: PASS`; sign-offs in bio-ops/evidence/m1/visual-signoff-<build>.md); `--restore` only for a clean build of the checked-out commit (BIO_BUILD_ROOT=<worktree> for another commit). Sanitizer unchanged except: home-path rule matches real paths only, public author credits in three.js FXAAShader allowed. Keeps 8 releases; `--rollback` to the previous one.
- 2026-12-09 23:23: owner REJECTED b99eeea+04a4f94 (tablet lost its seven apps, website look, unqualified visuals). Preview restored to a clean build of fe73c3b (release 20261209T232354-fe73c3b, sha256 03a8f005…): the last build the owner saw working = BEFORE baseline for every comparison.
- Fixed in 3ff03ed: HEAD builds clean again (all modules build.js lists are committed).
- 2026-12-09 23:3x owner: stable preview stays untouched; QA validates functionality, reproducibility and performance; the owner approves artistic quality before stable promotion.
  CANDIDATE preview: /home/bio-dev/bio-preview-candidate (chmod 700), tmux `bio-candidate`, serve.js bound to 127.0.0.1:8089 only (no public port; verified the public IP refuses 8089).
  Owner access: `ssh -N -L 8089:127.0.0.1:8089 <owner ssh login>@167.233.89.220`, then http://localhost:8089/ on the Mac.
  Publish candidate: clean build of a commit in a worktree + QA sign-off `bio-ops/evidence/m1/qa-signoff-<commit>.md` (build:, functional:, reproducible:, performance: PASS):
  `BIO_BUILD_ROOT=<worktree> node tools/preview/publish.js --candidate --qualified=<file>`. Promote: `node tools/preview/publish.js --promote=<candidate release> --owner-approved="<date + owner words>"`.
  First candidate commit 3ff03ed (integration snapshot, gate-checkpoint-3 PASSED, two clean builds identical except the meta time). Awaiting QA sign-off.
- Alex WB-101 voice: 26 lines (2,309 chars) have no recording. Scenario TTS offers only 21 stock voices or a clone, not the approved "Lea Brandt – Explainer"; cloning that library voice is not done. Owner decision needed (subtitles only meanwhile).
- Not reboot-persistent (user lingering off; no crontab change made). After a reboot: `tmux new-session -d -s bio-preview "cd /home/bio-dev/bio-preview && while true; do nice -n 5 node bin/serve.js >> logs/server.log 2>&1; sleep 2; done"`.
- GitHub Pages untouched.

## Vertical slice (owner reset 2026-12-09) — single focus
- Brief and art bible: docs/SLICE.md; look log: docs/SLICE-LOOK.md; targets T1–T7 /home/bio-dev/bio-release/v5.1/slice/targets/ (gpt-image-2 from our own frames, 322 CU); owner character target slice/targets/characters-reference.png (Alex royal-blue coverall + blue helmet; operators green + yellow helmet; technician lab coat).
- One QA queue: only the QA agent starts browser jobs; QA is the visual release authority (sign-off file). No Scenario spend until existing deliverables are validated (owner 23:2x). Credits: 2,722 used / 2,278 left.
- Licences: Poly Haven CC0, Lucide ISC (+Feather MIT), shadcn MIT, recast-navigation MIT, MakeHuman CC0; Mixamo royalty-free in games per the owner (FAQ fetch was 403 here), downloads behind logins are done by the owner into /home/bio-dev/bio-release/v5.1/inbox/; ActorCore unverified.
- Open owner requirements: tablet rebuilt as real OS with Aufgaben, Batch Record, Auftrag, Abweichungen, Proben, Handbuch, Anlagen (UI); Marble world visibly rendered in WB1, no silent fallback (World, sim/wb101-world.js); realistic WB-101 machinery (3D); HMI from state only, one terminal implementation (UI); realistic characters to the reference (Characters agent a3669795474852665); F01 culling (World).

## Overnight 2026-12-09 → 12-10 (owner: autonomous production; resume after the 03:10 UTC usage reset)
- Rules: no Scenario/paid spending, no unapproved public releases, stable preview stays fe73c3b; candidates only with QA sign-off; one QA queue; do not restart completed work.
- Session crons (session-only): one-shot resume 03:13 UTC (job a02e068b), hourly checkpoint at :47 between 00–02 and 04–07 UTC (job 87399efe).
- Specialists (resume with SendMessage, same ids): World a33092b88f2267153 · Industrial 3D acdd79c0448789963 · UI a705621dd45a756c1 · Gameplay a091891758300ee50 · Characters/Audio a3669795474852665 · QA/Academy a28770e13febeced2.
  Each keeps bio-ops/evidence/m1/handoff-<role>.md current (done, in progress, next, blockers).
- 2026-12-09 ~23:50 owner: CHARACTER SYSTEM → Fable session (~/BIO-Fable, branch bio/fable-boost; exclusive: sim/chars.js, sim/wb101-chars.js, assets/characters/*, make_character.py, alex-feet.js). Lead merges Fable SHAs, stays spending authority (Fable sends Scenario job specs; ~1,000 CU earmarked). Former Characters specialist a3669795474852665 → AUDIO (sim/audio.js, sim/wb101-audio.js, assets/voice, assets/sfx-wb101; 'bio:speech' event with word timings for Fable's lip sync). Fable status file: /home/bio-dev/bio-release/v5.1/handoff/fable.md. Lead's reuse lead for Fable: Microsoft Rocketbox (MIT, 115 rigged realistic avatars incl. Construction/Medical).
- 2026-12-09 23:37 Alex WB-101 voice DONE: 26 lines, ElevenLabs eleven_v4, approved voice Lea Brandt, 2,324 credits (account 39,211/40,000, no overage), codes v<FNV of subtitle>, word timings in assets/voice/el/manifest.json; verify OK 236 lines.
- 2026-12-09 23:45 Marble P0 (owner): the current renderer draws alpha-tested opaque discs (no blend, no sort) → World rebuilds it as sorted Gaussian splats (antimatter15/splat technique, MIT, r128 ShaderMaterial). QA captures ON/OFF before (slice/marble/before/) and after. Regenerate (Marble 1.1 from a WB1-matched key art) only if the proper render still does not fit; owner authorized the remaining Scenario credits.
- QA: 3ff03ed reproducible PASS, functional FAIL (G2 label: E acted on hsActionFocus not W3.foc; stale WBUI.lab.res; fixed after 3ff03ed) → next candidate = next integration commit.
- 2026-12-09 ~23:55 P0 (owner): stable :8088 (fe73c3b) — after Continue the player cannot move, timer 0:00, objective empty. Rollback is not an acceptable recovery. Dedicated P0 agent ac3ac6bf872eac0a5 (bio-gameplay, sonnet high): reproduce across the builds that shared the :8088 origin (releases 3d9a545-wip, b99eeea-wip ×4, b99eeea), root cause, versioned save + migration chain (never delete: backup key + German notice), one shared init for New Game and Continue, Node regression with captured fixtures, real-input proof in bio-release/v5.1/p0-continue/. The recovery build = the current code with the fix, published as candidate; stable promotion needs the owner's approval.
- Commits: a68bc07 (integration 2), 09a295c (integration 3: Gaussian splats, instructor intents 'wb101:alex', 'bio:speech', audio mix, UI round 2; gate PASSED in a clean worktree). wt-cand is frozen at 09a295c; QA validates 09a295c. Next candidates get their own worktree wt-<sha>.
- Marble v2: job_UR4yWzThJQTMZSqNvW4Kh11A (256 CU) from our 360° WB1 pano (isPano) → scenario-assets/world/wb1-marble-pano-500k.spz. v1 (single view) had an empty east side and floaters. World aligns and crops v2 and fixes the SwiftShader stall (Marble ON blocked >45 s/frame on the VPS: radius clamp, near cull, governor, ?splatn=). Scenario ledger 2,978 used / 2,022 left.
- UI: booth HMI canvas wbBoothHmiCanvas, live Anlagen app, one alarm language wbAlarmView; controller tags AIRFLOW/DP/LIGHT approved (deterministic, synthetic limits). Audio: specialist a3669795474852665 now owns audio.
- 2026-12-10 ~00:05 CHECKPOINT (usage limit). Resume 03:13 UTC (cron a02e068b) by SendMessage to each agent: QA a28770e13febeced2 (queue on frozen wt-cand 09a295c: d1 poses ?splat=0, d2 E2E run 10, d3 Marble after, d4-d6 tablet; P0 jobs first), P0 ac3ac6bf872eac0a5 (save/Continue regression, evidence in bio-release/v5.1/p0-continue/), World a33092b88f2267153 (FIRST: WB1-area hang >45 s/frame even with ?splat=0 — batching/culling/pose; then splat stall fix, Marble v2 align, Garderobe door pivot API), Gameplay a091891758300ee50 (Entrance→PPE flow + Garderobe door as PPE interlock), UI a705621dd45a756c1 (done: booth tags AIRFLOW/DP/LIGHT + equipment record, booth HMI mounted by 3D; next: wait for QA captures), Audio a3669795474852665 (voice default ON check, door sounds on Gameplay's door event, audio-probe via QA), 3D acdd79c0448789963 (Blender-optimised GLBs + booth HMI mount), Fable session "BIO character system in BIO-Fable" (characters; base 09a295c; status /home/bio-dev/bio-release/v5.1/handoff/fable.md).
  Uncommitted in the working tree since 09a295c: UI controller tags + HMI, Audio round 2 (footsteps, door hooks, wbaLineText), World stall work, Gameplay intents follow-ups. Next integration commit = gate in a clean worktree wt-<sha>, then QA; recovery candidate = that commit + P0 fix.
- 2026-12-10 03:5x RESUMED after the reset; all specialists resumed. 433a89f "Slice integration 4" pushed (gate PASSED in the clean worktree wt-433a89f; log bio-release/v5.1/m1/gate-433a89f.txt). QA 09a295c so far: reproducible PASS (27d01ef4…), node floors/walk/interact/clearance PASS, poses P1–P7 ?splat=0 without a hang, E2E run 10 14/14 PASS up to OP2/plate and then timed out (45 min) → run 10b with 120 min; the gate's browser-wb101 timeout is now 120. Lead perf decisions: stalls relative to fe73c3b (FAIL if >1.5× baseline max gap or >5 s), tris ≤900k/view, calls ≤ baseline, F01 ≤150 is a gap line. P0 agent editing sim/game.js, sim/save.js, sim/shell.html (WB sessions: SIM.t stays 0 → HUD 0:00). New tasks: 3D → sim/art-hall-machinery.js (P4 density, ≤40 calls); UI → tablet home launcher plus live trend widget; Gameplay → door interlock + booth HMI raycast; World → splat stall, Marble v2, P5 floor, door pivot API. Recovery candidate = 433a89f + P0 fix → wt-<sha> → QA sign-off → candidate preview → owner approval for stable.
- Next actions (priority order):
  1. QA sign-off of candidate 3ff03ed (or a newer integration commit) → `BIO_BUILD_ROOT=<clean worktree> node tools/preview/publish.js --candidate --qualified=<file>`.
  2. World: F01 draw calls (P2 939, P3 1,464, P4 2,077 → ≤150), Marble visibly rendered in WB1 with status, closed WB1 room; three.js MIT row for vendor/*.js.
  3. UI: tablet with Aufgaben, Batch Record, Auftrag, Abweichungen, Proben, Handbuch, Anlagen (+Einwaage), persistence, no clipping; legacy menus/radio/modals rebuilt; F12; gate `science` currently FAILS from an uncommitted sim/ui.js / sim/game.js edit (fix before the next integration commit).
  4. Characters: MPFB CC0 Alex (royal blue, helmet, glasses, tape), retarget, foot IK in game, operators green/yellow; faces if MPFB can bake expressions.
  5. Gameplay: E2E guided through result, exam, resume (runs via QA); movement fix verification.
  6. 3D: WB-101 machinery verified in P6; terminal face single source (UI's wbTerminalCanvas).
- Owner inputs pending: Mixamo downloads (list in the lead's last report; inbox /home/bio-dev/bio-release/v5.1/inbox/mixamo/); Alex WB-101 voice (26 lines, approved voice not available via Scenario).

## Next actions
1. Finish M0: browser baseline, real WB1 playthrough + screenshots + timings, tracker, issue.
2. M1: `sim/wb101.js` controller (pure logic, oracle cases ported to Node tests) → station rows, HMI terminal, 3D bindings, Batch Record, Alex, guided/exam, save/resume → real-input E2E.
