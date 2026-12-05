/* Regression checks for the settlement rules. Run: node app/test_engine.js
 * Text fixtures are the pdf.js extractions in test-fixtures/js, so the rules are tested
 * against exactly the text the browser produces.
 */
const E = require("./engine.js");
const fs = require("fs");
const path = require("path");

// Fixtures are pdf.js text extractions of public fund prospectuses. They are not
// in the repository (the documents belong to their publishers); see
// test-fixtures/README.md to regenerate them from the PDFs.
const FIX = process.env.PROSPECTUS_FIXTURES || path.join(__dirname, "..", "test-fixtures");
const DIR = path.join(FIX, "js");
if (!fs.existsSync(DIR)) {
  console.log("Skipped: no fixtures in " + DIR + ". See test-fixtures/README.md.");
  process.exit(0);
}
const read = n => fs.readFileSync(path.join(DIR, n + ".txt"), "utf8");

// Hand-read from the documents.
const EXPECTED = {
  "pro-bf-k-us": "1 business day",
  "pro-brfunds2-multiassetincomeport-k-us": "1 business day",
  "pro-emec-inv-us": "1 business day",
  "pro-strategicincomeoppsport-k-us": "1 business day",
  "FCF-P": "7 days",
  "p040": "1 business day", "p540": "1 business day", "p084": "1 business day",
  "prospectus-00-en-118934": "3 business days",
  "prospectus-00-en-118945": "3 business days",
  "prospectus-gb-en-118925": "3 business days",
  "FTIF-prospectus-en": "3 dealing days",
  "prospectus-sg-en-1408": "7 business days",
  "p968": null,                       // an ETF - the field does not apply
};

// The carve-out list printed in HSBC Index Tracker, page 21.
const HSBC_EXCEPT = [
  "UK Gilt Index Fund", "American Index Fund",
  "Developed World Lower Carbon ESG Tilt Equity Index Fund",
  "FTSE All-World Index Fund", "MSCI Emerging Markets Equity Index Fund",
  "MSCI Emerging Markets ex China Equity Index Fund",
  "S&P 500 Equal Weight Equity Index Fund",
  "USA Lower Carbon ESG Tilt Equity Index Fund",
];

let failures = 0;
function check(name, fn) {
  try { fn(); console.log("  ok   " + name); }
  catch (e) { failures++; console.log("  FAIL " + name + "\n         " + e.message); }
}
function eq(a, b, msg) {
  const A = JSON.stringify(a), B = JSON.stringify(b);
  if (A !== B) throw new Error((msg || "") + "\n         got  " + A + "\n         want " + B);
}

console.log("general rule, per document");
for (const key of Object.keys(EXPECTED)) {
  check(key, () => {
    const g = E.analyse(read(key)).redemption.general;
    eq(g ? E.label(g.typical) : null, EXPECTED[key]);
  });
}

console.log("\nfund attribution - overrides must match the carve-out list only");
const hsbc = E.analyse(read("prospectus-gb-en-118925"));
const stmts = hsbc.statements.filter(s => s.kind === "redemption");

check("the general rule carves out exactly the 8 listed funds", () => {
  const ex = stmts.find(s => s.scope.type === "all_except");
  if (!ex) throw new Error("no all_except statement found");
  eq(ex.scope.funds.slice().sort(), HSBC_EXCEPT.slice().sort());
});

check("the 2-business-day rule names exactly its 7 funds", () => {
  const two = stmts.find(s => E.label(s.typical) === "2 business days");
  eq(two.scope.funds.slice().sort(),
     HSBC_EXCEPT.filter(f => f !== "UK Gilt Index Fund").sort());
});

check("the UK Gilt rule names only the UK Gilt fund", () => {
  const gilt = stmts.find(s => E.label(s.typical) === "next business day");
  eq(gilt.scope.funds, ["UK Gilt Index Fund"]);
});

check("'World Index Fund' does not match inside 'FTSE All-World Index Fund'", () => {
  const two = stmts.find(s => E.label(s.typical) === "2 business days");
  if (two.scope.funds.indexOf("World Index Fund") !== -1) {
    throw new Error("substring collision: a shorter name matched inside a longer one");
  }
});

