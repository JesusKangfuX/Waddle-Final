// HTML → PDF ด้วย Chrome (Playwright)
// ใช้: node docs/spec/render.mjs <in.html> <out.pdf> cover|body
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import path from "node:path";

const [, , input, output, mode = "body"] = process.argv;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(input)).href, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
if (mode === "cover") {
  await page.pdf({ path: output, format: "A4", printBackground: true, margin: { top: "0", bottom: "0", left: "0", right: "0" } });
} else {
  await page.pdf({
    path: output,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate:
      '<div style="width:100%;font-size:7pt;color:#8b93a7;font-family:Segoe UI,Arial,sans-serif;padding:0 18mm;display:flex;justify-content:space-between"><span>Waddle</span><span>Software Requirements Specification · v1.2</span></div>',
    footerTemplate:
      '<div style="width:100%;font-size:7.5pt;color:#5f6884;font-family:Segoe UI,Arial,sans-serif;padding:0 18mm;display:flex;justify-content:space-between"><span>Draft for review · 10 November 2026</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    margin: { top: "17mm", bottom: "16mm", left: "18mm", right: "18mm" },
  });
}
await browser.close();
console.log("saved", output);
