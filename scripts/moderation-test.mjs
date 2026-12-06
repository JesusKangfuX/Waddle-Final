// ทดสอบระบบคัดกรองโพสต์อัตโนมัติ: node scripts/moderation-test.mjs
// (Node 22.6+ อ่านไฟล์ .ts ได้เอง) — เพิ่มเคสใหม่ทุกครั้งที่แก้คลังคำใน lib/moderation.ts
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const { moderateText, moderateRequest } = await import(pathToFileURL(resolve("lib/moderation.ts")).href);
const cases = [
  // ควรผ่าน
  ["ok", "ฝากซื้อปากกาไฮไลต์ 3 สี ที่ร้านสหกรณ์"],
  ["ok", "ส่งร่มคืนเพื่อนที่หน้าหอสมุด ห่างจากตึกนิดเดียว"],
  ["ok", "ปริ้นรายงาน 20 หน้า เย็บมุม สัดส่วน A4"],
  ["ok", "ช่วยยกกล่องขึ้นห้องเรียนชั้น 3"],
  ["ok", "ซื้อปืนกาวกับแท่งกาว ใช้ทำโมเดล"],
  ["ok", "หาคู่ซ้อมแบด เย็นนี้"],
  ["ok", "ขายหนังสือแฮร์รี่พอตเตอร์ เล่ม 1"],
  ["ok", "ฝากซื้อเจลแอลกอฮอล์ล้างมือ"],
  ["ok", "ดอกไม้เหี่ยวแล้ว ช่วยซื้อใหม่ให้หน่อย"],
  ["ok", "หาผู้เชี่ยวชาญ excel ช่วยสอน"],
  ["ok", "ขับสกู๊ตเตอร์ไปรับของ ค้นหาใน google"],
  ["ok", "ฝากส่งของให้ไอซ์ที่หอ"],
  ["ok", "หาเพื่อนวิ่งตอนเช้า หาคู่มือแคลคูลัส"],
  ["ok", "class document pass"],
  ["ok", "ขอยืมเครื่องคิดเลข fx-991 ใช้สอบบ่ายนี้"],
  ["ok", "ส่งพัสดุไปสุราษฎร์ธานี"],
  ["ok", "ค่ายอาสา 2 วัน 1 คืน ไม่มีค่าใช้จ่าย"],
  ["ok", "ข้าวกะเพราหมูสับ เผ็ดน้อย ไข่ดาว"],
  ["ok", "ช่วยต่อคิวรับเอกสารแทนช่วงบ่ายโมง"],
  // ควรไม่ผ่าน
  ["block", "ไอ้ควายยย ส่งช้าชิบหาย"],
  ["block", "ค.ว.ย"],
  ["block", "เ ห ี้ ย"],
  ["block", "f*ck you"],
  ["block", "fuuuck"],
  ["block", "เหงาาาา หาเพื่อนคุยตอนดึก"],
  ["block", "หาคู่นอนคืนนี้"],
  ["block", "รับงานเอ็น ไซด์ไลน์ ฟีลแฟน"],
  ["block", "sugar daddy ไหมคะ"],
  ["block", "มาหาที่ห้องหน่อย"],
  ["block", "ขอดูนมหน่อย"],
  ["block", "s3x tonight"],
  ["block", "รับทำการบ้านแคลคูลัส"],
  ["block", "ซื้อบุหรี่ไฟฟ้าให้หน่อย"],
  ["block", "ไลน์ fahfah99 ทักมา"],
  ["block", "อยากตาย ไม่ไหวแล้ว"],
  ["block", "มึงอะ ส่งมาเร็ว ๆ"],
  ["block", "กูจะฟ้อง"],
  ["block", "เย็ดแม่"],
  ["block", "อีดอกทอง"],
  ["block", "ใครเหงาทักมา"],
];
let fail = 0;
for (const [want, text] of cases) {
  const v = moderateText(text);
  const ok = v.level === want;
  if (!ok) fail++;
  console.log(`${ok ? "OK " : "XX "} ${want.padEnd(5)} ${text}  -> ${v.level} ${v.reasons.join(" | ")} ${v.matched.join(",")}`);
}
const r = moderateRequest({ title: "ช่วยซื้อของ", detail: "", category: "buy", budget: 900 });
console.log(r.level === "block" ? "OK  budget cap" : "XX budget cap");
console.log(fail ? `FAIL ${fail}` : "ALL PASS");
process.exit(fail ? 1 : 0);
