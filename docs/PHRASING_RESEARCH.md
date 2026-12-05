# How fund managers word the dealing terms

Every manager writes its prospectus differently. To make the rules general rather than tuned to a few documents, I read public prospectuses from 16 managers and catalogued how each one words the three terms. The resulting 49 sentences are in [`app/phrasings.js`](../app/phrasings.js), and `app/test_engine.js` checks every one of them on each run.

## What varies

**Settlement period** (when redemption money is paid):

| Pattern | Example wording |
|---|---|
| Payment noun + modal + verb + "within N days" | "Redemption proceeds are normally paid by bank transfer within three Business Days of the relevant Dealing Day" |
| Unusual verbs | despatched, remitted, credited, wired, settled, released, paid out |
| "the Nth Business Day following/after" | "on the third Business Day following the relevant Dealing Day" |
| "N days after/from" an anchor | "three Business Days after the valuation point", "within four Business Days from the Valuation Point", "two Valuation Days after the relevant Trade Date" |
| Market convention | "settle on a T+3 basis", "Settlement period T+3" |
| Next-day wording without a number | "paid on the Business Day after the relevant Dealing Day" |
| Two sentences | "...by the settlement date quoted on the contract note. This should be no more than three business days after..." |
| Target and limit | "aim to make settlement payments within three business days, without however exceeding 5 business days" |
| Traps (not a settlement period) | contract-note timing, "delay payment for up to seven days", suspension rules, "no later than one calendar month" |

**Order cut-off**:

| Pattern | Example wording |
|---|---|
| 12-hour clock + zone | "12:00 p.m. UK time", "4.00p.m. Irish time", "4 p.m. ET", "5:00 p.m. (Hong Kong Time)" |
| 24-hour clock + zone | "14:00 CET", "15:00 Central European Time", "17:00 (Hong Kong time)" |
| Table row with a label | "Cut off time for dealing 13:00 (Luxembourg time)", "Dealing cut off point 10.00 am" |
| Valuation point as the cut-off (UK OEICs) | "The Net Asset Value per Share is currently calculated as at 12 noon on each Dealing Day" |
| Traps | dealing hours ("between 8.30 am and 5.30 pm"), NAV-calculation times when a real deadline exists, numbers in performance tables |

**Dealing calendar**:

| Pattern | Example wording |
|---|---|
| US exchange days | "on any day the New York Stock Exchange is open for business" |
| UK OEIC definition | "Dealing Day: Monday to Friday except for bank holidays in England and Wales" |
| each/every + day type | "every business day", "each Valuation Date", "Each Business Day will constitute a Dealing Day" |
| Definition tables | "Dealing Days: any Business Day other than...", "Dealing day Normally daily" |
| Traps | "calculated on each Valuation Day" (NAV, not dealing) |

## Coverage

| Manager | Phrasings | Before | After |
|---|---|---|---|
| BlackRock | 4 | 2 | 4 |
| M&G | 5 | 1 | 5 |
| Fidelity International | 4 | 3 | 4 |
| abrdn | 4 | 2 | 4 |
| PIMCO | 3 | 1 | 3 |
| T. Rowe Price | 4 | 1 | 4 |
| Legal & General | 3 | 1 | 3 |
| Vanguard | 4 | 2 | 4 |
| JPMorgan | 3 | 2 | 3 |
| Amundi | 3 | 2 | 3 |
| Allianz GI | 2 | 0 | 2 |
| UBS | 3 | 1 | 3 |
| Schroders | 2 | 2 | 2 |
| Janus Henderson | 2 | 2 | 2 |
| Invesco | 2 | 2 | 2 |
| HSBC | 1 | 1 | 1 |
| **Total** | **49** | **25 (51%)** | **49 (100%)** |

Full documents (16 prospectuses plus 4 blind ones, 810 fund-level values): 716 found before, 780 after (96%). The remaining 30 are not stated in those documents: an ICAV that leaves every value to its sub-fund Supplements, and an ETF summary prospectus with no settlement or cut-off.

## Limits

- 49/49 means the rules cover the wording seen so far, not every prospectus ever written. A new layout can still be missed.
- Several sentences above were found in country supplements and summaries, because many full prospectuses could not be read as text (garbled font encoding) or were too long to read in full.
- Supplement-based umbrellas (many Irish ICAVs) put the terms in a separate document per sub-fund, so those Supplements have to be loaded too.
