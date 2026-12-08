"""Shared paths and config for the Command Center scripts.

ROOT is the folder that holds config.json, data/, logs/, deadlines.md and outreach-tracker.csv.
By default it is the repository folder; set CC_ROOT to keep your personal files elsewhere."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.realpath(os.environ.get("CC_ROOT") or os.path.dirname(HERE))


def load_config():
    """config.json if present, otherwise config.example.json (so a fresh clone still runs)."""
    for name in ("config.json", "config.example.json"):
        try:
            with open(os.path.join(ROOT, name)) as f:
                return json.load(f)
        except Exception:
            continue
    return {}


CFG = load_config()
DEMO = os.environ.get("CC_DEMO") == "1" or bool(CFG.get("demo_mode"))
TZNAME = CFG.get("timezone") or "America/New_York"
PORT = int(os.environ.get("CC_PORT") or CFG.get("port") or 4747)


def public_config():
    """The subset of config.json the browser may see. Never includes calendar URLs or IDs."""
    if DEMO:  # demo mode shows the fictional profile, never the real config.json values
        try:
            demo = json.load(open(os.path.join(ROOT, "demo-data", "config.public.json")))
        except Exception:
            demo = {}
        demo["repo_url"] = CFG.get("repo_url") or demo.get("repo_url", "")
        demo["demo_mode"] = True
        return demo
    ib = CFG.get("ib_prep") or {}
    return {"profile": {"name": (CFG.get("profile") or {}).get("name", "")},
            "weather": CFG.get("weather") or {}, "ib_prep": {"ready_by": ib.get("ready_by", "")},
            "repo_url": CFG.get("repo_url", ""), "demo_mode": DEMO}
