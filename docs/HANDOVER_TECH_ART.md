# Handover: tech-art agent (a91044cd) — state at checkpoint, 2026-12-03 ~16:25 UTC

## Repository state
- Worktree `/home/bio-dev/Bio/.claude/worktrees/agent-a91044cd99c81f992`, branch `worktree-agent-a91044cd99c81f992`, fast-forwarded to `demo/ot-review-2026-12-04` @ 8e7f347, then two local commits (not pushed, not merged):
  - `3bbc7b4` art pass: shell, lights, floors, rack, pipe hardware, instruments, reactor detail, CC0 textures, Tripo GLB props, `tools/qa/art-shots.js`
  - `76e7c3d` stairs detail, hood + cabinet GLB, equipment extras (working tree clean after this commit; checkpoint commit follows with this file)
- Gate: `node tools/quality-gate.js --no-browser` = **GATE PASSED** (run before both commits). A Node smoke test of the art modules with stubbed DOM ran clean (all build steps execute); it is not a render test.
- **No real-browser evidence exists for this work.** The browser lock was held for 30+ min by other agents (audit hold + ~10 queued runs); my queued run (`art-shots.js both`) was cancelled at the handover request and never started. Nothing visual has been verified; expect first-run problems (see Risks).

## What was added (all additive, cosmetic)
- `sim/art.js` (core: batch merger `artBatch`, PBR/canvas helpers, materials, gauge + tag-plate atlases, `artBlock`), `sim/art-shell.js` (first-person shell: hall ceiling with lift hole, front/side walls, plant facade + translucent windows, roof, ceiling lights, 2 movable point lights with colour temperature per area, exposure/hemisphere follow the view; floors: epoxy flake apron, zone finishes, safety markings, wear layer; round HVAC duct, sprinkler line; cable trays, duct joints, pipe clamps on every floor), `sim/art-equip.js` (pipe flanges/shoes/hangers from every TubeGeometry, gauges, transmitters, E-stops, reactor load cells/PSV/instrument heads/davit/drive cowl, filter drip trays, Z1 hazard skirt, N1/T1 load cells, cladding texture, stairs risers/nosings/posts/guard rails/level signs, PPE/GHS/exit signs, GLB loading with fallback, entry point).
- Hooks: `build.js` MODS + `sim/shell.html` placeholders (`ART`, `ART_SHELL`, `ART_EQUIP`) — shared files, small change. `sim/scene.js`: `window.ARTP.drums/shower` registry and `VIS[id].drvP` (primitive gearbox + motor) so GLBs can replace them. Shell is added to `W3.props.fpOnly` (hidden in orbit view).
- Collision added only through NAV rectangles (`artBlock`): hood in lab (floor 0), cabinets along the back wall (floors 0–3, x -9.2/-7.9, z -4.7..-3.8), pallets in the warehouse west strip (2 rects). Nothing else changed in gameplay/interaction code.
- Tuning knobs (runtime, `window.ARTDBG`): `kExp` 1.25 (fp exposure factor), `kHemi` 2.2, `ia` .95 (plant fill light), `ib` 1 (room light). Expect to tune after the first screenshots.

## Assets
- CC0 (ambientCG, 512 px JPG q5): `clad_*` Metal051A (insulation cladding, used), `tile_*` Tiles107 (lab/changing floors), `tread_*` DiamondPlate008A (lift floor, stair risers). Plaster001 was downloaded and removed again (unused). Recorded in `assets/LICENSE.md` + `assets/manifest.json`.
- Tripo Studio GLBs in `assets/props/` (HD v3.1, text prompt only, 20k faces, 2K tex, no PBR; decimated with gltf-transform/meshoptimizer, WebP textures; pipeline in the scratchpad, see "Reproduce"). Task IDs also in `assets/props/manifest.json`:
  | file | task_id | use |
  |---|---|---|
  | cart.glb | 01a23c9b-3943-7973-a7bc-135c463be1d3 | **delivered, not wired in** (interaction agent owns the cart) |
  | drum.glb | 01a23c9d-7d99-7c57-8521-aacebd63031a | replaces static procedural drums (`ARTP.drums`) |
  | shower.glb | 01a23ca0-17ba-76ea-a818-2f60807b6b92 | emergency shower + eye wash at (-10.5, 4.0) |
  | pallet.glb | 01a23ca1-29fe-73ee-89ea-07c50f4567c6 | 3 extra pallets, warehouse west wall |
  | valve.glb | 01a23ca4-42e9-7924-a344-b474ae062e40 | ball valves on process lines (skips manual-valve spots) |
  | drive.glb | 01a23ca7-d451-7a9b-9124-78b8909b3fe0 | agitator drive on the 4 reactors (hides primitive gearbox + motor) |
  | hood.glb | 01a23cab-02df-7125-97f7-4e84c7523580 | fume hood, lab east wall |
  | cabinet.glb | 01a23cad-3c63-7469-b710-9a74657d57fc | control cabinets, back wall |
