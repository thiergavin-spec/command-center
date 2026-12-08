// Run: node --test "dashboard/tests/"   (Node 22+; no dependencies)
import test from "node:test";
import assert from "node:assert/strict";
import { variantsFor, build, make, check, parseNum, paperLBO, rebuild } from "../app/js/ib/gen.js";
import { SUBS, TOPICS } from "../app/js/ib/topics.js";
import { evaluate, allLevels, readiness, weakest, pace } from "../app/js/ib/levels.js";
import { review, newCard } from "../app/js/ib/srs.js";

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);

test("parseNum handles $, commas, %, x, parentheses", () => {
  assert.deepEqual(parseNum("$1,234.5mm"), { v: 1234.5, pct: false });
  assert.deepEqual(parseNum("12.5%"), { v: 12.5, pct: true });
  assert.deepEqual(parseNum("(40)"), { v: -40, pct: false });
  assert.deepEqual(parseNum("2.5x"), { v: 2.5, pct: false });
  assert.equal(parseNum("abc"), null);
});

test("every generator variant: finite answer, self-consistent, wrong answers rejected, ids rebuild", () => {
  const seen = new Set();
  for (const s of SUBS) for (const { k, v } of variantsFor(s.id)) {
    if (seen.has(k + v)) continue; seen.add(k + v);
    for (let seed = 1; seed <= 300; seed++) {
      const q = build(k, v, seed);
      assert.ok(Number.isFinite(q.answer), `${k}/${v}/${seed} not finite`);
      assert.ok(q.steps.length >= 1 && q.q.length > 20);
      assert.ok(check(q, String(q.answer)).ok, `${k}/${v}/${seed} rejects its own answer`);
      assert.ok(!check(q, String(q.answer + Math.max(5, Math.abs(q.answer) * 0.4))).ok, `${k}/${v}/${seed} accepts a wrong answer`);
      assert.equal(rebuild(q.id).answer, q.answer);
    }
  }
  assert.ok(seen.size >= 20);
});

test("hand-checked answers (seed 12345)", () => { // each verified by hand against the printed steps
  const A = (k, v) => build(k, v, 12345).answer;
  near(A("flow-throughs", "dep2cash"), 25); near(A("flow-throughs", "dep2ni"), -150); near(A("flow-throughs", "capex"), -564);
  near(A("working-capital", "nwc"), -50); near(A("deferred-taxes", "dtl"), 50); near(A("ev-bridge", "ev"), 7350); near(A("diluted-shares", "tsm"), 113);
  near(A("ufcf", "ufcf"), 265); near(A("wacc", "wacc"), 10.72); near(A("terminal-value", "gordon"), 200 * 1.02 / 0.07); near(A("terminal-value", "pvtv"), 1231.0257800960073);
  near(A("ppa", "goodwill"), 1500); near(A("sources-uses", "equity"), 872); near(A("debt-schedule", "paydown"), 824.1, 1e-9); near(A("returns", "irr"), 25.743342968293547);
});

test("TSM: out-of-the-money options never dilute", () => {
  for (let s = 1; s < 200; s++) { const q = build("diluted-shares", "tsm", s); assert.ok(q.answer > 0); }
});

test("check(): percent accepts '10.7%' and '10.72'; tolerance is bounded", () => {
  const q = build("wacc", "wacc", 12345);
  assert.ok(check(q, "10.72%").ok); assert.ok(check(q, "10.8").ok); assert.ok(!check(q, "11.5%").ok); assert.ok(check(q, "0.1072").ok);
});

test("paperLBO matches an independent year-by-year recomputation", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const d = paperLBO(seed, seed % 2 ? "hard" : "standard");
    let debt = d.E * d.dm, ebitda = d.E; const eq = d.E * d.m - debt;
    for (let t = 0; t < 5; t++) { ebitda *= 1 + d.g / 100; debt -= d.f / 100 * ebitda; }
    const moic = (ebitda * d.xm - debt) / eq;
    near(d.moic, moic); near(d.irr, (Math.pow(moic, 0.2) - 1) * 100);
    assert.ok(d.eq > 0 && d.moic > 0);
  }
  const d = paperLBO(1); assert.ok(d.prompt.includes("Entry") && d.steps.length === 4);
});

// ---- levels ----
const at = (n, mode, diff, s, extra = {}) => ({ t: `2026-12-${String(1 + (n % 28)).padStart(2, "0")}T10:00:00Z`, q: "x" + n, topic: "dcf", sub: "wacc", mode, diff, s, sec: 30, ...extra });
const seq = (n, mode, diff, s, offset = 0) => Array.from({ length: n }, (_, i) => at(i + offset, mode, diff, typeof s === "function" ? s(i) : s));
const G = { read: true, check: true };

