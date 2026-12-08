// SM-2 spaced repetition. quality: 0-5 (UI maps Again=1, Hard=3, Good=4, Easy=5).
export const newCard = () => ({ ef: 2.5, reps: 0, interval: 0, due: null, last: null });
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

export function review(card, quality, today) {
  const c = { ...(card || newCard()) };
  if (quality < 3) { c.reps = 0; c.interval = 1; }
  else {
    c.reps += 1;
    c.interval = c.reps === 1 ? 1 : c.reps === 2 ? 6 : Math.round(c.interval * c.ef);
  }
  c.ef = Math.max(1.3, c.ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  c.due = addDays(today, c.interval); c.last = today;
  return c;
}
export const isDue = (card, today) => !card || !card.due || card.due <= today;
