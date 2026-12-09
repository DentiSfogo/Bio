# Characters handoff (from bio-academy to the new owner, Fable)

Written 2026-12-09 ~23:45 UTC when exclusive ownership of the character system moved to Fable. I no longer edit `sim/chars.js`, `sim/wb101-chars.js`, `assets/characters/*`, `tools/pipeline/make_character.py`, `tools/qa/alex-feet.js`.
Status words: PASS / FAIL / BLOCKED / NOT RUN, each with a reason. Base commit 3ff03ed; everything below marked "working tree" is uncommitted at the time of writing.
Scripts, logs and recipes: `/home/bio-dev/bio-release/v5.1/characters-handoff/` (see "Where things are" at the end).

## 1. Assets, provenance, licence
| File | What | Provenance / licence |
|---|---|---|
| `assets/characters/alex.glb` (911 KB, committed) | Current Alex: Tripo mesh, mixamorig skeleton (65 joints), native rest pose faces +X, T-pose arms along +-Z, ALEX.scale = 1.70/height | Tripo Studio text-to-model HD v3.5 on the owner's account; commercial use like the Tripo props; invented person. Task ids in `assets/manifest.json`. The owner says it looks bad. |
| `assets/characters/operator.glb`, `labcoat.glb` | MakeHuman male operator / lab coat variants for NPCs | MakeHuman system assets CC0, built with `tools/pipeline/make_character.py`; labcoat adds CC BY 3.0 "Winter coat" by punkduck (credit required, `SOURCE.md`) |
| `assets/characters/alex_clips.json` (committed) | `loco.{walk,idle,explain}` (Uthana 3.0, on the Alex rig, root motion removed, hips yaw normalised to +Z) plus top-level `approve` (Meshy action 25 "Agree_Gesture", upper body, retargeted to Alex) | Scenario on the owner's paid plan; Uthana jobs `job_6aGwcm...`, `job_CgsTJ1...`, `job_atZLmK...` (assets in `bio-ops/CREDITS.md` lines 106-113); source GLBs in `/home/bio-dev/bio-release/v5.1/scenario-assets/anim/`. Terms of use to be confirmed by the owner (not CC0). Quaternions are stored with 4 decimals, i.e. up to about 1 degree error per bone (accepted). |
| `assets/characters/alex_mpfb.glb` (working tree, BUILD 1, 1.08 MB, 18.5k tris, 53 bones) | CC0 female candidate, MakeHuman game_engine rig. DEFECT: short-sleeve worksuit variant, forearms missing, no face morphs | MakeHuman system assets CC0 + MPFB 2.0.18 (extension, GPL addon used only as a tool; output is the mesh, CC0 data). Row added to `assets/LICENSE.md` (Italian file). |
| `assets/characters/alex_mpfb_clips.json` (working tree) | `alex_clips.json` retargeted to the game_engine rig by `rt_final.py` (loco + approve + `bind` ankle heights). No `ppe` section in the assets copy (measurement was made on build 1 only, see handoff folder) | derived from the Uthana/Meshy clips, same terms |
| `assets/sfx-wb101/*` | 17 SFX incl. footsteps on epoxy etc. (audio, not characters) | see `assets/audio/LICENSES.md`; moved to the audio owner |
| MPFB BUILD 3 (finished 23:43, NOT integrated) | `/home/bio-dev/bio-release/v5.1/characters-handoff/mpfb/build3/alex_mpfb-build3-longsleeve-face.glb` (1.44 MB, 18,515 tris, 9 morph targets present in the GLB; preview `alex-front.png` shows a long-sleeve royal-blue two-piece with collar, blue boots missing: black shoes; hands hidden by the procedural idle pose in the preview). Not re-retargeted, not loaded in the game, morph names in `extras.targetNames` not yet checked. (long-sleeve suit `male_casualsuit01`, `--face` morph targets: blink, jawOpen, smile, frown, browUp, browDown, oo, mm, ee). Build 3 includes a pipeline fix (see defects). NOT integrated, NOT verified. If the file is missing, rerun the recipe in `char-venv-recipe.md` (about 40 s under the lock). | same as above |

