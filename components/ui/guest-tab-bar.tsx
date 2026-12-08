"use client";

import { data, useQuery } from "@/lib/data";
import { BottomNav } from "@/components/ui/bottom-nav";

/**
 * เมนูล่างของผู้เยี่ยมชม บนหน้าสาธารณะที่อยู่นอกกลุ่มแท็บ (/freelance, /market — เมนูผู้เยี่ยมชมลิงก์มาที่นี่)
 * เข้าสู่ระบบแล้วไม่แสดง (คงพฤติกรรมเดิม) · coverAction = หน้านั้นมีปุ่มติดล่างที่ต้องเข้าสู่ระบบก่อนอยู่แล้ว
 * (เช่น "ลงขายของ") → ปิดไว้ใต้เมนู ไม่ให้โผล่ครึ่ง ๆ เหนือเมนู
 */
export function GuestTabBar({ coverAction = false }: { coverAction?: boolean }) {
  const { data: session } = useQuery("session", () => data.getSession());
  if (!session || session.loggedIn) return null;
  return (
    <>
      {coverAction ? (
        <div aria-hidden className="fixed inset-x-0 bottom-0 z-[35] mx-auto h-[calc(84px+env(safe-area-inset-bottom))] w-full max-w-[430px] bg-cream" />
      ) : (
        <div aria-hidden className="h-[var(--nav-space)]" />
      )}
      <BottomNav role="user" guest />
    </>
  );
}
