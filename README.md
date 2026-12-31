# CompanyStory — Filing intelligence

A single-page, dependency-free filing viewer for the FileSure take-home. It converts a supplied company JSON into a factual business story, charts, a year-by-year timeline and a transparent audit. The included fictional sample is an unchanged copy of the supplied `filings.json`.

## Run it

**No build step, no package installation, no API key.**

From this folder, run:

```bash
python -m http.server 8000
```

Open http://localhost:8000. On Windows, use `py -m http.server 8000` if `python` is not recognized, or use VS Code Live Server. The sample loads automatically over HTTP. Opening index.html as a file may block the sample's fetch; the upload/paste controls can still be used manually.

## Publish on GitHub Pages

1. Create a GitHub repository.
2. Extract this archive and upload its **contents** to the repository root (index.html must be at the root, alongside styles.css, js/, data/ and README.md).
3. Commit the files to the main branch.
4. In the repository's Settings → Pages, choose deployment from a branch, then main and /(root). Save.
5. Wait for GitHub Pages to provide your public site link. Open it and run the manual checks in TEST_CASES.md before submitting.

The HTML uses relative asset paths, so it can run under a GitHub Pages project subpath. No GitHub account/repository was supplied, so this copy has not been published.

## Input format

A JSON object with `company`, optional `note`, and `filings` (array). Every filing should have a string ID, form, filing date and financial year (null is allowed for non-account/non-annual-return events). Dates accept YYYY-MM-DD and DD/MM/YYYY, with calendar validation. Financial years accept YYYY-YY or YYYY-YYYY (1900–2099). Accounts contain numeric revenue, profit and one of rupees, lakhs, crores. Negative profits and legitimate zero amounts are supported. Upload and paste both use the same pipeline. The size cap is **512 KiB (524,288 UTF-8 bytes)**.

## Project structure

```
index.html              Page shell and input controls
styles.css              Design, responsive layouts and chart styles
js/data-cleaner.js      Pure validation, normalization and audit rules
js/analysis.js          Pure summary, metrics and timeline model
js/ui.js                DOM and SVG rendering, financial table and audit
js/app.js               Controller: sample, upload, paste, reset and feedback
data/filings.json       Original sample
tests/data.test.js      Node built-in unit tests
tests/render.test.js    DOM-contract/controller smoke tests with test doubles
TEST_CASES.md           Expected results and verification limitations
```

Input → parse/validate → clean + audit → derive story/timeline/chart points → render.

## Decisions and data integrity

- **S1081:** Normalize DD/MM/YYYY to ISO, then collapse only identical payloads with the same ID. Both original rows remain visible. Conflicting records sharing a valid ID are excluded rather than selecting a winner.
- **S1014 / S1204:** Convert rupees to lakh by dividing by 100,000; crores to lakh by multiplying by 100. Original values and units remain in the table and audit. General rule includes all recognized source units.
- **S1166 / S1171:** Only select an explicitly marked, uniquely latest revised account filing for an FY. Both records remain in the audit. Multiple accounts without a clear revision result in a gap.
- **S1190:** Retain 2019-06-30. A numeric-ID neighborhood heuristic flags dates more than 90 days outside a chronological bracket of the neighboring same-prefix IDs. It is a suspicion only: no proof exists that IDs indicate filing order. Also flag repayment filed before a similar registration (same amount and lender). Never establish loan identity or outstanding balance.
- **S1239:** A conservative outlier rule marks positive revenue less than 5% of both adjacent, available FY values as unverified. Both reported metrics are retained and drawn as isolated amber diamonds, and the revenue line breaks at that year. If the declared unit is lakh and multiplying by 100 would place revenue within a broad range of its neighbors, show a separate possible crore interpretation. This is not a correction. Hypothetical values never enter financial calculations, charts or the business story.
- **Missing accounts:** Show gaps, not zero. Missing annual returns are only missing from this input, not necessarily from official records. FY span is bounded by the earliest/latest valid record's stated or inferred FY.
- **S1129:** A generic informational rule notes accounts filed more than 275 days after 31 March. This is not a legal deadline or a claim of late statutory filing.
- **Corporate events:** Group by April–March filing year if no FY is stated. Use the recorded filing date, not a presumed effective date. No account results are attributed to share issuances or loans.
- Invalid record identity/date/year excludes the row from analysis; partial financial fields and unknown units exclude only affected financial figures. Unknown form names are shown without invented semantics. Numeric values are validated within JavaScript's safe magnitude; source precision is retained in original records. Normalized presentation is formatted for readability (up to eight decimal places, or scientific notation for very small numbers).
- The complete original source record array remains accessible in the collapsed audit. No records are persisted to a server; all uploaded/pasted content is processed in browser memory. User-supplied content is inserted using textContent, not HTML interpolation.
- If new input is malformed/oversized, the previous loaded dashboard remains visible with an explicit error stating this. Valid empty input replaces it with an empty state.
- There is no pagination or batch processing as requested. The size cap reduces the worst-case input volume. Heuristics are deliberately simple and cannot validate all filings.

## Presentation details

Inside each FY, display filing events in reported date order, including earlier and revised account filings. The latest revised figures are still the only FY figures selected for the charts. The short company story and “What we fixed” line are generated from the loaded records. Verification findings appear first in the audit; missing-year grouping is consolidated into one entry with all affected references. The user-facing count is labelled “unique filings”.

## Test commands (optional; not required to run the website)

Requires a modern Node.js version (Node 22 recommended).

```bash
node --test tests/*.test.js
```

The tests use only the Node standard library. The DOM smoke tests use a small simulated DOM, not a browser, and cannot prove responsive layout or accessibility. See TEST_CASES.md.

## Known limitations

No official record verification, statutory compliance assessment, debt status inference, arbitrary schema detection, backend, or hosting service. The data is fictional. The project is responsive by CSS design from 360px, but a real-browser/mobile visual check is still required: the available Chromium launcher could not find its executable. GitHub Pages deployment, Safari/Firefox, assistive technology and actual mobile hardware have not been tested.
