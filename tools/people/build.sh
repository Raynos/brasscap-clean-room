#!/usr/bin/env bash
# Build the people from the free heads that fetch.sh brought. Nothing big goes into git: work files stay in WORK.
#   WORK=/some/dir PERSON=larkin tools/people/build.sh fit|paint|pack [H M F]
#     (PERSON names a tools/people/<name>.json; larkin has three heads, everyone else is an H)
#     fit    bend the free heads to the painted person (needs WORK/<name>-target.npz: see fetch.sh)
#     paint  lay the painted sheet over them
#     pack   put the person together and write public/people/
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${WORK:?set WORK to the folder that fetch.sh filled}"
PY="${PY:-$WORK/.venv/bin/python}"
PERSON="${PERSON:-larkin}"
TARGET="$PERSON"
case "$PERSON" in
  larkin) SHEET="${SHEET:-$HERE/larkin-sheet.jpg}" ;;
  drifter) SHEET="${SHEET:-$HERE/../../docs/v3/art/cast/hero-1.jpg}" ;;
  spike|survey)
    if [ "$PERSON" = spike ]; then TARGET=hero-2; else TARGET=hero-3; fi
    SHEET="${SHEET:-$HERE/../../docs/v3/art/cast/$TARGET.jpg}" ;;
  *) SHEET="${SHEET:-$HERE/../../docs/v3/art/cast/$PERSON.jpg}" ;;
esac
export FACE_MODEL="${FACE_MODEL:-$WORK/face_landmarker.task}"
mkdir -p "$WORK/out"
LOG="$WORK/out/$PERSON-$1.log"
trap 'echo "FAILED: $step $PERSON (what it said: $LOG)" >&2; tail -5 "$LOG" >&2 2>/dev/null; exit 1' ERR
step="$1"; shift
heads=("$@"); [ ${#heads[@]} = 0 ] && { [ "$PERSON" = larkin ] && heads=(H M F) || heads=(H); }
for h in "${heads[@]}"; do
  case "$step" in
    fit) [ "$h" = F ] || { "$PY" "$HERE/fit.py" "$WORK/$h.npz" "$WORK/$TARGET-target.npz" "$WORK/$h-$PERSON.npz" 2>"$LOG"; "$PY" "$HERE/outline.py" "$HERE/$PERSON.json" "$WORK/$h-$PERSON.npz"; } ;;
    paint) [ "$h" = F ] || "$PY" "$HERE/paint.py" "$HERE/$PERSON.json" "$SHEET" "$WORK/$h-$PERSON.npz" "$WORK/out/$h-$PERSON" 2>"$LOG" ;;
    pack) "$PY" "$HERE/person.py" "$HERE/$PERSON.json" "$h" "$WORK" "$HERE/../../public/people" 2>"$LOG"
      node "$HERE/squeeze.mjs" "$WORK/out" "$HERE/../../public/people" "$PERSON-$(echo "$h" | tr A-Z a-z)" ;;
  esac
done
