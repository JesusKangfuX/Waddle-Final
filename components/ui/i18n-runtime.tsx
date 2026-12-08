"use client";

import { useEffect } from "react";
import { getPrefs } from "@/lib/prefs";

/**
 * เปิดตัวแปลภาษาอังกฤษหลัง hydrate (D-110) — ภาษาไทยไม่โหลดอะไรเพิ่ม
 * เปลี่ยนภาษาที่หน้า ตั้งค่า → โหลดหน้าใหม่ (lib/i18n/dom.ts ทำงานตั้งแต่ต้นหน้า)
 */
export function I18nRuntime() {
  useEffect(() => {
    const en = getPrefs().lang === "en";
    const root = document.documentElement;
    if (!en && !window.__I18N_AUDIT__) {
      root.removeAttribute("data-i18n");
      return;
    }
    import("@/lib/i18n/dom")
      .then((m) => m.startTranslator({ write: en }))
      .catch(() => undefined)
      .finally(() => root.removeAttribute("data-i18n"));
  }, []);
  return null;
}
