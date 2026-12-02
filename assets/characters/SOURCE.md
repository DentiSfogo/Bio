# Personaggi 3D — origine e licenze

I due file di questa cartella sono generati da `tools/pipeline/make_character.py`
(vedi `tools/pipeline/README.md`). Niente è stato modellato a mano: corpo, scheletro,
vestiti e texture vengono da MakeHuman, assemblati con l'estensione MPFB2 di Blender.

| File | Licenza del contenuto | Serve un credito visibile? |
|---|---|---|
| `operator.glb` | **CC0 1.0** (tutto) | no |
| `labcoat.glb` | CC0 1.0 + **un elemento CC BY 3.0** (il camice) | **sì**, vedi sotto |

> Attenzione: `assets/LICENSE.md` dice che tutte le risorse sono CC0. Con `labcoat.glb` non è
> più vero. Se il credito CC BY non è accettabile, basta cancellare `labcoat.glb` e
> `docs/img/labcoat-*.png`: `operator.glb` non ne dipende.

## Strumenti (non entrano nei file, solo li producono)

| Strumento | Versione | Licenza | Origine |
|---|---|---|---|
| Blender come modulo Python `bpy` | 5.3.0 | GPL-3.0-or-later | https://pypi.org/project/bpy/5.3.0/ |
| MPFB2 (MakeHuman Plugin For Blender) | 2.0.18 | GPL-3.0-or-later (codice), CC0 (dati inclusi: mesh base, target, rig) | https://extensions.blender.org/add-ons/mpfb/ — sorgente https://github.com/makehumancommunity/mpfb2 |

La GPL degli strumenti non si estende ai modelli esportati. La mesh base, i target di forma
e lo scheletro distribuiti dentro MPFB2 sono CC0 (MakeHuman Community).

## operator.glb — tutto CC0

Pacchetto: **makehuman_system_assets** (`makehuman_system_assets_cc0.zip`, 281 MB)
- pagina: https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html
- download: https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
- SHA-256: `b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107`
- autore indicato: "makehuman_system" (© 2020 Data Collection AB, Joel Palmius, Jonas Hauquier),
  rilasciato esplicitamente come **CC0** nel settembre 2020 (nota di licenza in testa a ogni
  file `.mhclo` / `.mhmat`, e colonna "License" della pagina del pacchetto).

| Parte | Elemento MakeHuman | Materiale nel GLB |
|---|---|---|
| corpo (mesh base hm08, maschio adulto, corporatura media) | dati MPFB2 | `Skin` |
| pelle | `skins/middleage_caucasian_male` | `Skin` |
| occhi | `eyes/low-poly` + `eyes/materials/brown` | `Eyes` |
| sopracciglia | `eyebrows/eyebrow001` | `Brows` |
| capelli (corti, pettinati indietro) | `hair/short04` | `Hair` |
| camicia a maniche lunghe + pantaloni | `clothes/male_casualsuit01` | `Suit` |
| scarpe nere chiuse | `clothes/shoes03` | `Shoes` |
| scheletro | rig `game_engine` di MPFB2 (53 ossa) | — |

### Cosa è stato modificato

- Corpo: cancellato tutto ciò che i vestiti coprono; restano testa, collo, il triangolo di
  petto nel colletto aperto, polsi e mani.
- Riduzione dei triangoli (Decimate/Collapse): pelle 15 404 → 4 300, vestiti 16 672 → 7 000,
  scarpe 4 128 → 1 500. Totale 14 213 triangoli, 8 668 vertici.
- Gambali degli stivaletti ristretti perché non buchino i pantaloni.
- **Vestiti ricolorati**: tolti il colore e il lavaggio "jeans" della texture originale. Resta
  un tessuto unito grigio chiaro neutro, ombreggiato con la mappa AO dell'asset e con il solo
  dettaglio fine della vecchia texture (cuciture, bottoni, trama). La normal map originale
  (pieghe) è mantenuta a 512 px. Il blu che si vede è il `baseColorFactor` del materiale
  (`#21478c` in sRGB): l'app lo sostituisce con `material.color`.
- Texture della pelle: le isole UV ancora usate (testa, mani) sono state ritagliate e
  reimpacchettate in un nuovo atlante, poi ridotte a 512 px.
