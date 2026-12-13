// รัน flow ทดสอบทั้ง 19 ชุดต่อกัน ไม่หยุดที่ชุดแรกที่ล้ม แล้วสรุปผล
// ใช้: node scripts/run-flows.mjs [home profile …]   env: BASE_URL (ค่าเริ่มต้น http://localhost:3001), FLOW_DATA_SOURCE=supabase|mock
//     SHOTS_DIR=<โฟลเดอร์> คัดลอกภาพทุกขั้นของชุดที่ล้มไปไว้ที่นั่น (run-e2e.ps1 ใช้ส่งภาพให้ดู)
// โหมด supabase: แต่ละ flow รีเซ็ตข้อมูลเดโมก่อนเริ่ม (scripts/flow-start.mjs) และรีเซ็ตอีกครั้งตอนจบ ให้ฐานจริงพร้อมโชว์
// ก่อนเริ่มจะเปิดทุกหน้าใน scripts/routes.mjs หนึ่งรอบ (dev server คอมไพล์หน้าแรกช้า ปุ่มที่ยังไม่ hydrate จะกดไม่ติด)
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { ROUTES } from "./routes.mjs";
import { dataSource, resetDemoData } from "./supabase-demo.mjs";

const base = process.env.BASE_URL ?? "http://localhost:3001";
/** ชุดใน npm run test:flows (15) + ชุดเสริม finance/shop/market-room
 *  bid-flow ถอดออก (B-13): ระบบ "ให้คนรับงานเสนอค่าหิ้ว" ถอดจากหน้าจอแล้ว (B-44 · D-131) */
const ALL = ["home", "profile", "runner", "chat", "request", "ant", "access", "freelance", "journey", "account", "manage", "fixed-price", "quote", "handoff", "lang", "finance", "shop", "market-room"];
/** โฟลเดอร์ภาพของแต่ละชุด (ค่า OUT เริ่มต้นในสคริปต์) */
const OUT_DIR = Object.fromEntries(ALL.map((n) => [n, n === "request" ? "flow" : `flow-${n}`]));
/**
 * ชุดที่ทดสอบได้เฉพาะโหมด mock: ล็อกอินด้วยอีเมล มจธ. ที่ไม่ใช่บัญชีตัวอย่าง (เช่น newbie.test@…) แล้วได้บัญชีใหม่ทันที
 * บนฐานจริงต้องรับรหัสทางอีเมลจริง — ทดสอบส่วนนี้ด้วย run-e2e.ps1 -Suite otp แทน
 */
const MOCK_ONLY = { account: "ล็อกอินอีเมลใหม่ newbie.test@… ได้บัญชีว่าง", journey: "สมัครด้วยอีเมลใหม่ somchai.k@…" };
const picked = process.argv.slice(2).filter((n) => ALL.includes(n));
const wanted = picked.length ? picked : ALL;
const skipped = dataSource === "supabase" ? wanted.filter((n) => MOCK_ONLY[n]) : [];
const flows = wanted.filter((n) => !skipped.includes(n));

console.log(`flow · โหมด ${dataSource} · ${base} · ${flows.join(", ")}`);
for (const n of skipped) console.log(`(ข้าม ${n}-flow บนฐานจริง: ${MOCK_ONLY[n]} — ทดสอบได้เฉพาะโหมด mock)`);

// 0) ฐานจริง: ลองรีเซ็ตก่อนหนึ่งครั้ง ถ้ายังไม่มีฟังก์ชัน demo_reset จะได้บอกวิธีแก้ทีเดียว ไม่ต้องล้มทั้ง 7 ชุด
if (dataSource === "supabase") {
  try {
    await resetDemoData();
  } catch (e) {
    console.log(`✗ ${e instanceof Error ? e.message : e}`);
    process.exit(2);
  }
}

