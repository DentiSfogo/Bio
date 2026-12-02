#!/usr/bin/env bash
# Ricostruisce da zero le risorse grafiche in assets/ (tutte CC0) e l'ambiente per rigenerarle.
# Serve solo se si vogliono rifare le risorse: quelle già elaborate sono nel repository.
#   bash tools/setup-assets.sh            scarica e rielabora HDRI e texture
#   bash tools/setup-assets.sh --blender  rigenera anche i personaggi (Blender headless come modulo bpy + MPFB2/MakeHuman)
# Requisiti: curl, unzip, ImageMagick (convert), node 18+; per --blender: python3.13, circa 2,5 GB liberi, nessuna GPU.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="${TMPDIR:-/tmp}/pharmasim-assets"
mkdir -p "$TMP" "$ROOT/assets"
cd "$TMP"

fetch() { # url file
  if [ ! -s "$2" ]; then curl -fsSL --retry 3 -m 180 -o "$2" "$1"; fi
}
shrink() { # sorgente destinazione
  convert "$1" -resize 512x512 -quality 82 "$ROOT/assets/$2"
}

echo "· HDRI (Poly Haven, CC0)"
fetch "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/empty_warehouse_01_1k.hdr" env.hdr
cp env.hdr "$ROOT/assets/env_warehouse_1k.hdr"

echo "· texture PBR (ambientCG, CC0)"
for a in Concrete034 MetalWalkway004 Metal032; do
  fetch "https://ambientcg.com/get?file=${a}_1K-JPG.zip" "$a.zip"
  unzip -q -o "$a.zip" -d "$a"
done
shrink Concrete034/Concrete034_1K-JPG_Color.jpg conc_c.jpg
shrink Concrete034/Concrete034_1K-JPG_NormalGL.jpg conc_n.jpg
shrink Concrete034/Concrete034_1K-JPG_Roughness.jpg conc_r.jpg
shrink MetalWalkway004/MetalWalkway004_1K-JPG_Color.jpg walk_c.jpg
shrink MetalWalkway004/MetalWalkway004_1K-JPG_NormalGL.jpg walk_n.jpg
shrink MetalWalkway004/MetalWalkway004_1K-JPG_Opacity.jpg walk_o.jpg
shrink Metal032/Metal032_1K-JPG_NormalGL.jpg steel_n.jpg
shrink Metal032/Metal032_1K-JPG_Roughness.jpg steel_r.jpg

echo "· oggetti di scena (Poly Haven, CC0)"
node "$ROOT/tools/pipeline/fetch-props.js"

if [ "${1:-}" = "--blender" ]; then
  echo "· Blender headless (modulo bpy 5.3.0, Python 3.13) e personaggi MakeHuman"
  VENV="$TMP/char-venv"
  [ -d "$VENV" ] || python3.13 -m venv "$VENV"
  "$VENV/bin/pip" install --quiet bpy==5.3.0
  "$VENV/bin/python" "$ROOT/tools/pipeline/make_character.py" --work "$TMP/char-work"
  "$VENV/bin/python" "$ROOT/tools/pipeline/make_character.py" --work "$TMP/char-work" --variant labcoat
  node "$ROOT/tools/pipeline/check_character.js" "$ROOT/assets/characters/operator.glb" | tail -1
fi

echo "· build"
node "$ROOT/build.js"
echo "Fatto. Sorgenti e licenze: assets/LICENSE.md, assets/manifest.json, assets/characters/SOURCE.md"
