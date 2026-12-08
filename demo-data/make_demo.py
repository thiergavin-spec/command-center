#!/usr/bin/env python3
"""Generate demo-data/: entirely fictional sample content for DEMO_MODE and the static GitHub Pages demo.
Every person, firm, course, number and headline below is invented. Moments are stored as relative tokens
('@-2d 09:30' = two days ago at 09:30, '@+3d' = a date three days ahead) that the front end resolves on load,
so the sample always looks current. Run: python3 demo-data/make_demo.py"""
import csv, glob, json, os, random
from datetime import date, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "data", "ib-prep")
os.makedirs(OUT, exist_ok=True)
R = random.Random(2027)


def tok(days, hm=None):
    return f"@{days:+d}d" + (f" {hm}" if hm else "")


def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(obj, f, indent=1)


# ---------------------------------------------------------------- public config shown by the front end in demo mode
dump(os.path.join(HERE, "config.public.json"), {
    "profile": {"name": "Alex"}, "weather": {"city": "Springfield", "lat": 39.78, "lon": -89.65, "unit": "fahrenheit"},
    "ib_prep": {"ready_by": ""}, "repo_url": "https://github.com/thiergavin-spec/command-center", "demo_mode": True})

# ---------------------------------------------------------------- markets (SAMPLE numbers, not real quotes)
def q(name, sym, last, prev, hist):
    return {"name": name, "symbol": sym, "price": last, "prev": prev, "hist": hist, "change": round(last - prev, 4),
            "pct": round((last / prev - 1) * 100, 4), "asof": "sample snapshot", "source": "Sample data", "delayed": False}

market = [
    q("S&P 500", "^GSPC", 5231.40, 5208.15, [5160.2, 5174.8, 5189.9, 5201.3, 5208.15, 5231.4]),
    q("Nasdaq", "^IXIC", 16420.55, 16351.9, [16210.4, 16255.0, 16298.7, 16322.1, 16351.9, 16420.55]),
    q("Dow", "^DJI", 38910.2, 38872.6, [38640.0, 38701.5, 38788.2, 38840.9, 38872.6, 38910.2]),
    q("Russell 2000", "^RUT", 2054.3, 2061.8, [2031.0, 2040.7, 2052.4, 2066.0, 2061.8, 2054.3]),
    q("10Y Yield", "^TNX", 4.215, 4.238, [4.30, 4.28, 4.26, 4.25, 4.238, 4.215]),
    q("VIX", "^VIX", 14.62, 15.1, [16.4, 15.9, 15.6, 15.3, 15.1, 14.62]),
    q("WTI Oil", "CL=F", 78.44, 77.9, [76.1, 76.8, 77.2, 77.5, 77.9, 78.44]),
    q("Gold", "GC=F", 2184.6, 2171.3, [2150.2, 2158.9, 2163.4, 2168.8, 2171.3, 2184.6]),
    q("Bitcoin", "BTC-USD", 64210.0, 63480.0, [61900.0, 62550.0, 63020.0, 62840.0, 63480.0, 64210.0]),
    q("EUR/USD", "EURUSD=X", 1.0872, 1.0859, [1.0815, 1.0832, 1.0841, 1.0850, 1.0859, 1.0872]),
]
watch = [q("ACME", "ACME", 142.3, 140.9, [137.2, 138.5, 139.1, 140.2, 140.9, 142.3]),
         q("GLOBX", "GLOBX", 58.7, 59.4, [60.9, 60.2, 59.8, 59.9, 59.4, 58.7])]

# ---------------------------------------------------------------- calendar, deadlines, outreach (all fictional)
CAL = "Sample Calendar"
def ev(title, d, s, e, loc="", kind="event", **kw):
    x = {"title": title, "start": tok(d, s), "end": tok(d, e), "allday": False, "calendar": CAL, "location": loc, "kind": kind}
    x.update(kw); return x

