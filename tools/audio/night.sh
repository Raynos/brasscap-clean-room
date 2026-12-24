#!/usr/bin/env bash
# Everything that is still to be made by the local models, in one queue, one model at a time: the five tunes in the manner
# of the theme, a fight for the bosses who had none, the voices of whoever has none, the lines recorded anew, small talk. It commits nothing and puts nothing in
# the game. A take that is there is not made again: stop it and start it as you like.
#   GEN_PAUSE=file tools/audio/night.sh     while that file is there nothing new is begun (a take in hand is finished)
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export GEN_PAUSE="${GEN_PAUSE:-/private/tmp/claude-501/s/092779336201/scratchpad/models-pause}"
for tune in graves_iron mine_iron canyon_iron ending_iron thunder_fight run_iron; do
  for seed in 1 2; do
    [ -f "$ROOT/.shots/audio/raw/music/$tune/$seed.wav" ] || "$ROOT/tools/audio/queue.sh" music $seed $tune || exit 1
  done
done
"$ROOT/tools/voice/queue.sh" design || exit 1
"$ROOT/tools/voice/queue.sh" 20 || exit 1
echo "ALL DONE $(date +%H:%M)"
