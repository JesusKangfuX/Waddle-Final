// HTML → PDF (A4, page numbers) ด้วย Chrome ผ่าน Playwright
// ใช้: node docs/spec/make-pdf.mjs <in.html> <out.pdf>
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import path from "node:path";

const [, , input = "docs/spec/spec.html", output = "docs/spec/ModHiw_Software_Specification.pdf"] = process.argv;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(input)).href, { waitUntil: "load" });
await page.pdf({
  path: output,
  format: "A4",
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: "<div></div>",
  footerTemplate:
    '<div style="width:100%;font-size:7.5pt;color:#5f6884;font-family:Segoe UI,Arial,sans-serif;padding:0 16mm;display:flex;justify-content:space-between"><span>ModHiw — Software Specification v1.0</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
  margin: { top: "15mm", bottom: "16mm", left: "16mm", right: "16mm" },
});
await browser.close();
console.log("saved", output);
