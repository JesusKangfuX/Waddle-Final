"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

function isoDate(offsetDays: number) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * วันที่ปัจจุบัน (YYYY-MM-DD) แบบไม่เรียก Date.now() ระหว่าง prerender
 * (Cache Components ห้ามค่าไม่คงที่ใน Client Component ตอน prerender) — ฝั่งเซิร์ฟเวอร์คืน ""
 */
export function useToday(offsetDays = 0): string {
  return useSyncExternalStore(noop, () => isoDate(offsetDays), () => "");
}
