# Changelog — public demo (https://dentisfogo.github.io/Bio/)

Each public release is a tested milestone of `bio/integration-v2`, fast-forwarded to `demo/ot-review-2026-12-04` (the Pages source).
The build identifier is shown at the bottom of the title screen ("Build <commit> <date>") and in `<meta name="bio-build">`.
Training-simulator prototype: generic process, illustrative data, no site SOPs, not a qualification. Human SME review pending.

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

## Unreleased (bio/integration-v2)
- Integration adapter: `sim/bus.js` (module notifications) and `sim/lifecycle.js` (start / end / restart events). No visible change.
- Tests: bus unit test; lifecycle browser test with real input (early exit, report, menu, replay, no stuck keys).
- QA tools: WebKit smoke with pass/fail; public-site check after each release.

## Live before V2
- a26294d (2026-12-03 15:30 UTC): last build published before the V2 work. CI browser gate was red on this commit (browser-p0: 24 passed, 12 failed).
