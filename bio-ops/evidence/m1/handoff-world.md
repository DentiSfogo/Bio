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

## Done 2026-12-10 (not committed; the coordinator integrates)
- **Splat stall fixes** (`sim/wb101-world.js`):
  - Screen radius clamp: viewport height / 8. Near cull 0.3 m.
  - Count governor:
    - 3 frames over 250 ms halve the count; 1 frame over 1 s quarters it; 2 s of frames under 20 ms double it, up to the tier count. Floor 4k.
    - Going down compacts the current sorted order in place: no re-sort, no blank frame.
  - `?splatn=N` forces a count, `?splatcap=N` caps it; automated browsers start at 15k.
  - No per-frame allocation; the buffer is uploaded only when a sort arrives.
  - `__marble` adds cap/tierN/forceN/frameMs/maxFrameMs/maxQuadPx.
- **Marble v2** replaces v1. Source: Marble 1.1 isPano from our 360° WB1 panorama, 489k splats.
  - Fit: `pack-world2.js` aligns all four walls, floor and ceiling (yaw −7.5°, scale x 2.614 / y 2.380 / z 1.865, mirrored z) with an exact covariance transform, inset 3 cm.
  - Crop: floor, baked booth and the south bay, each feathered over 10 cm (20.7k splats faded, 6.6k dropped).
  - Result: 150k splats, gz 2.31 MB.
  - The PBR shell (GW) now stays visible behind the splats as backstop.
  - Evidence: `/home/bio-dev/bio-release/v5.1/m1/world/splat-ewa/v1-vs-v2/` (CPU renders v1 vs v2, feather before/after).
  - Default ON only if QA's in-game P5/P6 ON/OFF pair (d3) shows an improvement over the PBR shell; otherwise it becomes opt-in `?splat=1` (coordinator decision).
- **Garderobe door** (`sim/art-rooms.js`):
  - Hinged leaf in the Zarge opening x 14.015..15.185, z 8.2; hinge on the east jamb; swings into the corridor.
  - API: `gmpDoorSet('spog', 0..1)`. The leaf moves in the frame loop (0.9 s per swing); the NAV collider is in place while it is under 0.3 open.
  - `window.GMPDOOR.spog`. Default open. `__mergeNo`. Node-tested.
- **Diagnostics** (`sim/gfx.js`):
  - `?prof=1`: `GPROF.fr` holds per-frame worldPre / batching / render ms, a GPU flush estimate, calls and tris.
  - `GPROF.top(n)` lists draw-call contributors by owning group + material.
  - `MRGDBG.ms/maxMs`.
- **WB1 hang** (QA a68bc07, also with splat=0):
  - Does not reproduce on 09a295c (QA c1b).
  - My 480×270 probes (s0, s0m0) answered every evaluate. The only long frames were 1.5–3.6 s at load, with or without batching (0 rebuilds).
  - Probe tool: `scratchpad/probe/wb1probe.js`, results in `/home/bio-dev/bio-release/v5.1/m1/world/probe/`.
- Hall data for the 3D agent's `art-hall-machinery.js`: bounds, lanes, props, cull zones.
- **WB1 hang understood** (probe s0b, P6, 480×270, prof=1):
  - Main-thread work per frame is small: worldPre 1.3 ms, batching 0.8 ms, render submit 9 ms.
  - The SwiftShader GPU flush takes 0.8–2.2 s per frame at 393 calls / 285k tris.
  - So the VPS "hang" is CPU raster that scales with pixels and calls; evaluates queue behind frames. It is not a JS loop.
  - Batching: 41 rebuilds over 40 s, never per frame.
- My ceiling LED row at z −2.3 is dropped under the 3D high-bay fittings for x −10.5..14.5; it returns with `?hallmx=0`.
- **F01 batching by material signature** (`sim/gfx.js`):
  - Untextured plain materials batch by their visible properties instead of material uuid; scene.js makes one material per mesh.
  - A member whose colour or emissive changes leaves its batch.
  - Before the fix, P4 drew 961 calls: 274 already batched (117 of them separately textured Basic signs), 409 unbatched plain meshes.
  - Node test: `scratchpad/mrgtest.js`.
  - Also batches quantized, normalized and interleaved attributes (optimised GLBs). Hall cells are 16 m × one storey × 12 m.
  - P5 after signature batching (before this step): 909 calls. Re-probe (480×270, splat=0, results in `/home/bio-dev/bio-release/v5.1/m1/world/probe/top2P*.json`):
    - P4: 961 → 854 calls. 200 Standard batches with distinct colours, 154 unbatched under groups, 109 unbatched direct scene meshes, 113 textured Basic signs.
    - P5: about 380 calls.
    - Next: list why the remaining 263 are rejected (transparent, radius > 4 m, `__mergeNo`) and atlas the sign textures.
