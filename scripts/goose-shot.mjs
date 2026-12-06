// ถ่ายการ์ดห่านทีละสถานะที่ 2x แล้วต่อเป็นตาราง: node scripts/goose-shot.mjs [out.png] [reduce]
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "artifacts/screens/goose-grid.png";
const reduce = process.argv[3] === "reduce";
mkdirSync("artifacts/screens/goose", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  reducedMotion: reduce ? "reduce" : "no-preference",
});
await page.goto((process.env.BASE_URL ?? "http://localhost:3000") + "/dev/goose", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const cards = await page.locator("[data-goose-card]").all();
const files = [];
for (const c of cards) {
  const name = await c.getAttribute("data-goose-card");
  await c.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const f = `artifacts/screens/goose/${name}.png`;
  await c.locator("[data-goose]").screenshot({ path: f });
  files.push(f);
}
await browser.close();
execFileSync("python", ["-c", `
import sys
from PIL import Image, ImageDraw
fs=sys.argv[2:]; out=sys.argv[1]
ims=[Image.open(f) for f in fs]; w,h=ims[0].size; cols=4
rows=(len(ims)+cols-1)//cols
g=Image.new('RGB',(cols*w,rows*(h+28)),'white'); d=ImageDraw.Draw(g)
for i,(im,f) in enumerate(zip(ims,fs)):
    x=(i%cols)*w; y=(i//cols)*(h+28); g.paste(im,(x,y)); d.text((x+8,y+h+6),f.split('/')[-1][:-4],fill='black')
g.save(out)
`, out, ...files]);
console.log("saved", out);
