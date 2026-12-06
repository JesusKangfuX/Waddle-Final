// ถ่ายหน้าจอจริงของแอปสำหรับเอกสาร spec (ข้อความแปลเป็นอังกฤษเฉพาะในภาพ)
// ใช้: node docs/spec/capture-screens.mjs dump|shoot [outDir]
//   dump  = เก็บข้อความภาษาไทยที่เห็นในแต่ละหน้าจอ → <outDir>/thai-strings.json
//   shoot = แทนข้อความด้วย docs/spec/i18n-en.json แล้วถ่ายภาพ 2x → <outDir>/*.png
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const mode = process.argv[2] ?? "dump";
const outDir = process.argv[3] ?? "docs/spec/screens";
const base = process.env.BASE_URL ?? "http://localhost:3001";
mkdirSync(outDir, { recursive: true });
const dictPath = path.resolve("docs/spec/i18n-en.json");
const dict = existsSync(dictPath) ? JSON.parse(readFileSync(dictPath, "utf8")) : { exact: {}, regex: [] };

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: mode === "shoot" ? 2.5 : 1, locale: "th-TH", isMobile: true, hasTouch: true, reducedMotion: "no-preference" });
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const dump = {};

async function translate() {
  await page.evaluate((d) => {
    const thai = /[฀-๿]/;
    const conv = (s) => {
      const t = s.trim();
      if (!t) return s;
      let out = d.exact[t];
      if (out === undefined) {
        out = t;
        for (const [re, rep] of d.regex) out = out.replace(new RegExp(re, "g"), rep);
      }
      return s.replace(t, out);
    };
    const saved = (window.__orig = window.__orig || []);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes)
      if (thai.test(n.nodeValue) && n.parentElement?.tagName !== "SCRIPT") {
        saved.push([n, "nodeValue", n.nodeValue]);
        n.nodeValue = conv(n.nodeValue);
      }
    // ข้อความที่ React แยกเป็นหลาย text node ในองค์ประกอบเดียว (เช่น "กำลังทำ {n} งาน")
    // จัดกลุ่ม text node ที่อยู่ติดกัน (อาจมี element อื่นคั่นก่อน/หลัง เช่น ไอคอนดาว)
    for (const el of document.querySelectorAll("body *")) {
      const runs = [];
      let run = [];
      for (const k of el.childNodes) {
        if (k.nodeType === 3) run.push(k);
        else {
          if (run.length > 1) runs.push(run);
          run = [];
        }
      }
      if (run.length > 1) runs.push(run);
      for (const kids of runs) {
        const joined = kids.map((k) => k.nodeValue).join("").replace(/\s+/g, " ").trim();
        for (const [re, rep] of d.joined || []) {
          const rx = new RegExp(re);
          if (rx.test(joined)) {
            kids.forEach((k, i) => {
              saved.push([k, "nodeValue", k.nodeValue]);
              k.nodeValue = i === 0 ? " " + joined.replace(rx, rep) : "";
            });
            break;
          }
        }
      }
    }
    for (const el of document.querySelectorAll("input, textarea")) {
      if (el.placeholder && thai.test(el.placeholder)) {
        saved.push([el, "placeholder", el.placeholder]);
        el.placeholder = conv(el.placeholder);
      }
      if (el.value && thai.test(el.value)) {
        saved.push([el, "value", el.value]);
        el.value = el.getAttribute("data-en-value") ?? conv(el.value);
      }
    }
  }, dict);
}

/** คืนข้อความภาษาไทยเดิม เพื่อให้ขั้นต่อไปหาเป้าหมายด้วยข้อความไทยได้ */
async function restore() {
  await page.evaluate(() => {
    for (const [node, key, value] of (window.__orig || []).reverse()) node[key] = value;
    window.__orig = [];
  });
}

async function capture(name, { scrollTo, full } = {}) {
  if (scrollTo !== undefined) await page.evaluate((y) => window.scrollTo(0, y), scrollTo);
  await wait(500);
  if (mode === "dump") {
    dump[name] = await page.evaluate(() => {
      const thai = /[฀-๿]/;
      const set = new Set();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const v = walker.currentNode.nodeValue.trim();
        if (v && thai.test(v)) set.add(v);
      }
      for (const el of document.querySelectorAll("input, textarea")) {
        if (el.placeholder && thai.test(el.placeholder)) set.add(el.placeholder.trim());
        if (el.value && thai.test(el.value)) set.add(el.value.trim());
      }
      return [...set];
    });
    console.log("dumped", name, dump[name].length);
  } else {
    await translate();
    await wait(80);
    await translate();
    await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: Boolean(full) });
    await restore();
    console.log("shot", name);
  }
}

// 1 หน้าแรก
await page.goto(base + "/", { waitUntil: "networkidle" });
await wait(1500);
await capture("01-home");

// 2 เลือกหมวด
await page.goto(base + "/request/new", { waitUntil: "networkidle" });
await wait(1200);
await capture("02-category");

// 3 คำต้องห้าม → บล็อก
await page.getByRole("button", { name: /ฝากซื้อของ/ }).click();
await page.locator("#rq-title").fill("รับทำการบ้านแคลคูลัสให้หน่อย");
await page.evaluate(() => document.querySelector("#rq-title")?.setAttribute("data-en-value", "Do my calculus homework for me"));
await wait(300);
await capture("04-blocked", { scrollTo: 200 });

