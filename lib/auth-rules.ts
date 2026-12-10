/** กติการหัสผ่านของบุคคลทั่วไป (ใช้ทั้งหน้าสมัครและ /api/auth/signup) */
export const PASSWORD_RULE = "อย่างน้อย 8 ตัว มีทั้งตัวอักษรและตัวเลข";

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return `รหัสผ่านต้อง${PASSWORD_RULE}`;
  if (password.length > 72) return "รหัสผ่านยาวเกิน 72 ตัว";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return `รหัสผ่านต้อง${PASSWORD_RULE}`;
  return null;
}

/** เลขพาสปอร์ต: ตัวอักษรอังกฤษหรือตัวเลข 6–9 ตัว (ตรงกับ submit_id_card ในฐาน) */
export const normalizePassport = (v: string) => v.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
export const isPassportValid = (v: string) => /^[A-Z0-9]{6,9}$/.test(normalizePassport(v));

export type IdDocType = "thai_id" | "passport";
