# Audio handoff / status (bio-academy, audio owner since 2026-12-09)

Owned files: `sim/audio.js`, `sim/voices.js` (voice engine; only the parts named below), `sim/wb101-audio.js`, the audio hooks in `sim/sounds.js`, `assets/voice/**`, `assets/sfx-wb101/**`, `assets/audio/**`.
Status words: PASS / FAIL / BLOCKED / NOT RUN. Node checks are real runs; everything that needs a browser is NOT RUN until QA (a28770e13febeced2) has run it.
No ElevenLabs or Scenario spending in this phase (789 ElevenLabs characters left this month, lead is the only spending authority).

## (a) The 26 WB-101 Alex lines: PASS in Node
- `WBTXT.voice` has 26 lines; each resolves by `vxCode(text)` to `assets/voice/el/v<hash>.mp3` (26/26). Voice: "Lea Brandt - Explainer" `pMrwpTuGOma7Nubxs5jo`, model `eleven_v4`, character alex.
- `wbaVoiceInstall()` now returns 26: `wbaVoiceAlias` counts a line when the recording exists under the line id OR under the text hash (the ingest uses the hash; before this change it counted 0).
- Per line the regression checks: manifest entry, file exists, sha256 and byte count match, subtitle text equals WBTXT, seconds plausible and equal to bytes at 64 kbit/s within 0.15 s, word timing present, monotonic, inside the clip and spelling the spoken text (`text` differs from `sub` in two lines on purpose: `wb_ppe` says "W B eins null eins / P S A", `wb_awaitReview` says "Q A").
- Subtitle timing: the card is extended to the recorded length by `vo.js` on `bio:talk` (`seconds` = decoded buffer length, +0.7 s); the voice engine uses `vxSecs` (decoded duration, else manifest seconds). Both are asserted in the regression. A line without a recording stays subtitle-only (no device voice).
- Gate: `sim/test/regression-wb101-audio.js` (gate entry `wb101-audio`), 28 checks PASS; whole `BIO_PREVIEW=off node tools/quality-gate.js --no-browser` = GATE PASSED.

## (b) Speech event for lip sync and gestures: implemented, PASS in Node, browser NOT RUN
`window` event **`bio:speech`**, dispatched by `vxEmit` (sim/voices.js, function `vxSpeech`, documented in the file header) when a line becomes audible and when it ends:
```
detail = {phase:'start'|'end', code, character:'alex'|'OP2'|..., speaker:'trainer'|'op2'|..., npc, chan, seconds,
          words:[{text,start,end}]  // seconds from the start of the audio; [] if the manifest has no timing (never invented)
          t0: SIM.t at the event (simulation clock, seconds), ctxT: AudioContext.currentTime at the event, reason (end only)}
```
- Start fires after the radio squelch lead-in, i.e. when the first sample is audible; one start and one end per line (double start is suppressed by `vxEmit`).
- Word timing exists today for the 26 WB-101 lines only (build.js embeds `words` as the 4th element of `ASSET.voice_el_meta[code]`; older manifest entries have none).
- Existing `bio:talk` (older contract) and `VX.talk` polling still work unchanged. Audio level for jaw movement: analyser on `MX.voice` (`sdLevel` in vo.js, `wbcVoice` in wb101-chars.js).
- Consumer: Fable (characters). I do not touch character code.

