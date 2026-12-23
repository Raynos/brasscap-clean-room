#!/usr/bin/env bash
# A built copy of the game for the bot, so the source can be edited while it plays.
#   tools/bots/serve.sh [port]      builds, bundles the bot's tables, serves; prints the server's PID
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
PORT="${1:-5305}"
OLD="$(lsof -tiTCP:"$PORT" -sTCP:LISTEN || true)"
if [ -n "$OLD" ]; then kill $OLD; sleep 1; fi
npx vite build --outDir .shots/dist --emptyOutDir 2>&1 | tail -1
[ -s .shots/nav.bin ] || npx tsx tools/bots/navmap.ts
mkdir -p .shots/dist/.shots
cp .shots/nav.bin .shots/nav.json .shots/dist/.shots/
npx esbuild tools/bots/data.ts --bundle --format=esm --outfile=.shots/dist/.shots/data.js --log-level=warning
cp package.json .shots/dist/
nohup npx vite preview --outDir .shots/dist --port "$PORT" --strictPort >> .shots/preview.log 2>&1 &
sleep 3
lsof -tiTCP:"$PORT" -sTCP:LISTEN
