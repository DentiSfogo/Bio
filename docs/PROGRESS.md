# Progress — BIO V5.1 (updated 2026-12-09, lead session)

Branch `bio/professional-v5.1` · baseline `fe73c3b` (= commit deployed on the stable site) · tracker `docs/acceptance.json` · credits `bio-ops/CREDITS.md`.
Evidence: text in `bio-ops/evidence/<milestone>/`, binaries (screenshots, logs, caches) in `/home/bio-dev/bio-release/v5.1/`.

## 2026-12-11 ~16:30 UTC — owner freeze (8 % usage left): four priorities, state on bio/integration (wt-int)
1. **Whiteout (owner screenshot /tmp/bio-whiteout.jpeg, Mac Safari, 514fef6: HUD clean, 3D washed white, glow bleeding off the yellow railings).**
   - Root cause (code, not yet GPU-confirmed): sim/gfx.js post stack. On r187 the bloom reads LINEAR HalfFloat colour before exposure and tone mapping, but its threshold .93 was tuned for r128 sRGB 8-bit. Lit surfaces pass it, so the whole frame blooms.
   - Never seen in QA: postPref() is off under navigator.webdriver, so every automated browser skipped the stack.
   - Fix: bloom OFF by default (`?bloom=1` opts in); OutputPass + FXAA stay. regression-post-bloom (fails 4 checks on the old gfx.js).
   - Defence in depth: sim/gfx-guard.js watchdog (luma sampling → report → repair → compatibility mode; `?gfx=safe` / `?gfx=normal`); serve.js POST /int|r187/gfxreport → `<BASE>/gfx/<ch>.jsonl`. Commit cc73c48.
   - Evidence pending: bright-probe `?post=1&bloom=1` vs `?post=1` → /home/bio-dev/bio-release/v5.1/whiteout/. Owner Mac confirmation needed.
   - Lesson: any real-user-only render path (`!navigator.webdriver`) needs a forced QA run (`?post=1`).
2. **Ceiling lights:** given to Fable (art-rooms.js LED panels + additive halos; validate with `?post=1`). Waiting for their SHA.
3. **Exam acceleration:**
   - WB-101: controller rate 1/2/5/10× (6216b11, regression-wb101-rate 15); Experience UX px-rate (35e59e5, 5f76840).
   - Plant (reactor): the existing ffw "Vorspulen" is now offered in exam as "Wartezeit überspringen" (Experience 5f76840). Inertisierung (IDR1/D1/E1/I1) was already skippable.
   - FFWPROC now also covers the Einfüllung/transfer waits IDR3, IDR4, IDR13, C2, D3. Tolerance fills IDR2 and B5 stay manual (a 1-min step overshoots).
4. **NPC avatars:** Fable 3bee1ee (Rocketbox family, 6 GLBs) merged (efa2912). Not yet browser-verified on /int/.
- Multiplayer frozen. Open: coopwb tuta stall (diag trace b3a5736 ready), WebKit probe PPE walk.
- **16:01 UTC: /int/ = abbd4bd** (release 20261211T160107-abbd4bd; build.json verified; 54 asset refs all 200; boot-visible PASS WebKit 5.4 s / Chromium 15.1 s on staging; campus result ok from 802175a, no world change since). Contents:
  - bloom off (whiteout + ceiling glow);
  - gfx watchdog/reports;
  - WB-101 rate + plant exam skip (Inertisierung, Einfüllung);
  - Rocketbox NPCs;
  - Experience 656b95a + abbd4bd: s.how exact procedure on all 69 rows ("Anweisung" on the step card and in the printed Batch Record; N₂ = inertised O₂ ≤ 1 %/5 %, ≤ 0.5 bar(g), H₂ zu) and ver:1 on EVERY row. OP2 verifies consecutive rows without a walk when within 7 m.
