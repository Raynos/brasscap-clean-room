#!/usr/bin/env bash
# The world scan: a layered map of everything the game collides with, read in
# the running game, and what is made from it.
#
#   tools/scan/run.sh            scan, then brinks, then src/world/rails-data.ts
#   tools/scan/run.sh -n         reuse the last scan in .shots/scan
#
# 1. scan.js, in the game: rays down every 0.5 m over the zone through all the
#    baked rock (every layer: mesa, bench, mines), and every fixed prop
#    collider rasterised over its whole footprint (a 5 x 5 sample per cell, so
#    a thin rail is not missed). Written to .shots/scan/terr.jsonl and props.json.
# 2. drops.ts: walkable ground reached by flood from every named place and
#    road (the drifter's 54 degree slope on rock, 0.46 m autostep onto props,
#    1.72 m of headroom), and every brink on it with a fall of more than 8 m
#    within 4 m past it (drops.json; reach.bin is the reached top per column).
# 3. rails.ts: which brinks get a guard and which are left (see its rules),
#    as segments; check.js, in the game, picks for each the set-back from the
#    lip that stands on the game's own collision; rails.ts writes the data.
# 4. occ.js and things.js, in the game: what stands on the ground (2 m map),
#    the lamps and the buildings' boxes; sight.ts: blocked views, bare flats,
#    blank backs and mine runs with no landmark (src/world/design-notes.ts).
# 5. map.ts: .shots/scan/map.png, reached ground, brinks and guards, to look at.
#
# Needs a no-reload server (tools/vite.nohmr.mjs) at LOOK_BASE (default
# http://127.0.0.1:5201/). Uses its own browser session and closes it.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DIR="$ROOT/.shots/scan"
BASE="${LOOK_BASE:-http://127.0.0.1:5201/}"
export AGENT_BROWSER_SESSION="brasscap-scan"
mkdir -p "$DIR"
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
agent-browser open "${BASE}?new" >/dev/null
for i in $(seq 1 120); do
  r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
if [ "${1:-}" != "-n" ]; then
  agent-browser eval --stdin < "$ROOT/tools/scan/scan.js"
  : > "$DIR/terr.jsonl"
  for b in $(seq 0 50 1020); do
    printf '%s' "JSON.stringify(window.__scan.terrRows.slice($b,$b+50))" | agent-browser eval --stdin >> "$DIR/terr.jsonl"
    echo >> "$DIR/terr.jsonl"
  done
  printf '%s' 'JSON.stringify(window.__scan.props)' | agent-browser eval --stdin > "$DIR/props.json"
fi
cd "$ROOT"
npx tsx tools/scan/drops.ts "$DIR"
rm -f "$DIR/chosen.json"
npx tsx tools/scan/rails.ts "$DIR" src/world/rails-data.ts
node -e 'const fs=require("fs");const d=process.argv[1];const j=JSON.parse(fs.readFileSync(d+"/segs.json","utf8"));fs.writeFileSync(d+"/check.run.js","window.__SEGS = "+JSON.stringify(j.segs)+";\n"+fs.readFileSync(process.argv[2],"utf8"))' "$DIR" "$ROOT/tools/scan/check.js"
agent-browser eval --stdin < "$DIR/check.run.js" | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>require("fs").writeFileSync(process.argv[1],JSON.stringify(JSON.parse(JSON.parse(s)))))' "$DIR/chosen.json"
npx tsx tools/scan/rails.ts "$DIR" src/world/rails-data.ts
agent-browser eval --stdin < "$ROOT/tools/scan/occ.js" > "$DIR/occ.json"
agent-browser eval --stdin < "$ROOT/tools/scan/things.js" > "$DIR/things.json"
npx tsx tools/scan/sight.ts "$DIR" src/world/design-notes.ts
npx tsx tools/scan/map.ts "$DIR" && magick "$DIR/map.ppm" "$DIR/map.png" && echo "wrote .shots/scan/map.png"
