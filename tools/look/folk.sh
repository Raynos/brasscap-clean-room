#!/usr/bin/env bash
# Pictures of V3's people in the real game (src/debug/people.ts).
#   tools/look/folk.sh [-p] [-o folder] name='people=larkin-h&light=sun' name2=...
#     -p  a simulated phone: 402x874 at 3x, ?tier=phone
# Needs the dev server up (BASE_URL, default http://127.0.0.1:5303/). One browser of its own, muted, closed at the end.
# It prints how many values each kind of surface passes to its pixels (passed.js): above 15 is too near the limit of 16.
# PEOPLE_JS runs in the page once it is ready, before each picture; STEPS how many 1/60 s to move on first (default 170; at 90 the first of them blinks).
set -euo pipefail
export AGENT_BROWSER_SESSION="${AGENT_BROWSER_SESSION:-brasscap-folk}"
export AGENT_BROWSER_ARGS="${AGENT_BROWSER_ARGS:---mute-audio,--password-store=basic,--use-mock-keychain,--headless=new,--enable-gpu,--use-angle=metal,--ignore-gpu-blocklist,--enable-unsafe-webgpu}"
export AGENT_BROWSER_DEFAULT_TIMEOUT=60000
export AGENT_BROWSER_INIT_SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/passed.js"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT="$ROOT/.shots"; W=1440; H=900; DPR=1; TIER=desktop
while getopts "po:s:" o; do
  case $o in
    p) W=402; H=874; DPR=3; TIER=phone ;;
    o) OUT="$OPTARG" ;;
    s) W="${OPTARG%x*}"; H="${OPTARG#*x}" ;;
    *) exit 2 ;;
  esac
done
shift $((OPTIND-1))
mkdir -p "$OUT"
URL="${BASE_URL:-http://127.0.0.1:5303/}"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
agent-browser open about:blank >/dev/null
agent-browser set viewport $W $H $DPR >/dev/null
for arg in "$@"; do
  name="${arg%%=*}"; query="${arg#*=}"
  agent-browser open "${URL}?tier=$TIER&new&peace&fly=226,30,66,0,0&hand&$query" >/dev/null
  if ! agent-browser wait --fn '!!(window.__people && window.__people.ready)' >/dev/null; then
    agent-browser errors | head -20; agent-browser console | tail -20; exit 1
  fi
  echo "$name: $(printf '%s' "(async()=>{const p=__people;for(let i=0;i<${STEPS:-170};i++){p.step(1/60)} ${PEOPLE_JS:-} ;await new Promise(r=>setTimeout(r,${SETTLE:-1800}));const s=window.__base||{};return [s.tier,s.backend,'draws '+s.draws,'tris '+s.tris,'cpu '+(s.cpu||0).toFixed(1)+'ms',p.folks.map(f=>f.level+' '+JSON.stringify(f.cost())).join(' '),'passed (of 16) '+JSON.stringify(window.__passed||{})].join('  ')})()" | agent-browser eval --stdin)"
  agent-browser errors 2>/dev/null | head -8 || true
  agent-browser screenshot "$OUT/$name.png" >/dev/null
done
agent-browser console 2>/dev/null | grep -i -A4 "error\|warn" | cut -c1-600 | head -24 || true
