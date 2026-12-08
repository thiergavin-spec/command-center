// Integrity of the shipped IB content in content/ib-prep (guides + questions).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TOPICS, SUBS } from "../app/js/ib/topics.js";

const D = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "content", "ib-prep");
const guides = {}, qs = [];
for (const t of TOPICS) {
  Object.assign(guides, JSON.parse(fs.readFileSync(path.join(D, "guides", t.id + ".json"))));
  for (const q of JSON.parse(fs.readFileSync(path.join(D, "questions", t.id + ".json")))) qs.push({ ...q, topic: t.id });
}
test("every subtopic has a complete guide", () => {
  for (const s of SUBS) {
    const g = guides[s.id]; assert.ok(g, "missing guide " + s.id);
    for (const k of ["core", "model", "questions", "mistakes", "reading", "check", "example"]) assert.ok(g[k] && g[k].length !== 0, `${s.id}.${k}`);
    assert.ok(g.example.setup && g.example.steps.length && g.example.answer, s.id + " example");
    assert.equal(g.check.length, 3); for (const c of g.check) assert.ok(c.answer >= 0 && c.answer < c.options.length);
    assert.ok(g.reading.length >= 2, s.id + " reading");
    for (const r of g.reading) assert.ok(!r.url || r.url.startsWith("https://"), r.url);
  }
});
test("question bank: ids unique, flagged unverified, coverage rules hold", () => {
  assert.equal(new Set(qs.map(q => q.id)).size, qs.length);
  for (const q of qs) { assert.ok(q.q && q.a && q.rubric.length >= 1, q.id); assert.equal(q.verified, false); assert.ok(["basic", "standard", "hard"].includes(q.diff)); assert.ok(SUBS.some(s => s.id === q.sub)); }
  for (const t of TOPICS) assert.ok(qs.filter(q => q.topic === t.id && !q.walk).length >= 25, t.id + " needs >=25");
  for (const s of SUBS) {
    const w = qs.filter(q => q.sub === s.id && !q.walk);
    assert.ok(w.length >= 5, s.id + " has " + w.length); assert.ok(w.filter(q => q.diff === "hard").length >= 2, s.id + " hard");
    assert.ok(qs.some(q => q.sub === s.id && q.walk), s.id + " needs a walk-through prompt");
  }
});
test("no reading link outside the verified list", () => {
  const hosts = new Set(["breakingintowallstreet.com", "mergersandinquisitions.com", "www.wallstreetprep.com", "macabacus.com"]);
  for (const g of Object.values(guides)) for (const r of g.reading) if (r.url) assert.ok(hosts.has(new URL(r.url).host), r.url);
});
