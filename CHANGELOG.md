# Changelog — public demo (https://dentisfogo.github.io/Bio/)

Each public release is a tested milestone of `bio/integration-v2`, fast-forwarded to `demo/ot-review-2026-12-04` (the Pages source).
The build identifier is shown at the bottom of the title screen ("Build <commit> <date>") and in `<meta name="bio-build">`.
Training-simulator prototype: generic process, illustrative data, no site SOPs, not a qualification. Human SME review pending.

## Release 7b8e53e (2026-12-04) — build "7b8e53e"
- Tablet redesigned as a rugged Ex operator tablet: start screen, one-word app dock, app header; the Batch Record reads like the paper Herstellprotokoll (page, charge, order, version fields, checks with N/A). Objective shown once, one close control; A1 checks reachable at 1280×800.
- Academy redesigned: a learning journey hosted by Alex, module cards with 3D renders and one stage scheme (Vorführung → Geführte Übung → Selbstständige Übung → Prüfung).
- Demo profile: guided and independent practice of every module can be shown; the practical exams keep their preconditions; learner profiles keep the full gating.
- Valve, clamp and touch-lever handling time-based (reliable on slow machines); warehouse IBC moved off the DIT-2310 approach; N₂ manometer 0–10 barg with MIN 5 as taught.
- Browser checks on this build (real input): route-v3 PASS 11/11 (female Alex clip, pre-certified plant, order check, Basis-PSA at the locker, first Visum); p0 37/38, the one failure was a language mismatch in the test (fixed).
- Still open: check cards and pop-ups keep the old white style (redesign in progress); debrief not yet redesigned.

## Release 62f0b05 (2026-12-03) — build "62f0b05": everything below plus Audio
- Alex speaks with a female voice (ElevenLabs, 11 lines on the demo route); one speech coordinator, no overlapping lines; NPCs nod when they speak.

## Release dc09aaf (2026-12-03, published as 5a9f752)
- Real-time walking (3.0 m/s, faster walk 4.7), stair fix, pointer lock; NPCs look at the speaker.
- Alex is the female trainer ("Alex · Ausbilderin", new 3D model); Garderobe lockers, bench, PPE station, floor scale, eyewash, wash basin, hose reel, pallet jack (Tripo 3D).
- Shift report rates only what was observed ("Nicht bewertet – zu wenig Nachweise" on early exit); compact report.
- Tablet opens on "Aufgabe": PPE shown as preparation before A1 with its reason; tab labels no longer overlap.
- Loudspeaker no longer covers the objective; language toggle hidden (German only); title "Operator Training".
- Safety: acetic anhydride transfer blocked until the drum is earthed; quarantine-pallet hint only in guided mode.
- Browser gate before release: see integration-evidence/rc-bdb4599 (run on this tree).

## Release 4d60bee (2026-12-03) — build "4d60bee"
- Voice: 186 recorded lines; every batch-record step (A1–J6) is introduced by Alex.
- Known open items: CI browser-p0 valve/clamp/touch checks (sim/hands.js) still red, as on the previous release.
- Graphics: interaction markers only where relevant (1–2 visible), thermosiphon level glass, nitrogen and seal-pressure dials.
- Teaching before deciding: every Konform / Nicht konform on the check cards (incl. Betriebsmedien), the plant panel and the status tag first explains what is checked, why, the acceptance criterion with its source (labelled «Simulator-Annahme» or a named public reference; the site SOP governs), how to read the value (gauges) and what to do if it fails. Guided: lesson, line-by-line rating and worked examples before the decision; practice: less help; exam: task only.
- Colleagues certify most of the plant before the shift (each with a different second checker); the learner prepares WB1, R1 and HY1, colleagues take R2/R3 after the R1 demonstration. Units with a training defect are never pre-certified.
- The colleague's second check is quicker (0.6 min per item instead of 1).
- Visum: the personal code is visible while it is chosen, can be shown or hidden, and «Code vergessen?» resets it (simulated shift-lead reset, audited).
- Alex is female only: the male synthetic (Piper) voices are no longer in the release.
- Faster start: index.html 18.8 MB → 14.9 MB (10.8 → 7.6 MB compressed) although 100 voice lines and new 3D props were added. Cast voice clips load when first spoken and are cached afterwards; the 3D data arrives in parts with a real progress bar («Operator Training wird geladen … %»). Measured in Chrome (50 Mbit/s, cold cache): title screen 6.8 s → 6.3 s. For offline use, `node build.js` also writes index-offline.html with everything inside.
- Voice: recorded lines (Alex: why-explanations of the checks and lessons; loudspeaker announcements; radio calls of shift lead, QA and colleagues).
- Tablet: app dock with icons and a header per app; the order check compares production order and batch record side by side, pair by pair; utilities shown as an HMI panel; every criterion names its source.
- Dock and objective appear as soon as the mission starts (previously only after the first rendered frame).
- Graphics: route trail only for the next 8 m and hidden while a card is open; Alex gestures while speaking.
- Graphics: procedural changing room with the player's locker, spawn walk fix, less washed-out lighting, target marker hidden behind cards.
- Academy: visual m1 introduction lesson (4 cards).
- Integration adapter: `sim/bus.js` (module notifications) and `sim/lifecycle.js` (start / end / restart events). No visible change.
- Tests: bus unit test; lifecycle browser test with real input (early exit, report, menu, replay, no stuck keys).
- QA tools: WebKit smoke with pass/fail; public-site check after each release.

## Live before V2
- a26294d (2026-12-03 15:30 UTC): last build published before the V2 work. CI browser gate was red on this commit (browser-p0: 24 passed, 12 failed).