// 1) อุ่นหน้า (คอมไพล์ทุก route ก่อน) — ไม่สนผลลัพธ์ แค่ให้ dev server เตรียมไว้
const t0 = Date.now();
const paths = [...new Set(["/", "/login", "/ant", "/ant/wallet", "/shop/new", "/shop/manage", "/verify", "/request/new", ...ROUTES.map((r) => r.path)])];
for (let i = 0; i < paths.length; i += 4) {
  await Promise.all(
    paths.slice(i, i + 4).map((p) =>
      fetch(`${base}${p}`, { redirect: "manual", signal: AbortSignal.timeout(120000) })
        .then((r) => r.arrayBuffer())
        .catch(() => undefined),
    ),
  );
}
console.log(`อุ่นหน้า ${paths.length} หน้าแล้ว (${Math.round((Date.now() - t0) / 1000)} วิ)\n`);

// 2) รันทีละชุด
mkdirSync("artifacts", { recursive: true });
for (const f of readdirSync("artifacts")) if (/^fail-.*\.png$/.test(f)) rmSync(`artifacts/${f}`);
for (const name of flows) rmSync(`artifacts/${OUT_DIR[name]}`, { recursive: true, force: true });
const results = [];
for (const name of flows) {
  const t = Date.now();
  console.log(`━━━━━━━━ ${name}-flow ━━━━━━━━`);
  const r = spawnSync(process.execPath, [`scripts/${name}-flow.mjs`], { stdio: "inherit", env: process.env, timeout: 6 * 60 * 1000 });
  const ok = r.status === 0;
  results.push({ name, ok, secs: Math.round((Date.now() - t) / 1000), shot: existsSync(`artifacts/fail-${name}-flow.png`) });
  console.log(`${ok ? "✓" : "✗"} ${name}-flow ${ok ? "ผ่าน" : `ไม่ผ่าน (exit ${r.status ?? r.signal})`}\n`);
}

// 3) ฐานจริง: รีเซ็ตอีกครั้งให้ข้อมูลกลับเป็นตัวอย่าง
if (dataSource === "supabase") {
  try {
    await resetDemoData();
    console.log("รีเซ็ตข้อมูลเดโมบนฐานจริงแล้ว (พร้อมโชว์)");
  } catch (e) {
    console.log(`⚠ รีเซ็ตตอนจบไม่สำเร็จ: ${e instanceof Error ? e.message : e}`);
  }
}

console.log(`\nสรุป flow (${flows.length} ชุด${skipped.length ? ` · ข้าม ${skipped.join(", ")} บนฐานจริง` : ""})`);
for (const r of results) console.log(`  ${r.ok ? "✓" : "✗"} ${r.name.padEnd(8)} ${String(r.secs).padStart(4)} วิ${r.shot ? `  ภาพตอนล้ม: artifacts/fail-${r.name}-flow.png` : ""}`);
const failed = results.filter((r) => !r.ok).length;

// ภาพของชุดที่ล้ม → SHOTS_DIR/<ชื่อชุด>/ (ภาพทุกขั้น ไม่ใช่แค่ตอนล้ม — ข้อ ✗ ที่ไม่ทำให้สคริปต์หยุดจะไม่มีภาพตอนล้ม)
const shotsDir = process.env.SHOTS_DIR;
if (shotsDir && failed) {
  for (const r of results.filter((x) => !x.ok)) {
    try {
      const src = `artifacts/${OUT_DIR[r.name]}`;
      if (existsSync(src)) cpSync(src, `${shotsDir}/${r.name}`, { recursive: true });
      if (r.shot) cpSync(`artifacts/fail-${r.name}-flow.png`, `${shotsDir}/${r.name}/zz-fail.png`);
    } catch (e) {
      console.log(`⚠ คัดลอกภาพของ ${r.name} ไม่สำเร็จ: ${e instanceof Error ? e.message : e}`);
    }
  }
  console.log(`\nภาพของชุดที่ล้มอยู่ที่ ${shotsDir}`);
}
console.log(failed ? `\n✗ ไม่ผ่าน ${failed} จาก ${results.length} ชุด` : `\n✓ ผ่านครบ ${results.length} ชุด`);
process.exit(failed ? 1 : 0);
