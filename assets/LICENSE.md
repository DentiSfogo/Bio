# Risorse di terzi: grafica e suoni

Tutte con licenza CC0 1.0 (pubblico dominio), tranne un solo elemento CC BY 3.0 (il camice, vedi sotto).
Le texture sono ridimensionate a 512 px.

| File | Origine |
|---|---|
| env_warehouse_1k.hdr | Poly Haven, HDRI "Empty Warehouse 01" (1k) — https://polyhaven.com/a/empty_warehouse_01 |
| conc_*.jpg | ambientCG, "Concrete034" — https://ambientcg.com/view?id=Concrete034 |
| walk_*.jpg | ambientCG, "MetalWalkway004" — https://ambientcg.com/view?id=MetalWalkway004 |
| steel_*.jpg | ambientCG, "Metal032" — https://ambientcg.com/view?id=Metal032 |
| props/korean_fire_extinguisher_01.glb | Poly Haven, "Korean Fire Extinguisher 01" — https://polyhaven.com/a/korean_fire_extinguisher_01 (CC0) |
| clad_*.jpg | ambientCG, "Metal051A" (alluminio spazzolato, rivestimento isolante) — https://ambientcg.com/view?id=Metal051A (CC0) |
| tile_*.jpg | ambientCG, "Tiles107" (piastrelle bianche igieniche) — https://ambientcg.com/view?id=Tiles107 (CC0) |
| tread_*.jpg | ambientCG, "DiamondPlate008A" (lamiera mandorlata) — https://ambientcg.com/view?id=DiamondPlate008A (CC0) |
| gmp_floor_*.jpg, gmp_wall_*.jpg, gmp_ceil_*.jpg, gmp_grille_*.jpg, gmp_env_wb1.jpg | generati per BIO con Scenario (materiali: model_patina-material; gmp_env_wb1: panorama Scenario Skybox dal key art WB1, 1024×512, solo riflessi PMREM; progetto BIO, job in `/home/bio-dev/bio-release/v5.1/scenario-jobs/p1-materials-jobs.json`), originali 1024 px e sha256 in `scenario-assets/p1-materials/manifest.json`; ridotti a 512 px JPEG; contenuto sintetico senza marchi |
| props/wb101_terminal.glb, wb101_scale.glb, wb101_booth.glb, wb101_drum.glb, wb101_printer.glb, wb101_feeder.glb | generated for BIO with Scenario (model_scenario-claude-opus-5-5-3d, owner's paid plan; job ids in bio-ops/CREDITS.md), cleaned and optimised in Blender for the WB-101 station; synthetic equipment without brand marks | own (generated for BIO) |
| props/cart.glb, drum.glb, shower.glb, pallet.glb, valve.glb, drive.glb, hood.glb, cabinet.glb, lockers.glb, bench.glb, ppestation.glb, floorscale.glb, hosereel.glb, eyewash.glb, sink.glb, palletjack.glb | generati con Tripo Studio (vedi sezione «Modelli generati con Tripo»), non CC0 per origine ma d'uso commerciale |
| characters/alex.glb | Tripo Studio (testo → modello HD v3.5, rig e animazioni preset Tripo), uso commerciale come i props Tripo; persona inventata — task in `assets/manifest.json` |
| characters/operator.glb | MakeHuman Community (pacchetto makehuman_system_assets, CC0), assemblato con MPFB2 in Blender — dettagli in `characters/SOURCE.md` |
| characters/labcoat.glb | come sopra (CC0) **più il camice, CC BY 3.0** — dettagli in `characters/SOURCE.md` |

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
