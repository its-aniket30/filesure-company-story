**You:**

filings.json

I'm building a take-home project for FileSure (filesure.in), which shows official
records of Indian companies. It is due today at 11:59 pm IST. I've attached
filings.json for a made-up company.

GOAL: one web page that turns these filings into a story a business owner
understands in a minute. Users are CAs, lawyers and business owners.

MUST HAVE:
- What happened, year by year
- How revenue and profit changed (chart)
- Problems hidden in the data, and how each was handled
- Works well on phone and laptop, clear on first use with no instructions
- Proper states for empty, invalid and very long input
- Clean layout, typography, spacing and colour

TECH: plain HTML, CSS and JavaScript, hosted on GitHub Pages. Keep it simple,
because I must explain it and change it live in an interview. The page should
work from the JSON (with an upload/paste option), not from hardcoded text.
Keep data cleaning separate from display.

HOW TO WORK:
1. Don't write code yet. First audit the data. List every problem, the record
   IDs, why it matters, and your proposed handling. Separate certain errors
   from suspicions.
2. Never silently change or invent a figure. Show the original value next to
   any correction.
3. Then propose the page structure and data flow, and wait for my approval.
4. After building, give me test cases with expected results.

* * *

**ChatGPT:**

# FileSure Take-Home Project — Data Audit & Design Proposal

Aniket, I've inspected the complete `filings.json` file. I recommend approaching this project as a **company intelligence dashboard**, rather than simply a JSON viewer.

The most important principle is that the application should distinguish what the records establish from what they merely suggest.

No application code has been written yet.

# 1. Dataset overview

**Tarangini Packaging Private Limited**

Fictional company · Provided JSON dataset

Raw filing records

**19**

Unique filing IDs

**18**

Incorporation date

**11 July 2016**

Financial years covered

**2016–17 to 2024–25**

---

Record types

Accounts · 10

Annual return · 3

Director changes · 2

Loan records · 2

Share allotment · 1

Incorporation · 1

# 2. Complete data audit

## A. Confirmed data issues

These are issues that we can establish directly from the supplied data.

| Issue | Record IDs | Why it matters | Proposed handling |
| --- | --- | --- | --- |
| Inconsistent date formats | S1081 (both entries) | Incorrect date parsing could affect chronological sorting. | Normalize valid dates to ISO format while retaining the original dates. |
| Duplicate filing | S1081 (both entries) | The same financial results could appear twice. | Use one canonical record after normalization and retain both source entries in the audit. |
| Mixed financial units | S1014, S1042, S1081, S1129, S1166, S1171, S1204, S1239, S1266 | Comparing rupees, lakhs and crores directly produces misleading results. | Convert to a common unit with original values visible. |
| Revised accounts | S1166, S1171 | Two different financial results exist for FY 2021–22. | Use S1171 for the main chart because it is explicitly marked as revised. Retain S1166. |
| Missing financial year | Between S1129 and S1166/S1171 | No accounts are provided for FY 2020–21. | Display a gap in the chart and mark the year as having no available accounts. |
| Inconsistent record ordering | S1129, S1130, S1131, S1190 | JSON array order does not represent chronological order. | Sort using validated filing dates. |
| Inconsistent loan chronology | S1102, S1190 | The apparent repayment was filed before the registration of a loan with matching lender and amount. | Flag the inconsistency without automatically matching the loans or declaring the debt repaid. |

### Date normalization and duplicate removal

**S1081 — duplicate filing** · (Confirmed)

Original dates

`29/10/2019`

`2019-10-29`

Normalized date

`2019-10-29`

Both records have the same ID, form, financial year, revenue and profit. One will be used for analysis, without deleting either original source entry.

### Revised financial accounts

**FY 2021–22**

|  | Original — S1166 | (Revised — S1171) |
| --- | --- | --- |
| Revenue | ₹402.9 lakh | **₹412.9 lakh** |
| Profit | ₹31.5 lakh | **₹29.8 lakh** |
| Filed on | 27 Oct 2022 | 15 Dec 2022 |

Revision: revenue increased by ₹10 lakh and profit decreased by ₹1.7 lakh.

The previous accounts are not necessarily erroneous. They are superseded for presentation purposes because a revised record is explicitly available.

### Loan chronology inconsistency

(Requires verification)

1. **30 June 2019 — S1190**
  Loan repayment filing: ₹1.2 crore to Sample Bank.
