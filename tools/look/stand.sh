#!/usr/bin/env bash
# Shoot what a player standing somewhere sees: the game's own camera behind
# the body, turned to a heading. The fly cameras of base.sh hang in the air;
# this one stands on the ground.
#
#   tools/look/stand.sh [-p] name=x,y,z,yaw[,pitch][:query] ...
#     -p     phone portrait, touch
#     yaw    radians, 0 looks toward +z, turning right lowers it
#     query  extra address terms, e.g. k=god:0
# Shots go to .shots/stand-<name>.png. Server: LOOK_BASE (default port 5203).
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VIEW="1440 900 1"; Q="new&peace"
if [ "${1:-}" = "-p" ]; then VIEW="402 874 2"; Q="new&peace&touch"; shift; fi
BASE="${LOOK_BASE:-http://127.0.0.1:5203/}"
export AGENT_BROWSER_SESSION="${STAND_SESSION:-brasscap-stand}"
mkdir -p "$ROOT/.shots"
first=1
for spec in "$@"; do
  name="${spec%%=*}"; rest="${spec#*=}"
  pos="${rest%%:*}"; extra=""
  [ "$rest" != "$pos" ] && extra="&${rest#*:}"
  IFS=, read -r x y z yaw pitch <<< "$pos"
  agent-browser open "${BASE}?${Q}&at=${x},${y},${z}${extra}" >/dev/null
  if [ $first = 1 ]; then agent-browser set viewport $VIEW >/dev/null; agent-browser open "${BASE}?${Q}&at=${x},${y},${z}${extra}" >/dev/null; first=0; fi
  for i in $(seq 1 60); do
    r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 40 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null)"
    [ "$r" = "1" ] && break
    agent-browser wait 400 >/dev/null
  done
  printf '%s' "(() => { const g = __bc.game; g.cam.yaw = ${yaw:-0}; g.player.yaw = ${yaw:-0}; ${pitch:+g.cam.pitch = $pitch;} return 1; })()" | agent-browser eval --stdin >/dev/null
  agent-browser wait 2500 >/dev/null
  agent-browser screenshot "$ROOT/.shots/stand-$name.png" >/dev/null
  echo "stand-$name.png"
done
agent-browser close >/dev/null 2>&1