- Tripo usage: 8 successful generations (1 further request was rejected `concurrency_limit_reached`, nothing created). Reference estimate ~25 credits each (15 HD v3.1 + 10 2K texture) = ~200 credits; real balance not queried, not verified. **No Tripo task is pending.** No ElevenLabs or other paid generation was started by this agent.
- Terms recorded in `assets/LICENSE.md`: Tripo Terms (v. 2026-11-13) s.5.2 — paid outputs commercial; free outputs CC0 waiver; commercial use allowed either way, no attribution; the account plan is not verifiable from here (owner to confirm before a commercial release). Build size: `index.html` 9.8 MB (limit ~25 MB).
- `cart.glb` swap-in note: unit model, ~1 m long (X), handle at one short end, origin bottom-centre; scale to 0.9 m length; wheels are part of the mesh (castors do not spin separately).

## Risks / not verified (all need a real browser)
- GLB orientation is guessed (`artPlaceFacing` picks the narrow footprint side as the front; drive faces +z; shower yaw 0): hood, cabinets, shower may face the wrong way — flip `ry` in `artProps`.
- Lighting balance is a guess: first-person interior may be too dark or hot; the shell removes direct sun from the hall and plant floors except through facade windows. Adjust `kExp/kHemi/ia/ib`.
- Possible z-fighting / clipping: zone floor overlays (y .0058–.0615), wear layer, facade vs rail at z 4.6–4.78, cable tray vs reactor lines at y+4.05.
- Perf not measured. Estimated draw-call impact: ~100 merged meshes + ~35 GLB clones, +2 point lights. Baseline (from an interrupted earlier run, one view): 414 calls / 148k tris / 277 textures. Governor tiers untouched.
- User reports "all stairs still very buggy": **not investigated by this agent** beyond reading the code (flight geometry/rotation in `scene.js` looks consistent with `STAIRS`/`plMove`; movement bugs belong to the gameplay agent). My stair additions are visual only.
- The pasted voice-acting/ElevenLabs mission was **not started** by this agent (no ElevenLabs tools in this agent, outside tech-art scope).

## Resume
1. Baseline build for "before": `mkdir -p /tmp/base && git show 8e7f347:index.html > /tmp/base/index.html`.
2. `node build.js`, then `flock /home/bio-dev/bio-release/browser.lock node tools/qa/art-shots.js both "" /tmp/base` → `art-before-*.png`, `art-after-*.png` in `/home/bio-dev/bio-release/screenshots`, perf JSON in `/home/bio-dev/bio-release/reports/art-perf-*.json` (12 fixed views: ground floor, warehouse, weighing booth, control room, reactor floor, filter/centrifuge, nutsche, stairs bottom/top, charging floor). Capture only, not gameplay evidence (teleport + HUD hidden).
3. Look at the images, tune, re-run (`art-shots.js art-after view,view` for single views), then gate + commit.
4. GLB processing: `tools/pipeline/process-glb.mjs in.glb out.glb <tris> <texpx>` (needs `gltf-transform` + `meshoptimizer` + `sharp` script (decode meshopt, weld, simplify, centre pivot below, WebP textures; packages installed outside the repo). Tripo's native GLB is meshopt-compressed; three r128 GLTFLoader cannot read it, so every Tripo file must be re-processed before use.