2. **20 January 2020 — S1102**
  Loan registration filing: ₹1.2 crore from Sample Bank.

---

**Handling:** Preserve both records. Do not change the dates, assume they refer to the same loan, or claim that the company has no outstanding loan.

This is a confirmed chronological inconsistency in the observed filing dates if the records concern the same loan. Its actual cause remains uncertain.

## B. Suspected data errors

These cannot be automatically corrected because the JSON does not provide enough evidence.

**Suspicious financial figures** · (S1239)

FY 2023–24

| Financial year | Revenue | Profit |
| --- | --- | --- |
| 2022–23 | ₹638 lakh | ₹54 lakh |
| **2023–24** | ₹8.91 lakh | ₹0.77 lakh |
| 2024–25 | ₹1,124.6 lakh | ₹102.3 lakh |

Revenue appears to fall approximately 98.6% and then recover dramatically the following year.

---

Possible explanation: incorrect unit label

| Field | Reported value | Hypothesis only |
| --- | --- | --- |
| Unit | Lakhs | Crores |
| Revenue | ₹8.91 lakh | ₹891 lakh |
| Profit | ₹0.77 lakh | ₹77 lakh |

**My proposed handling:**

- Use the original reported figures in the chart.
- Highlight FY 2023–24 with an amber warning marker.
- Explain the potential unit mismatch.
- Show the hypothetical conversion separately.
- Never treat the hypothetical values as verified financial results.

## C. Missing information and limitations

Missing information does not necessarily mean that the company has made an error.

| Issue | Relevant records | Handling |
| --- | --- | --- |
| Missing annual returns for six years | S1015, S1043, S1205 are the only available annual returns | Mark other years as unavailable in the dataset, not as non-compliant. |
| Comparatively late accounts filing for FY 2019–20 | S1129 | Display the actual filing date of 12 January 2021 without claiming a statutory violation. |
| Financial year is null for corporate events | S1001, S1077, S1102, S1130, S1131, S1190 | Group these events into years using filing dates. Explicitly distinguish these from stated accounting years. |
| Loan identification unavailable | S1102, S1190 | Avoid confirming loan identity or outstanding balance. |
| Incomplete ownership information | S1001, S1077, S1015, S1043, S1205 | Display share allotments and shareholder counts without inventing ownership percentages or dilution. |
| Director event effective dates unavailable | S1130, S1131 | Describe director changes using their recorded filing dates, not assumed effective dates. |

The absent annual returns cover:

- FY 2018–19
- FY 2019–20
- FY 2020–21
- FY 2021–22
- FY 2023–24
- FY 2024–25

## D. Valid data that should not be treated as errors

- Negative profits in S1014 and S1129 represent reported financial losses.
- Different numbers of shareholders over time are not inherently suspicious.
- Two director changes on the same day are valid separate events.
- Share allotment proceeds and loan amounts are not business revenue.
- Records filed after the end of their financial year are not inherently incorrect.

---

# 3. Financial data after normalization

I recommend using **₹ lakh** as the common chart unit.

| Financial year | Original revenue | Original profit | Revenue (₹ lakh) | Profit (₹ lakh) |
| --- | --- | --- | --- | --- |
| 2016–17 | ₹18,40,000 | −₹3,10,000 | 18.4 | −3.1 |
| 2017–18 | 96.4 L | 4.1 L | 96.4 | 4.1 |
| 2018–19 | 214.7 L | 18.2 L | 214.7 | 18.2 |
| 2019–20 | 198.3 L | −22.6 L | 198.3 | −22.6 |
| 2020–21 | Unavailable | Unavailable | — | — |
| 2021–22 | 412.9 L | 29.8 L | 412.9 | 29.8 |
| 2022–23 | 6.38 Cr | 0.54 Cr | 638 | 54 |
| 2023–24 | 8.91 L | 0.77 L | 8.91 ⚠️ | 0.77 ⚠️ |
| 2024–25 | 1,124.6 L | 102.3 L | 1,124.6 | 102.3 |

These conversions are mathematical transformations, not corrections to the reported financial results.

# 4. Proposed page structure

I propose a single-page application called **Company Story**.

**Company Story**

---

**Tarangini Packaging Private Limited**

Incorporated 11 July 2016 · 19 filing records

Latest FY revenue

**₹11.246 Cr**

