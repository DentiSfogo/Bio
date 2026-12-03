# Premium voice files (optional, looked up before the built-in Piper voice)

Put `<code>.mp3` here (codes as in `../manifest.json`; also `.m4a`, `.ogg`, `.wav`, `.webm`) and run `node build.js`.
Lookup order in the game: user upload (Menu, Battute dei colleghi) -> this folder -> built-in Piper file in `../` -> device voice.
The kind (alex / radio / pa) is taken from `../manifest.json`, so the radio band-pass, squelch, ducking and the voice slider apply to these files too.
Every file added here needs its source, licence/plan and "synthetic voice" label recorded in `../LICENSES.md` before it is committed.

## Licence and provenance (V2, 2026-12-03)
- Synthetic speech generated offline with ElevenLabs (model eleven_v4) on the owner's paid Starter plan (commercial use included for paid plans; not a Beta service). Voices are ElevenLabs library voices (no cloning of real employees, no recordings of real people). Credit: "Stimmen: synthetisch, ElevenLabs".
- Per file: `manifest.json` (character, voice name, model, prompt, subtitle, seconds, sha256). Credits per line: private ledger outside the repo (`VO_LEDGER`, account ids are not published).
- Alex (Ausbilderin): voice "Lea Brandt – Explainer", chosen by the owner by listening (2026-12-03). Retired takes are listed under `retired` and not shipped.
