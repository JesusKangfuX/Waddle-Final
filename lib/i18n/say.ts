import { getPrefs } from "@/lib/prefs";
import { peekEnglish } from "@/lib/i18n/dom";

/**
 * ข้อความที่ "ใส่ลงไปเป็นเนื้อหา" (ปุ่มลัดหมายเหตุ ข้อความด่วนในแชท) ต้องเป็นภาษาที่ผู้ใช้ใช้อยู่
 * ตัวแปลหน้าจอแปลแค่ข้อความที่แสดง ไม่แปลค่าในช่องกรอก/ข้อความที่ส่งออกไป → แปลตอนใส่เลย
 * ภาษาไทย หรือพจนานุกรมยังไม่โหลด = คืนข้อความไทยเดิม
 */
export function say(th: string): string {
  if (typeof window === "undefined" || getPrefs().lang !== "en") return th;
  return peekEnglish(th) ?? th;
}
