#!/usr/bin/env python3
"""Write rules.json for the tab-grouper extension from config.json ("tab_groups"). Falls back to config.example.json."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.realpath(os.environ.get("CC_ROOT") or os.path.join(HERE, "..", ".."))
COLORS = {"grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange"}
cfg = {}
for name in ("config.json", "config.example.json"):
    try:
        cfg = json.load(open(os.path.join(ROOT, name)))
        break
    except Exception:
        pass
rules = [{"name": str(g["name"]), "color": g.get("color") if g.get("color") in COLORS else "grey", "match": [str(m) for m in g.get("match", []) if m]}
         for g in cfg.get("tab_groups", []) if g.get("name")]
json.dump(rules, open(os.path.join(HERE, "rules.json"), "w"), indent=2)
print(f"rules.json: {len(rules)} groups")
