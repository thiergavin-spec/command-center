#!/bin/bash
# Reverses setup.sh: unloads and removes the com.commandcenter.* LaunchAgents and the slash commands setup.sh copied.
# It does NOT delete config.json, data/, logs/, deadlines.md, outreach-tracker.csv or .venv. Those are yours.
#   ./uninstall.sh              remove LaunchAgents and copied slash commands
#   ./uninstall.sh --purge-venv also remove .venv (re-created by setup.sh)
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
LAUNCH_DIR="${CC_LAUNCHD_DIR:-$HOME/Library/LaunchAgents}"
PURGE=0; [ "${1:-}" = "--purge-venv" ] && PURGE=1
for n in app fresh open build; do
  f="$LAUNCH_DIR/com.commandcenter.$n.plist"
  [ -z "${CC_LAUNCHD_DIR:-}" ] && launchctl bootout "gui/$(id -u)/com.commandcenter.$n" 2>/dev/null
  if [ -f "$f" ]; then rm -f "$f" && echo "removed $f"; fi
done
M="$ROOT/.claude/commands/.cc-installed"
if [ -f "$M" ]; then
  while read -r n; do
    [ -n "$n" ] && [ -f "$ROOT/commands/$n" ] && [ -f "$ROOT/.claude/commands/$n" ] && cmp -s "$ROOT/commands/$n" "$ROOT/.claude/commands/$n" && rm -f "$ROOT/.claude/commands/$n" && echo "removed .claude/commands/$n"
  done < "$M"
  rm -f "$M"
fi
if [ "$PURGE" = 1 ] && [ -d "$ROOT/.venv" ]; then rm -rf "$ROOT/.venv" && echo "removed .venv"; fi
echo "Uninstalled. Your config.json and data/ are untouched. Run ./setup.sh to install again."
