// Today tab → "Daily technical": a question from the weakest due-for-review subtopic.
import { el, btn, chip, empty, ymd } from "../lib.js";
import { loadAll, S, levels, dueCards, logAttempt, pickForSub, save } from "./store.js";
import { weakest } from "./levels.js";
import { ask } from "./runner.js";
import { review } from "./srs.js";
import { subById } from "./topics.js";

function choose() {
  const L = levels(), due = dueCards(), dueSubs = new Set(due.map(q => q.sub)), ranked = weakest(L, 39).map(x => x.s);
  const sub = ranked.find(s => dueSubs.has(s.id)) || ranked.find(s => pickForSub(s.id)) || ranked[0];
  const cards = due.filter(q => q.sub === sub.id);
  return cards.length ? cards[Math.floor(Math.random() * cards.length)] : pickForSub(sub.id, { preferGen: 0.7 });
}

export async function renderDaily(body, ctx) {
  await loadAll(); const today = ymd(new Date()), n = S.attempts.filter(a => a.mode === "daily" && ymd(new Date(a.t)) === today).length;
  const show = () => {
    body.replaceChildren(); const q = choose();
    if (!q) { empty(body, "ib", "Questions appear here once IB Prep has content for your weakest area.", "Open IB Prep", () => ctx.go("#/ib")); return; }
    const box = el("div"); body.append(box);
    ask(box, q, { mode: "daily", limit: 0, last: true, focus: false, onDone: async (s, sec, meta) => {
      await logAttempt(q, "daily", s, sec);
      if (!q.gen) { S.srs.cards[q.id] = review(S.srs.cards[q.id], s >= 1 ? 4 : s > 0 ? 3 : 1, today); save("srs").catch(() => {}); }
      body.replaceChildren(); const d = el("div", "emptys"); d.append(el("div", s >= 1 ? "up" : "warn", s >= 1 ? "Logged: correct" : s > 0 ? "Logged: partly" : "Logged: missed"), el("div", "faint small", subById[q.sub].name));
      const r = el("div", "row"); r.append(btn("Another", show, "sm primary"), btn("IB Prep", () => ctx.go("#/ib"), "sm")); d.append(r); body.append(d); } });
  };
  if (n) { const d = el("div", "emptys"); d.append(el("div", "up", "Daily technical done · " + n + " today"), el("div", "row")); d.lastChild.append(btn("Do another", show, "sm primary"), btn("Open IB Prep", () => ctx.go("#/ib"), "sm")); body.append(d); } else show();
}
