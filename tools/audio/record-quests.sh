#!/usr/bin/env bash
# Record what the game asks its sound engine for, quest by quest, from saves the bot left (.shots/audio/saves).
#   tools/audio/record-quests.sh before "mq02.5:3 mq03.0:5 mq04.0:6 mq05.0:6"     (save : minutes)
set -u
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
export GROUND_URL=http://127.0.0.1:5309/
for job in $2; do
  q="${job%%:*}"; m="${job##*:}"
  node tools/audio/record.mjs "$1-$q" "$m" "" ".shots/audio/saves/player.$q.json" > ".shots/audio/record-$1-$q.log" 2>&1
  tail -1 ".shots/audio/record-$1-$q.log" | cut -c1-200
done
