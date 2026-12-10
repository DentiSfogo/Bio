# Handoff: Industrial 3D (WB-101 station, gowning room materials)
Updated 2026-12-09 (late). Owner of: `sim/art-wb101.js`, `sim/dev/wb101-station.html`, `assets/props/wb101_*.glb`, `assets/wb1_*.jpg`. Also edited (slice assignment): `sim/art-spog.js` (gowning cabinets, bench, helmets, coveralls).
Status words: PASS / FAIL / BLOCKED / NOT RUN. Gate: `node tools/quality-gate.js --no-browser` PASS at the last edit. No browser evidence from me since the QA-queue rule; all captures go through QA agent a28770e13febeced2.

## Done
- WB-101 station, procedural base + six Scenario hero GLBs (terminal, scale, printer, feeder, drum+trolley, booth), procedural fallback per part. API: `wb3dBuild()`, `wb3dTick(snap,dt)`, `WB3D.anchor`, `WB3D.replace/restore`. All values from `wbSnap()`.
- PASS (earlier dev-page run, real controller): station 55 draw calls, 57.6k triangles; hero mode no console errors; scenarios normal flow, sensor-fault alarm, wrong label.
- Booth: Scenario PBR stainless (assets/wb1_ss_*.jpg, wb1_perf_*.jpg, 512 px), `gmpUseEnv` reflections, key light `wb3d-keylight` + emissive diffuser/LED strip bound to `snap.hood`.
- Booth machinery (NOT RUN visually): folded front flanges with rivets, bullnose bench lip, four weld seams (ripple texture), flanged extraction duct up to the 3.60 m ceiling with bolts, damper (lever bound to hood), earthing strap, dP gauge needle on its own pivot (hood-bound).
- Terminal face: takes `wbTerminalCanvas(2048,875,{style:'indicator'})` from the UI module; own `drawTerm` is fallback only.
- Gowning room (art-spog.js): brushed-stainless cabinets/plinth/bench (metalness .5-.55 after near-black fix), perforated vents, white helmets, one white coverall on the west rail.
- Reuse check: Poly Haven has no usable stainless/cabinet asset; recorded in assets/LICENSE.md. No Scenario spend by me.

- P6 clutter fix (gate PASS, visually NOT RUN): fx.js `propsBuild()` builds a legacy WB1 equipment group at E.WB1 (bench, panes, printer, pole, 'FLOW AUS kg' terminal, floor plate); `art-wb101.js` now hides it (keeps cylinders + 2.7x0.9 return wall). `WB3D.legacyHidden` = count.
- Blender optimisation DONE (numpy from owner-approved extraction): terminal/scale/printer/feeder/drum re-exported by `blend_opt.py`; part names identical, anchors identical (node check), station triangles 69.1k -> 56.2k, wb101_*.glb total 1.93 -> 1.46 MB (under the 1.5 MB cap). Swapped into assets/props (booth stays the Node-trimmed 240 KB). Node-trimmed originals backed up in scratchpad `glb_trim/`. Route/visual check NOT RUN (needs QA capture).

- Booth HMI panel (UI `wbBoothHmiCanvas(1024,576)`) mounted on the canopy fascia (booth-local x .62, y 2.2); `WB3D.hmi`, `WB3D.press(hit)`, `WB3D.anchor.boothHmi`. Gameplay must raycast `wb3d-booth-hmi` and call `WB3D.press`. NOT RUN visually; station draw-call estimate now ~59.

## In progress / awaiting QA (NOT RUN)
- P6 + close frames d1-d5 (round 4), P1/P2 recapture after the near-black locker fix, terminal face capture (UI + 3D confirm net-weight size).
- Draw-call count of the station (estimate 58, cap 60) not measured.

## Next
1. Read QA pairs and fix the largest gap per pose (stainless tone vs target, interior contrast, duct clipping, needle/damper direction).
2. After QA confirms the UI terminal face: delete `drawTerm`, `TW/TH` fallback and the dev-page-only path.
3. Gowning room: blank number plates, helmet shelf geometry, coverall rail detail; check against P2 target.
4. Optional: feeder cable stub from the cable gland, gauge scale ticks, trolley weld beads.

## Blockers / risks
- Blender: system Blender lacks numpy (glTF importer unusable) -> GLBs trimmed in Node (`glbtrim.js` in scratchpad), images resized with ffmpeg. BLOCKED for Blender-based optimisation.
- GLB total 1.93 MB (> 1.5 MB cap I set); booth 240 KB, drum 533 KB, scale 406 KB, terminal 388 KB, printer 198 KB, feeder 162 KB.
- Needle sweep direction is derived from model axes, hood on/off swing NOT RUN (belongs in the route test).