events = [
    ev("ECON 201 Intermediate Microeconomics", 0, "09:30", "10:45", "Hall B 204"),
    ev("Coffee chat with Jordan Ellis", 0, "11:30", "12:00", "Video call"),
    ev("Finance Club general meeting", 0, "14:00", "15:00", "Student Center 3"),
    ev("STAT 210 study group", 0, "17:30", "19:00", "Library, room 12"),
    ev("FIN 301 Corporate Finance", 1, "10:00", "11:15", "Hall A 110"),
    ev("Resume workshop", 1, "16:00", "17:00", "Career Center"),
    ev("ECON 201 Intermediate Microeconomics", 2, "09:30", "10:45", "Hall B 204"),
    ev("Mock interview with a peer", 2, "15:30", "16:30", "Library, room 3"),
    ev("WRIT 105 Writing Seminar", 3, "13:00", "14:15", "Humanities 22"),
    ev("Networking night", 4, "18:00", "20:00", "Downtown Hall"),
]
DL = [  # (days ahead, time, course, title, weight)
    (0, "23:59", "STAT 210 Regression & Forecasting", "Problem Set 4", "5% of course"),
    (2, "17:00", "FIN 301 Corporate Finance", "Case memo draft", "10% of course"),
    (3, "23:59", "WRIT 105 Writing Seminar", "Paper 2 outline", "5% of course"),
    (6, "09:30", "ECON 201 Intermediate Microeconomics", "Midterm exam", "25% of course"),
    (9, "23:59", "STAT 210 Regression & Forecasting", "Data project proposal", "10% of course"),
    (12, "23:59", "WRIT 105 Writing Seminar", "Paper 2 final", "15% of course"),
]
deadlines = [{"title": t, "course": c, "start": tok(d, tm), "allday": False, "weight": w, "source": "syllabus (sample)",
              "kind": "deadline", "calendar": "deadlines.md"} for d, tm, c, t, w in DL]

OUTREACH = [  # name, firm, role, how connected, contacted, last touch, next follow-up, status, notes
    ("Jordan Ellis", "Northwind Capital Partners", "Associate", "Alumni network", -9, -2, 0, "Chat scheduled", "Coffee chat today; ask about the summer analyst class."),
    ("Priya Raman", "Harbor Ridge Securities", "Analyst", "Club speaker", -14, -6, -1, "Chatted", "Thank-you note still to send."),
    ("Marcus Webb", "Summit Lane & Co.", "Vice President", "Cold email", -8, -8, 2, "Cold", "Intro email sent; follow up Thursday."),
    ("Elena Duarte", "Fairmont Peak Advisors", "Analyst", "Referral from a friend", -20, -11, 5, "Replied", "Suggested a call after midterms."),
    ("Tom Okafor", "Cedar Point Bancorp", "Associate", "Career fair", -30, -22, None, "Dormant", "No reply after two follow-ups."),
    ("Hannah Lindqvist", "Northwind Capital Partners", "Analyst", "Alumni network", -5, -5, 3, "Cold", "Asked about recruiting timeline."),
    ("Wei Zhang", "Harbor Ridge Securities", "Vice President", "Panel event", -18, -4, 4, "Thank-you sent", "Offered to review my resume."),
    ("Sofia Rinaldi", "Summit Lane & Co.", "Associate", "Cold email", -3, -3, 4, "Cold", "Sent intro; waiting."),
]
rows, owed = [], []
for n, f, r, how, dc, lt, nf, st, notes in OUTREACH:
    rows.append({"Name": n, "Firm/Org": f, "Role": r, "Date contacted": tok(dc), "Last touch": tok(lt), "Status": st, "Notes": notes})
    if nf is not None and nf <= 0 and st != "Dormant":
        owed.append({"name": n, "firm": f, "what": "follow-up", "days": -nf})
    elif st == "Chatted":
        owed.append({"name": n, "firm": f, "what": "thank-you", "days": 1})

