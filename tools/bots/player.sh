#!/usr/bin/env bash
# Let the honest bot (player.js) play the thirteen quests from a new game.
#   tools/bots/player.sh [minutes] [query]
#     minutes  give up after this many (default 90)
#     query    default 'new'
#   PL_SAVE=file   put a save in first and carry on from it
#   PL_PHONE=1     a simulated iPhone, played by its own touch controls (thumbs.js)
# Log: .shots/player.log. The game's own save at every new step: .shots/player.<step>.json and .shots/player.last.json.
# If the browser goes away under it, it opens another, carries on from the last save, and says so in the log.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="${LOOK_BASE:-http://localhost:5305/}"
MIN="${1:-90}"
QUERY="${2:-new}"
SHOTS="$ROOT/.shots"
export AGENT_BROWSER_SESSION="${PL_SESSION:-brasscap-player}"
export AGENT_BROWSER_ARGS="--mute-audio"
mkdir -p "$SHOTS"
[ -s "$SHOTS/nav.bin" ] || (cd "$ROOT" && npx tsx tools/bots/navmap.ts)
# stop this run, and only this one, with: kill "$(cat .shots/player.pid)"
echo $$ > "$SHOTS/player.pid"
ev() { agent-browser eval --stdin 2>/dev/null; }

# begin <save file or nothing> <query>
begin() {
  agent-browser close >/dev/null 2>&1
  if [ -n "${PL_PHONE:-}" ]; then agent-browser set device "iPhone 16 Pro" >/dev/null 2>&1
  else agent-browser set viewport 1280 720 1 >/dev/null 2>&1; fi
  if [ -n "$1" ]; then
    agent-browser open "${BASE}package.json" >/dev/null 2>&1
    python3 -c 'import json,sys; print("localStorage.setItem(\"brasscap.save.v2\", " + json.dumps(open(sys.argv[1]).read()) + "); 1")' "$1" | ev >/dev/null
  fi
  agent-browser open "${BASE}?$2" >/dev/null 2>&1
  for _ in $(seq 1 120); do
    [ "$(echo 'window.__bc && __bc.game.frames > 20 ? 1 : 0' | ev)" = "1" ] && break
    agent-browser wait 500 >/dev/null 2>&1
  done
  echo "== player $(date '+%F %T') $2 $1" | tee -a "$SHOTS/player.log"
  [ -z "${PL_PHONE:-}" ] || ev < "$ROOT/tools/bots/thumbs.js" >/dev/null
  ev < "$ROOT/tools/bots/player.js"
}

if [ -n "${PL_SAVE:-}" ]; then begin "$PL_SAVE" "opening=none"; else begin "" "$QUERY"; fi
END=$((SECONDS + MIN * 60))
LOST=0
while [ $SECONDS -lt $END ]; do
  agent-browser wait 5000 >/dev/null 2>&1
  # polls, prints the new lines, keeps the save when the step changes; its exit code says how things stand
  echo '(() => { const p = JSON.parse(__pl.poll()); if (window.__plk !== p.now) { window.__plk = p.now; __bc.game.rpg.saveNow(); p.save = localStorage.getItem("brasscap.save.v2"); } return JSON.stringify(p); })()' | ev | python3 -c '
import json, sys
root = sys.argv[1]
try:
    v = json.loads(json.loads(sys.stdin.read()))
except Exception:
    sys.exit(3)
with open(root + "/player.log", "a") as f:
    for l in v["out"]:
        print(l, flush=True)
        f.write(l + "\n")
if v.get("save") and v["now"]:
    for n in (v["now"], "last"):
        open(f"{root}/player.{n}.json", "w").write(v["save"])
sys.exit(1 if v["done"] else 0)
' "$SHOTS"
  case $? in
    0) LOST=0 ;;
    1) break ;;
    *)
      LOST=$((LOST + 1))
      if [ $LOST -ge 5 ]; then
        echo "-- the browser went away: carrying on from the last save" | tee -a "$SHOTS/player.log"
        LOST=0
        begin "$SHOTS/player.last.json" "opening=none"
      fi
      ;;
  esac
done
echo 'JSON.stringify({done: __pl.done, now: __pl.now, deaths: __pl.deaths, stalls: __pl.stalls, miss: __pl.miss, steps: __pl.steps})' | ev | tee -a "$SHOTS/player.log"
agent-browser screenshot "$SHOTS/player-end.png" >/dev/null 2>&1
agent-browser errors 2>/dev/null | head -5 | tee -a "$SHOTS/player.log"
agent-browser close >/dev/null 2>&1
