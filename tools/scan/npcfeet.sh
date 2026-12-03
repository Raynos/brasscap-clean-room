#!/usr/bin/env bash
# Feet on the floor: every named person in a town, at home and along their
# whole round, against the first solid surface under them (tools/scan/npcfeet.js).
#
#   tools/scan/npcfeet.sh [poi] [seconds]      default: brasscap 80
#
# Needs a no-reload server (tools/vite.nohmr.mjs) at LOOK_BASE (default
# http://127.0.0.1:5201/). Uses its own browser session and closes it.
# Exit 1 if anyone stands off the floor at home or for half a second on the way.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BASE="${LOOK_BASE:-http://127.0.0.1:5201/}"
POI="${1:-brasscap}"
SECS="${2:-80}"
export AGENT_BROWSER_SESSION="brasscap-npcfeet"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
agent-browser open "${BASE}?new&peace&poi=${POI}" >/dev/null
for i in $(seq 1 120); do
  r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
agent-browser eval --stdin < "$ROOT/tools/scan/npcfeet.js" >/dev/null
# the town's middle and a spot to park the drifter: 52 m south of it, off everyone's round
printf '%s' "import('/src/world/pois.ts').then((m) => { const P = m.poi('${POI}'); return __npcfeet.start({ x: P.x, z: P.z, r: 70, park: [P.x, P.z + 52], seconds: ${SECS} }); })" | agent-browser eval --stdin >/dev/null
for i in $(seq 1 $((SECS + 40))); do
  agent-browser wait 1000 >/dev/null
  [ "$(printf '%s' '__npcfeet.poll().done ? 1 : 0' | agent-browser eval --stdin)" = "1" ] && break
done
printf '%s' 'JSON.stringify(__npcfeet.poll())' | agent-browser eval --stdin \
  | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{const r=JSON.parse(JSON.parse(s));
    if (r.err) { console.log("error: " + r.err); process.exit(2); }
    let bad = 0;
    console.log("who        stations seen  home   worst  where          off for");
    for (const q of r.rows) {
      const off = Math.abs(q.home) > 0.15 || q.offFor > 0.5;
      if (off) bad++;
      console.log(`${q.id.padEnd(10)} ${String(q.stations).padStart(8)} ${String(q.seen).padStart(4)}  ${q.home.toFixed(2).padStart(5)}  ${q.worst.toFixed(2).padStart(5)}  ${q.at.padEnd(13)}  ${q.offFor.toFixed(2)} s${off ? "  OFF THE FLOOR" : ""}`);
    }
    console.log(bad ? `${bad} off the floor` : "everyone on the floor");
    process.exit(bad ? 1 : 0);})'
