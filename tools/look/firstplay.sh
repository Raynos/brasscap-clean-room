#!/usr/bin/env bash
# Record the first two minutes of a new game, played through the game's own
# input (tools/look/firstplay.js): the title, New game, the ride in, a walk
# and a sprint down Main Street, a look around, jumps, the blade, the gun,
# every panel, the horse, the sheriff, and a real coyote fight.
#
#   tools/look/firstplay.sh [-p] [-l] [out-dir]
#     -p       phone portrait (402x874 @2, touch) instead of desktop 1440x900
#     -l       play on to minute six (tools/look/firstplay-long.js): hand in,
#              Fitch's gun and shop, the bounty board, hurt, healed, dead,
#              Save & Quit and Continue
#     out-dir  default .shots/firstplay (frames NNN.png, sheet-NN.jpg, log.txt)
#
# A frame is shot every half second or so and labelled with the script's step
# and the second it was taken; twelve frames go on each contact sheet. Look at
# the sheets, fix what is wrong, run it again.
# Server: LOOK_BASE (default http://127.0.0.1:5203/), without hot reload.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VIEW="1440 900 1"; Q=""; CELL="640x400"; TILE="3x4"
if [ "${1:-}" = "-p" ]; then VIEW="402 874 2"; Q="&touch"; CELL="300x652"; TILE="6x2"; shift; fi
LONG=""
if [ "${1:-}" = "-l" ]; then LONG=1; shift; fi
OUT="${1:-$ROOT/.shots/firstplay}"
BASE="${LOOK_BASE:-http://127.0.0.1:5203/}"
export AGENT_BROWSER_SESSION="${FP_SESSION:-brasscap-firstplay}"
rm -rf "$OUT"; mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)" # the browser saves a shot relative to its own folder, not ours
ev() { printf '%s' "$1" | agent-browser eval --stdin 2>/dev/null || true; }
agent-browser open "${BASE}package.json" >/dev/null
ev 'localStorage.removeItem("brasscap.save.v2"); 1' >/dev/null
agent-browser set viewport $VIEW >/dev/null
agent-browser open "${BASE}?title${Q}" >/dev/null
T0=$SECONDS; n=0
shot() {
  n=$((n + 1))
  local f; f="$OUT/$(printf %03d "$n").png"
  agent-browser screenshot "$f" >/dev/null 2>&1
  echo "$(printf %03d "$n") $((SECONDS - T0))s $1" >> "$OUT/log.txt"
}
for i in 1 2 3 4 5 6; do shot "title"; agent-browser wait 900 >/dev/null; done
ev 'document.querySelector("[data-front=new]").click(); 1' >/dev/null
for i in 1 2 3 4 5 6 7 8; do
  shot "loading"
  [ "$(ev 'window.__bc && __bc.game && __bc.game.frames > 20 ? 1 : 0')" = "1" ] && break
  agent-browser wait 400 >/dev/null
done
play() {
  agent-browser eval --stdin < "$ROOT/tools/look/$1" >/dev/null
  local lost=0
  for i in $(seq 1 "$2"); do
    s="$(ev '__fp.done ? "DONE" : __fp.step' | tr -d '"')"
    [ "$s" = "DONE" ] && break
    # the script is gone (the page reloaded under it): say so and stop
    if [ -z "$s" ]; then lost=$((lost + 1)); else lost=0; fi
    if [ "$lost" -ge 6 ]; then echo "--- the page lost the script (reloaded?) at frame $n" >> "$OUT/log.txt"; return 1; fi
    shot "$s"
    agent-browser wait 250 >/dev/null
  done
}
play firstplay.js 420 && [ -n "$LONG" ] && play firstplay-long.js 700
shot "end"
{
  echo "--- notes"
  ev 'JSON.stringify(__fp.notes, null, 1)'
  # what the HUD put up (banners, toasts, hints), seconds from the ride in, and the first minute's count
  echo "--- said"
  ev '(() => { const s = (__bc.game.hud.said || []).map((x) => ({ t: x.t - (__fp.t0 || 0), kind: x.kind, text: x.text })); const m = s.filter((x) => x.t >= 0 && x.t < 60); return [...s.map((x) => x.t.toFixed(1) + " " + x.kind + " " + x.text), "first minute: " + m.filter((x) => x.kind === "toast").length + " toast lines, " + m.filter((x) => x.kind === "banner").length + " banners, " + m.filter((x) => x.kind === "hint").length + " hints"].join("\n"); })()' | python3 -c 'import sys, json; t = sys.stdin.read().strip(); print(json.loads(t) if t else "")'
  echo "--- console errors"
  agent-browser errors 2>&1 | head -20
} >> "$OUT/log.txt"
agent-browser close >/dev/null 2>&1
# contact sheets, each frame labelled with its number, second and step
cd "$OUT" || exit 1
FONT="${FP_FONT:-/System/Library/Fonts/Supplemental/Arial.ttf}"
k=0; batch=()
per=12
flush() {
  [ ${#batch[@]} -eq 0 ] && return
  k=$((k + 1))
  magick montage "${batch[@]}" -tile "$TILE" -geometry "${CELL}+2+2" -background '#111' -quality 80 "sheet-$(printf %02d "$k").jpg"
  batch=()
}
for f in [0-9][0-9][0-9].png; do
  id="${f%.png}"
  label="$(grep "^$id " log.txt | head -1)"
  magick "$f" -resize "$CELL" -font "$FONT" -gravity NorthWest -fill white -undercolor '#000a' -pointsize 15 -annotate +4+4 " $label " "lab-$id.png"
  batch+=("lab-$id.png")
  [ ${#batch[@]} -eq $per ] && flush
done
flush
rm -f lab-*.png
echo "$n frames, $k sheets in $OUT"
sed -n '/^--- notes/,$p' log.txt
