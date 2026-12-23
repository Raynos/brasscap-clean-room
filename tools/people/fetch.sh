#!/usr/bin/env bash
# Bring the free heads and tools that people are built from into WORK (about 5 GB, none of it goes into git), and turn
# them into the inputs of build.sh. Licences: docs/v3/build/licences.md. No accounts. Every step is skipped once done.
#   WORK=/some/empty/dir tools/people/fetch.sh [mhr] [marks] [gnm] [mh]      (nothing named: all four)
# What ships is already in public/people; this is only for building people anew.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${WORK:?set WORK to an empty folder outside the repo}"
mkdir -p "$WORK"
cd "$WORK"
want=("$@"); [ ${#want[@]} = 0 ] && want=(mhr marks gnm mh)
[ -d .venv ] || uv venv --python 3.11 .venv
PY="$WORK/.venv/bin/python"
"$PY" -c 'import numpy, scipy, PIL, mediapipe, fast_simplification' 2>/dev/null \
  || uv pip install --python "$PY" numpy scipy pillow mediapipe fast-simplification
for w in "${want[@]}"; do
  case "$w" in
    mhr) # Meta's MHR v1.2.2 (Apache 2.0): the body, its rig, five levels
      mkdir -p mhr/zip mhr/a
      for f in common lod1 lod2 lod3 lod4; do
        [ -f "mhr/zip/$f.zip" ] || curl -fL --retry 3 -o "mhr/zip/$f.zip" \
          "https://github.com/facebookresearch/MHR/releases/download/v1.2.2/mhr-assets-v1-$f.zip"
        unzip -n -q "mhr/zip/$f.zip" -d mhr/a
      done
      [ -f H.npz ] || "$PY" "$HERE/bases.py" mhr mhr/a/lod1.npz mhr/a/rig.npz H.npz ;;
    marks) # Google's MediaPipe Face Landmarker (Apache 2.0): a tool, nothing of it ships
      [ -f face_landmarker.task ] || curl -fL -o face_landmarker.task \
        https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task ;;
    gnm) # Google's GNM Head v4 (Apache 2.0): fits a head to pictures. Its models (3.5 GB) come with its first run
      mkdir -p gnm
      export GNM_CACHE_DIR="$WORK/gnm/cache"
      [ -d gnm/repo ] || { git clone https://github.com/google/GNM.git gnm/repo; git -C gnm/repo checkout 69a73d4e70c0daacdb2af9e71cc8e52260868781; }
      [ -d gnm/repo/.venv ] || (cd gnm/repo && uv venv --python 3.12 .venv)
      gnm/repo/.venv/bin/python -c 'import jax, optax, ai_edge_litert' 2>/dev/null || (cd gnm/repo && uv pip install --python .venv/bin/python -e '.[predict-all]')
      # five views of the same painted person: the flat-lit sheet, and the heads of two approved paintings
      ART="$HERE/../../docs/v3/art"
      magick "$HERE/larkin-sheet.jpg" -crop 578x887+0+0 +repage gnm/v-front.png
      magick "$HERE/larkin-sheet.jpg" -crop 578x887+580+0 +repage gnm/v-quarter.png
      magick "$HERE/larkin-sheet.jpg" -crop 612x887+1162+0 +repage gnm/v-side.png
      magick "$ART/cast/larkin.jpg" -crop 640x600+1010+0 +repage gnm/v-portrait.png
      magick "$ART/look-b-2-ada.jpg" -crop 600x600+90+110 +repage gnm/v-lookb.png
      [ -f gnm/ada5.npz ] || (cd gnm && PYTHONDONTWRITEBYTECODE=1 repo/.venv/bin/python "$HERE/gnm_fit.py" ada5.npz v-*.png)
      # the drifter, from the sheet hero-1: the portrait, and the heads of the two small figures
      magick "$ART/cast/hero-1.jpg" -crop 560x560+1090+60 +repage gnm/d-portrait.png
      magick "$ART/cast/hero-1.jpg" -crop 110x130+475+40 +repage -filter Lanczos -resize 500% gnm/d-quarter.png
      magick "$ART/cast/hero-1.jpg" -crop 110x130+132+40 +repage -filter Lanczos -resize 500% gnm/d-front.png
      [ -f gnm/drifter.npz ] || (cd gnm && PYTHONDONTWRITEBYTECODE=1 repo/.venv/bin/python "$HERE/gnm_fit.py" drifter.npz d-*.png)
      # the cast, each from their own sheet: the portrait, then the small three-quarter and front heads
      while read -r who portrait quarter front; do
        magick "$ART/cast/$who.jpg" -crop "$portrait" +repage "gnm/$who-portrait.png"
        magick "$ART/cast/$who.jpg" -crop "$quarter" +repage -filter Lanczos -resize 500% "gnm/$who-quarter.png"
        magick "$ART/cast/$who.jpg" -crop "$front" +repage -filter Lanczos -resize 500% "gnm/$who-front.png"
        [ -f "gnm/$who.npz" ] || (cd gnm && PYTHONDONTWRITEBYTECODE=1 repo/.venv/bin/python "$HERE/gnm_fit.py" "$who.npz" "$who-portrait.png" "$who-quarter.png" "$who-front.png")
        [ -f "$who-target.npz" ] || "$PY" "$HERE/target.py" "gnm/$who.npz" "$who-target.npz" .95
      done < "$HERE/sheets.txt"
      [ -f drifter-target.npz ] || "$PY" "$HERE/target.py" gnm/drifter.npz drifter-target.npz .95
      [ -f larkin-target.npz ] || "$PY" "$HERE/target.py" gnm/ada5.npz larkin-target.npz .95 ;;
    mh) # MakeHuman's body and face units (CC0) through MPFB in Blender (GPL tools). Only for head M
      if [ ! -f mh0.npz ]; then
        echo "head M needs Blender with the MPFB add-on, and the packs makehuman_system_assets and faceunits01 (both CC0)"
        echo "from https://static.makehumancommunity.org/assets/assetpacks.html, then:"
        echo "  /Applications/Blender.app/Contents/MacOS/Blender -b -P $HERE/base_mh.py -- $HERE/ada-mh.json $WORK/mh0.npz"
      fi
      [ ! -f mh0.npz ] || [ -f M.npz ] || "$PY" "$HERE/bases.py" mh mh0.npz M.npz ;;
  esac
done
mkdir -p tmp && { [ -f tmp/locks.png ] || "$PY" "$HERE/locks.py" tmp/locks.png; }
echo "next: WORK=$WORK PERSON=larkin $HERE/build.sh fit, then paint, then pack (and again with PERSON=drifter)"
