#!/usr/bin/env bash
# Look at the render-base spike (src/base/spike.ts) and read its numbers.
#   tools/look/spike.sh [-p] name='flags' name2='flags' ...
#     -p  phone portrait 402x874 at dpr 2 (default: desktop 1440x900 at dpr 1)
# Each shot opens ?spike&<flags>, waits for 150 frames, prints the frame's
# numbers (draws, triangles, median CPU ms of the render call, GPU ms) and
# saves .shots/spike-<name>.png. It uses its own browser session, closed at
# the end. Set SPIKE_BASE to the server (default http://127.0.0.1:5203/).
set -euo pipefail
export AGENT_BROWSER_SESSION="brasscap-spike"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
W=1440; H=900; DPR=1
while getopts "p" o; do
  case $o in
    p) W=402; H=874; DPR=2 ;;
  esac
done
shift $((OPTIND-1))
BASE="${SPIKE_BASE:-http://127.0.0.1:5203/}"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
first=1
for arg in "$@"; do
  name="${arg%%=*}"; flags="${arg#*=}"
  [ "$flags" = "$arg" ] && flags=""
  url="${BASE}?spike&${flags}"
  if [ $first = 1 ]; then
    agent-browser open "$url" >/dev/null
    agent-browser set viewport $W $H $DPR >/dev/null
    first=0
  fi
  agent-browser open "$url" >/dev/null
  r=""
  for i in $(seq 1 60); do
    r="$(printf '%s' '(()=>{const s=window.__spike; if(!s) return ""; if(s.err) return "ERR "+s.err; if(s.frames<150) return ""; return [s.backend,s.w+"x"+s.h,"draws "+s.calls,"tris "+s.tris,"cpu "+s.cpu.toFixed(1)+"ms","gpu "+(+s.gpu).toFixed(1)+"ms","lamps "+s.lamps,"unported "+s.unported].join("  ")})()' | agent-browser eval --stdin 2>/dev/null || true)"
    [ -n "$r" ] && [ "$r" != '""' ] && break
    agent-browser wait 500 >/dev/null
  done
  echo "$name: $r"
  agent-browser screenshot "$ROOT/.shots/spike-$name.png" >/dev/null
done