2024–25

Latest FY profit

**₹1.023 Cr**

2024–25

The company's story

Founded in 2016, the company grew from an initial loss to profitability, experienced setbacks, raised capital and reported its highest available annual revenue in FY 2024–25.

**Financial performance** · ₹ lakh

0

300

600

900

1200

No data

16–17

17–18

18–19

19–20

20–21

21–22

22–23

23–24

24–25

Revenue

-25

0

25

50

75

100

No data

Profit / loss

16–17

17–18

18–19

19–20

20–21

21–22

22–23

23–24

24–25

●

 Reported values · ●

 Loss · ●

 Needs verification

---

**Company timeline**

1. **2016–17 · Company established**
  Incorporation with ₹1 lakh capital. Revenue of ₹18.4 lakh and a loss of ₹3.1 lakh.
2. **2017–18 · Became profitable**
  Revenue reached ₹96.4 lakh.
3. **2018–19 · Expansion**
  Raised ₹45 lakh through share allotment.

Preview of timeline structure

---

**Data quality**

**Suspicious financial figures**

FY 2023–24 · S1239

**Duplicate filing handled**

S1081 · Original entries retained

*This is a design preview, not the implemented website.*

## Section 1 — Data input

- Default sample JSON included with the project.
- Upload JSON file.
- Paste JSON.
- Analyse data button.
- Reset to sample.

The user can immediately see the sample company and load another company's records without needing instructions.

## Section 2 — Executive summary

A short, automatically generated business story with:

- Company name and incorporation date.
- Latest available revenue.
- Latest available profit.
- Major corporate events.
- Important data quality warnings.

No AI API is necessary. The summary can be generated deterministically from the available records.

## Section 3 — Financial performance

- Revenue line chart.
- Profit and loss bar chart.
- Common financial-year axis.
- Missing years displayed as gaps.
- Negative profits below the zero line.
- Suspicious values highlighted.
- Expandable original financial data table.

## Section 4 — Year-by-year timeline

Each year will contain financial results, important filings, a short explanation and any relevant warnings.

2016–17 · Company established

Incorporated with ₹1 lakh capital and two directors. Reported an initial loss.

2017–18 · Turned profitable

Revenue increased to ₹96.4 lakh; profit reached ₹4.1 lakh.

2018–19 · Business expansion

Revenue reached ₹214.7 lakh. Raised ₹45 lakh through share allotment.

2019–20 · Financial setback and loan filings

Reported a ₹22.6 lakh loss. Loan records require chronology verification.

2020–21 · Leadership change

Arvind Rao left and Farah Khan joined, according to filings. No accounts available for this FY.

2021–22 · Return to profitability

Revised accounts show ₹412.9 lakh revenue and ₹29.8 lakh profit.

2022–23 · Continued growth

Revenue reached ₹6.38 crore. Annual return reports five shareholders.

2023–24 · Unusual financial results

Reported values show a dramatic decline. Possible unit mismatch requires verification.

2024–25 · Highest reported revenue

Revenue reached ₹11.246 crore and profit reached ₹1.023 crore.

## Section 5 — Data quality and audit trail

Each issue will show:

- Issue description.
- Severity.
- Affected record IDs.
- Original value.
- Normalized or revised value, if applicable.
- Handling applied.
- Whether further verification is necessary.

| Status | Meaning |
| --- | --- |
| (Handled) | Deterministic normalization or duplicate handling completed. |
| (Needs verification) | Suspicious data preserved without an unverified correction. |
| (Unavailable) | Information was not supplied. |
| (Invalid) | A record or value could not be safely processed. |

# 5. Proposed technical architecture

To keep the project easy to explain and modify during your interview, I recommend vanilla JavaScript with no frameworks, charting libraries, backend or external dependencies.

```text
filesure-company-story/
│
├── index.html
├── styles.css
├── js/
│   ├── data-cleaner.js
│   ├── analysis.js
│   ├── ui.js
│   └── app.js
├── data/
│   └── filings.json
└── README.md
```

| File | Responsibility |
| --- | --- |
| `index.html` | Semantic page structure and input controls |
| `styles.css` | Responsive layout, typography and visual styling |
| `data-cleaner.js` | Validation, normalization, duplicate handling and issue detection |
| `analysis.js` | Financial trends, summaries and timeline generation |
| `ui.js` | Charts, timeline, tables and UI states |
| `app.js` | Connects input, processing and rendering |
| `filings.json` | Original sample dataset, unchanged |
| `README.md` | Setup, design decisions, limitations and test cases |