## 2. Clips and quality verdicts (measured, not guessed)
All offline numbers come from forward kinematics of the stored clips (`scripts/footcheck.py`, `scripts/cmp.py`); in-game numbers from diag3 (`npc/out4.txt`, `npc/rec3.json`, `npc/shots3/`).
- Uthana walk (35 frames, 1.133 s, window cut from the 4 s source): stance-foot backward speed left 0.85 / right 0.66 file units/s, mean 0.75; clip speed set to 0.76 (stored `walk.speed`; at runtime timeScale = ground speed / (speed x ALEX.scale), clamped 0.6-1.6). Expected slide without IK about 6-8 cm per stance (offline). Pelvis lifted per frame so no contact point sinks (lowest toe_end 0.024 vs bind 0.025). Verdict: **offline PASS with IK enabled; in-game NOT RUN** (diag3 never saw her walk: the game clock follows frames at 3 FPS and my fixed sleeps ended before KeyQ took effect; the next run must wait on `NPC.trainer.path.length>0`).
- Uthana idle (120 frames, 4 s loop, weight shift): ankle heights in game after IK: minimum 0.0 cm, raw -0.3 cm, mean stance height 0.57 cm (diag3 rec). Verdict: **PASS for grounding (measured in game); look NOT judged** (no frame with Alex framed).
- Uthana explain (120 frames): fired once from the speech edge in diag3 (`WBC.playing=true`, log `explain:speech`); pelvis lift applied. Verdict: **NOT RUN visually**; the trigger works.
- Meshy approve: `WBCDBG.approve()` returned true in diag2. Look **NOT judged**.
- Facing: foot->toe direction of the Tripo Alex in game matches her walking direction numerically (+Z at ry=0). Not seen in a clean screenshot.
- Cartwheel point clip `alex_point_cartwheel.glb`: **not processed** (never retargeted).
- Idle->walk blend: weights come from measured ground speed (`mv = clamp((v-.08)/.45)`); verified only by reading code and the unit tests, not in a moving frame.

## 3. Design of the locomotion layer (`sim/wb101-chars.js`)
- `wbcPrep(c)` replaces the instance's idle/walk actions with the clip JSON actions; once-actions for explain/approve; wraps `c.mixer.update`.
- Ground speed `w.v` = distance the NPC moved per frame / dt (teleports > 3 m count as standing), smoothed `dt*9`. Walk weight `mv`, idle `1-mv`, walk timeScale from speed. No wall-clock timers; everything uses the frame dt.
- Gestures: explain on the rising edge of `chrSpeaking('trainer')` (guided mode only), approve on the Gameplay cue layer (`wbOnCue`: `op2:approveCheck`, `op2:approveVisum`, `machine:weight` in tolerance); envelope in 0.25 s / out 0.35 s scaled by `(1-mv)`; never in exam mode (`wbcMode()`), never while walking, one at a time.
- Foot lock + analytic two-bone IK (`wbcFootIK`, after the mixer): per foot, contact if the ankle is within `0.03*S/1.6` of its bind height; on contact the foot keeps its world x/z (lock point eased toward the animated foot when the error exceeds 4 cm, rate `dt*10`), lock weight ramps `dt*18`; ankle height clamped to the bind height; `wbcSolveLeg` = law of cosines, knee keeps its bend direction (pole = current knee offset). Unit-tested in `sim/test/regression-wb101-audio.js` (reaches target within 2 mm, bone lengths kept). Flat floor at the NPC's floor height only; no stairs/slopes.
- Two rig families, one logical vocabulary: `WBC_GE` maps Mixamo names to game_engine names (`pelvis`, `spine_01..03`, `thigh_l`, `calf_l`, `foot_l`, `ball_l`, `upperarm_l`...). Clips per rig: `alex_clips.json` (mx) and `alex_mpfb_clips.json` (ge).
- MakeHuman Alex extras in the layer: `wbcDress` (procedural helmet/glasses/tape bands, placed from `J.ppe` measurements; absent in the assets copy, so nothing is drawn yet), `wbcFace` + `wbcFaceTick` (blink from frame time, jaw/visemes from the playing audio through an analyser on `MX.voice`, subtitle-only lines use a syllable oscillation, expression presets neutral/friendly/serious/concerned/surprised, `WBCDBG.expr(name)`). Written but NEVER run in a browser.
- Monika (NPC `sl`) is the same rig tinted `0xc9d2de` with `alexSL=1`: a labelled stand-in, no PPE mounts.
- Mesh selection (`sim/chars.js` + `build.js`): Tripo by default; `?alex=mpfb` / `?alex=tripo` force either; `ASSET.char_alex_default==='mpfb'` only when `assets/characters/alex_mpfb.ready` exists (does not). Regression check in `sim/test/regression-wb101-audio.js`.

## 4. Retarget recipe (`scripts/rt_final.py`)
World-space delta retarget from the Alex rig to another humanoid: `Dt = Ds * Y(+90)` for the loco clips (their yaw is baked to face +Z while the file rest faces +X), `G Ds G^-1` for approve; limb bones (legs, arms, foot) then get a direction-matching correction (swing so the bone points where the source bone points) because the source rest is a T-pose with splayed legs and a plain delta crossed the legs by 20 degrees. Hips translation scaled by the hip-height ratio (1.813). Pelvis lifted so no contact point sinks. Check with `scripts/cmp.py` (feet within about 3 cm of the scaled source, hands within about 10 cm). `ppe_measure.py` measures band ellipses on the final suit and the head box for the helmet and glasses (run on the FINAL glb; it needs `Suit` verts weighted to the bones).

