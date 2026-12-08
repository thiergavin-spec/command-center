import { el, panel, empty, chip, fmtTime, fmtDay, dayDiff, rel, sameDay, toast, registerAction } from "../lib.js";
import { deadlineItems, calendarEvents, loadDone, isDone, setDone } from "../data.js";

export async function load() { await loadDone(); return null; }
const short = c => c.replace(/\s+Section\s+\d+$/i, "");

export function render(root, ctx) {
  const D = ctx.D, now = new Date();
  const h = el("div", "page-h"); const t = el("div"); t.append(el("div", "eyebrow", (m => (m >= 7 ? "Fall " : m >= 5 ? "Summer " : "Spring ") + new Date().getFullYear())(new Date().getMonth() + 1)), el("h1", null, "School")); h.append(t); root.append(h);
  const g = el("div", "grid"); root.append(g);
  const items = deadlineItems(D), open = items.filter(i => !isDone(i.key));

  const dl = panel(g, { title: "Deadlines", icon: "flag", span: "c7", meta: open.length + " open" });
  const st = new Date(now); st.setHours(0, 0, 0, 0);
  const B = [["Overdue — tick if done", []], ["Today", []], ["Next 7 days", []], ["8–14 days", []], ["Later", []]];
  open.forEach(i => { const n = dayDiff(i.d, now); if (n < 0) { if (now - i.d < 14 * 864e5) B[0][1].push(i); } else if (n === 0) B[1][1].push(i); else if (n <= 7) B[2][1].push(i); else if (n <= 14) B[3][1].push(i); else B[4][1].push(i); });
  B.forEach(([name, arr]) => {
    if (!arr.length) return; dl.body.append(el("div", "eyebrow mt16", name + " · " + arr.length));
    arr.forEach(i => {
      const n = dayDiff(i.d, now), row = el("label", "li drow"), cb = el("input"); cb.type = "checkbox";
      cb.onchange = async () => { try { await setDone(i, true); row.style.opacity = ".35"; toast("Marked done"); setTimeout(() => ctx.rerender(), 450); } catch { cb.checked = false; toast("Could not save"); } };
      const m = el("div", "grow"); m.append(el("div", null, i.title), el("div", "faint small", short(i.course) + (i.weight ? " · " + i.weight : "")));
      row.append(cb, m, el("div", "num small " + (n < 0 ? "down" : n === 0 ? "warn" : "muted"), fmtDay(i.d) + (i.allday ? "" : " " + fmtTime(i.d))), chip(rel(n), n < 0 ? "down" : n <= 1 ? "warn" : "")); dl.body.append(row);
    });
  });
  if (!open.length) empty(dl.body, "check", "Nothing due. Deadlines come from your calendar feeds and deadlines.md.", "Refresh", () => document.getElementById("sync").click());
  const doneN = items.filter(i => isDone(i.key)).length; if (doneN) dl.body.append(el("div", "faint small mt16", doneN + " marked done"));

  const side = el("div", "c5 stack"); g.append(side);
  const cs = panel(side, { title: "Courses", icon: "book", span: "" }), by = {};
  items.forEach(i => { const c = short(i.course); (by[c] = by[c] || { open: 0, total: 0, next: null }).total++; if (!isDone(i.key)) { by[c].open++; if (i.d >= st && !by[c].next) by[c].next = i; } });
  const names = Object.keys(by).sort();
  if (!names.length) empty(cs.body, "book", "No courses found in deadlines.md yet.");
  names.forEach(c => {
    const v = by[c], r = el("div", "li"), m = el("div", "grow"); m.append(el("div", null, c), el("div", "faint small", v.next ? "Next: " + v.next.title + " · " + fmtDay(v.next.d) : v.open ? "Open items are past due" : "All done"));
    const bar = el("div", "bar"); bar.style.width = "64px"; const f = el("i"); f.style.transform = `scaleX(${v.total ? (v.total - v.open) / v.total : 0})`; bar.append(f);
    r.append(m, bar, el("span", "num small muted", (v.total - v.open) + "/" + v.total)); cs.body.append(r);
  });

  const cal = panel(side, { title: "Calendar · next 7 days", icon: "cal", span: "" }), evs = calendarEvents(D);
  let any = false;
  for (let d = 0; d < 7; d++) {
    const day = new Date(+st + d * 864e5), list = evs.filter(e => sameDay(e.s, day)); if (!list.length) continue; any = true;
    cal.body.append(el("div", "eyebrow mt16", d === 0 ? "Today" : d === 1 ? "Tomorrow" : fmtDay(day)));
    list.forEach(e => { const r = el("div", "li"), m = el("div", "grow"); m.append(el("div", null, e.t), e.loc ? el("div", "faint small", e.loc.split(",")[0]) : null); r.append(el("span", "num muted tm", e.all ? "All day" : fmtTime(e.s)), m); cal.body.append(r); });
  }
  if (!any) empty(cal.body, "cal", "Nothing on the calendar for the next 7 days.");
}

export function register(ctx) {
  registerAction({ id: "open-school", label: "Open deadlines", hint: "School", icon: "flag", run: () => ctx.go("#/school") });
}
