#!/bin/bash
# Morning dashboard build: code fetches facts, Claude (headless, restricted) writes the prose, render.py assembles data.js.
# Usage: server/build.sh [--say]   (CC_ROOT=/path to keep config and data elsewhere)
# Safe to run any time: single-instance lock, waits for the network, keeps the last good ai.json on failure,
# and records the outcome in logs/state.json (read by ensure_fresh.py).
export PATH="$HOME/.local/bin:/Library/Frameworks/Python.framework/Versions/Current/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
SERVER="$(cd "$(dirname "$0")" && pwd)"
export CC_ROOT="${CC_ROOT:-$(dirname "$SERVER")}"
cd "$CC_ROOT" || exit 1
PY="$CC_ROOT/.venv/bin/python3"; [ -x "$PY" ] || PY=python3   # setup.sh creates .venv with yfinance
if [ "$CC_DEMO" = "1" ]; then echo "demo mode: nothing to build"; exit 0; fi
mkdir -p logs

# --- single instance (stale locks from dead pids are ignored)
LOCK="logs/build.lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  OLD="$(cat "$LOCK/pid" 2>/dev/null)"
  if [ -n "$OLD" ] && kill -0 "$OLD" 2>/dev/null; then echo "build already running (pid $OLD)"; exit 0; fi
fi
echo $$ > "$LOCK/pid"
trap 'rm -f "$LOCK/pid"; rmdir "$LOCK" 2>/dev/null' EXIT

LOG="logs/build-$(date +%Y-%m-%d_%H%M%S).log"
exec > >(tee -a "$LOG") 2>&1
echo "== build start $(date)"

# --- wait for the network (Wi-Fi is often not up right after wake); give up after ~5 min and record the failure
online() { curl -s -m 5 -o /dev/null https://stooq.com/ ; }
for i in $(seq 1 30); do online && break; echo "waiting for network ($i/30)"; sleep 10; done
online || echo "NETWORK STILL DOWN: fetch will fail; will retry on the next scheduled check"

echo "-- fetch (markets, calendars, deadlines, outreach)"
"$PY" "$SERVER/fetch_data.py" || echo "FETCH FAILED"

echo "-- claude (brief, priorities, connector calendars)"
if [ -f ai.json ]; then
  cp ai.json "logs/ai-$(date +%Y-%m-%d_%H%M%S).json"   # archive every previous brief; nothing is deleted
  mv ai.json ai.prev.json                               # Claude writes a fresh ai.json
fi
TODAY="$(date '+%A %Y-%m-%d, %H:%M %Z')"
perl -e 'alarm 900; exec @ARGV' claude -p "Today is $TODAY. $("$PY" "$SERVER/prompt.py")" \
  --model sonnet \
  --output-format text \
  --allowedTools "WebSearch" "WebFetch" "Read" "Edit(./ai.json)" \
     "mcp__claude_ai_Google_Calendar__list_events" "mcp__claude_ai_Google_Calendar__list_calendars" \
  || echo "CLAUDE STEP FAILED (exit $?)"
# Claude step failed: put the last good brief back so the dashboard is not left without one
if [ ! -s ai.json ] && [ -f ai.prev.json ]; then cp ai.prev.json ai.json; echo "restored previous ai.json"; fi

echo "-- render"
"$PY" "$SERVER/render.py" || echo "RENDER FAILED"

# --- record outcome: ok only if today's markets AND today's AI brief both landed
PYTHONPATH="$SERVER" "$PY" - <<'PY'
import json, time
from datetime import datetime
from zoneinfo import ZoneInfo
from cc_common import TZNAME
today = datetime.now(ZoneInfo(TZNAME)).strftime("%Y-%m-%d")
def load(n):
    try: return json.load(open(n))
    except Exception: return {}
d, ai = load("data.json"), load("ai.json")
markets = sum(1 for m in d.get("market", []) if m.get("price") is not None)
ai_ok = ai.get("generated_for") == today and bool(ai.get("stories"))
state = {"date": today, "markets": markets, "ai_ok": ai_ok, "ok": markets >= 8 and ai_ok,
         "finished": datetime.now(ZoneInfo(TZNAME)).isoformat(timespec="seconds")}
json.dump(state, open("logs/state.json", "w"))
print("state:", state)
PY

if [ "$1" = "--say" ] || "$PY" -c "import json,sys;sys.exit(0 if json.load(open('config.json')).get('speak_briefing') else 1)" 2>/dev/null; then
  "$PY" -c "import json;print(json.load(open('ai.json')).get('voice',''))" 2>/dev/null | say
fi
echo "== build end $(date)"
