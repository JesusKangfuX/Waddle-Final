/**
 * สิทธิ์การใช้งานตามการยืนยันตัวตน
 *
 * คนใน มจธ.  : ยืนยันอีเมล มจธ. → ฝากงาน/สั่งของได้ · + บัตรนักศึกษาผ่าน → รับงาน (มด) และเปิดร้านได้
 * คนนอก      : เข้าระบบด้วย Google/Facebook/เบอร์โทร → ดูได้อย่างเดียว · + บัตรประชาชนผ่าน → ฝากงาน/สั่งของได้
 *              คนนอกรับงานและเปิดร้านไม่ได้
 */
import type { Account, Me } from "@/lib/data/types";

export type Capability = "request" | "run" | "sell";

export type Capabilities = {
  level: "view" | "basic" | "verified";
  isKmutt: boolean;
  canRequest: boolean;
  canRun: boolean;
  canSell: boolean;
  /** ป้ายสั้นแสดงสถานะ */
  badge: string;
  /** ขั้นถัดไปที่ควรทำ (ถ้ามี) */
  next?: string;
};

export const KMUTT_EMAIL = /^[^\s@]+@([a-z0-9-]+\.)*kmutt\.ac\.th$/i;

export function capabilitiesOf(me: Pick<Me, "account"> | undefined | null): Capabilities {
  const a: Account | undefined = me?.account;
  if (!a) return { level: "view", isKmutt: false, canRequest: false, canRun: false, canSell: false, badge: "ยังไม่ยืนยันตัวตน" };
  if (a.type === "kmutt") {
    if (a.emailVerified && a.studentCard === "approved")
      return { level: "verified", isKmutt: true, canRequest: true, canRun: true, canSell: true, badge: "นักศึกษา มจธ. · ยืนยันแล้ว" };
    if (a.emailVerified)
      return {
        level: "basic",
        isKmutt: true,
        canRequest: true,
        canRun: false,
        canSell: false,
        badge: a.studentCard === "pending" ? "บัตรนักศึกษารอตรวจ" : "ยืนยันอีเมลแล้ว",
        next: a.studentCard === "pending" ? undefined : "ยืนยันบัตรนักศึกษาเพื่อรับงานและเปิดร้าน",
      };
    return { level: "view", isKmutt: true, canRequest: false, canRun: false, canSell: false, badge: "ยังไม่ยืนยันอีเมล", next: "ยืนยันอีเมล มจธ. เพื่อเริ่มใช้งาน" };
  }
  if (a.idCard === "approved")
    return { level: "verified", isKmutt: false, canRequest: true, canRun: false, canSell: false, badge: "บุคคลทั่วไป · ยืนยันแล้ว" };
  return {
    level: "view",
    isKmutt: false,
    canRequest: false,
    canRun: false,
    canSell: false,
    badge: a.idCard === "pending" ? "บัตรประชาชนรอตรวจ" : "ดูได้อย่างเดียว",
    next: a.idCard === "pending" ? undefined : "ยืนยันบัตรประชาชนเพื่อฝากงานและสั่งของ",
  };
}

export const CAPABILITY_TEXT: Record<Capability, { title: string; body: (c: Capabilities) => string }> = {
  request: {
    title: "ยืนยันตัวตนก่อนฝากงาน",
    body: (c) =>
      c.isKmutt ? "ยืนยันอีเมล มจธ. ก่อน แล้วฝากงานและสั่งของได้ทันที" : "บัญชีบุคคลทั่วไปต้องยืนยันบัตรประชาชนก่อน ระหว่างนี้ดูร้านและบอร์ดได้ตามปกติ",
  },
  run: {
    title: "รับงานได้เฉพาะคน มจธ.",
    body: (c) => (c.isKmutt ? "ยืนยันบัตรนักศึกษาให้ผ่านก่อน แล้วสลับไปรับงานได้เลย" : "ผู้ให้บริการต้องเป็นนักศึกษาหรือบุคลากร มจธ. ที่ยืนยันตัวตนแล้วเท่านั้น"),
  },
  sell: {
    title: "เปิดร้านได้เฉพาะคน มจธ.",
    body: (c) => (c.isKmutt ? "ยืนยันบัตรนักศึกษาให้ผ่านก่อน แล้วเปิดร้านได้เลย" : "ร้านค้าในแอปเปิดได้เฉพาะนักศึกษาหรือบุคลากร มจธ. ที่ยืนยันตัวตนแล้ว"),
  },
};

/** ตรวจเลขบัตรประชาชนไทย 13 หลัก (หลักสุดท้ายเป็น check digit) */
export function isThaiIdValid(id: string) {
  const d = id.replace(/\D/g, "");
  if (d.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d.charAt(i)) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d.charAt(12));
}
