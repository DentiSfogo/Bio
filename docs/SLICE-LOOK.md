# Slice look log (entrance → PPE → WB-101)

One row per pose and loop: the single largest gap between our frame and the target still, who owns it, and the build that fixed it.
Method and poses: `docs/SLICE.md`. Capture: `node tools/qa/slice-pairs.js [--loop K] [--size 1920x1080]` (takes the V5.1 browser lock itself,
one browser, < 5 min). Pairs: `/home/bio-dev/bio-release/v5.1/slice/pairs/pairN-<pose>-loopK.jpg` (our frame left, target right).
Frames are SwiftShader renders on the VPS (look only, no GPU proof); final graphics are judged on the owner's Mac through the preview.
Poses P1–P6 are placed cameras (look evidence, never gameplay evidence); P7 opens the tablet with a real Tab key.

| Pose | Loop | Build (bio-build meta) | Largest gap | Owner | Fixed in build |
|---|---|---|---|---|---|
| P1 entrance | 0 | captured 22:59 UTC on 3d9a545 working tree (pre-script) | Painted blue lockers and a wooden bench where the target has brushed-stainless gowning cabinets and a stainless bench; flat exposure; no floor reflection | Industrial 3D (cabinets, bench) · World (exposure, floor) | – |
| P2 PPE lockers | 0 | as P1 | Same as P1: painted blue lockers and wooden bench vs brushed-stainless gowning cabinets and stainless bench; flat exposure; no floor reflection | Industrial 3D · World | – |
| P3 PPE exit | 0 | as P1 | Door and signage materials (flat painted door, overlapping signs) vs stainless-framed door with clean de-CH signage | World | – |
| P4 corridor | 0 | as P1 | Open sky and an open steel frame vs a closed hall envelope | World | – |
| P5 WB1 front | 0 | as P1 | Booth stands in an open hall vs a closed dispensing room | World | – |
| P6 WB-101 operator | 0 | as P1 | Flat grey station vs brushed stainless with a lit diffuser | Industrial 3D · World (light) | – |
| P7 tablet | 0 | – (no loop-0 frame) | 2D panel vs a rugged tablet held in gloved hands | UI · Characters (hands) | – |
| P1 entrance | 1 | b99eeea+2ae27c4 2026-12-09 23:13 UTC | The lockers are now metal but read **near-black graphite**, not light brushed stainless. Black shoes on a dark bench instead of white safety clogs on stainless. Flat exposure and no floor reflection are still open. (Pose mode also leaks HUD: dock and radio toast) | Industrial 3D (cabinet material/albedo) · World (exposure, floor) · Gameplay (pose HUD) | – |
| P2 PPE lockers | 1 | as above | Same as P1: dark graphite cabinets instead of brushed stainless with a visible grain and highlight; the bench has no stainless finish | Industrial 3D | – |
| P3 PPE exit | 1 | as above | An oversized blue banner "PSA-Pflicht ab dieser Tür", cut at the frame edge, where the target has a compact pictogram header over a **stainless-framed door**. Coveralls are stiff blocks instead of draped fabric | World (door, signage) · Industrial 3D (coveralls) | – |
| P4 corridor | 1 | as above | The hall is closed now (sky gone). Largest gap: an **empty, flat-lit hall**, where the target has dense process equipment, colour-banded pipes, lit ceiling lines and glazing. The "Kennzahlen" game board (0/18 stars) stands in the foreground | World (hall density, light) · UI/Gameplay (remove the KPI board) | – |
| P5 WB1 front | 1 | as above | Unchanged from loop 0: the booth stands **open in the hall**; the target is a closed dispensing room with door, stainless downflow booth and a lit diffuser. (Pose mode leaks the "Betriebsdurchsage" and "Fenster offen" toasts) | World (closed WB1 room) · Gameplay (pose HUD) | – |