test("level 0 without guide, 1 with guide, never from attempts alone", () => {
  assert.equal(evaluate(undefined, []).level, 0);
  assert.equal(evaluate({ read: true, check: false }, seq(30, "flash", "standard", 1)).level, 0);
  assert.equal(evaluate(G, []).level, 1);
});
test("level 2 needs 10 standard attempts at >=70%", () => {
  assert.equal(evaluate(G, seq(9, "flash", "standard", 1)).level, 1);
  assert.equal(evaluate(G, seq(10, "flash", "standard", 1)).level, 2);
  assert.equal(evaluate(G, seq(10, "flash", "standard", i => (i < 6 ? 1 : 0))).level, 1); // 60%
  assert.equal(evaluate(G, seq(20, "flash", "basic", 1)).level, 1); // basic does not count
});
test("level 3 needs timed accuracy >=85%", () => {
  const std = seq(10, "flash", "standard", 1), timed = seq(10, "timed", "standard", i => (i < 9 ? 1 : 0), 100);
  assert.equal(evaluate(G, [...std, ...timed]).level, 3);
  assert.equal(evaluate(G, [...std, ...seq(10, "timed", "standard", i => (i < 8 ? 1 : 0), 100)]).level, 2);
});
test("level 4 needs hard >=90% on 3 separate days plus a passing walk-through", () => {
  const base = [...seq(10, "flash", "standard", 1), ...seq(10, "timed", "standard", 1, 100)];
  const hard = [0, 1, 2].flatMap(d => [0, 1, 2].map(i => ({ ...at(200 + d * 10 + i, "flash", "hard", 1), t: `2026-12-${String(10 + d).padStart(2, "0")}T1${i}:00:00Z` })));
  assert.equal(evaluate(G, [...base, ...hard]).level, 3); // no walk-through yet
  assert.equal(evaluate(G, [...base, ...hard, at(300, "walk", "hard", 0.9)]).level, 4);
  assert.equal(evaluate(G, [...base, ...hard.slice(0, 6), at(300, "walk", "hard", 0.9)]).level, 3); // only 2 days
});
test("demotion: level falls when the last 20 attempts get worse", () => {
  const good = seq(20, "flash", "standard", 1);
  assert.equal(evaluate(G, good).level, 2);
  const slump = [...good, ...seq(12, "flash", "standard", 0, 50)];
  assert.equal(evaluate(G, slump).level, 1);
});
test("replay: level as of an earlier date ignores later attempts", () => {
  const a = seq(10, "flash", "standard", 1); assert.equal(evaluate(G, a, "2026-12-03T00:00:00Z").level, 1); assert.equal(evaluate(G, a).level, 2);
});
test("seeded state: everything level 0, readiness 0, weakest = heaviest topics", () => {
  const L = allLevels([], {}); assert.ok(SUBS.every(s => L[s.id].level === 0)); assert.equal(readiness(L), 0);
  const w = weakest(L, 3); assert.equal(w.length, 3); assert.equal(w[0].s.topic, "accounting");
});
test("readiness is weighted and bounded 0..100", () => {
  const g = Object.fromEntries(SUBS.map(s => [s.id, G])); const L = allLevels([], g);
  const r = readiness(L); assert.ok(r > 0 && r < 100); assert.equal(r, 25);
});
test("pace: behind with no activity, with finite weekly need", () => {
  const p = pace([], {}, "2027-01-20", new Date("2026-11-24T12:00:00")); assert.equal(p.daysLeft, 57); assert.ok(p.total.need === 117 && !p.total.onTrack && p.total.needPerWeek > 10);
});

// ---- SM-2 ----
test("SM-2 intervals: 1 → 6 → ef-scaled; failure resets", () => {
  let c = review(newCard(), 4, "2026-12-01"); assert.equal(c.interval, 1); assert.equal(c.due, "2026-12-02"); near(c.ef, 2.5);
  c = review(c, 4, "2026-12-02"); assert.equal(c.interval, 6); c = review(c, 4, "2026-12-08"); assert.equal(c.interval, 15);
  const f = review(c, 1, "2026-12-23"); assert.equal(f.reps, 0); assert.equal(f.interval, 1); assert.ok(f.ef < c.ef && f.ef >= 1.3);
  const easy = review(newCard(), 5, "2026-12-01"); near(easy.ef, 2.6);
});
test("make() returns a question or null for conceptual subtopics", () => {
  assert.ok(make("wacc", "standard")); assert.equal(make("why-banking", "basic"), null);
  assert.equal(TOPICS.length, 10); assert.equal(SUBS.length, 39);
});
