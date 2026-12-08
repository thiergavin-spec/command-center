#!/bin/bash
# Command Center setup. Safe to re-run: it never overwrites config.json or your data.
#   ./setup.sh               full setup (checks, venv, config, slash commands, LaunchAgents)
#   ./setup.sh --no-launchd  everything except the LaunchAgents (run the server by hand)
#   ./setup.sh --help
# Undo with ./uninstall.sh
set -u
ROOT="$(cd "$(dirname "$0")" && pwd)"
LAUNCH_AGENTS=1
for a in "$@"; do
  case "$a" in
    --no-launchd) LAUNCH_AGENTS=0 ;;
    -h|--help) sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $a"; exit 2 ;;
  esac
done
LAUNCH_DIR="${CC_LAUNCHD_DIR:-$HOME/Library/LaunchAgents}"   # CC_LAUNCHD_DIR is for testing: render plists there and skip launchctl
LABELS="app fresh open build"
ok()   { printf '  \033[32m✓\033[0m %s\n' "$1"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$1"; }
fail() { printf '  \033[31m✗\033[0m %s\n' "$1"; exit 1; }

echo "Command Center setup in $ROOT"
echo "1. Checking requirements"
[ "$(uname -s)" = "Darwin" ] || fail "macOS is required (LaunchAgents, the Chrome app window and 'say' are macOS features). You can still try: CC_DEMO=1 python3 server/app_server.py"
ok "macOS $(sw_vers -productVersion 2>/dev/null)"
PYBIN="$(command -v python3 || true)"; [ -n "$PYBIN" ] || fail "python3 not found. Install Python 3.9+ from python.org or 'brew install python'."
"$PYBIN" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' || fail "Python 3.9 or newer is required (found $("$PYBIN" --version))."
ok "$("$PYBIN" --version)"
if [ -d "/Applications/Google Chrome.app" ] || [ -d "$HOME/Applications/Google Chrome.app" ]; then ok "Google Chrome"; else warn "Google Chrome not found: the app window opens in Chrome. Install it from google.com/chrome."; fi
if command -v claude >/dev/null 2>&1; then ok "Claude Code CLI ('claude -p' powers the morning brief and AI grading)"; else warn "Claude Code CLI not found: the dashboard still works; the AI brief and AI grading stay off. See https://claude.com/claude-code"; fi
if command -v node >/dev/null 2>&1; then ok "Node $(node -v) (optional: tests and the weekly IB summary)"; else warn "Node not found (optional: only needed for 'npm test' and /weekly's IB summary)."; fi

echo "2. Python environment"
if [ ! -x "$ROOT/.venv/bin/python3" ]; then "$PYBIN" -m venv "$ROOT/.venv" || fail "could not create .venv"; fi
"$ROOT/.venv/bin/python3" -m pip install --quiet --disable-pip-version-check -r "$ROOT/requirements.txt" && ok "installed requirements.txt into .venv" || fail "pip install failed (check your network)."
PY="$ROOT/.venv/bin/python3"

echo "3. Config and data folders"
mkdir -p "$ROOT/data" "$ROOT/logs"
if [ -f "$ROOT/config.json" ]; then ok "config.json already exists (left untouched)"; else cp "$ROOT/config.example.json" "$ROOT/config.json" && ok "created config.json from config.example.json: edit it (name, calendars, timezone)"; fi
[ -f "$ROOT/deadlines.md" ] || { cp "$ROOT/templates/deadlines.md" "$ROOT/deadlines.md" && ok "created deadlines.md"; }
[ -f "$ROOT/outreach-tracker.csv" ] || { cp "$ROOT/templates/outreach-tracker.csv" "$ROOT/outreach-tracker.csv" && ok "created outreach-tracker.csv"; }
CC_ROOT="$ROOT" "$PY" "$ROOT/scripts/chrome-tab-groups/sync_rules.py" >/dev/null && ok "tab-group rules written from config.json"

echo "4. Slash commands for Claude Code (project-level)"
mkdir -p "$ROOT/.claude/commands"; : > "$ROOT/.claude/commands/.cc-installed"
for f in "$ROOT"/commands/*.md; do
  n="$(basename "$f")"
  if [ -f "$ROOT/.claude/commands/$n" ] && ! cmp -s "$f" "$ROOT/.claude/commands/$n"; then warn "kept your edited .claude/commands/$n"; else cp "$f" "$ROOT/.claude/commands/$n"; fi
  echo "$n" >> "$ROOT/.claude/commands/.cc-installed"
done
ok "installed: $(ls "$ROOT/commands" | sed 's/\.md$//; s/^/\//' | tr '\n' ' ')"

echo "5. LaunchAgents (start at login, refresh when the Mac wakes)"
if [ "$LAUNCH_AGENTS" = 0 ]; then
  warn "skipped (--no-launchd). Start the server by hand: $PY server/app_server.py"
else
  mkdir -p "$LAUNCH_DIR"
  for n in $LABELS; do
    dest="$LAUNCH_DIR/com.commandcenter.$n.plist"
    sed -e "s#__ROOT__#$ROOT#g" -e "s#__PYTHON__#$PY#g" "$ROOT/launchd/com.commandcenter.$n.plist" > "$dest"
    plutil -lint "$dest" >/dev/null || fail "invalid plist: $dest"
    if [ -z "${CC_LAUNCHD_DIR:-}" ]; then
      launchctl bootout "gui/$(id -u)/com.commandcenter.$n" 2>/dev/null
      launchctl bootstrap "gui/$(id -u)" "$dest" 2>/dev/null || warn "could not load com.commandcenter.$n (try logging out and in)"
    fi
  done
  ok "installed com.commandcenter.{app,fresh,open,build} in $LAUNCH_DIR"
fi

cat <<NEXT

Done. Next steps:
  1. Edit config.json: your name, timezone and calendar feeds (see README, "Add calendar feeds").
  2. Open http://localhost:4747 in Chrome (the app window also opens at login).
  3. In Chrome: menu > Cast, save and share > Install page as app, to get a Dock icon.
  4. Want to look around first?  CC_DEMO=1 python3 server/app_server.py   (fictional data, nothing is fetched)
  5. To remove everything this script installed: ./uninstall.sh
NEXT
