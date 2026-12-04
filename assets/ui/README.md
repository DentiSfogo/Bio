# assets/ui — Graphics art for the Academy interface

Not embedded by build.js (it only reads top-level images, props/, characters/, voice/, audio/), so this folder adds 0 bytes to index.html.
Academy embeds or copies only the files it actually uses.

Source of truth for the hand-over: /home/bio-dev/bio-team-handoff/graphics-academy/ (also holds 512x384 PNG fallbacks and raw renders).

| Path | What | Size |
|---|---|---|
| icons.svg / icons.json | 34-symbol icon system (stroke icons, `currentColor`, 24-px grid) | SVG |
| instruments/gauge-*.svg, meter-*.svg | N2 / H2 / generic pressure dials, conductivity / TOC / generic bar meters; ids in instruments/README-instruments.md | SVG |
| instruments/util-panel.svg (+@2x.webp) | DCS "Betriebsmedien" frame, value ids #v-n2 #v-h2 #v-wasser #v-dampf | SVG / 1024x768 |
| stamps/*.svg | VISUM blau / grün, FREIGEGEBEN, QUARANTÄNE (outlined glyphs, worn ink) | SVG |
| paper-a4.jpg | seamless A4 paper (1240x1754) | JPEG q86 |
| equip/cut-*@2x.webp | equipment cut-outs rendered from the in-game models (studio rig: hemisphere + 3 directional, ACES, fov 28, az .62 / el .26), 1024x768 alpha | WebP ≤ 60 kB |
| equip/academy-m1..m5.webp | module cards (672x512), objects at true relative scale on one ground line | WebP |
| equip/alex-front.webp | Alex, Ausbilderin, in-game model, 600x800 alpha | WebP |
| equip/locker25-open@2x.webp | Garderobe, Spind 25 open (in-scene render) | WebP |

Module cards: m1 Einwaage (Bodenwaage + Fass), m2 HY1 + F0, m3 R1 + Z1, m4 R2 + F1 + R3, m5 N1 + T1 + S1.
Provenance: renders of BIO's own scene and Tripo-generated props (paid plan, commercial use) and vector art drawn for BIO. No company logos or real plant data.
