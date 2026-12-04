import { pdfToText } from "../app/pdftext.mjs";
import fs from "fs"; import path from "path";
fs.mkdirSync("test-fixtures/js_blind", { recursive: true });
for (const f of fs.readdirSync("test-fixtures/blind").filter(x=>x.endsWith(".pdf")).sort()){
  const dst = "test-fixtures/js_blind/" + f.replace(/\.pdf$/,".txt");
  if (fs.existsSync(dst)) continue;
  try { fs.writeFileSync(dst, await pdfToText(path.join("test-fixtures/blind",f))); console.log("extracted", f); }
  catch(e){ console.log("FAIL", f, e.message); }
}
