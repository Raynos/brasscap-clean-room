#!/usr/bin/env bash
# Drive the running dev build through a little script and take looks along
# the way, then close the browser.
#   tools/play.sh [-l|-d] 'query' 'js ;; waitMs ;; shotName' ...
# Each step evaluates the JS (may be empty), waits, and if a name is given
# saves .shots/<name>.png. The game handle is window.__bc.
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
query="$1"; shift
agent-browser open "${BASE}?${query}" >/dev/null
agent-browser set viewport $W $H $DPR >/dev/null
agent-browser open "${BASE}?${query}" >/dev/null
# The world takes a while to build, longer on a busy machine: wait for the game to be running first.
for i in $(seq 1 90); do
  r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
alive
agent-browser wait "${LOOK_WAIT:-4500}" >/dev/null
for step in "$@"; do
  alive
  js="${step%%;;*}"; rest="${step#*;;}"
  wait="${rest%%;;*}"; name="${rest#*;;}"
  wait="$(echo "$wait" | tr -d ' ')"; name="$(echo "$name" | tr -d ' ')"
  if [ -n "$(echo "$js" | tr -d ' ')" ]; then out="$(printf '%s' "$js" | agent-browser eval --stdin 2>&1 || true)"; case "$out" in ''|undefined|null|true|false|[0-9]*) ;; *) echo "eval: $out" ;; esac; fi
  [ -n "$wait" ] && agent-browser wait "$wait" >/dev/null
  if [ -n "$name" ]; then agent-browser screenshot "$ROOT/.shots/${name}.png" >/dev/null; echo "shot .shots/${name}.png"; fi
done
agent-browser errors 2>/dev/null | head -20 || true
agent-browser close >/dev/null
