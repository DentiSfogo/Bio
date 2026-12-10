# Vertical slice: entrance → PPE → WB-101 (owner reset 2026-12-09)

One playable experience at the quality bar, before any other room. V5.1 contracts stay in force
(PRODUCT-SPEC, ACCEPTANCE, WB-101 runtime contract, synthetic content, no runtime AI).

## Method
Scenario's three.js game-world skill (local copy, read-only reference, scripts not run as-is):
`/home/bio-dev/bio-release/v5.1/scenario-skill-threejs/src/scenario-threejs-game-world/`
(read SKILL.md, references/aaa-bar.md, production-order.md, render-recipe.md, world-building.md, presentation.md, testing.md).
- A full-size pair decides: our frame left, target still right, same camera.
- Look loop per pose: capture → pair → name the largest gap → fix it → capture again. At least 4 loops per pose,
  each gap written in `docs/SLICE-LOOK.md` (pose, loop, gap, owner, fixed in build id).
- Functional proof on the VPS with real input; graphics judged on the owner's Mac GPU via the preview.

## Grading poses (camera at eye height, 960×540 and 1920×1080, same pose every loop)
| Pose | Where | Camera (x, z, yaw, pitch) | Current frame | Target still |
|---|---|---|---|---|
| P1 | Garderobe entry | 14.6, 8.62, π, −0.06 | slice/poses/p1-entrance.png | slice/targets/t1-entrance.jpg |
| P2 | PPE lockers | 15.2, 9.3, 0.92π, −0.10 | slice/poses/p2-ppe-lockers.png | slice/targets/t2-ppe-lockers.jpg |
| P3 | PPE exit door | 15.2, 11.3, 0.25, −0.02 | slice/poses/p3-ppe-exit.png | slice/targets/t3-ppe-exit.jpg |
| P4 | Corridor / hall | 14.6, 6.4, π/2, −0.04 | slice/poses/p4-corridor.png | slice/targets/t4-corridor.jpg |
| P5 | WB1 front | −13.5, 3.9, 0, −0.10 | slice/poses/p5-wb1-front.png | slice/targets/t5-wb1-front.jpg |
| P6 | WB-101 operator view | operator at station after wb101Launch('guided') | slice/poses/p6-wb1-operator.png | slice/targets/t6-wb1-operator.jpg |
| P7 | Tablet OS in hand at WB1 | P6 + tablet open (Tab) | — | slice/targets/t7-tablet.jpg |
Paths are under `/home/bio-dev/bio-release/v5.1/`. UI system targets: `scenario-assets/ui/tablet-concept-A-light.jpg`,
`ui-kit-board-A.jpg`, `icon-sheet-A.png`, `hmi-ref-weighing-terminal.jpg`, `hmi-ref-reactor-dcs.jpg`.

## Where the Marble world is rendered (WB1, `sim/wb101-world.js`)
- Garderobe door: hinged leaf in the opening x 14.015..15.185 at z 8.2, hinge on the east jamb, opens into the corridor;
  `gmpDoorSet('spog', 0..1)` (gameplay, from the PPE interlock) animates it in the frame loop, collider while under 0.3 open.
- Room: WB1 dispensing room on the ground floor, x −16.30..−10.75, z −1.00..3.35, ceiling 3.60 m (`gmpWb1Room` in
  `sim/art-rooms.js`); the WB-101 booth and station stand inside it against the back wall (z −1.00).
- Entrance: open bay on the south side, x −14.95..−10.75 at z 3.35, clear height 2.35 m, facing the hall aisle (z 3.85).
  The material-lock door with vision window and interlock lamp is on the back wall at x −15.65 (closed, look only).
- Route from the Garderobe: Garderobe door (x 14.0..15.2, z 8.2) → corridor (z 4.7..7.5) → west along the corridor /
  hall aisle (z ≈ 3.85) for about 28 m to x ≈ −13 → north through the bay.
- Poses: P5 (−13.5, 3.9, ry 0, pitch −0.10) looks in through the bay; P6 is the operator at the station inside.
- The splats draw whenever the player or the camera is in or in front of the room (x −18..−7.5, z −2.5..7.6, ground
  floor); the splat walls sit 3 cm inside the PBR walls/ceiling, which stay as backstop; colliders stay real geometry. Status: `window.__marble`
  `{on,n,reason,visible}` (default OFF since the owner art direction of 2026-12-10: interiors are PBR; `?splat=1` opts in), `?perf=1` line "Marble WB1: on · 150.0k splats · sort … ms" (v2 from the 360° WB1 panorama; `?splatn=N` forces a count, `?splatcap=N` caps it) or "OFF · <reason>", console.warn on failure.
  `?splat=0` is the explicit comparison switch only.

