#!/usr/bin/env python3
"""Catch-up guard. Run by launchd at login and every 10 minutes. If today's build has not
succeeded, run build.sh (which waits for the network itself). After the first good build of the
day, open the dashboard once. Retries failed builds at most every 30 minutes."""
import json, os, subprocess, time
from datetime import datetime
from zoneinfo import ZoneInfo

from cc_common import HERE, ROOT, DEMO, PORT, TZNAME

LOGS = os.path.join(ROOT, "logs")
TODAY = datetime.now(ZoneInfo(TZNAME)).strftime("%Y-%m-%d")
RETRY_SECS = 30 * 60
OPEN_CMD = ["/bin/bash", os.path.join(HERE, "open_app.sh")]


def app_is_open():
    try:
        import urllib.request
        j = json.load(urllib.request.urlopen(f"http://localhost:{PORT}/api/status", timeout=3))
        return j.get("seen_ago") is not None and j["seen_ago"] < 120
    except Exception:
        return False


def load(name, default):
    try:
        return json.load(open(os.path.join(LOGS, name)))
    except Exception:
        return default


def save(name, obj):
    json.dump(obj, open(os.path.join(LOGS, name), "w"))


def main():
    if DEMO:
        return  # demo mode has nothing to build
    os.makedirs(LOGS, exist_ok=True)
    state, att, opened = load("state.json", {}), load("attempt.json", {}), load("opened.json", {})
    fresh = state.get("date") == TODAY and state.get("ok")
    if not fresh:
        if att.get("date") == TODAY and time.time() - att.get("ts", 0) < RETRY_SECS:
            return  # tried recently; wait for the next window
        save("attempt.json", {"date": TODAY, "ts": time.time()})
        subprocess.run(["/bin/bash", os.path.join(HERE, "build.sh")], cwd=ROOT,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        state = load("state.json", {})
        fresh = state.get("date") == TODAY and state.get("ok")
    # open once per day, after the first good build (or after a failed one the user will want to see)
    if fresh and opened.get("date") != TODAY:
        save("opened.json", {"date": TODAY})
        if not app_is_open():  # the open app refreshes itself; only launch it when it is closed
            subprocess.run(OPEN_CMD)


if __name__ == "__main__":
    main()
