"use client";

import { toast } from "@/lib/toast";

const FOCUSABLE = "input:not([type=hidden]), textarea, select, button:not([disabled]), [tabindex]:not([tabindex='-1'])";
const INVALID = '[aria-invalid="true"], [role="alert"]';

/** มองเห็นจริงไหม — Next เก็บหน้าที่เพิ่งเปิดไว้แบบซ่อนใน DOM จึงต้องข้ามของที่ซ่อนอยู่ */
function isShown(el: Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.offsetParent !== null;
}

/** ช่องที่ควรโฟกัสสำหรับจุดที่ผิด (ข้อความแดงใต้ช่อง → ช่องของมัน · กลุ่มตัวเลือก → ตัวเลือกแรก) */
function controlFor(el: HTMLElement): HTMLElement | null {
  if (el.matches(FOCUSABLE)) return el;
  if (el.getAttribute("role") !== "alert") {
    const inner = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).find(isShown);
    return inner ?? null;
  }
  // ข้อความผิดพลาดที่ผูกกับปุ่ม/ช่องด้วย aria-describedby (เช่น ช่องแนบรูป)
  if (el.id) {
    const described = document.querySelector<HTMLElement>(`[aria-describedby~="${CSS.escape(el.id)}"]`);
    if (isShown(described)) return described;
  }
  // ข้อความใต้ช่องใน <Field>: โฟกัสช่องของ label เดียวกัน
  const label = el.parentElement?.querySelector<HTMLLabelElement>(":scope > label[for]");
  const byLabel = label?.htmlFor ? document.getElementById(label.htmlFor) : null;
  return isShown(byLabel) ? byLabel : null;
}

/**
 * กดส่งฟอร์มแล้วยังกรอกไม่ครบ → เลื่อนไปจุดแรกที่ขึ้นตัวแดง (ที่มองเห็นอยู่) + โฟกัส + toast บอก
 * เรียกหลัง setState ได้เลย: รอ 2 เฟรมให้ข้อความผิดพลาดเรนเดอร์ก่อน
 */
export function revealFirstError(message?: string) {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      const shown = Array.from(document.querySelectorAll(INVALID)).filter(isShown);
      // หลายช่อง → บอกจำนวน (ช่องท้ายฟอร์มมักอยู่นอกจอ ผู้ใช้จะได้รู้ว่าต้องเลื่อนดูต่อ) · นับเฉพาะช่องกรอก ไม่นับข้อความเตือนของช่องเดียวกันซ้ำ
      const fields = Array.from(document.querySelectorAll('[aria-invalid="true"]')).filter(isShown).length;
      toast(message ?? (fields > 1 ? `ยังกรอกไม่ครบ ${fields} ช่อง — ดูช่องที่ขึ้นตัวแดง เลื่อนดูถึงท้ายฟอร์ม` : "ยังกรอกไม่ครบ — ดูช่องที่ขึ้นตัวแดง"), "error");
      const target = shown[0];
      if (!target) return;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      const control = controlFor(target);
      if (control) {
        control.focus({ preventScroll: true });
        return;
      }
      // ไม่มีช่องให้โฟกัส (เช่น "จุดรับกับจุดส่งต้องไม่ซ้ำกัน") → โฟกัสข้อความเองให้โปรแกรมอ่านหน้าจออ่าน
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }),
  );
}