ai = {
    "generated_for": tok(0), "stories": [
        {"headline": "Sample: Northwind Industries lifts guidance on strong demand", "why": "Illustrative item. Real briefs cite verified, recent sources.", "source": "Example Wire", "url": "https://example.com/northwind"},
        {"headline": "Sample: Rate-cut hopes steady the bond market", "why": "A lower 10-year yield tends to support growth multiples. Sample text only.", "source": "Example Wire", "url": "https://example.com/rates"},
        {"headline": "Sample: Globex weighs sale of its packaging unit", "why": "Carve-outs create work for M&A and leveraged finance teams. Sample text only.", "source": "Example Journal", "url": "https://example.com/globex"}],
    "deal": {"headline": "Sample: Harbor Ridge Partners agrees to buy Fairview Software for $2.1bn", "why": "A software take-private at a high multiple; a good LBO talking point. Fictional.", "source": "Example Wire", "url": "https://example.com/deal"},
    "talking_point": "A lower risk-free rate raises the present value of long-dated cash flows, which is why growth names reprice first when yields fall.",
    "econ_calendar": [{"time": "8:30 AM", "event": "Sample: Initial jobless claims", "note": "Consensus is illustrative", "url": ""},
                      {"time": "10:00 AM", "event": "Sample: Consumer sentiment (prelim.)", "note": "", "url": ""}],
    "google_events": [], "priorities": [], "wsj_pick": {"title": "Sample: Why the packaging carve-out matters", "url": "https://example.com/pick", "why": "Clear thesis: a conglomerate discount and a motivated seller."},
    "coffee_chats": [{"event": "Coffee chat with Jordan Ellis", "start": tok(0, "11:30"), "person": "Jordan Ellis",
                      "tracker": rows[0], "news": [{"headline": "Sample: Northwind Capital closes its fourth fund", "source": "Example Wire", "url": "https://example.com/fund"}],
                      "questions": ["How did the team's deal flow change after the new fund closed?", "What separates analysts who get early responsibility on live deals?"], "note": ""}],
    "voice": "Sample briefing. Markets are modestly higher. Your top priority is Problem Set 4, due tonight.", "warnings": []}
priorities = [{"title": "Problem Set 4", "why": "STAT 210 · due tonight at 11:59 PM", "due": tok(0, "23:59")},
              {"title": "Case memo draft", "why": "FIN 301 · 10% of course", "due": tok(2, "17:00")},
              {"title": "Send thank-you to Priya Raman", "why": "Chatted six days ago; thank-you is owed", "due": tok(0, "17:00")}]
dash = {"generated_at": tok(0, "06:42"), "market": market, "watchlist": watch, "events": events,
        "deadlines": deadlines, "outreach": {"owed": owed, "needs_dates": [], "rows": rows, "week_count": 3}, "weekly_goal": 5,
        "ai": ai, "priorities": priorities, "warnings": [],
        "sources": [{"name": "Sample data (demo mode)", "ok": True, "detail": "nothing here is real"}]}
dump(os.path.join(HERE, "dash.json"), dash)

