# Sourced by look.sh and play.sh: take a turn at the one shared browser.
#
# Several agents share the single "brasscap" browser session, so runs take
# turns through a lock, first come, first served: every waiter takes a ticket,
# and only the oldest ticket whose run is still alive may take the lock (a
# plain race for the lock starved whoever was unlucky when three lanes queued).
# Everything is anchored to the repo, not to where the caller happens to stand.
#
# Sets ROOT. Gives the caller `alive` (call it between steps: it keeps the lock
# fresh, and stops the run if another run took the lock for dead) and closes
# the browser and frees the lock on exit.
# A lane that looks often may name itself (LOOK_LANE=art): it gets a browser
# session and a queue of its own, so its looks do not wait behind another
# lane's ten-minute bot fight. Runs inside one lane still take turns.
LANE="${LOOK_LANE:+-$LOOK_LANE}"
export AGENT_BROWSER_SESSION="brasscap$LANE"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$ROOT/.shots/.browser$LANE.lock"
QUEUE="$ROOT/.shots/.browser$LANE.queue"
mkdir -p "$QUEUE"
TICKET="$(date +%s)-$$"
: > "$QUEUE/$TICKET"
drop() { rm -f "$QUEUE/$1" 2>/dev/null || true; }
# The oldest ticket whose run is still going (tickets of dead runs are swept as they are met).
first() {
  local t
  for t in $(ls "$QUEUE" 2>/dev/null | sort); do
    if kill -0 "${t##*-}" 2>/dev/null; then echo "$t"; return; fi
    drop "$t"
  done
}
trap 'drop "$TICKET"' EXIT
waited=0
until [ "$(first)" = "$TICKET" ] && mkdir "$LOCK" 2>/dev/null; do
  # A run keeps its lock fresh as it works (alive, below); one untouched for 5 minutes died without letting go.
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +5 2>/dev/null)" ]; then rm -rf "$LOCK" 2>/dev/null || true; continue; fi
  sleep 2; waited=$((waited+2))
  if [ $waited -gt 1800 ]; then echo "browser busy for 30 min, giving up" >&2; exit 1; fi
done
echo $$ > "$LOCK/owner"
drop "$TICKET"
# Still ours? (If not, another run took it for dead: leave the browser to them.)
mine() { [ "$(cat "$LOCK/owner" 2>/dev/null)" = "$$" ]; }
alive() { if mine; then touch "$LOCK"; else echo "lost the browser lock to another run: stopping" >&2; exit 1; fi; }
trap 'drop "$TICKET"; if mine; then agent-browser close >/dev/null 2>&1 || true; rm -rf "$LOCK" 2>/dev/null || true; fi' EXIT
