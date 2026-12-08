---
description: One-page status of any project folder
argument-hint: [name or folder path]
---

Project: $ARGUMENTS

1. Resolve the folder. If the argument is a path, use it (expand `~`). Otherwise look for a folder with that name under each entry of `config.json` -> `folders.project_roots` (fall back to `folders.root`, then `config.example.json`), including inside the `layout` folders. If more than one could match, pick the closest and say which.
2. Report on one page:
   - **Recent files**: the 10 most recently modified (name, date)
   - **Open to-dos**: lines in documents containing TODO, "to do", "action item", "next steps", or unchecked boxes (`.md`, `.txt`, `.docx` via `textutil`). Cite the file.
   - **Related deadlines**: matching rows from `deadlines.md`
   - **Related outreach**: matching rows from `outreach-tracker.csv`
3. Say "nothing found" for any empty section. Do not invent items.
