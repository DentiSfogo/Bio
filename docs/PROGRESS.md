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