# files a real install would have in the repo root
with open(os.path.join(HERE, "outreach-tracker.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(["Name", "Firm/Org", "Role", "How we connected", "Date contacted", "Last touch", "Next follow-up", "Status", "Notes"])
    base = date.today()
    for n, fi, r, how, dc, lt, nf, st, notes in OUTREACH:
        w.writerow([n, fi, r, how, base + timedelta(dc), base + timedelta(lt), (base + timedelta(nf)) if nf is not None else "", st, notes])
with open(os.path.join(HERE, "deadlines.md"), "w") as f:
    f.write("# Deadlines (sample data)\n\nEvery row below is fictional. Format: Date | Course/Project | Item | Weight/Stakes | Source.\n\n## Next 14 days\n\n"
            "| Date | Course | Item | Weight | Source |\n|---|---|---|---|---|\n")
    for d, tm, c, t, w in DL:
        dd = date.today() + timedelta(d)
        f.write(f"| {dd.strftime('%b')} {dd.day} | {c} | {t} | {w} | syllabus (sample) |\n")

# ---------------------------------------------------------------- IB Prep sample progress
Q = {}
for p in sorted(glob.glob(os.path.join(ROOT, "content", "ib-prep", "questions", "*.json"))):
    topic = os.path.basename(p)[:-5]
    for x in json.load(open(p)):
        Q.setdefault(x["sub"], []).append({**x, "topic": topic})

# sub -> (guide read+check, standard attempts, timed attempts, base accuracy)
PLAN = {"three-statements": (1, 14, 12, .93), "statement-links": (1, 12, 4, .8), "flow-throughs": (1, 11, 3, .78), "working-capital": (1, 3, 0, .7),
        "ev-bridge": (1, 15, 12, .92), "diluted-shares": (1, 11, 5, .8), "ev-inclusions": (1, 4, 0, .75),
        "comps": (1, 12, 4, .82), "multiples": (1, 11, 3, .78), "precedents": (1, 3, 0, .7),
        "ufcf": (1, 12, 4, .8), "wacc": (1, 4, 0, .72), "sources-uses": (1, 3, 0, .7), "returns": (1, 13, 5, .81),
        "accretion-dilution": (1, 3, 0, .66), "story": (1, 11, 3, .8), "shortcuts": (1, 2, 0, .7)}
guide_state, attempts = {}, []
for sub, (g, n_std, n_timed, acc) in PLAN.items():
    guide_state[sub] = {"read": bool(g), "check": bool(g), "reviewed": sub in ("three-statements", "ev-bridge")}
    pool = [x for x in Q.get(sub, []) if not x.get("walk")] or Q.get(sub, [])
    if not pool:
        continue
    for i in range(n_std + n_timed):
        x = pool[i % len(pool)]
        timed = i >= n_std
        right = R.random() < acc
        s = 1 if right else (.5 if R.random() < .4 else 0)
        day = -R.randint(1, 20)
        attempts.append({"t": tok(day, f"{R.randint(17, 22)}:{R.randint(0, 5)}{R.randint(0, 9)}"), "q": x["id"], "topic": x["topic"], "sub": sub,
                         "mode": "timed" if timed else R.choice(["flash", "flash", "daily"]),
                         "diff": "standard" if x.get("diff", "standard") == "basic" else x["diff"], "s": s, "sec": R.randint(25, 110), "sess": "demo"})
# a few attempts on each of the last six days so the streak and heat map show activity
for d in range(1, 7):
    sub = R.choice(list(PLAN)); x = R.choice([y for y in Q[sub] if not y.get("walk")])
    attempts.append({"t": tok(-d, "20:15"), "q": x["id"], "topic": x["topic"], "sub": sub, "mode": "timed", "diff": "standard", "s": 1, "sec": 62, "sess": "demo"})
with open(os.path.join(OUT, "attempts.jsonl"), "w") as f:
    for a in attempts:
        f.write(json.dumps(a, separators=(",", ":")) + "\n")
dump(os.path.join(OUT, "guide-state.json"), guide_state)
cards = {}
for a in attempts[:60]:
    if a["mode"] == "flash":
        cards[a["q"]] = {"ef": 2.5, "reps": 2, "interval": 6, "due": tok(R.randint(-2, 6)), "last": tok(-R.randint(1, 8))}
dump(os.path.join(OUT, "srs.json"), {"cards": cards})
dump(os.path.join(OUT, "mocks.json"), [
    {"id": "m1", "date": tok(-16), "partner": "Peer A", "topics": ["Accounting", "EV"], "score": 6, "notes": "Slow on the EV bridge; fixed the order of items.", "source": "manual"},
    {"id": "m2", "date": tok(-9), "partner": "Peer B", "topics": ["Valuation", "DCF"], "score": 7, "notes": "WACC inputs shaky.", "source": "manual"},
    {"id": "m3", "date": tok(-3), "partner": "Peer A", "topics": ["LBO", "Fit"], "score": 7, "notes": "Good story answer; returns math took too long.", "source": "manual"}])
P = lambda i, firm, prog, stage, dts: {"id": f"p{i}", "firm": firm, "program": prog, "stage": stage, "dates": dts, "added": tok(-20)}
dump(os.path.join(OUT, "pipeline.json"), {"items": [
    P(1, "Northwind Capital Partners", "Summer Analyst, M&A", "Networking", {}),
    P(2, "Harbor Ridge Securities", "Summer Analyst, Leveraged Finance", "Applied", {"applied": tok(-6), "deadline": tok(5)}),
    P(3, "Summit Lane & Co.", "Summer Analyst, Coverage", "Researching", {"deadline": tok(21)}),
    P(4, "Fairmont Peak Advisors", "Spring Insight Program", "Interviewing", {"applied": tok(-18), "interview": tok(4)}),
    P(5, "Cedar Point Bancorp", "Summer Analyst, Capital Markets", "Networking", {})]})
dump(os.path.join(OUT, "goals.json"), {"readyBy": tok(60), "weekly": [
    {"id": "g1", "sub": "returns", "level": 3, "created": tok(-3)}, {"id": "g2", "sub": "wacc", "level": 2, "created": tok(-3)}]})
dump(os.path.join(HERE, "data", "settings.json"), {"sidebarCollapsed": False})
dump(os.path.join(HERE, "data", "done.json"), {})
dump(os.path.join(HERE, "data", "network.json"), {"followups": [
    {"who": "Priya Raman", "note": "Send a thank-you note after last week's call", "due": tok(0), "added": tok(-1)},
    {"who": "Marcus Webb", "note": "Follow up on the intro email", "due": tok(2), "added": tok(-1)}], "notes": {}})
print("demo-data written:", len(attempts), "attempts,", len(rows), "contacts")
