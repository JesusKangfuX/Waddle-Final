// รีเซ็ตข้อมูลเดโมบน Supabase จริง (ใช้เช้าวันนำเสนอ หรือหลังซ้อม/ทดสอบ)
// ใช้: node scripts/demo-reset.mjs   (อ่าน NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY จาก .env.local)
// เหมือนรัน `select public.demo_reset();` ใน SQL Editor: ล้างงาน แชท กระเป๋าเงิน ฯลฯ แล้วโหลดข้อมูลตัวอย่างใหม่ (เวลาสดตามตอนนี้)
// บัญชีผู้ใช้ทุกคนอยู่ครบ · บัญชีตัวอย่างกลับเป็นค่าเริ่มต้น · ไฟล์ใน Storage ไม่ถูกลบ
import { resetDemoData } from "./supabase-demo.mjs";

try {
  const t = Date.now();
  await resetDemoData();
  console.log(`✓ รีเซ็ตข้อมูลเดโมแล้ว (${Date.now() - t} ms)`);
} catch (e) {
  console.error(`✗ ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
