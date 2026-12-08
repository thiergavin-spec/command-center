import { $, el, icon, api, toast, resetStagger, initGlow, registerAction, actions, RM, pad, ago, CFG } from "./lib.js";
import { setReadyBy } from "./ib/topics.js";
import { initCmdk, openCmdk } from "./cmdk.js";

const TABS = [
  { id: "today", label: "Today", icon: "today", hue: 205, mod: () => import("./tabs/today.js") },
  { id: "markets", label: "Markets", icon: "markets", hue: 160, mod: () => import("./tabs/markets.js") },
  { id: "school", label: "School", icon: "school", hue: 285, mod: () => import("./tabs/school.js") },
  { id: "ib", label: "IB Prep", icon: "ib", hue: 75, mod: () => import("./tabs/ib.js") },
  { id: "network", label: "Network", icon: "network", hue: 8, mod: () => import("./tabs/network.js") }
];
const ctx = { D: {}, settings: {}, status: {}, tab: "today", path: [], TABS };
export const app = ctx;
ctx.go = hash => { if (location.hash === hash) route(); else location.hash = hash; };
ctx.saveSettings = () => api.put("settings.json", ctx.settings).catch(() => toast("Could not save settings"));
ctx.reload = async () => { ctx.D = await api.dash(); ctx.status = await api.status(true); renderSyncStatus(); };
ctx.rerender = () => route({ keepScroll: true });

function buildShell() {
  const aur = $("#aurora");
  TABS.forEach(t => { const a = el("div", "aur"); a.dataset.t = t.id; a.style.setProperty("--bh", t.hue); ["b1", "b2", "b3"].forEach(b => a.append(el("div", "blob " + b))); aur.append(a); });
  const nav = $("nav"); nav.append(el("div", "pill", null, { id: "pill" }));
  TABS.forEach((t, i) => {
    const b = el("button", "nav"); b.type = "button"; b.dataset.t = t.id; b.title = t.label + " (⌘" + (i + 1) + ")";
    b.append(icon(t.icon), el("span", "lab", t.label), el("kbd", null, "⌘" + (i + 1))); b.onclick = () => ctx.go("#/" + t.id); nav.append(b);
  });
  $("#collapse-ic").append(icon("sidebar"));
  $("#sync").onclick = () => refresh();
  $("#collapse").onclick = toggleSidebar;
}

function setActive(id) {
  const i = TABS.findIndex(t => t.id === id);
  document.body.dataset.tab = id;
  document.querySelectorAll(".nav").forEach(b => b.classList.toggle("active", b.dataset.t === id));
  document.querySelectorAll(".aur").forEach(a => a.classList.toggle("on", a.dataset.t === id));
  const pill = $("#pill"); if (!pill.dataset.placed) { pill.style.transition = "none"; pill.style.transform = `translateY(${i * 44}px)`; void pill.offsetWidth; pill.style.transition = ""; pill.dataset.placed = "1"; } else pill.style.transform = `translateY(${i * 44}px)`;
}

