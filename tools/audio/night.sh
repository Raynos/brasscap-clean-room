#!/usr/bin/env bash
# Everything that is still to be made by the local models, in one queue, one model at a time, in the order of a plan that
# is read again before every step: change it while this runs. It commits nothing and puts nothing in the game. What is
# there is not made again: stop it and start it as you like.
#   tools/audio/night.sh [plan]              the plan: .shots/audio/plan.txt, a step to a line:
#     music <tune> <seed>                    one take of a tune of jobs-music.json
#     voices design                          a voice for whoever in tools/voice/cast.json has none
#     voices 20                              round 20 of the lines, a part at a time (so that a take put before it is next)
#   GEN_PAUSE=file tools/audio/night.sh      while that file is there nothing new is begun (a take in hand is finished)
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PLAN="${1:-$ROOT/.shots/audio/plan.txt}"
export GEN_PAUSE="${GEN_PAUSE:-/private/tmp/claude-501/s/092779336201/scratchpad/models-pause}"
FINISHED="|"
while :; do
  STEP=""
  while read -r kind what seed; do
    case "$kind" in
      music) [ -f "$ROOT/.shots/audio/raw/music/$what/$seed.wav" ] && continue ;;
      voices) [[ "$FINISHED" == *"|$what|"* ]] && continue ;;
      *) continue ;;
    esac
    STEP=1
    break
  done < "$PLAN"
  [ -z "$STEP" ] && { echo "ALL DONE $(date +%H:%M)"; exit 0; }
  if [ "$kind" = music ]; then
    "$ROOT/tools/audio/queue.sh" music "$seed" "$what" < /dev/null || exit 1
  else
    ONE_PART=1 "$ROOT/tools/voice/queue.sh" "$what" < /dev/null
    code=$?
    if [ $code -eq 0 ]; then FINISHED="$FINISHED$what|"; elif [ $code -ne 10 ]; then exit $code; fi
  fi
done
