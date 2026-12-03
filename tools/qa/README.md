# QA tooling

Browser tests drive the real game in Chromium through Playwright. They are not part of the game build.

    node tools/qa/serve.js 8765          # serve the repo for manual play-testing
    node tools/qa/perf-baseline.js       # draw calls / triangles / fps on the title screen and in first person

- `env.js` finds `playwright-core` (`npm i -g @playwright/cli`, or set `PLAYWRIGHT_CORE`) and, on machines without root,
  adds Chromium's system libraries from `~/.local/chromium-libs` (packages fetched with `apt-get download` and unpacked
  with `dpkg -x`: libnspr4 libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libxcomposite1 libxdamage1
  libatspi2.0-0t64 libavahi-common3 libavahi-client3).
- Without a GPU, WebGL runs on SwiftShader: the full-quality game renders at about 1 fps there. `probe.js` therefore
  offers `LITE`, a **test-side** render reduction (no shadows, no MSAA). Tests that use it say so; visual evidence is
  captured at full quality. Set `BIO_GL=gpu` on a machine with a GPU.
- The game clamps frame time to 0.1 s, so at low fps it runs in slow motion: tests wait for conditions, never for time.
