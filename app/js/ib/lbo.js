import { el, panel, btn, chip, toast, empty } from "../lib.js";
import { paperLBO, parseNum } from "./gen.js";
import { logAttempt, levels } from "./store.js";

const LIMIT = 300;
export function renderLBO(root, ctx) {
  const lvl = levels()["paper-lbo"].level, diff = lvl >= 3 ? "hard" : "standard";
  const h = el("div", "page-h"), t = el("div"); t.append(el("div", "eyebrow", "Paper LBO · 5 minutes · no calculator"), el("h1", null, "Paper LBO")); h.append(t); root.append(h);
  const g = el("div", "grid"); root.append(g);
  const p = panel(g, { title: "The deal", icon: "target", span: "c8" }), side = panel(g, { title: "Scratchpad", icon: "edit", span: "c4" });
  const seed = Math.floor(Math.random() * 2 ** 31), d = paperLBO(seed, diff), t0 = performance.now();
  p.body.append(el("div", "head row wrap", null), el("pre", "lbopre", d.prompt));
  p.body.firstChild.append(chip(diff, "accent"), chip("generated", ""));
  const bar = el("div", "bar mt16"), fill = el("i"); bar.append(fill); const lab = el("div", "num small faint right", "5:00"); p.body.append(bar, lab);
  const row = el("div", "row wrap mt16"), moic = el("input", null, null, { type: "text", placeholder: "MOIC (e.g. 2.6x)", "aria-label": "MOIC" }), irr = el("input", null, null, { type: "text", placeholder: "IRR (e.g. 21%)", "aria-label": "IRR" });
  row.append(moic, irr); p.body.append(row);
  const ta = el("textarea", "mono", null, { placeholder: "Entry EV, debt, equity → exit EBITDA, exit EV, net debt → exit equity → MOIC → IRR", "aria-label": "Scratchpad" }); ta.style.minHeight = "240px"; side.body.append(ta);
  let done = false, timer = setInterval(() => { if (!document.body.contains(bar)) return clearInterval(timer); const left = Math.max(0, LIMIT - (performance.now() - t0) / 1000); fill.style.transform = `scaleX(${left / LIMIT})`; lab.textContent = Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0"); if (left <= 0 && !done) submit(true); }, 250);
  const out = el("div"); p.body.append(out);
  async function submit(timedOut) {
    if (done) return; done = true; clearInterval(timer); const sec = (performance.now() - t0) / 1000, late = sec > LIMIT + 1;
    const pm = parseNum(moic.value), pi = parseNum(irr.value), mOK = !!pm && Math.abs(pm.v - d.moic) <= 0.05, iOK = !!pi && Math.abs((pi.pct || pi.v > 1 ? pi.v : pi.v * 100) - d.irr) <= 1.5;
    const s = timedOut || late ? 0 : (mOK + iOK) / 2; await logAttempt({ id: "lbo:" + seed, sub: "paper-lbo", diff }, "lbo", s, sec);
    const res = el("div", "inset mt16 " + (s === 1 ? "okbox" : "badbox")); res.append(el("div", "rtitle " + (s === 1 ? "up" : "down"), timedOut ? "Time is up" : s === 1 ? "Both correct" : mOK || iOK ? "One of two" : "Not quite"));
    res.append(el("div", null, `Answer: MOIC ${d.moic.toFixed(2)}x · IRR ${d.irr.toFixed(1)}%  (accepted: MOIC ±0.05x, IRR ±1.5 points)`)); const st = el("ol", "glist"); d.steps.forEach(x => st.append(el("li", null, x))); res.append(st);
    if (late && !timedOut) res.append(el("div", "warn small", "Over 5 minutes: counts as a miss for timed credit."));
    out.replaceChildren(res, el("div", "row mt16")); out.lastChild.append(btn("New deal", () => ctx.rerender(), "primary"), btn("Back to map", () => ctx.go("#/ib")));
  }
  const check = btn("Check", () => submit(false), "primary"); row.append(check); [moic, irr].forEach(i => { i.onkeydown = e => { if (e.key === "Enter") submit(false); }; }); setTimeout(() => ta.focus({ preventScroll: true }), 80);
}
