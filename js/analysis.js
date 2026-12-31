/* Business interpretation: no mutations or UI dependencies. */
(function (root) {
  "use strict";
  const C = typeof module !== "undefined" && module.exports ? require("./data-cleaner.js") : root.DataCleaner;
  const number = n => Number.isFinite(n) ? (n !== 0 && Math.abs(n) < 1e-8 ? n.toExponential(3) : new Intl.NumberFormat("en-IN", { maximumFractionDigits: 8 }).format(n)) : "Unavailable";
  const lakh = n => n === null || n === undefined ? "Unavailable" : (n < 0 ? "−" : "") + "₹" + number(Math.abs(n)) + " lakh";
  const money = n => !Number.isFinite(n) ? "Unavailable" : Math.abs(n) >= 10000000 ? (n < 0 ? "−" : "") + "₹" + number(Math.abs(n)/10000000) + " crore" : Math.abs(n) >= 100000 ? (n < 0 ? "−" : "") + "₹" + number(Math.abs(n)/100000) + " lakh" : (n < 0 ? "−" : "") + "₹" + number(Math.abs(n));
  const date = iso => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  const name = v => C.nonempty(v) ? v : "name unavailable";
  const qty = v => C.count(v) ? number(v) : "unavailable";
  const safeMoney = v => C.amount(v) ? money(v) : "amount unavailable";
  function eventText(r) {
    const d = r.raw;
    switch (r.form) {
      case "Incorporation": return "Incorporation filed. Capital: " + safeMoney(d.capital_inr) + ". Directors: " + (Array.isArray(d.directors) && d.directors.every(C.nonempty) ? d.directors.join(", ") || "none listed" : "not available") + ".";
      case "Annual return": return "Annual return reports " + qty(d.shareholders) + " shareholders.";
      case "Share allotment": return "Share allotment filed: " + qty(d.shares) + " shares; amount raised " + safeMoney(d.raised_inr) + ".";
      case "Loan registered": return "Loan registration filed: " + safeMoney(d.amount_inr) + " from " + name(d.lender) + ".";
      case "Loan repaid": return "Loan repayment filing records " + safeMoney(d.amount_inr) + " for " + name(d.lender) + ".";
      case "Director left": return "Director departure filed: " + name(d.name) + ".";
      case "Director joined": return "Director appointment filed: " + name(d.name) + ".";
      default: return r.form + " filed.";
    }
  }
  function analyse(cleaned) {
    const points = cleaned.years.map(y => {
      const r = cleaned.accounts.get(y);
      return { year: y, label: C.fyLabel(y), revenue: r?.values.revenue ?? null, profit: r?.values.profit ?? null, unverified: Boolean(r?.unverified), record: r || null };
    });
    const available = points.filter(p => p.record && (p.revenue !== null || p.profit !== null));
    const latest = available.at(-1) || null;
    const incorporation = cleaned.records.find(r => r.form === "Incorporation") || null;
    const first = available[0];
    const story = [];
    const profitText = n => n === null ? "no available profit figure" : n < 0 ? "a " + lakh(-n) + " loss" : lakh(n) + " profit";
    const revenueText = n => n === null ? "no available revenue figure" : lakh(n) + " revenue";
    const firstYear = Boolean(first && incorporation && first.year === incorporation.fy);
    const describeFirst = first && first !== latest && first.profit !== null;
    if (incorporation) {
      story.push("The company started in " + incorporation.date.slice(0, 4) + (firstYear && describeFirst ? " and reported " + profitText(first.profit) + " in its first year." : "."));
    }
    if (describeFirst && !firstYear) {
      story.push("The first available accounts (FY " + first.label + ") reported " + profitText(first.profit) + ".");
    }
    const laterLoss = available.slice(1, -1).findLast(p => !p.unverified && p.profit < 0);
    if (laterLoss) story.push("It reported " + (first?.profit < 0 ? "another " + lakh(-laterLoss.profit) + " loss" : profitText(laterLoss.profit)) + " in FY " + laterLoss.label + ".");
    if (latest) {
      const comparison = first !== latest ? ", compared with " + revenueText(first.revenue) + " and " + profitText(first.profit) + (firstYear ? " in the first year" : " in FY " + first.label) : "";
      story.push("In FY " + latest.label + ", it reported " + revenueText(latest.revenue) + " and " + profitText(latest.profit) + (latest.unverified ? " (unverified figures)" : "") + comparison + ".");
    }
    const left = [...new Set(cleaned.records.filter(r => r.form === "Director left" && C.nonempty(r.raw.name)).map(r => r.raw.name.trim()))];
    const joined = [...new Set(cleaned.records.filter(r => r.form === "Director joined" && C.nonempty(r.raw.name)).map(r => r.raw.name.trim()))];
    const changes = [];
    if (left.length) changes.push(left.join(", ") + " left as director" + (left.length > 1 ? "s" : ""));
    if (joined.length) changes.push(joined.join(", ") + " joined as director" + (joined.length > 1 ? "s" : ""));
    if (changes.length) story.push("Filings say " + changes.join(" and ") + ".");
    if (cleaned.issues.some(i => i.code === "loan-order")) story.push("The loan records need checking.");
    const missing = cleaned.issues.filter(i => i.code === "missing-accounts").map(i => i.title.replace("No available accounts for ", ""));
    if (missing.length) story.push("Accounts for " + missing.join(", ") + " are missing from the supplied filings.");
    const unverified = points.filter(p => p.unverified).map(p => "FY " + p.label);
    if (unverified.length) story.push("The figures for " + unverified.join(", ") + " are unverified.");
    if (!latest && cleaned.records.length && !missing.length) story.push("No usable financial figures are available.");
    if (!story.length) story.push("No usable filings are available.");

    // Explain only fixes that were actually applied to the loaded data.
    const fixes = [];
    const duplicateIDs = cleaned.records.filter(r => cleaned.issues.some(i => i.code === "duplicate" && i.records.includes(r.ref))).map(r => r.id);
    if (duplicateIDs.length) fixes.push((duplicateIDs.length === 1 ? "duplicate " : "duplicates ") + duplicateIDs.join(", ") + " counted once");
    if (cleaned.issues.some(i => i.code === "unit-conversion" && cleaned.records.some(r => i.records.includes(r.ref) && (r.values?.revenue != null || r.values?.profit != null)))) fixes.push("units converted to lakh");
    for (const i of cleaned.issues.filter(i => i.code === "revision")) {
      const current = [...cleaned.accounts.values()].find(r => i.records.includes(r.ref));
      if (!current) continue;
      const previous = cleaned.records.filter(r => r !== current && i.records.includes(r.ref)).map(r => r.id);
      fixes.push("revised " + current.id + " used instead of " + previous.join(", "));
    }
    const timeline = points.map(p => {
      const rows = cleaned.records.filter(r => r.fy === p.year);
      return { ...p, events: rows.filter(r => r.form !== "Accounts").map(r => ({ r, text: eventText(r) })), accountRows: rows.filter(r => r.form === "Accounts"), datedRows: [...rows].sort((a,b) => a.date.localeCompare(b.date) || a.index - b.index) };
    });
    return { points, latest, incorporation, story: story.join(" "), fixes, timeline, warnings: cleaned.issues.filter(i => i.severity === "warning" || i.severity === "invalid") };
  }
  const api = { analyse, number, lakh, money, date };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Analysis = api;
})(globalThis);
