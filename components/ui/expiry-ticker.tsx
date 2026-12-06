"use client";

import { useEffect } from "react";
import { data } from "@/lib/data";

/**
 * นาฬิกากลางของแอป: ทุก 3 วินาทีปิดงาน/คำขอที่เลยเวลารอคนรับ
 * (เฟส 6 ย้ายไปเป็นงานตั้งเวลาฝั่งเซิร์ฟเวอร์ แล้วแจ้งผ่าน Realtime)
 */
export function ExpiryTicker() {
  useEffect(() => {
    void data.sweepExpired();
    const id = window.setInterval(() => void data.sweepExpired(), 3000);
    return () => window.clearInterval(id);
  }, []);
  return null;
}
