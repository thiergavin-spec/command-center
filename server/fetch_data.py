#!/usr/bin/env python3
"""Fetch everything that must come from code (never from an LLM): market numbers,
calendar feeds, deadlines.md, outreach follow-ups. Writes data.json. Failures are
recorded in data.json["warnings"] so the page can show them."""
import csv, json, os, re, subprocess, sys
import time as time_mod
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from cc_common import ROOT, CFG, DEMO, TZNAME

HERE = CC = ROOT  # config.json, deadlines.md, outreach-tracker.csv and the generated data.json all live in the root folder
NY = ZoneInfo(TZNAME)  # "timezone" in config.json
NOW = datetime.now(NY)
WARN = []
SOURCES = []  # {name, ok, detail} shown in the sync status

MARKETS = [("S&P 500", "^GSPC"), ("Nasdaq", "^IXIC"), ("Dow", "^DJI"), ("Russell 2000", "^RUT"),
           ("10Y Yield", "^TNX"), ("VIX", "^VIX"), ("WTI Oil", "CL=F"), ("Gold", "GC=F"),
           ("Bitcoin", "BTC-USD"), ("EUR/USD", "EURUSD=X")]
STOOQ = {"^GSPC": "^spx", "^IXIC": "^ndq", "^DJI": "^dji", "^VIX": "^vix", "CL=F": "cl.f",
         "GC=F": "gc.f", "EURUSD=X": "eurusd", "BTC-USD": "btc.v"}


def curl(url, timeout=25):
    r = subprocess.run(["curl", "-sL", "-m", str(timeout), "-A", "Mozilla/5.0", url],
                       capture_output=True)
    if r.returncode != 0:
        raise RuntimeError(f"curl exit {r.returncode}")
    return r.stdout.decode("utf-8", "replace")


# ---------- markets ----------
def quote_yf(sym):
    import yfinance as yf
    h = yf.Ticker(sym).history(period="7d")["Close"].dropna()
    if len(h) < 2:
        raise RuntimeError("not enough rows")
    return float(h.iloc[-1]), float(h.iloc[-2]), str(h.index[-1].date()), [round(float(x), 4) for x in h.iloc[-6:]]


def quote_stooq(sym):
    s = STOOQ.get(sym) or (sym.lower() + ".us")
    rows = [r.split(",") for r in curl(f"https://stooq.com/q/d/l/?s={s}&i=d").strip().splitlines()[1:]]
    rows = [r for r in rows if len(r) >= 5 and r[4] not in ("", "null")]
    if len(rows) < 2:
        raise RuntimeError("no stooq data")
    return float(rows[-1][4]), float(rows[-2][4]), rows[-1][0], [round(float(r[4]), 4) for r in rows[-6:]]


def get_quote(name, sym):
    for fn, label in ((quote_yf, "Yahoo Finance"), (quote_stooq, "Stooq (delayed)")):
        try:
            last, prev, asof, hist = fn(sym)
            return {"name": name, "symbol": sym, "price": last, "prev": prev, "hist": hist,
                    "change": last - prev, "pct": (last / prev - 1) * 100, "asof": asof,
                    "source": label, "delayed": "delayed" in label}
        except Exception:
            continue
    WARN.append(f"Market data unavailable: {name} ({sym})")
    SOURCES.append({"name": f"Market: {name}", "ok": False, "detail": "no data"})
    return {"name": name, "symbol": sym, "price": None}


# ---------- calendars ----------
def unfold(t):
    return re.sub(r"\r?\n[ \t]", "", t).splitlines()


def unesc(s):
    return s.replace("\\n", "\n").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")


def to_dt(v, p):
    if p.get("VALUE") == "DATE" or len(v) == 8:
        d = datetime.strptime(v[:8], "%Y%m%d")
        return datetime.combine(d.date(), time(0), NY), True
    if v.endswith("Z"):
        return datetime.strptime(v, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc).astimezone(NY), False
    try:
        tz = ZoneInfo(p.get("TZID", "America/New_York"))
    except Exception:
        tz = NY
    return datetime.strptime(v[:15], "%Y%m%dT%H%M%S").replace(tzinfo=tz).astimezone(NY), False


