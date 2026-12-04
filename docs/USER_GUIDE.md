# User Guide: Prospectus Dealing Terms

This tool turns fund prospectuses into a clear table of each fund's dealing terms. Every value comes with the page it was found on, so it can be checked.

| You get | For every fund in the prospectus |
|---|---|
| **Settlement period** | How long after a redemption the money is paid (e.g. *3 business days*) |
| **Dealing calendar** | The days the fund accepts orders (e.g. *each day the NYSE is open*) |
| **Order cut-off** | The deadline for an order to get that day's price (e.g. *4.00 p.m., Singapore time*) |

**Your documents stay on your computer.** The app reads PDFs inside your browser tab. Nothing is uploaded, and no AI service sees your files.

---

## Contents

1. [Open the app](#1-open-the-app)
2. [Read one prospectus](#2-read-one-prospectus)
3. [Understand the results](#3-understand-the-results)
4. [Process a whole folder](#4-process-a-whole-folder)
5. [Export to Excel](#5-export-to-excel)
6. [Tips and FAQ](#6-tips-and-faq)

---

## 1. Open the app

Open the [live demo](https://mgbhagat.github.io/Fund-prospectus-extractor/site/) in Chrome, Edge, Safari or Firefox. There's nothing to install and no sign-in.

> **Running it yourself:** from the repository folder, run `python3 -m http.server 8000`, then open <http://localhost:8000/site/>.

<p align="center"><img src="user-guide/01-start.png" alt="The start screen" width="820"></p>

The start screen offers two ways in: **one prospectus**, or **a whole folder** of them.

---

## 2. Read one prospectus

**Step 1. Choose the PDF.** Click **Browse for PDF**, or drag a PDF onto the dashed box.

<p align="center"><img src="user-guide/02-browse-pdf.png" alt="Browse for PDF button" width="760"></p>

**Step 2. Wait for the progress bar.** The app reads every page. A 450-page umbrella prospectus takes from a few seconds to about half a minute, depending on the computer.

<p align="center"><img src="user-guide/03-reading.png" alt="Progress bar while the PDF is read" width="760"></p>

**Step 3. Read the table.** The header shows the prospectus name, file, page count, date and regulatory regime (US 1940 Act, UK OEIC, UCITS / Luxembourg). Below it is one row per fund.

<p align="center"><img src="user-guide/04-results.png" alt="Results: one row per fund with three dealing terms" width="820"></p>

---

## 3. Understand the results

Each value carries a small tag and a page number:

| Tag | Meaning |
|---|---|
| ![](https://img.shields.io/badge/-fund--level-E4F1E9?style=flat-square&labelColor=E4F1E9) **fund-level** | The prospectus states this value for this fund specifically, either in a sentence that names the fund or in that fund's own section. |
| ![](https://img.shields.io/badge/-inherited-F6EFDC?style=flat-square&labelColor=F6EFDC) **inherited** | The fund is covered by a rule that applies to the whole prospectus. |
| ![](https://img.shields.io/badge/-not%20stated-ECEDEF?style=flat-square&labelColor=ECEDEF) **not stated** | The prospectus doesn't give this value, so the app doesn't guess. This is often correct: the figure may be in a separate document (such as a US fund's Statement of Additional Information, or an Irish fund's supplement). |
| ![](https://img.shields.io/badge/-carved%20out%2C%20no%20rule-ECEDEF?style=flat-square&labelColor=ECEDEF) **carved out, no rule** | The general rule says "all funds except …" and lists this fund, but no separate rule for it was found. |

**Check any value.** Click **show the sentences** under a fund name to see the exact wording each value came from, with its page.

**When a fund has its own rule,** the table also shows the general rule underneath, so you can see both. In the example below, Global Short Duration Bond has a fund-level cut-off of 11.00 a.m. Luxembourg time on page 356, while the prospectus-level rule is 4.00 p.m. Singapore time on page 157:

<p align="center"><img src="user-guide/05-fund-level-and-sentences.png" alt="A fund-level cut-off with the source sentences open" width="820"></p>

There's a short reminder of these meanings under every table:

<p align="center"><img src="user-guide/06-how-to-read.png" alt="Explanation note under the table" width="760"></p>

---

## 4. Process a whole folder

Use this to build one matrix covering many prospectuses at once.

**Step 1. Choose the folder.** Click **Choose a folder of PDFs**, or drag the folder onto the dashed box. PDFs in subfolders are included, and other files are skipped.

<p align="center"><img src="user-guide/07-choose-folder.png" alt="Choose a folder of PDFs button" width="760"></p>

> **Why not type a folder path?** For security, web pages aren't allowed to read a typed path, so your browser asks you to pick the folder. Some browsers say "upload" in this dialog, but the files are only read inside your browser and are not sent anywhere.

**Step 2. Watch the progress.** The app reads the files one after another and shows which file and page it's on. Each prospectus is added to the matrix as soon as it's done.

<p align="center"><img src="user-guide/08-folder-progress.png" alt="Folder progress: file 2 of 5, page 16 of 86" width="820"></p>

**Step 3. Review the matrix.** Each prospectus has its own shaded row (name in column A, file name below it). Its funds are listed underneath (fund in column B), followed by **Settlement period**, **Dealing calendar** and **Order cut-off**. Values that a fund states for itself are marked *fund-level*.

<p align="center"><img src="user-guide/09-matrix.png" alt="The dealing terms matrix" width="820"></p>

**Files that can't be read** (for example scanned or damaged) get their own row with the reason. The other files are still processed.

<p align="center"><img src="user-guide/10-unreadable-file.png" alt="An unreadable file flagged in the matrix" width="760"></p>

---

## 5. Export to Excel

Above the matrix there are three buttons:

<p align="center"><img src="user-guide/11-export-buttons.png" alt="Download Excel, Download CSV and Copy for Excel buttons" width="620"></p>

| Button | What you get |
|---|---|
| **Download Excel** | `prospectus-matrix-YYYY-MM-DD.xlsx`, with one sheet called *Dealing terms*, laid out exactly like the screen |
| **Download CSV** | The same rows as a CSV file. It opens correctly in Excel, including non-English characters. |
| **Copy for Excel** | Copies the matrix so you can paste it into cell A1 of any spreadsheet (Excel, Google Sheets, Numbers) |

Your browser may ask you to confirm a download. Here is the downloaded Excel file:

<p align="center"><img src="user-guide/13-excel-file.png" alt="The exported Excel file" width="820"></p>

---

## 6. Tips and FAQ

**Which prospectuses work?** Text-based PDFs from US mutual funds (1940 Act), UK OEICs, Luxembourg SICAVs, Irish ICAVs and Singapore-registered funds were used to build and test the rules. Other jurisdictions often work too. If a value isn't found, the app says *not stated* rather than inventing one.

**A value looks wrong. What should I do?** Open **show the sentences** to read the source wording and page. If the rule was misread, note the prospectus and page. The rules engine is designed to be extended with new wording.

**Why does every fund show the same value?** Many prospectuses set one rule for all funds, and the *inherited* tag shows when that is the case. Where a fund has its own rule, the app shows it as *fund-level* instead.

**Does it work on a phone?** Yes. The layout adapts to small screens, and wide tables scroll sideways inside their own box.

<p align="center"><img src="user-guide/12-phone.png" alt="The app on a phone-size screen" width="280"></p>

**Is my data safe?** The PDF is read by your own browser, and nothing is sent to a server or an AI model. You can check this in your browser's developer tools (Network tab) while a file is processed. The automated test `UI-04` checks this on every run.

**What are the limits?**
- Scanned PDFs with no text layer can't be read yet (OCR is on the [roadmap](../README.md#roadmap)).
- The tool covers three dealing fields in this MVP. Fees, share classes, notice periods and more are planned.

---

<sub>Screenshots were taken from the app itself, using public fund prospectuses. Back to the [README](../README.md).</sub>
