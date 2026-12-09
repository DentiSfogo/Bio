# Characters / Alex handoff (bio-academy, audio + characters)

Status words: PASS / FAIL / BLOCKED / NOT RUN, each with a reason. Last update: 2026-12-09 ~23:35 UTC.
Base: commit 3ff03ed (Alex IK, slice sounds, QA tools are in it). Later edits are in the working tree.

## Done (committed in 3ff03ed)
- `sim/wb101-chars.js`: Uthana walk/idle/explain clips on the Alex rig, idle<->walk weight from measured ground speed, walk timeScale = speed / clip speed, explain on the rising edge of chrSpeaking('trainer') (guided mode only), approve on Gameplay cues (`op2:approveCheck`, `op2:approveVisum`, `machine:weight` in tolerance), foot lock + two-bone leg IK + floor clamp, Monika (NPC `sl`) as a labelled stand-in on the Alex rig.
- `assets/characters/alex_clips.json`: in-place clips, pelvis lifted so no foot sinks (lowest toe 0.024 vs bind 0.025), walk speed 0.76 file units/s.
- Sounds bound (all fall back to the old sounds when a file is absent): scanner_chirp, shield_slide, interlock_buzz, helmet_on, garderobe_hvac_loop, step_epoxy (epoxy floors of Garderobe, corridor, WB1). Licences in `assets/audio/LICENSES.md`, ids in `assets/sfx-wb101/manifest.json`.
- `tools/qa/alex-capture.js`, `tools/qa/alex-feet.js`: same-camera captures + foot slide per stance for the QA queue.
- Decisions: no @recast-navigation (clearance check against `collide()` instead; size was not the reason: needs a bundler step, async wasm init, navmesh generation); Mixamo list sent to the lead for the owner; WB-101 voice lines stay subtitles (26 lines, 0 approved recordings, Scenario has no Lea Brandt voice).

## In progress (working tree, uncommitted)
- OP3/OP4 back to dark-green coverall + yellow helmet (`sim/crew.js`); hall figures keep their own helmet colours (`sim/chars.js`).
- MakeHuman/MPFB CC0 female candidate: `tools/pipeline/make_character.py --variant alex` (female macro targets, `young_caucasian_female` skin, `ponytail01`, `male_worksuit01` tinted royal blue). Optional `--face` adds morph targets from MPFB's CC0 FACS expression units (blink, jawOpen, smile, frown, browUp, browDown, oo, mm, ee), applied to the Skin mesh by nearest original vertex before decimation. Untested: the first build has not run because the browser/Blender lock is taken by QA jobs.
- Runtime ready for the second rig family (`WBC_GE` bone map, `alex_mpfb_clips.json`, `ASSET.char_alex_mpfb`; `?alex=tripo` forces the old mesh; `build.js` embeds both).
- Queued unattended (shared lock): diag3 (`/tmp/claude-1003/s/023881550824/scratchpad/npc/out4.txt`) and the MPFB build (`.../scratchpad/mpfb/build.log`, output `.../mpfb/out/alex_mpfb.glb`).
- QA round 4 (a28770e13febeced2): `node tools/qa/alex-capture.js <dir> tripo`, then `node tools/qa/alex-feet.js <dir>/feet.json`.

## Next
1. Build MPFB Alex without `--face`, check triangles/size/bones; then with `--face`; verify morph names in the GLB (`extras.targetNames`, else fall back to the order of `FACE_UNITS`).
2. Retarget clips onto the MPFB rig (script `.../scratchpad/anim/rt_mpfb.py` + hips translation and approve clip), write `assets/characters/alex_mpfb_clips.json`.
3. Procedural helmet (blue), clear glasses, reflective tape bands, low hair; black boots. Targets: `/home/bio-dev/bio-release/v5.1/slice/targets/characters-reference.png`.
4. Face driver in the wb101-chars layer: jaw from chrSpeaking, visemes from the voice clip level, blink from frame time; 3-4 expressions (friendly, serious, concerned, surprised). No fake state.
5. QA: tripo vs mpfb at the same camera (walk, door, booth); PASS/FAIL words; pick the winner; final `BIO_PREVIEW=off node tools/quality-gate.js --no-browser`.
6. Operators (Marcel) and technician on the same pipeline after Alex passes.

## Blockers
- Browser/Blender lock `/home/bio-dev/bio-release/v51-browser.lock` is held by older QA jobs; my jobs wait behind them. Rule: no browser jobs from me, everything via QA.
- Facial expressions depend on the first MPFB build with `--face` working (morph transfer + GLB export); if it fails, state the gap (no face bones on the game_engine rig).
- WB-101 Alex voice: subtitles only until the owner decides (no approved voice in Scenario).

## Not measured yet
Foot slide in game, facing in a screenshot, door/prop clearance, in-game PPE look, gesture look, MPFB file size and triangle count.

## File list
- `sim/wb101-chars.js`, `sim/chars.js`, `sim/crew.js`, `sim/sounds.js`, `sim/wb101-audio.js`, `build.js`
- `assets/characters/alex_clips.json`, `assets/sfx-wb101/*`, `assets/audio/LICENSES.md`
- `tools/pipeline/make_character.py`, `tools/qa/alex-capture.js`, `tools/qa/alex-feet.js`, `sim/test/e2e/harness.js` (optional query string in `load`)
- `sim/test/regression-wb101-audio.js` (20 checks PASS), `sim/test/regression-wb101-text.js` (13 PASS)
