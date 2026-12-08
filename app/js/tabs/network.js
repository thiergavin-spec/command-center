import { el, panel, empty, chip, btn, link, toast, ymd, dayDiff, rel, fmtDay, registerAction } from "../lib.js";
import { loadNetwork, saveNetwork } from "../data.js";

export async function load() { return loadNetwork(); }
const STAT = ["Cold", "Replied", "Chat scheduled", "Chatted", "Thank-you sent", "Dormant"];
const statCls = s => s === "Chat scheduled" ? "accent" : s === "Replied" ? "up" : s === "Dormant" ? "" : s === "Cold" ? "warn" : "";

export function render(root, ctx, net) {
  net.followups = net.followups || []; net.notes = net.notes || {};
  const D = ctx.D, O = D.outreach || {}, rows = O.rows || [], AI = D.ai || {};
  const save = async msg => { try { await saveNetwork(net); if (msg) toast(msg); } catch { toast("Could not save"); } };
  const h = el("div", "page-h"); const t = el("div"); t.append(el("div", "eyebrow", rows.length + " contacts · " + (O.week_count || 0) + "/" + (D.weekly_goal || 5) + " sent this week"), el("h1", null, "Network")); h.append(t); root.append(h);
  const g = el("div", "grid"); root.append(g);

  // follow-ups
  const fu = panel(g, { title: "Follow-ups", icon: "mail", span: "c5" });
  const owed = (O.owed || []).map(x => typeof x === "string" ? { who: x, note: "Owed per tracker", src: "tracker" } : { who: x.Name || x.name || "", note: x.reason || x.Status || "Owed per tracker", src: "tracker" });
  const mine = net.followups.map((f, i) => ({ ...f, i, src: "app" })).filter(f => !f.done);
  if (!owed.length && !mine.length) empty(fu.body, "check", "No follow-ups owed.");
  [...owed, ...mine].forEach(f => {
    const r = el("div", "li"); if (f.src === "app") { const cb = el("input"); cb.type = "checkbox"; cb.onchange = () => { net.followups[f.i].done = true; save("Follow-up done").then(() => ctx.rerender()); }; r.append(cb); }
    const m = el("div", "grow"); m.append(el("div", null, f.who), el("div", "faint small", f.note || "")); r.append(m);
    if (f.due) { const n = dayDiff(new Date(f.due + "T12:00")); r.append(chip(rel(n), n < 0 ? "down" : n <= 1 ? "warn" : "")); } fu.body.append(r);
  });
  const form = el("div", "inset mt16"), who = el("input", null, null, { type: "text", placeholder: "Who", id: "fu-who", "aria-label": "Who" }), note = el("input", null, null, { type: "text", placeholder: "What you owe them", "aria-label": "Note" }), due = el("input", null, null, { type: "date", "aria-label": "Due" });
  const add = btn("Add follow-up", () => { if (!who.value.trim()) { who.focus(); return; } net.followups.push({ who: who.value.trim(), note: note.value.trim(), due: due.value, added: ymd(new Date()) }); save("Follow-up added").then(() => ctx.rerender()); }, "primary sm", "plus");
  form.classList.add("fgrid"); form.append(who, note, due, add); fu.body.append(form);
  const nd = (O.needs_dates || []).length; if (nd) fu.body.append(el("p", "faint small mt16", nd + " contacts have no dates in the tracker. Add 'Date contacted' to outreach-tracker.csv so follow-ups can be scheduled."));

  // coffee chat prep
  const cp = panel(g, { title: "Coffee-chat prep", icon: "cup", span: "c7" });
  (AI.coffee_chats || []).forEach(c => {
    const b = el("div", "inset"); b.append(el("div", null, c.person || c.event), el("div", "faint small", c.event || ""));
    (c.news || []).forEach(n => { const r = el("div", "small mt8"); r.append(link(n.headline, n.url), document.createTextNode(" · " + (n.source || ""))); b.append(r); });
    (c.questions || []).forEach(q => b.append(el("div", "mt8", "• " + q))); if (c.note) b.append(el("div", "faint small mt8", c.note)); cp.body.append(b, el("div", "mt8"));
  });
  if (!(AI.coffee_chats || []).length) empty(cp.body, "cup", "No coffee chats on today's calendar.");
  const sel = el("select", null, null, { "aria-label": "Contact" }); sel.append(new Option("Notes for a contact…", ""));
  rows.forEach(r => sel.append(new Option(r.Name + (r["Firm/Org"] ? " · " + r["Firm/Org"] : ""), r.Name)));
  const ta = el("textarea", null, null, { placeholder: "Questions to ask, things to mention, news to bring up…", "aria-label": "Prep notes" }); ta.disabled = true;
  sel.onchange = () => { ta.disabled = !sel.value; ta.value = net.notes[sel.value] || ""; };
  const sv = btn("Save notes", () => { if (!sel.value) return; net.notes[sel.value] = ta.value; save("Notes saved"); }, "sm");
  const nb = el("div", "mt16 fgrid"); nb.append(el("div", "eyebrow", "Your prep notes"), sel, ta, sv); cp.body.append(nb);

  // tracker
  const tr = panel(g, { title: "Outreach tracker", icon: "network", span: "c12", meta: "source: outreach-tracker.csv" });
  const counts = el("div", "row wrap"); STAT.forEach(s => counts.append(chip(s + " · " + rows.filter(r => r.Status === s).length, statCls(s)))); tr.body.append(counts, el("div", "mt16"));
  if (!rows.length) empty(tr.body, "inbox", "No contacts yet. Add rows to outreach-tracker.csv.");
  else {
    const tb = el("table", "tbl"), hd = el("tr"); ["Name", "Firm", "Role", "Status", "Last touch", "Notes"].forEach(x => hd.append(el("th", null, x))); tb.append(hd);
    rows.forEach(r => { const tr2 = el("tr"), st = el("td"); st.append(chip(r.Status || "—", statCls(r.Status))); tr2.append(el("td", null, r.Name), el("td", "muted", r["Firm/Org"] || "—"), el("td", "muted", r.Role || "—"), st, el("td", "num muted", r["Last touch"] || "—"), el("td", "faint small", (r.Notes || "").slice(0, 110))); tb.append(tr2); });
    const wrap = el("div"); wrap.style.overflowX = "auto"; wrap.append(tb); tr.body.append(wrap);
  }
}

export function register(ctx) {
  registerAction({ id: "add-followup", label: "Add follow-up", hint: "Network", icon: "plus", run: () => { ctx.go("#/network"); setTimeout(() => { const i = document.getElementById("fu-who"); if (i) i.focus(); }, 700); } });
}
