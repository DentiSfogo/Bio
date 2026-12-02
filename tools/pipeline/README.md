# Pipeline dei personaggi 3D

Rigenera `assets/characters/operator.glb` (e, a richiesta, `labcoat.glb`) partendo da zero,
solo con strumenti gratuiti: Blender come modulo Python (`bpy`, senza interfaccia e senza
GPU), l'estensione MPFB2 e i dati MakeHuman. Origine e licenze: `assets/characters/SOURCE.md`.

(`fetch-props.js`, nella stessa cartella, riguarda gli oggetti di scena e non è descritto qui.)

## Requisiti

- Python **3.13** (la ruota `bpy 5.3.0` esiste solo per cp313), Linux x86-64, circa 4 GB di RAM
- rete aperta verso `pypi.org`, `extensions.blender.org`, `files.makehumancommunity.org`
- circa 1,5 GB liberi nella cartella di lavoro (2,5 GB con la variante `labcoat`)
- Node 18+ solo per il controllo finale (nessun `npm install`)

```bash
python3.13 -m venv /tmp/char-venv
/tmp/char-venv/bin/pip install bpy==5.3.0        # 430 MB; numpy arriva insieme
```

## Uso

```bash
# operatore (solo CC0) -> assets/characters/operator.glb + docs/img/character-{front,34}.png
/tmp/char-venv/bin/python tools/pipeline/make_character.py --work /tmp/char-work

# ispettore col camice (contiene un capo CC BY 3.0) -> labcoat.glb + docs/img/labcoat-{front,34}.png
/tmp/char-venv/bin/python tools/pipeline/make_character.py --work /tmp/char-work --variant labcoat

# controllo con lo stesso three.js r128 dell'app (vendor/)
node tools/pipeline/check_character.js assets/characters/operator.glb
node tools/pipeline/check_character.js assets/characters/labcoat.glb
```

Opzioni: `--out file.glb`, `--previews cartella` (`''` per saltare i render),
`--samples N` (campioni Cycles delle anteprime, 48 di base).

`--work` è una cartella usa e getta: scaricati, configurazione di Blender (isolata con
`BLENDER_USER_RESOURCES`, non tocca `~/.config/blender`), texture intermedie, un file
`.blend` e qualche render in più per controllare la camminata (`previews-<variante>/`).

## Tempi (4 CPU, senza GPU)

| Passo | Tempo |
|---|---|
| `pip install bpy` | 1–2 minuti |
| primo avvio: scarica MPFB2 (46 MB) e gli asset CC0 (281 MB) | 1–2 minuti, dipende dalla rete |
| variante `labcoat`, primo avvio: scarica `dress03` (486 MB) | 1–2 minuti in più |
| costruzione + esportazione + anteprime, con i file già scaricati | circa 30 secondi |

## Cosa è fissato

| Cosa | Versione | Controllo |
|---|---|---|
| `bpy` | 5.3.0 | avviso se diversa |
| MPFB2 | 2.0.18 | SHA-256 `c075b3e9…8a2dad` |
| `makehuman_system_assets_cc0.zip` | — | SHA-256 `b542127a…28a0107` |
| `dress03_cc-by.zip` (solo `labcoat`) | — | SHA-256 `d35487ed…99f2bcd8` |

URL e somme complete sono in testa a `make_character.py` (`DOWNLOADS`). Se una somma non
corrisponde lo script si ferma. Con gli stessi ingressi il GLB risulta identico byte per byte.

## Cosa fa lo script

1. `fetch` — scarica, verifica, scompatta.
2. `build` — MPFB2: maschio adulto, scheletro `game_engine` (53 ossa), pelle, occhi,
   sopracciglia, capelli corti, camicia + pantaloni, scarpe nere.
3. `clean` — toglie il corpo nascosto dai vestiti, riduce i triangoli, rifà le texture
   (tessuto unito grigio chiaro al posto del jeans, atlante della pelle ritagliato su testa e
   mani, tutto ≤ 512 px), unisce in una mesh, crea i materiali `Skin` `Suit` `Shoes` `Hair`
   `Eyes` `Brows` (più `Clothes` nella variante col camice).
4. `normalise` — 1,75 m, suole a quota zero, `Root` nell'origine.
5. `animate` — `Walk` (1 s) e `Idle` (3 s): rotazioni delle ossa calcolate da formule
   (funzioni `walk_pose` e `idle_pose`), una chiave per fotogramma a 30 fps, primo e ultimo
   fotogramma uguali. Il bacino viene alzato/abbassato da solo perché il piede d'appoggio
   resti a terra.
6. `export` — GLB con +Y in alto e sguardo verso +Z; poi ritocca il JSON: `alphaMode`,
   `doubleSided`, colore di base di `Suit`, niente estensioni, e toglie le tracce di
   traslazione/scala che non cambiano mai (restano 54 tracce per clip).
7. `verify` — riapre il GLB in una scena vuota, stampa un riepilogo JSON e fa i render
   delle anteprime **dal file esportato**, nella posa `Idle`.

## Per cambiare aspetto

In testa allo script: `SKIN`, `HAIR`, `SUIT`, `SHOES` (percorsi dentro il pacchetto di
asset), `HEIGHT_M`, `TRI_BUDGET`, `SUIT_DEFAULT_TINT`. In `build()`: sesso, età e corporatura
(`macro`). Ampiezza del passo e delle braccia: numeri in `walk_pose`.

## Limiti noti

- Un solo corpo e un solo viso: tutti gli operatori sono gemelli, cambia solo la tinta.
- Posa di riposo a braccia aperte (A-pose): senza una clip attiva il personaggio sta così.
- Capelli e sopracciglia usano texture PNG con alfa (non JPEG) e `alphaTest`.
- Niente dita animate, niente espressioni, niente battito di ciglia.
- Il camice è un cappotto adattato: tra le gambe il tessuto segue le cosce quando cammina.
