---
description: Draft a cold email or LinkedIn note and add the person to the tracker
argument-hint: [name] [context]
---

Arguments: $ARGUMENTS (name first, then context: firm, role, how the user found them, the ask).

1. Draft a concise, specific cold email (subject plus body) or, if the context says LinkedIn, a note under 300 characters. Voice: direct, no filler, no generic AI phrasing, no "I hope this finds you well". Lead with the specific reason for reaching out, mention one concrete detail about the recipient, and make one clear ask (a 15-minute call). Use only facts the user gave you or the profile in `config.json`; do not invent facts about the user or the recipient. If context is missing, ask one short question instead of guessing.
2. Show the draft. Do not send it.
3. Add a row to `outreach-tracker.csv`: Name, Firm/Org, Role, How we connected, Date contacted = today, Last touch = today, Next follow-up = today + 7 days, Status = Cold, Notes = one line on the ask. Quote fields containing commas.