## Art bible (shared by every specialist)
- Place: a modern Swiss alpine API / high-potency API plant, closed building envelope, calm and precise.
- Materials: white cleanroom sandwich panels with brushed-stainless joint strips and coves; light-grey seamless epoxy floor
  with coved skirting; flush 600×600 LED panels; brushed stainless for cabinets, booth and work surfaces; painted grey steel
  structure, grating, yellow handrails only for safety; colour-banded pipes in the hall.
- Light: neutral 4000–4500 K, soft contact shadows, ACES tone mapping with exposure tuned per room against the target,
  no blown highlights, no coloured area light. Render recipe per references/render-recipe.md, in r128 terms.
- Scale: eye height 1.65 m, doors 1.0–1.2 × 2.1 m, booth ≈ 1.6 × 0.9 × 2.4 m; no empty floor over ~4 m on foot.
- People and PPE: owner's character target `/home/bio-dev/bio-release/v5.1/slice/targets/characters-reference.png` (binding for Alex and all NPCs):
  Alex (trainer, female): royal-blue coverall with reflective tape at chest, arms and legs, blue hard hat, clear safety glasses, hair in a low bun,
  black safety boots. Operators (e.g. Marcel, male): dark-green coverall with reflective tape, yellow hard hat, safety glasses, grey work gloves,
  black safety boots with yellow trim. Lab/QC technician: white lab coat, white trousers, glasses, blue nitrile gloves, tablet. In the WB1
  dispensing room (HPAPI) everyone wears a white cleanroom coverall, mask and gloves over this. Realistic anatomy, fabric folds, faces with
  expressions; validated in gameplay frames, never in isolated renders. Simulated people labelled as simulated.
- UI: one design system. Tablet light (direction A), HUD/dialogs/radio/alarms as smoked graphite glass with enamel blue
  (#1e4fa0) primary; amber/red only for abnormal states (ISA-101); paper styling only for real paper documents
  (labels, printed batch record). Terminal: stainless indicator style, large tabular net weight, target/tolerance bar.
- Signs: pictograms and German de-CH text from the game's own strings; never invented company names.

## References (inspiration only)
Owner-provided public pages: API plant modularisation, downflow booths, stainless gowning cabinets, rugged tablets,
iPadOS, WinCC Unified, ISA-101 graphics, an industrial weighing indicator, Scenario's AAA browser exploration, and public
Lonza Visp media/site-tour pages. Rules: no logos, no proprietary UI or scans, no real facility layouts, no claim of
fidelity to any real company; third-party images are never uploaded to Scenario or put in the repo or build.

## Sound events (slice)
Garderobe HVAC room tone, locker open/close, hanger/coverall rustle, helmet on, door + interlock buzz, hall ambience
(pumps, ventilation, distant agitators), footsteps on epoxy, booth downflow loop, balance stable beep, feeder coarse/fine,
key press, input rejected, label printer, scanner chirp, draft shield, alarm loop/ack, Alex and colleague voice lines.

## One QA queue (owner 2026-12-09)
Only the QA agent starts browser jobs (under the v51 lock). Every other specialist sends it a request: what to capture or check, on which
build. QA batches the requests into one browser session per round and returns paths plus PASS/FAIL. No private browser scripts, no duplicate captures.
Exception: none. Blender/Python jobs that need the lock also go through QA's queue order.

## Ownership inside the slice (no overlapping files)
- World: room shells, lighting/render recipe, closed WB1 dispensing room + Marble hybrid (`sim/wb101-world.js`), envelope, per-room culling.
- Industrial 3D: station GLBs (terminal shows the UI CanvasTexture, no magenta), gowning cabinets/bench/helmet shelf to the target.
- UI: design system across tablet, HUD, dialogs, radio, alarms, menus, terminal screen.
- Gameplay: `?pose=P1..P7` grading switch (look only, never gameplay evidence), slice flow entrance → PPE → WB-101 result, PPE gate (F06), `?perf=1` overlay (fps, draw calls, triangles) for the Mac check.
- Characters/Audio: Alex locomotion/gestures verified in game, slice NPCs, slice sound events.
- QA/Academy: pair capture every loop, `docs/SLICE-LOOK.md`, real-input route test, perf table; Academy slice entry.

## Credits
Remaining after the targets ≈ 2,285 CU (ledger `bio-ops/CREDITS.md`). Spend only on a gap named in SLICE-LOOK.md.
