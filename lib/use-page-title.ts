"use client";

import { useEffect } from "react";

/** ตั้งชื่อแท็บเบราว์เซอร์ตามหน้าที่เปิดอยู่ (ร้าน/เมนู/งาน/ห้องแชท/กิจกรรม) — "ชื่อ · Waddle" */
export function usePageTitle(title?: string | null) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · Waddle`;
  }, [title]);
}