## Data flow

**JSON input**

Sample file / upload / pasted JSON

↓

**Input validation**

JSON syntax, structure, record fields and types

↓

**Data cleaning**

Dates, units, duplicates, revisions and anomaly detection

↓

**Cleaned data**

For analysis

**Audit log**

Original records and issues

↓

**Analysis engine**

Financial trends, business events and summary

↓

**UI rendering**

Summary, charts, timeline and audit trail

The data cleaner will not interact directly with the HTML. Similarly, the UI will not make decisions about duplicate records, revised figures or financial anomalies.

This separation makes the project easier to test, maintain and explain.

# 6. Empty, invalid and very long input

| Scenario | Expected application behaviour |
| --- | --- |
| Empty input | Show a clear prompt to upload or paste JSON. |
| Invalid JSON syntax | Show a useful parsing error. |
| Missing company name | Display "Unnamed company" with a warning. |
| Missing or invalid filings array | Show a validation error. |
| Empty filings array | Show a no-records state. |
| Invalid individual record | Exclude it from affected calculations and explain why in the audit. |
| Unknown filing type | Preserve the record and display it as an uncategorized event. |
| Unknown financial unit | Keep the original value but exclude it from normalized calculations. |
| Missing financial values | Display "Unavailable", never substitute zero. |
| Conflicting duplicate IDs | Flag the conflict instead of automatically selecting a record. |
| Multiple accounts without an explicit revision | Show the conflict rather than guessing which accounts are authoritative. |
| Thousands of records | Process in batches, paginate the timeline and audit records, and keep the summary compact. |
| Excessively large input | Reject it gracefully using a documented size limit. |

All data processing will occur locally in the browser. Uploaded company data will not be sent to a server.

# 7. Design system

**Professional financial intelligence**

Navy

#0F172A

Teal

#0F766E

Amber

#D97706

Red

#DC2626

Slate

#F1F5F9

---

**Financial clarity.**

Readable typography, generous spacing and clear financial figures.

System font stack · Responsive layout · Accessible contrast

- **Laptop:** Wider financial charts and summary cards, with grouped timeline content.
- **Mobile:** Single-column layout, readable charts and expandable details.
- **Accessibility:** Keyboard navigation, semantic HTML, accessible chart data tables and warnings that do not rely only on colour.

---

# 8. Testing plan after implementation

Once built, I will provide test cases with actual and expected results covering:

- All identified issues in the original dataset.
- Financial unit conversions.
- Duplicate and revised records.
- Invalid dates.
- Missing years.
- Conflicting records.
- Empty and malformed JSON.
- Large inputs.
- Mobile and desktop layouts.
- GitHub Pages compatibility.

# 9. Approval before development

My recommendation is to proceed with the proposed design and architecture, with three important decisions:

1. Keep the suspicious FY 2023–24 figures unchanged and visibly flagged.
2. Use the explicitly revised FY 2021–22 accounts while retaining the original results.
3. Do not infer legal compliance, debt repayment status or other facts that cannot be established from the supplied records.

**I'm waiting for your approval before writing any code.**

* * *

**You:**

I went through your audit and want a few changes before you write any code.

First, S1190. Its ID sits between S1171 (filed Dec 2022) and S1204 (filed Oct 2023), but it's dated June 2019. If IDs are given in order, that date might be wrong. Mention this as a suspicion, but don't change the date.

For FY 2023-24, if we plot 8.91 lakh like a normal value, it looks like the business collapsed. Keep the reported figure, but mark it "unverified", don't run the trend line through it, and show the crore version separately as a possibility only.

In the story, don't say things like "expansion" or "setback" unless the records show it. Just tell what happened in simple English.

A business owner should get it in about a minute, so put the story and main warnings at the top and keep the full audit collapsed.

I don't have much time, so skip pagination and batch processing. A simple input size limit is enough. Keep upload, paste and reset.

Now go ahead and build it in plain HTML, CSS and JavaScript for GitHub Pages, with no build step, and make it work from 360px phones upward. After that, give me test cases with expected results, and be honest about what you haven't tested.

* * *

**ChatGPT:**

# FileSure take-home project — Completed

