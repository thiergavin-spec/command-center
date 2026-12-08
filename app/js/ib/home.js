import { el, panel, btn, chip, ring, countUp, empty } from "../lib.js";
import { TOPICS, LEVELS, subById, topicById, fmtReady } from "./topics.js";
import { levels, activity, S, guideFor } from "./store.js";
import { topicProgress, readiness, weakest, pace } from "./levels.js";

const NS = "http://www.w3.org/2000/svg";
const sv = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

export function levelBar(L) { const b = el("span", "lvbar"); for (let i = 1; i <= 4; i++) b.append(el("i", i <= L ? "on" : "")); b.title = LEVELS[L]; return b; }

function radar(L) {
  const n = TOPICS.length, R = 120, c = 150, s = sv("svg", { viewBox: "-30 0 360 300", class: "radar", role: "img", "aria-label": "Mastery by topic" });
  const pt = (i, r) => [c + Math.sin(2 * Math.PI * i / n) * r, c - Math.cos(2 * Math.PI * i / n) * r];
  [.25, .5, .75, 1].forEach(f => s.append(sv("polygon", { points: TOPICS.map((_, i) => pt(i, R * f).join(",")).join(" "), fill: "none", stroke: "rgba(255,255,255,.08)" })));
  TOPICS.forEach((t, i) => { const [x, y] = pt(i, R); s.append(sv("line", { x1: c, y1: c, x2: x, y2: y, stroke: "rgba(255,255,255,.06)" })); const [lx, ly] = pt(i, R + 16); const tx = sv("text", { x: lx, y: ly + 3, "text-anchor": Math.abs(lx - c) < 8 ? "middle" : lx > c ? "start" : "end", fill: "rgba(255,255,255,.62)", "font-size": "9.5" }); tx.textContent = t.name.replace("Enterprise vs. equity value", "EV vs. equity").replace("Fit and behavioral", "Fit").replace("Industry knowledge", "Industry").replace("Markets and deals", "Markets").replace("Excel modeling", "Excel"); s.append(tx); });
  const vals = TOPICS.map((t, i) => pt(i, Math.max(.02, topicProgress(L, t).frac) * R));
  s.append(sv("polygon", { points: vals.map(v => v.join(",")).join(" "), fill: "var(--accent-soft)", stroke: "var(--accent)", "stroke-width": "1.6", "stroke-linejoin": "round" }));
  vals.forEach(v => s.append(sv("circle", { cx: v[0], cy: v[1], r: 2.8, fill: "var(--accent)" })));
  return s;
}

export function renderHome(root, ctx) {
  const L = levels(), act = activity(), rd = readiness(L), pc = pace(S.attempts, S.guideState, S.goals.readyBy), g = el("div", "grid"); root.append(g);
  const top = panel(g, { title: "Interview readiness", icon: "target", span: "c4" });
  const rr = el("div", "readyrow"); rr.append(ring(rd / 100, 120, 9)); const big = el("div", "readynum num"); countUp(big, rd, 0, "%"); rr.append(big); top.body.append(rr);
  const stats = el("div", "mstats"); [[act.streak, "day streak"], [pc.daysLeft, "days to " + fmtReady(S.goals.readyBy).replace(/,? \d{4}$/, "")], [act.total, "attempts"]].forEach(([n, l]) => { const d = el("div"); d.append(el("div", "num sn", String(n)), el("div", "faint small", l)); stats.append(d); }); top.body.append(stats);
  top.body.append(el("div", "mt16"), chip(pc.total.onTrack ? "On pace for level 3 by " + fmtReady(S.goals.readyBy) : "Behind pace: " + pc.total.need + " level-ups to go (" + pc.total.needPerWeek.toFixed(1) + "/week needed)", pc.total.onTrack ? "up" : "warn"));

  const rp = panel(g, { title: "Mastery by topic", icon: "chart", span: "c4" }); rp.body.append(radar(L));
  const wk = panel(g, { title: "Weakest 3", icon: "bolt", span: "c4" });
  weakest(L, 3).forEach(({ s, L: l }) => {
    const r = el("div", "li"), m = el("div", "grow"); m.append(el("div", null, s.name), el("div", "faint small", topicById[s.topic].name + " · " + LEVELS[l.level] + (l.n ? " · " + Math.round((l.acc || 0) * 100) + "%" : "")));
    r.append(m, btn("Drill", () => ctx.go("#/ib/drill/timed/sub/" + s.id), "primary sm", "bolt")); wk.body.append(r);
  });
  wk.body.append(el("div", "faint small mt8", "One click starts a 10-question timed drill on that subtopic."));

  const tiles = el("div", "c12 tiles"); g.append(tiles);
  TOPICS.forEach((t, i) => {
    const p = topicProgress(L, t), a = el("a", "panel lift tile"); a.href = "#/ib/topic/" + t.id; a.style.setProperty("--i", i + 3);
    const inner = el("div", "pb tilein"); inner.append(ring(p.frac, 54, 4));
    const m = el("div", "grow"); m.append(el("div", "tname", t.name), el("div", "faint small", t.subs.length + " subtopics · avg " + p.avg.toFixed(1) + "/4"));
    const dots = el("div", "dots"); t.subs.forEach(s => dots.append(el("i", "d l" + L[s.id].level))); m.append(dots); inner.append(m); a.append(inner); tiles.append(a);
  });
  const lg = el("div", "c12 row wrap faint small"); lg.append(el("span", null, "Subtopic level:")); LEVELS.forEach((n, i) => { const k = el("span", "row gap8"); k.append(el("i", "d l" + i), document.createTextNode(i + " " + n)); lg.append(k); }); g.append(lg);
}

export function renderTopic(root, ctx, id) {
  const t = topicById[id]; if (!t) { empty(root, "ib", "That topic does not exist.", "Back to map", () => ctx.go("#/ib")); return; }
  const L = levels(), p = topicProgress(L, t);
  const h = el("div", "page-h"); const tt = el("div"); tt.append(el("a", "eyebrow", "← Mastery map", { href: "#/ib" }), el("h1", null, t.name)); h.append(tt);
  const r = el("div", "row"); r.append(btn("Flashcards", () => ctx.go("#/ib/drill/flash/topic/" + id), "", "book"), btn("Timed drill", () => ctx.go("#/ib/drill/timed/topic/" + id), "primary", "bolt")); h.append(r); root.append(h);
  const g = el("div", "grid"); root.append(g); const pn = panel(g, { title: "Subtopics", icon: "list", span: "c12", meta: p.pts + " / " + p.max + " level points" });
  t.subs.forEach(s => {
    const l = L[s.id], gd = guideFor(s.id), row = el("div", "subrow"), m = el("div", "grow");
    m.append(el("div", "tname", s.name), el("div", "faint small", "Next: " + l.next));
    const acts = el("div", "row gap8"); acts.append(btn("Guide", () => ctx.go("#/ib/guide/" + s.id), "sm", "book"), btn("Drill", () => ctx.go("#/ib/drill/timed/sub/" + s.id), "sm primary", "bolt"), btn("Walk-through", () => ctx.go("#/ib/drill/walk/sub/" + s.id), "sm", "mic"));
    const lv = el("div", "lvcol"); lv.append(levelBar(l.level), el("span", "small muted", LEVELS[l.level]));
    row.append(m, lv, acts); pn.body.append(row);
    if (gd === null) m.append(el("div", "faint small", "Guide not written yet"));
  });
}
