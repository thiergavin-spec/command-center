// IB Prep state. Persisted as JSON/JSONL in <root>/data/ib-prep/ via the local server. Levels are always derived (levels.js).
import { api, ymd } from "../lib.js";
import { TOPICS, subById, READY_BY } from "./topics.js";
import { allLevels } from "./levels.js";
import { isDue } from "./srs.js";
import { make } from "./gen.js";

const P = "ib-prep/";
export const S = { ready: false, attempts: [], guideState: {}, srs: { cards: {} }, mocks: [], pipeline: { items: [] }, goals: { readyBy: READY_BY, weekly: [] }, questions: {}, guides: {}, sess: "s" + Date.now().toString(36), _lv: null };

function parseLines(t) { return t.split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }

export async function loadAll(force) {
  if (S.ready && !force) return S;
  const [att, gs, srs, mocks, pipe, goals, ...rest] = await Promise.all([
    api.text(P + "attempts.jsonl"), api.get(P + "guide-state.json", {}), api.get(P + "srs.json", { cards: {} }), api.get(P + "mocks.json", []),
    api.get(P + "pipeline.json", { items: [] }), api.get(P + "goals.json", { readyBy: READY_BY, weekly: [] }),
    ...TOPICS.map(t => api.get(P + "questions/" + t.id + ".json", [])), ...TOPICS.map(t => api.get(P + "guides/" + t.id + ".json", {}))]);
  S.attempts = parseLines(att).sort((a, b) => (a.t < b.t ? -1 : 1)); S.guideState = gs; S.srs = srs; S.mocks = mocks; S.pipeline = pipe; S.goals = { readyBy: READY_BY, weekly: [], ...goals };
  TOPICS.forEach((t, i) => { S.questions[t.id] = rest[i]; S.guides[t.id] = rest[TOPICS.length + i]; });
  S.ready = true; S._lv = null; return S;
}
export const levels = () => S._lv || (S._lv = allLevels(S.attempts, S.guideState));
export const allQuestions = () => TOPICS.flatMap(t => (S.questions[t.id] || []).map(q => ({ ...q, topic: t.id })));
export const guideFor = sub => (S.guides[subById[sub].topic] || {})[sub] || null;

export async function logAttempt(q, mode, s, sec) {
  const a = { t: new Date().toISOString(), q: q.id, topic: subById[q.sub].topic, sub: q.sub, mode, diff: q.diff || "standard", s: Math.round(s * 100) / 100, sec: Math.round(sec || 0), sess: S.sess };
  if (mode === "lbo") a.timed = true;
  S.attempts.push(a); S._lv = null;
  try { await api.append(P + "attempts.jsonl", a); } catch { /* shown by caller via toast on next save */ }
  return a;
}
const saveKey = { guideState: "guide-state.json", srs: "srs.json", mocks: "mocks.json", pipeline: "pipeline.json", goals: "goals.json" };
export const save = key => api.put(P + saveKey[key], S[key]);

export async function setGuide(sub, patch) { S.guideState[sub] = { ...(S.guideState[sub] || {}), ...patch }; S._lv = null; await save("guideState"); }

// ---- streak, heatmap, minutes ----
export function activity() {
  const days = {}, mins = {};
  for (const a of S.attempts) { const d = a.t.slice(0, 10), local = ymd(new Date(a.t)); void d; days[local] = (days[local] || 0) + 1; mins[a.topic] = (mins[a.topic] || 0) + (a.sec || 20) / 60; }
  let streak = 0; const d = new Date(); if (!days[ymd(d)]) d.setDate(d.getDate() - 1);
  while (days[ymd(d)]) { streak++; d.setDate(d.getDate() - 1); }
  return { days, mins, streak, total: S.attempts.length };
}

// ---- picking questions ----
export function dueCards(today = ymd(new Date())) { return allQuestions().filter(q => !q.walk && isDue(S.srs.cards[q.id], today)); }
export function chooseDiff(level) { const r = Math.random(); return level <= 1 ? (r < .6 ? "basic" : "standard") : level === 2 ? (r < .6 ? "standard" : r < .8 ? "basic" : "hard") : (r < .6 ? "hard" : "standard"); }
// one question for a subtopic: generated if available (alternating with written), else written
export function pickForSub(sub, { preferGen = null, mode } = {}) {
  const L = levels()[sub].level, diff = chooseDiff(L), written = allQuestions().filter(q => q.sub === sub && !q.walk);
  const gen = Math.random() < (preferGen == null ? 0.5 : preferGen) ? make(sub, diff) : null;
  if (gen) return gen;
  const w = written.filter(q => q.diff === diff), pool = w.length ? w : written;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : make(sub, null);
}
