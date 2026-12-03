# Changelog — public demo (https://dentisfogo.github.io/Bio/)

Each public release is a tested milestone of `bio/integration-v2`, fast-forwarded to `demo/ot-review-2026-12-04` (the Pages source).
The build identifier is shown at the bottom of the title screen ("Build <commit> <date>") and in `<meta name="bio-build">`.
Training-simulator prototype: generic process, illustrative data, no site SOPs, not a qualification. Human SME review pending.

## Unreleased (bio/integration-v2)
- Integration adapter: `sim/bus.js` (module notifications) and `sim/lifecycle.js` (start / end / restart events). No visible change.
- Tests: bus unit test; lifecycle browser test with real input (early exit, report, menu, replay, no stuck keys).
- QA tools: WebKit smoke with pass/fail; public-site check after each release.

## Live before V2
- a26294d (2026-12-03 15:30 UTC): last build published before the V2 work. CI browser gate was red on this commit (browser-p0: 24 passed, 12 failed).
