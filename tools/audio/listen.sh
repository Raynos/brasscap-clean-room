#!/usr/bin/env bash
# The game's own output, written down while it plays and measured, by itself. Muted on this Mac.
#   bash tools/audio/listen.sh                 every place, scene and fight
#   bash tools/audio/listen.sh lines           every recorded line, one after the other
#   bash tools/audio/listen.sh street count    only these
#   bash tools/audio/listen.sh prove           it must be RED on the title, and RED with the sound turned down
# SEAT="bash /path/to/turn-small.sh": what each browser waits behind (a stop is under 100 s). Leaves 1 if anything is RED.
set -u
cd "$(dirname "${BASH_SOURCE[0]}")/../.." || exit 1
PORT="${LISTEN_PORT:-5364}"; export GROUND_URL="http://127.0.0.1:$PORT/"
PY="${LISTEN_PY:-$HOME/ml/music/analysis/.venv/bin/python}"; export PYTHONDONTWRITEBYTECODE=1
NOHMR_PORT=$PORT npx vite --config tools/vite.nohmr.mjs > /dev/null 2>&1 & S=$!
trap 'kill $S 2>/dev/null' EXIT
for _ in $(seq 60); do curl -sf "$GROUND_URL" > /dev/null && break; sleep 0.5; done
if [ "${1:-}" = prove ]; then
  code=0
  for how in --title --mute; do
    ${SEAT:-} node tools/audio/listen.mjs street $how
    if $PY tools/audio/listen.py street; then echo "NOT PROVED: street $how was let through"; code=1; else echo "street $how is RED, as it must be"; fi
  done
  exit $code
fi
if [ $# -eq 0 ]; then STOPS=$(node tools/audio/listen.mjs list); elif [ "$1" = lines ]; then STOPS=$(node tools/audio/listen.mjs list lines | grep lines:); else STOPS="$*"; fi
for s in $STOPS; do rm -f ".shots/audio/listen/${s/:/-}.wav"; ${SEAT:-} node tools/audio/listen.mjs "$s"; done
# shellcheck disable=SC2086
$PY tools/audio/listen.py $STOPS