def parse_ics(text):
    evs, cur = [], None
    for line in unfold(text):
        if line == "BEGIN:VEVENT":
            cur = {}
        elif line == "END:VEVENT":
            if cur is not None:
                evs.append(cur)
            cur = None
        elif cur is not None and ":" in line:
            k, v = line.split(":", 1)
            name, *params = k.split(";")
            cur.setdefault(name.upper(), []).append((v, dict(x.split("=", 1) for x in params if "=" in x)))
    return evs


def expand(ev, lo, hi):
    from dateutil.rrule import rrulestr
    if "DTSTART" not in ev:
        return []
    start, allday = to_dt(*ev["DTSTART"][0])
    end = to_dt(*ev["DTEND"][0])[0] if "DTEND" in ev else start
    dur = end - start
    starts = [start]
    if "RRULE" in ev:
        rule = ev["RRULE"][0][0]
        rule = re.sub(r"UNTIL=(\d{8})(?!T)", r"UNTIL=\1T235959Z", rule)
        rule = re.sub(r"UNTIL=(\d{8}T\d{6})(?!Z)", r"UNTIL=\1Z", rule)
        try:
            ex = {to_dt(v, p)[0] for e in ev.get("EXDATE", []) for v in e[0].split(",") for p in [e[1]]}
            starts = [s for s in rrulestr(rule, dtstart=start).between(lo - dur, hi, inc=True) if s not in ex]
        except Exception:
            starts = [start]
    out = []
    for s in starts:
        if lo - dur <= s <= hi:
            out.append((s, s + dur, allday))
    return out


def fetch_calendars(cfg):
    lo, hi = NOW - timedelta(days=7), NOW + timedelta(days=15)
    events = []
    for cal in cfg.get("calendars", []):
        if cal.get("kind") != "ics" or not cal.get("url") or cal.get("enabled", True) is False:
            continue  # connector/embed calendars are handled by the Claude step or skipped
        try:
            text = ""
            for attempt in range(3):  # Google rate-limits (429) bursts; retry with backoff
                text = curl(cal["url"])
                if "BEGIN:VCALENDAR" in text:
                    break
                time_mod.sleep(8 * (attempt + 1))
            if "BEGIN:VCALENDAR" not in text:
                raise RuntimeError("not an iCal feed (rate-limited or bad URL)")
            SOURCES.append({"name": f"Calendar: {cal['name']}", "ok": True, "detail": ""})
            for ev in parse_ics(text):
                title = unesc(ev.get("SUMMARY", [("(no title)", {})])[0][0])
                loc = unesc(ev.get("LOCATION", [("", {})])[0][0])
                for s, e, allday in expand(ev, lo, hi):
                    # a calendar with "deadline_feed": true (e.g. an LMS export) contributes only its "... - Due" items
                    feed = bool(cal.get("deadline_feed"))
                    kind = "deadline" if (feed and title.endswith("- Due")) else "event"
                    if feed and kind != "deadline":
                        continue  # skip "Available"/session notices
                    item = {"title": re.sub(r"\s*-\s*Due$", "", title), "start": s.isoformat(),
                            "end": e.isoformat(), "allday": allday, "calendar": cal["name"],
                            "location": loc, "kind": kind}
                    if kind == "deadline":
                        item["course"] = re.sub(r"^[A-Z]{2}\d\d\s+", "", loc) or cal["name"]
                    events.append(item)
        except Exception as ex:
            WARN.append(f"Calendar failed: {cal['name']} ({ex})")
            SOURCES.append({"name": f"Calendar: {cal['name']}", "ok": False, "detail": str(ex)})
    events.sort(key=lambda x: x["start"])
    return events


# ---------- deadlines.md ----------
MON = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}


