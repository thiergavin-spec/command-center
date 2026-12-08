import { el, panel, btn, chip, toast, empty, ymd, fmtDay } from "../lib.js";
import { TOPICS, SUBS, subById, topicById, LEVELS } from "./topics.js";
import { S, levels, activity, save } from "./store.js";
import { pace } from "./levels.js";

const STAGES = ["Researching", "Networking", "Applied", "Interviewing", "Offer / Closed"];
const sv = async (key, msg) => { try { await save(key); if (msg) toast(msg); } catch { toast("Could not save"); } };

function heatmap(act) {
  const wrap = el("div", "heat"), today = new Date(), weeks = 20, start = new Date(today); start.setDate(start.getDate() - (weeks * 7 - 1) - today.getDay());
  const max = Math.max(1, ...Object.values(act.days));
  for (let w = 0; w < weeks + 1; w++) { const col = el("div", "hcol"); for (let d = 0; d < 7; d++) { const day = new Date(start); day.setDate(start.getDate() + w * 7 + d); const n = act.days[ymd(day)] || 0, c = el("i", "hc" + (day > today ? " fut" : n ? " l" + Math.min(4, Math.ceil(4 * n / Math.max(max, 4))) : "")); c.title = ymd(day) + ": " + n + " attempts"; col.append(c); } wrap.append(col); }
  return wrap;
}

