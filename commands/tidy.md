---
description: Tidy Downloads, Desktop and Chrome tabs into your folder layout (plan, approve, execute, log)
---

Tidy the folders listed in `config.json` -> `folders` (fall back to `config.example.json`). Read that section first: `root`, `layout`, `routes`, `scan`, `review_folder`, `archive_folder`, `archive_older_than`, `screenshots_folder`, `rename_garbage_names`, `never_touch`. Expand `~` and `$HOME`.

## Safety rules (non-negotiable)
- NEVER delete anything. Junk and ambiguous files go to the `review_folder` inside the same root. The user deletes from there.
- Plan first, act second: show a short plan with counts and WAIT for an explicit "go". Move nothing before that.
- Log every move to `logs/moves-YYYY-MM-DD.csv` (old path, new path, timestamp) and write a matching `logs/undo-YYYY-MM-DD.sh` that reverses it.
- Rename only garbage names (`IMG_####`, `Untitled`, `Screenshot ...`) to `YYYY-MM-DD Short Description.ext`. Leave sensible names alone.
- Never touch anything matching `never_touch`, anything inside a git repository, or cloud-drive "shared with me" folders.
- Never move a file you do not own. Flag duplicates; do not resolve them without asking.

## Steps
1. Scan every folder in `scan` (top level plus loose subfolders).
2. Plan: route each file to a `layout` folder using the `routes` keyword hints and the file's content or name. Hash-duplicates, installers (`.dmg`, `.pkg`), junk and anything ambiguous go to `review_folder`. Screenshots go to `screenshots_folder/YYYY-MM/`. Files last modified before `archive_older_than` go under `archive_folder`, mirroring the same path.
3. Chrome (optional, macOS): list tabs with `osascript` (title, URL). Propose closing exact duplicates and blank, dead or login pages; propose reading-list tabs. Save closed tabs (query strings stripped) to `tabs/closed-YYYY-MM-DD.md` and reading tabs to `tabs/reading-list.md`.
4. Show the plan with counts. STOP and wait for "go".
5. After "go": execute, append to the moves log, write the undo script, then report counts only.
