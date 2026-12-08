#!/usr/bin/env bash
# Play the main quest in the running game with tools/storyrun.js, taking a
# phone-portrait shot at each main quest's hand-in, then close the browser.
#   [SR_SAVE=.shots/storyrun.save.after-mq07.json] tools/storyrun.sh [-n] [from] [to] [budgetSeconds]
#     -n      a new save (otherwise the stored save carries on)
#     from/to main quest ids (default mq01 mq13); budget default 420 s
# Log lines go to stdout and .shots/storyrun.log; shots to .shots/sr_*.png.
# Point it at a server without hot reload: LOOK_BASE=http://127.0.0.1:5197/
# Desktop: SR_VIEW="1440 900 1" SR_QUERY="" (default phone portrait, "touch").
# SR_TAG=-desk is added to every shot name. SR_FRONT=1 (with -n) comes in by
# the front door (the title, New game, the ride in) instead of ?new, and at
# the end shoots the ending roll's cards and does Save & Quit to the title.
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
Q="${SR_QUERY-touch}"
query="${NEW}${Q}"
TAG="${SR_TAG:-}"
VIEW="${SR_VIEW:-402 874 2}"
FRONT="${SR_FRONT:-}"
T0=$SECONDS
ev() { printf '%s' "$1" | agent-browser eval --stdin 2>/dev/null || true; }
# The browser does not keep localStorage between runs: carry the save in a
# file, put back from a page on the same origin that is not the game (the
# game writes its own save as it unloads).
SAVE="$ROOT/.shots/storyrun.save.json"
agent-browser open "${BASE}package.json" >/dev/null
if [ -n "$NEW" ]; then ev 'localStorage.removeItem("brasscap.save.v2"); 1' >/dev/null; fi
SAVE_IN="${SR_SAVE:-$SAVE}"
if [ -z "$NEW" ] && [ -s "$SAVE_IN" ]; then
  python3 -c 'import json,sys; print("localStorage.setItem(\"brasscap.save.v2\", " + json.dumps(open(sys.argv[1]).read()) + "); 1")' "$SAVE_IN" | agent-browser eval --stdin >/dev/null
  echo "save restored from ${SAVE_IN#$ROOT/}"
fi
agent-browser set viewport $VIEW >/dev/null
booted() {
  for i in $(seq 1 120); do
    r="$(ev 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0')"
    [ "$r" = "1" ] && return 0
    agent-browser wait 500 >/dev/null
  done
}
shoot() { agent-browser screenshot "$ROOT/.shots/$1$TAG.png" >/dev/null; echo "shot .shots/$1$TAG.png" | tee -a "$LOG"; }
if [ -n "$FRONT" ]; then
  # the front door, as a player meets it: the title, New game, the ride in
  agent-browser open "${BASE}?title${Q:+&$Q}" >/dev/null
  booted; alive
  agent-browser wait 2500 >/dev/null
  echo "front: title up at $((SECONDS - T0)) s: $(ev 'JSON.stringify([...document.querySelectorAll("[data-front]")].map((b) => b.textContent))')" | tee -a "$LOG"
  shoot sr_title
  ev 'document.querySelector("[data-front=new]").click(); 1' >/dev/null
  agent-browser wait 1500 >/dev/null
  booted; alive
  agent-browser wait 1200 >/dev/null
  echo "front: ride in at $((SECONDS - T0)) s: $(ev 'location.search + " " + (document.querySelector("#ui .banner") || {}).textContent')" | tee -a "$LOG"
  shoot sr_ridein
  p0="$(ev 'JSON.stringify([__bc.game.player.pos.x.toFixed(1), __bc.game.player.pos.z.toFixed(1)])')"
  agent-browser wait 8000 >/dev/null
  echo "front: ride in from $p0 to $(ev 'JSON.stringify([__bc.game.player.pos.x.toFixed(1), __bc.game.player.pos.z.toFixed(1)])'), saves: $(ev 'localStorage.getItem("brasscap.save.v2") ? "one" : "none"')" | tee -a "$LOG"
else
  agent-browser open "${BASE}?${query}" >/dev/null
  booted
  alive
  agent-browser wait 3000 >/dev/null
  if [ "$FROM" = "mq01" ] && [ -n "$NEW" ]; then shoot sr_first; fi
fi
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
    shoot "$shot"
    ev '__sr.shotDone()' >/dev/null
    continue
  fi
  [ "$done_" = "1" ] && break
  agent-browser wait 1500 >/dev/null
done
echo "story over at $((SECONDS - T0)) s" | tee -a "$LOG"
if [ -n "$FRONT" ]; then
  # the ending roll: a card per long look, then the drifter has it all back
  seen=-1
  for i in $(seq 1 60); do
    alive
    st="$(ev '__bc.game.queen.rollT >= 0 ? __bc.game.queen.rollShot : (__bc.game.queen.rollT < 0 && window.__rolled ? "end" : "wait")')"
    st="$(echo "$st" | tr -d '"')"
    if [ "$st" = "end" ]; then break; fi
    if [ "$st" != "wait" ] && [ "$st" != "$seen" ] && [ "$st" -ge 0 ] 2>/dev/null; then
      seen="$st"; ev 'window.__rolled = 1' >/dev/null
      agent-browser wait 1800 >/dev/null
      echo "ending card $st at $((SECONDS - T0)) s: $(ev 'document.querySelector("#ui") && document.querySelector("#ui").classList.contains("roll") ? "roll on" : "roll off"')" | tee -a "$LOG"
      shoot "sr_end$st"
      continue
    fi
    agent-browser wait 1000 >/dev/null
  done
  # Save & Quit to Title, through the pause menu and its confirm
  ev '__bc.game.rpg.panels.open("pause"); 1' >/dev/null
  agent-browser wait 700 >/dev/null
  ev 'document.querySelector("[data-act=quit]").click(); 1' >/dev/null
  agent-browser wait 500 >/dev/null
  ev 'document.querySelector("[data-act=mok]").click(); 1' >/dev/null
  agent-browser wait 1500 >/dev/null
  echo "quit: $(ev 'JSON.stringify({ title: [...document.querySelectorAll("[data-front]")].map((b) => b.textContent), msg: (document.querySelector(".front .msg") || {}).textContent, paused: __bc.game.paused, save: !!localStorage.getItem("brasscap.save.v2") })')" | tee -a "$LOG"
  shoot sr_quit
fi
ev '(__bc.game.rpg.autosave && __bc.game.rpg.autosave.flush(true), localStorage.getItem("brasscap.save.v2"))' | python3 -c '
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
