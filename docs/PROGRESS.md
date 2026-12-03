# Progress (2026-12-03)
Integrated into demo/ot-review-2026-12-04: upstream P0 (hands, HUD, recorded sounds, gate), science/GMP fixes, softlock fixes (5/9), perf governor, UX guidance layer (ux.js/ux.css), German default.
Backup: /home/bio-dev/bio-backup. Evidence: /home/bio-dev/bio-release.
## Done (verified)
Branches integrated; lab door/flush floor; German signage + verbs; progression engine (progress.js, 40 tests) and Training UI (lesson.js) with E2E.
## Next actions
1. Wire Alex demonstration (Vorführung) + one vertical lesson (module 1) using the 8-stage structure.
2. Exam E2E (fail then pass) and instructor/admin UI browser checks.
3. Stairs geometry + corner softlock reproduction; floor-aware routing (nav.js).
4. Remaining German: spoken audio check, textures.
5. Perf numbers, offline release folder, recording.
Blockers: no GitHub auth (push/publish), AI Game Developer enroll rejected, Tripo credits not approved.

## WebKit (owner action, needs root)
    sudo npx playwright-core install-deps webkit && npx playwright-core install webkit
(or `sudo apt-get install libwoff1 libharfbuzz-icu0 libgstreamer-plugins-bad1.0-0 libenchant-2-2 libsecret-1-0 libhyphen0 libmanette-0.2-0 libgles2` first). Then run the e2e tests with a WebKit launcher; native MacBook Safari still required.

## Agent task register
| Agent | Model (as dispatched) | Task | Status | Result | Integration commit |
|---|---|---|---|---|---|
| Explorer a047… | Opus 5.5 (self-reported) | architecture map | done | report used | n/a |
| Researcher a10e… | Haiku 5.5 (self-reported) | AI Game Developer feasibility | done | not feasible headless; enroll rejected | n/a |
| Researcher a204… | Haiku 5.5 (self-reported) | free/paid asset shortlist | done | Poly Haven CC0 picks; paid unapproved | n/a |
| Reviewer aad5… | Opus 5.5 (self-reported) | science/GMP/OT review | done | critical items fixed by a4eb | n/a |
| Impl a4eb… | Sonnet 5.5 (self-reported) | science/GMP/OT corrections | done | 16 items, tests added | 2066fde |
| Impl afdb… | Sonnet (dispatched) | softlocks | stopped at 5/9 | items 1-5 merged | af181f5 |
| Impl ac0d… | Sonnet (dispatched) | performance governor | stopped (part 1 only) | governor merged | 3e17311 |
| Gameplay ae26… | Sonnet (dispatched) | softlocks 6-9, stairs, lab, routing | running | – | – |
| Training a6d9… | Sonnet (dispatched) | bot, exam flows, trainer/admin E2E, Alex stages | running | – | – |
| Localization ae27… | Sonnet (dispatched) | German sweep, i18n audit tool + test | running (static, no browser) | – | – |
Pending after implementation: Opus independent QA, Opus scientific re-review, Haiku German terminology, Sonnet technical artist (assets/audio).

### Model routing rule (owner, enforced from here on)
Explicit `model` + `effort` on every Agent call: Sonnet high = implementation/gameplay/Academy/technical art; Haiku medium = research/inventories/terminology; Opus high = architecture, integration review, science, independent gameplay QA, adversarial testing; Fable high = exceptional engineering problems (usage permitting). Verify each agent's self-reported model ID against the assignment before integration. Agents ae26…, a6d9…, ae27… were dispatched before this rule (model set, effort not).
