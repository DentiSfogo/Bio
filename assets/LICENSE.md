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
| characters/operator.glb | MakeHuman Community (pacchetto makehuman_system_assets, CC0), assemblato con MPFB2 in Blender — dettagli in `characters/SOURCE.md` |
| characters/labcoat.glb | come sopra (CC0) **più il camice, CC BY 3.0** — dettagli in `characters/SOURCE.md` |

## Credito richiesto (CC BY 3.0)

Camice: derivato da "Winter coat" di punkduck (MakeHuman Community), licenza CC BY 3.0
(https://creativecommons.org/licenses/by/3.0/), modificato: ricolorato in bianco e semplificato.
Il credito compare anche nell'app, nel manuale alla pagina «Crediti».

Chi vuole solo risorse CC0 può cancellare `assets/characters/labcoat.glb` e rifare il build:
ispettore, formatore e laboratorio tornano alla camicia bianca del modello base.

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
