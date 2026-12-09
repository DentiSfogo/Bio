# BIO recovery audit (read-only) - 2026-12-09

Baseline: `fe73c3b` (bio/professional-v5.1, = origin/demo/ot-review-2026-12-04, deployed on Pages). Repo: /home/bio-dev/Bio (shared by all worktrees). Nothing was checked out, merged, reset, killed or deleted.

## 0. Method, confidence, side effects

- Commit comparison is useless (`git cherry` = 0 patch-equivalents), so content was compared three ways:
  1. **Blob SHA** of every file at each tip against every blob in the baseline tree (exact for binaries and whole files).
  2. **Verbatim added-line test**: for each non-merge commit, the share of its added non-trivial source lines (sim/*, tools/*, same file, whole line, whitespace-trimmed) found verbatim in the same file of the baseline. 0 % means "no trace in this form" (missing OR rewritten); >85 % means present. A looser identifier-token proxy was also run; it over-reported (Tablet V3.1 showed 43 % by token but 0 % verbatim) and was discarded as primary evidence.
  3. **Targeted greps** of distinctive strings (listed per item).
- Sampled, not exhaustive: the 0 %-verbatim commits are classified MISSING-or-REWRITTEN. For the V3 card/tablet/Academy bundle I confirmed the baseline has an *independent* implementation of the same screens (own `tablet.css`, `cards.css`, `lesson.js` pg3, `plantui.js`) but I did NOT render either side, so "better/worse" is unknown.
- Merge-conflict predictions: `git merge-tree --write-tree --name-only` against baseline, run with a scratch object directory (GIT_OBJECT_DIRECTORY in the session scratchpad). **Disclosure:** the very first merge-tree call (academy-v2, output cut with `head`) was run before I set the scratch dir and wrote a few unreachable loose tree/blob objects into /home/bio-dev/Bio/.git/objects. No refs, index or working tree changed; `git gc` would drop them. Scratch helper files (tokcheck.py, *.tsv, objs/) are in /tmp/claude-1003/s/023881550824/scratchpad/ (shared dir; other agents' files there were not touched).
- Not done: no builds, tests, browsers. No rendering of any asset. `private-downloads.json` (signed URLs) and `.claude/settings.json` were not printed.

## 1. Per-branch, per-commit classification

Legend: PRESENT = same content in baseline; PARTIAL; MISSING = no trace; REWRITTEN = baseline has a different implementation of the same feature; OBSOLETE = deliberately dropped.

Topology: ahead/behind vs baseline. 0137efb (main checkout) 0/142; audio-v2 14/113; graphics-v2 5/106; academy-v2 21/92; integration-v2 21/76 (integration-v2 = graphics 60339ec/c226774/488478d + academy through 95b90c7 + hands 968abe5 + route-v3 + ui-gate + p0 text fix; it does NOT contain academy's V3 cards d692f36..., bcfcbcf, 63dfaff, nor graphics 2384eaa/de8d874, nor audio-v2's V3 audio).

### 1.1 bio/audio-v2 111ae90 (14 commits)
All 13 non-merge commits: **PRESENT** (verbatim 88-100 % of source lines; `assets/voice/el/manifest.json` baseline has 210 lines vs 188, every audio-v2 key with identical content except two).
| commit | what | status | evidence |
|---|---|---|---|
| d838c3e / d17f9a4 | ElevenLabs pipeline (cast, ledger, quota guard, ingest) | PRESENT | tools/elevenlabs/{cast.json,ingest.js,...} in baseline; 88 % verbatim |
| f7ad9e0, 76d6981, d0b1043 | script-check, STT WER check, SFX pipeline | PRESENT | tools/elevenlabs/{script-check,stt,sfx}.js in baseline; 94-98 % |
| 0fe9bae, e2e629b | female Alex (Lea Brandt), sim/vo.js speech coordinator | PRESENT | 97 % verbatim; CHANGELOG "Alex speaks with a female voice" |
| b7d967c, 1805520, 10fe6b4, 7614f2d, c8f29a2 | 188 voiced lines (PA, radio, Alex step intros) | PRESENT | manifest keys/hashes identical (186 of 188) |
| 1a02067 | Alex line for lesson card 2 (PG3_CHEM) | **MISSING** | take `v8d4491b3` (93 357 B, 11.6 s) not in baseline; lesson.js PG3_CHEM card 2 absent in baseline |
| 111ae90 | exam-neutral debrief line "Pruefung abgebrochen: nicht bewertet." | **MISSING** | take `v172603e1` (23 469 B, 2.9 s) not in baseline; used by academy-v2 63dfaff sim/corp.js |
| (e2e629b/0fe9bae) male al_welcome.mp3 | male Alex take | **OBSOLETE** | manifest `retired`: "owner V2: Alex recast female"; CHANGELOG "male Piper voices no longer in release"; file absent in baseline |
Baseline additionally has 24 imported cast recordings (80a6548) that audio-v2 lacks.

### 1.2 bio/graphics-v2 de8d874 (5 commits)
| commit | what | status | evidence |
|---|---|---|---|
| 60339ec | Academy art kit assets/ui (54 files, 621 KB: 34-icon sprite, N2/H2/pressure dials, conductivity/TOC meters, util-panel, 4 stamps, paper-a4.jpg, equipment cut-outs, module cards m1-m5, Alex front, locker 25) | **MISSING** (assets); baseline assets/ui has only alex-avatar.jpg, mod-m1.jpg, mod-ppe.jpg | no path/blob match |
| 60339ec | scene.js: N2 manometer 0-10 barg MIN 5, duplicate needle hidden, calibration-sticker text fits; art-equip.js GFXDBG capture handle | **MISSING** | greps `dialTex('barg',0,10,5,10`, `sg.children[2].visible=false`, `window.GFXDBG` = 0 hits in baseline |
| c226774 | N2 manometer cut-out re-render | MISSING (asset) | |
| 488478d | warehouse IBC moved to (-16.85, 8.7) off lot DIT-2310 approach; `artBlock` drops cached walk grid (NG.g[fl]=null) so late props refresh routing | **MISSING** | baseline art-equip.js:194 still `-9.1,11.55`; art.js artBlock without the refresh |
| 2384eaa | 34 files: HDR-lit studio renders, wide transparent module art, Anlagen thumbs (thumb-*.webp), N1/T1/S1/D1 cut-outs | MISSING (assets) | |
| de8d874 | cut-filter-f1@2x.webp | MISSING (asset) | |
merge-tree vs baseline: **no content conflicts** (only index*.html build outputs).

### 1.3 bio/academy-v2 63dfaff (21 commits, all non-V3-card items conflict-prone)
| commit(s) | what | status | evidence |
|---|---|---|---|
| a489f75, 051293f, d692f36, df59603, b1d8c99, faacfcc, 10ff5fc, 53fa25c, 08cae35 | "V3 cards": one industrial sheet component (data-kind dress), Betriebsmedien DCS page with gauges, order vs batch record on paper with stamps, PPE-locker dressing sequence, printed lot/status labels, label-printer queue, scale terminal (cardWeigh), charging station, card audio hooks | **MISSING / REWRITTEN** (0 % verbatim; greps paper-a4, util-panel, data-kind, pp-doc, stamp-visum, locker25 all 0 in baseline) | baseline has its own card redesign (fix/stable-console-ux, live-tablet-workspace) |
| d8bbd10 (+01bf8f7 merge) | Tablet V3.1 "rugged Ex tablet OS": Start screen, one-word dock, paper Batch Record + order sheet, reading mode, ui:tablet/doc:page/doc:stamp bus events | **REWRITTEN** | baseline tablet.css/coach.js carry their own "Rugged tablet operating system" (tablet.css:24) - 0 % verbatim, no `reading mode`, no doc:stamp events |
| 274cd19, 030f2d9, 7059eb1, 95b90c7, 2177a48, e40847a | Academy V3/V3.1: module cards with Graphics renders, stepper = stage selector, animated chemistry card (PG3_CHEM), Demo-Operator free-practice rule, optional 2-min lesson | **PARTIAL**: baseline has pg3 hero/modules with Recraft photos (`pg3-photo`, `bio_academy_m*.webp`) and a DEMO profile, but no Graphics renders, no PG3_CHEM, no `pgIsDemo`/`PG_DEMO_NOTE` rule (+5 regression-progress checks) | |
| bcfcbcf (+ debrief chain 1d6175e..c374670 in worktree a2a55313) | Schichtbericht: paper shift report, outcome stamp, batch-record row segments (**row drawn half when second signature (Visum) still open**), counts/denominators, evidence lines, expander; e2e `sim/test/e2e/debrief.js` (Chromium, BIO_ENGINE=webkit) | **MISSING / REWRITTEN** (0/366 verbatim; `.db3` absent) ; chain in a2a55313 is superseded by bcfcbcf (its message says "applied as one source diff") | |
| 63dfaff | neutral Schichtleitung line for aborted exam | MISSING (needs mp3 v172603e1) | |
merge-tree: conflicts in cards.css coach.js debrief.js game.js gear.js learn.css lesson.js plantui.js tablet.css teach.js ux.css ux.js (12 source files).

### 1.4 bio/integration-v2 8f6acec (21 commits)
| commit(s) | what | status |
|---|---|---|
| 60339ec, c226774, 488478d (graphics merges) | see 1.2 | MISSING |
| d8bbd10, 274cd19, 030f2d9, 95b90c7 (academy merges) | see 1.3 | REWRITTEN / PARTIAL |
| 968abe5 (= agent 6946144) | hands.js: valve/clamp/touch controller time-based, input-safe (pointermove evaluates at event, HX.own, hxBack) | **REWRITTEN**: baseline hands.js has its own fixes (7f7e66d, cfa32a1, b9483ee) but none of HXB/HX.own/hxBackStep; conflicts in hands.js. Whether baseline p0 is green is not known to me |
| 0649b49, e48ed6b, 40a1b98 | `tools/qa/ui-gate.js`: real-input screenshots at 1920x1080 + 1280x800, lists overlapping text overlays; harness names the covering element | **MISSING** (tool) |
| 9b1c94f, 3a6aef8, b7efcd4, 7b8e53e, 8f6acec | route-v3 e2e fixes (Basis-PSA at locker before A1 Visum, tick-only-unticked), p0 objective-vs-HUD language check, build stamp | PARTIAL / test-only; 0 % verbatim because baseline route-v3.js/p0.js evolved; low value |
merge-tree conflicts: coach.js game.js hands.js learn.css lesson.js plantui.js tablet.css e2e/harness.js e2e/p0.js ux.css ux.js.

### 1.5 Other branches
| ref | status |
|---|---|
| hotfix/stairs 1d91127 | **PRESENT** - same-subject commit ad6926d is in baseline history; scene.js rail direction `-dir*ang` present (also noted in bio-team-handoff/legacy-recovery.md) |
| voice/elevenlabs 5dd2220 (+worktrees voice-el, wf_92e3f1e4) | **PRESENT** (same four commits as audio-v2). Only extras: `tools/elevenlabs/ledger.jsonl` (1.4 KB, spend ledger, account ids - keep out of public repo) and male `assets/voice/el/al_welcome.mp3` (OBSOLETE) |
| bio/graphics-v3-agents-wip 66bf96e ("unverified, NOT for release") | **MISSING**: (a) re-encoded characters alex 911->593 KB, labcoat 835->455, operator 828->458 (-1.07 MB in index.html, unverified visually); (b) chars.js: natural walk speed (CHR_WALK_V=1.5), turn-on-the-spot, head-tracking limits; (c) art-rooms.js room dressing (warehouse, IPC lab, control room, Schleuse) - baseline art-rooms.js is a 168-byte stub; references 14 `prop_*` GLBs of which 11 are in no branch (see 4.6). Conflict: chars.js |
| origin/bio/asset-import-20261205 e2fc4ea | incoming/: 8 Atlas GLBs (172 MB) = MISSING; 24 ElevenLabs mp3 = PRESENT (all 24 blobs and manifest codes are in baseline via 80a6548); 1 line (`v40290090`, Luca/OP4) still "pending" in manifest and not downloaded |
| origin/bio/voice-integration-20261205 80a6548 | ancestor of baseline |
| origin/fix/equipment-verification-console-20261205 21c6832 | **MISSING, sibling of baseline** (parent 80a6548; fe73c3b is the other child): "Redesign equipment verification console and accelerate guided inspection travel" - cards.css +50, crew.js +11, plantui.js +19, regression-demo-pacing/plant-panel tests. 2 of ~100 added lines found in baseline. merge-tree vs baseline: **clean** |
| origin/fix/live-console-audit-20261204 ae522e9 (+74e2df2, also in release/preview-20261204-live-console-r3 397c24f) | **MISSING**: model-backed live consoles `sim/console-ui.js` (9.2 KB) + `console-ui.css` (11.5 KB): read-only projections (batch progress, sample counts, meter mass, readings Ti/Tp/T/P/rpm/dp, alarm counts) for in-world consoles; `regression-console-ui.js`, `e2e/console-live.js`. Not in baseline history. Conflicts: workflows, quality-gate.json, teach.js, e2e/demo-visual.js. Author in git log is the GitHub user, not Claude |
| origin/fix/academy-layout-2026-12-04 (e6a6441 test), origin/fix/academy-cta-layout-20261204 (2ebdbbe) | small layout guards/tests; d1ef0bd/fc1bfc1/9a3e973 already in baseline. conflicts: learn.css, e2e/demo-visual.js, regression-demo-ux.js. Low value |
| other origin/fix/*, release/preview-*, qa/presentation-captures | 0 ahead of baseline or build-only (preview builds) |
| claude/sweet-heisenberg-7kaj68, backup/bio-before-teams-20261203, main checkout 0137efb | ancestors of baseline, 0 ahead |
| git stash list | empty |

## 2. File-level tree diff (excluding index.html / index-cdn.html)

Paths present at the tip but not in baseline (A) / blobs differing from baseline (M, mostly because baseline moved on) / baseline paths absent at the tip.
| tip | A | A bytes | M | baseline-only paths |
|---|---|---|---|---|
| audio-v2 | 2 (v172603e1.mp3, v8d4491b3.mp3) | 116 826 | 56 | 118 |
| graphics-v2 | 54 (assets/ui/** , 621 KB) | 621 321 | 55 | 286 |
| academy-v2 | 39 (38 assets/ui + e2e/debrief.js) | 425 209 | 61 | 279 |
| integration-v2 | 37 (36 assets/ui + tools/qa/ui-gate.js) | 392 072 | 54 | 102 |
| e2fc4ea | 9 (8 Atlas GLB + import-manifest.json) | 180 070 312 | 5 | 26 |
| hotfix/stairs, graphics-v3-wip, 0137efb | 0 | 0 | 51 / 59 / 57 | 544 / 286 / 344 |
| voice/elevenlabs | 2 (al_welcome.mp3, ledger.jsonl) | 66 686 | 66 | 334 |
No legacy tip has any sim/*.js module file the baseline lacks; the only new source files are `sim/test/e2e/debrief.js` (academy-v2) and `tools/qa/ui-gate.js` (integration-v2). Legacy tips lack the baseline's later tests/modules (e.g. regression-alex-guide, regression-voice-import, e2e/audio-state, tablet-focus, workstation...) - nothing to recover there.

Union over ALL refs of assets/incoming/tools/docs blobs not in the baseline tree: 153 blobs. By dir: incoming/atlas 8 files 180.05 MB; assets/characters 3 (1.51 MB, WIP re-encodes); assets/ui 83 blobs (0.90 MB incl. old path variants; 54 distinct current files in graphics-v2); assets/voice 11 (517 KB, mostly manifest versions + 3 mp3); assets/fonts 2 (Archivo-var-latin.woff2 90 104 B + OFL text, only on agent a836ad97 730feea); tools/qa 8, tools/elevenlabs 10, docs 7 (old versions).

## 3. Binary asset inventory (blobs not in baseline)

| group | count / bytes | notable | provenance docs |
|---|---|---|---|
| assets/ui art kit (graphics-v2) | 54 files, 621 KB | paper-a4.jpg 50 KB; stamps/stamp-visum-blau/gruen, freigegeben, quarantaene (SVG); instruments/gauge-n2/h2/pressure, meter-bar/leitfaehigkeit/toc, util-panel.svg+@2x.webp; icons.svg/json (34 symbols); equip/cut-{balance-terminal,drum-with-clamp,status-tag,cal-sticker,centrifuge,filter,filter-f1,hose,hy1-reactor,n2-manometer,dosing,dryer,nutsche,sieve,wb1-booth}@2x.webp; academy-m1..m5(+wide), academy-full(+wide) (m1 = "Einwaage: Bodenwaage + Fass"); thumb-*.webp; alex-front.webp; locker25-open@2x | `assets/ui/README.md` on graphics-v2 ("renders of BIO's own scene and Tripo-generated props (paid plan, commercial use) and vector art drawn for BIO; no logos"); source of truth /home/bio-dev/bio-team-handoff/graphics-academy (15 MB incl. PNG fallbacks). Not embedded by build.js (0 bytes in index.html) |
| Atlas Studio GLBs (e2fc4ea incoming/atlas) | 8 files, 180 050 972 B (13.8-29.1 MB each, 4096x4096 PNG textures, single mesh, Blender 4.0.43, KHR_materials_specular) | `industrial-pc.glb` 29.1 MB bbox 0.74x0.55x0.81; `barcode-station.glb` 22.5 MB bbox 0.60x0.52x0.94; six anonymous `atlas-<id>.glb` (13.8/15.2/18.2/25.4/27.3/28.4 MB; bbox 0.5-0.85 m). **Contents of the six anonymous models could NOT be determined** (no names in manifest; I did not render them). No scale/cart/container/label-printer name exists in any file. | `incoming/import-manifest.json` (provider, asset_id, sha256, bytes; no licence/terms text); /home/bio-dev/bio-transfer-20261205/README.txt says "source assets, not integrated game assets; must be optimized, identified, QA'd". Raw downloads (174 MB) also sit in bio-transfer-20261205/downloads/ |
| ElevenLabs lines | 3 mp3 not in baseline: v8d4491b3 (lesson card 2), v172603e1 (exam-abort line), al_welcome.mp3 (male, OBSOLETE). incoming 24 mp3 already in baseline | `assets/voice/el/manifest.json` (sha256, credits, voice ids), `bio-release/el-ledger.jsonl` (390 lines, spend ledger) |
| Characters (WIP) | 3 GLB, 1.51 MB (vs 2.57 MB now) | alex 593 340 B, labcoat 455 408, operator 457 936 | assets/manifest.json edit on wip |
| Font | Archivo-var-latin.woff2 90 104 B + OFL-Archivo.txt | baseline CSS names Archivo but ships no @font-face/woff2 (git ls-tree shows no font file) -> falls back to system-ui | OFL text included |
| Tripo GLBs outside git | 9 optimized GLB, 2 365 620 B total (see 4.6) | condenser, labfridge, opchair, pcdesk, powderibc, pumpskid, receiver, spillpallet, utilstation | bio-team-handoff/graphics-tripo-ledger.md |
Baseline assets total 28.5 MB; assets/voice has 361 files, assets/audio/el 3.

## 4. Uncommitted work in legacy worktrees

### 4.1 Bio-Audio (bio/audio-v2 111ae90) - **valuable, exists nowhere else**
Status: M index.html, index-cdn.html (build artefacts); M sim/sounds.js, sim/vo.js, sim/voices.js, sim/test/e2e/audio.js, sim/test/e2e/harness.js; ?? tools/qa/voice-playback.js (10 286 B). `git diff --stat`: sounds.js +31, e2e/audio.js 54 lines changed, harness.js +10/-4, vo.js 14 lines changed, voices.js +19/-3. Files dated Dec 3 23:42 - Dec 4 07:34.
| file | what it does | in baseline? |
|---|---|---|
| sim/vo.js | **real bug fix**: Alex's card is `#uxb` but vo.js looked up `.uxb` (5 places incl. CSS) -> restart leaves Alex's last card on screen and the replay button (.sd-rp) is never attached | baseline vo.js still has `.uxb` (5 hits, `getElementById('uxb')` = 0). **MISSING** |
| sim/sounds.js | consumers for graphics events (anim:locker, anim:npcStep, equip:near hums via SEV_HUM) and UI interaction audio on the bus (ui:tablet:open/close, ui:app, doc:page, doc:stamp, card:open, card:decide - exam-neutral: one tap, no correctness cue) | baseline *emits* anim:npcStep/anim:locker/equip:near but has no listener; `sevUiBind/suiPlay/sndEvLoops` 0 hits. **MISSING** (card:/doc: events themselves are emitted only by the unmerged V3 cards/tablet) |
| sim/voices.js | vxDuck (duck follows voice, not frame) + vxPrefetch | **PRESENT** in baseline (same names) |
| e2e/audio.js, harness.js | `settled()` state-based waits, lazy-asset HTTP server, `BIO_E2E_FILE` | settled/MIME **PRESENT**; `BIO_E2E_FILE` and `blockers()` missing (trivial) |
| tools/qa/voice-playback.js | real-input voice playback observation (AudioBufferSource instrumentation, PA pre-emption, replay button, QA_LATENCY slow-network) | **MISSING**; found the #uxb bug |

### 4.2 Bio-Academy (academy-v2): only `visual-audit/*.png` - 7 modified p0-*.png (regenerated screenshots, 188-812 KB) and 3 untracked v3-*.png. **Scratch/evidence.** (wt-cards in scratchpad is detached at 63dfaff with harness.js/route-v3.js edits = same lazy-asset server and `__BA` voice-spy hardening, + ui-gate.js + 5 v3 screenshots; test hardening, low value.)
### 4.3 Bio-Integration: 7 modified p0-*.png + 5 untracked v3-*.png (incl. v3-03-visum-first-code, v3-03a-psa-locker). **Scratch/evidence.**
### 4.4 Bio-Graphics: clean. bio-transfer import-worktree: clean. Main checkout /home/bio-dev/Bio: untracked `.claude/settings.json` (99 B), the worktree dirs, and `tools/qa/webkit-smoke.js` (2.5 KB) = the old assertion-free original, **superseded** by the baseline's version (same path, different content, with pass/fail).

## 5. Agent worktrees (.claude/worktrees + wt-cards)
Ahead = commits not in baseline. "Contained" = tip is ancestor of baseline or of one of audio/graphics/academy/integration (or voice-el/wip/hotfix).
| worktree | branch tip | ahead/behind | dirty (excl. index*.html) | contained in | verdict |
|---|---|---|---|---|---|
| a4eb908df6f60191b, a5679a947a3f080e2, a91044cd99c81f992, ab9fe8ad8613e4558, ac3eff84c8aa19f93, ae27b579369dd624c, af2a7f078d3e30e00, afebecb917a6008a8, afb7a7a9ea80ef5c6 | cd4819f, 75ca056, de8ae7a, 1eca487, db58b66, bc82d69, f5313fd, e0e304c, b08ba40 | 0/n | 0 | BASELINE | nothing to recover |
| ac0d0855352279b1e | 6aebe68 | 0 | **2: `sim/perf.js` +120/-3 (static-geometry merge `mergeStatic`, ?merge=0), untracked `tools/qa/perf-states.js` 4.2 KB** | BASELINE | `mergeStatic` MISSING in baseline (0 hits). Risky: DYN_ROOTS predate cart/hands/crew (could freeze movable objects; same verdict as legacy-recovery.md). perf-states.js = measurement probe. M5 only |
| aecbe13c2d8606cd6 | 8e86798 | 0 | **2: `sim/interact.js` +8 (gmVerb: clear verbs - "Fässer wiegen und etikettieren", "Essigsäureanhydrid umfüllen", "Behälter unter den Austrag stellen", "Rohprodukt auf den Wagen laden", "Impfkristalle zugeben", "Kalibrierplakette prüfen", "Seite «Medien» lesen"), `sim/hud.js` 1 line (touch help)** | BASELINE | **MISSING** (0 hits for all strings; baseline gmVerb still only cart/cartcall). Small, M1-relevant; Italian+German pairs via xL - German-only check needed |
| afdb793b287935af2 | f539aa3 | 0 | 6: `sim/test/browser-softlocks.js` (rewrite of check 6, removes `||SIMDBG...stepI>0` escape hatch, setup via debug API), untracked tools/qa/{README,env,perf-baseline,probe,serve}.js (byte-identical to baseline per prior audit) | BASELINE | test-hardening only; baseline already has a "6 batch record" check. low |
| a6d9ab019c273b025 | b19c13a | 12/143 | 1: e2e/admin.js 1-line | none | see 5.1 |
| a836ad9791b4381ef | 730feea | 4/143 | 0 | none | see 5.2 |
| aac63af334c448b8d | 6946144 | 2/78 | 0 | none (968abe5 in integration-v2 is the same fix) | = hands.js, see 1.4 |
| ae26c3afbbf8d98e8 | 4e124f7 | 5/142 | 2 PNGs only | none | stairs/scale work: 2985c1e = **PRESENT** in baseline (91 % verbatim); 2d18fe7/2f3a0c5 p0 e2e tweaks unclear (0 % verbatim, baseline p0.js evolved); conflicts world.js regression-walk.js p0.js. Low |
| a2a55313a5791112e (locked) | c374670 | 26/71 | 0 | none (but its 7 unique commits = debrief chain squashed into academy-v2 bcfcbcf) | superseded by bcfcbcf; see 1.3 |
| aa71d023afe556f6d | d8bbd10 | 1/92 | 0 | academy-v2, integration-v2 | = Tablet V3.1 |
| af5bbc97d26361ca6 | 53fa25c | 8/92 | 0 | academy-v2 | V3 cards |
| hotfix-stairs / voice-el / wf_92e3f1e4-759-2 | 1d91127 / 5dd2220 / 06c4d91 | 1/5/3 | 0 | hotfix / voice-el | PRESENT (1.5) |
| /tmp/.../wt-cards | 63dfaff detached | 21/92 | 8 (see 4.2) | academy-v2 | scratch |
Stale locks: a2a55313a5791112e is `locked`. Prior audit (/home/bio-dev/bio-team-handoff/legacy-recovery.md, 2026-12-03, baseline 0137efb) said 10 worktrees locked by dead pid 2838091; only one still shows `locked`.

### 5.1 b19c13a Alex companion (agent a6d9ab01, 12 unique commits: 23f5f6a, 13ea602, 5b9d4c9, bab379b, 6839eab.., dd15d60, e2fc136, ceb22f9, 0c366e5, b19c13a)
**PARTIAL.** Baseline has a simpler companion (follow within ~3 m, Vorführung through `UXD`, regression-alex-guide.js) but none of: escalating help (hint -> explanation -> demonstration), explicit hand-over before report with walk to control room, recall by radio/phone/tablet (`uxAlexCall/uxHandover/UXA` 0 hits in baseline), 8-stage chip "Stufe n von 8" (Lernziel/Anlagenkunde/Sicherheit before demo), onboarding stage (8 lessons per user), trainer module assignment + results table, neutral exam button, player bot (e2e/bot.js, bot-sop.js), e2e admin.js/alex-companion.js/exam-fail.js, +21 regression-progress checks. All 0 % verbatim. Conflicts: quality-gate.json lesson.js ux.css ux.js. Messages say several e2e were "not yet run green".
### 5.2 730feea design system "Anlagenschild" (c29da1c, 3561c68, 2240816, 730feea)
**MISSING** (0 verbatim of 483 ux.css lines; "Anlagenschild", `/*FONTFACE*/`, assets/fonts, tools/qa/ds-demo.html, ux-shots.js absent). Rename to "Operator Training" is PRESENT (README/CHANGELOG). Conflicts in 10 files incl. build.js, shell.html, gta.css. Only the Archivo font (OFL, 90 KB) is a cheap standalone win.

## 6. tmux and processes (observed 2026-12-09 ~21:40 UTC)
- tmux sessions: `bio` (bash, cwd Bio-Graphics), `bio-academy`, `bio-audio`, `bio-graphics`, `bio-integration` (each running an interactive `claude` for 6.1 days, 0.9-1.3 % CPU, 320-400 MB RSS: **idle**), `bio-professional` (attached; this session, claude pid 401760, 3.9 % CPU). A separate tmux server runs `trading-alpha` (unrelated, not touched).
- **Active now**: headless Chrome + `node sim/test/e2e/p0.js` started 64 s earlier by `flock v51-browser.lock node tools/quality-gate.js browser-hud-compact browser-p0 browser-audio ...` (child of the bio-professional session; GPU process 300 % CPU, load avg 4.7). That is the lead's own gate run, not an orphan.
- **Stale/orphans (idle, 6.2 days)**: `flock browser.lock -c 'touch /tmp/claude-1003/audit.hold; while [ -f audit.hold ]; sleep 5'` (pid 3109196/3161469) **holds /home/bio-dev/bio-release/browser.lock**; behind it three queued jobs wait on that lock: `run-cart.sh` -> `e2e/cart.js` (3114754/3114756, cwd agent-aecbe13c), `e2e/p0.js` (3138702, cwd agent-ae26c3af), `run-floors.sh` -> `e2e/floors.js` (3087182/3161470, cwd agent-ae26c3af). **If audit.hold (/tmp/claude-1003/audit.hold, Dec 3 16:57) is removed, these three Dec-3 browser runs will start.** The baseline gate uses the different `v51-browser.lock`, so it is unaffected. Also idle servers: `node tools/qa/serve.js 4171` (cwd Bio-Audio), `serve.js 4274 /home/bio-dev/Bio-Integration`, `bio-release/pwwork/serve.js 8791`. Nine `chrome-devtools-mcp` helpers idle.
- Resources: RAM 7.6 GiB total, 3.2 GiB used, 4.3 GiB available (cache 4.4 GiB); swap 8 GiB, 1.2 GiB used; disk / 150 GB, 49 GB used, 96 GB free. /tmp/claude-1003 = 2.0 GB.

## 7. Other directories (top level only)
- /home/bio-dev/bio-backup 21 MB: bio-before-ot-meeting.tar.gz, original-index.html, original-commit.txt.
- /home/bio-dev/bio-release 294 MB: screenshots 256 MB, **vo-master 26 MB (194 mp3 masters incl. cast_alex_* candidate voices; I did not check whether these are in git)**, build 7.2 MB, baseline, reports, el-ledger.jsonl (131 KB, 390 lines), locks.
- /home/bio-dev/bio-transfer-20261205 412 MB: downloads/ (atlas 172 MB, audio 2.1 MB, 24 mp3, v40290090 absent), import-worktree 239 MB, import.sh, transfer.py, README.txt, private-downloads.json (**contains credential-like signed URLs, not printed; keep outside Git**).
- /home/bio-dev/bio-team-handoff 102 MB: contract.md, academy.md, audio.md, graphics*.md, graphics-tripo-ledger.md, legacy-recovery.md, recovery-priorities.md, graphics-evidence 70 MB, graphics-academy 15 MB, integration-evidence 12 MB, owner-review-v2 5.8 MB.
- bio-launch, bio-launch-v2, bio-kit-v5.1, bio-preview, 3 zip kits: small, not inspected.
- **Volatile**: /tmp/claude-1003/s/718156010644/scratchpad/tripo/ (Graphics session scratchpad, 387 MB total).

### 7.1 Tripo GLBs that exist only in /tmp (hash-checked against every blob on every branch/remote)
condenser.glb 211 576, labfridge 270 476, opchair 240 232, pcdesk 259 272, powderibc 216 996, pumpskid 243 872, receiver 327 120, spillpallet 370 488, utilstation 225 588 B (= 2 365 620 B) - optimized (~0.2-0.4 MB) each with `_raw.glb` (2-4 MB) + .png/.webp previews + .url/.img files (signed URLs: do not copy those). The 12 other GLBs there (alex, bench, lockers, ...) are already in git. art-rooms.js (wip) also wants labstool, printer, receiptdesk, shoecleaner, solventcab, spillkit, wastecan, wrappedpallet: **not found anywhere on disk** (not generated or lost).

## 8. Relevance ranking (M1 first)
M1 = WB-101 weighing: PPE, equipment pre-check, cart, labels (wrong-label deviation), tare, measured weight, Doppelvisum, Batch Record, Alex, exam, save/resume.

| rank | item | why |
|---|---|---|
| M1-1 | 21c6832 equipment verification console + faster inspection travel | direct "equipment pre-check"; clean merge |
| M1-2 | Bio-Audio uncommitted `#uxb` fix (vo.js) | Alex card/replay broken in baseline; 3-line port |
| M1-3 | graphics-v2 art kit: paper-a4, stamps (Visum blau/gruen = Doppelvisum), cut-balance-terminal, cut-drum-with-clamp, cut-status-tag, cut-cal-sticker, locker25, icons, m1 module card | M1 visuals for Batch Record/labels/scale; zero code conflicts, 0 bytes in index unless embedded |
| M1-4 | 488478d IBC off approach + walk-grid refresh | cart/routing correctness when props load late |
| M1-5 | aecbe13c uncommitted gmVerb verbs (drums wiegen/etikettieren, ...) | clearer weighing/labelling prompts |
| M1-6 | V3 card designs (scale terminal cardWeigh, printed lot/status labels, label queue, PPE dressing sequence, paper order vs batch record) a489f75/051293f/d8bbd10 | best reference for M1 screens; large conflicts, baseline has its own -> manual port of selected parts only |
| M1-7 | Schichtbericht bcfcbcf (half-drawn row when 2nd signature open; exam-neutral report; e2e debrief.js) + audio v172603e1 | Doppelvisum + exam scoring display |
| M1-8 | Alex companion/stages/exam-fail/admin e2e (b19c13a chain) | exam mode & Alex behaviour; partially superseded, e2e useful as test ideas |
| M1-9 | sounds.js UI/event audio (neutral in exam) | polish; depends on V3 events being emitted |
| M1-10 | tools/qa/ui-gate.js, tools/qa/voice-playback.js | QA tools for all milestones |
| M2 | console-ui.js live consoles (ae522e9/74e2df2); scene.js N2 manometer 0-10 barg + util-panel/gauge/meter SVGs; Tripo condenser/receiver/pumpskid/utilstation/powderibc GLBs | DCS/HMI + sight glass |
| M3 | wip art-rooms.js + 9 Tripo GLBs (labfridge, opchair, pcdesk, spillpallet...) ; wip chars.js (walk/turn); re-encoded character GLBs (-1.07 MB); Atlas GLBs after optimisation | five-room demo / Performance Center |
| M4 | Demo-Operator rule + tests (030f2d9), Academy renders/module cards, onboarding/trainer table (dd15d60/13ea602), exam-fail e2e | Academy |
| M5 | Archivo font (+OFL), perf mergeStatic (risky), webkit engine for debrief e2e | release polish |

## 9. Selective recovery candidates
| item | source | status vs baseline | value | risk/conflicts | suggested method |
|---|---|---|---|---|---|
| Equipment verification console + inspection travel | origin/fix/equipment-verification-console-20261205 21c6832 (parent 80a6548) | MISSING (sibling of baseline) | M1 | merge-tree clean; unverified in browser; touches cards.css/crew.js/plantui.js (hot files) | cherry-pick, then gate + real-input check |
| Art kit assets/ui | graphics-v2 60339ec, c226774, 2384eaa, de8d874 (54 files, 621 KB) | MISSING | M1/M2/M4 | none in sim; not embedded unless build.js/ASSET reads them; licence note in assets/ui/README.md; need LICENSE.md/manifest entry in baseline | cherry-pick graphics-v2 range (clean) or copy `assets/ui/**` |
| Instrument fixes N2 manometer, GFXDBG | graphics-v2 60339ec sim/scene.js, art-equip.js | MISSING | M2 | clean merge | cherry-pick (with art kit) |
| IBC relocation + walk grid refresh | graphics-v2 488478d | MISSING | M1 | clean | cherry-pick |
| `#uxb` replay/card fix | Bio-Audio worktree sim/vo.js (uncommitted) | MISSING | M1 | only copy is the dirty worktree | manual port (replace `.uxb` by `#uxb` in 5 places) |
| UI/event audio (locker, NPC steps, equipment hums, card/doc/tablet taps) | Bio-Audio worktree sim/sounds.js (uncommitted) | MISSING | M1/M3 | doc:*/card:* events not emitted by baseline; `equip:near`/`anim:*` are | copy hunk, port after events exist |
| voice-playback QA tool | Bio-Audio tools/qa/voice-playback.js (untracked) | MISSING | M1-M5 | none | copy file |
| Interaction verbs | agent aecbe13c worktree sim/interact.js, hud.js (uncommitted) | MISSING | M1 | applies to current gmVerb? baseline gmVerb same single line; German-only wording check | manual port |
| Take v172603e1 + corp.js neutral line | audio-v2 111ae90 (mp3 + manifest line) / academy-v2 63dfaff | MISSING | M1 (exam) | manifest.json conflict (add line only) | copy mp3 + manifest entry, port 3-line change |
| Take v8d4491b3 + PG3_CHEM card 2 | audio-v2 1a02067 / academy lesson.js | MISSING | M4 | lesson.js conflict | leave until Academy lesson is ported |
| Paper Batch Record, scale terminal, label cards, PPE locker sheet | academy-v2 a489f75, 051293f, d8bbd10 | REWRITTEN in baseline (0 % verbatim) | M1 | 12 conflicting files; baseline UI differs | manual port per component; use as design reference |
| Schichtbericht + e2e/debrief.js | academy-v2 bcfcbcf (+c374670) | MISSING/REWRITTEN | M1 | debrief.js, game.js, academy.css; baseline debrief.js has own report | manual port or leave; copy e2e/debrief.js as test model |
| Alex escalating help / hand-over / recall, stage chip, exam-fail/admin/bot e2e | agent a6d9ab01 b19c13a chain (+13ea602, dd15d60, 23f5f6a) | PARTIAL | M1/M4 | lesson.js ux.js ux.css quality-gate.json conflicts; "not yet run green" | manual port of ux.js companion states; copy e2e files adapted |
| Demo-Operator free-practice rule | academy-v2 030f2d9 progress.js (+5 tests) | MISSING | M4 | progress.js small hunk | manual port |
| ui-gate.js | integration-v2 0649b49, e48ed6b, 40a1b98 | MISSING | M1-M5 QA | uses harness changes | copy file, adapt |
| hands.js time-based controller | integration-v2 968abe5 / agent 6946144 | REWRITTEN | M1 (valve/clamp/touch) | hands.js conflict | leave unless p0 hands checks are red |
| console-ui live consoles | origin/fix/live-console-audit-20261204 ae522e9, 74e2df2 | MISSING | M2 | workflows, quality-gate.json, teach.js, demo-visual.js | manual port of console-ui.js/.css + tests |
| Tripo GLBs in /tmp (9) | /tmp/claude-1003/s/718156010644/scratchpad/tripo/*.glb | MISSING, volatile | M2/M3 | no provenance in repo; ledger in bio-team-handoff | **copy to a durable dir now** (exclude .url/.img); then asset PR with manifest/LICENSE entries |
| Room dressing, NPC walk/turn, re-encoded characters | graphics-v3-agents-wip 66bf96e | MISSING, unverified | M3 | chars.js conflict; needs absent GLBs | leave; revisit at M3 (cherry-pick GLBs only after visual check) |
| Archivo font + OFL | agent a836ad97 730feea assets/fonts | MISSING | M5 | build.js FONTFACE placeholder from 730feea not in baseline | copy files, add @font-face |
| Atlas GLBs | origin/bio/asset-import-20261205 e2fc4ea incoming/atlas | MISSING | M1 (industrial-pc, barcode-station) / M3 | 13.8-29.1 MB each, 4096 px textures, unidentified six; no licence text | leave in import branch; identify + optimise (target < 0.5 MB each) before any commit; do not add raw to main |
| perf mergeStatic + perf-states.js | agent ac0d0855 worktree sim/perf.js (uncommitted) | MISSING | M5 | freezes movable objects (DYN_ROOTS) | copy perf-states.js only; leave mergeStatic |
| ledger.jsonl | voice/elevenlabs, audio-v2 tools/elevenlabs/ledger.jsonl | MISSING | - | account/voice ids; bio-release/el-ledger.jsonl is the fuller copy | leave |

## 10. Do not recover
- `assets/voice/el/al_welcome.mp3` (male Alex), old Piper `isp_come_2.mp3` variants: owner decision / baseline CHANGELOG.
- All of audio-v2 / voice/elevenlabs / hotfix/stairs source: already in baseline.
- index.html / index-cdn.html in any worktree: build outputs, regenerate with `node build.js`.
- visual-audit/*.png in Academy/Integration/wt-cards/ae26c3af: regenerated test screenshots.
- Main-checkout untracked tools/qa/webkit-smoke.js: superseded by baseline version.
- Agent worktrees contained in baseline (9 listed in 5), release/preview-* branches, backup/bio-before-teams, claude/sweet-heisenberg: no unique content.
- afdb793b dirty tools/qa/*: byte-identical to baseline per prior audit.
- Debrief chain worktree a2a55313: squashed into bcfcbcf.
- `perf.js mergeStatic`: risky.
- raw Atlas GLBs and bio-transfer private-downloads.json: size/credentials.
- Do not delete any worktree before the at-risk items (4.1, 5 ac0d0855/aecbe13c, 7.1) are copied; legacy-recovery.md forbids pruning legacy worktrees.
