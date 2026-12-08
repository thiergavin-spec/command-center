// Shared helpers. All dynamic text goes through textContent (never innerHTML) except trusted icon paths.
export const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, cls, text, attrs) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
export const kids = (p, ...c) => { c.flat().forEach(x => x != null && p.append(x)); return p; };

const IC = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  markets: '<path d="M3 17l5-5 4 4 8-9"/><path d="M15 7h5v5"/>',
  school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/>',
  ib: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  network: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c1.8.8 3 2.7 3 5.6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
  news: '<path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM18 8h2v10a2 2 0 0 1-2 2"/><path d="M8 8h6M8 12h6M8 16h4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', cup: '<path d="M5 8h11v6a5 5 0 0 1-5 5 5 5 0 0 1-6-5zM16 9h2a2.5 2.5 0 0 1 0 5h-2M8 3v2M12 3v2"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h13"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
  flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2 0-3-1-5 1-8z"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', inbox: '<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>'
};
export function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = IC[name] || ""; return s;
}

// ---- data API ----
const J = { "Content-Type": "application/json" };
// Demo data stores moments as relative tokens ("@-2d 09:30" = two days ago, 09:30; "@+3d" = a date three days ahead) so the
// bundled sample always looks current. Real data never contains these tokens.
export function materialize(text, now = new Date()) {
  return text.replace(/"@([+-]\d+)d(?: (\d\d):(\d\d))?"/g, (_, off, hh, mm) => {
    const d = new Date(now); d.setDate(d.getDate() + parseInt(off, 10));
    if (hh == null) return JSON.stringify(d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()));
    d.setHours(+hh, +mm, 0, 0); return JSON.stringify(d.toISOString());
  });
}
// Static mode (GitHub Pages demo): no server. Reads come from ./demo/, writes stay in this browser's localStorage.
const STATIC = !!window.CC_STATIC, LSP = "cc-demo:";
const ls = { get: k => { try { return localStorage.getItem(LSP + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(LSP + k, v); } catch { /* private mode */ } } };
// IB Prep loads ~20 files at once; a dropped connection is retried instead of silently showing an empty guide.
async function getRetry(url) {
  for (let i = 0; ; i++) { try { return await fetch(url); } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 120 * (i + 1))); } }
}
async function readText(path) {
  if (STATIC) { const v = ls.get(path); if (v != null) return v; const r = await getRetry("demo/data/" + path); return r.ok ? materialize(await r.text()) : null; }
  const r = await getRetry("/api/data/" + path); return r.ok ? materialize(await r.text()) : null;
}
export const api = {
  async config() { try { const r = await fetch(STATIC ? "demo/config.json" : "/api/config"); return r.ok ? await r.json() : {}; } catch { return {}; } },
  async dash() { const r = await fetch(STATIC ? "demo/dash.json" : "/api/dash"); return r.ok ? JSON.parse(materialize(await r.text())) : {}; },
  async status(ui) {
    if (STATIC) return { running: false, state: { ok: true, finished: "static" }, seen_ago: 0, demo: true };
    const r = await fetch("/api/status" + (ui ? "?ui=1" : "")); return r.ok ? r.json() : {};
  },
  async get(path, dflt) { try { const t = await readText(path); return t == null ? dflt : JSON.parse(t); } catch { return dflt; } },
  async text(path) { try { return (await readText(path)) || ""; } catch { return ""; } },
  async put(path, obj) {
    if (STATIC) { ls.set(path, JSON.stringify(obj)); return; }
    const r = await fetch("/api/data/" + path, { method: "PUT", headers: J, body: JSON.stringify(obj) }); if (!r.ok) throw new Error("save failed");
  },
  async append(path, obj) {
    if (STATIC) { ls.set(path, ((await readText(path)) || "") + JSON.stringify(obj) + "\n"); return; }
    const r = await fetch("/api/append/" + path, { method: "POST", headers: J, body: JSON.stringify(obj) }); if (!r.ok) throw new Error("save failed");
  },
  async post(path, body) {
    if (STATIC) return path === "/api/ai-grade" ? { feedback: "AI grading is disabled in the static demo. Locally it runs `claude -p` on your machine." } : { started: false, running: false };
    const r = await fetch(path, { method: "POST", headers: J, body: JSON.stringify(body || {}) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status); return r.json();
  }
};
// "Report an incorrect answer" opens the repo's issue form with the question id and topic filled in (nothing personal).
export const CFG = { repo_url: "", demo: STATIC };
export function reportLink(q, cls) {
  const base = (CFG.repo_url || "").replace(/\/$/, ""); if (!base) return el("span");
  const u = base + "/issues/new?template=incorrect-answer.yml" + (q.id ? "&title=" + encodeURIComponent("Incorrect answer: " + q.id) : "") + "&question_id=" + encodeURIComponent(q.id || "") + "&topic=" + encodeURIComponent(q.sub || "");
  const a = el("a", cls || "small faint", "Report an incorrect answer"); a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; return a;
}

// ---- dates ----
export const pad = n => (n < 10 ? "0" : "") + n;
export const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const sameDay = (a, b) => ymd(a) === ymd(b);
export const fmtTime = d => pad(d.getHours()) + ":" + pad(d.getMinutes());
export const fmtDay = d => d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
export const dayDiff = (d, now = new Date()) => Math.round((new Date(+d).setHours(0, 0, 0, 0) - new Date(+now).setHours(0, 0, 0, 0)) / 864e5);
export const rel = n => n < 0 ? Math.abs(n) + "d overdue" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + "d";
export function ago(d) { const m = Math.round((Date.now() - d) / 6e4); return m < 1 ? "just now" : m < 60 ? m + "m ago" : m < 1440 ? Math.round(m / 60) + "h ago" : Math.round(m / 1440) + "d ago"; }
export function safeUrl(u) { return /^https?:\/\//.test(u || "") ? u : ""; }
export function link(text, url, cls) { const u = safeUrl(url); if (!u) return el("span", cls, text); const a = el("a", cls, text); a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; }

// ---- UI atoms ----
let stagger = 0;
export const resetStagger = () => { stagger = 0; };
export function panel(parent, { title, icon: ic, meta, span = "c12", flush = false, lift = false, start = false }) {
  const p = el("section", "panel " + span + (lift ? " lift" : "")); if (start) p.style.alignSelf = "start"; p.style.setProperty("--i", stagger++);
  if (title) { const h = el("div", "ph"); if (ic) h.append(icon(ic)); h.append(el("h2", "ptitle", title)); if (meta) h.append(el("span", "meta", meta)); p.append(h); }
  const body = el("div", "pb" + (flush ? " flush" : "")); p.append(body); parent.append(p); return { root: p, body };
}
export function empty(parent, ic, line, label, onClick) {
  const d = el("div", "emptys"); d.append(icon(ic), el("div", null, line));
  if (label) { const b = el("button", "btn primary sm", label); b.type = "button"; b.onclick = onClick; d.append(b); }
  parent.append(d); return d;
}
export function btn(label, onClick, cls = "", ic) { const b = el("button", "btn " + cls); b.type = "button"; if (ic) b.append(icon(ic)); b.append(document.createTextNode(label)); b.onclick = onClick; return b; }
export function chip(text, cls = "") { return el("span", "chip " + cls, text); }

export function toast(msg) {
  const box = $("#toasts"), t = el("div", "toast", msg); box.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 260); }, 2400);
}
export function countUp(node, to, dp = 0, suffix = "", prefix = "") {
  const f = v => prefix + v.toLocaleString(undefined, { minimumFractionDigits: dp, maximumFractionDigits: dp }) + suffix;
  if (RM || document.documentElement.classList.contains("still") || !isFinite(to)) { node.textContent = f(to); return; }
  const t0 = performance.now(), dur = 750;
  (function step(t) { const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); node.textContent = f(to * e); if (p < 1) requestAnimationFrame(step); })(t0);
}
export function spark(hist, up, w = 72, h = 22) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"); s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.setAttribute("width", w); s.setAttribute("height", h);
  if (!hist || hist.length < 2) return s;
  const mn = Math.min(...hist), mx = Math.max(...hist), rg = mx - mn || 1;
  const pts = hist.map((v, i) => (i * w / (hist.length - 1)).toFixed(1) + "," + (h - 3 - (v - mn) / rg * (h - 6)).toFixed(1)).join(" ");
  const pl = document.createElementNS(ns, "polyline"); pl.setAttribute("points", pts); pl.setAttribute("fill", "none"); pl.setAttribute("stroke", up ? "#4fe3a8" : "#ff7a85");
  pl.setAttribute("stroke-width", "1.6"); pl.setAttribute("stroke-linecap", "round"); pl.setAttribute("stroke-linejoin", "round"); s.append(pl); return s;
}
export function ring(frac, size = 56, stroke = 4, label) {
  const ns = "http://www.w3.org/2000/svg", C = 2 * Math.PI * (size / 2 - stroke), s = document.createElementNS(ns, "svg");
  s.setAttribute("viewBox", `0 0 ${size} ${size}`); s.setAttribute("width", size); s.setAttribute("height", size);
  [["rgba(255,255,255,.08)", 0], ["var(--accent)", C * (1 - Math.max(0, Math.min(1, frac)))]].forEach(([c, off]) => {
    const k = document.createElementNS(ns, "circle"); k.setAttribute("cx", size / 2); k.setAttribute("cy", size / 2); k.setAttribute("r", size / 2 - stroke); k.setAttribute("fill", "none");
    k.setAttribute("stroke", c); k.setAttribute("stroke-width", stroke); k.setAttribute("stroke-linecap", "round"); k.setAttribute("stroke-dasharray", C); k.setAttribute("stroke-dashoffset", off);
    k.setAttribute("transform", `rotate(-90 ${size / 2} ${size / 2})`); if (c.startsWith("var")) k.style.transition = "stroke-dashoffset .9s var(--spring)"; s.append(k);
  });
  return s;
}

// cursor-follow glow: set --mx/--my on the hovered panel (event delegation, one listener)
export function initGlow() {
  let raf = 0;
  document.addEventListener("pointermove", e => {
    const p = e.target.closest && e.target.closest(".panel"); if (!p || raf) return;
    raf = requestAnimationFrame(() => { raf = 0; const r = p.getBoundingClientRect(); p.style.setProperty("--mx", (e.clientX - r.left) + "px"); p.style.setProperty("--my", (e.clientY - r.top) + "px"); });
  }, { passive: true });
}

// ---- action registry (command bar) ----
export const actions = [];
export function registerAction(a) { const i = actions.findIndex(x => x.id === a.id); if (i >= 0) actions[i] = a; else actions.push(a); }
