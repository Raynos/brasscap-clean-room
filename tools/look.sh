#!/usr/bin/env bash
# Take phone-sized looks at the running dev build, then close the browser.
#   tools/look.sh [-l] [-d] name1='query1' name2='query2' ...
#     -l  landscape phone   -d  desktop 1600x900
# Each query is the URL query string (e.g. 'cam=236,256,40,200,-8').
# Shots land in .shots/<name>.png. Extra JS can be run via LOOK_JS (evaluated before each shot).
set -euo pipefail
# One browser at a time, first come, first served (see turn.sh).
source "$(dirname "$0")/turn.sh"
W=402; H=874; DPR=2
while getopts "lds" o; do
  case $o in
    l) W=874; H=402 ;;
    s) W=375; H=667 ;;
    d) W=1600; H=900; DPR=1 ;;
  esac
done
shift $((OPTIND-1))
BASE="${LOOK_BASE:-http://localhost:5173/}"
WAIT="${LOOK_WAIT:-2500}"
first=1
for arg in "$@"; do
  name="${arg%%=*}"; query="${arg#*=}"
  if [ $first = 1 ]; then
    agent-browser open "${BASE}?${query}" >/dev/null
    agent-browser set viewport $W $H $DPR >/dev/null
    first=0
  fi
  # Other agents' edits make the dev server reload the page: wait for the game
  # to be running, settle, and shoot again if it reloaded under us.
  for attempt in 1 2 3; do
    alive
    agent-browser open "${BASE}?${query}" >/dev/null
    for i in $(seq 1 50); do
      r="$(printf '%s' 'window.__bc && __bc.game.frames > 60 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
      [ "$r" = "1" ] && break
      agent-browser wait 400 >/dev/null
    done
    agent-browser wait "$WAIT" >/dev/null
    if [ -n "${LOOK_JS:-}" ]; then printf '%s' "$LOOK_JS" | agent-browser eval --stdin >/dev/null; agent-browser wait 400 >/dev/null; fi
    agent-browser screenshot "$ROOT/.shots/${name}.png" >/dev/null
    r="$(printf '%s' 'window.__bc && __bc.game.frames > 120 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
    [ "$r" = "1" ] && break
  done
  echo "shot .shots/${name}.png"
done
agent-browser errors 2>/dev/null | head -20 || true
agent-browser close >/dev/null
