# BIO UI kit: instruments, stamps, icons, paper

Training prototype art. Values and limits below are demo/training values, not plant or qualification data.

## Round pressure gauge (`gauge-pressure.svg`, `gauge-n2.svg`, `gauge-h2.svg`)

- viewBox `0 0 240 240`, centre `(120,120)`. Scale sweep is 270°, clockwise, from 7:30 o'clock (min) to 4:30 o'clock (max).
- Angle mapping: `angle = (v - min) / (max - min) * 270`. `rotate(0)` points the needle at the scale start (min).

| id | what |
|---|---|
| `#needle` | `<g>`. Set `transform="rotate(angle 120 120)"`. |
| `#mark-min` | Red MIN index `<g>`. Uses the same rotation mapping as the needle. |
| `#zone-ok` / `#zone-bad` | Green and red arc `<path>`s, radius 98, stroke 6. |
| `#ticks` | Tick lines plus the nested `#numerals` text group. Replace it to re-range the gauge. |
| `#label` | `<text>`, e.g. N₂ (the subscript is a `<tspan dy="5">`). |
| `#unit` | `<text>`: `barg` / `bar`. |

Ready-made copies:
- `gauge-n2.svg`: 0–10 barg, red 0–5, green 5–10, MIN 5,0. The demo needle sits at 6,8.
- `gauge-h2.svg`: 0–250 bar, red 0–60, green 60–250, MIN 60. The demo needle sits at 180.
- `gauge-pressure.svg`: template with example values 0–16 barg, MIN 4.

```js
// root = the gauge's inline <svg> element. Scripting needs inline SVG or <object>; <img> can't be scripted.
const ang = (v, min, max) => Math.max(0, Math.min(1, (v - min) / (max - min))) * 270;
root.querySelector('#needle').setAttribute('transform', `rotate(${ang(6.8, 0, 10)} 120 120)`);
```
Animated variant: `#needle{transform-box:view-box;transform-origin:120px 120px;transition:transform .5s cubic-bezier(.3,1.3,.5,1)}`. Remove the `transform` attribute, then set `needle.style.transform = 'rotate(' + a + 'deg)'`.

Re-range the zones or the MIN mark:
```js
const arc = (r, a0, a1) => { const p = a => { const t = (a - 135) * Math.PI / 180; return [120 + r * Math.sin(t), 120 - r * Math.cos(t)]; };
  const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
root.querySelector('#zone-bad').setAttribute('d', arc(98, ang(0, 0, 10), ang(5, 0, 10)));
root.querySelector('#zone-ok').setAttribute('d', arc(98, ang(5, 0, 10), ang(10, 0, 10)));
root.querySelector('#mark-min').setAttribute('transform', `rotate(${ang(5, 0, 10)} 120 120)`);
```
To build ticks for a new range, use the same mapping. Major ticks run from r 95 to r 81 (width 2.6), minor ticks from r 95 to r 89 (width 1.1), and numerals sit at r 67.

## Vertical bar meter (`meter-bar.svg`, `meter-leitfaehigkeit.svg`, `meter-toc.svg`)

- viewBox `0 0 120 300`. The bar track runs over x 62..84, from y 258 (value = min) up to y 48 (value = max), so it is 210 high.
- `y(v) = 258 - (v - min) / (max - min) * 210`

| id | what |
|---|---|
| `#fill` | `<rect>`, anchored at the bottom. Set `y = y(v)` and `height = 258 - y(v)`. |
| `#limit` | `<g>`: red line plus a "MAX" tag, drawn at y 0. Set `transform="translate(0 y(limit))"`. |
| `#zone-ok` / `#zone-bad` | Bands at x 88..92: green from min to the limit, red from the limit to max. |
| `#ticks` | Tick lines plus the nested `#numerals` group. Numerals are right-aligned at x 43. |
| `#label` | `<text>`, e.g. Leitfähigkeit / TOC. |
| `#unit` | `<text>`: µS/cm / ppb. |