## (c) Mix
Static model (file loudness from `lufs` in the two manifests, times gain, before distance/walls/ducking; table in `/home/bio-dev/bio-release/v5.1/audio/mix-model.txt`). Voice = -18.5 LUFS (4 sampled lines: -18.3 to -18.6).
- One-shot cues, all under -21 LUFS except the critical rejection (-20): container -31.8, scan -23.6, label -25.2, shield -24.9, stable tick -21.9, rejected -21.5.
- Changes made to reach the policy: stable beep 0.5 -> 0.3 (was -17.4, as loud as the voice), scanner 0.55 -> 0.45, rejection 0.45/0.6 -> 0.38/0.45, feeder coarse loop 0.8 -> 0.45 (was -19.1, equal to the voice), fine 0.55 -> 0.4. Volumes now live in the table `WBA_VOL` / `WBA_FEED`; policy `WBA_POLICY`.
- Ambience beds (sum per zone): hall -25.4, Garderobe/PPE room -29.7, WB1 room -28.8, corridor -33.2, lab -35.7, store -37, control room -41.7. All <= -24 (>= 5.5 dB under the voice before ducking, >= 13 dB while Alex speaks).
- New: WB1 room has its own zone (`wbaZone`: hall ventilation muffled, HVAC tone from `garderobe_hvac_loop` rate 0.9) and the hall has a distant pump bed (`pump_loop` low-passed 650 Hz, gain 0.10; 0.03 in the corridor). These are room ambience stand-ins, declared in `assets/audio/LICENSES.md`; they derive no process value. Existing per-room HVAC (vent tone per zone, Garderobe HVAC) unchanged.
- Ducking existed and is asserted: while a voice line plays the effects bus is -4.4 dB and ambience -7.5 dB (`mxDuck`, driven by `vxDuck` at start/end and `sndSync`). The alarm loop is on the effects bus and is therefore ducked under Alex as well (alarm loop -21.5 LUFS undamped).
- Spatial voice: Alex's lines (kind alex, speaker trainer) go through `mxSpatial` from `NPC.trainer` (position, floor, walls, distance, HRTF/equal-power), updated by `vxSpatialTick` from `sndSync`; radio, PA and colleagues stay flat. If the trainer NPC is missing the voice stays non-spatial. Within 2 m the distance gain is 1 (same loudness as before); a wall or floor between her and the listener lowers and darkens the voice.
- Measured loudness is now recorded in `assets/audio/manifest.json` and `assets/sfx-wb101/manifest.json` (`lufs`, `lufs_estimated` for files < 0.4 s).

### NOT RUN (needs a browser, QA queue)
1. In real play: Alex's voice audible at the Garderobe entrance, in the PPE room and at WB1; ducking audible when she speaks while a loop runs (`MX.duck`, `VXDBG.VX.log` shows `spatial:true`).
2. `window.addEventListener('bio:speech',...)` fires start then end during a real line (QA can record `VXDBG` log or a listener installed by the check).
3. Listening judgement of the hall pump bed and WB1 room tone (loudness is modelled, not heard; the VPS has no speakers - only the graph, gains and analyser can be checked there).
4. Software WebGL runs at 1-4 FPS; audio time is independent of the render clock, so use `AudioContext.currentTime` and `bio:speech` instead of wall seconds.

## Open items / risks
- `sim/test/regression-wb101-audio.js` still contains character checks from before the handover (Alex clips file well-formed, default mesh Tripo without `.ready`, MakeHuman face names). They belong to Fable now; if Fable changes those files, update or move those two checks (do not weaken them silently).
- ElevenLabs word timings exist only for the 26 new lines; the 100+ older Alex lines have `words: []`, so lip sync on them falls back to the analyser level.
- Italian is still present in the legacy header of `sim/voices.js` (comments only, not visible or audible).
- Not changed: the hall/zone table in `audio.js` (tuned earlier and tested by `regression-audio.js`), the `sounds.js` footstep and door logic.

