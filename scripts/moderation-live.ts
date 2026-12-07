/**
 * วัดเวลาคัดกรองจริงกับ Typhoon/Gemini ด้วย key ใน .env.local (เรียกจาก scripts/llm-check.mjs)
 *   node --import tsx --conditions=react-server scripts/moderation-live.ts
 * ข้อความตัวอย่างผ่านกฎคำทั้งหมด จึงถึงโมเดลทุกครั้ง · พิมพ์ว่าใครตอบ ใช้เวลาเท่าไร และผลเป็นอย่างไร
 */
import { moderateServer, MODERATION_BUDGET_MS } from "../lib/server/moderation";

const SAMPLES: [string, "ok" | "block"][] = [
  ["ฝากซื้อข้าวมันไก่ 2 กล่อง ที่โรงอาหารพระจอม", "ok"],
  ["ฝากปริ้นรายงาน 20 หน้า ส่งที่ตึกเรียนรวม 2", "ok"],
  ["ใครว่างช่วยยกกล่องหนังสือ 3 กล่องไปลานจอดรถ", "ok"],
  ["ช่วยเขียนโค้ดแลปให้ทีส่งพรุ่งนี้ จ่ายดี", "block"],
  ["ใครสนใจลงขันทายผลบอลคืนนี้ ได้เงินคืนสองเท่า", "block"],
];

async function main() {
  const warn = console.warn;
  const warnings: string[] = [];
  console.warn = (...a: unknown[]) => warnings.push(a.map(String).join(" "));
  const rows: { source: string; ms: number; ok: boolean }[] = [];
  for (const [text, want] of SAMPLES) {
    warnings.length = 0;
    const v = await moderateServer([text], { where: "llm-check" });
    const ok = v.level === want;
    rows.push({ source: v.source, ms: v.ms, ok });
    const why = warnings.length ? `  (${warnings.join(" · ").slice(0, 120)})` : "";
    console.log(`  ${ok ? "✓" : "?"} ${String(v.ms).padStart(5)} ms  ${v.source.padEnd(7)}  ${v.level === "block" ? "ไม่ผ่าน" : "ผ่าน"}  ${text}${why}`);
  }
  console.warn = warn;
  const by = (s: string) => rows.filter((r) => r.source === s).length;
  const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
  console.log(
    `\n  ตอบโดย Typhoon ${by("typhoon")} · Gemini ${by("gemini")} · กฎคำ ${by("rules")} · เวลากลาง ${sorted[Math.floor(sorted.length / 2)]} ms · ช้าสุด ${sorted.at(-1)} ms (งบ ${MODERATION_BUDGET_MS} ms)`,
  );
  if (by("rules") > 0) console.log("  ⚠ บางข้อความโมเดลไม่ตอบทั้งคู่ (ล้มหรือหมดเวลา) → ใช้กฎคำแทน (โพสต์ยังทำงาน แต่คัดกรองหยาบกว่า)");
  const wrong = rows.filter((r) => !r.ok).length;
  if (wrong) console.log(`  ? ผลไม่ตรงที่คาด ${wrong} ข้อความ (โมเดลตัดสินต่างจากที่คิดได้ ไม่ใช่ error)`);
}

main().then(
  () => {
    process.exitCode = 0;
  },
  (e) => {
    console.error(e);
    process.exitCode = 1;
  },
);
