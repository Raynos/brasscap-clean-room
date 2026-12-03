#!/usr/bin/env bash
# The render budget of the golden lenses (tools/media/shots.js): for each,
# on phone (402x874 at dpr 2) and desktop (1440x900), the draw calls and
# triangles of a frame (every pass: shadows, scene, post) and the median and
# 95th percentile frame time over 5 s, then the table in docs/look/budget.md.
#
#   tools/budget.sh [-l label] [-v p|d] [lens ...]
#     -l  label for this run (default "now"): rows go to .shots/budget-<label>.tsv,
#         but "base" and "after" are kept in docs/look/ (the table is built from them)
#     -v  one view only (p phone, d desktop); default both
#     lens ids limit the run (default all 19)
#   BUDGET_SETTLE=ms  wait after the world is up before sampling (default 4000)
#   BUDGET_QUERY=a&b  more URL flags for every lens (an A/B of a debug flag)
#   (runs labelled base or after rewrite docs/look/budget.md)
#   npm run budget:check   a run labelled check, failed if a golden view is
#                          over the ceilings at the top of docs/look/budget.md
#
# The phone run adds ?touch, so it gets the phone's quality (as review shots
# do). The lens is the game's fly camera (?fly=x,y,z,fov&look=x,y,z, HUD off) with
# the drifter parked where the golden frame parks it, on a new save (the
# golden frames stand in the late save: a few quest props may differ).
# Queues for the one shared browser like look.sh (turn.sh). Point it at a
# no-reload server with LOOK_BASE for stable numbers.
set -euo pipefail
source "$(dirname "$0")/turn.sh"
BASE="${LOOK_BASE:-http://localhost:5173/}"
SETTLE="${BUDGET_SETTLE:-4000}"
LABEL=now
VIEWS="p d"
while getopts "l:v:" o; do
  case $o in
    l) LABEL="$OPTARG" ;;
    v) VIEWS="$OPTARG" ;;
  esac
done
shift $((OPTIND-1))
case $LABEL in
  base|after) OUT="$ROOT/docs/look/budget-$LABEL.tsv" ;;
  *) OUT="$ROOT/.shots/budget-$LABEL.tsv" ;;
esac
LENSES="$(node "$ROOT/tools/budget-lenses.mjs")"
if [ $# -gt 0 ]; then
  pick=""
  for id in "$@"; do pick+="$(printf '%s\n' "$LENSES" | grep "^$id|" || true)"$'\n'; done
  LENSES="$(printf '%s' "$pick" | sed '/^$/d')"
fi
# Every frame for 5 s: the frame time, and renderer.info as Gfx.render left it
# (it resets once per frame, so it holds one whole frame: shadows, scene and
# post), plus the draws of the shadow passes alone (read as they finish).
# A phone redraws the near shadow map every other frame: its draws and
# triangles are read from the frames that do (the dearer half).
# On the render base (src/base, the default renderer; ?old is the one it
# replaced) the frame's counts are the base's own (gfx.stat), the near maps'
# redraws are caught where the sun's shadow node places them, and the shadow
# passes cannot be told apart from the rest: their column reads 0.
SAMPLE_BASE='(()=>{const G=__bc.game.gfx,sh=G.shadows;const S=window.__bud={ft:[],calls:[],tris:[],shad:[],done:0,near:0};if(!sh.__bud){const p0=sh.place.bind(sh);sh.place=(t,...a)=>{p0(t,...a);if(t.def.radius>0&&window.__bud)window.__bud.near=1};sh.__bud=1}let last=performance.now();const t0=last;const f=()=>{const now=performance.now();S.ft.push(now-last);last=now;S.calls.push(G.stat.draws);S.tris.push(G.stat.tris);S.shad.push(S.near);S.near=0;if(now-t0<5000)requestAnimationFrame(f);else S.done=1};requestAnimationFrame(f);return 1})()'
SAMPLE='(()=>{const G=__bc.game.gfx;if(G.stat)return 0;const r=G.renderer,sh=G.shadows;if(!sh.__bud){const f0=sh.render.bind(sh);sh.render=(...a)=>{f0(...a);sh.__bud=r.info.render.calls};sh.__bud=0}const S=window.__bud={ft:[],calls:[],tris:[],shad:[],done:0};let last=performance.now();const t0=last;const f=()=>{const now=performance.now();S.ft.push(now-last);last=now;S.calls.push(r.info.render.calls);S.tris.push(r.info.render.triangles);S.shad.push(sh.__bud);if(now-t0<5000)requestAnimationFrame(f);else S.done=1};requestAnimationFrame(f);return 1})()'
READ='(()=>{const S=window.__bud;const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]};const ft=S.ft.slice(2);const k=S.shad.map((v,i)=>v>0?i:-1).filter(i=>i>=0);const pick=(a)=>k.length?k.map(i=>a[i]):a;return [S.done,ft.length,q(pick(S.calls),0.5),q(pick(S.tris),0.5),q(ft,0.5).toFixed(1),q(ft,0.95).toFixed(1),"near" in S?0:q(pick(S.shad),0.5)].join(" ")})()'
echo "# $(git -C "$ROOT" rev-parse --short HEAD) $(date +%Y-%m-%d)" > "$OUT.part"
for view in $VIEWS; do
  case $view in
    p) W=402; H=874; DPR=2; FLAGS='&touch' ;;
    d) W=1440; H=900; DPR=1; FLAGS='' ;;
    *) echo "unknown view $view"; exit 1 ;;
  esac
  first=1
  while IFS='|' read -r id from at fov park dat dfov weather; do
    [ -z "$id" ] && continue
    if [ "$view" = d ]; then at="$dat"; fov="$dfov"; fi
    url="${BASE}?new${FLAGS}${BUDGET_QUERY:+&$BUDGET_QUERY}&fly=${from},${fov}&look=${at}&at=${park},0"
    alive
    agent-browser open "$url" >/dev/null
    if [ $first = 1 ]; then
      agent-browser set viewport $W $H $DPR >/dev/null
      agent-browser open "$url" >/dev/null
      first=0
    fi
    for i in $(seq 1 120); do
      r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null || true)"
      [ "$r" = "1" ] && break
      agent-browser wait 500 >/dev/null
    done
    alive
    if [ "$weather" = storm ]; then
      # the dust held at full, as the media adapter holds it for this frame
      printf '%s' "(()=>{const h=__bc.game.extras.happenings;const k=()=>{h.storm=1;requestAnimationFrame(k)};k();return 1})()" | agent-browser eval --stdin >/dev/null
    fi
    agent-browser wait "$SETTLE" >/dev/null
    on="$(printf '%s' "$SAMPLE" | agent-browser eval --stdin)"
    [ "$on" = 0 ] && printf '%s' "$SAMPLE_BASE" | agent-browser eval --stdin >/dev/null
    agent-browser wait 5400 >/dev/null
    res="$(printf '%s' "$READ" | agent-browser eval --stdin | tr -d '"')"
    set -- $res
    if [ "${1:-0}" != 1 ]; then echo "$view $id: sampling did not finish ($res)"; continue; fi
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$view" "$id" "$3" "$7" "$4" "$5" "$6" "$2" >> "$OUT.part"
    echo "$view $id: draws $3 (shadow $7) tris $4 median ${5} ms p95 ${6} ms ($2 frames)"
  done <<< "$LENSES"
done
mv "$OUT.part" "$OUT"
echo "wrote ${OUT#$ROOT/} (view lens draws shadow-draws tris median-ms p95-ms frames)"
case $LABEL in base|after) node "$ROOT/tools/budget-report.mjs" && echo "wrote docs/look/budget.md" ;; esac
