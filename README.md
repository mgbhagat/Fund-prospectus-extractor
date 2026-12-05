# Prospectus Dealing Terms

**Reads fund prospectuses and extracts every sub-fund's dealing terms (settlement period, dealing calendar and order cut-off), with the page and sentence behind each value.**

> **Status: MVP.** It covers three fields from one kind of document. The same design extends to many other fund-administration fields (see [Roadmap](#roadmap)).

![A folder of prospectuses turned into one matrix of funds and dealing terms](docs/screenshots/folder-matrix.png)

---

## The problem

Fund administrators, transfer agents and fund distributors have to set up every fund they handle with its dealing terms:

- **Settlement period:** how many days after a redemption the money is paid.
- **Dealing calendar:** the days on which the fund accepts orders.
- **Order cut-off:** the deadline for an order to get that day's price (NAV).

Today these terms are usually read out of the prospectus by hand. A prospectus can run to 450+ pages, and one umbrella document can cover 60 sub-funds. A rule may apply to "all Funds except" eight named funds. It may be overridden in one sub-fund's appendix, or printed as a table with odd letter spacing. Mistakes lead to failed trades, late payments and pricing breaks.

## What the app does

- **One prospectus:** open a PDF and get a table with one row per fund and three columns of dealing terms. Each value shows:
  - **where it came from:** the page number, plus the exact sentence under "show the sentences";
  - **how it applies:** *fund-level* (the document states it for that fund), *inherited* (a prospectus-wide rule covers the fund), or *not stated* (the document doesn't say, so no value is made up).
  - Where a fund-level value differs from the general rule, the general rule is shown beside it.
- **A whole folder:** choose a folder (including subfolders) to get one matrix of every prospectus and every sub-fund. Each prospectus gets its own row, with its funds listed beneath. Download it as **Excel** or **CSV**, or copy it into a spreadsheet. A PDF that can't be read is flagged in its own row, and the other files are still processed.
- **Private by design:** the PDF is read inside the browser tab. Nothing is uploaded, there is no server, and no AI model is called at run time. Prospectuses can therefore be processed without sending documents anywhere.

![One prospectus: per-fund values with their source sentences and page numbers](docs/screenshots/single-prospectus.png)

## Try it

**New here? Start with the illustrated [User Guide](docs/USER_GUIDE.md).**

- **Live demo:** https://mgbhagat.github.io/Fund-prospectus-extractor/ (served by GitHub Pages; works with any text-based fund prospectus PDF).
- **Locally:** from the repository root, run `python3 -m http.server 8000` and open http://localhost:8000/site/. Use any public fund prospectus PDF.

## How it works

```
PDF ──pdf.js──▶ text by page ──▶ sentences ──▶ rules engine ──▶ value + scope + page + quote ──▶ table / matrix / Excel
```

1. **Text extraction** (`pdf.js`, in the browser): page-marked text. The engine was tested on this same text, so it runs on what the browser actually reads.
2. **Fund discovery:** fund names come from the document's own lists, such as the cover page, umbrella sub-fund names and ticker tables. Running headers, share classes and regulatory terms are filtered out.
3. **Rules engine** (`app/engine.js`, deterministic, about 900 lines):
   - Finds candidate sentences for each field and scores them, so a dealing deadline beats the NAV valuation time, and wire-timing text never wins.
   - Works out each rule's **scope**: all funds, "all funds except …", named funds, or a fund's own section of the document.
   - Repairs PDF artefacts such as `C ut - O ff  T ime` and page numbers stranded mid-sentence.
   - Resolves each fund to a fund-level value, an inherited value, or *not stated*.
4. **Presentation** (`app/portal.html`): the single-document view, the folder matrix, and the Excel/CSV export.

Deterministic rules were chosen over a language model at run time on purpose. Results are repeatable and auditable, every value cites its source, and documents never leave the user's machine. The `prototype/` folder holds an earlier experiment that does use the Claude API, with page citations checked against the source PDF. It is a possible hybrid path (see the Roadmap).

## Quality and testing

| Suite | What it covers | Result |
|---|---|---|
| `app/test_engine.js` | 113 regression checks: 16 real prospectuses (US 1940 Act, UK OEIC, UK unit trust, Luxembourg SICAV, Irish ICAV, Singapore), 4 "blind" prospectuses never used to write the rules, and a corpus of 49 phrasings from 16 fund managers ([research notes](docs/PHRASING_RESEARCH.md)) | 113 / 113 pass |
| `app/test_ui.cjs` | 25 browser checks (Playwright, Chromium): single PDF, folder matrix layout, Excel/CSV/copy export (in Claude and on a plain web page), unreadable files, phone-size screens, and that no document data leaves the page | 25 / 25 pass |
| `prototype/test_spike.py` | 7 checks of the AI prototype: page shortlist, trimmed-page to original-page mapping, citation verifier | 7 / 7 pass |

The full **requirements traceability matrix** is in [`docs/requirements-traceability-matrix.xlsx`](docs/requirements-traceability-matrix.xlsx). It traces 38 requirements to their code and tests. 31 are fully covered. The other 7 are listed openly, together with their known gaps.

The test prospectuses aren't included, because the documents belong to their publishers. [`test-fixtures/README.md`](test-fixtures/README.md) explains how to recreate the fixtures from the public PDFs.

## Built with AI

I identified the use case from fund-operations work, defined the requirements and the expected values (read by hand from the documents), and directed the build. The code was written with **Claude (Anthropic)** as an AI pair-programmer. AI sped up each step, and I checked the output at every one:

- Every rule was checked against hand-read values from real prospectuses before it was accepted.
- When the app gave the same cut-off for every sub-fund, I challenged it. The investigation found real bugs, such as a NAV valuation time being reported as the cut-off. Each one was fixed with a regression test.
- Features were added in small, tested increments: single document, then per-fund accuracy, then the folder matrix with Excel export, then the traceability matrix.

## Roadmap

This MVP covers three fields. The same pipeline (find the sentence, work out its scope, resolve per fund, cite the page) applies to most of the static data a fund administrator maintains:

- **Dealing:** subscription settlement, dealing frequency, notice periods, minimum investment and holding, redemption gates, swing pricing and dilution levies, switching rules.
- **Fees:** management, performance, entry and exit charges per share class.
- **Share classes:** ISINs, currencies, hedging, distribution policy, launch dates.
- **Valuation:** valuation point, NAV publication, pricing source, holiday calendars.
- **Compliance:** SFDR article, investment restrictions, eligible investors.

Further steps:

- A field dictionary, so new fields are configuration rather than code.
- Reviewer workflow: accept or correct a value, and keep an audit trail.
- Export straight into a fund-setup template or a transfer-agent static-data load.
- Optional AI fallback for wording the rules don't cover, using the cite-and-verify approach in `prototype/`, so an AI answer is accepted only if its quote is found on the cited page.
- OCR for scanned prospectuses.

## Repository layout

```
app/          engine.js (rules), portal.html (UI), tests, pdftext.mjs (pdf.js text for fixtures)
site/         ready-to-serve static build (vendored pdf.js 3.11.174 and SheetJS 0.18.5)
prototype/    Claude API experiment with page-citation verification (Python)
tools/        fixture extraction scripts, build-site.sh
docs/         USER_GUIDE.md (illustrated), screenshots, requirements traceability matrix
test-fixtures/  (not distributed) prospectus PDFs and their extracted text
```

## Running the tests

```bash
cd app && npm install && cd ..        # pdfjs-dist, used for fixture extraction
node tools/extract_all.mjs            # PDFs in test-fixtures/pdfs  -> test-fixtures/js
node tools/blind.mjs                  # PDFs in test-fixtures/blind -> test-fixtures/js_blind
node app/test_engine.js               # rules
npx playwright install chromium
node app/test_ui.cjs site test-fixtures/ui   # browser (see test-fixtures/README.md)
cd prototype && python3 -m pytest     # prototype (needs pypdf)
```

After changing `app/engine.js` or `app/portal.html`, run `tools/build-site.sh` to refresh `site/`.

## Limits

- Text-based PDFs only. Scanned prospectuses need OCR.
- The rules were derived from 14 prospectuses and checked on 4 more. Unusual wording may be missed. In that case the app says *not stated* instead of guessing.
- "Not stated" is often the correct answer. Many US funds keep these details in the Statement of Additional Information, and Irish ICAVs often keep them in the fund supplements.

---

*Author: Mangesh. Built as an MVP to show how a fund-operations use case can be found, specified and delivered with AI-assisted development.*
