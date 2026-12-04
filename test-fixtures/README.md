# Test fixtures (not distributed)

The tests run on real, publicly available fund prospectuses. The documents belong to their publishers, so neither the PDFs nor their extracted text are included in this repository. To run the tests, download the documents yourself and place them as follows:

```
test-fixtures/
  pdfs/      the 14 development prospectuses (file names as listed in app/test_engine.js, e.g. pro-bf-k-us.pdf, FTIF-prospectus-en.pdf)
  blind/     the 4 blind-test prospectuses (blk-exchange.pdf, franklin-fist.pdf, hsbc-icav.pdf, vanguard-p085.pdf)
  ui/        browser-test inputs:
               folder/sample-blackrock.pdf, folder/sample-hsbc.pdf, folder/broken.pdf (any non-PDF bytes),
               folder/readme.txt, folder/sub/blk-exchange.pdf, folder/sub/franklin-fist.pdf,
               bad.pdf, prospectus-sg-en-1408.pdf, FTIF-prospectus-en.pdf,
               sample-hsbc.pdfjs.txt (output of: node app/pdftext.mjs test-fixtures/ui/folder/sample-hsbc.pdf test-fixtures/ui/sample-hsbc.pdfjs.txt)
```

Then generate the text fixtures from the repository root:

```bash
node tools/extract_all.mjs   # -> test-fixtures/js
node tools/blind.mjs         # -> test-fixtures/js_blind
```

The BlackRock Strategic Funds checks run only when `test-fixtures/js/blackrock-strategic-funds-prospectus-en.txt` exists (extract it with `node app/pdftext.mjs <pdf> <txt>`); otherwise they are skipped.

Set `PROSPECTUS_FIXTURES` (engine tests) or `PROSPECTUS_PDFS` (prototype tests) to use a different location. Without fixtures, the test suites report "skipped" instead of failing.