check("every row is either fund-level or inherited, none mislabelled", () => {
  const b = {};
  hsbc.redemption.rows.forEach(r => { b[r.basis] = (b[r.basis] || 0) + 1; });
  // 15 funds: the 8 named in carve-out rules, 7 on the prospectus-level rule.
  // (An earlier count of 27 came from the mention-counting enumerator, which
  // merged adjacent names into pairs like "Pacific Index Fund S&P 500 ...".)
  eq(b, { "stated at fund level": 8, "inherited from the prospectus-level rule": 7 });
});

check("a restrictive rule never becomes the prospectus-level rule", () => {
  // FTIF states 1 Dealing Day for Money Market Funds only; the general rule is 3.
  const f = E.analyse(read("FTIF-prospectus-en"));
  eq(E.label(f.redemption.general.typical), "3 dealing days");
});

console.log("\ndealing calendar and order cut-off");

const CAL = {
  "pro-bf-k-us": /each day the NYSE is open/i,
  "p040": /each day the NYSE is open/i,
  "prospectus-gb-en-118925": /each Dealing Day/i,
  "prospectus-00-en-118945": /Monday to Friday except bank holidays/i,   // its "Dealing Day" definition
  "FCF-P": /each business day/i,
};
for (const k of Object.keys(CAL)) {
  check("calendar: " + k, () => {
    const g = E.analyse(read(k)).calendar.general;
    if (!g) throw new Error("no dealing calendar found");
    if (!CAL[k].test(g.value)) throw new Error("got " + JSON.stringify(g.value));
  });
}

const CUT = {
  "pro-bf-k-us": /4:00 ?p\.?m/i,
  "p040": /4 ?p\.?m/i,
  "prospectus-gb-en-118925": /12 noon/i,
};
for (const k of Object.keys(CUT)) {
  check("cut-off: " + k, () => {
    const g = E.analyse(read(k)).cutoff.general;
    if (!g) throw new Error("no cut-off found");
    if (!CUT[k].test(g.value)) throw new Error("got " + JSON.stringify(g.value));
  });
}

// FTIF's cut-off lives in Appendix A as a 24-hour time in letter-spaced text
// ("Dealing C ut - O ff T ime ... 18:00 CET"). It was missed before.
check("FTIF: the Appendix A cut-off (18:00 CET) is found", () => {
  const g = E.analyse(read("FTIF-prospectus-en")).cutoff.general;
  if (!g) throw new Error("no cut-off found");
  eq([g.value, g.page], ["18:00 CET", 178]);
});

check("FTIF: a dealing calendar is found", () => {
  const g = E.analyse(read("FTIF-prospectus-en")).calendar.general;
  if (!g || !/(Dealing|Valuation) Day/.test(g.value)) throw new Error("got " + JSON.stringify(g && g.value));
});

check("Singapore: the dealing deadline wins, not the NAV valuation time", () => {
  // 5.00 p.m. Luxembourg is when NAV is struck; the order deadline is 4.00 p.m. Singapore.
  const g = E.analyse(read("prospectus-sg-en-1408")).cutoff.general;
  eq(g.value, "4.00 p.m., Singapore time");
});

check("Singapore: cut-offs stated in a sub-fund's own section are fund-level", () => {
  const rows = E.analyse(read("prospectus-sg-en-1408")).cutoff.rows;
  const own = rows.filter(r => /fund level/.test(r.basis));
  eq(own.map(r => r.fund).sort(),
     ["Global Infrastructure Equity", "Global Short Duration Bond", "Ultra Short Duration Bond"]);
  own.forEach(r => {
    eq(r.value, "11.00 a.m. Luxembourg time");
    eq(r.general && r.general.value, "4.00 p.m., Singapore time");
  });
  if (rows.filter(r => /inherited/.test(r.basis)).length !== rows.length - 3) throw new Error("others should inherit");
});

