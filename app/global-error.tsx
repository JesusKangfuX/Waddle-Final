"use client";

import { useEffect } from "react";

/**
 * ข้อผิดพลาดใน root layout (B-65) — ไฟล์นี้แทนทั้ง layout จึงไม่มี global CSS/ฟอนต์ของแอป
 * ใช้ style ในบรรทัดให้อ่านง่ายทั้งโหมดสว่าง/มืด
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="th">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#fff8f0", color: "#1f1a17" }}>
        <title>Waddle · ระบบขัดข้อง</title>
        <main style={{ maxWidth: 360, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>ระบบขัดข้อง</h1>
          <p style={{ margin: "0 0 20px", color: "#5c524b" }}>เปิดแอปไม่สำเร็จ ลองใหม่อีกครั้ง ถ้ายังไม่ได้ให้ปิดแล้วเปิดหน้าเว็บใหม่</p>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <button type="button" onClick={() => retry()} style={{ padding: "10px 18px", borderRadius: 999, border: 0, background: "#c2410c", color: "#fff", fontSize: 16, fontWeight: 600 }}>
              ลองใหม่
            </button>
            {/* root layout พัง → ต้องโหลดหน้าใหม่ทั้งหน้า (Link ใช้ router ของ layout ที่พังอยู่) */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ padding: "10px 18px", borderRadius: 999, border: "1px solid #d6cfc8", color: "#1f1a17", fontSize: 16, fontWeight: 600, textDecoration: "none" }}>
              กลับหน้าแรก
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
