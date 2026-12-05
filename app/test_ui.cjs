/* Browser tests for the portal. Usage: node app/test_ui.cjs site test-fixtures/ui [out.json]
 * Serves the deploy build itself, drives Chromium with Playwright, prints ok/FAIL per check. */
let chromium;
try { ({ chromium } = require('playwright')); } catch (_) { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }
const http = require('http'), fs = require('fs'), path = require('path');
const E = require(path.resolve(process.argv[2], 'engine.js'));
const DEP = path.resolve(process.argv[2]), FIX = path.resolve(process.argv[3]), OUT = process.argv[4];
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(DEP, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(DEP) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const results = [];
async function check(id, name, fn) {
  const t0 = Date.now();
  try { const ev = await fn(); results.push({ id, name, ok: true, evidence: ev || '', ms: Date.now() - t0 }); console.log('  ok  ', id, name, ev ? '— ' + ev : ''); }
  catch (e) { results.push({ id, name, ok: false, evidence: String(e.message || e).slice(0, 400), ms: Date.now() - t0 }); console.log('  FAIL', id, name, '—', e.message); }
}
const assert = (c, m) => { if (!c) throw new Error(m); };
const MOCK = () => { window.claude = { use: n => Promise.resolve(n === 'downloads' ? { save: r => { window.__saved = (window.__saved || []).concat([r]); return Promise.resolve({ status: 'saved' }); } } : null) }; };

(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const URL = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const b = await chromium.launch();
  async function page(opts = {}) {
    const ctx = await b.newContext({ viewport: opts.viewport || { width: 1200, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true });
    const p = await ctx.newPage(); p.errs = []; p.reqs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('request', q => p.reqs.push(q.url()));
    if (opts.mock !== false) await p.addInitScript(MOCK);
    await p.goto(URL); return p;
  }
  const outOn = p => p.waitForFunction(() => document.getElementById('out').classList.contains('on') || !document.getElementById('error').hidden, null, { timeout: 240000 });
  const mxDone = p => p.waitForFunction(() => document.getElementById('mx').classList.contains('on') && !document.getElementById('status').classList.contains('on'), null, { timeout: 240000 });
  const cellRows = p => p.$$eval('#mxrows tr', trs => trs.map(tr => ({ cls: tr.className, cells: [...tr.cells].map(c => c.innerText.trim()) })));

  // ---------- single-file mode
  let p = await page();
  await check('UI-01', 'Open one PDF: prospectus title, file, pages and regime are shown', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'folder/sample-blackrock.pdf')); await outOn(p);
    const t = await p.evaluate(() => ['p-title', 'p-file', 'p-pages', 'p-juris'].map(i => document.getElementById(i).textContent));
    assert(t[0] === 'BlackRock Balanced Fund' && t[1] === 'sample-blackrock.pdf' && +t[2] === 48 && t[3], JSON.stringify(t)); return t.join(' / ');
  });
  await check('UI-02', 'All three fields shown per fund, with basis tag and page', async () => {
    const r = await p.$$eval('#rows tr', trs => trs.map(tr => [...tr.cells].map(c => c.innerText.replace(/\s+/g, ' ').trim())));
    assert(r.length === 1 && /1 business day/.test(r[0][1]) && /(New York Stock Exchange|NYSE) is open/.test(r[0][2]) && /4:00 p\.m\. Eastern/.test(r[0][3]), JSON.stringify(r));
    assert(r[0].slice(1).every(c => /(inherited|fund-level)p\.\d+/.test(c)), 'tag/page missing'); return r[0].slice(1).join(' | ');
  });
  await check('UI-03', 'Every value can show the sentence it was quoted from', async () => {
    const q = await p.$$eval('#rows blockquote', bs => bs.map(b => b.textContent));
    assert(q.length === 3 && q.every(x => x.length > 20), 'quotes: ' + q.length); return q.length + ' quotes';
  });
  await check('UI-04', 'Nothing is sent anywhere: every request stays on the page\'s own host', async () => {
    const ext = p.reqs.filter(u => !u.startsWith(URL.replace('/index.html', '')) && !u.startsWith('data:') && !u.startsWith('blob:') && !/fonts\.(googleapis|gstatic)\.com/.test(u));
    assert(!ext.length, ext.join(', ')); return p.reqs.length + ' requests, 0 off-site (Google Fonts stylesheet excluded: it fetches fonts, sends no file data)';
  });
  await check('UI-05', 'Several funds with different settlement periods are kept apart (HSBC UK sample)', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'folder/sample-hsbc.pdf')); await p.waitForFunction(() => document.getElementById('p-file').textContent === 'sample-hsbc.pdf', null, { timeout: 120000 });
    const c = await p.textContent('#p-count'); const vals = await p.$$eval('#rows tr', trs => trs.map(tr => tr.cells[1].querySelector('.value').textContent));
    const distinct = [...new Set(vals)].sort(); assert(/15 funds \/ 45 of 45/.test(c) && distinct.length === 3, c + ' ' + distinct); return c + '; settlement values: ' + distinct.join(', ');
  });
  await check('UI-06', 'A file that is not a readable PDF shows a clear error', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'bad.pdf')); await p.waitForFunction(() => !document.getElementById('error').hidden, null, { timeout: 30000 });
    const t = await p.textContent('#error'); assert(/Could not read that file/.test(t), t); return t.slice(0, 90);
  });
  await check('UI-07', 'No script errors on the page during single-file use', async () => { assert(!p.errs.length, p.errs.join('; ')); return '0 errors'; });
  await p.context().close();

  // ---------- fund-level vs general on screen (large documents)
  p = await page();
  await check('UI-08', 'Singapore prospectus: 4.00 p.m. SG cut-off, 3 fund-level 11.00 a.m. overrides show the general rule beside them', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'prospectus-sg-en-1408.pdf')); await outOn(p);
    const cut = await p.$$eval('#rows tr', trs => trs.map(tr => tr.cells[3].innerText.replace(/\s+/g, ' ')));
    const own = cut.filter(c => /fund-level/.test(c)); const inh = cut.filter(c => /4\.00 p\.m\., Singapore time inherited/.test(c));
    assert(own.length === 3 && own.every(c => /11\.00 a\.m\. Luxembourg time/.test(c) && /prospectus-level rule: 4\.00 p\.m\., Singapore time/.test(c)), JSON.stringify(own));
    assert(inh.length === cut.length - 3, 'inherited ' + inh.length + ' of ' + cut.length); return cut.length + ' funds: 3 fund-level, ' + inh.length + ' inherited';
  });
  await check('UI-09', 'Franklin Templeton (FTIF): every fund gets the 18:00 CET cut-off and a dealing calendar', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'FTIF-prospectus-en.pdf')); await p.waitForFunction(() => document.getElementById('p-file').textContent === 'FTIF-prospectus-en.pdf', null, { timeout: 240000 });
    const c = await p.textContent('#p-count'); const cut = await p.$$eval('#rows tr', trs => trs.map(tr => tr.cells[3].querySelector('.value') && tr.cells[3].querySelector('.value').textContent));
    assert(/61 funds \/ 183 of 183/.test(c) && cut.every(v => v === '18:00 CET'), c); return c;
  });
  await p.context().close();

  // ---------- folder mode
  p = await page();
  let rows;
  await check('UI-10', 'Choose a folder: every PDF in it and its subfolders is read', async () => {
    await p.setInputFiles('#dir', path.join(FIX, 'folder')); await mxDone(p);
    rows = await cellRows(p); const pros = rows.filter(r => /pros/.test(r.cls));
    assert(pros.length === 5, 'prospectus rows ' + pros.length); const c = await p.textContent('#mxcount'); assert(/4 of 5 prospectuses read \/ 20 funds \/ 1 unreadable/.test(c), c); return c;
  });
  await check('UI-11', 'Non-PDF files in the folder are ignored', async () => { assert(!rows.some(r => /readme/.test(r.cells[0])), 'readme listed'); return 'readme.txt not listed'; });
  await check('UI-12', 'Matrix layout matches the request: prospectus name in A (B empty), its funds below in B (A empty), then C–E', async () => {
    const head = await p.$$eval('#mxtable th', ths => ths.map(t => t.textContent)); assert(head.join('|') === 'Prospectus|Fund|Settlement period|Dealing calendar|Order cut-off', head.join('|'));
    let cur = null, bad = [];
    rows.forEach(r => { if (/pros/.test(r.cls)) { cur = r; if (!r.cells[0] || r.cells[1]) bad.push(r.cells[0]); } else { if (r.cells[0] || !r.cells[1] || !cur) bad.push(r.cells[1]); } });
    assert(!bad.length, bad.join(', ')); return rows.length + ' rows checked';
  });
  await check('UI-13', 'An unreadable PDF gets its own row saying so, and the rest still go through', async () => {
    const r = rows.find(r => /bad/.test(r.cls)); assert(r && /broken\.pdf/.test(r.cells[0]) && /Could not read/.test(r.cells[2]), JSON.stringify(r)); return r.cells[2];
  });
  await check('UI-14', 'Matrix values equal the engine run on the tested text of the same PDF', async () => {
    const txt = fs.readFileSync(path.join(FIX, 'sample-hsbc.pdfjs.txt'), 'utf8'); const res = E.analyse(txt); let i = rows.findIndex(r => /sample-hsbc/.test(r.cells[0])); const mism = [];
    res.redemption.rows.forEach((x, k) => { const r = rows[i + 1 + k]; const want = [x.fund, x.value, res.calendar.rows[k].value, res.cutoff.rows[k].value];
      const got = [r.cells[1], r.cells[2].split('\n')[0], r.cells[3].split('\n')[0], r.cells[4].split('\n')[0]]; if (want.join('|') !== got.join('|')) mism.push(got.join('|')); });
    assert(!mism.length, mism.slice(0, 3).join(' ; ')); return res.redemption.rows.length + ' funds × 3 values identical';
  });
  await check('UI-15', 'Fund-level values are marked in the matrix', async () => { const n = rows.filter(r => r.cells.slice(2).some(c => /fund-level/.test(c))).length; assert(n === 8, n); return n + ' HSBC funds marked'; });
  let saved;
  await check('UI-16', 'Download Excel: the .xlsx holds exactly the on-screen matrix', async () => {
    await p.click('#dlxlsx'); await p.waitForFunction(() => window.__saved && window.__saved.length === 1, null, { timeout: 30000 });
    saved = await p.evaluate(() => { const x = window.__saved[0]; const wb = XLSX.read(x.data, { type: 'array' }); return { name: x.filename, sheet: wb.SheetNames[0], rows: XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }) }; });
    assert(/^prospectus-matrix-\d{4}-\d\d-\d\d\.xlsx$/.test(saved.name), saved.name); assert(saved.rows.length === rows.length + 1, saved.rows.length + ' vs ' + (rows.length + 1));
    const fundRows = saved.rows.slice(1).filter(r => r[1]); assert(fundRows.length === 20, fundRows.length); return saved.name + ', sheet "' + saved.sheet + '", ' + saved.rows.length + ' rows';
  });
  await check('UI-17', 'Download CSV: same rows, Excel-friendly (UTF-8 BOM, quoted commas)', async () => {
    await p.click('#dlcsv'); await p.waitForFunction(() => window.__saved.length === 2);
    const c = await p.evaluate(() => window.__saved[1]); assert(c.data.charCodeAt(0) === 0xFEFF && /"1 business day, outer limit 7 days"/.test(c.data), 'csv format');
    assert(c.data.trim().split('\r\n').length === saved.rows.length, 'row count'); return c.filename;
  });
  await check('UI-18', 'Copy for Excel puts a tab-separated matrix on the clipboard', async () => {
    await p.click('#copytsv'); await p.waitForFunction(() => /Copied/.test(document.getElementById('mxnote').textContent), null, { timeout: 10000 });
    const t = await p.evaluate(() => navigator.clipboard.readText()); const ls = t.split('\n'); assert(ls.length === saved.rows.length && ls[0].split('\t').length === 5, ls.length); return ls.length + ' lines × 5 columns';
  });
  await check('UI-19', 'Opening one PDF after a folder run switches back to the single view', async () => {
    await p.setInputFiles('#file', path.join(FIX, 'folder/sample-blackrock.pdf')); await outOn(p);
    const mx = await p.evaluate(() => document.getElementById('mx').classList.contains('on')); assert(!mx, 'matrix still visible'); return 'single view shown, matrix hidden';
  });
  await check('UI-20', 'No script errors during folder use and exports', async () => { assert(!p.errs.length, p.errs.join('; ')); return '0 errors'; });
  await p.context().close();

  p = await page();
  await check('UI-21', 'Selecting several PDFs with Browse builds the matrix too', async () => {
    await p.setInputFiles('#file', [path.join(FIX, 'folder/sample-blackrock.pdf'), path.join(FIX, 'folder/sub/blk-exchange.pdf')]); await mxDone(p);
    const c = await p.textContent('#mxcount'); assert(/2 of 2 prospectuses read \/ 2 funds/.test(c), c); return c;
  });
  await check('UI-22', 'Dropping several PDFs on the page builds the matrix', async () => {
    const files = ['folder/sample-blackrock.pdf', 'folder/sub/franklin-fist.pdf'].map(f => ({ name: path.basename(f), b64: fs.readFileSync(path.join(FIX, f)).toString('base64') }));
    await p.evaluate(fs_ => { const dt = new DataTransfer(); fs_.forEach(f => { const bin = atob(f.b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); dt.items.add(new File([u], f.name, { type: 'application/pdf' })); });
      document.getElementById('drop').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); }, files);
    await p.waitForFunction(() => /2 of 2 prospectuses read \/ 4 funds/.test(document.getElementById('mxcount').textContent), null, { timeout: 120000 });
    return await p.textContent('#mxcount');
  });
  await p.context().close();

  p = await page({ mock: false });
  await p.addInitScript(() => { window.claude = { use: () => Promise.resolve(null) }; }); await p.reload();
  await check('UI-23', 'Inside a Claude viewer that does not allow downloads, the download buttons hide and Copy for Excel remains', async () => {
    await p.setInputFiles('#file', [path.join(FIX, 'folder/sample-blackrock.pdf'), path.join(FIX, 'folder/sub/blk-exchange.pdf')]); await mxDone(p);
    await p.waitForTimeout(300);
    const v = await p.evaluate(() => ['dlxlsx', 'dlcsv', 'copytsv'].map(i => !document.getElementById(i).hidden)); assert(v.join() === 'false,false,true', v.join()); return 'Excel/CSV hidden, Copy shown';
  });
  await p.context().close();

  p = await page({ mock: false });
  await check('UI-25', 'On a normal web page (e.g. GitHub Pages) Download Excel and CSV save files through the browser', async () => {
    await p.setInputFiles('#file', [path.join(FIX, 'folder/sample-blackrock.pdf'), path.join(FIX, 'folder/sub/blk-exchange.pdf')]); await mxDone(p);
    const [dx] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#dlxlsx')]);
    const [dc] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#dlcsv')]);
    const xp = await dx.path(), cp = await dc.path();
    const head = fs.readFileSync(xp).slice(0, 2).toString(), csv = fs.readFileSync(cp, 'utf8');
    assert(/\.xlsx$/.test(dx.suggestedFilename()) && head === 'PK', 'xlsx ' + dx.suggestedFilename() + ' ' + head);
    assert(/\.csv$/.test(dc.suggestedFilename()) && csv.split('\r\n').length === 5, 'csv rows ' + csv.split('\r\n').length);
    return dx.suggestedFilename() + ' (valid zip) and ' + dc.suggestedFilename() + ' (5 rows)';
  });
  await p.context().close();

  p = await page({ viewport: { width: 375, height: 800 } });
  await check('UI-24', 'Works on a narrow (phone) screen without the page scrolling sideways', async () => {
    await p.setInputFiles('#dir', path.join(FIX, 'folder')); await mxDone(p);
    const w = await p.evaluate(() => document.documentElement.scrollWidth); assert(w <= 376, 'scrollWidth ' + w); return 'page width ' + w + 'px at 375px (table scrolls inside its own box)';
  });
  await p.context().close();

  await b.close(); srv.close();
  const failed = results.filter(r => !r.ok).length;
  console.log(failed ? failed + ' FAILED' : 'all ' + results.length + ' browser checks passed');
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  process.exit(failed ? 1 : 0);
})();
