import { el, registerAction, reportLink } from "../lib.js";
import { loadAll, S } from "../ib/store.js";
import { SUBS, topicById, fmtReady } from "../ib/topics.js";
import { renderHome, renderTopic } from "../ib/home.js";
import { renderGuide } from "../ib/guide.js";
import { renderDrill } from "../ib/drill.js";
import { renderMock } from "../ib/mock.js";
import { renderLBO } from "../ib/lbo.js";
import { renderTrack } from "../ib/track.js";

export async function load() { await loadAll(); return null; }

const NAV = [["#/ib", "Map", ""], ["#/ib/drill/timed/all", "Drill", "drill"], ["#/ib/mock", "Mock", "mock"], ["#/ib/lbo", "Paper LBO", "lbo"], ["#/ib/track", "Trackers", "track"]];

export function render(root, ctx) {
  const [view, a, b, c] = ctx.path, nav = el("nav", "ibnav", null, { "aria-label": "IB Prep sections" });
  NAV.forEach(([href, label, key]) => { const x = el("a", (key === (view || "") || (!view && !key) || (key === "" && (view === "topic" || view === "guide"))) ? "on" : "", label, { href }); nav.append(x); });
  const home = !view || view === "topic" || view === "guide";
  root.append(nav);
  if (!view) { const h = el("div", "page-h"), t = el("div"); t.append(el("div", "eyebrow", "Target ready-by " + fmtReady(S.goals.readyBy)), el("h1", null, "IB Prep")); h.append(t); root.append(h); renderHome(root, ctx); }
  else if (view === "topic") renderTopic(root, ctx, a);
  else if (view === "guide") renderGuide(root, ctx, a);
  else if (view === "drill") renderDrill(root, ctx, a || "timed", b || "all", c);
  else if (view === "mock") renderMock(root, ctx);
  else if (view === "lbo") renderLBO(root, ctx);
  else if (view === "track") renderTrack(root, ctx);
  else renderHome(root, ctx);
  const foot = el("p", "faint small mt24", "Questions and guides are AI-generated and marked unverified. Found a wrong answer? ");
  foot.append(reportLink({}, "small"), document.createTextNode(".")); root.append(foot);
}

export function register(ctx) {
  registerAction({ id: "start-drill", label: "Start drill", hint: "IB Prep", icon: "bolt", keywords: "timed practice", run: () => ctx.go("#/ib/drill/timed/all") });
  registerAction({ id: "start-flash", label: "Start flashcards", hint: "IB Prep", icon: "book", keywords: "spaced repetition review", run: () => ctx.go("#/ib/drill/flash/all") });
  registerAction({ id: "paper-lbo", label: "Paper LBO", hint: "IB Prep", icon: "target", run: () => ctx.go("#/ib/lbo") });
  registerAction({ id: "mock-interview", label: "Start mock interview", hint: "IB Prep", icon: "mic", run: () => ctx.go("#/ib/mock") });
  registerAction({ id: "log-mock", label: "Log mock interview", hint: "IB Prep", icon: "plus", keywords: "tracker", run: () => { ctx.go("#/ib/track"); setTimeout(() => { const i = document.getElementById("mock-date"); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } }, 800); } });
  SUBS.forEach(s => registerAction({ id: "guide-" + s.id, label: "Open " + s.name + " guide", hint: topicById[s.topic].name, icon: "book", keywords: topicById[s.topic].name, run: () => ctx.go("#/ib/guide/" + s.id) }));
}