## 5. Known defects
1. No in-game proof of walking, blend, facing or gesture looks (diag3 timing, see above). QA round 4 (tripo capture) is queued with a state-based wait.
2. MPFB build 1 in assets has no forearms (short-sleeve suit stripped by `strip_body`). Build 2/3 uses the long-sleeve `male_casualsuit01`, untested.
3. Build 2 failed at the verify step (build 3 below ran with the fix and succeeded): `drop_static_tracks` in `make_character.py` dropped morph-target accessors (sparse accessors without `bufferView`). Fixed in the working tree (targets added to the used set, sparse views remapped); the fixed build (build 3) was queued.
4. `strip_body` keeps only head, hands and collar skin; any short-sleeve garment shows missing arms.
5. Face morph targets are copied from the base mesh to the decimated skin by nearest vertex (worst distance 9 mm); hair, brows and eyes do not follow brow and lid motion. The mouth interior has no teeth/tongue asset.
6. Face/PPE code is untested. `J.ppe` missing for the committed JSON. Lens/helmet geometry sizes are guesses from the measured head box.
7. `wbcFootIK` recording (`WBCDBG.rec`) now stores `id`; `tools/qa/alex-feet.js` filters `trainer` and breaks intervals on NPC jumps. Before that fix the recorder mixed Alex and Monika (do not trust old `analyse_rec` numbers on `rec3.json`).
8. Legacy `chars.js` still uses `Math.random()` for a mixer phase (`ph:`) and `performance.now()` in `chrSpeaking` (pre-existing, presentation only).
9. WB-101 voice lines are recorded now (audio owner), but `explain` also fires on subtitle-only speech.
10. Shot `a3-front` of diag3 shows a PEOPLE operator, not Alex: the camera helper placed the player 2.8 m in front of `n.ry` and Alex stood in the Garderobe; use `tools/qa/alex-capture.js` instead.

## 6. Tried and rejected / decisions
- `@recast-navigation` (MIT, about 0.6-0.8 MB): declined; routes are authored lanes in `sim/world.js`, use a clearance check against `collide()` instead (the capture script prints it). Gameplay (a091891758300ee50) owns the lanes.
- Tripo look: kept only as the fallback; owner finds it poor.
- Plain world-delta retarget onto MakeHuman: rejected (legs crossed), replaced by direction matching.
- Cartwheel point clip, Mixamo: Mixamo is cleared by the owner; the exact download list was sent to the lead (character Y Bot; FBX Binary; Without Skin; 30 fps; keyframe reduction none; In Place for walks and turns; clips: Walking, Standard Walk, Breathing Idle, Standing Idle, Left Turn, Right Turn, Talking, Standing Greeting, Pointing, Head Nod Yes, Thinking; plus a Y Bot T-pose with skin as rest reference). Files go to `/home/bio-dev/bio-release/v5.1/inbox/mixamo/`. Mixamo FBX needs conversion (bpy in the venv can do it) and the same `rt_final.py` retarget (source = Mixamo rig).
- ActorCore: licence UNVERIFIED, nothing downloaded.
- Scenario TTS for the Alex voice: not possible (no approved voice); the owner then authorised ElevenLabs, recordings ingested by the lead.
- Face rig: MPFB "default" rig with face bones was NOT used (lead: no extra rig). The FACS "expression units" shipped with MPFB (`data/targets/expression/units/*`, CC0) are applied as morph targets instead.

## 7. Open QA requests (a28770e13febeced2)
- Round 4: `node tools/qa/alex-capture.js /home/bio-dev/bio-release/v5.1/alex/after-tripo tripo` then `node tools/qa/alex-feet.js <dir>/feet.json` (foot slide cm per stance, minimum ankle height).
- MPFB capture only after Fable integrates a new glb: same script with `mpfb` (loads `?alex=mpfb`).
- P3/P6 Alex captures tripo vs mpfb (lead request), shots: walk, door, booth, same camera.
- Owner target for the final look: `/home/bio-dev/bio-release/v5.1/slice/targets/characters-reference.png` (Alex royal blue coverall with reflective tape, blue hard hat, clear glasses, low bun, black boots; Marcel dark green + yellow hat; technician white lab coat).

## 8. Where things are
`/home/bio-dev/bio-release/v5.1/characters-handoff/`: `scripts/` (rt_final.py, rt_mpfb.py, cmp.py, footcheck.py, ppe_measure.py, glb.py, bind.py, qm.py, retarget.py, loco.py, build_clip.py, tcase.py, clip_full.json; `rt_mpfb2.py` is an abandoned draft), `npc/` (diag3.js, analyse_rec.js, rec3.json, out4.txt, shots3/), `mpfb/` (build 1 glb, retargeted clips, previews, build log), `char-venv-recipe.md` + `char-venv-pip-freeze.txt`, `make_character.py.snapshot`.
