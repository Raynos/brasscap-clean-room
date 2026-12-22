#!/usr/bin/env bash
# Build the people from the free heads that fetch.sh brought. Nothing big goes into git: work files stay in WORK.
#   WORK=/some/dir PY=/its/python tools/people/build.sh fit|paint|pack [H M F]
#     fit    bend the free heads to the painted person (needs WORK/ada-target.npz: see fetch.sh)
#     paint  lay the painted sheet over them
#     pack   put the person together and write public/people/
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${WORK:?set WORK to the folder that fetch.sh filled}"
PY="${PY:-$WORK/.venv/bin/python}"
SHEET="${SHEET:-$HERE/larkin-sheet.jpg}"
export FACE_MODEL="${FACE_MODEL:-$WORK/face_landmarker.task}"
mkdir -p "$WORK/out"
step="$1"; shift
heads=("$@"); [ ${#heads[@]} = 0 ] && heads=(H M F)
for h in "${heads[@]}"; do
  case "$step" in
    fit) [ "$h" = F ] || "$PY" "$HERE/fit.py" "$WORK/$h.npz" "$WORK/ada-target.npz" "$WORK/$h-ada.npz" 2>/dev/null ;;
    paint) [ "$h" = F ] || "$PY" "$HERE/paint.py" "$HERE/larkin.json" "$SHEET" "$WORK/$h-ada.npz" "$WORK/out/$h" 2>/dev/null ;;
    pack) "$PY" "$HERE/person.py" "$HERE/larkin.json" "$h" "$WORK" "$HERE/../../public/people" ;;
  esac
done