export function renderTrack(root, ctx) {
  const act = activity(), g = el("div", "grid"); root.append(g); const left = el("div", "c8 stack"), right = el("div", "c4 stack"); g.append(left, right);
  const h = el("div", "page-h"), t = el("div"); t.append(el("div", "eyebrow", "Progress and recruiting"), el("h1", null, "Trackers")); h.append(t); root.insertBefore(h, g);

  // activity
  const ac = panel(left, { title: "Study activity", icon: "flame", span: "", meta: act.streak + " day streak" });
  if (!act.total) empty(ac.body, "flame", "No practice logged yet. Your first drill starts the heatmap.", "Start a drill", () => ctx.go("#/ib/drill/timed/all")); else ac.body.append(heatmap(act));
  const mn = panel(right, { title: "Minutes per topic", icon: "clock", span: "" }), mx = Math.max(1, ...Object.values(act.mins));
  TOPICS.forEach(tp => { const m = act.mins[tp.id] || 0, r = el("div", "li"), b = el("div", "bar grow"), f = el("i"); f.style.transform = `scaleX(${m / mx})`; b.append(f); r.append(el("span", "small muted mname", tp.name.replace("Enterprise vs. equity value", "EV vs. equity")), b, el("span", "num small", Math.round(m) + "m")); mn.body.append(r); });
  mn.body.append(el("div", "faint small mt8", "Estimated from time spent answering."));

  // pace + settings
  const pc = pace(S.attempts, S.guideState, S.goals.readyBy), pp = panel(left, { title: "Pace to ready-by date", icon: "target", span: "", meta: pc.daysLeft + " days left" });
  const d = el("div", "row wrap"), di = el("input", null, null, { type: "date", "aria-label": "Ready-by date" }); di.value = S.goals.readyBy; di.style.width = "170px";
  di.onchange = async () => { if (di.value) { S.goals.readyBy = di.value; await sv("goals", "Ready-by date saved"); ctx.rerender(); } }; d.append(el("span", "muted", "Target ready-by"), di, chip(pc.total.onTrack ? "On track" : "Behind", pc.total.onTrack ? "up" : "warn")); pp.body.append(d, el("p", "faint small", "Target: every subtopic at level 3 (Proficient). Pace compares level-ups per week over the last 14 days with what is needed."));
  const tb = el("table", "tbl"), hd = el("tr"); ["Topic", "Progress", "Need / wk", "Last 2 wks / wk", ""].forEach(x => hd.append(el("th", null, x))); tb.append(hd);
  TOPICS.forEach(tp => { const r = pc.byTopic[tp.id], tr = el("tr"); tr.append(el("td", null, tp.name), el("td", "num", r.have + "/" + r.max), el("td", "num", r.need <= 0 ? "—" : r.needPerWeek.toFixed(1)), el("td", "num", r.actual.toFixed(1)), el("td")); tr.lastChild.append(chip(r.need <= 0 ? "Done" : r.onTrack ? "On track" : "Behind", r.need <= 0 || r.onTrack ? "up" : "warn")); tb.append(tr); }); pp.body.append(tb);

  // weekly goals
  const gp = panel(right, { title: "Weekly goals", icon: "check", span: "" }), L = levels(), goals = (S.goals.weekly || []).filter(x => !x.archived);
  if (!goals.length) empty(gp.body, "target", "No goals yet. Set one like “LBO returns to level 2”.");
  goals.forEach(x => { const lv = L[x.sub].level, f = Math.min(1, lv / x.level), r = el("div", "li"), m = el("div", "grow"), b = el("div", "bar mt8"), i = el("i"); i.style.transform = `scaleX(${f})`; b.append(i);
    m.append(el("div", null, subById[x.sub].name + " → " + LEVELS[x.level]), el("div", "faint small", "Now " + LEVELS[lv] + " · set " + x.created), b); r.append(m, lv >= x.level ? chip("Done", "up") : el("span"), btn("Archive", async () => { x.archived = true; await sv("goals"); ctx.rerender(); }, "ghost sm")); gp.body.append(r); });
  const gf = el("div", "inset mt16 fgrid"), ss = el("select", null, null, { "aria-label": "Subtopic" }), ls = el("select", null, null, { "aria-label": "Target level" });
  SUBS.forEach(s => ss.append(new Option(topicById[s.topic].name + " · " + s.name, s.id))); [1, 2, 3, 4].forEach(n => ls.append(new Option("Level " + n + " · " + LEVELS[n], n)));
  gf.append(el("div", "eyebrow", "New goal"), ss, ls, btn("Add goal", async () => { (S.goals.weekly = S.goals.weekly || []).push({ id: "g" + Date.now(), sub: ss.value, level: +ls.value, created: ymd(new Date()) }); await sv("goals", "Goal added"); ctx.rerender(); }, "primary sm", "plus")); gp.body.append(gf);

  // pipeline
  const pl = panel(g, { title: "Recruiting pipeline", icon: "network", span: "c12", meta: "dates are only what you enter" }), items = (S.pipeline.items || []).filter(x => !x.archived);
  const board = el("div", "kanban"); STAGES.forEach((st, si) => {
    const col = el("div", "kcol"); col.append(el("div", "khead", st + " · " + items.filter(x => x.stage === st).length));
    items.filter(x => x.stage === st).forEach(x => { const c = el("div", "kcard"); c.append(el("div", "tname", x.firm), el("div", "faint small", x.program || ""));
      const dts = el("div", "kdates"); [["applied", "Applied"], ["deadline", "Deadline"], ["interview", "Interview"]].forEach(([k, l]) => { const lab = el("label", "small faint", l), inp = el("input", null, null, { type: "date", "aria-label": l + " date" }); inp.value = (x.dates || {})[k] || ""; inp.onchange = async () => { x.dates = { ...(x.dates || {}), [k]: inp.value }; await sv("pipeline"); }; lab.append(inp); dts.append(lab); }); c.append(dts);
      const mv = el("div", "row gap8 mt8"); if (si > 0) mv.append(btn("←", async () => { x.stage = STAGES[si - 1]; await sv("pipeline"); ctx.rerender(); }, "sm")); if (si < STAGES.length - 1) mv.append(btn("→", async () => { x.stage = STAGES[si + 1]; await sv("pipeline"); ctx.rerender(); }, "sm")); mv.append(el("span", "grow"), btn("Archive", async () => { x.archived = true; await sv("pipeline", "Archived (kept in data file)"); ctx.rerender(); }, "ghost sm")); c.append(mv); col.append(c); });
    board.append(col); }); pl.body.append(board);
  const pf = el("div", "row wrap mt16"), fi = el("input", null, null, { type: "text", placeholder: "Firm", "aria-label": "Firm" }), pi = el("input", null, null, { type: "text", placeholder: "Program (e.g. Summer Analyst, IB)", "aria-label": "Program" }), ps = el("select", null, null, { "aria-label": "Stage" }); STAGES.forEach(s => ps.append(new Option(s, s)));
  [fi, pi, ps].forEach(x => { x.style.flex = "1"; x.style.minWidth = "150px"; });
  pf.append(fi, pi, ps, btn("Add", async () => { if (!fi.value.trim()) { fi.focus(); return; } S.pipeline.items.push({ id: "p" + Date.now(), firm: fi.value.trim(), program: pi.value.trim(), stage: ps.value, dates: {}, added: ymd(new Date()) }); await sv("pipeline", "Added to pipeline"); ctx.rerender(); }, "primary", "plus")); pl.body.append(pf);

  // mock log
  const ml = panel(g, { title: "Mock interview log", icon: "mic", span: "c12", meta: S.mocks.length + " logged" });
  if (!S.mocks.length) empty(ml.body, "mic", "No mocks logged yet.", "Start a mock", () => ctx.go("#/ib/mock"));
  else { const tb2 = el("table", "tbl"), h2 = el("tr"); ["Date", "Partner", "Topics", "Score", "Notes"].forEach(x => h2.append(el("th", null, x))); tb2.append(h2); [...S.mocks].reverse().forEach(m => { const r = el("tr"); r.append(el("td", "num", m.date), el("td", null, m.partner || "—"), el("td", "muted small", (m.topics || []).join(", ")), el("td", "num", m.score != null ? m.score + "%" : "—"), el("td", "small muted", m.notes || "")); tb2.append(r); }); ml.body.append(tb2); }
  const mf = el("div", "row wrap mt16"), md = el("input", null, null, { type: "date", "aria-label": "Mock date", id: "mock-date" }), mp = el("input", null, null, { type: "text", placeholder: "Partner", "aria-label": "Partner" }), mt = el("input", null, null, { type: "text", placeholder: "Topics covered", "aria-label": "Topics" }), msc = el("input", null, null, { type: "number", placeholder: "Score %", "aria-label": "Score" }), mnn = el("input", null, null, { type: "text", placeholder: "Notes", "aria-label": "Notes" });
  md.value = ymd(new Date()); [md, mp, mt, msc, mnn].forEach(x => { x.style.flex = "1"; x.style.minWidth = "120px"; });
  mf.append(md, mp, mt, msc, mnn, btn("Log mock", async () => { if (!md.value) return; S.mocks.push({ id: "m" + Date.now(), date: md.value, partner: mp.value.trim(), topics: mt.value.split(",").map(x => x.trim()).filter(Boolean), score: msc.value === "" ? null : +msc.value, notes: mnn.value.trim(), source: "manual" }); await sv("mocks", "Mock logged"); ctx.rerender(); }, "primary", "plus")); ml.body.append(mf);
}