- Ceiling lights: Fable reproduced the owner's picture with ?post=1 on 7e9034a (fable/ceil/b); with bloom off (41fecd9) 13 views are clean (fable/ceil/c). No ceiling code change needed. 41fecd9 (tools) merged.
- NOT RUN / unverified:
  - owner Mac Safari on abbd4bd (the decisive check);
  - bright-probe before/after numbers (cancelled for the publish; Fable's frames stand in);
  - stairs ×10 transitions under post=1;
  - NPC draw-call cost;
  - plant exam skip and the ver-everywhere flow in a real browser (Node only);
  - WB-101 full route e2e.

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
- 2026-12-10 08:15 RECOVERY CANDIDATE 2cd669e "Slice integration 5" pushed; gate PASSED in clean wt /tmp/claude-1003/s/023881550824/scratchpad/wt-2cd669e (log bio-release/v5.1/m1/gate-2cd669e.txt), built meta "2cd669e 2026-12-10 08:11 UTC". P0 root cause: WB-101 saves (GM.mis='wb101') crash fe73c3b gmResume→updateUI and the unguarded frame loop; fixed by sim/save.js (schema v2, migration, byte-exact backups, quarantine, German notice), shared gmEnterPlay, a frame loop that survives exceptions. Evidence bio-release/v5.1/p0-continue/{verify-final,verify-final2,verify-fallback}. QA a28770e13febeced2 runs the trimmed recovery queue → qa-signoff-2cd669e.md → candidate preview → owner approval for stable.
  OWNER DIRECTIVE 2026-12-10 ~08:10 (token efficiency): max 2–3 concurrent subagents; Sonnet for routine work, Opus/Fable for complex or critical decisions; targeted reads only (offset/limit, grep, diff --stat); logs on disk with short summaries; no redundant audits or reports; no new architecture; no purchases. Session crons removed (87399efe; a02e068b had already fired); rely on native continuation. CPU (VPS) validation = functional + reproducible + structural perf (calls ≤ baseline, tris ≤ 900k/view, no stall > 5 s, no errors); GPU perf and look = owner's Mac. SwiftShader frame time is info only. Project MCP: there is no .mcp.json; the ElevenLabs/Tripo/Lucid/Exa/Superpowers plugins are already disabled in .claude/settings.local.json (takes effect at the next session); account-level claude.ai connectors can only be turned off by the owner (/mcp), since editing ~/.claude.json is global config.
  ElevenLabs: 6 entrance lines, 354 credits, 435 left. Scenario: Alex body pilot (Fable) 187 CU, period total 3,165 of 5,000.
  Next: (1) QA sign-off 2cd669e → publish candidate → owner approval; (2) Fable character SHA → merge (gate entries chars2 + wb101-instructor, LICENSE line) → next candidate; (3) World (rate-limited until 08:10) resumes only if QA finds a structural perf or visual FAIL.
- 2026-12-10 08:2x OWNER ART CORRECTION: Marble = exterior campus world (buildings, infrastructure, depth), not a cropped wall overlay in WB-101; interiors = optimised 3D + PBR + lighting (docs/ART_DIRECTION.md, new section). Evaluate after the recovery candidate; no Scenario spend before the owner reviews the proposed exterior reference. Plan: (a) after 2cd669e qualifies, WB1 splat default OFF (opt-in ?splat=1); (b) prepare an exterior reference proposal at 0 CU (where the campus is visible: entrance approach, hall windows and gates; scope, splat budget, hybrid colliders) for the owner to review.
- 2026-12-10 08:3x OWNERSHIP: the owner had Fable create a dedicated "Principal Experience Designer / Technical Artist / Senior UI/UX Engineer" agent (Sonnet high, branch bio/ux-tablet-os, base 68bd98e; P0 Tablet OS, then P1 interior realism via World/3D). Lead handed it exclusively: sim/tablet-os.js/.css, sim/wb101-ui.js, sim/wb101.css, sim/bio-ui.js, the tablet/dock parts of coach.js, ux.js and hud.js, regression-tablet-* and regression-wb101-hmi. Lead's UI specialist a705621dd45a756c1 is parked (no further tablet work). SHAs come in through Fable. Active lead subagents: QA, World (splat default OFF + exterior proposal at 0 CU), Gameplay (walk stuck at −12.45/0.5, ?pose hang).
- 2026-12-10 08:35 OWNER DIRECTIVE "Autonomous premium product quality" approved in full (owner: "approvo tutto con questo"). Summary: autonomous creative and technical decisions; exterior campus via a reference-driven Marble workflow (max 512 CU combined, dry-run first, one world unless there is a demonstrated defect; arrival outside → badge → natural transition inside; real 3D for walkables and colliders; Spark PoC isolated; interior splat stays off); premium interiors (GMP panels, epoxy, ceilings, lighting, AO and baking, PBR, Poly Haven first); machinery review (modular parts, pivots, colliders, state-driven); one industrial Tablet OS and UX ecosystem; characters via Fable; per-milestone delivery = candidate build + matching-camera before/after + gameplay evidence + regressions + GPU check on the Mac when required + credits. Recovery candidate stays isolated until QA is complete; no stable promotion without the owner.
  Ownership: Fable = exterior campus (new files sim/campus-world.js, assets/world/*, tools/world/*) and characters; lead World a33092b88f2267153 = interior premium pass (art-rooms.js, gfx.js, wb101-world.js); lead Experience a2365e2964e17e3ac (Opus xhigh) = tablet, cards, UI, HMI; lead Industrial 3D acdd79c0448789963 = machinery review (after QA frees a slot; max 3 concurrent lead subagents); QA a28770e13febeced2 = candidate 1680c6c.
- 2026-12-10 08:40 OWNER: incremental deployments to the public preview :8088 explicitly authorised ("development demo, not a certified production release"; no approval requests, no extra ports/tunnels/infrastructure). Live: 20261210T084046-1680c6c-wip (WORK IN PROGRESS banner with build SHA + update time; QA continues internally on frozen wt-1680c6c). Flow per integrated improvement: commit -> gate in a clean worktree wt-<sha> -> node build.js -> `BIO_BUILD_ROOT=<wt> node tools/preview/publish.js --wip="<date + owner words>"` (sanitizer, script parse, atomic swap, HTTP smoke, automatic rollback; self-tested). serve.js now also serves assets/characters (the new characters were 404 before). Private review mode on 127.0.0.1:8089: `--candidate --review=...` (UNQUALIFIED banner, never promotable). Qualified releases keep `--candidate --qualified` + `--promote --owner-approved`.
- 2026-12-10 08:3x Scenario: reactor reference sheet job_rsayrvFBGtqoHBV2jJcNEo2m 56 CU; Opus 5.5 3D high reactor with 4 views job_EawxtguxLZtr9votJxUDd8uQ 400 CU (dry-runs: Opus high + images 400, Astra high + images 950). Fable: Marble/World Labs API shuts down 2027-01-08 (research-marble-spark.md); Spark needs three >= r179, PoC only.
- 2026-12-10 08:50 OWNER P0 "Simplify and stabilize gameplay" (freezes, broken poses, floor penetration, unreliable animations): stop adding complexity, simplify what exists, no architecture rebuild, verified fixes deployed incrementally to :8088. Split:
  - Fable: characters (idle/walk/talk/point only, unstable IK, gestures, root motion and blending OFF, feet grounded, deterministic instructor, Alex never blocks, invalid-position recovery);
  - Gameplay a091891758300ee50: player collision/nav audit, floor clamp + depenetration, auto + manual "Position zurücksetzen", player ignores NPCs, no step can deadlock;
  - World a33092b88f2267153: interiors PAUSED, now JS long tasks/freezes (precompile, batching rebuilds, lazy GLB decode, per-frame allocs, DOM writes);
  - Experience a2365e2964e17e3ac: finish current slice + input-trap audit, then park;
  - QA a28770e13febeced2: after the 1680c6c queue, p0-baseline-1680c6c.md (3 real-input runs; long tasks, stuck, below-floor, pose, blocked steps).
  Reactor GLB (job_EawxtguxLZtr9votJxUDd8uQ) integration waits until P0 is closed; campus waits except the time-critical Marble generation.
- 2026-12-10 13:1x LEAD SESSION (owner brief "Principal Game Engineer & Technical Director", goal: verified slice, P0 fixes, three.js milestone; checkpoint after 20 turns).
  - Recovered and committed the Experience dirty tree (ec6df6d: P0 input safety, card anatomy v2, solid HUD chrome) and Fable's perf overlay 23f95a6 → 749d4de; gate check `perf-overlay` + perf-profile STAIRS guard (82e174a, pushed). Gate --no-browser PASSED (52 PASS) in clean wt scratchpad/wt-82e174a (log bio-release/v5.1/lead/gate-82e174a.txt).
  - Measured (45c01cc p0-baseline run1): JS per frame 2–9 ms update + 10–15 ms submit; the rest is SwiftShader raster (GAP class) → the VPS cannot reproduce a GPU freeze; badge freeze investigated with tools/qa/badge-probe.js (GL programs/textures before/after the badge, ?perf=1). Blocker: talk-alex focus null (Alex hotspot never focusable), "NPC.trainer absent".
  - Running: Gameplay (talk-alex + stuck spots, commits "P0 gameplay slice 3"), Engine (three.js M-T1 in /home/bio-dev/BIO-three-modern, branch bio/three-modern, doc docs/THREE-MODERNIZATION.md). Fable informed of ownership + base 82e174a.
  - 14:xx QA efficiency directive (owner): one browser queue per candidate = tools/qa/candidate-queue.sh <wt> <label> (8b831c8; gate browser checks + tools/qa/ux-capture.js + p0-baseline), screenshots reviewed with vision. Cancelled only the lead's own redundant jobs.
  - 82e174a NOT deployed: browser-p0 34/8 FAIL (valve V-3021 grasp ×5, dock tablet toggle, 2 CDP timeouts) + browser-tablet-focus FAIL (Batch Record navigation). UI agent fixing; baseline browser-p0 on 45c01cc queued (bio-release/v5.1/lead/browser-45c01cc-browser-p0.txt) to classify regression vs pre-existing.
  - Badge freeze measured (82e174a badge-probe run 2): 0 new programs/textures, no SCRIPT/LOAD hitch; fps 4.5 → 1.1 after the door opens → render load of the Garderobe (needs calls/tris per view + Mac check). d511b19: KPI board moved west (it hid the Garderobe door + reader).
  - Vision review open items (UI): tablet home = BR summary instead of a labelled launcher (target T7), unlabeled 10-icon dock, tablet clips the objective + PSA chip, Alex subtitle covers the minimap, HUD 0:00 in Fable's recording. Stuck spot (17.3, 14.2) Garderobe during PPE (gameplay).
  - Fable chain to merge after rec/p1 + kit/k1 vision review: bio/fable-boost up to 7e0864d (state machine, easing, art-kit, pointing/helmet/fingers fixes; pose sheet v2 approved). Exterior 512 CU cap is used up (two Marble worlds).
  - 15:1x LIVE :8088 = c8c71b2 (releases 072a094 → bbce111 → c8c71b2, each: clean-worktree gate PASSED, publish smoke PASS, public build.json verified, branch pushed). Contains: recovered reactor (61749b4), Fable character chain up to 0554e36 (uneven-dt frozen-pose fix), perf.js controller, KPI board move, Experience UI pass, perf overlay.
  - OWNER P0 (Mac M5 Pro): severe freezes with gfx=low&post=0&splat=0, also with chars=legacy. Boot CPU profile 072a094 (bio-release/v5.1/perf/p0-072a094): getProgramInfoLog 66.6 % + getShaderInfoLog 9.2 % + texImage2D 12.6 % → c8c71b2 sets checkShaderErrors=false (?shaderdebug=1) and perfdiag lists shaderPrograms.compiledDuringPlay. Waiting for the owner's ?perf=1 report (P). Isolation matrix: &merge=0, &cull=0, &hallmx=0&warm=0, &chars=legacy. Fable: gfx item 3 (mrgWatch) + item 2 (Frustum) only; animation work frozen; NPC Blender job postponed.
  - THREE M-T1 DONE (isolated, not deployed): bio/three-modern b246a16 in /home/bio-dev/BIO-three-modern — three 0.187.0 pinned (package-lock), esbuild IIFE vendor/three-modern.js, ColorManagement off (legacy look), light ×π compensation, OutputPass chain; gate PASSED; title → play 0 page errors (SwiftShader). Blockers before deploy: draw calls 1079 vs 434 and programs 91 vs 61 at hall-center (merge/cull not settled or regression), post chain untested (?post=1 on GPU), index-cdn needs vendor file. Doc docs/THREE-MODERNIZATION.md (in that branch).
  - Seen in captures (both r128 and r187): LMRA card auto-opens on entering production (corp.js cpTick) and covers the view → gameplay fix (door hotspot instead). HUD clock 0:00 in diagnostic sessions → check in real-input captures.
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

## Fable — characters, technical art, exterior world (2026-12-10, branch bio/fable-boost)
Full detail and evidence paths: `/home/bio-dev/bio-release/v5.1/handoff/fable.md` (section "Update 2026-12-10 (P0 characters, technical art, exterior world)").
- Characters P0: default animation is one small cached state machine (`csSimple`, sim/chars.js): idle, walk (3 speeds), talk, listen, point, captured turns on the spot. One clipAction per state for the character's lifetime, standard crossfades, never uncached; the mover owns position and heading; IK, gesture layers and arm targeting are off by default. Walk starts and stops are eased (shown body lags the mover by 0.15 s). Instructor is quiet while the trainee reads the tablet or works a machine. Checks: regression-chars2-stable 16 OK, regression-wb101-instructor 7 ok, regression-chars2 14 ok / 1 known FAIL (walk_fast contact metadata, planner only).
- Technical art: procedural PBR material kit (`tools/env/make_textures.py` -> `assets/env`, 245 kB), `sim/art-kit.js` (shared materials upgraded in place, one baked ground contact-shadow layer, `?kit=0` off), `sim/test/regression-art-kit.js` 7 OK. Decision: per-mesh plain materials stay untouched by default because gfx.js batches by material signature; `?kit=all` needs texture identity in `mrgMatSig` (lead).
- Exterior world: every generated world asset archived with hashes (`tools/world/archive.py`, 12 files, verify 0 FAIL; Marble ends 2027-01-08), campus validator (`tools/world/validate.py`, 6 PASS), opt-in runtime `sim/campus-world.js` (`?campus=1`, builds with `BIO_CAMPUS=1`). CORRECTION (lead, verified in Scenario usage): the two archived Marble worlds are INTERIOR WB1 worlds made before the 512 CU exterior budget was approved, so that budget is UNSPENT; no exterior world has been generated. Before any exterior job: campus reference image at 0 CU (from campus.glb), dry-run quote, lead's approval. Hy World skybox-to-splat dry-run 380–1,220 CU, not requested.
- Lesson: never run `node build.js` while a capture is running (the harness reads index.html from disk). Asset checks that need no browser (`tools/qa/pose-sheet.js`) save lock time: the queue behind `v51-browser.lock` was 20–40 min today.
- Next (Fable): operators and technician on character system 2 (Rocketbox variants, male clip library, Blender under the lock, 0 CU); modular hall pieces after the first kit frames; campus arrival walk needs the lead (shell openings, collision, flow).

### Fable update 2026-12-10 afternoon (characters closed, renderer items 3 + 2)
- **Characters (closed after rec/p3):** real-browser take `fable/rec/p2` on 072a094 showed a 0.8 s glide in a frozen standing pose at the walk start. Cause (reproduced in Node): a walk order in the frame in which three's mixer had just disabled the fading walk action left every weight at 0; needs uneven frame times. Fix `0554e36` (merged by the lead, live as bbce111): the blend is kept as plain weights in `csAnimStep` (no crossFadeFrom / fade schedule; sum is 1 by construction; a state at weight 0 is off the mixer), she stands while explaining (one turn to the trainee, then only the head follows), a pose that is not finite falls back to idle (`csBadPose`). `regression-chars2-stable` 20 OK (825 walk orders at every frame offset at even and uneven frame times; red on 072a094). Known and left: walk -> idle from mid-stride slides the feet about 30 cm in 0.25 s (no stop clip). Far characters: invisible or > 60 m not animated, 28–60 m mixer only; no frame skipping (0.1 ms a frame measured, nothing to gain).
- **Lesson:** even-dt regressions do not find timing bugs; every state-machine check now also runs at uneven frame times. Browser captures run from a frozen worktree copy (scratchpad `wt-cap`), never from the working tree, so development and the queue do not block each other.
- **Renderer (sim/gfx.js is Fable's since the performance directive):** `7501711` item 3 — the batch watcher looks only at what was reported (visible accessor on members and ancestors, three's `removed` event, `mrgDirty(o)`), at batches drawn in the last frame, and at 1/30 of all members per frame; `?mrgw=all` = old scan. `678401c` item 2 — portal / small-detail tests only for the game camera (scene.onBeforeRender / onAfterRender), not in the shadow pass (`?shcull=1` = old), zone follows a turn in place. Node: `regression-gfx-watch` 7 OK, `regression-gfx-cull` 8 OK; gate PASSED on d2e7632. Browser A/B: NOT RUN yet (`tools/qa/gfx-probe.js <out> <variant>`, ≤ 5 min per variant, results in `fable/gfx/w1/gfx-probe.json`).
- **Next (Fable):** item 4 (castShadow defaults in scene.js, measured against `?shcull=1`), reactor variants from `assets/src/reactor.blend` (one GLB per SHA with same-camera renders), environment kit pass, campus reference image at 0 CU. NPC Blender job (recipe `op2`) postponed by the lead. Asset-inventory lines for the paid character pilots still open.
- **Machinery (48f4afe):** reactor variants `assets/machinery/reactor-hy1.glb` (25,758 tris) and `reactor-gl.glb` (R1–R3, 29,754 tris) built by `tools/pipeline/reactor/build-variants.js` from the recovered paid `assets/props/reactor.glb` at the simulator's sizes, 0 CU, no Blender. 26 part names + pivots kept (rxBind drives them), `anchor_*` pipe anchors, `support_lug_1..4` (platform mount, alternative to legs), `tagplate_<TAG>`, `extras.clip` / `extras.internal`. `regression-reactor-variants` 14 OK. Not embedded in the build and not loaded in the game yet (lead's integration). Pictures: `bio-release/v5.1/fable/reactor/*.png` (CPU renderer `tools/qa/glb-render.js`; shape and material assignment only).
- **Paid character pilots (docs/ASSET-INVENTORY.md lines 35–49), Fable's decision per line** — basis: the inventory's structure data and the owner's directive of 2026-12-10 (minimal calm set, no exaggerated gestures, no further animation work); the files were not re-inspected for this decision and all stay archived under `bio-release/`:
  - Uthana walk / idle / explain (3 × 124 CU): REJECTED for the shipped baseline. Different skeleton (68 joints, 616-tri proxy) from the Rocketbox rig (54 bones); using them needs a retarget pipeline plus a new validation round, and the captured Rocketbox library already covers idle, walk and talk.
  - Cartwheel "point at label" (72 CU): REJECTED. Replaced by the authored pointing clip (bent elbow, chest height, verified in `regression-chars2-stable`); the take is bound to the retired Alex skeleton (66 joints).
  - Meshy "agree / approve" (32 CU): REJECTED. An emphatic gesture outside the minimal set the owner asked for.
  - Tripo Alex body mesh (130 CU): REJECTED as a character (59,760 tris, no usable rig / face / hands; superseded by the hybrid Rocketbox Alex, 27,816 tris, rigged, correct PPE). The gpt-image-2 turnaround (57 CU) stays INTEGRATED as the look reference.
- **Exterior campus, reference image at 0 CU:** `bio-release/v5.1/fable/campus/campus-reference.png` — the six viewpoints of `assets/world/campus.json` (aerial, forecourt, gate, dock, hall east, tank farm) drawn from `assets/world/campus.glb` (13,614 tris, 953 KB) by `tools/qa/glb-render.js --cams=assets/world/campus.json` (CPU, textures through ffmpeg). First picture of the campus at all; the in-game module (`sim/campus-world.js`, `?campus=1`, build with `BIO_CAMPUS=1`) is still NOT RUN in a browser. Fable's recommendation: no exterior spend now (512 CU stay unspent); the dry-run quotes on file (hunyuan-world skybox-to-splat 380 CU with trajectory options off, 1,220 CU default) only become relevant once the three.js milestone allows Spark.

## Lead — P0 engineering recovery (owner directive 2026-12-10 evening; owner Mac playtest of c8c71b2)
Owner data (Safari, M5 Pro): badge reader E freezes (GAP 4216 ms at x 5.39 z 3.04, 938 ms at the reader, fieldTick 577 ms, RENDER 450 ms), stairs hard,
white screen once, first floor 846 calls / 736k tris. Order: badge freeze → white screen → stairs → stalls → doors/floors; then P1 pacing, then integration.
- d8dd956 **shader link + pipeline priming** (perf.js): r128 links lazily on the first draw (WebGLProgram.getUniforms); with checkShaderErrors off (c8c71b2) nothing
  forced the link at warm-up, so every newly visible room paid its links in one frame. gfxWarm now links every program and, at 'first-frame'/'start', draws every
  mesh once into a 1x1 scissor (hidden shown, culling off, shadow pass). `?prime=0` A/B. Report (P): `prime`. Regression gfx-prime. LIVE as b5302e8 (16:25 UTC).
  CONFIRMED in code, NOT yet confirmed on the Mac: needs the owner's `?perf=1` report on b5302e8+ (badge + hall + stairs, P copies it).
- 19a3c98 **white screen**: webglcontextlost notice + re-prime on restore, reload offer after 8 s (gmSave first), render watchdog during play (3 s without render),
  error/rejection log (report: `faults`). Regression fault. Root cause of the owner's white screen NOT proven (candidates: context loss after a long GPU stall; a
  frame0 exception swallowed by gmFrameFault every frame).
- db0b876 **stairs**: entry trigger |x-centre| ≤ 0.55 m vs collider 0.62+0.3 and landings only 0.7 m deep → stood still 21-25 s with W held 0.6 m off-centre;
  climb used world-z only (53 % pace looking 60° aside). Now entry up to 0.9 m, nearest flight wins, full pace within ~70°. Regression stairs (20 cycles/flight).
- Tools: badge-probe `--q <query>` (A/B) + shader link counter (`links`), `--cpu` (CDP profile E-press → +4 s, `cpuTop`); tools/qa/floor-calls.js (calls/tris/top per floor view).
- Queue: c b5302e8 (prime0 vs prime badge probes + 5 targeted checks) → `/home/bio-dev/bio-release/v5.1/queue/cb5302e8/`; c3742872 (smoke → publish → badge --cpu → floor calls)
  → `/home/bio-dev/bio-release/v5.1/queue/c3742872/`.
- Merged today: Fable gfx items 3+2 (d2e7632), reactor variants (48f4afe), pump + pipe kit (c8d9183); reactor GLB mount opt-in `?rxglb=1` (3be8ee2, 11-13 draws/reactor;
  preview server must serve assets/machinery/ before the flag works there). Gate checks added: gfx-watch, gfx-cull, p0-ui, reactor-variants, machinery-kit, reactor-mount, gfx-prime, fault, stairs.
- Next (in order): read cpuTop of the badge press (fieldTick 577 ms source) and fix it; first-floor draw calls from floor-calls.json; owner Mac report; doors/floor transitions;
  browser-p0 remaining FAILs (wb1-criteria #pu-com). AFTER P0 (owner 2026-12-10): assess authoritative multiplayer state, persistent profiles, shared checkpoints,
  reconnection (evaluate Colyseus, reuse the single-authority sim state + wbSnap/wbCmd command path), coordinate interfaces with the Experience team; no engine rewrite.
- Evening update (lead, browser evidence on the VPS, SwiftShader = CPU only):
  - 1b4c27e warm + prime at world build (title never calls worldPre → gfx.js warm-up ran 5-15 s into play, compile 6.5 s in play, 'start' pass dropped).
  - 3de88a6 **constant light set**: WB-101 booth SpotLight created at build (scene child, intensity 0); before it was added at game start → every lit
    program recompiled (title 45 → play 97 programs). Rule (also sent to Fable): never add/remove/hide a light at runtime, change intensity only.
  - a34a14f characters prime after csApply. Result: program links in play 62 (4.2-6.3 s CPU) → 11-13 at start (129-174 ms); 46-58 at load.
  - 07d6bd4 **fix of my own false 'Darstellung angehalten' notice** (render hook was never installed: R3D does not exist when perf.js loads; any > 1 s gap
    armed the watchdog). Was live in 3742872 and a34a14f; fixed + deployed 18:36 UTC. Regression fault covers the load order.
  - 5805e82 **guidance trail goal cache**: CPU profile of the real badge press: 2.3 s collide < navClear < navAstar under navTick → navFind → hsSpot (A* per
    candidate spot on every 0.6 m replan while the waypoint was behind the locked door). Regression nav-cache (old: 20 searches / 40 A* per 20 replans).
  - badge-probe: turn fix ported from p0-baseline (look drag must start on the canvas); 17.3 x stalls were the probe walking into the east wall.
  - First floor (floor-calls.json c3742872): main pass 811-883, shadow pass ~735 on refresh frames → Fable item 4A static fp shadow map 35b8c3d merged (68ac229).
  - P1 noted: without pointer lock a look drag that starts on a hotspot marker does not turn the view.
- 19:14 UTC LIVE d4637b1 (smoke clean). Badge CPU profile (cpu-d4637b1): collide/navAstar gone from the top (was 2.3-2.5 s); start, badge, PPE pass with real input.
  OPEN next: (1) 6 program links (2.4 s CPU) while walking to the WB1 hood → find the late materials (PRIMEDBG.keys diff at that phase);
  (2) talk-alex: focus null at the booth (probe or game); (3) owner approval pending to restart the :8088 server (Fable campus 8097385 needs the new
  routes; not merged until Fable's numbers); (4) first-floor main pass ~835-893 calls (Fable item 4B + operator mesh merge); (5) owner Mac ?perf=1 report;
  (6) post-P0: multiplayer assessment (Colyseus) with the Experience team.
- 2026-12-11 00:16 UTC LIVE **9f87d86** (smoke clean, build.json verified). Since d4637b1:
  - a57588d Fable campus merged (lazy assets/world/campus.glb, fetched only when /health advertises assets=world → currently OFF on :8088 until
    tools/preview/serve.js is installed into /home/bio-dev/bio-preview/bin and the server restarted: owner approval pending). Inside cost A/B
    (floor-calls with frame wait): on vs off within ±15 calls per view.
  - floor-calls.js waits for 3 new frames per pose (fixed sleeps read stale frames at 1-2 FPS: the "+587 calls" was an artefact).
  - 9f87d86 **WB-101 booth hitch**: Alex's v2 model is attached in play (in view) → 6 skinned programs compiled there (2.3 s SwiftShader). Now
    character sources are compiled inside the world scene right after parsing (under the title; perf.js hooks csLoadChar before chars.js csLoad),
    priming also calls R3D.compile, fresh csAttach forces a draw. Booth arrival: 6 new programs → 0 (browser, teleport = measurement only).
    0150613 (PPE gear avatars primed) stays: harmless, covers later gear swaps.
  - Experience team (bio/experience a067b0d, ?px=1, not merged): co-op contract docs/COOP-CONTRACT.md; their SSE reference room server as a dev tool
    is OK; second-person actor in sim/wb101.js is the lead's job after P0.
  OPEN: talk-alex probe step (focus null near Alex), browser FAILs (wb1-criteria #pu-com, menu-visual, tablet-focus), owner Mac ?perf=1 report,
  30 badge / 20 stair browser cycles (Chromium + WebKit), three.js modernization milestone (not started), Fable item 4B + operator mesh merge.
- 2026-12-11 01:52 UTC LIVE **a49edaf** (smoke clean, build.json verified). Browser checks on this line (SwiftShader, real input):
  browser-p0 PASS 42/0 · browser-menu-visual PASS · browser-tablet-focus PASS · badge-probe start/badge/PPE/talk-alex ok (alex3-9f87d86).
  Fixes: tablet put-away handle inside the viewport (4309335), tablet bar on 390 px phones (a49edaf), stale tests (LMRA door post,
  illustration per Academy tile, moving Alex target), badge-probe --until. Lesson: badge-probe self-locks unless BIO_V51_LOCKED=1 —
  wrapping it in flock without that flag deadlocks until the timeout.
  OPEN browser-wb1-criteria: '#pu-com hit target' — the WB1 panel still shows "Zweitkontrolle angefragt 0/4" after PLANTDBG reports
  canCommission; likely two state sources (plant.js record vs WB-101 controller view) → integration bug, not a test issue. Next for the lead.
  THREE: bio/three-modern 2a808f6 (not pushed/deployed): merged v5.1 (4523967), r187 API fixes (updateRange, colorSpace), draw calls equal
  to r128 within ~1 % (old 1063 vs 387 = stale frames); programs 67 → 140 explained (r187 'opaque' key flag + two-pass DoubleSide),
  forceSinglePass accessor → 130. Remaining before deploy: owner-Mac visual + boot-time check, p0/hitch browser runs on r187.
- 2026-12-11 02:18 UTC LIVE **b5dd64a** (smoke clean, build.json verified). browser-wb1-criteria PASS after fix: the open equipment panel
  was refreshed only from updateUI; the simulated colleague's second check completes in the background → panel stale, commission disabled.
  Now a 4 Hz (frame time) signature check from worldPost (regression plant-refresh). All four previously failing browser checks now PASS on
  this line: browser-p0 42/0, menu-visual, tablet-focus, wb1-criteria.
  Waiting on owner: Mac ?perf=1 report (badge, hall, stairs) on b5dd64a; approval to install tools/preview/serve.js into
  /home/bio-dev/bio-preview/bin + restart :8088 (campus routes); r187 visual/boot check on the Mac (branch not deployed).
  Next (lead): 30 badge / 20 stair browser cycles (Chromium; WebKit runner not set up), multiplayer assessment (Colyseus vs Experience
  team's SSE reference, docs/COOP-CONTRACT.md) once the Mac confirms P0, second-person actor in sim/wb101.js.
- 2026-12-11 02:45 UTC owner regression scenarios on b5dd64a (Chromium/SwiftShader, real input): stairs 20/20 cycles, 0 stand-stills,
  longest flight 3.0 s game time; badge 30 presses: state kept, 0 errors (hitch not resolvable on SwiftShader, Mac needed). WebKit: NOT RUN
  (no WebKit runner on the VPS). Multiplayer assessment: docs/MULTIPLAYER-ASSESSMENT.md (387e1c0), sent to Experience.
- 2026-12-11 02:43 UTC **39399fc live** (published 20261211T024317-39399fc-wip, /build.json verified). P0 HUD: updateUI threw on every frame
  ('frame TypeError E[e][k]') because tablet-os.js used data-on="1" as a flag on #tos-unstuck; ui.js binds every [data-on] as Entity|key.
  Flag renamed data-wired; static regression sim/test/regression-dataon.js (gate data-on, fails on old code). Found by the first WebKit run.
  WebKit on the VPS: Playwright webkit-2395 (WPE, headless) + 13 user-local noble libs unpacked to ~/.local/webkit-libs/root (no root),
  launcher ~/.local/webkit-libs/bin/wk_run.sh (the bundled wrapper overwrites LD_LIBRARY_PATH). tools/qa/webkit-smoke.js on live 39399fc:
  0 console/page errors, WebGL 2.0, start 9 s, real W moved 2.07 m (queue/c39399fc/webkit.json). Not Safari; Mac check still owner's.
- 2026-12-11 03:15 UTC owner regression scenarios, **Chromium AND WebKit** (Playwright WPE, not Safari), clean worktree 6663f95 (game code =
  live 39399fc), real input, raw logs queue/c6663f95/:
  stairs 20 up+down cycles flight 1: Chromium 20/20, longest 2.8 s game time; WebKit 20/20, longest 4.1 s; 0 stand-stills > 5 s, 0 page errors.
  badge 30 E presses after badging: Chromium + WebKit 30/30, badge state kept, 0 page errors. Focus during the repeats = npc:trainer
  (Alex walks up after the badge; the reader hides once badged by design), so every press opened and closed "Alex · Ausbilderin
  (simuliert)" = 30 instructor open/close cycles. Two-frame time: Chromium median 1.0-1.3 s (SwiftShader), WebKit median 308 ms /
  max 767 ms. Correction: the earlier 02:30 stair run served the main checkout's index.html (rebuilt at 02:40), its build is unknown;
  the 6663f95 run supersedes it.
- 2026-12-11 09:20 UTC owner/CTO direction: ONE cumulative release on r187 (no fragmented builds; stable = rollback).
  bio/integration (LOCAL branch, worktree scratchpad/wt-int) e7ea802 = r187 a6bc252 + release dc237d8 + Fable 5236c7a + Experience 96d9b4f,
  gate PASSED (91 checks incl. Fable's art-hall/machinery/N1/Z1/T1 and Experience px-*). Published to http://167.233.89.220:8088/int/
  (release 20261211T090711-e7ea802); /r187/ = a6bc252; / = 39399fc (rollback). serve.js on :8088 now has /r187/ and /int/ channels
  (installed 09:0x, backups bin/serve.js.bak-20261211-*). Asset guard: tools/preview/asset-diff.js, enforced by publish.js (734f343);
  int vs stable: 0 removed, changed only campus.glb/json (Fable 0a3ab9a) + voice meta; Alex rbx-alex.glb 17cb0dba10 = stable.
  Boot lifecycle dc237d8 (html.boot, sim/boot.js, real progress, error panel, __boot stage contract shared with Experience).
  perfdiag getParameter fix 13b8393 (2.7-3.2 s "getParameter" in old badge profiles = probe artefact).
  Startup facts: page 26.4 MB, 23.2 MB embedded base64 assets (12.9 GLB, 5.7 octet, 3.1 img, 1.0 snd), br 13.8 MB, Cache-Control no-cache.
  PENDING (queued on lock): /int/ gameplay verify (scratchpad/verify-int.sh -> v5.1/int-e7ea802), r128 vs r187 parity shots
  (scratchpad/parity.sh -> v5.1/parity-e7ea802). Next: startup profile -> externalise embedded assets / progressive world; stall profile
  (badge-probe --stall --warm); owner Safari evidence still needed for acceptance.
  Ledger note: Experience reports the owner told it directly to spend 408 ElevenLabs credits (Lot voice, 23 lines); not authorised via lead.
- 2026-12-11 10:10 UTC (lead) CONTINUOUS INT (owner: every new change/asset onto /int/, proactive, day and night).
  bio/integration (LOCAL, worktree scratchpad/wt-int): 0f281cd live on /int/ = r187 + release + boot fix (dcc6725, both sides: shell.html
  hide rule !important + Experience 388fad8 skin scoped to html.boot) + r187 light parity (74bde73: exact r128 point/spot falloff, PLK=pi)
  + Fable up to a08991e (lab fit-out, Scenario pumps/lab props/cabinets/shower, cable tubes) + Experience up to 3aa59fc (Lot voice, radio,
  boot skin, MP-0 four eyes, MP-1 team-room) + MP-2 team endpoints (0f281cd, tools/preview/team.js; installed on :8088 with rules in
  bin/team/, checkpoint <preview>/team/int.json). Boot fix verified real browser (boot-visible.js, WebKit+Chromium, px on/off, PASS).
  efd345b (startup assets as files, index.html 27.6 -> 10.7 MB, br 13.8 -> 5.9 MB) STAGED on /r187/ (lead only), browser verify queued
  (scratchpad/verify-stage.sh -> v5.1/stage-efd345b); promote to /int/ only after it passes. :8088 serve.js now has props/env routes.
  LESSONS: run publish.js FROM THE BUILD ROOT (BIO_BUILD_ROOT=<wt> and cd <wt>): the v5.1 copy does not copy new asset kinds.
  Tests never had ?px=1: boot overlay bug slipped through -> boot-visible.js samples #boot after ready with px on/off.
  `git cherry-pick` has no -q. Never `pkill -f <pattern>` that matches the own command line.
  Parity r128 vs r187 (v5.1/parity-e7ea802): machine views luma +15% on r187 (fixed by 74bde73, re-shoot queued: scratchpad/parity2.sh),
  KALIBRIERT sticker lost dark background (Fable). Diagonal floor lines = likely shadows of thin overhead meshes (Fable probing).
  Scenario: 4,922 / 5,000 CU, 78 left; TA 1,300 authorisation fully used. Memory: ~3.6 GB free; legacy TEAM 01-03 sessions ~0.8 GB (not ours).
  NEXT: env_warehouse_1k (2.1 MB) via a boot preload step; sounds async; Safari owner evidence; MP-3 (Experience) + 2-browser coop e2e.
- 2026-12-11 10:45 UTC (lead) efd345b staged verify (v5.1/stage-efd345b): boot-visible 4/4 PASS (WebKit+Chromium, px on/off), campus
  Chromium 21 s / WebKit 8 s 0 page errors, startup cold title 14.8 s / playable 10.9 s, warm 19.3 s (= old page's slow frames before the
  reload; assets cached 24 h by ?v= hash, so not Safari evidence). Probe start/badge/PPE/Alex OK; wb101-start-hood FAIL = PROBE GAP:
  E on the hood opens the LMRA card, the probe pressed the first footer button ("Stopp, ich frage") -> fixed 578b727 (press "Freie Bahn").
  asset-diff compares by content (sha256 of bytes, aa5750b): embedded->file is no change.
  bio/integration c5abb5c = + Fable 34176bf (transmission glass removed: hall-aisle 1683 -> 880 calls, +45 vs no props, +0 programs)
  + Experience ca67911/4d2b424 (WB-101 team bridge, alive(), coopwb e2e) + MP-3 page UI 840f82e (team-run cards answer "Gesendet",
  #wbu-team [data-team=secondCheck|secondVisum], regression-wb101-team-ui) + team.js alive heartbeat. Gate PASS.
  :8088 server: serve.js/team.js/rules reinstalled 10:43 (backup bin/backup-20261211-1043), pid 1087245, hello 200.
  c5abb5c staged on /r187/; verify (scratchpad/verify-stage2.sh -> v5.1/stage-c5abb5c), then /int/, then coopwb against /int/.
  Fable: investigating intermittent 3D whiteout (tools/qa/bright-probe.js: exposure writers, shadow map lifecycle, context loss).
- 2026-12-11 13:15 UTC (lead) /int/ history today: 2588fce (11:29) -> 684fbe8 (12:15) -> e3240c4 (promotion queued). Every promotion = gate +
  staged /r187/ + boot-visible WebKit+Chromium (?px=1) PASS + campus PASS, then publish (asset guard: --accept-assets for campus.glb/json
  Fable 0a3ab9a + voice_el_meta Experience a4becc2). All referenced asset files 200 (48 on 2588fce).
  Startup: warehouse HDRI = file + assetPreload (one retry) + boot waits for preloads; index.html 8.6 MB (was 27.6), embedded 4.3 MB left
  (small textures/UI images/loop sounds: next pass, consumers already async via TextureLoader/<img>).
  Single-player probe (real input, SwiftShader) 2588fce and 684fbe8: start/badge/PPE/Alex/WB-101 hood ALL OK (first full pass; earlier
  hood failures = probe pressed "Stopp, ich frage", fixed 578b727). One PPE focus miss on c5abb5c-stage (not repeated in 3 later runs).
  CO-OP coopwb (Experience tools/px/coop-wb.js, two contexts, real input, MP-2 server on /int/): 684fbe8 passed 1-10 (profiles, team by
  code, roles/ready, both in WB-101 room same plant, badge, PPE synced to both, corridor+LMRA, hall/booth/hood, Vorkontrolle by clicks on
  both pages); step 11 failed on a lead bug (team-run Vorkontrolle card did not close on acceptance) -> fixed e3240c4 + regression.
  Fable today: transmission glass removed (+45 calls net), PMREM rebuild after context restore (luma back within 1-3 %), HDRI-fallback
  baselines, __gfxCheck (?shaderdebug=1), WB-101 cable fix 03c5f0c (13 m wire to world origin = the owner's diagonal lines).
  Whiteout: NOT reproduced in any mode on SwiftShader; owner's __gfxCheck line from the Mac needed.
- 2026-12-11 14:40 UTC (lead) /int/ = 1e5ebb7 (13:53). Garderobe P0 fix: bench collider (45 cm) counted as a wall in wbgWallBetween ->
  gloves marker hidden from part of the room while the HUD asked for gloves (diag from coopwb: vis/reach true, sight blocked). Colliders
  carry an optional height (artBlock 6th arg); sight ignores < 1.2 m; regression-wb101-sight (4 of 8 fail without the fix). Team-run
  Vorkontrolle card closes on acceptance (e3240c4). Single-player probe all 5 steps OK on 2588fce, 684fbe8, e3240c4, 1e5ebb7.
  coopwb: best run 684fbe8 = steps 1-10 OK; 1e5ebb7 run = PPE step time limit (two pages share one SwiftShader process, walker
  overshoots at ~0.5 fps; no exception -> asked Experience for per-item limits + diag on timeout). Campus check: judge by result
  (campus.ok, inScene, 0 errors), screenshot timeouts on SwiftShader are not failures.
