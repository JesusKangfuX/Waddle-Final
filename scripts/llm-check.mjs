// เช็กว่า API key ของ Typhoon / Gemini ใน .env.local ใช้ได้จริง (ยิงคำถามสั้น ๆ ครั้งละ 1 คำขอ)
// ใช้: node scripts/llm-check.mjs   (ไม่พิมพ์ key ออกจอ)
// ถ้า key ใช้ไม่ได้ แอปยังโพสต์ได้ตามปกติ แต่คัดกรองด้วยกฎคำอย่างเดียว — สคริปต์นี้ช่วยให้รู้ก่อนวันนำเสนอ
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { env } from "./supabase-demo.mjs";

/** รุ่นเริ่มต้นอ่านจาก lib/server/llm.ts (ไฟล์เดียวกับที่แอปใช้) */
const llmSource = readFileSync("lib/server/llm.ts", "utf8");
const constant = (name) => new RegExp(`${name}\\s*=\\s*"([^"]+)"`).exec(llmSource)?.[1];
const TYPHOON_URL = constant("TYPHOON_URL");
const GEMINI_BASE = constant("GEMINI_BASE");
const typhoonModel = env.TYPHOON_MODEL || constant("TYPHOON_DEFAULT_MODEL");
const geminiModel = env.GEMINI_MODEL || constant("GEMINI_DEFAULT_MODEL");
const PROMPT = "ตอบกลับด้วยคำว่า ok คำเดียว";

async function call(url, init) {
  const t = Date.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000) });
    const body = await res.text();
    return { status: res.status, ms: Date.now() - t, body };
  } catch (e) {
    return { status: 0, ms: Date.now() - t, body: e instanceof Error ? e.message : String(e) };
  }
}

/** ตัดข้อความ error ให้สั้น และลบอะไรที่หน้าตาเหมือน key ออกก่อนพิมพ์ */
const brief = (s) => s.replace(/(sk-|AIza)[\w-]{6,}/g, "$1…").replace(/\s+/g, " ").slice(0, 220);

let failed = 0;
const report = (name, ok, detail) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "✓" : "✗"} ${name} — ${detail}`);
};

// Typhoon (หลัก)
if (!env.TYPHOON_API_KEY) {
  report("Typhoon", false, "ยังไม่ได้ใส่ TYPHOON_API_KEY ใน .env.local");
} else {
  const r = await call(TYPHOON_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.TYPHOON_API_KEY}` },
    body: JSON.stringify({ model: typhoonModel, messages: [{ role: "user", content: PROMPT }], max_tokens: 8, temperature: 0 }),
  });
  let text = "";
  try {
    text = JSON.parse(r.body).choices?.[0]?.message?.content ?? "";
  } catch {
    /* ไม่ใช่ JSON */
  }
  if (r.status === 200 && text) report("Typhoon", true, `รุ่น ${typhoonModel} ตอบ "${brief(text)}" ใน ${r.ms} ms`);
  else if (r.status === 401 || r.status === 403) report("Typhoon", false, `key ใช้ไม่ได้ (HTTP ${r.status}) — สร้าง key ใหม่ที่ playground.opentyphoon.ai`);
  else if (r.status === 404 || /model/i.test(r.body)) report("Typhoon", false, `ไม่พบรุ่น ${typhoonModel} (HTTP ${r.status}) — ใส่ชื่อรุ่นที่ใช้ได้ใน TYPHOON_MODEL · ${brief(r.body)}`);
  else report("Typhoon", false, `HTTP ${r.status || "เชื่อมต่อไม่ได้"} ใน ${r.ms} ms · ${brief(r.body)}`);
}

// Gemini (สำรอง)
if (!env.GEMINI_API_KEY) {
  report("Gemini", false, "ยังไม่ได้ใส่ GEMINI_API_KEY ใน .env.local");
} else {
  const r = await call(`${GEMINI_BASE}/${geminiModel}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: PROMPT }] }], generationConfig: { maxOutputTokens: 8, temperature: 0 } }),
  });
  let text = "";
  try {
    text = JSON.parse(r.body).candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  } catch {
    /* ไม่ใช่ JSON */
  }
  if (r.status === 200) report("Gemini", true, `รุ่น ${geminiModel} ตอบ "${brief(text || "(ว่าง)")}" ใน ${r.ms} ms`);
  else if (r.status === 400 && /API key/i.test(r.body)) report("Gemini", false, "key ใช้ไม่ได้ — สร้าง key ใหม่ที่ aistudio.google.com/apikey");
  else if (r.status === 403) report("Gemini", false, `key ไม่มีสิทธิ์ (HTTP 403) · ${brief(r.body)}`);
  else if (r.status === 404) report("Gemini", false, `ไม่พบรุ่น ${geminiModel} — ใส่ชื่อรุ่นที่ใช้ได้ใน GEMINI_MODEL (ดูใน AI Studio) · ${brief(r.body)}`);
  else if (r.status === 429) report("Gemini", false, "เกินโควตาฟรี (HTTP 429) — รอสักพักแล้วลองใหม่");
  else report("Gemini", false, `HTTP ${r.status || "เชื่อมต่อไม่ได้"} ใน ${r.ms} ms · ${brief(r.body)}`);
}

console.log(failed ? `\n✗ ใช้ไม่ได้ ${failed} ตัว (แอปยังโพสต์ได้ แต่คัดกรองด้วยกฎคำแทน)` : "\n✓ ใช้ได้ทั้งสองตัว");

// เวลาตอบจริงด้วยคำสั่งคัดกรองตัวจริง (lib/server/moderation.ts ต้องโหลดผ่าน tsx) — ข้ามได้ด้วย LLM_CHECK_QUICK=1
if (!failed && !env.LLM_CHECK_QUICK) {
  console.log("\nวัดเวลาคัดกรองจริง (5 ข้อความ ผ่าน moderateServer เหมือนตอนโพสต์)…");
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/moderation-live.ts"], {
    stdio: "inherit",
    env: { ...env },
  });
  if (r.status !== 0) failed += 1;
}

// ไม่ใช้ process.exit(): บน Windows ปิดโปรเซสทันทีหลัง fetch ทำให้ Node ล้ม (libuv assert) แม้ผลจะผ่าน
process.exitCode = failed ? 1 : 0;
