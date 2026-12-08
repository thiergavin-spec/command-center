import { el, panel, empty, link, chip, spark, countUp, registerAction, ago } from "../lib.js";
import { quoteRow, quoteTile } from "../quote.js";

export function render(root, ctx) {
  const D = ctx.D, AI = D.ai || {}, gen = D.generated_at ? new Date(D.generated_at) : null;
  const h = el("div", "page-h"); const t = el("div"); t.append(el("div", "eyebrow", gen ? "Updated " + ago(gen) : "No data yet"), el("h1", null, "Markets")); h.append(t);
  const rb = el("button", "btn primary", "Refresh"); rb.type = "button"; rb.onclick = () => document.getElementById("sync").click(); h.append(rb); root.append(h);
  const g = el("div", "grid"); root.append(g);

  const idx = panel(g, { title: "Markets", icon: "markets", span: "c8", meta: "5-day trend" });
  if (!(D.market || []).length) empty(idx.body, "chart", "Market data has not loaded yet.", "Refresh now", () => rb.click());
  const qg = el("div", "qgrid"); (D.market || []).forEach(m => qg.append(quoteTile(m))); if (qg.children.length) idx.body.append(qg);

  const side = el("div", "c4 stack"); g.append(side);
  const wl = panel(side, { title: "Watchlist", icon: "target", span: "" });
  if (!(D.watchlist || []).length) empty(wl.body, "target", "No tickers on the watchlist.");
  (D.watchlist || []).forEach(m => wl.body.append(quoteRow(m, { compact: true })));
  wl.body.append(el("div", "faint small mt8", "Tickers come from config.json → watchlist."));

  const ec = panel(side, { title: "Economic calendar", icon: "cal", span: "" });
  if (!(AI.econ_calendar || []).length) empty(ec.body, "cal", "Nothing verified for today.");
  (AI.econ_calendar || []).forEach(e => { const r = el("div", "li"); r.append(el("span", "num muted tm", e.time || ""), el("span", "grow", (e.event || "") + (e.note ? " — " + e.note : ""))); if (e.url) r.append(link("↗", e.url)); ec.body.append(r); });

  const br = panel(g, { title: "Market brief", icon: "news", span: "c8", meta: AI.generated_for || "" });
  (AI.stories || []).forEach(s => { const d = el("div", "story"); d.append(el("div", "sh", s.headline || "")); const p = el("p", "muted", (s.why || "") + " "); if (s.url) p.append(link("↗ " + (s.source || "source"), s.url)); d.append(p); br.body.append(d); });
  if (!(AI.stories || []).length) empty(br.body, "news", "No verified stories yet.");
  if (AI.deal) { const b = el("div", "inset mt16"); b.append(el("div", "eyebrow", "Deal of the day"), el("div", null, AI.deal.headline || ""), el("div", "muted", (AI.deal.why || "") + " ")); if (AI.deal.url) b.lastChild.append(link("↗ " + (AI.deal.source || "source"), AI.deal.url)); br.body.append(b); }

  const side2 = el("div", "c4 stack"); g.append(side2);
  if (AI.talking_point) { const tp = panel(side2, { title: "Talking point", icon: "mic", span: "" }); tp.body.append(el("p", "tp", AI.talking_point)); }
  if (AI.wsj_pick) { const w = panel(side2, { title: "WSJ write-up pick", icon: "edit", span: "" }); w.body.append(el("div", null, AI.wsj_pick.title || ""), el("p", "muted", (AI.wsj_pick.why || "") + " ")); if (AI.wsj_pick.url) w.body.lastChild.append(link("↗ Open", AI.wsj_pick.url)); }
  const warn = (D.warnings || []).filter(Boolean);
  if (warn.length) { const w = panel(side2, { title: "Data notes", icon: "list", span: "" }); warn.slice(0, 5).forEach(x => w.body.append(el("div", "faint small li", x))); }
}

export function register(ctx) {
  registerAction({ id: "refresh-markets", label: "Refresh markets", hint: "Action", icon: "refresh", run: () => document.getElementById("sync").click() });
}
