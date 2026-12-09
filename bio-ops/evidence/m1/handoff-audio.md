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
