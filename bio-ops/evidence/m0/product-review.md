# M0 product review — baseline fe73c3b ("before" evidence)

Reviewer: QA/Release specialist · date 2026-12-09 · status of this review: **PARTIAL** (stopped early on lead instruction to release the shared V5.1 browser lock; see NOT RUN).

## (a) Method, environment, NOT RUN

- Build under review: `git archive fe73c3b` exported to a scratch dir, `node build.js` → offline `index.html` (16.0 MB; cdn 15.3 MB, offline-full 33.3 MB). Working tree was not reviewed.
- Browser: Chromium (Playwright, `tools/qa/env.js` libs) headless on the VPS, **SwiftShader software WebGL, no GPU** — fps numbers below are not GPU proof and only useful as relative draw-call / triangle evidence. One browser, held under `flock /home/bio-dev/bio-release/v51-browser.lock` for the whole run.
- Input: real Playwright mouse/keyboard (CDP Input events): clicks on menu/cards/tablet, W/A/S/D holds, mouse-drag look, `E` (use), `Tab` (tablet), `Esc`, typing the Visum code. For longer walks the game's own player assist `Q` ("bring mich hin", a visible HUD feature) was pressed; that is player input, not teleport. `window.SIMDBG`/`UXDBG`/`PERFDBG` were read only (position, objective, tier). No state mutation, no fixture calls.
- Viewport 1920×1080 (dsf 1); one layout pass at 1280×800. Screenshots: `/home/bio-dev/bio-release/v5.1/m0/review/NN-area-what.png` (29 files), inspected downscaled.
- Save/resume tested by a real page reload + "WEITER · Schicht fortsetzen".
- Driver scripts: scratchpad `qa-review/drv.js` (interactive driver), `q.js`.

**NOT RUN (with reason)** — the run was stopped at the control-room media check (step A4) because at 0.4–1 fps one game minute costs ~8 real minutes (the four-eyes colleague walk alone took 642 s real for ~78 s game time), and the lead asked to release the lock for six queued runs:
- Raw-material store and container labels — NOT RUN (not reached, after A4).
- WB1 balance / weighing interaction, tolerance handling — NOT RUN (not reached). Only the Academy lesson quiz about tolerance was played.
- Label printing — NOT RUN (not reached).
- Local panels / HMI faceplates, DCS pages other than the "Medien" card — NOT RUN.
- Deviation report flow — NOT RUN (only the empty "Abweichungen" tablet tab seen).
- Exam mode in game (hint suppression) — NOT RUN; only the menu tab "Prüfung" ("Keine Hilfe, mehr Anomalien, unangekündigte Inspektionen") was opened.
- Pause/resume button, debrief/score screen — NOT RUN.
- Voice audio: headless run with no audio capture; only Alex subtitles/bubbles and radio toasts were observed. Voice routing NOT RUN here (covered by `route-v3.js`/`audio.js` elsewhere).
- 1280×800: one in-game screen only (26); menus/tablet at 1280×800 NOT RUN.

## (b) Findings (ranked by severity × visibility)

