/**
 * สิทธิ์การใช้งานตามการยืนยันตัวตน
 *
 * คนใน มจธ.  : ยืนยันอีเมล มจธ. → ฝากงาน/สั่งของได้ · + บัตรนักศึกษาผ่าน → รับงาน (คนรับงาน) และเปิดร้านได้
 * คนนอก      : สมัครด้วยอีเมล + รหัสผ่าน หรือ Google → ดูได้อย่างเดียว · + บัตรประชาชน/พาสปอร์ตผ่าน → ฝากงาน/สั่งของได้ (D-122)
 *              คนนอกรับงานและเปิดร้านไม่ได้
 */
import type { Account, Me } from "@/lib/data/types";

export type Capability = "request" | "run" | "sell";

export type Capabilities = {
  /** guest = ยังไม่เข้าสู่ระบบ (ดูได้เฉพาะหน้าสาธารณะ) */
  level: "guest" | "view" | "basic" | "verified";
  isKmutt: boolean;
  canRequest: boolean;
  canRun: boolean;
  canSell: boolean;
  /** ป้ายสั้นแสดงสถานะ */
  badge: string;
  /** ขั้นถัดไปที่ควรทำ (ถ้ามี) */
  next?: string;
  /** ส่งเอกสารแล้ว ระบบกำลังตรวจ (ปกติผ่านทันที · D-091) */
  pending?: boolean;
};

/** อีเมลนักศึกษา มจธ. ที่ใช้เข้าสู่ระบบ (ต้องลงท้าย @mail.kmutt.ac.th เท่านั้น) */
export const KMUTT_STUDENT_EMAIL = /^[a-z0-9][a-z0-9._-]*@mail\.kmutt\.ac\.th$/i;

export const KMUTT_EMAIL = /^[^\s@]+@([a-z0-9-]+\.)*kmutt\.ac\.th$/i;

/** ยังไม่เข้าสู่ระบบ: ดูฟรีแลนซ์ ผลงาน ตลาด ได้ แต่ทักแชท/จ้าง/ฝากงาน ต้องเข้าสู่ระบบ */
export const GUEST_CAPS: Capabilities = { level: "guest", isKmutt: false, canRequest: false, canRun: false, canSell: false, badge: "ยังไม่ได้เข้าสู่ระบบ", next: "เข้าสู่ระบบเพื่อจ้างหรือฝากงาน" };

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
        badge: a.studentCard === "pending" ? "บัตรนักศึกษารอตรวจ" : "ยืนยันอีเมล มจธ. แล้ว",
        next: a.studentCard === "pending" ? undefined : "ยืนยันบัตรนักศึกษาเพื่อรับงานและเปิดบริการฟรีแลนซ์",
        pending: a.studentCard === "pending",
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
    badge: a.idCard === "pending" ? "เอกสารยืนยันตัวตนรอตรวจ" : "ดูได้อย่างเดียว",
    next: a.idCard === "pending" ? undefined : "ยืนยันบัตรประชาชนหรือพาสปอร์ตเพื่อทักแชทและจ้างฟรีแลนซ์",
    pending: a.idCard === "pending",
  };
}

/** ส่งบัตรนักศึกษาให้ผ่าน (รอตรวจ = ส่งแล้ว ไม่ต้องทำอะไรเพิ่ม) */
const studentCardStep = (c: Capabilities, unlocks: string) =>
  c.pending
    ? `ระบบกำลังตรวจบัตรนักศึกษา ผ่านแล้ว${unlocks}ได้ทันที`
    : c.level === "basic"
      ? `ส่งรหัสนักศึกษา 11 หลัก + รูปบัตรนักศึกษา ระบบตรวจอัตโนมัติ ผ่านแล้ว${unlocks}ได้เลย`
      : `ยืนยันอีเมล มจธ. และบัตรนักศึกษาก่อน แล้ว${unlocks}ได้เลย`;

/**
 * title = ข้อความกลาง (ระบบใช้ตอนปฏิเสธคำขอ) · หน้าจอใช้ capabilityTitle() ที่บอกตรงกับสิ่งที่ผู้ใช้ขาดจริง
 */
export const CAPABILITY_TEXT: Record<Capability, { title: string; body: (c: Capabilities) => string }> = {
  request: {
    title: "ยืนยันตัวตนก่อนจ้างหรือฝากงาน",
    body: (c) =>
      c.isKmutt
        ? "ยืนยันอีเมล มจธ. ก่อน แล้วจ้างฟรีแลนซ์และฝากงานได้ทันที"
        : c.pending
          ? "ระบบกำลังตรวจเอกสารยืนยันตัวตน ผ่านแล้วทักแชทและจ้างฟรีแลนซ์ได้ทันที ระหว่างนี้ดูบริการและผลงานได้ตามปกติ"
          : "บุคคลทั่วไปยืนยันบัตรประชาชนหรือพาสปอร์ต + เซลฟี่คู่เอกสารก่อนทักแชทหรือจ้าง (กันมิจฉาชีพ) ระบบตรวจอัตโนมัติ ผ่านทันที · ระหว่างนี้ดูบริการและผลงานได้ตามปกติ",
  },
  run: {
    title: "รับงานได้เฉพาะคน มจธ.",
    body: (c) =>
      c.isKmutt ? studentCardStep(c, "รับงานและเปิดบริการฟรีแลนซ์") : "ผู้ให้บริการต้องเป็นนักศึกษาหรือบุคลากร มจธ. ที่ยืนยันตัวตนแล้วเท่านั้น",
  },
  sell: {
    title: "เปิดร้านได้เฉพาะคน มจธ.",
    body: (c) => (c.isKmutt ? studentCardStep(c, "เปิดร้าน") : "ร้านค้าในแอปเปิดได้เฉพาะนักศึกษาหรือบุคลากร มจธ. ที่ยืนยันตัวตนแล้ว"),
  },
};

/** หัวข้อแผ่น/หน้าล็อก ตามสิ่งที่ผู้ใช้คนนี้ขาดจริง (คน มจธ. ไม่ควรเห็น "เฉพาะคน มจธ.") */
export function capabilityTitle(need: Capability, c: Capabilities): string {
  if (need === "request") {
    if (c.isKmutt) return "ยืนยันอีเมล มจธ. ก่อนจ้างหรือฝากงาน";
    if (c.level === "guest") return CAPABILITY_TEXT.request.title;
    return c.pending ? "เอกสารยืนยันตัวตนรอตรวจ" : "ยืนยันตัวตนก่อนจ้างฟรีแลนซ์";
  }
  if (!c.isKmutt) return CAPABILITY_TEXT[need].title;
  if (c.pending) return "บัตรนักศึกษารอตรวจ";
  return c.level === "basic" ? "ยืนยันบัตรนักศึกษาก่อน (อีก 1 ขั้น)" : "ยืนยันอีเมลและบัตรนักศึกษาก่อน";
}

/** ตรวจเลขบัตรประชาชนไทย 13 หลัก (หลักสุดท้ายเป็น check digit) */
export function isThaiIdValid(id: string) {
  const d = id.replace(/\D/g, "");
  if (d.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d.charAt(i)) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d.charAt(12));
}

/** บุคคลทั่วไปเข้าสู่ระบบด้วยอะไร (D-122) */
export function loginMethodLabel(a: Account) {
  if (a.linked.google) return "บัญชี Google";
  if (a.linked.facebook) return "บัญชี Facebook";
  if (a.email) return "อีเมล + รหัสผ่าน";
  return a.linked.phone ? "เบอร์โทรศัพท์" : "บัญชีผู้ใช้";
}
