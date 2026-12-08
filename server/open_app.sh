#!/bin/bash
# Opens Command Center as its own window: the installed Chrome app if present, else a Chrome app-mode window.
# Skips if it already ran in the last 2 minutes (login item and the daily guard can both fire at once).
STAMP=/tmp/cc-open.stamp
if [ -f "$STAMP" ] && [ $(( $(date +%s) - $(stat -f %m "$STAMP") )) -lt 120 ]; then exit 0; fi
touch "$STAMP"
APP="$HOME/Applications/Chrome Apps.localized/Command Center.app"
if [ -d "$APP" ]; then open "$APP"; else open -na "Google Chrome" --args --app=${CC_URL:-http://localhost:4747/}; fi
