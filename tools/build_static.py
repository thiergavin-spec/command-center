#!/usr/bin/env python3
"""Build the static demo (site/) for GitHub Pages: the same front end, running on the fictional demo-data/.
No server, no network calls, no Claude. Progress you make in the demo is kept in this browser's localStorage.
Usage: python3 tools/build_static.py [--repo-url https://github.com/you/command-center] [--out site]"""
import argparse, json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--repo-url", default="")
ap.add_argument("--out", default="site")
args = ap.parse_args()
OUT = os.path.join(ROOT, args.out)

if os.path.isdir(OUT):
    shutil.rmtree(OUT)  # only ever the generated, gitignored output folder
shutil.copytree(os.path.join(ROOT, "app"), OUT)

# page: flag the front end as static before the module script runs
html = open(os.path.join(OUT, "index.html")).read()
html = html.replace('<script type="module" src="js/main.js"></script>', '<script>window.CC_STATIC = true;</script>\n<script type="module" src="js/main.js"></script>')
html = html.replace("<title>Command Center</title>", "<title>Command Center (demo)</title>")
open(os.path.join(OUT, "index.html"), "w").write(html)

# demo/: config, dashboard snapshot, sample progress, and the shipped IB content
D = os.path.join(OUT, "demo")
shutil.copytree(os.path.join(ROOT, "demo-data", "data"), os.path.join(D, "data"))
for sub in ("guides", "questions"):
    shutil.copytree(os.path.join(ROOT, "content", "ib-prep", sub), os.path.join(D, "data", "ib-prep", sub))
shutil.copy(os.path.join(ROOT, "demo-data", "dash.json"), os.path.join(D, "dash.json"))
cfg = json.load(open(os.path.join(ROOT, "demo-data", "config.public.json")))
if args.repo_url:
    cfg["repo_url"] = args.repo_url.rstrip("/")
json.dump(cfg, open(os.path.join(D, "config.json"), "w"), indent=1)
open(os.path.join(OUT, ".nojekyll"), "w").close()

# safety net: the published folder must not contain anything personal-looking
bad = []
for dp, _, fs in os.walk(OUT):
    for f in fs:
        p = os.path.join(dp, f)
        if f.endswith((".png", ".woff2", ".ttf", ".ico")):
            continue
        t = open(p, errors="ignore").read()
        if re.search(r"https?://[^\s\"']*(basic\.ics|calendar/ical|private-[0-9a-f]{16})", t):
            bad.append(p)
if bad:
    raise SystemExit("refusing to publish, calendar-feed-like URL in: " + ", ".join(bad))
n = sum(len(fs) for _, _, fs in os.walk(OUT))
print(f"static demo built in {OUT}: {n} files")