// 4 ฟอร์มผ่านการตรวจ
await page.evaluate(() => document.querySelector("#rq-title")?.removeAttribute("data-en-value"));
await page.locator("#rq-title").fill("Buy 3 highlighters at the co-op shop");
await page.locator("#rq-detail").fill("Yellow, pink and green. Any brand is fine.");
await page.locator("#rq-budget").fill("40");
await page.locator("label[for=rq-ack]").click();
await capture("03-form", { scrollTo: 200 });

// 5 รอข้อเสนอ
await page.getByRole("button", { name: /โพสต์คำขอ/ }).click();
await page.waitForURL(/\/request\/rq-/, { timeout: 15000 });
await wait(3300);
await capture("05-waiting", { scrollTo: 0 });

// 6 เทียบข้อเสนอ
await wait(17000);
await capture("06-offers", { scrollTo: 330 });

// 7 แชท + การ์ดข้อเสนอ
const reqUrl = page.url();
await page.getByRole("link", { name: /คุยก่อน/ }).first().click();
await page.waitForURL(/\/chat\//, { timeout: 10000 });
await wait(800);
await page.locator("#chat-input").fill("Call me at 081-234-5678");
await capture("07-chat");

// 9 ติดตามงาน
await page.goto(reqUrl, { waitUntil: "networkidle" });
await wait(800);
await page.getByRole("button", { name: /^ยอมรับ/ }).first().click();
await wait(500);
await page.getByRole("button", { name: /ยืนยัน ไปชำระเงิน/ }).click();
await page.waitForURL(/\/checkout/, { timeout: 10000 });
await wait(600);
await page.getByRole("button", { name: /ชำระเงิน \(DEMO\)/ }).click();
await page.waitForURL(/\/tasks\//, { timeout: 10000 });
await wait(3200);
await capture("09-tracker", { scrollTo: 0 });

// 8 บอร์ดฝั่งมด
await page.goto(base + "/", { waitUntil: "networkidle" });
await wait(800);
await page.getByRole("radio", { name: /รับงาน/ }).click();
await page.waitForURL(/\/ant$/, { timeout: 10000 });
await wait(1200);
await capture("08-runner");

// 10 เข้าสู่ระบบ: คน มจธ. / บุคคลทั่วไป
const png = { name: "card.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") };
const signIn = async (button) => {
  await page.goto(base + "/login", { waitUntil: "networkidle" });
  await page.locator("#login-ack").click();
  await page.getByRole("button", { name: button }).click();
  await page.waitForURL(base + "/", { timeout: 10000 });
  await wait(1000);
};
await page.goto(base + "/login", { waitUntil: "networkidle" });
await wait(800);
await capture("10-login");

// 11 คนนอกยังไม่ยืนยัน = ดูอย่างเดียว (สวิตช์รับงานล็อก)
await signIn("Facebook");
await capture("11-view-only", { scrollTo: 0 });

// 12 กดรับงาน → อธิบายว่าเฉพาะคน มจธ.
await page.getByRole("radio", { name: /รับงาน/ }).click();
await page.getByRole("dialog").waitFor({ state: "visible" });
await wait(600);
await capture("12-runner-gate");
await page.keyboard.press("Escape");

// 13 ยืนยันบัตรประชาชน
await page.goto(base + "/verify", { waitUntil: "networkidle" });
await wait(800);
await page.locator("#idno").fill("1234567890121");
await page.locator("#id-card").setInputFiles(png);
await page.locator("#selfie").setInputFiles(png);
await page.locator("#pdpa").click();
await capture("13-verify", { scrollTo: 440 });

// 14 คน มจธ. เปิดร้าน → จัดการร้าน
await signIn("เข้าด้วยอีเมล @kmutt.ac.th");
await page.goto(base + "/shop/new", { waitUntil: "networkidle" });
await wait(600);
await page.locator("#shop-name").fill("Fah's Butter Cookies");
await page.locator("#shop-tag").fill("Fresh butter cookies, baked every morning");
await page.locator("#allergens").fill("Wheat, butter, eggs");
await page.locator("#shop-ack").click();
await page.getByRole("button", { name: "เปิดร้าน" }).click();
await page.waitForURL(/\/shop\/manage/, { timeout: 10000 });
await page.getByRole("button", { name: "เพิ่มสินค้า" }).first().click();
await page.locator("#p-name").fill("Butter cookies (box of 6)");
await page.locator("#p-price").fill("59");
await page.locator("#p-stock").fill("10");
await page.getByRole("dialog").getByRole("button", { name: "เพิ่มสินค้า" }).click();
await wait(400);
await page.getByRole("button", { name: "DEMO: จำลองออเดอร์ใหม่" }).click();
await wait(4500);
await capture("14-shop-manage", { scrollTo: 0 });

// 15 หน้าร้านของนักศึกษา (ฝั่งลูกค้า)
await page.goto(base + "/food/st-ploy-cookie", { waitUntil: "networkidle" });
await wait(1000);
await capture("15-student-shop", { scrollTo: 0 });

if (mode === "dump") {
  const all = [...new Set(Object.values(dump).flat())].sort();
  writeFileSync(`${outDir}/thai-strings.json`, JSON.stringify({ byScreen: dump, all }, null, 2), "utf8");
  console.log("unique strings:", all.length);
}
await browser.close();
