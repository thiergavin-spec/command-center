// Topic map: 10 topics, 39 subtopics. Weights drive the readiness score (what interviews lean on most).
export const TOPICS = [
  { id: "accounting", name: "Accounting", w: 1.5, subs: [
    ["three-statements", "Three statements"], ["statement-links", "How they link"], ["flow-throughs", "Flow-through walk-throughs"], ["working-capital", "Working capital"],
    ["da-capex", "D&A and capex"], ["deferred-taxes", "Deferred taxes"], ["sbc", "Stock-based comp"], ["leases", "Leases"]] },
  { id: "ev", name: "Enterprise vs. equity value", w: 1.0, subs: [["ev-bridge", "The EV bridge"], ["diluted-shares", "Diluted shares (TSM)"], ["ev-inclusions", "What goes in EV"]] },
  { id: "valuation", name: "Valuation", w: 1.2, subs: [["comps", "Trading comps"], ["precedents", "Precedent transactions"], ["multiples", "Multiples and when to use them"]] },
  { id: "dcf", name: "DCF", w: 1.3, subs: [["ufcf", "Unlevered free cash flow"], ["wacc", "WACC and CAPM"], ["terminal-value", "Terminal value"], ["sensitivity", "Sensitivity analysis"], ["dcf-pitfalls", "Common pitfalls"]] },
  { id: "ma", name: "M&A", w: 0.9, subs: [["accretion-dilution", "Accretion / dilution"], ["ppa", "Purchase price allocation"], ["synergies", "Synergies"], ["deal-structures", "Deal structures"]] },
  { id: "lbo", name: "LBO", w: 1.1, subs: [["sources-uses", "Sources and uses"], ["debt-schedule", "Debt schedule"], ["returns", "Returns (IRR / MOIC)"], ["paper-lbo", "Paper LBO"], ["value-creation", "Value creation levers"]] },
  { id: "excel", name: "Excel modeling", w: 0.5, subs: [["shortcuts", "Shortcuts"], ["three-statement-model", "Building a 3-statement model"]] },
  { id: "markets", name: "Markets and deals", w: 0.5, subs: [["recent-deals", "Recent deals"], ["market-awareness", "Market awareness"]] },
  { id: "fit", name: "Fit and behavioral", w: 1.2, rubric: true, subs: [["story", "Your story"], ["why-banking", "Why banking"], ["why-firm", "Why this firm"], ["teamwork-leadership", "Teamwork and leadership"]] },
  { id: "industry", name: "Industry knowledge", w: 0.6, rubric: true, subs: [["bank-tiers", "Bank types and tiers"], ["groups", "Coverage vs. product groups"], ["timeline", "The recruiting timeline"]] }
].map(t => ({ ...t, subs: t.subs.map(([id, name]) => ({ id, name, topic: t.id })) }));

export const SUBS = TOPICS.flatMap(t => t.subs);
export const subById = Object.fromEntries(SUBS.map(s => [s.id, s]));
export const topicById = Object.fromEntries(TOPICS.map(t => [t.id, t]));
export const LEVELS = ["Not started", "Foundations", "Practiced", "Proficient", "Mastery"];
// Target date for the pace planner. main.js sets it from config.json (ib_prep.ready_by); default is 90 days from today.
export let READY_BY = new Date(Date.now() + 90 * 864e5).toLocaleDateString("en-CA");
export const setReadyBy = v => { if (/^\d{4}-\d\d-\d\d$/.test(v || "")) READY_BY = v; };
export const fmtReady = v => new Date(v + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
