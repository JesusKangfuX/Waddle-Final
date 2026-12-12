import type { useRouter } from "next/navigation";

/** เส้นทาง (pathname) ที่เปิดในแอปตามลำดับ — เก็บในหน่วยความจำเท่านั้น รีเฟรชแล้วเริ่มใหม่ */
const stack: string[] = [];
let pending = 0;

/** เรียกทุกครั้งที่ pathname เปลี่ยน (จาก NavHistoryTracker) */
export function recordPath(pathname: string) {
  window.clearTimeout(pending);
  if (stack[stack.length - 1] === pathname) return;
  const seen = stack.lastIndexOf(pathname);
  // กลับมาหน้าที่เคยผ่าน (ปุ่มย้อนกลับ/ของเบราว์เซอร์) → ตัดหน้าที่อยู่ข้างหลังทิ้ง
  if (seen >= 0) stack.length = seen + 1;
  else stack.push(pathname);
}

/** มีหน้าอื่นในแอปก่อนหน้านี้ไหม (หน้าที่ต่างจาก pathname ปัจจุบัน) */
export function hasPrevPage() {
  return stack.length > 1;
}

/**
 * ย้อนกลับไปหน้าก่อนหน้าที่ pathname ต่างจากหน้านี้
 * ไม่มีหน้าก่อนในแอป (เปิดลิงก์ตรง/รีเฟรช) → ไปที่ fallback แทนการออกนอกแอป
 * ถ้าถอยแล้วยังอยู่ pathname เดิม (รายการประวัติที่เกิดจากการเปลี่ยนแค่ query) ก็ถอยต่อ
 */
export function goBack(router: ReturnType<typeof useRouter>, fallback: string) {
  if (!hasPrevPage() || window.history.length <= 1) {
    router.push(fallback);
    return;
  }
  const from = window.location.pathname;
  let tries = 0;
  const step = () => {
    router.back();
    tries += 1;
    pending = window.setTimeout(() => {
      if (window.location.pathname === from && tries < 5) step();
    }, 250);
  };
  step();
}