let navToken = 0;
async function route(opts = {}) {
  const parts = (location.hash.replace(/^#\/?/, "") || "today").split("/");
  const tab = TABS.find(t => t.id === parts[0]) || TABS[0];
  const token = ++navToken, main = $("#main"), prevTab = ctx.tab, scroll = main.scrollTop;
  ctx.tab = tab.id; ctx.path = parts.slice(1);
  let mod, data = null;
  try { mod = await tab.mod(); data = mod.load ? await mod.load(ctx) : null; } catch (e) { console.error(e); toast("Could not open " + tab.label); return; }
  if (token !== navToken) return;
  const paint = () => {
    resetStagger(); const page = el("div", "page"); main.replaceChildren(page);
    try { mod.render(page, ctx, data); } catch (e) { console.error(e); page.append(el("div", "emptys", "Something went wrong rendering this tab.")); }
    main.scrollTop = opts.keepScroll || prevTab === tab.id ? scroll : 0; setActive(tab.id); document.title = tab.label + " · Command Center";
  };
  if (document.startViewTransition && !RM && !opts.keepScroll && !opts.first) document.startViewTransition(paint); else paint();
}

// ---- sync / refresh ----
function renderSyncStatus() {
  const s = ctx.status.state || {}, gen = ctx.D.generated_at ? new Date(ctx.D.generated_at) : null, running = ctx.status.running;
  const bad = !gen || Date.now() - gen > 26 * 3600e3 || (s.date && !s.ok) || (ctx.D.sources || []).some(x => !x.ok);
  const d = $("#sync .dot"); d.className = "dot" + (running ? " spin" : bad ? " bad" : "");
  $("#sync .txt").textContent = running ? "Refreshing…" : gen ? (bad ? "Needs attention · " : "Synced · ") + pad(gen.getHours()) + ":" + pad(gen.getMinutes()) : "No data yet";
  $("#sync").title = gen ? "Last updated " + ago(gen) + ". Click to refresh." : "Click to refresh";
}
async function refresh() {
  try { const r = await api.post("/api/refresh"); toast(r.started ? "Refreshing markets and brief…" : "Already refreshing"); } catch { toast("Could not start refresh"); return; }
  ctx.status = { running: true, state: ctx.status.state }; renderSyncStatus();
  const t = setInterval(async () => {
    const s = await api.status(); if (s.running) return; clearInterval(t);
    await ctx.reload(); route({ keepScroll: true }); toast(s.state && s.state.ok ? "Up to date" : "Refreshed with some sources missing");
  }, 4000);
}
registerAction({ id: "refresh", label: "Refresh markets and brief", hint: "Action", icon: "refresh", run: refresh });
registerAction({ id: "toggle-sidebar", label: "Toggle sidebar", hint: "⌘\\", icon: "sidebar", run: () => toggleSidebar() });

function toggleSidebar() {
  document.body.classList.toggle("sb-collapsed"); ctx.settings.sidebarCollapsed = document.body.classList.contains("sb-collapsed"); ctx.saveSettings();
}

addEventListener("keydown", e => {
  const mod = e.metaKey || e.ctrlKey; if (!mod) return;
  if (e.key === "k") { e.preventDefault(); openCmdk(); }
  else if (e.key === "\\") { e.preventDefault(); toggleSidebar(); }
  else if (/^[1-5]$/.test(e.key) && !e.shiftKey && !e.altKey) { e.preventDefault(); ctx.go("#/" + TABS[+e.key - 1].id); }
});
addEventListener("hashchange", () => route());
document.addEventListener("visibilitychange", async () => { // reopened laptop / refocused app: pick up a newer build without a manual refresh
  if (document.visibilityState !== "visible") return;
  const old = ctx.D.generated_at; await ctx.reload(); if (ctx.D.generated_at !== old) route({ keepScroll: true });
});

(async function init() {
  if (/[?&]still\b/.test(location.search)) document.documentElement.classList.add("still");
  initGlow(); buildShell();
  TABS.forEach((t, i) => registerAction({ id: "go-" + t.id, label: "Go to " + t.label, hint: "⌘" + (i + 1), icon: t.icon, run: () => ctx.go("#/" + t.id) }));
  initCmdk();
  ctx.config = await api.config(); Object.assign(CFG, { repo_url: ctx.config.repo_url || "", demo: !!ctx.config.demo_mode || CFG.demo });
  setReadyBy(ctx.config.ib_prep && ctx.config.ib_prep.ready_by);
  if (CFG.demo) { const b = el("div", "demo-badge", "Demo mode · sample data"); document.querySelector(".brand").after(b); }
  ctx.settings = await api.get("settings.json", {});
  if (ctx.settings.sidebarCollapsed) document.body.classList.add("sb-collapsed");
  await ctx.reload();
  await Promise.all(TABS.map(t => t.mod().then(m => m.register && m.register(ctx)).catch(() => {}))); // lets tabs add their command-bar actions
  await route({ first: true });
  setInterval(async () => { // heartbeat: tells the server the app is open; picks up builds that finished in the background
    const s = await api.status(true), was = ctx.status.state && ctx.status.state.finished, now = s.state && s.state.finished;
    if (now && now !== was && !s.running) { ctx.status = s; await ctx.reload(); route({ keepScroll: true }); toast("Dashboard updated"); }
    else if (s.running !== ctx.status.running) { ctx.status = s; renderSyncStatus(); }
  }, 30000);
})();
