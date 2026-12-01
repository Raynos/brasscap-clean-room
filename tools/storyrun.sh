#!/usr/bin/env bash
# Play the main quest in the running game with tools/storyrun.js, taking a
# phone-portrait shot at each main quest's hand-in, then close the browser.
#   [SR_SAVE=.shots/storyrun.save.after-mq07.json] tools/storyrun.sh [-n] [from] [to] [budgetSeconds]
#     -n      a new save (otherwise the stored save carries on)
#     from/to main quest ids (default mq01 mq13); budget default 420 s
# Log lines go to stdout and .shots/storyrun.log; shots to .shots/sr_*.png.
# Point it at a server without hot reload: LOOK_BASE=http://127.0.0.1:5197/
set -euo pipefail
NEW=""
while getopts "n" o; do
  case $o in
    n) NEW="new&" ;;
  esac
done
shift $((OPTIND-1))
FROM="${1:-mq01}"; TO="${2:-mq13}"; BUDGET="${3:-420}"
# One browser at a time, first come, first served (see turn.sh).
source "$(dirname "$0")/turn.sh"
BASE="${LOOK_BASE:-http://localhost:5173/}"
LOG="$ROOT/.shots/storyrun.log"
query="${NEW}touch"
ev() { printf '%s' "$1" | agent-browser eval --stdin 2>/dev/null || true; }
# The browser does not keep localStorage between runs: carry the save in a
# file, put back from a page on the same origin that is not the game (the
# game writes its own save as it unloads).
SAVE="$ROOT/.shots/storyrun.save.json"
agent-browser open "${BASE}package.json" >/dev/null
SAVE_IN="${SR_SAVE:-$SAVE}"
if [ -z "$NEW" ] && [ -s "$SAVE_IN" ]; then
  python3 -c 'import json,sys; print("localStorage.setItem(\"brasscap.save\", " + json.dumps(open(sys.argv[1]).read()) + "); 1")' "$SAVE_IN" | agent-browser eval --stdin >/dev/null
  echo "save restored from ${SAVE_IN#$ROOT/}"
fi
agent-browser set viewport 402 874 2 >/dev/null
agent-browser open "${BASE}?${query}" >/dev/null
for i in $(seq 1 120); do
  r="$(ev 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0')"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
alive
agent-browser wait 3000 >/dev/null
if [ "$FROM" = "mq01" ] && [ -n "$NEW" ]; then agent-browser screenshot "$ROOT/.shots/sr_first.png" >/dev/null; echo "shot .shots/sr_first.png"; fi
echo "== storyrun $(date '+%F %T') ${query} ${FROM}..${TO}" | tee -a "$LOG"
agent-browser eval --stdin < "$ROOT/tools/storyrun.js" >/dev/null
ev "__sr.start({ from: '$FROM', to: '$TO', budget: $BUDGET })" >/dev/null
end=$((SECONDS + BUDGET + 240))
while [ $SECONDS -lt $end ]; do
  alive
  out="$(ev '__sr.poll()')"
  res="$(printf '%s' "$out" | python3 -c '
import json, sys
raw = sys.stdin.read().strip()
try:
    v = json.loads(raw)
    if isinstance(v, str):
        v = json.loads(v)
except Exception:
    print("RAW " + raw[:300]); print("@@ - 0"); sys.exit()
for l in v.get("out", []):
    print(l)
print("@@ %s %d" % (v.get("shot") or "-", 1 if v.get("done") else 0))
')"
  printf '%s\n' "$res" | grep -v '^@@ ' | tee -a "$LOG" || true
  tail="$(printf '%s\n' "$res" | grep '^@@ ' | tail -1)"
  shot="$(echo "$tail" | cut -d' ' -f2)"; done_="$(echo "$tail" | cut -d' ' -f3)"
  if [ -n "$shot" ] && [ "$shot" != "-" ]; then
    agent-browser screenshot "$ROOT/.shots/${shot}.png" >/dev/null; echo "shot .shots/${shot}.png" | tee -a "$LOG"
    ev '__sr.shotDone()' >/dev/null
    continue
  fi
  [ "$done_" = "1" ] && break
  agent-browser wait 1500 >/dev/null
done
ev '(__bc.game.rpg.autosave && __bc.game.rpg.autosave.flush(true), localStorage.getItem("brasscap.save"))' | python3 -c '
import json, sys
raw = sys.stdin.read().strip()
try:
    v = json.loads(raw)
    if isinstance(v, str) and v.startswith("{"):
        open(sys.argv[1], "w").write(v); open(sys.argv[2], "w").write(v); print("save kept in .shots/storyrun.save.json and " + sys.argv[2].split("/")[-1])
    else:
        print("no save to keep")
except Exception as e:
    print("save not kept: %s" % e)
' "$SAVE" "$ROOT/.shots/storyrun.save.after-$TO.json"
agent-browser errors 2>/dev/null | head -20 || true
agent-browser close >/dev/null