## Update 2026-12-09 (late): gate fix, instructor-intent path, probe, footsteps, doors
- Gate: the failing `wb101-audio` assertion (`co.vol>fi.vol>of.vol`, line 56) was an intermediate state of my edit (coarse 0.4 below fine 0.55). Final values: coarse 0.45 (-24.1 LUFS), fine 0.4 (-28.2 LUFS); the assertion is unchanged, the mix policy test additionally enforces the loudness limits. `BIO_PREVIEW=off node tools/quality-gate.js --no-browser` = GATE PASSED, regression 30 checks.
- Speech path after Gameplay's change (`wb101:alex` {say} -> wbaSay(key) -> uxSay -> cpSpeak -> vxPlay -> vxEmit -> `bio:speech`): checked by reading and by regression. Found and fixed one gap: `wbaSay` only looked in `WBTXT.next[key].alex`, so the three `wb_debrief_*` ids would have been silent; it now resolves by voice id first (`wbaLineText`, accepts `wb_label` or `label`) and falls back to the step line. The regression asserts that every `WBTXT.voice` id resolves to the recorded text with a recording. Browser: NOT RUN.
- QA probe: `tools/qa/audio-probe.js` (see its header). Run `flock /home/bio-dev/bio-release/v51-browser.lock node tools/qa/audio-probe.js /home/bio-dev/bio-release/v5.1/audio/probe`. Real input: start click, KeyW footsteps (count and surface). DIAGNOSTIC (teleport only to place the listener): corridor/entrance, Garderobe, hall aisle, WB1: graph snapshot (zone, loops, gains, buses, duck, voice engine), one Alex line per place through the real speech chain with `bio:speech` start/end (sim time + audio clock), and a master-bus capture of >=10 s at WB1 saved as `wb1-capture.wav`, measured with ffmpeg (ambience window, voice window, whole, true peak). Not run by me (queue is QA's). The real walked route entrance -> WB1 is NOT RUN.
- Footsteps per floor material (`mxSurface`, `MXSTEP` in audio.js; hook in sounds.js): epoxy (Garderobe, corridor, WB1), grating (upper floors, stairs), tile (control room, lab), concrete (hall, store). Cadence = one sound per stride from the existing stride callbacks (world.js bob phase, guide walk in ux.js). Samples are the existing ones; **tile is a stand-in** (concrete takes at +2 semitones, no tile recording exists). Behaviour for epoxy/concrete/grating unchanged. `SND.surf` / `SND.steps` expose the last surface and count for QA.
- Doors: finding: the Garderobe leaf is held open against the corridor wall (static mesh), WB1 is an open bay without a leaf, and the WB1 material-lock door is fixed decoration in the Marble shell. No leaf moves, so no open/close sound can be tied to a real motion yet. Done: the Garderobe threshold sound (`door` + `interlock_buzz` on room change) now plays at the doorway (14.6, 8.2) with distance and walls instead of at the player; `MXDOORS` holds both door positions (Garderobe, lock (-15.65,-1.0)); `sndDoor('spog'|'lock','open'|'close')` is the hook for World/Gameplay as soon as a leaf animates (stand-in sample `door`; there is no separate open recording). Needs a decision from the lead: animate the leaves (World/Gameplay) or accept threshold-only.

## Update 2026-12-10: voice default, door:state
- (Edge case fixed 2026-12-10: a failed AudioContext start sets `SFX.failed`; `cpSave` then keeps the previously saved `on` instead of persisting false. Regression added.)
- Voice default: ON for a fresh profile (CP.vox=true, SFX.on=true, mix voice 1.0, `pharma-audio-v1` absent). Only an explicit saved `vox:false` / `on:false` mutes; `{}`, corrupt JSON, legacy `{v:..}` and non-boolean values stay ON. The only writers of `CP.vox` are the settings loader and the user's voice toggle in the Audio panel; the game save (`pharma-sim-v3`) holds no audio settings, so an older save cannot switch the voice off, and no corp.js migration is needed. Regression `voice default ON` runs the real settings-loader line of corp.js in a VM. Remaining honest caveats: a profile where a user (or a test) saved `vox:false` stays muted by design; the voice needs a running AudioContext (first real click), so a `?pose=` start without any click is subtitle-only until the first gesture; if the AudioContext fails to start, `SFX.on` is false in memory and a later volume-slider save would persist `on:false` (not fixed, corp.js is not mine).
- Doors: BIO event `door:state` {id:'spog'|'lock', state:'opening'|'closing'|'refused'|'open'|'closed'} (contract in audio.js `mxDoorCue`): opening -> `sndDoor(id,'open')`, closing -> close, refused -> interlock buzz at the door position. After the first event the automatic Garderobe threshold sound is suppressed (`SND.doorEvents`) so nothing doubles. The WB1 material-lock door stays threshold-free decoration (no sound). Browser: NOT RUN.

## Update 2026-12-10 (entrance lines)
- The 6 entrance/gowning lines (`WBE_TXT` in wb101-game.js: badge, tuta, scarpe, casco, occhiali, guanti) have approved recordings (vffff21a9, vf8cb0dae, v9082f185, v303d9687, v5dc11945, v870b7efb). Gameplay's intents emit `say:'wb_'+key` (silent in exam: `say` is nulled and the handler returns on `exam`); `wbaLineText(txt,key,ent)` now also resolves `WBE_TXT`, so `wbaSay` (which also installs the recordings) handles them, then `uxSay` -> `cpSpeak` -> `vxPlay` -> `bio:speech`. Regression: hash, manifest, sha256, voice, subtitle, seconds and resolution for every WBE_TXT line. Browser: NOT RUN.