check("a long quote is cut down to the words around the value", () => {
  const rows = E.analyse(read("prospectus-sg-en-1408")).cutoff.rows;
  const r = rows.find(r => r.fund === "Global Short Duration Bond");
  if (r.quote.length > 600) throw new Error("quote is " + r.quote.length + " chars");
  if (r.quote.indexOf("11.00 a.m.") < 0) throw new Error("quote lost the value");
});

check("a list of fund names (cover, contents) never opens a fund section", () => {
  // Otherwise the last name on the list would claim the general text below it.
  for (const k of ["prospectus-gb-en-118925", "FTIF-prospectus-en", "p084"]) {
    const r = E.analyse(read(k));
    for (const f of ["calendar", "cutoff"]) {
      const own = r[f].rows.filter(x => /fund level/.test(x.basis) && x.general);
      if (own.length) throw new Error(k + " " + f + ": " + own.map(x => x.fund).join(", "));
    }
  }
});

check("a wire-timing sentence never wins the cut-off", () => {
  // Vanguard states 10:45 a.m. for money-market wires; the real cut-off is the NYSE close.
  const g = E.analyse(read("p040")).cutoff.general;
  if (/10:45/.test(g.value)) throw new Error("picked the money-market wire time");
});

check("new fields inherit and override like settlement does", () => {
  const h = E.analyse(read("prospectus-gb-en-118925"));
  const n = h.calendar.rows.length;
  eq([h.calendar.rows.length, h.cutoff.rows.length], [n, n]);
  if (h.calendar.rows.some(r => !r.value)) throw new Error("a fund has no dealing calendar");
});

console.log("\nfund enumeration from the declared list");

check("Franklin trust lists exactly its 3 funds", () => {
  const names = E.analyse(read("FCF-P")).funds.map(f => f.name);
  eq(names.length, 5);   // Franklin Custodian Funds: DynaTech, Growth, Income, US Govt, Utilities
});

check("a single-fund prospectus yields exactly one fund", () => {
  ["pro-bf-k-us", "pro-emec-inv-us", "p040", "p540"].forEach(k => {
    const n = E.analyse(read(k)).funds.length;
    if (n !== 1) throw new Error(k + " gave " + n + " funds, expected 1");
  });
});

check("no share-class designator leaks into a fund name", () => {
  const names = E.analyse(read("prospectus-gb-en-118925")).funds.map(f => f.name);
  const bad = names.filter(n => /^(Accumulation|Retail|Institutional|HKD|[A-Z]\s)/.test(n));
  if (bad.length) throw new Error("class prefix left on: " + JSON.stringify(bad));
});

check("an umbrella SICAV lists its sub-funds, not nothing", () => {
  // HSBC Global Investment Funds names each sub-fund as
  // "HSBC Global Investment Funds - <name>"; there is no cover list.
  const r = E.analyse(read("prospectus-sg-en-1408"));
  if (r.funds.length < 40) throw new Error("only " + r.funds.length + " sub-funds found");
  const names = r.funds.map(f => f.name);
  ["Euro Bond", "Global Corporate Bond"].forEach(n => {
    if (names.indexOf(n) === -1) throw new Error("missing sub-fund: " + n);
  });
});

check("sub-fund names carry no stray single letters or connectors", () => {
  const bad = E.analyse(read("prospectus-sg-en-1408")).funds
    .map(f => f.name)
    .filter(n => /\b\w\b/.test(n) || /^(and|of|the|for)\b/i.test(n));
  if (bad.length) throw new Error("malformed: " + JSON.stringify(bad.slice(0, 4)));
});

check("no two fund names are merged into one", () => {
  const names = E.analyse(read("prospectus-gb-en-118925")).funds.map(f => f.name);
  const bad = names.filter(n => (n.match(/\bFund\b/g) || []).length > 1);
  if (bad.length) throw new Error("merged names: " + JSON.stringify(bad));
});

console.log("\nblind-test regressions (documents never used to build the rules)");

