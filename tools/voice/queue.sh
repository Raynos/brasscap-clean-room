#!/usr/bin/env bash
# Record the lines that have no good take, a part at a time under the Mac's shared model lock, letting others in between.
# Stop it and start it as you like: a take that is there is not made again.
#   tools/voice/queue.sh 20 [who ...]        round 20: seeds 201 to 203, into brass-lines/drama-20
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PY="$HOME/ml/speech/drama-3/.venv/bin/python"; LOG="$ROOT/.shots/audio/queue-voice.log"
mkdir -p "$(dirname "$LOG")"
FAILS=0
while :; do
  ARGS=$(cd "$ROOT" && "$PY" tools/voice/record.py jobs drama "$@") || { echo "the job file could not be made"; exit 1; }
  grep -q "QUEUE EMPTY" <<< "$ARGS" && { echo "voices $* DONE $(date +%H:%M)" | tee -a "$LOG"; exit 0; }
  head -1 <<< "$ARGS" >> "$LOG"
  # the owner's own gate for starting a model on this Mac: shut means wait, however long
  until bash "$HOME/ml/music/mem-ok2.sh" >> "$LOG" 2>&1; do sleep 60; done
  # shellcheck disable=SC2046
  "$HOME/projects/localai/bin/speech/run.sh" $(tail -1 <<< "$ARGS") >> "$LOG" 2>&1
  code=$?
  if [ $code -eq 0 ]; then FAILS=0; sleep 15; elif [ $code -eq 75 ]; then sleep 20; else FAILS=$((FAILS + 1)); sleep 30; fi
  [ $FAILS -ge 5 ] && { echo "voices GAVE UP"; tail -5 "$LOG"; exit 1; }
done