| id | area | finding | evidence | category | owner | rec. | likely files |
|---|---|---|---|---|---|---|---|
| F01 | Performance | First-person view issues **1 000–3 600 draw calls and 0.44–0.9 M triangles per frame in the small locker room** (budget in ART_DIRECTION: ≤60 calls / ≤150 k tris per hero room). Whole plant appears to render from inside the Garderobe; no room/portal culling. `?gfx=low` lowers calls only to ~2 100 and does not help. | 09, 25, perf table (e) | perf | Industrial 3D / World&Art | rebuild (room culling, static merge, instancing) | sim/perf.js, sim/world.js, sim/scene.js, sim/art-*.js |
| F02 | Characters | Control room: a **broken character — detached blue limbs/leg floating in the air** next to the "Seite Medien" marker. | 27 (crop of the right half) | broken | World&Art | rebuild | sim/chars.js, sim/crew.js |
| F03 | Characters | NPC "Monika Frei (MF)" is rendered with a **male face/body**; name/gender mismatch. | 27 | inconsistent | World&Art | polish (cast table) | sim/chars.js, sim/crew.js |
| F04 | Colleague / Vier-Augen | The colleague doing the second check **walks into the player camera** (head fills the frame, clipping); no personal-space stop. | 23 | broken | Gameplay | polish | sim/crew.js, sim/nav.js |
| F05 | DCS / control room | "Medien prüfen" is a **web-style card with sliders and "Passt / Passt nicht"**, not an HMI page; the operator console monitors in 3D are blank grey slabs. The wall display only shows batch step + date. Reads as a quiz, not a DCS. | 27, 28 | generic / weak | UI/UX + Industrial 3D | redesign (ISA-101 faceplates on the console screens) | sim/dcs.js, sim/inspector.js, sim/art-rooms.js |
| F06 | Movement | Collision/camera: walking forward pushes the **camera into locker door 21** (texture fills screen, no near buffer); a short `S` hold carried the player **out of the locker room into production without PPE** (z 11.6 → 4.6). The LMRA gate then fired (good), but movement distance per key-hold was inconsistent (≈1.9 m/s forward vs ≈5–8 m/s in the strafe/back holds). | 10, 11, 12 | broken | Gameplay | polish (collision radius, speed clamp) | sim/world.js, sim/nav.js |
| F07 | Academy | Academy module cards use **photoreal stock-like images** that do not match the in-game look; ART_DIRECTION forbids stock photos. Two close controls (× and "Schliessen"), native `<select>` for the simulated user. | 05 | generic / inconsistent | UI/UX + Pharma Academy | redesign | sim/training.js, sim/academy.css, sim/progress.js |
| F08 | Academy lesson | Lesson modal is a **white website dialog** over the dark title; different visual system from game cards and tablet. Content itself is good (see preserve). | 06, 07, 08 | inconsistent | UI/UX | redesign (ART_DIRECTION tokens) | sim/lesson.js, sim/learn.css |
| F09 | HUD | **Alex bubble and announcement toasts cover the minimap** (bottom-right) at 1920×1080 and 1280×800. Alex shown as a letter "A" badge, not her portrait. | 09 (crop), 12, 26 | overlapping | UI/UX | polish (layout zones) | sim/hud.js, sim/ux.js, sim/ux.css |
| F10 | HUD | A full-width **green "1 / 2" / "A1 · Zeile visiert" bar** stretches across the bottom half of the screen next to the tablet; decorative progress, not anchored to anything. | 14, 15, 22, 23 | weak / decorative | UI/UX | redesign (compact toast) | sim/hud.js, sim/ux.js |
| F11 | Batch Record | After "Visum Operator" the record line still shows **"Operator: —"** while the button reads "Operator visiert"; **"Kontrolle: OP2" is pre-filled before the colleague arrived**. Signature display not derived from the record. | 22 | fake / inconsistent | Gameplay | polish | sim/steps.js, sim/tablet / sim/hud.js (BR render) |
| F12 | Document check | After "Konform" the card closes **without any confirmation**; the Auftrag tab still offers "Auftrag und Batch Record vergleichen" as if nothing happened. In guided mode each row's hint states the answer ("Gleicher Wirkstoff auf beiden"). | 19, 20 | weak | Pharma Academy / UI/UX | polish | sim/teach.js, sim/inspector.js |
| F13 | Signature | Visum dialog is a plain white web form, inconsistent with tablet styling. Flow itself works (code typed, signed). | 21 | inconsistent | UI/UX | redesign | sim/ui.js, sim/cards.css |
| F14 | Signage | Locker-room door: green **"AUSGANG" sign overlaps the "GARDEROBE · PSA" sign** (z-overlap). | 12 | broken | World&Art | polish | sim/art-rooms.js, sim/decor.js |
| F15 | Plant status | Tablet "Anlagen": S1 (and other cards) show an **empty grey thumbnail placeholder**; only WB1 has an image. | 17 | placeholder | UI/UX + World&Art | polish (render real thumbs or remove) | sim/plantui.js |
| F16 | World look | Menu backgrounds show the plant as **open steel frame, yellow railings, flat white tanks, green hill/blue sky**; reads toy-like and not cleanroom grade C/D (ART_DIRECTION). Locker coveralls are stiff block meshes. | 02, 04, 26 | weak | World&Art | rebuild (materials/lighting/hero rooms first) | sim/art-hall.js, sim/art-shell.js, sim/world.js |
| F17 | Gamification | Helmet colours bought with "Spielfranken", in-world "Kennzahlen" billboard with stars/kg, "F 0" chip on the title. Helmet colour normally encodes role in real plants; cheapens the industrial tone. PPE tile shows a yellow helmet while the avatar/profile helmet is white. | 01, 04, 12, 14 | generic / inconsistent | Pharma Academy | redesign or remove | sim/gta.js, sim/progress.js, sim/gear.js |
| F18 | Language/typography | Three quotation styles mixed: “Auftrag”, «Auftrag», „Visum Operator". Swiss Standard uses « ». Word break "Chemikalienschutzha / ndschuhe" in the PPE grid. No Italian and no ß found in the visible text sampled. | 13, 15, 20 | inconsistent | UI/UX | polish | sim/i18n.js, sim/i18n2.js, sim/steps.js |
| F19 | Colour semantics | Yellow is used as the generic primary button colour (STARTEN, "Auftrag und Batch Record vergleichen", Weiter, Lektion). ART_DIRECTION reserves `--bio-safety` yellow for safety only. | 01, 05, 18 | inconsistent | UI/UX | polish (tokens) | sim/shell.html, sim/*.css |
| F20 | Menus | Mission list panel sits at the bottom-left with large empty space; "06 Charge vollständig · lang" (no duration). | 02 | weak | UI/UX | polish | sim/gta.js |
| F21 | Perf governor | Adaptive quality is disabled whenever `navigator.webdriver` is set (expected for tests) and otherwise only reacts after ~2 s windows; it never stepped down during this run. Real-device behaviour not provable here. | PERFDBG read | perf | QA/Release | verify on GPU device | sim/perf.js |

## (c) The 10 changes with the biggest visible quality gain

1. Room/portal culling + static geometry merge so a room renders only itself (F01): the precondition for every other visual upgrade and for MacBook fps.
2. Fix/remove the broken control-room character and the name/gender mismatch (F02, F03); audit every NPC for complete meshes.
3. Real DCS/HMI screens on the console monitors (ISA-101 faceplates, state-driven) replacing the media "quiz card" (F05).
4. One visual system for Academy, lesson, signature and cards (dark ART_DIRECTION tokens, no stock photos, single close control) (F07, F08, F13).
5. HUD layout zones: Alex/announcements never over the minimap; replace the full-width green progress bar with a compact toast (F09, F10).
6. Batch Record signature display derived from the record (operator shown after Visum, verifier only after the colleague signs) (F11).
7. NPC personal-space stop and camera collision buffer; consistent walk speed (F04, F06).
8. Clear confirmation after the document check and a "verglichen ✓" state in the Auftrag tab (F12).
9. Cleanroom-grade material/lighting pass on the first rooms the learner sees (Garderobe, hall, WB1) and the menu backdrop (F16, F14).
10. Tone down gamification (helmet shop, stars billboard) in favour of a Performance Center with real event-derived metrics (F17).

## (d) Genuinely good — preserve

- **Save/resume**: after a real reload the title offers "WEITER · Schicht fortsetzen · A4"; resuming restored objective, PPE and position (24, 25).
- **LMRA gate**: leaving the locker room without PPE immediately raised the LMRA card; "Freie Bahn" is blocked without PPE (11, 12).
- **PPE locker**: clear required/optional tiles, mannequin updates, completion state is explicit (13, 14).
- **Order vs batch record check**: side-by-side documents, line-by-line rating, decision blocked until all lines rated (19).
- **Academy lesson content**: process chain (HY1 → R1 → R2 → N1/T1/S1) with "Du heute: Einwaage in WB1"; tolerance quiz with precise feedback ("64,1 liegt über der Grenze 64,0. «Fast» ist nicht konform.") (06–08).
- **Simulated-colleague radio** ("Luca Brunner (LB) · Betriebsfunk: Ich übernehme die Zweitkontrolle von A1") and the colleague actually walking over (22, 23).
- **Objective HUD + Q assist**: always shows the next step, distance and room; Q walks there (09, 15).
- **Honesty labels**: "Trainings-Prototyp, keine betriebliche Qualifikation", "Illustrative PSA-Abbildungen … kein Konformitätsnachweis", "(simuliert)" on users and signatures.
- Character models of Alex and colleagues (outside the broken one) are believable; tablet OS structure (7 tabs, step progress) is solid.
- Console: **0 game errors / 0 failed requests** during the whole run (the only logged page error was the reviewer's own probe expression).

## (e) Measured performance (SwiftShader, no GPU — relative only)

| situation | viewport | fps | draw calls / frame | triangles / frame |
|---|---|---|---|---|
| title screen, missions menu (no 3D draw) | 1920×1080 | 60 | 0 | 0 |
| first-person Garderobe at mission start, tier high | 1920×1080 | 1.07 | 1 047 | 438 k |
| Garderobe after resume (colleague + tablet), tier high | 1920×1080 | 0.65 | 3 564 | 895 k |
| same, `?gfx=low` (game's low tier) | 1920×1080 | 0.40 | 2 140 | 554 k |
| same, low tier | 1280×800 | 0.50 | 2 472 | 581 k |

Other: boot to title 6.1 s (local server); mission start click → first-person 0.35 s; four-eyes colleague walk ≈78 s game time (642 s real at this fps). fps window 8–15 s, measured with `tools/qa/probe.js` PROBE.
