// Number drills: random inputs from a seed, answers computed by code. Question id = "gen:<sub>:<variant>:<seed>" so any drill can be regenerated and re-checked.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ri = (r, lo, hi, step = 1) => lo + Math.floor(r() * ((hi - lo) / step + 1)) * step;
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const $m = n => (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + "mm";
const $ = n => "$" + (Math.round(n * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });
const pc = n => (Math.round(n * 100) / 100) + "%";
const R2 = x => Math.round(x * 100) / 100;

// each variant: (r) => { diff, q, answer, unit: "$mm"|"$"|"%"|"x"|"mm", tol (relative; abs for % / x), steps[] }
const V = {
  "flow-throughs": {
    dep2cash(r) { const X = ri(r, 10, 100, 10), T = ri(r, 20, 40, 5); const a = X * T / 100;
      return { diff: "basic", q: `Depreciation expense increases by ${$m(X)}. The tax rate is ${T}%. What is the change in ending cash? (Enter a negative number for a decrease.)`, answer: a, unit: "$mm",
        steps: [`Pre-tax income falls by ${$m(X)}`, `Taxes fall by ${$m(X)} × ${T}% = ${$m(a)}`, `Net income falls by ${$m(X - a)}; add back the ${$m(X)} non-cash charge`, `Cash change = +${$m(a)} (the tax shield)`] }; },
    dep2ni(r) { const X = ri(r, 20, 200, 10), T = ri(r, 20, 40, 5); const a = -X * (1 - T / 100);
      return { diff: "basic", q: `Depreciation expense increases by ${$m(X)} at a ${T}% tax rate. What is the change in net income?`, answer: a, unit: "$mm", steps: [`ΔNI = −${$m(X)} × (1 − ${T}%) = ${$m(a)}`] }; },
    writedown(r) { const X = ri(r, 10, 100, 10), T = ri(r, 20, 40, 5); const a = X * T / 100;
      return { diff: "standard", q: `A company writes down ${$m(X)} of inventory (non-cash, tax-deductible at ${T}%). What is the change in cash?`, answer: a, unit: "$mm",
        steps: ["Pre-tax income −" + $m(X), `Tax expense falls ${$m(a)}`, "Non-cash charge is added back in CFO", `Cash change = +${$m(a)}`] }; },
    capex(r) { const X = ri(r, 100, 600, 100), n = pick(r, [5, 10]), T = ri(r, 20, 40, 5); const a = -X + (X / n) * T / 100;
      return { diff: "hard", q: `A company buys ${$m(X)} of equipment with cash, depreciated straight-line over ${n} years, tax rate ${T}%. What is the change in cash at the end of year 1 versus not buying it?`, answer: a, unit: "$mm",
        steps: [`Cash out for the purchase: −${$m(X)}`, `Year-1 depreciation = ${$m(X / n)}`, `Tax shield = ${$m(X / n)} × ${T}% = ${$m((X / n) * T / 100)}`, `Total = ${$m(a)}`] }; }
  },
  sbc: {
    sbc(r) { const X = ri(r, 10, 100, 10), T = ri(r, 20, 40, 5); const a = X * T / 100;
      return { diff: "standard", q: `A company records ${$m(X)} of stock-based compensation (non-cash, assume tax-deductible at ${T}%). What is the change in cash?`, answer: a, unit: "$mm",
        steps: [`Expense lowers pre-tax income by ${$m(X)}`, `Taxes fall ${$m(a)}`, "SBC is added back as non-cash", `Cash change = +${$m(a)}`] }; }
  },
  "working-capital": {
    nwc(r) { const a = ri(r, 10, 60, 5), b = ri(r, 10, 60, 5), c = ri(r, 10, 60, 5), v = -a - b + c;
      return { diff: "standard", q: `Accounts receivable rises ${$m(a)}, inventory rises ${$m(b)}, and accounts payable rises ${$m(c)}. What is the impact on cash flow from operations?`, answer: v, unit: "$mm",
        steps: ["Increase in an asset uses cash; increase in a liability provides cash", `−${a} − ${b} + ${c} = ${v}`] }; }
  },
  "deferred-taxes": {
    dtl(r) { const X = ri(r, 20, 200, 10), T = ri(r, 20, 40, 5), a = X * T / 100;
      return { diff: "standard", q: `Tax depreciation exceeds book depreciation by ${$m(X)} this year. The tax rate is ${T}%. By how much does the deferred tax liability increase?`, answer: a, unit: "$mm",
        steps: [`Cash taxes are lower than book taxes by ${$m(X)} × ${T}%`, `DTL increases by ${$m(a)}`] }; }
  },
  ufcf: {
    ufcf(r) { const E = ri(r, 100, 400, 20), T = ri(r, 20, 30, 5), D = ri(r, 20, 60, 10), C = ri(r, 30, 90, 10), N = ri(r, 5, 25, 5), v = E * (1 - T / 100) + D - C - N;
      return { diff: "standard", q: `EBIT ${$m(E)}, tax rate ${T}%, D&A ${$m(D)}, capex ${$m(C)}, increase in net working capital ${$m(N)}. What is unlevered free cash flow?`, answer: v, unit: "$mm",
        steps: [`NOPAT = ${E} × (1 − ${T}%) = ${R2(E * (1 - T / 100))}`, `+ D&A ${D} − capex ${C} − ΔNWC ${N}`, `UFCF = ${R2(v)}`] }; }
  },
  wacc: {
    wacc(r) { const E = ri(r, 600, 1200, 100), D = ri(r, 200, 600, 100), rf = ri(r, 3, 5, 0.5), b = ri(r, 80, 150, 10) / 100, erp = ri(r, 5, 6.5, 0.5), kd = ri(r, 4, 8, 1), T = ri(r, 20, 30, 5);
      const ke = rf + b * erp, w = E / (E + D) * ke + D / (E + D) * kd * (1 - T / 100);
      return { diff: "standard", q: `Equity ${$m(E)}, debt ${$m(D)}, risk-free ${pc(rf)}, beta ${b}, equity risk premium ${pc(erp)}, pre-tax cost of debt ${pc(kd)}, tax rate ${T}%. What is WACC?`, answer: w, unit: "%", tolAbs: 0.15,
        steps: [`Cost of equity = ${rf}% + ${b} × ${erp}% = ${R2(ke)}%`, `E/(D+E) = ${R2(E / (E + D) * 100)}%, D/(D+E) = ${R2(D / (E + D) * 100)}%`, `After-tax Kd = ${kd}% × (1 − ${T}%) = ${R2(kd * (1 - T / 100))}%`, `WACC = ${R2(w)}%`] }; }
  },
  "terminal-value": {
    gordon(r) { const F = ri(r, 80, 200, 10), g = ri(r, 2, 3, 0.5), w = ri(r, 8, 11, 1), v = F * (1 + g / 100) / ((w - g) / 100);
      return { diff: "standard", q: `Final-year unlevered FCF is ${$m(F)}. WACC is ${w}% and perpetuity growth is ${g}%. What is the terminal value (Gordon growth) at the end of the final year?`, answer: v, unit: "$mm",
        steps: [`TV = FCF × (1 + g) / (WACC − g)`, `= ${F} × ${1 + g / 100} / (${w}% − ${g}%)`, `= ${$m(v)}`] }; },
    pvtv(r) { const F = ri(r, 80, 200, 10), g = ri(r, 2, 3, 0.5), w = ri(r, 8, 11, 1), n = pick(r, [5, 7, 10]), tv = F * (1 + g / 100) / ((w - g) / 100), v = tv / Math.pow(1 + w / 100, n);
      return { diff: "hard", q: `Final-year (year ${n}) FCF is ${$m(F)}, WACC ${w}%, perpetuity growth ${g}%. What is the present value of the terminal value today?`, answer: v, unit: "$mm",
        steps: [`TV = ${F} × ${1 + g / 100} / (${w}% − ${g}%) = ${$m(tv)}`, `Discount ${n} years at ${w}%: ÷ ${R2(Math.pow(1 + w / 100, n))}`, `PV = ${$m(v)}`] }; },
    impliedg(r) { const F = ri(r, 80, 200, 10), w = ri(r, 8, 9, 1), m = pick(r, [14, 16, 18]), tv = F * m, g = (tv * w / 100 - F) / (tv + F) * 100;
      return { diff: "hard", q: `Final-year FCF is ${$m(F)} and WACC is ${w}%. An exit multiple gives a terminal value of ${$m(tv)} (${m}x FCF). What perpetuity growth rate does that imply?`, answer: g, unit: "%", tolAbs: 0.15,
        steps: ["TV = FCF(1+g)/(WACC−g), so g = (TV × WACC − FCF) / (TV + FCF)", `= (${tv} × ${w / 100} − ${F}) / (${tv} + ${F})`, `g = ${R2(g)}%`] }; }
  },
  sensitivity: {
    sens(r) { const F = ri(r, 80, 200, 10), g = 2.5, w = ri(r, 8, 10, 1), tv = x => F * (1 + g / 100) / ((x - g) / 100), v = tv(w + 1);
      return { diff: "standard", q: `Final-year FCF ${$m(F)}, growth ${g}%, base WACC ${w}%. If WACC rises by 1 percentage point, what is the new Gordon-growth terminal value?`, answer: v, unit: "$mm",
        steps: [`New WACC = ${w + 1}%`, `TV = ${F} × ${1 + g / 100} / (${w + 1}% − ${g}%) = ${$m(v)}`, `For reference, base TV = ${$m(tv(w))}`] }; }
  },
  "ev-bridge": {
    ev(r) { const P = ri(r, 20, 80, 5), S = ri(r, 50, 200, 10), D = ri(r, 100, 800, 50), C = ri(r, 50, 400, 50), pref = ri(r, 0, 100, 50), v = P * S + D + pref - C;
      return { diff: "basic", q: `Share price ${$(P)}, ${S}mm diluted shares, debt ${$m(D)}, cash ${$m(C)}, preferred stock ${$m(pref)}. What is enterprise value?`, answer: v, unit: "$mm",
        steps: [`Equity value = ${P} × ${S} = ${$m(P * S)}`, `+ debt ${D} + preferred ${pref} − cash ${C}`, `EV = ${$m(v)}`] }; },
    eq(r) { const EV = ri(r, 1000, 5000, 250), D = ri(r, 200, 1200, 100), C = ri(r, 50, 500, 50), v = EV - D + C;
      return { diff: "basic", q: `Enterprise value is ${$m(EV)}, debt ${$m(D)}, cash ${$m(C)}. What is equity value?`, answer: v, unit: "$mm", steps: [`Equity = EV − debt + cash = ${EV} − ${D} + ${C} = ${$m(v)}`] }; }
  },
  "diluted-shares": {
    tsm(r) { const P = ri(r, 20, 60, 5), S = ri(r, 80, 200, 10), K = P - ri(r, 5, 15, 5), N = ri(r, 4, 20, 2), v = S + N - N * K / P;
      return { diff: "standard", q: `Share price ${$(P)}, ${S}mm basic shares, ${N}mm options with a ${$(K)} strike. How many diluted shares (mm) under the treasury stock method?`, answer: v, unit: "mm", tolAbs: 0.05,
        steps: [`Options are in the money (${K} < ${P})`, `Proceeds = ${N} × ${K} = ${N * K}; buyback = ${N * K} / ${P} = ${R2(N * K / P)}mm shares`, `Diluted = ${S} + ${N} − ${R2(N * K / P)} = ${R2(v)}mm`] }; }
  },
  multiples: {
    implied(r) { const m = ri(r, 8, 14, 1), E = ri(r, 100, 400, 50), D = ri(r, 100, 600, 50), C = ri(r, 0, 150, 50), S = ri(r, 40, 120, 10), v = (m * E - D + C) / S;
      return { diff: "standard", q: `Comparable companies trade at ${m}x EV/EBITDA. The target has EBITDA of ${$m(E)}, debt ${$m(D)}, cash ${$m(C)} and ${S}mm diluted shares. What is the implied share price?`, answer: v, unit: "$", tolAbs: 0.05,
        steps: [`EV = ${m} × ${E} = ${$m(m * E)}`, `Equity = ${m * E} − ${D} + ${C} = ${$m(m * E - D + C)}`, `÷ ${S}mm shares = ${$(v)}`] }; }
  },
  comps: null, precedents: {
    prem(r) { const P = ri(r, 20, 60, 5), pr = ri(r, 20, 40, 5), S = ri(r, 50, 150, 10), D = ri(r, 100, 500, 50), offer = P * (1 + pr / 100), E = Math.round((offer * S + D) / ri(r, 8, 14, 1) / 10) * 10, EV = offer * S + D, v = EV / E;
      return { diff: "standard", q: `A target trades at ${$(P)} with ${S}mm shares, ${$m(D)} net debt and ${$m(E)} EBITDA. A buyer pays a ${pr}% premium. What EV/EBITDA multiple is the buyer paying?`, answer: v, unit: "x", tolAbs: 0.1,
        steps: [`Offer price = ${P} × ${1 + pr / 100} = ${$(offer)}`, `Equity = ${R2(offer)} × ${S} = ${$m(offer * S)}; EV = + ${D} = ${$m(EV)}`, `EV/EBITDA = ${EV.toFixed(0)} / ${E} = ${R2(v)}x`] }; }
  },
  "accretion-dilution": {
    stock(r) { const ni = ri(r, 200, 500, 50), sh = ri(r, 100, 250, 10), px = ri(r, 30, 80, 5), tNI = ri(r, 40, 120, 10), tVal = ri(r, 500, 1500, 100), epsA = ni / sh, newSh = tVal / px, pf = (ni + tNI) / (sh + newSh), v = (pf / epsA - 1) * 100;
      return { diff: "standard", q: `Acquirer: net income ${$m(ni)}, ${sh}mm shares, price ${$(px)}. Target: net income ${$m(tNI)}, purchased for ${$m(tVal)} paid entirely in acquirer stock. No synergies. Is the deal accretive or dilutive, and by what percent? (Enter accretion as positive, dilution as negative.)`, answer: v, unit: "%", tolAbs: 0.3,
        steps: [`Standalone EPS = ${ni} / ${sh} = ${$(epsA)}`, `New shares = ${tVal} / ${px} = ${R2(newSh)}mm`, `Pro forma EPS = (${ni} + ${tNI}) / (${sh} + ${R2(newSh)}) = ${$(pf)}`, `${R2(v)}% ${v >= 0 ? "accretive" : "dilutive"}`] }; },
    cash(r) { const ni = ri(r, 200, 500, 50), sh = ri(r, 100, 250, 10), tNI = ri(r, 40, 120, 10), tVal = ri(r, 500, 1500, 100), rate = ri(r, 4, 8, 1), T = ri(r, 20, 30, 5), epsA = ni / sh, pfNI = ni + tNI - tVal * rate / 100 * (1 - T / 100), v = (pfNI / sh / epsA - 1) * 100;
      return { diff: "hard", q: `Acquirer: net income ${$m(ni)}, ${sh}mm shares. Target: net income ${$m(tNI)}, bought for ${$m(tVal)} financed entirely with new debt at ${rate}% (tax rate ${T}%). No synergies. What is the accretion / dilution to EPS, in percent? (Dilution is negative.)`, answer: v, unit: "%", tolAbs: 0.3,
        steps: [`After-tax interest = ${tVal} × ${rate}% × (1 − ${T}%) = ${$m(tVal * rate / 100 * (1 - T / 100))}`, `Pro forma NI = ${ni} + ${tNI} − that = ${$m(pfNI)}`, `Shares unchanged: EPS ${$(pfNI / sh)} vs ${$(epsA)} → ${R2(v)}%`] }; }
  },
  synergies: {
    breakeven(r) { for (let k = 0; k < 50; k++) {
        const ni = ri(r, 200, 500, 50), sh = ri(r, 100, 250, 10), px = ri(r, 30, 80, 5), tNI = ri(r, 20, 60, 10), tVal = ri(r, 800, 1800, 100), T = ri(r, 20, 30, 5), epsA = ni / sh, newSh = tVal / px, need = epsA * (sh + newSh), short = need - (ni + tNI);
        if (short <= 0) continue; const v = short / (1 - T / 100);
        return { diff: "hard", q: `Acquirer: net income ${$m(ni)}, ${sh}mm shares, price ${$(px)}. Target: net income ${$m(tNI)}, bought for ${$m(tVal)} in stock. Tax rate ${T}%. How much pre-tax synergy is needed for the deal to break even on EPS?`, answer: v, unit: "$mm", tol: 0.02,
          steps: [`New shares = ${R2(newSh)}mm; EPS-neutral NI = ${$(epsA)} × ${R2(sh + newSh)} = ${$m(need)}`, `Shortfall = ${need.toFixed(1)} − ${ni + tNI} = ${$m(short)} after tax`, `Pre-tax = ${R2(short)} / (1 − ${T}%) = ${$m(v)}`] }; }
      return V.synergies.breakeven(r); }
  },
  ppa: {
    goodwill(r) { const P = ri(r, 800, 2000, 100), BV = ri(r, 300, 700, 50), GW = ri(r, 0, 100, 50), W = ri(r, 50, 200, 50), T = ri(r, 20, 30, 5), dtl = W * T / 100, v = P - (BV - GW + W - dtl);
      return { diff: "hard", q: `A buyer pays ${$m(P)} for 100% of a target. Target book equity ${$m(BV)} includes ${$m(GW)} of existing goodwill. Identifiable assets are written up by ${$m(W)}; tax rate ${T}%. What is the new goodwill?`, answer: v, unit: "$mm",
        steps: [`Write existing goodwill off: net identifiable book = ${BV} − ${GW} = ${BV - GW}`, `Write-up ${W} creates a DTL of ${W} × ${T}% = ${R2(dtl)}`, `Fair value of net assets = ${BV - GW} + ${W} − ${R2(dtl)} = ${R2(BV - GW + W - dtl)}`, `Goodwill = ${P} − ${R2(BV - GW + W - dtl)} = ${$m(v)}`] }; }
  },
  "sources-uses": {
    equity(r) { const E = ri(r, 50, 200, 10), m = ri(r, 8, 12, 1), dm = ri(r, 4, 6, 1), fee = ri(r, 2, 4, 1), uses = E * m + E * m * fee / 100, v = uses - E * dm;
      return { diff: "standard", q: `A sponsor buys a company with ${$m(E)} of EBITDA at ${m}x, funds ${dm}x EBITDA with debt, and pays fees of ${fee}% of purchase price. How much sponsor equity is required?`, answer: v, unit: "$mm",
        steps: [`Purchase price = ${E} × ${m} = ${$m(E * m)}; fees = ${$m(E * m * fee / 100)}`, `Total uses = ${$m(uses)}; debt = ${E} × ${dm} = ${$m(E * dm)}`, `Equity = ${$m(v)}`] }; }
  },
  "debt-schedule": {
    paydown(r) { const D = ri(r, 400, 900, 50), rate = ri(r, 6, 10, 1), F = ri(r, 80, 160, 10), T = ri(r, 20, 30, 5), intr = D * rate / 100, avail = F - intr * (1 - T / 100), v = D - avail;
      return { diff: "standard", q: `Beginning debt ${$m(D)} at ${rate}% interest (on the beginning balance), free cash flow before interest of ${$m(F)} (after tax on operating income), tax rate ${T}%. All cash after interest repays debt. What is the ending debt balance?`, answer: v, unit: "$mm",
        steps: [`Interest = ${D} × ${rate}% = ${$m(intr)}; after tax ${$m(intr * (1 - T / 100))}`, `Cash available = ${F} − ${R2(intr * (1 - T / 100))} = ${$m(avail)}`, `Ending debt = ${D} − ${R2(avail)} = ${$m(v)}`] }; }
  },
  returns: {
    moic(r) { const e0 = ri(r, 100, 400, 50), x = pick(r, [2, 2.5, 3, 3.5, 4]), n = pick(r, [3, 4, 5]), e1 = e0 * x;
      return { diff: "basic", q: `A sponsor invests ${$m(e0)} of equity and exits ${n} years later for ${$m(e1)}. What is the MOIC?`, answer: x, unit: "x", tolAbs: 0.02, steps: [`MOIC = ${e1} / ${e0} = ${x}x`] }; },
    irr(r) { const e0 = ri(r, 100, 400, 50), x = pick(r, [2, 2.5, 3, 3.5]), n = pick(r, [3, 4, 5]), irr = (Math.pow(x, 1 / n) - 1) * 100;
      return { diff: "standard", q: `A sponsor invests ${$m(e0)} and receives ${$m(e0 * x)} after ${n} years (no interim cash flows). What is the IRR?`, answer: irr, unit: "%", tolAbs: 1,
        steps: [`MOIC = ${x}x`, `IRR = ${x}^(1/${n}) − 1 = ${R2(irr)}%`, "Check: 2x in 3 years ≈ 26%, 2x in 5 years ≈ 15%"] }; }
  }
};
V.comps = V.multiples;
// map generator variants to the subtopics that use them
const ALIAS = { "da-capex": "flow-throughs", "statement-links": "flow-throughs", "three-statements": "flow-throughs", "paper-lbo": "returns" };

export function paperLBO(seed, level = "standard") {
  const r = rng(seed), E = pick(r, [50, 80, 100, 120, 150]), m = pick(r, [8, 9, 10, 11, 12]), dm = pick(r, [4, 5, 6]), g = pick(r, [0, 5, 10]), n = 5, f = pick(r, [30, 40, 50]), xm = level === "hard" ? m + pick(r, [-1, 1]) : m;
  const ev = E * m, debt = E * dm, eq = ev - debt; let d = debt, eb = E;
  for (let t = 1; t <= n; t++) { eb *= 1 + g / 100; d -= f / 100 * eb; }
  const exitEV = eb * xm, exitEq = exitEV - d, moic = exitEq / eq, irr = (Math.pow(moic, 1 / n) - 1) * 100;
  return { seed, E, m, dm, g, n, f, xm, ev, debt, eq, exitEBITDA: eb, exitEV, netDebtExit: d, exitEq, moic, irr,
    prompt: `Entry: EBITDA ${$m(E)}, bought at ${m}x, funded with ${dm}x EBITDA of debt (ignore fees).\nOperations: EBITDA grows ${g}% per year. Each year ${f}% of that year's EBITDA goes to repaying debt.\nExit: after ${n} years at ${xm}x EBITDA.`,
    steps: [`Entry EV = ${E} × ${m} = ${ev}; debt = ${debt}; equity = ${eq}`, `Year-${n} EBITDA = ${R2(eb)}; exit EV = ${R2(exitEV)}`, `Debt paid down = ${R2(debt - d)}; exit net debt = ${R2(d)}`, `Exit equity = ${R2(exitEq)}; MOIC = ${R2(moic)}x; IRR = ${R2(irr)}%`] };
}

export function variantsFor(sub) { const k = V[sub] ? sub : ALIAS[sub]; return k && V[k] ? Object.keys(V[k]).map(v => ({ k, v })) : []; }
export function hasGen(sub) { return variantsFor(sub).length > 0; }

// build a question from (sub, variant, seed)
export function build(sub, variant, seed) {
  const k = V[sub] && V[sub][variant] ? sub : ALIAS[sub], f = V[k] && V[k][variant]; if (!f) return null;
  const o = f(rng(seed)); return { id: `gen:${sub}:${variant}:${seed}`, gen: true, sub, variant, seed, type: "number", ...o };
}
export function make(sub, diff, rand = Math.random) {
  let vs = variantsFor(sub); if (!vs.length) return null;
  const seed = Math.floor(rand() * 2 ** 31), tries = vs.map(x => ({ x, q: build(sub, x.v, seed) })).filter(o => o.q);
  const want = tries.filter(o => !diff || o.q.diff === diff); const pool = want.length ? want : tries;
  const p = pool[Math.floor(rand() * pool.length)]; return p ? p.q : null;
}
export function rebuild(id) { const [, sub, variant, seed] = id.split(":"); return build(sub, variant, +seed); }

// parse "$1,234.5mm", "12.5%", "(40)", "2.5x" → number
export function parseNum(s) {
  s = String(s).trim().toLowerCase().replace(/[$,\s]/g, "").replace(/mm|m$|x$/g, ""); let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const pct = s.endsWith("%"); if (pct) s = s.slice(0, -1);
  const v = parseFloat(s); return isNaN(v) ? null : { v: neg ? -v : v, pct };
}
export function check(q, input) {
  const p = parseNum(input); if (!p) return { ok: false, bad: true };
  const cands = q.unit === "%" ? [p.v, p.pct ? p.v : p.v * 100] : [p.v];
  const tolA = q.tolAbs != null ? q.tolAbs : Math.max(Math.abs(q.answer) * (q.tol != null ? q.tol : 0.01), 0.011);
  return { ok: cands.some(c => Math.abs(c - q.answer) <= tolA), got: p.v };
}
export function fmtAnswer(q) { const a = R2(q.answer); return q.unit === "%" ? a + "%" : q.unit === "x" ? a + "x" : q.unit === "$" ? "$" + a : q.unit === "mm" ? a + "mm shares" : (a < 0 ? "−" : "") + "$" + Math.abs(a).toLocaleString() + "mm"; }
