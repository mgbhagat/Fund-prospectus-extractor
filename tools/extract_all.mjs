import { pdfToText } from "../app/pdftext.mjs";
import fs from "fs"; import path from "path";
const src="test-fixtures/pdfs", out="test-fixtures/js";
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter(x=>x.endsWith(".pdf")).sort()){
  const dst=path.join(out, f.replace(/\.pdf$/,".txt"));
  if (fs.existsSync(dst)) continue;
  try { fs.writeFileSync(dst, await pdfToText(path.join(src,f))); console.log("ok", f); }
  catch(e){ console.log("FAIL", f, e.message); }
}
console.log("ALL DONE");