Ready-made copies:
- `meter-leitfaehigkeit.svg`: 0–10 µS/cm, MAX 5,1. The demo value is 1,3.
- `meter-toc.svg`: 0–1000 ppb, MAX 500. The demo value is 180.
- `meter-bar.svg`: template with example values 0–100 %, MAX 80.

```js
const Y = (v, min, max) => 258 - Math.max(0, Math.min(1, (v - min) / (max - min))) * 210;
const f = root.querySelector('#fill'), y = Y(1.3, 0, 10); f.setAttribute('y', y); f.setAttribute('height', 258 - y);
const yl = Y(5.1, 0, 10); root.querySelector('#limit').setAttribute('transform', `translate(0 ${yl})`);
// when the limit changes, move the zones too:
const ok = root.querySelector('#zone-ok'), bad = root.querySelector('#zone-bad');
ok.setAttribute('y', yl); ok.setAttribute('height', 258 - yl); bad.setAttribute('height', yl - 48);
```

## Notes

- Fonts: instrument text uses `Archivo, Arial, sans-serif`. The offline build ships no Archivo web font, and an `<img>` SVG can't use page web fonts anyway, so text renders in Arial. Stamps contain no text: their lettering is glyph outlines taken from DejaVu Sans (Bold / Condensed Bold), whose licence allows this. They need no fonts.
- Ids: functional ids are the same in every copy, as specified. If several instruments are inlined into one page, always query from the instance root (`root.querySelector`), never `document.getElementById`. Gradient ids repeat between files, but their contents are identical, so that's harmless. Stamp filter ids are unique per file (`#ink-visum-blau`, …).
- Stamps (`stamp-*.svg`): transparent background, unrotated. Rotate them in CSS, e.g. `rotate(-6deg)`. On paper, `mix-blend-mode:multiply` gives the most realistic ink. The round VISUM stamps leave the centre empty for an HTML overlay. That area is the inner ring, r < 72 around (110,110) in a 220 viewBox, i.e. about 65 % of the stamp's width.
- Icons (`icons.svg`): `<svg width="24" height="24"><use href="icons.svg#i-ok"/></svg>`. Colour comes from CSS `color`. `icons.json` holds the same drawings as inner markup and can be dropped into the `world.js` `ICON` map. The wrapper `<svg>` then needs `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`.
- Status icons are shape-coded so they still work without colour: `ok` is a circle, `info` a circle with i, `warnung` a triangle, `fehler` an octagon.
- Paper (`paper-a4.jpg`): 1240×1754, #f5f3ec, tiles seamlessly. Use it as `background: url(paper-a4.jpg) top left / 100% auto repeat-y`.

## DCS page frame "Betriebsmedien" (`util-panel.svg`, `util-panel.png` 512×384, `util-panel@2x.webp` 1024×768)

- Style: high-performance HMI. Background #2b3036, light-grey header, equipment drawn as grey outlines, muted utility colours on the pipes: N₂ grey-green, H₂ red, water green, steam light grey. The panel has rounded corners, which are transparent in the PNG and WebP.
- Routing: each medium runs from a source connector on the left, through an isolation valve and a value box, to a generic jacketed reactor. N₂ goes to the top head (inerting), H₂ and water enter the vessel, and steam goes into the jacket.
- Static lettering is glyph outlines (Liberation Sans, OFL). Live values are `<text>` in Arial.

| id | what |
|---|---|
| `#v-n2` `#v-h2` `#v-wasser` `#v-dampf` | Value box `<g>` = `<rect>` + `<text>` with the placeholder "—" (right-aligned at x 215, room for about 6 characters). |
| `#u-n2` … `#u-dampf` | Unit `<text>`. Defaults: barg, bar, µS/cm, barg. |
| `#vlv-n2` … `#vlv-dampf` | Valve bowtie `<path>`. Set `fill` to show open or closed. |
| `#p-n2` … `#p-dampf` | Pipe `<g>` (line plus arrowhead). E.g. set `opacity` to .35 when a medium is not available. |

```js
root.querySelector('#v-n2 text').textContent = '3,1';
root.querySelector('#v-n2 rect').setAttribute('stroke', '#e0a000'); // abnormal: colour only for state
```