## Files
sim/art-wb101.js, sim/art-spog.js, sim/dev/wb101-station.html, assets/props/wb101_{terminal,scale,printer,feeder,drum,booth}.glb, assets/wb1_{ss_c,ss_n,ss_r,perf_c,perf_n}.jpg, assets/LICENSE.md (section WB-101 station materials), this file.
Scratch (not in repo): /tmp/claude-1003/s/023881550824/scratchpad/3d/ (shots.js, glbtrim.js, node-hero.js).

## Hall machinery (P4) - sim/art-hall-machinery.js (2026-12-10)
- Done (code + node regression, NOT yet seen in a browser): new module registered after ART_ROOMS (build.js MODS `ART_HALL_MX`, shell.html placeholder). Generates three overhead pipe racks (insulated/stainless/service-colour pipes, flanged spools, bands, trapeze hangers; y 3.05-3.5, z -3.3 / -0.8 / 1.2, x -10..14), a cable tray (z 1.95, y 3.0), four jacketed vessels on legs with agitator drive, manway, sight glass, nozzles, risers with valves, three with platform + caged ladder + yellow railing, three pump skids on plinths (z -0.9), a four-level low pipe bank at the back wall (z -4.0, x -7.2..13.8, with valves) and six LED high-bay fittings (y 4.1).
- Budget (measured in node): 32 draw calls (<=40), 31.8k triangles (<=150k). Merged per (12 m cell, material). `?hallmx=0` disables. Colliders registered with artBlock(0,...). GLB reuse (prop_valve) evaluated and skipped: unverified orientation, Tripo material mismatch.
- Test: sim/test/regression-hallmx.js (gate check `hall-machinery`): budget, lanes, WB1/SPOG boxes, rings, aisle below 2.6 m, determinism.
- Next: QA capture of P4 (and A/B `?hallmx=0`); tune density/colour after seeing it; check route-analysis with the new colliders.

## Scenario machinery pipeline: specs sent to lead (2026-12-10, no jobs run by 3D)
Ranking (generation beats procedural): 1 jacketed stainless reactor/vessel (HY1/R1-R3 are state-driven in engine.js, hall vessels, P4 gap), 2 manual handwheel valve (instanced everywhere, replaces Tripo valve.glb), 3 conical dryer T1 (state-driven, floor 0, P4 right side; later, via Opus edit/high).
Not worth generating: booth/terminal/scale/printer/feeder/drum (Opus heroes exist, Blender-optimised), pumps (no pump state in the engine: static only), pipes/racks/cable trays/LEDs (procedural merge is better and cheaper).
Specs (lead runs dry-runs/jobs): A) gpt-image-2 high 3072x1152 4-view sheet 57 CU; B) model_scenario-claude-opus-5-5-3d high, 4 images, faceBudget 20000, glb/triangles, ~300 CU; C) same model standard, text only, faceBudget 6000, ~100 CU. Total ~457 CU of ~500. Rigging service not bought: pivots set in Blender, motion driven from state in code.

## Generated reactor, offline preparation (branch 3d/reactor-prep, not merged; P0 freeze)
- Asset: assets/props/reactor.glb (943 KB, 19,760 tris, 26 named parts, 512 px JPEG textures) from job_EawxtguxLZtr9votJxUDd8uQ; source assets/src/reactor.blend; optimiser tools/pipeline/glb-optimise-textures.js. Pivots checked in node: shaft on the axis, manway hinge at the cover edge (hinge axis local Z, negative angle opens), handwheel and needle centred on their origins; dial is blank (rxMount overlays a 0..6 bar scale).
- sim/art-reactor.js: RX constants, rxFind, rxBind (agitator rpm, bottom valve, pressure needle; manway has no engine state and stays closed), rxPivotCheck, rxMount. Not wired into reactorM yet.
- Hall vessels: art-hall-machinery.js rebuilds the group with the GLB vessels when artGlb('prop_reactor') has parsed (procedural vessels stay as fallback; ?hallrx=0 forces them). 34 draw calls, 101k tris (limits 40 / 150k). Pump skids moved to z -0.7 / x -4.9 to clear the new platform footprints (collider overlap test added).
- Tests (gate): reactor-asset (6 checks), hall-machinery (18 checks). Gate PASSED in the worktree.
- M2 step not done on purpose: HY1/R1-R3 reactorM keeps its liquid, internal agitator, cut-away clipping (SECT, CLIP planes), nozzle piping and seal pot as procedural pieces; swapping the shell needs nozzle anchors from the GLB, clipMat on the GLB materials and QA captures.
