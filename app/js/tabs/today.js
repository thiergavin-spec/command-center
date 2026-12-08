import { el, kids, panel, empty, btn, chip, link, countUp, ring, fmtTime, fmtDay, dayDiff, rel, pad, sameDay, registerAction } from "../lib.js";
import { eventsOn, deadlineItems, loadDone, isDone } from "../data.js";
import { quoteRow } from "../quote.js";

export async function load() { await loadDone(); return null; }

export function render(root, ctx) {
  const D = ctx.D, AI = D.ai || {}, now = new Date(), h = now.getHours();
  const hero = el("section", "hero"); root.append(hero);
  const left = el("div"); hero.append(left);
  left.append(el("div", "eyebrow", now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" })));
  const hello = el("h1", "hello"); hello.append(document.createTextNode((h < 12 ? "Good morning, " : h < 18 ? "Good afternoon, " : "Good evening, ")), el("em", null, (ctx.config.profile || {}).name || ""));
  left.append(hello);
  const meta = el("div", "row wrap mt16"); left.append(meta);
  const W = ctx.config.weather || {}, wx = el("span", "chip", (W.city || "") + " …"); meta.append(wx);
  if (ctx.config.demo_mode || !W.city || W.lat == null || W.lon == null) { if (ctx.config.demo_mode) wx.textContent = (W.city || "Sample City") + " 68°F · H 72 / L 59 · sample"; else wx.remove(); }
  else { // weather: Open-Meteo (free, no key). Sends only the coordinates from your own config.json.
    const f = W.unit === "celsius" ? "celsius" : "fahrenheit", u = f === "celsius" ? "°C" : "°F";
    fetch("https://api.open-meteo.com/v1/forecast?latitude=" + encodeURIComponent(W.lat) + "&longitude=" + encodeURIComponent(W.lon) + "&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&temperature_unit=" + f + "&timezone=auto&forecast_days=1")
      .then(r => r.json()).then(j => { wx.textContent = W.city + " " + Math.round(j.current.temperature_2m) + u + " · H " + Math.round(j.daily.temperature_2m_max[0]) + " / L " + Math.round(j.daily.temperature_2m_min[0]); }).catch(() => wx.remove());
  }
  const O = D.outreach || {}, goal = D.weekly_goal || 5, n = O.week_count || 0;
  const rg = el("div", "heroring"); rg.append(ring(n / goal, 64, 5)); const tx = el("div"), big = el("div", "num big"); countUp(big, n, 0, "/" + goal);
  tx.append(big, el("div", "faint", "outreach this week")); rg.append(tx); hero.append(rg);

  const g = el("div", "grid"); root.append(g);

  // priorities
  const pr = panel(g, { title: "Priorities", icon: "flag", span: "c7" }), pri = (D.priorities || []).slice(0, 3);
  if (!pri.length) empty(pr.body, "check", "Nothing is pressing today.", "Open School", () => ctx.go("#/school"));
  pri.forEach((p, i) => {
    const row = el("div", "prow"), d = /^\d{4}-\d\d-\d\d/.test(p.due || "") ? new Date(p.due) : null;
    row.append(el("span", "num pix", "0" + (i + 1)));
    const m = el("div", "grow"); m.append(el("div", "ptitle2", p.title || ""), el("div", "muted", p.why || "")); row.append(m);
    if (d && !isNaN(d)) { const dd = dayDiff(d), c = chip(rel(dd) + (dd === 0 ? " · " + fmtTime(d) : ""), dd <= 0 ? "warn" : ""); row.append(c); }
    pr.body.append(row);
  });

  // timeline
  const tl = panel(g, { title: "Today", icon: "clock", span: "c5", meta: fmtDay(now) }), evs = eventsOn(D, now);
  if (!evs.length) empty(tl.body, "cal", "No events on the calendar today.");
  evs.forEach(e => { const r = el("div", "li"); r.append(el("span", "num muted tm", e.all ? "All day" : fmtTime(e.s)), el("span", "grow", e.t)); if (e.cal) r.append(chip(e.cal.replace(/\s*\(.*\)/, ""))); tl.body.append(r); });
  const due = deadlineItems(D).filter(x => !isDone(x.key) && sameDay(x.d, now));
  if (due.length) { tl.body.append(el("div", "eyebrow mt16", "Due today")); due.forEach(x => { const r = el("div", "li"); r.append(el("span", "num warn tm", x.allday ? "All day" : fmtTime(x.d)), el("span", "grow", x.title), chip(x.course.replace(/\s+Section\s+\d+$/i, ""))); tl.body.append(r); }); }

  // brief
  const br = panel(g, { title: "Morning brief", icon: "news", span: "c8", meta: AI.generated_for || "" });
  (AI.stories || []).forEach(s => {
    const d = el("div", "story"); d.append(el("div", "sh", s.headline || "")); const p = el("p", "muted", (s.why || "") + " "); if (s.url) p.append(link("↗ " + (s.source || "source"), s.url)); d.append(p); br.body.append(d);
  });
  if (!(AI.stories || []).length) empty(br.body, "news", "No verified stories yet this morning.", "Refresh", () => document.getElementById("sync").click());
  if (AI.deal) { const b = el("div", "inset mt16"); b.append(el("div", "eyebrow", "Deal of the day"), el("div", null, AI.deal.headline || ""), el("div", "muted", (AI.deal.why || "") + " ")); if (AI.deal.url) b.lastChild.append(link("↗ " + (AI.deal.source || "source"), AI.deal.url)); br.body.append(b); }
  if (AI.talking_point) { const b = el("div", "inset mt8"); b.append(el("div", "eyebrow", "Talking point"), el("div", null, AI.talking_point)); br.body.append(b); }

  // right column: markets glance + daily technical
  const col = el("div", "c4 stack"); g.append(col);
  const mk = panel(col, { title: "Markets", icon: "markets", span: "", meta: "open tab ›" }); mk.root.classList.add("lift"); mk.root.style.cursor = "pointer"; mk.root.onclick = () => ctx.go("#/markets");
  const want = ["^GSPC", "^IXIC", "^TNX", "^VIX"], ms = (D.market || []).filter(m => want.includes(m.symbol));
  if (!ms.length) empty(mk.body, "chart", "No market data yet.", "Refresh", e => { e.stopPropagation(); document.getElementById("sync").click(); });
  ms.forEach(m => mk.body.append(quoteRow(m, { compact: true })));
  const dt = panel(col, { title: "Daily technical", icon: "bolt", span: "" });
  import("../ib/daily.js").then(m => m.renderDaily(dt.body, ctx)).catch(() => empty(dt.body, "ib", "Open IB Prep to start your first drill.", "Open IB Prep", () => ctx.go("#/ib")));
}

