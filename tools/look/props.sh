#!/usr/bin/env bash
# Look at the game on the render base (src/base) and read the frame's numbers.
#   tools/look/base.sh [-p] name='query' name2='query' ...
#     -p  phone portrait 402x874 at dpr 2 (default: desktop 1440x900 at dpr 1)
# Each shot opens ?<query> (the base is the default renderer), waits for the game to run 240 frames, prints
# tier, backend, draws, triangles, the median CPU ms of the render call, lamps
# lit and shaders with no port, then saves .shots/base-<name>.png. Add `old`
# as a name prefix (old-name=...) to shoot the same query on the old renderer.
# Its own browser session, closed at the end. BASE_URL picks the server
# (default http://127.0.0.1:5204/).
set -euo pipefail
export AGENT_BROWSER_SESSION="brasscap-props"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
W=1440; H=900; DPR=1
while getopts "p" o; do
  case $o in
    p) W=402; H=874; DPR=2 ;;
  esac
done
shift $((OPTIND-1))
URL="${BASE_URL:-http://127.0.0.1:5204/}"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
JS='(()=>{const g=window.__bc&&__bc.game; if(!g||g.frames<240) return ""; const s=window.__base; if(!s){const i=g.gfx.renderer.info.render; return "old  draws "+i.calls+"  tris "+i.triangles;} return [s.tier,s.backend,"draws "+s.draws,"tris "+s.tris,"cpu "+s.cpu.toFixed(1)+"ms","lamps "+s.lamps,"unported "+s.unported].join("  ")})()'
first=1
for arg in "$@"; do
  name="${arg%%=*}"; query="${arg#*=}"
  [ "$query" = "$arg" ] && query=""
  case "$name" in old-*) url="${URL}?old&${query}" ;; *) url="${URL}?${query}" ;; esac
  if [ $first = 1 ]; then
    agent-browser open "$url" >/dev/null
    agent-browser set viewport $W $H $DPR >/dev/null
    first=0
  fi
  agent-browser open "$url" >/dev/null
  r=""
  for i in $(seq 1 80); do
    r="$(printf '%s' "$JS" | agent-browser eval --stdin 2>/dev/null || true)"
    [ -n "$r" ] && [ "$r" != '""' ] && break
    agent-browser wait 500 >/dev/null
  done
  if [ -n "${LOOK_JS:-}" ]; then printf '%s' "$LOOK_JS" | agent-browser eval --stdin >/dev/null; agent-browser wait 600 >/dev/null; fi
  echo "$name: $r"
  agent-browser screenshot "$ROOT/.shots/base-$name.png" >/dev/null
done
agent-browser errors 2>/dev/null | head -12 || true
agent-browser console 2>/dev/null | grep -i "base:\|error\|warn" | sort | uniq -c | head -20 || true
