#!/usr/bin/env bash
# Drive the running dev build through a little script and take looks along
# the way, then close the browser.
#   tools/play.sh [-l|-d] 'query' 'js ;; waitMs ;; shotName' ...
# Each step evaluates the JS (may be empty), waits, and if a name is given
# saves .shots/<name>.png. The game handle is window.__bc.
set -euo pipefail
export AGENT_BROWSER_SESSION="brasscap"
# One browser at a time: several agents share the single "brasscap" session, so take turns.
# Everything is anchored to the repo, not to where the caller happens to stand: one lock for everybody.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOCK="$ROOT/.shots/.browser.lock"
mkdir -p "$ROOT/.shots"
waited=0
until mkdir "$LOCK" 2>/dev/null; do
  # A run keeps its lock fresh as it works (alive, below); one untouched for 5 minutes died without letting go.
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +5 2>/dev/null)" ]; then rm -rf "$LOCK" 2>/dev/null || true; continue; fi
  sleep 3; waited=$((waited+3))
  if [ $waited -gt 1800 ]; then echo "browser busy for 30 min, giving up" >&2; exit 1; fi
done
echo $$ > "$LOCK/owner"
# Still ours? (If not, another run took it for dead: leave the browser to them.)
mine() { [ "$(cat "$LOCK/owner" 2>/dev/null)" = "$$" ]; }
alive() { if mine; then touch "$LOCK"; else echo "lost the browser lock to another run: stopping" >&2; exit 1; fi; }
trap 'if mine; then agent-browser close >/dev/null 2>&1 || true; rm -rf "$LOCK" 2>/dev/null || true; fi' EXIT
W=402; H=874; DPR=2
while getopts "ld" o; do
  case $o in
    l) W=874; H=402 ;;
    d) W=1600; H=900; DPR=1 ;;
  esac
done
shift $((OPTIND-1))
BASE="${LOOK_BASE:-http://localhost:5173/}"
query="$1"; shift
agent-browser open "${BASE}?${query}" >/dev/null
agent-browser set viewport $W $H $DPR >/dev/null
agent-browser open "${BASE}?${query}" >/dev/null
# The world takes a while to build, longer on a busy machine: wait for the game to be running first.
for i in $(seq 1 90); do
  r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
  [ "$r" = "1" ] && break
  agent-browser wait 500 >/dev/null
done
alive
agent-browser wait "${LOOK_WAIT:-4500}" >/dev/null
for step in "$@"; do
  alive
  js="${step%%;;*}"; rest="${step#*;;}"
  wait="${rest%%;;*}"; name="${rest#*;;}"
  wait="$(echo "$wait" | tr -d ' ')"; name="$(echo "$name" | tr -d ' ')"
  if [ -n "$(echo "$js" | tr -d ' ')" ]; then out="$(printf '%s' "$js" | agent-browser eval --stdin 2>&1 || true)"; case "$out" in ''|undefined|null|true|false|[0-9]*) ;; *) echo "eval: $out" ;; esac; fi
  [ -n "$wait" ] && agent-browser wait "$wait" >/dev/null
  if [ -n "$name" ]; then agent-browser screenshot "$ROOT/.shots/${name}.png" >/dev/null; echo "shot .shots/${name}.png"; fi
done
agent-browser errors 2>/dev/null | head -20 || true
agent-browser close >/dev/null
