import { $, el, icon, actions } from "./lib.js";

let items = [], sel = 0;
// subsequence fuzzy match: higher is better, -1 = no match
export function fuzzy(q, s) {
  q = q.toLowerCase(); s = s.toLowerCase(); if (!q) return 0;
  let qi = 0, score = 0, last = -2;
  for (let i = 0; i < s.length && qi < q.length; i++) {
    if (s[i] === q[qi]) { score += (i === last + 1 ? 3 : 1) + (i === 0 || s[i - 1] === " " ? 4 : 0); last = i; qi++; }
  }
  return qi === q.length ? score - s.length * 0.02 : -1;
}
function filter(q) {
  return actions.map(a => ({ a, s: Math.max(fuzzy(q, a.label), fuzzy(q, (a.keywords || "") + " " + a.label) - 1) })).filter(x => x.s >= 0).sort((x, y) => y.s - x.s).map(x => x.a).slice(0, 40);
}
function paint() {
  const list = $("#clist"); list.replaceChildren();
  if (!items.length) { list.append(el("div", "citem", "No matches")); return; }
  items.forEach((a, i) => {
    const r = el("div", "citem" + (i === sel ? " sel" : "")); r.append(icon(a.icon || "bolt")); r.firstChild.style.cssText = "width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.5";
    r.append(el("span", null, a.label)); if (a.hint) r.append(el("span", "k", a.hint));
    r.onmousemove = () => { if (sel !== i) { sel = i; paint(); } }; r.onclick = () => run(a); list.append(r);
  });
  const s = list.children[sel]; if (s && s.scrollIntoView) s.scrollIntoView({ block: "nearest" });
}
function run(a) { closeCmdk(); setTimeout(() => a.run && a.run(), 30); }
export function openCmdk() { const c = $("#cmdk"); c.classList.add("open"); const i = $("#cinput"); i.value = ""; items = filter(""); sel = 0; paint(); i.focus(); }
export function closeCmdk() { $("#cmdk").classList.remove("open"); }
export function initCmdk() {
  const i = $("#cinput");
  i.oninput = () => { items = filter(i.value); sel = 0; paint(); };
  i.onkeydown = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); paint(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === "Enter") { e.preventDefault(); if (items[sel]) run(items[sel]); }
    else if (e.key === "Escape") closeCmdk();
  };
  $("#cmdk").onmousedown = e => { if (e.target.id === "cmdk") closeCmdk(); };
}
