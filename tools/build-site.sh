#!/usr/bin/env bash
# Build the static site in site/ from app/: same page, with pdf.js and the
# Excel writer served beside it instead of from a CDN (a cross-origin pdf.js
# worker is blocked in sandboxed hosts). Run from the repository root.
set -euo pipefail
cp app/engine.js site/engine.js
{
  printf '<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
  printf '<script>window.XLSX_LOCAL = "xlsx.full.min.js";</script>\n'
  cat app/portal.html
} > site/index.html
sed -i.bak \
  -e 's#https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js#pdf.min.js#' \
  -e 's#"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"#"pdf.worker.min.js"#' \
  site/index.html && rm site/index.html.bak
# Cache-busting: browsers and GitHub Pages cache engine.js, so a new rule set would
# not reach someone who opened the page before. Reference it by content hash and
# show that version on the page so a user can tell which rules ran.
V=$(sha1sum site/engine.js | cut -c1-8)
sed -i -e "s#<script src=\"engine.js\"></script>#<script src=\"engine.js?v=$V\"></script>#" \
  -e "s#<b>Nothing is sent anywhere</b>#(Rules version $V.) <b>Nothing is sent anywhere</b>#" site/index.html
grep -q "Rules version $V" site/index.html
grep -q "engine.js?v=$V" site/index.html
echo "site/ rebuilt. pdf.min.js, pdf.worker.min.js (pdfjs-dist 3.11.174) and xlsx.full.min.js (SheetJS 0.18.5) are vendored."
