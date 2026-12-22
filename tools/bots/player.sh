#!/usr/bin/env bash
# Let the honest bot (player.js) play the thirteen quests from a new game.
#   tools/bots/player.sh [minutes] [query]
#     minutes  give up after this many (default 90)
#     query    default 'new'; PL_SAVE=file puts a save in first and carries on (use query '&opening=none')
# Log: .shots/player.log. A save after every quest: .shots/player.<quest>.json.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BASE="${LOOK_BASE:-http://localhost:5305/}"
MIN="${1:-90}"
QUERY="${2:-new}"
LOG="$ROOT/.shots/player.log"
export AGENT_BROWSER_SESSION="${PL_SESSION:-brasscap-player}"
export AGENT_BROWSER_ARGS="--mute-audio"
mkdir -p "$ROOT/.shots"
[ -s "$ROOT/.shots/nav.bin" ] || (cd "$ROOT" && npx tsx tools/bots/navmap.ts)
ev() { agent-browser eval --stdin 2>/dev/null || true; }
agent-browser set viewport 1280 720 1 >/dev/null 2>&1 || true
if [ -n "${PL_SAVE:-}" ]; then
  agent-browser open "${BASE}package.json" >/dev/null
  python3 -c 'import json,sys; print("localStorage.setItem(\"brasscap.save.v2\", " + json.dumps(open(sys.argv[1]).read()) + "); 1")' "$PL_SAVE" | ev >/dev/null
fi
agent-browser open "${BASE}?${QUERY}" >/dev/null
for _ in $(seq 1 120); do
  [ "$(echo 'window.__bc && __bc.game.frames > 20 ? 1 : 0' | ev)" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
echo "== player $(date '+%F %T') $QUERY ${PL_SAVE:-}" | tee -a "$LOG"
ev < "$ROOT/tools/bots/player.js"
END=$((SECONDS + MIN * 60))
LAST=""
while [ $SECONDS -lt $END ]; do
  agent-browser wait 5000 >/dev/null 2>&1 || true
  OUT="$(echo '__pl.poll()' | ev)"
  LINES="$(printf '%s' "$OUT" | python3 -c '
import json, sys
try:
    v = json.loads(json.loads(sys.stdin.read()))
except Exception:
    print("0|?|no answer"); sys.exit()
print(("1" if v["done"] else "0") + "|" + v["now"][:4] + "|")
for l in v["out"]: print(l)
')"
  HEAD="$(printf '%s\n' "$LINES" | head -1)"
  printf '%s\n' "$LINES" | tail -n +2 | tee -a "$LOG"
  NOW="$(printf '%s' "$HEAD" | cut -d'|' -f2)"
  if [ -n "$NOW" ] && [ "$NOW" != "?" ] && [ "$NOW" != "$LAST" ]; then
    echo '__bc.game.rpg.saveNow(); localStorage.getItem("brasscap.save.v2")' | ev | python3 -c 'import json,sys; s=sys.stdin.read().strip(); open(sys.argv[1],"w").write(json.loads(s) if s else "")' "$ROOT/.shots/player.$NOW.json" || true
    LAST="$NOW"
  fi
  [ "${HEAD%%|*}" = "1" ] && break
done
echo 'JSON.stringify({done: __pl.done, now: __pl.now, deaths: __pl.deaths, stalls: __pl.stalls, steps: __pl.steps})' | ev | tee -a "$LOG"
agent-browser screenshot "$ROOT/.shots/player-end.png" >/dev/null 2>&1 || true
agent-browser errors 2>/dev/null | head -5 | tee -a "$LOG" || true
agent-browser close >/dev/null 2>&1 || true
