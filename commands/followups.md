---
description: List who you owe a follow-up or thank-you to, from outreach-tracker.csv
---

Read `outreach-tracker.csv` in the project root. Today's date comes from the system.

List, most overdue first:
1. Anyone whose "Next follow-up" date is today or earlier and whose Status is not Dormant.
2. Anyone with Status "Chatted" and no thank-you logged (Status not "Thank-you sent") where 5+ business days have passed since "Last touch".
3. Separately, rows missing the dates needed to evaluate them, so the user can fill them in.

For each: Name, Firm, days overdue, what is owed (follow-up or thank-you). Keep it to one screen. Do not send anything or change the CSV unless asked.