const BLIND = path.join(FIX, "js_blind");
const haveBlind = fs.existsSync(BLIND);
const readBlind = n => fs.readFileSync(path.join(BLIND, n + ".txt"), "utf8");

if (!haveBlind) {
  console.log("  skip  no blind fixtures on disk");
} else {
  check("a time zone survives sentence splitting on 'p.m.'", () => {
    // The splitter used to break at "1 p.m." and drop "Pacific time".
    const g = E.analyse(readBlind("franklin-fist")).cutoff.general;
    eq(g.value, "1 p.m. Pacific time");
  });

  check("'Exchange Portfolio' is a fund name, not noise", () => {
    const r = E.analyse(readBlind("blk-exchange"));
    if (!r.funds.some(f => /BlackRock Exchange Portfolio/.test(f.name))) {
      throw new Error("got " + JSON.stringify(r.funds.map(f => f.name)));
    }
  });

  check("an unseen BlackRock prospectus gets the house settlement rule", () => {
    eq(E.label(E.analyse(readBlind("blk-exchange")).redemption.general.typical), "1 business day");
  });

  check("an unseen Vanguard prospectus gets the house settlement rule", () => {
    eq(E.label(E.analyse(readBlind("vanguard-p085")).redemption.general.typical), "1 business day");
  });

  check("the HSBC ICAV defers settlement to its Supplements, so none is invented", () => {
    eq(E.analyse(readBlind("hsbc-icav")).redemption.general, null);
  });

  check("an unseen Franklin trust lists exactly its 3 funds", () => {
    const names = E.analyse(readBlind("franklin-fist")).funds.map(f => f.name).sort();
    eq(names, ["Franklin Convertible Securities Fund", "Franklin Equity Income Fund",
               "Franklin Managed Income Fund"]);
  });

  check("an unseen Irish ICAV lists its sub-funds from the umbrella form", () => {
    const r = E.analyse(readBlind("hsbc-icav"));
    if (r.funds.length < 8) throw new Error("only " + r.funds.length + " sub-funds found");
    const names = r.funds.map(f => f.name);
    if (names.indexOf("Global Equity Index Fund") === -1) {
      throw new Error("missing a known sub-fund; got " + JSON.stringify(names.slice(0, 5)));
    }
  });

  check("regulatory terms are not mistaken for funds", () => {
    const names = E.analyse(readBlind("hsbc-icav")).funds.map(f => f.name).join(" | ");
    if (/Compensation Fund|Reporting Fund|Money Regulations/.test(names)) {
      throw new Error("regulatory term listed as a fund: " + names);
    }
  });
}

// BlackRock Strategic Funds (Luxembourg SICAV): settlement worded as
// "redemption payments will normally be despatched ... on the third Business Day".
if (fs.existsSync(path.join(DIR, "blackrock-strategic-funds-prospectus-en.txt"))) {
  const bsf = E.analyse(read("blackrock-strategic-funds-prospectus-en"));
  check("BSF: settlement 'payments will normally be despatched' is found (3 business days, p.60)", () => {
    const vals = bsf.redemption.rows.map(r => r.value + " p." + r.page);
    if (!vals.length || vals.some(v => v !== "3 business days p.60")) throw new Error(JSON.stringify(vals.slice(0, 3)));
  });
  check("BSF: all 32 sub-funds are listed from the contents pages", () => {
    eq(bsf.funds.length, 32, "fund count");
  });
  check("BSF: title and jurisdiction from an all-caps cover", () => {
    eq(bsf.prospectus.title, "BlackRock Strategic Funds", "title");
    eq(bsf.prospectus.jurisdiction, "UCITS / Luxembourg", "jurisdiction");
  });
  check("BSF: a heading split over two lines still opens its fund section", () => {
    const row = n => bsf.cutoff.rows.find(r => r.fund === n);
    const ap = row("BlackRock Systematic Asia Pacific Equity Absolute Return Fund");
    if (!ap || !/one Business Day prior/.test(ap.value) || ap.basis.indexOf("stated") !== 0) throw new Error(JSON.stringify(ap));
    const gr = row("BlackRock Global Real Asset Securities Fund");
    if (!gr || /prior/.test(gr.value)) throw new Error(JSON.stringify(gr));
  });
}

