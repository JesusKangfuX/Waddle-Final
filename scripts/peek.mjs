// ภาพสั้นหลังทำ action: node scripts/peek.mjs <route> <out.png> [clickText ...]
import { chromium } from "@playwright/test";
const [route, out, ...clicks] = process.argv.slice(2);
const path = route.replace(/\\/g, "/").replace(/^[A-Za-z]:\/.*?Git(?=\/)/, "");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "th-TH" });
page.on("pageerror", (e) => console.log("pageerror", e.message));
await page.goto((process.env.BASE_URL ?? "http://localhost:3000") + path, { waitUntil: "networkidle" });
if (process.env.SETUP) { await page.evaluate(process.env.SETUP); await page.reload({ waitUntil: "networkidle" }); }
for (const c of clicks) {
  if (c.startsWith("fill:")) { const [, label, value] = c.split(":"); await page.getByLabel(label).first().fill(value); continue; }
  if (c.startsWith("wait:")) { await page.waitForTimeout(Number(c.slice(5))); continue; }
  if (c.startsWith("scroll:")) { await page.mouse.wheel(0, Number(c.slice(7))); await page.waitForTimeout(300); continue; }
  await page.getByText(c, { exact: false }).first().click();
  await page.waitForTimeout(450);
}
await page.waitForTimeout(500);
await page.screenshot({ path: out, fullPage: !!process.env.FULL });
console.log("url:", page.url());
await browser.close();
