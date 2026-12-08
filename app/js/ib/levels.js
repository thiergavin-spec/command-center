// Levels are DERIVED from evidence (guide state + attempt log). They are never stored or self-rated, and they fall when recent accuracy falls.
// Attempt: {t: ISO time, q, topic, sub, mode: flash|timed|mock|daily|lbo|gen|walk, diff: basic|standard|hard, s: 0..1 score, sec}
import { TOPICS, SUBS } from "./topics.js";

export const FLOOR = { 2: 0.70, 3: 0.85, 4: 0.90 };
const last = (a, n) => a.slice(Math.max(0, a.length - n));
const acc = a => a.length ? a.reduce((x, y) => x + y.s, 0) / a.length : null;
const day = t => String(t).slice(0, 10);

// guide: {read: bool, check: bool}; attempts: chronological, this subtopic only. asOf: ISO string (replay), default now.
export function evaluate(guide, attempts, asOf) {
  const A = asOf ? attempts.filter(a => a.t <= asOf) : attempts;
  const std = A.filter(a => (a.diff === "standard" || a.diff === "hard") && a.mode !== "walk");
  const timed = A.filter(a => a.mode === "timed" || (a.mode === "lbo" && a.timed));
  const hard = A.filter(a => a.diff === "hard" && a.mode !== "walk");
  const walk = A.filter(a => a.mode === "walk");
  const out = { level: 0, next: "Read the guide and pass the concept check", detail: {} };
  const c1 = !!(guide && guide.read && guide.check);
  const s2 = last(std, 20), a2 = acc(s2), c2 = c1 && s2.length >= 10 && a2 >= FLOOR[2];
  const s3 = last(timed, 20), a3 = acc(s3), c3 = c2 && s3.length >= 10 && a3 >= FLOOR[3];
  const s4 = last(hard, 20), a4 = acc(s4), hardDays = new Set(hard.map(a => day(a.t))).size, w = last(walk, 3).some(x => x.s >= 0.8);
  const c4 = c3 && hard.length >= 9 && hardDays >= 3 && a4 >= FLOOR[4] && w;
  out.level = c1 ? (c2 ? (c3 ? (c4 ? 4 : 3) : 2) : 1) : 0;
  out.detail = { acc20: a2, nStd: std.length, accTimed: a3, nTimed: timed.length, accHard: a4, nHard: hard.length, hardDays, walkOk: w, guideRead: !!(guide && guide.read), check: !!(guide && guide.check) };
  const pct = x => x == null ? "–" : Math.round(x * 100) + "%";
  out.next = [
    "Read the guide and pass the concept check",
    `10+ standard or hard questions at ≥70% (${std.length} so far, ${pct(a2)} over the last ${s2.length})`,
    `10+ timed answers at ≥85% (${timed.length} so far, ${pct(a3)} over the last ${s3.length})`,
    `Hard questions ≥90% on 3 separate days (${hard.length} attempts on ${hardDays}/3 days, ${pct(a4)}), plus a walk-through ≥80%${w ? " ✓" : ""}`,
    "Mastery reached. Keep accuracy ≥90% on hard questions to hold it."][out.level];
  out.acc = a2 != null ? a2 : acc(A);
  out.n = A.length;
  out.last = A.length ? A[A.length - 1].t : null;
  return out;
}

export function bySub(attempts) { const m = {}; for (const a of attempts) (m[a.sub] = m[a.sub] || []).push(a); return m; }

export function allLevels(attempts, guides, asOf) {
  const m = bySub(attempts), res = {};
  for (const s of SUBS) res[s.id] = evaluate(guides[s.id], m[s.id] || [], asOf);
  return res;
}
export function topicProgress(levels, topic) {
  const subs = topic.subs, pts = subs.reduce((x, s) => x + levels[s.id].level, 0);
  return { avg: pts / subs.length, frac: pts / (subs.length * 4), pts, max: subs.length * 4 };
}
// interview readiness 0..100: weighted mean of level/4 across topics
export function readiness(levels) {
  let num = 0, den = 0;
  for (const t of TOPICS) { num += t.w * topicProgress(levels, t).frac; den += t.w; }
  return Math.round(100 * num / den);
}
// weakest subtopics: lowest level, then lowest recent accuracy, then heavier topic weight first
export function weakest(levels, n = 3) {
  const w = Object.fromEntries(TOPICS.map(t => [t.id, t.w]));
  return SUBS.map(s => ({ s, L: levels[s.id] })).sort((x, y) => (x.L.level - y.L.level) || ((x.L.acc ?? -1) - (y.L.acc ?? -1)) || (w[y.s.topic] - w[x.s.topic])).slice(0, n);
}

// pace: target is level 3 (Proficient) for every subtopic by the ready-by date
export function pace(attempts, guides, readyBy, now = new Date()) {
  const target = 3, cur = allLevels(attempts, guides), prev = allLevels(attempts, guides, new Date(+now - 14 * 864e5).toISOString());
  const daysLeft = Math.max(1, Math.round((new Date(readyBy + "T00:00:00") - new Date(+now).setHours(0, 0, 0, 0)) / 864e5)), weeksLeft = daysLeft / 7;
  const rowFor = subs => {
    const have = subs.reduce((x, s) => x + Math.min(target, cur[s.id].level), 0), before = subs.reduce((x, s) => x + Math.min(target, prev[s.id].level), 0), need = subs.length * target - have;
    const needPerWeek = need / weeksLeft, actual = (have - before) / 2;
    return { need, needPerWeek, actual, onTrack: need <= 0 || actual >= needPerWeek, have, max: subs.length * target };
  };
  return { daysLeft, total: rowFor(SUBS), byTopic: Object.fromEntries(TOPICS.map(t => [t.id, rowFor(t.subs)])) };
}