- **F01 pass 2** (`sim/gfx.js`):
  - Sign atlas: static image/canvas maps go into 2048 px canvas pages with 6 px padding, mipmaps and UV remap. A redrawn texture leaves its batch. `?atlas=0` turns it off.
  - `GPROF.why()` logs the reject class per drawn mesh.
  - Radius limit raised to 9 m; hall cells are 16 m × storey × 12 m.
  - P4: 854 → 277 calls (why1P4). Remaining classes: big meshes (now allowed), skinned NPCs 38 (characters), singles 28, instanced 9, door 7, transparent 7.
  - Node tests: `/home/bio-dev/bio-release/v5.1/m1/world/{mrgtest,atltest}.js`.
- **Exposure and white balance per room** (`sim/art-rooms.js` gmpLook), set from mean colours of cand-09a295c vs t1–t5:
  - Exposure: hall .88, corridor .95, wb1 1.0, spog 1.04.
  - Light-colour multipliers (warmer, less green): hall [1,.965,.91], corridor [1,.97,.93], wb1 [1,.975,.94], spog [1,.985,.96].
  - `?roomlook=0` turns it off.
- Control room glazing (P4, t4): anodised mullions every 1.17 m, plus sill and head rail on the scene.js glass band (z 7.6, x 4.2..11.2) and on the x 11.2 side. One batch, `gmpCtrlGlass`.

## Done 2026-12-10, after the owner's art-direction correction
- WB1 interior splat is now OFF by default and opt-in with `?splat=1` (`wbwOff`). The reason is shown in `__marble` and on the perf line. Code and evidence are kept. Main-tree gate PASS.
- Exterior proposal at 0 CU: `/home/bio-dev/bio-release/v5.1/m1/world/exterior-proposal/`.
  - `exterior-reference-board.jpg`: built from existing frames and targets only.
  - `scenario-job-spec.md`: Marble 1.1 text-to-world, dry run 256 CU per world. Waiting for owner approval.
- Raster factor table at 480×270, P4/P5: `/tmp/claude-1003/s/023881550824/scratchpad/probe/factors.log`.
  - SwiftShader no longer gates (owner), so this is kept for reference only.
  - Biggest cost drops at P4: no image-based lighting (frame gap 936 → 310 ms) and Lambert instead of Standard (597 ms). Old cells / radius 4 m also gave 356 ms, but the run counts differ.

## P0 performance, 2026-12-10 (owner: "simplify and stabilize"; not committed)
- Room-entry freeze, own code: `gmpLook` swapped `scene.environment` per room. The two PMREM maps have different encodings, so every material reading it got a new program at each room boundary.
  - The swap is now off by default (`?roomenv=1` brings it back for A/B).
  - The Garderobe atlas gets the room map once as its own `envMap`.
- Warm-up (`gfxWarm`, sim/gfx.js):
  - `renderer.compile(scene, cam)` and `initTexture` on every image map.
  - Runs on the first frame (title), at the start of play, and for the room map if it arrives before play.
  - No full pass during play. Log: `GFXWDBG.log` = [tag, compile ms, upload ms, new programs, textures]. `?warm=0` turns it off.
- Batching: a member that changes colour, gets redrawn, moves or hides leaves its batch without a rebuild.
  - Its index range becomes degenerate (one partial upload). If the batch drew with that member's material, it switches to a live member's.
  - The 10 s re-merge pass runs only while geometry or texture counts still change, or the last pass merged something. A view change always runs one.
- No per-frame allocations: culling portal planes are written in place, a moving mesh reuses its zone object, and the merge tick builds no strings.
- The light scan in `gmpLook` runs every 300 frames at first, then every 3600.
- Splat when off: the URL is read once and `wbwTick` returns immediately.
- Unit check: `/home/bio-dev/bio-release/v5.1/m1/world/mrgtest.js` (moved, colour and first-member colour cases, degenerate range, material switch).
- Targeted long-task check: `/home/bio-dev/bio-release/v5.1/m1/world/lt-check.js`. It walks P3 Garderobe → corridor → hall with a real W key; results are in the next entry.
- Parked work (premium interiors, shell openings): `/home/bio-dev/bio-release/v5.1/m1/world/wip-premium/premium-interiors-wip.patch`. Not in the main tree.

## Blockers
None. There is no spending.

## Files (bio-world)
`sim/gfx.js`, `sim/art-shell.js`, `sim/art-rooms.js`, `sim/wb101-world.js` (new), the Garderobe door API in `sim/art-rooms.js`, `sim/scene.js` (room-shell parts only), `build.js` (MODS and vendor inlining), `sim/shell.html` (placeholder and vendor script tags), `vendor/{EffectComposer,ShaderPass,UnrealBloomPass,CopyShader,LuminosityHighPassShader,FXAAShader}.js`, `assets/gmp_*.jpg`, `assets/wb1_splat.bin`, `assets/env_ph_studio.hdr`, `assets/LICENSE.md` (rows), `docs/SLICE.md` (Marble location section).

Scratch tools (not in the repo): `/tmp/claude-1003/s/023881550824/scratchpad/splat/pack-world.js` (SPZ → world pack), `culltest.js` and `mrgtest.js` (unit tests), `hdrdown.js`.
Downloads: `/home/bio-dev/bio-release/v5.1/reuse/polyhaven/`, `/home/bio-dev/bio-release/v5.1/reuse/three-r128/`.
