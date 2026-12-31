# Test cases and expected results

## Automated checks

Run `node --test tests/*.test.js`. **29 tests passed** after the requested revisions: 23 data/analysis tests and 6 simulated DOM/controller tests. JavaScript syntax checks also passed. These are not real-browser tests.

| Test | Input / action | Expected result | Status |
|---|---|---|---|
| TC01 | Bundled filings.json | 19 raw rows, 18 unique filings; source object unchanged | Pass |
| TC02 | Two S1081 rows | Date normalized to 2019-10-29; one canonical record; both original dates kept | Pass |
| TC03 | S1014, S1204, S1129 | 18.4 / -3.1 lakh; 638 / 54 lakh; 198.3 / -22.6 lakh | Pass |
| TC04 | S1166 and S1171 | S1171 selected: 412.9 / 29.8 lakh; S1166 retained | Pass |
| TC05 | FY 2020–21 | Both chart metrics null, not zero; six annual-return years absent | Pass |
| TC06 | S1190 and nearby IDs | Date remains 2019-06-30; numeric ID suspicion references S1171 and S1204; loan order flag references S1102 | Pass |
| TC07 | S1239 | 8.91 and 0.77 lakh reported, unverified; separate 891 and 77 lakh hypothesis | Pass |
| TC08 | Analysis of sample | Most recent FY 2024–25, 1124.6 / 102.3 lakh; two director-change events in 2020–21 | Pass |
| TC09 | Blank, malformed, invalid top-level shape, >512 KiB and multibyte oversize | Descriptive error, no unsafe processing | Pass |
| TC10 | {"filings":[]} | Unnamed company, no records, no latest metrics | Pass |
| TC11 | Null row or 2025-02-30 date | Invalid rows excluded; good row available | Pass |
| TC12 | Unknown units, string revenue, negative profit and zero | Unsupported metrics null; valid amount retained; zero retained; extreme numbers rejected | Pass |
| TC13 | Same ID, different amounts | No canonical winner; conflict audit entry | Pass |
| TC14 | Two accounts, no explicit revision | No winner and chart gap | Pass |
| TC15 | Unknown form on 2024-03-31, null FY | Retain event, group in FY 2023–24 | Pass |
| TC16 | 2024-25, 2024-2025, invalid 2024-26 | First two accepted; last rejected | Pass |
| TC17 | Low figure without immediately adjacent FY values | No outlier tag based on incomplete comparison | Pass |
| TC18 | 1,800 valid records below size limit | Accepted and analysed without batching | Pass |
| TC19 | Simulated sample rendering | 2 SVG charts, 2 unverified diamonds, 3 separate revenue line segments, 9 timeline years, collapsed audit, correct latest metrics | Pass (simulated DOM) |
| TC20 | Empty records with script-like company string | Empty state, company string rendered as text, no script element | Pass (simulated DOM) |
| TC21 | Simulated sample, paste, invalid JSON, oversized upload, normal upload, reset | Correct source and error states; previous dashboard retained on error; reset restored sample | Pass (simulated DOM) |
| TC22 | Sample and alternate director filings | Short plain story names directors and mentions actual missing, unverified and loan issues; names are data-driven | Pass |
| TC23 | Sample and alternate duplicate/unit inputs | “What we fixed” lists only the applied duplicate, unit and revision actions | Pass |
| TC24 | Six events without a financial year | One consolidated audit finding includes all six original fields and inferred years | Pass |
| TC25 | Timeline rendering | Each FY lists events in filing date order, including incorporation before accounts and original accounts before revised | Pass (simulated DOM) |
| TC26 | Audit and warning rendering | “18 unique filings”; verification findings first; one grouped date entry; fixes line present | Pass (simulated DOM) |
| TC27 | Outlier and conflicting accounts with different IDs | Verification targets distinguish the actual affected records from their comparison references | Pass |
| TC28 | Sample and alternate company financial figures | First-year and later losses, first vs latest revenue/profit, director changes and warnings are data-driven and in the requested order | Pass |
| TC29 | Sample timeline and audit | Only S1190, S1102 and S1239 have the verification label; S1171, S1204 and S1266 remain audit references | Pass (simulated DOM) |

## Manual checks before submission — not yet executed in a real browser

Serve the project over HTTP before testing. These checks are important because the available Chromium launcher failed with a missing executable; no genuine visual browser run was possible.

| Check | Action | Expected result |
|---|---|---|
| M01 | Open sample at 1440px desktop width | Story + important warnings at top, charts in two columns, no overlapping content |
| M02 | Open developer tools, set viewport to 360px, 375px and 768px | No page-level horizontal overflow; content stacks on mobile; readable text/buttons; chart/table overflow remains local if needed |
| M03 | Tab through header, open Paste JSON, paste valid input, click Analyse | Clearly visible focus, source and story update, paste closes |
| M04 | Upload bundled JSON using native file chooser | Original company appears; file name shown |
| M05 | Paste invalid JSON, then empty text and a valid empty filings array | Helpful errors preserve prior dashboard; empty array produces actual no-filings state |
| M06 | Select a file larger than 524,288 bytes | Clear size-limit message; previous data stays visible |
| M07 | Inspect both charts | FY 2020–21 gap; FY 2023–24 isolated amber diamond; no lines into/out of it; negative profit below zero |
| M08 | Open financial table and audit | Exact original units, normalized values, IDs, S1190 unchanged, separate hypothetical crore interpretation; audit collapsed initially |
| M09 | Click View complete data audit; then toggle it | Audit opens/navigates to correct section; can collapse again |
| M10 | Reset sample after loading custom JSON | Sample name, figures, warnings and timeline restored |
| M11 | Publish to GitHub Pages project URL | Sample fetch and all relative assets load without 404s; upload/paste/reset functions work |
| M12 | Open with Firefox/Safari and a real phone; keyboard/screen-reader check | Layout readable and controls accessible. Not a formal accessibility audit. |

## Data rules not verified against an official registry

The dataset is fictional. Suspicious amount/unit labels are hypotheses; sequential IDs and loan identity are not proven. Missing returns do not establish statutory non-compliance. No external data or legal deadlines are used.
