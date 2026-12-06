// ทดสอบครบวงจรกับ backend จริง (Supabase) ด้วยเบราว์เซอร์ 2 หน้าต่าง: ฟ้า (ผู้ฝาก) กับ ต้น (มด)
// ต้องรันแอปในโหมด supabase ก่อน:  .env.local มี NEXT_PUBLIC_DATA_SOURCE=supabase, ค่า Supabase ครบ และ ALLOW_DEMO_RPC=true
//   npm run dev -- -p 3001
//   node scripts/supabase-e2e.mjs            (BASE_URL=https://… เพื่อทดสอบเว็บจริง)
// ตรวจ: ล็อกอินเดโม · คัดกรองโพสต์ที่ server · บอร์ดมดเห็นงานใหม่ · ลำดับงานครบ · หน้าผู้ฝากอัปเดตเองโดยไม่รีเฟรช (Realtime)
//       รายละเอียดส่วนตัวซ่อนจนกว่าจะจ่าย · อัปโหลดรูปส่งของเข้า Storage ผ่านหน้าเว็บ · แชทสดระหว่างสองคน
//       เงินเข้ากระเป๋ามด · คนนอกล็อกอินได้แต่ฝากงานไม่ได้ · ไม่มี error ในคอนโซล
//   HEADED=1 = เปิดหน้าต่าง Chrome ให้เห็น
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3001";
const headless = process.env.HEADED ? false : true;
const browser = await chromium.launch({ channel: "chrome", headless });
const viewport = { width: 390, height: 844 };
const req = await (await browser.newContext({ viewport, locale: "th-TH" })).newPage();
const ant = await (await browser.newContext({ viewport, locale: "th-TH" })).newPage();