- Texture: pelle 512 JPEG, vestiti 512 JPEG + normal 512 JPEG, scarpe 256 JPEG, occhi 128
  JPEG. Capelli e sopracciglia sono PNG 256 perché hanno bisogno del canale alfa
  (`alphaMode: MASK`). Niente texture oltre 512 px.
- Tutto unito in **una sola mesh** con 6 materiali (in three.js diventano 6 `SkinnedMesh`
  figlie dello stesso scheletro), al massimo 4 pesi per vertice.
- Scalato a **1,75 m**, suole a quota 0, osso `Root` spostato a terra nell'origine.
  Nel glTF: **+Y in alto, il personaggio guarda verso +Z**, unità = metri.
- Aggiunte due animazioni in loop, fatte a mano con rotazioni delle ossa (nessun dato di
  motion capture): `Walk` (1,0 s, sul posto: `Root` fermo, il bacino si alza e si abbassa di
  pochi centimetri) e `Idle` (3,0 s, respiro e leggero spostamento del peso).
- La posa di riposo (bind pose) è la A-pose di MakeHuman a braccia aperte: senza animazione
  il personaggio appare così. Le due clip portano le braccia lungo i fianchi.

### Nomi utili all'app

- osso della testa: `head` — osso della mano destra: `hand_r` (sinistra: `hand_l`)
- altre ossa: `Root`, `pelvis`, `spine_01..03`, `neck_01`, `clavicle_l/r`, `upperarm_l/r`,
  `lowerarm_l/r`, `thigh_l/r`, `calf_l/r`, `foot_l/r`, `ball_l/r`, dita `index_01_r` ecc.
- materiali: `Skin`, `Suit` (tingibile), `Shoes`, `Hair`, `Eyes`, `Brows`
- clip: `Walk`, `Idle`

## labcoat.glb — CC0 più un elemento CC BY 3.0

Stesso corpo, stesso scheletro, stesse clip e stessi nomi di `operator.glb`. In più:

| Parte | Elemento | Autore | Licenza | Materiale |
|---|---|---|---|---|
| camice lungo | "Winter coat" (`punkduck_winter_coat`, uuid `36f5ecf8-6b3c-49bb-9a84-2aefee6225d7`) | **punkduck** | **CC BY 3.0** | `Suit` (bianco) |
| pantaloni e colletto sotto il camice | `clothes/male_casualsuit01` (come sopra) | makehuman_system | CC0 | `Clothes` (grigio scuro) |

- pagina dell'asset: http://www.makehumancommunity.org/node/443
- pacchetto: **dress03** — https://static.makehumancommunity.org/assets/assetpacks/dress03.html
- download: https://files.makehumancommunity.org/asset_packs/dress03/dress03_cc-by.zip (486 MB)
- SHA-256 del pacchetto: `d35487edda8347ac8d0250207007c18056d7aaac404e91946bf9cf1399f2bcd8`
- licenza dichiarata nel file `punkduck_winter_coat.mhclo` ("license CC BY 3.0") e nella
  pagina del pacchetto ("CC-BY"). Testo: https://creativecommons.org/licenses/by/3.0/

Non esiste un camice da laboratorio CC0 nei pacchetti MakeHuman (cercato nell'elenco di
tutti i pacchetti, 555 capi di abbigliamento). Questo è un cappotto invernale da donna adattato al corpo maschile.

**Credito da mostrare** (per esempio nella pagina "Crediti" dell'app):

> Camice: derivato da "Winter coat" di punkduck (MakeHuman Community), licenza CC BY 3.0,
> modificato (ricolorato in bianco, semplificato).

Modifiche al cappotto: texture azzurra con bordi di pelliccia sostituita da un tessuto
bianco unito (resta solo il dettaglio fine delle cuciture); 7 400 → 5 000 triangoli; pesi
dello scheletro interpolati dal corpo da MPFB2. Dei vestiti sotto restano solo le gambe dei
pantaloni sotto l'orlo e il davanti del colletto. Totale 14 212 triangoli, 0,84 MB.

## Verifica

`node tools/pipeline/check_character.js assets/characters/operator.glb` carica il file con
three.js r128 e il `GLTFLoader` di `vendor/` e stampa clip, ossa, materiali e dimensioni.