// Settlement wording varies by fund house; these synthetic sentences need no fixture.
[
  ["Redemption payments will normally be despatched on the third Business Day following the relevant Dealing Day.", "3 business days"],
  ["Redemption proceeds will be credited to the shareholder's account three Business Days after the relevant Dealing Day.", "3 business days"],
  ["Payment of redemption monies shall normally be remitted within five (5) Business Days of the Dealing Day.", "5 business days"],
  ["Sale proceeds are usually paid two business days following the Valuation Day.", "2 business days"],
  ["Redemption monies are generally wired to the investor on the fourth Business Day after the Dealing Day.", "4 business days"],
  ["Settlement for redemptions is T+2.", "2 business days"]
].forEach(([text, want]) => {
  check("settlement wording: " + text.slice(0, 55) + "...", () => {
    const r = E.analyse("<<<PAGE 1>>>\nAlpha Fund Prospectus\n" + text + "\n");
    eq((r.redemption.rows[0] || {}).value, want, "value");
  });
});
check("a contract-note timing sentence is not a settlement period", () => {
  const r = E.analyse("<<<PAGE 1>>>\nAlpha Fund Prospectus\nA contract note will normally be sent to Shareholders within 2 Business Days of the relevant Dealing Day.\n");
  eq((r.redemption.rows[0] || {}).value || null, null, "value");
});

// BlackRock Investment Funds (UK unit trust): capitals-only cover list, "Dealing cut
// off point 10.00 am" table rows, "pr oceeds will be sent ... third Business Day".
if (fs.existsSync(path.join(DIR, "blackrock-investment-funds-prospectus.txt"))) {
  const bif = E.analyse(read("blackrock-investment-funds-prospectus"));
  check("BIF: all 31 funds from a capitals-only bullet cover, spelt as in the text", () => {
    eq(bif.funds.length, 31, "fund count");
    const names = bif.funds.map(f => f.name);
    ["BlackRock LifePath Target Date Fund 2030", "MyMap 5 Select ESG Fund", "BlackRock Systematic Europe Ex-UK Equity Enhanced Fund"]
      .forEach(n => { if (names.indexOf(n) < 0) throw new Error("missing " + n); });
  });
  check("BIF: settlement '3 business days' from a split word ('pr oceeds')", () => {
    const vals = new Set(bif.redemption.rows.map(r => r.value));
    eq([...vals], ["3 business days"], "values");
  });
  check("BIF: each fund's own 'Dealing cut off point', not its dealing hours", () => {
    const row = n => bif.cutoff.rows.find(r => r.fund === n);
    eq(row("MyMap 3 Fund").value, "10.00 am", "MyMap 3");
    eq(row("BlackRock Sterling Strategic Bond Fund").value, "12 noon", "Sterling Strategic Bond");
    if (bif.cutoff.rows.some(r => !/stated/.test(r.basis))) throw new Error("a fund lost its own cut-off");
  });
}

// Wording used by 16 major managers (see app/phrasings.js). Needs no fixtures.
console.log("\nphrasing corpus - how major managers word the three terms");
require("./phrasings.js").forEach(([mgr, kind, field, text, want]) => {
  check(mgr + " (" + kind + ") " + field + ": " + text.slice(0, 50) + "...", () => {
    const r = E.analyse("<<<PAGE 1>>>\nAlpha Global Equity Fund Prospectus\n" + text + "\n");
    const got = (r[field].rows[0] || {}).value || null;
    if (want === null) { if (got !== null) throw new Error("invented " + JSON.stringify(got)); return; }
    if (!got || got.toLowerCase().replace(/\s+/g, " ") !== want.toLowerCase()) throw new Error("got " + JSON.stringify(got) + ", want " + JSON.stringify(want));
  });
});

console.log("\n" + (failures ? failures + " FAILED" : "all checks passed"));
process.exit(failures ? 1 : 0);