const errors = [];
/** ช่วงที่ตั้งใจยิงคำขอที่ต้องล้ม (4xx) — Chrome จะพิมพ์ "Failed to load resource" ลงคอนโซล ไม่นับเป็น error */
let expectingHttpError = false;
const watch = (who, page, sink = errors) => {
  page.on("pageerror", (e) => sink.push(`${who}: ${e}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    if (expectingHttpError && m.text().startsWith("Failed to load resource") && (m.location()?.url ?? "").includes("/api/rpc/")) return;
    sink.push(`${who}: ${m.text()}`);
  });
};
watch("ฟ้า", req);
watch("ต้น", ant);

/** จอฉลองห่านเลื่อนขั้น (เด้งเมื่อจำนวนงานถึง 3/10/25/50 — รันซ้ำหลายรอบจะเจอ) บังปุ่มทั้งหน้า: ถ้าขึ้นมาให้กดปิดก่อนทำต่อ */
const autoCloseGooseEvolution = (page) =>
  page.addLocatorHandler(page.getByRole("button", { name: "เย้! ไปต่อกัน" }), async (btn) => {
    await btn.click({ timeout: 15_000 });
  });
await autoCloseGooseEvolution(req);
await autoCloseGooseEvolution(ant);

let pass = 0;
let fail = 0;
const check = (name, ok, extra = "") => {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? "✓" : "✗"} ${name}${extra ? ` — ${extra}` : ""}`);
};
const step = async (name, fn) => {
  try {
    await fn();
    check(name, true);
  } catch (e) {
    check(name, false, e instanceof Error ? e.message.split("\n")[0] : String(e));
  }
};

/** เรียก /api/rpc จากในหน้าเว็บ (ใช้ cookie session ของคนนั้น) */
const rpc = (page, fn, args = {}) =>
  page.evaluate(
    async ([fn, args]) => {
      const r = await fetch(`/api/rpc/${fn}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args) });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    },
    [fn, args],
  );
/** เรียกที่ต้องล้ม: คืน { status, body } */
const rpcExpectFail = async (page, fn, args = {}) => {
  expectingHttpError = true;
  try {
    return await rpc(page, fn, args);
  } finally {
    await page.waitForTimeout(400);
    expectingHttpError = false;
  }
};
const ok200 = async (page, fn, args) => {
  const r = await rpc(page, fn, args);
  if (r.status !== 200) throw new Error(`${fn} → ${r.status} ${r.body.error ?? ""}`);
  return r.body.data;
};

async function login(page, label) {
  await page.goto(`${base}/dev/demo-login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: new RegExp(label) }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/dev/demo-login"), { timeout: 30_000 });
}

const title = `E2E ฝากซื้อปากกา ${new Date().toISOString().slice(11, 19)}`;
const PRIVATE = `ม้านั่งตัวที่ ${(Date.now() % 90) + 10}`;
/** รูป PNG 1×1 สำหรับรูปส่งของ */
const png = { name: "handoff.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") };
let taskId = "";
let threadId = "";

await step("ล็อกอินเดโม: ฟ้า (ผู้ฝาก)", () => login(req, "ฟ้า"));
await step("ล็อกอินเดโม: ต้น (มด)", () => login(ant, "ต้น"));

await step("คัดกรองที่ server: โพสต์คำหยาบถูกปฏิเสธ (422)", async () => {
  const r = await rpcExpectFail(req, "create_task", {
    p_kind: "custom", p_title: "ไอ้ควาย ซื้อให้หน่อย", p_pickup: { label: "สหกรณ์" }, p_dropoff: { label: "หน้าหอสมุด" }, p_items: [], p_fee: 20,
  });
  if (r.status !== 422) throw new Error(`ได้ ${r.status}`);
});

await step("ผู้ฝากโพสต์งาน (ค่าจ้าง 25 + ค่าของ 2×15)", async () => {
  taskId = await ok200(req, "create_task", {
    p_kind: "custom", p_title: title, p_pickup: { label: "สหกรณ์", pointId: "pp-canteen" },
    p_dropoff: { label: "หน้าหอสมุด", pointId: "pp-library", privateDetail: PRIVATE },
    p_items: [{ name: "ปากกาเจล", qty: 2, price: 15 }], p_fee: 25, p_note: "สีน้ำเงิน",
  });
  if (!String(taskId).startsWith("t-")) throw new Error(`id แปลก: ${taskId}`);
});

await step("บอร์ดหางานของมดเห็นงานใหม่ (อ่านผ่าน RLS)", async () => {
  // บอร์ดงานรอคนรับอยู่ที่ /ant (หน้า "หางาน") · /ant/jobs คือ "งานที่รับ" · บอร์ดแสดงเฉพาะตอนเปิดสวิตช์ออนไลน์
  await ant.goto(`${base}/ant`, { waitUntil: "networkidle" });
  const sw = ant.locator("#ant-online");
  await sw.waitFor({ timeout: 15_000 });
  if ((await sw.getAttribute("aria-checked")) !== "true") {
    await sw.click();
    await ant.getByText("ออนไลน์ รับงานอยู่").first().waitFor({ timeout: 15_000 });
  }
  await ant.getByText(title).first().waitFor({ timeout: 20_000 });
});

await step("ผู้ฝากเปิดหน้าติดตามงาน: รอคนรับงาน", async () => {
  await req.goto(`${base}/tasks/${taskId}`, { waitUntil: "networkidle" });
  await req.getByText("รอคนรับงาน").first().waitFor({ timeout: 15_000 });
});

await step("มดกดรับงาน → หน้าผู้ฝากเปลี่ยนเองโดยไม่รีเฟรช (Realtime)", async () => {
  await ok200(ant, "accept_job", { p_task: taskId });
  await req.getByText("มดรับงาน · รอจ่าย").first().waitFor({ timeout: 20_000 });
});

await step("มดเริ่มงานก่อนผู้ฝากจ่ายไม่ได้", async () => {
  const r = await rpcExpectFail(ant, "start_job", { p_task: taskId });
  if (r.status !== 400 || !String(r.body.error).includes("รอผู้ฝากชำระเงิน")) throw new Error(`${r.status} ${r.body.error}`);
});

await step("มดเปิดหน้างาน: ยังไม่เห็นรายละเอียดส่วนตัวก่อนผู้ฝากจ่าย (RLS)", async () => {
  await ant.goto(`${base}/ant/jobs/${taskId}`, { waitUntil: "networkidle" });
  await ant.getByText("รอผู้ฝากชำระเงินก่อน").first().waitFor({ timeout: 15_000 });
  // ถ้าข้อมูลหลุดมาถึงเบราว์เซอร์ หน้าเว็บจะขึ้นข้อความแทน "…แสดงหลังผู้ฝากชำระเงิน" (ซ่อนแค่ที่หน้าจอ) — ต้องไม่มีทั้งสองอย่าง
  if (await ant.getByText(PRIVATE).count()) throw new Error("เห็นรายละเอียดส่วนตัวก่อนจ่าย");
  if (await ant.getByText("รายละเอียดจุดส่งแสดงหลังผู้ฝากชำระเงิน").count()) throw new Error("ข้อมูลส่วนตัวหลุดมาถึงเบราว์เซอร์ก่อนจ่าย (แค่ซ่อนที่หน้าจอ)");
});

await step("ผู้ฝากจ่าย → หน้ามดเห็นรายละเอียดส่วนตัวแล้ว", async () => {
  await ok200(req, "pay_task", { p_task: taskId });
  try {
    await ant.getByText(PRIVATE).first().waitFor({ timeout: 15_000 });
  } catch {
    await ant.reload({ waitUntil: "networkidle" });
    await ant.getByText(PRIVATE).first().waitFor({ timeout: 10_000 });
    console.log("  (หน้ามดต้องรีเฟรชก่อนถึงจะเห็น — Realtime ฝั่งมดไม่อัปเดตหน้านี้เอง)");
  }
});

await step("มดกดเริ่มงานในหน้าเว็บ", async () => {
  await ant.getByRole("button", { name: "เริ่มงาน", exact: true }).click();
  await ant.getByRole("button", { name: "แจ้งว่าส่งของแล้ว" }).waitFor({ timeout: 15_000 });
});

await step("มดแนบรูปแล้วแจ้งส่งของในหน้าเว็บ (อัปโหลดเข้า Storage) → หน้าผู้ฝากขึ้น ส่งของแล้ว", async () => {
  await ant.locator("#handoff-photo").setInputFiles(png);
  await ant.waitForTimeout(500);
  await ant.getByRole("button", { name: "แจ้งว่าส่งของแล้ว" }).click();
  await ant.getByRole("dialog").getByRole("button", { name: "แจ้งส่งของ" }).click();
  await ant.getByText("รูปที่คุณส่ง").first().waitFor({ timeout: 20_000 });
  await req.getByText("ส่งของแล้ว").first().waitFor({ timeout: 20_000 });
});

await step("แชทสด: ผู้ฝากเปิดห้องแชทของงาน", async () => {
  await req.getByRole("button", { name: "แชทกับมด" }).click();
  await req.waitForURL(/\/chat\//, { timeout: 15_000 });
  threadId = new URL(req.url()).pathname.split("/").pop() ?? "";
  if (!threadId.startsWith("th-")) throw new Error(`thread id แปลก: ${threadId}`);
});

await step("แชทสด: ข้อความของมดขึ้นหน้าผู้ฝากเองภายในไม่กี่วินาที", async () => {
  if (!threadId) throw new Error("ข้าม — ยังไม่ได้เปิดห้องแชทจากข้อก่อนหน้า");
  const text = `ถึงหน้าหอสมุดแล้วครับ (${Date.now() % 10000})`;
  await ok200(ant, "send_message", { p_thread: threadId, p_text: text });
  await req.getByText(text).first().waitFor({ timeout: 20_000 });
});

await step("ผู้ฝากกดได้รับของ → เงินเข้ากระเป๋ามด", async () => {
  await ok200(req, "release_task", { p_task: taskId });
  await ant.goto(`${base}/ant/wallet`, { waitUntil: "networkidle" });
  await ant.getByText(title).first().waitFor({ timeout: 20_000 });
});

await step("ผู้ฝากรีวิวมด 5 ดาว", () => ok200(req, "submit_review", { p_task: taskId, p_rating: 5, p_comment: "ทดสอบระบบ ส่งไวมาก" }));

await step("คนนอก (x9) ล็อกอินเดโมได้ แต่ฝากงานไม่ได้ และอ่านงานของคนอื่นไม่ได้", async () => {
  const ext = await (await browser.newContext({ viewport, locale: "th-TH" })).newPage();
  const extErrors = [];
  watch("คนนอก", ext, extErrors);
  await autoCloseGooseEvolution(ext);
  await login(ext, "คนนอก");
  const r = await rpcExpectFail(ext, "create_task", {
    p_kind: "custom", p_title: "คนนอกลองฝากซื้อน้ำ", p_pickup: { label: "สหกรณ์" }, p_dropoff: { label: "หน้าหอสมุด" }, p_items: [], p_fee: 20,
  });
  if (r.status !== 400 || !String(r.body.error).includes("ยืนยันตัวตน")) throw new Error(`ได้ ${r.status} ${r.body.error ?? ""}`);
  await ext.goto(`${base}/tasks/${taskId}`, { waitUntil: "networkidle" });
  await ext.waitForTimeout(1500);
  if (await ext.getByText(PRIVATE).count()) throw new Error("คนนอกเห็นรายละเอียดส่วนตัวของงานคนอื่น");
  if (extErrors.length) console.log(`  (คอนโซลฝั่งคนนอก: ${extErrors.slice(0, 2).join(" | ")})`);
});

check("ไม่มี error ในคอนโซล", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log(`\nsupabase e2e: ${pass} ผ่าน, ${fail} ไม่ผ่าน · งานทดสอบ ${taskId}`);
await browser.close();
process.exit(fail ? 1 : 0);
