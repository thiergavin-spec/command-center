import { el, panel, btn, chip, link, toast, empty, reportLink } from "../lib.js";
import { subById, topicById, SUBS } from "./topics.js";
import { guideFor, S, setGuide, levels } from "./store.js";
import { levelBar } from "./home.js";

const sec = (parent, title, ...nodes) => { const s = el("section", "gsec"); s.append(el("h3", null, title), ...nodes); parent.append(s); return s; };
const para = t => el("p", null, t);
const list = (arr, ord) => { const u = el(ord ? "ol" : "ul", "glist"); (arr || []).forEach(x => u.append(el("li", null, x))); return u; };

export function renderGuide(root, ctx, subId) {
  const sub = subById[subId]; if (!sub) { empty(root, "book", "That guide does not exist.", "Back", () => ctx.go("#/ib")); return; }
  const gd = guideFor(subId), st = S.guideState[subId] || {}, i = SUBS.findIndex(s => s.id === subId);
  const h = el("div", "page-h"), t = el("div"); t.append(el("a", "eyebrow", "← " + topicById[sub.topic].name, { href: "#/ib/topic/" + sub.topic }), el("h1", null, sub.name)); h.append(t);
  const meta = el("div", "row"); meta.append(levelBar(levels()[subId].level));
  if (gd) { const rv = btn(st.reviewed ? "Reviewed ✓" : "Unreviewed · mark reviewed", async () => { await setGuide(subId, { reviewed: !st.reviewed }); toast(st.reviewed ? "Marked unreviewed" : "Marked reviewed"); ctx.rerender(); }, "sm " + (st.reviewed ? "primary" : "")); meta.append(rv); }
  h.append(meta); root.append(h);
  const g = el("div", "grid"); root.append(g);
  if (!gd) { const p = panel(g, { title: "Guide", icon: "book", span: "c12" }); empty(p.body, "book", "This guide has not been written yet. Guides are added one topic at a time."); return; }

  const p = panel(g, { title: "Primer", icon: "book", span: "c8" }), b = p.body, gv = el("div", "guide"); b.append(gv);
  sec(gv, "The core idea", para(gd.core)); sec(gv, "The mental model", para(gd.model));
  if (gd.example) { const ex = el("div", "inset"); ex.append(para(gd.example.setup), list(gd.example.steps, true)); if (gd.example.answer) ex.append(el("p", "exans", gd.example.answer)); sec(gv, "Worked example", ex); }
  sec(gv, "Questions you will be asked", list(gd.questions)); sec(gv, "Common mistakes", list(gd.mistakes));
  const rd = el("ul", "glist"); (gd.reading || []).forEach(r => { const li = el("li"); li.append(link(r.title, r.url)); rd.append(li); }); sec(gv, "Further reading", rd);
  gv.append(el("p", "faint small", "Written originally for this app; unreviewed until you check it off above. Verify technical details against the readings. "), reportLink({ sub: subId }, "small"));

  const side = el("div", "c4 stack"); g.append(side);
  const prog = panel(side, { title: "Foundations", icon: "check", span: "" });
  prog.body.append(el("p", "muted", "Level 1 needs two steps: read the guide, then pass a 3-question concept check (2 of 3)."));
  const readBtn = btn(st.read ? "Read ✓" : "Mark as read", async () => { await setGuide(subId, { read: true }); toast("Marked as read"); ctx.rerender(); }, st.read ? "" : "primary"); readBtn.disabled = !!st.read; prog.body.append(readBtn);
  if (st.check) prog.body.append(el("p", "up mt8", "Concept check passed ✓"));
  else if (st.read && gd.check && gd.check.length) {
    const form = el("div", "fgrid mt16"), picks = [];
    gd.check.slice(0, 3).forEach((c, qi) => { const q = el("div", "inset"); q.append(el("div", null, (qi + 1) + ". " + c.q)); picks[qi] = -1;
      c.options.forEach((o, oi) => { const lab = el("label", "opt"), r = el("input"); r.type = "radio"; r.name = "chk" + qi; r.onchange = () => { picks[qi] = oi; }; lab.append(r, el("span", null, o)); q.append(lab); }); form.append(q); });
    form.append(btn("Submit check", async () => { const n = gd.check.slice(0, 3).filter((c, k) => picks[k] === c.answer).length; if (n >= Math.min(2, gd.check.length)) { await setGuide(subId, { check: true }); toast("Concept check passed: level 1"); ctx.rerender(); } else toast(n + "/3 correct. Re-read and try again"); }, "primary")); prog.body.append(form);
  } else if (!st.read) prog.body.append(el("p", "faint small mt8", "The check appears after you mark the guide as read."));
  const go = panel(side, { title: "Practice this", icon: "bolt", span: "" }); const r = el("div", "fgrid");
  r.append(btn("Timed drill", () => ctx.go("#/ib/drill/timed/sub/" + subId), "primary", "bolt"), btn("Flashcards", () => ctx.go("#/ib/drill/flash/sub/" + subId), "", "book"), btn("Walk-through", () => ctx.go("#/ib/drill/walk/sub/" + subId), "", "mic")); go.body.append(r);
  const nav = el("div", "row mt16"); if (i > 0) nav.append(btn("← " + SUBS[i - 1].name, () => ctx.go("#/ib/guide/" + SUBS[i - 1].id), "ghost sm")); if (i < SUBS.length - 1) nav.append(el("span", "grow"), btn(SUBS[i + 1].name + " →", () => ctx.go("#/ib/guide/" + SUBS[i + 1].id), "ghost sm")); side.append(nav);
}
