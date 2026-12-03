# BIO — rules (persistent)
- Browser game, plain JS + Three.js r128. `node build.js` -> index.html (offline) / index-cdn.html. Modules in sim/*.js share one scope; later ones wrap earlier functions.
- Default language German (Swiss Standard); no Italian visible/audible. Strings: acL(it,de)/t(). 
- Never claim success without real browser input (no teleport/state mutation as evidence). Don't weaken tests.
- No Codex, no push/publish, no spend, no personal connectors (Gmail, Drive, IBKR, Trading Alpha).
- BIO is a training-simulator prototype: no Lonza-specific data, no real qualification claims.
- VPS: no GPU; browser via tools/qa/env.js (+ ~/.local/chromium-libs). Max one browser at a time.
- Gate: `node sim/test/run.js; field.js; regression-*.js; node build.js`.
- State: docs/PROGRESS.md (next actions), docs/acceptance.json, docs/OWNER_SPEC.md.
