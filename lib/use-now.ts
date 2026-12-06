"use client";

import { useEffect, useState } from "react";

/** เวลาปัจจุบันที่อัปเดตทุก intervalMs (ใช้กับตัวนับถอยหลัง) — ฝั่งเซิร์ฟเวอร์/ก่อน mount คืน null */
export function useNow(intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}

/** "12:05" สำหรับเวลาที่เหลือ (ไม่เกิน 1 ชม.) หรือ "1 ชม. 20 นาที" */
export function countdownText(expiresAt: string, now: number) {
  const ms = Math.max(0, new Date(expiresAt).getTime() - now);
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} ชม. ${m} นาที`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
