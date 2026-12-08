import { el, panel, btn, chip, toast, empty, ymd, ring } from "../lib.js";
import { SUBS, TOPICS, subById, topicById, LEVELS } from "./topics.js";
import { S, levels, logAttempt, allQuestions, dueCards, pickForSub, save } from "./store.js";
import { ask, LIMITS } from "./runner.js";
import { review } from "./srs.js";
import { hasGen } from "./gen.js";

const scopeSubs = (type, id) => type === "sub" ? [subById[id]].filter(Boolean) : type === "topic" ? (topicById[id] || { subs: [] }).subs : SUBS;
const scopeName = (type, id) => type === "sub" ? (subById[id] || {}).name : type === "topic" ? (topicById[id] || {}).name : "All topics";
const usable = s => hasGen(s.id) || allQuestions().some(q => q.sub === s.id && !q.walk);

export function renderDrill(root, ctx, mode, type = "all", id) {
  const subs = scopeSubs(type, id), name = scopeName(type, id);
  const h = el("div", "page-h"), t = el("div"); t.append(el("div", "eyebrow", mode === "flash" ? "Flashcards · spaced repetition" : mode === "walk" ? "Verbal walk-through" : "Timed drill · 10 questions"), el("h1", null, name || "Drill")); h.append(t);
  const sw = el("div", "row"); [["timed", "Timed"], ["flash", "Flashcards"]].forEach(([m, l]) => sw.append(btn(l, () => ctx.go(`#/ib/drill/${m}/${type}${id ? "/" + id : ""}`), m === mode ? "sm primary" : "sm"))); h.append(sw); root.append(h);
  const g = el("div", "grid"); root.append(g); const p = panel(g, { title: "", span: "c8" }); p.body.classList.add("qbox"); const box = el("div"); p.body.append(box);
  const side = panel(g, { title: "Session", icon: "clock", span: "c4" }), info = side.body;
  if (!subs.length) { empty(box, "ib", "Nothing to practice here."); return; }
  const before = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(levels()).map(([k, v]) => [k, v.level]))));
  let cur = null; const results = [];
  const finish = () => summary(box, ctx, results, before, mode, type, id);
  const status = (i, n) => { info.replaceChildren(); const b = el("div"); b.append(el("div", "num sbig", (i + 1) + " / " + n), el("div", "faint small", "question")); const ok = results.filter(r => r.s >= .5).length; b.append(el("div", "num mt16", ok + " correct"), el("div", "faint small", "so far")); info.append(b); };

  if (mode === "flash") {
    const pool = dueCards().filter(q => subs.some(s => s.id === q.sub)).sort(() => Math.random() - .5).slice(0, 20);
    if (!pool.length) { empty(box, "book", "No flashcards are due here. Written cards appear as topics are authored; new cards show as soon as a topic has questions.", "Try a timed drill", () => ctx.go(`#/ib/drill/timed/${type}${id ? "/" + id : ""}`)); return; }
    let i = 0; const next = () => { if (i >= pool.length) return finish(); status(i, pool.length); const q = pool[i];
      cur = ask(box, q, { mode: "flash", last: i === pool.length - 1, onDone: async (s, sec, meta) => { S.srs.cards[q.id] = review(S.srs.cards[q.id], meta.quality || (s >= 1 ? 4 : 1), ymd(new Date())); save("srs").catch(() => toast("Could not save card state")); await logAttempt(q, "flash", s, sec); results.push({ q, s }); i++; next(); } }); };
    next(); return;
  }
  if (mode === "walk") {
    const ws = allQuestions().filter(q => q.walk && subs.some(s => s.id === q.sub));
    if (!ws.length) { empty(box, "mic", "No walk-through prompts are written for this subtopic yet.", "Back", () => history.back()); return; }
    const q = ws[Math.floor(Math.random() * ws.length)]; info.append(el("p", "muted", "Say the full walk-through out loud, then grade yourself against the rubric. A score of 80% or more counts toward Mastery."));
    ask(box, { ...q, diff: "hard" }, { mode: "walk", last: true, onDone: async (s, sec) => { await logAttempt({ ...q, diff: "hard" }, "walk", s, sec); results.push({ q, s }); finish(); } }); return;
  }
  // timed: 10 questions, weighted toward weak subtopics, no immediate repeats
  const cand = subs.filter(usable); if (!cand.length) { empty(box, "ib", "No questions exist for this scope yet. Number drills cover Accounting, EV, Valuation, DCF, M&A and LBO; other topics need written questions.", "Back to map", () => ctx.go("#/ib")); return; }
  const L = levels(), wts = cand.map(s => 1 + (4 - L[s.id].level)), tot = wts.reduce((a, b) => a + b, 0), seen = new Set(), qs = [];
  for (let k = 0; k < 40 && qs.length < 10; k++) { let r = Math.random() * tot, i = 0; while ((r -= wts[i]) > 0) i++; const q = pickForSub(cand[i].id); if (q && !seen.has(q.id)) { seen.add(q.id); qs.push(q); } }
  let i = 0; const t0 = performance.now(), clock = el("div", "num sbig2", "0:00"), tick = setInterval(() => { if (!document.body.contains(clock)) return clearInterval(tick); const s = Math.floor((performance.now() - t0) / 1000); clock.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }, 500);
  const next = () => { if (i >= qs.length) { clearInterval(tick); return finish(); } status(i, qs.length); info.append(el("div", "mt16 faint small", "Elapsed"), clock); const q = qs[i], num = q.type === "number";
    cur = ask(box, q, { mode: "timed", limit: LIMITS[num ? "number" : "written"][q.diff || "standard"], last: i === qs.length - 1, onDone: async (s, sec) => { await logAttempt(q, "timed", s, sec); results.push({ q, s }); i++; next(); } }); };
  next();
}

function summary(box, ctx, results, before, mode, type, id) {
  box.replaceChildren(); const n = results.length, sc = results.reduce((a, r) => a + r.s, 0), pct = n ? Math.round(100 * sc / n) : 0;
  const top = el("div", "row"); top.append(ring(pct / 100, 84, 7)); const t = el("div"); t.append(el("div", "readynum num", pct + "%"), el("div", "muted", sc.toFixed(sc % 1 ? 1 : 0) + " of " + n + " correct")); top.append(t); box.append(top);
  const after = levels(), ch = SUBS.filter(s => after[s.id].level !== before[s.id]);
  if (ch.length) { const c = el("div", "inset mt16"); c.append(el("div", "eyebrow", "Level changes")); ch.forEach(s => { const up = after[s.id].level > before[s.id]; c.append(el("div", up ? "up" : "down", (up ? "▲ " : "▼ ") + s.name + ": " + LEVELS[before[s.id]] + " → " + LEVELS[after[s.id].level])); }); box.append(c); }
  const w = results.filter(r => r.s < 1); if (w.length) { box.append(el("div", "eyebrow mt16", "Review")); w.forEach(r => box.append(el("div", "li small", (r.s >= .5 ? "Partly · " : "Missed · ") + r.q.q.slice(0, 140)))); }
  const nx = el("div", "row mt24"); nx.append(btn("Another round", () => { ctx.rerender(); }, "primary"), btn("Back to map", () => ctx.go("#/ib"))); box.append(nx);
  toast(mode === "walk" ? "Walk-through logged" : "Session saved");
}
