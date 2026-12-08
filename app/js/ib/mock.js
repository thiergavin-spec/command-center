import { el, panel, btn, chip, toast, empty, ymd, ring } from "../lib.js";
import { SUBS, TOPICS, topicById, LEVELS } from "./topics.js";
import { S, levels, logAttempt, allQuestions, pickForSub, save } from "./store.js";
import { ask } from "./runner.js";

export function buildMock() {
  const L = levels(), written = allQuestions().filter(q => !q.walk), tech = SUBS.filter(s => !topicById[s.topic].rubric);
  const topicOf = id => SUBS.find(s => s.id === id).topic, fit = written.filter(q => topicById[topicOf(q.sub)].rubric);
  const wts = tech.map(s => 1 + (4 - L[s.id].level)), tot = wts.reduce((a, b) => a + b, 0), qs = [], seen = new Set();
  for (let k = 0; k < 80 && qs.length < 6; k++) { let r = Math.random() * tot, i = 0; while ((r -= wts[i]) > 0) i++; const q = pickForSub(tech[i].id, { preferGen: 0.25 }); if (q && !seen.has(q.id)) { seen.add(q.id); qs.push(q); } }
  const fits = fit.sort(() => Math.random() - .5).slice(0, 2);
  return { qs: [...qs, ...fits], fitMissing: fits.length < 2 };
}

export function renderMock(root, ctx) {
  const h = el("div", "page-h"), t = el("div"); t.append(el("div", "eyebrow", "Mock interview"), el("h1", null, "Mixed technicals and fit")); h.append(t); root.append(h);
  const g = el("div", "grid"); root.append(g); const p = panel(g, { title: "", span: "c8" }); p.body.classList.add("qbox"); const box = el("div"); p.body.append(box);
  const side = panel(g, { title: "How it works", icon: "mic", span: "c4" });
  side.body.append(el("p", "muted", "Answer out loud as if in the room. Reveal the model answer, tick the rubric points you hit, and score yourself honestly. The AI grade button gives a second opinion on a typed answer."));
  const { qs, fitMissing } = buildMock(); if (!qs.length) { empty(box, "mic", "No questions are available yet."); return; }
  if (fitMissing) side.body.append(el("p", "warn small", "Fit questions have not been written yet, so this mock is technical only."));
  const results = []; let i = 0, t0 = performance.now();
  const next = () => {
    if (i >= qs.length) return end(); const q = qs[i]; side.body.querySelectorAll(".prog").forEach(x => x.remove()); side.body.append(el("div", "prog num sbig mt16", (i + 1) + " / " + qs.length));
    ask(box, q, { mode: "mock", last: i === qs.length - 1, onDone: async (s, sec) => { await logAttempt(q, "mock", s, sec); results.push({ q, s }); i++; next(); } });
  };
  function end() {
    box.replaceChildren(); const n = results.length, pct = Math.round(100 * results.reduce((a, r) => a + r.s, 0) / n);
    const top = el("div", "row"); top.append(ring(pct / 100, 84, 7)); top.append(el("div", "readynum num", pct + "%")); box.append(top);
    const by = {}; results.forEach(r => { const tp = topicById[SUBS.find(s => s.id === r.q.sub).topic].name; (by[tp] = by[tp] || []).push(r.s); });
    Object.entries(by).forEach(([k, v]) => box.append(el("div", "li", k + " · " + Math.round(100 * v.reduce((a, b) => a + b, 0) / v.length) + "%")));
    const f = el("div", "inset mt16 fgrid"), partner = el("input", null, null, { type: "text", placeholder: "Partner (optional, e.g. a friend or yourself)", "aria-label": "Partner" }), notes = el("textarea", null, null, { placeholder: "What to fix next time", "aria-label": "Notes" });
    f.append(el("div", "eyebrow", "Add to your mock log"), partner, notes, btn("Save to log", async () => { S.mocks.push({ id: "m" + Date.now(), date: ymd(new Date()), partner: partner.value.trim(), topics: Object.keys(by), score: pct, notes: notes.value.trim(), source: "app" }); try { await save("mocks"); toast("Mock logged"); ctx.go("#/ib/track"); } catch { toast("Could not save"); } }, "primary"));
    box.append(f, el("div", "row mt16")); box.lastChild.append(btn("Another mock", () => ctx.rerender()), btn("Back to map", () => ctx.go("#/ib")));
  }
  next();
}
