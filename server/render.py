#!/usr/bin/env python3
"""Merge data.json (code-fetched facts) + ai.json (Claude-written prose) into data.js for index.html."""
import json, os, re
from datetime import datetime
from zoneinfo import ZoneInfo

from cc_common import ROOT, TZNAME

HERE = ROOT
NY = ZoneInfo(TZNAME)


def load(name, default):
    try:
        return json.load(open(os.path.join(HERE, name)))
    except Exception:
        return default


def safe_url(u):
    return u if isinstance(u, str) and re.match(r"^https?://", u) else ""


def main():
    d = load("data.json", {"warnings": ["data.json missing: fetch step failed"], "market": [], "watchlist": [],
                           "events": [], "deadlines": [], "outreach": {"owed": [], "needs_dates": []}})
    ai = load("ai.json", None)
    warnings = list(d.get("warnings", []))
    if ai is None:
        warnings.append("AI brief unavailable (Claude step failed or timed out); showing code-fetched data only")
        ai = {}
    else:
        warnings += [w for w in ai.get("warnings", []) if w]
        if ai.get("generated_for") and ai["generated_for"] != datetime.now(NY).strftime("%Y-%m-%d"):
            warnings.append(f"AI brief is for {ai['generated_for']}, not today")
    for s in ai.get("stories", []):
        s["url"] = safe_url(s.get("url"))
    for k in ("deal", "wsj_pick"):
        if ai.get(k):
            ai[k]["url"] = safe_url(ai[k].get("url"))
    for e in ai.get("econ_calendar", []):
        e["url"] = safe_url(e.get("url"))

    # fallback priorities (deterministic) if Claude produced none
    pri = ai.get("priorities") or []
    if not pri:
        now = datetime.now(NY).isoformat()
        up = sorted([x for x in d.get("deadlines", []) + [e for e in d.get("events", []) if e.get("kind") == "deadline"]
                     if x["start"] >= now], key=lambda x: x["start"])[:3]
        pri = [{"title": x["title"], "why": x.get("course", ""), "due": x["start"]} for x in up]

    out = {"generated_at": d.get("generated_at"), "market": d.get("market", []), "watchlist": d.get("watchlist", []),
           "events": d.get("events", []), "deadlines": d.get("deadlines", []), "outreach": d.get("outreach", {}),
           "weekly_goal": d.get("weekly_goal", 5), "ai": ai, "priorities": pri, "warnings": warnings}
    keep = ("Name", "Firm/Org", "Role", "Date contacted", "Last touch", "Status", "Notes")
    out["outreach"]["rows"] = [{k: r.get(k, "") for k in keep} for r in out["outreach"].get("rows", [])]
    for c in ai.get("coffee_chats", []):
        for n in c.get("news", []):
            n["url"] = safe_url(n.get("url"))
    sources = list(d.get("sources", []))
    sources.append({"name": "deadlines.md", "ok": bool(d.get("deadlines")), "detail": ""})
    sources.append({"name": "Outreach tracker", "ok": bool(out["outreach"].get("rows")), "detail": ""})
    sources.append({"name": "AI brief", "ok": bool(ai.get("stories")), "detail": "" if ai else "Claude step failed"})
    sources.append({"name": "Google Calendar (connector)", "ok": bool(ai.get("google_events")), "detail": "" if ai.get("google_events") else "no events returned"})
    out["sources"] = sources
    js = "window.DASH = " + json.dumps(out, default=str) + ";\n"
    open(os.path.join(HERE, "data.js"), "w").write(js)
    print(f"data.js written ({len(warnings)} warnings)")


if __name__ == "__main__":
    main()
