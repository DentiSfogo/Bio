# Handoff: World and Art Direction (bio-world), vertical slice entrance → PPE → WB-101

Updated 2026-12-10, early morning UTC. Base: commit 3ff03ed (slice snapshot). The changes since then are uncommitted (listed below).
Browser captures go through QA only (agent a28770e13febeced2, `tools/qa/slice-pairs.js`); bio-world starts no browser jobs.

## Done
- **Route look (loop 0).** Files: `sim/gfx.js`, `sim/art-shell.js`, `sim/art-rooms.js`, `sim/scene.js` (room-shell parts).
  - Scenario PBR sets: floor, wall, ceiling, grille and door laminate, in world-space metre UVs.
  - Coves and contact AO strips; flush LED panels; neutral 4000–4500 K light.
  - Closed grey background, so there is no mountain sky.
- **Closed WB1 dispensing room** (`gmpWb1Room`, `sim/art-rooms.js`).
  - Bounds x −16.30..−10.75, z −1.00..3.35, ceiling 3.60 m. Panel walls carry real colliders (artBlock).
  - Open entrance bay on the south side: x −14.95..−10.75, clear height 2.35 m.
  - Five LED panels with halo; material-lock door (door_laminate, vision window, interlock lamp) on the back wall at x −15.65; ΔP gauge on the west wall.
  - Exterior skins facing the hall.
  - The PBR walls and ceiling sit in group `GMP.wb1.GW`; the Marble shell replaces them.
- **Marble hybrid** (`sim/wb101-world.js`, asset `assets/wb1_splat.bin`).
  - **Renderer replaced (owner priority):** real Gaussian splats after antimatter15/splat (MIT).
    - EWA covariance projection, exp(−r²/2) alpha, premultiplied back-to-front blending, depth-tested against the station and floor.
    - The CPU 16-bit counting sort runs only when the camera moves or turns: 1.6 ms for 93k splats in Node on the VPS CPU.
  - Checked offline:
    - Quaternion convention: wall and ceiling splats are flat along their normal, median |n·expected| about 0.98.
    - CPU reference render of the same math: `/home/bio-dev/bio-release/v5.1/m1/world/splat-ewa/cpu-reference-p5-and-room.jpg`. It shows the photographic room with door, gauge and LED ceiling.
  - Pack: 93.3k splats. The crop drops the floor, and removes the booth volume and the strip x −12.2..−10.95, z < 2.5 up to y 3.45. The east wall stays PBR, because the Marble world has no wall there.
  - **Perf requirements (coordinator, QA):**
    - Unpack and sort run in a Web Worker (main-thread fallback, reason in `__marble.worker`). Nothing is drawn before the first sorted order arrives.
    - Sorting happens only when the camera moves ≥0.1 m or turns ≥2°: 2.2 ms for 93k splats warm (Node).
    - Levels: min 15k, low 40k, medium 80k, high 200k, with the gfx tier as the ceiling. Real users start at low; automated browsers start at min.
    - Governor: 2 s of frames over 33 ms steps down one level; a frame over 1 s drops straight to low/min; 2 s of frames under 20 ms steps up one level.
    - Not drawn when the room box is outside the camera frustum.
    - `?splatcap=N` is a hard ceiling.
    - `__marble`: tier/tierMax/cap/splatcap/sortMs/sortMaxMs/overdraw/maxFrameMs/loadMs/worker. The `?perf=1` line shows tier, sort and overdraw.
  - **QA run on a68bc07:** the disc renderer blocked the VPS main thread for more than 45 s. The new renderer starts at 15k for bots; overdraw estimate ~100x at full count, so fill dominates on SwiftShader.
  - **v2 world:** Marble 1.1 from our 360° WB1 pano, launched by the coordinator. `pack-world2.js` (scratch, copied to m1/world/splat-ewa/) fits all four walls, floor and ceiling with per-axis scale and an exact covariance transform (Jacobi, error 4e-13). `align2.js` finds yaw, wall planes and floor/ceiling. Waiting for `wb1-marble-pano-500k.spz`.
  - Not yet seen in a browser. The GLSL has not been compiled in a real WebGL context; QA's capture is the first run.
  - One instanced draw of depth-writing discs.
  - Drawn whenever the player or the camera is in or in front of WB1, at every render tier.
  - Status is reported in three places: `window.__marble`, the `?perf=1` overlay line, and a console.warn on failure. `?splat=0` is the comparison switch.
  - The location is written down in the file header and in `docs/SLICE.md`.
- **Post stack** (`sim/gfx.js`, three.js r128 `examples/js` vendored byte-identically).
  - Pipeline: scene → sRGB target → UnrealBloom (threshold .93) → FXAA.
  - On for real users at high and medium tier. Off in automated browsers unless `?post=1`, which keeps gate timing unchanged.
  - SAO and Reflector are not used: both render the scene a second time and break the draw-call budget.
