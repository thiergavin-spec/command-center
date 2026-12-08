#!/usr/bin/env python3
"""Command Center app server (stdlib only). http://localhost:4747
Serves ./app, the merged dashboard data, and a small JSON/JSONL store under <root>/data.
Loopback only; Host/Origin checked; file names validated; writes are atomic; a dated backup of the
data folder is taken once per day. Nothing is ever deleted by this server."""
import json, os, re, shutil, subprocess, sys, tempfile, threading, time
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from cc_common import HERE, ROOT, DEMO, PORT, public_config

APP = os.path.join(ROOT, "app")
CONTENT = os.path.join(ROOT, "content")  # read-only, shipped with the repo: IB guides and question bank
DEMO_SRC = os.path.join(ROOT, "demo-data")
# CC_DATA/CC_PORT let tests run against a throwaway copy. Demo mode never touches real data: it works on .demo-run/.
DATA = os.environ.get("CC_DATA") or (os.path.join(ROOT, ".demo-run", "data") if DEMO else os.path.join(ROOT, "data"))
HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
ORIGINS = {f"http://{h}" for h in HOSTS}
TYPES = {".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".mjs": "application/javascript",
         ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
         ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".ttf": "font/ttf"}
REL = re.compile(r"^[a-z0-9][a-z0-9._-]{0,60}(/[a-z0-9][a-z0-9._-]{0,60}){0,3}\.(json|jsonl)$")
LOCK = threading.Lock()
BUILD = {"proc": None}
SEEN = {"t": 0.0}  # last time the open app polled /api/status?ui=1
MAX_PUT = 3_000_000


def data_path(rel, write=False):
    if not REL.match(rel) or rel.startswith("backups/"):
        return None
    base = DATA
    if rel.startswith(("ib-prep/guides/", "ib-prep/questions/")):  # shipped content, read-only
        if write:
            return None
        base = CONTENT
    p = os.path.realpath(os.path.join(base, rel))
    return p if p.startswith(os.path.realpath(base) + os.sep) else None


def atomic_write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        f.write(text)
    os.replace(tmp, path)


def daily_backup():
    day = datetime.now().strftime("%Y-%m-%d")
    dest = os.path.join(DATA, "backups", day)
    if os.path.exists(dest):
        return
    os.makedirs(dest)
    for name in os.listdir(DATA):
        if name == "backups":
            continue
        src = os.path.join(DATA, name)
        (shutil.copytree if os.path.isdir(src) else shutil.copy2)(src, os.path.join(dest, name))


def seed():
    os.makedirs(os.path.join(DATA, "ib-prep"), exist_ok=True)
    src = os.path.join(DEMO_SRC, "data")
    if DEMO and os.path.isdir(src) and not os.path.exists(os.path.join(DATA, "settings.json")):
        shutil.copytree(src, DATA, dirs_exist_ok=True)  # first demo run: copy the sample progress into .demo-run/


def build_running():
    p = BUILD["proc"]
    return p is not None and p.poll() is None


def dash():
    try:
        if DEMO:
            return json.load(open(os.path.join(DEMO_SRC, "dash.json")))
        s = open(os.path.join(ROOT, "data.js")).read()
        return json.loads(s[s.index("=") + 1:].strip().rstrip(";"))
    except Exception:
        return {}


