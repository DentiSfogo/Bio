# Premium voice files (optional, looked up before the built-in Piper voice)

Put `<code>.mp3` here (codes as in `../manifest.json`; also `.m4a`, `.ogg`, `.wav`, `.webm`) and run `node build.js`.
Lookup order in the game: user upload (Menu, Battute dei colleghi) -> this folder -> built-in Piper file in `../` -> device voice.
The kind (alex / radio / pa) is taken from `../manifest.json`, so the radio band-pass, squelch, ducking and the voice slider apply to these files too.
Every file added here needs its source, licence/plan and "synthetic voice" label recorded in `../LICENSES.md` before it is committed.
