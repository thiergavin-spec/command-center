import { api, sameDay } from "./lib.js";

export function deadlineItems(D) {
  const all = [...(D.deadlines || []), ...(D.events || []).filter(e => e.kind === "deadline")], seen = new Set(), out = [];
  for (const x of all) {
    const key = (x.course || "") + "|" + x.title + "|" + x.start; if (seen.has(key)) continue; seen.add(key);
    out.push({ key, course: x.course || x.calendar || "General", title: x.title, d: new Date(x.start), allday: !!x.allday, weight: x.weight || "" });
  }
  return out.sort((a, b) => a.d - b.d);
}
export function calendarEvents(D) {
  const ev = [], seen = new Set();
  for (const e of D.events || []) if (e.kind === "event") ev.push({ t: e.title, s: new Date(e.start), e: new Date(e.end), all: e.allday, cal: e.calendar, loc: e.location || "" });
  for (const e of (D.ai || {}).google_events || []) ev.push({ t: e.title, s: new Date(e.start), e: new Date(e.end), all: e.all_day, cal: e.calendar, loc: "" });
  return ev.filter(e => { if (isNaN(e.s)) return false; const k = e.t + e.s.getTime(); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.s - b.s);
}
export const eventsOn = (D, day) => calendarEvents(D).filter(e => sameDay(e.s, day));

// done-state lives in <root>/data/done.json
let doneCache = null;
export async function loadDone() { doneCache = await api.get("done.json", {}); return doneCache; }
export const isDone = k => !!(doneCache && doneCache[k]);
export async function setDone(item, flag) {
  doneCache = doneCache || {};
  if (flag) doneCache[item.key] = { title: item.title, course: item.course, done_at: new Date().toISOString() }; else delete doneCache[item.key];
  await api.put("done.json", doneCache);
}

// network follow-ups added inside the app (the CSV tracker stays the source of truth for outreach rows)
export const loadNetwork = () => api.get("network.json", { followups: [], notes: {} });
export const saveNetwork = obj => api.put("network.json", obj);