- **F01 draw calls** (`sim/gfx.js`):
  - Portal culling through the Garderobe door and the WB1 bay. It patches `THREE.Frustum.intersectsObject` only, and is unit-tested in Node.
  - Small-detail cull below 1.5 px.
  - Static batching by material per 8 m cell or room. Originals stay in the scene (raycasts and references unchanged) and are only skipped by the renderer. A batch rebuilds when an original moves, hides or changes material. Unit-tested in Node.
  - Switches: `?cull=0`, `?merge=0`.
- **Per-room look** (`gmpLook`, `sim/art-rooms.js`).
  - The white rooms use the bright room environment: the Scenario pano by default, `?env=ph` for Poly Haven Photo Studio 01 (CC0 HDR).
  - Exposure ×1.06 in the Garderobe and ×1.04 in WB1. `?roomlook=0` switches it off.
- **P4 hall** (`gmpHall`, `sim/art-rooms.js`).
  - Overhead pipe bundle: 5 pipes (stainless and painted steel) along the hall edge at z 4.1–4.5, y 3.5–3.9, with colour bands every 6 m and trapeze hangers every 3 m.
  - Linear high-bay LED rows under the level-1 grating at y 4.3 (z −2.3 / 0.3 / 2.4), left out above the WB1 room.
  - All batched by material, about 8 draw calls, no shadows, nothing below 3.4 m, so NAV is untouched.
- **Anisotropic filtering** (x8) on repeated textures, against grating and floor moiré. It runs inside the batching pass, so `?merge=0` turns it off too.
- **Garderobe door leaf** (`gmpSpogDoor`): door_laminate leaf held open flat on the corridor side of the wall (x 15.2–16.4, z 8.11), with a hold-open magnet and a small collider strip (artBlock x 15.22..16.5, z 8.07..8.15).
- **Hall props** (dropped for now by the owner, but already in the tree):
  - A second pipe level with a cable tray.
  - Four pump skids and four cabinets along the back wall, inside the 0.9 m strip NAV never enters (z −5.15..−4.35). No new colliders.
  - `tools/route-analysis.js` was run. It analyses guidance stops only, not geometry, and is unchanged.
- **Licences** (`assets/LICENSE.md`): rows for the gmp_* files, wb1_splat.bin, env_ph_studio.hdr and the vendor post files (three.js MIT, with copyright notice).

## In progress / waiting on QA
- Round 2b, requested from QA:
  - P5 and P6 with and without `?splat=0`, one of each with `&perf=1`.
  - A walk-in frame at the WB1 bay: camera (−12.85, 1.65, 4.3), ry 0.
  - P2/P3/P4 draw calls with `?cull=0&merge=0` vs the default.
  - Env A/B: `?env=ph`.
- Draw-call target: ≤150 calls per view. Loop 1 was P2 939, P3 1,464, P4 2,077, before culling and batching. No browser numbers yet for the new build.

## Next
0. Read QA's splat=1 / splat=0 frames for P5, P6 and the walk-in. If the room reads wrong (layout, scale, style), write the regeneration brief for a Marble 1.1 rerun from new key art that matches the WB1 bounds. The coordinator spends the credits; bio-world does not.
1. Read QA's round 2b numbers. If P2–P4 are still above 150 calls, list the largest unmerged materials per view and merge or atlas them.
2. Tune the exposure and env choice per room against t1–t6, using QA's pairs.
3. P4: judge the pipe bundle and LED rows on QA's P4 pair. If t4 density is still short, add a second rack level and reuse existing hall props, batched.

## Blockers
None. There is no spending.

## Files (bio-world)
`sim/gfx.js`, `sim/art-shell.js`, `sim/art-rooms.js`, `sim/wb101-world.js` (new), `sim/scene.js` (room-shell parts only), `build.js` (MODS and vendor inlining), `sim/shell.html` (placeholder and vendor script tags), `vendor/{EffectComposer,ShaderPass,UnrealBloomPass,CopyShader,LuminosityHighPassShader,FXAAShader}.js`, `assets/gmp_*.jpg`, `assets/wb1_splat.bin`, `assets/env_ph_studio.hdr`, `assets/LICENSE.md` (rows), `docs/SLICE.md` (Marble location section).

Scratch tools (not in the repo): `/tmp/claude-1003/s/023881550824/scratchpad/splat/pack-world.js` (SPZ → world pack), `culltest.js` and `mrgtest.js` (unit tests), `hdrdown.js`.
Downloads: `/home/bio-dev/bio-release/v5.1/reuse/polyhaven/`, `/home/bio-dev/bio-release/v5.1/reuse/three-r128/`.
