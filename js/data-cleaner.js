/* Pure data preparation. This module never reads or writes the DOM. */
(function (root) {
  "use strict";
  const MAX_BYTES = 512 * 1024;
  const UNIT_TO_LAKH = { rupees: 1 / 100000, lakhs: 1, crores: 100 };
  const FORMS = ["Incorporation", "Accounts", "Annual return", "Share allotment",
    "Loan registered", "Loan repaid", "Director left", "Director joined"];
  const isObject = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const nonempty = v => typeof v === "string" && v.trim().length > 0;
  const finite = v => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER;
  const amount = v => finite(v) && v >= 0;
  const count = v => Number.isSafeInteger(v) && v >= 0;
  const owns = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const fyLabel = y => y + "–" + String((y + 1) % 100).padStart(2, "0");
  const parseFY = v => {
    if (typeof v !== "string") return null;
    const m = /^(\d{4})-(\d{2}|\d{4})$/.exec(v);
    if (!m) return null;
    const y = Number(m[1]);
    return y >= 1900 && y < 2100 && Number(m[2]) === (m[2].length === 2 ? (y + 1) % 100 : y + 1) ? y : null;
  };
  function parseDate(value) {
    if (typeof value !== "string") return null;
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    let year, month, day;
    if (m) [, year, month, day] = m;
    else {
      m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
      if (!m) return null;
      [, day, month, year] = m;
    }
    const y = +year, mo = +month, d = +day;
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const date = new Date(Date.UTC(y, mo - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
      ? year + "-" + month + "-" + day : null;
  }
  const dateFY = d => Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 4 ? 1 : 0);
  function stable(v) {
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    if (isObject(v)) return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
    return JSON.stringify(v);
  }
  const valueText = v => v === undefined ? "Not supplied" : JSON.stringify(v);
  function financeText(r) {
    return "Revenue " + valueText(r.revenue) + "; profit " + valueText(r.profit) + "; unit " + valueText(r.unit);
  }
  function parseInput(text) {
    if (typeof text !== "string" || !text.trim()) throw Error("No JSON supplied. Upload a file or paste JSON.");
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw Error("Input exceeds 512 KiB. Choose a smaller JSON file.");
    let data;
    try { data = JSON.parse(text.replace(/^\uFEFF/, "")); }
    catch (_) { throw Error("Invalid JSON. Check quotes, commas and brackets, then try again."); }
    if (!isObject(data) || !Array.isArray(data.filings)) throw Error("Expected a JSON object with a filings array.");
    return data;
  }

  function clean(data) {
    if (!isObject(data) || !Array.isArray(data.filings)) throw Error("Expected a JSON object with a filings array.");
    const issues = [], candidates = [], excluded = [], duplicateRows = [];
    // Audit references can include comparison records; only verificationRecords receive timeline warnings.
    function issue(code, severity, title, records, reason, handling, original = "", result = "", verificationRecords = severity === "warning" ? records : []) {
      issues.push({ code, severity, title, records, reason, handling, original, result, verificationRecords });
    }
    const company = nonempty(data.company) ? data.company.trim() : "Unnamed company";
    if (!nonempty(data.company)) issue("missing-company", "unavailable", "Company name unavailable", [], "No valid company name was supplied.", "Display a neutral placeholder.", valueText(data.company), company);
    data.filings.forEach((raw, index) => {
      const row = "row " + (index + 1);
      const ref = isObject(raw) && nonempty(raw.id) ? raw.id.trim() + " (" + row + ")" : row;
      const invalid = [];
      if (!isObject(raw)) {
        issue("invalid-record", "invalid", "Invalid record", [ref], "Expected an object.", "Excluded from analysis; source retained.", valueText(raw));
        excluded.push(index);
        return;
      }
      if (!nonempty(raw.id)) invalid.push("missing or invalid ID");
      if (!nonempty(raw.form)) invalid.push("missing or invalid form");
      const date = parseDate(raw.filed);
      if (!date) invalid.push("missing or invalid filing date");
      const form = nonempty(raw.form) ? raw.form.trim() : "";
      let fy = parseFY(raw.financial_year);
      if (raw.financial_year != null && fy === null) invalid.push("invalid financial year");
      if ((form === "Accounts" || form === "Annual return") && fy === null) invalid.push("financial year required");
      if (date && fy === null) fy = dateFY(date);
      if (invalid.length) {
        issue("invalid-record", "invalid", "Record cannot be placed reliably", [ref], invalid.join("; ") + ".", "Excluded from analysis; source retained.", valueText(raw));
        excluded.push(index);
        return;
      }
      const record = { id: raw.id.trim(), form, date, fy, index, ref, raw, values: null };
      if (raw.filed !== date) issue("date-format", "handled", "Date format normalized", [ref], "The source uses day/month/year.", "Convert to ISO date without changing the day.", raw.filed, date);
      if (!FORMS.includes(form)) issue("unknown-form", "info", "Unrecognized filing type", [ref], "No dedicated interpretation exists for this form.", "Retain the form and filing date in the timeline.", form);
      candidates.push(record);
    });

    const inferred = candidates.filter(r => r.raw.financial_year == null);
    if (inferred.length) issue("inferred-year", "info", "Events grouped by filing date", inferred.map(r => r.ref),
      "No accounting year was specified for these events.",
      "Group by the April–March filing year; do not invent an effective date.",
      inferred.map(r => r.ref + ": " + valueText(r.raw.financial_year)).join("\n"),
      inferred.map(r => r.ref + ": FY " + fyLabel(r.fy)).join("\n"));

    // Compare full source payloads after safe date normalization (not just amounts).
    const byID = new Map();
    candidates.forEach(r => {
      if (!byID.has(r.id)) byID.set(r.id, []);
      byID.get(r.id).push(r);
    });
    const records = [];
    byID.forEach(group => {
      const keys = new Set(group.map(r => stable({ ...r.raw, filed: r.date, id: r.id })));
      if (keys.size > 1) {
        issue("id-conflict", "warning", "Conflicting records share an ID", group.map(r => r.ref), "Payloads differ after date normalization.", "All conflicting records excluded; no winner guessed.", group.map(r => JSON.stringify(r.raw)).join("\n"));
        group.forEach(r => excluded.push(r.index));
      } else {
        records.push(group[0]);
        if (group.length > 1) {
          group.slice(1).forEach(r => duplicateRows.push(r.index));
          issue("duplicate", "handled", "Duplicate filing counted once", group.map(r => r.ref), "All source fields match after date normalization.", "Use one canonical filing; retain every source row.", group.map(r => r.raw.filed).join(" / "), group[0].date);
        }
      }
    });
    if (records.some((r, i) => i && records[i - 1].date > r.date)) {
      const moved = records.flatMap((r, i) => i && records[i-1].date > r.date ? [records[i-1].ref, r.ref] : []);
      issue("order", "handled", "Input is not in filing-date order", [...new Set(moved)], "Array order does not match the reported dates.", "Sort unique filings by validated date; preserve source row order in audit.");
    }
    records.sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index);

    // Validate fields needed for interpreting each record. Partial valid accounts are retained.
    for (const r of records) {
      const raw = r.raw;
      if (r.form === "Accounts") {
        let revenue = null, profit = null;
        if (typeof raw.unit !== "string" || !owns(UNIT_TO_LAKH, raw.unit)) {
          issue("invalid-unit", "invalid", "Unknown financial unit", [r.ref], "Cannot safely convert the supplied unit.", "Exclude financial amounts from chart; retain source.", financeText(raw));
        } else {
          const factor = UNIT_TO_LAKH[raw.unit];
          const convert = v => raw.unit === "rupees" ? v / 100000 : v * factor;
          revenue = amount(raw.revenue) && finite(convert(raw.revenue)) ? convert(raw.revenue) : null;
          profit = finite(raw.profit) && finite(convert(raw.profit)) ? convert(raw.profit) : null;
          if (revenue === null || profit === null) issue("invalid-amount", "invalid", "Financial amount missing or invalid", [r.ref], "Expected finite numbers within JavaScript’s safe numeric magnitude; revenue cannot be negative.", "Use only the valid metric, never substitute zero.", financeText(raw));
          if (raw.unit !== "lakhs") issue("unit-conversion", "handled", "Financial unit normalized", [r.ref], "Financial amounts use different units.", "Convert to ₹ lakh without changing the underlying amount.", financeText(raw), "Revenue " + (revenue ?? "Unavailable") + "; profit " + (profit ?? "Unavailable") + " lakh");
        }
        r.values = { revenue, profit };
        const fyEnd = Date.UTC(r.fy + 1, 2, 31);
        const elapsed = (Date.parse(r.date) - fyEnd) / 86400000;
        if (elapsed > 275) issue("filing-timing", "info", "Accounts filed well after financial year end", [r.ref], "Filing date is " + elapsed + " days after 31 March.", "Display the reported date; no legal deadline or compliance conclusion is assumed.", r.date);
      }
      const fields = {
        "Incorporation": { capital_inr: amount, directors: v => Array.isArray(v) && v.every(nonempty) },
        "Annual return": { shareholders: count },
        "Share allotment": { shares: count, raised_inr: amount },
        "Loan registered": { lender: nonempty, amount_inr: amount },
        "Loan repaid": { lender: nonempty, amount_inr: amount },
        "Director left": { name: nonempty },
        "Director joined": { name: nonempty }
      }[r.form];
      if (fields) for (const [key, validator] of Object.entries(fields)) {
        if (!validator(raw[key])) issue("missing-field", "unavailable", "Missing or invalid " + key.replaceAll("_", " "), [r.ref], "This event cannot establish that detail.", "Display unavailable; do not substitute values.", valueText(raw[key]));
      }
    }

    // Numeric-ID ordering is a heuristic, not an assumption about official numbering.
    const numbered = records.flatMap(r => {
      const m = /^([A-Za-z]+)(\d+)$/.exec(r.id);
      return m && Number.isSafeInteger(+m[2]) ? [{ r, prefix: m[1], n: +m[2] }] : [];
    }).sort((a,b) => a.prefix.localeCompare(b.prefix) || a.n - b.n);
    for (let i = 1; i < numbered.length - 1; i++) {
      const a = numbered[i-1], b = numbered[i], c = numbered[i+1];
      if (a.prefix !== b.prefix || c.prefix !== b.prefix || a.n >= b.n || b.n >= c.n || a.r.date > c.r.date) continue;
      const outside = Math.max((Date.parse(a.r.date)-Date.parse(b.r.date))/86400000, (Date.parse(b.r.date)-Date.parse(c.r.date))/86400000);
      if (outside > 90) issue("id-date", "warning", "Filing date looks out of ID sequence", [b.r.ref, a.r.ref, c.r.ref],
        b.r.id + " is between " + a.r.id + " (" + a.r.date + ") and " + c.r.id + " (" + c.r.date + ") by numeric ID. If IDs are sequential, its date may be wrong; issuance order is unproven.",
        "Keep reported date unchanged and flag for verification.", b.r.date, b.r.date + " (unchanged)", [b.r.ref]);
    }
    const registered = records.filter(r => r.form === "Loan registered" && nonempty(r.raw.lender) && amount(r.raw.amount_inr));
    for (const r of records.filter(r => r.form === "Loan repaid" && nonempty(r.raw.lender) && amount(r.raw.amount_inr))) {
      const matches = registered.filter(a => a.raw.lender.trim().toLowerCase() === r.raw.lender.trim().toLowerCase() && a.raw.amount_inr === r.raw.amount_inr);
      const later = matches.filter(a => a.date > r.date);
      if (later.length) issue("loan-order", "warning", "Repayment filing predates similar loan registration", [r.ref, ...later.map(a => a.ref)],
        "Matching lender and amount; repayment filed " + r.date + ", registration filed " + later.map(a => a.date).join(", ") + ". A shared loan identity is not established.",
        "Keep both dates and do not conclude that the loan was repaid or remains outstanding.", r.date + " / " + later.map(a => a.date).join(", "));
    }
    const allFY = candidates.map(r => r.fy);
    const years = allFY.length ? Array.from({ length: Math.max(...allFY)-Math.min(...allFY)+1 }, (_, i) => Math.min(...allFY) + i) : [];
    const accounts = new Map();
    for (const y of years) {
      const rows = records.filter(r => r.form === "Accounts" && r.fy === y);
      if (!rows.length) {
        issue("missing-accounts", "unavailable", "No available accounts for FY " + fyLabel(y), [], "No usable account record for this year in the supplied data.", "Show a chart gap, not zero.");
        continue;
      }
      if (rows.length === 1) { accounts.set(y, rows[0]); continue; }
      const revisions = rows.filter(r => typeof r.raw.note === "string" && r.raw.note.trim().toLowerCase() === "revised");
      const latestDate = rows.at(-1).date;
      if (revisions.length === 1 && revisions[0].date === latestDate && rows.filter(r => r.date === latestDate).length === 1) {
        const revised = revisions[0];
        accounts.set(y, revised);
        issue("revision", "handled", "Revised accounts selected for FY " + fyLabel(y), rows.map(r => r.ref), "A uniquely latest filing is explicitly marked Revised.", "Use the revised filing for chart and story; preserve prior filings.", rows.filter(r => r !== revised).map(r => r.id + ": " + financeText(r.raw)).join("\n"), revised.id + ": " + financeText(revised.raw));
      } else {
        issue("account-conflict", "warning", "Multiple accounts without a clear latest revision", rows.map(r => r.ref), "No unique, explicitly revised latest filing can be established.", "Do not choose a winner; show a chart gap.", rows.map(r => r.id + ": " + financeText(r.raw)).join("\n"));
      }
    }

    const annualYears = new Set(records.filter(r => r.form === "Annual return").map(r => r.fy));
    const missingAnnual = years.filter(y => !annualYears.has(y));
    if (missingAnnual.length) issue("missing-returns", "unavailable", "Annual returns absent from supplied data", records.filter(r => r.form === "Annual return").map(r => r.ref), "No annual-return record for FY " + missingAnnual.map(fyLabel).join(", ") + ".", "Treat as unavailable, not evidence of non-compliance.");

    // Conservative outlier rule: a >95% dip against both immediately adjacent years.
    // It flags a point; it never edits reported figures or asserts a unit error.
    for (const y of years) {
      const before = accounts.get(y-1), now = accounts.get(y), after = accounts.get(y+1);
      if (!before || !now || !after) continue;
      const a = before.values.revenue, b = now.values.revenue, c = after.values.revenue;
      if (a > 0 && b > 0 && c > 0 && b < 0.05 * Math.min(a,c)) {
        now.unverified = true;
        const likelyScale = now.raw.unit === "lakhs" && b*100 >= Math.min(a,c)/2 && b*100 <= Math.max(a,c)*2;
        if (likelyScale) now.hypothesis = { revenue: b*100, profit: now.values.profit === null ? null : now.values.profit*100 };
        issue("outlier", "warning", "Unverified financial figures for FY " + fyLabel(y), [now.ref, before.ref, after.ref],
          "Reported revenue is less than 5% of both adjacent years. A real change is possible; a unit mismatch is only a suspicion.",
          "Retain the reported point with an unverified marker; break the trend line at this year. Do not include a hypothetical figure in the chart.",
          financeText(now.raw), now.hypothesis ? "Hypothesis only, if the source unit were crores: revenue " + now.hypothesis.revenue + " lakh; profit " + (now.hypothesis.profit ?? "Unavailable") + " lakh. Not applied." : "Original unchanged.", [now.ref]);
      }
    }
    return { company, note: nonempty(data.note) ? data.note.trim() : "", raw: data.filings, records, accounts, years, issues, excluded, duplicateRows, missingAnnual };
  }
  const api = { MAX_BYTES, UNIT_TO_LAKH, fyLabel, parseDate, parseFY, parseInput, clean, amount, count, nonempty };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.DataCleaner = api;
})(globalThis);
