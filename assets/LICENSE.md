# Risorse di terzi: grafica e suoni

Tutte con licenza CC0 1.0 (pubblico dominio), tranne un solo elemento CC BY 3.0 (il camice, vedi sotto).
Le texture sono ridimensionate a 512 px.

| File | Origine |
|---|---|
| env_warehouse_1k.hdr | Poly Haven, HDRI "Empty Warehouse 01" (1k) — https://polyhaven.com/a/empty_warehouse_01 |
| sim/wb101-world.js (renderer) | tecnica Gaussian splat di antimatter15/splat (MIT, Copyright (c) 2023 Kevin Kwok) — https://github.com/antimatter15/splat ; proiezione EWA, ordinamento counting sort a 16 bit, blending premoltiplicato, riscritta per three.js r128 |
| vendor/{EffectComposer,ShaderPass,UnrealBloomPass,CopyShader,LuminosityHighPassShader,FXAAShader}.js | three.js r128 `examples/js`, MIT License, Copyright © 2010-2021 three.js authors (testo completo: vendor/LICENSE-three.txt); byte-identici a cdn.jsdelivr.net/npm/three@0.128.0/examples/js/ (verificato con cmp 2026-12-09) — https://unpkg.com/three@0.128.0/examples/js/ ; post stack in sim/gfx.js (bloom + FXAA) |
| env_ph_studio.hdr | Poly Haven, HDRI "Photo Studio 01" (CC0), 1k ridotta a 512×256 RGBE — https://polyhaven.com/a/photo_studio_01 ; solo riflessi PMREM (confronto A/B con gmp_env_wb1) |
| conc_*.jpg | ambientCG, "Concrete034" — https://ambientcg.com/view?id=Concrete034 |
| walk_*.jpg | ambientCG, "MetalWalkway004" — https://ambientcg.com/view?id=MetalWalkway004 |
| steel_*.jpg | ambientCG, "Metal032" — https://ambientcg.com/view?id=Metal032 |
| props/korean_fire_extinguisher_01.glb | Poly Haven, "Korean Fire Extinguisher 01" — https://polyhaven.com/a/korean_fire_extinguisher_01 (CC0) |
| clad_*.jpg | ambientCG, "Metal051A" (alluminio spazzolato, rivestimento isolante) — https://ambientcg.com/view?id=Metal051A (CC0) |
| tile_*.jpg | ambientCG, "Tiles107" (piastrelle bianche igieniche) — https://ambientcg.com/view?id=Tiles107 (CC0) |
| tread_*.jpg | ambientCG, "DiamondPlate008A" (lamiera mandorlata) — https://ambientcg.com/view?id=DiamondPlate008A (CC0) |
| wb1_splat.bin | generato per BIO con Scenario (Marble 1.1, isPano, mondo dal nostro panorama 360° `scenario-assets/world/wb1-reflection-pano.jpg`, asset_HJWHxCj13J7GdgatCx5yMyBg, job job_UR4yWzThJQTMZSqNvW4Kh11A del lead), da `scenario-assets/world/wb1-marble-pano-500k.spz` (fuori dal repo): allineato alle quattro pareti, soffitto e pavimento della stanza WB1 (scala per asse, covarianze trasformate esattamente), ritagliato (senza pavimento, cabina cotta e apertura sud, bordi sfumati 10 cm), 150k splat (quaternione + 3 scale + rgba), gzip; solo aspetto, collisioni dalla geometria reale |
| gmp_floor_*.jpg, gmp_wall_*.jpg, gmp_ceil_*.jpg, gmp_grille_*.jpg, gmp_door_*.jpg (256 px), gmp_env_wb1.jpg | generati per BIO con Scenario (materiali: model_patina-material; gmp_env_wb1: panorama Scenario Skybox dal key art WB1, 1024×512, solo riflessi PMREM; progetto BIO, job in `/home/bio-dev/bio-release/v5.1/scenario-jobs/p1-materials-jobs.json`), originali 1024 px e sha256 in `scenario-assets/p1-materials/manifest.json`; ridotti a 512 px JPEG; contenuto sintetico senza marchi |
| props/wb101_terminal.glb, wb101_scale.glb, wb101_booth.glb, wb101_drum.glb, wb101_printer.glb, wb101_feeder.glb | generated for BIO with Scenario (model_scenario-claude-opus-5-5-3d, owner's paid plan; job ids in bio-ops/CREDITS.md), cleaned and optimised in Blender for the WB-101 station; synthetic equipment without brand marks | own (generated for BIO) |
| props/cart.glb, drum.glb, shower.glb, pallet.glb, valve.glb, drive.glb, hood.glb, cabinet.glb, lockers.glb, bench.glb, ppestation.glb, floorscale.glb, hosereel.glb, eyewash.glb, sink.glb, palletjack.glb | generati con Tripo Studio (vedi sezione «Modelli generati con Tripo»), non CC0 per origine ma d'uso commerciale |
| characters/alex.glb | Tripo Studio (testo → modello HD v3.5, rig e animazioni preset Tripo), uso commerciale come i props Tripo; persona inventata — task in `assets/manifest.json` |
| characters/operator.glb | MakeHuman Community (pacchetto makehuman_system_assets, CC0), assemblato con MPFB2 in Blender — dettagli in `characters/SOURCE.md` |
| characters/labcoat.glb | come sopra (CC0) **più il camice, CC BY 3.0** — dettagli in `characters/SOURCE.md` |
| characters/alex_mpfb.glb | MakeHuman Community (makehuman_system_assets, CC0) e target di espressione FACS di MPFB2 (CC0), assemblati con `tools/pipeline/make_character.py --variant alex --face`; elmetto, occhiali e bande riflettenti sono geometria procedurale in `sim/wb101-chars.js` (nessun asset di terzi) |
| characters/alex_clips.json, alex_mpfb_clips.json | clip di camminata, riposo e spiegazione: Scenario (Uthana 3.0) e gesto di assenso: Scenario (Meshy), generati con l'account a pagamento del proprietario, ri-mappati offline sullo scheletro; condizioni d'uso da confermare dal proprietario (non CC0) — id dei job in `bio-ops/CREDITS.md` |

## Credito richiesto (CC BY 3.0)

Camice: derivato da "Winter coat" di punkduck (MakeHuman Community), licenza CC BY 3.0
(https://creativecommons.org/licenses/by/3.0/), modificato: ricolorato in bianco e semplificato.
Il credito compare anche nell'app, nel manuale alla pagina «Crediti».

Chi vuole solo risorse CC0 può cancellare `assets/characters/labcoat.glb` e rifare il build:
ispettore, formatore e laboratorio tornano alla camicia bianca del modello base.

## Modelli generati con Tripo (`assets/props/*.glb`, escluso l'estintore)

Generati il 3.12.2026 con Tripo Studio (modello HD v3.1, solo testo: nessuna immagine caricata, nessun dato o foto di impianti reali),
poi semplificati e compressi in locale (gltf-transform/meshoptimizer, texture WebP 256–1024 px). ID dei task e hash sono in
`assets/props/manifest.json`; i prompt sono descrizioni generiche («carrello in acciaio inox con quattro ruote…»).

Condizioni d'uso, dai Termini di Tripo (https://www.tripo3d.ai/terms, «Last updated: November 13, 2026», §5.2; Legal Center
https://studio.tripo3d.ai/sitehost-legal/legal-center/): i contenuti generati con un abbonamento a pagamento sono del titolare
(uso commerciale, modifica, distribuzione consentiti); i contenuti generati senza abbonamento («Free Outputs») sono pubblici e
rinunciati a CC0. In entrambi i casi l'uso commerciale è consentito, senza obbligo di attribuzione. Il tipo di abbonamento del
conto usato non è verificabile dalla sessione: va confermato dal titolare prima di una pubblicazione commerciale. I modelli non
rappresentano alcun apparecchio reale né marchio; non vanno presentati come tali.

## Suoni

I 29 file in `assets/audio/` sono tagli di registrazioni di terzi, tutte **CC0 1.0** (27 da freesound.org, 2 dai pacchetti
di Kenney su opengameart.org). Titolo, autore, pagina di origine, lavorazione e SHA-256 di ogni file sono in
`assets/audio/manifest.json` e, in forma leggibile, in `assets/audio/LICENSES.md`.

Alcune registrazioni sono controfigure dichiarate, non l'apparecchio vero: l'agitatore è un'impastatrice da cucina,
la centrifuga un ventilatore industriale, la pinza di terra un moschettone, il fusto un bidone d'olio vuoto, il carrello
un carrello d'ospedale. Nessuna è stata registrata in un impianto farmaceutico.

## Voci (sintesi vocale)

I 146 file in `assets/voice/` sono **voce di sintesi (TTS)**, non registrazioni: tedesco standard generato con Piper (build machine only, GPL-3.0) e il modello
`de_DE-thorsten-medium` (dataset Thorsten-Voice, **CC0 1.0**; base `rdh`, CC0 1.0). Totale 2,6 MB. Origine, licenza, controlli e limiti: `assets/voice/LICENSES.md`
e `assets/voice/manifest.json`. Non sono mai presentate come registrazioni di persone vere.

## WB-101 station materials (Industrial 3D, 2026-12-09)

- `assets/wb1_ss_c.jpg`, `wb1_ss_n.jpg`, `wb1_ss_r.jpg` (brushed stainless basecolor / normal / smoothness) and `wb1_perf_c.jpg`, `wb1_perf_n.jpg` (perforated stainless):
  downscaled to 512 px (JPEG, ffmpeg) from the Scenario PBR sets `stainless_brushed` and `grille_perforated`
  (`/home/bio-dev/bio-release/v5.1/scenario-assets/p1-materials/`, generated in the project's Scenario account, see `bio-ops/CREDITS.md`). Smoothness is inverted to roughness at load.
- `assets/props/wb101_*.glb` (terminal, scale, printer, feeder, drum+trolley, booth): Scenario hero GLBs (`scenario-assets/hero/`), trimmed in Node (floor/cable nodes and unused textures removed).
- Poly Haven (CC0) was checked on 2026-12-09 (api.polyhaven.com, listing cached in `/home/bio-dev/bio-release/v5.1/reuse/polyhaven/`): 875 textures / 522 models.
  No brushed or perforated stainless texture and no gowning cabinet, stainless bench or helmet shelf model exists (metal category is rusty / painted / corrugated only; furniture is wooden or vintage).
  **No Poly Haven file is used in the build.**

## Icone UI (Lucide)

Le icone dell'interfaccia (tablet, HUD, finestre, allarmi) sono un sottoinsieme di **Lucide** (https://lucide.dev, pacchetto `lucide-static`), licenza **ISC**,
incorporate in `sim/bio-icons.js`. Copyright (c) 2026 Lucide Icons and Contributors. Si concede il permesso di usare, copiare, modificare e/o distribuire il software
con o senza compenso, purché questo avviso di copyright e di permesso compaia in tutte le copie. IL SOFTWARE È FORNITO «COSÌ COM'È», SENZA ALCUNA GARANZIA.

Le icone derivate da Feather (ad es. `check`, `x`) sono **MIT**, Copyright (c) 2013-present Cole Bemis. I modelli di componenti dell'interfaccia (dialogo, pulsanti, toast, schede, badge)
seguono i modelli di **shadcn/ui** (MIT, Copyright (c) 2023 shadcn), riscritti in HTML/CSS/JS semplice con i token `--bio-*`; nessun codice React/Tailwind è incluso.
Permesso MIT: è concesso gratuitamente a chiunque ottenga una copia del software di usarlo, copiarlo, modificarlo, fonderlo, pubblicarlo, distribuirlo, concederlo in sublicenza e/o venderlo,
a condizione che l'avviso di copyright e questo avviso di permesso siano inclusi in tutte le copie o parti sostanziali. IL SOFTWARE È FORNITO «COSÌ COM'È», SENZA GARANZIA DI ALCUN TIPO.

## Personaggi (sistema 2): Microsoft Rocketbox
`assets/characters/rbx-*.glb` e `assets/characters/clips-*.{json,bin}` derivano da **Microsoft Rocketbox** (github.com/microsoft/Microsoft-Rocketbox), **MIT**, Copyright (c) Microsoft Corporation. Testo completo e provenienza: `assets/characters/LICENSE-rocketbox.txt` e `assets/characters/SOURCE.md`. Le parti del corpo generate (prova Alex, Scenario, vedi `bio-ops/CREDITS.md`) sono sintetiche e prive di loghi.

## Generated reactor (Industrial 3D, 2026-12-10)

- `assets/props/reactor.glb` (26 named parts, 19,760 triangles, 943 KB): Scenario Claude Opus 5.5 3D, high effort, job_EawxtguxLZtr9votJxUDd8uQ (400 CU, ledger in `bio-ops/CREDITS.md`), built from four views of a generic,
  synthetic reactor reference sheet generated with gpt-image-2 in the project's Scenario account (no Lonza or third-party image). Textures re-encoded to 512 px JPEG by `tools/pipeline/glb-optimise-textures.js`.
  Editable source: `assets/src/reactor.blend` (Blender file delivered with the generation; not embedded in the build). Output of the project's own Scenario account: no third-party licence applies.
