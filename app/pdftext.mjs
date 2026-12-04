// Extract page-marked text with pdf.js - the SAME library the browser portal uses,
// so the rules are developed against the text the app will really see.
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import fs from "fs";

export async function pdfToText(path) {
  const data = new Uint8Array(fs.readFileSync(path));
  const doc = await getDocument({ data, useSystemFonts: true }).promise;
  let out = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let line = "";
    for (const it of tc.items) {
      line += it.str;
      if (it.hasEOL) line += "\n";
      else if (!/\s$/.test(it.str)) line += " ";
    }
    out += `\n<<<PAGE ${i}>>>\n` + line;
  }
  return out;
}

if (process.argv[2]) {
  const t = await pdfToText(process.argv[2]);
  if (process.argv[3]) fs.writeFileSync(process.argv[3], t);
  else process.stdout.write(t.slice(0, 1500));
}