class H(BaseHTTPRequestHandler):
    server_version = "CC/1.0"

    def log_message(self, *a):
        pass

    def send(self, code, body=b"", ctype="application/json", cache="no-store"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if ctype.startswith("text") or "javascript" in ctype or "json" in ctype else ""))
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def host_ok(self):
        return self.headers.get("Host", "") in HOSTS

    def do_GET(self):
        if not self.host_ok():
            return self.send(403, {"error": "bad host"})
        path = self.path.split("?")[0]
        if path == "/api/dash":
            return self.send(200, dash())
        if path == "/api/status":
            if "ui=1" in self.path:
                SEEN["t"] = time.time()
            try:
                state = {"ok": True, "finished": "demo"} if DEMO else json.load(open(os.path.join(ROOT, "logs", "state.json")))
            except Exception:
                state = {}
            return self.send(200, {"running": build_running(), "state": state, "seen_ago": (time.time() - SEEN["t"]) if SEEN["t"] else None})
        if path == "/api/config":
            return self.send(200, public_config())
        if path.startswith("/api/data/"):
            p = data_path(path[len("/api/data/"):])
            if not p or not os.path.isfile(p):
                return self.send(404, {"error": "missing"})
            return self.send(200, open(p, "rb").read(), "text/plain" if p.endswith("l") else "application/json")
        if path.startswith("/api/"):
            return self.send(404, {"error": "not found"})
        rel = "index.html" if path == "/" else path.lstrip("/")
        full = os.path.realpath(os.path.join(APP, rel))
        ext = os.path.splitext(full)[1]
        if not full.startswith(os.path.realpath(APP) + os.sep) or ext not in TYPES or not os.path.isfile(full):
            return self.send(404, {"error": "not found"})
        self.send(200, open(full, "rb").read(), TYPES[ext], "max-age=86400" if ext in (".woff2", ".ttf", ".png") else "no-store")

    def body(self, cap):
        n = int(self.headers.get("Content-Length", "0") or 0)
        if n > cap:
            self.send(413, {"error": "too large"})
            return None
        return self.rfile.read(n)

    def guard(self):
        if not self.host_ok() or self.headers.get("Origin", "") not in ORIGINS:
            self.send(403, {"error": "bad origin"})
            return False
        if "application/json" not in self.headers.get("Content-Type", ""):
            self.send(415, {"error": "json only"})
            return False
        return True

    def do_PUT(self):
        if not self.guard() or not self.path.startswith("/api/data/"):
            return
        p = data_path(self.path.split("?")[0][len("/api/data/"):], write=True)
        if not p or not p.endswith(".json"):
            return self.send(400, {"error": "invalid name"})
        raw = self.body(MAX_PUT)
        if raw is None:
            return
        try:
            text = json.dumps(json.loads(raw), indent=1)
        except Exception:
            return self.send(400, {"error": "bad json"})
        with LOCK:
            daily_backup()
            atomic_write(p, text)
        self.send(200, {"ok": True})

    def do_POST(self):
        if not self.guard():
            return
        path = self.path.split("?")[0]
        if path.startswith("/api/append/"):
            p = data_path(path[len("/api/append/"):], write=True)
            raw = self.body(20_000)
            if not p or not p.endswith(".jsonl") or raw is None:
                return self.send(400, {"error": "invalid"})
            try:
                line = json.dumps(json.loads(raw), separators=(",", ":"))
            except Exception:
                return self.send(400, {"error": "bad json"})
            with LOCK:
                daily_backup()
                os.makedirs(os.path.dirname(p), exist_ok=True)
                with open(p, "a") as f:
                    f.write(line + "\n")
            return self.send(200, {"ok": True})
        if path == "/api/refresh":
            if DEMO:
                return self.send(200, {"started": False, "running": False, "demo": True})
            with LOCK:
                if build_running():
                    return self.send(200, {"started": False, "running": True})
                BUILD["proc"] = subprocess.Popen(["/bin/bash", os.path.join(HERE, "build.sh")], cwd=ROOT, stdout=subprocess.DEVNULL,
                                                 stderr=subprocess.DEVNULL, start_new_session=True)
            return self.send(200, {"started": True, "running": True})
        if path == "/api/ai-grade":
            if DEMO:
                return self.send(200, {"feedback": "Demo mode: AI grading is switched off. Outside demo mode this sends your answer to `claude -p --model haiku` on your own machine."})
            raw = self.body(20_000)
            try:
                b = json.loads(raw or b"{}")
                q, rub, ans = str(b["question"])[:2000], str(b.get("rubric", ""))[:3000], str(b["answer"])[:4000]
            except Exception:
                return self.send(400, {"error": "invalid"})
            prompt = ("You are grading an investment banking interview answer. "
                      "Be concise: a score out of 10, what was correct, what was missing or wrong versus the rubric, and one sentence of advice. "
                      "Do not use any tools.\n\nQUESTION:\n" + q + "\n\nRUBRIC / MODEL ANSWER:\n" + rub + "\n\nCANDIDATE ANSWER:\n" + ans)
            try:
                r = subprocess.run(["/bin/bash", "-lc", 'exec claude -p --model haiku --output-format text "$0"', prompt],
                                   capture_output=True, text=True, timeout=120, cwd=tempfile.gettempdir())
                out = r.stdout.strip()
                if r.returncode != 0 or not out:
                    return self.send(502, {"error": (r.stderr or "grader failed").strip()[:300]})
                return self.send(200, {"feedback": out})
            except Exception as e:
                return self.send(502, {"error": str(e)[:300]})
        self.send(404, {"error": "not found"})


if __name__ == "__main__":
    seed()
    daily_backup()
    class Server(ThreadingHTTPServer):
        request_queue_size = 128  # the IB Prep tab opens ~20 connections at once

    srv = Server(("127.0.0.1", PORT), H)
    srv.serve_forever()
