#!/usr/bin/env bash
# Render the sound jobs with the local models, a batch at a time under the Mac's shared model lock, letting others in
# between batches. Every take is a file; a file that is there is not made again, so stop it and start it as you like.
#   tools/audio/queue.sh sfx   [seeds] [only]     tools/audio/queue.sh music [seeds] [only]
# Takes land in .shots/audio/raw/<sfx|music>/<job>/<seed>.wav (not in git). Log: .shots/audio/queue-<kind>.log
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
KIND="$1"; SEEDS="${2:-1}"; ONLY="${3:-}"
OUT="$ROOT/.shots/audio/raw/$KIND"; LOG="$ROOT/.shots/audio/queue-$KIND.log"
mkdir -p "$OUT"
export HF_HUB_OFFLINE=1
if [ "$KIND" = sfx ]; then
  export TORCHDYNAMO_DISABLE=1 PYTORCH_MPS_HIGH_WATERMARK_RATIO=0.5 PYTORCH_MPS_LOW_WATERMARK_RATIO=0.4
  cd "$HOME/ml/music/sfx/MOSS-TTS/moss_soundeffect_v2" || exit 1
  PY=.venv/bin/python; GEN="$ROOT/tools/audio/gen_sfx.py"
else
  PY="$HOME/ml/music/minimax-music3/.venv/bin/python"; GEN="$ROOT/tools/audio/gen_music.py"
fi
FAILS=0
PAUSE="${GEN_PAUSE:-}"
while :; do
  # (somebody is measuring: wait till they are done)
  while [ -n "$PAUSE" ] && [ -e "$PAUSE" ]; do sleep 10; done
  # the owner's own gate for starting a model on this Mac (swap, memory pressure): shut means wait, however long
  until bash "$HOME/ml/music/mem-ok2.sh" >> "$LOG" 2>&1; do sleep 60; done
  : > "$LOG.last"
  # the wrapper waits up to five minutes for the lock, then for memory (it keeps the whole Mac under its limit), and
  # stops a batch that runs over
  MODEL_RUN_SECONDS=1790 "$HOME/projects/localai/bin/img2mesh/run-locked.sh" "$LOG.last" "$PY" "$GEN" --out "$OUT" --seeds "$SEEDS" --only "$ONLY" >> "$LOG" 2>&1
  code=$?
  cat "$LOG.last" >> "$LOG"
  grep -q "QUEUE EMPTY" "$LOG.last" && { echo "$KIND $SEEDS DONE $(date +%H:%M)" | tee -a "$LOG"; exit 0; }
  if grep -q "^take" "$LOG.last"; then FAILS=0; elif [ $code -ne 0 ]; then FAILS=$((FAILS + 1)); fi
  [ $FAILS -ge 150 ] && { echo "$KIND GAVE UP"; tail -5 "$LOG.last"; exit 1; }
  # one take was wanted, and it is there: no need to wake anything to be told so
  [[ -n "$ONLY$SEEDS" && "$ONLY$SEEDS" != *,* && -f "$OUT/$ONLY/$SEEDS.wav" ]] && { echo "$KIND $ONLY $SEEDS DONE $(date +%H:%M)" | tee -a "$LOG"; exit 0; }
  # turned away: straight back to the door; after a batch: let the others in
  if [ $code -eq 75 ]; then sleep 2; else sleep 40; fi
done
