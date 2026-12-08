// IB Prep weekly summary for /weekly. Uses the app's own level logic (single source of truth). Usage: node server/ib_weekly.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SUBS, LEVELS, READY_BY } from "../app/js/ib/topics.js";
import { allLevels, readiness, weakest, pace } from "../app/js/ib/levels.js";

const ROOT = process.env.CC_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const D = path.join(process.env.CC_DATA || path.join(ROOT, "data"), "ib-prep");
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(D, f))); } catch { return d; } };
const attempts = (() => { try { return fs.readFileSync(path.join(D, "attempts.jsonl"), "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)).sort((a, b) => a.t < b.t ? -1 : 1); } catch { return []; } })();
const guides = rd("guide-state.json", {}), goals = rd("goals.json", { readyBy: (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"))).ib_prep.ready_by || READY_BY; } catch { return READY_BY; } })() });
const now = new Date(), wk = new Date(+now - 7 * 864e5).toISOString(), wk2 = new Date(+now - 14 * 864e5).toISOString();
const L = allLevels(attempts, guides), L0 = allLevels(attempts, guides, wk);
const mean = a => a.length ? Math.round(100 * a.reduce((x, y) => x + y.s, 0) / a.length) : null;
const thisW = attempts.filter(a => a.t > wk), lastW = attempts.filter(a => a.t > wk2 && a.t <= wk);
const days = new Set(attempts.map(a => new Date(a.t).toLocaleDateString("en-CA")));
let streak = 0; const d = new Date(); if (!days.has(d.toLocaleDateString("en-CA"))) d.setDate(d.getDate() - 1);
while (days.has(d.toLocaleDateString("en-CA"))) { streak++; d.setDate(d.getDate() - 1); }
const ch = SUBS.filter(s => L[s.id].level !== L0[s.id].level);
const p = pace(attempts, guides, goals.readyBy, now);
console.log(`IB Prep (as of ${now.toLocaleDateString("en-CA")})`);
console.log(`Readiness ${readiness(L)}% · streak ${streak}d · ${thisW.length} attempts this week (${lastW.length} the week before)`);
console.log(`Accuracy this week ${mean(thisW) ?? "n/a"}% vs prior week ${mean(lastW) ?? "n/a"}%`);
console.log(ch.length ? "Level changes: " + ch.map(s => `${s.name} ${L0[s.id].level}→${L[s.id].level}`).join("; ") : "Level changes: none this week");
console.log(`Weakest: ${weakest(L, 3).map(x => `${x.s.name} (${LEVELS[x.L.level]})`).join("; ")}`);
console.log(`Pace to ${goals.readyBy}: ${p.daysLeft} days, ${p.total.need} level-ups to go, ${p.total.onTrack ? "on track" : "behind (need " + p.total.needPerWeek.toFixed(1) + "/week)"}`);
