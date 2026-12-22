#!/usr/bin/env bash
# one headless, muted browser of my own
export AGENT_BROWSER_SESSION=bcm-play-audit
export AGENT_BROWSER_ARGS="--mute-audio,--js-flags=--expose-gc,--enable-precise-memory-info"
D=/private/tmp/claude-501/s/092779336201/scratchpad/bcm
B=http://127.0.0.1:5251/
go() { # go w h dpr query
  agent-browser open "${B}package.json" >/dev/null 2>&1
  agent-browser set viewport "$1" "$2" "$3" >/dev/null 2>&1
  agent-browser open "${B}?$4" >/dev/null 2>&1
  for i in $(seq 1 160); do
    r="$(printf '%s' 'window.__bc && __bc.game && __bc.game.frames > 30 ? 1 : 0' | agent-browser eval --stdin 2>/dev/null)"
    [ "$r" = "1" ] && return 0
    agent-browser wait 700 >/dev/null 2>&1
  done
  echo "did not boot"; agent-browser errors | head; return 1
}
ev() { printf '%s' "$1" | agent-browser eval --stdin 2>&1; }
evf() { agent-browser eval --stdin < "$1" 2>&1; }
w() { agent-browser wait "$1" >/dev/null 2>&1; }
shot() { agent-browser screenshot "$D/$1.png" >/dev/null 2>&1; }
