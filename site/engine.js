/* Settlement-period extraction. Deterministic rules only - no model, no network.
 *
 * Every rule below was derived by reading how the 14 sample prospectuses actually
 * word this, not from assumption. Two findings shaped it:
 *   - "T+n" appears NOWHERE in the corpus. Settlement is always prose.
 *   - The word "settlement" almost always means securities settlement risk in the
 *     portfolio, not investor settlement. The investor fact is worded as payment
 *     of proceeds / monies, so that is what the triggers look for.
 */
(function (root) {
"use strict";

// ---------------------------------------------------------------- vocabulary

var WORD_NUM = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
                fourteen:14,next:1,
                first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,seventh:7,tenth:10};

// "within three (3) Business Days", "not later than seven (7) Business Days",
// "within two Business Days", "on the next Business Day", "within seven days"
var DURATION = new RegExp(
  "\\b(within|no later than|not later than|no more than|not more than|by the end of|by the close of business on|by|on|sent|paid|wired|mailed|made|transferred|remitted)\\s+" +
  "(?:the\\s+)?(?:close of business on\\s+)?(?:the\\s+)?(?:\\d{1,4}\\s+)?" +
  "(one|two|three|four|five|six|seven|eight|nine|ten|fourteen|next|" +
  "first|second|third|fourth|fifth|sixth|seventh|tenth|\\d{1,2})" +
  "\\s*(?:\\(\\s*(\\d{1,2})\\s*\\)\\s*)?" +
  "((?:Luxembourg|Singapore|Hong Kong|Irish|UK|U\\.S\\.|US)\\s+)?" +
  "(Business|Dealing|Valuation|working|bank|calendar|Luxembourg Business)?\\s*" +
  "[Dd]ays?\\b", "gi");

// A sentence only counts when it is about paying for or being paid for SHARES.
// Settlement is worded many ways, so the trigger is built from a vocabulary rather
// than fixed phrases: a payment noun ("redemption proceeds", "sale monies",
// "settlement") or a modal + payment verb ("will normally be despatched",
// "shall be credited", "are usually remitted"), or a T+n convention.
var PAY_NOUN = "(?:redemption|repurchase|sale|subscription|purchase|application|settlement|realisation|realization)\\s+(?:proceeds|monies|moneys|money|payments?|amounts?|price|consideration|cash)";
var PAY_VERB = "(?:paid(?: out)?|sent|made|transferred|remitted|(?:des|dis)patched|credited|wired|settled|released|disbursed|forwarded|effected|received|due|payable|available|mailed|returned)";
var TRIGGER = new RegExp("\\b(?:" + [
  PAY_NOUN,
  "proceeds of (?:the |any |such )?(?:redemption|repurchase|sale|realisation)",
  "redemption check", "allotment of shares", "payment for (?:the )?(?:shares|units)(?: (?:sold|redeemed|repurchased))?",
  "settlement (?:of|for) (?:the )?(?:redemptions?|subscriptions?|repurchases?|sales?|purchases?)",
  "(?:redemption|repurchase|sale) (?:amount|price) is paid", "payment of (?:the )?(?:sale|redemption|subscription)",
  "proceeds (?:will|are|shall|typically|normally|usually|generally)",
  "(?:will|shall|must|are|is|should|may)(?: (?:normally|usually|generally|typically|ordinarily|then|only))?(?: be)? " + PAY_VERB,
  "settle(?:d|ment)? (?:on|within|by|at)", "settlement (?:period|date|cycle|will|shall|is|takes place|occurs)",
  "T\\s*\\+\\s*\\d", "returned to shareholders", "due date for payment"
].join("|") + ")\\b", "i");

// Things that look like durations but are about something else entirely.
var EXCLUDE = /\b(contract notes?|delay(?:ed)? (?:the )?payment|postpone[sd]?|suspension|suspended|reserves? the right|confirmation notes?|written confirmation|confirmations? of (?:the )?(?:trade|transaction|ownership)|statements? of account|notice period|liquidation|winding up|term date|annual report|financial year|conversion of|complaint|cooling[- ]off|cancellation (?:rights|notice)|rejected|rejection|distribution(?:s)? (?:will|are) (?:paid|made)|dividend|interest will|days'? notice|notice period|exchange privilege|frequent trading|refunded|within 60 days of the purchase|minimum holding period)\b/i;

var REDEEM = /\b(redemptions?|redeem|units sold|selling order|sale of units|repurchases?|repurchased|proceeds will be (?:sent|paid|remitted) to (?:the )?(?:unitholders?|shareholders?|investors?)|redeeming|sale proceeds|shares sold|sell shares|request to sell|sale of shares|disposal)\b/i;
var SUBSCRIBE = /\b(subscriptions?|subscribe|purchase monies|application monies|allotment|request to buy|purchase of shares|buy shares)\b/i;

// Phrases that are generic references, not the name of a fund.
var NAME_NOISE = /\b(investment|objective|policy|management|details|annual|article|class|shares|distribution|cancellation|key|facts|total|valuation|performance|risk|charge|expense|benchmark|index provider|sub-? ?fund s|master|feeder|target(?! date| retirement| maturity)|umbrella|relevant|applicable|each|other|certain|such|respective|above|below|following|general|further|new|pricing|purchase|redemption|sale|eligible|international monetary|money market|chief|officer|head of|global fund$|trustee|board|adviser|advisor|custodian|depositary|registrar|auditor|compensation|reporting|regulations|protection|guarantee|resolution)\b/i;
var ENDS_GENERIC = /\b(the|a|an|of|this|that|each|any|such|relevant|applicable|sub-?)\s+(fund|portfolio)$/i;

// ---------------------------------------------------------------- helpers

function squash(s) { return String(s || "").replace(/\s+/g, " ").trim(); }

/** pdf.js positions glyphs, so words arrive broken: "Dealing D ays", "( 3 )",
 *  "Payment f or". Repair ONLY where a space actually splits a word, and keep
 *  the original casing - rewriting every "day" to "Day" corrupts ordinary prose.
 */
// pdf.js sometimes drops a space into the middle of a word ("pr oceeds",
// "tr ading", "follo wed"). Re-join any single split inside these key words.
var SPLIT_WORDS = ["proceeds","redemption","redemptions","repurchase","settlement","settled","business",
  "dealing","trading","valuation","payment","payments","following","subscription","subscriptions",
  "despatched","dispatched","remitted","transferred","received","instructions","working","calendar",
  "point","normally","usually","generally"];
var SPLIT_RE = new RegExp("\\b(" + SPLIT_WORDS.map(function (w) {
  var alts = [];
  for (var i = 2; i < w.length - 1; i++) alts.push(w.slice(0, i) + " " + w.slice(i));
  return alts.join("|");
}).join("|") + ")\\b", "gi");
function rejoin(s) { return s.replace(SPLIT_RE, function (x) { return x.replace(" ", ""); }); }

function repair(s) {
  return rejoin(String(s))
    .replace(/\(\s*(\d{1,2})\s*\)/g, "($1)")
    .replace(/\b([Dd])\s+(ays?)\b/g, "$1$2")
    .replace(/\b([Bb])usi\s+(nes\s*s)\b/g, function (_, a, b) { return a + "usiness"; })
    .replace(/\b([Bb])usines\s+s\b/g, "$1usiness")
    .replace(/\b([Dd])ea\s+(lin\s*g)\b/g, "$1ealing")
    .replace(/\b([Pp])ay\s+(men\s*t)\b/g, "$1ayment")
    .replace(/\b([Ww])i\s+thin\b/g, "$1ithin")
    .replace(/\b([Pp])roc\s+eeds\b/g, "$1roceeds")
    .replace(/\b([Rr])edem\s+ption\b/g, "$1edemption")
    .replace(/\bf\s+or\b/g, "for")
    // Letter-spaced headings: "C ut - O ff  T imes", "Cut - Off", "cut - off time".
    .replace(/\b([Cc])\s?ut\s*-\s*([Oo])\s?ff\b/g, "$1ut-$2ff")
    .replace(/\b(Cut-Off|cut-off)\s+([Tt])\s?(imes?)\b/g, "$1 $2$3")
    .replace(/\s+/g, " ");
}

function stripPageMarks(s) { return String(s).replace(/<<<PAGE\s*\d+>>>/g, " "); }

/** Split into {text, page} sentences.
 *
 * Sentences must be allowed to run ACROSS page breaks: a settlement rule split
 * by a page footer ("not later than [158] seven (7) Business Days") loses the
 * link between the trigger phrase and the duration, and the statement vanishes.
 * So the page markers are recorded as offsets, then stripped, and each sentence
 * is attributed to the page it starts on.
 */
function sentences(raw) {
  var marks = [], buf = "", re = /<<<PAGE\s*(\d+)>>>/g, last = 0, m;
  while ((m = re.exec(raw)) !== null) {
    buf += raw.slice(last, m.index);
    marks.push({ at: buf.length, page: parseInt(m[1], 10) });
    last = m.index + m[0].length;
  }
  buf += raw.slice(last);

  // A bare page number stranded mid-sentence by a footer is noise, not a value.
  buf = buf.replace(/\s+\d{1,4}\s+(?=(?:one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})\s*\(?\s*\d*\s*\)?\s*(?:Business|Dealing|working|bank|calendar)?\s*[Dd]ays?\b)/g, " ");

  function pageAt(i) {
    var p = 1;
    for (var k = 0; k < marks.length; k++) { if (marks[k].at <= i) p = marks[k].page; else break; }
    return p;
  }

  var out = [], start = 0;
  // "prior to 1 p.m. Pacific time" is ONE sentence. Splitting on the period in
  // "p.m." truncates the value and loses the time zone, so abbreviation dots are
  // masked before splitting and restored afterwards.
  var DOT = "\u0001";
  function protect(t) {
    return t
      .replace(/(^|[^A-Za-z])([ap])\.m\./gi, function (_, pre, a) { return pre + a + DOT + "m" + DOT; })
      .replace(/\bU\.(S|K)\./g, function (_, a) { return "U" + DOT + a + DOT; })
      .replace(/\b(Inc|Ltd|Corp|Co|No|Nos|St|Mr|Mrs|Ms|Dr|Jr|Sr|Ave|approx|Art)\./g,
               function (_, a) { return a + DOT; })
      .replace(/\b(e|i)\.(g|e)\./gi, function (_, a, b) { return a + DOT + b + DOT; });
  }
  function restore(t) { return t.split(DOT).join("."); }

  var splitter = /(?<=[.?!])[\s\u00a0]+(?=[A-Z("“\u2022])/g, mm;
  // One-for-one so sentence offsets line up with \`buf\` (fund sections use them).
  var flat = protect(buf.replace(/[\r\n]/g, " "));
  while ((mm = splitter.exec(flat)) !== null) {
    var piece = flat.slice(start, mm.index);
    if (squash(piece).length > 25) out.push({ text: repair(restore(piece)), page: pageAt(start), at: start });
    start = splitter.lastIndex;
  }
  var tail = flat.slice(start);
  if (squash(tail).length > 25) out.push({ text: repair(restore(tail)), page: pageAt(start), at: start });
  out.buf = buf;
  return out;
}

function parseDurations(sentence) {
  DURATION.lastIndex = 0;
  var found = [], m;
  while ((m = DURATION.exec(sentence)) !== null) {
    var word = (m[2] || "").toLowerCase();
    var n = /^\d+$/.test(word) ? parseInt(word, 10)
          : (m[3] ? parseInt(m[3], 10) : WORD_NUM[word]);
    if (!n && n !== 0) continue;
    var unit = squash((m[4] || "") + (m[5] || "")) || "calendar";
    unit = unit.replace(/^(Luxembourg|Singapore|Hong Kong|Irish|UK|U\.S\.|US)\s+/i, function (x) {
      return x; // keep the jurisdiction word, it is part of the stated term
    });
    found.push({
      qualifier: m[1].toLowerCase(),
      n: n,
      unit: /business/i.test(unit) ? unit.replace(/calendar/i, "").trim()
           : /dealing|working|bank|valuation/i.test(unit) ? unit
           : "calendar",
      next: word === "next",
      raw: squash(m[0])
    });
  }
  // "three Business Days after/following the Dealing Day", "T+3".
  var AFTER = new RegExp("\\b(?:the\\s+)?(one|two|three|four|five|six|seven|eight|nine|ten|fourteen|first|second|third|fourth|fifth|sixth|seventh|tenth|\\d{1,2})\\s*(?:\\(\\s*(\\d{1,2})\\s*\\)\\s*)?((?:Luxembourg|Singapore|Hong Kong|Irish|UK|U\\.S\\.|US)\\s+)?(Business|Dealing|Valuation|working|bank|calendar|clear)?\\s*[Dd]ays?\\s+(?:after|following|from|subsequent to|of)\\s+(?:the\\s+)?(?:relevant\\s+|applicable\\s+)?(?:(?:Dealing|Valuation|Trade|Redemption|Transaction|Settlement|Order)\\s+(?:Day|Date|Point)|valuation point|order date)", "gi");
  var seen = found.map(function (f) { return sentence.indexOf(f.raw); });
  while ((m = AFTER.exec(sentence)) !== null) {
    var w = m[1].toLowerCase();
    var k = /^\d+$/.test(w) ? parseInt(w, 10) : (m[2] ? parseInt(m[2], 10) : WORD_NUM[w]);
    if (!k) continue;
    if (found.some(function (f) { var at = sentence.indexOf(f.raw); return at <= m.index + m[0].length && at + f.raw.length >= m.index; })) continue;
    var u = /clear/i.test(m[4] || "") ? "Business" : squash((m[3] || "") + (m[4] || ""));
    found.push({ qualifier: "after", n: k,
      unit: /business/i.test(u) ? u : /dealing|working|bank|valuation/i.test(u) ? u : "calendar",
      next: false, raw: squash(m[0]) });
  }
  // "on the Business Day after the Dealing Day", "the business day after the redemption": one day.
  var NEXTDAY = /\b(?:on|by)\s+the\s+(?:next\s+)?(Business|working|bank)\s+[Dd]ay\s+(?:after|following)\s+(?:the\s+)?(?:relevant\s+)?(?:Dealing\s+Day|Valuation\s+(?:Day|Point)|Trade\s+Date|redemption|receipt)/gi;
  while ((m = NEXTDAY.exec(sentence)) !== null) {
    var nm = m;
    if (found.some(function (f) { var at = sentence.indexOf(f.raw); return at <= nm.index + nm[0].length && at + f.raw.length >= nm.index; })) continue;
    found.push({ qualifier: "after", n: 1, unit: "Business", next: false, raw: squash(m[0]) });
  }
  var TPLUS = /\bT\s*\+\s*(\d{1,2})\b/g;
  while ((m = TPLUS.exec(sentence)) !== null) {
    found.push({ qualifier: "t+", n: parseInt(m[1], 10), unit: "Business", next: false, raw: m[0] });
  }
  found.sort(function (a, b) { return sentence.indexOf(a.raw) - sentence.indexOf(b.raw); });
  return found;
}

function label(d) {
  var adj = String(d.unit || "").replace(/\s*[Dd]ays?$/, "").trim().toLowerCase();
  var isCal = !adj || /^calendar$/i.test(adj);
  var noun = (d.n === 1 ? "day" : "days");
  var word = isCal ? noun : adj + " " + noun;
  if (d.next) return "next " + (isCal ? "day" : adj + " day");
  return d.n + " " + word;
}

// ---------------------------------------------------------------- fund names

function fundNames(raw) {
  var text = squash(stripPageMarks(raw));
  var re = /\b((?:[A-Z][A-Za-z&.'’-]*|\d{2,4}|S&P|MSCI|ESG|USA|US|UK|EUR|USD|RMB|ex)(?:[ -](?:[A-Z][A-Za-z&.'’-]*|\d{2,4}|and|of|for|the|ex|de|et|S&P|MSCI|ESG|USA|US|UK|EUR|USD|RMB)){1,8}[ ](?:Fund|Portfolio))\b/g;
  var counts = Object.create(null), m;
  while ((m = re.exec(text)) !== null) {
    var name = squash(m[1]).replace(/\s*-\s*/g, "-").replace(/Sub- ?Fund/i, "Sub-Fund");
    if (ENDS_GENERIC.test(name)) continue;
    if (NAME_NOISE.test(name)) continue;
    if (/\bSub-Fund$/i.test(name)) continue;
    var words = name.split(" ");
    if (words.length < 3) continue;
    if (/^(The|A|An|And|Of|For|This|That|It|Its|In|On|At|To|By|No|Not)\b/i.test(name)) continue;
    if (/\s+and\s+(?:the\s+)?/i.test(name)) continue;       // two names joined by "and"
    if (/['\u2019]s\b/.test(name)) continue;                  // "Fund's SAI"
    if (/\b(SAI|Prospectus|Report|Statement|Supplement)\b/i.test(name)) continue;
    counts[name] = (counts[name] || 0) + 1;
  }
  var list = Object.keys(counts).map(function (k) { return { name: k, mentions: counts[k] }; })
    .filter(function (f) { return f.mentions >= 2; });

  // Drop a name that is just a suffix of a longer one seen as often (e.g.
  // "Growth Fund" living inside "Templeton Growth Fund").
  list = list.filter(function (f) {
    return !list.some(function (g) {
      return g.name !== f.name && g.name.length > f.name.length &&
             g.name.endsWith(" " + f.name) && g.mentions >= f.mentions;
    });
  });
  list.sort(function (a, b) { return b.mentions - a.mentions || a.name.localeCompare(b.name); });
  return list;
}

// ---------------------------------------------------------------- cover page

/* Counting name mentions across a whole prospectus over-counts badly: a Franklin
 * trust covering 3 funds cross-references ~56 others. The authoritative list is
 * where the document itself declares it - the cover table, or an early "Funds"
 * list page. Three layouts cover the corpus:
 *   Franklin  "Franklin Equity Income\nFund  FISEX  FRETX ..."  name + tickers
 *   BlackRock "- BlackRock Exchange Portfolio"                  bullet
 *   Vanguard  one fund per line under a header                  plain list
 */

var TICKER_RUN = "(?:(?:[A-Z]{4,5}|\u2014|\u2013|-)[ \\t]+){1,9}(?:[A-Z]{4,5}|\u2014|\u2013|-)";
var NAME_TAIL = "(?:Fund|Portfolio|ETF)(?: (?:19|20)\\d{2})?";

function tidyName(n) {
  var t = squash(String(n).replace(/\s*\|\s*/g, " "));
  // Covers carry dates, umbrella headings and column labels in front of the
  // fund name. Cut everything up to the last such marker.
  var year = (t.match(/\b(?:Fund|Portfolio) ((?:19|20)\d{2})$/) || [])[1];
  if (year) t = t.slice(0, -5);
  t = t.replace(/^.*\b(?:Prospectus|Supplement|Summary|Reference Number|Impacted Fund|\d{4})\b[\s,.:]*/i, "");
  t = t.replace(/^[\s\u2022\u00b7*\-\u2013\u2014|]+/, "");
  // "BlackRock Strategic Funds - BlackRock ESG Euro Bond Fund": umbrella, dash,
  // sub-fund. Keep the sub-fund.
  var dashed = t.split(/\s[\u2013\u2014]\s/);
  if (dashed.length > 1 && /\b(?:Fund|Portfolio|ETF)$/.test(squash(dashed[dashed.length - 1]))) t = dashed[dashed.length - 1];
  // The capture can begin mid-way through the class header row ("A Class C
  // Class R Class R6 Advisor Class Franklin ..."), so strip an orphan leading
  // token too. Only short designators count as a class, or "Class Franklin"
  // would eat the sponsor name.
  t = t.replace(/^\d{1,3}[.)]\s*/, "");
  t = t.replace(/^(?:[A-Z]{1,2}\d?\s+)?(?:(?:Advisor\s+)?Class\s+(?:[A-Z]{1,2}\d?|\d{1,2})\s+)+/i, "");
  t = t.replace(/^(?:Advisor\s+Class\s+)/i, "");
  t = t.replace(/^(?:[A-Z][A-Z&]+\s+){2,}/, "");                 // ALL-CAPS umbrella heading
  // Share-class designators sit in front of the fund name in class tables:
  // "Accumulation CHKD American Index Fund", "T MSCI Emerging Markets ...".
  t = t.replace(/^(?:(?:Retail|Institutional|Income|Accumulation|Gross|Net|Hedged)\s+|(?:[A-Z]{1,3}HKD|HKD|USD|GBP|EUR|SGD)\s+|[A-Z]\s+)+/, "");
  t = t.replace(/^(?:Current\s+Funds?|FCA\s+Product)\s+/i, "");
  // "... Income Fund UK Growth & Income Fund" is two names run together: keep
  // only the last one.
  var hits = t.match(/\b(?:Fund|Portfolio|ETF)\b/g);
  if (hits && hits.length > 1) {
    var idx = t.lastIndexOf(hits[hits.length - 2]);
    if (idx > -1) t = t.slice(idx + hits[hits.length - 2].length);
  }
  return squash(t).replace(/^[\s\-\u2013\u2014]+/, "") + (year ? " " + year : "");
}

function plausibleFund(n) {
  if (!n) return false;
  if (!new RegExp(NAME_TAIL + "$").test(n)) return false;
  if (n.length < 11 || n.length > 85) return false;
  var words = n.split(/\s+/);
  // Two words is a column header ("Impacted Fund", "Bond Fund"), not a name.
  if (words.length < 3 || words.length > 12) return false;
  if (ENDS_GENERIC.test(n) || NAME_NOISE.test(n)) return false;
  if (/[;:]/.test(n) || /\.$/.test(n)) return false;   // "U.S. Government" is fine
  if (/\b(and the|which|that|this|these|their|its)\b/i.test(n)) return false;
  if (!/^[A-Z0-9]/.test(n)) return false;
  return true;
}

/** Names declared next to a row of ticker symbols. Strongest signal there is. */
function tickerNames(pageText) {
  var flat = squash(pageText.replace(/\n/g, " "));
  var re = new RegExp("([A-Z][A-Za-z0-9&.,'\u2019/\\- ]{5,75}?" + NAME_TAIL + ")[ \\t]+(" + TICKER_RUN + ")", "g");
  var out = [], m;
  while ((m = re.exec(flat)) !== null) {
    var n = tidyName(m[1]);
    // The capture can run back into the previous row's tickers or class headers.
    n = n.replace(/^(?:[A-Z]{4,5}\s+)+/, "");
    n = tidyName(n);
    if (plausibleFund(n)) out.push(n);
  }
  return out;
}

function capsToTitle(line) {
  return squash(line).replace(/\s*([\/])\s*/g, "$1").replace(/\s+-\s+/g, "-")
    .replace(/[A-Z][A-Z&'\u2019.]*/g, function (w) {
      if (/^(?:ESG|UK|US|USA|EU|MSCI|S&P|ETF|UCITS|EMU|ICAV|SICAV|II|III|IV|AI)$/.test(w)) return w;
      if (/^(?:OF|AND|THE|FOR|IN|EX|DE|ET)$/.test(w)) return w.toLowerCase();
      return w.charAt(0) + w.slice(1).toLowerCase();
    }).replace(/\b(Ex|ex)-([a-z])/g, function (_, e, c) { return e + "-" + c.toUpperCase(); })
    .replace(/^(\W*)([a-z])/, function (_, p, c) { return p + c.toUpperCase(); });
}

/** A name read from a capitals-only cover, re-spelt the way the body text
 *  writes it ("Blackrock Lifepath" -> "BlackRock LifePath"). */
function respell(name, flat) {
  var pat = name.split(/\s+/).map(function (w) {
    return w.split(/([\/-])/).map(function (p) { return /^[\/-]$/.test(p) ? "\\s*" + escapeRe(p) + "\\s*" : escapeRe(p); }).join("");
  }).join("\\s+");
  var re = new RegExp("\\b" + pat + "(?![A-Za-z])", "gi"), m, n = 0;
  while ((m = re.exec(flat)) !== null && n++ < 400) {
    var t = squash(m[0]).replace(/\s*([\/-])\s*/g, "$1");
    if (/[a-z]/.test(t) && t !== name && /[A-Z].*[A-Z]/.test(t.replace(/^\S+\s/, ""))) return t;
    if (/[a-z]/.test(t) && t !== name) return t;
  }
  return name;
}

/** Bullets and standalone one-per-line lists. */
function lineNames(pageText, tableCols) {
  var lines = String(pageText).split("\n").map(function (l) { return l.replace(/\s+$/, ""); });
  var out = [], buf = "";
  for (var i = 0; i < lines.length; i++) {
    var raw = lines[i].trim();
    if (!raw) { buf = ""; continue; }
    // A capitals-only name ends in words like "BOND FUND" that look like tickers,
    // so only strip a ticker run from lines that are not a capitals fund name.
    var capsName = !/[a-z]/.test(raw) && /\b(?:FUND|PORTFOLIO|ETF)\b(?:\s+(?:19|20)\d{2})?\s*\**$/.test(raw);
    if (/^[\u2022\u00b7]/.test(raw)) buf = "";
    var line = capsName ? raw : raw.replace(new RegExp("[ \\t]+" + TICKER_RUN + "$"), "");
    // Covers often list funds in capitals with a footnote mark:
    // "\u2022  BLACKROCK STERLING STRATEGIC BOND FUND *". Title-case them here;
    // coverFunds restores the document's own spelling (BlackRock, MyMap) later.
    line = line.replace(/\s*\*+$/, "");
    if (!/[a-z]/.test(line) && /\b(?:FUND|PORTFOLIO|ETF)\b/.test(line)) line = capsToTitle(line);
    // Contents pages end a fund line with its page number, and fund tables
    // with columns such as base currency and fund type ("... Fund  USD  B").
    // Only for multi-name list pages: on a cover a trailing number is noise.
    if (tableCols) line = line.replace(/(?:\s+\.{2,})?\s+\d{1,4}$/, "")
               .replace(/\s+(?:USD|EUR|GBP|JPY|CHF|SGD|HKD|AUD|CAD|CNH|CNY|SEK|NOK|DKK)(?:\s+[A-Z]{1,2})?$/, "");
    if (new RegExp(NAME_TAIL + "$").test(line)) {
      var cand = tidyName((buf ? buf + " " : "") + line);
      if (plausibleFund(cand)) out.push(cand);
      buf = "";
    } else if (/^[\u2022\u00b7*\-]?\s*[A-Z0-9]/.test(line) && line.length <= 55 && !/[.;:]$/.test(line)) {
      buf = squash(line).split(/\s+/).slice(-6).join(" ");
    } else {
      buf = "";
    }
  }
  return out;
}

/* Umbrella vehicles (SICAV, ICAV) often declare nothing on the cover and put
 * each sub-fund in its own Supplement. They do, however, name every sub-fund
 * in a fixed form throughout:
 *     "HSBC Global Investment Funds - Euro Bond"        (dash-qualified)
 *     "HSBC Global Funds ICAV Global Equity Index Fund" (prefix-qualified)
 * Find the umbrella that repeats, then collect what follows it.
 */
var SUBFUND_STOP = /\b(shall|has|have|will|may|is|are|was|were|which|that|and the|of the|in the|for the|to the|means|includes?)\b/i;

function umbrellaFunds(raw) {
  var flat = squash(stripPageMarks(raw));

  // 1. which umbrella name repeats?
  var uRe = /\b([A-Z][A-Za-z&.'’-]*(?:\s+[A-Z][A-Za-z&.'’-]*){1,5}\s+(?:Funds?|ICAV|SICAV|plc|Trust|Portfolios))\b/g;
  var counts = Object.create(null), m;
  while ((m = uRe.exec(flat)) !== null) {
    var u = squash(m[1]);
    if (u.split(/\s+/).length < 3) continue;
    counts[u] = (counts[u] || 0) + 1;
  }
  var umbrella = null, best = 7;
  Object.keys(counts).forEach(function (k) { if (counts[k] > best) { best = counts[k]; umbrella = k; } });
  if (!umbrella) return [];

  // 2. collect what follows each mention, LINE BY LINE.
  //    Over single-spaced text a greedy capture swallows the following
  //    sentence, so the same sub-fund yields a different string every time and
  //    never looks repeated. Headings sit on their own line, so use the line.
  var esc = escapeRe(umbrella);
  var head = new RegExp("(?:^|[\\s|])" + esc + "\\s*(?:[\\u2013\\u2014-]\\s*)?(.*)$");
  var lines = stripPageMarks(raw).split(/[\r\n]+/);
  var seen = Object.create(null);
  lines.forEach(function (line) {
    var mm = squash(line).match(head);
    if (!mm) return;
    var tail = squash(mm[1]);
    tail = tail.split(/[.,:;(\u25c6\u2022]|\s[-\u2013\u2014]\s/)[0];
    tail = squash(tail).replace(/\s+(?:Sub-?Funds?|Shares?|Class|Prospectus|Supplement|Appendix)$/i, "");
    tail = squash(tail);
    if (!tail || tail.length < 4 || tail.length > 62) return;
    var words = tail.split(/\s+/);
    // A single word after the umbrella is a stray caption ("Investor"), not a
    // sub-fund name.
    if (words.length < 2 || words.length > 9) return;
    if (SUBFUND_STOP.test(tail) || NAME_NOISE.test(tail)) return;
    var ok = words.every(function (w) {
      return /^[A-Z0-9]/.test(w) || /^(?:and|of|the|for|ex|de|du|et|a|in)$/i.test(w);
    });
    if (!ok) return;
    if (/^(?:Sub-?Fund|Fund|Shares?|Class|The|This|Each|Such|Prospectus|Appendix)$/i.test(words[0])) return;
    // "Bloomberg U", "and Vanguard" - a stray capital or a leading connector
    // means the line was cut mid-phrase, not a sub-fund heading.
    if (words.some(function (w) { return w.length < 2; })) return;
    if (/^(?:and|of|the|for|in|a|to|by|with)$/i.test(words[0])) return;
    seen[tail] = (seen[tail] || 0) + 1;
  });

  // Each sub-fund usually has exactly ONE section heading, so requiring a
  // repeat would discard the whole list. The validators above carry the weight.
  return Object.keys(seen)
    .map(function (n) { return { name: n, mentions: seen[n], source: "umbrella" }; });
}

function coverFunds(raw) {
  var parts = String(raw).split(/<<<PAGE\s*(\d+)>>>/);
  var pages = [];
  for (var i = 1; i < parts.length; i += 2) {
    var no = parseInt(parts[i], 10);
    if (no > 30) break;
    pages.push({ page: no, body: parts[i + 1] || "" });
  }
  if (!pages.length) return [];

  // 1. the cover itself (first three pages), ticker rows first
  var cover = [];
  pages.slice(0, 3).forEach(function (pg) {
    cover = cover.concat(tickerNames(pg.body));
  });
  if (!cover.length) {
    pages.slice(0, 3).forEach(function (pg) { cover = cover.concat(lineNames(pg.body)); });
  }

  // 2. otherwise the earliest page that lists several funds, plus the next one
  //    if the list runs on
  // A fund list can run over several pages, and an early contents page often
  // holds a shorter partial list. Take the richest page and its neighbours.
  // A fund list runs across several pages and a share-class table repeats funds
  // under each class, so take every early page that lists several funds rather
  // than only the richest one - a partial list silently drops funds from the
  // report, which is worse than a wrong value because nothing signals it.
  if (cover.length < 2) {
    pages.forEach(function (pg) {
      var names = lineNames(pg.body, true);
      if (names.length >= 4) cover = cover.concat(names);
    });
  }

  var flatAll = null;
  cover = cover.map(function (n) {
    if (n !== capsToTitle(n.toUpperCase())) return n;     // already the document's spelling
    flatAll = flatAll || squash(stripPageMarks(raw));
    return respell(n, flatAll);
  });
  var seen = Object.create(null), out = [];
  cover.forEach(function (n) {
    if (seen[n]) return;
    seen[n] = 1;
    out.push({ name: n, mentions: 1, source: "cover" });
  });
  return out;
}

// ---------------------------------------------------------------- scope

function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

/** Strip page-footer numbers that land inside a name ("ex China Equity 22 Index Fund"). */
function deNumber(s) { return String(s).replace(/\s+\d{1,4}\s+/g, " ").replace(/\s+/g, " "); }

/** Find the span of a sentence that actually LISTS funds.
 *
 * Without this, any fund mentioned anywhere in the sentence was treated as
 * carrying that sentence's value. The list is always one of two shapes:
 *   "For all Funds (with the exception of A, B and C) Redemption monies ..."
 *   "In the case of A, B and C, Redemption monies ..."
 * Everything after the main clause begins is prose, not a list.
 */
var MAIN_CLAUSE = /\b(?:redemption|subscription|sale)\s+(?:monies|proceeds|payment)|\b(?:monies|proceeds)\s+will\s+be\b|\bpayment\s+(?:for|of)\b|\bwill\s+be\s+(?:paid|made|sent|transferred)\b/i;

function listRegion(sentence) {
  // (caller passes the scoping half of the sentence)
  var ex = sentence.match(/\((?:\s*(?:with the exception of|except(?:ing)?(?:\s+for)?|other than|save for))\s+([^)]+)\)/i);
  if (ex) return { kind: "except", text: ex[1] };

  var ex2 = sentence.match(/\b(?:with the exception of|except(?:ing)?(?:\s+for)?|other than)\s+((?:the\s+)?[A-Z][^,;:]*(?:,[^,;:]*)*?)(?=,\s*(?:redemption|subscription|the\s+redemption)|\.|$)/i);
  if (ex2) return { kind: "except", text: ex2[1] };

  var lead = sentence.match(/\b(in the case of|in respect of|for)\s+/i);
  if (lead) {
    var rest = sentence.slice(lead.index + lead[0].length);
    var at = rest.search(MAIN_CLAUSE);
    if (at > 0) return { kind: "named", text: rest.slice(0, at) };
  }
  return null;
}

/** Match a fund name allowing a page-footer number to sit between its words
 *  ("ex China Equity 22 Index Fund") WITHOUT stripping digits that belong to the
 *  name itself ("S&P 500 Equal Weight"). Boundaries matter too: "World Index
 *  Fund" must not match inside "FTSE All-World Index Fund", so a leading
 *  hyphen blocks as well as a letter. */
function nameRe(name) {
  var toks = String(name).split(/\s+/).map(escapeRe);
  return new RegExp("(^|[^A-Za-z-])" + toks.join("\\s+(?:\\d{1,4}\\s+)?") + "(?![A-Za-z])", "i");
}

function namesIn(region, funds) {
  var text = String(region).replace(/\s+/g, " ");
  return funds.filter(function (f) { return nameRe(f.name).test(text); })
              .map(function (f) { return f.name; });
}

/** What scopes a value always sits BEFORE it: "For all Funds ... will be paid
 *  within three Business Days". Text after the duration is prose, and letting
 *  it decide scope is how a Money Market carve-out overwrote a whole
 *  prospectus's general value. */
function preValue(sentence, durRaw) {
  var at = durRaw ? sentence.indexOf(durRaw) : -1;
  return at > 0 ? sentence.slice(0, at) : sentence;
}

function scopeOf(sentence, funds, durRaw) {
  var pre = preValue(sentence, durRaw);
  var region = listRegion(pre);
  var isAll = /\bfor all (?:the )?(?:funds|sub-funds)\b/i.test(pre);

  if (region && region.kind === "except") {
    var exc = namesIn(region.text, funds);
    if (exc.length) return { type: "all_except", funds: exc };
    // A carve-out whose names we could not resolve. Only a sentence that says
    // "for all Funds" is still the general rule; otherwise it is restrictive.
    return isAll ? { type: "all", funds: [] } : { type: "restricted", funds: [] };
  }
  if (region && region.kind === "named") {
    var named = namesIn(region.text, funds);
    if (named.length) return { type: "named", funds: named };
  }
  if (isAll) return { type: "all", funds: [] };

  // "For Franklin Saudi Arabia Bond Fund, for which ... ," - a sentence that
  // OPENS by naming a fund is about that fund, whatever its main clause says.
  var opener = pre.match(/^\s*(?:for|in the case of|in respect of|with respect to)\s+(?:the\s+)?([^,;:]{3,160}?)\s*[,;:]/i);
  if (opener) {
    var opened = namesIn(opener[1], funds);
    if (opened.length) return { type: "named", funds: opened };
  }

  // "for Money Market Funds ..." names a subset we could not resolve to known
  // funds. It is NOT the general rule - excluded from the umbrella fallback.
  if (!isAll && /\bfor\s+(?!all\b|the\s+(?:avoidance|purposes))(?:the\s+)?[A-Z][A-Za-z&.'-]*(?:\s+[A-Za-z&.'-]+){0,5}\s+(?:Funds?|Portfolios?|Shares)\b/.test(pre)) {
    return { type: "restricted", funds: [] };
  }
  return { type: "default", funds: [] };
}

// ---------------------------------------------------------------- statements

function statements(raw, funds) {
  var out = [];
  var all = sentences(raw);
  all.forEach(function (s, idx) {
    // A follow-on sentence ("This should be no more than three business days
    // after the valuation point") carries the duration; the one before it says
    // what is being paid.
    var follow = idx > 0 && /^\s*(?:This|That|It|Such (?:payment|settlement))\b/.test(s.text) &&
                 TRIGGER.test(all[idx - 1].text) && /\b(?:proceeds|monies|payments?)\b/i.test(all[idx - 1].text);
    if (!TRIGGER.test(s.text) && !follow) return;
    if (EXCLUDE.test(s.text)) return;
    var durs = parseDurations(s.text);
    if (!durs.length) return;

    var ctx = (idx > 0 ? all[idx - 1].text + " " : "") + s.text;
    var isRedeem = REDEEM.test(s.text), isSub = SUBSCRIBE.test(s.text);
    if (!isRedeem && !isSub) { isRedeem = REDEEM.test(ctx); isSub = SUBSCRIBE.test(ctx); }
    // When both appear, trust the one nearest the duration phrase.
    var kind = isRedeem && !isSub ? "redemption"
             : isSub && !isRedeem ? "subscription"
             : isRedeem || isSub ? nearest(s.text, durs[0].raw) : null;
    if (!kind) return;

    // A settlement term is days, not months. A larger number in these sentences is
    // almost always a notice period or a frequent-trading window.
    durs = durs.filter(function (d) { return d.n <= 15; });
    if (!durs.length) return;
    var typical = durs[0], maximum = null;          // English states the usual case first
    for (var i = 1; i < durs.length; i++) {
      if (durs[i].n > typical.n && /in any event|at the latest|in no event|no later than|but/i
            .test(s.text.slice(s.text.indexOf(typical.raw), s.text.indexOf(durs[i].raw)))) {
        maximum = durs[i];
      }
    }
    out.push({
      kind: kind,
      typical: typical,
      maximum: maximum,
      scope: scopeOf(s.text, funds, typical.raw),
      quote: s.text,
      page: s.page
    });
  });
  return out;
}

function nearest(sentence, durRaw) {
  var at = sentence.indexOf(durRaw);
  var best = null, bestD = 1e9;
  [[REDEEM, "redemption"], [SUBSCRIBE, "subscription"]].forEach(function (pair) {
    var re = new RegExp(pair[0].source, "gi"), m;
    while ((m = re.exec(sentence)) !== null) {
      var d = Math.abs(m.index - at);
      if (d < bestD) { bestD = d; best = pair[1]; }
    }
  });
  return best;
}

// ---------------------------------------------------------------- text fields

/* Settlement is a duration. The next two fields are phrases, so they share the
 * sentence splitter, the scope logic and the inheritance rules, but capture a
 * span of words instead of a number. Each spec scores its candidates: a
 * prospectus states its dealing rule several times and only the sentence about
 * buying and selling shares is the one we want. */

var FIELD_SPECS = {
  calendar: {
    label: "Dealing calendar",
    capture: [
      // US funds: "each day (that) the NYSE is open (for business)".
      /\b(?:on\s+)?(?:each|every|any)\s+day\s+(?:that\s+|on\s+which\s+)?the\s+(?:New York Stock Exchange|NYSE)\s+is\s+open(?:\s+for\s+(?:regular\s+)?(?:trading|business))?/i,
      // UK OEICs: "Dealing Day: Monday to Friday except bank holidays ...".
      /\bMonday\s+to\s+Friday(?:\s*\(?\s*(?:inclusive|excluding|except(?:\s+for)?)[^.;]{0,140}?(?:bank|public)\s+holidays?)?/i,
      /\b(?:on\s+)?(?:each|every)\s+(Dealing Day|Business Day|bank business day|Valuation (?:Day|Date)|Trading Day|Trade Date)\b/i,
      /\b(?:on\s+)?(?:each|every)\s+business day\b/i,
      // "Dealing Days: any Business Day other than ...", "Dealing day Normally daily".
      /\bDealing\s+Days?\s*:?\s*(?:means\s+)?(?:normally\s+)?(?:any\s+(Business Day)|daily)\b/i,
      // Weaker wording ("on any Dealing Day before the Dealing Cut-Off Time",
      // "before 14:00 CET on a Business Day will be processed that day"):
      // only used when nothing says "each" (see the score penalty below).
      /\b(?:on\s+)?any\s+(Dealing Day)\b/,
      /\bon\s+(?:a|any)\s+(Business Day)\s+(?:will\s+be\s+)?(?:processed|dealt|executed)\b/i
    ],
    normalize: function (v) {
      if (/New York Stock Exchange|NYSE/i.test(v)) return "each day the NYSE is open";
      if (/^Monday/i.test(v)) return /holiday/i.test(v) ? "Monday to Friday except bank holidays" : "Monday to Friday";
      var m = v.match(/^Dealing\s+Days?\s*:?\s*(?:means\s+)?(?:normally\s+)?(.*)$/i);
      if (m) return /daily/i.test(m[1]) ? "daily" : "on any " + m[1].replace(/^any\s+/i, "");
      m = v.match(/^on\s+(?:a|any)\s+(Business Day)\b/i);
      if (m) return "on any " + m[1];
      v = v.replace(/^(?:on\s+)?any\s+/i, "on any ");
      return /^on\s/i.test(v) ? v : "on " + v.charAt(0).toLowerCase() + v.slice(1);
    },
    context: /\b(purchas\w*|redeem\w*|redemption|buy|bought|sell|sold|subscri\w*|deal\w*|issued|exchanged|net asset value|NAV|valued|priced|orders?)\b/i,
    exclude: /\b(performance fee|accrued|management fee|index|stock's price|member state|dividend)\b/i,
    score: function (t) {
      var n = 0;
      if (/\b(purchas\w*|redeem\w*|buy|bought|sell|sold|issued)\b/i.test(t)) n += 3;
      if (/\bDealing\s+Days?\b/i.test(t)) n += 2;
      if (/\bshares of the Fund\b/i.test(t)) n += 2;
      if (/\b(net asset value|NAV)\b/i.test(t)) n += 2;
      if (/\bvalued|valuation\b/i.test(t)) n += 1;
      // "calculated on each Valuation Day" is about the NAV, not about dealing.
      if (/\b(?:each|every)\s+(?:Valuation|Trading)\s+(?:Day|Date)\b/i.test(t) &&
          !/\b(purchased|redeemed|bought|sold|switched|dealt|issued|exchanged)\b/i.test(t)) n -= 8;
      if (!/\b(?:each|every)\s+(?:day|Dealing Day|Business Day|bank business day|business day|Valuation (?:Day|Date)|Trading Day|Trade Date)\b|Monday\s+to\s+Friday|\bDealing\s+Days?\s*:?\s*(?:means\s+)?(?:normally\s+)?(?:any\s+Business Day|daily)|\b(?:any|each|every) day (?:that |on which )?the (?:New York Stock Exchange|NYSE)/i.test(t)) n -= 6;
      return n;
    }
  },
  cutoff: {
    label: "Order cut-off",
    // Time zones as prospectuses write them: "UK time", "(Hong Kong Time)",
    // "CET", "Central European Time", "ET", "Eastern time", "Irish time".
    capture: (function () {
      var Z = "(?:Central European|Eastern|Pacific|Central|Mountain|Singapore|Hong Kong(?: SAR)?|HK|London|Luxembourg|Irish|Ireland|Dublin|UK|U\\.K\\.|Frankfurt|Paris|Zurich|Swiss|Tokyo|Sydney|New York|CET|CEST|GMT|BST|UTC|ET|EST|EDT|ECT)";
      var ZONE = "(?:\\s*,?\\s*\\(?" + Z + "(?:\\s+[Tt]ime)?\\)?(?![A-Za-z]))?";
      var ZONE_REQ = "\\s*,?\\s*\\(?" + Z + "(?:\\s+[Tt]ime)?\\)?(?![A-Za-z])";
      var AMPM = "(?:a\\.?\\s?m\\.?|p\\.?\\s?m\\.?)";
      return [
        new RegExp("\\b\\d{1,2}[:.]\\d{2}\\s*(?:" + AMPM + "|noon)" + ZONE, "i"),
        new RegExp("\\b\\d{1,2}\\s*" + AMPM + ZONE, "i"),
        // 24-hour clock with a time zone ("14:00 CET", "17:00 (Hong Kong time)").
        new RegExp("\\b(?:[01]?\\d|2[0-3])[:.][0-5]\\d" + ZONE_REQ),
        // "12 noon Luxembourg time one Business Day prior to the Dealing Day"
        new RegExp("\\b12\\s*noon" + ZONE + "(?:,?\\s+(?:one|two|three|\\d)\\s+Business\\s+Days?\\s+(?:prior\\s+to|before)\\s+(?:the|their|each)?\\s*(?:relevant\\s+)?Dealing\\s+Day)?", "i"),
        /\bnoon\b/i,
        // A bare 24-hour time only counts when a cut-off label sits right before
        // it (see candidates): "Cut off time for dealing 13:00".
        /\b(?:[01]?\d|2[0-3])[:.][0-5]\d\b/
      ];
    })(),
    /* A sentence can carry several times ("received by 4.00 p.m. ... priced
     * at the NAV determined as of 5.00 p.m."), and a heading the splitter did
     * not break off can glue an unrelated rule onto the front. So every time
     * is a candidate, scored on the words just before it. */
    candidates: function (t) {
      var spec = FIELD_SPECS.cutoff, seen = {}, out = [];
      spec.capture.forEach(function (re, pri) {
        var g = new RegExp(re.source, re.flags.indexOf("g") < 0 ? re.flags + "g" : re.flags), m;
        while ((m = g.exec(t)) !== null) {
          var at = m.index;
          var covered = Object.keys(seen).some(function (k) { return at >= +k && at < seen[k]; });
          if (covered) continue;
          seen[at] = at + m[0].length;
          var win = t.slice(Math.max(0, at - 200), at + m[0].length + 60);
          var near = t.slice(Math.max(0, at - 45), at);
          var n = spec.score(win);
          if (/\b(no later than|not later than|before|prior to|by|until)\s*$/i.test(near) ||
              /\b(no later than|not later than|before|prior to)\b/i.test(near)) n += 3;
          if (/\b(determined|calculated|valued|computed)\s+(as\s+(at|of)|at)\s*$/i.test(near)) n -= 3;
          // A labelled deadline right before the time ("Dealing cut off point 10.00 am",
          // "Dealing Deadline: 4pm", "Trade cut-off time 11:00") is the strongest cue.
          if (/\b(cut[-\s]?off(?:\s+(?:point|time))?(?:\s+(?:for|of)\s+(?:dealing|orders|deals|subscriptions|redemptions))?|deadline|closing\s+time)\s*(?:is|:|-|\u2013|of|at)?\s*$/i.test(near)) n += 5;
          // A range of hours ("between 8.30 am and 5.30 pm") is opening hours, not a cut-off.
          if (/\bbetween\s*$/i.test(near) || /\band\s*$/i.test(t.slice(Math.max(0, at - 6), at)) && /\bbetween\b/i.test(near)) n -= 6;
          if (pri === spec.capture.length - 1 && !/\b(cut[-\s]?off|deadline)\b/i.test(near)) continue;
          var v = squash(m[0]);
          if (/\)$/.test(v) && v.indexOf("(") < 0) v = v.slice(0, -1).trim();
          out.push({ value: v, raw: m[0], score: n, at: at });
        }
      });
      return out.sort(function (a, b) { return a.at - b.at; });
    },
    // UK OEICs often give no separate cut-off: deals placed before the valuation
    // point get that day's price, and the valuation point is stated as the time the
    // NAV "is calculated as at". That sentence is a fallback (scored low below).
    context: /\b(cut[-\s]?off|dealing deadline|deadline|valuation point|received|prior to|before|placed|submit|accepted|priced at|net asset value[^.]{0,40}calculated)\b/i,
    exclude: /\b(dividend|earning dividends|wire redemptions from money market|money market funds:|performance fee|accrued)\b/i,
    score: function (t) {
      var n = 0;
      if (/\b(cut[-\s]?off|dealing deadline)\b/i.test(t)) n += 4;
      if (/\bvaluation point\b/i.test(t)) n += 4;
      if (/\b(priced at|net asset value|NAV)\b/i.test(t)) n += 3;
      if (/\b(order|application|request|instruction)s?\b/i.test(t)) n += 2;
      if (/\bclose of (?:business|regular trading)\b/i.test(t)) n += 2;
      if (/\bwire\b/i.test(t)) n -= 3;      // wire timing is a special case
      if (/\btelephone\b/i.test(t)) n -= 1;
      return n;
    }
  }
};

/** Where a prospectus gives each sub-fund its own section ("HSBC Global
 *  Investment Funds - Euro Bond", then that fund's details), a rule stated
 *  inside the section belongs to that fund even though the sentence never
 *  names it. A heading is a line that IS a fund name, optionally behind an
 *  umbrella prefix. Lists of names (cover page, contents) are not sections:
 *  a heading only opens one when the neighbouring headings of OTHER funds are
 *  far away, so the last name of a list cannot swallow the general text below. */
var SECTION_GAP = 1500, SECTION_MAX = 40000;

function fundSections(buf, funds) {
  if (funds.length < 2) return [];
  var byName = {};
  // Compare without spaces: pdf.js splits words ("B lackRock") and spaces
  // hyphens ("Ex - UK") differently from the cover list.
  function key(n) { return n.toLowerCase().replace(/[\s\u00a0]+/g, ""); }
  funds.forEach(function (f) { byName[key(f.name)] = f.name; });
  var heads = [], re = /[^\n]*/g, m, prevLine = null;
  function lookup(line) {
    var hit = byName[key(line)];
    if (!hit) {
      var dash = line.match(/^.{3,80}?\s[\u2013\u2014-]\s+(.+)$/);
      if (dash) hit = byName[key(dash[1])];
    }
    return hit;
  }
  while ((m = re.exec(buf)) !== null) {
    if (m[0] === "" && re.lastIndex === m.index) { re.lastIndex++; continue; }
    var line = squash(m[0]);
    if (!line || line.length > 160) { prevLine = null; continue; }
    var hit = lookup(line);
    // A heading set in two lines: "BlackRock" / "ESG Euro Bond Fund".
    if (!hit && prevLine && (prevLine.text.length <= 40 || (prevLine.text.length <= 90 && /\s[\u2013\u2014]\s/.test(prevLine.text)))) {
      hit = lookup(prevLine.text + " " + line);
      if (hit) { heads.push({ at: prevLine.at, fund: hit }); prevLine = null; continue; }
    }
    if (hit) heads.push({ at: m.index, fund: hit });
    prevLine = { text: line, at: m.index };
  }
  // Collapse repeats of the same fund (running page headers) into one heading.
  var runs = [];
  heads.forEach(function (h) {
    var last = runs[runs.length - 1];
    if (last && last.fund === h.fund) return;
    runs.push(h);
  });
  var out = [];
  // Sections only mean something when the document is laid out that way: a
  // fund name standing alone on a line here and there is a list or a caption.
  var distinct = Object.create(null);
  runs.forEach(function (h) { distinct[h.fund] = 1; });
  if (Object.keys(distinct).length < Math.max(3, Math.ceil(funds.length / 2))) return [];
  runs.forEach(function (h, i) {
    var prev = runs[i - 1], next = runs[i + 1];
    if (prev && h.at - prev.at < SECTION_GAP) return;
    if (next && next.at - h.at < SECTION_GAP) return;
    var end = next ? next.at : buf.length;
    out.push({ fund: h.fund, start: h.at, end: Math.min(end, h.at + SECTION_MAX) });
  });
  return out;
}

function sectionAt(sections, at) {
  for (var i = 0; i < sections.length; i++) {
    if (at >= sections[i].start && at < sections[i].end) return sections[i];
  }
  return null;
}

/** Headings the splitter could not break off can make a "sentence" run for
 *  pages. Show the reader the part around the value, not the whole run. */
function excerpt(t, raw) {
  if (t.length <= 420) return t;
  var at = t.indexOf(raw);
  if (at < 0) return t;
  var from = Math.max(0, at - 260), to = Math.min(t.length, at + raw.length + 140);
  // Start on a word boundary, and on a heading-like break when one is close.
  var head = t.slice(from, at);
  var hm, cut = -1, hre = /(?:\u25c6|\u2022|\b\d+\.\d+\s+[A-Z])/g;
  while ((hm = hre.exec(head)) !== null) cut = hm.index;   // the LAST heading before the value
  if (cut > 0) from += cut; else from = t.indexOf(" ", from) + 1 || from;
  var end = t.indexOf(". ", at + raw.length);
  if (end > 0 && end < to + 120) to = end + 1; else to = t.lastIndexOf(" ", to) > at ? t.lastIndexOf(" ", to) : to;
  return (from > 0 ? "\u2026 " : "") + t.slice(from, to).trim() + (to < t.length ? " \u2026" : "");
}

// A rule found only through its section must be clearly about this field.
var SECTION_MIN_SCORE = 4;

function textStatements(raw, funds, key) {
  var spec = FIELD_SPECS[key], out = [];
  var all = sentences(raw);
  var sections = fundSections(all.buf, funds);
  all.forEach(function (s, idx) {
    var t = s.text;
    if (!spec.context.test(t)) return;
    if (spec.exclude.test(t)) return;
    var hits = [];
    if (spec.candidates) {
      hits = spec.candidates(t);
    } else {
      for (var i = 0; i < spec.capture.length && !hits.length; i++) {
        var m = t.match(spec.capture[i]);
        if (m) hits.push({ value: spec.normalize ? spec.normalize(squash(m[0])) : squash(m[0]),
                           raw: m[0], score: spec.score(t) });
      }
    }
    hits.forEach(function (h) {
      var scope = scopeOf(t, funds, h.raw || h.value);
      if (scope.type === "default") {
        var sec = sectionAt(sections, s.at);
        if (sec) {
          if (h.score < SECTION_MIN_SCORE) return;
          scope = { type: "named", funds: [sec.fund], section: true };
        }
      }
      out.push({
        kind: key,
        value: h.value,
        score: h.score,
        scope: scope,
        quote: excerpt(t, h.raw || h.value),
        page: s.page
      });
    });
  });
  // Best-scoring first; a tie goes to the earlier page, which is where a
  // prospectus states its general dealing rules.
  out.sort(function (a, b) { return b.score - a.score || a.page - b.page; });
  return out;
}

function resolveText(funds, stmts) {
  var general = null;
  for (var i = 0; i < stmts.length; i++) {
    var ty = stmts[i].scope.type;
    if (ty === "all" || ty === "all_except" || ty === "default") { general = stmts[i]; break; }
  }
  var list = funds.length ? funds : [{ name: "(single fund)", mentions: 0 }];
  var rows = list.map(function (f) {
    var own = stmts.filter(function (s) {
      // A weak, penalised mention ("on any Dealing Day ...") never overrides a
      // clearer prospectus-level rule.
      if (general && s.score < 0 && general.score > s.score) return false;
      if (general && /^on any\b/i.test(s.value) && !/^on any\b/i.test(general.value) && general.score > s.score) return false;
      return s.scope.type === "named" && s.scope.funds.indexOf(f.name) !== -1;
    });
    var pick = own.length ? own[0] : general;
    if (!pick) {
      return { fund: f.name, value: null, basis: "not stated in this document", quote: null, page: null };
    }
    var r = {
      fund: f.name, value: pick.value, page: pick.page, quote: pick.quote,
      basis: own.length ? "stated at fund level" : "inherited from the prospectus-level rule"
    };
    // A fund-level value that differs from the prospectus-level rule: keep the
    // general rule beside it, since the reader may be dealing through either.
    if (own.length && general && general.value !== pick.value) {
      r.general = { value: general.value, page: general.page };
    }
    return r;
  });
  return { rows: rows, general: general };
}

// ---------------------------------------------------------------- resolution

function resolve(funds, stmts, kind) {
  var mine = stmts.filter(function (s) { return s.kind === kind; });
  var fallback = mine.filter(function (s) {
    return s.scope.type === "all" || s.scope.type === "default" || s.scope.type === "all_except";
  });
  // The most-repeated general statement is the umbrella rule.
  var general = fallback.length ? fallback.slice().sort(function (a, b) {
    var rank = { all: 0, all_except: 1, default: 2 };
    return rank[a.scope.type] - rank[b.scope.type] || a.page - b.page;
  })[0] : null;

  var rows = (funds.length ? funds : [{ name: "(single fund)", mentions: 0 }]).map(function (f) {
    var own = mine.filter(function (s) {
      return s.scope.type === "named" && s.scope.funds.indexOf(f.name) !== -1;
    });
    if (own.length) {
      return row(f.name, own[0], "stated at fund level");
    }
    var carved = mine.filter(function (s) {
      return s.scope.type === "all_except" && s.scope.funds.indexOf(f.name) !== -1;
    });
    // Carved out of the general rule and no rule of its own: the document does
    // not state it for this fund. Handing it the general value would be wrong.
    if (carved.length) {
      return { fund: f.name, value: null, page: carved[0].page, quote: carved[0].quote,
               basis: "excluded from the prospectus-level rule; no fund-level rule found" };
    }
    if (general) return row(f.name, general, "inherited from the prospectus-level rule");
    return { fund: f.name, value: null, basis: "not stated in this document",
             quote: null, page: null };
  });
  return { rows: rows, general: general };
}

function row(fund, st, basis) {
  var v = label(st.typical);
  if (st.maximum && st.maximum.n !== st.typical.n) {
    v += ", outer limit " + label(st.maximum);
  }
  return { fund: fund, value: v, basis: basis, quote: st.quote, page: st.page,
           qualifier: st.typical.qualifier };
}

// ---------------------------------------------------------------- front door

function prospectusInfo(raw) {
  var head = squash(stripPageMarks(String(raw).slice(0, 4000)));
  var title = null;
  var m = head.match(/([A-Z][A-Za-z&.,'’\- ]{8,90}?(?:Funds?|Trust|plc|SICAV|Investment Company|Portfolios))\s*(?:Prospectus|PROSPECTUS)/);
  if (m) title = squash(m[1]);
  if (!title) {
    m = head.match(/(?:Prospectus|PROSPECTUS)\s+([A-Z][A-Za-z&.,'’\- ]{8,90}?(?:Funds?|Trust|plc|SICAV|Portfolios))/);
    if (m) title = squash(m[1]);
  }
  if (!title) {
    // All-capitals covers: "PROSPECTUS BLACKROCK STRATEGIC FUNDS".
    m = head.match(/PROSPECTUS\s+([A-Z][A-Z&.,'\u2019\- ]{6,80}?\b(?:FUNDS?|TRUST|PLC|SICAV|ICAV|PORTFOLIOS))\b/);
    // ...or the name first: "BLACKROCK INVESTMENT FUNDS\nPROSPECTUS".
    if (!m) m = head.match(/\b([A-Z][A-Z&.,'\u2019\- ]{6,80}?\b(?:FUNDS?|TRUST|PLC|SICAV|ICAV|PORTFOLIOS))\s+PROSPECTUS\b/);
    if (m) title = squash(m[1]).toLowerCase().replace(/\b([a-z])/g, function (c) { return c.toUpperCase(); })
                                 .replace(/\b(Plc|Sicav|Icav)\b/g, function (w) { return w === "Plc" ? "plc" : w.toUpperCase(); });
    // Prefer the document's own mixed-case spelling ("BlackRock", not "Blackrock").
    if (title) {
      var spell = (squash(stripPageMarks(String(raw).slice(0, 40000)))
        .match(new RegExp("\\b" + escapeRe(title).replace(/\\? /g, "\\s+") + "\\b", "gi")) || [])
        .filter(function (x) { return x !== x.toUpperCase(); });
      if (spell.length) title = squash(spell[0]);
    }
  }
  var date = head.match(/\b(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/i)
          || head.match(/\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})\b/i)
          || head.match(/\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/i);
  // Some covers are only a logo and a date; the legal form is a few pages in.
  var early = squash(stripPageMarks(String(raw).slice(0, 40000)));
  var juris = /Luxembourg|SICAV|UCITS/i.test(head) ? "UCITS / Luxembourg"
            : !/\bACD\b|OEIC|Investment Company Act/i.test(head) &&
              /soci[e\u00e9]t[e\u00e9] d.investissement [a\u00e0] capital variable|\bSICAV\b|Grand Duchy of Luxembourg/i.test(early) ? "UCITS / Luxembourg"
            : /\bauthorised unit trust\b|\bunitholders?\b/i.test(head) && /\bFCA|COLL\b/.test(head) ? "UK unit trust"
            : /\bACD\b|OEIC|Open-Ended Investment Company|FCA/i.test(head) ? "UK OEIC"
            : /Singapore/i.test(head) ? "Singapore"
            : "US (1940 Act)";
  return { title: title, date: date ? squash(date[1]) : null, jurisdiction: juris };
}

function analyse(raw) {
  // The document's own declaration wins; counting mentions is the fallback.
  // The document's own declaration wins, in order of how explicit it is:
  // a cover/list page, then umbrella-qualified sub-fund names, then counting.
  var declared = coverFunds(raw);
  // Umbrella detection only pays off on a real umbrella: a handful of hits is
  // noise from a document that simply has no sub-funds.
  if (declared.length < 2) {
    var byUmbrella = umbrellaFunds(raw);
    if (byUmbrella.length >= 4) declared = byUmbrella;
  }
  var funds = declared.length >= 1 ? declared : fundNames(raw);
  var stmts = statements(raw, funds);
  var redemption = resolve(funds, stmts, "redemption");
  var subscription = resolve(funds, stmts, "subscription");
  var calendarStmts = textStatements(raw, funds, "calendar");
  var cutoffStmts = textStatements(raw, funds, "cutoff");
  return {
    prospectus: prospectusInfo(raw),
    funds: funds,
    statements: stmts,
    redemption: redemption,
    subscription: subscription,
    calendar: resolveText(funds, calendarStmts),
    cutoff: resolveText(funds, cutoffStmts)
  };
}

var api = { analyse: analyse, lineNames: lineNames, tidyName: tidyName, capsToTitle: capsToTitle, fundNames: fundNames, coverFunds: coverFunds, umbrellaFunds: umbrellaFunds, statements: statements,
            textStatements: textStatements, FIELD_SPECS: FIELD_SPECS,
            sentences: sentences, parseDurations: parseDurations, label: label };

if (typeof module !== "undefined" && module.exports) module.exports = api;
else root.SettlementEngine = api;

})(typeof globalThis !== "undefined" ? globalThis : this);
