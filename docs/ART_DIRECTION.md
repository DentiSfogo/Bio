# BIO art direction — "Swiss GMP, calm precision" (lead decision 2026-12-09)

One direction for world, machinery, characters, tablet OS, HMI/DCS, Academy and audio. Specialists follow it; deviations need a lead decision recorded here.

## Principles
1. **Real before pretty.** Every visible value, lamp, motion and sound comes from the controller state. Nothing animates, glows or counts "for effect".
2. **Calm normal, loud abnormal** (ISA-101 high-performance HMI). Normal operation is neutral grey/white; colour is reserved for state that needs attention.
3. **Swiss industrial clarity.** Tight grids, generous white space, honest materials, no decoration that has no function.
4. **Synthetic and labelled.** Materials, lots, people and signatures are visibly synthetic/simulated; no real company marks.

## Colour tokens (extend the existing `--ink/--line/--mute/--pn/--soft/--ok/--ko/--warn/--enamel` in `sim/shell.html`)
| Token | Value | Use |
|---|---|---|
| `--bio-accent` | `#1e4fa0` (enamel blue, = `--enamel`) | interactive accent in tablet OS / cards / Academy: primary buttons, focus, selection |
| `--bio-safety` | `#f2c200` (= `--acc`) | **only** safety/hazard: SiFo, PPE, floor markings, hazard edges. Not a generic accent any more |
| `--bio-alarm` | `#c4372b` (= `--ko`) | active alarm, rejected, critical |
| `--bio-warn` | `#e08a00` (= `--warn`) | warning / attention / out of tolerance not yet critical |
| `--bio-ok` | `#1f8a4c` (= `--ok`) | **only** confirmed/accepted records and completed checks; not for "running" |
| `--bio-bad` | `#7a3fa0` | signal quality BAD/STALE (with text, never colour alone) |
| HMI background | `#d6d9dc` panel, `#eceef0` faceplate, text `#1b2026` | process displays: grey, low saturation |
| Status bands on GMP labels | green FREIGEGEBEN · yellow QUARANTÄNE · red GESPERRT | printed labels only |

Every state shown by colour also has text or a shape. Contrast ≥ 4.5:1 for text.

## Type and numbers
- UI stack: `Archivo, "Inter", "Segoe UI", system-ui, sans-serif` (no web font download; offline build). Weights 400/600/700 only.
- Numbers: `font-variant-numeric: tabular-nums`, right-aligned, unit always shown, fixed decimals per tag (`precision`), decimal comma in German (`2498,6 g`).
- Tag ids and lot numbers: `ui-monospace, "SFMono-Regular", Consolas, monospace`.
- Invalid values are shown as `----` plus the quality word (`SCHLECHT`, `VERALTET`), never as the last good number.

## Tablet OS / cards / Academy
- Surfaces: white panels on `--stage`, 1 px `--line` borders, 8 px radius (cards 12 px), one elevation level (`0 1px 2px` + `0 8px 24px rgba(16,20,24,.12)`). No glassmorphism, no gradients, no neon, no emoji, no stock photos.
- Layout: 8 px grid; header (title + context: station, order, batch, user, mode) · content · action bar (primary right, secondary left). One primary action per view.
- Motion: 120–180 ms ease-out for opening/closing; no bounce; respects `prefers-reduced-motion`.
- Icons: line icons, 1.75–2 px stroke, 24 px grid, `currentColor`.
- Exam mode: same screens, hints hidden, a persistent "PRÜFUNG" badge; no green "correct" feedback during the exam.

## Process displays (HMI/DCS, WB-101 terminal)
- Faceplate: tag id, description, PV large, SP and tolerance small, unit, quality, mode; analog bar with target band (tolerance) and a PV marker; requested vs actual shown side by side for actuators (e.g. `Dosierung: Anf. FEIN · Ist FEIN`).
- Alarm: red band + text + time; acknowledged alarms stay visible until the cause is gone ("quittiert, Ursache aktiv").
- Trend: last 3 min, thin dark line, tolerance band light grey, gaps where quality is bad.
- Buttons: verb in German infinitive ("Tarieren", "Start", "Fein dosieren", "Gewicht übernehmen"); disabled buttons show *why* on hover/tap (interlock reason from the controller).

## World and machinery
- Cleanroom grade C/D: light grey epoxy floors (RAL 7035 family, roughness .35–.45, subtle wear), white sandwich panel walls, coved corners, flush luminaires, stainless 316L (metalness 1, roughness .22–.32, brushed anisotropy faked with normal map), powder-coated steel RAL 7035/9006, black rubber feet.
- Lighting: neutral 4000–4500 K, soft key from ceiling panels, ambient occlusion contact shadows, ACES filmic, fixed exposure. No coloured mood light; colour in the scene comes from signage, labels, lamps and PPE.
- Scale and detail: real dimensions (bench height 0.90 m, booth 2.4 m deep), bevelled edges (2–5 mm), visible fasteners, cable glands, nameplates with synthetic IDs (`WB-101`, `WI-101`). Clutter only where a real process puts it.
- State bindings: lamps, displays, fill levels, doors/shields, conveyor/feed motion and sound follow the snapshot; nothing loops on a timer.
- Budgets per room: ≤ 150 k triangles, ≤ 60 draw calls for a hero station, textures 1K (2K for hero faceplates), KTX2/WebP where supported.

## Characters and voice
- Realistic proportions, correct PPE for the room (coverall, hood/hairnet, gloves, safety glasses, overshoes), neutral expressions, no stock faces. Alex (Ausbilderin) is the only voiced trainer; simulated colleagues are labelled "simuliert" in records.
- Audio: real-world sources only (balance beep, feed vibration, printer, door, extraction hum); alarms follow the HMI priority; Swiss Standard German without ß.

## Forbidden
AI slop (melted text, fake logos, impossible geometry), decorative progress bars, random telemetry, generic web dashboards, gradients/glows on process displays, colour-only status, illegible small text, placeholder art presented as final.

## Marble / Gaussian splat worlds (owner correction 2026-12-10)
- Marble is for the exterior pharmaceutical campus: surrounding buildings, distant infrastructure, sky and environmental depth seen from outdoors and through windows, doors and gates.
- Playable interiors (Garderobe, corridor, hall, WB1 and later rooms) use optimised interactive 3D geometry, PBR materials and realistic lighting. No cropped splat wall overlays inside rooms.
- The WB1 interior splat (v1/v2) stays in the code as opt-in evidence only; the default goes OFF once the recovery candidate is closed.
- No further Scenario spend on Marble until the owner has reviewed the proposed exterior reference.
