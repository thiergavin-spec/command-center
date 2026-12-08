---
description: Rescan syllabi and assignment files, update deadlines.md, report what is due in 7 and 14 days
---

Update `deadlines.md` in the project root (the folder that holds `config.json`).

1. Search the folders the user names (ask once if none are known) for syllabi, assignment sheets and anything with due dates. Read `.docx` with `textutil -convert txt -stdout`; read PDFs with whatever tool is available. Cloud-only pointer files (`.gdoc`, `.gsheet`) cannot be read locally: use a connector if one is available, or flag them as unread.
2. Merge new items into the table: Date | Course/Project | Item | Weight/Stakes | Source file. Sort by date. Keep past items in an "Already past" section.
3. Put anything in the next 14 days at the top, flagging today.
4. If a course has no dated source, say "nothing found". Never invent dates.
5. Reply with what is due in the next 7 days and the next 14 days, and any source you could not read.
