// Asks ONE question and reports a score 0..1. Numeric questions are auto-checked against the computed answer; written questions are self-graded against a rubric.
import { el, btn, chip, toast, api, reportLink } from "../lib.js";
import { check, fmtAnswer } from "./gen.js";
import { subById } from "./topics.js";

export const LIMITS = { number: { basic: 45, standard: 75, hard: 120 }, written: { basic: 90, standard: 120, hard: 180 } };
const quick = ["Missed", "Partly", "Got it"];

// opts: {mode: "flash"|"timed"|"mock"|"walk"|"daily"|"lbo", limit: seconds|0, onDone(s, sec, meta)}
export function ask(box, q, opts) {
  box.replaceChildren();
  const t0 = performance.now(), isNum = q.type === "number", limit = opts.limit || 0;
  let timer = null, done = false, revealed = false;
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  const elapsed = () => (performance.now() - t0) / 1000;
  const head = el("div", "qhead row wrap"); head.append(chip(subById[q.sub] ? subById[q.sub].name : q.sub, "accent"), chip(q.diff || "standard"));
  if (q.gen) head.append(chip("generated", "")); else if (!q.verified) head.append(chip("unverified", "warn"));
  box.append(head, el("div", "qtext", q.q));
  let bar = null;
  if (limit) { const b = el("div", "bar mt16"); bar = el("i"); b.append(bar); const lab = el("div", "num small faint right", ""); box.append(b, lab); bar.style.transform = "scaleX(1)"; bar.style.transition = "none";
    timer = setInterval(() => { const left = Math.max(0, limit - elapsed()); bar.style.transform = `scaleX(${left / limit})`; lab.textContent = Math.ceil(left) + "s"; if (left <= 0) { stop(); timeUp(); } }, 200); }
  const area = el("div", "qarea"); box.append(area);
  const finish = (s, extra) => { if (done) return; done = true; stop(); opts.onDone(s, elapsed(), extra || {}); };
  const over = () => limit && elapsed() > limit + 0.5;

  function showSteps(stepsParent) { if (q.steps) { const st = el("ol", "glist"); q.steps.forEach(x => st.append(el("li", null, x))); stepsParent.append(st); } }
  function timeUp() { if (revealed) return; if (isNum) resolveNum(true); else reveal(true); }

  function resolveNum(timedOut, raw) {
    if (revealed) return; revealed = true; stop();
    const r = timedOut ? { ok: false } : check(q, raw), late = !timedOut && over(), ok = r.ok && !late;
    area.replaceChildren(); const res = el("div", "inset mt16 " + (ok ? "okbox" : "badbox"));
    res.append(el("div", "rtitle " + (ok ? "up" : "down"), timedOut ? "Time is up" : late ? "Correct, but over time" : r.bad ? "That was not a number" : ok ? "Correct" : "Not quite"), el("div", null, "Answer: " + fmtAnswer(q))); showSteps(res); if (!q.gen) { const rp = el("div", "mt8"); rp.append(reportLink(q)); res.append(rp); } area.append(res);
    area.append(btn(opts.last ? "Finish" : "Next →", () => finish(ok ? 1 : 0, { given: raw, timedOut }), "primary mt16"));
    area.lastChild.focus({ preventScroll: true });
  }
  function reveal(timedOut) {
    if (revealed) return; revealed = true; stop(); const sec = elapsed(), lateFlag = over() || timedOut;
    const res = el("div", "inset mt16"); res.append(el("div", "eyebrow", "Model answer"), el("div", "ans", q.a || "(no model answer)"));
    const ticks = [];
    if (q.rubric && q.rubric.length) { res.append(el("div", "eyebrow mt16", "Rubric: tick what you covered")); q.rubric.forEach(r => { const l = el("label", "opt"), c = el("input"); c.type = "checkbox"; ticks.push(c); l.append(c, el("span", null, r)); res.append(l); }); }
    if (!q.gen) { const rp = el("div", "mt8"); rp.append(reportLink(q)); res.append(rp); }
    area.append(res);
    if (lateFlag && limit) area.append(el("div", "warn small mt8", "Over the time limit: this counts as a miss in timed mode."));
    const ctl = el("div", "row wrap mt16");
    const settle = s => finish(lateFlag && limit && opts.mode === "timed" ? 0 : s, { sec });
    if (ticks.length) ctl.append(btn(opts.last ? "Finish" : "Submit score →", () => settle(ticks.filter(c => c.checked).length / ticks.length), "primary"));
    else if (opts.mode === "flash") { [["Again", 0, 1], ["Hard", .5, 3], ["Good", 1, 4], ["Easy", 1, 5]].forEach(([n, s, qual]) => ctl.append(btn(n, () => finish(s, { quality: qual }), n === "Good" ? "primary" : ""))); }
    else quick.forEach((n, i) => ctl.append(btn(n, () => settle(i / 2), i === 2 ? "primary" : "")));
    if (opts.mode !== "flash") { const ai = btn("AI grade", async () => { ai.disabled = true; ai.lastChild.textContent = "Grading…"; try { const r = await api.post("/api/ai-grade", { question: q.q, rubric: (q.a || "") + "\n" + (q.rubric || []).map(x => "- " + x).join("\n"), answer: ta ? ta.value : "" }); fb.textContent = r.feedback; } catch (e) { fb.textContent = "AI grade unavailable: " + e.message; } ai.disabled = false; ai.lastChild.textContent = "AI grade"; }, "ghost"); ctl.append(ai); }
    area.append(ctl); const fb = el("div", "inset mt16 fbbox"); fb.hidden = false; fb.textContent = ""; area.append(fb); fb.style.display = "none"; new MutationObserver(() => { fb.style.display = fb.textContent ? "" : "none"; }).observe(fb, { childList: true, characterData: true, subtree: true });
  }

  let ta = null;
  if (isNum) {
    const row = el("div", "row mt16"), inp = el("input", null, null, { type: "text", placeholder: "Your answer (e.g. 25, 12.5%, 2.5x)", "aria-label": "Answer", autocomplete: "off" });
    const go = btn("Check", () => resolveNum(false, inp.value), "primary"); inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); resolveNum(false, inp.value); } };
    row.append(inp, go); area.append(row); if (opts.focus !== false) setTimeout(() => inp.focus({ preventScroll: true }), 60);
  } else if (opts.mode === "flash") {
    area.append(btn("Show answer", () => { area.firstChild.remove(); reveal(false); }, "primary mt16"));
  } else {
    ta = el("textarea", null, null, { placeholder: "Type or say your answer out loud first, then reveal the model answer…", "aria-label": "Your answer" }); ta.style.marginTop = "16px";
    const r = btn("Reveal model answer", () => { r.remove(); ta.disabled = true; reveal(false); }, "primary mt8"); area.append(ta, r); if (opts.focus !== false) setTimeout(() => ta.focus({ preventScroll: true }), 60);
  }
  return { destroy: () => { stop(); done = true; } };
}
