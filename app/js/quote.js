import { el, spark, countUp } from "./lib.js";

export const dpFor = sym => sym === "EURUSD=X" ? 4 : sym === "^TNX" ? 3 : 2;
export function changeText(m) {
  const up = m.pct >= 0;
  return (up ? "▲ " : "▼ ") + (m.symbol === "^TNX" ? (m.change * 100).toFixed(1) + " bp" : (up ? "+" : "") + m.pct.toFixed(2) + "%");
}
// one quote line: name · sparkline · price · change
export function quoteRow(m, { compact = false } = {}) {
  const r = el("div", "qrow" + (compact ? " compact" : ""));
  r.append(el("span", "qn", m.name));
  if (m.price == null) { r.append(el("span"), el("span", "num faint", "n/a"), el("span", "num faint", "—")); return r; }
  const up = m.pct >= 0, px = el("span", "num qp"); countUp(px, m.price, dpFor(m.symbol));
  r.append(spark(m.hist, up), px, el("span", "num qc " + (up ? "up" : "down"), changeText(m)));
  return r;
}

// dense tile for the Markets tab: name + change chip, big price, wide sparkline, prior close
export function quoteTile(m) {
  const t = el("div", "qtile");
  if (m.price == null) { t.append(el("div", "qn", m.name), el("div", "num faint", "n/a")); return t; }
  const up = m.pct >= 0, top = el("div", "row"), px = el("div", "num qbig");
  top.append(el("span", "qn grow", m.name), el("span", "num qc " + (up ? "up" : "down"), changeText(m))); countUp(px, m.price, dpFor(m.symbol));
  const sp = spark(m.hist, up, 160, 30); sp.setAttribute("preserveAspectRatio", "none"); sp.removeAttribute("width"); sp.removeAttribute("height"); sp.classList.add("qspark");
  t.append(top, px, sp, el("div", "faint small", "prev " + m.prev.toLocaleString(undefined, { maximumFractionDigits: dpFor(m.symbol) }) + " · " + m.asof + (m.delayed ? " · delayed" : "")));
  return t;
}