def parse_deadlines():
    path = os.path.join(CC, "deadlines.md")
    out = []
    try:
        text = open(path).read()
    except Exception as ex:
        WARN.append(f"deadlines.md unreadable ({ex})")
        return out
    text = text.split("## Already past")[0]
    for line in text.splitlines():
        cells = [c.strip().strip("*").strip() for c in line.strip().strip("|").split("|")]
        if not line.startswith("|") or len(cells) < 5:
            continue
        m = re.search(r"([A-Z][a-z]{2}) (\d{1,2})(?:\s*\([^)]*\))?(?:[,\s]+(\d{1,2})(?::(\d\d))? ?([ap]m))?", cells[0])
        if not m or m.group(1) not in MON:
            continue
        hh, mm = 23, 59
        allday = m.group(3) is None
        if not allday:
            hh = int(m.group(3)) % 12 + (12 if m.group(5) == "pm" else 0)
            mm = int(m.group(4) or 0)
        d = datetime(NOW.year, MON[m.group(1)], int(m.group(2)), hh, mm, tzinfo=NY)
        out.append({"title": cells[2], "course": cells[1], "start": d.isoformat(), "allday": allday,
                    "weight": cells[3], "source": cells[4], "kind": "deadline", "calendar": "deadlines.md"})
    return out


# ---------- outreach ----------
def bizdays_after(d, n):
    while n > 0:
        d += timedelta(days=1)
        if d.weekday() < 5:
            n -= 1
    return d


def pdate(s):
    try:
        return datetime.strptime(s.strip(), "%Y-%m-%d").date()
    except Exception:
        return None


def outreach():
    path = os.path.join(CC, "outreach-tracker.csv")
    res = {"owed": [], "needs_dates": [], "rows": [], "week_count": 0}
    try:
        rows = list(csv.DictReader(open(path)))
    except Exception as ex:
        WARN.append(f"outreach-tracker.csv unreadable ({ex})")
        return res
    today = NOW.date()
    week_start = today - timedelta(days=today.weekday())
    for r in rows:
        res["rows"].append(r)
        status = r.get("Status", "").strip()
        dc, lt, nf = pdate(r.get("Date contacted", "")), pdate(r.get("Last touch", "")), pdate(r.get("Next follow-up", ""))
        if dc and dc >= week_start:
            res["week_count"] += 1
        if status == "Dormant":
            continue
        if nf and nf <= today:
            res["owed"].append({"name": r["Name"], "firm": r.get("Firm/Org", ""), "what": "follow-up",
                                "days": (today - nf).days})
        elif status == "Chatted" and lt and bizdays_after(lt, 5) <= today:
            res["owed"].append({"name": r["Name"], "firm": r.get("Firm/Org", ""), "what": "thank-you",
                                "days": (today - bizdays_after(lt, 5)).days})
        elif not (nf or lt):
            res["needs_dates"].append(r["Name"])
    res["owed"].sort(key=lambda x: -x["days"])
    return res


def main():
    if DEMO:
        print("demo mode: nothing to fetch (the app serves demo-data/)")
        return
    cfg = CFG
    market = [get_quote(n, s) for n, s in MARKETS]
    watch = [get_quote(t, t) for t in cfg.get("watchlist", [])]
    ok_mk = len([m for m in market + watch if m["price"] is not None])
    SOURCES.insert(0, {"name": "Markets", "ok": ok_mk == len(market + watch),
                       "detail": f"{ok_mk}/{len(market + watch)} quotes ({'/'.join(sorted({m.get('source', '?') for m in market if m['price'] is not None}))})"})
    cal = fetch_calendars(cfg)
    data = {"generated_at": NOW.isoformat(), "market": market, "watchlist": watch,
            "events": cal, "deadlines": parse_deadlines(), "outreach": outreach(),
            "weekly_goal": cfg.get("weekly_outreach_goal", 5), "warnings": WARN, "sources": SOURCES}
    json.dump(data, open(os.path.join(HERE, "data.json"), "w"), indent=1, default=str)
    print(f"data.json: {len([m for m in market if m['price'] is not None])}/{len(market)} markets, "
          f"{len(cal)} cal events, {len(data['deadlines'])} deadlines, {len(WARN)} warnings")


if __name__ == "__main__":
    main()