I've built **CompanyStory**, a single-page application using plain HTML, CSS and JavaScript, incorporating your revised requirements.

**Complete project source code**

Website, original dataset, README and automated tests

ZIP · 30 KB · No external dependencies · (Built)



## 1. Implemented requirements

| Requirement | Status |
| --- | --- |
| Automatically generated company story | (Implemented) |
| Year-by-year filing timeline | (Implemented) |
| Revenue and profit charts | (Implemented) |
| S1190 date and ID sequence suspicion | (Implemented) |
| Unverified FY 2023–24 figures isolated from trend line | (Implemented) |
| Original values preserved | (Implemented) |
| Collapsed full data audit | (Implemented) |
| Upload, paste and reset | (Implemented) |
| Empty, invalid and oversized input handling | (Implemented) |
| Responsive design from 360px | (Implemented, visual testing pending) |
| GitHub Pages compatibility | (Ready for deployment) |

The input size limit is **512 KiB**. No pagination, batch processing, backend, API keys or framework is required.

## 2. Project structure

```text
FileSure_CompanyStory/
├── index.html
├── styles.css
├── .nojekyll
├── js/
│   ├── data-cleaner.js
│   ├── analysis.js
│   ├── ui.js
│   └── app.js
├── data/
│   └── filings.json
├── tests/
│   ├── data.test.js
│   └── render.test.js
├── README.md
└── TEST_CASES.md
```

The cleaning logic, business analysis and UI rendering are separated so you can explain and modify them independently during your interview.

## 3. How to run on VS Code

1. Download and extract the ZIP.
2. Open the extracted folder in VS Code.
3. Open the terminal.
4. Run:

```bash
python -m http.server 8000
```

5. Open localhost.

Alternatively, you can use the VS Code Live Server extension.

The provided sample company loads automatically.

## 4. Test results

Total tests

**21**

Passed

**21**

Failed

**0**

18 data-processing tests and 3 simulated UI/controller tests.

### Important test cases

| Test case | Expected result | Result |
| --- | --- | --- |
| Original dataset | 19 source records, 18 canonical records | (Pass) |
| S1081 duplicate | Count once; preserve both original dates | (Pass) |
| S1014 unit conversion | ₹18.4 lakh revenue, −₹3.1 lakh profit | (Pass) |
| S1171 revised accounts | ₹412.9 lakh revenue, ₹29.8 lakh profit | (Pass) |
| Missing FY 2020–21 | Chart gap instead of zero | (Pass) |
| S1190 date suspicion | Retain 30 June 2019 and flag it | (Pass) |
| S1239 suspicious figures | Preserve 8.91 and 0.77 lakh; mark unverified | (Pass) |
| Possible crore interpretation | Show ₹891 lakh and ₹77 lakh separately | (Pass) |
| Invalid JSON | Helpful error message | (Pass) |
| Empty filings array | No-filings state | (Pass) |
| Oversized input | Reject above 512 KiB | (Pass) |
| Conflicting duplicate IDs | Flag conflict without guessing | (Pass) |
| 1,800 valid records | Successfully processed | (Pass) |
| Upload, paste and reset logic | Correct application state transitions | (Simulated pass) |

All 21 test cases, including their expected results, are documented in `TEST_CASES.md`.

You can rerun the automated tests using:

```bash
node --test tests/*.test.js
```

## 5. Deploy on GitHub Pages

1. Create a new GitHub repository named `filesure-company-story`.
2. Upload all the extracted project files to the repository root.
3. Open **Settings → Pages**.
4. Select **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder.
6. Save and wait for GitHub to provide the published website URL.

The project uses relative file paths, so no code modifications should be required for GitHub Pages.

## 6. What I haven't tested

I want to be transparent about the limitations:

- Real-browser visual testing at 360px, tablet and laptop widths could not be completed because the available Chromium executable was missing.
- Actual mobile devices, Safari, Firefox and screen-reader accessibility remain untested.
- Upload and paste were tested using a simulated DOM rather than a real browser.
- The GitHub Pages website has **not been published**.

The complete manual testing checklist is included in the project.

**Before your submission today, prioritize opening the website locally, checking the 360px mobile layout, testing upload/paste/reset, and verifying the published GitHub Pages URL.**

FileSure_CompanyStory.zip

* * *

**You:**

