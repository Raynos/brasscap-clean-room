#!/usr/bin/env bash
# The people lane's looks: line-ups through the fly camera (src/debug/flycam.ts),
# on a server and a browser session of its own.
#   tools/look/people.sh [-d] [-r] name1='query1' name2='query2' ...
#     -d  desktop 1600x900 (default: phone portrait 402x874 at 2x)
#     -r  restart the lane's server first (it serves the code it started with)
# Shots land in .shots/<name>.png. A query is the fly camera's (cam, show, dist,
# turn, anim, weapon ...; see flycam.ts and tools/poses.sh).
# Turntables and sheets: tools/look/people-sheets.sh.
set -euo pipefail
export LOOK_LANE="${LOOK_LANE:-people}"
PORT="${NOHMR_PORT:-5204}"
BASE="http://127.0.0.1:$PORT/"
cd "$(dirname "$0")/../.."
W=402; H=874; DPR=2; RESTART=0
while getopts "dr" o; do
  case $o in
    d) W=1600; H=900; DPR=1 ;;
    r) RESTART=1 ;;
  esac
done
shift $((OPTIND-1))
up() { curl -s -o /dev/null "$BASE"; }
if [ $RESTART = 1 ] || ! up; then
  pids="$(lsof -ti tcp:"$PORT" 2>/dev/null || true)"
  [ -n "$pids" ] && kill $pids 2>/dev/null || true
  sleep 0.5
  NOHMR_PORT="$PORT" nohup npx vite --config tools/vite.nohmr.mjs > ".shots/.people-server.log" 2>&1 &
  for i in $(seq 1 60); do up && break; sleep 0.5; done
fi
[ $# = 0 ] && exit 0
source tools/turn.sh
first=1
for arg in "$@"; do
  name="${arg%%=*}"; query="${arg#*=}"
  alive
  if [ $first = 1 ]; then
    agent-browser open "${BASE}?${query}" >/dev/null
    agent-browser set viewport $W $H $DPR >/dev/null
    first=0
  fi
  agent-browser open "${BASE}?${query}" >/dev/null
  for i in $(seq 1 80); do
    r="$(printf '%s' 'window.__bc && (__bc.frames > 40 || (__bc.game && __bc.game.frames > 60)) ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
    [ "$r" = "1" ] && break
    agent-browser wait 250 >/dev/null
  done
  agent-browser wait "${LOOK_WAIT:-700}" >/dev/null
  if [ -n "${LOOK_JS:-}" ]; then printf '%s' "$LOOK_JS" | agent-browser eval --stdin >/dev/null; agent-browser wait 300 >/dev/null; fi
  agent-browser screenshot "$ROOT/.shots/${name}.png" >/dev/null
  echo "shot .shots/${name}.png"
done
agent-browser errors 2>/dev/null | head -20 || true
agent-browser close >/dev/null
