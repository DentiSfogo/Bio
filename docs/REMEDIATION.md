# Remediation log — owner rejection of the playable release

This file records what was reproduced **before** any fix, what was changed, and the evidence after.
Nothing here is a claim of regulatory compliance, validated training or a plant digital twin.

## 1. Baseline (commit `01a736c`, before any edit)

Environment: Linux container, Node 22, Google Chrome headless with SwiftShader (software WebGL), no GPU,
no WebKit/iOS engine available. All browser checks use real input events through the Chrome DevTools Protocol
(`sim/test/e2e/harness.js`), not synthetic DOM clicks.

| # | Finding | How it was reproduced | Baseline result |
|---|---------|-----------------------|-----------------|
| 1 | `sim/world.js:193–200` pointer drag only rotates the camera; nothing can be manipulated | `sim/test/e2e/p0.js`: press on a manual-valve lever / earthing clamp and drag | No manipulation exists. Valves and clamps are instant toggles in `gmUse` (`sim/game.js:45–46`); 12 valve/clamp checks fail |
| 2 | `sim/world.js:195` Tab shortcut needs `document.body` focus | click a HUD button (focus stays on it), press Tab | Tablet does not open: `e.target===document.body` is false |
| 3 | `sim/gta.js:53–60` tablet closed at entry, hints vanish after 7 s | start a mission, wait 9 s, look for help | No persistent help entry exists; `H` does nothing |
| 4 | `sim/game.js:37–39` objective guidance is truncated | start mission 2, compare HUD text with the full guide sentence | `gmWayText()` cuts at the first `:` or `.`; mission 2 shows no objective pill at all for a DCS instruction |
| 5 | `sim/nav.js:19–20` straight-line fallback | ground floor, 277 standing points × 39 hotspots, all pairs closer than 4.5 m | 359 of 837 short straight trails cross a wall or an obstacle (`baseline/nav-straight-line.json`) |
| 6 | `sim/guide.js:201` latched completion | wear base PPE, take the helmet off again | Guide stays on the next item; the unmet PPE prerequisite is not shown again |
| 7 | `visual-audit/report.json` boot timeout | `node sim/test/browser-audit.js` | Times out at `simulator boot`. Root cause: the audit waits for `.academy`, which is no longer the first screen since the direct-entry title (`sim/gta.js`). The simulator itself boots (`window.SIMDBG` present, 0 script errors). **Stale test, not a boot failure.** |
| 8 | Browser tests not in the gate | `quality-gate.json`, `.github/workflows/simulator-qa.yml` | Only Node model tests and the build are listed; workflow triggers on another branch name |
| 9 | Audio tests do not prove audible playback | `sim/test/regression-training.js` | Checks only `sfxMachine()` numbers in Node; no browser signal measurement |
| 10 | No recorded audio assets | `assets/` | All sound effects are procedural Web Audio; only voice lines have a recording loader |

Raw logs: `docs/remediation/baseline/`. P0 gate at baseline: **7 passed, 30 failed**.