I reviewed the page. Please make only these changes:
1. Inside each year in the timeline, show events in date order, so incorporation comes before the accounts.
2. Under "What needs attention", add a short "What we fixed" line: duplicate S1081 counted once, units converted to lakh, revised S1171 used instead of S1166.
3. Make the story short, plain sentences. Name the director who left and the one who joined, and mention the loan records need checking, FY 2020-21 is missing and FY 2023-24 is unverified. Don't guess any causes.
4. In the audit, show "Needs verification" first and merge the "grouped by filing date" entries into one.
5. Replace "canonical records" with "unique filings".
Don't change any figures. Run the tests again and tell me what you couldn't check.

* * *

**ChatGPT:**

Done, Aniket. I've made all five requested changes without changing any figures, filing dates, charts or the overall design.

**Download the updated project:** 

## Changes completed

| Change | Status |
| --- | --- |
| Events displayed in chronological order within each financial year | (Done) |
| Added “What we fixed” under “What needs attention” | (Done) |
| Shortened the company story and included named director changes and warnings | (Done) |
| Prioritized verification warnings and merged filing-date audit entries | (Done) |
| Replaced “canonical records” with “unique filings” | (Done) |

The story and fixes summary are generated dynamically from the JSON, not hardcoded.

## Updated company story

**The story in a minute**

Incorporation was filed in 2016. The first available accounts report a loss of ₹3.1 lakh. Filings say Arvind Rao left as director. Filings say Farah Khan joined as director. The loan records need checking. Accounts for FY 2020–21 are missing from the supplied filings. The figures for FY 2023–24 are unverified. FY 2024–25 reports revenue of ₹1,124.6 lakh and profit of ₹102.3 lakh.

## Test results

Total tests

**26**

Passed

**26**

Failed

**0**

All 21 previous tests and 5 new regression tests passed.

I also verified that:

- The original `filings.json` is byte-for-byte unchanged.
- All financial figures and hypothetical values match the previous version.
- All JavaScript syntax checks passed.
- The updated ZIP is intact.
- The test documentation is updated.

## What I couldn't verify

- Actual mobile and desktop browser rendering, because the Chromium executable remains unavailable.
- Native browser file upload and keyboard interactions.
- Live GitHub Pages deployment.

The UI logic passed simulated DOM tests, but those do not replace real-browser testing.

**No additional dependencies or setup changes were introduced.**

FileSure_CompanyStory.zip

* * *

**You:**

I found a bug. In the timeline, S1171, S1204 and S1266 show "Needs verification", but they are only used as comparison records in other warnings. Only S1190, S1102 and S1239 should have that label. Keep the comparison IDs in the audit text, and add a test for this.

Also rewrite "The story in a minute" as short, natural sentences: started in 2016 with a loss in the first year, a loss again in FY 2019-20, latest revenue and profit compared with the first year, the director change in one sentence, then what still needs checking. Don't guess causes. Don't change any figures or anything else.

* * *

**ChatGPT:**

Fixed both issues. No financial figures, filing dates, charts or layout have been changed.

**Download the updated project:** 

## 1. Timeline bug fixed

| Filing ID | Needs verification |
| --- | --- |
| S1190 | (Yes) |
| S1102 | (Yes) |
| S1239 | (Yes) |
| S1171 | (No) |
| S1204 | (No) |
| S1266 | (No) |

The logic now distinguishes affected records from comparison records. All comparison IDs remain in the audit.

## 2. Updated story

**The story in a minute**

The company started in 2016 and reported a ₹3.1 lakh loss in its first year. It reported another ₹22.6 lakh loss in FY 2019–20. In FY 2024–25, it reported ₹1,124.6 lakh revenue and ₹102.3 lakh profit, compared with ₹18.4 lakh revenue and a ₹3.1 lakh loss in the first year. Filings say Arvind Rao left as director and Farah Khan joined as director. The loan records need checking. Accounts for FY 2020–21 are missing from the supplied filings. The figures for FY 2023–24 are unverified.

## 3. Test results

Total tests

**29**

Passed

**29**

Failed

**0**

Three new regression tests verify the timeline labels, preservation of comparison IDs and dynamically generated story.

I also compared the updated version against the previous version and confirmed that all original and normalized financial figures, audit text and chronological filing order remain unchanged.

**Testing limitation:** Real-browser testing remains unavailable. The timeline regression test passed using a simulated DOM.

FileSure_CompanyStory.zip