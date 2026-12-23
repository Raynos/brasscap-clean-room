#!/usr/bin/env bash
# A short film with sound of one person speaking, frame by frame off the people page (src/debug/people.ts).
#   tools/look/folk-film.sh larkin-h out.mp4 ['extra=query'] [seconds]
# H.264 and AAC, 30 frames a second. Needs the dev server up (BASE_URL, default http://127.0.0.1:5303/).
# SCRIPT runs in the page each frame, with t the seconds so far and p the page.
set -euo pipefail
who="$1"; out="$2"; more="${3:-light=sun}"; secs="${4:-5}"
export AGENT_BROWSER_SESSION="brasscap-folk" AGENT_BROWSER_DEFAULT_TIMEOUT=60000
export AGENT_BROWSER_ARGS="${AGENT_BROWSER_ARGS:---mute-audio,--password-store=basic,--use-mock-keychain,--headless=new,--enable-gpu,--use-angle=metal,--ignore-gpu-blocklist,--enable-unsafe-webgpu}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
URL="${BASE_URL:-http://127.0.0.1:5303/}"
W=$(mktemp -d "${TMPDIR:-/tmp}/folk-film.XXXXXX")
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
SAY=0.7
agent-browser open about:blank >/dev/null 2>&1
agent-browser set viewport ${VIEW:-480 600 2} >/dev/null
agent-browser open "${URL}?tier=${TIER:-phone}&new&peace&fly=226,30,66,0,0&hand&people=$who&$more" >/dev/null
agent-browser wait --fn '!!(window.__people && window.__people.ready)' >/dev/null
printf '%s' "(async()=>{const p=__people;for(let i=0;i<20;i++)p.step(1/60);await new Promise(r=>setTimeout(r,2500));return 1})()" | agent-browser eval --stdin >/dev/null
n=$((secs * 30))
for ((i = 0; i < n; i++)); do
  printf '%s' "(async()=>{const p=__people,i=$i,t=i/30;if(i===Math.round($SAY*30)&&!window.__mute)p.say();${SCRIPT:-};p.step(1/30);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return i})()" | agent-browser eval --stdin >/dev/null
  agent-browser screenshot "$W/$(printf %04d $i).png" >/dev/null
done
voice="${VOICE:-$ROOT/public/people/voice/larkin-late.m4a}"
if [ "$voice" = none ]; then
  ffmpeg -v error -y -framerate 30 -i "$W/%04d.png" -vf "scale=${WIDE:-720}:-2:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf "${CRF:-23}" -movflags +faststart "$out"
else
  ffmpeg -v error -y -framerate 30 -i "$W/%04d.png" -itsoffset $SAY -i "$voice" -vf "scale=${WIDE:-720}:-2:flags=lanczos,format=yuv420p" \
    -af "apad,atrim=0:$secs" -t "$secs" -c:v libx264 -preset slow -crf "${CRF:-23}" -c:a aac -b:a 96k -movflags +faststart "$out"
fi
echo "$out $(($(stat -f %z "$out") / 1024)) KB, frames in $W"
